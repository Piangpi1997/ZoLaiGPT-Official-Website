// Bible extras: reading streak + chapters read (kept on this device), and the verse of the day.
import { icon3 } from './icons3.js?v=135';
import { record } from './bond.js?v=135';
import { bibleGift } from './wear.js?v=135';
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const day = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Call after a chapter has been shown. */
export function recordRead(b, c) {
  const days = get('zgapp-bible-days', []);
  const today = day(), fresh = days[days.length - 1] !== today; if (fresh) put('zgapp-bible-days', [...days, today].slice(-400));
  if (fresh) bibleGift(); // after some days in a row the pet gets something to wear
  record('bible');
  const read = get('zgapp-bible-read', []); const k = `${b}.${c}`;
  if (!read.includes(k)) put('zgapp-bible-read', [...read, k].slice(-1200));
}
/** Days in a row with reading, ending today or yesterday. */
export function streak() {
  const days = new Set(get('zgapp-bible-days', []));
  let n = 0, t = Date.now();
  if (!days.has(day(t))) t -= 864e5;
  while (days.has(day(t))) { n++; t -= 864e5; }
  return n;
}
export const chaptersRead = () => get('zgapp-bible-read', []).length;

// Well-known verses, one per day of the year in turn: [book, chapter, verse].
const VERSES = [
  ['JHN', 3, 16], ['PSA', 23, 1], ['PHP', 4, 13], ['JER', 29, 11], ['ROM', 8, 28], ['PRO', 3, 5], ['ISA', 41, 10], ['MAT', 11, 28],
  ['JOS', 1, 9], ['PSA', 46, 1], ['ROM', 12, 2], ['GAL', 5, 22], ['HEB', 11, 1], ['2TI', 1, 7], ['1CO', 13, 4], ['PSA', 119, 105],
  ['MAT', 6, 33], ['ISA', 40, 31], ['1PE', 5, 7], ['JHN', 14, 6], ['EPH', 2, 8], ['PHP', 4, 6], ['LAM', 3, 22], ['PSA', 37, 4],
  ['MIC', 6, 8], ['ROM', 5, 8], ['JHN', 16, 33], ['COL', 3, 23], ['PSA', 91, 1], ['JAS', 1, 5], ['2CO', 5, 17],
];
export function verseOfDay() {
  const d = new Date(); const n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  return VERSES[n % VERSES.length];
}

/** Adds a small "verse of the day" card under the widgets in Tools. A = app helpers. */
export async function homeVerse(A, host) {
  const [b, c, v] = verseOfDay();
  const version = A.lang() === 'my' ? 'BJB' : A.lang() === 'en' ? 'KJV' : 'TB77';
  const key = `zgapp-votd-${day()}-${version}`;
  let text = get(key, null);
  if (!text) {
    try { const r = await A.api(`/bible/${version}/${b}/${c}`); if (!r.ok) return; text = (await r.json()).verses?.[v - 1]; } catch { return; }
    if (!text) return; put(key, text);
  }
  if (!host.isConnected) return;
  host.querySelector('.votd')?.remove();
  const el = document.createElement('button'); el.type = 'button'; el.className = 'votd';
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const n = streak();
  el.innerHTML = `<small>✦ ${A.esc(L('Verse of the day', 'ယနေ့ ကျမ်းချက်', 'Tuni Lai Siangtho'))}</small><span></span><em>${b} ${c}:${v} · ${version}${n > 1 ? ` · ${icon3('🔥')} ${n}` : ''}</em>`;
  el.querySelector('span').textContent = text;
  el.onclick = () => { put('zgapp-bible2', { ...get('zgapp-bible2', {}), v: version, b, c }); A.openBible(); };
  host.append(el);
}

// ---------- Reading plans ----------
const BOOKS = 'GEN 50 EXO 40 LEV 27 NUM 36 DEU 34 JOS 24 JDG 21 RUT 4 1SA 31 2SA 24 1KI 22 2KI 25 1CH 29 2CH 36 EZR 10 NEH 13 EST 10 JOB 42 PSA 150 PRO 31 ECC 12 SNG 8 ISA 66 JER 52 LAM 5 EZK 48 DAN 12 HOS 14 JOL 3 AMO 9 OBA 1 JON 4 MIC 7 NAM 3 HAB 3 ZEP 3 HAG 2 ZEC 14 MAL 4 MAT 28 MRK 16 LUK 24 JHN 21 ACT 28 ROM 16 1CO 16 2CO 13 GAL 6 EPH 6 PHP 4 COL 4 1TH 5 2TH 3 1TI 6 2TI 4 TIT 3 PHM 1 HEB 13 JAS 5 1PE 5 2PE 3 1JN 5 2JN 1 3JN 1 JUD 1 REV 22'.split(' ');
const chapters = (from, to) => {
  const out = []; let on = false;
  for (let i = 0; i < BOOKS.length; i += 2) {
    if (BOOKS[i] === from) on = true;
    if (on) for (let c = 1; c <= +BOOKS[i + 1]; c++) out.push([BOOKS[i], c]);
    if (BOOKS[i] === to) break;
  }
  return out;
};
const PLANS = [
  { id: 'gospels', days: 30, en: 'The four Gospels in 30 days', my: 'ဧဝံဂေလိ ၄ စောင် ရက် ၃၀', zom: 'Lungdamna Thu 4 ni 30 sung', list: () => chapters('MAT', 'JHN') },
  { id: 'nt90', days: 90, en: 'New Testament in 90 days', my: 'ဓမ္မသစ် ရက် ၉၀', zom: 'Thuciamteng Thak ni 90 sung', list: () => chapters('MAT', 'REV') },
  { id: 'psapro', days: 31, en: 'Proverbs in a month', my: 'သုတ္တံ တစ်လ', zom: 'Paunak kha khat sung', list: () => chapters('PRO', 'PRO') },
  { id: 'psalms', days: 75, en: 'Psalms in 75 days', my: 'ဆာလံ ရက် ၇၅', zom: 'Late ni 75 sung', list: () => chapters('PSA', 'PSA') },
  { id: 'year', days: 365, en: 'The whole Bible in a year', my: 'ကျမ်းစာ တစ်အုပ်လုံး တစ်နှစ်', zom: 'Lai Siangtho bup kum khat sung', list: () => chapters('GEN', 'REV') },
];
const planDay = (list, days, d) => { const per = list.length / days; return list.slice(Math.round(d * per), Math.round((d + 1) * per)); };

/** The reading plans sheet. go(book, chapter) opens the reader. */
export function openReadingPlans(A, go) {
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const w = document.createElement('div'); w.className = 'rp';
  const draw = () => {
    const mine = get('zgapp-plan', null);
    w.innerHTML = `<h3>${A.esc(L('Reading plans', 'ဖတ်ရှုမှု အစီအစဉ်', 'Simna ding'))}</h3>`;
    if (mine) {
      const plan = PLANS.find((p) => p.id === mine.id);
      if (plan) {
        const list = plan.list();
        const today = Math.min(plan.days - 1, Math.max(0, Math.floor((Date.now() - mine.start) / 864e5)));
        const doneN = (mine.done || []).length;
        // The first day not yet done, up to today.
        let d = 0; while (d < today && (mine.done || []).includes(d)) d++;
        const read = planDay(list, plan.days, d);
        const card = document.createElement('div'); card.className = 'rp-now';
        card.innerHTML = `<small>${A.esc(L(plan.en, plan.my, plan.zom))} · ${A.esc(L(`Day ${d + 1} of ${plan.days}`, `ရက် ${d + 1} / ${plan.days}`, `Ni ${d + 1} / ${plan.days}`))}</small>
          <b>${A.esc(read.map(([b, c]) => `${b} ${c}`).join(', '))}</b>
          <div class="rp-bar"><i style="width:${Math.round((doneN / plan.days) * 100)}%"></i></div>
          <div class="rp-act"><button class="btn dark rp-read">${A.esc(L('Read', 'ဖတ်မယ်', 'Sim'))}</button><button class="btn glass rp-done">${A.esc((mine.done || []).includes(d) ? L('Done ✓', 'ပြီးပြီ ✓', 'Zo ✓') : L('Mark done', 'ပြီးကြောင်း မှတ်', 'Zo hi'))}</button><button class="btn glass rp-stop">${A.esc(L('Stop plan', 'ရပ်မယ်', 'Khawl'))}</button></div>`;
        card.querySelector('.rp-read').onclick = () => { A.closeSheet(); go(read[0][0], read[0][1]); };
        card.querySelector('.rp-done').onclick = () => { const v = get('zgapp-plan', mine); v.done = [...new Set([...(v.done || []), d])]; put('zgapp-plan', v); draw(); };
        card.querySelector('.rp-stop').onclick = () => { if (confirm(L('Stop this plan? Your progress will be cleared.', 'ဒီ plan ကို ရပ်မလား? မှတ်တမ်း ပျက်ပါမယ်။', 'Hih plan khawl ding maw?'))) { put('zgapp-plan', null); draw(); } };
        w.append(card);
      }
    }
    const h = document.createElement('div'); h.className = 'pg-sec'; h.textContent = L('Start a plan', 'Plan အသစ် စမယ်', 'Plan thak kipan'); w.append(h);
    for (const p of PLANS) {
      const n = p.list().length;
      const b = document.createElement('button'); b.className = 'vrow';
      b.innerHTML = `<span><b>${A.esc(L(p.en, p.my, p.zom))}</b><small>${A.esc(L(`${n} chapters · about ${Math.ceil(n / p.days)} a day`, `အခန်း ${n} · တစ်ရက် ${Math.ceil(n / p.days)} ခန့်`, `Cang ${n} · ni khat ah ${Math.ceil(n / p.days)} bang`))}</small></span>`;
      b.onclick = () => { if (get('zgapp-plan', null) && !confirm(L('Replace your current plan?', 'လက်ရှိ plan ကို အစားထိုးမလား?', 'Tu-a plan laih ding maw?'))) return; put('zgapp-plan', { id: p.id, start: new Date().setHours(0, 0, 0, 0), done: [] }); draw(); };
      w.append(b);
    }
  };
  draw(); A.openSheet(w, 'rp-sheet');
}
