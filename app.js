(() => {
  "use strict";
  const H = 1883, W = 2000;
  const KEY = "rdr2-pelt-tracker";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const svg = (inner, fill) => `<svg viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="${fill ? "none" : "currentColor"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  const ICON = {
    moon: svg('<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
    bow: svg('<path d="M4 20C4 11 11 4 20 4"/><path d="M4 20L20 4" stroke-width="1.2"/><path d="M18 18L4.5 4.5"/><path d="M4.5 4.5v4.5M4.5 4.5H9"/><path d="M18 18v-3.5M18 18h-3.5"/>'),
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    Mammal: svg('<ellipse cx="6" cy="10" rx="1.8" ry="2.3"/><ellipse cx="10" cy="6" rx="1.8" ry="2.4"/><ellipse cx="14.5" cy="6" rx="1.8" ry="2.4"/><ellipse cx="18.3" cy="10" rx="1.8" ry="2.3"/><path d="M12.2 11.5c-3 0-5.6 3.3-5.6 5.9 0 2 1.6 2.7 3 2.3 1-.3 1.7-.7 2.6-.7s1.6.4 2.6.7c1.4.4 3-.3 3-2.3 0-2.6-2.6-5.9-5.6-5.9z"/>', true),
    Bird: svg('<path d="M20 3.5C11.5 3.5 5.5 9.5 5.5 18.5h0C14.5 18.5 20.5 12.5 20 3.5z"/><path d="M15 9L3.5 20.5"/><path d="M12.5 11.5H8.5M15.5 13.5h-4"/>'),
    Reptile: svg('<path d="M3.5 17.5c2.5 0 3.5-1.5 4.5-3.5s2-4 4.5-4 3.5 2 3.5 3.5-1 3-3 3-2.5-1.5-1.5-3"/><path d="M16 13.5c.5-2.5 2-4 4-4"/><circle cx="20.3" cy="9.3" r=".6" fill="currentColor"/>'),
    Amphibian: svg('<circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="8" r="2.5"/><path d="M4 15c0-3 3.5-5 8-5s8 2 8 5-3.5 5-8 5-8-2-8-5z"/><path d="M9 15.5c1.8 1.2 4.2 1.2 6 0"/>'),
    Crustacean: svg('<ellipse cx="12" cy="14.5" rx="5.5" ry="3.8"/><path d="M6.8 13L4 9.5m0 0L2.8 6.5m1.2 3L6.8 8M17.2 13L20 9.5m0 0l1.2-3M20 9.5L17.2 8"/><path d="M7.5 17.5l-2 2.5M16.5 17.5l2 2.5M10 18.2l-.8 2.3M14 18.2l.8 2.3"/>')
  };
  const TYPES = [["Mammal", "Mammals"], ["Bird", "Birds"], ["Reptile", "Reptiles"], ["Amphibian", "Amphibians"], ["Crustacean", "Crustaceans"]];

  // ---------- data ----------
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const KIND = { P: "Pelt", L: "Legendary Pelt", F: "Feather", C: "Carcass", A: "Antler" };
  const parse = (s) => {
    const m = s.match(/^(?:(\d+)\s+)?(?:([LFCA]):)?(.+)$/);
    return { n: +(m[1] || 1), kind: m[2] || "P", animal: m[3] };
  };
  const nameOf = (a) => (window.NAMES[a] || a);
  const label = (p) => p.kind === "L" ? "Legendary " + p.animal : nameOf(p.animal) + " " + KIND[p.kind];
  const ITEMS = window.ITEMS.map(([src, group, name, recipe, note]) => ({
    id: src + "/" + slug(name), src, group, name, note,
    recipe: recipe.map(parse)
  }));
  const HAB = window.HABITATS;
  const showName = (a) => a === "Bear" ? "Grizzly Bear" : a;
  const ANIMALS = Object.keys(HAB).map((k) => ({ key: k, name: showName(k), type: HAB[k].type }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const LEGENDS = Object.entries(window.LEGENDARY).map(([k, d]) => ({ key: k, name: "Legendary " + k, type: k === "Alligator" ? "Reptile" : "Mammal", ...d }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // ---------- state (auto-saved) ----------
  const UI = { tab: "animals", mode: "regular", type: null, pick: null, srcs: [], areas: [], hide: false, theme: "light" };
  let st = { s: {}, ui: { ...UI } };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.s) st = { s: raw.s, ui: { ...UI, ...raw.ui } };
  } catch (e) {}
  if (!["animals", "tracker"].includes(st.ui.tab)) st.ui.tab = "animals";
  // Trapper and Pearson are independent toggles; none on means show both.
  delete st.ui.src;
  st.ui.srcs = Array.isArray(st.ui.srcs) ? st.ui.srcs.filter((s) => s === "trapper" || s === "pearson") : [];
  const srcOn = (s) => !st.ui.srcs.length || st.ui.srcs.includes(s);
  // Best areas picked in the Journal (shift-click adds more); remembered, and used by the Wildlife tab.
  st.ui.areas = Array.isArray(st.ui.areas) ? st.ui.areas.filter((s) => window.SPOTS[s]) : [];
  if (!["light", "dark"].includes(st.ui.theme)) st.ui.theme = "light";
  // The button shows where it takes you: a moon in light mode, a sun in dark mode.
  function applyTheme() {
    const dark = st.ui.theme === "dark";
    if (dark) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme;
    const b = document.getElementById("theme");
    b.innerHTML = dark ? ICON.sun : ICON.moon;
    b.title = dark ? "Light Mode" : "Dark Mode";
    b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  }
  applyTheme();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const status = (id) => st.s[id] || 0; // 0 none, 1 hunting, 2 crafted
  const setStatus = (id, v) => { if (v) st.s[id] = v; else delete st.s[id]; planCache = null; };
  let planCache = null; // the Best Areas ranking, rebuilt only after a hunting or crafted mark changes
  let hover = null;

  // ---------- map ----------
  const ll = ([x, y]) => [-y, x];
  const IMG = [[-H, 0], [0, W]];
  // 1 app unit = 1.25 px at zoom 0, so zoom 2 shows the source image (10000 px wide) at exactly full resolution.
  // Must match SCALE in tools/tiles.swift.
  const CRS = L.extend({}, L.CRS.Simple, { transformation: new L.Transformation(1.25, 0, -1.25, 0) });
  const map = L.map("map", {
    crs: CRS, minZoom: -2.25, maxZoom: 2.5, zoomSnap: 0.25, zoomDelta: 0.5, scrollWheelZoom: false,
    attributionControl: false, maxBounds: [[-H - 200, -200], [200, W + 200]], maxBoundsViscosity: 0.8
  });
  // Bump TILES_V whenever the tiles are regenerated, so browsers fetch the new ones instead of cached copies.
  const TILES_V = 3;
  // On Retina screens, show each 256 px tile in 128 CSS px (one level deeper), so the map is drawn at the
  // screen's real resolution instead of being stretched 2x.
  const RETINA = window.devicePixelRatio >= 1.5, TILE_CSS = RETINA ? 128 : 256;
  map.getContainer().style.setProperty("--tile", TILE_CSS + "px");
  L.tileLayer(`tiles/{z}/{x}/{y}.jpg?v=${TILES_V}`, {
    tileSize: TILE_CSS, zoomOffset: RETINA ? 1 : 0, minZoom: -3, maxZoom: 3,
    minNativeZoom: RETINA ? -3 : -2, maxNativeZoom: RETINA ? 1 : 2,
    bounds: IMG, noWrap: true, keepBuffer: 2, updateWhenZooming: false
  }).addTo(map);

  // The image's edges fade into --map-bg inside the tiles themselves (tools/tiles.swift), which costs nothing per frame.

  map.createPane("habitat").style.zIndex = 380;
  const habRenderer = L.canvas({ pane: "habitat", padding: 0.5 });
  const habLayer = L.layerGroup().addTo(map);
  const pinLayer = L.layerGroup().addTo(map);
  const planLayer = L.layerGroup().addTo(map);
  map.fitBounds([[-1480, 150], [-200, 1950]]);

  // Smooth zoom: the mouse wheel and trackpad pinch glide toward a target zoom in one continuous motion,
  // anchored at the cursor. Each frame uses Leaflet's pinch path (CSS transforms only); tiles load once it settles.
  (function smoothWheel() {
    let target = null, anchor = null, raf = 0;
    map.getContainer().addEventListener("wheel", (e) => {
      e.preventDefault();
      if (map._animatingZoom) return;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
      const k = e.ctrlKey ? 1 / 90 : 1 / 300; // pinch sends small deltas; a wheel notch sends ~100
      if (target === null) { target = map.getZoom(); map._stop(); map._moveStart(true, false); }
      target = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), target - dy * k));
      anchor = map.mouseEventToContainerPoint(e);
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: false });
    function step() {
      raf = 0;
      const z = map.getZoom(), z2 = Math.abs(target - z) < 0.003 ? target : z + (target - z) * 0.2;
      const half = map.getSize().divideBy(2);
      const offset = anchor.subtract(half).multiplyBy(1 - 1 / map.getZoomScale(z2, z));
      map._move(map.containerPointToLatLng(half.add(offset)), z2, { pinch: true, round: false });
      if (z2 === target) { target = null; map._moveEnd(true); return; }
      raf = requestAnimationFrame(step);
    }
  })();
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  // Habitats are drawn like a felt highlighter: the guide's dots melt into one shape with a slightly
  // wobbly edge (each dot's size varies a little), a translucent fill and a darker inked rim.
  // Two bumps per dot, added together like metaballs, so neighbours join with smooth, watery necks:
  // a wide one smooths the guide's 6-unit grid into soft edges, a narrow one keeps lone dots round.
  // Two detail levels: zoomed out, a much wider bump bridges small gaps into big, simple blobs (fine
  // detail there just reads as noise); zoomed in, a tighter one follows the guide closely.
  const HAB_R = 8, hlCache = new Map();
  // hole: gaps inside a blob smaller than this many square units are filled in, so blobs read as solid.
  const HAB_LOD = { far: { reach: 40, t: 12, blur: 3, hole: 5000 }, near: { reach: 26, t: 4, blur: 2, hole: 400 } };
  const lodFor = (z) => (z < 0.25 ? "far" : "near");
  function habRings(pts, lod) {
    const L_ = HAB_LOD[lod], dots = pts.map(([x, y]) => [x, y, 0, wobble(x, y)]);
    const wide = blobField(dots, L_.reach), narrow = blobField(dots, HAB_R * 1.6);
    const f = wide.f, n = narrow.f;
    for (let k = 0; k < f.length; k++) f[k] = f[k] / L_.t + n[k] / AREA_T;
    // Blur away what's left of the grid, then round the traced corners: no sharp points at any zoom.
    smoothField(f, wide.box, L_.blur);
    return blobRings(f, 1, wide.box).filter((r) => !isSmallHole(r, f, L_.hole)).map(chaikin);
  }
  // A ring is a hole if the side it encloses is empty. Its signed area says which side it encloses (the
  // left of travel when positive); sampling the field just to the left says whether that side is filled.
  function isSmallHole(r, f, minArea) {
    let a = 0;
    for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; }
    a /= 2;
    if (Math.abs(a) >= minArea) return false;
    let best = 0, bi = 0; // sample beside the ring's longest step, where the direction is most reliable
    for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length], d = Math.hypot(x2 - x1, y2 - y1); if (d > best) { best = d; bi = i; } }
    const [x1, y1] = r[bi], [x2, y2] = r[(bi + 1) % r.length];
    const mx = (x1 + x2) / 2 - ((y2 - y1) / best) * 1.5, my = (y1 + y2) / 2 + ((x2 - x1) / best) * 1.5;
    const leftFilled = f[Math.round(my / G) * FW + Math.round(mx / G)] > 1;
    return (a > 0) !== leftFilled;
  }
  function habShape(key, pts, lod) {
    const ck = key + "|" + lod;
    if (!hlCache.has(ck)) hlCache.set(ck, habRings(pts, lod));
    return hlCache.get(ck);
  }
  // Two passes of a 3x3 box blur, inside the given grid box only.
  function smoothField(f, [i0, i1, j0, j1], passes) {
    const tmp = new Float32Array(f.length);
    for (let p = 0; p < passes; p++) {
      for (let j = j0; j <= j1; j++) for (let i = i0 + 1; i < i1; i++) { const k = j * FW + i; tmp[k] = (f[k - 1] + f[k] + f[k + 1]) / 3; }
      for (let j = j0 + 1; j < j1; j++) for (let i = i0 + 1; i < i1; i++) { const k = j * FW + i; f[k] = (tmp[k - FW] + tmp[k] + tmp[k + FW]) / 3; }
    }
  }
  // One round of Chaikin corner cutting: each corner becomes two points a quarter of the way along its edges.
  function chaikin(r) {
    const out = [];
    for (let i = 0; i < r.length; i++) {
      const [ax, ay] = r[i], [bx, by] = r[(i + 1) % r.length];
      out.push([0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by], [0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by]);
    }
    return out;
  }
  const wobble = (x, y) => { let h = (x * 73856093) ^ (y * 19349663); h = (h ^ (h >>> 13)) * 1274126177; return 0.88 + 0.28 * (((h ^ (h >>> 16)) >>> 0) % 1000) / 1000; };
  let habShown = null; // { key, pts, lod } of the habitat on the map, to swap detail levels on zoom
  function drawPts(pts, key) {
    habLayer.clearLayers();
    habShown = null;
    if (!pts.length) return;
    const lod = lodFor(map.getZoom());
    habShown = { key, pts, lod };
    const rings = habShape(key, pts, lod);
    L.polygon(rings.map((r) => r.map(ll)), { renderer: habRenderer, color: "#b3261e", weight: 2, opacity: 0.55, fillColor: "#c8372a", fillOpacity: 0.42, lineJoin: "round", smoothFactor: 0.3, interactive: false }).addTo(habLayer);
  }
  map.on("zoomend", () => { if (habShown && lodFor(map.getZoom()) !== habShown.lod) drawPts(habShown.pts, habShown.key); });
  function drawHabitat(key, fit) {
    const h = key && HAB[key];
    drawPts(h ? h.pts : [], key);
    if (!h) return;
    if (fit) {
      const b = L.latLngBounds(h.pts.map(ll));
      map.flyToBounds(b.pad(0.15), { duration: 0.6, maxZoom: 0.5 });
    }
  }
  // Leaflet makes markers keyboard-focusable buttons but gives div icons no name; add one for screen readers.
  const named = (m, label) => m.on("add", () => m.getElement()?.setAttribute("aria-label", label));
  function drawPins() {
    pinLayer.clearLayers();
    if (st.ui.mode !== "legendary") return;
    for (const a of visible()) {
      const on = st.ui.pick === a.key;
      named(L.marker(ll(a.at), { icon: L.divIcon({ className: "", html: `<div class="leg-pin${on ? " on" : ""}"></div>`, iconSize: [16, 16] }), zIndexOffset: on ? 1000 : 0 }), `${a.name} start point`)
        .bindTooltip(`<b>${esc(a.name)}</b><br>${esc(a.note)}`, { direction: "top", offset: [0, -8] })
        .on("click", () => pick(a.key)).addTo(pinLayer);
    }
  }
  function legPin(key, on) {
    const d = window.LEGENDARY[key];
    return named(L.marker(ll(d.at), { icon: L.divIcon({ className: "", html: `<div class="leg-pin${on ? " on" : ""}"></div>`, iconSize: [16, 16] }), zIndexOffset: on ? 1000 : 0 }), `Legendary ${key} start point`)
      .bindTooltip(`<b>Legendary ${esc(key)}</b><br>${esc(d.note)}`, { direction: "top", offset: [0, -8] });
  }
  function drawMap(fit) {
    planLayer.clearLayers();
    hideTip(); if (st.ui.tab !== "tracker") shownPlan = null;
    // Hunting areas stay on the map in both tabs: full strength in the Journal, faint under the Wildlife tab's habitats.
    updateAreas(plan());
    map.getPane("areas").style.opacity = st.ui.tab === "tracker" ? 1 : 0.38;
    if (st.ui.tab === "tracker") { drawPlan(fit); return legend(); }
    if (st.ui.mode === "regular") drawHabitat(hover || st.ui.pick, fit && !hover);
    else habLayer.clearLayers();
    drawPins();
    if (fit && st.ui.mode === "legendary" && st.ui.pick) {
      const a = LEGENDS.find((x) => x.key === st.ui.pick);
      if (a) map.flyTo(ll(a.at), Math.max(map.getZoom(), 0.5), { duration: 0.6 });
    }
    legend();
  }
  map.on("click", (e) => {
    if (!e.originalEvent.altKey) return;
    const x = Math.round(e.latlng.lng), y = Math.round(-e.latlng.lat);
    toast(`[${x}, ${y}]`);
    navigator.clipboard?.writeText(`[${x}, ${y}]`).catch(() => {});
  });
  let tt;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 2500); }
  function legend() {
    if (st.ui.tab === "tracker") {
      const P = plan();
      $("#legend").innerHTML = !P.items.length ? `<span>Hunt a set in the Journal to see where to go</span><span class="hint">Alt+click copies coordinates</span>`
        : `${P.animals.length ? `<span class="heat-scale">Fewer<i class="ramp"></i>More</span><span><i class="area-pin mini">1</i>Best Areas</span>` : ""}${P.legs.length ? `<span><i class="leg-pin"></i>Legendary Start Point</span>` : ""}`;
      return;
    }
    const shown = st.ui.mode === "regular" ? (hover || st.ui.pick) : null;
    const left = st.ui.mode === "legendary"
      ? `<span><i class="leg-pin"></i>Legendary Start Point</span>`
      : shown ? `<span><i class="dot hab"></i>${esc(showName(shown))}</span>` : `<span>Pick an animal to see where it lives</span>`;
    const hunting = areaShape ? `<span class="heat-scale faint"><i class="ramp"></i>Hunting Areas</span>` : "";
    $("#legend").innerHTML = `${left}${hunting}<span class="hint">Alt+click copies coordinates</span>`;
  }

  // ---------- merged-circle shapes (hunting areas and habitats) ----------
  // Each circle adds a smooth bump that reaches 1.6x its radius; the shape is wherever the sum passes the value a
  // lone circle has at its own edge (AREA_T). Lone circles stay exact; near neighbours melt together with a soft neck.
  const G = 2, FW = Math.ceil(W / G) + 2, FH = Math.ceil(H / G) + 2; // field grid, in app units
  const AREA_T = Math.pow(1 - 1 / 2.56, 2);
  // circles: [x, y, heat, scale]. Returns the field, the heat-weighted field, and the grid box that holds them.
  function blobField(circles, reach) {
    const f = new Float32Array(FW * FH), ft = new Float32Array(FW * FH);
    let bi0 = FW, bi1 = 0, bj0 = FH, bj1 = 0;
    for (const [x, y, t = 0, sc = 1] of circles) {
      const rr = reach * sc;
      const i0 = Math.max(1, Math.floor((x - rr) / G)), i1 = Math.min(FW - 2, Math.ceil((x + rr) / G));
      const j0 = Math.max(1, Math.floor((y - rr) / G)), j1 = Math.min(FH - 2, Math.ceil((y + rr) / G));
      bi0 = Math.min(bi0, i0); bi1 = Math.max(bi1, i1); bj0 = Math.min(bj0, j0); bj1 = Math.max(bj1, j1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const d2 = ((i * G - x) ** 2 + (j * G - y) ** 2) / (rr * rr);
        if (d2 >= 1) continue;
        const g = (1 - d2) * (1 - d2), k = j * FW + i;
        f[k] += g; ft[k] += g * t;
      }
    }
    return { f, ft, box: [Math.max(0, bi0 - 1), Math.min(FW - 1, bi1 + 1), Math.max(0, bj0 - 1), Math.min(FH - 1, bj1 + 1)] };
  }
  // Marching squares: the closed outlines where the field crosses T, as rings of [x, y] in app units.
  function blobRings(f, T, [bi0, bi1, bj0, bj1]) {
    const pt = new Map(), next = new Map();
    const at = (a, b) => (T - a) / (b - a);
    const edgeH = (i, j) => { const k = 2 * (j * FW + i); if (!pt.has(k)) pt.set(k, [(i + at(f[j * FW + i], f[j * FW + i + 1])) * G, j * G]); return k; };
    const edgeV = (i, j) => { const k = 2 * (j * FW + i) + 1; if (!pt.has(k)) pt.set(k, [i * G, (j + at(f[j * FW + i], f[(j + 1) * FW + i])) * G]); return k; };
    const link = (a, b) => { (next.get(a) || next.set(a, []).get(a)).push(b); (next.get(b) || next.set(b, []).get(b)).push(a); };
    for (let j = bj0; j < bj1; j++) for (let i = bi0; i < bi1; i++) {
      const c = (f[j * FW + i] > T ? 1 : 0) | (f[j * FW + i + 1] > T ? 2 : 0) | (f[(j + 1) * FW + i + 1] > T ? 4 : 0) | (f[(j + 1) * FW + i] > T ? 8 : 0);
      if (c === 0 || c === 15) continue;
      const Tp = () => edgeH(i, j), B = () => edgeH(i, j + 1), Lf = () => edgeV(i, j), R = () => edgeV(i + 1, j);
      switch (c) {
        case 1: case 14: link(Lf(), Tp()); break;
        case 2: case 13: link(Tp(), R()); break;
        case 3: case 12: link(Lf(), R()); break;
        case 4: case 11: link(R(), B()); break;
        case 6: case 9: link(Tp(), B()); break;
        case 7: case 8: link(Lf(), B()); break;
        case 5: link(Lf(), Tp()); link(R(), B()); break;
        case 10: link(Tp(), R()); link(B(), Lf()); break;
      }
    }
    const rings = [], seen = new Set();
    for (const start of next.keys()) {
      if (seen.has(start)) continue;
      const ring = []; let prev = -1, cur = start;
      while (cur !== undefined && !seen.has(cur)) {
        seen.add(cur); ring.push(pt.get(cur));
        const n = next.get(cur); const nx = n[0] === prev ? n[1] : n[0];
        prev = cur; cur = nx;
      }
      if (ring.length > 2) rings.push(ring);
    }
    return rings;
  }

  // ---------- best areas for hunted items ----------
  // Each hunted animal's guide habitat becomes a soft "presence" field (blurred, 0..1) on a coarse grid.
  // Adding the fields gives, for every place, how many of the hunted animals live there: the heat map.
  const CELL = 5, GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL);
  const fieldCache = new Map();
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function boxBlur(src, r) {
    const tmp = new Float32Array(src.length), n = 2 * r + 1;
    for (let y = 0; y < GH; y++) {
      let acc = 0; const row = y * GW;
      for (let x = -r; x <= r; x++) acc += src[row + Math.min(GW - 1, Math.max(0, x))];
      for (let x = 0; x < GW; x++) {
        tmp[row + x] = acc / n;
        acc += src[row + Math.min(GW - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < GW; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[Math.min(GH - 1, Math.max(0, y)) * GW + x];
      for (let y = 0; y < GH; y++) {
        src[y * GW + x] = acc / n;
        acc += tmp[Math.min(GH - 1, y + r + 1) * GW + x] - tmp[Math.max(0, y - r) * GW + x];
      }
    }
  }
  function presence(animal) {
    if (fieldCache.has(animal)) return fieldCache.get(animal);
    const f = new Float32Array(GW * GH);
    for (const [x, y] of HAB[animal]?.pts || []) f[Math.min(GH - 1, (y / CELL) | 0) * GW + Math.min(GW - 1, (x / CELL) | 0)] = 1;
    for (let i = 0; i < 3; i++) boxBlur(f, 3);
    // Scale to the animal's own densest spot, so a rare animal with a small habitat counts as fully as a widespread one.
    // Anywhere it lives scores at least about 0.35, and the score climbs to 1 where it is densest, so density isn't lost.
    let max = 0; for (const v of f) if (v > max) max = v;
    for (let i = 0; i < f.length; i++) {
      const r = max ? f[i] / max : 0;
      f[i] = smooth(0.05, 0.16, r) * (0.35 + 0.65 * Math.pow(r, 0.7));
    }
    fieldCache.set(animal, f);
    return f;
  }
  // Presence of an animal at a map point: the best value within a small radius, so a spot placed slightly off still counts.
  function presenceAt(f, [x, y], r = 30) {
    let best = 0;
    const cx = (x / CELL) | 0, cy = (y / CELL) | 0, cr = Math.ceil(r / CELL);
    for (let j = Math.max(0, cy - cr); j <= Math.min(GH - 1, cy + cr); j++)
      for (let i = Math.max(0, cx - cr); i <= Math.min(GW - 1, cx + cr); i++) best = Math.max(best, f[j * GW + i]);
    return best;
  }
  function plan() { return planCache || (planCache = buildPlan()); }
  function buildPlan() {
    const items = ITEMS.filter((i) => status(i.id) === 1);
    const need = new Map(), legs = new Set();
    for (const it of items) for (const p of it.recipe) {
      if (p.kind === "L") legs.add(p.animal);
      else if (HAB[p.animal]) need.set(p.animal, (need.get(p.animal) || 0) + p.n);
    }
    const animals = [...need.keys()];
    const ranked = Object.entries(window.SPOTS).map(([spot, xy]) => {
      const here = animals.map((a) => [a, presenceAt(presence(a), xy)]).filter(([, v]) => v >= 0.3).sort((a, b) => b[1] - a[1]);
      return { spot, animals: here.map(([a]) => a), dense: new Set(here.filter(([, v]) => v >= 0.75).map(([a]) => a)), sum: here.reduce((s, [, v]) => s + v, 0) };
    }).filter((r) => r.animals.length).sort((a, b) => b.sum - a.sum || b.animals.length - a.animals.length || a.spot.localeCompare(b.spot));
    const placed = new Set(ranked.flatMap((r) => r.animals));
    return { items, animals, legs: [...legs].sort(), ranked, unplaced: animals.filter((a) => !placed.has(a)) };
  }
  // Heat palette, fewest to most of your animals: a softer, less saturated yellow at the very bottom, then
  // yellow, orange, red, and a deep, fully saturated dark red at the top.
  const THERMAL = [[0, [240, 218, 128]], [0.25, [242, 196, 58]], [0.5, [240, 134, 32]], [0.75, [208, 40, 24]], [1, [122, 6, 10]]];
  function thermal(t) {
    t = Math.min(1, Math.max(0, t));
    for (let i = 1; i < THERMAL.length; i++) {
      const [t1, c1] = THERMAL[i];
      if (t <= t1) {
        const [t0, c0] = THERMAL[i - 1], k = (t - t0) / (t1 - t0);
        return c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
      }
    }
    return THERMAL[THERMAL.length - 1][1];
  }
  // Best-area circles, merged like wax in a lava lamp. Each circle adds a smooth bump to a field, and the
  // merged shape is wherever the field passes the value a lone circle has at its edge: lone circles stay
  // exact, and circles that nearly touch grow a soft neck between them. All of it is drawn once per change
  // (a small color canvas, clipped by the shape's vector outline), so panning and zooming cost nothing extra.
  const AREA_RADIUS = 45, AREA_REACH = AREA_RADIUS * 1.6;
  const CP = 4; // color-pixel size of the area canvas, in app units
  map.createPane("areas").style.zIndex = 370;
  map.getPane("areas").style.pointerEvents = "none";
  const areaCanvas = document.createElement("canvas");
  areaCanvas.width = Math.ceil(W / CP); areaCanvas.height = Math.ceil(H / CP);
  // The merged outline, drawn into Leaflet's map canvas: clip to the outline, paint the small color canvas
  // through it, then ink a thin rim. It repaints only when a move ends; while moving, the canvas just slides.
  const areaRenderer = L.canvas({ pane: "areas", padding: 0.3 });
  const AreaShape = L.Polygon.extend({
    _updatePath() {
      const r = this._renderer, ctx = r._ctx;
      if (!r._drawing || !this._parts.length) return;
      ctx.save();
      ctx.beginPath();
      for (const part of this._parts) { part.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); }
      ctx.save();
      ctx.clip("evenodd");
      const a = this._map.latLngToLayerPoint([0, 0]), b = this._map.latLngToLayerPoint([-H, W]);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.drawImage(areaCanvas, a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.restore();
      ctx.globalAlpha = 0.5; ctx.strokeStyle = "#2e2418"; ctx.lineWidth = 1.25; ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    }
  });
  let areaShape = null;
  let areaKey = "";
  function updateAreas(P) {
    const maxSum = Math.max(0.001, ...P.ranked.map((r) => r.sum));
    const circles = P.ranked.map((r) => ({ x: window.SPOTS[r.spot][0], y: window.SPOTS[r.spot][1], t: r.sum / maxSum }));
    const key = circles.map((c) => `${c.x},${c.y},${c.t.toFixed(2)}`).join("|");
    if (key === areaKey) return;
    areaKey = key;
    if (areaShape) { areaShape.remove(); areaShape = null; }
    if (!circles.length) return;
    // 1. The field, and a heat-weighted field for blending colors where circles meet.
    const { f, ft, box } = blobField(circles.map((c) => [c.x, c.y, c.t]), AREA_REACH);
    // 2. Colors, a little past the outline so the clip edge never shows a gap.
    const ctx = areaCanvas.getContext("2d"), img = ctx.createImageData(areaCanvas.width, areaCanvas.height);
    for (let y = 0; y < areaCanvas.height; y++) for (let x = 0; x < areaCanvas.width; x++) {
      const k = Math.min(FH - 1, Math.round((y + 0.5) * CP / G)) * FW + Math.min(FW - 1, Math.round((x + 0.5) * CP / G));
      if (f[k] < AREA_T * 0.25) continue;
      const rgb = thermal(ft[k] / f[k]), o = (y * areaCanvas.width + x) * 4;
      // Hotter areas are also more solid: about 50% opacity at the bottom of the scale, 75% at the top.
      img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = Math.round(255 * (0.5 + 0.25 * ft[k] / f[k]));
    }
    ctx.putImageData(img, 0, 0);
    // 3. The outline, which clips the colors and carries the rim.
    const rings = blobRings(f, AREA_T, box);
    areaShape = new AreaShape(rings.map((r) => [r.map(ll)]), { renderer: areaRenderer, smoothFactor: 0.4, interactive: false }).addTo(map);
  }

  function renderPlan() {
    const el = $("#plan"), P = plan();
    if (!P.items.length) {
      el.innerHTML = `<div class="plan-hint">${ICON.bow}<span>Click the bow next to a set or item to hunt it. The best areas to go then show up here and on the map.</span></div>`;
      return;
    }
    const top = P.ranked.slice(0, 6);
    st.ui.areas = st.ui.areas.filter((s) => top.some((r) => r.spot === s));
    el.innerHTML = `<h2>Best Areas to Hunt <small>${P.animals.length} animal${P.animals.length === 1 ? "" : "s"} from ${P.items.length} item${P.items.length === 1 ? "" : "s"}</small></h2>
      ${top.length ? `<div class="list">${top.map((r, i) => `
        <button class="region${st.ui.areas.includes(r.spot) ? " on" : ""}" data-area="${esc(r.spot)}" aria-pressed="${st.ui.areas.includes(r.spot)}">
          <span class="rank">${i + 1}</span>
          <span><span class="name">${esc(r.spot)}</span><br><span class="what">${r.animals.map((a) => r.dense.has(a) ? `<b title="Dense here">${esc(showName(a))}</b>` : esc(showName(a))).join(", ")}</span></span>
          <span class="score" title="Hunted animals found here">${r.animals.length}/${P.animals.length}</span>
        </button>`).join("")}</div>` : ""}
      <p class="plan-note">Ranked by how many of your animals live in each area and how dense they are there. <b>Bold</b> animals are densest. Shift-click to pick several areas.</p>
      ${P.legs.length ? `<p class="plan-note"><b>Legendary:</b> ${esc(P.legs.join(", "))}, shown as pins on the map</p>` : ""}
      ${P.unplaced.length ? `<p class="plan-note"><b>Outside named areas:</b> ${esc(P.unplaced.map(showName).join(", "))}. Look these up in the Wildlife tab.</p>` : ""}`;
  }
  function drawPlan(fit) {
    habLayer.clearLayers(); pinLayer.clearLayers();
    const P = plan(), top = P.ranked.slice(0, 6);
    shownPlan = P;
    top.forEach((r, i) => {
      const on = st.ui.areas.includes(r.spot);
      named(L.marker(ll(window.SPOTS[r.spot]), { icon: L.divIcon({ className: "", html: `<div class="area-pin${on ? " on" : ""}">${i + 1}</div>`, iconSize: [22, 22] }), zIndexOffset: on ? 900 : 500 - i }), `Best area ${i + 1}: ${r.spot}`)
        .on("click", (e) => pickArea(r.spot, e.originalEvent.shiftKey)).addTo(planLayer);
    });
    for (const k of P.legs) if (window.LEGENDARY[k]) legPin(k, false).addTo(pinLayer);
    if (!fit) return;
    const sel = st.ui.areas.map((s) => window.SPOTS[s]);
    if (sel.length === 1) map.flyTo(ll(sel[0]), Math.max(map.getZoom(), 0.75), { duration: 0.6 });
    // Several areas: fit all their circles on screen, centered between them.
    else if (sel.length > 1) map.flyToBounds(L.latLngBounds(sel.flatMap(([x, y]) => [ll([x - AREA_RADIUS, y - AREA_RADIUS]), ll([x + AREA_RADIUS, y + AREA_RADIUS])])), { padding: [40, 40], maxZoom: 1.5, duration: 0.6 });
    else if (P.animals.length || P.legs.length) map.flyToBounds(L.latLngBounds(IMG).pad(-0.12), { duration: 0.6 });
  }
  // One shared tooltip for the areas: the area nearest the cursor wins, so overlapping areas never stack tooltips.
  let shownPlan = null, tipSpot = null;
  const areaTip = L.tooltip({ className: "area-tip", opacity: 1 });
  function spotAt(latlng) {
    if (st.ui.tab !== "tracker" || !shownPlan) return null;
    let best = null, bd = AREA_RADIUS;
    for (const r of shownPlan.ranked) {
      const [sx, sy] = window.SPOTS[r.spot], d = Math.hypot(latlng.lng - sx, -latlng.lat - sy);
      if (d <= bd) { bd = d; best = r; }
    }
    return best;
  }
  function hideTip() { if (tipSpot) { map.closeTooltip(areaTip); tipSpot = null; } map.getContainer().style.cursor = ""; }
  map.on("mousemove", (e) => {
    const r = spotAt(e.latlng);
    if (!r) return hideTip();
    map.getContainer().style.cursor = "pointer";
    if (tipSpot === r.spot) return;
    tipSpot = r.spot;
    const P = shownPlan, rank = P.ranked.indexOf(r) + 1, size = map.getSize();
    const p = map.latLngToContainerPoint(ll(window.SPOTS[r.spot]));
    // Open toward the roomiest side, and never wider than 35% of the map.
    const dir = p.x < size.x * 0.22 ? "right" : p.x > size.x * 0.78 ? "left" : p.y < size.y * 0.45 ? "bottom" : "top";
    areaTip.options.direction = dir;
    areaTip.options.offset = { top: [0, -16], bottom: [0, 16], left: [-16, 0], right: [16, 0] }[dir];
    areaTip.setLatLng(ll(window.SPOTS[r.spot])).setContent(`<div class="tip-body" style="max-width:${Math.round(size.x * 0.35)}px"><b>${rank}. ${esc(r.spot)}</b> · ${r.animals.length} of ${P.animals.length}<br>${esc(r.animals.map(showName).join(", "))}</div>`);
    map.openTooltip(areaTip);
  });
  map.on("mouseout", hideTip);
  map.on("click", (e) => { if (!e.originalEvent.altKey) { const r = spotAt(e.latlng); if (r) pickArea(r.spot, e.originalEvent.shiftKey); } });
  // A plain click picks just that area (or clears it if it was the only one); shift-click adds or removes it.
  function pickArea(spot, multi) {
    const a = st.ui.areas;
    if (multi) st.ui.areas = a.includes(spot) ? a.filter((s) => s !== spot) : [...a, spot];
    else st.ui.areas = a.length === 1 && a[0] === spot ? [] : [spot];
    save(); renderPlan(); renderAnimals(); drawMap(true);
  }

  // ---------- animals view ----------
  function visible() {
    const q = $("#aq").value.trim().toLowerCase();
    const list = st.ui.mode === "legendary" ? LEGENDS : ANIMALS;
    return list.filter((a) => (!st.ui.type || a.type === st.ui.type) && (!q || a.name.toLowerCase().includes(q)));
  }
  function renderTypes() {
    const list = st.ui.mode === "legendary" ? LEGENDS : ANIMALS;
    $("#types").innerHTML = TYPES.filter(([t]) => list.some((a) => a.type === t)).map(([t, plural]) =>
      `<button class="type" data-type="${t}" aria-pressed="${st.ui.type === t}" title="${plural}" aria-label="Show only ${plural.toLowerCase()}">${ICON[t]}</button>`).join("")
      + `<span class="type-label">${st.ui.type ? TYPES.find(([t]) => t === st.ui.type)[1] : "All Types"}</span>`;
  }
  function renderAnimals() {
    const rows = visible();
    const el = $("#animals");
    if (!rows.length) { el.innerHTML = `<div class="empty"><p>No animals match.</p></div>`; return; }
    const leg = st.ui.mode === "legendary";
    const row = (a) => `
      <button class="animal${st.ui.pick === a.key ? " on" : ""}" data-pick="${esc(a.key)}" aria-pressed="${st.ui.pick === a.key}">
        <span class="aicon">${ICON[a.type]}</span>
        <span><span class="aname">${esc(leg ? a.key : a.name)}</span>${leg ? `<br><span class="anote">${esc(a.note)}</span>` : ""}</span>
      </button>`;
    // Areas picked in the Journal's Best Areas: list the hunted animals found there first.
    const sel = !leg && st.ui.areas.length ? plan().ranked.filter((r) => st.ui.areas.includes(r.spot)) : [];
    const here = new Set(sel.flatMap((r) => r.animals));
    const near = rows.filter((a) => here.has(a.key));
    el.innerHTML = near.length
      ? `<h2>In Selected Areas <small>${esc(sel.map((r) => r.spot).join(", "))}</small></h2><div class="list">${near.map(row).join("")}</div>
         <h2>All Animals</h2><div class="list">${rows.map(row).join("")}</div>`
      : `<div class="list">${rows.map(row).join("")}</div>`;
  }
  function pick(key) {
    st.ui.pick = st.ui.pick === key ? null : key;
    save(); renderAnimals(); drawMap(true);
  }

  // ---------- tracker view ----------
  function renderItems() {
    const q = $("#q").value.trim().toLowerCase();
    const groups = new Map();
    for (const it of ITEMS) {
      if (!srcOn(it.src)) continue;
      if (!groups.has(it.group)) groups.set(it.group, { src: it.src, all: [], shown: [] });
      const g = groups.get(it.group); g.all.push(it);
      if (st.ui.hide && status(it.id) === 2) continue;
      const hay = (it.name + " " + it.group + " " + it.recipe.map(label).join(" ")).toLowerCase();
      if (q && !hay.includes(q)) continue;
      g.shown.push(it);
    }
    const out = [...groups].filter(([, g]) => g.shown.length);
    if (!out.length) { $("#items").innerHTML = `<div class="empty"><p>No items match.</p></div>`; return; }
    const both = new Set(out.map(([, g]) => g.src)).size > 1;
    $("#items").innerHTML = out.map(([name, g], i) => {
      const head = both && (i === 0 || out[i - 1][1].src !== g.src) ? `<h2 class="src-head">${g.src === "trapper" ? "Trapper" : "Pearson"}</h2>` : "";
      const done = g.all.filter((i) => status(i.id) === 2).length;
      const open = g.all.filter((i) => status(i.id) !== 2);
      const hunting = open.length > 0 && open.every((i) => status(i.id) === 1);
      const complete = done === g.all.length;
      return `${head}<div class="group">
        <div class="ghead">
          ${open.length ? `<button class="icon bow" data-huntset="${esc(name)}" aria-pressed="${hunting}" aria-label="Hunt for the whole ${esc(name)} set" title="${hunting ? "Stop hunting this set" : "Hunt this set"}">${ICON.bow}</button>` : `<span class="icon"></span>`}
          <h3>${esc(name)}</h3><span class="count">${done}/${g.all.length}</span>
        </div>
        <div class="list${hunting ? " set-hunting" : ""}">${g.shown.map((it) => {
          const s = status(it.id);
          return `<div class="item${s === 2 ? " done" : s === 1 ? " want" : ""}">
            ${s === 2 ? `<span class="icon"></span>` : `<button class="icon bow" data-hunt="${it.id}" aria-pressed="${s === 1}" aria-label="Hunt for ${esc(it.name)}" title="${s === 1 ? "Stop hunting" : "Hunt for this"}">${ICON.bow}</button>`}
            <div><div class="iname">${esc(it.name)}</div>
              <div class="recipe">${it.recipe.map((p) => (p.n > 1 ? p.n + "× " : "") + esc(label(p))).join(" · ")}</div>
              ${it.note ? `<div class="note">${esc(it.note)}</div>` : ""}</div>
            <button class="icon done-btn" data-done="${it.id}" aria-pressed="${s === 2}" aria-label="Mark ${esc(it.name)} crafted" title="Crafted"><span class="check">${ICON.check}</span></button>
          </div>`;
        }).join("")}</div>
        <button class="btn set-done" data-doneset="${esc(name)}">${complete ? "Mark Set Incomplete" : "Mark Set Complete"}</button>
      </div>`;
    }).join("");
  }
  const inGroup = (name) => ITEMS.filter((i) => i.group === name); // set names are unique across sources

  // ---------- shell ----------
  // Arrow keys move between the Wildlife and Journal tabs, as screen reader users expect from a tab list.
  $("[role=tablist]").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const tabs = [...e.currentTarget.querySelectorAll("[role=tab]")];
    const next = tabs[(tabs.indexOf(document.activeElement) + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    e.preventDefault(); next.focus(); setTab(next.dataset.tab);
  });
  function setTab(t) { st.ui.tab = t; save(); syncShell(); drawMap(t === "tracker"); }
  function syncShell() {
    for (const b of document.querySelectorAll("[data-tab]")) b.setAttribute("aria-selected", b.dataset.tab === st.ui.tab);
    $("#view-animals").hidden = st.ui.tab !== "animals";
    $("#view-tracker").hidden = st.ui.tab !== "tracker";
    for (const b of document.querySelectorAll("[data-mode]")) b.setAttribute("aria-pressed", b.dataset.mode === st.ui.mode);
    for (const b of document.querySelectorAll("[data-src]")) b.setAttribute("aria-pressed", st.ui.srcs.includes(b.dataset.src));
    $("#src-seg").classList.toggle("all", !st.ui.srcs.length);
    $("#hide-done").checked = st.ui.hide;
    const done = ITEMS.filter((i) => status(i.id) === 2).length;
    const hunting = ITEMS.filter((i) => status(i.id) === 1).length;
    $("#progress").textContent = `${done} of ${ITEMS.length} Crafted${hunting ? ` · Hunting ${hunting}` : ""}`;
  }
  function render() { syncShell(); renderTypes(); renderAnimals(); renderPlan(); renderItems(); drawMap(false); }
  // After the hunting or crafted marks change: refresh the list, the best areas and the map.
  function changed(fit) { save(); syncShell(); renderItems(); renderPlan(); renderAnimals(); drawMap(fit); }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.toggleTheme) { st.ui.theme = st.ui.theme === "dark" ? "light" : "dark"; save(); return applyTheme(); }
    if (d.tab) return setTab(d.tab);
    if (d.mode) { if (st.ui.mode !== d.mode) { st.ui.mode = d.mode; st.ui.pick = null; st.ui.type = null; } save(); syncShell(); renderTypes(); renderAnimals(); return drawMap(false); }
    if (d.type) { st.ui.type = st.ui.type === d.type ? null : d.type; save(); renderTypes(); renderAnimals(); return drawPins(); }
    if (d.pick) return pick(d.pick);
    if (d.src) { const s = st.ui.srcs; st.ui.srcs = s.includes(d.src) ? s.filter((x) => x !== d.src) : [...s, d.src]; save(); syncShell(); return renderItems(); }
    if (d.area) return pickArea(d.area, e.shiftKey);
    if (d.hunt) { setStatus(d.hunt, status(d.hunt) === 1 ? 0 : 1); return changed(true); }
    if (d.done) { setStatus(d.done, status(d.done) === 2 ? 0 : 2); return changed(false); }
    if (d.bulk === "hunt") { for (const i of ITEMS) if (srcOn(i.src) && status(i.id) !== 2) setStatus(i.id, 1); return changed(true); }
    if (d.bulk === "clear") { for (const i of ITEMS) if (status(i.id) === 1) setStatus(i.id, 0); st.ui.areas = []; return changed(true); }
    if (d.huntset) {
      const open = inGroup(d.huntset).filter((i) => status(i.id) !== 2);
      const on = !open.every((i) => status(i.id) === 1);
      for (const i of open) setStatus(i.id, on ? 1 : 0);
      return changed(true);
    }
    if (d.doneset) {
      const all = inGroup(d.doneset);
      const complete = all.every((i) => status(i.id) === 2);
      for (const i of all) setStatus(i.id, complete ? 0 : 2);
      return changed(false);
    }
  });
  const list = $("#animals");
  list.addEventListener("mouseover", (e) => {
    if (st.ui.mode !== "regular") return;
    const k = e.target.closest("[data-pick]")?.dataset.pick || null;
    if (k === hover) return;
    hover = k; drawHabitat(hover || st.ui.pick, false); legend();
  });
  list.addEventListener("mouseleave", () => { if (!hover) return; hover = null; drawHabitat(st.ui.pick, false); legend(); });
  $("#aq").addEventListener("input", () => { renderAnimals(); drawPins(); });
  $("#q").addEventListener("input", renderItems);
  $("#hide-done").addEventListener("change", (e) => { st.ui.hide = e.target.checked; save(); renderItems(); });
  window.addEventListener("storage", (e) => { if (e.key === KEY) location.reload(); });

  render();
  // Trace every habitat while the browser is idle, so hovering the list or hunting a set never waits on it.
  const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 50));
  // Density maps first (a few ms each, used by the Best Areas ranking), then the slower habitat outlines.
  const todo = [...Object.keys(HAB).map((k) => () => presence(k)), ...["far", "near"].flatMap((lod) => Object.keys(HAB).map((k) => () => habShape(k, HAB[k].pts, lod)))];
  (function warm(dl) {
    while (todo.length && dl.timeRemaining() > 2) todo.shift()();
    if (todo.length) idle(warm);
  })({ timeRemaining: () => 0 });
  if (st.ui.pick || st.ui.tab === "tracker") drawMap(true);
})();
