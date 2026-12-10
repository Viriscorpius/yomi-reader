/* Replaced by create-pwa.mjs after Vite finishes. */
const VERSION = __VERSION__;
const FILES = __FILES__;
// Include the scope so multiple readers hosted under one GitHub Pages origin
// cannot remove each other's caches.
const PREFIX = `yomi-reader:${self.registration.scope}:`;
const CACHE = `${PREFIX}${VERSION}`;
const urls = FILES.map((file) => new URL(file, self.registration.scope).href);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(urls.map((url) => new Request(url, { cache: "reload" })));
    // Updates wait for the reader to choose Reload in Settings, or for all
    // windows to close. Never interrupt a reading or editing session.
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE_UPDATE") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys())
      .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Serve HTML and its matching hashed assets from the same release.
    // Worker update checks download newer releases in the background.
    if (request.mode === "navigate") {
      const shell = await cache.match(new URL("./index.html", self.registration.scope).href);
      if (shell) return shell;
    }
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    return fetch(request);
  })());
});
