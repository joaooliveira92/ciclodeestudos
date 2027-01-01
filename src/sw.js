// The build puts `PREFIX`, `CACHE` and `FILES` above this, see `vite.config.ts`.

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
        const older = keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE);
        return Promise.all(older.slice(0, -1).map((key) => caches.delete(key)));
      })
      .then(() => self.clients.claim()),
  );
});

// A server's `Vary: Origin` would otherwise hide a stored module script from the page asking for it.
const OPTIONS = { ignoreVary: true };

const stored = async (request) => (await (await caches.open(CACHE)).match(request, OPTIONS)) ?? caches.match(request, OPTIONS);

// The page of this build only: an older one would ask for older files.
const page = async () => (await caches.open(CACHE)).match('/', OPTIONS);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode !== 'navigate') {
    event.respondWith(stored(request).then((response) => response ?? fetch(request)));
  } else if (url.pathname === '/') {
    // Opened from the copy, without waiting for the network. The browser checks for a new `sw.js` on its own,
    // and the build it brings is shown from the next load.
    event.respondWith(page().then((response) => response ?? fetch(request)));
  } else {
    event.respondWith(fetch(request).catch(async () => (await page()) ?? Response.error()));
  }
});

// Touching the "block finished" notification brings the app back.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((pages) => (pages[0] ? pages[0].focus() : self.clients.openWindow('/'))),
  );
});
