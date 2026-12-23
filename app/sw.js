// Zolai GPT web app service worker. Pages, scripts and styles come from the
// network first, so a new version shows at once; the saved copy is used only
// when offline. Fonts and pictures are served from the cache. Answers
// (/api/*) and sign-in always go to the network.
const VERSION = 'zgapp-v130';
const SHELL = ['/app/', '/app/icons/icon-192.png', '/app/icons/apple-touch-icon.png', '/app/fonts/google-sans-flex.woff2', '/app/fonts/instrument-serif.woff2'];
// The dictionary has its own place: it stays when a new version of the app comes, and only a file that changed is loaded again (its address has
// the first letters of its SHA-256; tools/word_files.py writes them). The large third file, zomi-more.json, comes with its first use.
const WORDS = 'zg-offline-words';
const DICTIONARY = ['/app/zomi-words.json?v=659f1ac3', '/app/zomi-bible.json?v=3bae311c'];
async function words(request) {
  const c = await caches.open(WORDS), url = new URL(request.url || request, location.href), hit = await c.match(url.href);
  if (hit) return hit;
  try {
    const r = await fetch(url.href);
    if (r.ok) {
      await c.put(url.href, r.clone());
      for (const old of await c.keys()) if (old.url !== url.href && new URL(old.url).pathname === url.pathname) await c.delete(old);
    }
    return r;
  } catch (e) {
    const old = await c.match(url.href, { ignoreSearch: true });
    if (old) return old;
    throw e;
  }
}
self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all([caches.open(VERSION).then((c) => c.addAll(SHELL)), ...DICTIONARY.map((f) => words(f).then((r) => { if (!r.ok) throw new Error(f); }))]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // What people keep on purpose stays: the dictionary, chapters they read, Bibles they downloaded, the offline model.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && !/^zg-(offline|bibles)/.test(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// The first page was loaded before this worker was there: it says which files it has, so the app opens without internet the next time already.
self.addEventListener('message', (e) => {
  const own = (u) => { try { const x = new URL(u); return x.origin === location.origin && /^\/app\/(?!zomi-).*\.(js|css|woff2|webp|png|webmanifest)$/.test(x.pathname); } catch { return false; } };
  const files = (Array.isArray(e.data?.keep) ? e.data.keep : []).filter(own);
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(files.map(async (u) => { if (!await c.match(u)) await c.add(u).catch(() => {}); }))));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const keep = (r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return r; };
  if (/^\/app\/zomi-\w+\.json$/.test(url.pathname)) { e.respondWith(words(e.request)); return; }
  const fresh = e.request.mode === 'navigate' || /\.(js|css|html|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (fresh) { e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(keep).catch(() => caches.match(e.request).then((r) => r || caches.match('/app/')))); return; }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
});
