// The map: a small WebGL2 renderer for the vector map in map-data.js.
// Roads, rails, shorelines, buildings and lettering are drawn as real shapes, so they stay sharp at every zoom.
//
// Coordinates are map units (2000 x 1883, origin top-left). "s" is CSS pixels per unit.
//   const map = new HuntMap(element, { insets }); await map.ready;
//   map.setTheme("dark"); map.setHabitat(points); map.setAreas([{ x, y, t }], opacity); map.setPins([...]);
//   map.flyTo({ x, y, s }); map.fit([x0, y0, x1, y1]);
(() => {
  "use strict";
  const W = 2000, H = 1883;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const now = () => performance.now();

  // ---------- theme ----------
  // paper, water, fine lines (shores, buildings, trails), bold lines (roads, rails, borders), lettering
  const THEMES = {
    light: { paper: "#ead6b4", water: "#abb5ab", shore: "#8f9a90", fine: "#6b513b", bold: "#2b2019", label: "#21180f", waterLabel: "#2f3d3b", halo: "#f1e0c3", haloWater: "#b7c0b5", hab: "#c8372a", rim: "#a3211a", areaRim: "#2e2418", spread: "#2b2019" },
    dark: { paper: "#1d1914", water: "#26302f", shore: "#3d4b49", fine: "#77684f", bold: "#b7a581", label: "#efe3c8", waterLabel: "#a9bfba", halo: "#17130f", haloWater: "#1f2827", hab: "#e0503f", rim: "#ff8a76", areaRim: "#0f0c09", spread: "#94846a" }
  };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // Heat palette, fewest to most of your animals.
  const THERMAL = [[240, 218, 128], [242, 196, 58], [240, 134, 32], [208, 40, 24], [122, 6, 10]];

  // ---------- data ----------
  async function gunzip(b64) {
    const bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const st = new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(st).arrayBuffer());
  }
  const TILE = 125, GRID = 16; // map-data.js cuts the shapes into 16 x 16 tiles of 125 units
  function parse(u8) {
    const n = new DataView(u8.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + n)));
    let p = 4 + n;
    const ints = (len) => {
      const out = [], end = p + len;
      while (p < end) { let v = 0, sh = 0, b; do { b = u8[p++]; v |= (b & 127) << sh; sh += 7; } while (b > 127); out.push((v >>> 1) ^ -(v & 1)); }
      return out;
    };
    const layers = {}; let total = 0;
    for (const [name, a, b, c, d] of head.layers) { layers[name] = { tiles: ints(a), rings: ints(b), x: ints(c), y: ints(d) }; if (name !== "labels") total += layers[name].x.length; }
    return { head, layers, total };
  }
  const Q = 1 / 40; // stored steps are 1/8 of a map.jpg pixel; 5 pixels make one unit

  // For every point of an outline, the direction into the ink. The shader pushes points that way to slim roads and
  // rails as you zoom in. Points on a tile's edge only slide along it, so neighbouring tiles keep meeting exactly.
  function inward(pos, nrm, v0, n, ox, oy) {
    const X = (i) => pos[2 * (v0 + i)], Y = (i) => pos[2 * (v0 + i) + 1], e = .001;
    const onX = (x) => Math.abs(x - ox) < e || Math.abs(x - ox - TILE) < e, onY = (y) => Math.abs(y - oy) < e || Math.abs(y - oy - TILE) < e;
    let ax = X(n - 1), ay = Y(n - 1), bx = X(0), by = Y(0), px = 0, py = 0;
    const edge = () => { const d = Math.hypot(bx - ax, by - ay) || 1; px = -(by - ay) / d; py = (bx - ax) / d; if ((onX(ax) && Math.abs(bx - ax) < e) || (onY(ay) && Math.abs(by - ay) < e)) px = py = 0; };
    edge();
    for (let i = 0; i < n; i++) {
      const qx = px, qy = py, cx = bx, cy = by, j = i + 1 === n ? 0 : i + 1; ax = cx; ay = cy; bx = X(j); by = Y(j); edge();
      let nx = px + qx, ny = py + qy; if (onX(cx)) nx = 0; if (onY(cy)) ny = 0; const l = Math.hypot(nx, ny) || 1;
      nrm[2 * (v0 + i)] = nx / l * 127; nrm[2 * (v0 + i) + 1] = ny / l * 127;
    }
  }

  // One vertex and index buffer for every shape layer. Each outline becomes a triangle fan that flips the stencil
  // buffer, so any shape, holes included, fills correctly without a triangulation step.
  function buildMesh({ layers, total }) {
    const pos = new Float32Array(total * 2), nrm = new Int8Array(total * 2), idx = new Uint32Array(total * 3), ranges = {};
    let v = 0, k = 0;
    for (const name of ["water", "fine", "bold", "region", "state"]) {
      const L = layers[name], start = new Uint32Array(GRID * GRID + 1);
      let r = 0, q = 0;
      for (let t = 0; t < GRID * GRID; t++) {
        start[t] = k;
        const ox = (t % GRID) * TILE, oy = ((t / GRID) | 0) * TILE;
        for (let e = r + L.tiles[t]; r < e; r++) {
          const n = L.rings[r], v0 = v; let x = 0, y = 0;
          for (let i = 0; i < n; i++, v++, q++) {
            x += L.x[q]; y += L.y[q]; pos[2 * v] = ox + x * Q; pos[2 * v + 1] = oy + y * Q;
            if (i > 1) { idx[k++] = v0; idx[k++] = v - 1; idx[k++] = v; }
          }
          inward(pos, nrm, v0, n, ox, oy);
        }
      }
      start[GRID * GRID] = k; ranges[name] = start;
    }
    // Which way round the outlines run: the solid shapes outweigh the holes.
    let area = 0; const b = ranges.bold; for (let i = b[0]; i < b[GRID * GRID]; i += 3) { const [p, q, s] = [idx[i] * 2, idx[i + 1] * 2, idx[i + 2] * 2]; area += (pos[q] - pos[p]) * (pos[s + 1] - pos[p + 1]) - (pos[s] - pos[p]) * (pos[q + 1] - pos[p + 1]); }
    return { pos, nrm, idx: idx.subarray(0, k), ranges, turn: Math.sign(area) || 1 };
  }

  // Place names, kept as outlines and drawn once into a texture at the size they show on screen.
  const KIND = {
    town: { k: .44, z: 0, pri: 0 }, place: { k: .5, z: .95, pri: 1 }, land: { k: .47, z: 1.7, pri: 3 }, water: { k: .5, z: 1.15, pri: 2 }
  };
  function buildLabels({ head, layers }) {
    const L = layers.labels, out = []; let r = 0, q = 0;
    for (const [text, kind, x, y, n, w, h] of head.names) {
      if (!n) continue;
      const path = new Path2D();
      for (let e = r + n; r < e; r++) {
        let px = 0, py = 0;
        for (let i = 0; i < L.rings[r]; i++, q++) { px += L.x[q]; py += L.y[q]; i ? path.lineTo(px / 8, py / 8) : path.moveTo(px / 8, py / 8); }
        path.closePath();
      }
      out.push({ text, kind, x, y, w, h, path, a: 0, on: false, ...KIND[kind] });
    }
    return out.sort((a, b) => a.pri - b.pri || b.w - a.w);
  }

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
  layout(location=0) in vec2 p; layout(location=1) in vec2 n; uniform vec4 view; uniform float slim; void main(){ gl_Position=vec4((p+n*slim-view.xy)*view.zw,0.,1.); }`;
  const VS_QUAD = `#version 300 es
  uniform vec4 view; out vec2 u; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; gl_Position=vec4(c,0.,1.); u=view.xy+c/view.zw; }`;
  const FS_FLAT = `#version 300 es
  precision mediump float; uniform vec4 col; out vec4 o; void main(){ o=vec4(col.rgb*col.a,col.a); }`;
  // Water, with engraved lines that echo the shore like on old charts. "dist" holds the distance to the nearest shore.
  const WATER = `
  uniform sampler2D dist; uniform vec3 water,shore; uniform float ready,upx;
  vec3 waterColor(vec2 u){
    float d=texture(dist,u/vec2(2000.,1883.)).r*32.; vec3 c=water;
    float ln=0.; float w=max(.16,.55*upx);
    float r1=1.7,r2=4.1,r3=7.4; if(upx>1.1){ r1=3.;r2=8.;r3=99.; }
    ln=max(ln,.75*(1.-smoothstep(w,w+upx,abs(d-r1)))); ln=max(ln,.5*(1.-smoothstep(w,w+upx,abs(d-r2)))); ln=max(ln,.28*(1.-smoothstep(w,w+upx,abs(d-r3))));
    float wash=1.-smoothstep(0.,13.,d);
    return mix(c,shore,(ln*.8+wash*.22)*ready*(1.-smoothstep(1.6,3.2,upx)));
  }`;
  const FS_WATER = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; ${WATER} void main(){ o=vec4(waterColor(u),1.); }`;
  const FS_GROUND = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform sampler2D base; uniform vec3 paper; ${WATER}
  void main(){ vec2 t=u/vec2(2000.,1883.); float w=0.; if(all(greaterThan(t,vec2(0.)))&&all(lessThan(t,vec2(1.)))) w=texture(base,t).r; o=vec4(mix(paper,waterColor(u),w),1.); }`;
  const FS_INK = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform sampler2D base; uniform vec3 fine,bold,spread; uniform float regionA,boost;
  void main(){ vec2 t=u/vec2(2000.,1883.); if(any(lessThan(t,vec2(0.)))||any(greaterThan(t,vec2(1.)))) discard;
    vec4 b=texture(base,t); float f=min(1.,b.g*boost)*.8,k=min(1.,b.b*boost),r=b.a*regionA; vec4 c=vec4(fine*f,f); c=c*(1.-k)+vec4(bold*k,k); c=c*(1.-r)+vec4(spread*r,r); o=c; }`;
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
  void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 p=a.xy+(q-.5)*a.zw; gl_Position=vec4(p/res*2.-1.,0.,1.); gl_Position.y*=-1.; t=mix(b.xy,b.zw,q); al=c.x; w=c.y; }`;
  const FS_LABEL = `#version 300 es
  precision mediump float; in vec2 t; in float al; flat in float w; uniform sampler2D tex; uniform vec3 ink,winK,halo,haloW; out vec4 o;
  void main(){ vec2 s=texture(tex,t).rg; float h=s.g*.86,k=s.r; vec4 c=vec4(mix(halo,haloW,w)*h,h); c=c*(1.-k)+vec4(mix(ink,winK,w)*k,k); o=c*al; }`;

  class GLMap {
    constructor(gl, data) { this.gl = gl; this.mesh = buildMesh(data); this.labels = buildLabels(data); this.init(); }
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
      this.P = { shape: this.prog(VS_SHAPE, FS_FLAT), water: this.prog(VS_QUAD, FS_WATER), ground: this.prog(VS_QUAD, FS_GROUND), ink: this.prog(VS_QUAD, FS_INK), flat: this.prog(VS_QUAD, FS_FLAT), over: this.prog(VS_QUAD, FS_OVER), label: this.prog(VS_LABEL, FS_LABEL) };
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, this.mesh.pos, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, this.mesh.nrm, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.BYTE, true, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.mesh.idx, gl.STATIC_DRAW);
      this.empty = gl.createVertexArray();
      this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); this.lbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.lbuf);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null);
      this.dist = this.tex(1, 1, gl.R8, gl.RED, new Uint8Array([255])); this.distReady = 0;
      this.fa = this.tex(FW, FH, gl.RG8, gl.RG, EMPTY); this.fb = this.tex(FW, FH, gl.RG8, gl.RG, EMPTY);
      this.atlas = null;
      this.buildBase();
    }
    // Zoomed out, thousands of hairlines land in every pixel. A mip-mapped picture of the shapes, drawn once by the
    // graphics chip itself, looks smoother there and costs almost nothing per frame.
    buildBase() {
      const gl = this.gl, small = matchMedia("(pointer: coarse)").matches;
      const bw = Math.min(small ? 3072 : 4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), bh = Math.round(bw * H / W), S = 1024;
      this.baseScale = bw / W;
      if (this.base) gl.deleteTexture(this.base);
      const rb = gl.createRenderbuffer(), ds = gl.createRenderbuffer(), fbA = gl.createFramebuffer(), fbB = gl.createFramebuffer(), n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, S, S);
      gl.bindRenderbuffer(gl.RENDERBUFFER, ds); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH24_STENCIL8, S, S);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbA); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, ds);
      const tmp = this.tex(S, S, gl.RGBA8, gl.RGBA, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tmp, 0);
      this.base = this.tex(0, 0, 0, 0, undefined, gl.LINEAR_MIPMAP_LINEAR); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(bw)) + 1, gl.RGBA8, bw, bh);
      const ani = gl.getExtension("EXT_texture_filter_anisotropic"); if (ani) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      gl.viewport(0, 0, S, S); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
      const u = S / this.baseScale;
      for (let y = 0; y * S < bh; y++) for (let x = 0; x * S < bw; x++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbA); gl.colorMask(true, true, true, true); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        const view = [(x + .5) * u, (y + .5) * u, 2 / u, 2 / u], box = [x * u, y * u, (x + 1) * u, (y + 1) * u]; // not flipped: row 0 of the texture is the map's top
        ["water", "fine", "bold", "region"].forEach((l, i) => { this.fill(l, view, box, () => { gl.colorMask(i === 0, i === 1, i === 2, i === 3); const U = this.use(this.P.flat); gl.uniform4fv(U.view, view); gl.uniform4f(U.col, 1, 1, 1, 1); }); });
        gl.colorMask(true, true, true, true);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbA); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbB); gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbB); gl.bindTexture(gl.TEXTURE_2D, this.base);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x * S, y * S, 0, 0, Math.min(S, bw - x * S), Math.min(S, bh - y * S));
      }
      gl.bindTexture(gl.TEXTURE_2D, this.base); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fbA); gl.deleteFramebuffer(fbB); gl.deleteRenderbuffer(rb); gl.deleteRenderbuffer(ds); gl.deleteTexture(tmp);
    }
    // Distance from every point on the water to the shore, worked out once from the picture above.
    buildShore() {
      const gl = this.gl, w = 1000, h = 942, fb = gl.createFramebuffer(), t = this.tex(w, h, gl.RGBA8, gl.RGBA, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
      const U = this.use(this.P.ground); gl.bindVertexArray(this.empty); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.base); gl.uniform1i(U.base, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.dist); gl.uniform1i(U.dist, 1); gl.activeTexture(gl.TEXTURE0);
      gl.uniform4f(U.view, W / 2, H / 2, 2 / W, 2 / H); gl.uniform3f(U.paper, 0, 0, 0); gl.uniform3f(U.water, 1, 1, 1); gl.uniform3f(U.shore, 1, 1, 1); gl.uniform1f(U.ready, 0); gl.uniform1f(U.upx, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(t);
      const d = new Float32Array(w * h), A = 1, B = Math.SQRT2;
      for (let i = 0; i < d.length; i++) { const c = px[4 * i] / 255; d[i] = c > .98 ? 99 : c > .02 ? c - .5 : 0; if (d[i] < 0) d[i] = 0; }
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x; if (d[k]) d[k] = Math.min(d[k], d[k - 1] + A, d[k - w] + A, d[k - w - 1] + B, d[k - w + 1] + B); }
      for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) { const k = y * w + x; if (d[k]) d[k] = Math.min(d[k], d[k + 1] + A, d[k + w] + A, d[k + w + 1] + B, d[k + w - 1] + B); }
      const o = new Uint8Array(w * h); for (let i = 0; i < o.length; i++) o[i] = Math.min(255, d[i] * 2 / 32 * 255);
      gl.deleteTexture(this.dist); this.dist = this.tex(w, h, gl.R8, gl.RED, o); this.distReady = 1;
    }
    // Lettering at the exact pixel size it shows on screen: ink in red, halo in green.
    buildAtlas(ratio) {
      const gl = this.gl; this.atlasRatio = ratio; const pad = 7, wmax = 2048; let x = 0, y = 0, row = 0;
      for (const l of this.labels) { const s = l.k * ratio * 1.12; l.aw = Math.ceil(l.w * s + pad * 2 * ratio); l.ah = Math.ceil(l.h * s + pad * 2 * ratio); if (x + l.aw > wmax) { x = 0; y += row + 1; row = 0; } l.ax = x; l.ay = y; x += l.aw + 1; row = Math.max(row, l.ah); }
      const c = document.createElement("canvas"); c.width = wmax; c.height = y + row; const g = c.getContext("2d", { willReadFrequently: false }); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.lineJoin = "round"; g.globalCompositeOperation = "lighter";
      for (const l of this.labels) { const s = l.k * ratio * 1.12; g.setTransform(s, 0, 0, s, l.ax + l.aw / 2, l.ay + l.ah / 2); g.strokeStyle = "#0f0"; g.lineWidth = 5.2 / l.k; g.stroke(l.path); g.fillStyle = "#0f0"; g.fill(l.path, "evenodd"); g.fillStyle = "#f00"; g.fill(l.path, "evenodd"); }
      if (this.atlas) gl.deleteTexture(this.atlas);
      this.atlas = this.tex(0, 0, 0, 0, undefined, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); this.aw = c.width; this.ah = c.height;
    }
    fill(layer, view, box, paint, slim = 0) {
      const gl = this.gl, R = this.mesh.ranges[layer], x0 = clamp(Math.floor(box[0] / TILE), 0, GRID - 1), x1 = clamp(Math.floor(box[2] / TILE), 0, GRID - 1), y0 = clamp(Math.floor(box[1] / TILE), 0, GRID - 1), y1 = clamp(Math.floor(box[3] / TILE), 0, GRID - 1);
      gl.enable(gl.STENCIL_TEST); gl.bindVertexArray(this.vao); const u = this.use(this.P.shape); gl.uniform4fv(u.view, view); gl.uniform1f(u.slim, slim * this.mesh.turn); gl.colorMask(false, false, false, false); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
      for (let y = y0; y <= y1; y++) { const a = R[y * GRID + x0], b = R[y * GRID + x1 + 1]; if (b > a) gl.drawElements(gl.TRIANGLES, b - a, gl.UNSIGNED_INT, a * 4); }
      gl.colorMask(true, true, true, true); gl.stencilFunc(gl.NOTEQUAL, 0, 255); gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO); gl.bindVertexArray(this.empty); paint(); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.STENCIL_TEST);
    }
    bind(unit, t) { this.gl.activeTexture(this.gl.TEXTURE0 + unit); this.gl.bindTexture(this.gl.TEXTURE_2D, t); }
    upload(t, data) { const gl = this.gl; this.bind(0, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FW, FH, gl.RG, gl.UNSIGNED_BYTE, data); }
    draw(m) {
      const gl = this.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, r = m.ratio, s = m.s * r, th = m.colors;
      const view = [m.x, m.y, 2 * s / w, -2 * s / h], hx = w / 2 / s, hy = h / 2 / s, box = [m.x - hx, m.y - hy, m.x + hx, m.y + hy], live = s > this.baseScale * 1.02, upx = 1 / s;
      gl.viewport(0, 0, w, h); gl.clearColor(...th.paper, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.empty);
      const waterU = (U) => { gl.uniform4fv(U.view, view); this.bind(1, this.dist); gl.uniform1i(U.dist, 1); gl.uniform3fv(U.water, th.water); gl.uniform3fv(U.shore, th.shore); gl.uniform1f(U.ready, m.shoreT); gl.uniform1f(U.upx, upx); };
      if (live) this.fill("water", view, box, () => waterU(this.use(this.P.water)));
      else { const U = this.use(this.P.ground); waterU(U); this.bind(0, this.base); gl.uniform1i(U.base, 0); gl.uniform3fv(U.paper, th.paper); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      const habA = m.hab.a;
      if (habA > .002 || m.areaA > .002) {
        const U = this.use(this.P.over); gl.bindVertexArray(this.empty); gl.uniform4fv(U.view, view); this.bind(0, this.fa); this.bind(1, this.fb); gl.uniform1i(U.fa, 0); gl.uniform1i(U.fb, 1);
        gl.uniform1f(U.mixT, m.hab.t); gl.uniform1f(U.far, clamp(1.35 - m.s * .62, 0, 1)); gl.uniform1f(U.habA, habA); gl.uniform1f(U.px, upx); gl.uniform1f(U.areaA, m.areaN ? m.areaA : 0); gl.uniform1f(U.grow, Math.max(1, 30 / (45 * m.s))); // never smaller than its pin
       
        gl.uniform3fv(U.hab, th.hab); gl.uniform3fv(U.rim, th.rim); gl.uniform3fv(U.areaRim, th.areaRim); gl.uniform4fv(U.areas, m.areaBuf); gl.uniform1i(U.count, m.areaN); gl.uniform3fv(U.heat, m.heat); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      const regionA = clamp((m.s - .75) / .35, 0, 1) * clamp((7.5 - m.s) / 2.5, 0, 1) * .82, stateA = clamp((3.2 - m.s) / 1.2, 0, 1) * .78;
      const flat = (c, a) => () => { const U = this.use(this.P.flat); gl.uniform4fv(U.view, view); gl.uniform4f(U.col, ...c, a); };
      if (live) {
        const near = clamp((m.s - 2.2) / 7, 0, 1); this.fill("fine", view, box, flat(th.fine, .8), near * .06); this.fill("bold", view, box, flat(th.bold, 1), near * .19);
        if (regionA > 0) this.fill("region", view, box, flat(th.spread, regionA));
      } else { const U = this.use(this.P.ink); gl.bindVertexArray(this.empty); gl.uniform4fv(U.view, view); this.bind(0, this.base); gl.uniform1i(U.base, 0); gl.uniform3fv(U.fine, th.fine); gl.uniform3fv(U.bold, th.bold); gl.uniform3fv(U.spread, th.spread); gl.uniform1f(U.regionA, regionA); gl.uniform1f(U.boost, clamp(1.9 - s * .55, 1, 1.5)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (stateA > 0) this.fill("state", view, box, flat(th.spread, stateA));
      this.drawLabels(m, w, h, r);
    }
    // Names keep their size on screen. The most important claim their space first; the rest fade in when there is room.
    layoutLabels(m) {
      const g = clamp(.94 + .13 * Math.log2(m.s), .6, 1.12), used = m.pinBoxes ? m.pinBoxes.slice() : []; this.g = g;
      for (const l of this.labels) {
        const X = (l.x - m.x) * m.s + m.w / 2, Y = (l.y - m.y) * m.s + m.h / 2, hw = l.w * l.k * g / 2, hh = l.h * l.k * g / 2;
        l.X = X; l.Y = Y; l.onScreen = X + hw > 0 && X - hw < m.w && Y + hh > 0 && Y - hh < m.h;
        let ok = m.s > l.z * (l.on ? .96 : 1) && l.onScreen; const gap = l.on ? 1 : 5;
        if (ok) { const b = [X - hw - gap, Y - hh - gap, X + hw + gap, Y + hh + gap]; for (const u of used) if (b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]) { ok = false; break; } if (ok) used.push([X - hw, Y - hh, X + hw, Y + hh]); }
        l.on = ok;
      }
    }
    stepLabels(dt) { let busy = false; for (const l of this.labels) { const t = l.on ? 1 : 0; if (l.a !== t) { l.a = l.onScreen ? clamp(l.a + Math.sign(t - l.a) * dt / 150, 0, 1) : t; busy = true; } } return busy; }
    drawLabels(m, w, h, r) {
      const gl = this.gl; if (!this.atlas || Math.abs(this.atlasRatio - r) > .01) this.buildAtlas(r);
      const buf = this.lb || (this.lb = new Float32Array(this.labels.length * 12)); let n = 0; const q = this.g / 1.12;
      for (const l of this.labels) { if (l.a <= 0 || !l.onScreen) continue; const k = n++ * 12; buf[k] = l.X * r; buf[k + 1] = l.Y * r; buf[k + 2] = l.aw * q; buf[k + 3] = l.ah * q; buf[k + 4] = l.ax / this.aw; buf[k + 5] = l.ay / this.ah; buf[k + 6] = (l.ax + l.aw) / this.aw; buf[k + 7] = (l.ay + l.ah) / this.ah; buf[k + 8] = l.a; buf[k + 9] = l.kind === "water" ? 1 : 0; }
      if (!n) return;
      gl.bindVertexArray(this.lvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.lbuf); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, n * 12), gl.DYNAMIC_DRAW);
      const U = this.use(this.P.label), t = m.colors; gl.uniform2f(U.res, w, h); this.bind(0, this.atlas); gl.uniform1i(U.tex, 0); gl.uniform3fv(U.ink, t.label); gl.uniform3fv(U.winK, t.waterLabel); gl.uniform3fv(U.halo, t.halo); gl.uniform3fv(U.haloW, t.halo); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    setField(data) { this.upload(this.fa, this.cur || EMPTY); this.upload(this.fb, data || EMPTY); this.cur = data || EMPTY; }
  }

  // ---------- plain canvas fallback, for browsers without WebGL2 ----------
  class CanvasMap {
    constructor(ctx, data) { this.ctx = ctx; this.labels = buildLabels(data); this.paths = {}; const L = data.layers; for (const n of ["water", "fine", "bold", "region", "state"]) { const p = this.paths[n] = Array.from({ length: GRID * GRID }, () => null); let r = 0, q = 0; for (let t = 0; t < GRID * GRID; t++) { const path = new Path2D(); for (let e = r + L[n].tiles[t]; r < e; r++) { let x = 0, y = 0; for (let i = 0; i < L[n].rings[r]; i++, q++) { x += L[n].x[q]; y += L[n].y[q]; const X = (t % GRID) * TILE + x * Q, Y = ((t / GRID) | 0) * TILE + y * Q; i ? path.lineTo(X, Y) : path.moveTo(X, Y); } path.closePath(); } p[t] = path; } } this.distReady = 1; }
    buildShore() {} setField() {}
    layoutLabels(m) { GLMap.prototype.layoutLabels.call(this, m); } stepLabels(dt) { return GLMap.prototype.stepLabels.call(this, dt); }
    draw(m) {
      const c = this.ctx, r = m.ratio, t = m.hex, w = m.w, h = m.h; c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = t.paper; c.fillRect(0, 0, w, h); c.setTransform(m.s * r, 0, 0, m.s * r, (w / 2 - m.x * m.s) * r, (h / 2 - m.y * m.s) * r);
      const x0 = clamp(Math.floor((m.x - w / 2 / m.s) / TILE), 0, 15), x1 = clamp(Math.floor((m.x + w / 2 / m.s) / TILE), 0, 15), y0 = clamp(Math.floor((m.y - h / 2 / m.s) / TILE), 0, 15), y1 = clamp(Math.floor((m.y + h / 2 / m.s) / TILE), 0, 15);
      const fill = (n, col, a = 1) => { c.globalAlpha = a; c.fillStyle = col; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.fill(this.paths[n][y * GRID + x], "evenodd"); c.globalAlpha = 1; };
      fill("water", t.water); c.strokeStyle = t.water; c.lineWidth = 1 / m.s; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.stroke(this.paths.water[y * GRID + x]); // hides the seams between tiles
      c.globalAlpha = .6 * m.areaA; for (let i = 0; i < m.areaN; i++) { const [x, y, z, k] = m.areaBuf.subarray(i * 4, i * 4 + 4); c.fillStyle = `rgb(${THERMAL[Math.round(clamp(z, 0, 1) * 4)]})`; c.beginPath(); c.arc(x, y, 45 * k, 0, 7); c.fill(); }
      c.globalAlpha = .5; c.fillStyle = t.hab; if (m.hab.pts) { c.beginPath(); for (let i = 0; i < m.hab.pts.length; i += 2) c.rect(m.hab.pts[i] - 5, m.hab.pts[i + 1] - 5, 10, 10); c.fill(); }
      fill("fine", t.fine, .8); fill("bold", t.bold); if (m.s > 1 && m.s < 6) fill("region", t.spread, .8); if (m.s < 2.6) fill("state", t.spread, .9);
      for (const l of this.labels) if (l.a > 0 && l.onScreen) { const k = l.k * this.g * r; c.setTransform(k, 0, 0, k, l.X * r, l.Y * r); c.globalAlpha = l.a; c.strokeStyle = t.halo; c.lineJoin = "round"; c.lineWidth = 5 / l.k; c.stroke(l.path); c.fillStyle = l.kind === "water" ? t.waterLabel : t.label; c.fill(l.path, "evenodd"); }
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
