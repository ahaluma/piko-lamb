// Offline support and reliable updates.
// - Page, manifest and other unversioned files: always ask the server first, bypassing the
//   browser's HTTP cache (GitHub Pages lets browsers keep files for 10 minutes), and fall back
//   to the cache when offline.
// - Files under assets/ have a content hash in their name and never change: cache first.
const CACHE = 'piko-v3';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  const hashed = new URL(req.url).pathname.includes('/assets/');
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      if (hashed) {
        const hit = await cache.match(req);
        if (hit) return hit;
      }
      try {
        const res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
        if (hit) return hit;
        throw new Error('offline and not cached');
      }
    }),
  );
});
