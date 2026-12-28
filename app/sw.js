// Zolai GPT web app service worker. The page itself comes from the network
// first, so a new version shows at once; on a line that does not answer within
// 2.5 seconds, or without internet, the saved copy is used. Scripts and styles
// have their version in the address (?v=136), so a saved one is always the right
// one and is never asked for again. Fonts and pictures are served from the cache.
// Answers (/api/*) and sign-in always go to the network.
const VERSION = 'zgapp-v136';
const SIGN_IN = 'https://www.gstatic.com/firebasejs/';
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
// All scripts and styles of this version, so that every page opens at once and without internet (tools/app_files.py writes the list).
const FILES = ['app.js', 'icons3.js', 'phone.js', 'features.js', 'screens.js', 'markdown.js', 'math.js', 'clean.js', 'code.js', 'offline.js', 'learn.js', 'livecards.js', 'lens.js', 'wordcards.js', 'notebook.js', 'memory.js', 'scrubber.js', 'more.js', 'imgedit.js', 'tabs.js', 'characters.js', 'toolkit.js', 'glass.js', 'wear.js', 'tints.js', 'pet.js', 'bond.js', 'card.js', 'tng.js', 'plugins.js', 'platform.js', 'wikilinks.js', 'follow.js', 'library.js', 'agent.js', 'xrefs.js', 'timeline.js', 'biblemap.js', 'harmony.js', 'people.js', 'bibleday.js', 'words.js', 'formula.js', 'widgets.js', 'pet-mood.js', 'pet-brain.js', 'pet-card.js', 'app.css', 'coding.js', 'look.css', 'phones.js', 'studio.js', 'usage.js', 'zolai-pet3.js'];
const versioned = (url) => url.searchParams.get('v') === VERSION.slice(7) && /\.(js|css)$/.test(url.pathname);
/** Two at a time, after everything else: the person may be asking something on the same slow line. */
async function fill() {
  const c = await caches.open(VERSION), left = FILES.map((f) => `/app/${f}?v=${VERSION.slice(7)}`);
  const one = async () => { for (let u; (u = left.shift());) if (!await c.match(u)) await c.add(u).catch(() => {}); };
  await Promise.all([one(), one()]);
}
self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all([caches.open(VERSION).then((c) => c.addAll(SHELL)), ...DICTIONARY.map((f) => words(f).then((r) => { if (!r.ok) throw new Error(f); }))]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // What people keep on purpose stays: the dictionary, chapters they read, Bibles they downloaded, the offline model.
  // The version before this one stays too: a page that is still open may ask for more of its own files.
  const number = (k) => Number(/^zgapp-v(\d+)$/.exec(k)?.[1] || 0);
  e.waitUntil(caches.keys().then((keys) => {
    const before = keys.filter((k) => number(k) && number(k) < number(VERSION)).sort((a, b) => number(b) - number(a))[0];
    return Promise.all(keys.filter((k) => k !== VERSION && k !== before && !/^zg-(offline|bibles)/.test(k)).map((k) => caches.delete(k)));
  }).then(() => self.clients.claim()));
});
// The first page was loaded before this worker was there: it says which files it has, so the app opens without internet the next time already.
self.addEventListener('message', (e) => {
  const own = (u) => { try { const x = new URL(u); return u.startsWith(SIGN_IN) || x.origin === location.origin && /^\/app\/(?!zomi-).*\.(js|css|woff2|webp|png|webmanifest)$/.test(x.pathname); } catch { return false; } };
  const files = (Array.isArray(e.data?.keep) ? e.data.keep : []).filter(own);
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(files.map(async (u) => { if (!await c.match(u)) await c.add(u).catch(() => {}); }))).then(fill));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const keep = (r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return r; };
  // The sign-in library (its version is in its address): without it the app cannot start, so it is kept with the app for days without internet.
  if (e.request.method === 'GET' && url.href.startsWith(SIGN_IN)) { e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep))); return; }
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (/^\/app\/zomi-\w+\.json$/.test(url.pathname)) { e.respondWith(words(e.request)); return; }
  if (/\.(js|css)$/.test(url.pathname) && url.searchParams.has('v')) {
    // Another version than this worker's (a page that was open during the update): from that version's place, and nothing new is kept under its name.
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => versioned(url) ? keep(r) : r)));
    return;
  }
  const own = () => caches.open(VERSION).then((c) => c.match(e.request)).then((hit) => hit || fetch(e.request).then(keep).catch(async (x) => (await caches.match(e.request)) || Promise.reject(x)));
  // Other people's libraries change only with a version of the app.
  if (url.pathname.startsWith('/app/vendor/')) { e.respondWith(own()); return; }
  const fresh = e.request.mode === 'navigate' || /\.(js|css|html|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (fresh) { e.respondWith(page(e.request, keep)); return; }
  e.respondWith(own());
});
/** The newest page, or the saved one when the line is too slow or gone. */
async function page(request, keep) {
  const saved = async () => (await caches.match(request)) || (request.mode === 'navigate' && /^\/app\/?$/.test(new URL(request.url).pathname) ? caches.match('/app/') : undefined);
  const net = fetch(request, { cache: 'no-cache' }).then(keep);
  net.catch(() => {});
  const slow = new Promise((r) => setTimeout(r, 2500)).then(saved);
  return Promise.race([net.catch(saved), slow.then((hit) => hit || net)]).then((r) => r || net);
}
