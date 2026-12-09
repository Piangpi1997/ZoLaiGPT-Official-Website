// Liquid-glass segmented tabs, the same as the Android app's GlassSegmentedBar: a thick,
// bevelled glass capsule slides under the chosen tab on a spring, stretching like liquid.
// Tap a tab, or drag the glass and let go (it stretches with your speed). Works on every
// ".glass-tabs" and ".mm-tabs" row by itself: it follows whichever button has "on".
const ROWS = '.glass-tabs, .mm-tabs';

function mount(row) {
  if (row.__glass) return;
  row.__glass = true;
  row.classList.add('lg');
  const pill = document.createElement('span');
  pill.className = 'lg-pill'; pill.setAttribute('aria-hidden', 'true');
  row.prepend(pill);
  const buttons = () => [...row.querySelectorAll(':scope > button')];
  const chosen = () => row.querySelector(':scope > button.on, :scope > button[aria-pressed=true]');
  let last = null, dragging = false;
  const set = (x, w, sy = 1) => { pill.style.transform = `translateX(${x}px) scaleY(${sy})`; pill.style.width = w + 'px'; };
  const place = (animate) => {
    if (dragging) return;
    const on = chosen();
    if (!on || !row.offsetWidth) { if (!on) pill.style.opacity = '0'; return; }
    const x = on.offsetLeft, w = on.offsetWidth;
    pill.style.opacity = '1';
    if (animate && last && Math.abs(last.x - x) > 1 && pill.animate) {
      // Liquid: the glass stretches toward the new tab, overshoots a little and settles.
      const from = last, d = x - from.x, dir = Math.sign(d);
      pill.animate([
        { transform: `translateX(${from.x}px) scaleY(1)`, width: from.w + 'px' },
        { transform: `translateX(${dir > 0 ? from.x : x + Math.abs(d) * 0.35}px) scaleY(.86)`, width: Math.max(w, from.w) + Math.abs(d) * 0.65 + 'px', offset: 0.4 },
        { transform: `translateX(${x + dir * 4}px) scaleY(1.04)`, width: w + 'px', offset: 0.78 },
        { transform: `translateX(${x}px) scaleY(1)`, width: w + 'px' },
      ], { duration: 520, easing: 'cubic-bezier(.25,.8,.3,1)' });
      land();
    }
    set(x, w);
    last = { x, w };
    if (row.scrollWidth > row.clientWidth + 2) {
      const want = x - (row.clientWidth - w) / 2;
      if (animate) row.scrollTo({ left: want, behavior: 'smooth' }); else row.scrollLeft = want;
    }
  };
  const land = () => {
    row.classList.remove('land'); void row.offsetWidth; row.classList.add('land');
    try { navigator.vibrate?.(6); } catch {}
  };
  new MutationObserver((list) => {
    if (list.some((m) => m.target !== pill)) requestAnimationFrame(() => place(true));
  }).observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-pressed'] });
  if ('ResizeObserver' in window) new ResizeObserver(() => place(false)).observe(row);

  // Drag: on the glass it moves the glass (stretching with speed); elsewhere it scrolls the row.
  let start = null, swallowClick = false;
  row.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || !last) return;
    row.classList.add('press');
    const r = row.getBoundingClientRect();
    const px = e.clientX - r.left + row.scrollLeft;
    start = { id: e.pointerId, x0: e.clientX, y0: e.clientY, onPill: px >= last.x - 6 && px <= last.x + last.w + 6, mode: 0, px: last.x, sl: row.scrollLeft, t: performance.now(), vx: 0, lx: e.clientX };
  });
  row.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x0, dy = e.clientY - start.y0;
    if (!start.mode) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { start = null; row.classList.remove('press'); return; }
      if (Math.abs(dx) < 6) return;
      start.mode = start.onPill ? 1 : 2;
      try { row.setPointerCapture(e.pointerId); } catch {}
      if (start.mode === 1) { dragging = true; row.classList.add('drag'); }
    }
    const now = performance.now(), dt = Math.max(1, now - start.t);
    start.vx = start.vx * 0.6 + ((e.clientX - start.lx) / dt) * 0.4; start.t = now; start.lx = e.clientX;
    if (start.mode === 2) { row.scrollLeft = start.sl - dx; return; }
    const bs = buttons(), first = bs[0], lastB = bs[bs.length - 1];
    const min = first.offsetLeft - 8, max = lastB.offsetLeft + lastB.offsetWidth - last.w + 8;
    let x = start.px + dx;
    if (x < min) x = min - (min - x) * 0.25; if (x > max) x = max + (x - max) * 0.25; // rubber band at the ends
    const stretch = Math.min(Math.abs(start.vx) * 22, last.w * 0.45);
    set(x - (start.vx < 0 ? stretch : 0) * 0.5, last.w + stretch, 1 - Math.min(stretch / last.w, 0.45) * 0.3);
    start.cur = x;
  });
  const end = (e) => {
    row.classList.remove('press');
    if (!start || (e && e.pointerId !== start.id)) { start = null; return; }
    const s = start; start = null;
    if (s.mode === 1) {
      dragging = false; row.classList.remove('drag'); swallowClick = true; setTimeout(() => (swallowClick = false), 50);
      // Land on the nearest tab (a fast flick reaches one further).
      const centre = (s.cur ?? s.px) + last.w / 2 + s.vx * 60;
      let best = null, bd = Infinity;
      for (const b of buttons()) { const d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - centre); if (d < bd) { bd = d; best = b; } }
      const before = chosen();
      last = { x: s.cur ?? s.px, w: last.w };
      if (best && best !== before) best.click();
      // If the screen kept the old tab (e.g. a locked model), the glass springs back.
      requestAnimationFrame(() => requestAnimationFrame(() => place(true)));
    } else if (s.mode === 2) { swallowClick = true; setTimeout(() => (swallowClick = false), 50); }
  };
  row.addEventListener('pointerup', end); row.addEventListener('pointercancel', end);
  row.addEventListener('click', (e) => { if (swallowClick && e.isTrusted) { e.stopPropagation(); e.preventDefault(); } }, true);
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
