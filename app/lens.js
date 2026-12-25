// Tap a word for its meaning, in answers, in one's own messages and in the Bible. First comes what the dictionary on this device knows: free, and
// without internet. The AI explains the word in its sentence only when it is asked, because that costs credits.
import { icon3 } from './icons3.js?v=133';
import { withWords, pieces, tapped, lookup, search, short, languageOf } from './words.js?v=133';
import { wordCard, partsCard, wrongCard, versePill, cardTap } from './wordcards.js?v=133';

// Drawn, as in the app: phones show the signs for these differently, or not at all.
const pic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const COPY = pic('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>');
const SOUND = pic('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.2a8.2 8.2 0 0 1 0 11.6"/>');

let A, O, dict = null;
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const LANG = { en: 'English', my: 'Burmese (Myanmar script)', zom: 'Tedim Zomi' };
const NAME = { zo: 'Zomi', en: 'English', my: 'မြန်မာ' }, CODE = { zo: 'ctd', en: 'en', my: 'my' };
const SKIP = 'a, pre, code, button, input, img, .tbl-card, .zoom-bar, .zoom-more, .tr-chip, .katex, .mx-d, .code-card, .lens-skip, .queued';
const BLOCK = 'p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote, .vt, .vt2, .msg.user';
const BURMESE = /[\u1000-\u109f]/;
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;
const cache = new Map();

export function initLens(helpers, opts) {
  A = helpers; O = opts;
  document.getElementById('msgs')?.addEventListener('click', (e) => {
    if (!O.enabled() || e.defaultPrevented || e.button) return;
    const box = e.target.closest?.('.msg.bot .md, .msg.user');
    if (!box || box.classList.contains('cursor') || e.target.closest(SKIP)) return;
    if (getSelection()?.toString().trim()) return;
    const tap = tapAt(e.clientX, e.clientY, box), hit = tap && (wordIn(tap.text, tap.at) || guess(tap.text, tap.at));
    if (!hit) return;
    mark(tap, hit);
    openLens(hit.word, tap.text, tap.at);
  });
}

/** The letter under a point, as its place in the text of its paragraph: { text, at, node, start } or null when the tap was beside the text. */
export function tapAt(x, y, root) {
  let node, off;
  // One's own messages cannot be selected; then the browser does not say which letter it is.
  const free = root?.closest('.msg.user'), was = free?.style.userSelect;
  if (free) free.style.userSelect = free.style.webkitUserSelect = 'text';
  if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); node = p?.offsetNode; off = p?.offset; }
  else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); node = r?.startContainer; off = r?.startOffset; }
  if (free) free.style.userSelect = free.style.webkitUserSelect = was;
  if (!node || node.nodeType !== 3 || root && !root.contains(node)) return null;
  const r = document.createRange();
  const on = (i, d) => { if (i < 0 || i >= node.length) return false; r.setStart(node, i); r.setEnd(node, i + 1); return [...r.getClientRects()].some((b) => x >= b.left - d && x <= b.right + d && y >= b.top - d && y <= b.bottom + d); };
  const i = on(off, 0) ? off : on(off - 1, 0) ? off - 1 : on(off, 6) ? off : on(off - 1, 6) ? off - 1 : -1;
  if (i < 0) return null;
  const block = node.parentElement.closest(BLOCK) || node.parentElement;
  r.selectNodeContents(block); r.setEnd(node, i);
  const at = r.toString().length;
  return { text: block.textContent, at, node, start: at - i, lang: block.lang };
}
/** The word at a place of a text, by the browser's word breaker: for Burmese that the dictionary does not have, and until the dictionary is there. */
function guess(text, at) {
  const s = seg?.segment(text).containing(at);
  if (s?.isWordLike && (BURMESE.test(s.segment) || dict)) return { word: s.segment, from: s.index };
  let from = at, to = at;
  while (from > 0 && /[\p{L}\p{M}\p{N}'’-]/u.test(text[from - 1])) from--;
  while (to < text.length && /[\p{L}\p{M}\p{N}'’-]/u.test(text[to])) to++;
  const word = text.slice(from, to);
  return /\p{L}/u.test(word) && word.length <= 60 ? { word: BURMESE.test(word) && s ? s.segment : word, from: BURMESE.test(word) && s ? s.index : from } : null;
}
/** The dictionary's word at a place of a text, with the words around it: { word, from, list, i, after } */
function wordIn(text, at) {
  if (!dict) return null;
  const list = [];
  let pos = 0, hit = null;
  for (const [t, is] of pieces(dict, text)) {
    if (is) { if (at >= pos && at < pos + t.length) hit = { word: t, from: pos, i: list.length }; list.push(t); }
    pos += t.length;
    if (hit && list.length > hit.i + 30) break;
  }
  if (!hit || hit.word.length > 60 || BURMESE.test(hit.word) && !dict.my.has(hit.word) && seg) return null;
  const first = Math.max(0, hit.i - 30);
  return { ...hit, i: hit.i - first, list: list.slice(first), after: behind(text, hit.from + hit.word.length) };
}
const behind = (text, at) => text.slice(at, at + 6);
/** The tapped word stays marked in its text as long as its sheet is open. */
let watch;
function mark(tap, hit) {
  try {
    if (!window.Highlight || !CSS.highlights) return;
    const r = document.createRange(), from = hit.from - tap.start, sheet = document.getElementById('sheet');
    r.setStart(tap.node, Math.max(0, from)); r.setEnd(tap.node, Math.min(tap.node.length, from + hit.word.length));
    CSS.highlights.set('lens', new Highlight(r));
    let open = false; watch?.disconnect();
    watch = new MutationObserver(() => { const now = sheet.classList.contains('open'); if (open && !now) { CSS.highlights.delete('lens'); watch.disconnect(); } open = now; });
    watch.observe(sheet, { attributes: true, attributeFilter: ['class'] });
  } catch { /* optional */ }
}

function voiceFor(code) { return speechSynthesis?.getVoices?.().find((v) => v.lang?.toLowerCase().startsWith(code)); }
function say(text, code) {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); const v = voiceFor(code); if (v) u.voice = v; u.lang = v?.lang || code; u.rate = 0.9; speechSynthesis.speak(u); } catch { /* no speech */ }
}
const loading = () => `<div class="lens-load"><span class="shimmer">${A.esc(L('Looking it up…', 'ရှာနေတယ်…', 'Zong lai…'))}</span></div>`;
const pair = ([en, my]) => `<b>${A.esc(en)}</b>${my ? `<span lang="my">${A.esc(my)}</span>` : ''}`;

/** Open the sheet for a word (or a selected phrase). [context]: the text around it, [at]: where in it, [lang]: 'zo', 'en' or 'my' when that is known,
 *  [back]: { label, run } where the sheet was opened from. */
export function openLens(word, context = '', at = -1, { lang = '', back } = {}) {
  const w = A.el('div', 'lens'), place = at >= 0 ? at : context.indexOf(word);
  w.innerHTML = `${back ? `<button class="lens-back"><span aria-hidden="true">‹</span> ${A.esc(back.label)}</button>` : ''}<div class="lens-h"></div><div class="lens-d" aria-live="polite">${loading()}</div><div class="lens-b"></div>`;
  const head = w.querySelector('.lens-h'), body = w.querySelector('.lens-d'), ai = w.querySelector('.lens-b');
  let note = word, whole = false;
  const title = (of) => {
    head.innerHTML = `<b${CODE[of] ? ` lang="${CODE[of]}"` : ''}>${A.esc(word)}</b><small class="lens-say">${NAME[of] || ''}</small><span class="lens-x">${of === 'en' || of === 'my' && voiceFor('my') ? `<button class="icon-btn" data-say="${of}" data-text="${A.esc(word)}" aria-label="${A.esc(L('Listen', 'နားထောင်', 'Ngai'))}">${SOUND}</button>` : ''}<button class="icon-btn" data-copy="${A.esc(word)}" aria-label="Copy">${COPY}</button></span>`;
  };
  title('');
  A.openSheet(w, 'lens-sheet');
  const draw = (d) => {
    dict = d;
    if (!w.isConnected || body.querySelector('.dc-ex')) return;
    const hit = place >= 0 && (at >= 0 || !/\s/.test(word)) ? wordIn(context, place) : null;
    let r;
    if (hit) { word = hit.word; r = tapped(d, hit.list, hit.i, lang, hit.after); }
    else {
      // A selected phrase, a part of a word, or Burmese that the dictionary does not have as one word.
      const parts = [], list = pieces(d, word).filter((p) => p[1]).map((p) => p[0]), of = lang || languageOf(d, list);
      r = list.length === 1 ? tapped(d, list, 0, lang) : { word, lang: of, words: lookup(d, word, 8, false, parts, of), parts, wrong: [] };
      if (list.length > 1 && !r.words.length) r.wrong = search(d, word).wrong;
    }
    title(r.lang);
    const none = !r.words.length && !r.name && !r.phrase && !r.wrong.length && !r.short;
    // First the meanings with a tick, three at most; the others with a tap.
    const sure = r.words.findIndex((e) => !(e.zo[0]?.[1] > 1)), first = Math.min(3, Math.max(1, sure < 0 ? r.words.length : sure)), some = whole || r.words.length === first + 1 ? 99 : first;
    const rest = r.words.slice(some);
    note = [word, r.short ? r.short.join(' · ') : r.words[0] ? [r.lang === 'en' ? '' : r.words[0].en, r.words[0].my.join('၊ '), r.lang === 'zo' ? '' : r.words[0].zo.filter((z) => z[1] > 1).slice(0, 4).map((z) => z[0]).join(', ')].filter(Boolean).join('\n') : ''].filter(Boolean).join(' — ');
    body.innerHTML = (none ? `<div class="lens-none"><p>${A.esc(L(`“${word}” is not in the dictionary yet.`, `“${word}” ကို အဘိဓာန်ထဲမှာ မတွေ့သေးပါ။`, `“${word}”: Kammal om nai lo.`))}</p></div>` : '')
      + (r.name ? `<div class="dc-item lens-name"><small class="muted">${A.esc(L('A name', 'နာမည်', 'Min'))}</small><div class="lens-s">${pair([r.name[1] || r.name[0], r.name[2]])}</div>${r.name[3] ? versePill(d, r.name[3], r.name[0]) : ''}</div>` : r.short ? `<div class="lens-s">${pair(r.short)}</div>` : '')
      + (r.phrase ? `<div class="lens-p"><small class="muted">${A.esc(L('Together with the words next to it', 'ဘေးက စကားလုံးနဲ့ တွဲရင်'))}</small>${r.phrase.short ? `<div class="dc-item lens-s"><b lang="ctd">${A.esc(r.phrase.text)}</b><span>${A.esc(r.phrase.short[0])}</span>${r.phrase.short[1] ? `<span lang="my">${A.esc(r.phrase.short[1])}</span>` : ''}</div>` : r.phrase.words.map((e) => wordCard(d, e)).join('')}</div>` : '')
      + r.wrong.map(wrongCard).join('') + r.parts.map(partsCard).join('') + r.words.slice(0, some).map((e) => wordCard(d, e)).join('')
      + (rest.length ? `<button class="lens-more" data-more>${A.esc(L(`${rest.length} more meanings`, `နောက်ထပ် အဓိပ္ပာယ် ${rest.length} ခု`))}</button>` : '')
      + (none ? '' : `<p class="muted lens-n">${A.esc(L('From the dictionary on this device: free, also without internet. In a sentence a word can mean something else.', 'ဒီ device ထဲက အဘိဓာန်ကပါ — အခမဲ့၊ internet မလိုပါ။ စာကြောင်းထဲမှာ အဓိပ္ပာယ် ကွဲနိုင်ပါတယ်။'))}</p>`);
    if (!ai.childElementCount) actions(none);
  };
  /** The AI only when it is asked: the main button when the dictionary has nothing, a quiet one otherwise. */
  const actions = (none) => {
    const costs = `<small>${A.esc(L('uses credits', 'credit ကုန်မယ်'))}</small>`;
    ai.innerHTML = none
      ? `<button class="btn dark lens-ask" data-ai><span>${icon3('✨')} ${A.esc(L('Ask the AI', 'AI ကို မေးမယ်'))}</span>${costs}</button>`
      : `<button class="lens-ask" data-ai><span>${icon3('✨')} ${A.esc(L('Ask the AI what it means here', 'ဒီနေရာမှာ ဘာအဓိပ္ပာယ်လဲ AI ကို မေးမယ်'))}</span>${costs}</button>`;
    ai.innerHTML += `<div class="lens-a"><button class="btn" data-pin>Pin</button><button class="btn" data-dict>${A.esc(none ? L('Add this word', 'ဒီစကားလုံး ထည့်မယ်', 'Kammal koih') : L('Dictionary', 'အဘိဓာန်', 'Zolai Laibu'))}</button></div>`;
  };
  w.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('lens-back')) back.run();
    else if (b.dataset.say) say(b.dataset.text, b.dataset.say);
    else if (b.dataset.try) openLens(b.dataset.try, '', -1, { lang: 'zo', back: { label: word, run: () => openLens(word, context, at, { lang, back }) } });
    else if ('more' in b.dataset) { whole = true; draw(dict); }
    else if ('ai' in b.dataset) askAi(word, near(context, place), ai);
    else if ('dict' in b.dataset) { A.closeSheet(); O.dictionary(word); }
    else if ('ask' in b.dataset) { const c = near(context, place, 200); A.closeSheet(); O.send(L(`Tell me more about "${word}"${c ? ` as used in: "${c}"` : ''}.`, `"${word}" အကြောင်း ပိုပြောပြပါ${c ? ` ("${c}" ထဲက)` : ''}။`, `"${word}" thu tam zaw gen in${c ? ` ("${c}")` : ''}.`)); }
    else if ('pin' in b.dataset) { O.pin(b.dataset.pin || note); A.toast(L('Pinned to Notebook', 'Notebook မှာ Pin ပြီ', 'Notebook ah pin zo')); }
    else cardTap(e);
  };
  withWords(draw).catch(() => { if (!w.isConnected) return; body.innerHTML = `<p class="muted">${A.esc(L('Could not load the dictionary.', 'အဘိဓာန် မဖွင့်နိုင်ပါ။', 'Hong hong thei lo.'))}</p>`; actions(true); });
}
/** The part of a long text around a place. */
function near(text, at, most = 600) {
  if (text.length <= most) return text.trim();
  const from = Math.max(0, Math.min(text.length - most, at - most / 2));
  return text.slice(from, from + most).trim();
}

/** The word explained by the AI, in English, Burmese and Zomi. Uses credits; asked again, the same word comes from the cache. */
async function askAi(word, context, body) {
  body.innerHTML = loading();
  const lang = LANG[A.lang()] || 'English', key = `${lang}|${word}|${context.slice(0, 160)}`;
  let d = cache.get(key);
  if (!d) {
    try {
      const r = await A.api('/studio/lens', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ word, context, lang }) });
      if (r.status === 404) { A.closeSheet(); O.send(L(`What does "${word}" mean here? Give it in English, Burmese and Zomi.`, `"${word}" ဆိုတာ ဒီမှာ ဘာအဓိပ္ပာယ်လဲ။ English၊ မြန်မာ၊ Zomi နဲ့ ပြောပြပါ။`, `"${word}" in hih mun ah bang a ci hiam? English, Kawlpau le Zolai in.`)); return; }
      if (r.status === 402) { A.closeSheet(); A.toast(A.t('noCredits') || 'No credits'); A.openPlans?.(); return; }
      d = await r.json().catch(() => ({}));
      if (!r.ok || !d.meaning) throw new Error(d.message || '');
      cache.set(key, d);
    } catch (e) {
      body.innerHTML = `<p class="muted">${A.esc(navigator.onLine === false ? L('No internet. Try again when you are online.', 'Internet မရှိပါ။ ပြန်ရရင် ထပ်စမ်းပါ။', 'Internet om lo hi. Sin kik in.') : e.message || A.t('failed'))}</p>`;
      return;
    }
  }
  if (!body.isConnected) return;
  const row = (flag, label, text, code) => {
    if (!text) return '';
    const can = code === 'en' || voiceFor(code);
    return `<div class="lens-r"><span class="lens-l">${flag} ${A.esc(label)}</span><span class="lens-t">${A.esc(text)}</span>${can ? `<button class="icon-btn" data-say="${A.esc(code)}" data-text="${A.esc(text)}" aria-label="Listen">${SOUND}</button>` : ''}<button class="icon-btn" data-copy="${A.esc(text)}" aria-label="Copy">${COPY}</button></div>`;
  };
  const note = `${word} — ${d.meaning}${d.english ? `\nEnglish: ${d.english}` : ''}${d.burmese ? `\nမြန်မာ: ${d.burmese}` : ''}${d.zomi ? `\nZomi: ${d.zomi}` : ''}`;
  body.innerHTML = `<div class="lens-ai"><small class="muted">${icon3('✨')} AI${d.kind || d.say ? ' · ' + A.esc([d.kind, d.say && `/${d.say}/`].filter(Boolean).join(' · ')) : ''}</small><p class="lens-m">${A.esc(d.meaning)}</p>
    ${row('🇬🇧', 'English', d.english, 'en')}${row('🇲🇲', 'မြန်မာ', d.burmese, 'my')}${row('🏔️', 'Zomi', d.zomi, 'en')}</div>
    <div class="lens-a"><button class="btn dark" data-ask>${A.esc(L('Ask about this', 'ဒီအကြောင်း မေးမယ်', 'Hih thu dong'))}</button><button class="btn" data-pin="${A.esc(note)}">Pin</button></div>`;
  body.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- a verse, word by word ----------
const OF = { ctd: 'zo', en: 'en', my: 'my' };
/** The words of a verse: [{ word, shown (with the marks around it), at, after, before }] */
function cells(d, text) {
  const out = [];
  let at = 0, open = '';
  for (const [t, is] of pieces(d, text)) {
    if (is) { out.push({ word: t, shown: open + t, at, after: behind(text, at + t.length), before: out[out.length - 1]?.word }); open = ''; }
    else {
      const [, after, before] = t.match(/^(\S*)\s*(.*?)\s*$/su);
      if (out.length) out[out.length - 1].shown += after; else open += after;
      open += before;
    }
    at += t.length;
  }
  if (open && out.length) out[out.length - 1].shown += open;
  return out;
}
/** A line with the words of a verse, each with its short meaning, and under it what the tapped word means. [tap]: { text, lang, at }; lang as in the reader (ctd, en, my). */
export function verseWords({ text, lang, at = -1 }, again) {
  const box = A.el('div', 'vw', '<div class="vw-line" role="group"></div><div class="vw-tell"></div>'), [line, tell] = box.children, of = OF[lang];
  let list = [], now = -1;
  line.setAttribute('aria-label', L('The words of this verse', 'ဒီကျမ်းပိုဒ်ရဲ့ စကားလုံးများ'));
  const centre = (b, soft) => line.scrollTo({ left: b.offsetLeft - line.offsetLeft - (line.clientWidth - b.offsetWidth) / 2, behavior: soft ? 'smooth' : 'instant' });
  const choose = (n, soft) => {
    now = n;
    line.querySelectorAll('.vw-w').forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    const c = list[n];
    if (!c) { tell.innerHTML = `<span class="muted">${A.esc(L('Tap a word for its meaning', 'စကားလုံး နှိပ်ရင် အဓိပ္ပာယ်', 'Kammal hen leh a deihna'))}</span>`; return; }
    if (line.children[n]) requestAnimationFrame(() => centre(line.children[n], soft));
    const means = meaning(list, n, of);
    tell.innerHTML = `<div class="lens-s"><b lang="${lang}">${A.esc(c.word)}</b>${means ? means.map(([t, l]) => `<span${l ? ` lang="${l}"` : ''}>${A.esc(t)}</span>`).join('') : `<span class="muted">${A.esc(L('not in the dictionary yet', 'အဘိဓာန်ထဲ မရှိသေး', 'Kammal om nai lo'))}</span>`}</div><button class="vw-more">${A.esc(L('More', 'အပြည့်'))} ›</button>`;
  };
  line.onclick = (e) => { const b = e.target.closest('.vw-w'); if (b) choose([...line.children].indexOf(b), true); };
  tell.onclick = (e) => { if (e.target.closest('.vw-more') && list[now]) openLens(list[now].word, text, list[now].at, { lang: of, back: again && { ...again, run: () => again.run(list[now].at) } }); };
  withWords((d) => {
    dict = d;
    list = cells(d, text);
    const x = line.scrollLeft;
    line.innerHTML = list.map((c) => `<button class="vw-w"><b lang="${lang}">${A.esc(c.shown)}</b>${of === 'zo' ? under(gloss(c), 'both') : ''}</button>`).join('');
    line.scrollLeft = x;
    choose(now >= 0 ? now : list.findIndex((c) => at >= c.at && at < c.at + c.word.length), false);
  }).catch(() => { if (!list.length) box.remove(); });
  return box;
}
const gloss = (c) => short(dict, c.word, c.after, c.before);
const under = (s, which) => (which !== 'my' || s && !s[1] ? `<small>${A.esc(s?.[0] || '–')}</small>` : '') + (which !== 'en' && s?.[1] ? `<small lang="my">${A.esc(s[1])}</small>` : which === 'both' ? '<small>\u00a0</small>' : '');
/** What a word of a verse means in one line: [[text, language]…] or null. English and Burmese words have their Zomi. */
function meaning(list, i, of) {
  if (of === 'zo') { const s = gloss(list[i]); return s && [[s[0]], ...(s[1] ? [[s[1], 'my']] : [])]; }
  const r = tapped(dict, list.map((c) => c.word), i, of), e = r.words[0], n = r.name;
  if (n) return [[n[0], 'ctd'], ...(n[2] ? [[n[2], 'my']] : [])];
  return e ? [...(e.zo.length ? [[e.zo.slice(0, 3).map((z) => z[0]).join(', '), 'ctd']] : []), ...(of === 'en' ? e.my.length ? [[e.my.slice(0, 2).join('၊ '), 'my']] : [] : [[e.en]])] : null;
}
/** A verse of a Zomi version with the short meaning under every word. [which]: 'en', 'my' or 'both' */
export const wordByWord = (d, text, which) => cells(d, text).map((c) => `<span class="ww-c" data-at="${c.at}"><b>${A.esc(c.shown)}</b>${under(short(d, c.word, c.after, c.before), which)}</span>`).join(' ');
