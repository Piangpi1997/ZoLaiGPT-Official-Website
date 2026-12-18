// Home widgets: the same three widgets as the Android home screen — a hub (greeting, Live, Bible,
// News, Tasks), a Live orb, and the verse of the day (added by bibleday.js into the same grid).
import { streak } from './bibleday.js?v=121';

const GREET = [
  [5, ['Good night', 'ညချမ်းသာပါစေ', 'Zanin nuam ta'], '🌙'],
  [12, ['Good morning', 'မင်္ဂလာနံနက်ခင်းပါ', 'Zingsang nuam ta'], '☀️'],
  [17, ['Good afternoon', 'မင်္ဂလာ နေ့လယ်ခင်းပါ', 'Sun nuam ta'], '🌤'],
  [24, ['Good evening', 'မင်္ဂလာ ညနေခင်းပါ', 'Nitak nuam ta'], '✨'],
];

/** Draws the widgets under the greeting. go = { live, bible, news, tasks }. Returns the grid (the verse is appended to it). */
export function homeWidgets(A, host, go) {
  host.querySelector('.hw')?.remove();
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const h = new Date().getHours();
  const [, words, icon] = GREET.find(([end]) => h < end);
  const loc = A.lang() === 'my' ? 'my-MM' : 'en-GB';
  let date = '';
  try { date = new Date().toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' }); } catch { date = new Date().toDateString(); }
  const n = streak();
  const c = A.credits?.();
  const left = c?.enabled && !c.unlimited ? c.left : null;

  const grid = document.createElement('div'); grid.className = 'hw';
  grid.innerHTML = `
    <section class="hw-hub" aria-label="${A.esc(L('Shortcuts', 'အမြန်ခလုတ်များ', 'A manlang'))}">
      <div class="hw-top"><b></b><small></small></div>
      <div class="hw-meta">${n > 0 ? `<span>🔥 ${n} ${A.esc(L('day streak', 'ရက် ဆက်တိုက်', 'ni zom'))}</span>` : ''}${left != null ? `<span>✦ ${left} credits</span>` : ''}</div>
      <div class="hw-acts">
        <button type="button" data-go="live"><i>🎙</i><span>Live</span></button>
        <button type="button" data-go="bible"><i>📖</i><span>${A.esc(L('Bible', 'သမ္မာကျမ်း', 'Lai Siangtho'))}</span></button>
        <button type="button" data-go="news"><i>📰</i><span>${A.esc(L('News', 'သတင်း', 'Thuthak'))}</span></button>
        <button type="button" data-go="tasks"><i>⏰</i><span>${A.esc(L('Tasks', 'Task များ', 'Nasep'))}</span></button>
      </div>
    </section>
    <button type="button" class="hw-orb" data-go="live" aria-label="${A.esc(L('Start Live', 'Live စမယ်', 'Live kipan'))}"><i><b></b></i><span>Live</span></button>`;
  grid.querySelector('.hw-top b').textContent = `${L(...words)} ${icon}`;
  grid.querySelector('.hw-top small').textContent = date;
  grid.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go[b.dataset.go]?.(); });
  host.append(grid);
  return grid;
}
