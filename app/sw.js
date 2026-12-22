// Zolai GPT web app service worker. Pages, scripts and styles come from the
// network first, so a new version shows at once; the saved copy is used only
// when offline. Fonts and pictures are served from the cache. Answers
// (/api/*) and sign-in always go to the network.
const VERSION = 'zgapp-v129';
const SHELL = ['/app/', '/app/icons/icon-192.png', '/app/icons/apple-touch-icon.png', '/app/fonts/google-sans-flex.woff2', '/app/fonts/instrument-serif.woff2', '/app/zomi-words.json?v=129'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && !k.startsWith('zg-offline')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const keep = (r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return r; };
  const fresh = e.request.mode === 'navigate' || /\.(js|css|html|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (fresh) { e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(keep).catch(() => caches.match(e.request).then((r) => r || caches.match('/app/')))); return; }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
});
