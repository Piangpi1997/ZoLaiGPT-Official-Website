// Notebook (pinned facts, verses and code from any chat), the selection bar on answers
// (Explain / Translate / Pin / Copy), and the question scrubber on the right edge of long chats.
import { clean, copyAnswer } from './clean.js?v=132';
import { load as loadMath } from './math.js?v=132';
let A, O;
const key = () => 'zgapp-notebook-' + (A.user()?.uid || 'x');
const read = () => { try { return JSON.parse(localStorage.getItem(key()) || '[]'); } catch { return []; } };
const write = (v) => { try { localStorage.setItem(key(), JSON.stringify(v.slice(0, 300))); } catch {} };
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const S = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
export const PIN_IC = S('<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>');

/** opts: { send(text), chatTitle(), chatId(), openChat(id) } */
export function initNotebook(helpers, opts) { A = helpers; O = opts; selectionBar();  }

/** [answer]: a whole answer with its Markdown signs, not words picked on the page. */
export function pin(text, answer = false) {
  const t = String(text || '').trim(); if (!t) return;
  write([{ text: t.slice(0, 4000), md: answer, at: Date.now(), title: O.chatTitle() || '', chat: O.chatId() || '' }, ...read()]);
  A.toast(L('Pinned to Notebook', 'Notebook ထဲ Pin လုပ်ပြီး', 'Notebook ah pin zo'));
}

/** An answer is shown and copied without its signs; picked words (a line of code too) stay as they are. Older notes do not say which they are. */
const isAnswer = (x) => x.md ?? /\*\*\S[^\n]*?\*\*|^```|^#{2,6} |^\|.*\|$/m.test(x.text);

export function openNotebook() {
  const w = A.el('div', 'nb');
  w.innerHTML = `<h3>${A.esc(L('Notebook', 'Notebook', 'Notebook'))}</h3>
    <p class="muted nb-note">${A.esc(L('Facts, verses and code you pinned from any chat. Select words in an answer, or use ⋯ → Pin.', 'Chat တွေထဲက Pin လုပ်ထားတဲ့ အချက်၊ ကျမ်းချက်၊ code များ။ အဖြေထဲက စာကို ရွေးပါ (သို့) ⋯ → Pin။', 'Houlimna pan na pin te. Dawnna sung laimal teel in, ahih kei leh ⋯ → Pin.'))}</p>
    <label class="psearch">${S('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>')}<input type="search" autocomplete="off" placeholder="${A.esc(L('Search Notebook', 'Notebook ရှာ', 'Notebook zong'))}"></label>
    <div class="nb-list"></div>`;
  const list = w.querySelector('.nb-list'), q = w.querySelector('input');
  const draw = () => {
    const k = q.value.trim().toLowerCase();
    const all = read(); list.innerHTML = '';
    const shown = all.map((x, i) => [x, i]).filter(([x]) => !k || (x.text + ' ' + x.title).toLowerCase().includes(k));
    if (!shown.length) { list.append(A.el('p', 'pal-none', A.esc(all.length ? L('Nothing found.', 'မတွေ့ပါ။', 'Mu lo hi.') : L('Nothing pinned yet.', 'Pin လုပ်ထားတာ မရှိသေးပါ။', 'Pin om nai lo hi.')))); return; }
    for (const [x, i] of shown) {
      const c = A.el('div', 'nb-item');
      c.innerHTML = `<div class="nb-text"></div><div class="nb-meta"><span>${A.esc([x.title, new Date(x.at).toLocaleDateString()].filter(Boolean).join(' · '))}</span>
        <button data-a="ask">${A.esc(L('Ask', 'မေး', 'Dong'))}</button><button data-a="copy">Copy</button>${x.chat ? `<button data-a="open">${A.esc(L('Chat', 'Chat', 'Chat'))}</button>` : ''}<button data-a="del" aria-label="Delete">✕</button></div>`;
      c.querySelector('.nb-text').textContent = isAnswer(x) ? clean(x.text).text : x.text;
      c.onclick = (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
        if (a === 'copy') (isAnswer(x) ? copyAnswer(x.text) : navigator.clipboard.writeText(x.text)).then(() => A.toast(A.t('Copied'))).catch(() => {});
        if (a === 'ask') { A.closeSheet(); A.ask(L(`About this note: "${x.text.slice(0, 1500)}"\nTell me more.`, `ဒီမှတ်စုအကြောင်း: "${x.text.slice(0, 1500)}"\nပိုပြောပြပါ။`, `Hih thu tawh kisai: "${x.text.slice(0, 1500)}"\nA kicing zaw in gen in.`)); }
        if (a === 'open') { A.closeSheet(); O.openChat(x.chat); }
        if (a === 'del') { const v = read(); v.splice(i, 1); write(v); draw(); }
      };
      list.append(c);
    }
  };
  q.oninput = draw; draw(); A.openSheet(w, 'nb-sheet');
  // Formulas are written as x² and √2 once their library is here.
  if (!window.katex && read().some((x) => isAnswer(x) && /\$|\\[([]/.test(x.text))) loadMath().then((k) => { if (k && w.isConnected) draw(); });
}

// ---------- Selection bar: select words in an answer → Explain / Translate / Pin / Copy ----------
function selectionBar() {
  const bar = A.el('div', 'selbar'); bar.hidden = true; document.body.append(bar);
  let text = '';
  const hide = () => { bar.hidden = true; };
  const main = () => {
    bar.innerHTML = '';
    const b = (label, run) => { const x = A.el('button', null, A.esc(label)); x.onmousedown = (e) => e.preventDefault(); x.onclick = run; bar.append(x); };
    b(L('Explain', 'ရှင်းပြ', 'Genna'), () => { hide(); O.send(L(`Explain "${text}" simply.`, `"${text}" ကို လွယ်လွယ် ရှင်းပြပါ။`, `"${text}" baihtakin gen in.`)); });
    b(L('Translate', 'ဘာသာပြန်', 'Let'), () => {
      bar.innerHTML = '';
      for (const [n, l] of [['English', 'English'], ['မြန်မာ', 'Burmese (Myanmar)'], ['Zomi', 'Zomi (Tedim)']]) b(n, () => { hide(); O.send(`Translate into ${l}: "${text}"`); });
    });
    if (text.length <= 60) b(L('Meaning', 'အဓိပ္ပာယ်', 'A deihna'), () => { hide(); const ctx = (getSelection()?.anchorNode?.parentElement?.closest('p, li, td, h1, h2, h3, h4') || {}).textContent || ''; getSelection()?.removeAllRanges(); O.lens?.(text, ctx.trim().slice(0, 600)); });
    b('Pin', () => { hide(); pin(text); getSelection()?.removeAllRanges(); });
    b('Copy', () => { hide(); navigator.clipboard.writeText(text).then(() => A.toast(A.t('Copied'))).catch(() => {}); });
  };
  const check = () => setTimeout(() => {
    const s = getSelection(); const t = s && !s.isCollapsed ? s.toString().trim() : '';
    const node = s?.anchorNode?.parentElement;
    if (!t || t.length > 800 || !node?.closest('.msg.bot')) { hide(); return; }
    text = t; main();
    const r = s.getRangeAt(0).getBoundingClientRect();
    bar.hidden = false;
    const w = bar.offsetWidth, x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
    const below = r.bottom + 10 + bar.offsetHeight < innerHeight - 90;
    bar.style.left = x + 'px'; bar.style.top = (below ? r.bottom + 10 : Math.max(8, r.top - bar.offsetHeight - 10)) + 'px';
  }, 10);
  document.addEventListener('mouseup', check); document.addEventListener('touchend', check); document.addEventListener('keyup', check);
  document.addEventListener('selectionchange', () => { if (getSelection()?.isCollapsed) hide(); });
  document.getElementById('scroll')?.addEventListener('scroll', hide, { passive: true });
}

