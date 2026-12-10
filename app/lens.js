// Tap-a-word lens: tap a word in an answer for its meaning here, English / Burmese / Zomi, how to say it, and "Ask about this".
let A, O;
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const LANG = { en: 'English', my: 'Burmese (Myanmar script)', zom: 'Tedim Zomi' };
const SKIP = 'a, pre, code, button, input, .tbl-card, .zoom-bar, .zoom-more, .tr-chip, .katex, .mx-d, .code-card, .lens-skip';
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;
const cache = new Map();

export function initLens(helpers, opts) {
  A = helpers; O = opts;
  document.getElementById('msgs')?.addEventListener('click', (e) => {
    if (!O.enabled() || e.defaultPrevented || e.button) return;
    const md = e.target.closest?.('.msg.bot .md');
    if (!md || md.classList.contains('cursor') || e.target.closest(SKIP)) return;
    if (getSelection()?.toString().trim()) return;
    const hit = wordAt(e.clientX, e.clientY);
    if (!hit) return;
    mark(hit.range);
    openLens(hit.word, contextOf(hit.node));
  });
}

/** The word under a point, using the browser's word breaker (it also splits Burmese, which has no spaces). */
function wordAt(x, y) {
  let node, off;
  if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); node = p?.offsetNode; off = p?.offset; }
  else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); node = r?.startContainer; off = r?.startOffset; }
  if (!node || node.nodeType !== 3) return null;
  const text = node.data;
  let s = -1, en = -1;
  if (seg) {
    for (const g of seg.segment(text)) {
      if (off >= g.index && off <= g.index + g.segment.length && g.isWordLike) { s = g.index; en = g.index + g.segment.length; if (off < en) break; }
    }
  } else {
    s = off; en = off;
    while (s > 0 && /[\p{L}\p{M}\p{N}'’-]/u.test(text[s - 1])) s--;
    while (en < text.length && /[\p{L}\p{M}\p{N}'’-]/u.test(text[en])) en++;
  }
  if (s < 0 || en <= s) return null;
  const word = text.slice(s, en).trim();
  if (!word || /^\d+$/.test(word) || word.length > 60) return null;
  // Make sure the tap was really on the word, not in the empty space at the end of a line.
  const range = document.createRange(); range.setStart(node, s); range.setEnd(node, en);
  const box = range.getBoundingClientRect();
  if (x < box.left - 6 || x > box.right + 6 || y < box.top - 6 || y > box.bottom + 6) return null;
  return { word, node, range };
}
function contextOf(node) {
  const block = node.parentElement?.closest('p, li, td, h1, h2, h3, h4, blockquote') || node.parentElement;
  return (block?.textContent || '').trim().slice(0, 600);
}
function mark(range) {
  try { if (window.Highlight && CSS.highlights) { CSS.highlights.set('lens', new Highlight(range)); setTimeout(() => CSS.highlights.delete('lens'), 2600); } } catch { /* optional */ }
}

function voiceFor(code) { return speechSynthesis?.getVoices?.().find((v) => v.lang?.toLowerCase().startsWith(code)); }
function say(text, code) {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); const v = voiceFor(code); if (v) u.voice = v; u.lang = v?.lang || code; u.rate = 0.9; speechSynthesis.speak(u); } catch { /* no speech */ }
}

/** Open the lens for a word (or a selected phrase) with the sentence around it. */
export async function openLens(word, context = '') {
  const w = A.el('div', 'lens');
  const head = A.el('div', 'lens-h', `<b>${A.esc(word)}</b><small class="lens-say"></small>`);
  const body = A.el('div', 'lens-b', `<div class="lens-load"><span class="shimmer">${A.esc(L('Looking it up…', 'ရှာနေတယ်…', 'Zong lai…'))}</span></div>`);
  w.append(head, body);
  A.openSheet(w, 'lens-sheet');
  const lang = LANG[A.lang()] || 'English';
  const key = `${lang}|${word}|${context.slice(0, 160)}`;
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
      body.innerHTML = `<p class="muted">${A.esc(e.message || A.t('failed'))}</p>`;
      return;
    }
  }
  if (!w.isConnected) return;
  head.querySelector('.lens-say').textContent = [d.kind, d.say && `/${d.say}/`].filter(Boolean).join(' · ');
  const row = (flag, label, text, code) => {
    if (!text) return '';
    const can = code === 'en' || voiceFor(code);
    return `<div class="lens-r"><span class="lens-l">${flag} ${A.esc(label)}</span><span class="lens-t">${A.esc(text)}</span>${can ? `<button class="icon-btn" data-say="${A.esc(code)}" data-text="${A.esc(text)}" aria-label="Listen">🔊</button>` : ''}<button class="icon-btn" data-copy="${A.esc(text)}" aria-label="Copy">⧉</button></div>`;
  };
  body.innerHTML = `<p class="lens-m">${A.esc(d.meaning)}</p>
    ${row('🇬🇧', 'English', d.english, 'en')}${row('🇲🇲', 'မြန်မာ', d.burmese, 'my')}${row('🏔️', 'Zomi', d.zomi, 'en')}
    <div class="lens-a"><button class="btn dark" data-ask>${A.esc(L('Ask about this', 'ဒီအကြောင်း မေးမယ်', 'Hih thu dong'))}</button><button class="btn" data-pin>Pin</button></div>`;
  body.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.say) say(b.dataset.text, b.dataset.say);
    else if (b.dataset.copy) navigator.clipboard.writeText(b.dataset.copy).then(() => A.toast(A.t('Copied'))).catch(() => {});
    else if ('ask' in b.dataset) { A.closeSheet(); O.send(L(`Tell me more about "${word}"${context ? ` as used in: "${context.slice(0, 200)}"` : ''}.`, `"${word}" အကြောင်း ပိုပြောပြပါ${context ? ` ("${context.slice(0, 200)}" ထဲက)` : ''}။`, `"${word}" thu tam zaw gen in${context ? ` ("${context.slice(0, 200)}")` : ''}.`)); }
    else if ('pin' in b.dataset) { O.pin(`${word} — ${d.meaning}${d.english ? `\nEnglish: ${d.english}` : ''}${d.burmese ? `\nမြန်မာ: ${d.burmese}` : ''}${d.zomi ? `\nZomi: ${d.zomi}` : ''}`); A.toast(L('Pinned to Notebook', 'Notebook မှာ Pin ပြီ', 'Notebook ah pin zo')); }
  };
}
