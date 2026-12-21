// Compare data.js recipes and prices with the guide transcription: node tools/data/compare-recipes.js
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "../..");
global.window = {}; eval(fs.readFileSync(path.join(root, "data.js"), "utf8"));
const norm = (s) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/ and |[&/]/g, " ").replace(/skin(?=\s*cavalry)/, "skin").replace(/snake skin/g, "snakeskin").replace(/[^a-z ]/g, "").replace(/s\b/g, "").replace(/\s+/g, " ").trim();
const key = (r) => r.map((x) => x.trim()).sort().join(", ");
const guide = new Map(); let src;
for (const l of fs.readFileSync(path.join(__dirname, "guide-recipes.txt"), "utf8").split("\n")) {
  if (/^\[/.test(l)) src = l.slice(1, -1); else if (l && l[0] !== "#") { const [n, p, r] = l.split("|"); guide.set(src + "/" + norm(n), { n, p, r: r.split(",") }); }
}
let bad = 0; const seen = new Set();
for (const [s, g, n, r, extra = {}] of window.ITEMS) {
  const k = s + "/" + norm(n), q = guide.get(k); seen.add(k);
  if (!q) { bad++; console.log("NOT IN GUIDE ", s, "|", n, "|", key(r)); continue; }
  if (key(q.r) !== key(r)) { bad++; console.log("RECIPE       ", n, "| app:", key(r), "| guide:", key(q.r)); }
  if (s === "trapper" && +q.p !== extra.price) { bad++; console.log("PRICE        ", n, "| app:", extra.price, "| guide:", q.p); }
}
for (const [k, q] of guide) if (!seen.has(k)) { bad++; console.log("MISSING      ", q.n, "|", key(q.r)); }
console.log(window.ITEMS.length, "items,", guide.size, "in guide,", bad, "differences");
