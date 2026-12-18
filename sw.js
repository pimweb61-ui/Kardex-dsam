const prefix = "kardex-dsam-";
const cacheName = prefix + "v1";
const files = [
  "./", "./index.html", "./style.css", "./app.js", "./model.js", "./storage.js",
  "./icons.svg", "./icon-192.png", "./icon-512.png", "./manifest.webmanifest"
];
const urls = new Set(files.map(file => new URL(file, self.registration.scope).href));
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !urls.has(request.url)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    (await cache.match(request)) || fetch(request)));
});
