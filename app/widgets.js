// The widgets at the top of Tools, as in the Android app (feature/more/WidgetHub.kt): a card of coloured light with the time and the date, four
// buttons of liquid glass on it (Live, Bible, News, Tasks), and the verse of the day (added by bibleday.js into the same grid).
import { icon3 } from './icons3.js?v=135';
import { streak } from './bibleday.js?v=135';

const ic = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const IC = {
  live: ic('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>'),
  bible: ic('<path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5v13"/>'),
  news: ic('<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2h-1M7.5 9h6M7.5 12.5h6M7.5 16h4"/>'),
  tasks: ic('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9 3h6"/>'),
};

export const GREET = [
  [5, ['Good night', 'ညချမ်းသာပါစေ', 'Zanin nuam ta'], '🌙'],
  [12, ['Good morning', 'မင်္ဂလာနံနက်ခင်းပါ', 'Zingsang nuam ta'], '☀️'],
  [17, ['Good afternoon', 'မင်္ဂလာ နေ့လယ်ခင်းပါ', 'Sun nuam ta'], '🌤'],
  [24, ['Good evening', 'မင်္ဂလာ ညနေခင်းပါ', 'Nitak nuam ta'], '✨'],
];

/** Draws the widgets into [host]. go = { live, bible, news, tasks }. Returns the grid (the verse is appended to it). */
export function homeWidgets(A, host, go) {
  host.querySelector('.hw')?.remove();
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const loc = A.lang() === 'my' ? 'my-MM' : 'en-GB';
  const n = streak();
  const c = A.credits?.();
  const left = c?.enabled && !c.unlimited ? c.left : null;

  const grid = document.createElement('div'); grid.className = 'hw';
  grid.innerHTML = `
    <section class="hw-hub" aria-label="${A.esc(L('Shortcuts', 'အမြန်ခလုတ်များ', 'A manlang'))}">
      <div class="hw-sky" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="hw-top"><div><time class="hw-clock"></time><small class="hw-date"></small></div>
        <div class="hw-meta">${n > 0 ? `<span>${icon3('🔥')} ${n} ${A.esc(L('day streak', 'ရက် ဆက်တိုက်', 'ni zom'))}</span>` : ''}${left != null ? `<span>✦ ${left} credits</span>` : ''}</div></div>
      <div class="hw-acts">
        <button type="button" data-go="live"><i>${IC.live}</i><span>Live</span></button>
        <button type="button" data-go="bible"><i>${IC.bible}</i><span>${A.esc(L('Bible', 'သမ္မာကျမ်း', 'Lai Siangtho'))}</span></button>
        <button type="button" data-go="news"><i>${IC.news}</i><span>${A.esc(L('News', 'သတင်း', 'Thuthak'))}</span></button>
        <button type="button" data-go="tasks"><i>${IC.tasks}</i><span>${A.esc(L('Tasks', 'Task များ', 'Nasep'))}</span></button>
      </div>
    </section>`;
  const clock = () => {
    const now = new Date(), at = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).split(/\s/);
    grid.querySelector('.hw-clock').innerHTML = `${at[0]}<small>${at[1] || ''}</small>`;
    let date; try { date = now.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' }); } catch { date = now.toDateString(); }
    grid.querySelector('.hw-date').textContent = date;
    setTimeout(() => { if (grid.isConnected) clock(); }, (60 - now.getSeconds()) * 1000 + 50);
  };
  clock();
  grid.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go[b.dataset.go]?.(); });
  host.append(grid); requestAnimationFrame(() => liquid(grid));
  return grid;
}

/**
 * Liquid glass: near its edge the glass bends what is behind it, like a thick drop. The browser does that with a map of how far
 * each point is moved (red: sideways, green: up and down). Only Chromium can use it on what is behind; the others show clear, softly blurred glass.
 */
function liquid(grid) {
  const b = grid.querySelector('.hw-acts button'), hub = grid.querySelector('.hw-hub'); if (!b || !hub || !('chrome' in window) || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  const w = b.offsetWidth, h = b.offsetHeight; if (!w || !h) return;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), px = g.createImageData(w, h), r = 24, bevel = 20;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // How deep inside the rounded card this point is, and which way the nearest edge lies.
    const qx = Math.abs(x + .5 - w / 2) - (w / 2 - r), qy = Math.abs(y + .5 - h / 2) - (h / 2 - r), ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
    const deep = r - len - Math.min(Math.max(qx, qy), 0), k = deep > 0 && deep < bevel ? (1 - Math.sqrt(1 - (1 - deep / bevel) ** 2)) : 0;
    let nx = len ? ox / len : qx > qy ? 1 : 0, ny = len ? oy / len : qx > qy ? 0 : 1; if (x < w / 2) nx = -nx; if (y < h / 2) ny = -ny;
    const i = 4 * (y * w + x); px.data[i] = 128 - 127 * nx * k; px.data[i + 1] = 128 - 127 * ny * k; px.data[i + 2] = 128; px.data[i + 3] = 255;
  }
  g.putImageData(px, 0, 0);
  const box = document.createElement('div'); box.className = 'hw-lens'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<svg width="0" height="0"><filter id="hw-lens" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation="1.2" result="s"/><feDisplacementMap in="s" in2="m" scale="90" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
  hub.append(box); hub.classList.add('lens');
}
