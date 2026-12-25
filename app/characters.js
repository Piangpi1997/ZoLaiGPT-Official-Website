// Zolai GPT's companions: the same plush shapes as the chat pet and Android.
// Live, the drawer and the Characters page draw them through mountCharacter.
import { petEngine, petKind, petLook, petPicture } from './pet.js?v=134';
import { wearOf } from './wear.js?v=134';
import { furFilter } from './tints.js?v=134';
export const CHARACTERS = [
  { id: 'koko', name: 'Koko', tag: 'Clever and cosy' },
  { id: 'zozo', name: 'Zozo', tag: 'Curious and kind' },
  { id: 'mintu', name: 'Mintu', tag: 'Calm and fresh' },
  { id: 'sunny', name: 'Sunny', tag: 'Bright ideas' },
  { id: 'rosy', name: 'Rosy', tag: 'Sweet and playful' },
  { id: 'lavi', name: 'Lavi', tag: 'Gentle listener' },
  { id: 'bubu', name: 'Bubu', tag: 'Big and friendly' },
  { id: 'pumpum', name: 'Pumpum', tag: 'Warm and cheerful' },
  { id: 'puffy', name: 'Puffy', tag: 'Soft as a cloud' },
];
/** The character for a saved id. Four pets from before became the closest one. */
export const byId = (id) => (id === 'photo' || id === 'orb' || !id ? null : CHARACTERS.find((c) => c.id === petKind(id)) || null);

const ACTION = { idle: 'idle', listen: 'listen', think: 'think', talk: 'talk', happy: 'happy', sleepy: 'sleep', sad: 'cry' };
const glOk = (() => { let v; return () => v ??= (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })(); })();
function picture(canvas, src) {
  canvas.style.filter = furFilter(src); // the app's own picture in the chosen colour
  const img = new Image(); img.decoding = 'async'; img.src = src;
  img.onload = () => {
    const b = canvas.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, 2), s = Math.max(1, Math.round((b.width || canvas.width) * k));
    canvas.width = canvas.height = s; const g = canvas.getContext('2d'), r = Math.min(s / img.naturalWidth, s / img.naturalHeight), w = img.naturalWidth * r, h = img.naturalHeight * r;
    g.clearRect(0, 0, s, s); g.drawImage(img, (s - w) / 2, s - h, w, h);
  };
}
/**
 * Puts a character where [canvas] is. animate=false: its picture; animate=true: the live 3D pet
 * (a picture that follows its mood where there is no WebGL).
 * Returns { set(expr, level), stop() }. expr: idle|listen|think|talk|happy|sleepy|sad.
 */
export function mountCharacter(canvas, ch, { animate = true, expr = 'idle' } = {}) {
  const st = { expr, run: true, pet: null, box: null };
  if (!animate) picture(canvas, petPicture(ch.id, 'face'));
  const show = () => petLook(ch.id, ACTION[st.expr] || 'idle').then((src) => { if (st.run && !st.pet) picture(canvas, src); });
  if (animate) show();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!animate) return { set() {}, stop() {} };
  if (!glOk() || still) return { set(e) { if (e !== st.expr) { st.expr = e; show(); } }, stop() { st.run = false; } };
  petEngine().then((Z) => {
    if (!st.run || !canvas.isConnected) return;
    // The live pet stands exactly where the canvas is; the canvas keeps the place in the layout.
    const host = canvas.parentElement; if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    st.box = document.createElement('div'); st.box.setAttribute('aria-hidden', 'true');
    st.box.style.cssText = `position:absolute;pointer-events:none;left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;width:${canvas.offsetWidth}px;height:${canvas.offsetHeight}px`;
    host.append(st.box); canvas.style.opacity = 0;
    st.pet = Z.mount(st.box, { char: ch.id, style: 'real', frame: 'full', wear: wearOf(ch.id), onLost: stop });
    st.pet.canvas.style.cssText += ';width:100%;height:100%';
    if (st.expr !== 'happy' && st.expr !== 'idle') st.pet.play(ACTION[st.expr], { secs: 0 });
  }).catch(() => {});
  function stop() { st.run = false; try { st.pet?.destroy(); } catch { /* gone */ } st.pet = null; st.box?.remove(); st.box = null; canvas.style.opacity = ''; }
  return {
    set(e, l = 0) { st.pet?.setLevel(l); if (e !== st.expr) { st.expr = e; st.pet?.play(ACTION[e] || 'idle', { secs: 0 }); } },
    stop,
  };
}
