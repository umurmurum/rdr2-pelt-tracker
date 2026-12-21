// The map: a small WebGL2 renderer for the vector map in map-data.js.
// Roads, rails and borders are center lines drawn with a brush whose edge is very slightly worn. Water and buildings
// are plain shapes, and every name is real type. Nothing is a picture, so it all stays sharp at every zoom.
//
// Coordinates are map units (2000 x 1883, origin top-left). "s" is CSS pixels per unit.
//   const map = new HuntMap(element, { insets }); await map.ready;
//   map.setTheme("dark"); map.setHabitat(points); map.setAreas([{ x, y, t }], opacity); map.setPins([...]);
//   map.flyTo({ x, y, s }); map.fit([x0, y0, x1, y1]);
(() => {
  "use strict";
  const W = 2000, H = 1883;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const now = () => performance.now();

  // ---------- theme ----------
  // coast: the line around water; wash: the rings that echo it; edge and build: buildings; fine: trails and fences
  const THEMES = {
    light: { paper: "#ead6b4", water: "#abb5ab", wash: "#8f9a90", coast: "#59665f", build: "#d2b68f", edge: "#5d4634", fine: "#6b513b", bold: "#2b2019", border: "#4a3021", label: "#21180f", waterLabel: "#2f3d3b", halo: "#f1e0c3", hab: "#c8372a", rim: "#a3211a", areaRim: "#2e2418", spread: "#2b2019" },
    dark: { paper: "#1d1914", water: "#26302f", wash: "#3d4b49", coast: "#667975", build: "#3b3227", edge: "#8d7b5f", fine: "#84745a", bold: "#b7a581", border: "#a5794f", label: "#efe3c8", waterLabel: "#a9bfba", halo: "#17130f", hab: "#e0503f", rim: "#ff8a76", areaRim: "#0f0c09", spread: "#a08f73" }
  };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // Heat palette, fewest to most of your animals.
  const THERMAL = [[240, 218, 128], [242, 196, 58], [240, 134, 32], [208, 40, 24], [122, 6, 10]];

  // ---------- strokes ----------
  // w: width in map units. min: thinnest it gets, in screen pixels. from: zoom where it starts to fade in, and over how much.
  // dash: on, off, on, off... in units. dot: spacing and radius of the light dots on a railway. Drawn in this order.
  const STROKES = [
    { of: "water", w: .3, min: .75, ink: "coast", closed: true, open: true },
    { of: "pier", w: .3, min: .7, ink: "edge", closed: true, from: [.8, .6] },
    { of: "build", w: .3, min: .7, ink: "edge", closed: true, from: [.9, .7] },
    { of: "fence", w: .3, min: .7, ink: "edge", closed: true, from: [1.2, .8] },
    { of: "dry", w: .8, min: .9, ink: "coast", dash: [3, 1.8], from: [.6, .5] },
    { of: "trail", w: .46, min: .75, ink: "fine", dash: [1.45, 1.15], from: [.7, .8] },
    { of: "track", w: .5, min: .7, ink: "bold", from: [.5, .7] },
    { of: "minor", w: .8, min: .85, ink: "bold", base: .72, from: [.4, .9], far: .2 },
    { of: "major", w: 1.12, min: 1.15, ink: "bold" },
    { of: "plaza", w: 1.12, min: 1.15, ink: "bold", closed: true },
    { of: "county", w: 1.15, min: 1.05, ink: "border", dash: [4.8, 1.6, 1.2, 1.6], far: .2 },
    { of: "state", w: 2, min: 1.7, ink: "border", dash: [9.6, 2, 1.9, 2, 1.9, 2] },
    { of: "rail", w: 1.6, min: 1.7, ink: "bold", dot: [8.8, .36] },
    { of: "stop", w: 3.7, min: 4.6, ink: "bold" },
    { of: "stop", w: 1.2, min: 1.5, ink: "paper" }
  ];
  // Lines grow with the map up to zoom 3, then more slowly, so streets never swallow the buildings beside them.
  // On a phone the whole country is a hand wide: there they get thinner still, and small roads (far) wait until you zoom in.
  const widthAt = (c, s) => Math.max(c.min * clamp(s / .4, .5, 1), c.w * s * Math.pow(Math.max(1, s / 3), -.4));
  const alphaAt = (c, s) => (c.far ? clamp((s - c.far) / .18, 0, 1) : 1) * (c.from ? (c.base || 0) + (1 - (c.base || 0)) * clamp((s - c.from[0]) / c.from[1], 0, 1) : 1);

  // ---------- data ----------
  async function gunzip(b64) {
    const bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const st = new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(st).arrayBuffer());
  }
  // Each layer becomes a list of point lists: [Float32Array x, y, x, y, ...] in map units.
  function parse(u8) {
    const n = new DataView(u8.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + n)));
    let p = 4 + n;
    const ints = (len) => {
      const out = [], end = p + len;
      while (p < end) { let v = 0, sh = 0, b; do { b = u8[p++]; v |= (b & 127) << sh; sh += 7; } while (b > 127); out.push((v >>> 1) ^ -(v & 1)); }
      return out;
    };
    const layers = {};
    for (const [name, a, b, c] of head.layers) {
      const count = ints(a), dx = ints(b), dy = ints(c); let q = 0, x = 0, y = 0;
      layers[name] = count.map((m) => { const o = new Float32Array(m * 2); for (let i = 0; i < m; i++, q++) { x += dx[q]; y += dy[q]; o[2 * i] = x / head.q; o[2 * i + 1] = y / head.q; } return o; });
    }
    return { head, layers };
  }

  // Cut the water into tiles, so only the part on screen is filled.
  const TILE = 125, GRID = 16;
  function slab(p, ax, lim, sign) {
    const o = [], n = p.length; let ix = p[n - 2], iy = p[n - 1], id = ((ax ? iy : ix) - lim) * sign;
    for (let i = 0; i < n; i += 2) { const x = p[i], y = p[i + 1], d = ((ax ? y : x) - lim) * sign; if (d >= 0 !== id >= 0) { const t = id / (id - d); o.push(ix + (x - ix) * t, iy + (y - iy) * t); } if (d >= 0) o.push(x, y); ix = x; iy = y; id = d; }
    return o;
  }
  function tiles(rings) {
    const out = Array.from({ length: GRID * GRID }, () => []);
    for (const r of rings) {
      let a = 1e9, b = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); }
      for (let x = clamp(Math.floor(a / TILE), 0, 15); x <= clamp(Math.floor(b / TILE), 0, 15); x++) {
        const c = slab(slab(r, 0, x * TILE, 1), 0, (x + 1) * TILE, -1); if (c.length < 6) continue;
        let t = 1e9, u = -1e9; for (let i = 1; i < c.length; i += 2) { t = Math.min(t, c[i]); u = Math.max(u, c[i]); }
        for (let y = clamp(Math.floor(t / TILE), 0, 15); y <= clamp(Math.floor(u / TILE), 0, 15); y++) { const d = slab(slab(c, 1, y * TILE, 1), 1, (y + 1) * TILE, -1); if (d.length >= 6) out[y * GRID + x].push(d); }
      }
    }
    return out;
  }
  // Shapes to fill. Each outline becomes a triangle fan that counts into the stencil buffer, so any shape fills
  // correctly, islands included, without a triangulation step.
  function buildFills(layers) {
    const pos = [], idx = [], ranges = {}, fan = (r) => { const v0 = pos.length / 2; for (let i = 0; i < r.length; i++) pos.push(r[i]); for (let i = 2; i < r.length / 2; i++) idx.push(v0, v0 + i - 1, v0 + i); };
    const T = tiles(layers.water), start = new Uint32Array(GRID * GRID + 1); T.forEach((l, i) => { start[i] = idx.length; l.forEach(fan); }); start[GRID * GRID] = idx.length; ranges.water = start;
    for (const n of ["pier", "build", "plaza", "grave"]) { const a = idx.length; layers[n].forEach(fan); ranges[n] = [a, idx.length]; }
    return { pos: new Float32Array(pos), idx: new Uint32Array(idx), ranges };
  }

  // A line is a ribbon of triangles along its center. The shader finds the exact edge, so the ribbon only has to cover
  // it. Per vertex: position, sideways direction, distance along the line, its length, and -1 or 1 at the round ends.
  function buildStrokes(layers) {
    const v = [], idx = [], ranges = {}, put = (x, y, nx, ny, d, len, e) => { v.push(x, y, nx, ny, d, len, e, 1, x, y, nx, ny, d, len, e, -1); return v.length / 8 - 2; };
    const quad = (a, b) => idx.push(a, a + 1, b, a + 1, b + 1, b);
    // p: flat points. round: break at sharp corners and round them. loop: the last point meets the first.
    function line(p, round, loop) {
      const n = p.length / 2; if (n === 1) { const a = put(p[0], p[1], 0, 1, 0, 0, -1), b = put(p[0], p[1], 0, 1, 0, 0, 1); quad(a, b); return; }
      const dx = [], dy = [], at = [0];
      for (let i = 0; i < n - 1; i++) { const x = p[2 * i + 2] - p[2 * i], y = p[2 * i + 3] - p[2 * i + 1], l = Math.hypot(x, y) || 1e-6; dx.push(x / l); dy.push(y / l); at.push(at[i] + l); }
      const len = at[n - 1]; let last = -1;
      for (let i = 0; i < n; i++) {
        const X = p[2 * i], Y = p[2 * i + 1], end = i === n - 1, a = i ? i - 1 : loop ? n - 2 : -1, b = end ? loop ? 0 : -1 : i;
        const cos = a < 0 || b < 0 ? -2 : dx[a] * dx[b] + dy[a] * dy[b], sharp = cos < (round ? .8 : -.2);
        if (sharp) {
          if (i) { const k = put(X, Y, -dy[i - 1], dx[i - 1], round ? 0 : at[i], round ? 0 : len, 0), c = put(X, Y, -dy[i - 1], dx[i - 1], round ? 0 : at[i], round ? 0 : len, 1); quad(last, k); quad(k, c); }
          if (!end) { const c = put(X, Y, -dy[i], dx[i], round ? 0 : at[i], round ? 0 : len, -1), k = put(X, Y, -dy[i], dx[i], round ? 0 : at[i], round ? 0 : len, 0); quad(c, k); last = k; }
        } else { const m = 1 / (1 + cos), k = put(X, Y, -(dy[a] + dy[b]) * m, (dx[a] + dx[b]) * m, round ? 0 : at[i], round ? 0 : len, 0); if (i) quad(last, k); last = k; }
      }
    }
    for (const c of STROKES) {
      if (ranges[c.of]) continue; const a = idx.length;
      for (const r of layers[c.of]) {
        if (!c.closed) { line(r, !c.dash && !c.dot); continue; }
        // Leave out the parts of the coast that are only the edge of the map.
        const n = r.length / 2, off = (i) => c.open && (r[2 * i] < .9 || r[2 * i + 1] < .9 || r[2 * i] > W - .9 || r[2 * i + 1] > H - .9), first = Array.from({ length: n }, (_, i) => i).find(off);
        if (first === undefined) { const o = Array.from(r); o.push(r[0], r[1]); line(o, true, true); continue; }
        let run = []; for (let i = 0; i <= n; i++) { const k = (first + i) % n; if (off(k)) { if (run.length > 2) line(run, true); run = []; } else run.push(r[2 * k], r[2 * k + 1]); }
      }
      ranges[c.of] = [a, idx.length];
    }
    return { v: new Float32Array(v), idx: new Uint32Array(idx), ranges };
  }

  // ---------- lettering ----------
  // Names of towns and places keep their size on screen. z: zoom where they appear. pri: who claims space first.
  const KIND = { town: { z: 0, pri: 0 }, place: { z: .95, pri: 1 }, land: { z: 1.7, pri: 3 }, water: { z: 1.15, pri: 2 } };
  function buildLabels({ head }) {
    const shape = head.glyphs.map((d) => new Path2D(d)), labels = [], letters = [];
    for (const [text, kind, x, y, w, h, g, spots] of head.names) {
      const small = KIND[kind], path = new Path2D();
      for (let i = 0; i < g.length; i += 5) {
        const a = g[i + 3] / 10 * Math.PI / 180, k = g[i + 4] / 1e4, c = Math.cos(a), s = Math.sin(a), gx = g[i + 1] / 20, gy = g[i + 2] / 20;
        if (small) path.addPath(shape[g[i]], { a: c * k, b: s * k, c: -s * k, d: c * k, e: gx, f: gy });
        else letters.push({ g: g[i], path: shape[g[i]], kind, x: x + gx, y: y + gy, c, s, k });
      }
      if (small) labels.push({ text, kind, x, y, w, h, spots, path, a: 0, on: false, ...small });
    }
    return { labels: labels.sort((a, b) => a.pri - b.pri || b.w - a.w), letters };
  }
  // State and region names are part of the map and scale with it, until they would only be in the way.
  const letterGrow = (kind, s) => kind === "state" ? clamp(.88 / s, 1, 2) : 1; // still readable on the whole map
  const letterAlpha = (kind, s) => kind === "state" ? clamp((s - .2) / .1, 0, 1) * clamp((3.2 - s) / 1.2, 0, 1) * .9 : clamp((s - .75) / .35, 0, 1) * clamp((7.5 - s) / 2.5, 0, 1) * .9;

  // ---------- habitat field ----------
  // The guide's dots sit on a 6-unit grid. Blurred, they become a smooth field; the shader draws its outline, so the
  // edge is crisp at any zoom. Two amounts of blur: tight for close up, wide for a simpler shape from far away.
  const FW = Math.ceil(W / 6) + 6, FH = Math.ceil(H / 6) + 6, FO = 3;
  function blur(src, dst, times) {
    const t = new Float32Array(src.length); let a = src;
    for (let p = 0; p < times; p++) {
      for (let y = 0; y < FH; y++) for (let x = 1; x < FW - 1; x++) { const k = y * FW + x; t[k] = (a[k - 1] + 2 * a[k] + a[k + 1]) / 4; }
      for (let y = 1; y < FH - 1; y++) for (let x = 0; x < FW; x++) { const k = y * FW + x; dst[k] = (t[k - FW] + 2 * t[k] + t[k + FW]) / 4; }
      a = dst;
    }
    return dst;
  }
  const fields = new Map();
  function habitatField(key, pts) {
    let f = fields.get(key);
    if (f) return f;
    const g = new Float32Array(FW * FH);
    for (let i = 0; i < pts.length; i += 2) g[(pts[i + 1] / 6 + FO) * FW + pts[i] / 6 + FO] = 1;
    const near = blur(g, new Float32Array(FW * FH), 1), far = blur(g, new Float32Array(FW * FH), 7);
    f = new Uint8Array(FW * FH * 2);
    for (let i = 0; i < near.length; i++) { f[2 * i] = Math.min(255, near[i] * 255); f[2 * i + 1] = Math.min(255, far[i] * 255); }
    fields.set(key, f);
    return f;
  }
  const EMPTY = new Uint8Array(FW * FH * 2);

  // ---------- shaders ----------
  const VS_SHAPE = `#version 300 es
  layout(location=0) in vec2 p; uniform vec4 view; void main(){ gl_Position=vec4((p-view.xy)*view.zw,0.,1.); }`;
  const VS_QUAD = `#version 300 es
  uniform vec4 view; out vec2 u; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; gl_Position=vec4(c,0.,1.); u=view.xy+c/view.zw; }`;
  const FS_FLAT = `#version 300 es
  precision mediump float; uniform vec4 col; out vec4 o; void main(){ o=vec4(col.rgb*col.a,col.a); }`;
  const VS_STROKE = `#version 300 es
  layout(location=0) in vec4 p; layout(location=1) in vec4 q; uniform vec4 view; uniform float hw,upx; out vec2 u; out vec3 at;
  void main(){ float R=hw*1.12+upx*1.5; u=p.xy+p.zw*q.w*R+vec2(p.w,-p.z)*q.z*R; at=vec3(q.x+q.z*R,q.w*R,q.y); gl_Position=vec4((u-view.xy)*view.zw,0.,1.); }`;
  // The brush. The edge wavers by a few percent of the line's width and the ink thins a touch here and there; both are
  // tied to the map, so the wear stays put while you move, and both vanish when the line is only a pixel or two wide.
  const FS_STROKE = `#version 300 es
  precision highp float; in vec2 u; in vec3 at; out vec4 o; uniform float hw,upx,alpha,wear; uniform vec3 ink,paper; uniform float dash[6]; uniform int dashes; uniform vec2 dot_;
  float h(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*91.7); }
  float noise(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){
    float over=at.x<0.?at.x:max(0.,at.x-at.z), e=hw-length(vec2(over,at.y));
    float show=wear*smoothstep(1.2,4.,hw/upx);
    if(show>0.) e+=hw*show*((noise(u*.9)-.5)*.10+(noise(u*4.3+7.)-.5)*.11+(noise(u*11.+3.)-.5)*.05);
    float c=clamp(e/upx+.5,0.,1.);
    if(dashes>0){
      float per=0.,on=0.; for(int i=0;i<dashes;i++){ per+=dash[i]; if((i&1)==0) on+=dash[i]; }
      float k=per/(at.z/max(1.,floor(at.z/per+.5))), m=mod(at.x*k+dash[0]*.5,per), a=0., g=-9.;
      for(int i=0;i<dashes;i+=2){ g=max(g,min(m-a,a+dash[i]-m)); a+=dash[i]+dash[i+1]; }
      c*=mix(on/per,clamp(g/upx+.5,0.,1.),clamp(2.2-upx*1.4/dash[1],0.,1.));
    }
    vec3 col=ink;
    if(dot_.x>0.){ float k=dot_.x/(at.z/max(1.,floor(at.z/dot_.x+.5))); vec2 p=vec2(mod(at.x*k,dot_.x)-dot_.x*.5,at.y); col=mix(ink,paper,clamp((min(dot_.y,hw*.46)-length(p))/upx+.5,0.,1.)*smoothstep(.35,.9,dot_.y/upx)); }
    c*=alpha; if(c<.004) discard; o=vec4(col*c,c);
  }`;
  // Water, with engraved lines that echo the shore like on old charts. "dist" holds the distance to the nearest shore.
  const WATER = `
  uniform sampler2D dist; uniform vec3 water,wash; uniform float ready,upx;
  vec3 waterColor(vec2 u){
    vec2 q=texture(dist,u/vec2(2000.,1883.)).rg; float d=q.r*32.; vec3 c=water;
    float ln=0.; float w=max(.16,.55*upx);
    float r1=1.7,r2=4.1,r3=7.4; if(upx>1.1){ r1=3.;r2=8.;r3=99.; }
    ln=max(ln,.75*(1.-smoothstep(w,w+upx,abs(d-r1)))); ln=max(ln,.5*(1.-smoothstep(w,w+upx,abs(d-r2)))); ln=max(ln,.28*(1.-smoothstep(w,w+upx,abs(d-r3))));
    float near=1.-smoothstep(0.,13.,d);
    return mix(c,wash,(ln*.8+near*.22)*q.g*ready*(1.-smoothstep(1.6,3.2,upx)));
  }`;
  const FS_WATER = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; ${WATER} void main(){ o=vec4(waterColor(u),1.); }`;
  // Habitats and best areas.
  const FS_OVER = `#version 300 es
  precision highp float; in vec2 u; out vec4 o;
  uniform sampler2D fa,fb; uniform float mixT,far,habA,px,areaA,grow; uniform vec3 hab,rim,areaRim; uniform vec4 areas[24]; uniform int count; uniform vec3 heat[5];
  vec4 cub(float v){ vec4 n=vec4(1.,2.,3.,4.)-v,s=n*n*n; float x=s.x,y=s.y-4.*s.x,z=s.z-4.*s.y+6.*s.x; return vec4(x,y,z,6.-x-y-z)/6.; }
  vec2 smp(sampler2D t,vec2 c){ vec2 sz=vec2(${FW}.,${FH}.); c-=.5; vec2 f=fract(c); c-=f; vec4 x=cub(f.x),y=cub(f.y); vec4 q=c.xxyy+vec2(-.5,1.5).xyxy; vec4 s=vec4(x.xz+x.yw,y.xz+y.yw); vec4 ofs=(q+vec4(x.yw,y.yw)/s)/sz.xxyy;
    float sx=s.x/(s.x+s.y),sy=s.z/(s.z+s.w); return mix(mix(texture(t,ofs.yw).rg,texture(t,ofs.xw).rg,sx),mix(texture(t,ofs.yz).rg,texture(t,ofs.xz).rg,sx),sy); }
  vec3 therm(float t){ t=clamp(t,0.,1.)*4.; int i=int(min(3.,floor(t))); return mix(heat[i],heat[i+1],t-float(i)); }
  void main(){
    vec4 c=vec4(0.);
    if(areaA>0.&&count>0){
      float f=0.,g=0.; vec2 gr=vec2(0.);
      for(int i=0;i<count;i++){ vec4 a=areas[i]; if(a.w<=0.) continue; float R=72.*grow*a.w; vec2 d=u-a.xy; float q=1.-dot(d,d)/(R*R); if(q<=0.) continue; f+=q*q; g+=q*q*a.z; gr+=-4.*q*d/(R*R); }
      const float T=.37152; float e=(f-T)/max(length(gr),1e-5)/px; float in_=clamp(e+.5,0.,1.);
      if(in_>0.){ float h=g/max(f,1e-4); float al=(.5+.25*h)*in_; vec3 col=therm(h); float r=(1.-smoothstep(.6,1.6,abs(e-.7)))*.5; al=mix(al,1.,r*.6)*in_; col=mix(col,areaRim,r); c=vec4(col*al,al)*areaA; }
    }
    if(habA>0.){
      vec2 p=(u/6.+${FO}.5); vec2 v=mix(smp(fa,p),smp(fb,p),mixT); float T=mix(.105,.085,far); float f=mix(v.x,v.y,far);
      vec2 gr=vec2(dFdx(f),dFdy(f)); float e=(f-T)/max(length(gr),1e-5); float in_=clamp(e+.5,0.,1.);
      if(in_>0.){ float dens=smoothstep(.1,.8,v.y); float al=mix(.34,.52,dens); float r=1.-smoothstep(1.1,2.1,abs(e-1.)); al=mix(al,.86,r)*in_*habA; vec3 col=mix(hab,rim,r); c=c*(1.-al)+vec4(col*al,al); }
    }
    o=c;
  }`;
  const VS_LABEL = `#version 300 es
  layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; uniform vec2 res; out vec2 t; out float al; flat out float w;
  void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 d=(q-.5)*a.zw; vec2 p=a.xy+vec2(d.x*c.z-d.y*c.w,d.x*c.w+d.y*c.z); gl_Position=vec4(p/res*2.-1.,0.,1.); gl_Position.y*=-1.; t=mix(b.xy,b.zw,q); al=c.x; w=c.y; }`;
  const FS_LABEL = `#version 300 es
  precision mediump float; in vec2 t; in float al; flat in float w; uniform sampler2D tex; uniform vec3 ink[3],halo; out vec4 o;
  void main(){ vec2 s=texture(tex,t).rg; float h=s.g*.9,k=s.r; vec4 c=vec4(halo*h,h); c=c*(1.-k)+vec4(ink[int(w)]*k,k); o=c*al; }`;

  class GLMap {
    constructor(gl, data) { this.gl = gl; this.fills = buildFills(data.layers); this.lines = buildStrokes(data.layers); Object.assign(this, buildLabels(data)); this.init(); }
    prog(vs, fs) {
      const gl = this.gl, p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); p[t] = sh; }
      gl.linkProgram(p); return p;
    }
    use(p) {
      const gl = this.gl;
      if (!p.u) {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) + gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]));
        p.u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); p.u[n] = gl.getUniformLocation(p, n); }
      }
      gl.useProgram(p); return p.u;
    }
    tex(w, h, internal, format, data, filter, unit = 0) {
      const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (data !== undefined) gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.UNSIGNED_BYTE, data);
      return t;
    }
    init() {
      const gl = this.gl;
      this.P = { shape: this.prog(VS_SHAPE, FS_FLAT), stroke: this.prog(VS_STROKE, FS_STROKE), water: this.prog(VS_QUAD, FS_WATER), flat: this.prog(VS_QUAD, FS_FLAT), over: this.prog(VS_QUAD, FS_OVER), label: this.prog(VS_LABEL, FS_LABEL) };
      const mesh = (data, idx, attrs, stride) => {
        const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        attrs.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, i * 16); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); return a;
      };
      this.fvao = mesh(this.fills.pos, this.fills.idx, [2], 8); this.svao = mesh(this.lines.v, this.lines.idx, [4, 4], 32); this.empty = gl.createVertexArray();
      this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); this.lbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.lbuf);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null);
      this.dist = this.tex(1, 1, gl.RG8, gl.RG, new Uint8Array([255, 0])); this.distReady = 0;
      this.fa = this.tex(FW, FH, gl.RG8, gl.RG, EMPTY); this.fb = this.tex(FW, FH, gl.RG8, gl.RG, EMPTY);
      this.atlas = null;
    }
    // Distance from every point on the water to the shore, worked out once: fill the water small, then measure.
    buildShore() {
      const gl = this.gl, w = 1000, h = 942, n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), fa = gl.createFramebuffer(), fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(), ds = gl.createRenderbuffer(), t = this.tex(w, h, gl.RGBA8, gl.RGBA, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, ds); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH24_STENCIL8, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fa); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, ds);
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      const view = [W / 2, H / 2, 2 / W, 2 / H]; this.fill("water", view, [0, 0, W, H], () => { const U = this.use(this.P.flat); gl.uniform4fv(U.view, view); gl.uniform4f(U.col, 1, 1, 1, 1); });
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fa); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); gl.deleteRenderbuffer(ds); gl.deleteTexture(t);
      const A = 1, B = Math.SQRT2, spread = (d) => {
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x; if (d[k]) d[k] = Math.min(d[k], d[k - 1] + A, d[k - w] + A, d[k - w - 1] + B, d[k - w + 1] + B); }
        for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) { const k = y * w + x; if (d[k]) d[k] = Math.min(d[k], d[k + 1] + A, d[k + w] + A, d[k + w + 1] + B, d[k + w - 1] + B); }
        return d;
      };
      const d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) { const c = px[4 * i] / 255; d[i] = c > .98 ? 99 : c > .5 ? c - .5 : 0; } spread(d);
      // Echo lines belong to lakes and the coast. In a narrow river they would only be clutter, so note where water is wide.
      const far = spread(d.map((v) => v > 7 ? 0 : 99)), o = new Uint8Array(w * h * 2);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x, v = (4 * d[k] + 2 * (d[k - 1] + d[k + 1] + d[k - w] + d[k + w]) + d[k - w - 1] + d[k - w + 1] + d[k + w - 1] + d[k + w + 1]) / 16; o[2 * k] = Math.min(255, v * 2 / 32 * 255); o[2 * k + 1] = clamp((11 - far[k]) / 4, 0, 1) * 255; }
      gl.deleteTexture(this.dist); this.dist = this.tex(w, h, gl.RG8, gl.RG, o); this.distReady = 1;
    }
    // Every name, and every letter of the big spread-out ones, drawn once into a texture: ink in red, halo in green.
    buildAtlas(ratio) {
      const gl = this.gl; this.atlasRatio = ratio; const wmax = 2048, cells = new Map(), all = []; let x = 0, y = 0, row = 0;
      const c = document.createElement("canvas"), g = c.getContext("2d");
      for (const l of this.labels) { const s = ratio * 1.12, pad = 5 * ratio; all.push(l.cell = { path: l.path, s, halo: 4.6, aw: Math.ceil(l.w * s + pad * 2), ah: Math.ceil(l.h * s + pad * 2), ox: 0, oy: 0 }); }
      // A letter cell is 1.5 em square around the middle of a capital, big enough for the closest zoom it shows at.
      for (const l of this.letters) { const key = l.g + l.kind; let e = cells.get(key); if (!e) { const em = l.kind === "state" ? 150 : 140, s = em / 1000 * Math.min(1, ratio / 2); cells.set(key, e = { path: l.path, s, halo: l.kind === "lake" ? 0 : l.kind === "state" ? 95 : 150, aw: Math.ceil(1500 * s), ah: Math.ceil(1500 * s), ox: -450, oy: 360 }); all.push(e); } l.cell = e; }
      all.sort((a, b) => b.ah - a.ah);
      for (const e of all) { if (x + e.aw > wmax) { x = 0; y += row + 1; row = 0; } e.ax = x; e.ay = y; x += e.aw + 1; row = Math.max(row, e.ah); }
      c.width = wmax; c.height = y + row; g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.lineJoin = "round"; g.globalCompositeOperation = "lighter";
      for (const e of all) { g.setTransform(e.s, 0, 0, e.s, e.ax + e.aw / 2 + e.ox * e.s, e.ay + e.ah / 2 + e.oy * e.s); if (e.halo) { g.strokeStyle = g.fillStyle = "#0f0"; g.lineWidth = e.halo; g.stroke(e.path); g.fill(e.path); } g.fillStyle = "#f00"; g.fill(e.path); }
      if (this.atlas) gl.deleteTexture(this.atlas);
      this.atlas = this.tex(0, 0, 0, 0, undefined, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); this.aw = c.width; this.ah = c.height;
    }
    fill(layer, view, box, paint) {
      const gl = this.gl, R = this.fills.ranges[layer], water = layer === "water";
      gl.enable(gl.STENCIL_TEST); gl.bindVertexArray(this.fvao); const u = this.use(this.P.shape); gl.uniform4fv(u.view, view); gl.colorMask(false, false, false, false); gl.stencilFunc(gl.ALWAYS, 0, 255);
      if (water) {
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT); const T = (v) => clamp(Math.floor(v / TILE), 0, GRID - 1), x0 = T(box[0]), x1 = T(box[2]);
        for (let y = T(box[1]); y <= T(box[3]); y++) { const a = R[y * GRID + x0], b = R[y * GRID + x1 + 1]; if (b > a) gl.drawElements(gl.TRIANGLES, b - a, gl.UNSIGNED_INT, a * 4); }
      } else { gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP); gl.drawElements(gl.TRIANGLES, R[1] - R[0], gl.UNSIGNED_INT, R[0] * 4); }
      gl.colorMask(true, true, true, true); gl.stencilFunc(gl.NOTEQUAL, 0, 255); gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO); gl.bindVertexArray(this.empty); paint(); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.STENCIL_TEST);
    }
    bind(unit, t) { this.gl.activeTexture(this.gl.TEXTURE0 + unit); this.gl.bindTexture(this.gl.TEXTURE_2D, t); }
    upload(t, data) { const gl = this.gl; this.bind(0, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FW, FH, gl.RG, gl.UNSIGNED_BYTE, data); }
    draw(m) {
      const gl = this.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, r = m.ratio, s = m.s * r, th = m.colors;
      const view = [m.x, m.y, 2 * s / w, -2 * s / h], hx = w / 2 / s, hy = h / 2 / s, box = [m.x - hx, m.y - hy, m.x + hx, m.y + hy], upx = 1 / s;
      gl.viewport(0, 0, w, h); gl.clearColor(...th.paper, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.fill("water", view, box, () => { const U = this.use(this.P.water); gl.uniform4fv(U.view, view); this.bind(1, this.dist); gl.uniform1i(U.dist, 1); gl.uniform3fv(U.water, th.water); gl.uniform3fv(U.wash, th.wash); gl.uniform1f(U.ready, m.shoreT); gl.uniform1f(U.upx, upx); });
      const habA = m.hab.a;
      if (habA > .002 || m.areaA > .002) {
        const U = this.use(this.P.over); gl.bindVertexArray(this.empty); gl.uniform4fv(U.view, view); this.bind(0, this.fa); this.bind(1, this.fb); gl.uniform1i(U.fa, 0); gl.uniform1i(U.fb, 1);
        gl.uniform1f(U.mixT, m.hab.t); gl.uniform1f(U.far, clamp(1.35 - m.s * .62, 0, 1)); gl.uniform1f(U.habA, habA); gl.uniform1f(U.px, upx); gl.uniform1f(U.areaA, m.areaN ? m.areaA : 0); gl.uniform1f(U.grow, Math.max(1, 30 / (45 * m.s))); // never smaller than its pin
        gl.uniform3fv(U.hab, th.hab); gl.uniform3fv(U.rim, th.rim); gl.uniform3fv(U.areaRim, th.areaRim); gl.uniform4fv(U.areas, m.areaBuf); gl.uniform1i(U.count, m.areaN); gl.uniform3fv(U.heat, m.heat); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      const shape = (n, c, a) => { if (a > .01) this.fill(n, view, box, () => { const U = this.use(this.P.flat); gl.uniform4fv(U.view, view); gl.uniform4f(U.col, ...c, a); }); };
      for (const c of STROKES) {
        const a = alphaAt(c, m.s); if (a < .01) continue;
        if (c.of === "pier") shape("pier", th.paper, a); else if (c.of === "build") { shape("build", th.build, a); shape("grave", th.fine, clamp((m.s - 1.6) / 1.4, 0, 1) * .7); } else if (c.of === "plaza") shape("plaza", th.paper, 1);
        const U = this.use(this.P.stroke), R = this.lines.ranges[c.of]; gl.bindVertexArray(this.svao); gl.uniform4fv(U.view, view); gl.uniform1f(U.hw, widthAt(c, m.s) / m.s / 2); gl.uniform1f(U.upx, upx); gl.uniform1f(U.alpha, a); gl.uniform1f(U.wear, c.ink === "paper" ? 0 : 1);
        gl.uniform3fv(U.ink, th[c.ink]); gl.uniform3fv(U.paper, th.paper); gl.uniform1i(U.dashes, c.dash ? c.dash.length : 0); if (c.dash) gl.uniform1fv(U.dash, c.dash); gl.uniform2f(U.dot_, ...(c.dot || [0, 0])); gl.drawElements(gl.TRIANGLES, R[1] - R[0], gl.UNSIGNED_INT, R[0] * 4);
      }
      this.drawLabels(m, w, h, r);
    }
    // Names keep their size on screen. The most important claim their space first; the rest fade in when there is room.
    layoutLabels(m) {
      const g = clamp(.94 + .13 * Math.log2(m.s), .6, 1.12) * clamp(.62 + m.s, .75, 1), used = m.pinBoxes ? m.pinBoxes.slice() : []; this.g = g;
      const z = clamp(Math.log(m.s / .4) / Math.log(1.6) * 2, 0, 14), zi = Math.min(13, Math.floor(z)) * 2, zf = z - zi / 2; // names slide to a clear spot as you zoom, see tools/map/redraw/spots.py
      for (const l of this.labels) {
        let X = (l.x - m.x) * m.s + m.w / 2, Y = (l.y - m.y) * m.s + m.h / 2; const p = l.spots; if (p) { X += p[zi] + (p[zi + 2] - p[zi]) * zf; Y += p[zi + 1] + (p[zi + 3] - p[zi + 1]) * zf; }
        const hw = l.w * g / 2, hh = l.h * g / 2;
        l.X = X; l.Y = Y; l.onScreen = X + hw > 0 && X - hw < m.w && Y + hh > 0 && Y - hh < m.h;
        let ok = m.s > l.z * (l.on ? .96 : 1) && l.onScreen; const gap = l.on ? 1 : 5;
        if (ok) { const b = [X - hw - gap, Y - hh - gap, X + hw + gap, Y + hh + gap]; for (const u of used) if (b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]) { ok = false; break; } if (ok) used.push([X - hw, Y - hh, X + hw, Y + hh]); }
        l.on = ok;
      }
    }
    stepLabels(dt) { let busy = false; for (const l of this.labels) { const t = l.on ? 1 : 0; if (l.a !== t) { l.a = l.onScreen ? clamp(l.a + Math.sign(t - l.a) * dt / 150, 0, 1) : t; busy = true; } } return busy; }
    drawLabels(m, w, h, r) {
      const gl = this.gl; if (!this.atlas || Math.abs(this.atlasRatio - r) > .01) this.buildAtlas(r);
      const buf = this.lb || (this.lb = new Float32Array((this.labels.length + this.letters.length) * 12)); let n = 0; const q = this.g / 1.12, s = m.s * r;
      const put = (e, x, y, k, a, ink, c, z) => { buf.set([x, y, e.aw * k, e.ah * k, e.ax / this.aw, e.ay / this.ah, (e.ax + e.aw) / this.aw, (e.ay + e.ah) / this.ah, a, ink, c, z], n++ * 12); };
      for (const l of this.letters) {
        const a = letterAlpha(l.kind, m.s); if (a <= .01) continue; const e = l.cell, k = l.k * s / e.s * letterGrow(l.kind, m.s), ox = -e.ox * l.k, oy = -e.oy * l.k; // the cell's middle, seen from the letter's origin
        const x = (l.x + ox * l.c - oy * l.s - m.x) * s + w / 2, y = (l.y + ox * l.s + oy * l.c - m.y) * s + h / 2, b = e.aw * k; if (x < -b || y < -b || x > w + b || y > h + b) continue; put(e, x, y, k, a, l.kind === "lake" ? 1 : 2, l.c, l.s);
      }
      for (const l of this.labels) if (l.a > 0 && l.onScreen) put(l.cell, l.X * r, l.Y * r, q, l.a, l.kind === "water" ? 1 : 0, 1, 0);
      if (!n) return;
      gl.bindVertexArray(this.lvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.lbuf); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, n * 12), gl.DYNAMIC_DRAW);
      const U = this.use(this.P.label), t = m.colors; gl.uniform2f(U.res, w, h); this.bind(0, this.atlas); gl.uniform1i(U.tex, 0); gl.uniform3fv(U.ink, [...t.label, ...t.waterLabel, ...t.spread]); gl.uniform3fv(U.halo, t.halo); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    setField(data) { this.upload(this.fa, this.cur || EMPTY); this.upload(this.fb, data || EMPTY); this.cur = data || EMPTY; }
  }

  // ---------- plain canvas fallback, for browsers without WebGL2 ----------
  class CanvasMap {
    constructor(ctx, data) {
      this.ctx = ctx; Object.assign(this, buildLabels(data)); this.paths = {}; this.distReady = 1;
      for (const [n, shapes] of Object.entries(data.layers)) { const p = this.paths[n] = new Path2D(), closed = STROKES.some((c) => c.of === n && c.closed) || n === "grave"; for (const r of shapes) { if (r.length === 2) { p.moveTo(r[0], r[1]); p.lineTo(r[0] + .01, r[1]); continue; } for (let i = 0; i < r.length; i += 2) i ? p.lineTo(r[i], r[i + 1]) : p.moveTo(r[0], r[1]); if (closed) p.closePath(); } }
    }
    buildShore() {} setField() {}
    layoutLabels(m) { GLMap.prototype.layoutLabels.call(this, m); } stepLabels(dt) { return GLMap.prototype.stepLabels.call(this, dt); }
    draw(m) {
      const c = this.ctx, r = m.ratio, t = m.hex, w = m.w, h = m.h; c.setTransform(r, 0, 0, r, 0, 0); c.globalAlpha = 1; c.fillStyle = t.paper; c.fillRect(0, 0, w, h); c.setTransform(m.s * r, 0, 0, m.s * r, (w / 2 - m.x * m.s) * r, (h / 2 - m.y * m.s) * r);
      const fill = (n, col, a = 1) => { if (a < .01) return; c.globalAlpha = a; c.fillStyle = col; c.fill(this.paths[n], n === "water" ? "evenodd" : "nonzero"); };
      fill("water", t.water);
      c.globalAlpha = .6 * m.areaA; for (let i = 0; i < m.areaN; i++) { const [x, y, z, k] = m.areaBuf.subarray(i * 4, i * 4 + 4); c.fillStyle = `rgb(${THERMAL[Math.round(clamp(z, 0, 1) * 4)]})`; c.beginPath(); c.arc(x, y, 45 * k, 0, 7); c.fill(); }
      c.globalAlpha = .5; c.fillStyle = t.hab; if (m.hab.pts) { c.beginPath(); for (let i = 0; i < m.hab.pts.length; i += 2) c.rect(m.hab.pts[i] - 5, m.hab.pts[i + 1] - 5, 10, 10); c.fill(); }
      c.lineJoin = "round";
      for (const k of STROKES) {
        const a = alphaAt(k, m.s); if (a < .01) continue; if (k.of === "pier" || k.of === "plaza") fill(k.of, t.paper, a); else if (k.of === "build") { fill("build", t.build, a); fill("grave", t.fine, clamp((m.s - 1.6) / 1.4, 0, 1) * .7); }
        c.globalAlpha = a; c.strokeStyle = t[k.ink]; c.lineWidth = widthAt(k, m.s) / m.s; c.lineCap = k.dash ? "butt" : "round"; c.setLineDash(k.dash || []); c.stroke(this.paths[k.of]);
        if (k.dot && m.s > 1) { c.strokeStyle = t.paper; c.lineCap = "round"; c.lineWidth = Math.min(k.dot[1] * 2, widthAt(k, m.s) / m.s * .46); c.setLineDash([.001, k.dot[0]]); c.stroke(this.paths[k.of]); }
      }
      c.setLineDash([]);
      const text = (path, halo, ink, width) => { if (halo) { c.strokeStyle = t.halo; c.lineWidth = width; c.stroke(path); } c.fillStyle = ink; c.fill(path); };
      for (const l of this.letters) { const a = letterAlpha(l.kind, m.s); if (a < .01) continue; const g = letterGrow(l.kind, m.s) - 1, k = l.k * (g + 1) * m.s * r, X = l.x - (450 * l.c + 360 * l.s) * l.k * g, Y = l.y - (450 * l.s - 360 * l.c) * l.k * g; c.globalAlpha = a; c.setTransform(k * l.c, k * l.s, -k * l.s, k * l.c, ((X - m.x) * m.s + w / 2) * r, ((Y - m.y) * m.s + h / 2) * r); text(l.path, l.kind !== "lake", l.kind === "lake" ? t.waterLabel : t.spread, 110); }
      for (const l of this.labels) if (l.a > 0 && l.onScreen) { const k = this.g * r; c.setTransform(k, 0, 0, k, l.X * r, l.Y * r); c.globalAlpha = l.a; text(l.path, true, l.kind === "water" ? t.waterLabel : t.label, 4.6); }
      c.globalAlpha = 1;
    }
  }

  // ---------- camera and input ----------
  class HuntMap {
    constructor(el, opts = {}) {
      this.el = el; this.opts = opts; this.x = 1050; this.y = 860; this.s = .6; this.max = 12; this.min = .3; this._in = { l: 0, t: 0, r: 0, b: 0 };
      this.hab = { a: 0, t: 1, goal: 0, key: null, pts: null }; this.areaBuf = new Float32Array(96); this.areaN = 0; this.areaA = 0; this.areaGoal = 0; this.areas = []; this.pins = new Map(); this.heat = new Float32Array(THERMAL.flat().map((v) => v / 255));
      this.shoreT = 0; this.canvas = document.createElement("canvas"); this.canvas.setAttribute("aria-hidden", "true"); el.append(this.canvas); this.pinBox = document.createElement("div"); this.pinBox.className = "pins"; el.append(this.pinBox);
      this.setTheme("light"); this.resize(); this.input(); this.dirty = true; this.last = now();
      this.tick = this.tick.bind(this);
      new ResizeObserver(() => { this.resize(); this.dirty = true; this.kick(); }).observe(el);
      this.ready = this.load();
    }
    async load() {
      const data = parse(await gunzip(window.MAP_DATA)); window.MAP_DATA = null; this.names = data.head.names;
      const attrs = { alpha: false, antialias: true, stencil: true, depth: false, powerPreference: "high-performance", preserveDrawingBuffer: false };
      let gl = null; try { gl = this.opts.canvasOnly ? null : this.canvas.getContext("webgl2", attrs); } catch (e) {}
      if (gl) {
        try { this.r = new GLMap(gl, data); } catch (e) { console.warn("Map: WebGL failed, using the plain renderer.", e); const c = this.canvas.cloneNode(); this.canvas.replaceWith(c); this.canvas = c; gl = null; }
        this.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
        this.canvas.addEventListener("webglcontextrestored", () => { this.lost = false; this.r.init(); this.r.setField(this.hab.data); this.shoreSoon(); this.touch(); });
      }
      if (!gl) this.r = new CanvasMap(this.canvas.getContext("2d"), data);
      // The first picture is complete at once: names are simply there, and only fade once you start moving.
      this.resize(); for (const l of this.r.labels) l.a = l.on ? 1 : 0; this.paint(); this.touch(); this.shoreSoon();
    }
    shoreSoon() { this.shoreT = 0; (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(() => { if (this.lost) return; this.r.buildShore(); this.touch(); }, { timeout: 1200 }); }
    setTheme(name) { const t = this.hex = THEMES[name] || THEMES.light; this.colors = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, rgb(v)])); this.touch(); }
    resize() {
      const b = this.el.getBoundingClientRect(), d = window.devicePixelRatio || 1; this.w = Math.max(1, b.width); this.h = Math.max(1, b.height); this.left = b.left; this.top = b.top;
      // On a standard screen, draw at double size and let the browser scale it down: noticeably finer hairlines.
      this.ratio = Math.max(1, (d < 1.5 ? 2 * d : Math.min(3, d)) * (this.quality || 1)); const w = Math.round(this.w * this.ratio), h = Math.round(this.h * this.ratio);
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
      this.setMin();
      if (this.r && !this.lost) { this.layout(); this.paint(); this.dirty = false; }
    }
    setMin() { const f = this.free(); this.min = Math.min(f.w / 2100, f.h / 1600) * .85; this.s = Math.max(this.s, this.min); }
    get insets() { return this._in; }
    set insets(i) { this._in = i; this.setMin(); }
    // The part of the map not covered by the panel or sheet.
    free() { const i = this.insets; return { w: Math.max(80, this.w - i.l - i.r), h: Math.max(80, this.h - i.t - i.b), cx: (i.l + this.w - i.r) / 2, cy: (i.t + this.h - i.b) / 2 }; }
    toScreen(x, y) { return [(x - this.x) * this.s + this.w / 2, (y - this.y) * this.s + this.h / 2]; }
    toMap(px, py) { return [(px - this.w / 2) / this.s + this.x, (py - this.h / 2) / this.s + this.y]; }
    hold() { const f = this.free(), ox = (f.cx - this.w / 2) / this.s, oy = (f.cy - this.h / 2) / this.s; this.x = clamp(this.x + ox, -60, W + 60) - ox; this.y = clamp(this.y + oy, 60, H - 20) - oy; }
    touch() { this.dirty = true; this.kick(); }
    kick() { if (!this.raf && this.r && !this.lost) { this.raf = requestAnimationFrame(this.tick); } }
    tick(t) {
      this.raf = 0; if (this.lost || !this.r) return;
      const gap = t - this.last, dt = clamp(gap, 1, 90); this.last = t; let busy = false;
      // If this device can't keep up while the map moves, draw slightly fewer pixels from then on.
      if (gap < 200 && this.moving && document.hasFocus()) { this.slow = (this.slow || 0) * .92 + (gap > 38 ? 1 : 0) * .08; if (this.slow > .6 && (this.quality || 1) > .55) { this.quality = (this.quality || 1) * .8; this.slow = 0; this.resize(); } }
      if (this.fly) busy = this.stepFly(t) || busy;
      if (this.zoomTo) busy = this.stepZoom(dt) || busy;
      if (this.vel && !this.drag) { const f = Math.exp(-dt / 260); this.x -= this.vel[0] * dt / this.s; this.y -= this.vel[1] * dt / this.s; this.vel[0] *= f; this.vel[1] *= f; this.hold(); if (Math.hypot(...this.vel) < .02) this.vel = null; busy = this.dirty = true; }
      const ease = (a, b, ms) => { const v = b + (a - b) * Math.exp(-dt / ms); return Math.abs(v - b) < .004 ? b : v; };
      const h = this.hab, set = (o, k, v) => { if (o[k] !== v) { o[k] = v; busy = this.dirty = true; } };
      set(h, "t", ease(h.t, 1, this.calm ? 1 : 85)); set(h, "a", ease(h.a, h.goal, this.calm ? 1 : 80)); set(this, "areaA", ease(this.areaA, this.areaGoal, 90)); if (this.r.distReady) set(this, "shoreT", ease(this.shoreT, 1, 200));
      if (this.areaMove) { busy = this.dirty = true; let still = true; this.areas.forEach((a, i) => { for (const k of ["x", "y", "t", "k"]) { a[k] = this.calm ? a.to[k] : ease(a[k], a.to[k], k === "k" ? 130 : 170); if (Math.abs(a[k] - a.to[k]) > (k === "x" || k === "y" ? .3 : .005)) still = false; else a[k] = a.to[k]; } }); this.areas = this.areas.filter((a) => a.k > 0 || a.to.k > 0); this.packAreas(); if (still) this.areaMove = false; }
      this.moving = this.dirty; if (this.dirty) this.layout();
      if (this.r.stepLabels(dt)) busy = this.dirty = true;
      if (this.dirty) { this.dirty = false; this.paint(); }
      if (busy) this.kick();
    }
    layout() { this.placePins(); this.r.layoutLabels(this); this.opts.onFrame?.(); }
    paint() { this.r.draw(this); this.frames = (this.frames || 0) + 1; }
    packAreas() { this.areaN = Math.min(24, this.areas.length); for (let i = 0; i < this.areaN; i++) { const a = this.areas[i]; this.areaBuf.set([a.x, a.y, a.t, a.k], i * 4); } }

    // ---------- moving ----------
    stop() { this.fly = this.zoomTo = this.vel = null; }
    clampS(s) { return clamp(s, this.min, this.max); }
    // Fly along the smooth pan-and-zoom path of van Wijk and Nuij: pulls back for long trips, stays low for short ones.
    flyTo({ x, y, s = this.s, ms }) {
      this.stop(); s = this.clampS(s); const f = this.free(); x -= (f.cx - this.w / 2) / s; y -= (f.cy - this.h / 2) / s;
      const w0 = this.w / this.s, w1 = this.w / s, dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy), rho = 1.25;
      let S, at;
      if (d < 1e-3 * w0) { S = Math.abs(Math.log(w1 / w0)) / rho; const k = w1 < w0 ? -1 : 1; at = (q) => [0, w0 * Math.exp(k * rho * q)]; }
      else { const r2 = rho * rho, b = (i) => (w1 * w1 - w0 * w0 + (i ? -1 : 1) * r2 * r2 * d * d) / (2 * (i ? w1 : w0) * r2 * d), r = (i) => Math.log(Math.sqrt(b(i) ** 2 + 1) - b(i)), r0 = r(0); S = (r(1) - r0) / rho; const ch = Math.cosh(r0); at = (q) => [w0 / r2 * (ch * Math.tanh(rho * q + r0) - Math.sinh(r0)) / d, w0 * ch / Math.cosh(rho * q + r0)]; }
      if (S < .01) { this.x = x; this.y = y; this.s = s; return this.touch(); }
      this.fly = { t0: now(), ms: ms || clamp(S * 420, 320, 950), x0: this.x, y0: this.y, dx, dy, S, at, end: [x, y, s] }; this.last = now(); this.touch();
    }
    stepFly(t) {
      const f = this.fly, k = clamp((t - f.t0) / f.ms, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; this.dirty = true;
      if (k >= 1) { [this.x, this.y, this.s] = f.end; this.fly = null; return true; }
      const [u, w] = f.at(e * f.S); this.x = f.x0 + f.dx * u; this.y = f.y0 + f.dy * u; this.s = this.w / w; return true;
    }
    fit([x0, y0, x1, y1], { max = 3, pad = 28, ms, jump } = {}) {
      const f = this.free(), s = this.clampS(Math.min((f.w - 2 * pad) / Math.max(1, x1 - x0), (f.h - 2 * pad) / Math.max(1, y1 - y0), max)), x = (x0 + x1) / 2, y = (y0 + y1) / 2;
      if (jump) { this.stop(); this.s = s; this.x = x - (f.cx - this.w / 2) / s; this.y = y - (f.cy - this.h / 2) / s; return this.touch(); }
      this.flyTo({ x, y, s, ms });
    }
    home(o) { this.fit([20, 175, 1995, 1610], { max: 2, pad: 10, ...o }); }
    zoomBy(k, px, py, smooth = true) {
      this.fly = null; this.vel = null; const f = this.free(); if (px === undefined) { px = f.cx; py = f.cy; }
      const from = smooth && this.zoomTo ? this.zoomTo.s : this.s, s = this.clampS(from * k);
      if (smooth) { this.zoomTo = { s, px, py }; this.touch(); } else this.scaleAt(s, px, py);
    }
    scaleAt(s, px, py) { const [mx, my] = this.toMap(px, py); this.s = s; this.x = mx - (px - this.w / 2) / s; this.y = my - (py - this.h / 2) / s; this.hold(); this.touch(); }
    stepZoom(dt) { const z = this.zoomTo, l = Math.log(this.s), g = Math.log(z.s), v = g + (l - g) * Math.exp(-dt / 62), end = Math.abs(v - g) < .0012; this.scaleAt(end ? z.s : Math.exp(v), z.px, z.py); if (end) this.zoomTo = null; return !end; }

    input() {
      const el = this.el, P = new Map(); let start = null, moved = false, pinch = null, lastTap = null, trail = [], tapZoom = null;
      const at = (e) => [e.clientX - this.left, e.clientY - this.top];
      const mid = () => { const [a, b] = [...P.values()]; return { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; };
      el.addEventListener("pointerdown", (e) => {
        if (e.button > 0 || e.target.closest(".pin")) return; const b = el.getBoundingClientRect(); this.left = b.left; this.top = b.top;
        this.stop(); P.set(e.pointerId, at(e)); try { el.setPointerCapture(e.pointerId); } catch (x) {}
        if (P.size === 1) { start = at(e); moved = false; trail = [[e.timeStamp, ...start]]; this.drag = true; const lt = lastTap; tapZoom = e.pointerType === "touch" && lt && e.timeStamp - lt.t < 280 && Math.hypot(start[0] - lt.p[0], start[1] - lt.p[1]) < 30 ? { s: this.s, p: start } : null; }
        else { pinch = mid(); moved = true; tapZoom = null; }
      });
      el.addEventListener("pointermove", (e) => {
        if (!P.has(e.pointerId)) { if (e.pointerType === "mouse" && !e.buttons) this.opts.onHover?.(...this.toMap(...at(e)), at(e)); return; }
        const p = at(e), q = P.get(e.pointerId); P.set(e.pointerId, p);
        if (P.size === 2 && pinch) { const n = mid(), [mx, my] = this.toMap(...pinch.c); this.s = this.clampS(this.s * n.d / Math.max(1, pinch.d)); this.x = mx - (n.c[0] - this.w / 2) / this.s; this.y = my - (n.c[1] - this.h / 2) / this.s; this.hold(); pinch = n; return this.touch(); }
        if (P.size !== 1) return;
        if (!moved && Math.hypot(p[0] - start[0], p[1] - start[1]) < (e.pointerType === "mouse" ? 4 : 8)) return;
        if (!moved) { moved = true; el.classList.add("grabbing"); this.opts.onHover?.(null); }
        // Tap, then hold and slide: one-handed zoom.
        if (tapZoom) return this.scaleAt(this.clampS(tapZoom.s * Math.exp((p[1] - tapZoom.p[1]) / 130)), ...tapZoom.p);
        this.x -= (p[0] - q[0]) / this.s; this.y -= (p[1] - q[1]) / this.s; this.hold(); this.touch(); trail.push([e.timeStamp, ...p]); if (trail.length > 8) trail.shift();
      });
      const up = (e) => {
        if (!P.delete(e.pointerId)) return; el.classList.remove("grabbing");
        if (P.size) { pinch = P.size === 2 ? mid() : null; trail = [[e.timeStamp, ...[...P.values()][0]]]; return; }
        this.drag = false; pinch = null;
        if (moved) { const a = trail.find((t) => e.timeStamp - t[0] < 90), b = trail[trail.length - 1]; if (a && b !== a && !tapZoom && e.timeStamp - b[0] < 50) { const dt = Math.max(8, b[0] - a[0]), v = [(b[1] - a[1]) / dt, (b[2] - a[2]) / dt]; const sp = Math.hypot(...v), top = Math.min(1, 2.4 / sp); if (sp > .12) { this.vel = [v[0] * top, v[1] * top]; this.last = now(); this.touch(); } } return; }
        if (e.type === "pointercancel") return; const p = at(e);
        if (tapZoom) { lastTap = null; return this.zoomBy(2, ...p); }
        lastTap = { t: e.timeStamp, p }; this.opts.onTap?.(...this.toMap(...p), e);
      };
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", (e) => { if (!P.size) this.opts.onHover?.(null); });
      el.addEventListener("dblclick", (e) => { if (e.target.closest(".pin") || e.altKey) return; const b = el.getBoundingClientRect(); this.zoomBy(e.shiftKey ? .5 : 2, e.clientX - b.left, e.clientY - b.top); });
      el.addEventListener("wheel", (e) => {
        e.preventDefault(); const b = el.getBoundingClientRect(), dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), k = Math.exp(-dy * (e.ctrlKey ? .0105 : .0024));
        this.zoomBy(k, e.clientX - b.left, e.clientY - b.top);
      }, { passive: false });
      for (const t of ["gesturestart", "gesturechange"]) el.addEventListener(t, (e) => e.preventDefault());
      el.addEventListener("keydown", (e) => {
        const step = 90 / this.s, k = e.key, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[k];
        if (e.target !== el || e.metaKey || e.ctrlKey) return;
        if (mv) { const f = this.free(); this.flyTo({ x: this.x + mv[0] + (f.cx - this.w / 2) / this.s, y: this.y + mv[1] + (f.cy - this.h / 2) / this.s, ms: 160 }); } else if (k === "+" || k === "=") this.zoomBy(1.5); else if (k === "-") this.zoomBy(1 / 1.5); else if (k === "0") this.home(); else return;
        e.preventDefault();
      });
    }

    // ---------- content ----------
    // key names the habitat; pts is a flat [x, y, x, y, ...] list, or null for none.
    setHabitat(key, pts) {
      const h = this.hab; if (h.key === key) return; const data = key ? habitatField(key, pts) : null;
      if (key) { if (h.a < .02 && this.r) { this.r.cur = EMPTY; } this.r?.setField(data); h.t = 0; h.goal = 1; h.data = data; if (h.a < .02) h.a = .25; } else h.goal = 0;
      h.key = key; h.pts = pts; this.touch();
    }
    // Areas glide, grow and shrink into their new places, so changes to the hunt are easy to follow.
    setAreas(list, opacity) {
      this.areaGoal = opacity; const old = this.areas.filter((a) => a.to.k > 0), next = [];
      for (const n of list) { let best = null, bd = 170; for (const a of old) { const d = Math.hypot(a.x - n.x, a.y - n.y); if (d < bd) { bd = d; best = a; } } if (best) { old.splice(old.indexOf(best), 1); best.to = { ...n, k: 1 }; next.push(best); } else next.push({ x: n.x, y: n.y, t: n.t, k: 0, to: { ...n, k: 1 } }); }
      const gone = this.areas.filter((a) => a.to.k === 0 || old.includes(a)); for (const a of gone) a.to = { x: a.x, y: a.y, t: a.t, k: 0 };
      this.areas = [...next, ...gone].slice(0, 24); this.areaMove = true; this.packAreas(); this.touch();
    }
    // Pins are real buttons, so they work with a keyboard and a screen reader. { id, x, y, cls, html, label, on, z, onClick }
    setPins(list) {
      const keep = new Set();
      for (const p of list) {
        keep.add(p.id); let o = this.pins.get(p.id);
        if (!o) { const b = document.createElement("button"); b.type = "button"; b.addEventListener("click", (e) => { e.stopPropagation(); o.p.onClick?.(e); }); b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") this.opts.onPin?.(o.p, true); }); b.addEventListener("pointerleave", () => this.opts.onPin?.(o.p, false)); b.addEventListener("focus", () => { if (b.matches(":focus-visible")) this.opts.onPin?.(o.p, true); }); b.addEventListener("blur", () => this.opts.onPin?.(o.p, false)); o = { b }; this.pins.set(p.id, o); this.pinBox.append(b); }
        o.p = p; const cls = `pin ${p.cls}${p.on ? " on" : ""}`; if (o.b.className !== cls) o.b.className = cls; const html = `<span>${p.html || ""}</span>`; if (o.html !== html) o.b.innerHTML = o.html = html; o.b.setAttribute("aria-label", p.label); if (p.toggle) o.b.setAttribute("aria-pressed", !!p.on); o.b.style.zIndex = (p.z || 0) + (p.on ? 100 : 0);
      }
      for (const [id, o] of this.pins) if (!keep.has(id)) { o.b.remove(); this.pins.delete(id); }
      this.placePins();
      this.touch();
    }
    placePins() {
      const tiny = this.s < .85; if (tiny !== this.tiny) { this.tiny = tiny; this.pinBox.classList.toggle("tiny", tiny); }
      this.pinBoxes = [];
      for (const { b, p } of this.pins.values()) { const [x, y] = this.toScreen(p.x, p.y); b.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; const off = x < -40 || y < -40 || x > this.w + 40 || y > this.h + 40; if (b.hidden !== off) b.hidden = off; if (!off && p.cls !== "stall") this.pinBoxes.push([x - 11, y - 11, x + 11, y + 11]); }
    }
  }
  window.HuntMap = HuntMap;
})();
