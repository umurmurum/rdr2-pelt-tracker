(() => {
  "use strict";
  const H = 1883, W = 2000;
  const KEY = "rdr2-pelt-tracker";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const svg = (inner, fill) => `<svg viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="${fill ? "none" : "currentColor"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  const ICON = {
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
  const KIND = { P: "pelt", L: "legendary pelt", F: "feather", C: "carcass", A: "antler" };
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
  const UI = { tab: "animals", mode: "regular", type: null, pick: null, src: "trapper", hide: false };
  let st = { s: {}, ui: { ...UI } };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.s) st = { s: raw.s, ui: { ...UI, ...raw.ui } };
  } catch (e) {}
  if (!["animals", "tracker"].includes(st.ui.tab)) st.ui.tab = "animals";
  if (!["trapper", "pearson"].includes(st.ui.src)) st.ui.src = "trapper";
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const status = (id) => st.s[id] || 0; // 0 none, 1 hunting, 2 crafted
  const setStatus = (id, v) => { if (v) st.s[id] = v; else delete st.s[id]; };
  let hover = null;

  // ---------- map ----------
  const ll = ([x, y]) => [-y, x];
  const IMG = [[-H, 0], [0, W]];
  const map = L.map("map", {
    crs: L.CRS.Simple, minZoom: -2, maxZoom: 3, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 90,
    attributionControl: false, maxBounds: [[-H - 200, -200], [200, W + 200]], maxBoundsViscosity: 0.8
  });
  L.tileLayer("tiles/{z}/{x}/{y}.jpg", {
    tileSize: 256, minZoom: -2, maxZoom: 3, minNativeZoom: -2, maxNativeZoom: 2,
    bounds: IMG, noWrap: true, keepBuffer: 3
  }).addTo(map);

  // Fade the map image's edges into the page background, so it never ends in a hard line.
  const PAD = 800, F = 240;
  const fade = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  fade.setAttribute("viewBox", `${-PAD} ${-PAD} ${W + 2 * PAD} ${H + 2 * PAD}`);
  fade.setAttribute("preserveAspectRatio", "none");
  const grad = (id, x1, y1, x2, y2) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
      <stop offset="0" class="fade-stop"/><stop offset="1" class="fade-stop" stop-opacity="0"/></linearGradient>`;
  fade.innerHTML = `<defs>${grad("fl", 0, 0, 1, 0)}${grad("fr", 1, 0, 0, 0)}${grad("ft", 0, 0, 0, 1)}${grad("fb", 0, 1, 0, 0)}</defs>
    <path class="fade-fill" fill-rule="evenodd" d="M${-PAD} ${-PAD}h${W + 2 * PAD}v${H + 2 * PAD}h${-(W + 2 * PAD)}z M0 0v${H}h${W}v${-H}z"/>
    <rect x="0" y="0" width="${F}" height="${H}" fill="url(#fl)"/><rect x="${W - F}" y="0" width="${F}" height="${H}" fill="url(#fr)"/>
    <rect x="0" y="0" width="${W}" height="${F}" fill="url(#ft)"/><rect x="0" y="${H - F}" width="${W}" height="${F}" fill="url(#fb)"/>`;
  map.createPane("fade").style.zIndex = 350;
  map.getPane("fade").style.pointerEvents = "none";
  L.svgOverlay(fade, [[-H - PAD, -PAD], [PAD, W + PAD]], { pane: "fade", interactive: false }).addTo(map);

  map.createPane("habitat").style.zIndex = 380;
  const habRenderer = L.canvas({ pane: "habitat", padding: 0.5 });
  const habLayer = L.layerGroup().addTo(map);
  const pinLayer = L.layerGroup().addTo(map);
  const planLayer = L.layerGroup().addTo(map);
  map.fitBounds([[-1480, 150], [-200, 1950]]);
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  function drawPts(pts) {
    habLayer.clearLayers();
    for (const p of pts) L.circle(ll(p), { radius: 8, stroke: false, fillOpacity: 1, fillColor: "#b3261e", renderer: habRenderer, interactive: false }).addTo(habLayer);
  }
  function drawHabitat(key, fit) {
    const h = key && HAB[key];
    drawPts(h ? h.pts : []);
    if (!h) return;
    if (fit) {
      const b = L.latLngBounds(h.pts.map(ll));
      map.flyToBounds(b.pad(0.15), { duration: 0.6, maxZoom: 0.5 });
    }
  }
  function drawPins() {
    pinLayer.clearLayers();
    if (st.ui.mode !== "legendary") return;
    for (const a of visible()) {
      const on = st.ui.pick === a.key;
      L.marker(ll(a.at), { icon: L.divIcon({ className: "", html: `<div class="leg-pin${on ? " on" : ""}"></div>`, iconSize: [16, 16] }), zIndexOffset: on ? 1000 : 0 })
        .bindTooltip(`<b>${esc(a.name)}</b><br>${esc(a.note)}`, { direction: "top", offset: [0, -8] })
        .on("click", () => pick(a.key)).addTo(pinLayer);
    }
  }
  function legPin(key, on) {
    const d = window.LEGENDARY[key];
    return L.marker(ll(d.at), { icon: L.divIcon({ className: "", html: `<div class="leg-pin${on ? " on" : ""}"></div>`, iconSize: [16, 16] }), zIndexOffset: on ? 1000 : 0 })
      .bindTooltip(`<b>Legendary ${esc(key)}</b><br>${esc(d.note)}`, { direction: "top", offset: [0, -8] });
  }
  function drawMap(fit) {
    planLayer.clearLayers();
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
      $("#legend").innerHTML = !P.items.length ? `<span>Hunt a set in the Tracker to see where to go</span><span class="hint">Alt+click copies coordinates</span>`
        : `${P.animals.length ? `<span class="heat-scale">Fewer<i class="ramp"></i>More of your ${P.animals.length} animals</span><span><i class="area-pin mini">1</i>Best areas</span>` : ""}${P.legs.length ? `<span><i class="leg-pin"></i>Legendary start point</span>` : ""}`;
      return;
    }
    const shown = st.ui.mode === "regular" ? (hover || st.ui.pick) : null;
    const left = st.ui.mode === "legendary"
      ? `<span><i class="leg-pin"></i>Legendary animal start point</span>`
      : shown ? `<span><i class="dot"></i>${esc(showName(shown))} habitat</span>` : `<span>Pick an animal to see where it lives</span>`;
    $("#legend").innerHTML = `${left}<span class="hint">Alt+click copies coordinates</span>`;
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
  function plan() {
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
  let area = null;
  // Thermal palette, coolest to hottest: blue, cyan, yellow, orange, red.
  const THERMAL = [[0, [46, 92, 230]], [0.3, [40, 196, 222]], [0.6, [246, 214, 60]], [0.8, [244, 140, 36]], [1, [214, 34, 26]]];
  function thermal(t) {
    t = Math.min(1, Math.max(0, t));
    for (let i = 1; i < THERMAL.length; i++) {
      const [t1, c1] = THERMAL[i];
      if (t <= t1) {
        const [t0, c0] = THERMAL[i - 1], k = (t - t0) / (t1 - t0);
        return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(",")})`;
      }
    }
    return "rgb(214,34,26)";
  }
  // Best-area circles live in their own SVG pane with a "goo" filter: blur, then a sharp alpha threshold.
  // Single circles stay crisp; circles that nearly touch melt together with a soft neck, like wax in a lava lamp.
  const AREA_RADIUS = 45;
  map.createPane("areas").style.zIndex = 370;
  const gooRenderer = L.svg({ pane: "areas", padding: 0.5 });
  map.addLayer(gooRenderer);
  const NS = "http://www.w3.org/2000/svg";
  gooRenderer._container.insertAdjacentHTML("afterbegin", `<defs><filter id="goo" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur"/>
    <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -11" result="goo"/>
    <feMorphology in="goo" operator="erode" radius="1.5" result="inner"/>
    <feComposite in="goo" in2="inner" operator="out" result="edge"/>
    <feComponentTransfer in="edge" result="rim"><feFuncR type="linear" slope="0.72"/><feFuncG type="linear" slope="0.72"/><feFuncB type="linear" slope="0.72"/></feComponentTransfer>
    <feComponentTransfer in="goo" result="fill"><feFuncA type="linear" slope="0.62"/></feComponentTransfer>
    <feMerge><feMergeNode in="fill"/><feMergeNode in="rim"/></feMerge>
  </filter></defs>`);
  gooRenderer._rootGroup.setAttribute("filter", "url(#goo)");
  // The blur is in screen pixels, so scale it with zoom to keep the same melt at every zoom level.
  function setGoo() {
    const px = AREA_RADIUS * Math.pow(2, map.getZoom());
    gooRenderer._container.querySelector("feGaussianBlur").setAttribute("stdDeviation", (px * 0.32).toFixed(1));
  }
  map.on("zoomend", setGoo); setGoo();
  function renderPlan() {
    const el = $("#plan"), P = plan();
    if (!P.items.length) {
      el.innerHTML = `<div class="plan-hint">${ICON.bow}<span>Click the bow next to a set or item to hunt it. The best areas to go then show up here and on the map.</span></div>`;
      return;
    }
    if (area && !P.ranked.some((r) => r.spot === area)) area = null;
    const top = P.ranked.slice(0, 6);
    el.innerHTML = `<h2>Best Areas to Hunt <small>${P.animals.length} animal${P.animals.length === 1 ? "" : "s"} from ${P.items.length} item${P.items.length === 1 ? "" : "s"}</small></h2>
      ${top.length ? `<div class="list">${top.map((r, i) => `
        <button class="region${area === r.spot ? " on" : ""}" data-area="${esc(r.spot)}">
          <span class="rank">${i + 1}</span>
          <span><span class="name">${esc(r.spot)}</span><br><span class="what">${r.animals.map((a) => r.dense.has(a) ? `<b title="Dense here">${esc(showName(a))}</b>` : esc(showName(a))).join(", ")}</span></span>
          <span class="score" title="Hunted animals found here">${r.animals.length}/${P.animals.length}</span>
        </button>`).join("")}</div>` : ""}
      <p class="plan-note">Ranked by how many of your animals live in each area and how dense they are there. <b>Bold</b> animals are densest.</p>
      ${P.legs.length ? `<p class="plan-note"><b>Legendary:</b> ${esc(P.legs.join(", "))}, shown as pins on the map</p>` : ""}
      ${P.unplaced.length ? `<p class="plan-note"><b>Outside named areas:</b> ${esc(P.unplaced.map(showName).join(", "))}. Look these up in the Animals tab.</p>` : ""}`;
  }
  function drawPlan(fit) {
    habLayer.clearLayers(); pinLayer.clearLayers();
    const P = plan(), top = P.ranked.slice(0, 6);
    const maxSum = Math.max(0.001, ...P.ranked.map((r) => r.sum));
    // Coolest first, so the hottest areas sit on top where circles overlap.
    [...P.ranked].reverse().forEach((r) => {
      const rank = P.ranked.indexOf(r) + 1;
      L.circle(ll(window.SPOTS[r.spot]), { radius: AREA_RADIUS, renderer: gooRenderer, stroke: false, fillColor: thermal(r.sum / maxSum), fillOpacity: 1 })
        .bindTooltip(`<b>${rank}. ${esc(r.spot)}</b><br>${r.animals.length} of ${P.animals.length}: ${esc(r.animals.map(showName).join(", "))}`, { direction: "top", sticky: true })
        .on("click", () => pickArea(r.spot)).addTo(planLayer);
    });
    top.forEach((r, i) => {
      const on = area === r.spot;
      L.marker(ll(window.SPOTS[r.spot]), { icon: L.divIcon({ className: "", html: `<div class="area-pin${on ? " on" : ""}">${i + 1}</div>`, iconSize: [22, 22] }), zIndexOffset: on ? 900 : 500 - i })
        .bindTooltip(`<b>${i + 1}. ${esc(r.spot)}</b><br>${r.animals.length} of ${P.animals.length}: ${esc(r.animals.map(showName).join(", "))}`, { direction: "top", offset: [0, -10] })
        .on("click", () => pickArea(r.spot)).addTo(planLayer);
    });
    for (const k of P.legs) if (window.LEGENDARY[k]) legPin(k, false).addTo(pinLayer);
    if (!fit) return;
    if (area) map.flyTo(ll(window.SPOTS[area]), Math.max(map.getZoom(), 0.75), { duration: 0.6 });
    else if (P.animals.length || P.legs.length) map.flyToBounds(L.latLngBounds(IMG).pad(-0.12), { duration: 0.6 });
  }
  function pickArea(spot) {
    area = area === spot ? null : spot;
    renderPlan(); drawMap(true);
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
    el.innerHTML = `<div class="list">${rows.map((a) => `
      <button class="animal${st.ui.pick === a.key ? " on" : ""}" data-pick="${esc(a.key)}" aria-pressed="${st.ui.pick === a.key}">
        <span class="aicon">${ICON[a.type]}</span>
        <span><span class="aname">${esc(leg ? a.key : a.name)}</span>${leg ? `<br><span class="anote">${esc(a.note)}</span>` : ""}</span>
      </button>`).join("")}</div>`;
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
      if (it.src !== st.ui.src) continue;
      if (!groups.has(it.group)) groups.set(it.group, { all: [], shown: [] });
      const g = groups.get(it.group); g.all.push(it);
      if (st.ui.hide && status(it.id) === 2) continue;
      const hay = (it.name + " " + it.group + " " + it.recipe.map(label).join(" ")).toLowerCase();
      if (q && !hay.includes(q)) continue;
      g.shown.push(it);
    }
    const out = [...groups].filter(([, g]) => g.shown.length);
    if (!out.length) { $("#items").innerHTML = `<div class="empty"><p>No items match.</p></div>`; return; }
    $("#items").innerHTML = out.map(([name, g]) => {
      const done = g.all.filter((i) => status(i.id) === 2).length;
      const open = g.all.filter((i) => status(i.id) !== 2);
      const hunting = open.length > 0 && open.every((i) => status(i.id) === 1);
      const complete = done === g.all.length;
      return `<div class="group">
        <div class="ghead">
          ${open.length ? `<button class="icon bow" data-huntset="${esc(name)}" aria-pressed="${hunting}" aria-label="Hunt for the whole ${esc(name)} set" title="${hunting ? "Stop hunting this set" : "Hunt this set"}">${ICON.bow}</button>` : `<span class="icon"></span>`}
          <h3>${esc(name)}</h3><span class="count">${done}/${g.all.length}</span>
        </div>
        <div class="list">${g.shown.map((it) => {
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
  const inGroup = (name) => ITEMS.filter((i) => i.src === st.ui.src && i.group === name);

  // ---------- shell ----------
  function setTab(t) { st.ui.tab = t; save(); syncShell(); drawMap(t === "tracker"); }
  function syncShell() {
    for (const b of document.querySelectorAll("[data-tab]")) b.setAttribute("aria-selected", b.dataset.tab === st.ui.tab);
    $("#view-animals").hidden = st.ui.tab !== "animals";
    $("#view-tracker").hidden = st.ui.tab !== "tracker";
    for (const b of document.querySelectorAll("[data-mode]")) b.setAttribute("aria-pressed", b.dataset.mode === st.ui.mode);
    for (const b of document.querySelectorAll("[data-src]")) b.setAttribute("aria-pressed", b.dataset.src === st.ui.src);
    $("#hide-done").checked = st.ui.hide;
    const done = ITEMS.filter((i) => status(i.id) === 2).length;
    const hunting = ITEMS.filter((i) => status(i.id) === 1).length;
    $("#progress").textContent = `${done} of ${ITEMS.length} crafted${hunting ? ` · hunting ${hunting}` : ""}`;
  }
  function render() { syncShell(); renderTypes(); renderAnimals(); renderPlan(); renderItems(); drawMap(false); }
  // After the hunting or crafted marks change: refresh the list, the best areas and the map.
  function changed(fit) { save(); syncShell(); renderItems(); renderPlan(); drawMap(fit); }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.tab) return setTab(d.tab);
    if (d.mode) { if (st.ui.mode !== d.mode) { st.ui.mode = d.mode; st.ui.pick = null; st.ui.type = null; } save(); syncShell(); renderTypes(); renderAnimals(); return drawMap(false); }
    if (d.type) { st.ui.type = st.ui.type === d.type ? null : d.type; save(); renderTypes(); renderAnimals(); return drawPins(); }
    if (d.pick) return pick(d.pick);
    if (d.src) { st.ui.src = d.src; save(); syncShell(); return renderItems(); }
    if (d.area) return pickArea(d.area);
    if (d.hunt) { setStatus(d.hunt, status(d.hunt) === 1 ? 0 : 1); return changed(true); }
    if (d.done) { setStatus(d.done, status(d.done) === 2 ? 0 : 2); return changed(false); }
    if (d.bulk === "hunt") { for (const i of ITEMS) if (i.src === st.ui.src && status(i.id) !== 2) setStatus(i.id, 1); return changed(true); }
    if (d.bulk === "clear") { for (const i of ITEMS) if (status(i.id) === 1) setStatus(i.id, 0); area = null; return changed(true); }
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
  if (st.ui.pick || st.ui.tab === "tracker") drawMap(true);
})();
