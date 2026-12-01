// ZoLaiGPT web app: keeps the app shell on the device so it opens fast and
// offline. Answers (/api/*) and sign-in always go to the network.
const VERSION = 'zgapp-v7';
const SHELL = [
  '/app/', '/app/app.css?v=5', '/app/app.js?v=5', '/app/features.js?v=5', '/app/screens.js?v=5', '/app/more.js?v=5', '/app/vendor/marked.min.js', '/app/vendor/purify.min.js',
  '/app/icons/icon-192.png', '/app/icons/icon-512.png', '/app/icons/apple-touch-icon.png', '/assets/brand/zolaigpt-mark-dark-512.webp',
  '/app/fonts/google-sans-flex.woff2', '/app/fonts/instrument-serif.woff2', '/assets/fonts/noto-sans-myanmar-myanmar-wght-normal.woff2',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  // Pages: network first (new versions show at once), cache when offline.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put('/app/', copy)); return r; }).catch(() => caches.match('/app/')));
    return;
  }
  // Files: cache first, then network.
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok && (url.pathname.startsWith('/app/') || url.pathname.startsWith('/assets/fonts/'))) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return r;
  })));
});
