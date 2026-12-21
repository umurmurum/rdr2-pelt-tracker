(() => {
  "use strict";
  const W = 2000, H = 1883, KEY = "rdr2-pelt-tracker";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const svg = (inner, fill) => `<svg viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="${fill ? "none" : "currentColor"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  const ICON = {
    plus: svg('<path d="M12 5v14M5 12h14"/>'), minus: svg('<path d="M5 12h14"/>'),
    whole: svg('<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>'),
    stall: svg('<path d="M4 10v9.5h16V10"/><path d="M3 9.5L5 4h14l2 5.5c0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0z"/><path d="M9.5 19.5v-4h5v4"/>'),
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
  const parse = (s) => { const m = s.match(/^(?:(\d+)\s+)?(?:([LFCA]):)?(.+)$/); return { n: +(m[1] || 1), kind: m[2] || "P", animal: m[3] }; };
  const nameOf = (a) => window.NAMES[a] || a;
  const label = (p) => p.kind === "L" ? "Legendary " + p.animal : nameOf(p.animal) + " " + KIND[p.kind];
  const showName = (a) => a === "Bear" ? "Grizzly Bear" : a;
  const ITEMS = window.ITEMS.map(([src, group, name, recipe, extra = {}]) => ({ id: src + "/" + slug(name), src, group, name, ...extra, recipe: recipe.map(parse) }));
  const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));
  const HAB = window.HABITATS; // { animal: [type, packed points] }
  const ANIMALS = Object.keys(HAB).map((key) => ({ key, name: showName(key), type: HAB[key][0] })).sort((a, b) => a.name.localeCompare(b.name));
  const LEGENDS = Object.entries(window.LEGENDARY).map(([key, d]) => ({ key, name: "Legendary " + key, type: key === "Alligator" ? "Reptile" : "Mammal", ...d })).sort((a, b) => a.name.localeCompare(b.name));
  // Habitat points, unpacked on first use. See habitats.js for the format.
  const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", ptsCache = new Map();
  function points(animal) {
    if (ptsCache.has(animal)) return ptsCache.get(animal);
    const out = []; let x = 0, y = 0, col = true, n = 0;
    for (const ch of HAB[animal]?.[1] || "") {
      if (ch === ".") { col = true; continue; }
      const v = DIGITS.indexOf(ch); n += v; if (v === 61) continue;
      if (col) { x += n; y = 0; col = false; } else { y += n; out.push(x * 6, y * 6); }
      n = 0;
    }
    ptsCache.set(animal, out); return out;
  }
  // Which crafts use an animal ("L:" + name for legendaries).
  const USES = new Map();
  for (const it of ITEMS) for (const p of it.recipe) { const k = (p.kind === "L" ? "L:" : "") + p.animal; (USES.get(k) || USES.set(k, []).get(k)).push([it, p]); }

  // ---------- state (saved automatically) ----------
  const UI = { tab: "animals", mode: "regular", type: null, pick: null, srcs: [], areas: [], hide: false, theme: "light", stalls: true };
  let st;
  function load() {
    st = { s: {}, ui: { ...UI } };
    try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw && raw.s) st = { s: raw.s, ui: { ...UI, ...raw.ui } }; } catch (e) {}
    for (const [a, b] of Object.entries(window.RENAMED)) if (st.s[a]) { st.s[b] = st.s[b] || st.s[a]; delete st.s[a]; }
    const u = st.ui; delete u.src;
    if (!["animals", "tracker"].includes(u.tab)) u.tab = "animals";
    if (!["regular", "legendary"].includes(u.mode)) u.mode = "regular";
    if (!["light", "dark"].includes(u.theme)) u.theme = "light";
    u.srcs = Array.isArray(u.srcs) ? u.srcs.filter((s) => s === "trapper" || s === "pearson") : [];
    u.areas = Array.isArray(u.areas) ? u.areas.filter((s) => typeof s === "string") : [];
    if (u.pick && !(u.mode === "legendary" ? window.LEGENDARY[u.pick] : HAB[u.pick])) u.pick = null;
  }
  load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const status = (id) => st.s[id] || 0; // 0 none, 1 hunting, 2 crafted
  const setStatus = (id, v) => { if (v) st.s[id] = v; else delete st.s[id]; planCache = null; };
  const srcOn = (s) => !st.ui.srcs.length || st.ui.srcs.includes(s); // none picked means both
  let planCache = null, hover = null;

  // ---------- best areas for hunted items ----------
  // Each hunted animal's guide habitat becomes a soft "presence" field (blurred, 0 to 1) on a 5-unit grid. Added up,
  // the fields say how many of the hunted animals live around every point on the map. The areas are the peaks.
  const CELL = 5, GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL), AREA_R = 45, TOP = 6;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function boxBlur(src, r) {
    const tmp = new Float32Array(src.length), n = 2 * r + 1;
    for (let y = 0; y < GH; y++) { let acc = 0; const row = y * GW; for (let x = -r; x <= r; x++) acc += src[row + Math.max(0, x)]; for (let x = 0; x < GW; x++) { tmp[row + x] = acc / n; acc += src[row + Math.min(GW - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; } }
    for (let x = 0; x < GW; x++) { let acc = 0; for (let y = -r; y <= r; y++) acc += tmp[Math.max(0, y) * GW + x]; for (let y = 0; y < GH; y++) { src[y * GW + x] = acc / n; acc += tmp[Math.min(GH - 1, y + r + 1) * GW + x] - tmp[Math.max(0, y - r) * GW + x]; } }
  }
  const fieldCache = new Map();
  // f: presence at each cell. near: the best presence within about 30 units, so a hunter standing there counts it.
  function presence(animal) {
    let c = fieldCache.get(animal); if (c) return c;
    const f = new Float32Array(GW * GH), P = points(animal);
    for (let i = 0; i < P.length; i += 2) f[Math.min(GH - 1, (P[i + 1] / CELL) | 0) * GW + Math.min(GW - 1, (P[i] / CELL) | 0)] = 1;
    for (let i = 0; i < 3; i++) boxBlur(f, 3);
    // Scale to the animal's own densest spot, so a rare animal with a small habitat counts as fully as a widespread one.
    // Anywhere it lives scores at least about 0.35, and the score climbs to 1 where it is densest.
    let max = 0; for (const v of f) if (v > max) max = v;
    for (let i = 0; i < f.length; i++) { const r = max ? f[i] / max : 0; f[i] = smooth(.05, .16, r) * (.35 + .65 * Math.pow(r, .7)); }
    const R = 6, t = new Float32Array(f.length), near = new Float32Array(f.length);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let m = 0; for (let i = Math.max(0, x - R), e = Math.min(GW - 1, x + R); i <= e; i++) { const v = f[y * GW + i]; if (v > m) m = v; } t[y * GW + x] = m; }
    for (let y = 0; y < GH; y++) { const a = Math.max(0, y - R), e = Math.min(GH - 1, y + R); for (let x = 0; x < GW; x++) { let m = 0; for (let j = a; j <= e; j++) { const v = t[j * GW + x]; if (v > m) m = v; } near[y * GW + x] = m; } }
    c = { f, near }; fieldCache.set(animal, c); return c;
  }
  const cellAt = (x, y) => Math.min(GH - 1, Math.max(0, (y / CELL) | 0)) * GW + Math.min(GW - 1, Math.max(0, (x / CELL) | 0));
  const livingAt = (animals, k) => animals.map((a) => [a, presence(a).near[k]]).filter(([, v]) => v >= .3).sort((a, b) => b[1] - a[1]);

  // Names come from the map's own printed lettering: the nearest place, with a direction once it is a ride away.
  let places = [];
  const DIRS = ["East of", "Southeast of", "South of", "Southwest of", "West of", "Northwest of", "North of", "Northeast of"];
  function placeName(x, y, used) {
    const near = places.map((p) => [Math.hypot(p.x - x, p.y - y), p]).sort((a, b) => a[0] - b[0]);
    for (const [d, p] of near) {
      const n = d < 34 ? p.name : `${DIRS[Math.round(Math.atan2(y - p.y, x - p.x) / (Math.PI / 4) + 8) % 8]} ${p.name}`;
      if (!used?.has(n)) return n;
    }
    return `Area at ${Math.round(x)}, ${Math.round(y)}`;
  }
  const plan = () => planCache || (planCache = buildPlan());
  function buildPlan() {
    const items = ITEMS.filter((i) => status(i.id) === 1), need = new Set(), legs = new Set();
    for (const it of items) for (const p of it.recipe) { if (p.kind === "L") legs.add(p.animal); else if (HAB[p.animal]) need.add(p.animal); }
    const animals = [...need], areas = [], used = new Set(), covered = new Set();
    if (animals.length && places.length) {
      const sum = new Float32Array(GW * GH), pull = new Float32Array(GW * GH);
      for (const a of animals) { const { f, near } = presence(a); for (let k = 0; k < sum.length; k++) { const v = near[k]; if (v >= .3) sum[k] += v; pull[k] += f[k]; } }
      const score = (k) => sum[k] + .25 * pull[k];
      const add = (k) => {
        const x = (k % GW + .5) * CELL, y = (((k / GW) | 0) + .5) * CELL, here = livingAt(animals, k), name = placeName(x, y, used); used.add(name);
        for (const [a] of here) covered.add(a);
        areas.push({ spot: name, x, y, animals: here.map(([a]) => a), dense: new Set(here.filter(([, v]) => v >= .75).map(([a]) => a)), sum: here.reduce((s, [, v]) => s + v, 0) });
      };
      // Take the best point, clear a ring around it, repeat: strong, separate areas.
      const free = new Uint8Array(sum.length).fill(1); let first = 0;
      while (areas.length < 12) {
        let best = -1, bv = 0; for (let k = 0; k < sum.length; k++) if (free[k]) { const v = score(k); if (v > bv) { bv = v; best = k; } }
        if (best < 0 || bv < (first = first || bv) * .4) break;
        add(best); const cx = best % GW, cy = (best / GW) | 0, R = 22;
        for (let y = Math.max(0, cy - R); y <= Math.min(GH - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(GW - 1, cx + R); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= R * R) free[y * GW + x] = 0;
      }
      // Any hunted animal not found in those gets its own best place, so nothing is left out.
      for (const a of animals) if (!covered.has(a)) {
        // Of the spots where it is dense, take the one with the most other hunted animals around.
        const { f } = presence(a), good = (k) => f[k] < .75 ? f[k] : 1 + sum[k]; let best = 0;
        for (let k = 0; k < f.length; k++) if (good(k) > good(best)) best = k;
        add(best);
      }
      areas.sort((a, b) => b.sum - a.sum || b.animals.length - a.animals.length || a.spot.localeCompare(b.spot));
    }
    const inTop = new Set(areas.slice(0, TOP).flatMap((r) => r.animals));
    return { items, animals, legs: [...legs].sort(), areas, later: animals.filter((a) => !inTop.has(a)).map((a) => [a, areas.find((r) => r.animals.includes(a))]), cost: items.reduce((s, i) => s + (i.price || 0), 0) };
  }

  // ---------- map ----------
  const mobile = matchMedia("(max-width: 900px)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const mapEl = $("#map"), map = new window.HuntMap(mapEl, { onTap, onHover, onPin, onFrame: placeTip, canvasOnly: /[?&]canvas\b/.test(location.search) });
  window.huntMap = map; map.calm = calm.matches; calm.addEventListener("change", () => (map.calm = calm.matches));
  let ready = false, allAreas = false;

  function drawHabitat(key, fit) {
    map.setHabitat(key || null, key ? points(key) : null);
    if (!key || !fit) return;
    const P = points(key); let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
    for (let i = 0; i < P.length; i += 2) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); }
    map.fit([x0 - 25, y0 - 25, x1 + 25, y1 + 25], { max: 1.9 });
  }
  const legPin = (key, on, onClick) => ({ id: "l:" + key, cls: "leg", x: window.LEGENDARY[key].at[0], y: window.LEGENDARY[key].at[1], on, z: 30, label: `Legendary ${key} start point`, tip: `<b>Legendary ${esc(key)}</b>${esc(window.LEGENDARY[key].note)}`, onClick });
  function drawMap(fit) {
    if (!ready) return;
    const u = st.ui, P = plan(), journal = u.tab === "tracker", pins = [];
    if (!pinnedTip?.here) hideTip();
    // Hunting areas stay on the map in both tabs: full strength in the Journal, faint under the Wildlife tab's habitats.
    const shown = P.areas.slice(0, allAreas ? 99 : TOP), hi = Math.max(...shown.map((r) => r.sum)), span = Math.max(hi - Math.min(...shown.map((r) => r.sum)), hi * .35);
    map.setAreas(shown.map((r) => ({ x: r.x, y: r.y, t: 1 - .9 * (hi - r.sum) / span })), journal ? 1 : .38);
    if (journal) {
      drawHabitat(null);
      shown.forEach((r, i) => pins.push({ id: "a:" + r.spot, cls: "area", x: r.x, y: r.y, on: u.areas.includes(r.spot), toggle: true, z: 60 - i, html: i + 1, label: `Best area ${i + 1}: ${r.spot}`, area: r, tip: areaTip(r), onClick: (e) => pickArea(r.spot, e.shiftKey) }));
      for (const k of P.legs) if (window.LEGENDARY[k]) pins.push(legPin(k, false, () => showPin("l:" + k)));
    } else if (u.mode === "legendary") { drawHabitat(null); for (const a of visible()) pins.push({ ...legPin(a.key, u.pick === a.key, () => pick(a.key)), toggle: true }); }
    else drawHabitat(hover || u.pick, fit && !hover);
    if (u.stalls) window.TRAPPERS.forEach((t, i) => pins.push({ id: "t:" + i, cls: "stall", x: t.at[0], y: t.at[1], z: 10, html: ICON.stall, label: `Trapper, ${t.note}`, tip: `<b>${esc(t.name)}</b>${esc(t.note)}`, onClick: () => showPin("t:" + i) }));
    if (pinnedTip?.here) pins.push({ id: "here", cls: "here", x: pinnedTip.x, y: pinnedTip.y, z: 90, label: "Selected spot", onClick: hideTip });
    map.setPins(pins);
    legend();
    if (!fit) return;
    if (journal) {
      const sel = P.areas.filter((r) => u.areas.includes(r.spot));
      if (sel.length === 1) map.flyTo({ x: sel[0].x, y: sel[0].y, s: Math.max(map.s, 2.1) });
      else if (sel.length) map.fit([Math.min(...sel.map((r) => r.x)) - AREA_R, Math.min(...sel.map((r) => r.y)) - AREA_R, Math.max(...sel.map((r) => r.x)) + AREA_R, Math.max(...sel.map((r) => r.y)) + AREA_R], { pad: 40, max: 3.5 });
      else if (P.areas.length || P.legs.length) {
        const all = [...P.areas, ...P.legs.map((k) => ({ x: window.LEGENDARY[k].at[0], y: window.LEGENDARY[k].at[1] }))];
        map.fit([Math.min(...all.map((r) => r.x)) - 70, Math.min(...all.map((r) => r.y)) - 70, Math.max(...all.map((r) => r.x)) + 70, Math.max(...all.map((r) => r.y)) + 70], { max: 1.8 });
      }
    } else if (u.mode === "legendary" && u.pick) { const [x, y] = window.LEGENDARY[u.pick].at; map.flyTo({ x, y, s: Math.max(map.s, 2.4) }); }
  }
  function legend() {
    const u = st.ui, P = plan(), out = [];
    if (u.tab === "tracker") {
      if (P.areas.length) out.push(`<span>Fewer<i class="ramp"></i>More</span>`, `<span><i class="key-area">1</i>Best Areas</span>`);
      if (P.legs.length) out.push(`<span><i class="key-leg"></i>Legendary Start Point</span>`);
      if (!P.items.length) out.push(`<span>Hunt a set in the Journal to see where to go</span>`);
    } else {
      const shown = u.mode === "regular" ? hover || u.pick : null;
      out.push(u.mode === "legendary" ? `<span><i class="key-leg"></i>Legendary Start Point</span>` : shown ? `<span><i class="key-hab"></i>${esc(showName(shown))}</span>` : `<span>Pick an animal, or click the map to see what lives there</span>`);
      if (P.areas.length) out.push(`<span class="extra"><i class="ramp faint"></i>Hunting Areas</span>`);
    }
    if (u.stalls) out.push(`<span class="extra"><i class="key-stall">${ICON.stall}</i>Trapper</span>`);
    $("#legend").innerHTML = out.join("");
  }

  // One shared info card for pins, areas and spots on the map.
  let tipNow = null, pinnedTip = null;
  const tipEl = $("#tip");
  const areaTip = (r) => `<b>${plan().areas.indexOf(r) + 1}. ${esc(r.spot)}</b>${r.animals.length} of ${plan().animals.length} animals: ${esc(r.animals.map(showName).join(", "))}`;
  function showTip(t) { tipNow = t; tipEl.innerHTML = t.html; tipEl.classList.toggle("live", !!t.live); tipEl.hidden = false; tipEl.box = [tipEl.offsetWidth, tipEl.offsetHeight]; placeTip(); }
  function placeTip() {
    if (!tipNow) return;
    const [x, y] = map.toScreen(tipNow.x, tipNow.y), [w, h] = tipEl.box, f = map.insets, off = 20, L = f.l + 8, R = map.w - 8 - w, over = y - h - off > (mobile.matches ? 60 : 8);
    tipEl.style.transform = `translate(${Math.round(Math.max(L, Math.min(R, x - w / 2)))}px, ${Math.round(over ? y - h - off : y + off)}px)`;
    tipEl.style.visibility = x < f.l || x > map.w || y < 0 || y > map.h - f.b ? "hidden" : "";
  }
  function hideTip() { const had = pinnedTip?.here; tipNow = pinnedTip = null; tipEl.hidden = true; if (had) drawMap(false); }
  function onPin(p, on) { if (on && p.tip) showTip({ x: p.x, y: p.y, html: p.tip }); else if (!on) pinnedTip ? showTip(pinnedTip) : hideTip(); }
  function showPin(id) { const p = map.pins.get(id)?.p; if (p) { pinnedTip = { x: p.x, y: p.y, html: p.tip }; showTip(pinnedTip); } }
  function areaAt(x, y) { if (st.ui.tab !== "tracker") return null; let best = null, bd = AREA_R; for (const r of plan().areas.slice(0, allAreas ? 99 : TOP)) { const d = Math.hypot(r.x - x, r.y - y); if (d <= bd) { bd = d; best = r; } } return best; }
  let hoverArea = null;
  function onHover(x, y) {
    const r = x === null || x === undefined ? null : areaAt(x, y);
    if (r === hoverArea) return; hoverArea = r; mapEl.classList.toggle("pointing", !!r);
    if (r) showTip({ x: r.x, y: r.y, html: areaTip(r) }); else pinnedTip ? showTip(pinnedTip) : hideTip();
  }
  function onTap(x, y, e) {
    if (e.altKey) { const c = `[${Math.round(x)}, ${Math.round(y)}]`; navigator.clipboard?.writeText(c).catch(() => {}); return toast(`Copied ${c}`); }
    const r = areaAt(x, y); if (r) return pickArea(r.spot, e.shiftKey);
    if (pinnedTip) return hideTip();
    // Anywhere else: what lives here?
    if (x < 0 || y < 0 || x > W || y > H) return;
    const here = livingAt(ANIMALS.map((a) => a.key), cellAt(x, y)).slice(0, 14); if (!here.length) return;
    pinnedTip = { here: true, live: true, x, y, html: `<b>${esc(placeName(x, y))}</b>Animals that live here, densest first<div class="tip-list">${here.map(([a]) => `<button data-goto="${esc(a)}">${esc(showName(a))}</button>`).join("")}</div>` };
    drawMap(false); showTip(pinnedTip);
  }

  // ---------- toast, with undo for changes that touch many items ----------
  let toastTimer;
  function toast(msg, undo) {
    const t = $("#toast"); t.hidden = true; t.textContent = msg; void t.offsetWidth;
    if (undo) { const b = document.createElement("button"); b.textContent = "Undo"; b.onclick = () => { st.s = undo.s; st.ui.areas = undo.areas; planCache = null; t.hidden = true; changed(true); }; t.append(b); }
    t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), undo ? 7000 : 2500);
  }
  const snapshot = () => ({ s: { ...st.s }, areas: [...st.ui.areas] });

  // ---------- best areas list ----------
  function renderPlan() {
    const el = $("#plan"), P = plan();
    if (!P.items.length) { el.innerHTML = `<div class="plan-hint">${ICON.bow}<span>Click the bow next to a set or item to hunt it. The best areas to go then show up here and on the map.</span></div>`; return; }
    if (!ready) { el.innerHTML = `<h2>Best Areas to Hunt</h2>`; return; } // area names come with the map
    const shown = P.areas.slice(0, allAreas ? 99 : TOP), on = (r) => st.ui.areas.includes(r.spot);
    const was = st.ui.areas.length; st.ui.areas = st.ui.areas.filter((s) => P.areas.some((r) => r.spot === s)); if (was !== st.ui.areas.length) save();
    el.innerHTML = `<h2>${P.areas.length ? "Best Areas to Hunt" : "Hunting"} <small>${P.animals.length ? `${P.animals.length} animal${P.animals.length === 1 ? "" : "s"} for ` : ""}${P.items.length} item${P.items.length === 1 ? "" : "s"}${P.cost ? `, $${P.cost} to buy` : ""}</small></h2>
      ${shown.length ? `<div class="list">${shown.map((r, i) => `<button class="region${on(r) ? " on" : ""}" data-area="${esc(r.spot)}" aria-pressed="${on(r)}"><span class="rank">${i + 1}</span><span><span class="name">${esc(r.spot)}</span><span class="what">${r.animals.map((a) => r.dense.has(a) ? `<b title="Dense here">${esc(showName(a))}</b>` : esc(showName(a))).join(", ")}</span></span><span class="score" title="Hunted animals found here">${r.animals.length}/${P.animals.length}</span></button>`).join("")}</div>
      ${P.areas.length > TOP ? `<button class="set-done plan-more" data-more="1">${allAreas ? "Show Top Areas Only" : `Show All ${P.areas.length} Areas`}</button>` : ""}
      <p class="plan-note">Ranked by how many of your animals live there and how dense they are. <b>Bold</b> animals are densest. ${matchMedia("(pointer: coarse)").matches ? "" : "Shift-click to pick several areas."}</p>` : ""}
      ${!allAreas && P.later.length ? `<p class="plan-note"><b>Elsewhere:</b> ${P.later.map(([a, r]) => `${esc(showName(a))} (${esc(r.spot)})`).join(", ")}</p>` : ""}
      ${P.legs.length ? `<p class="plan-note"><b>Legendary:</b> ${esc(P.legs.join(", "))}, shown as pins on the map</p>` : ""}`;
  }
  // A plain click picks just that area (or clears it if it was the only one); shift-click adds or removes it.
  function pickArea(spot, multi) {
    const a = st.ui.areas;
    st.ui.areas = multi ? (a.includes(spot) ? a.filter((s) => s !== spot) : [...a, spot]) : a.length === 1 && a[0] === spot ? [] : [spot];
    save(); if (mobile.matches && sheet.at === "full") sheet.to("half"); renderPlan(); renderNear(); drawMap(true);
  }

  // ---------- wildlife ----------
  const leg = () => st.ui.mode === "legendary";
  function visible() {
    const q = $("#aq").value.trim().toLowerCase();
    return (leg() ? LEGENDS : ANIMALS).filter((a) => (!st.ui.type || a.type === st.ui.type) && (!q || a.name.toLowerCase().includes(q) || nameOf(a.key).toLowerCase().includes(q)));
  }
  function renderTypes() {
    const list = leg() ? LEGENDS : ANIMALS;
    $("#types").innerHTML = TYPES.filter(([t]) => list.some((a) => a.type === t)).map(([t, plural]) => `<button class="type" data-type="${t}" aria-pressed="${st.ui.type === t}" title="${plural}" aria-label="Show only ${plural.toLowerCase()}">${ICON[t]}</button>`).join("") + `<span class="type-label">${st.ui.type ? TYPES.find(([t]) => t === st.ui.type)[1] : "All Types"}</span>`;
  }
  const row = (a) => {
    const n = (USES.get((leg() ? "L:" : "") + a.key) || []).length;
    return `<div data-row="${esc(a.key)}"><button class="animal" data-pick="${esc(a.key)}" aria-pressed="false">${ICON[a.type]}<span class="aname">${esc(leg() ? a.key : a.name)}${leg() ? `<span class="anote">${esc(a.note)}</span>` : ""}</span>${n ? `<span class="uses">${n} craft${n === 1 ? "" : "s"}</span>` : ""}</button></div>`;
  };
  function renderAnimals() {
    const rows = visible();
    $("#animals").innerHTML = (rows.length ? `<h2>${leg() ? "Legendary Animals" : "All Animals"}</h2><div class="list">${rows.map(row).join("")}</div>` : `<div class="empty"><p>No animals match.</p><button class="btn" data-reset="animals">Clear Filters</button></div>`);
    renderNear(); syncPick();
  }
  // Areas picked in the Journal's Best Areas: list the hunted animals found there first.
  function renderNear() {
    const sel = !leg() && st.ui.areas.length && ready ? plan().areas.filter((r) => st.ui.areas.includes(r.spot)) : [], here = new Set(sel.flatMap((r) => r.animals)), near = visible().filter((a) => here.has(a.key));
    $("#near").innerHTML = near.length ? `<h2>In Selected Areas <small>${esc(sel.map((r) => r.spot).join(", "))}</small></h2><div class="list">${near.map(row).join("")}</div>` : "";
    syncPick();
  }
  function syncPick() {
    let first = true; const k = st.ui.pick;
    for (const el of document.querySelectorAll("[data-row]")) {
      const on = el.dataset.row === k; el.classList.toggle("on", on); el.firstElementChild.setAttribute("aria-pressed", on); const more = el.querySelector(".more");
      if (on && first) { first = false; const html = uses(k); if (more) more.outerHTML = html; else el.insertAdjacentHTML("beforeend", html); } else more?.remove();
    }
  }
  function uses(key) {
    const list = USES.get((leg() ? "L:" : "") + key) || [];
    if (!list.length) return `<div class="more"><p>Not needed for any craft.</p></div>`;
    return `<div class="more"><p>Used In</p>${list.map(([it, p]) => { const s = status(it.id); return `<div class="use${s === 2 ? " done" : ""}"><span>${esc(it.name)}</span><small>${p.n > 1 ? p.n + "× " : ""}${KIND[p.kind].replace("Legendary ", "")}</small><button class="bow" data-hunt="${it.id}" aria-pressed="${s === 1}" aria-label="Hunt for ${esc(it.name)}">${ICON.bow}</button></div>`; }).join("")}</div>`;
  }
  function pick(key, go) {
    st.ui.pick = !go && st.ui.pick === key ? null : key; hover = null;
    save(); syncPick(); if (mobile.matches && st.ui.pick && sheet.at !== "peek") sheet.to("half"); drawMap(true);
    if (go) document.querySelector(`#animals [data-row="${CSS.escape(key)}"]`)?.scrollIntoView({ block: "nearest" });
  }
  // Jump to an animal from a recipe, an area or the map.
  function goTo(key, mode) {
    const u = st.ui; $("#aq").value = ""; u.type = null; u.mode = mode; u.tab = "animals"; pinnedTip = null; tipNow = null; tipEl.hidden = true; if (mobile.matches && sheet.at === "full") sheet.to("half");
    syncShell(); renderTypes(); renderAnimals(); pick(key, true);
  }

  // ---------- journal: built once, then only changed rows are touched ----------
  const rowsById = new Map(), groups = [];
  const canFind = (p) => p.kind === "L" ? window.LEGENDARY[p.animal] : HAB[p.animal];
  function buildItems() {
    const byGroup = new Map(); for (const it of ITEMS) (byGroup.get(it.group) || byGroup.set(it.group, []).get(it.group)).push(it);
    $("#items").innerHTML = ["trapper", "pearson"].map((src) => `<section data-section="${src}"><h2 class="src-head">${src === "trapper" ? "Trapper" : "Pearson"}</h2>${[...byGroup].filter(([, a]) => a[0].src === src).map(([name, all]) => `<div class="group" data-group="${esc(name)}">
      <div class="ghead"><button class="bow" data-huntset="${esc(name)}" aria-label="Hunt for the whole ${esc(name)} set">${ICON.bow}</button><h3>${esc(name)}</h3><span class="count"></span></div>
      <div class="list">${all.map((it) => `<div class="item" data-item="${it.id}"><button class="bow" data-hunt="${it.id}" aria-label="Hunt for ${esc(it.name)}">${ICON.bow}</button>
        <div><div class="iname"><span>${esc(it.name)}</span>${it.price ? `<span class="price">$${it.price}</span>` : ""}</div><div class="recipe">${it.recipe.map((p) => { const t = (p.n > 1 ? p.n + "× " : "") + esc(label(p)); return canFind(p) ? `<button class="part" data-part="${esc(p.animal)}" data-kind="${p.kind}" title="Show on the map">${t}</button>` : `<span>${t}</span>`; }).join("")}</div>${it.note ? `<div class="note">${esc(it.note)}</div>` : ""}</div>
        <button class="done-btn" data-done="${it.id}" aria-label="Mark ${esc(it.name)} crafted" title="Crafted"><span class="check">${ICON.check}</span></button></div>`).join("")}</div>
      <button class="set-done" data-doneset="${esc(name)}"></button></div>`).join("")}</section>`).join("") + `<div class="empty" id="no-items" hidden><p>No items match.</p><button class="btn" data-reset="items">Clear Filters</button></div>`;
    for (const el of document.querySelectorAll("[data-item]")) { const it = BY_ID.get(el.dataset.item); rowsById.set(it.id, { it, el, s: -1, hunt: el.firstElementChild, done: el.lastElementChild, hay: (it.name + " " + it.group + " " + it.recipe.map(label).join(" ")).toLowerCase() }); }
    for (const el of document.querySelectorAll("[data-group]")) { const all = byGroup.get(el.dataset.group); groups.push({ el, all, src: all[0].src, bow: el.querySelector(".ghead .bow"), count: el.querySelector(".count"), btn: el.querySelector(".set-done") }); }
  }
  const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function syncItems() {
    const q = $("#q").value.trim().toLowerCase(), any = { trapper: false, pearson: false };
    for (const r of rowsById.values()) { const s = status(r.it.id); if (r.s !== s) { r.s = s; r.el.classList.toggle("want", s === 1); r.el.classList.toggle("done", s === 2); r.hunt.setAttribute("aria-pressed", s === 1); r.done.setAttribute("aria-pressed", s === 2); r.hunt.title = s === 1 ? "Stop hunting" : "Hunt for this"; } r.show = srcOn(r.it.src) && !(st.ui.hide && s === 2) && (!q || r.hay.includes(q)); if (r.el.hidden === r.show) r.el.hidden = !r.show; }
    for (const g of groups) {
      const show = g.all.some((i) => rowsById.get(i.id).show), done = g.all.filter((i) => status(i.id) === 2).length, open = g.all.filter((i) => status(i.id) !== 2), hunting = open.length > 0 && open.every((i) => status(i.id) === 1);
      g.el.hidden = !show; if (show) any[g.src] = true; g.el.classList.toggle("complete", !open.length); g.el.classList.toggle("set-hunting", hunting); g.bow.setAttribute("aria-pressed", hunting); g.bow.title = hunting ? "Stop hunting this set" : "Hunt this set";
      setText(g.count, `${done}/${g.all.length}`); setText(g.btn, open.length ? "Mark Set Complete" : "Mark Set Incomplete");
    }
    for (const el of document.querySelectorAll("[data-section]")) { el.hidden = !any[el.dataset.section]; el.firstElementChild.hidden = !(any.trapper && any.pearson); }
    $("#no-items").hidden = any.trapper || any.pearson;
  }

  // ---------- sheet (small screens) ----------
  const panel = $("#panel"), sheet = {
    at: "half", y: 0,
    stops() { const h = panel.offsetHeight, top = $("#sheet-top").offsetHeight; return { full: 0, half: Math.round(h - Math.max(top + 90, innerHeight * .5)), peek: h - top }; },
    set(y) { this.y = y; panel.style.setProperty("--sheet-y", y + "px"); },
    to(at) { this.at = at; const y = this.stops()[at]; this.set(y); panel.style.setProperty("--sheet-hidden", y + "px"); $("#grip").setAttribute("aria-expanded", at !== "peek"); insets(); }
  };
  function insets() {
    if (mobile.matches) { const vis = Math.min(panel.offsetHeight - sheet.stops()[sheet.at === "full" ? "half" : sheet.at], innerHeight * .6); map.insets = { l: 0, t: 56, r: 0, b: vis }; }
    else map.insets = { l: panel.offsetWidth + 14, t: 0, r: 0, b: 0 };
  }
  (() => {
    const top = $("#sheet-top"); let d = null;
    top.addEventListener("pointerdown", (e) => { if (mobile.matches) d = { id: e.pointerId, y0: e.clientY, from: sheet.y, t: e.timeStamp, y: e.clientY, v: 0, on: false }; });
    top.addEventListener("pointermove", (e) => {
      if (!d || e.pointerId !== d.id) return; const dy = e.clientY - d.y0;
      if (!d.on && Math.abs(dy) < 6) return; if (!d.on) { d.on = true; try { top.setPointerCapture(e.pointerId); } catch (x) {} panel.classList.add("dragging"); }
      d.v = .6 * d.v + .4 * (e.clientY - d.y) / Math.max(1, e.timeStamp - d.t); d.y = e.clientY; d.t = e.timeStamp; const s = sheet.stops(), y = d.from + dy; sheet.set(y < 0 ? y / 4 : Math.min(y, s.peek + 20));
    });
    const end = () => {
      if (!d) return; const g = d; d = null; if (!g.on) return; panel.classList.remove("dragging"); top.dragged = performance.now();
      const s = sheet.stops(), goal = sheet.y + Math.max(-170, Math.min(170, g.v * 220)); sheet.to(Object.keys(s).reduce((a, b) => Math.abs(s[b] - goal) < Math.abs(s[a] - goal) ? b : a));
    };
    top.addEventListener("pointerup", end); top.addEventListener("pointercancel", end);
    top.addEventListener("click", (e) => { if (performance.now() - (top.dragged || -1e4) < 250) { e.stopPropagation(); e.preventDefault(); } }, true);
    $("#grip").addEventListener("click", () => sheet.to(sheet.at === "half" ? "full" : "half"));
    for (const i of document.querySelectorAll('input[type="search"]')) i.addEventListener("focus", () => { if (mobile.matches) sheet.to("full"); });
    const fitPanel = () => { if (mobile.matches) sheet.to(sheet.at); else insets(); }; addEventListener("resize", fitPanel); mobile.addEventListener("change", fitPanel);
  })();

  // ---------- shell ----------
  $("#controls").innerHTML = `<button class="zoom" data-map="in" aria-label="Zoom in" title="Zoom In">${ICON.plus}</button><button class="zoom" data-map="out" aria-label="Zoom out" title="Zoom Out">${ICON.minus}</button><button data-map="home" aria-label="Show the whole map" title="Whole Map">${ICON.whole}</button><button data-map="stalls" aria-label="Show trappers" title="Trappers">${ICON.stall}</button><button data-map="theme" id="theme"></button>`;
  // The button shows where it takes you: a moon in light mode, a sun in dark mode.
  function applyTheme() {
    const dark = st.ui.theme === "dark", b = $("#theme"); if (dark) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme;
    b.innerHTML = dark ? ICON.sun : ICON.moon; b.title = dark ? "Light Mode" : "Dark Mode"; b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    $('meta[name="theme-color"]').content = dark ? "#1d1914" : "#ead6b4"; map.setTheme(st.ui.theme);
  }
  function syncShell() {
    const u = st.ui;
    for (const b of document.querySelectorAll("[data-tab]")) { const on = b.dataset.tab === u.tab; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; }
    $("#view-animals").hidden = u.tab !== "animals"; $("#view-tracker").hidden = u.tab !== "tracker";
    for (const b of document.querySelectorAll("[data-mode]")) b.setAttribute("aria-pressed", b.dataset.mode === u.mode);
    for (const b of document.querySelectorAll("[data-src]")) b.setAttribute("aria-pressed", u.srcs.includes(b.dataset.src));
    $("#src-seg").classList.toggle("all", !u.srcs.length); $("#hide-done").checked = u.hide; $('[data-map="stalls"]').setAttribute("aria-pressed", u.stalls);
    let done = 0, hunting = 0; for (const i of ITEMS) { const s = status(i.id); if (s === 2) done++; else if (s === 1) hunting++; }
    setText($("#progress"), `${done} of ${ITEMS.length} Crafted`); setText($("#hunting"), hunting ? `Hunting ${hunting}` : "");
    $("#bar-done").style.maxWidth = 100 * done / ITEMS.length + "%"; $("#bar-hunt").style.maxWidth = 100 * hunting / ITEMS.length + "%"; $('[data-bulk="clear"]').disabled = !hunting;
  }
  function setTab(t) { const move = st.ui.tab !== t; st.ui.tab = t; pinnedTip = null; save(); syncShell(); if (mobile.matches && sheet.at === "peek") sheet.to("half"); if (move) drawMap(t === "tracker"); }
  function render() { applyTheme(); syncShell(); renderTypes(); renderAnimals(); renderPlan(); syncItems(); drawMap(false); }
  // After hunting or crafted marks change: refresh the lists now, then the areas and the map.
  let pending = 0;
  function changed(fit) { save(); syncShell(); syncItems(); syncPick(); cancelAnimationFrame(pending); pending = requestAnimationFrame(() => { renderPlan(); renderNear(); drawMap(fit); }); }
  const inGroup = (name) => ITEMS.filter((i) => i.group === name); // set names are unique across sources

  // Arrow keys move between the Wildlife and Journal tabs, as screen reader users expect from a tab list.
  $("[role=tablist]").addEventListener("keydown", (e) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; const next = $(`[data-tab="${st.ui.tab === "animals" ? "tracker" : "animals"}"]`); e.preventDefault(); setTab(next.dataset.tab); next.focus(); });
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
    if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) { e.preventDefault(); (st.ui.tab === "animals" ? $("#aq") : $("#q")).focus(); }
    else if (e.key === "Escape") { if (typing) e.target.blur(); else if (tipNow) hideTip(); else if (st.ui.tab === "animals" && st.ui.pick) { st.ui.pick = null; save(); syncPick(); drawMap(false); } }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset, u = st.ui;
    if (d.tab) return setTab(d.tab);
    if (d.map) {
      if (d.map === "in") return map.zoomBy(1.7); if (d.map === "out") return map.zoomBy(1 / 1.7); if (d.map === "home") return map.home();
      if (d.map === "stalls") { u.stalls = !u.stalls; save(); syncShell(); return drawMap(false); }
      u.theme = u.theme === "dark" ? "light" : "dark"; save(); return applyTheme();
    }
    if (d.mode) { if (u.mode !== d.mode) { u.mode = d.mode; u.pick = null; u.type = null; } save(); syncShell(); renderTypes(); renderAnimals(); return drawMap(false); }
    if (d.type) { u.type = u.type === d.type ? null : d.type; save(); renderTypes(); renderAnimals(); return drawMap(false); }
    if (d.pick) return pick(d.pick);
    if (d.part) return goTo(d.part, d.kind === "L" ? "legendary" : "regular");
    if (d.goto) return goTo(d.goto, "regular");
    if (d.src) { u.srcs = u.srcs.includes(d.src) ? u.srcs.filter((x) => x !== d.src) : [...u.srcs, d.src]; save(); syncShell(); return syncItems(); }
    if (d.area) return pickArea(d.area, e.shiftKey);
    if (d.more) { allAreas = !allAreas; renderPlan(); return drawMap(false); }
    if (d.reset === "animals") { $("#aq").value = ""; u.type = null; save(); renderTypes(); renderAnimals(); return drawMap(false); }
    if (d.reset === "items") { $("#q").value = ""; u.srcs = []; u.hide = false; save(); syncShell(); return syncItems(); }
    if (d.hunt) { setStatus(d.hunt, status(d.hunt) === 1 ? 0 : 1); return changed(u.tab === "tracker"); }
    if (d.done) { setStatus(d.done, status(d.done) === 2 ? 0 : 2); return changed(false); }
    if (d.bulk === "hunt") { const was = snapshot(); let n = 0; for (const i of ITEMS) if (srcOn(i.src) && status(i.id) === 0) { setStatus(i.id, 1); n++; } changed(true); return n ? toast(`Hunting ${n} more item${n === 1 ? "" : "s"}`, was) : toast("Already hunting everything left"); }
    if (d.bulk === "clear") { const was = snapshot(); for (const i of ITEMS) if (status(i.id) === 1) setStatus(i.id, 0); u.areas = []; changed(true); return toast("Hunting cleared", was); }
    if (d.huntset) { const open = inGroup(d.huntset).filter((i) => status(i.id) !== 2), on = !open.every((i) => status(i.id) === 1); for (const i of open) setStatus(i.id, on ? 1 : 0); return changed(true); }
    if (d.doneset) { const was = snapshot(), all = inGroup(d.doneset), complete = all.every((i) => status(i.id) === 2); for (const i of all) setStatus(i.id, complete ? 0 : 2); changed(false); return toast(`${d.doneset} marked ${complete ? "incomplete" : "complete"}`, was); }
  });
  // Hovering the list previews a habitat; clicking pins it.
  const lists = $("#animals-scroll"), preview = (k) => { if (k === hover || leg()) return; hover = k; if (ready) { drawHabitat(hover || st.ui.pick, false); legend(); } };
  lists.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") preview(e.target.closest("[data-pick]")?.dataset.pick || null); });
  lists.addEventListener("pointerleave", () => preview(null));
  $("#aq").addEventListener("input", () => { renderAnimals(); if (leg()) drawMap(false); });
  $("#q").addEventListener("input", syncItems);
  $("#hide-done").addEventListener("change", (e) => { st.ui.hide = e.target.checked; save(); syncItems(); });
  // Another tab changed something: pick it up without a reload.
  addEventListener("storage", (e) => { if (e.key === KEY) { load(); planCache = null; render(); } });

  buildItems(); render(); if (mobile.matches) { panel.classList.add("dragging"); sheet.to("half"); requestAnimationFrame(() => panel.classList.remove("dragging")); } else insets();
  map.home({ jump: true });
  map.ready.then(() => {
    places = map.names.filter(([, k]) => k !== "state").map(([name, , x, y]) => ({ name, x, y })); ready = true; planCache = null;
    renderPlan(); renderNear(); drawMap(!!st.ui.pick || st.ui.tab === "tracker"); document.documentElement.dataset.ready = "1";
    // Prepare the density maps while the browser is idle, so hunting a set never waits on them.
    const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 50)), todo = Object.keys(HAB);
    idle(function warm(t) { while (todo.length && t.timeRemaining() > 5) presence(todo.shift()); if (todo.length) idle(warm); });
  }).catch((e) => { console.error(e); toast("The map could not load. Try updating your browser."); });

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();
