// Keeps the tracker working with no connection, and makes repeat visits load straight from the device.
// Bump VERSION when files are added or removed.
const VERSION = "pelt-tracker-3";
const FILES = ["./", "index.html", "styles.css", "app.js", "map.js", "data.js", "habitats.js", "map-data.js", "favicon.svg", "manifest.webmanifest", "vendor/inter/inter.css", "vendor/inter/inter-latin.woff2", "vendor/inter/inter-latin-ext.woff2", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);

self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("pelt-tracker-") && n !== VERSION).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION), hit = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request, LOCAL ? { cache: "no-cache" } : {}).then((r) => { if (r.ok && hit) cache.put(e.request, r.clone()); return r; });
    // On your own computer the newest file always wins. Hosted, the saved copy answers at once and refreshes behind the scenes.
    if (LOCAL || !hit) return fresh.catch(() => hit || Response.error());
    e.waitUntil(fresh.catch(() => {}));
    return hit;
  })());
});
