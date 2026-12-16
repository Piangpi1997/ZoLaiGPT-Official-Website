// Fluffy 3D pet in the chat (the same pets as Android: feature/avatar/FluffyPet.kt).
// The pet acts out what you asked: code → laptop, Bible → turns the pages, a picture → paints,
// a question → thinks, sad → cries, happy → jumps. Tap it to change pet or hide it.
// The 3D engine (/app/vendor/zolai-pet.js, three.js inside) loads only when the pet is on.
import { popMenu } from './more.js?v=110';

const KEY = 'zgapp-pet';
const PETS = [['star', '⭐', 'Star'], ['cloud', '☁️', 'Cloud'], ['bean', '🫘', 'Bean'], ['puff', '🔵', 'Puff'], ['zozo', '💜', 'Zozo'], ['pumpum', '🧡', 'Pumpum'], ['lavi', '🐰', 'Lavi'], ['mintu', '🌱', 'Mintu'], ['bubu', '🐻', 'Bubu'], ['sunny', '🌼', 'Sunny'], ['koko', '🐱', 'Koko'], ['rosy', '🌸', 'Rosy'], ['puffy', '☁️', 'Puffy']];
const get = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '"star"'); return v === 'off' || PETS.some((p) => p[0] === v) ? v : 'star'; } catch { return 'star'; } };
const set = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };

let L3 = (en) => en;
let box = null, pet = null, label = null, labelT = 0, loading = null, idleT = 0, backT = 0, mounted = '';

function glOk() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function engine() {
  if (window.ZolaiPet) return Promise.resolve(window.ZolaiPet);
  if (!loading) loading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/app/vendor/zolai-pet.js?v=2'; s.onload = () => ok(window.ZolaiPet); s.onerror = no; document.head.append(s); });
  return loading;
}
function showLabel(text) {
  if (!label || !text) return;
  label.textContent = text; label.classList.add('on');
  clearTimeout(labelT); labelT = setTimeout(() => label.classList.remove('on'), 2600);
}
/** Mounts (or removes) the pet to match the saved choice. */
async function sync() {
  const want = get();
  const wrap = document.querySelector('.composer-wrap');
  if (want === 'off' || !wrap || !glOk()) { drop(); return; }
  if (pet && mounted === want) return;
  drop();
  box = document.createElement('div'); box.className = 'pet'; box.setAttribute('role', 'button');
  box.setAttribute('aria-label', L3('Your pet. Tap to change or hide it.', 'သင့် Pet · နှိပ်ပြီး ပြောင်း/ဖျောက်', 'Na pet'));
  label = document.createElement('div'); label.className = 'pet-label';
  box.append(label); wrap.prepend(box); document.body.classList.add('has-pet');
  let down = null;
  box.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, Date.now()]; });
  box.addEventListener('pointerup', (e) => {
    if (!down) return; const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]); const quick = Date.now() - down[2] < 450; down = null;
    if (moved < 8 && quick) menu();
  });
  try {
    const Z = await engine();
    if (!box || get() !== want) return;
    pet = Z.mount(box, { char: want, quality: innerWidth < 600 ? 'low' : 'mid', fps: 30, start: 'hello', onLabel: (l) => showLabel(l) });
    mounted = want; backT = setTimeout(() => { if (pet && !pet.working) pet.play('idle'); }, 3500);
    awake();
  } catch { drop(); }
}
function drop() {
  try { pet?.destroy(); } catch {}
  pet = null; mounted = ''; box?.remove(); box = null; label = null; document.body.classList.remove('has-pet');
}
function menu() {
  const cur = get();
  popMenu(box, [
    ...PETS.map(([id, e, name]) => ({ label: `${id === cur ? '✓ ' : ''}${e} ${name}`, run: () => { set(id); sync(); } })),
    { label: L3('Hide pet', 'Pet ဖျောက်ထား', 'Pet sel'), run: () => { set('off'); sync(); } },
  ], L3('Fluffy pet', 'Fluffy Pet', 'Fluffy pet'));
}
/** No chatting for a while → the pet gets sleepy; any activity wakes it up. */
function awake() {
  clearTimeout(idleT);
  idleT = setTimeout(() => { if (pet && !pet.working && pet.action === 'idle') pet.play('sleepy'); }, 120000);
}
function settle(ms) { clearTimeout(backT); backT = setTimeout(() => { if (pet && !pet.working) pet.play('idle'); awake(); }, ms); }

/** A message was sent: act it out until the answer is done. */
export function petAsk(text, mode = {}) {
  if (!pet) return;
  clearTimeout(backT); awake();
  let a = mode.image ? 'draw' : mode.research ? 'search' : mode.agent ? 'code' : pet.classify(String(text || ''));
  if (a === 'hello') { pet.play('hello'); settle(3500); return; }
  // Feelings play out by themselves; the rest keep working until the answer arrives.
  if (a === 'sleepy' || a === 'jump' || a === 'sing' || a === 'translate') { pet.play(a); settle(a === 'sleepy' ? 9000 : 7000); return; }
  pet.play(a, { work: true });
}
/** The answer finished (or failed). */
export function petDone(failed) {
  if (!pet) return;
  if (failed) { pet.play('cry', { work: true }); setTimeout(() => pet?.finish(), 3200); settle(6500); return; }
  if (pet.working) { pet.finish(); settle(4000); }
}
/** The user is typing: wake up and listen. */
export function petTyping() {
  if (!pet) return;
  awake();
  if (pet.action === 'sleepy') { pet.play('hello'); settle(2500); }
}
export function initPet(helpers = {}) {
  if (helpers.L3) L3 = helpers.L3;
  addEventListener('zg-pet', sync);
  document.getElementById('input')?.addEventListener('input', petTyping);
  document.addEventListener('visibilitychange', () => { if (!pet) return; document.hidden ? pet.pause() : pet.resume(); });
  const start = () => sync();
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 }); else setTimeout(start, 1200);
}
export const PET_CHOICES = PETS;
export const petChoice = get;
export function setPetChoice(v) { set(v); dispatchEvent(new Event('zg-pet')); }
