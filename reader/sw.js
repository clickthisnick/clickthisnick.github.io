const CACHE = "reader-v8";
const PRECACHE = [
  "/reader/",
  "/reader/index.html",
  "/reader/app.css",
  "/reader/app.js",
  "/reader/parse.js",
  "/reader/store.js",
  "/reader/pwa.js",
  "/reader/manifest.webmanifest",
  "/reader/pdfjs/pdf.min.js",
  "/reader/pdfjs/pdf.worker.min.js",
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
      try {
        const fresh = await fetch(event.request);
        if (fresh && fresh.ok) cache.put(event.request, fresh.clone());
        return fresh;
      } catch (error) {
        if (cached) return cached;
        if (event.request.mode === "navigate") {
          const fallback = (await cache.match("/reader/index.html")) || (await cache.match("/reader/"));
          if (fallback) return fallback;
        }
        throw error;
      }
    })
  );
});
