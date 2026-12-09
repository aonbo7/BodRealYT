const CACHE_NAME = "bodreal-hub-v26";
const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./404.html",
  "./manifest.webmanifest",
  "./styles/tokens.css",
  "./styles/main.css",
  "./data/latest-video.js",
  "./data/kick-status.js",
  "./data/channel-stats.js",
  "./data/updates.js",
  "./scripts/config.js",
  "./scripts/audio.js",
  "./scripts/atmosphere.js",
  "./scripts/mascot.js",
  "./scripts/dialogue.js",
  "./scripts/qr.js",
  "./scripts/kick.js",
  "./scripts/analytics.js",
  "./scripts/game.js",
  "./scripts/ticket.js",
  "./scripts/easter-eggs.js",
  "./scripts/achievements.js",
  "./scripts/updates-intro.js",
  "./scripts/main.js",
  "./assets/avatar.png",
  "./assets/favicon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/bod-idle.png",
  "./assets/bod-blink.png",
  "./assets/bod-talk.png",
  "./assets/bod-blink-talk.png",
  "./assets/bus-stop-bg.jpg",
  "./assets/banner-strip.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: "reload" })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isCodeOrDoc =
    req.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".js") ||
    url.pathname.includes("/data/") ||
    url.pathname.endsWith("manifest.webmanifest");

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches
            .match(req, { ignoreSearch: true })
            .then((cached) => cached || caches.match("./index.html"))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkPromise = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkPromise;
    })
  );
});
