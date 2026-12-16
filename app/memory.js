// Ask my chats (Personal Memory Graph, roadmap A8): finds the parts of your own chats that match
// a question, on this device. Only when you press "Answer from these" are those parts sent, with the question.
// The same scoring as the Android app (feature/studio/AskMyChats.kt).
import { openView, closeView } from './features.js?v=110';
let A, O;
export function initMemory(helpers, opts) { A = helpers; O = opts; }
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const $ = (s, r = document) => r.querySelector(s);

const STOP = new Set('a an and are as at be but by can did do does for from had has have how i if in into is it its me my no not of on or our so that the their them then there these they this to was we were what when where which who why will with would you your'.split(' '));
export const terms = (s) => [...new Set(String(s).toLowerCase().normalize('NFC').match(/[\p{L}\p{M}\p{N}']+/gu) || [])]
  .map((w) => w.replace(/^'+|'+$/g, '')).filter((w) => w.length > 1 && !STOP.has(w));

/** Best matching messages: [{ chat, title, at, role, text, snip, score }]. */
export function searchChats(chats, question, n = 8) {
  const q = terms(question); if (!q.length) return [];
  const docs = [];
  for (const c of chats) for (const m of c.messages || []) {
    const text = String(m.text || ''); if (!text || m.pending) continue;
    docs.push({ chat: c.id, title: c.title || '', at: m.at || c.updated || 0, role: m.role, text, low: text.toLowerCase().normalize('NFC') });
  }
  const df = new Map(q.map((t) => [t, docs.reduce((k, d) => k + (d.low.includes(t) ? 1 : 0), 0)]));
  const scored = [];
  for (const d of docs) {
    let s = 0;
    for (const t of q) {
      const tf = d.low.split(t).length - 1; if (!tf) continue;
      s += (1 + Math.log(tf)) * Math.log(1 + docs.length / (1 + df.get(t)));
    }
    if (d.title.toLowerCase().includes(q[0])) s *= 1.15;
    if (s > 0) scored.push({ ...d, score: s / Math.sqrt(1 + d.text.length / 800) });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, n).map((d) => {
    const i = Math.max(0, Math.min(...q.map((t) => { const k = d.low.indexOf(t); return k < 0 ? 1e9 : k; })) - 120);
    const snip = (i > 0 ? '…' : '') + d.text.slice(i, i + 600).trim() + (d.text.length > i + 600 ? '…' : '');
    return { chat: d.chat, title: d.title, at: d.at, role: d.role, text: d.text, snip, score: d.score };
  });
}

/** The question for the AI, with the matching parts as numbered sources. */
export function memoryPrompt(question, hits) {
  const day = (t) => (t ? new Date(t).toISOString().slice(0, 10) : '');
  return `Answer my question using only the parts of my past chats below. Cite them like [1], [2]. If they do not answer it, say so plainly.\n\nQuestion: ${question}\n\nMy past chats:\n` +
    hits.map((h, i) => `[${i + 1}] "${h.title || 'Chat'}" (${day(h.at)}, ${h.role === 'user' ? 'I wrote' : 'Zolai GPT answered'}): ${h.snip}`).join('\n\n');
}

export function openAskChats() {
  openView(L('Ask my chats', 'ကိုယ့် chat တွေကို မေး', 'Ka chat te dong'), (body) => {
    body.innerHTML = `<div class="page rc mem">
      <p class="muted">${A.esc(L('Find anything you talked about before. Searching happens on this device; only the parts you choose are sent when you ask for an answer.', 'အရင်က ပြောခဲ့တာတွေကို ရှာပါ။ ဒီစက်ပေါ်မှာပဲ ရှာတယ်။ အဖြေတောင်းမှသာ ရွေးထားတဲ့ အပိုင်းတွေကို ပို့တယ်။', 'Ma-in na gen te zong in. Hih device tungah zong hi.'))}</p>
      <input class="rc-in mem-q" type="search" maxlength="300" placeholder="${A.esc(L('e.g. What did I decide about the church budget?', 'ဥပမာ ဘုရားကျောင်း budget အကြောင်း ဘာဆုံးဖြတ်ခဲ့လဲ', 'e.g. Biakinn sum tawh kisai bang ka khensat hiam?'))}">
      <div class="mem-out"></div></div>`;
    const q = $('.mem-q', body), out = $('.mem-out', body);
    let timer = 0, hits = [];
    const day = (t) => (t ? new Date(t).toLocaleDateString() : '');
    const draw = () => {
      const question = q.value.trim();
      hits = searchChats(A.allChats(), question);
      if (!question) { out.innerHTML = ''; return; }
      if (!hits.length) { out.innerHTML = `<p class="muted">${A.esc(L('Nothing in your chats matches that.', 'ကိုယ့် chat တွေထဲမှာ မတွေ့ပါ။', 'Na chat te ah mu lo hi.'))}</p>`; return; }
      out.innerHTML = `<button class="btn dark mem-ask">${A.esc(L('Answer from these', 'ဒါတွေကနေ ဖြေပေး', 'Hih te pan dawng in'))}</button>` +
        hits.map((h, i) => `<button class="mem-hit" data-i="${i}"><b>[${i + 1}] ${A.esc(h.title || 'Chat')}</b><small>${A.esc(day(h.at))} · ${A.esc(h.role === 'user' ? L('You', 'သင်', 'Nang') : 'Zolai GPT')}</small><span>${A.esc(h.snip)}</span></button>`).join('');
    };
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(draw, 200); };
    q.onkeydown = (e) => { if (e.key === 'Enter') { clearTimeout(timer); draw(); } };
    out.onclick = (e) => {
      if (e.target.closest('.mem-ask')) { closeView(); O.ask(memoryPrompt(q.value.trim(), hits)); return; }
      const b = e.target.closest('.mem-hit'); if (b) O.openChat(hits[+b.dataset.i].chat);
    };
    setTimeout(() => q.focus(), 50);
  });
}
