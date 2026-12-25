// Pet bond, streak and Zomi word practice — kept on this device (the same rules as Android: feature/avatar/Bond.kt).
//  • Bond: things you do give your pet XP (chat +5, Bible +10, a word card +2), at most 60 a day, so it never asks for hours.
//    Level = floor(sqrt(xp / 25)) + 1, up to 10.
//  • Streak: days in a row with any of those. One "freeze" a week (keep up to 2) covers a missed day by itself.
//    A broken streak just starts again — no guilt.
//  • Words: approved words from the Zomi Living Dictionary (/api/dict), scheduled with FSRS-4.5 (90% recall).
//    At most 5 new words a day; a session is at most 15 cards.
import { icon3 } from './icons3.js?v=133';
import { levelGift } from './wear.js?v=133';

const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNo = (s = ymd()) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const weekOf = (n) => n - ((n + 3) % 7); // the Monday of that week (day 0 = Thursday 1970-01-01)

export const DAILY_XP = 60;
const XP = { chat: 5, bible: 10, word: 2 };
export const levelOf = (xp) => Math.min(10, Math.floor(Math.sqrt(Math.max(0, xp) / 25)) + 1);
export const xpFor = (level) => 25 * (level - 1) ** 2; // XP where a level starts

let A = null;
const L = (en, my, zom) => (A?.L3 ? A.L3(en, my, zom ?? en) : en);
const TITLES = [['New friend', 'မိတ်ဆွေသစ်'], ['Friend', 'မိတ်ဆွေ'], ['Good friend', 'မိတ်ဆွေကောင်း'], ['Close friend', 'ရင်းနှီးတဲ့ မိတ်ဆွေ'], ['Best friend', 'အခင်ဆုံး မိတ်ဆွေ'], ['Family', 'မိသားစုလို']];
export const titleOf = (level) => { const t = TITLES[Math.min(level, TITLES.length) - 1]; return L(t[0], t[1]); };

export function bond() { const b = get('zgapp-bond', { xp: 0, day: '', got: 0 }); if (b.day !== ymd()) { b.day = ymd(); b.got = 0; } return b; }
export function streakNow() {
  const s = get('zgapp-streak', { n: 0, last: '', freeze: 0, week: 0 });
  if (!s.last) return { ...s, n: 0 };
  const gap = dayNo() - dayNo(s.last) - 1; // days missed since the last active day
  return { ...s, n: gap <= 0 || gap <= s.freeze ? s.n : 0 };
}

/** Something worth a little XP happened. Counts the day for the streak too. */
export function record(kind) {
  const today = ymd(), n = dayNo(today);
  // Streak (with this week's freeze).
  const s = get('zgapp-streak', { n: 0, last: '', freeze: 0, week: 0 });
  if (s.week !== weekOf(n)) { s.week = weekOf(n); s.freeze = Math.min(2, (s.freeze || 0) + 1); }
  let used = 0, fresh = false;
  if (s.last !== today) {
    const gap = s.last ? n - dayNo(s.last) - 1 : -1;
    if (gap === 0) s.n += 1;
    else if (gap > 0 && gap <= s.freeze) { s.freeze -= gap; used = gap; s.n += 1; }
    else { fresh = s.n > 1; s.n = 1; }
    s.last = today; put('zgapp-streak', s);
    if (s.n > 1 && A) A.toast(used ? L(`🔥 ${s.n} days — a freeze kept your streak`, `🔥 ${s.n} ရက် — Freeze က streak ကို ထိန်းပေးခဲ့တယ်`) : L(`🔥 ${s.n} days in a row`, `🔥 ${s.n} ရက် ဆက်တိုက်`));
    else if (fresh && A) A.toast(L('Welcome back! A new streak starts today 🌱', 'ပြန်လာတာ ဝမ်းသာတယ်! ဒီနေ့ streak အသစ် စမယ် 🌱'));
  }
  // XP (a daily cap, so a few minutes a day is enough).
  const b = bond(), add = Math.min(XP[kind] || 0, DAILY_XP - b.got);
  if (add > 0) {
    const before = levelOf(b.xp); b.xp += add; b.got += add; put('zgapp-bond', b);
    const after = levelOf(b.xp);
    if (after > before) {
      A?.toast(`💛 Level ${after} — ${titleOf(after)}!${levelGift(after)}`);
      dispatchEvent(new CustomEvent('zg-bond-up', { detail: after }));
    }
  }
  dispatchEvent(new Event('zg-bond'));
}

// ── FSRS-4.5 (default weights) ──
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const clampD = (d) => Math.min(10, Math.max(1, d));
const d0 = (g) => clampD(W[4] - (g - 3) * W[5]);
const recall = (t, s) => (1 + (19 / 81) * t / s) ** -0.5;
/** Next state of one card after a grade (1 again, 2 hard, 3 good, 4 easy) on day n. */
export function review(card, g, n) {
  if (!card) { const s = W[g - 1], d = d0(g); return { s, d, last: n, due: n + (g === 1 ? 1 : Math.max(1, Math.round(s))), reps: 1, lapses: g === 1 ? 1 : 0 }; }
  const t = Math.max(0, n - card.last), r = recall(t, card.s);
  const d = clampD(W[7] * d0(4) + (1 - W[7]) * (card.d - W[6] * (g - 3)));
  const s = g === 1
    ? Math.min(card.s, W[11] * card.d ** -W[12] * ((card.s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r)))
    : card.s * (1 + Math.exp(W[8]) * (11 - card.d) * card.s ** -W[9] * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
  return { s, d, last: n, due: n + (g === 1 ? 1 : Math.max(1, Math.round(s))), reps: card.reps + 1, lapses: card.lapses + (g === 1 ? 1 : 0) };
}

export const NEW_PER_DAY = 5, SESSION = 15;
/** Approved words (and your own), refreshed once a day. */
async function words() {
  const c = get('zgapp-words', { day: '', list: [] });
  if (c.day === ymd() && c.list.length) return c.list;
  try {
    const pull = async (tab) => { const r = await A.api(`/dict?tab=${tab}`); return r.ok ? ((await r.json()).words || []) : null; };
    const [ok, mine] = await Promise.all([pull('approved'), pull('mine')]);
    if (ok) {
      const seen = new Set(), list = [];
      for (const w of [...ok, ...(mine || [])]) if (w?.id && w.word && w.en && !seen.has(w.id)) { seen.add(w.id); list.push({ id: w.id, word: w.word, en: w.en, my: w.my || '', example: w.example || '' }); }
      put('zgapp-words', { day: ymd(), list }); return list;
    }
  } catch {}
  return c.list; // offline: the last list
}
/** Cards for today: due ones first, then a few new words. */
export function plan(list, n = dayNo()) {
  const srs = get('zgapp-srs', {}), fresh = get('zgapp-srs-new', { day: '', n: 0 });
  const newLeft = Math.max(0, NEW_PER_DAY - (fresh.day === ymd() ? fresh.n : 0));
  const due = list.filter((w) => srs[w.id] && srs[w.id].due <= n).sort((a, b) => srs[a.id].due - srs[b.id].due);
  const neu = list.filter((w) => !srs[w.id]).slice(0, newLeft);
  return [...due, ...neu].slice(0, SESSION);
}
export function dueCount() { return plan(get('zgapp-words', { list: [] }).list).length; }

const meaning = (w) => (A?.lang?.() === 'my' && w.my ? w.my : w.en);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Flash cards: see the Zomi word, think, show the meaning, say how well you knew it. */
export async function openPractice() {
  const w = document.createElement('div'); w.className = 'wp';
  w.innerHTML = `<div class="wp-load muted">${esc(L('Loading words…', 'စကားလုံးတွေ ယူနေတယ်…'))}</div>`;
  A.openSheet(w, 'tall');
  const list = await words(), queue = plan(list);
  let i = 0, again = new Set(), done = 0;
  const end = () => {
    w.innerHTML = queue.length
      ? `<div class="wp-done"><div class="wp-big">${icon3('🎉')}</div><h3>${esc(L('Done for today!', 'ဒီနေ့အတွက် ပြီးပါပြီ!'))}</h3><p class="muted">${esc(L(`${done} cards · your pet is happy. See you tomorrow.`, `ကတ် ${done} ခု · Pet ပျော်နေတယ်။ မနက်ဖြန် ပြန်တွေ့မယ်။`))}</p><button class="btn dark" data-x>${esc(L('Close', 'ပိတ်'))}</button></div>`
      : `<div class="wp-done"><div class="wp-big">${icon3('📖')}</div><h3>${esc(list.length ? L('Nothing due today', 'ဒီနေ့ လေ့ကျင့်စရာ မရှိတော့ဘူး') : L('No words yet', 'စကားလုံး မရှိသေးဘူး'))}</h3><p class="muted">${esc(list.length ? L('Come back tomorrow for new words.', 'မနက်ဖြန် စကားလုံးသစ်တွေအတွက် ပြန်လာပါ။') : L('Words come from the Zomi Dictionary once people approve them. You can add words there too.', 'Zomi Dictionary မှာ လူတွေ အတည်ပြုထားတဲ့ စကားလုံးတွေ ဖြစ်ပါတယ်။ အဲဒီမှာ စကားလုံး ထည့်လို့လည်း ရတယ်။'))}</p>
         <div class="lr-a"><button class="btn" data-dict>${esc(L('Open dictionary', 'Dictionary ဖွင့်'))}</button><button class="btn dark" data-x>${esc(L('Close', 'ပိတ်'))}</button></div></div>`;
    if (done) dispatchEvent(new CustomEvent('zg-bond-up', { detail: 0 }));
  };
  const show = () => {
    if (i >= queue.length) { end(); return; }
    const c = queue[i];
    w.innerHTML = `<div class="wp-top"><span class="muted">${i + 1} / ${queue.length}</span><div class="wp-bar"><i style="width:${(i / queue.length) * 100}%"></i></div></div>
      <div class="wp-card"><div class="wp-word">${esc(c.word)}</div><div class="wp-back" hidden><div class="wp-mean">${esc(meaning(c))}</div>${c.example ? `<div class="wp-ex">${esc(c.example)}</div>` : ''}</div></div>
      <div class="wp-a"><button class="btn dark wp-show">${esc(L('Show meaning', 'အဓိပ္ပာယ် ပြ'))}</button></div>`;
  };
  w.onclick = (e) => {
    if (e.target.closest('[data-x]')) { A.closeSheet(); return; }
    if (e.target.closest('[data-dict]')) { A.closeSheet(); A.openDictionary?.(); return; }
    if (e.target.closest('.wp-show')) {
      w.querySelector('.wp-back').hidden = false;
      w.querySelector('.wp-a').innerHTML = [[1, L('Again', 'ထပ်ကြည့်မယ်')], [3, L('Knew it', 'သိတယ်')], [4, L('Easy', 'လွယ်တယ်')]]
        .map(([g, t]) => `<button class="btn${g === 3 ? ' dark' : ''}" data-g="${g}">${esc(t)}</button>`).join('');
      return;
    }
    const gb = e.target.closest('[data-g]'); if (!gb) return;
    const g = Number(gb.dataset.g), c = queue[i], n = dayNo(), srs = get('zgapp-srs', {});
    if (!srs[c.id]) { const f = get('zgapp-srs-new', { day: '', n: 0 }); put('zgapp-srs-new', { day: ymd(), n: (f.day === ymd() ? f.n : 0) + 1 }); }
    if (!again.has(c.id)) { srs[c.id] = review(srs[c.id], g, n); put('zgapp-srs', srs); done++; record('word'); }
    if (g === 1 && !again.has(c.id)) { again.add(c.id); queue.push(c); } // once more at the end of this session
    i++; show();
  };
  if (!queue.length) end(); else show();
}

const bar = (p) => `<div class="wp-bar"><i style="width:${Math.round(p * 100)}%"></i></div>`;
/** Bond & streak: level, progress, streak, freezes and today's words. */
export function openBond(pet) {
  const b = bond(), s = streakNow(), lv = levelOf(b.xp), lo = xpFor(lv), hi = xpFor(lv + 1);
  const w = document.createElement('div'); w.className = 'bond';
  const due = dueCount();
  w.innerHTML = `<div class="bond-head"><img src="/app/pets/real/${esc(pet.id)}-face.webp?v=133" alt=""><div><b>${esc(pet.name)}</b><div class="muted">${esc(L(`Level ${lv} · ${titleOf(lv)}`, `Level ${lv} · ${titleOf(lv)}`))}</div></div></div>
    ${lv < 10 ? bar((b.xp - lo) / (hi - lo)) + `<div class="muted bond-s">${esc(L(`${hi - b.xp} XP to level ${lv + 1}`, `Level ${lv + 1} အထိ XP ${hi - b.xp} လိုသေး`))}</div>` : ''}
    <div class="bond-row"><div class="bond-box"><div class="bond-n">${icon3('🔥')} ${s.n}</div><div class="muted">${esc(L('days in a row', 'ရက် ဆက်တိုက်'))}</div></div>
      <div class="bond-box"><div class="bond-n">${icon3('❄')} ${s.freeze || 0}</div><div class="muted">${esc(L('freezes', 'Freeze'))}</div></div>
      <div class="bond-box"><div class="bond-n">${b.got}/${DAILY_XP}</div><div class="muted">${esc(L('XP today', 'ဒီနေ့ XP'))}</div></div></div>
    <button class="btn dark bond-go" data-practice>${esc(due ? L(`Practice words · ${due}`, `စကားလုံး လေ့ကျင့် · ${due}`) : L('Practice words', 'စကားလုံး လေ့ကျင့်'))}</button>
    <p class="muted bond-s">${esc(L('Chat +5 · read the Bible +10 · each word card +2. Up to 60 XP a day. A freeze comes every week and covers a missed day by itself.', 'Chat +5 · ကျမ်းစာဖတ် +10 · စကားလုံးကတ် တစ်ခု +2။ တစ်ရက် XP 60 အထိ။ Freeze ကို အပတ်တိုင်း ရပြီး ရက်ပျက်ရင် အလိုအလျောက် သုံးပေးတယ်။'))}</p>`;
  // Fresh words for the count on the button (once a day).
  words().then(() => { const go = w.querySelector('[data-practice]'), n = dueCount(); if (go && n) go.textContent = L(`Practice words · ${n}`, `စကားလုံး လေ့ကျင့် · ${n}`); }).catch(() => {});
  w.onclick = (e) => { if (e.target.closest('[data-practice]')) { A.closeSheet(); setTimeout(openPractice, 280); } };
  A.openSheet(w);
}

export function initBond(helpers) { A = helpers; }
