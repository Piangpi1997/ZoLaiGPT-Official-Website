// Fluffy 3D pet in the chat (the same pets as Android: feature/avatar/FluffyPet.kt).
// The pet acts out what you asked: code → laptop, Bible → turns the pages, a picture → paints,
// a question → thinks, sad → cries, happy → jumps. Tap it to change pet or hide it.
// The 3D engine (/app/vendor/zolai-pet.js, three.js inside) loads only when the pet is on.
import { popMenu, rowSheet, VOICES } from './more.js?v=122';
import { bond, levelOf, xpFor, streakNow, openBond } from './bond.js?v=122';
// Pet 2.0 mood layer: the same file as Android's assets/pet/pet-mood.js (sets window.ZolaiPetMood).
import './pet-mood.js?v=122';

const KEY = 'zgapp-pet';
const PETS = [['star', '⭐', 'Star'], ['cloud', '☁️', 'Cloud'], ['bean', '🫘', 'Bean'], ['puff', '🔵', 'Puff'], ['zozo', '💜', 'Zozo'], ['pumpum', '🧡', 'Pumpum'], ['lavi', '🐰', 'Lavi'], ['mintu', '🌱', 'Mintu'], ['bubu', '🐻', 'Bubu'], ['sunny', '🌼', 'Sunny'], ['koko', '🐱', 'Koko'], ['rosy', '🌸', 'Rosy'], ['puffy', '☁️', 'Puffy']];
const get = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '"star"'); return v === 'off' || PETS.some((p) => p[0] === v) ? v : 'star'; } catch { return 'star'; } };
const set = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };

let L3 = (en) => en;
let box = null, ring = null, pet = null, mood = null, label = null, loading = null, typeT = 0, mounted = '', onScroll = null;
// Muse-style status under the pet's name: what it is doing right now.
const STATUS = {
  idle: ['is here', 'ဒီမှာ ရှိတယ်', 'hi lai hi'], hello: ['says hi', 'နှုတ်ဆက်နေတယ်', 'na hopih hi'],
  listen: ['is listening', 'နားထောင်နေတယ်', 'ngai lai hi'], talk: ['is answering', 'ဖြေနေတယ်', 'dawng lai hi'],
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
// Pet 2.0 engine (source: pet-engine/ in the Android repo; the same file as Android's assets/pet/zolai-pet2.js).
// It is window.ZolaiPet2, so it can sit next to the first engine that the Characters screen uses.
function engine() {
  if (window.ZolaiPet2) return Promise.resolve(window.ZolaiPet2);
  if (!loading) loading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/app/vendor/zolai-pet2.js?v=1'; s.onload = () => (window.ZolaiPet2 ? ok(window.ZolaiPet2) : no()); s.onerror = no; document.head.append(s); });
  return loading;
}
/** A small icon for what the pet is doing (same as Android's petIcon). */
const ICONS = { hello: '👋', listen: '👂', talk: '💬', think: '💭', code: '💻', bible: '📖', draw: '🎨', write: '✍️', search: '🔎', translate: '🌐', sing: '🎵', sleepy: '💤', cry: '💧', sad: '💧', jump: '✨', happy: '✨', done: '✅' };
function status(action) {
  if (!label) return;
  const t = STATUS[action] || STATUS.idle;
  label.textContent = L3(...t);
  const ico = box?.querySelector('.pet-ico'); if (ico) ico.textContent = ICONS[action] || '';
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
  box = document.createElement('div'); box.className = 'pet';
  // Pet 2.0 card: a gold ring around the pet shows the progress to the next level.
  const xp = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); xp.setAttribute('class', 'pet-xp'); xp.setAttribute('viewBox', '0 0 100 100'); xp.setAttribute('aria-hidden', 'true');
  xp.innerHTML = '<circle class="trk" cx="50" cy="50" r="48"/><circle class="val" cx="50" cy="50" r="48" pathLength="100" stroke-dasharray="0 100"/>';
  ring = document.createElement('div'); ring.className = 'pet-ring'; ring.setAttribute('role', 'button'); ring.tabIndex = 0;
  ring.setAttribute('aria-label', L3('Your pet. Tap to play, long-press to change or hide it.', 'သင့် Pet · နှိပ်ရင် ကစား၊ ဖိထားရင် ပြောင်း/ဖျောက်', 'Na pet'));
  const img = document.createElement('img'); img.src = `/app/pets/${want}.webp`; img.alt = ''; img.className = 'pet-still'; ring.append(img);
  // Frosted glass card: the name with a gold level badge, then what the pet is doing with a small icon.
  const tag = document.createElement('div'); tag.className = 'pet-tag'; tag.setAttribute('role', 'button'); tag.tabIndex = 0;
  const top = document.createElement('div'); top.className = 'pet-top';
  const nm = document.createElement('b'); nm.textContent = petName(want);
  const lv = document.createElement('i'); lv.className = 'pet-lv';
  top.append(nm, lv);
  const line = document.createElement('div'); line.className = 'pet-line';
  const ico = document.createElement('em'); ico.className = 'pet-ico'; ico.setAttribute('aria-hidden', 'true');
  label = document.createElement('span'); label.setAttribute('aria-live', 'polite');
  line.append(ico, label);
  tag.append(top, line);
  const pen = document.createElement('span'); pen.className = 'pet-pen'; pen.setAttribute('role', 'button'); pen.setAttribute('aria-label', L3('Change or hide', 'ပြောင်း/ဖျောက်', 'Khel')); pen.innerHTML = ICON.pen;
  box.append(xp, ring, pen, tag); badge();
  // A zero-height slot just above the chat, below the top bar and the context chips.
  const slot = document.createElement('div'); slot.className = 'pet-slot'; slot.append(box); scroll.before(slot); document.body.classList.add('has-pet');
  // Pet 2.0: while messages are under the pet it shrinks into the top corner (no name card), as on Android.
  onScroll = () => { box?.classList.toggle('pet-compact', scroll.scrollTop > 40 && !!document.getElementById('msgs')?.children.length); setTimeout(aimAtInput, 300); };
  scroll.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  // Tap the pet: it reacts. Long-press it, or tap the pencil or the card: the menu.
  // (A click, not pointerup: on phones the click that follows a tap would otherwise land on the menu's shade and close it.)
  let holdT = 0, held = false;
  ring.addEventListener('pointerdown', () => { held = false; clearTimeout(holdT); holdT = setTimeout(() => { held = true; menu(); }, 550); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => ring.addEventListener(ev, () => clearTimeout(holdT)));
  ring.addEventListener('contextmenu', (e) => e.preventDefault());
  // The pet reacts where it was tapped (-1..1 from the centre of its window).
  ring.addEventListener('click', (e) => {
    e.preventDefault(); if (held) return;
    const b = ring.getBoundingClientRect();
    const x = e.detail && b.width ? (2 * (e.clientX - b.left)) / b.width - 1 : 0, y = e.detail && b.height ? 1 - (2 * (e.clientY - b.top)) / b.height : 0;
    mood ? mood.poke(x, y) : pet?.poke?.(x, y);
  });
  ring.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mood ? mood.poke(0, 0) : pet?.poke?.(0, 0); } else if (e.key === 'ContextMenu') menu(); });
  for (const el of [pen, tag]) {
    el.addEventListener('click', (e) => { e.preventDefault(); menu(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); menu(); } });
  }
  // Pet 2.0: the mood layer decides what the pet feels; the status line follows it.
  const M = window.ZolaiPetMood;
  let store = null; try { store = localStorage; } catch {}
  mood = M ? M.create({ store, onMood: (m, a) => status(a) }) : null;
  mood?.settle(3500);
  mounted = want;
  // Reduced motion: keep the still picture and do not start the 3D pet (same as Android).
  if (M?.reducedMotion()) return;
  try {
    const Z = await engine();
    if (!box || get() !== want) return;
    pet = Z.mount(ring, { char: want, quality: innerWidth < 600 ? 'low' : 'mid', fps: 30, dpr: 2, frame: 'close', bare: true, start: mood?.state.action || 'hello' });
    ring.classList.add('live');
    mood?.attach(pet);
    aimAtInput();
  } catch { drop(); }
}
/** The pet glances at the input box: its direction from the pet, -1..1 each way. */
function aimAtInput() {
  const i = document.getElementById('input')?.getBoundingClientRect(), r = ring?.getBoundingClientRect();
  if (!pet?.setGaze || !i?.width || !r?.width) return;
  const dx = i.left + i.width / 2 - (r.left + r.width / 2), dy = r.top + r.height / 2 - (i.top + i.height / 2);
  const len = Math.hypot(dx, dy) || 1;
  pet.setGaze((dx / len) * 0.9, (dy / len) * 0.9);
}
/** "Lv 3 · 🔥 5" next to the pet's name, and the gold ring: how far to the next level. */
function badge() {
  const el = box?.querySelector('.pet-lv'); if (!el) return;
  const xp = bond().xp, lv = levelOf(xp), s = streakNow().n;
  el.textContent = `Lv ${lv}${s > 1 ? ` · 🔥${s}` : ''}`;
  const pct = lv >= 10 ? 100 : Math.max(0, Math.min(100, ((xp - xpFor(lv)) / (xpFor(lv + 1) - xpFor(lv))) * 100));
  box.querySelector('.pet-xp .val')?.setAttribute('stroke-dasharray', `${pct.toFixed(1)} 100`);
  box.querySelector('.pet-xp')?.setAttribute('aria-label', `Lv ${lv}, ${Math.round(pct)}%`);
}
function drop() {
  try { pet?.destroy(); } catch {}
  if (onScroll) document.getElementById('scroll')?.removeEventListener('scroll', onScroll);
  pet = null; mood = null; clearTimeout(typeT); mounted = ''; onScroll = null; box?.parentElement?.remove(); box = null; ring = null; label = null; document.body.classList.remove('has-pet');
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
const classify = (t) => { try { return pet ? pet.classify(t) : 'think'; } catch { return 'think'; } };
/** A message was sent: act it out until the answer is done. */
export function petAsk(text, mode = {}) { mood?.ask(text, mode, classify); }
/** The answer started to come in: a plain question turns into talking. */
export function petSpeak() { mood?.speak(); }
/** The answer finished (or failed). */
export function petDone(failed) { mood?.done(failed); }
/** The user is typing: the pet listens while there is text in the box (same as Android). */
export function petTyping() {
  clearTimeout(typeT);
  const input = document.getElementById('input');
  if (!mood || !input?.value.trim()) return;
  mood.typing();
  typeT = setTimeout(petTyping, 4000);
}
export function initPet(helpers = {}) {
  if (helpers.L3) L3 = helpers.L3;
  addEventListener('zg-pet', sync);
  addEventListener('resize', () => aimAtInput(), { passive: true });
  addEventListener('zg-bond', badge);
  // A level up (or a finished word practice): a happy jump.
  addEventListener('zg-bond-up', () => { badge(); mood?.cheer(); });
  document.getElementById('input')?.addEventListener('input', petTyping);
  document.addEventListener('visibilitychange', () => { if (!pet) return; document.hidden ? pet.pause() : pet.resume(); });
  const start = () => sync();
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 }); else setTimeout(start, 1200);
}
export const PET_CHOICES = PETS;
export const petChoice = get;
export function setPetChoice(v) { set(v); dispatchEvent(new Event('zg-pet')); }
