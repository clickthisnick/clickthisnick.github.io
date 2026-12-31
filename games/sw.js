"use strict";

const CACHE = "games-offline-v21";
const PRECACHE = [
  "/games/",
  "/games/index.html",
  "/games/manifest.webmanifest",
  "/games/icon.svg",
  "/games/icon-192.png",
  "/games/icon-512.png",
  "/games/apple-touch-icon.png",
  "/games/shared/pwa.js",
  "/games/shared/game.css",
  "/games/shared/audio.js",
  "/games/shared/beat.js",
  "/games/shared/best.js",
  "/games/shared/face.js",
  "/games/shared/face-ml.js",
  "/games/shared/fx.js",
  "/games/shared/glide.js",
  "/games/shared/haptics.js",
  "/games/shared/hunt.js",
  "/games/shared/lock.js",
  "/games/shared/maze.js",
  "/games/shared/menu.js",
  "/games/shared/modes.js",
  "/games/shared/near.js",
  "/games/shared/road.js",
  "/games/shared/shell.js",
  "/games/shared/spirit.js",
  "/games/shared/streak.js",
  "/games/shared/theme.js",
  "/games/shared/tilt.js",
  "/games/shared/tuning.js",
  "/games/basket-catch/",
  "/games/basket-catch/index.html",
  "/games/beat-lean/",
  "/games/beat-lean/index.html",
  "/games/color-runner/",
  "/games/color-runner/index.html",
  "/games/core-pilot/",
  "/games/core-pilot/index.html",
  "/games/core-pilot/themes.js",
  "/games/lean-simon/",
  "/games/lean-simon/index.html",
  "/games/lock-on/",
  "/games/lock-on/index.html",
  "/games/marble-maze/",
  "/games/marble-maze/index.html",
  "/games/math-gate/",
  "/games/math-gate/index.html",
  "/games/math-gate-runner/",
  "/games/math-gate-runner/index.html",
  "/games/sky-glide/",
  "/games/sky-glide/index.html",
  "/games/spirit-level/",
  "/games/spirit-level/index.html",
  "/games/spotlight-hunt/",
  "/games/spotlight-hunt/index.html",
  "/games/stacker/",
  "/games/stacker/index.html",
  "/games/tilt-snake/",
  "/games/tilt-snake/index.html",
  "/games/trace/",
  "/games/trace/index.html",
  "/games/shots/basket-catch.webp",
  "/games/shots/basket-catch-land.webp",
  "/games/shots/beat-lean.webp",
  "/games/shots/beat-lean-land.webp",
  "/games/shots/color-runner.webp",
  "/games/shots/color-runner-land.webp",
  "/games/shots/core-pilot.webp",
  "/games/shots/core-pilot-land.webp",
  "/games/shots/lean-simon.webp",
  "/games/shots/lean-simon-land.webp",
  "/games/shots/lock-on.webp",
  "/games/shots/lock-on-land.webp",
  "/games/shots/marble-maze.webp",
  "/games/shots/marble-maze-land.webp",
  "/games/shots/math-gate.webp",
  "/games/shots/math-gate-land.webp",
  "/games/assets/math-gate/bg.jpg",
  "/games/assets/math-gate/bg-landscape.jpg",
  "/games/assets/math-gate/marine.png",
  "/games/assets/math-gate/swarmer.png",
  "/games/assets/math-gate/boss.png",
  "/games/assets/color-runner/bg.jpg",
  "/games/assets/color-runner/bg-landscape.jpg",
  "/games/assets/color-runner/racer.png",
  "/games/assets/color-runner/orb-blue.png",
  "/games/assets/color-runner/orb-yellow.png",
  "/games/assets/color-runner/orb-green.png",
  "/games/assets/color-runner/orb-red.png",
  "/games/assets/sky-glide/bg.jpg",
  "/games/assets/sky-glide/bg-landscape.jpg",
  "/games/assets/sky-glide/glider.png",
  "/games/assets/sky-glide/tree.png",
  "/games/assets/sky-glide/bird.png",
  "/games/assets/sky-glide/balloon.png",
  "/games/assets/sky-glide/ring.png",
  "/games/shots/sky-glide.webp",
  "/games/shots/sky-glide-land.webp",
  "/games/shots/spirit-level.webp",
  "/games/shots/spirit-level-land.webp",
  "/games/shots/spotlight-hunt.webp",
  "/games/shots/spotlight-hunt-land.webp",
  "/games/shots/stacker.webp",
  "/games/shots/stacker-land.webp",
  "/games/shots/tilt-snake.webp",
  "/games/shots/tilt-snake-land.webp",
  "/games/shots/trace.webp",
  "/games/shots/trace-land.webp"
];

function inGamesScope(url) {
  return url.origin === self.location.origin && url.pathname.indexOf("/games/") === 0;
}

function isHtmlNavigation(request) {
  if (request.mode === "navigate") return true;
  const accept = request.headers.get("accept") || "";
  return accept.indexOf("text/html") !== -1;
}

function directoryIndex(pathname) {
  if (pathname === "/games" || pathname === "/games/") return "/games/index.html";
  if (pathname.charAt(pathname.length - 1) === "/") return pathname + "index.html";
  return pathname;
}

async function matchCached(cache, request) {
  const direct = await cache.match(request, { ignoreSearch: true });
  if (direct) return direct;
  const url = new URL(request.url);
  const asIndex = directoryIndex(url.pathname);
  if (asIndex !== url.pathname) {
    const indexed = await cache.match(asIndex, { ignoreSearch: true });
    if (indexed) return indexed;
  }
  if (url.pathname.slice(-11) === "/index.html") {
    const folder = url.pathname.slice(0, -10);
    const folderHit = await cache.match(folder, { ignoreSearch: true });
    if (folderHit) return folderHit;
  }
  return undefined;
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) {
      await cache.put(request, fresh.clone());
      const url = new URL(request.url);
      const asIndex = directoryIndex(url.pathname);
      if (asIndex !== url.pathname) await cache.put(asIndex, fresh.clone());
    }
    if (fresh && fresh.ok) return fresh;
    const cached = await matchCached(cache, request);
    return cached || fresh;
  } catch (err) {
    const cached = await matchCached(cache, request);
    if (cached) return cached;
    const fallback = (await cache.match("/games/index.html")) || (await cache.match("/games/"));
    if (fallback) return fallback;
    throw err;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const cached = await matchCached(cache, request);
  const fetching = fetch(request).then(function (fresh) {
    if (fresh && fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  }).catch(function () {
    return cached;
  });
  if (cached) {
    fetching.catch(function () {});
    return cached;
  }
  const fresh = await fetching;
  if (fresh) return fresh;
  throw new Error("offline");
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(PRECACHE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE && key.indexOf("games-offline-") === 0) return caches.delete(key);
        return undefined;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (!inGamesScope(url)) return;
  if (url.pathname === "/games/sw.js") return;
  if (isHtmlNavigation(request)) {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});
