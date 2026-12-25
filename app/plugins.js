// Zolai GPT web app — Plugins (connectors): live data and apps Zolai GPT can use.
// The catalog comes from the server (GET /api/plugins); the switched-on list is kept
// here and sent with each chat as context.plugins.
import { icon3 } from './icons3.js?v=133';
import { openView } from './features.js?v=133';
import { openConnActivity } from './agent.js?v=133';

let A; // helpers from app.js: api, lang(), toast, esc
export function initPlugins(helpers) { A = helpers; }
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const KEY = 'zgapp-plugins';
const get = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : null; } catch { return null; } };
const put = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };

let catalog = null;
async function load() {
  if (catalog) return catalog;
  const res = await A.api('/plugins');
  if (!res.ok) throw new Error(String(res.status));
  catalog = (await res.json()).plugins || [];
  return catalog;
}
const defaults = (c) => c.filter((p) => p.kind !== 'account').map((p) => p.id);
/** What to send as context.plugins: undefined until the user changes something (the server's defaults). */
export const enabledPlugins = () => get() ?? undefined;

/** Back from Google/GitHub sign-in (?connected=google): switch on that account's plugins. */
export function afterConnect() {
  const p = new URLSearchParams(location.search).get('connected');
  if (!p) return false;
  const ids = p === 'github' ? ['github_account'] : ['gmail_account', 'drive_account'];
  const cur = get() ?? null;
  load().then((c) => { put([...new Set([...(cur ?? defaults(c)), ...ids])]); }).catch(() => {});
  history.replaceState(null, '', location.pathname);
  return true;
}

/** The app's logo; the coloured letter tile when there is none or it does not load. */
function icon(p) {
  const t = document.createElement('span'); t.className = 'plug-ic'; t.title = p.name;
  const tile = () => { t.classList.remove('logo'); t.style.background = p.color; t.textContent = p.mark; };
  if (p.logo) {
    t.classList.add('logo');
    const im = document.createElement('img'); im.alt = ''; im.src = p.logo; im.onerror = tile;
    im.onload = () => { if (im.naturalWidth < 24) tile(); };
    t.append(im);
  } else tile();
  return t;
}

const KIND = {
  data: () => L('Live data', 'Live data', 'Live data'),
  app: () => L('Opens the app', 'App ဖွင့်ပေး', 'App hong'),
  account: () => L('Your account', 'ကိုယ့် account', 'Na account'),
};

export function openPlugins() {
  openView(L('Plugins', 'Plugin များ', 'Plugin te'), (body) => {
    body.classList.add('page', 'plug-page');
    body.innerHTML = `<input class="plug-search" type="search" placeholder="${A.esc(L('Search plugins', 'Plugin ရှာရန်', 'Plugin zong'))}">
      <div class="plug-list"><div class="muted">${A.esc(L('Loading…', 'ဖွင့်နေသည်…', 'Hong lai…'))}</div></div>`;
    const list = body.querySelector('.plug-list');
    const search = body.querySelector('.plug-search');
    let links = [];
    const linkOf = (p) => links.find((x) => x.plugins.includes(p.id));
    const connectFlow = async (p) => {
      const l = linkOf(p);
      if (l?.connected) {
        if (!confirm(L(`Disconnect ${l.account || p.name}?`, `${l.account || p.name} ကို ဖြုတ်မလား?`, `${p.name} khak ding maw?`))) return false;
        await A.api('/connect/' + l.id, { method: 'DELETE' }).catch(() => {});
        return 'off';
      }
      const r = await A.api(`/connect/${l?.id || (p.id.startsWith('github') ? 'github' : 'google')}/start`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: 'web' }) }).catch(() => null);
      const j = await r?.json().catch(() => ({}));
      if (r?.ok && j.url) { location.href = j.url; return false; }
      A.toast(j?.message || 'Failed');
      return false;
    };
    Promise.all([load(), A.api('/connect').then((r) => (r.ok ? r.json() : { providers: [] })).catch(() => ({ providers: [] }))]).then(([c, conn]) => {
      links = conn.providers || [];
      const on = () => new Set(get() ?? defaults(c));
      const toggle = async (p) => {
        if (p.kind === 'account' && !p.ready) {
          A.toast(L('Connecting accounts is coming soon.', 'Account ချိတ်ဆက်ခြင်း မကြာမီ ရပါမယ်။', 'Account zopna a hong ding hi.'));
          return;
        }
        if (p.kind === 'account') {
          const s = on();
          if (!linkOf(p)?.connected || s.has(p.id)) {
            const r = await connectFlow(p);
            if (r !== 'off') return;
            for (const id of linkOf(p)?.plugins || [p.id]) s.delete(id);
            put([...s]); links = (await A.api('/connect').then((x) => x.json()).catch(() => ({ providers: links }))).providers; draw(); return;
          }
        }
        const s = on(); s.has(p.id) ? s.delete(p.id) : s.add(p.id);
        put([...s]); draw();
      };
      const tile = (p) => {
        const s = on();
        const row = document.createElement('div'); row.className = 'plug';
        const acc = p.kind === 'account' ? linkOf(p) : null;
        const state = p.kind === 'account' && !p.ready ? `<span class="plug-soon">${A.esc(L('Soon', 'မကြာမီ', 'Hong ding'))}</span>`
          : acc && !acc.connected ? `<button class="plug-btn">${A.esc(L('Connect', 'ချိတ်', 'Zom'))}</button>`
          : `<button class="plug-btn ${s.has(p.id) ? 'on' : ''}">${s.has(p.id) ? '✓ ' + A.esc(L('Added', 'ထည့်ပြီး', 'Koih zo')) : '+ ' + A.esc(L('Add', 'ထည့်', 'Koih'))}</button>`;
        row.innerHTML = `<span class="plug-txt"><b>${A.esc(p.name)}</b><span>${A.esc(p.blurb)} · ${A.esc(acc?.connected && acc.account ? acc.account : KIND[p.kind]())}</span></span>${state}`;
        row.prepend(icon(p));
        row.querySelector('.plug-btn')?.addEventListener('click', () => toggle(p));
        return row;
      };
      const section = (title, items) => {
        if (!items.length) return;
        const h = document.createElement('h3'); h.className = 'plug-h'; h.textContent = title; list.append(h);
        for (const p of items) list.append(tile(p));
      };
      const draw = () => {
        list.replaceChildren();
        const q = search.value.trim().toLowerCase();
        if (q) { section(L('Results', 'ရလဒ်', 'Zonna'), c.filter((p) => `${p.name} ${p.blurb} ${p.category}`.toLowerCase().includes(q))); return; }
        // Connections: each account, what Zolai GPT may do with it, when it was last used, and its activity log.
        const linked = links.filter((l) => l.connected);
        if (linked.length) {
          const h = document.createElement('h3'); h.className = 'plug-h'; h.textContent = L('Connections', 'ချိတ်ဆက်ထားတာ', 'Zopna te'); list.append(h);
          const ago = (t) => { if (!t) return L('not used yet', 'မသုံးရသေး', 'zang nai lo'); const m = Math.round((Date.now() - t) / 60000); return m < 60 ? L(`used ${Math.max(1, m)} min ago`, `${Math.max(1, m)} မိနစ်က သုံး`, `min ${Math.max(1, m)} ma`) : m < 1440 ? L(`used ${Math.round(m / 60)} h ago`, `${Math.round(m / 60)} နာရီက သုံး`, `nai ${Math.round(m / 60)} ma`) : L(`used ${Math.round(m / 1440)} d ago`, `${Math.round(m / 1440)} ရက်က သုံး`, `ni ${Math.round(m / 1440)} ma`); };
          for (const l of linked) {
            const row = document.createElement('div'); row.className = 'plug conn-row';
            row.innerHTML = `<span class="plug-txt"><b>${A.esc(l.id === 'github' ? 'GitHub' : 'Google')} · ${A.esc(l.account || '')}</b><span>${icon3('🔒')} ${A.esc(L('Read only', 'ဖတ်ရုံသာ', 'Sim bek'))} · ${A.esc(ago(l.lastUsed))}</span></span><button class="plug-btn">${A.esc(L('Activity', 'မှတ်တမ်း', 'Zatna'))}</button>`;
            row.querySelector('.plug-btn').onclick = () => openConnActivity();
            list.append(row);
          }
        }
        const s = on();
        const installed = c.filter((p) => s.has(p.id));
        if (installed.length) {
          const h = document.createElement('h3'); h.className = 'plug-h'; h.textContent = L('Installed', 'ထည့်ထားပြီး', 'Koih zo'); list.append(h);
          const strip = document.createElement('div'); strip.className = 'plug-strip';
          for (const p of installed) strip.append(icon(p));
          list.append(strip);
        }
        section(L('Popular', 'လူကြိုက်များ', 'Mi tampi deih'), c.filter((p) => p.popular));
        section(L('New & noteworthy', 'အသစ်', 'A thak'), c.filter((p) => p.isNew));
        const cats = [...new Set(c.map((p) => p.category))];
        for (const cat of cats) section(cat, c.filter((p) => p.category === cat && !p.popular && !p.isNew));
        const tip = document.createElement('p'); tip.className = 'muted plug-tip';
        tip.textContent = L('Just ask in chat — e.g. "weather in Tedim", "BTC price", "find a hotel in Bangkok on Agoda", "send this on WhatsApp".',
          'Chat မှာ မေးလိုက်ရုံပါ — ဥပမာ "Tedim ရာသီဥတု"၊ "BTC ဈေး"၊ "Bangkok မှာ Agoda နဲ့ ဟိုတယ်ရှာ"၊ "ဒါကို WhatsApp နဲ့ ပို့"။',
          'Chat ah dong in — "Tedim huihkhua", "BTC man", "Agoda ah Bangkok hotel zong", "WhatsApp in khak".');
        list.append(tip);
      };
      search.oninput = draw;
      draw();
    }).catch(() => { list.innerHTML = `<div class="muted">${A.esc(L('Plugins need the latest server update.', 'Server update လိုသေးပါတယ်။', 'Server update kisam lai hi.'))}</div>`; });
  });
}
