// The share card: a Bible verse or your pet as a picture for Facebook, Messenger or the phone's gallery.
// pet-card.js draws it (the same file as in the Android app); this is the sheet around it: the pose, the paper,
// what the pet says, and Share or Save. Made on this device, no AI credits.
import './pet-card.js?v=134';
import { petEngine, petPicture, petChoice, petLast, petName, petAct } from './pet.js?v=134';
import { bond, levelOf, streakNow } from './bond.js?v=134';
import { wearOf } from './wear.js?v=134';
import { GREET } from './widgets.js?v=134';

let H = {}, L3 = (en) => en;
export function initCard(helpers) { H = helpers; L3 = helpers.L3; }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const LOOKS = [['pet', 'Pet colour', 'Pet အရောင်'], ['white', 'White', 'အဖြူ'], ['dark', 'Dark', 'အမှောင်']];
const keep = { get: () => { try { return localStorage.getItem('zgapp-card-look') || 'pet'; } catch { return 'pet'; } }, set: (v) => { try { localStorage.setItem('zgapp-card-look', v); } catch { /* private mode */ } } };

/** Opens the sheet: with { text, ref, ver } for a verse, without for your pet. */
export function openCard(verse) {
  const Z = window.ZolaiPetCard, pet = petLast(), kind = verse ? 'verse' : 'pet', poses = Z.poses[kind];
  // Someone who put the pet away starts with only the words.
  const first = verse && petChoice() === 'off' ? 'none' : poses[0];
  const s = streakNow().n, [, hi, icon] = GREET.find(([end]) => new Date().getHours() < end);
  const card = { kind, pet, wear: wearOf(pet), act: first, look: keep.get(), text: verse ? verse.text : `${L3(...hi)} ${icon}`, ref: verse?.ref, ver: verse?.ver, name: petName(pet), badge: `Lv ${levelOf(bond().xp)}${s > 1 ? ` · 🔥${s}` : ''}` };
  const w = document.createElement('div'); w.className = verse ? 'petcard of-verse' : 'petcard';
  const poseName = (a) => (a === 'none' ? L3('No pet', 'Pet မပါ', 'No pet') : a === 'bible' ? L3('Bible', 'ကျမ်းစာ', 'Lai Siangtho') : petAct(a));
  w.innerHTML = `<div class="room-top"><h3>${esc(L3('Share card', 'ပုံကတ် မျှဝေမယ်', 'Share card'))}</h3><button type="button" class="icon-btn" data-m="close" aria-label="${esc(L3('Close', 'ပိတ်', 'Close'))}">${X}</button></div>
    <div class="pc-view wait"><canvas role="img" aria-label="${esc(verse ? `${verse.text} ${verse.ref}` : card.name)}"></canvas></div>
    <div class="pc-side">
      ${verse ? '' : `<input class="pc-say" type="text" maxlength="90" enterkeyhint="done" value="${esc(card.text)}" placeholder="${esc(L3('What does it say?', 'Pet က ဘာပြောမလဲ', 'What does it say?'))}" aria-label="${esc(L3('What does it say?', 'Pet က ဘာပြောမလဲ', 'What does it say?'))}">`}
      <div class="pc-looks" role="radiogroup" aria-label="${esc(L3('Paper', 'နောက်ခံ အရောင်', 'Paper'))}">${LOOKS.map(([k, en, my]) => `<button type="button" role="radio" data-look="${k}" aria-checked="${k === card.look}" aria-label="${esc(L3(en, my, en))}" style="--c:${k === 'pet' ? Z.paper[pet][0] : k === 'white' ? '#fff' : '#17131f'}"></button>`).join('')}</div>
      <div class="pc-poses" role="radiogroup" aria-label="${esc(L3('Pose', 'ပုံစံ', 'Pose'))}">${poses.map((a) => `<button type="button" role="radio" data-act="${a}" aria-checked="${a === first}">${esc(poseName(a))}</button>`).join('')}</div>
      <div class="pc-go"></div>
    </div>`;
  const view = w.querySelector('.pc-view'), go = w.querySelector('.pc-go');
  const draw = Z.create({ canvas: w.querySelector('canvas'), engine: petEngine, picture: petPicture });
  // The file is made ahead of the tap: some phones only share right inside it.
  let file = null, turn = 0;
  const show = () => {
    const me = ++turn; file = null;
    return draw.draw({ ...card }).then(async (all) => { if (!all || me !== turn) return; view.classList.remove('wait'); const b = await draw.blob(); if (b && me === turn) file = new File([b], 'zolai-card.jpg', { type: 'image/jpeg' }); });
  };
  const ready = async () => { for (let i = 0; !file && i < 60; i++) await new Promise((ok) => setTimeout(ok, 100)); return file; };
  let can = false; try { can = !!navigator.canShare?.({ files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] }); } catch { /* cannot */ }
  const copy = !can && typeof ClipboardItem === 'function' && !!navigator.clipboard?.write;
  go.innerHTML = `${can ? `<button type="button" class="btn dark" data-m="share">${esc(L3('Share', 'မျှဝေမယ်', 'Share'))}</button>` : ''}<button type="button" class="btn ${can ? 'soft' : 'dark'}" data-m="save">${esc(L3('Save', 'သိမ်းမယ်', 'Khol'))}</button>${copy ? `<button type="button" class="btn soft" data-m="copy">Copy</button>` : ''}`;
  const pick = (b, sel) => w.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  w.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act) { card.act = b.dataset.act; pick(b, '[data-act]'); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); show(); }
    if (b.dataset.look) { card.look = b.dataset.look; keep.set(card.look); pick(b, '[data-look]'); show(); }
    if (b.dataset.m === 'close') H.closeSheet();
    if (b.dataset.m === 'share') { const f = file || await ready(); if (f) navigator.share({ files: [f] }).catch(() => { /* closed */ }); }
    if (b.dataset.m === 'save') { const f = file || await ready(); if (!f) return; const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); H.toast(L3('Picture saved', 'ပုံ သိမ်းပြီးပါပြီ', 'Kikhol zo')); }
    if (b.dataset.m === 'copy') { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise((ok) => { w.querySelector('canvas').toBlob(ok, 'image/png'); }) })]); H.toast(L3('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } catch { /* not allowed */ } }
  };
  const say = w.querySelector('.pc-say'); let t = 0;
  if (say) { say.oninput = () => { card.text = say.value; clearTimeout(t); t = setTimeout(show, 120); }; say.onkeydown = (e) => { if (e.key === 'Enter') say.blur(); }; }
  H.openSheet(w, 'card-sheet'); show(); if (first !== poses[0]) w.querySelector('.pc-poses').scrollLeft = 9999;
  // The 3D pet of the card goes when the sheet closes or shows something else.
  const sheet = document.getElementById('sheet'); let shown = false; setTimeout(() => { shown = true; }, 400);
  const ob = new MutationObserver(() => { if (sheet.contains(w) && (!shown || sheet.classList.contains('open'))) return; ob.disconnect(); turn++; draw.destroy(); });
  ob.observe(sheet, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
}
