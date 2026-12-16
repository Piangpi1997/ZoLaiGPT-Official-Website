// Fluffy 3D pet in the chat (the same pets as Android: feature/avatar/FluffyPet.kt).
// The pet acts out what you asked: code → laptop, Bible → turns the pages, a picture → paints,
// a question → thinks, sad → cries, happy → jumps. Tap it to change pet or hide it.
// The 3D engine (/app/vendor/zolai-pet.js, three.js inside) loads only when the pet is on.
import { popMenu, rowSheet, VOICES } from './more.js?v=119';
import { bond, levelOf, streakNow, openBond } from './bond.js?v=119';

const KEY = 'zgapp-pet';
const PETS = [['star', '⭐', 'Star'], ['cloud', '☁️', 'Cloud'], ['bean', '🫘', 'Bean'], ['puff', '🔵', 'Puff'], ['zozo', '💜', 'Zozo'], ['pumpum', '🧡', 'Pumpum'], ['lavi', '🐰', 'Lavi'], ['mintu', '🌱', 'Mintu'], ['bubu', '🐻', 'Bubu'], ['sunny', '🌼', 'Sunny'], ['koko', '🐱', 'Koko'], ['rosy', '🌸', 'Rosy'], ['puffy', '☁️', 'Puffy']];
const get = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '"star"'); return v === 'off' || PETS.some((p) => p[0] === v) ? v : 'star'; } catch { return 'star'; } };
const set = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };

let L3 = (en) => en;
let box = null, ring = null, pet = null, label = null, loading = null, idleT = 0, backT = 0, mounted = '';
// Muse-style status under the pet's name: what it is doing right now.
const STATUS = {
  idle: ['is here', 'ဒီမှာ ရှိတယ်', 'hi lai hi'], hello: ['says hi', 'နှုတ်ဆက်နေတယ်', 'na hopih hi'],
  think: ['is thinking', 'စဉ်းစားနေတယ်', 'ngaihsun lai hi'], code: ['is coding', 'Code ရေးနေတယ်', 'code gelh lai hi'],
  bible: ['is reading the Bible', 'ကျမ်းစာ ဖတ်နေတယ်', 'Laisiangtho sim lai hi'], draw: ['is painting', 'ပုံဆွဲနေတယ်', 'lim suai lai hi'],
  write: ['is writing', 'စာရေးနေတယ်', 'gelh lai hi'], search: ['is searching', 'ရှာနေတယ်', 'zong lai hi'],
  translate: ['is translating', 'ဘာသာပြန်နေတယ်', 'teikhia lai hi'], sing: ['is singing', 'သီချင်းဆိုနေတယ်', 'la sa lai hi'],
  sleepy: ['is sleepy', 'အိပ်ငိုက်နေတယ်', 'ihmut kuk hi'], cry: ['is sad', 'ဝမ်းနည်းနေတယ်', 'lungkham hi'],
  jump: ['is happy', 'ပျော်နေတယ်', 'lungdam hi'], happy: ['is happy', 'ပျော်နေတယ်', 'lungdam hi'], done: ['is done', 'ပြီးပါပြီ', 'zo hi'],
};
const petName = (id) => { try { const n = JSON.parse(localStorage.getItem('zgapp-pet-name') || '""'); if (n) return n; } catch {} return (PETS.find((p) => p[0] === id) || [, , 'Pet'])[2]; };
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  avatar: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5c1.3-2.2 3.2-3.3 5.5-3.3s4.2 1.1 5.5 3.3"/>'),
  name: '<b class="pet-aa">Aa</b>',
  voice: svg('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>'),
  all: svg('<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>'),
  hide: svg('<path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 8.5 4.5 9 6-.3.9-1.2 2.4-2.6 3.7M6.3 7.6C4.4 8.9 3.3 10.8 3 12c.5 1.5 4 6 9 6 1.5 0 2.9-.4 4.1-1"/>'),
  pen: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
};

function glOk() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function engine() {
  if (window.ZolaiPet) return Promise.resolve(window.ZolaiPet);
  if (!loading) loading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/app/vendor/zolai-pet.js?v=2'; s.onload = () => ok(window.ZolaiPet); s.onerror = no; document.head.append(s); });
  return loading;
}
function status(action) {
  if (!label) return;
  const t = STATUS[action] || STATUS.idle;
  label.textContent = L3(...t);
  box?.classList.toggle('busy', !['idle', 'sleepy', 'done'].includes(action));
}
/** Mounts (or removes) the pet to match the saved choice. */
async function sync() {
  const want = get();
  const scroll = document.getElementById('scroll');
  if (want === 'off' || !scroll || !glOk()) { drop(); return; }
  if (pet && mounted === want) return;
  drop();
  // Muse style: a round window at the top centre with the pet inside, and its name and status below.
  box = document.createElement('div'); box.className = 'pet'; box.setAttribute('role', 'button');
  box.setAttribute('aria-label', L3('Your pet. Tap to change or hide it.', 'သင့် Pet · နှိပ်ပြီး ပြောင်း/ဖျောက်', 'Na pet'));
  ring = document.createElement('div'); ring.className = 'pet-ring';
  const img = document.createElement('img'); img.src = `/app/pets/${want}.webp`; img.alt = ''; img.className = 'pet-still'; ring.append(img);
  const tag = document.createElement('div'); tag.className = 'pet-tag';
  const nm = document.createElement('b'); nm.textContent = petName(want);
  label = document.createElement('span'); label.setAttribute('aria-live', 'polite');
  const pen = document.createElement('span'); pen.className = 'pet-pen'; pen.innerHTML = ICON.pen;
  const lv = document.createElement('i'); lv.className = 'pet-lv';
  tag.append(nm, lv, label); box.append(ring, pen, tag); badge();
  // A zero-height slot just above the chat, below the top bar and the context chips.
  const slot = document.createElement('div'); slot.className = 'pet-slot'; slot.append(box); scroll.before(slot); document.body.classList.add('has-pet');
  status('hello');
  // A click (not pointerup): on phones the click that follows a tap would otherwise land on the menu's shade and close it.
  box.addEventListener('click', (e) => { e.preventDefault(); menu(); });
  try {
    const Z = await engine();
    if (!box || get() !== want) return;
    pet = Z.mount(ring, { char: want, quality: innerWidth < 600 ? 'low' : 'mid', fps: 30, frame: 'close', bare: true, start: 'hello', onLabel: (l, a) => status(a) });
    ring.classList.add('live');
    mounted = want; backT = setTimeout(() => { if (pet && !pet.working) { pet.play('idle'); status('idle'); } }, 3500);
    awake();
  } catch { drop(); }
}
/** "Lv 3 · 🔥 5" next to the pet's name. */
function badge() {
  const el = box?.querySelector('.pet-lv'); if (!el) return;
  const s = streakNow().n; el.textContent = `Lv ${levelOf(bond().xp)}${s > 1 ? ` · 🔥${s}` : ''}`;
}
function drop() {
  try { pet?.destroy(); } catch {}
  pet = null; mounted = ''; box?.parentElement?.remove(); box = null; ring = null; label = null; document.body.classList.remove('has-pet');
}
// Muse-style menu: change avatar, edit name, change voice.
function menu() {
  const cur = get();
  popMenu(box, [
    { icon: ICON.heart, label: L3('Bond & streak', 'ရင်းနှီးမှု နဲ့ Streak', 'Bond & streak'), run: () => openBond({ id: cur, name: petName(cur) }) },
    { icon: ICON.avatar, label: L3('Change avatar', 'Avatar ပြောင်း', 'Avatar khel'), run: () => rowSheet(L3('Change avatar', 'Avatar ပြောင်း', 'Avatar khel'),
      PETS.map(([id, e, name]) => ({ label: `${id === cur ? '✓ ' : '   '}${e} ${name}`, run: () => { set(id); sync(); } }))) },
    { icon: ICON.name, label: L3('Edit name', 'နာမည် ပြင်', 'Min khel'), run: () => {
      const v = prompt(L3('Your pet\'s name', 'Pet နာမည်', 'Na pet min'), petName(cur));
      if (v === null) return;
      try { localStorage.setItem('zgapp-pet-name', JSON.stringify(v.trim().slice(0, 24))); } catch {}
      const b = box?.querySelector('.pet-tag b'); if (b) b.textContent = petName(cur);
    } },
    { icon: ICON.voice, label: L3('Change voice', 'အသံ ပြောင်း', 'Aw khel'), run: () => {
      let now = 'Aoede'; try { now = JSON.parse(localStorage.getItem('zgapp-voice') || '"Aoede"'); } catch {}
      rowSheet(L3('Change voice', 'အသံ ပြောင်း', 'Aw khel'), VOICES.map((x) => ({ label: (x === now ? '✓  ' : '     ') + x, run: () => { try { localStorage.setItem('zgapp-voice', JSON.stringify(x)); } catch {} } })));
    } },
    { icon: ICON.all, label: L3('All characters', 'Character အားလုံး', 'Character khempeuh'), run: () => dispatchEvent(new Event('zg-characters')) },
    { icon: ICON.hide, label: L3('Hide pet', 'Pet ဖျောက်ထား', 'Pet sel'), run: () => { set('off'); sync(); } },
  ]);
  // Centred under the pet, as in Muse.
  const m = document.getElementById('pop'), r = ring?.getBoundingClientRect();
  if (m && r) { m.style.left = `${Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.left + r.width / 2 - m.offsetWidth / 2))}px`; m.style.right = 'auto'; }
}
/** No chatting for a while → the pet gets sleepy; any activity wakes it up. */
function awake() {
  clearTimeout(idleT);
  idleT = setTimeout(() => { if (pet && !pet.working && pet.action === 'idle') pet.play('sleepy'); }, 120000);
}
function settle(ms) { clearTimeout(backT); backT = setTimeout(() => { if (pet && !pet.working) { pet.play('idle'); status('idle'); } awake(); }, ms); }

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
  if (pet.working) { pet.finish(); status('done'); settle(4000); }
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
  addEventListener('zg-bond', badge);
  // A level up (or a finished word practice): a happy jump.
  addEventListener('zg-bond-up', () => { badge(); if (pet && !pet.working) { pet.play('jump'); settle(5000); } });
  document.getElementById('input')?.addEventListener('input', petTyping);
  document.addEventListener('visibilitychange', () => { if (!pet) return; document.hidden ? pet.pause() : pet.resume(); });
  const start = () => sync();
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 }); else setTimeout(start, 1200);
}
export const PET_CHOICES = PETS;
export const petChoice = get;
export function setPetChoice(v) { set(v); dispatchEvent(new Event('zg-pet')); }
