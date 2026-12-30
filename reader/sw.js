const CACHE = "reader-v12";
const PRECACHE = [
  "/reader/",
  "/reader/index.html",
  "/reader/app.css",
  "/reader/app.js",
  "/reader/parse.js",
  "/reader/store.js",
  "/reader/pwa.js",
  "/reader/manifest.webmanifest",
  "/reader/icons/icon-192.png",
  "/reader/icons/icon-512.png",
  "/reader/icons/icon-512-maskable.png",
  "/reader/icons/apple-touch-icon.png",
  "/reader/pdfjs/pdf.min.js",
  "/reader/pdfjs/pdf.worker.min.js",
  "/reader/pdfjs/LICENSE",
  "/fonts/body-gothic-400.woff2",
  "/fonts/body-gothic-700.woff2",
  "/fonts/title-slab-400.woff2"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname !== "/reader" && url.pathname.indexOf("/reader/") !== 0 && url.pathname.indexOf("/fonts/") !== 0) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(event.request, { ignoreSearch: true });
      const fresh = fetch(event.request).then((response) => {
        if (response && response.ok) cache.put(event.request, response.clone());
        return response;
      }).catch(() => null);
      if (cached) {
        fresh.catch(() => {});
        return cached;
      }
      const response = await fresh;
      if (response) return response;
      if (event.request.mode === "navigate") {
        const fallback = (await cache.match("/reader/index.html")) || (await cache.match("/reader/"));
        if (fallback) return fallback;
      }
      throw new Error("Offline and not cached");
    })
  );
});
