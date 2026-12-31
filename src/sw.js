// The build puts `CACHE` and `FILES` above this, see `vite.config.ts`.

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // Built files are named after their contents; the others could be stale in the browser's cache.
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, url.startsWith('/assets/') ? {} : { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        // Oldest first. The build before this one stays, for a tab that is still running it.
        const older = keys.filter((key) => key.startsWith('ciclo-pre-') && key !== CACHE);
        return Promise.all(older.slice(0, -1).map((key) => caches.delete(key)));
      })
      .then(() => self.clients.claim()),
  );
});

// A server's `Vary: Origin` would otherwise hide a stored module script from the page asking for it.
const OPTIONS = { ignoreVary: true };

const stored = async (request) => (await (await caches.open(CACHE)).match(request, OPTIONS)) ?? caches.match(request, OPTIONS);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    request.mode === 'navigate'
      ? fetch(request).catch(async () => (await stored('/')) ?? Response.error())
      : stored(request).then((response) => response ?? fetch(request)),
  );
});
