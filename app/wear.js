// What the pet wears (roadmap P2.6): 18 things of our own design, some of them after Zomi cloth and dress. They are never
// sold: every level brings one, and so do days in a row with the Bible. What is earned stays. Kept on this device; the
// same table and rules as Android's feature/avatar/PetWear.kt (tools/ci/pet-wear.test.js there compares the two).
import { bond, levelOf, xpFor } from './bond.js?v=134';
import { tint } from './tints.js?v=134';

const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Where it is worn (one thing in each place), what brings it (a level, or that many days in a row with the Bible), and its
// name in English, Burmese and, only where the word is known, Zomi (Puanlaisan, Puandum: the cloths; the rest: the Tedim Bible).
export const THINGS = [
  ['scarf', 'neck', 'level', 1, 'Puanlaisan scarf', 'Puanlaisan လည်စည်း', 'Puanlaisan'],
  ['bow', 'head', 'level', 2, 'Bow', 'ဖဲကြိုး'],
  ['specs', 'face', 'level', 3, 'Glasses', 'မျက်မှန်'],
  ['bowtie', 'neck', 'level', 4, 'Bow tie', 'ဖဲကြိုး လည်စည်း'],
  ['hat', 'head', 'level', 5, 'White Zomi hat', 'Zomi ဦးထုပ်ဖြူ', 'Lukhu'],
  ['shades', 'head', 'level', 6, 'Sunglasses', 'နေကာမျက်မှန်'],
  ['beanie', 'head', 'level', 7, 'Warm hat', 'အနွေး ဦးထုပ်'],
  ['phones', 'head', 'level', 8, 'Headphones', 'နားကြပ်'],
  ['grad', 'head', 'level', 9, 'Graduation cap', 'ဘွဲ့ဦးထုပ်'],
  ['crown', 'head', 'level', 10, 'Crown', 'သရဖူ', 'Kumpi lukhu'],
  ['flower', 'head', 'bible', 3, 'Flower', 'ပန်းပွင့်', 'Pak'],
  ['beads', 'neck', 'bible', 5, 'Red beads', 'ပုတီးနီ', 'Khi'],
  ['pendant', 'neck', 'bible', 7, 'Cross', 'လက်ဝါးကပ်တိုင်', 'Singlamteh'],
  ['headband', 'head', 'bible', 10, 'Woven headband', 'ရက်ကန်း ခေါင်းစည်း'],
  ['wreath', 'head', 'bible', 14, 'Flower wreath', 'ပန်းကုံး', 'Pakkual'],
  ['wrap', 'waist', 'bible', 21, 'Puan', 'Puan လုံချည်', 'Puan'],
  ['shawl', 'neck', 'bible', 30, 'Puandum shawl', 'Puandum ခြုံထည်', 'Puandum'],
  ['horn', 'neck', 'bible', 40, 'Horn', 'ဦးချို', 'Ki'],
].map(([id, slot, by, n, en, my, zom]) => ({ id, slot, by, n, en, my, zom: zom || en }));
const PLACES = ['head', 'face', 'neck', 'waist'];
const thing = (id) => THINGS.find((t) => t.id === id);
// What the pet does when it gets something on: it turns round in a cloth, looks cool in sunglasses, and is proud of the rest.
const JOY = { scarf: 'spin', wrap: 'spin', shawl: 'spin', headband: 'spin', wreath: 'spin', shades: 'cool', phones: 'dance', pendant: 'pray', flower: 'love' };

let L3 = (en) => en, toast = () => {};
export function initWear(helpers) { L3 = helpers.L3; toast = helpers.toast; }
export const wearName = (t) => L3(t.en, t.my, t.zom);

const dayNo = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
/** The longest run in a list of days ("2026-12-22"). */
export function longest(days) {
  let best = 0, n = 0, last = NaN;
  for (const k of days.map(dayNo).sort((a, b) => a - b)) { if (k !== last) n = k === last + 1 ? n + 1 : 1; last = k; best = Math.max(best, n); }
  return best;
}
/** Your longest run of days with the Bible so far; a missed day takes nothing away. */
export function bibleBest() {
  const kept = get('zgapp-bible-best', 0), best = Math.max(kept, longest(get('zgapp-bible-days', [])));
  if (best > kept) put('zgapp-bible-best', best);
  return best;
}
const have = (by) => (by === 'level' ? levelOf(bond().xp) : bibleBest());
export const earned = () => { const n = { level: have('level'), bible: have('bible') }; return THINGS.filter((t) => t.n <= n[t.by]); };
/** Earned, but not looked at yet in the pet's room. */
export const unseen = () => { const seen = get('zgapp-wear-seen', []); return earned().filter((t) => !seen.includes(t.id)); };

/** What this pet has on: { head, face, neck, waist }, only the places with something. Each pet has its own. */
function worn(pet) {
  const w = get('zgapp-pet-wear', {})[pet] || {}, ok = earned();
  return Object.fromEntries(PLACES.map((p) => [p, w[p]]).filter(([p, id]) => ok.some((t) => t.id === id && t.slot === p)));
}
/** The same for the pet engine, with the colour of its fur when one is chosen. */
export const wearOf = (pet) => { const c = tint().pet; return c ? { ...worn(pet), color: c } : worn(pet); };
/** Puts it on this pet, or takes it off again. */
function change(pet, t) {
  const w = worn(pet), on = w[t.slot] !== t.id;
  if (on) w[t.slot] = t.id; else delete w[t.slot];
  put('zgapp-pet-wear', { ...get('zgapp-pet-wear', {}), [pet]: w });
  return on;
}

/** The small picture of a thing; a few have the colours of the pet that wears them. */
const OWN = ['bow', 'bowtie', 'beanie', 'phones'];
const picture = (id, own) => { const c = tint(), pet = c.pet ? (id === 'flower' ? 'koko' : c.suit) : own; return `/app/pets/wear/${id}${(pet !== 'koko' && OWN.includes(id)) || (id === 'flower' && pet === 'puffy') ? `-${pet}` : ''}.webp?v=134`; };

/** For the message at a new level: " 🎁 Glasses". */
export const levelGift = (level) => { const t = THINGS.find((x) => x.by === 'level' && x.n === level); return t ? ` 🎁 ${wearName(t)}` : ''; };
/** A new day with the Bible has begun: says so when it brings something. */
export function bibleGift() {
  const before = get('zgapp-bible-best', 0), best = bibleBest(), t = THINGS.filter((x) => x.by === 'bible' && x.n > before && x.n <= best).pop();
  if (!t) return;
  // After the message about the streak.
  setTimeout(() => toast(L3(`🎁 ${t.n} days in a row with the Bible: ${wearName(t)}`, `🎁 ကျမ်းစာ ${t.n} ရက် ဆက်တိုက်! ${wearName(t)} ရပြီ`, `🎁 Lai Siangtho · ni ${t.n}: ${wearName(t)}`)), 2600);
  dispatchEvent(new CustomEvent('zg-bond-up', { detail: 0 }));
}

/**
 * The row in the pet's room. A tap puts a thing on or takes it off; one that is not earned yet is tried on for a moment,
 * and the line under the row says how it comes. show(wear) dresses the pet on the stage, act(name) lets it be happy.
 */
export function wearRow(pet, { show, act }) {
  const box = document.createElement('section'); box.className = 'room-wear';
  const fresh = unseen(), ok = earned(); let trying = 0;
  if (fresh.length) { put('zgapp-wear-seen', ok.map((t) => t.id)); dispatchEvent(new Event('zg-bond')); }
  // First what you have, then what comes next.
  const list = [...ok, ...THINGS.filter((t) => !ok.includes(t)).sort((a, b) => a.n - b.n)];
  const how = (t) => (t.by === 'level' ? `Level ${t.n}` : L3(`📖 ${t.n} days`, `📖 ${t.n} ရက်`, `📖 ni ${t.n}`));
  const rule = L3('Each level brings something new, and so do days in a row with the Bible. Never for money.', 'Level တက်တိုင်းနဲ့ ကျမ်းစာ ရက်ဆက်ဖတ်ရင် အသစ်တွေ ရမယ်။ ပိုက်ဆံ မလိုပါဘူး။', 'Level · 📖 Lai Siangtho');
  box.innerHTML = `<h4>${esc(L3('Things to wear', 'ဝတ်စရာ', 'Puansilh'))}<span>${ok.length} / ${THINGS.length}</span></h4>
    <div class="room-things">${list.map((t) => { const mine = ok.includes(t); return `<button type="button" data-w="${t.id}"${mine ? '' : ' class="far"'}>${fresh.includes(t) ? `<i role="img" aria-label="${esc(L3('New', 'အသစ်', 'New'))}"></i>` : ''}<img alt="" width="68" height="68" loading="lazy"><b>${esc(wearName(t))}</b>${mine ? '' : `<small>${esc(how(t))}</small>`}</button>`; }).join('')}</div>
    <p class="room-tip" aria-live="polite">${esc(rule)}</p>`;
  const tip = box.querySelector('p');
  const mark = () => { const w = Object.values(wearOf(pet)); box.querySelectorAll('[data-w]').forEach((b) => { if (!b.classList.contains('far')) b.setAttribute('aria-pressed', String(w.includes(b.dataset.w))); }); };
  const paint = () => { box.querySelectorAll('[data-w]').forEach((b) => { b.querySelector('img').src = picture(b.dataset.w, pet); }); mark(); };
  const back = () => { if (!trying) return; clearTimeout(trying); trying = 0; box.querySelector('.try')?.classList.remove('try'); tip.textContent = rule; show(wearOf(pet)); };
  box.onclick = (e) => {
    const b = e.target.closest('[data-w]'); if (!b) return; const t = thing(b.dataset.w);
    try { navigator.vibrate?.(8); } catch { /* no */ }
    const again = b.classList.contains('try'); back();
    if (b.classList.contains('far')) {
      if (again) return;
      const xp = bond().xp, n = bibleBest();
      tip.textContent = t.by === 'level'
        ? L3(`${wearName(t)} comes at level ${t.n}: ${xpFor(t.n) - xp} XP to go.`, `${wearName(t)} ကို Level ${t.n} ရောက်ရင် ရမယ်။ XP ${xpFor(t.n) - xp} လိုသေးတယ်။`, `${wearName(t)}: Level ${t.n} (${xp} / ${xpFor(t.n)} XP)`)
        : L3(`${wearName(t)} comes with ${t.n} days in a row with the Bible. Your longest so far: ${n}.`, `${wearName(t)} ကို ကျမ်းစာ ${t.n} ရက် ဆက်တိုက် ဖတ်ရင် ရမယ်။ အခုထိ အများဆုံး ${n} ရက်။`, `${wearName(t)}: 📖 Lai Siangtho ni ${n} / ${t.n}`);
      b.classList.add('try'); show({ ...wearOf(pet), [t.slot]: t.id }); act(JOY[t.id] || 'proud'); trying = setTimeout(back, 6500); return;
    }
    b.querySelector('i')?.remove();
    const on = change(pet, t); mark(); show(wearOf(pet)); if (on) act(JOY[t.id] || 'proud');
  };
  paint();
  return { box, /** Another pet was chosen: its own colours and its own clothes. */ pet(id) { pet = id; back(); paint(); }, /** Another colour: the things that go with it. */ paint() { back(); paint(); show(wearOf(pet)); }, /** The room closes. */ end: back };
}
