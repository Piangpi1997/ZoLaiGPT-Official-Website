// Timeline scrubber (roadmap G): a slim rail on the right of a long chat with a dot for each
// question. Tap or drag it to jump; a bubble shows the question you are on. Same as Android.
export function initScrubber(scroll, msgs, L) {
  const rail = document.createElement('div'); rail.className = 'scrub'; rail.hidden = true;
  rail.setAttribute('role', 'navigation'); rail.setAttribute('aria-label', L('Questions in this chat', 'ဒီ chat ထဲက မေးခွန်းများ', 'Hih houlimna a dotna te'));
  const line = document.createElement('i'); rail.append(line);
  const tip = document.createElement('div'); tip.className = 'scrub-tip'; tip.hidden = true;
  document.body.append(rail, tip);
  let qs = [], dots = [], frame = 0, hideTip = 0;
  // A question's place inside the scrolling area.
  const topOf = (q) => scroll.scrollTop + q.getBoundingClientRect().top - scroll.getBoundingClientRect().top;

  function place() {
    const r = scroll.getBoundingClientRect();
    rail.style.top = r.top + 12 + 'px'; rail.style.height = Math.max(0, r.height - 24) + 'px';
    rail.style.right = Math.max(0, innerWidth - r.right) + 2 + 'px';
  }
  function build() {
    frame = 0;
    qs = [...msgs.querySelectorAll('.msg.user')];
    const long = msgs.scrollHeight > scroll.clientHeight * 2;
    rail.hidden = qs.length < 4 || !long || !scroll.offsetParent;
    if (rail.hidden) { tip.hidden = true; return; }
    place();
    dots.forEach((d) => d.remove());
    dots = qs.map((q) => {
      const d = document.createElement('b'); d.style.top = (topOf(q) / Math.max(1, scroll.scrollHeight)) * 100 + '%'; rail.append(d); return d;
    });
    mark();
  }
  const later = () => { if (!frame) frame = requestAnimationFrame(build); };
  // The question nearest the top of the screen gets the bright dot.
  function current() {
    const y = scroll.scrollTop + 40; let at = 0;
    qs.forEach((q, i) => { if (topOf(q) <= y) at = i; });
    return at;
  }
  function mark() { const at = current(); dots.forEach((d, i) => d.classList.toggle('on', i === at)); }
  function jump(clientY) {
    const r = rail.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    const target = f * scroll.scrollHeight;
    let best = 0;
    const tops = qs.map(topOf);
    tops.forEach((t, i) => { if (Math.abs(t - target) < Math.abs(tops[best] - target)) best = i; });
    const q = qs[best]; if (!q) return;
    scroll.scrollTop = tops[best] - 12;
    tip.textContent = `${best + 1}/${qs.length} · ${(q.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70)}`;
    tip.hidden = false;
    tip.style.top = Math.min(r.bottom - 30, Math.max(r.top, clientY - 16)) + 'px';
    tip.style.right = innerWidth - r.left + 6 + 'px';
    clearTimeout(hideTip);
  }
  rail.addEventListener('pointerdown', (e) => {
    e.preventDefault(); place(); rail.setPointerCapture(e.pointerId); rail.classList.add('drag'); jump(e.clientY);
    try { navigator.vibrate?.(5); } catch { /* no haptics */ }
  });
  rail.addEventListener('pointermove', (e) => { if (rail.classList.contains('drag')) jump(e.clientY); });
  const end = () => { rail.classList.remove('drag'); hideTip = setTimeout(() => { tip.hidden = true; }, 700); };
  rail.addEventListener('pointerup', end); rail.addEventListener('pointercancel', end);
  scroll.addEventListener('scroll', () => { if (!rail.hidden) { place(); mark(); } }, { passive: true });
  new MutationObserver(later).observe(msgs, { childList: true, subtree: true, characterData: true });
  addEventListener('resize', later);
  later();
  return { refresh: later };
}
