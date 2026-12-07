// Homepage motion: reveal on scroll, phones that drift with the page, greetings typed in three languages.
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

const items = document.querySelectorAll('.rv');
if (reduce || !('IntersectionObserver' in window)) items.forEach((el) => el.classList.add('in'));
else {
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  items.forEach((el) => io.observe(el));
}

// The three phones in the hero spread a little as you scroll.
const stage = document.querySelector('.stage');
if (stage && !reduce) {
  let raf = 0;
  const update = () => { raf = 0; const r = stage.getBoundingClientRect(); const k = Math.max(-1, Math.min(1, r.top / innerHeight)); stage.style.setProperty('--py', `${(k * -40).toFixed(1)}px`); stage.querySelectorAll('.phone').forEach((p) => p.style.setProperty('--py', `${(k * -40).toFixed(1)}px`)); };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  update();
}

// Each language card types its greeting, waits, and types it again.
for (const q of document.querySelectorAll('.lc q[data-say]')) {
  const text = q.dataset.say; q.textContent = '';
  const out = document.createElement('span'); const caret = document.createElement('i'); caret.className = 'caret';
  q.append(out, caret);
  if (reduce) { out.textContent = text; continue; }
  const chars = [...(window.Intl?.Segmenter ? [...new Intl.Segmenter(q.lang || 'en', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment) : text)];
  // Start with the whole greeting showing, then erase and type it again.
  out.textContent = text; let i = chars.length, wait = 30;
  const tick = () => {
    if (wait > 0) { wait--; }
    else if (i < chars.length) { out.textContent += chars[i++]; if (i === chars.length) wait = 40; }
    else { out.textContent = ''; i = 0; wait = 6; }
    setTimeout(tick, 55 + Math.random() * 40);
  };
  const start = new IntersectionObserver((es) => { if (es[0].isIntersecting) { start.disconnect(); setTimeout(tick, 300 * [...q.parentElement.parentElement.children].indexOf(q.parentElement)); } });
  start.observe(q);
}
