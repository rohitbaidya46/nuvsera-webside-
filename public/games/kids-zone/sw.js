/* Kids Zone offline support. Caches the Kids Zone pages and the files they use from this
 * website, so the games keep working without internet after the first visit.
 * It never contacts any other site. Bump VERSION when a game changes. */
const VERSION = 'kids-zone-v2';
const FILES = [
  '/games/kids-zone',
  '/games/kids-zone/kids.js',
  '/games/kids-zone/kids-game.js',
  '/games/kids-zone/bubblo',
  '/games/kids-zone/shapes',
  '/games/kids-zone/colours',
  '/games/kids-zone/letters',
  '/games/lib/three/three.min.js',
  '/games/lib/fonts/fonts.css',
  '/games/lib/fonts/inter-latin-400-normal.woff2',
  '/games/lib/fonts/inter-latin-600-normal.woff2',
  '/games/lib/fonts/chakra-petch-latin-700-normal.woff2',
  '/games/lib/fonts/orbitron-latin-900-normal.woff2',
  '/icon.svg',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('kids-zone-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so updates arrive), falling back to the cache when offline. Same-site GETs only.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (FILES.includes(new URL(req.url).pathname) || req.mode === 'navigate')) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match(new URL(req.url).pathname.replace(/index\.html$/, ''))))
  );
});
