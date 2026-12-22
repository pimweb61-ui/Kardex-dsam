const nameOfCache = "dsam-preview-v3";
const app = ["./", "./index.html", "./assets/logo-minem-BHp7IO90.png",
  "./assets/index-C8J_cIw9.css", "./assets/index-TwvF_rLQ.js",
  "./minem.css", "./cargos.js", "./ubicaciones.js", "./local.js", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png"];
const paths = new Set(app.map(item => new URL(item, self.registration.scope).href));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(nameOfCache).then(cache => cache.addAll(app)));
});
self.addEventListener("activate", event => event.waitUntil(
  caches.delete("dsam-preview-v2").then(()=>self.clients.claim())
));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || !paths.has(event.request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(nameOfCache);
    try {
      const response = await fetch(event.request);
      if (response.ok) await cache.put(event.request, response.clone());
      return response;
    } catch {
      return await cache.match(event.request) || Response.error();
    }
  })());
});
