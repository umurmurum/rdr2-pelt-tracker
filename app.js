(() => {
  "use strict";
  const H = 1883, W = 2000;
  const KEY = "rdr2-pelt-tracker";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const ICON = {
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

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
  const spotsOf = (p) => p.kind === "L" ? [] : p.kind === "F" ? null : (window.ANIMALS[p.animal] || null);

  // ---------- state (auto-saved) ----------
  let st = { s: {}, ui: { tab: "hunt", scope: "flagged", src: "all", hide: false } };
  try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw && raw.s) st = { s: raw.s, ui: { ...st.ui, ...raw.ui } }; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const status = (id) => st.s[id] || 0; // 0 none, 1 flagged, 2 crafted
  let region = null, hoverPart = null;

  // ---------- needs ----------
  function needs() {
    const flagged = ITEMS.some((i) => status(i.id) === 1);
    const pool = ITEMS.filter((i) => st.ui.scope === "all" ? status(i.id) !== 2 : status(i.id) === 1);
    const m = new Map();
    for (const it of pool) for (const p of it.recipe) {
      const k = p.kind + ":" + p.animal;
      const e = m.get(k) || { key: k, ...p, n: 0, items: [] };
      e.n = p.kind === "L" ? 1 : e.n + p.n; // one legendary pelt covers every item it makes
      e.items.push(it.name);
      m.set(k, e);
    }
    return { flagged, parts: [...m.values()] };
  }
  function rank(parts) {
    const r = new Map();
    for (const p of parts) for (const s of spotsOf(p) || []) {
      const e = r.get(s) || { spot: s, score: 0, parts: [] };
      e.score += p.n; e.parts.push(p);
      r.set(s, e);
    }
    return [...r.values()].sort((a, b) => b.score - a.score || a.spot.localeCompare(b.spot));
  }

  // ---------- map ----------
  const ll = ([x, y]) => [H - y, x];
  const map = L.map("map", { crs: L.CRS.Simple, minZoom: -2, maxZoom: 2, zoomSnap: 0.25, attributionControl: false, maxBounds: [[-300, -300], [H + 300, W + 300]] });
  L.imageOverlay("map.jpg", [[0, 0], [H, W]]).addTo(map);
  map.fitBounds([[H - 1480, 150], [H - 200, 1950]]);
  const layer = L.layerGroup().addTo(map);
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  function drawMap(parts, ranked) {
    layer.clearLayers();
    const accent = css("--accent"), ink = "#1f1a14";
    const max = Math.max(1, ...ranked.map((r) => r.score));
    const hl = hoverPart ? new Set(spotsOf(hoverPart) || []) : null;
    for (const r of ranked) {
      const on = region === r.spot || (hl && hl.has(r.spot));
      const t = r.score / max;
      L.circle(ll(window.SPOTS[r.spot]), {
        radius: 28 + 42 * t, color: on ? ink : accent, weight: on ? 2.5 : 1,
        fillColor: accent, fillOpacity: 0.18 + 0.42 * t
      }).bindTooltip(`<b>${esc(r.spot)}</b> · ${r.score} needed`, { direction: "top" })
        .on("click", () => pickRegion(r.spot)).addTo(layer);
    }
    const needLeg = new Set(parts.filter((p) => p.kind === "L").map((p) => p.animal));
    for (const [a, d] of Object.entries(window.LEGENDARY)) {
      const need = needLeg.has(a);
      const crafted = !need && !ITEMS.some((i) => status(i.id) !== 2 && i.recipe.some((p) => p.kind === "L" && p.animal === a));
      if (crafted && !need) continue;
      L.marker(ll(d.at), { icon: L.divIcon({ className: "", html: `<div class="leg-pin${need ? " need" : ""}"></div>`, iconSize: [14, 14] }) })
        .bindTooltip(`<b>Legendary ${esc(a)}</b><br>${esc(d.note)}`, { direction: "top", offset: [0, -6] })
        .addTo(layer);
    }
  }
  map.on("click", (e) => {
    if (!e.originalEvent.altKey) return;
    const x = Math.round(e.latlng.lng), y = Math.round(H - e.latlng.lat);
    toast(`[${x}, ${y}]`);
    navigator.clipboard?.writeText(`[${x}, ${y}]`).catch(() => {});
  });
  let tt;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 2500); }

  function pickRegion(spot) {
    region = region === spot ? null : spot;
    if (region) { map.flyTo(ll(window.SPOTS[region]), 0.5, { duration: 0.6 }); setTab("hunt"); }
    render();
  }

  // ---------- hunt view ----------
  function renderHunt(parts, ranked, flagged) {
    const el = $("#hunt");
    if (st.ui.scope === "flagged" && !flagged) {
      el.innerHTML = `<div class="empty"><p>Nothing flagged yet. Star the items you want in the Items tab and this ranks where to ride for them.</p>
        <button class="btn primary" data-act="scope-all">Rank everything left instead</button></div>`;
      return;
    }
    if (!parts.length) { el.innerHTML = `<div class="empty"><p>Complete. Nothing left to hunt for in this view.</p></div>`; return; }
    const shown = region ? parts.filter((p) => (spotsOf(p) || []).includes(region)) : parts;
    const order = (p) => p.kind === "L" ? 0 : spotsOf(p) ? 1 : 2;
    shown.sort((a, b) => order(a) - order(b) || b.n - a.n || label(a).localeCompare(label(b)));
    const total = parts.reduce((s, p) => s + p.n, 0);
    const legs = parts.filter((p) => p.kind === "L").length;
    el.innerHTML =
      `<h2>Best regions <small>by needed parts found there</small></h2>
      <div class="list">${ranked.slice(0, 8).map((r, i) => `
        <button class="region${region === r.spot ? " on" : ""}" data-spot="${esc(r.spot)}">
          <span class="rank">${i + 1}</span>
          <span><span class="name">${esc(r.spot)}</span><br><span class="what">${esc([...new Set(r.parts.map((p) => nameOf(p.animal)))].join(", "))}</span></span>
          <span class="score">${r.score}</span>
        </button>`).join("")}</div>
      <h2>${region ? "Needed in " + esc(region) : "Still needed"} <small>${total} parts · ${legs} legendary</small></h2>
      ${region ? `<div class="filter"><span>Filtered to ${esc(region)}</span><button class="linkbtn" data-act="clear">Show all</button></div>` : ""}
      <div class="list">${shown.map((p) => {
        const s = spotsOf(p);
        const where = p.kind === "L" ? esc(window.LEGENDARY[p.animal]?.note || "")
          : s ? esc(s.join(", ")) : "Location unverified";
        return `<div class="part" data-part="${esc(p.key)}" title="For: ${esc(p.items.join(", "))}">
          <span>${esc(label(p))}${p.kind === "L" ? '<span class="badge leg">legendary</span>' : ""}</span>
          <span class="n">${p.n}</span>
          <span class="where${s || p.kind === "L" ? "" : " unk"}">${where}</span></div>`;
      }).join("")}</div>`;
  }

  // ---------- items view ----------
  function renderItems() {
    const q = $("#q").value.trim().toLowerCase();
    const groups = new Map();
    for (const it of ITEMS) {
      if (st.ui.src !== "all" && it.src !== st.ui.src) continue;
      if (st.ui.hide && status(it.id) === 2) continue;
      const hay = (it.name + " " + it.group + " " + it.recipe.map(label).join(" ")).toLowerCase();
      if (q && !hay.includes(q)) continue;
      const g = (it.src === "pearson" ? "Pearson · " : "") + it.group;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(it);
    }
    if (!groups.size) { $("#items").innerHTML = `<div class="empty"><p>No items match.</p></div>`; return; }
    $("#items").innerHTML = [...groups].map(([g, list]) => {
      const all = ITEMS.filter((i) => ((i.src === "pearson" ? "Pearson · " : "") + i.group) === g);
      const done = all.filter((i) => status(i.id) === 2).length;
      const open = all.filter((i) => status(i.id) !== 2);
      const allFlagged = open.length && open.every((i) => status(i.id) === 1);
      return `<div class="group"><div class="ghead"><h3>${esc(g)}<span class="count">${done}/${all.length}</span></h3>
        ${open.length ? `<button class="btn" data-flagset="${esc(g)}">${allFlagged ? "Unflag set" : "Flag set"}</button>` : ""}</div>
        <div class="list">${list.map((it) => {
          const s = status(it.id);
          return `<div class="item${s === 2 ? " done" : s === 1 ? " want" : ""}">
            <button class="icon star" data-flag="${it.id}" aria-pressed="${s === 1}" aria-label="Flag ${esc(it.name)} to hunt" title="Flag to hunt">${ICON.star}</button>
            <div><div class="iname">${esc(it.name)}</div>
              <div class="recipe">${it.recipe.map((p) => (p.n > 1 ? p.n + "× " : "") + esc(label(p))).join(" · ")}</div>
              ${it.note ? `<div class="note">${esc(it.note)}</div>` : ""}</div>
            <button class="icon done-btn" data-done="${it.id}" aria-pressed="${s === 2}" aria-label="Mark ${esc(it.name)} crafted" title="Crafted"><span class="check">${ICON.check}</span></button>
          </div>`;
        }).join("")}</div></div>`;
    }).join("");
  }

  // ---------- shell ----------
  function setTab(t) { st.ui.tab = t; save(); syncShell(); }
  function syncShell() {
    for (const b of document.querySelectorAll("[data-tab]")) b.setAttribute("aria-selected", b.dataset.tab === st.ui.tab);
    $("#view-hunt").hidden = st.ui.tab !== "hunt";
    $("#view-items").hidden = st.ui.tab !== "items";
    for (const b of document.querySelectorAll("[data-scope]")) b.setAttribute("aria-pressed", b.dataset.scope === st.ui.scope);
    for (const b of document.querySelectorAll("[data-src]")) b.setAttribute("aria-pressed", b.dataset.src === st.ui.src);
    $("#hide-done").checked = st.ui.hide;
  }
  function render() {
    const { flagged, parts } = needs();
    const ranked = rank(parts);
    if (region && !ranked.some((r) => r.spot === region)) region = null;
    const done = ITEMS.filter((i) => status(i.id) === 2).length;
    const fl = ITEMS.filter((i) => status(i.id) === 1).length;
    $("#progress").textContent = `${done} of ${ITEMS.length} crafted · ${fl} flagged`;
    $("#legend").innerHTML = `<span><i class="dot"></i>Needed parts (bigger = more)</span><span><i class="leg-pin need"></i>Legendary still needed</span><span><i class="leg-pin"></i>Legendary</span><span>Alt+click: copy coordinates</span>`;
    syncShell();
    renderHunt(parts, ranked, flagged);
    renderItems();
    drawMap(parts, ranked);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.tab) return setTab(d.tab);
    if (d.scope) { st.ui.scope = d.scope; region = null; save(); return render(); }
    if (d.src) { st.ui.src = d.src; save(); return render(); }
    if (d.spot) return pickRegion(d.spot);
    if (d.act === "clear") { region = null; return render(); }
    if (d.act === "scope-all") { st.ui.scope = "all"; save(); return render(); }
    if (d.flag) { st.s[d.flag] = status(d.flag) === 1 ? 0 : 1; if (!st.s[d.flag]) delete st.s[d.flag]; save(); return render(); }
    if (d.done) { st.s[d.done] = status(d.done) === 2 ? 0 : 2; if (!st.s[d.done]) delete st.s[d.done]; save(); return render(); }
    if (d.flagset) {
      const open = ITEMS.filter((i) => ((i.src === "pearson" ? "Pearson · " : "") + i.group) === d.flagset && status(i.id) !== 2);
      const on = !open.every((i) => status(i.id) === 1);
      for (const i of open) { if (on) st.s[i.id] = 1; else delete st.s[i.id]; }
      save(); return render();
    }
  });
  const hunt = $("#hunt");
  hunt.addEventListener("mouseover", (e) => {
    const r = e.target.closest("[data-part]"); const k = r?.dataset.part || null;
    if (k === (hoverPart?.key || null)) return;
    hoverPart = k ? needs().parts.find((p) => p.key === k) : null;
    const { parts } = needs(); drawMap(parts, rank(parts));
  });
  hunt.addEventListener("mouseleave", () => { if (!hoverPart) return; hoverPart = null; const { parts } = needs(); drawMap(parts, rank(parts)); });
  $("#q").addEventListener("input", renderItems);
  $("#hide-done").addEventListener("change", (e) => { st.ui.hide = e.target.checked; save(); renderItems(); });
  window.addEventListener("storage", (e) => { if (e.key === KEY) location.reload(); });

  render();
})();
