// Zolai GPT home v8: aurora canvas, reveals, page search, cursor glow, counters,
// typed greetings, Bible steps, screenshot rail and checksum copy. No third-party code.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
document.documentElement.classList.remove('no-js');

// Reveal on scroll.
const items = document.querySelectorAll('[data-r]');
if (reduce || !('IntersectionObserver' in window)) items.forEach((el) => el.classList.add('in'));
else {
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach((el) => io.observe(el));
}

// Aurora: soft moving light blobs on a canvas. Low resolution, paused when hidden or off screen.
function aurora(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx || !('ResizeObserver' in window) || !('IntersectionObserver' in window)) return;
  const blobs = [
    { c: [139, 92, 255], x: 0.2, y: 0.25, r: 0.55, sx: 0.00011, sy: 0.00007, p: 0 },
    { c: [34, 211, 238], x: 0.8, y: 0.3, r: 0.45, sx: 0.00008, sy: 0.00012, p: 2 },
    { c: [244, 114, 182], x: 0.6, y: 0.85, r: 0.4, sx: 0.0001, sy: 0.00009, p: 4 },
    { c: [59, 130, 246], x: 0.35, y: 0.7, r: 0.5, sx: 0.00007, sy: 0.0001, p: 1 },
  ];
  let w = 0, h = 0, raf = 0, visible = true;
  const size = () => {
    const s = 0.35; // draw small, the browser scales it up smoothly
    w = canvas.width = Math.max(64, Math.round(canvas.clientWidth * s));
    h = canvas.height = Math.max(64, Math.round(canvas.clientHeight * s));
  };
  const draw = (t) => {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of blobs) {
      const x = (b.x + Math.sin(t * b.sx + b.p) * 0.14) * w;
      const y = (b.y + Math.cos(t * b.sy + b.p) * 0.12) * h;
      const r = b.r * Math.max(w, h);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${b.c},0.42)`);
      g.addColorStop(1, `rgba(${b.c},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  };
  const loop = (t) => { draw(t); raf = visible && !document.hidden ? requestAnimationFrame(loop) : 0; };
  const start = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };
  size();
  if (reduce) { draw(0); return; }
  new ResizeObserver(() => { size(); draw(performance.now()); }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(canvas);
  document.addEventListener('visibilitychange', start);
  start();
}
document.querySelectorAll('canvas.x-aurora').forEach(aurora);

// Animate only while the artwork is visible.
const halo = document.querySelector('.halo');
if (halo && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => halo.classList.toggle('rest', !entry.isIntersecting)).observe(halo);
}

// Cursor spotlight on cards.
if (fine) for (const el of document.querySelectorAll('[data-glow]')) {
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

// Magnetic buttons.
if (fine && !reduce) for (const b of document.querySelectorAll('[data-mag]')) {
  b.addEventListener('pointermove', (e) => {
    const r = b.getBoundingClientRect();
    b.style.transform = `translate(${((e.clientX - r.left) / r.width - 0.5) * 8}px,${((e.clientY - r.top) / r.height - 0.5) * 8}px)`;
  });
  b.addEventListener('pointerleave', () => { b.style.transform = ''; });
}

// Count up the numbers once they show.
const nums = document.querySelectorAll('[data-count]');
if (!reduce && 'IntersectionObserver' in window) {
  const fmt = new Intl.NumberFormat('en');
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue; io.unobserve(e.target);
      const el = e.target, end = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now();
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / 1400), v = Math.round(end * (1 - Math.pow(1 - k, 4)));
        el.textContent = fmt.format(v) + suf; if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.6 });
  nums.forEach((n) => io.observe(n));
}

// Each language card types its greeting, waits, and types it again.
for (const q of document.querySelectorAll('.x-lc q[data-say]')) {
  if (reduce) continue;
  const text = q.dataset.say; q.textContent = '';
  const out = document.createElement('span'); const caret = document.createElement('i'); caret.className = 'caret';
  q.append(out, caret);
  const chars = window.Intl?.Segmenter ? [...new Intl.Segmenter(q.lang || 'en', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment) : [...text];
  let i = chars.length, dir = -1, wait = 40;
  let visible = true;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(q);
  }
  out.textContent = text;
  setInterval(() => {
    if (document.hidden || !visible) return;
    if (wait > 0) { wait--; return; }
    i += dir; out.textContent = chars.slice(0, i).join('');
    if (i <= 0) { dir = 1; wait = 6; } else if (i >= chars.length) { dir = -1; wait = 45; }
  }, 70);
}

// Bible: the phone shows the screen for the step in view (or the one tapped).
const steps = [...document.querySelectorAll('.x-steps li')];
const shots = [...document.querySelectorAll('.x-phone--solo img')];
const show = (n) => { steps.forEach((s, i) => s.classList.toggle('on', i === n)); shots.forEach((s, i) => s.classList.toggle('on', i === n)); };
steps.forEach((s, i) => { s.tabIndex = 0; s.addEventListener('click', () => show(i)); s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i); } }); });
if (steps.length && 'IntersectionObserver' in window && matchMedia('(min-width: 1021px)').matches) {
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) show(steps.indexOf(e.target)); }, { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach((s) => io.observe(s));
} else if (steps.length && !reduce) {
  let n = 0; setInterval(() => { n = (n + 1) % steps.length; show(n); }, 3500);
}

// Screenshot rail arrows.
const rail = document.querySelector('.x-rail');
document.querySelectorAll('[data-rail]').forEach((b) => b.addEventListener('click', () => {
  rail?.scrollBy({ left: +b.dataset.rail * Math.min(rail.clientWidth * 0.8, 900), behavior: reduce ? 'auto' : 'smooth' });
}));

// Copy the published SHA-256 (filled in by site.js from /download/android.json).
const copyBtn = document.querySelector('[data-copy-hash]');
copyBtn?.addEventListener('click', async () => {
  const hash = document.querySelector('code[data-latest="sha256"]')?.textContent.trim() || '';
  if (!/^[0-9a-f]{64}$/.test(hash)) return;
  const label = copyBtn.querySelector('span'); const old = label.textContent;
  try { await navigator.clipboard.writeText(hash); label.textContent = '✓'; } catch { label.textContent = hash.slice(0, 12) + '…'; }
  setTimeout(() => { label.textContent = old; }, 1600);
});

// Both dialogs use native focus trapping, Escape and focus restoration.
const finder = document.querySelector('.finder');
const viewer = document.querySelector('.viewer');
const trigger = document.querySelector('.find-trigger');
const input = finder.querySelector('input');
const results = finder.querySelector('.finder-list');
const screens = [...rail.querySelectorAll('figure')];
const picture = viewer.querySelector('img');
let active = 0;
function display(index) {
  active = (index + screens.length) % screens.length;
  const screen = screens[active];
  const source = screen.querySelector('img');
  picture.src = source.src;
  picture.alt = source.alt;
  viewer.querySelector('strong').textContent = screen.querySelector('figcaption').textContent;
  viewer.querySelector('.screen-number').textContent = (active + 1) + ' / ' + screens.length;
}
function navigate(event) {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    display(active + (event.key === 'ArrowLeft' ? -1 : 1));
  }
}
function updateResults() {
  results.replaceChildren();
  const query = input.value.trim().toLowerCase();
  const matches = document.querySelectorAll('main section[id] h2, .x-card h3, .x-fq summary, .x-rail figcaption');
  for (const label of matches) {
    const text = label.textContent.trim();
    if (!text.toLowerCase().includes(query)) continue;
    const target = label.closest('figure, details, article, section[id]');
    const a = document.createElement('a');
    a.href = '#' + (target.id || target.closest('section[id]').id);
    a.textContent = text;
    a.addEventListener('click', event => {
      event.preventDefault();
      finder.close();
      if (target.matches('details')) target.open = true;
      const focus = target.querySelector('button, summary, h3, h2') || target;
      if (!focus.matches('button, summary')) focus.tabIndex = -1;
      focus.focus({preventScroll:true});
      target.scrollIntoView({block:'center', inline:'center'});
    });
    results.append(a);
  }
  if (!results.childElementCount) {
    const empty = document.createElement('p');
    empty.setAttribute('role','status');
    empty.textContent = document.documentElement.lang === 'my' ? 'ရှာမတွေ့ပါ။' : 'No matches';
    results.append(empty);
  }
  results.scrollTop = 0;
}
function openFinder() {
  if (viewer.open || finder.open) return;
  input.value = '';
  input.placeholder = document.documentElement.lang === 'my' ? 'ရှာရန်' : 'Search this page';
  updateResults();
  finder.showModal();
}
if (typeof finder.showModal === 'function') {
  trigger.hidden = false;
  trigger.addEventListener('click',openFinder);
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openFinder();
    }
  });
  input.addEventListener('input',updateResults);
  finder.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    results.querySelector('a')?.click();
  });
  for (const modal of [viewer,finder]) {
    modal.querySelector('[data-close]').addEventListener('click', () => modal.close());
    modal.addEventListener('click', e => {
      if (e.target !== modal) return;
      const b = modal.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) modal.close();
    });
  }
  screens.forEach((figure,i) => {
    const img = figure.querySelector('img');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup','dialog');
    img.before(button);
    button.append(img);
    button.addEventListener('click', () => { display(i); viewer.showModal(); });
  });
  viewer.addEventListener('keydown', navigate);
  viewer.querySelectorAll('[data-step]').forEach(button =>
    button.addEventListener('click', () => display(active + Number(button.dataset.step))));
  let touch;
  picture.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  picture.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(48,Math.abs(dy))) display(active - Math.sign(dx));
    touch = null;
  });
}
