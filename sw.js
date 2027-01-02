/* Offline cache. Bump CACHE when any file changes so phones pick up the new version. */
const CACHE = "fitness-tracker-v81";
const FILES = [
  "./", "index.html", "styles.css", "manifest.webmanifest",
  "js/theme.js", "js/foods.js", "js/drinks.js", "js/calc.js", "js/physique.js", "js/xlsx.js", "js/store.js", "js/backup.js", "js/charts.js", "js/photos.js", "js/app.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
  "img/physique/male-slim.webp", "img/physique/male-skinny.webp", "img/physique/male-average.webp", "img/physique/male-overweight.webp", "img/physique/male-heavy.webp", "img/physique/male-veryheavy.webp", "img/physique/male-lean.webp", "img/physique/male-athletic.webp", "img/physique/male-muscular.webp", "img/physique/male-bodybuilder.webp",
  "img/physique/female-slim.webp", "img/physique/female-skinny.webp", "img/physique/female-average.webp", "img/physique/female-overweight.webp", "img/physique/female-heavy.webp", "img/physique/female-veryheavy.webp", "img/physique/female-lean.webp", "img/physique/female-athletic.webp", "img/physique/female-muscular.webp", "img/physique/female-bodybuilder.webp",
];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // Network first so updates arrive when online, cache when offline.
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match("index.html"))));
});
