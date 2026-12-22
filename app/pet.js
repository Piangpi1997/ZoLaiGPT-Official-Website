// The pet at the top of the chat (engine 3: /app/zolai-pet3.js, round balls of fur with googly eyes).
// It lives on a small stage whose sky follows what it does. It does what you tell it
// ("ခုန်ပြီး ကပြ", "jump 3 times", "laam in": pet-brain.js, on this device, no AI credits),
// acts out what you ask the AI, listens while you type and celebrates when the answer is done.
// Tap it to play; tap its name for the pet room (choose, name, actions, bond, voice, hide).
import { rowSheet, VOICES } from './more.js?v=123';
import { bond, levelOf, xpFor, streakNow, openBond } from './bond.js?v=123';
// The mood layer: the same file as Android's assets/pet/pet-mood.js (sets window.ZolaiPetMood).
import './pet-mood.js?v=123';
// What the words mean for the pet: the same file as Android's (sets window.ZolaiPetBrain).
import './pet-brain.js?v=123';

const KEY = 'zgapp-pet';
const PETS = [['koko', '🧡', 'Koko'], ['zozo', '💜', 'Zozo'], ['mintu', '💚', 'Mintu'], ['sunny', '💛', 'Sunny'], ['rosy', '🩷', 'Rosy'], ['lavi', '🐰', 'Lavi'], ['bubu', '💙', 'Bubu'], ['pumpum', '❤️', 'Pumpum'], ['puffy', '🤍', 'Puffy']];
const KIND = { koko: ['Orange', 'လိမ္မော်ရောင်'], zozo: ['Purple', 'ခရမ်းရောင်'], mintu: ['Mint', 'စိမ်းပြာရောင်'], sunny: ['Yellow', 'အဝါရောင်'], rosy: ['Pink', 'ပန်းရောင်'], lavi: ['Lavender', 'ခရမ်းနုရောင်'], bubu: ['Blue', 'အပြာရောင်'], pumpum: ['Coral', 'သန္တာရောင်'], puffy: ['White', 'အဖြူရောင်'] };
// Four pets from before became the closest one here, so a saved choice still works.
const OLD = { star: 'sunny', cloud: 'puffy', bean: 'rosy', puff: 'lavi' };
export const petKind = (id) => OLD[id] || (PETS.some((p) => p[0] === id) ? id : 'koko');
const raw = () => { try { return JSON.parse(localStorage.getItem(KEY) || '"koko"'); } catch { return 'koko'; } };
const get = () => (raw() === 'off' ? 'off' : petKind(raw()));
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const set = (v) => { put(KEY, v); try { const c = JSON.parse(localStorage.getItem('zgapp-character') || 'null'); if (v !== 'off' && c !== 'photo' && c !== 'orb') put('zgapp-character', v); } catch { /* keep */ } }; // one friend everywhere: home, chat, Live

let L3 = (en) => en, H = {};
let stage = null, box = null, pet = null, mood = null, label = null, loading = null, typeT = 0, sayT = 0, mounted = '', busyOrder = false, job = '', now = 'idle', resizer = null;

// act → [status en, my, zom], [what it says en, my, zom], sky. Zomi is given only where the app or the Tedim Bible has the word.
const A = {
  idle: [['is here', 'ဒီမှာ ရှိတယ်', 'hi lai hi'], 0, 'day'], hello: [['says hi', 'နှုတ်ဆက်နေတယ်', 'na hopih hi'], ['Hi there!', 'မင်္ဂလာပါ!', 'Chibai!'], 'day'],
  listen: [['is listening', 'နားထောင်နေတယ်', 'ngai lai hi'], 0, 'sea'], talk: [['is answering', 'ဖြေနေတယ်', 'dawng lai hi'], 0, 'day'],
  think: [['is thinking', 'စဉ်းစားနေတယ်', 'ngaihsun lai hi'], 0, 'sea'], code: [['is coding', 'Code ရေးနေတယ်', 'code gelh lai hi'], 0, 'code'],
  bible: [['is reading the Bible', 'ကျမ်းစာ ဖတ်နေတယ်', 'Laisiangtho sim lai hi'], 0, 'dawn'], read: [['is reading', 'စာဖတ်နေတယ်', 'sim lai hi'], 0, 'dawn'],
  draw: [['is painting', 'ပုံဆွဲနေတယ်', 'lim suai lai hi'], 0, 'rose'], write: [['is writing', 'စာရေးနေတယ်', 'gelh lai hi'], 0, 'dawn'],
  search: [['is searching', 'ရှာနေတယ်', 'zong lai hi'], 0, 'sea'], translate: [['is translating', 'ဘာသာပြန်နေတယ်', 'teikhia lai hi'], 0, 'sea'],
  sing: [['is singing', 'သီချင်းဆိုနေတယ်', 'la sa lai hi'], ['La la la!', 'လာ… လာ… လား!', 'La la la!'], 'party'],
  sleep: [['is asleep', 'အိပ်နေတယ်', 'ihmu lai hi'], 0, 'night'], yawn: [['is sleepy', 'အိပ်ငိုက်နေတယ်', 'ihmut kuk hi'], 0, 'night'],
  cry: [['is sad', 'ဝမ်းနည်းနေတယ်', 'lungkham hi'], 0, 'rain'], happy: [['is happy', 'ပျော်နေတယ်', 'lungdam hi'], 0, 'rose'],
  jump: [['is jumping', 'ခုန်နေတယ်', 'diang lai hi'], ['Whee!', 'ခုန်ပြီနော်!'], 'day'], dance: [['is dancing', 'ကနေတယ်', 'laam lai hi'], ['Dance with me!', 'အတူ ကကြမယ်!'], 'party'],
  spin: [['is spinning', 'လှည့်နေတယ်'], ['Whoosh!', 'ဝှီး!'], 'party'], run: [['is running', 'ပြေးနေတယ်', 'tai lai hi'], ['So fast!', 'အမြန်ပြေးပြီ!'], 'day'],
  clap: [['is clapping', 'လက်ခုပ်တီးနေတယ်', 'khut beng lai hi'], ['Well done!', 'တော်လိုက်တာ!'], 'party'], highfive: [['high fives you', 'လက်ဝါးရိုက်မယ်'], ['High five!', 'လက်ဝါးရိုက်မယ်!'], 'day'],
  bow: [['is bowing', 'ဦးညွှတ်နေတယ်'], ['Thank you', 'ကျေးဇူးတင်ပါတယ်', 'Lungdam'], 'dawn'], pray: [['is praying', 'ဆုတောင်းနေတယ်', 'thungen lai hi'], ['Let us pray', 'အတူ ဆုတောင်းကြမယ်'], 'dawn'],
  sit: [['is sitting', 'ထိုင်နေတယ်'], ['I am sitting', 'ထိုင်ပြီ'], 'day'], stretch: [['is stretching', 'အကြောဆန့်နေတယ်'], ['That feels good', 'အင်း… ကောင်းလိုက်တာ'], 'dawn'],
  eat: [['is eating', 'မုန့်စားနေတယ်', 'an ne lai hi'], ['Yum!', 'အရမ်း စားကောင်းတယ်!'], 'day'], play: [['is playing', 'ဘောလုံးကစားနေတယ်', 'kimawl lai hi'], ['Catch!', 'ပစ်လိုက်!'], 'day'],
  love: [['loves you', 'ချစ်နေတယ်'], ['Love you!', 'ချစ်တယ်!', 'Kong it hi!'], 'rose'], laugh: [['is laughing', 'ရယ်နေတယ်', 'nui lai hi'], ['Ha ha!', 'ဟားဟား!'], 'rose'],
  pat: [['likes that', 'သဘောကျနေတယ်'], ['More, please!', 'ထပ်ပွတ်ပေးပါ!'], 'rose'], tickle: [['is ticklish', 'ယားနေတယ်'], ['Hee hee!', 'ဟီးဟီး၊ ယားတယ်!'], 'rose'],
  proud: [['is proud', 'ဂုဏ်ယူနေတယ်'], ['Look at me!', 'ကြည့်စမ်း!'], 'party'], shy: [['is shy', 'ရှက်နေတယ်'], ['Oh, stop it…', 'ရှက်တယ်ကွာ…'], 'rose'],
  peek: [['plays peekaboo', 'ပုန်းတမ်းကစားနေတယ်'], ['Peekaboo!', 'တူတူ… ဝါး!'], 'day'], surprised: [['is surprised', 'အံ့ဩနေတယ်'], ['Oh!', 'ဟင်!'], 'heat'],
  angry: [['is angry', 'စိတ်ဆိုးနေတယ်'], ['Hmph!', 'ဟွန်း!'], 'heat'], groom: [['is washing', 'သန့်ရှင်းရေးလုပ်နေတယ်'], 0, 'day'], sniff: [['is sniffing', 'အနံ့ခံနေတယ်'], 0, 'day'],
  wake: [['is waking up', 'အိပ်ရာထနေတယ်'], ['Good morning!', 'နိုးပြီ!'], 'dawn'], complete: [['has finished', 'ပြီးသွားပြီ'], ['All done!', 'ပြီးပါပြီ!'], 'party'],
  cool: [['looks cool', 'မိုက်နေတယ်'], ['Cool!', 'မိုက်တယ်နော်!'], 'heat'], photo: [['is taking a photo', 'ဓာတ်ပုံရိုက်နေတယ်'], ['Say cheese!', 'ပြုံးပေးပါ!'], 'day'],
  nod: [['says yes', 'ခေါင်းညိတ်နေတယ်'], ['Yes!', 'ဟုတ်ကဲ့!'], 'day'], no: [['says no', 'ခေါင်းခါနေတယ်'], ['No no', 'ဟင့်အင်း'], 'day'],
};
// The pet room's buttons. Zomi shows only where the word is known; the rest stay in English there.
const ROOM = [
  [['Work', 'အလုပ်', 'Nasep'], [['code', 'Code', 'Code ရေး'], ['write', 'Write', 'စာရေး', 'Gelh'], ['draw', 'Draw', 'ပုံဆွဲ', 'Lim suai'], ['read', 'Read', 'စာဖတ်', 'Sim'], ['think', 'Think', 'စဉ်းစား', 'Ngaihsun'], ['search', 'Search', 'ရှာဖွေ', 'Zong'], ['photo', 'Photo', 'ဓာတ်ပုံရိုက်'], ['complete', 'All done', 'ပြီးစီး']]],
  [['Moves', 'လှုပ်ရှား', 'Moves'], [['hello', 'Wave', 'လက်ပြ', 'Hopih'], ['jump', 'Jump', 'ခုန်', 'Diang'], ['dance', 'Dance', 'က', 'Laam'], ['highfive', 'High five', 'လက်ဝါးရိုက်'], ['clap', 'Clap', 'လက်ခုပ်တီး', 'Khut beng'], ['spin', 'Spin', 'လှည့်'], ['run', 'Run', 'ပြေး', 'Tai'], ['play', 'Play ball', 'ဘောလုံးကစား', 'Kimawl'], ['stretch', 'Stretch', 'အကြောဆန့်']]],
  [['Feelings', 'ခံစားချက်', 'Feelings'], [['love', 'Love', 'ချစ်ပြ', 'Kong it'], ['happy', 'Happy', 'ပျော်', 'Lungdam'], ['laugh', 'Laugh', 'ရယ်', 'Nui'], ['shy', 'Shy', 'ရှက်'], ['peek', 'Peekaboo', 'ပုန်းတမ်း'], ['proud', 'Proud', 'ဂုဏ်ယူ'], ['cool', 'Cool', 'မိုက်'], ['surprised', 'Surprised', 'အံ့ဩ'], ['cry', 'Cry', 'ငို', 'Kap'], ['angry', 'Angry', 'စိတ်ဆိုး', 'Heh']]],
  [['Every day', 'နေ့စဉ်', 'Every day'], [['eat', 'Eat', 'မုန့်စား', 'An ne'], ['sit', 'Sit', 'ထိုင်'], ['sleep', 'Sleep', 'အိပ်', 'Ihmu'], ['wake', 'Wake up', 'နိုး'], ['yawn', 'Yawn', 'သမ်း'], ['groom', 'Wash', 'သန့်ရှင်းရေး'], ['pray', 'Pray', 'ဆုတောင်း', 'Thungen'], ['bow', 'Bow', 'ဦးညွှတ်'], ['sing', 'Sing', 'သီချင်းဆို', 'La sa']]],
];
export const petName = (id) => { try { const n = JSON.parse(localStorage.getItem('zgapp-pet-name') || '""'); if (n) return n; } catch { /* none */ } return (PETS.find((p) => p[0] === id) || [, , 'Pet'])[2]; };
const names = () => [petName(get()), get()];
const say3 = (t) => (t ? L3(t[0], t[1], t[2] || '') : '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  name: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'), voice: svg('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>'),
  heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  hide: svg('<path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 8.5 4.5 9 6-.3.9-1.2 2.4-2.6 3.7M6.3 7.6C4.4 8.9 3.3 10.8 3 12c.5 1.5 4 6 9 6 1.5 0 2.9-.4 4.1-1"/>'),
  paw: svg('<ellipse cx="12" cy="15.5" rx="4.6" ry="3.8"/><ellipse cx="5.6" cy="10.6" rx="1.7" ry="2.2"/><ellipse cx="18.4" cy="10.6" rx="1.7" ry="2.2"/><ellipse cx="9.4" cy="6.8" rx="1.7" ry="2.3"/><ellipse cx="14.6" cy="6.8" rx="1.7" ry="2.3"/>'),
};
export const PAW = ICON.paw;
// The hills. One drawing; app.css colours it for each sky (body[data-scene]).
const LAND = `<svg class="land" viewBox="0 0 800 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle class="l-sun" cx="610" cy="140" r="52"/>
<g class="l-stars"><circle cx="90" cy="60" r="2.2"/><circle cx="180" cy="120" r="1.6"/><circle cx="260" cy="50" r="2"/><circle cx="340" cy="96" r="1.5"/><circle cx="430" cy="40" r="2.4"/><circle cx="500" cy="110" r="1.6"/><circle cx="700" cy="60" r="2"/><circle cx="745" cy="150" r="1.6"/><circle cx="60" cy="170" r="1.6"/><circle cx="395" cy="160" r="1.8"/></g>
<g class="l-cloud"><path d="M120 150c4-22 34-28 46-10 16-14 44-4 42 16 18 0 22 24 4 26H112c-22-2-18-32 8-32z"/><path d="M640 236c3-15 24-20 33-7 11-10 31-3 30 11 13 0 15 17 3 18h-71c-16-1-13-22 5-22z"/></g>
<path class="l-h1" d="M0 300c60-40 96-92 150-96 44-2 66 46 108 40 52-8 84-96 142-98 60-2 84 78 134 88 44 8 70-40 112-38 62 4 98 72 154 96v228H0z"/><path class="l-h2" d="M0 356c70-20 110-70 176-68 60 2 92 54 150 50 66-4 104-62 172-58 64 4 98 58 154 62 56 4 98-26 148-30v208H0z"/><path class="l-h3" d="M0 408c90-34 150-40 230-22 84 18 120 30 200 22 96-10 160-44 236-34 58 8 92 26 134 30v116H0z"/><path class="l-gr" d="M0 450c130-30 270-34 400-34s270 4 400 34v70H0z"/>
<g class="l-rays"><path d="M610 140L470 520h70zM610 140l-20 380h70zM610 140l90 380h74z"/></g><g class="l-grid"><path d="M0 470h800M0 492h800M80 420L20 520M220 420l-40 100M360 420l-14 100M440 420l14 100M580 420l40 100M720 420l60 100"/></g>
<g class="l-rain"><path d="M80 60l-10 34M170 130l-10 34M260 40l-10 34M340 150l-10 34M430 70l-10 34M520 160l-10 34M610 50l-10 34M700 130l-10 34M120 230l-10 34M300 250l-10 34M480 240l-10 34M660 250l-10 34"/></g></svg>`;

function glOk() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
/** Loads the 3D engine once (also used by characters.js for Live). */
export function petEngine() {
  if (window.ZolaiPet3) return Promise.resolve(window.ZolaiPet3);
  if (!loading) loading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/app/zolai-pet3.js?v=123'; s.onload = () => (window.ZolaiPet3 ? ok(window.ZolaiPet3) : no()); s.onerror = no; document.head.append(s); });
  return loading;
}
// Pictures for phones without WebGL (and with less motion): the closest still for each action.
const STILL = { bible: 'bible', read: 'read', code: 'code', write: 'write', draw: 'draw', think: 'think', search: 'think', complete: 'complete', sleep: 'sleep', yawn: 'sleep', love: 'love', pat: 'love', happy: 'happy', laugh: 'happy', sing: 'sing', talk: 'sing', jump: 'jump', proud: 'jump', run: 'jump', dance: 'dance', spin: 'dance', hello: 'dance', clap: 'dance', highfive: 'dance' };
export const petPicture = (id, act = 'idle') => `/app/pets/real/${petKind(id)}-${act === 'face' ? 'face' : STILL[act] || 'idle'}.webp`;

/** The hills, for a screen of its own (Live). */
export const petLand = () => LAND;

/** The engine told us what the pet is doing now: the words, the sky, the bubble. */
function onAct(a) {
  now = a; const x = A[a] || A.idle;
  if (label) label.textContent = L3(x[0][0], x[0][1], x[0][2] || x[0][0]);
  document.body.dataset.scene = x[2];
  stage?.classList.toggle('busy', a !== 'idle' && a !== 'sleep');
  if (busyOrder) say(say3(x[1]));
  if (a === 'idle' && busyOrder) { busyOrder = false; mood?.settle(50); }
  if (!pet && box) { const i = box.querySelector('img'); if (i) i.src = petPicture(mounted, a); }
}
function say(t) {
  const s = stage?.querySelector('.pet-say'); if (!s) return; clearTimeout(sayT);
  if (!t) { s.classList.remove('on'); return; }
  s.textContent = t; s.classList.add('on'); sayT = setTimeout(() => s.classList.remove('on'), 2600);
}
// Without WebGL the same orders change the picture and the sky.
const pics = { q: [], t: 0, on: false,
  next() { clearTimeout(this.t); const s = this.q.shift(); if (!s) { onAct('idle'); return; } onAct(s.act); if (s.secs !== 0) this.t = setTimeout(() => this.next(), (s.secs || 3.6) * 1000); },
  sequence(l) { this.q = l.slice(); this.on = false; this.next(); }, play(a, o = {}) { this.sequence([{ act: a, secs: a === 'idle' ? 0 : o.secs }]); },
  work(a) { this.q = []; clearTimeout(this.t); this.on = true; onAct(a); }, finish(ok = true) { if (this.on) this.play(ok ? 'complete' : 'cry', { secs: 3.2 }); }, stop() { this.q = []; this.on = false; this.next(); },
  poke(x, y) { const a = y > .18 ? 'pat' : Math.abs(x) > .34 ? 'highfive' : 'tickle'; if (!this.on) this.play(a, { secs: 2.6 }); return a; }, setGaze() {}, setChar() {}, setFrame() {}, setLevel() {}, get working() { return this.on; } };
const P = () => pet || pics;
// The mood layer speaks the first engine's words; this passes them on.
const NAME = { sleepy: 'sleep', done: 'complete', sad: 'cry' };
const forMood = {
  play(a, o) { a = NAME[a] || a; if (a === 'idle' && now === 'sleep') a = 'wake'; if (busyOrder && (a === 'idle' || a === 'sleep')) return; if (o?.work) P().work(job || a); else P().play(a, a === 'idle' || a === 'sleep' ? { secs: 0 } : undefined); },
  finish() { if (now === 'cry') P().stop(); else P().finish(true); }, poke(x, y) { P().poke(x, y); },
};
/** Home (a big stage) or a chat (a low one). */
function room() {
  if (!stage) return;
  const chat = !!document.getElementById('msgs')?.children.length;
  document.body.classList.toggle('in-chat', chat);
}

/** Puts the pet on its stage (or takes the stage away) to match the saved choice. */
async function sync() {
  const want = get();
  if (want === 'off' || !document.getElementById('main')) { drop(); return; }
  if (stage && mounted === want) return;
  if (stage && pet) { mounted = want; pet.setChar(want); P().play('hello'); tag(); return; }
  drop(); mounted = want;
  document.body.classList.add('has-pet'); document.body.dataset.scene = 'day';
  stage = document.createElement('div'); stage.id = 'stage';
  stage.innerHTML = `${LAND}<div class="pet-box" role="button" tabindex="0"><img alt="" src="${petPicture(want)}"></div><div class="pet-say" role="status"></div><button type="button" class="pet-tag"><b></b><i class="pet-lv"></i><span class="pet-line" aria-live="polite"></span></button>`;
  box = stage.querySelector('.pet-box'); label = stage.querySelector('.pet-line');
  document.getElementById('main').prepend(stage); tag(); onAct('hello'); room();
  const msgs = document.getElementById('msgs'); resizer = new MutationObserver(room); if (msgs) resizer.observe(msgs, { childList: true });
  // Tap: the head, the tummy or a paw. Hold: the pet room.
  let holdT = 0, held = false;
  box.addEventListener('pointerdown', () => { held = false; clearTimeout(holdT); holdT = setTimeout(() => { held = true; openPetRoom(); }, 550); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => box.addEventListener(ev, () => clearTimeout(holdT)));
  box.addEventListener('contextmenu', (e) => e.preventDefault());
  const poke = (x, y) => { try { navigator.vibrate?.(8); } catch { /* no */ } busyOrder = true; awake(); P().poke(x, y); };
  box.addEventListener('click', (e) => { if (held) return; const b = box.getBoundingClientRect(), m = Math.min(b.width, b.height) || 1; poke(e.detail ? (2 * (e.clientX - b.left - b.width / 2)) / m : 0, e.detail ? 1 - (2 * (e.clientY - b.top)) / b.height : .5); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(0, .5); } });
  stage.querySelector('.pet-tag').onclick = openPetRoom;
  const M = window.ZolaiPetMood; let store = null; try { store = localStorage; } catch { /* no */ }
  mood = M ? M.create({ store, pet: forMood }) : null; mood?.settle(3500);
  // Less motion: the pictures change, nothing moves.
  if (M?.reducedMotion() || !glOk()) { stage.classList.add('flat'); return; }
  try {
    const Z = await petEngine(); if (!stage || get() !== want) return;
    pet = Z.mount(box, { char: want, style: 'real', frame: 'full', onAction: onAct, onLost() { pet = null; stage?.classList.remove('live'); onAct('idle'); } });
    stage.classList.add('live'); if (job) pet.work(job); aimAtInput();
  } catch { pet = null; stage?.classList.add('flat'); }
}
const awake = () => { try { mood.settle(3200); } catch { /* no */ } };
/** The pet glances at the box you type in. */
function aimAtInput() {
  const i = document.getElementById('input')?.getBoundingClientRect(), r = box?.getBoundingClientRect(); if (!pet || !i?.width || !r?.width) return;
  const dx = i.left + i.width / 2 - (r.left + r.width / 2), dy = r.top + r.height / 2 - (i.top + i.height / 2), len = Math.hypot(dx, dy) || 1;
  pet.setGaze((dx / len) * .9, (dy / len) * .9);
}
/** Name, level and streak. */
function tag() {
  const t = stage?.querySelector('.pet-tag'); if (!t) return;
  const xp = bond().xp, lv = levelOf(xp), s = streakNow().n, pct = lv >= 10 ? 100 : Math.max(0, Math.min(100, ((xp - xpFor(lv)) / (xpFor(lv + 1) - xpFor(lv))) * 100));
  t.querySelector('b').textContent = petName(get());
  const el = t.querySelector('.pet-lv'); el.textContent = `Lv ${lv}${s > 1 ? ` · 🔥${s}` : ''}`; el.style.setProperty('--p', pct.toFixed(1) + '%');
  t.setAttribute('aria-label', L3(`${petName(get())}, level ${lv}. Open the pet room`, `${petName(get())}၊ Level ${lv} · Pet အခန်း ဖွင့်ရန်`, `${petName(get())}, level ${lv}`));
  box.setAttribute('aria-label', L3('Your pet. Tap to play, hold for the pet room.', 'သင့် Pet · နှိပ်ရင် ကစား၊ ဖိထားရင် Pet အခန်း', 'Na pet'));
}
function drop() {
  try { pet?.destroy(); } catch { /* gone */ }
  clearTimeout(typeT); clearTimeout(sayT); clearTimeout(pics.t); resizer?.disconnect(); stage?.remove();
  pet = mood = stage = box = label = resizer = null; mounted = ''; document.body.classList.remove('has-pet', 'in-chat'); delete document.body.dataset.scene;
}

/** The pet room: who, what it does, its name, bond, voice, hide. */
export function openPetRoom() {
  const w = document.createElement('div'); w.className = 'room'; const cur = get();
  const pick = (id) => { set(id); dispatchEvent(new Event('zg-pet')); w.querySelectorAll('.room-who button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.k === id))); w.querySelector('.room-name b').textContent = petName(id); };
  w.innerHTML = `<div class="room-top"><h3>${esc(L3('Your pet', 'သင့် Pet', 'Na pet'))}</h3><button type="button" class="icon-btn" data-m="close" aria-label="${esc(L3('Close', 'ပိတ်', 'Close'))}">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
    <div class="room-who" role="radiogroup">${PETS.map(([id, , n]) => `<button type="button" role="radio" aria-checked="${id === cur}" data-k="${id}"><img src="${petPicture(id, 'face')}" alt="" width="84" height="84"><b>${n}</b><small>${esc(L3(KIND[id][0], KIND[id][1], KIND[id][0]))}</small></button>`).join('')}</div>
    <button type="button" class="room-name">${ICON.name}<span><small>${esc(L3('Name', 'နာမည်', 'Min'))}</small><b>${esc(petName(cur))}</b></span></button>
    <p class="room-tip">${esc(L3('Tell it what to do in the message box too, like "jump 3 times then sleep".', 'စာရေးတဲ့ box မှာလည်း ခိုင်းလို့ရတယ်။ ဥပမာ "၃ ခါ ခုန်ပြီး အိပ်"', '"laam in", "diang in", "la sa in"'))}</p>
    ${ROOM.map(([t, l]) => `<h4>${esc(L3(...t))}</h4><div class="room-acts">${l.map(([a, en, my, zom]) => `<button type="button" data-a="${a}">${esc(L3(en, my, zom || en))}</button>`).join('')}</div>`).join('')}
    <div class="room-more"><button type="button" class="set-row" data-m="bond">${ICON.heart}<span>${esc(L3('Bond & streak', 'ရင်းနှီးမှု နဲ့ Streak', 'Bond & streak'))}</span></button><button type="button" class="set-row" data-m="voice">${ICON.voice}<span>${esc(L3('Change voice', 'အသံ ပြောင်း', 'Aw khel'))}</span></button><button type="button" class="set-row" data-m="hide">${ICON.hide}<span>${esc(cur === 'off' ? L3('Show pet', 'Pet ပြန်ပြ', 'Pet lak') : L3('Hide pet', 'Pet ဖျောက်ထား', 'Pet sel'))}</span></button></div>`;
  w.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k) return pick(b.dataset.k);
    if (b.dataset.a) { try { navigator.vibrate?.(8); } catch { /* no */ } w.querySelectorAll('.room-acts .on').forEach((x) => x.classList.remove('on')); b.classList.add('on'); order([{ act: b.dataset.a }]); return; }
    if (b.classList.contains('room-name')) {
      const v = prompt(L3("Your pet's name", 'Pet နာမည်', 'Na pet min'), petName(get())); if (v === null) return;
      put('zgapp-pet-name', v.trim().slice(0, 24)); b.querySelector('b').textContent = petName(get()); tag(); return;
    }
    if (b.dataset.m === 'close') return H.closeSheet?.();
    if (b.dataset.m === 'bond') { H.closeSheet?.(); setTimeout(() => openBond({ id: get(), name: petName(get()) }), 280); }
    if (b.dataset.m === 'voice') { let v = 'Aoede'; try { v = JSON.parse(localStorage.getItem('zgapp-voice') || '"Aoede"'); } catch { /* default */ } rowSheet(L3('Change voice', 'အသံ ပြောင်း', 'Aw khel'), VOICES.map((x) => ({ label: (x === v ? '✓  ' : '     ') + x, run: () => put('zgapp-voice', x) }))); }
    if (b.dataset.m === 'hide') { H.closeSheet?.(); set(get() === 'off' ? 'koko' : 'off'); dispatchEvent(new Event('zg-pet')); }
  };
  H.openSheet?.(w, 'room-sheet');
  // While the room is open the pet stands on the big stage above it, so you see it do what you tap.
  const sheet = document.getElementById('sheet'); if (!sheet) return;
  document.body.classList.add('room-open');
  const ob = new MutationObserver(() => { if (sheet.classList.contains('open') && sheet.contains(w)) return; if (sheet.contains(w) && !shown) return; document.body.classList.remove('room-open'); ob.disconnect(); });
  let shown = false; setTimeout(() => { shown = true; }, 400);
  ob.observe(sheet, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
}
function order(steps) { busyOrder = true; job = ''; P().sequence(steps); }
/** "Jump and dance": when the text is only an order for the pet, it does it and the AI is not asked. */
export function petOrder(text) {
  if (!stage || !text || text.length > 120) return false;
  const r = window.ZolaiPetBrain?.read(text, names()); if (!r?.command || !r.sure) return false;
  try { navigator.vibrate?.(12); } catch { /* no */ }
  if (r.steps.length) order(r.steps); else { busyOrder = false; P().stop(); say(L3('Okay, I stopped', 'အိုကေ၊ ရပ်လိုက်ပြီ', '')); }
  return true;
}
/** A message was sent: act it out until the answer is done. */
export function petAsk(text, mode = {}) {
  if (!mood) return; busyOrder = false; say('');
  const r = window.ZolaiPetBrain?.read(text, names()) || { work: true, steps: [{ act: 'think' }] };
  const act = mode.image ? 'draw' : mode.research ? 'search' : mode.agent ? 'code' : r.work ? r.steps[0]?.act || 'think' : r.steps[0]?.act || 'think';
  // Feelings ("I am sad") show first, then the pet thinks about the answer.
  job = r.work || mode.image || mode.research || mode.agent ? act : 'think';
  if (['translate', 'sing'].includes(job)) mood.memory.note(job);
  mood.ask(text, mode, () => (['code', 'bible', 'draw', 'write', 'search'].includes(job) ? job : 'think'));
  if (!r.work && act !== job) { P().play(act, { secs: 2.4 }); setTimeout(() => { if (mood?.state.working && job) P().work(job); }, 2400); }
}
/** The answer started to come in: a plain question turns into talking. */
export function petSpeak() { if (job === 'think') job = 'talk'; mood?.speak(); }
/** The answer finished (or failed). */
export function petDone(failed) { job = ''; mood?.done(failed); }
/** The user is typing: the pet listens while there is text in the box (same as Android). */
export function petTyping() {
  clearTimeout(typeT); const input = document.getElementById('input'); if (!mood || busyOrder || !input?.value.trim()) return;
  mood.typing(); typeT = setTimeout(petTyping, 4000);
}
export function initPet(helpers = {}) {
  H = helpers; if (helpers.L3) L3 = helpers.L3;
  addEventListener('zg-pet', sync); addEventListener('zg-pet-lang', () => { tag(); onAct(now); });
  addEventListener('resize', aimAtInput, { passive: true });
  addEventListener('zg-bond', tag);
  addEventListener('zg-bond-up', () => { tag(); mood?.cheer(); });
  document.getElementById('input')?.addEventListener('input', petTyping);
  document.addEventListener('visibilitychange', () => { if (pet) document.hidden ? pet.pause() : pet.resume(); });
  sync();
}
export const PET_CHOICES = PETS;
export const petChoice = get;
export function setPetChoice(v) { set(v); dispatchEvent(new Event('zg-pet')); }
