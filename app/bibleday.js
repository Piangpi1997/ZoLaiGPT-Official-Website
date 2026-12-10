// Bible extras: reading streak + chapters read (kept on this device), and the verse of the day.
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const day = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Call after a chapter has been shown. */
export function recordRead(b, c) {
  const days = get('zgapp-bible-days', []);
  const today = day(); if (days[days.length - 1] !== today) put('zgapp-bible-days', [...days, today].slice(-400));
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

/** Adds a small "verse of the day" line to the home screen. A = app helpers. */
export async function homeVerse(A, host) {
  const [b, c, v] = verseOfDay();
  const version = A.lang() === 'my' ? 'BJB' : A.lang() === 'en' ? 'KJV' : 'TB77';
  const key = `zgapp-votd-${day()}-${version}`;
  let text = get(key, null);
  if (!text) {
    try { const r = await A.api(`/bible/${version}/${b}/${c}`); if (!r.ok) return; text = (await r.json()).verses?.[v - 1]; } catch { return; }
    if (!text) return; put(key, text);
  }
  host.querySelector('.votd')?.remove();
  const el = document.createElement('button'); el.type = 'button'; el.className = 'votd';
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const n = streak();
  el.innerHTML = `<small>${A.esc(L('Verse of the day', 'ယနေ့ ကျမ်းချက်', 'Tuni Lai Siangtho'))} · ${b} ${c}:${v}${n > 1 ? ` · 🔥 ${n}` : ''}</small><span></span>`;
  el.querySelector('span').textContent = text;
  el.onclick = () => { put('zgapp-bible2', { ...get('zgapp-bible2', {}), v: version, b, c }); A.openBible(); };
  host.append(el);
}
