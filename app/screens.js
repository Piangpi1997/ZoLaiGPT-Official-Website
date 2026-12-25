// Zolai GPT web app — screens copied from the Android app: Discover (Thuthak),
// Bible news + Study library, and Plans & credits.
import { icon3 } from './icons3.js?v=133';
import { openView, closeView } from './features.js?v=133';
import { tngButton } from './tng.js?v=133';
let A;
export function initScreens(helpers) { A = helpers; }
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

// ---------- Discover / Bible news (DiscoverScreen.kt) ----------
const NEWS = [
  ['foryou', 'For You', 'Nangma adingin', 'သင့်အတွက်'], ['top', 'Top Stories', 'Thupi te', 'ထိပ်တန်း'], ['myanmar', 'Myanmar', 'Myanmar', 'မြန်မာ'],
  ['zomi', 'Zomi', 'Zomi', 'Zomi'], ['asia', 'Asia', 'Asia', 'အာရှ'], ['tech', 'Tech', 'Tech', 'နည်းပညာ'], ['science', 'Science', 'Science', 'သိပ္ပံ'],
  ['health', 'Health', 'Cidamna', 'ကျန်းမာရေး'], ['business', 'Business', 'Sumbawlna', 'စီးပွားရေး'], ['faith', 'Faith', 'Upna', 'ယုံကြည်ခြင်း'],
  ['sports', 'Sports', 'Lawmte', 'အားကစား'], ['culture', 'Arts & Culture', 'Ngeina', 'အနုပညာ'],
];
const BIBLE_NEWS = [['bible', 'Bible news', 'Lai Siangtho thu', 'ကျမ်းစာ သတင်း'], ['theology', 'Theology', 'Pasian thu sinna', 'ဓမ္မပညာ'], ['study', 'Study', 'Sinna', 'လေ့လာရေး']];
const label = (c) => (A.lang() === 'zom' ? c[2] : A.lang() === 'my' ? c[3] : c[1]);
const cache = new Map();
const newsLang = () => ({ en: 'English', my: 'Burmese', zom: 'Zomi (Tedim)' }[A.lang()]);
function newsCached(cat) {
  const key = cat + '|' + newsLang();
  if (cache.has(key)) return cache.get(key);
  try { const v = JSON.parse(localStorage.getItem('zgapp-news-' + key) || 'null'); if (v && Date.now() - v.at < 3 * 864e5) { cache.set(key, v); return v; } } catch {}
  return null;
}
const inflight = new Map();
// News feeds sometimes send HTML in titles and summaries ("<p>…</p><ul><li>"); show plain text.
function plainText(t) {
  if (!t || !/[<&]/.test(t)) return t || '';
  return (new DOMParser().parseFromString(t, 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim();
}
export function fetchNews(cat) {
  const key = cat + '|' + newsLang();
  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    const r = await A.api(`/discover?category=${encodeURIComponent(cat)}&lang=${encodeURIComponent(newsLang())}`);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || A.t('failed'));
    const v = { at: Date.now(), stories: (j.stories || []).slice(0, 30) };
    cache.set(key, v);
    try { localStorage.setItem('zgapp-news-' + key, JSON.stringify(v)); } catch {}
    return v.stories;
  })().finally(() => inflight.delete(key));
  inflight.set(key, p); return p;
}
/** Warm the first tabs in the background (the app keeps news on the phone). */
export function prefetchNews() { for (const c of ['foryou', 'top', 'myanmar', 'zomi']) { const h = newsCached(c); if (!h || Date.now() - h.at > 10 * 60e3) fetchNews(c).catch(() => {}); } }

export function openDiscover(bible = false) {
  const cats = bible ? BIBLE_NEWS : NEWS;
  openView(bible ? L('Bible news', 'ကျမ်းစာ သတင်း', 'Lai Siangtho thu') : L('Discover', 'သတင်း', 'Thuthak'), (body) => {
    body.innerHTML = `<div class="disc"><div class="glass-tabs"></div><div class="disc-list"></div></div>`;
    const tabs = $('.glass-tabs', body), list = $('.disc-list', body);
    if (!bible) {
      const bell = document.createElement('button'); bell.className = 'icon-btn'; bell.setAttribute('aria-label', L('News alerts', 'သတင်း သတိပေးချက်', 'Thu kiphawkna'));
      bell.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';
      bell.onclick = () => openAlerts(() => draw());
      $('#viewHeadExtra')?.replaceChildren(bell);
    }
    let cur = store('zgapp-disc-' + bible, cats[0][0]);
    if (!cats.some((c) => c[0] === cur)) cur = cats[0][0];
    for (const c of cats) {
      const b = document.createElement('button'); b.textContent = label(c); b.dataset.k = c[0];
      b.onclick = () => { cur = c[0]; save('zgapp-disc-' + bible, cur); draw(); }; tabs.append(b);
    }
    async function draw() {
      tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k === cur));
      tabs.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      if (cur === 'study') { study(list); return; }
      if (!bible && cur === cats[0][0]) alertHits(body);
      const want = cur;
      const hit = newsCached(cur);
      if (hit) render(hit.stories); else list.innerHTML = skeleton();
      // Like the app: show what is saved at once, refresh behind it.
      if (hit && Date.now() - hit.at < 10 * 60e3) return;
      try {
        const stories = await fetchNews(cur);
        if (want === cur && list.isConnected) render(stories);
      } catch (e) { if (!hit && want === cur) list.innerHTML = `<div class="err-box">${esc(e.message)}</div>`; }
    }
    function render(stories) {
      stories = stories.map(s => ({ ...s, title: plainText(s.title), summary: plainText(s.summary) }));
      if (!stories.length) { list.innerHTML = `<p class="muted" style="text-align:center;padding:40px 0">${esc(L('No stories right now.', 'သတင်း မရှိသေးပါ။', 'Thu om nai lo hi.'))}</p>`; return; }
      list.innerHTML = '';
      // "Today in 60 seconds": the top stories as swipeable cards, plus one short audio briefing.
      if (!bible && stories.length >= 3) {
        const top = stories.slice(0, 5);
        const w = document.createElement('section'); w.className = 'brief';
        w.innerHTML = `<div class="brief-h"><b>${esc(L('Today in 60 seconds', 'ဒီနေ့ ၆၀ စက္ကန့်', 'Tuni seconds 60 sung'))}</b><button class="brief-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/></svg><span>${esc(L('Listen', 'နားထောင်', 'Ngai'))}</span></button></div><div class="brief-row"></div>`;
        const row = w.querySelector('.brief-row');
        top.forEach((s, i) => {
          const c = document.createElement('button'); c.className = 'brief-card';
          if (s.image) c.style.backgroundImage = `linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.75)),url("${s.image.replace(/"/g, '')}")`;
          c.innerHTML = `<small>${i + 1}/${top.length} · ${esc(s.source || host(s.url))}</small><b>${esc(s.title)}</b>`;
          c.onclick = () => { closeView(); A.ask(L(`Tell me more about this story: ${s.title}\n${s.url}`, `ဒီသတင်းအကြောင်း အသေးစိတ် ပြောပြပါ: ${s.title}\n${s.url}`, `Hih thuthak tawh kisai a kicing zaw in gen in: ${s.title}\n${s.url}`)); };
          row.append(c);
        });
        const play = w.querySelector('.brief-play');
        play.onclick = () => listenStory(play, top.map((s, i) => `${i + 1}. ${s.title}.`).join(' '));
        list.append(w);
      }
      stories.forEach((s, i) => {
        // The app's story card: tap it and Zolai GPT explains the story in your language.
        const c = document.createElement('article'); c.className = 'story card';
        const img = s.image ? `<img src="${esc(s.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
        const ago = s.published ? agoText(s.published) : (s.when || '');
        c.innerHTML = `<button class="st-main">${img}<div class="when">${i === 0 ? esc(L('Trending now', 'လူကြိုက်များနေ', 'Tu-in a lar')) : esc(ago)}</div><h3 class="serif">${esc(s.title)}</h3>${s.summary ? `<p>${esc(s.summary)}</p>` : ''}</button>
          <div class="st-meta"><span>${i === 0 && ago ? esc(ago) + ' · ' : ''}${esc(s.source || host(s.url))}${s.also?.length ? ` · ${esc(s.also[0].source)}${s.also.length > 1 ? ' +' + (s.also.length - 1) : ''}` : ''}</span><button class="st-listen"><svg viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6.5" rx="2"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="2"/></svg><span>${esc(L('Listen', 'နားထောင်', 'Ngai'))}</span></button><button class="st-share" aria-label="Share"><svg viewBox="0 0 24 24"><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4M8.2 13.2l7.6 4"/></svg></button></div>
          <a class="st-src" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(L('Read at the source', 'မူရင်းမှာ ဖတ်မယ်', 'A bulpi ah sim'))} ↗</a>`;
        c.querySelector('.st-main').onclick = () => openStory(s);
        // Grouped story: the same news from other sources, so differences can be read.
        if (s.also?.length) {
          const more = document.createElement('button'); more.className = 'st-also';
          more.textContent = L(`${s.also.length + 1} sources`, `သတင်းရင်းမြစ် ${s.also.length + 1} ခု`, `Source ${s.also.length + 1}`);
          more.onclick = () => {
            const w = document.createElement('div');
            w.innerHTML = `<h3>${esc(L('What sources say', 'သတင်းရင်းမြစ်တွေ ဘာပြောလဲ', 'Source te in bang gen'))}</h3>`;
            for (const x of [{ source: s.source, url: s.url, title: s.title }, ...s.also]) {
              const a = document.createElement('a'); a.className = 'vrow'; a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
              a.innerHTML = `<span><b>${esc(x.source || host(x.url))}</b><small>${esc(x.title)}</small></span>`; w.append(a);
            }
            const ask = document.createElement('button'); ask.className = 'btn dark'; ask.style.marginTop = '12px';
            ask.textContent = L('Compare them for me', 'နှိုင်းယှဉ်ပေးပါ', 'Kiteh in en sak in');
            ask.onclick = () => { A.closeSheet(); closeView(); A.ask(L('Compare how these sources report this story. Say what they agree on and where they differ:\n', 'ဒီသတင်းကို သတင်းရင်းမြစ်တွေ ဘယ်လို ရေးလဲ နှိုင်းယှဉ်ပါ။ တူတာနဲ့ ကွဲတာ ပြောပါ:\n', 'Hih thu source te in a gelh dan kiteh in en in:\n') + [s, ...s.also].map((x) => `- ${x.source}: ${x.title} ${x.url}`).join('\n')); };
            w.append(ask); A.openSheet(w);
          };
          c.querySelector('.st-meta').after(more);
        }
        c.querySelector('.st-share').onclick = () => { if (navigator.share) navigator.share({ title: s.title, url: s.url }).catch(() => {}); else navigator.clipboard.writeText(s.url).then(() => A.toast('Copied')); };
        const lb = c.querySelector('.st-listen');
        lb.onclick = () => listenStory(lb, `${s.title}. ${s.summary || ''}`);
        list.append(c);
      });
    }
    draw();
  });
}
// News alerts: words or places to follow; matching new stories come as notifications (phone app) and show here.
async function alertHits(body) {
  body.querySelector('.al-hits')?.remove();
  const r = await A.api('/alerts').catch(() => null); if (!r?.ok) return;
  const d = await r.json(); if (!d.hits?.length) return;
  const w = document.createElement('div'); w.className = 'al-hits';
  w.innerHTML = `<div class="pg-sec">${icon3('🔔')} ${esc(L('Your alerts', 'သင့် သတိပေးချက်', 'Na kiphawkna'))}</div>` + d.hits.slice(0, 5).map((h) => `<a class="vrow" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer"><span><b>${esc(h.title)}</b><small>${esc(h.word)} · ${esc(h.source || host(h.url))} · ${esc(agoText(h.at))}</small></span></a>`).join('');
  body.querySelector('.disc-list')?.before(w);
}
async function openAlerts(after) {
  const w = document.createElement('div'); w.className = 'al';
  let words = [];
  const draw = () => {
    w.innerHTML = `<h3>${esc(L('News alerts', 'သတင်း သတိပေးချက်', 'Thu kiphawkna'))}</h3>
      <p class="muted">${esc(L('Follow up to 5 words or places. When a new Zomi, Myanmar, Asia or top story mentions one, it shows at the top of News, and the phone app gets a notification.', 'စကားလုံး/နေရာ ၅ ခုအထိ လိုက်ကြည့်နိုင်။ သတင်းအသစ်မှာ ပါလာရင် News ထိပ်မှာ ပြပြီး ဖုန်း app ကို အသိပေး။', 'Kammal/mun 5 dong zui thei.'))}</p>
      <div class="al-words">${words.map((x, i) => `<button class="chip al-rm" data-i="${i}">${esc(x)} ✕</button>`).join('')}</div>
      ${words.length < 5 ? `<form class="al-add"><input maxlength="40" placeholder="${esc(L('e.g. Kalay, Tedim, visa', 'ဥပမာ ကလေး၊ တီးတိန်၊ visa', 'e.g. Kalay, Tedim'))}"><button class="btn dark">${esc(L('Add', 'ထည့်', 'Guang'))}</button></form>` : ''}
      <p class="muted" style="font-size:13px">${esc(L('Only news from now on. Up to 6 alerts a day.', 'အခုကစပြီး သတင်းတွေပဲ။ တစ်ရက် ၆ ကြိမ်အထိ။', 'Tu-a kipan thu bek.'))}</p>`;
    w.querySelectorAll('.al-rm').forEach((b) => { b.onclick = () => save(words.filter((_, i) => i !== +b.dataset.i)); });
    const f = w.querySelector('.al-add');
    if (f) f.onsubmit = (e) => { e.preventDefault(); const v = f.querySelector('input').value.trim(); if (v.length >= 2) save([...words, v]); };
  };
  const save = async (next) => {
    const r = await A.api('/alerts', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ words: next }) }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    if (!r?.ok) { A.toast(d?.message || L('Could not save.', 'မသိမ်းနိုင်ပါ။', 'Kem thei lo.')); return; }
    words = d.words || []; draw(); after?.();
  };
  w.innerHTML = '<p class="muted">…</p>'; A.openSheet(w);
  const r = await A.api('/alerts').catch(() => null);
  words = r?.ok ? (await r.json()).words || [] : [];
  draw();
}
// Story page: the story in full — what each source says, how it unfolded, what is not known yet.
async function openStory(s) {
  const w = document.createElement('div'); w.className = 'sp';
  const img = s.image ? `<img class="sp-img" src="${esc(s.image)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  w.innerHTML = `${img}<small class="muted">${esc(s.source || host(s.url))}${s.also?.length ? ' · ' + esc(L(`${s.also.length + 1} sources`, `သတင်းရင်းမြစ် ${s.also.length + 1} ခု`, `Source ${s.also.length + 1}`)) : ''}</small>
    <h3 class="serif">${esc(s.title)}</h3><div class="sp-body"><p class="muted shimmer">${esc(L('Reading around this story…', 'ဒီသတင်းကို ရှာဖတ်နေတယ်…', 'Hih thu sim lai…'))}</p></div>
    <div class="sp-act"><button class="btn dark sp-ask">${esc(L('Ask Zolai GPT', 'Zolai GPT ကို မေးမယ်', 'Zolai GPT dong'))}</button><a class="btn glass" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(L('Read at the source', 'မူရင်းမှာ ဖတ်မယ်', 'A bulpi ah sim'))} ↗</a></div>`;
  w.querySelector('.sp-ask').onclick = () => { A.closeSheet(); closeView(); A.ask(L(`Tell me more about this story: ${s.title}\n${s.url}`, `ဒီသတင်းအကြောင်း အသေးစိတ် ပြောပြပါ: ${s.title}\n${s.url}`, `Hih thuthak tawh kisai a kicing zaw in gen in: ${s.title}\n${s.url}`)); };
  A.openSheet(w, 'sp-sheet');
  const body = w.querySelector('.sp-body');
  const lang = { en: 'English', my: 'Burmese', zom: 'Zomi (Tedim)' }[A.lang()] || 'English';
  try {
    const r = await A.api('/studio/story', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: s.title, summary: s.summary, url: s.url, source: s.source, also: s.also || [], lang }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { body.innerHTML = `<p class="err-box">${esc(d.message || L('Could not open this story.', 'ဒီသတင်းကို မဖွင့်နိုင်ပါ။', 'Hih thu hong thei lo.'))}</p>`; if (r.status === 402) A.openPlans(); return; }
    const sec = (title, html) => (html ? `<div class="pg-sec">${esc(title)}</div>${html}` : '');
    body.innerHTML = `<p>${esc(d.brief)}</p>`
      + sec(L('What sources say', 'သတင်းရင်းမြစ်တွေ ဘာပြောလဲ', 'Source te in bang gen'), (d.sides || []).map((x) => `<div class="sp-side"><b>${esc(x.source)}</b><span>${esc(x.says)}</span></div>`).join(''))
      + sec(L('Timeline', 'ဖြစ်စဉ်', 'A tawntung'), (d.timeline?.length ? `<ol class="sp-tl">${d.timeline.map((x) => `<li><b>${esc(x.when)}</b><span>${esc(x.what)}</span></li>`).join('')}</ol>` : ''))
      + sec(L('Not known yet', 'မသိရသေးတာ', 'Theih nailoh'), (d.unknown?.length ? `<ul class="sp-unk">${d.unknown.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''))
      + sec(L('Sources', 'ရင်းမြစ်', 'Source te'), [{ source: s.source, url: s.url, title: s.title }, ...(s.also || []), ...(d.sources || []).map((x) => ({ source: host(x.url) || x.title, url: x.url, title: x.title }))]
        .filter((x, i, all) => x.url && all.findIndex((y) => y.url === x.url) === i).slice(0, 10)
        .map((x) => `<a class="vrow" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><span><b>${esc(x.source || host(x.url))}</b><small>${esc(x.title || '')}</small></span></a>`).join(''));
  } catch { body.innerHTML = `<p class="err-box">${esc(L('Could not open this story.', 'ဒီသတင်းကို မဖွင့်နိုင်ပါ။', 'Hih thu hong thei lo.'))}</p>`; }
}
function agoText(t) {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  if (m < 60) return L(`${m} min ago`, `${m} မိနစ်က`, `minit ${m} khit`);
  const h = Math.round(m / 60); if (h < 24) return L(`${h} hr ago`, `${h} နာရီက`, `nai ${h} khit`);
  const d = Math.round(h / 24); return L(`${d} d ago`, `${d} ရက်က`, `ni ${d} khit`);
}
let storyAudio = null;
async function listenStory(btn, text) {
  if (storyAudio) { storyAudio.a.pause(); const was = storyAudio.b; storyAudio = null; was.classList.remove('on'); if (was === btn) return; }
  btn.classList.add('on');
  try {
    const r = await A.api('/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 1000), voice: A.voice?.() }) });
    if (!r.ok) throw new Error();
    const a = new Audio(URL.createObjectURL(await r.blob())); storyAudio = { a, b: btn };
    a.onended = () => { btn.classList.remove('on'); storyAudio = null; }; await a.play();
  } catch { btn.classList.remove('on'); A.toast(A.t('failed')); }
}
const skeleton = () => `<div class="sk sk-hero"></div><div class="sk sk-line"></div><div class="sk sk-line short"></div>${'<div class="sk sk-row"></div>'.repeat(4)}`;
const store = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

// ---------- Study library (StudyLibrary.kt) ----------
const BTH = 'B.Th', MA = 'M.A', PHD = 'PhD';
const SITES = [
  ['BibleProject', 'https://bibleproject.com', 'Animated overviews of every book of the Bible and its big themes. A clear first step before deeper study.', [BTH], 'Bible overview'],
  ['Bible Odyssey', 'https://www.bibleodyssey.org', 'Short articles by Bible scholars (SBL) on people, places and passages. Reliable answers to common questions.', [BTH, MA], 'Articles'],
  ['Bible Hub', 'https://biblehub.com', 'Many translations side by side, interlinear Hebrew/Greek, Strong\'s numbers and classic commentaries for every verse.', [BTH, MA], 'Bible tools'],
  ['Blue Letter Bible', 'https://www.blueletterbible.org', 'Word studies with lexicons (Strong\'s, Thayer, Gesenius), concordance search and commentaries.', [BTH, MA], 'Bible tools'],
  ['NET Bible (Lumina)', 'https://lumina.bible.org', 'The NET Bible with about 60,000 translators\' notes explaining Hebrew and Greek choices.', [BTH, MA, PHD], 'Translation notes'],
  ['STEP Bible', 'https://www.stepbible.org', 'Free scholarly Bible software from Tyndale House: original texts, lexicons, morphology and word searches.', [BTH, MA, PHD], 'Original languages'],
  ['Monergism', 'https://www.monergism.com', 'A large library of Reformed theology: classic books, sermons and articles, many free to read.', [BTH, MA], 'Theology library'],
  ['Religion Online', 'https://www.religion-online.org', 'Full texts of books and articles by leading theologians and Bible scholars.', [MA, PHD], 'Theology library'],
  ['BiblicalStudies.org.uk', 'https://www.biblicalstudies.org.uk', 'Thousands of free scholarly articles and out-of-print books on the Bible and theology (Rob Bradshaw).', [MA, PHD], 'Scholarly articles'],
  ['Theology on the Web', 'https://theologyontheweb.org.uk', 'Free theology journals, books and articles by topic: church history, missions, theology.', [MA, PHD], 'Scholarly articles'],
  ['Open Access Digital Theological Library', 'https://oadtl.org', 'A curated open-access library of theological books and journals, free for students and scholars.', [MA, PHD], 'Open-access library'],
  ['Theological Commons', 'https://commons.ptsem.edu', 'Princeton Theological Seminary\'s digital library: over 100,000 books and journals in theology and religion.', [MA, PHD], 'Digital library'],
  ['Bible and Interpretation', 'https://bibleinterp.arizona.edu', 'Articles by scholars on archaeology, history and current debates in biblical studies.', [MA, PHD], 'Scholarly articles'],
  ['Perseus Digital Library', 'https://www.perseus.tufts.edu', 'Greek and Latin texts with word-by-word tools: essential for New Testament background and Greek.', [MA, PHD], 'Original languages'],
  ['Sefaria', 'https://www.sefaria.org', 'The Hebrew Bible with Jewish commentaries, Talmud and Midrash, in Hebrew and English, all linked.', [MA, PHD], 'Original languages'],
  ['Society of Biblical Literature (SBL)', 'https://www.sbl-site.org', 'The main society of Bible scholars: journals (JBL), the SBL style guide, conferences and research news.', [MA, PHD], 'Scholarly society'],
  ['Google Scholar', 'https://scholar.google.com', 'Search scholarly articles, books and theses; see who cites a work and find free PDF versions.', [MA, PHD], 'Research search'],
  ['JSTOR', 'https://www.jstor.org', 'The major archive of academic journals in religion and theology (many need a library login).', [MA, PHD], 'Journals'],
  ['Digital Commons Network', 'https://network.bepress.com', 'Free theses, dissertations and papers from hundreds of universities, by subject.', [MA, PHD], 'Theses'],
  ['OATD', 'https://oatd.org', 'Open Access Theses and Dissertations: millions of free theses from around the world.', [PHD], 'Theses'],
  ['EThOS (UK PhD theses)', 'https://ethos.bl.uk', 'The British Library\'s index of UK doctoral theses (the service may be temporarily unavailable).', [PHD], 'Theses'],
  ['ProQuest Dissertations & Theses', 'https://www.proquest.com', 'The largest collection of dissertations; usually through a university library subscription.', [PHD], 'Theses'],
  ['Wheaton College PhD', 'https://www.wheaton.edu/graduate-school/degrees/phd-in-biblical-theological-studies', 'PhD in Biblical and Theological Studies at Wheaton College: program, requirements and admission.', [PHD], 'PhD program'],
  ['Faulkner University PhD', 'https://www.faulkner.edu/academics/college-of-biblical-studies/biblical-studies-degree-programs/doctor-of-philosophy-in-biblical-studies/', 'PhD in Biblical Studies at Faulkner University: courses, format and how to apply.', [PHD], 'PhD program'],
  ['TheologyDegree.org PhD Directory', 'https://www.theologydegree.org/programs/phd/', 'A directory of PhD programs in theology and biblical studies to compare schools.', [PHD], 'PhD programs'],
];
function study(list) {
  let level = store('zgapp-level', BTH);
  list.innerHTML = `<div class="glass-tabs levels"></div><p class="muted hint">${esc(L('Tap a site for what it offers and how to study with it.', 'Site တစ်ခုကို နှိပ်ပြီး ဘာတွေရလဲ ဘယ်လိုလေ့လာရမလဲ ကြည့်ပါ။', 'Site khat nuai in, bang om a, bangci sin ding hiam en in.'))}</p><div class="sites"></div>`;
  const tabs = $('.levels', list), box = $('.sites', list);
  for (const l of [BTH, MA, PHD]) { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { level = l; save('zgapp-level', l); draw(); }; tabs.append(b); }
  const pro = () => { const c = A.credits(); return c?.unlimited || ['pro', 'ultra'].includes(c?.plan); };
  function draw() {
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.textContent === level));
    box.innerHTML = '';
    for (const [name, url, about, levels, kind] of SITES.filter((s) => s[3].includes(level))) {
      const b = document.createElement('button'); b.className = 'site';
      b.innerHTML = `<img src="https://icons.duckduckgo.com/ip3/${host(url)}.ico" alt="" onerror="this.style.visibility='hidden'"><span><b>${esc(name)}</b><small>${esc(kind)} · ${esc(host(url))}</small><span class="about">${esc(about)}</span></span>`;
      b.onclick = () => {
        if (!pro()) { proLock(); return; }
        const s = document.createElement('div');
        s.innerHTML = `<h3>${esc(name)}</h3><p class="muted" style="margin:0 4px 16px">${esc(about)}</p>`;
        const open = document.createElement('a'); open.className = 'pill-btn dark'; open.textContent = L('Open site', 'Site ဖွင့်မယ်', 'Site hong in'); open.href = url; open.target = '_blank'; open.rel = 'noopener';
        const guide = document.createElement('button'); guide.className = 'pill-btn'; guide.textContent = L('Study guide', 'လေ့လာရေး လမ်းညွှန်', 'Sinna lampi');
        guide.onclick = () => { A.closeSheet(); closeView(); A.ask(L(`Make a ${level} study guide for using ${name} (${url}): what it offers and a step-by-step plan.`, `${name} (${url}) ကို ${level} အဆင့် လေ့လာဖို့ လမ်းညွှန် ရေးပေးပါ။`, `${name} (${url}) zangin ${level} sinna lampi gelh in.`)); };
        s.append(open, guide); A.openSheet(s);
      };
      box.append(b);
    }
  }
  draw();
}
function proLock() {
  const s = document.createElement('div');
  s.innerHTML = `<div style="text-align:center;padding:6px 4px 4px"><div style="font-size:44px">${icon3('🔒')}</div><h3 style="margin:8px 0">${esc(L('Study library is a Pro feature', 'Study library က Pro အတွက်ပါ', 'Sinna library pen Pro adingin hi'))}</h3><p class="muted">${esc(L('Get Pro or Ultra to open the B.Th, M.A and PhD study sites and study guides.', 'B.Th, M.A, PhD site နဲ့ လမ်းညွှန်တွေ သုံးဖို့ Pro ဒါမှမဟုတ် Ultra ဝယ်ပါ။', 'B.Th, M.A, PhD site te zat dingin Pro ahih kei leh Ultra la in.'))}</p></div>`;
  const b = document.createElement('button'); b.className = 'pill-btn dark'; b.textContent = L('See plans', 'Plan တွေ ကြည့်မယ်', 'Plan te en in');
  b.onclick = () => { A.closeSheet(); openPlansScreen(); }; s.append(b); A.openSheet(s);
}

// ---------- Plans & credits (PlusScreen.kt) ----------
const PLAN_INFO = {
  fast: [['Models: Fast, Thinking'], ['Everyday questions, Live talk, translations']],
  pro: [['Models: Fast, Thinking, Pro, GPT Pro'], ['Best for study, writing, code and long files']],
  ultra: [['Models: Fast, Thinking, Pro, GPT Pro'], ['App builder, video maker and first to get new features'], ['A set number of credits every 30 days — not unlimited']],
};
const WHY = [
  ['⚡', 'Answers without waiting — more credits every month'], ['🧠', 'Thinking, Pro and GPT models for study, work and code'],
  ['🎙️', 'Longer Live voice talks in Zomi, Burmese and English'], ['🖼️', 'Pictures, files, subtitles and PDFs made for you'],
  ['🔗', 'Read TikTok, Facebook, Instagram and YouTube links'], ['📱', 'Ultra: build your own Android app (APK)'], ['🎬', 'Ultra: make short videos from a description or a photo'],
];
// The app's seasonal look (SeasonTheme.kt): Christmas from 30 Nov to 31 Dec (Myanmar/Malaysia time).
const XMAS_FROM = Date.parse('2026-11-29T16:00:00Z'), XMAS_TO = Date.parse('2026-12-31T16:00:00Z');
// Prices are in US dollars; this shows about how much that is in other money.
const FX = [
  ['MYR', 'RM', 'Malaysian ringgit', 'မလေးရှား ရင်းဂစ်'], ['MMK', 'Ks', 'Myanmar kyat', 'မြန်မာ ကျပ်'], ['SGD', 'S$', 'Singapore dollar', 'စင်္ကာပူ ဒေါ်လာ'],
  ['THB', '฿', 'Thai baht', 'ထိုင်း ဘတ်'], ['INR', '₹', 'Indian rupee', 'အိန္ဒိယ ရူပီး'], ['PHP', '₱', 'Philippine peso', 'ဖိလစ်ပိုင် ပီဆို'],
  ['IDR', 'Rp', 'Indonesian rupiah', 'အင်ဒိုနီးရှား ရူပီယာ'], ['EUR', '€', 'Euro', 'ယူရို'], ['GBP', '£', 'British pound', 'ဗြိတိန် ပေါင်'],
  ['AUD', 'A$', 'Australian dollar', 'သြစတြေးလျ ဒေါ်လာ'], ['JPY', '¥', 'Japanese yen', 'ဂျပန် ယန်း'], ['KRW', '₩', 'Korean won', 'ကိုရီးယား ဝမ်'],
  ['CNY', 'CN¥', 'Chinese yuan', 'တရုတ် ယွမ်'], ['TWD', 'NT$', 'Taiwan dollar', 'ထိုင်ဝမ် ဒေါ်လာ'], ['CAD', 'C$', 'Canadian dollar', 'ကနေဒါ ဒေါ်လာ'],
];
// Used only when the live rates cannot be loaded (approximate, late 2026).
const FX_FALLBACK = { MYR: 4.2, MMK: 2100, SGD: 1.3, THB: 33, INR: 88, PHP: 58, IDR: 16500, EUR: 0.86, GBP: 0.75, AUD: 1.52, JPY: 152, KRW: 1400, CNY: 7.1, TWD: 31, CAD: 1.38 };
async function fxRates() {
  try { const s = JSON.parse(localStorage.getItem('zgapp-fx') || 'null'); if (s && Date.now() - s.at < 12 * 3600e3) return s; } catch {}
  const tries = [
    ['https://open.er-api.com/v6/latest/USD', (j) => j.result === 'success' && j.rates],
    ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json', (j) => j.usd && Object.fromEntries(Object.entries(j.usd).map(([k, v]) => [k.toUpperCase(), v]))],
  ];
  for (const [url, pick] of tries) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout?.(6000) }); if (!r.ok) continue;
      const rates = pick(await r.json()); if (!rates?.MYR) continue;
      const s = { at: Date.now(), rates, live: true }; try { localStorage.setItem('zgapp-fx', JSON.stringify(s)); } catch {}
      return s;
    } catch {}
  }
  return { at: Date.now(), rates: FX_FALLBACK, live: false };
}
const fxFmt = (n, code) => { const big = n >= 1000 || ['MMK', 'IDR', 'KRW', 'JPY'].includes(code); return big ? Math.round(n).toLocaleString() : n.toFixed(2); };
const money = (v, cur) => { const n = Number(v) || 0; return (cur === 'USD' || !cur ? '$' : cur + ' ') + (Number.isInteger(n) ? n : n.toFixed(2)); };

export async function openPlansScreen() {
  A.closeSheet();
  openView(L('Plans & credits', 'Plan နဲ့ Credits', 'Plan te leh credits'), (body) => {
    const now = Date.now(), xmas = now >= XMAS_FROM && now < XMAS_TO;
    body.innerHTML = `<div class="plusx ${xmas ? 'xmas' : ''}">${xmas ? '<div class="sky"><div class="lights"></div><div class="hill"></div><div class="snow"></div></div>' : ''}<div class="plus-in"><div class="thinking" style="justify-content:center;padding:60px 0"><span class="shimmer">…</span></div></div><div class="plus-bar"><button class="getbtn"></button><button class="refresh" aria-label="Refresh"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg></button></div></div>`;
    const inner = $('.plus-in', body);
    const snow = $('.snow', body); if (snow) for (let i = 0; i < 40; i++) { const f = document.createElement('i'); f.style.cssText = `left:${Math.random() * 100}%;animation-delay:${-Math.random() * 12}s;animation-duration:${8 + Math.random() * 8}s;width:${2 + Math.random() * 4}px;height:${2 + Math.random() * 4}px`; snow.append(f); }
    let timer = 0;
    /** The success moment: a big tick, at once (the page then shows the new plan). */
    function paidDone(item) {
      const ok = document.createElement('div'); ok.className = 'pay-ok';
      ok.innerHTML = `<div><i>✓</i><b>${esc(L('Payment successful', 'ငွေပေးချေမှု အောင်မြင်ပါပြီ', 'Sum piakna a zo hi'))}</b><p>${esc(item.name)} ${esc(L('is on your account now.', 'ကို သင့် account ထဲ ထည့်ပြီးပါပြီ။', 'na account ah om zo hi.'))}</p></div>`;
      body.append(ok); ok.onclick = () => ok.remove(); setTimeout(() => ok.remove(), 3500);
      try { navigator.vibrate?.(30); } catch {}
    }
    async function load(force) {
      const c = force || !A.credits() ? await A.reloadCredits() : A.credits();
      if (!c) { inner.innerHTML = `<div class="err-box" style="margin-top:80px">${esc(A.t('failed'))}</div>`; return; }
      draw(c);
    }
    $('.refresh', body).onclick = () => load(true);
    function draw(c) {
      const cur = c.payment?.currency || 'USD', off = c.promo?.percent || 0;
      const sale = (p) => off ? Math.round(p * (100 - off)) / 100 : p;
      const plans = (c.plans || []).filter((p) => p.price > 0);
      let picked = plans.find((p) => p.id === 'pro') || plans[0];
      const free = (c.plans || []).find((p) => p.id === 'free');
      const until = c.promo?.until || (xmas ? XMAS_TO : null);
      inner.innerHTML = `
        <div class="pcard"><div><div class="pn">${c.unlimited ? '∞' : (c.left ?? 0).toLocaleString()}</div><div class="pl">${c.unlimited ? esc(L('Unlimited (owner / tester)', 'အကန့်အသတ်မဲ့ (owner / tester)', 'A tawp om lo (owner / tester)')) : esc(L('credits left', 'credits ကျန်', 'credits om lai'))}</div>${c.unlimited ? '' : `<span class="ppill">${esc((c.plans || []).find((p) => p.id === c.plan)?.name || 'Free')}${c.planUntil ? ' · ' + new Date(c.planUntil).toLocaleDateString() : c.plan === 'free' ? ' · ' + esc(L('one-time credits', 'တစ်ကြိမ်သာ ရ', 'khatvei bek')) : ''}</span>`}</div><div class="coins"><i></i><i></i><i></i><i></i><i></i><b>✦</b></div></div>
        ${c.promo ? `<div class="sale"><div class="sale-t">${esc(xmas ? 'Christmas Sale' : (c.promo.label || '').replace(/·.*$/, '').trim() || 'Sale')}</div><div class="sale-row"><span class="pct">${off}% off</span>${xmas ? '<span class="holly">🌿</span>' : ''}</div><div class="sale-d">${esc(L('Every plan and top-up at half price.', 'Plan နဲ့ Top-up အားလုံး တစ်ဝက်ဈေး။', 'Plan leh top-up khempeuh a man a kim in.'))}</div>${until ? '<div class="count"></div>' : ''}<div class="gift">🎁</div></div>` : ''}
        <h3 class="ph">${esc(L('Choose a plan', 'Plan ရွေးပါ', 'Plan teel in'))}</h3>
        <p class="muted pfree">${esc(L(`Free: ${free?.credits ?? 100} credits once per account (no monthly refill).`, `Free: account တစ်ခုကို credits ${free?.credits ?? 100} တစ်ကြိမ်သာ (လစဉ် ပြန်မဖြည့်ပါ)။`, `Free: account khat in credits ${free?.credits ?? 100} khatvei bek.`))}</p>
        <div class="glass-tabs dark ptabs">${plans.map((p) => `<button data-id="${p.id}">${esc(p.name)}</button>`).join('')}</div>
        <div class="plan-card"></div>
        <div class="fxbox"><button type="button" class="fx-toggle" aria-expanded="false"><b>${esc(L('Price in your money', 'သင့်ငွေနဲ့ ဈေးနှုန်း', 'Na sum in a man'))}</b><span class="fx-sum"></span><svg class="fx-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button><div class="fx-body"><div class="fx-in"><div class="fx-head"><select class="fx-main" aria-label="Currency">${FX.map(([k, , n, m]) => `<option value="${k}">${k} · ${esc(L(n, m, n))}</option>`).join('')}</select></div><div class="fx-big"></div><div class="fx-grid"></div><p class="muted fx-note"></p></div></div></div>
        ${(c.packs || []).map((p) => `<button class="topup" data-id="${p.id}"><span><b>${esc(p.name)}</b><small>${p.credits.toLocaleString()} credits · ${esc(L('never expire · any plan', 'သက်တမ်းမကုန် · ဘယ် plan မဆို'))}</small></span><span class="pr">${off ? `<s>${money(p.price, cur)}</s>` : ''}<b>${money(sale(p.price), cur)}</b></span></button>`).join('')}
        ${c.subscription?.status === 'ACTIVE' ? `<div class="subcard"><b>${esc(L('Renews every 30 days', 'ရက် ၃၀ တိုင်း အလိုအလျောက် သက်တမ်းတိုးနေပါတယ်', 'Ni 30 khat ciangin a thak in kizom'))} · ${esc((c.plans || []).find((p) => p.id === c.subscription.item)?.name || c.subscription.item)}</b><small>${esc(L('PayPal charges the plan price each month. Stop any time; the days you paid for stay.', 'PayPal က လစဉ် plan ဈေးကို ဖြတ်ပါမယ်။ ဘယ်အချိန်မဆို ရပ်လို့ရပြီး ပေးပြီးသား ရက်တွေ ကျန်ပါမယ်။', 'PayPal in kha simin plan man la ding hi.'))}</small><button class="stopsub">${esc(L('Stop renewal', 'သက်တမ်းတိုးခြင်း ရပ်မယ်', 'Kizom khawl in'))}</button></div>` : ''}
        ${c.payment?.subscribe && c.subscription?.status !== 'ACTIVE' ? `<label class="monthly"><span><b>${esc(L('Renew every month automatically', 'လစဉ် အလိုအလျောက် သက်တမ်းတိုးမယ်', 'Kha simin amah tawh kizom'))}</b><small>${esc(L('No need to buy again each month. Stop any time.', 'လတိုင်း ပြန်ဝယ်စရာ မလိုပါ။ ဘယ်အချိန်မဆို ရပ်လို့ရပါတယ်။', 'Kha simin lei kik kul lo.'))}</small></span><input type="checkbox" class="monthlybox"></label>` : ''}
        ${c.payment?.auto ? `<button class="paynow"><b>${esc(L('Pay now with PayPal or card', 'PayPal / Card နဲ့ ချက်ချင်း ပေးမယ်', 'PayPal / card tawh pia in'))}</b><small>${esc(L('Credits are added automatically in a few seconds.', 'ငွေပေးပြီးတာနဲ့ credits အလိုအလျောက် ဝင်ပါမယ်။', 'Credits a kisam in hong lut pah ding hi.'))}</small></button><div class="pp-inline" hidden></div><p class="muted or">${esc(L('or pay with Touch \'n Go below', 'ဒါမှမဟုတ် Touch \'n Go နဲ့ အောက်မှာ ပေးပါ', 'ahih kei leh Touch \'n Go tawh'))}</p>` : ''}
        <h3 class="ph paystart">${esc(L('How to pay', 'ငွေပေးချေနည်း', 'Bangci pia ding'))}</h3>
        <ol class="steps2"><li><i>1</i><span class="s1"></span></li><li><i>2</i><span>${esc(L("Pay with Touch 'n Go eWallet or PayPal: scan the QR below, or save it and open it in your banking app.", "Touch 'n Go eWallet (သို့) PayPal နဲ့ ပေးပါ။ အောက်က QR ကို scan ဖတ်ပါ၊ ဒါမှမဟုတ် သိမ်းပြီး ဘဏ် app ထဲမှာ ဖွင့်ပါ။"))}</span></li><li><i>3</i><span>${esc(L('Send the payment screenshot on WhatsApp. The message already has your account and plan.', 'ငွေပေးပြီးတဲ့ screenshot ကို WhatsApp နဲ့ ပို့ပါ။ စာထဲမှာ သင့် account နဲ့ plan ပါပြီးသားပါ။'))}</span></li><li><i>4</i><span>${esc(L('Your credits are added as soon as the payment is checked (usually within a few hours). Pull this page down or reopen it to see them.', 'ငွေပေးချေမှု စစ်ပြီးတာနဲ့ credits ဝင်ပါမယ် (များသောအားဖြင့် နာရီပိုင်းအတွင်း)။ ဒီစာမျက်နှာကို ပြန်ဖွင့်ပြီး ကြည့်ပါ။'))}</span></li></ol>
        <div class="glass-tabs dark paytabs"></div><img class="qr-img" alt="Payment QR">
        <button class="wa" ${c.payment?.whatsapp ? '' : 'disabled'}>${esc(A.t('Send the screenshot on WhatsApp'))}</button>
        ${(c.payment?.local || []).length ? `<h3 class="ph">${esc(L('Pay in Myanmar', 'မြန်မာငွေနဲ့ ပေးရန်', 'Myanmar sum in pia'))}</h3>
        <p class="muted">${esc(L('Send the amount to this wallet, then enter the transaction number from the receipt. Your plan is added after we check it.', 'အောက်ပါ wallet ကို ငွေလွှဲပြီး ပြေစာပါ Transaction နံပါတ်ကို ထည့်ပါ။ စစ်ဆေးပြီးတာနဲ့ plan ထည့်ပေးပါမယ်။', 'Hih wallet ah sum khak in la, transaction number koih in.'))}</p>
        <div class="glass-tabs dark wtabs">${c.payment.local.map((w) => `<button data-w="${esc(w.id)}">${esc(w.name)}</button>`).join('')}</div><div class="wbox"></div><div class="wclaims"></div>` : ''}
        <h3 class="ph">${esc(L('Why upgrade', 'ဘာကြောင့် upgrade လုပ်သင့်လဲ', 'Bang hang a upgrade ding'))}</h3>
        <ul class="why">${WHY.map(([e, t]) => `<li>${icon3(e)}<span>${esc(t)}</span></li>`).join('')}</ul>
        <h3 class="ph">${esc(L('What credits are used for', 'Credits ကို ဘာအတွက် သုံးလဲ', 'Credits bang ading zat hiam'))}</h3>
        <div class="costs">${c.costs ? [['Free answer (Lite)', c.costs.free ?? 1], ['Fast answer', c.costs.fast], ['Thinking answer', c.costs.thinking], ['Pro answer', c.costs.pro], ['GPT answer', c.costs.gpt ?? c.costs.pro], ['Live turn', c.costs.live], ['Voice to text', c.costs.voice], ['Picture', c.costs.image], ['App build', c.costs.app]].map(([n, v]) => `<span>${n} · ${v}</span>`).join('') : ''}</div>
        <p class="muted" style="font-size:12px">${esc(L('If something fails, its credits come back.', 'တစ်ခုခု မအောင်မြင်ရင် အဲဒီ credits ပြန်ရပါမယ်။'))}</p>
        ${(c.payments || []).length ? `<h3 class="ph">${esc(L('Payments', 'ငွေပေးချေမှု မှတ်တမ်း', 'Sum piakna te'))}</h3>
        <div class="receipts">${c.payments.slice(0, 20).map((r) => `<div class="rc"><div><b>${esc(r.name)}${r.credits ? ' · +' + Number(r.credits).toLocaleString() : ''}</b><small>${esc(r.via)} · ${new Date(r.at).toLocaleDateString()}${r.ref ? ' · ' + esc(r.ref) : ''}</small></div><span>${Number(r.amount).toFixed(2)} ${esc(r.currency)}</span></div>`).join('')}</div>` : ''}`;
      const card = $('.plan-card', inner), get = $('.getbtn', body);
      let fx = null;
      const fxSel = $('.fx-main', inner);
      let fxMain = (() => { try { return localStorage.getItem('zgapp-fx-main'); } catch { return null; } })() || (A.lang() === 'my' ? 'MMK' : 'MYR');
      fxSel.value = fxMain; fxSel.onchange = () => { fxMain = fxSel.value; try { localStorage.setItem('zgapp-fx-main', fxMain); } catch {} drawFx(); };
      // The MMK price the app asks for in Myanmar wallets, when the server sets one.
      const rateOf = (k) => k === 'MMK' && c.payment?.mmkRate ? c.payment.mmkRate : fx?.rates?.[k];
      function drawFx() {
        const box = $('.fxbox', inner); if (!box || !chosen) return;
        if (cur !== 'USD') { box.hidden = true; return; }
        const usd = sale(chosen.price);
        if (!fx) { $('.fx-big', box).innerHTML = '<span class="shimmer">…</span>'; return; }
        const sym = (k) => FX.find((x) => x[0] === k)?.[1] || k;
        const r = rateOf(fxMain);
        $('.fx-sum', box).textContent = r ? `≈ ${sym(fxMain)} ${fxFmt(usd * r, fxMain)}` : '';
        $('.fx-big', box).innerHTML = r ? `<span class="fx-usd">${money(usd, cur)}</span><span class="fx-eq">≈</span><b>${esc(sym(fxMain))} ${fxFmt(usd * r, fxMain)}</b><small>${esc(chosen.name)}</small>` : '';
        $('.fx-grid', box).innerHTML = FX.filter(([k]) => k !== fxMain && rateOf(k)).map(([k]) => `<button data-k="${k}"><small>${k}</small><b>${esc(sym(k))} ${fxFmt(usd * rateOf(k), k)}</b></button>`).join('');
        box.querySelectorAll('.fx-grid button').forEach((b) => { b.onclick = () => { fxSel.value = b.dataset.k; fxSel.onchange(); }; });
        const day = new Date(fx.at).toLocaleDateString();
        $('.fx-note', box).textContent = fx.live
          ? L(`About — exchange rate of ${day}. You pay in US dollars; your bank or wallet may use a slightly different rate.`, `ခန့်မှန်းခြေပါ — ${day} ငွေလဲနှုန်း။ ငွေကို US dollar နဲ့ ပေးရပြီး ဘဏ် / wallet နှုန်း နည်းနည်း ကွာနိုင်ပါတယ်။`, `A kim kim — ${day} sum laihna man. US dollar in na pia ding a, na bank/wallet in a tawm khat a kibang lo thei hi.`)
          : L('About — could not load today\'s rate, so these use a saved rate. You pay in US dollars.', 'ခန့်မှန်းခြေပါ — ယနေ့ နှုန်း မရလို့ သိမ်းထားတဲ့ နှုန်းကို သုံးထားပါတယ်။ ငွေကို US dollar နဲ့ ပေးရပါတယ်။', 'A kim kim — tuni man a muh loh manin a kikem man zang hi. US dollar in na pia ding hi.');
      }
      fxRates().then((r) => { fx = r; drawFx(); });
      // A drawer: closed shows the price in your money; tap to open every currency.
      { const box = $('.fxbox', inner), tg = box && $('.fx-toggle', box);
        let open = (() => { try { return localStorage.getItem('zgapp-fx-open') === '1'; } catch { return false; } })();
        const set = () => { box.classList.toggle('open', open); tg.setAttribute('aria-expanded', String(open)); };
        if (tg) { set(); tg.onclick = () => { open = !open; set(); try { localStorage.setItem('zgapp-fx-open', open ? '1' : '0'); } catch {} }; } }
      let chosen = picked, drawWallet = () => {};
      const pick = (p) => {
        chosen = p; setTimeout(() => drawWallet(), 0);
        inner.querySelectorAll('.ptabs button').forEach((b) => b.classList.toggle('on', b.dataset.id === p.id));
        inner.querySelectorAll('.topup').forEach((b) => b.classList.toggle('on', b.dataset.id === p.id));
        const info = PLAN_INFO[p.id] || [];
        if (plans.includes(p)) card.innerHTML = `<div class="pc-top"><b>${esc(p.name)}</b><span class="pr">${off ? `<s>${money(p.price, cur)}</s>` : ''}<b>${money(sale(p.price), cur)}</b><small>/${p.days} days</small></span></div><div class="pc-cr">${p.credits.toLocaleString()} credits${p.id === 'pro' ? ` <span class="popbadge">${esc(L('Most popular', 'လူကြိုက်အများဆုံး', 'Mi tampi deih'))}</span>` : ''}</div>${c.costs?.fast ? `<div class="pc-li muted">≈ ${Math.floor(p.credits / c.costs.fast).toLocaleString()} ${esc(L('Fast answers', 'Fast အဖြေ', 'Fast dawnna'))}</div>` : ''}${info.map(([x]) => `<div class="pc-li">✓ ${esc(x)}</div>`).join('')}`;
        drawFx();
        $('.s1', inner).textContent = L(`Choose a plan above: ${p.name}, ${money(sale(p.price), cur)}`, `အပေါ်က plan ရွေးပါ: ${p.name}, ${money(sale(p.price), cur)}`);
        get.textContent = L(`Get ${p.name} · ${money(sale(p.price), cur)}`, `${p.name} ယူမယ် · ${money(sale(p.price), cur)}`);
      };
      inner.querySelectorAll('.ptabs button').forEach((b) => { b.onclick = () => pick(plans.find((p) => p.id === b.dataset.id)); });
      inner.querySelectorAll('.topup').forEach((b) => { b.onclick = () => pick((c.packs || []).find((p) => p.id === b.dataset.id)); });
      pick(picked);
      const pay = $('.paytabs', inner), qr = $('.qr-img', inner);
      const methods = [];
      if (c.payment?.tng !== false) methods.push(["Touch 'n Go", '/app/pay/tng.jpg']);
      if (c.payment?.paypal !== false) methods.push(['PayPal', '/app/pay/paypal.jpg']);
      const tng = tngButton(A.toast, L); qr.after(tng);
      methods.forEach(([n, src], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { pay.querySelectorAll('button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); qr.src = src; tng.hidden = !src.includes('tng'); }; pay.append(b); if (!i) b.click(); });
      if (!methods.length) tng.hidden = true;
      const wallets = c.payment?.local || [];
      let wallet = wallets[0];
      const mmk = (usd) => c.payment?.mmkRate ? Math.ceil((usd * c.payment.mmkRate) / 100) * 100 : 0;
      const showClaims = async () => {
        const box = $('.wclaims', inner); if (!box) return;
        const r = await A.api('/pay/local/claims').catch(() => null);
        const j = await r?.json().catch(() => ({}));
        box.innerHTML = (j?.claims || []).map((x) => `<div class="rc"><div><b>${esc(x.name)}</b><small>${esc(x.wallet)} · ${new Date(x.at).toLocaleDateString()}</small></div><span>${x.status === 'pending' ? icon3('⏳') : x.status === 'approved' ? '✓' : '✕'} ${esc(x.status)}</span></div>`).join('');
      };
      drawWallet = () => {
        const box = $('.wbox', inner); if (!box || !wallet) return;
        inner.querySelectorAll('.wtabs button').forEach((b) => b.classList.toggle('on', b.dataset.w === wallet.id));
        const usd = sale(chosen.price), ks = mmk(usd);
        box.innerHTML = `<div class="wcard" style="border-color:${esc(wallet.color)}"><div><small>${esc(wallet.name)}</small><b class="wnum">${esc(wallet.number)}</b><small>${esc(wallet.holder)}</small></div><button class="pill-btn wcopy">${esc(L('Copy', 'ကူး', 'Copy'))}</button></div>
          <div class="wamt">${esc(chosen.name)} · <b>${ks ? ks.toLocaleString() + ' Ks' : money(usd, cur)}</b></div>
          <input class="wref" inputmode="text" maxlength="40" placeholder="${esc(L('Transaction number', 'Transaction နံပါတ်', 'Transaction number'))}">
          <button class="btn dark wide wsend">${esc(L('I have paid', 'ငွေလွှဲပြီးပါပြီ', 'Ka pia zo hi'))}</button>`;
        $('.wcopy', box).onclick = () => { navigator.clipboard?.writeText(wallet.number).then(() => A.toast('✓')).catch(() => {}); };
        $('.wsend', box).onclick = async (e) => {
          const ref = $('.wref', box).value.trim(); if (ref.length < 6) { A.toast(L('Enter the transaction number.', 'Transaction နံပါတ် ထည့်ပါ။', 'Transaction number koih in.')); return; }
          e.currentTarget.disabled = true;
          try {
            const r = await A.api('/pay/local/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ wallet: wallet.id, item: chosen.id, ref }) });
            const j = await r.json().catch(() => ({}));
            A.toast(r.ok ? L('Sent. We will add it after checking (usually within a few hours).', 'ပို့ပြီးပါပြီ။ စစ်ဆေးပြီး ထည့်ပေးပါမယ် (များသောအားဖြင့် နာရီအနည်းငယ်အတွင်း)။', 'Khak zo.') : j.message || A.t('failed'));
            if (r.ok) { $('.wref', box).value = ''; showClaims(); }
          } catch { A.toast(A.t('failed')); }
          e.currentTarget.disabled = false;
        };
      };
      inner.querySelectorAll('.wtabs button').forEach((b) => { b.onclick = () => { wallet = wallets.find((w) => w.id === b.dataset.w); drawWallet(); }; });
      drawWallet(); showClaims();
      const wa = (c.payment?.whatsapp || '').replace(/^\+/, '');
      $('.wa', inner).onclick = () => {
        const p = chosen;
        const msg = `Hello! I paid for Zolai GPT.\n${p.days ? 'Plan' : 'Credits'}: ${p.name} (${p.credits.toLocaleString()} credits) — ${money(sale(p.price), cur)}\nMy account: ${A.user()?.email || ''}\nPayment screenshot attached.`;
        window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      };
      const payNow = async () => {
        const btn = $('.paynow', inner); if (btn) btn.disabled = true;
        try {
          const monthly = !!$('.monthlybox', inner)?.checked && plans.includes(chosen);
          const res = await A.api(monthly ? '/pay/paypal/subscribe' : '/pay/paypal/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ item: chosen.id, from: 'web' }) });
          const j = await res.json().catch(() => ({}));
          if (res.ok && j.url) { location.href = j.url; return; }
          A.toast(j.message || A.t('failed'));
        } catch { A.toast(A.t('failed')); }
        if (btn) btn.disabled = false;
      };
      if ($('.paynow', inner)) $('.paynow', inner).onclick = payNow;
      // One tap: PayPal / card buttons right here (PayPal's own secure popup), credits added the moment it is paid.
      const inline = $('.pp-inline', inner);
      if (inline && c.payment?.paypalClientId) {
        const swap = () => { const monthly = !!$('.monthlybox', inner)?.checked && plans.includes(chosen); inline.hidden = monthly || !inline.childElementCount; const pn = $('.paynow', inner); if (pn) pn.hidden = !inline.hidden; };
        $('.monthlybox', inner)?.addEventListener('change', swap);
        loadPayPal(c.payment.paypalClientId, c.payment.currency || 'USD').then((pp) => {
          if (!pp || !inline.isConnected) return;
          pp.Buttons({
            style: { layout: 'vertical', shape: 'pill', label: 'pay', height: 48 },
            createOrder: async () => {
              const r = await A.api('/pay/paypal/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ item: chosen.id, from: 'web', inline: true }) });
              const j = await r.json().catch(() => ({}));
              if (!r.ok || !j.id) { A.toast(j.message || A.t('failed')); throw new Error('create'); }
              return j.id;
            },
            onApprove: async (data) => {
              inline.classList.add('busy');
              const r = await A.api('/pay/paypal/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orderId: data.orderID }) });
              const j = await r.json().catch(() => ({}));
              inline.classList.remove('busy');
              if (j.ok) { paidDone(chosen); await load(true); }
              else A.toast(j.message || A.t('failed'));
            },
            onError: () => A.toast(L('PayPal could not finish. Nothing was charged — please try again.', 'PayPal မပြီးဆုံးပါ။ ငွေ မဖြတ်ပါ — ပြန်စမ်းပါ။', 'PayPal zo thei lo, sum kila lo hi.')),
          }).render(inline).then(swap).catch(swap);
        });
      }
      const stop = $('.stopsub', inner);
      if (stop) stop.onclick = async () => {
        if (!confirm(L('Stop the monthly renewal? Your plan stays until its end date.', 'လစဉ် သက်တမ်းတိုးခြင်းကို ရပ်မလား။ Plan က ကုန်ဆုံးရက်အထိ ဆက်သုံးလို့ရပါတယ်။', 'Kizom khawl ding maw?'))) return;
        stop.disabled = true;
        try {
          const res = await A.api('/pay/paypal/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
          const j = await res.json().catch(() => ({}));
          A.toast(j.message || A.t('failed'));
          if (res.ok) $('.subcard', inner)?.remove();
        } catch { A.toast(A.t('failed')); }
        stop.disabled = false;
      };
      get.onclick = () => c.payment?.auto ? payNow() : $('.paystart', inner).scrollIntoView({ behavior: 'smooth', block: 'start' });
      const count = $('.count', inner);
      clearInterval(timer);
      if (count && until) {
        const tick = () => {
          let s = Math.max(0, Math.floor((until - Date.now()) / 1000));
          const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600); s %= 3600; const m = Math.floor(s / 60); s %= 60;
          count.innerHTML = [[d, 'd'], [h, 'h'], [m, 'm'], [s, 's']].map(([v, u]) => `<span>${String(v).padStart(2, '0')}<small>${u}</small></span>`).join('');
        };
        tick(); timer = setInterval(tick, 1000);
      }
    }
    load(false);
    return () => clearInterval(timer);
  }, 'plus-view');
}

/** PayPal's checkout script, loaded once (from paypal.com) when the Plans page needs it. */
let ppScript = null;
function loadPayPal(clientId, currency) {
  if (window.paypal?.Buttons) return Promise.resolve(window.paypal);
  ppScript ||= new Promise((ok) => {
    const s = document.createElement('script');
    s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=${encodeURIComponent(currency)}&intent=capture&components=buttons&enable-funding=card`;
    s.onload = () => ok(window.paypal || null); s.onerror = () => { ppScript = null; ok(null); };
    document.head.append(s);
  });
  return ppScript;
}
