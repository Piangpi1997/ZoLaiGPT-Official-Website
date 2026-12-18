// Zolai GPT's own companions — the same fuzzy 3D-style characters as the
// Android app (feature/avatar/Characters.kt), drawn in code on a canvas.
export const CHARACTERS = [
  { id: 'zozo', name: 'Zozo', light: '#d9c8ff', base: '#8e6cf5', deep: '#4b2bb8', ears: 'horns', tag: 'Curious and kind' },
  { id: 'pumpum', name: 'Pumpum', light: '#ffe0c2', base: '#ffa25c', deep: '#d3602a', ears: 'round', tag: 'Warm and cheerful' },
  { id: 'lavi', name: 'Lavi', light: '#f2e6ff', base: '#c6a4f2', deep: '#8a62c9', ears: 'bunny', sy: 0.96, tag: 'Gentle listener' },
  { id: 'mintu', name: 'Mintu', light: '#ddfbea', base: '#6fd6a0', deep: '#2e9a66', ears: 'sprout', tag: 'Calm and fresh' },
  { id: 'bubu', name: 'Bubu', light: '#d9eeff', base: '#6db6f2', deep: '#2f72be', ears: 'round', sx: 1.06, sy: 0.94, tag: 'Big friendly bear' },
  { id: 'sunny', name: 'Sunny', light: '#fff6c9', base: '#ffd34d', deep: '#e0a21b', ears: 'antenna', tag: 'Bright ideas' },
  { id: 'koko', name: 'Koko', light: '#f0d9c6', base: '#b07a55', deep: '#6e4429', ears: 'cat', tag: 'Clever and cosy' },
  { id: 'rosy', name: 'Rosy', light: '#ffe3ec', base: '#ff97b7', deep: '#d25586', ears: 'none', sx: 1.04, cheek: '#ff5f8f', tag: 'Sweet and playful' },
  { id: 'puffy', name: 'Puffy', light: '#ffffff', base: '#dce3f0', deep: '#98a6c0', ears: 'puffs', sx: 1.08, sy: 0.92, tag: 'Soft as a cloud' },
  { id: 'star', name: 'Star', light: '#fff1b0', base: '#ffd02e', deep: '#d9a400', ears: 'none', tag: 'Bright and cheerful' },
  { id: 'cloud', name: 'Cloud', light: '#e3f1fc', base: '#8cc3ec', deep: '#4f8fc4', ears: 'none', tag: 'Soft and dreamy' },
  { id: 'bean', name: 'Bean', light: '#ffdce2', base: '#ff7a8c', deep: '#d94a60', ears: 'none', tag: 'Shy and sweet' },
  { id: 'puff', name: 'Puff', light: '#dce0ff', base: '#6f7dff', deep: '#3f4bd0', ears: 'none', tag: 'Fluffy and loyal' },
];
export const byId = (id) => CHARACTERS.find((c) => c.id === id) || null;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
const mixA = (a, b, t, al) => { const x = hex(a), y = hex(b); return `rgba(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')},${al})`; };

// Fixed fur per character (seeded), so it doesn't flicker.
const furCache = {};
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function furOf(id) {
  if (furCache[id]) return furCache[id];
  let h = 7; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = rng(h);
  const edge = []; const n = 340;
  for (let i = 0; i < n; i++) edge.push([(i + r()) / n * Math.PI * 2, 0.04 + r() * 0.06, r()]);
  const inner = [];
  for (let j = 0; j < 150; j++) inner.push([r() * Math.PI * 2, 0.25 + r() * 0.62, (r() - 0.5) * 0.9, r()]);
  return (furCache[id] = { edge, inner });
}

function line(g, col, x1, y1, x2, y2, w) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
function oval(g, fill, cx, cy, rx, ry) { g.fillStyle = fill; g.beginPath(); g.ellipse(cx, cy, Math.max(rx, 0.1), Math.max(ry, 0.1), 0, 0, Math.PI * 2); g.fill(); }
function radial(g, stops, x, y, r) { const gr = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); return gr; }

function fuzzBall(g, cx, cy, rx, ry, ch, w, n = 48) {
  oval(g, radial(g, [ch.light, ch.base, ch.deep], cx - rx * 0.3, cy - ry * 0.4, Math.max(rx, ry) * 1.8), cx, cy, rx, ry);
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n + 0.13 * Math.sin(i * 2.3);
    const len = 0.12 + 0.08 * ((i * 7) % 5) / 5;
    const lit = Math.min(1, Math.max(0, (-Math.cos(a) * 0.6 - Math.sin(a) * 0.8) * 0.5 + 0.5));
    line(g, mix(ch.deep, ch.light, lit), cx + Math.cos(a) * rx * 0.85, cy + Math.sin(a) * ry * 0.85, cx + Math.cos(a) * rx * (1 + len), cy + Math.sin(a) * ry * (1 + len), w * 0.009);
  }
}

function ears(g, ch, cx, cy, rx, ry, t, w, front) {
  const sway = 4 * Math.sin(t * 1.2);
  const S = [-1, 1];
  if (front !== (ch.ears === 'horns' || ch.ears === 'sprout')) return;
  switch (ch.ears) {
    case 'round': S.forEach((s) => fuzzBall(g, cx + s * rx * 0.68, cy - ry * 0.8, rx * 0.3, rx * 0.3, ch, w)); break;
    case 'bunny': S.forEach((s) => {
      const px = cx + s * rx * 0.36, py = cy - ry * 1.12;
      g.save(); g.translate(px, py + ry * 0.4); g.rotate((s * 14 + sway * s) * Math.PI / 180); g.translate(-px, -(py + ry * 0.4));
      fuzzBall(g, px, py, rx * 0.17, ry * 0.46, ch, w, 56);
      oval(g, 'rgba(255,194,218,.8)', px, py, rx * 0.07, ry * 0.3);
      g.restore();
    }); break;
    case 'cat': S.forEach((s) => {
      const bx = cx + s * rx * 0.52, by = cy - ry * 0.72;
      g.beginPath(); g.moveTo(bx - rx * 0.3, by + ry * 0.12); g.lineTo(bx + s * rx * 0.12, by - ry * 0.68); g.lineTo(bx + rx * 0.3, by + ry * 0.12); g.closePath();
      const lg = g.createLinearGradient(bx, by - ry * 0.5, bx, by + ry * 0.1); lg.addColorStop(0, ch.light); lg.addColorStop(1, ch.deep);
      g.fillStyle = lg; g.fill(); g.strokeStyle = ch.deep; g.lineWidth = w * 0.014; g.lineJoin = 'round'; g.stroke();
    }); break;
    case 'sprout': {
      const tx = cx, ty = cy - ry * 1.3;
      line(g, '#3e9b4f', cx, cy - ry * 0.88, tx, ty, w * 0.02);
      S.forEach((s) => {
        g.save(); g.translate(tx, ty); g.rotate(s * (35 + sway) * Math.PI / 180);
        const lg = g.createLinearGradient(0, 0, s * rx * 0.34, 0); lg.addColorStop(0, '#b8f27c'); lg.addColorStop(1, '#3e9b4f');
        oval(g, lg, s * rx * 0.2, 0, rx * 0.2, rx * 0.1); g.restore();
      }); break;
    }
    case 'antenna': S.forEach((s) => {
      const tx = cx + s * rx * 0.38 + sway * w * 0.002, ty = cy - ry * 1.22;
      line(g, ch.deep, cx + s * rx * 0.25, cy - ry * 0.8, tx, ty, w * 0.014);
      fuzzBall(g, tx, ty, rx * 0.11, rx * 0.11, ch, w, 28);
    }); break;
    case 'horns': S.forEach((s) => {
      const bx = cx + s * rx * 0.42, by = cy - ry * 0.86;
      g.beginPath(); g.moveTo(bx - rx * 0.13, by + ry * 0.08);
      g.quadraticCurveTo(bx + s * rx * 0.02, by - ry * 0.28, bx + s * rx * 0.16, by - ry * 0.5);
      g.quadraticCurveTo(bx + s * rx * 0.16, by - ry * 0.16, bx + rx * 0.13, by + ry * 0.08); g.closePath();
      const lg = g.createLinearGradient(bx, by - ry * 0.4, bx, by + ry * 0.1); lg.addColorStop(0, '#fff4d6'); lg.addColorStop(1, '#f2c66d');
      g.fillStyle = lg; g.fill();
    }); break;
    case 'puffs': [-1, 0, 1].forEach((k) => fuzzBall(g, cx + k * rx * 0.5, cy - ry * (k === 0 ? 0.98 : 0.8), rx * 0.34, rx * 0.3, ch, w, 52)); break;
  }
}

function arc(g, col, x, y, ww, hh, start, sweep, lw) {
  g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath();
  g.ellipse(x + ww / 2, y + hh / 2, ww / 2, hh / 2, 0, start * Math.PI / 180, (start + sweep) * Math.PI / 180); g.stroke();
}

function face(g, ch, cx, cy, rx, ry, t, voice, expr) {
  const ink = '#231a2e'; const eyeY = cy - ry * 0.06; const dx = rx * 0.3; const er = rx * 0.145;
  const blink = ((t + 1.5) % 3.7) < 0.13;
  const look = expr === 'think' ? [-rx * 0.04, -rx * 0.05] : expr === 'listen' ? [0, -rx * 0.015] : expr === 'sad' ? [0, rx * 0.03] : [Math.sin(t * 0.6) * rx * 0.02, 0];
  for (const s of [-1, 1]) {
    const ex = cx + s * dx;
    if (expr === 'sleepy' || (blink && expr !== 'happy')) arc(g, ink, ex - er, eyeY - er * 0.6, er * 2, er * 1.2, 20, 140, rx * 0.05);
    else if (expr === 'happy') arc(g, ink, ex - er, eyeY - er * 0.5, er * 2, er * 1.4, 200, 140, rx * 0.05);
    else {
      oval(g, '#fff', ex, eyeY, er, er);
      const px = ex + look[0], py = eyeY + look[1];
      oval(g, ink, px, py, er * 0.66, er * 0.66);
      oval(g, '#fff', px - er * 0.22, py - er * 0.26, er * 0.22, er * 0.22);
      if (expr === 'sad') line(g, ink, ex - s * er * 1.1, eyeY - er * 1.5, ex + s * er * 0.6, eyeY - er * 1.85, rx * 0.04);
    }
  }
  const cheek = ch.cheek || '#ff8fa3';
  for (const s of [-1, 1]) { g.globalAlpha = expr === 'happy' ? 0.6 : 0.42; oval(g, cheek, cx + s * rx * 0.5, cy + ry * 0.14, rx * 0.12, rx * 0.06); g.globalAlpha = 1; }
  const my = cy + ry * 0.22;
  if (expr === 'talk') {
    const h = rx * (0.05 + 0.17 * voice), mw = rx * (0.2 + 0.05 * voice);
    oval(g, '#3a1f2b', cx, my, mw / 2, h / 2);
    if (h > rx * 0.08) oval(g, '#ff7a93', cx, my + h * 0.21, mw * 0.3, h * 0.21);
  } else if (expr === 'think') oval(g, ink, cx + rx * 0.08, my, rx * 0.035, rx * 0.035);
  else if (expr === 'sleepy') line(g, ink, cx - rx * 0.06, my, cx + rx * 0.06, my, rx * 0.04);
  else if (expr === 'sad') arc(g, ink, cx - rx * 0.1, my, rx * 0.2, rx * 0.12, 200, 140, rx * 0.045);
  else { const wd = expr === 'happy' ? 0.26 : 0.18; arc(g, ink, cx - rx * wd / 2, my - rx * 0.07, rx * wd, rx * 0.12, 20, 140, rx * 0.045); }
}

/** Draws [ch] filling the canvas context's W×H. expr: idle|listen|think|talk|happy|sleepy|sad. */
export function drawCharacter(g, W, H, ch, t = 0, level = 0, expr = 'idle') {
  g.clearRect(0, 0, W, H);
  const w = Math.min(W, H); const voice = Math.max(0, Math.min(1, level));
  const bob = Math.sin(t * 1.4) * w * 0.014;
  const r = w * 0.30 * (1 + 0.02 * Math.sin(t * 1.6) + 0.05 * voice);
  const rx = r * (ch.sx || 1), ry = r * (ch.sy || 1);
  const cx = W / 2, cy = H / 2 + w * 0.05 + bob;
  const floorY = H / 2 + w * 0.41;
  g.save(); g.translate(cx, floorY); g.scale(1, (w * 0.035) / (rx * 1.1));
  g.fillStyle = radial(g, ['rgba(0,0,0,.2)', 'rgba(0,0,0,0)'], 0, 0, rx * 1.1); g.beginPath(); g.arc(0, 0, rx * 1.1, 0, Math.PI * 2); g.fill(); g.restore();
  ears(g, ch, cx, cy, rx, ry, t, w, false);
  oval(g, radial(g, [ch.light, ch.base, ch.deep], cx - rx * 0.35, cy - ry * 0.45, Math.max(rx, ry) * 1.75), cx, cy, rx, ry);
  const fur = furOf(ch.id); const sw = w * 0.011;
  for (let i = 0; i < fur.edge.length; i++) {
    const [a0, len, shade] = fur.edge[i];
    const a = a0 + 0.025 * Math.sin(t * 2.1 + i * 0.7);
    const ca = Math.cos(a), sa = Math.sin(a);
    const lit = (-ca * 0.6 - sa * 0.8) * 0.5 + 0.5;
    line(g, mix(ch.deep, ch.light, Math.max(0, Math.min(1, lit * 0.8 + shade * 0.3))), cx + ca * rx * 0.9, cy + sa * ry * 0.9, cx + ca * rx * (1 + len), cy + sa * ry * (1 + len), sw * 0.85);
  }
  for (const [a, f, d, sh] of fur.inner) {
    const px = cx + Math.cos(a) * rx * f, py = cy + Math.sin(a) * ry * f;
    const lit = (-Math.cos(a) * 0.6 - Math.sin(a) * 0.8) * f * 0.5 + 0.5;
    const l = w * 0.024;
    line(g, mixA(ch.deep, ch.light, Math.max(0, Math.min(1, lit + sh * 0.2)), 0.5), px, py, px + Math.cos(a + d) * l, py + Math.sin(a + d) * l, sw * 0.8);
  }
  const shx = cx - rx * 0.3, shy = cy - ry * 0.5;
  g.fillStyle = radial(g, ['rgba(255,255,255,.32)', 'rgba(255,255,255,0)'], shx, shy, rx * 0.7); g.beginPath(); g.arc(shx, shy, rx * 0.7, 0, Math.PI * 2); g.fill();
  ears(g, ch, cx, cy, rx, ry, t, w, true);
  face(g, ch, cx, cy, rx, ry, t, voice, expr);
}

/**
 * Puts a character in [canvas]: the fluffy 3D pet (the same 3D pets as the chat and Android).
 * animate=false draws its rendered picture; animate=true runs the live 3D pet and copies it into
 * the canvas. Returns { set(expr, level), stop() }. (drawCharacter above stays as the 2D fallback.)
 */
const ACTION = { idle: 'idle', listen: 'listen', think: 'think', talk: 'talk', happy: 'happy', sleepy: 'sleepy', sad: 'sad' };
let engineP = null;
function petEngine() {
  if (window.ZolaiPet) return Promise.resolve(window.ZolaiPet);
  if (!engineP) engineP = new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/app/vendor/zolai-pet.js?v=122'; s.onload = () => ok(window.ZolaiPet); s.onerror = no; document.head.append(s); });
  return engineP;
}
const glOk = (() => { let v; return () => v ??= (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })(); })();
function picture(canvas, ch) {
  const img = new Image(); img.decoding = 'async'; img.src = `/app/pets/${ch.id}.webp`;
  img.onload = () => {
    const b = canvas.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const s = Math.max(1, Math.round((b.width || canvas.width) * dpr)); canvas.width = s; canvas.height = s;
    const g = canvas.getContext('2d'); g.clearRect(0, 0, s, s); const pad = s * 0.1; g.drawImage(img, pad, pad, s - pad * 2, s - pad * 2);
  };
}
export function mountCharacter(canvas, ch, { animate = true, expr = 'idle' } = {}) {
  const st = { expr, level: 0, run: true, pet: null, box: null };
  picture(canvas, ch);
  if (!animate || !glOk()) return { set() {}, stop() { st.run = false; } };
  petEngine().then((Z) => {
    if (!st.run || !canvas.isConnected) return;
    const b = canvas.getBoundingClientRect(); const size = Math.max(120, Math.round(b.width || 300));
    st.box = Object.assign(document.createElement('div'), { ariaHidden: 'true' });
    st.box.style.cssText = `position:fixed;left:-10000px;top:0;width:${size}px;height:${size}px;pointer-events:none`;
    document.body.append(st.box);
    st.pet = Z.mount(st.box, { visibilityTarget: canvas, char: ch.id, frame: 'close', bare: true, quality: 'mid', fps: 30, start: expr === 'happy' ? 'hello' : ACTION[expr] || 'idle' });
    if (expr === 'happy') setTimeout(() => { if (st.pet && st.expr === 'happy') st.pet.play('happy'); }, 2800);
    const src = st.pet.canvas;
    const copy = () => {
      if (!st.run || !canvas.isConnected) { stop(); return; }
      if (canvas.width !== src.width || canvas.height !== src.height) { canvas.width = src.width; canvas.height = src.height; }
      if (!st.box.classList.contains('live')) { requestAnimationFrame(copy); return; }
      const g = canvas.getContext('2d'); g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(src, 0, 0);
      requestAnimationFrame(copy);
    };
    requestAnimationFrame(copy);
  }).catch(() => {});
  function stop() { st.run = false; try { st.pet?.destroy(); } catch {} st.pet = null; st.box?.remove(); st.box = null; }
  return {
    set(e, l = 0) {
      st.level = l; st.pet?.setLevel(l);
      if (e !== st.expr) { st.expr = e; st.pet?.play(ACTION[e] || 'idle'); }
    },
    stop,
  };
}
