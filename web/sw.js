// Mbook service worker: keeps the app shell for fast starts; videos and data always come from the network.
const CACHE = "mbook-v15";
const SHELL = ["./", "index.html", "css/app.css?v=15", "fonts/InterVariable.woff2", "js/app.js?v=13", "js/core.js", "js/social.js", "js/live.js", "js/market.js", "js/friends.js", "js/i18n.js", "js/gifts.js", "js/gifts3d.js", "js/demo.js", "js/cinefx.js", "js/premium.js", "js/giftvideo.js", "js/config.js", "img/icon-192.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // network first, cache as fallback (so updates show at once)
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
