/* SKYSTACK offline cache. Bump VERSION when shell files change. */
const VERSION = "skystack-web-1.2.0";
const SHELL = [
  "./",
  "./index.html",
  "./privacy.html",
  "./css/privacy.css",
  "./manifest.webmanifest",
  "./css/style.css",
  "./js/config.js",
  "./js/i18n.js",
  "./js/skins.js",
  "./js/render.js",
  "./js/store.js",
  "./js/audio.js",
  "./js/ads.js",
  "./js/remote.js",
  "./js/game.js",
  "./js/ui.js",
  "./js/app.js",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/favicon-32.png",
  "./assets/icons/favicon-16.png",
  "./assets/og-cover.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => key === VERSION ? null : caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try { url = new URL(request.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/api/") !== -1) return;

  if (request.mode === "navigate") {
    const shellNavigation = url.pathname === "/" || url.pathname.endsWith("/index.html");
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          const cacheKey = shellNavigation ? "./index.html" : request;
          caches.open(VERSION).then((cache) => cache.put(cacheKey, copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match("./index.html").then((index) => index || caches.match("./"))))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) {
        fetch(request).then((response) => {
          if (response && response.ok) {
            caches.open(VERSION).then((cache) => cache.put(request, response)).catch(() => {});
          }
        }).catch(() => {});
        return hit;
      }
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      });
    })
  );
});
