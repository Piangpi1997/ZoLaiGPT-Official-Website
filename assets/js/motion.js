// Website motion (every page): content eases in as it scrolls into view, the header firms up
// after the first scroll, cards light up under the pointer, and long pages show reading progress.
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const main = document.getElementById('main');

// 1. Scroll reveal for the blocks of each page (not the hero, which animates on load).
const BLOCKS = '.section .card,.section .guide-card,.section .app-card,.section .faq details,.section .changelog>li,.section .notice,.section .spec-list,.section .howto-shot,.section h2,.prose>*,.guide-body>*,.section .two-col>*,.section .bento>*';
if (main && !reduce && 'IntersectionObserver' in window) {
  const els = [...main.querySelectorAll(BLOCKS)].filter((el) => !el.closest('.page-hero,.hx,.reveal,.rv') && !el.classList.contains('reveal') && !el.classList.contains('rv'));
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('v7-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
  for (const el of new Set(els)) {
    // Siblings that appear together come in one after another.
    const sibs = [...el.parentElement.children].filter((x) => els.includes(x));
    el.style.setProperty('--v7d', `${Math.min(sibs.indexOf(el), 6) * 0.06}s`);
    el.classList.add('v7-rv'); io.observe(el);
  }
  // Never leave anything hidden: anything already above the fold shows at once.
  requestAnimationFrame(() => { for (const el of els) if (el.getBoundingClientRect().top < innerHeight) el.classList.add('v7-in'); });
}

// 2. Header firms up once you scroll.
const onScroll = () => document.documentElement.classList.toggle('v7-scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// 3. Cards light up where the pointer is.
if (!reduce && matchMedia('(hover:hover)').matches) {
  document.addEventListener('pointermove', (e) => {
    const c = e.target.closest?.('.card,.guide-card,.bx,.lc,.dc,.pl'); if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

// 4. Reading progress on long reading pages (guides and legal texts).
if (document.querySelector('.prose') && document.body.scrollHeight > innerHeight * 2.2) {
  const bar = document.createElement('div'); bar.className = 'v7-progress'; bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);
  let raf = 0;
  const upd = () => { raf = 0; const max = document.documentElement.scrollHeight - innerHeight; bar.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0); };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true }); upd();
}
