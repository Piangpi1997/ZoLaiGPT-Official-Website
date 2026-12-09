// Liquid-glass segmented tabs, the same as the Android app's GlassSegmentedBar: a bevelled
// glass capsule slides under the chosen tab on a spring, stretching like liquid on the way,
// with a lit rim, rainbow glints and a magnified label. Works on every ".glass-tabs" and
// ".mm-tabs" row on its own: it follows whichever button has the "on" class.
const ROWS = '.glass-tabs, .mm-tabs';

function mount(row) {
  if (row.__glass) return;
  row.__glass = true;
  row.classList.add('lg');
  const pill = document.createElement('span');
  pill.className = 'lg-pill'; pill.setAttribute('aria-hidden', 'true');
  row.prepend(pill);
  let last = null;
  const place = (animate) => {
    const on = row.querySelector(':scope > button.on, :scope > button[aria-pressed=true]');
    if (!on || !row.offsetWidth) { pill.style.opacity = on ? pill.style.opacity : '0'; return; }
    const x = on.offsetLeft, w = on.offsetWidth;
    pill.style.opacity = '1';
    if (animate && last && last.x !== x && pill.animate) {
      // Liquid: the glass stretches toward the new tab, overshoots a little and settles.
      const from = last, dir = Math.sign(x - from.x);
      const midX = Math.min(from.x, x), midW = Math.abs(x - from.x) * 0.6 + Math.max(w, from.w);
      pill.animate([
        { transform: `translateX(${from.x}px) scaleY(1)`, width: from.w + 'px' },
        { transform: `translateX(${dir > 0 ? midX + Math.abs(x - from.x) * 0.25 : midX + Math.abs(x - from.x) * 0.15}px) scaleY(.9)`, width: midW + 'px', offset: 0.45 },
        { transform: `translateX(${x + dir * 3}px) scaleY(1.03)`, width: w + 'px', offset: 0.8 },
        { transform: `translateX(${x}px) scaleY(1)`, width: w + 'px' },
      ], { duration: 460, easing: 'cubic-bezier(.3,.7,.3,1)' });
      row.classList.remove('land'); void row.offsetWidth; row.classList.add('land');
      if (navigator.vibrate) try { navigator.vibrate(6); } catch {}
    }
    pill.style.transform = `translateX(${x}px)`; pill.style.width = w + 'px';
    last = { x, w };
    // Keep the chosen tab in view when the row scrolls.
    if (row.scrollWidth > row.clientWidth + 2) {
      const want = x - (row.clientWidth - w) / 2;
      if (animate) row.scrollTo({ left: want, behavior: 'smooth' }); else row.scrollLeft = want;
    }
  };
  new MutationObserver((list) => {
    if (list.some((m) => m.type === 'childList' || (m.target !== pill && m.attributeName))) requestAnimationFrame(() => place(true));
  }).observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-pressed'] });
  if ('ResizeObserver' in window) new ResizeObserver(() => place(false)).observe(row);
  row.addEventListener('pointerdown', () => row.classList.add('press'));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) row.addEventListener(ev, () => row.classList.remove('press'));
  requestAnimationFrame(() => place(false));
}

export function initGlass() {
  document.querySelectorAll(ROWS).forEach(mount);
  new MutationObserver((list) => {
    for (const m of list) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches(ROWS)) mount(n);
      n.querySelectorAll?.(ROWS).forEach(mount);
    }
  }).observe(document.body, { childList: true, subtree: true });
}
