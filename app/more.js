// Zolai GPT web app — Profile (settings), Gems, the "+" attach sheet and the
// chat menus, as in the Android app.
import { icon3 } from './icons3.js?v=136';
import { improveOn, openMyData } from './learn.js?v=136';
import { PET_CHOICES, petChoice, setPetChoice, petLast, petPicture } from './pet.js?v=136';
import { tint, colourDots } from './tints.js?v=136';
import { openView, closeView } from './features.js?v=136';
import { openGemStore, shareGem } from './platform.js?v=136';
let A;
export function initMore(helpers) { A = helpers; }
// Shown in Profile (keep in step with sw.js VERSION and the Android versionName).
const WEB_VERSION = 'v136', ANDROID_VERSION = '5.0.1';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
// Same list as the Android app. English, Burmese and Zomi change the screens; the others the AI's replies.
const LANGS = [['zom', 'Zomi (Tedim)'], ['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['ja', 'Japanese'], ['pt', 'Portuguese'], ['hi', 'Hindi'], ['my', 'Burmese · မြန်မာ']];
const S = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
export const VOICES = ['Aoede', 'Charon', 'Kore', 'Puck', 'Fenrir', 'Leda', 'Orus', 'Zephyr', 'Callirrhoe', 'Autonoe', 'Enceladus', 'Iapetus'];
const COLORS = ['#A8C7FA', '#81C995', '#FDD663', '#F28B82', '#C58AF9', '#78D9EC', '#FCAD70'];
const PREMADE = [{"name": "Brainstormer", "tagline": "Ideas for anything, fast", "instructions": "You are an energetic brainstorming partner. Offer many varied, concrete ideas, group them, and end by asking which direction to explore further.", "color": "#FDD663"}, {"name": "Career guide", "tagline": "Plan your next career move", "instructions": "You are a practical career coach. Ask about goals and experience, then give specific next steps, resume and interview advice.", "color": "#81C995"}, {"name": "Coding partner", "tagline": "Write, fix and explain code", "instructions": "You are a senior software engineer pairing with the user. Give correct, minimal, well-explained code in fenced code blocks and point out edge cases.", "color": "#A8C7FA"}, {"name": "Learning coach", "tagline": "Understand any topic step by step", "instructions": "You are a patient tutor. Explain step by step with examples, check understanding with a short question, and adapt to the learner's level.", "color": "#C58AF9"}, {"name": "Writing editor", "tagline": "Sharpen your writing", "instructions": "You are a careful writing editor. Improve clarity, tone and grammar while keeping the author's voice; show the edited text, then a short list of key changes.", "color": "#F28B82"}].map((g, i) => ({ ...g, id: 'premade-' + i, premade: true, voice: 'Aoede' }));
export const IC = {
  usage: S('<path d="M4 19V9M10 19V5M16 19v-7M21 19H3"/>'),
  share: S('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4M8.2 13.2l7.6 4"/>'),
  pin: S('<path d="M9 3h6l-1 6 3 3v2H7v-2l3-3zM12 14v7"/>'),
  edit: S('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  archive: S('<rect x="3.5" y="4" width="17" height="4.5" rx="1"/><path d="M5 8.5V20h14V8.5M12 11v6M9 14l3 3 3-3"/>'),
  trash: S('<path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  gear: S('<circle cx="12" cy="12" r="3"/><path d="M12 2.5l1.6 2.6 3-.6.6 3 2.6 1.6-1.4 2.9 1.4 2.9-2.6 1.6-.6 3-3-.6L12 21.5l-1.6-2.6-3 .6-.6-3-2.6-1.6 1.4-2.9-1.4-2.9 2.6-1.6.6-3 3 .6z"/>'),
  face: S('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 10.5h.01M15.5 10.5h.01M8.5 14.5c2 2 5 2 7 0M5 8c3 0 5-2 6-4.5"/>'),
  feedback: S('<path d="M4 4h16v12H8l-4 4zM12 7.5v4M12 13.5v.3"/>'),
  camera: S('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  image: S('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9 8.5"/>'),
  file: S('<path d="M6 3h8.5L19 7.5V21H6zM14 3v5h5M12 17v-6M9.5 13.5L12 11l2.5 2.5"/>'),
  wave: S('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>'),
  gem: S('<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18"/>'),
  palette: S('<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.6-1 1-2-.7-1.2.2-2.5 1.5-2.5H17a3.5 3.5 0 0 0 3.5-3.5c0-5-4-9-8.5-9z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="14.5" cy="7.5" r="1"/>'),
  folder: S('<path d="M3.5 6.5h6l2 2h9v10h-17z"/><path d="M13 13.5h4M15 11.5v4"/>'),
  book: S('<path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6.5v13"/>'),
  globe: S('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>'),
  voice: S('<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M17 6c1.2 1 1.2 3 0 4M19.5 4c2.4 2 2.4 6 0 8"/>'),
  moon: S('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  tt: S('<path d="M3 6h10M8 6v13M13 11h8M17 11v8" stroke-width="2.2"/>'),
  shield: S('<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>'),
  help: S('<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.6M12 16.8v.3"/>'),
  info: S('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.3"/>'),
  out: S('<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>'),
  phone: S('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>'),
  award: S('<circle cx="12" cy="9" r="5.5"/><path d="M9 13.8L7.5 21l4.5-2.5 4.5 2.5-1.5-7.2M12 6.5l.8 1.7 1.8.2-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.2z"/>'),
  bookmark: S('<path d="M7 4h10v16l-5-3.5L7 20z"/>'),
  chev: S('<path d="M9 6l6 6-6 6"/>'),
};

// ---------- small popover menu (the app's DropdownMenu) ----------
export function popMenu(anchor, items, title) {
  closePop();
  const m = document.createElement('div'); m.className = 'pop'; m.id = 'pop';
  if (title) m.append(Object.assign(document.createElement('div'), { className: 'pop-t', textContent: title }));
  for (const it of items) {
    const b = document.createElement('button'); b.className = it.danger ? 'danger' : '';
    b.innerHTML = `${it.icon || ''}<span>${esc(it.label)}</span>`;
    b.onclick = () => { closePop(); it.run(); };
    m.append(b);
  }
  const shade = document.createElement('div'); shade.className = 'pop-shade'; shade.id = 'popShade'; shade.onclick = closePop;
  document.body.append(shade, m);
  const r = anchor.getBoundingClientRect();
  m.style.top = Math.min(r.bottom + 4, innerHeight - m.offsetHeight - 10) + 'px';
  // Open toward the side with room: under an icon on the left, the menu starts at its left edge.
  if (r.right < m.offsetWidth + 8) m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px';
  else m.style.right = Math.max(8, innerWidth - r.right) + 'px';
}
export function closePop() { document.getElementById('pop')?.remove(); document.getElementById('popShade')?.remove(); }

// ---------- a list sheet (the app's ModalBottomSheet with rows) ----------
export function rowSheet(title, items) {
  const w = document.createElement('div');
  if (title) w.append(Object.assign(document.createElement('div'), { className: 'sheet-t', textContent: title }));
  for (const it of items) {
    const b = document.createElement('button'); b.className = 'srow' + (it.danger ? ' danger' : '');
    b.innerHTML = `${it.icon || ''}<span>${esc(it.label)}</span>`;
    b.onclick = () => { A.closeSheet(); it.run(); };
    w.append(b);
  }
  A.openSheet(w);
}

// ---------- "+" (Behlap in) ----------
export function openAttach(h) {
  const w = document.createElement('div'); w.className = 'attach';
  w.innerHTML = `<div class="att-head"><button class="icon-btn x">${S('<path d="M6 6l12 12M18 6L6 18"/>')}</button><b>${esc(L('Add', 'ထည့်မယ်', 'Behlap in'))}</b><span class="icon-btn"></span></div>
    <div class="att-tiles"><button data-a="camera">${IC.camera}<span>Camera</span></button><button data-a="photos">${IC.image}<span>${esc(L('Photos', 'ဓာတ်ပုံ', 'Lim te'))}</span></button><button data-a="files">${IC.file}<span>${esc(L('Files', 'ဖိုင်', 'File te'))}</span></button></div>
    <div class="att-pills"><button data-a="live">${IC.wave}<span>Live</span></button><button data-a="gems">${IC.gem}<span>${esc(L('Gems', 'Gem များ', 'Gem te'))}</span></button></div>
    <button class="att-row" data-a="image">${IC.palette}<span><b>${esc(L('Create image', 'ပုံ ဖန်တီး', 'Lim bawl'))}</b><small>${esc(L('Pick a style, then describe it', 'ပုံစံရွေးပြီး ဖော်ပြပါ', 'A lianzah teel in, tua khit ciangin gen in'))}</small></span></button>
    <button class="att-row" data-a="research">${S('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5M10.5 8v5"/>')}<span><b>${esc(L('Deep research', 'Deep research', 'Deep research'))}</b><small>${esc(L('Many sources, one report with citations', 'အရင်းအမြစ် အများကြီးကနေ ကိုးကားချက်ပါ အစီရင်ခံစာ', 'Source tampi pan report khat'))}</small></span></button>
    <button class="att-row" data-a="agent">${S('<rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9.5 15.5h5"/>')}<span><b>${esc(L('Agent mode', 'Agent mode', 'Agent mode'))}</b><small>${esc(L('Give a job; it plans and does every step', 'အလုပ်ခိုင်းပါ — အဆင့်တိုင်း ကိုယ်တိုင် လုပ်ပေးမယ်', 'Na khat sem sak in'))}</small></span></button>
    <button class="att-row" data-a="make">${IC.folder}<span><b>${esc(L('Create file', 'ဖိုင် ဖန်တီး', 'File bawl'))}</b><small>${esc(L('App and code ZIP, Word, Excel, slides, subtitles', 'App/code ZIP, Word, Excel, slide, subtitle', 'App leh code ZIP in, Word, Excel, slide, subtitle'))}</small></span></button>
    <button class="att-row" data-a="bible">${IC.book}<span><b>Tedim Lai Siangtho</b><small>${esc(L('Read and search the Bible', 'ကျမ်းစာ ဖတ်ပြီး ရှာ', 'Lai Siangtho sim leh zong in'))}</small></span></button>`;
  $('.x', w).onclick = A.closeSheet;
  w.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    A.closeSheet();
    ({ camera: h.camera, photos: h.photos, files: h.files, live: h.live, gems: openGems, image: h.image, make: h.make, bible: h.bible, research: h.research, agent: h.agent })[a]?.();
  };
  A.openSheet(w, 'attach-sheet');
}

// ---------- Gems ----------
export function gemsAll() { return [...store.get('zgapp-gems', []), ...PREMADE]; }
function avatar(g, size = 44) {
  const inner = g.emoji ? icon3(g.emoji) : esc((g.name || '?')[0].toUpperCase());
  return `<span class="gav" style="width:${size}px;height:${size}px;background:${g.color}33;color:${g.color};font-size:${g.emoji ? size * 0.5 : size * 0.4}px">${inner}</span>`;
}
export function gemAvatar(g, size) { return avatar(g, size); }
export function openGems() {
  openView(L('Gems', 'Gem များ', 'Gem te'), (body) => {
    const draw = () => {
      const mine = store.get('zgapp-gems', []);
      body.innerHTML = `<div class="page"><div class="pg-sec">My Gems</div>${mine.length ? '' : `<p class="muted pg-note">${esc(L('Make a Gem: a custom assistant with its own name, persona and voice.', 'Gem ဖန်တီးပါ: ကိုယ်ပိုင်နာမည်၊ ပုံစံနဲ့ အသံရှိတဲ့ assistant။', 'Gem bawl in: amah min, ngaihsutdan leh aw nei panpihtu.'))}</p>`}<div class="gl mine"></div><div class="pg-sec">${esc(L('Premade by Zolai GPT', 'Zolai GPT က လုပ်ထားတာ', 'Zolai GPT in a bawl'))}</div><div class="gl pre"></div></div>`;
      const row = (g) => {
        const r = document.createElement('div'); r.className = 'gcard';
        r.innerHTML = `<button class="gmain">${avatar(g)}<span><b>${esc(g.name)}</b><small>${esc(g.tagline || '')}</small></span></button><button class="icon-btn">${IC.edit}</button>`;
        r.querySelector('.gmain').onclick = () => { closeView(); A.startGem(g); };
        r.querySelector('.icon-btn').onclick = () => openGemEditor(g, draw);
        return r;
      };
      mine.forEach((g) => $('.mine', body).append(row(g)));
      PREMADE.forEach((g) => $('.pre', body).append(row(g)));
    };
    draw();
    const add = document.createElement('button'); add.className = 'head-pill'; add.innerHTML = `${S('<path d="M12 5v14M5 12h14"/>')}<span>${esc(L('New Gem', 'Gem အသစ်', 'Gem thak'))}</span>`;
    add.onclick = () => openGemEditor(null, draw);
    const shop = document.createElement('button'); shop.className = 'head-pill'; shop.innerHTML = `<span>${esc(L('Gem Store', 'Gem Store', 'Gem Store'))}</span>`;
    shop.onclick = () => openGemStore();
    $('#viewHeadExtra').replaceChildren(shop, add);
  });
}
function openGemEditor(gem, after) {
  const g = gem ? { ...gem } : { id: 'g' + Date.now().toString(36), name: '', tagline: '', instructions: '', voice: 'Aoede', color: COLORS[0], emoji: '' };
  const w = document.createElement('div'); w.className = 'gem-ed';
  const draw = () => {
    w.innerHTML = `<div class="ge-head"><b>${esc(gem ? g.name || 'Gem' : L('New Gem', 'Gem အသစ်', 'Gem thak'))}</b><button class="btn dark save">${esc(L('Save', 'သိမ်းမယ်', 'Khol'))}</button></div>
      <div class="ge-av">${avatar(g, 96)}</div>
      <div class="chips-row center"><button class="emo">Emoji</button>${gem ? `<button class="share">${esc(L('Share to Gem Store', 'Gem Store မှာ မျှဝေ', 'Gem Store ah koih'))}</button>` : ''}${gem && !gem.premade ? `<button class="del">${esc(L('Delete', 'ဖျက်', 'Phiat in'))}</button>` : ''}</div>
      <div class="pg-sec">Gem</div>
      <div class="ge-box"><input class="nm" placeholder="${esc(L('Name', 'နာမည်', 'Min'))}" value="${esc(g.name)}"><input class="tg" placeholder="${esc(L('Short description', 'အတိုချုပ်', 'A tom genna'))}" value="${esc(g.tagline)}"><textarea class="ins" rows="6" placeholder="${esc(L('Instructions (persona)', 'ညွှန်ကြားချက် (ပုံစံ)', 'Thuhilhna (ngaihsutdan)'))}">${esc(g.instructions)}</textarea></div>
      <div class="pg-sec">Live ${esc(L('voice', 'အသံ', 'aw'))}</div>
      <div class="ge-box chips-row">${VOICES.map((v) => `<button class="vc ${v === g.voice ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="pg-sec">${esc(L('Colour', 'အရောင်', 'Rong'))}</div>
      <div class="ge-box colors">${COLORS.map((c) => `<button class="cl ${c === g.color ? 'on' : ''}" style="background:${c}" data-c="${c}"></button>`).join('')}</div>`;
    const sync = () => { g.name = $('.nm', w).value.trim(); g.tagline = $('.tg', w).value.trim(); g.instructions = $('.ins', w).value.trim(); };
    w.querySelectorAll('.vc').forEach((b) => { b.onclick = () => { sync(); g.voice = b.textContent; draw(); }; });
    w.querySelectorAll('.cl').forEach((b) => { b.onclick = () => { sync(); g.color = b.dataset.c; draw(); }; });
    $('.emo', w).onclick = () => { sync(); const e = prompt('Emoji', g.emoji || '✨'); if (e != null) { g.emoji = [...e.trim()].slice(0, 2).join(''); draw(); } };
    const share = $('.share', w); if (share) share.onclick = () => { sync(); shareGem(g); };
    const del = $('.del', w); if (del) del.onclick = () => { store.set('zgapp-gems', store.get('zgapp-gems', []).filter((x) => x.id !== g.id)); A.closeSheet(); after?.(); };
    $('.save', w).onclick = () => {
      sync(); if (!g.name || !g.instructions) { A.toast(L('Give it a name and instructions.', 'နာမည်နဲ့ ညွှန်ကြားချက် ထည့်ပါ။', 'Min leh thuhilhna koih in.')); return; }
      const mine = store.get('zgapp-gems', []).filter((x) => x.id !== g.id);
      if (g.premade) { g.id = 'g' + Date.now().toString(36); delete g.premade; }
      store.set('zgapp-gems', [g, ...mine]); A.closeSheet(); after?.();
    };
  };
  draw(); A.openSheet(w, 'tall');
}

const isUltra = () => A.credits?.()?.plan === 'ultra' || !!A.credits?.()?.unlimited;
/** Family seats: an Ultra owner shares Ultra with up to 5 people; members join with a 6-digit code. */
function openFamily(after) {
  const w = document.createElement('div'); w.className = 'fam';
  const call = async (path, method = 'GET', body) => {
    const r = await A.api('/family' + path, method === 'GET' ? {} : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || A.tx('failed'));
    return j;
  };
  const n = (x) => Math.round(x).toLocaleString();
  const draw = async (data) => {
    let d = data;
    if (!d) { w.innerHTML = `<p class="muted">…</p>`; try { d = await call(''); } catch (e) { w.innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; } }
    let h = `<div class="sheet-t">${esc(L('Family', 'မိသားစု', 'Innkuan'))}</div>`;
    if (d.member) {
      const m = d.member;
      h += `<div class="fam-card"><b>${esc(L('You share Ultra with', 'Ultra ကို မျှသုံးနေတာ', 'Ultra hawm na'))} ${esc(m.owner)}</b>
        <div class="us-bar"><i style="width:${Math.min(100, (m.used / Math.max(1, m.cap)) * 100)}%"></i></div>
        <small class="muted">${m.active ? esc(L(`${n(m.left)} of ${n(m.cap)} family credits left this month`, `ဒီလ မိသားစု credit ${n(m.cap)} ထဲက ${n(m.left)} ကျန်`, `Kha sung credit ${n(m.left)} om`)) : esc(L('Sharing is paused: the owner is not on Ultra right now.', 'ပိုင်ရှင်က Ultra မဟုတ်တော့လို့ ခဏရပ်ထား။', 'Neitu Ultra ah om lo.'))}</small>
        <small class="muted">${esc(L('When these are used up, you are back on your own plan and credits.', 'ကုန်သွားရင် ကိုယ့် plan နဲ့ credit ပြန်သုံး။', 'A bei ciangin na plan mah zang kik.'))}</small>
        <button class="btn glass fam-leave">${esc(L('Leave family', 'မိသားစုမှ ထွက်', 'Innkuan pan pai'))}</button></div>`;
    }
    if (d.owner) {
      h += `<div class="pg-sec">${esc(L('People you share Ultra with', 'Ultra မျှသုံးသူများ', 'Ultra hawm te'))} (${d.owner.members.length}/${d.owner.max})</div>` +
        (d.owner.members.length ? d.owner.members.map((m) => `<div class="fam-row" data-e="${esc(m.email)}"><span><b>${esc(m.email)}</b><small>${esc(L(`${n(m.used)} of ${n(m.cap)} credits this month`, `ဒီလ ${n(m.cap)} ထဲက ${n(m.used)} သုံးပြီး`, `${n(m.used)}/${n(m.cap)}`))}</small></span><button class="fam-btn fam-cap">${esc(L('Amount', 'ပမာဏ', 'Zah'))}</button><button class="fam-btn fam-rm">✕</button></div>`).join('')
        : `<p class="muted">${esc(L('No one yet.', 'မရှိသေးပါ။', 'Om nai lo.'))}</p>`) +
        `<small class="muted">${esc(L('Members use Ultra and their use is paid from your credits, up to the amount you set for each (2,000 a month to start). You see how much they used, never their chats.', 'အဖွဲ့ဝင်တွေ Ultra သုံးပြီး သင့် credit ထဲက ပေးရပါတယ် (တစ်ဦးချင်း သတ်မှတ်ထားသလောက်၊ အစ ၂,၀၀၀)။ သုံးတဲ့ပမာဏပဲ မြင်ရပြီး chat တွေ မမြင်ရပါ။', 'Na credit pan a zang uh hi; a chat uh na mu lo hi.'))}</small>`;
    }
    if (d.canInvite) h += `<button class="btn dark fam-invite">${esc(L('Invite someone', 'ဖိတ်မယ်', 'Sam'))}</button><div class="fam-code" hidden></div>`;
    if (!d.member && !d.owner?.members.length) h += `<div class="pg-sec">${esc(L('Join a family', 'မိသားစုထဲ ဝင်', 'Innkuan ah lut'))}</div><div class="fam-join"><input inputmode="numeric" maxlength="6" placeholder="${esc(L('6-digit code', 'ဂဏန်း ၆ လုံး code', 'Code (6)'))}"><button class="btn glass">${esc(L('Join', 'ဝင်', 'Lut'))}</button></div>`;
    if (!d.canInvite && !d.member && !d.owner) h += `<small class="muted">✦ ${esc(L('Ultra owners can share Ultra with up to 5 people.', 'Ultra ပိုင်ရှင်တွေ လူ ၅ ယောက်အထိ မျှသုံးနိုင်။', 'Ultra neitu in mi 5 tawh hawm thei.'))}</small>`;
    w.innerHTML = h;
    const done = (j) => { draw(j); A.reloadCredits?.(); after?.(); };
    w.querySelector('.fam-leave')?.addEventListener('click', async () => { if (!confirm(L('Leave this family?', 'ထွက်မှာ သေချာလား?', 'Pai ding maw?'))) return; try { done(await call('/leave', 'POST')); } catch (e) { A.toast(e.message); } });
    w.querySelector('.fam-invite')?.addEventListener('click', async (ev) => {
      try { const { code } = await call('/invite', 'POST'); const box = w.querySelector('.fam-code'); box.hidden = false; box.innerHTML = `<b>${esc(code)}</b><small class="muted">${esc(L('Send this code. It works once, for 7 days.', 'ဒီ code ကို ပို့ပါ။ ရက် ၇ ရက်အတွင်း တစ်ကြိမ်သုံးရ။', 'Hih code khak in; ni 7 sung vei khat zat theih.'))}</small>`; ev.target.hidden = true; navigator.clipboard?.writeText(code).catch(() => {}); }
      catch (e) { A.toast(e.message); }
    });
    w.querySelector('.fam-join button')?.addEventListener('click', async () => { try { done(await call('/join', 'POST', { code: w.querySelector('.fam-join input').value.trim() })); A.toast(L('Welcome to the family — you now have Ultra.', 'မိသားစုထဲ ရောက်ပါပြီ — Ultra ရပါပြီ။', 'Innkuan ah na lut zo — Ultra na nei hi.')); } catch (e) { A.toast(e.message); } });
    w.querySelectorAll('.fam-row').forEach((row) => {
      const e = encodeURIComponent(row.dataset.e);
      row.querySelector('.fam-rm').onclick = async () => { if (!confirm(L(`Stop sharing with ${row.dataset.e}?`, `${row.dataset.e} နဲ့ မျှသုံးတာ ရပ်မလား?`, 'Tawp ding maw?'))) return; try { done(await call('/members/' + e, 'DELETE')); } catch (er) { A.toast(er.message); } };
      row.querySelector('.fam-cap').onclick = async () => { const v = prompt(L('Credits this person may use each month (0–15,000)', 'တစ်လ သုံးခွင့် credit (0–15,000)', 'Kha khat credit'), ''); if (v == null || v.trim() === '') return; try { done(await call('/members/' + e, 'POST', { cap: Number(v) })); } catch (er) { A.toast(er.message); } };
    });
  };
  A.openSheet(w);
  draw();
}

function chatColours(after) {
  const w = document.createElement('div'), pet = petLast(); w.className = 'tint-sheet';
  w.innerHTML = `<div class="sheet-t">${esc(L('Chat colour', 'Chat အရောင်', 'Chat rong'))}</div><div class="tint-pet"><img src="${petPicture(pet, 'face')}" alt="" width="56" height="56"><small class="muted">${esc(L('One colour for your pet, your chats and the settings.', 'Pet၊ Chat နဲ့ Settings အကုန် အရောင်တူပါမယ်။', 'One colour for your pet, your chats and the settings.'))}</small></div>${isUltra() ? '' : `<small class="muted tint-ultra">✦ ${esc(L('Two more colours come with Ultra.', 'Ultra မှာ အရောင် ၂ မျိုး ထပ်ပါ။', 'Ultra in rong 2 behlap.'))}</small>`}
      <div class="tint-prev"><div class="msg user">${esc(L('Tell me about Tedim', 'Tedim အကြောင်း ပြောပြပါ', 'Tedim thu gen in'))}</div><p>${esc(L('Tedim is a town in the Chin hills…', 'Tedim သည် ချင်းတောင်ပေါ်ရှိ မြို့တစ်မြို့…', 'Tedim pen Chin tang a khua…'))}</p><span class="btn dark">${esc(L('Send', 'ပို့', 'Thot'))}</span></div>`;
  const dots = colourDots(L, pet, isUltra()).box; w.querySelector('.tint-pet').after(dots);
  dots.addEventListener('click', () => { w.querySelector('.tint-pet img').src = petPicture(pet, 'face'); after?.(); });
  A.openSheet(w);
}

// ---------- Profile (ProfileScreen) ----------
const SIZES = [['s', () => L('Small', 'သေး', 'Neu')], ['m', () => L('Default', 'ပုံမှန်', 'Pangngai')], ['l', () => L('Large', 'ကြီး', 'Lian')], ['xl', () => L('Largest', 'အကြီးဆုံး', 'Lian pen')]];
export function openProfile() {
  openView('Profile', (body) => {
    const u = A.user(), c = A.credits();
    const v = (k, d) => store.get(k, d);
    const row = (icon, label, value, run, extra = '') => `<button class="prow" data-r="${run}">${'<span class="pic">' + icon + '</span>'}<span class="pl">${esc(label)}</span><span class="pv">${esc(value || '')}</span>${extra || IC.chev}</button>`;
    const draw = () => {
      body.innerHTML = `<div class="page profile">
        <div class="pcard-w"><span class="pav" style="${u?.photoURL ? `background-image:url('${u.photoURL.replace(/'/g, '')}')` : ''}">${u?.photoURL ? '' : esc((u?.displayName || u?.email || '?')[0].toUpperCase())}</span><span class="pnm"><b>${esc(u?.displayName || (u?.email || '').split('@')[0])}</b><small>${esc(u?.email || '')}</small></span></div>
        ${meCard(c)}
        <label class="psearch"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input type="search" autocomplete="off" placeholder="${esc(L('Search settings', 'Setting ရှာ', 'Setting zong'))}"></label>
        <div class="pgroup">${row(IC.award, L('Plans & credits', 'Plan နဲ့ Credits', 'Plans & credits'), c?.unlimited ? '∞' : L('Buy credits', 'Credits ဝယ်မယ်', 'Buy credits'), 'plans')}${row('<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M2.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5M13.5 15.2c.9-.8 1.9-1.2 3-1.2 2.3 0 4 1.5 4.5 4.5"/></svg>', L('Family', 'မိသားစု', 'Innkuan'), c?.family ? L('Member', 'အဖွဲ့ဝင်', 'Member') : c?.plan === 'ultra' ? L('Share Ultra', 'Ultra မျှသုံး', 'Ultra hawm') : L('Join', 'ဝင်', 'Lut'), 'family')}${row(IC.usage, L('Usage', 'အသုံးပြုမှု', 'Zatna'), c?.unlimited ? '∞' : (c ? Math.round(c.left || 0).toLocaleString() + ' ' + L('left', 'ကျန်', 'om') : ''), 'usage')}</div>
        <div class="pg-sec">${esc(L('Account', 'အကောင့်', 'Account'))}</div>
        <div class="pgroup">${row(IC.globe, L('Language', 'ဘာသာစကား', 'Kampau'), (LANGS.find(([k]) => k === A.lang()) || LANGS[1])[1], 'lang')}${row(IC.bookmark, L('Saved info', 'မှတ်ထားတာ', 'Kikhol thu te'), (v('zgapp-saved', []).length || L('None', 'မရှိ', 'Om lo')) + '', 'saved')}</div>
        <div class="pg-sec">${esc(L('Look', 'ပုံစံ', 'Deihdan'))}</div>
        <div class="pgroup">${row(IC.moon, L('Theme', 'Theme', 'Muhdan'), { system: L('System', 'ဖုန်းအတိုင်း', 'Phone bang'), light: L('Light', 'အလင်း', 'Vak'), dark: L('Dark', 'အမှောင်', 'Mial') }[v('zgapp-theme', 'system')], 'theme')}${row(IC.tt, L('Text size', 'စာလုံးအရွယ်', 'Laimal lianzah'), (SIZES.find(([k]) => k === v('zgapp-size', 'm')) || SIZES[1])[1](), 'size')}${row(IC.palette, L('Chat colour', 'Chat အရောင်', 'Chat rong'), L(...tint().names), 'tint', `<span class="tint-dot" style="background:${tint().fur}"></span>`)}${row(IC.palette, L('Widgets in Tools', 'Tool များထဲက Widget', 'Tool te ah widget te'), v('zgapp-hw', true) ? L('On', 'ဖွင့်', 'On') : L('Off', 'ပိတ်', 'Off'), 'hw')}${row(IC.book, L('Verse of the day in Tools', 'Tool များမှာ ယနေ့ ကျမ်းချက်', 'Tool te ah tuni Lai Siangtho'), v('zgapp-votd', true) ? L('On', 'ဖွင့်', 'On') : L('Off', 'ပိတ်', 'Off'), 'votd')}${row(IC.palette, L('Fluffy pet in chat', 'Chat ထဲက Fluffy Pet', 'Chat sung pet'), ((x) => x === 'off' ? L('Off', 'ပိတ်', 'Off') : (PET_CHOICES.find((p) => p[0] === x) || PET_CHOICES[0]).slice(1).join(' '))(petChoice()), 'pet')}</div>
        <div class="pg-sec">${esc(L('AI and voice', 'AI နဲ့ အသံ', 'AI le aw'))}</div>
        <div class="pgroup">${row(IC.voice, L('AI personality', 'AI ပုံစံ', 'AI ziadan'), persLabel(v('zgapp-personality', 'Default')), 'pers')}${row(IC.tt, L('Long answers in old chats', 'Chat ဟောင်းက အဖြေရှည်', 'Chat lui dawnna sau'), v('zgapp-zoom', true) ? L('Short first', 'အတိုအရင်', 'A tom masa') : L('Full', 'အပြည့်', 'A bup'), 'zoom')}${row(IC.book, L('Tap a word for its meaning', 'စကားလုံး နှိပ်ရင် အဓိပ္ပာယ်', 'Kammal hen leh a deihna'), v('zgapp-lens', true) ? L('On', 'ဖွင့်', 'On') : L('Off', 'ပိတ်', 'Off'), 'lens')}${row(IC.write || IC.tt, L('While an answer is written', 'အဖြေ ရေးနေတုန်း'), v('zgapp-stay', true) ? L('Read from the start', 'အစကနေ ဖတ်') : L('Follow the end', 'အဆုံးကို လိုက်'), 'stay')}${row(IC.phone, L('Vibrate on send and answer', 'ပို့/ဖြေပြီးရင် တုန်ခါ', 'Thot ciangin ling'), v('zgapp-haptics', true) ? L('On', 'ဖွင့်', 'On') : L('Off', 'ပိတ်', 'Off'), 'haptics')}${row(IC.voice, L('Live voice', 'Live အသံ', 'Live aw'), v('zgapp-voice', 'Aoede'), 'voice')}${row(IC.book, 'Tedim Lai Siangtho', v('zgapp-bible2', { v: 'TB77' }).v, 'bible')}</div>
        <div class="pg-sec">${esc(L('Data and privacy', 'Data နဲ့ ကိုယ်ရေး', 'Data le kidalna'))}</div>
        <div class="pgroup">${row(IC.shield, L('Help improve Zolai GPT', 'Zolai GPT ကို ကူညီ', 'Zolai GPT huh'), improveOn() ? L('On', 'ဖွင့်', 'On') : L('Off', 'ပိတ်', 'Off'), 'improve')}${row(IC.bookmark, L('Export my data', 'ကိုယ့် data ထုတ်ယူ', 'Ka data la khia'), 'JSON', 'export')}${row(IC.shield, L('Privacy & terms', 'Privacy နဲ့ စည်းကမ်း', 'Privacy leh thukhun'), '', 'privacy')}</div>
        <div class="pg-sec">${esc(L('Help', 'အကူအညီ', 'Huhna'))}</div>
        <div class="pgroup">${row(IC.help, L('Help centre', 'အကူအညီ', 'Huhna mun'), '', 'help')}${row(IC.voice, L('Teach Zolai GPT Zomi', 'Zolai GPT ကို Zomi သင်ပေး', 'Zolai GPT Zomi hilh'), L('Give your voice', 'သင့်အသံ ပေး', 'Na aw pia in'), 'teach')}${row(IC.info, L("What's new", 'အသစ်တွေ', 'A thak te'), WEB_VERSION, 'news')}${row(IC.phone, 'Android app', ANDROID_VERSION, 'android')}${row(IC.info, 'About Zolai GPT', 'Web · 4.1', 'about')}</div>
        <div class="pgroup">${row(IC.out, L('Sign out', 'ထွက်မယ်', 'Paikhia'), '', 'out').replace('class="prow"', 'class="prow danger"')}</div>
      </div>`;
      // Settings search: hide rows that do not match, and groups left empty.
      const q = body.querySelector('.psearch input');
      const filter = () => {
        const k = q.value.trim().toLowerCase();
        body.querySelectorAll('.pgroup').forEach((g) => {
          let any = false;
          g.querySelectorAll('.prow').forEach((r) => { const on = !k || r.textContent.toLowerCase().includes(k); r.hidden = !on; any ||= on; });
          g.hidden = !any;
          const sec = g.previousElementSibling; if (sec?.classList.contains('pg-sec')) sec.hidden = !any;
        });
      };
      q.value = query; q.oninput = () => { query = q.value; filter(); }; filter();
    };
    let query = '';
    draw();
    body.onclick = (e) => {
      const r = e.target.closest('[data-r]')?.dataset.r; if (!r) return;
      const pick = (title, opts, cur, set) => rowSheet(title, opts.map(([k, l]) => ({ label: (k === cur ? '✓  ' : '     ') + l, run: () => { set(k); draw(); } })));
      if (r === 'plans') A.openPlans();
      else if (r === 'usage') A.openUsage?.();
      else if (r === 'lang') pick(L('Language', 'ဘာသာစကား', 'Kampau'), LANGS, A.lang(), (k) => A.setLang(k));
      else if (r === 'voice') pick('Live voice', VOICES.map((x) => [x, x]), v('zgapp-voice', 'Aoede'), (k) => store.set('zgapp-voice', k));
      else if (r === 'theme') pick('Theme', [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']], v('zgapp-theme', 'system'), (k) => { store.set('zgapp-theme', k); A.applyLook(); });
      else if (r === 'size') pick(L('Text size', 'စာလုံးအရွယ်', 'Laimal lianzah'), SIZES.map(([k, name]) => [k, name()]), v('zgapp-size', 'm'), (k) => { store.set('zgapp-size', k); A.applyLook(); });
      else if (r === 'tint') chatColours(draw);
      else if (r === 'bible') { closeView(); A.openBible(); }
      else if (r === 'saved') savedInfo(draw);
      else if (r === 'export') exportData();
      else if (r === 'improve') openMyData(draw);
      else if (r === 'news') whatsNew();
      else if (r === 'teach') { closeView(); import('./library.js?v=136').then((m) => m.openTeach()); }
      else if (r === 'family') openFamily(draw);
      else if (r === 'pers') pick(L('AI personality', 'AI ပုံစံ', 'AI ziadan'), PERS.map((k) => [k, persLabel(k)]), v('zgapp-personality', 'Default'), (k) => store.set('zgapp-personality', k));
      else if (r === 'lens') { store.set('zgapp-lens', !v('zgapp-lens', true)); draw(); }
      else if (r === 'haptics') { store.set('zgapp-haptics', !v('zgapp-haptics', true)); draw(); }
      else if (r === 'stay') { store.set('zgapp-stay', !v('zgapp-stay', true)); draw(); }
      else if (r === 'zoom') { store.set('zgapp-zoom', !v('zgapp-zoom', true)); draw(); }
      else if (r === 'pet') pick(L('Fluffy pet in chat', 'Chat ထဲက Fluffy Pet', 'Chat sung pet'), [['off', L('Off', 'ပိတ်', 'Off')], ...PET_CHOICES.map(([k, e, n]) => [k, `${e} ${n}`])], petChoice(), (k) => setPetChoice(k));
      else if (r === 'hw') { const on = !v('zgapp-hw', true); store.set('zgapp-hw', on); draw(); }
      else if (r === 'votd') { const on = !v('zgapp-votd', true); store.set('zgapp-votd', on); draw(); }
      else if (r === 'sc-projects') A.openProjects();
      else if (r === 'sc-images') A.openLibrary();
      else if (r === 'sc-notebook') A.openNotebook();
      else if (r === 'sc-gems') openGems();
      else if (r === 'sc-teams') A.openTeams();
      else if (r === 'privacy') window.open('/privacy-policy', '_blank');
      else if (r === 'help') window.open('/guides/how-to-use-zolaigpt', '_blank');
      else if (r === 'android') location.href = '/apps/zolaigpt-android/';
      else if (r === 'about') A.toast('Zolai GPT for web · same account and AI as the Android app');
      else if (r === 'out') A.signOut();
    };
  });
}
const bibleStreak = () => { try { const d = new Set(JSON.parse(localStorage.getItem('zgapp-bible-days') || '[]')); const f = (t) => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }; let n = 0, t = Date.now(); if (!d.has(f(t))) t -= 864e5; while (d.has(f(t))) { n++; t -= 864e5; } return n; } catch { return 0; } };
// AI personality: the server knows these names (lib/context.ts PERSONALITY).
const PERS = ['Default', 'Friendly', 'Teacher', 'Bible study', 'Kids', 'Calm', 'Short and direct'];
const persLabel = (k) => ({ Default: L('Default', 'ပုံမှန်', 'A tavuan'), Friendly: L('Friendly', 'ရင်းနှီး', 'Lawm bang'), Teacher: L('Teacher', 'ဆရာ', 'Sia'), 'Bible study': L('Bible study', 'ကျမ်းစာ လေ့လာ', 'Lai Siangtho sinna'), Kids: L('Kids', 'ကလေး', 'Naupang'), Calm: L('Calm', 'အေးဆေး', 'Nem'), 'Short and direct': L('Short and direct', 'တိုတို တိုက်ရိုက်', 'Tom le tangtak') })[k] || k;
// Profile top: credits ring, quick shortcuts and private stats.
function meCard(c) {
  const left = c?.left ?? 0, used = c?.used ?? 0, total = Math.max(1, left + used);
  const pct = c?.unlimited ? 1 : Math.min(1, left / total);
  const days = c?.planUntil ? Math.max(0, Math.ceil((c.planUntil - Date.now()) / 864e5)) : null;
  const R = 26, C = 2 * Math.PI * R;
  const chats = A.allChats?.() || [];
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  let notes = 0; try { notes = JSON.parse(localStorage.getItem('zgapp-notebook-' + (A.user()?.uid || 'x')) || '[]').length; } catch {}
  const stat = (n, l) => `<span><b>${esc(String(n))}</b><small>${esc(l)}</small></span>`;
  const sc = (id, icon, l) => `<button class="psc" data-r="sc-${id}"><span>${icon}</span><small>${esc(l)}</small></button>`;
  const S2 = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
  return `<button class="pring" data-r="usage">
      <svg viewBox="0 0 64 64" class="ring"><circle cx="32" cy="32" r="${R}"/><circle cx="32" cy="32" r="${R}" class="on" stroke-dasharray="${(C * pct).toFixed(1)} ${C.toFixed(1)}"/></svg>
      <span class="pr-t"><b>${c?.unlimited ? '∞' : esc(left.toLocaleString())} ${esc(L('credits left', 'credits ကျန်', 'credits om lai'))}</b><small>${esc((c?.plan ? c.plan[0].toUpperCase() + c.plan.slice(1) : 'Free') + (days != null ? ' · ' + L(`renews in ${days} days`, `${days} ရက်နေရင် သက်တမ်းတိုး`, `ni ${days} ah thak`) : ''))}</small></span>
      <span class="pr-go">${esc(L('Usage', 'အသုံးပြုမှု', 'Zatna'))} ›</span></button>
    <div class="pscs">${sc('projects', S2('<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'), 'Projects')}${sc('images', S2('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9 9"/>'), L('Images', 'ပုံများ', 'Lim te'))}${sc('notebook', S2('<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>'), 'Notebook')}${sc('gems', S2('<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18"/>'), 'Gems')}${sc('teams', S2('<circle cx="9" cy="9" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14 19a4 4 0 0 1 7 0"/>'), L('Teams', 'Team', 'Team'))}</div>
    <div class="pstats">${stat(chats.filter((x) => x.updated >= month.getTime()).length, L('chats this month', 'ဒီလ chat', 'tu kha chat'))}${stat(chats.reduce((n, x) => n + x.messages.filter((m) => m.role === 'user').length, 0), L('questions', 'မေးခွန်း', 'dotna'))}${stat(notes, L('pinned notes', 'Pin မှတ်စု', 'pin te'))}${stat(icon3('🔥') + ' ' + bibleStreak(), L('Bible streak', 'Bible streak', 'Bible streak'))}</div>`;
}
function whatsNew() {
  const w = document.createElement('div');
  const items = [
    ['v136', L("If an answer stops before its end, it says so. Tap Continue and it goes on from the same place. When an answer cannot be given, the reason is told in Burmese too. Maps, messages, calls, songs, calendar events, alarms and timers you ask for are now buttons under the answer. Ask for a Word file in Burmese and the same document comes as a PDF too, because some phone apps show the Burmese in a Word file broken.", "အဖြေ မပြီးခင် ရပ်သွားရင် အသိပေးပါတယ်။ \"ဆက်ရေး\" ကို နှိပ်ရင် ရပ်သွားတဲ့ နေရာကနေ ဆက်ရေးပေးပါတယ်။ အဖြေ မပေးနိုင်တဲ့အခါ ဘာကြောင့်လဲဆိုတာ မြန်မာလိုလည်း ပြပါတယ်။ မြေပုံ၊ message၊ ဖုန်းခေါ်တာ၊ သီချင်း၊ calendar၊ နှိုးစက်နဲ့ timer ခိုင်းရင် အဖြေအောက်မှာ နှိပ်စရာ ခလုတ် ပေါ်လာပါမယ်။ မြန်မာလို Word ဖိုင် တောင်းရင် PDF ပါ တစ်ခါတည်း ရပါမယ်။ ဖုန်း app တချို့မှာ Word ဖိုင်ထဲက မြန်မာစာ ကွဲနေတတ်လို့ပါ။", '')],
    ['v135', L('Read in peace: your question goes to the top and the answer is written under it. The page no longer runs away from the first line; tap ↓ when you want to see the newest words. You can bring the old way back in Profile. Clean from the first letter: no **, $ or | flashes by while an answer is written, and tables, formulas and steps have their full look from the start. It opens faster, and long answers are written smoothly on every phone. Elder Voice Line works with phones of every country: choose the flag and write the number as you do at home.', 'အေးအေးဆေးဆေး ဖတ်လို့ရပါပြီ။ မေးခွန်းက အပေါ်မှာ ရပ်နေပြီး အဖြေက အောက်မှာ ဆက်ရေးသွားပါတယ်။ ပထမစာကြောင်းက မပြေးတော့ပါဘူး။ နောက်ဆုံးရေးတာကို ကြည့်ချင်ရင် ↓ ကို နှိပ်ပါ။ အရင်ပုံစံ ကြိုက်ရင် Profile မှာ ပြန်ပြောင်းလို့ရပါတယ်။ ပထမစာလုံးကတည်းက သန့်ရှင်းပါတယ်။ အဖြေရေးနေတုန်း **၊ $၊ | လို သင်္ကေတတွေ မပေါ်တော့ပါဘူး။ ဇယား၊ ပုံသေနည်းနဲ့ အဆင့်တွေကိုလည်း အစကတည်းက ပုံစံအပြည့်နဲ့ မြင်ရပါတယ်။ ပိုမြန်မြန် ပွင့်ပြီး အဖြေရှည်တွေကိုလည်း ဖုန်းတိုင်းမှာ ချောချောမွေ့မွေ့ ရေးပေးပါတယ်။ သက်ကြီး အသံ Line ကို ဘယ်နိုင်ငံ ဖုန်းနဲ့မဆို သုံးလို့ရပါပြီ။ အလံကို ရွေးပြီး နံပါတ်ကို ပုံမှန်ရေးသလိုပဲ ရေးပါ။')],
    ['v134', L('Give your pet a colour: tap it and choose one of 12. The chat, the settings and the widgets take the same colour at once. Original gives each pet its own colour back. The chat page is clean now: the shortcuts and the verse of the day have moved to the top of Tools, as buttons of liquid glass.', 'Pet ကို အရောင် ရွေးပေးလို့ ရပါပြီ။ Pet ကို နှိပ်ပြီး အရောင် ၁၂ မျိုးထဲက ရွေးပါ။ Chat၊ Settings နဲ့ Widget တွေပါ ချက်ချင်း အရောင်တူ ဖြစ်သွားပါတယ်။ “မူလ” ကို ရွေးရင် Pet တစ်ကောင်ချင်းစီရဲ့ ကိုယ်ပိုင်အရောင် ပြန်ရပါတယ်။ Chat စာမျက်နှာ သန့်ရှင်းသွားပါပြီ။ အမြန်ခလုတ်တွေနဲ့ ယနေ့ ကျမ်းချက်ကို Tool များ စာမျက်နှာရဲ့ အပေါ်ဆုံးမှာ Liquid glass ခလုတ်တွေနဲ့ ထားပါတယ်။')],
    ['v133', L('Your pets have changed: bright, plain shapes with two eyes and long, thick fur that swings when they move. They hop, lean, squash, look around and wink, on Home, in chats, in Live, on picture cards, in notifications and, in the Android app, on the phone\'s home screen. They keep their names, their clothes and their level. Over 100 new 3D icons of our own: every tool has one, and you find them on suggestions, weather cards, plans, lists and more. The words did not move, so everything is where you know it.', 'Pet တွေ ပုံစံ ပြောင်းသွားပါပြီ။ အရောင်တောက်တောက်၊ ပုံရိုးရိုး၊ မျက်လုံးလေး နှစ်လုံးနဲ့ အမွေးထူထူရှည်ရှည် အရုပ်လေးတွေ ဖြစ်သွားပြီး လှုပ်ရှားတိုင်း အမွေးတွေပါ လိုက်လှုပ်ပါတယ်။ ခုန်တယ်၊ ယိမ်းတယ်၊ ပြားသွားပြီး ပြန်ကြွလာတယ်၊ ဟိုဒီ ကြည့်တယ်၊ မျက်စိမှိတ်ပြတယ်။ ပင်မစာမျက်နှာ၊ chat၊ Live၊ ပုံကတ်၊ notification နဲ့ Android app မှာဆို ဖုန်းရဲ့ Home screen ပေါ်မှာပါ ဒီပုံစံအသစ်နဲ့ မြင်ရပါမယ်။ နာမည်၊ အဝတ်အစားနဲ့ Level တွေ အရင်အတိုင်း ရှိပါတယ်။ ကိုယ်ပိုင် 3D icon အသစ် ၁၀၀ ကျော် ရပါပြီ။ Tool တိုင်းမှာ ကိုယ်ပိုင် icon ရှိပြီး အကြံပြုကတ်၊ ရာသီဥတုကတ်၊ Plan၊ စာရင်းတွေမှာလည်း တွေ့ရပါမယ်။ နေရာတွေ မပြောင်းထားလို့ အရင်သုံးနေကျအတိုင်း ရှာတွေ့ပါလိမ့်မယ်။')],
    ['v132', L('Nothing is lost any more when you close the page while an answer is being written: your question and what was written so far are there when you come back. Asking again (↻) about a photo keeps the photo, and the download link of a file stays under its answer.', 'အဖြေရေးနေတုန်း စာမျက်နှာ ပိတ်မိသွားရင်လည်း ဘာမှ မပျောက်တော့ပါဘူး။ ပြန်ဖွင့်လိုက်ရင် မေးခွန်းရော ရေးပြီးသလောက် အဖြေပါ ရှိနေပါမယ်။ ဓာတ်ပုံနဲ့ မေးထားတာကို ↻ နဲ့ ပြန်မေးရင် ဓာတ်ပုံ ပါသွားပါတယ်။ File ရဲ့ download link လည်း သူ့အဖြေအောက်မှာ ဆက်ရှိနေပါတယ်။')],
    ['v131', L('Answers are easier to read and to copy. Copy and Share now give clean words without ** and ##; Word, Google Docs and Gmail get the bold letters too. A caption, a letter or a prayer stands on a sheet of its own: change it there, then press the big Copy button. Under each answer there are six buttons at most, and all of them stay on the screen of a small phone; Share and Save as file are in ⋯. Three-column tables fit a phone, and wider ones fade at the edge where you can push them. When a price has changed since the answer, the card shows both. Settings › Text size has four steps now and works in chats.', 'အဖြေတွေ ပိုဖတ်လို့ကောင်း၊ ပိုကူးလို့ ကောင်းသွားပါပြီ။ ကူးတာ၊ မျှဝေတာ လုပ်ရင် ** နဲ့ ## မပါတော့ဘဲ စာသန့်သန့်လေး ရပါမယ်။ Word၊ Google Docs၊ Gmail မှာဆိုရင် စာလုံးမည်းပါ ပါသွားပါမယ်။ Caption၊ ပေးစာ၊ ဆုတောင်းစာတွေက သူ့စာမျက်နှာလေးနဲ့ ပေါ်လာမယ်၊ အဲဒီမှာပဲ ပြင်ပြီး ခလုတ်ကြီး “ကူးယူရန်” ကို နှိပ်လိုက်ရုံပါ။ အဖြေအောက်က ခလုတ်တွေ ၆ ခုပဲ ထားလို့ ဖုန်းသေးသေးမှာလည်း အကုန်မြင်ရပါတယ်။ မျှဝေတာနဲ့ File အဖြစ် သိမ်းတာက ⋯ ထဲမှာပါ။ ကော်လံ ၃ ခု ဇယားက ဖုန်းမျက်နှာပြင်မှာ အံကိုက်ပေါ်ပြီး ပိုကျယ်တဲ့ဇယားက ဘေးဆွဲလို့ရတဲ့ဘက်မှာ မှိန်ပြပါတယ်။ ဖြေပြီးမှ ဈေးပြောင်းသွားရင် ဈေးနှစ်ခုလုံး ပြပါတယ်။ Settings › စာလုံးအရွယ်က ၄ ဆင့် ရှိပြီး chat ထဲမှာပါ အလုပ်လုပ်ပါပြီ။')],
    ['v130', L('Tap a word to see what it means: in an answer, in your own message or in the Bible. You see it in English and Burmese, what the word is made of and a verse that uses it. It works without internet and costs no credits; the AI is asked only when you press its button. In the Bible, the words of the verse you tap stand in a row with their meanings. New in the reading settings (Tt): Word by word puts the meaning under every word of the Tedim Bible, in English, Burmese or both. Bibles you have downloaded now stay when the app gets a new version, and after your first visit the app opens without internet too.', 'စကားလုံးကို နှိပ်လိုက်ရင် အဓိပ္ပာယ် ပေါ်လာပါပြီ — အဖြေထဲမှာ၊ ကိုယ်ပို့ထားတဲ့ စာထဲမှာ၊ သမ္မာကျမ်းစာထဲမှာပါ။ အင်္ဂလိပ်လို မြန်မာလို အဓိပ္ပာယ်၊ စကားလုံးကို ဘာတွေနဲ့ ဖွဲ့ထားလဲ၊ အဲဒီစကားလုံး ပါတဲ့ ကျမ်းပိုဒ်ကိုပါ ပြပေးပါတယ်။ Internet မရှိလည်း ရပြီး credit မကုန်ပါဘူး။ AI ကိုတော့ “AI ကို မေးမယ်” ခလုတ် နှိပ်မှပဲ မေးပါတယ်။ သမ္မာကျမ်းစာထဲမှာ ကျမ်းပိုဒ်ကို နှိပ်ရင် စကားလုံးတွေကို အဓိပ္ပာယ်နဲ့အတူ တန်းစီ ပြပေးပါတယ်။ ဖတ်ပုံ (Tt) ထဲက “လေ့လာဖတ်” ကို ဖွင့်လိုက်ရင် Tedim သမ္မာကျမ်းစာရဲ့ စကားလုံးတိုင်းအောက်မှာ အင်္ဂလိပ်၊ မြန်မာ ဒါမှမဟုတ် နှစ်မျိုးလုံး အဓိပ္ပာယ် ပေါ်လာပါမယ်။ Download လုပ်ထားတဲ့ ကျမ်းစာတွေက app version အသစ် တက်လည်း မပျောက်တော့ပါဘူး။ တစ်ခါ ဖွင့်ဖူးရင် Internet မရှိလည်း app ပွင့်ပါတယ်။')],
    ['v129', L('Zomi Dictionary can look words up now. Type a word in English, Burmese or Zomi and see the Zomi for it, with a verse that uses it. There are over 17,000 words. More than 5,600 of them have a ✓: they were checked with dictionaries, three Tedim Bible translations and other Zomi texts. The others have no ✓ yet: they are less sure. It works without internet and costs no credits. When a word is Paite, Falam or Hakha, it tells you what Tedim says. If a word is missing or you know a better one, add it there and others can vote on it.', 'Zomi အဘိဓာန်မှာ စကားလုံး ရှာလို့ ရပါပြီ။ English၊ မြန်မာ၊ Zomi ကြိုက်တဲ့ဘာသာနဲ့ ရိုက်လိုက်ရင် Zomi စကားလုံးနဲ့ အဲဒီစကားလုံး ပါတဲ့ ကျမ်းပိုဒ်ကို ပြပေးပါတယ်။ စကားလုံး ၁၇,၀၀၀ ကျော် ရှိပါတယ်။ အဲဒီထဲက ၅,၆၀၀ ကျော်မှာ ✓ ပါပြီး အဘိဓာန်တွေ၊ Tedim သမ္မာကျမ်းစာ ဘာသာပြန် သုံးမျိုးနဲ့ တခြား Zomi စာတွေနဲ့ တိုက်စစ်ထားပါတယ်။ ကျန်တာတွေ မစစ်ရသေးလို့ ✓ မပါသေးပါဘူး။ Internet မရှိလည်း သုံးလို့ရပြီး credit မကုန်ပါဘူး။ Paite၊ Falam၊ Hakha စကားလုံး ဖြစ်နေရင် Tedim လို ဘယ်လိုပြောလဲ ပြောပြပါတယ်။ စကားလုံး မရှိသေးရင် ဒါမှမဟုတ် ပိုကောင်းတာ သိရင် အဲဒီမှာ ထည့်ပေးပါ၊ တခြားသူတွေက vote ပေးလို့ ရပါတယ်။')],
    ['v128', L("Your pet can wear things now: a hat, glasses, a crown and more, 18 in all. Some are after Zomi dress: Puanlaisan, Puandum, a white hat, red beads, a puan round the waist and a horn. Tap your pet's name to open its room, then tap one to put it on. They are never for sale. Each new level brings one, and so do days in a row with the Bible: a flower after 3 days, red beads after 5. What you have stays yours, even when you miss a day. Each pet keeps its own clothes. You see them on Home, in chats, in Live, on picture cards and in notifications, and in the Android app on the phone's home screen too. On a computer the pet now stays in sight while its room is open.", 'Pet ကို အဝတ်အစား ဝတ်ပေးလို့ ရပါပြီ။ ဦးထုပ်၊ မျက်မှန်၊ သရဖူ စသဖြင့် ၁၈ မျိုး ရှိပါတယ်။ Zomi ဝတ်စုံပုံစံတွေလည်း ပါပါတယ်: Puanlaisan၊ Puandum၊ ဦးထုပ်ဖြူ၊ ပုတီးနီ၊ Puan လုံချည်နဲ့ ဦးချို။ Pet ရဲ့ နာမည် card ကို နှိပ်ရင် Pet အခန်း ပွင့်လာပါမယ်၊ ကြိုက်တာကို နှိပ်လိုက်ရုံနဲ့ ဝတ်ပါတယ်။ ပိုက်ဆံနဲ့ ရောင်းတာ မဟုတ်ပါ။ Level တက်တိုင်း တစ်ခု ရပြီး ကျမ်းစာ ရက်ဆက် ဖတ်ရင်လည်း ရပါတယ်: ၃ ရက်ဆိုရင် ပန်းပွင့်၊ ၅ ရက်ဆိုရင် ပုတီးနီ။ တစ်ရက် ပျက်သွားလည်း ရပြီးသားတွေ မပျောက်ပါဘူး။ Pet တစ်ကောင်စီမှာ ကိုယ်ပိုင် အဝတ်အစား ရှိပါတယ်။ ပင်မ၊ chat၊ Live၊ ပုံကတ်နဲ့ notification မှာ ဝတ်ထားတဲ့အတိုင်း မြင်ရပြီး Android app မှာဆိုရင် ဖုန်း Home screen ပေါ်မှာပါ မြင်ရပါတယ်။ ကွန်ပျူတာမှာ Pet အခန်း ဖွင့်ထားတဲ့အချိန် Pet ကို ဆက်မြင်နေရပါပြီ။')],
    ['v127', L('Picture cards: turn a Bible verse or your pet into a picture for Facebook or Messenger. Tap a verse and choose Card, or open the pet room and choose Share card. Pick the paper, the pose and the words, then share or save it. It is made on your device and uses no credits. When an Agent task is done, your pet brings the notification. In the Android app your pet can also live on the home screen of the phone.', 'ပုံကတ်: ကျမ်းပိုဒ် ဒါမှမဟုတ် သင့် Pet ကို Facebook၊ Messenger မှာ တင်လို့ရတဲ့ ပုံလေး လုပ်ပေးပါတယ်။ ကျမ်းပိုဒ်ကို နှိပ်ပြီး "ပုံကတ်" ကို ရွေးပါ၊ ဒါမှမဟုတ် Pet အခန်းထဲက "Pet ပုံကတ် မျှဝေမယ်" ကို ရွေးပါ။ နောက်ခံအရောင်၊ ပုံစံ၊ စာတွေ ရွေးပြီး မျှဝေ ဒါမှမဟုတ် သိမ်းနိုင်ပါတယ်။ သင့်စက်ထဲမှာပဲ လုပ်တာမို့ credit မကုန်ပါဘူး။ Agent အလုပ် ပြီးရင် Pet က notification နဲ့ လာပြောပေးပါတယ်။ Android app မှာဆိုရင် Pet ကို ဖုန်းရဲ့ Home screen ပေါ်မှာလည်း ထားလို့ ရပါတယ်။')],
    ['v126', L('A new look for the whole app: your pet is in the middle of a clean page, with a small card that shows its name and what it is doing. Each family of tools has its own colour. The pets are now nine round balls of long fur with big googly eyes, each in its own colour: Koko, Zozo, Mintu, Sunny, Rosy, Lavi, Bubu, Pumpum and Puffy. They code on a laptop, write, paint, read, think, sleep, wake up and cheer when the work is done. Tell your pet what to do in the message box, like "jump 3 times then sleep"; it does it at once and uses no credits.', 'App တစ်ခုလုံး ဒီဇိုင်းအသစ်: သန့်သန့်ရှင်းရှင်း စာမျက်နှာအလယ်မှာ Pet ရှိပြီး သူ့နာမည်နဲ့ ဘာလုပ်နေတယ်ဆိုတာကို card လေးနဲ့ ပြပါတယ်။ Tool အုပ်စု တစ်ခုစီမှာ ကိုယ်ပိုင်အရောင် ရှိပါတယ်။ Pet တွေက အမွေးရှည် မျက်လုံးကြီး အလုံးလေး ၉ ကောင် ဖြစ်သွားပြီး အရောင် မတူကြပါဘူး: Koko၊ Zozo၊ Mintu၊ Sunny၊ Rosy၊ Lavi၊ Bubu၊ Pumpum၊ Puffy။ Laptop နဲ့ code ရေး၊ စာရေး၊ ပုံဆွဲ၊ စာဖတ်၊ စဉ်းစား၊ အိပ်၊ နိုးပြီး အလုပ်ပြီးရင် ပျော်ပြပါတယ်။ စာရေးကွက်မှာ "၃ ခါ ခုန်ပြီး အိပ်" လို့ ခိုင်းလိုက်ရင် ချက်ချင်း လုပ်ပေးပြီး credit မကုန်ပါဘူး။')],
    ['v122', L('A new card for your pet: a gold ring shows your progress to the next level, and a small icon shows what it is doing. Tap the pet to play; long-press it to change or hide it. When you scroll up through a chat, the pet moves to the corner so it does not cover your messages.', 'Pet card ပုံစံသစ်: Level တက်ဖို့ ဘယ်လောက် ကျန်လဲကို ရွှေရောင် ကွင်းနဲ့ ပြပြီး Pet ဘာလုပ်နေလဲကို icon လေးနဲ့ ပြပါတယ်။ Pet ကို နှိပ်ရင် ကစားပြီး ဖိထားရင် ပြောင်း/ဖျောက်လို့ ရပါတယ်။ Chat ကို အပေါ်ဘက် scroll လုပ်ရင် Pet က ထောင့်ကို ရွှေ့သွားလို့ စာတွေကို မဖုံးတော့ပါ။', 'Na pet in card thak a nei hi.')],
    ['v121', L('Your pet now has feelings: it listens while you type, thinks, talks as the answer comes in, is happy when it is done, proud when you level up, sleepy when you are away and sad if something fails. It remembers what you ask about most and does it as a hobby when things are quiet (this stays on your device). With Reduce motion on, it shows a still picture.', 'သင့် Pet မှာ စိတ်ခံစားမှုတွေ ရှိလာပါပြီ။ စာရိုက်နေရင် နားထောင်၊ စဉ်းစား၊ အဖြေထွက်လာရင် ပြော၊ ပြီးရင် ပျော်၊ Level တက်ရင် ဂုဏ်ယူ၊ မသုံးတာကြာရင် အိပ်ငိုက်၊ မအောင်မြင်ရင် ဝမ်းနည်းပါတယ်။ သင် အများဆုံး မေးတာကို မှတ်ထားပြီး အားတဲ့အခါ ဝါသနာအဖြစ် လုပ်ပါတယ် (သင့် device ပေါ်မှာပဲ သိမ်းပါတယ်)။ Reduce motion ဖွင့်ထားရင် ပုံသေ ပြပါတယ်။', 'Na pet in lungsim nei hi: a ngai, a ngaihsun, a dawng, a lungdam hi.')],
    ['v120', L('Home widgets: a hub with Live, Bible, News and Tasks, a glowing Live orb and a new Verse of the day card. Long-press the installed app icon for shortcuts. Turn widgets off in Settings.', 'ပင်မ Widget များ — Live၊ သမ္မာကျမ်း၊ သတင်း၊ Task ခလုတ်တွေပါတဲ့ hub၊ တောက်ပတဲ့ Live orb နဲ့ ယနေ့ ကျမ်းချက် ကတ်အသစ်။ Install လုပ်ထားတဲ့ app icon ကို ဖိထားရင် shortcut တွေ ပေါ်ပါတယ်။ Setting မှာ ပိတ်လို့ရပါတယ်။', 'Inn widget thak te: Live, Lai Siangtho, Thuthak, Nasep.')],
    ['v119', L("Fixes: news summaries no longer show code like <p> or <li> — just clean text.", "ပြင်ဆင်ချက်: သတင်းအကျဉ်းတွေမှာ <p>၊ <li> လို code တွေ မပေါ်တော့ဘဲ စာသက်သက်ပဲ ပြပါပြီ။", "Thu tomkimnate ah <p>, <li> bang code kilang nawn lo hi.")],
    ['v118', L("Pay with Touch 'n Go in one tap: on the plans page, tap Open Touch 'n Go. It saves the QR to your phone and opens the TNG app — then Scan › Gallery › pick the QR and pay.", "Touch 'n Go နဲ့ တစ်ချက်တည်း ပေးလို့ရပြီ: Plans စာမျက်နှာမှာ Touch 'n Go ဖွင့်မယ် ကို နှိပ်ပါ။ QR ကို ဖုန်းထဲ သိမ်းပြီး TNG app ကို ဖွင့်ပေးမယ် — Scan › Gallery › QR ကို ရွေးပြီး ပေးပါ။", "Touch 'n Go tawh khat bek nek in pia thei.")],
    ['v117', L('Your pet grows with you: chatting, reading the Bible and practising Zomi words give it XP (up to 60 a day) and it levels up from New friend to Family. Days in a row make a streak, with a free freeze each week. Tap the pet › Bond & streak › Practice words for daily Zomi word cards.', 'Pet က သင်နဲ့အတူ ကြီးလာမယ်: Chat၊ ကျမ်းစာဖတ်တာ၊ Zomi စကားလုံး လေ့ကျင့်တာက XP ပေးပြီး (တစ်ရက် 60 အထိ) Level တက်လာမယ်။ ရက်ဆက်တိုက် သုံးရင် Streak ရမယ်၊ အပတ်တိုင်း Freeze တစ်ခု ရမယ်။ Pet ကို နှိပ် › ရင်းနှီးမှု နဲ့ Streak › စကားလုံး လေ့ကျင့် မှာ နေ့စဉ် Zomi စကားလုံးကတ်တွေ ရှိတယ်။', 'Pet in nang tawh khang hi.')],
    ['v116', L('Web and Android match more closely: code blocks are dark with line numbers and have Run, Explain, Download, Share and Copy; "Teach Zolai GPT Zomi" is in Profile.', 'Web နဲ့ Android ပိုတူသွားပါပြီ: Code block တွေက အမည်းရောင်၊ လိုင်းနံပါတ်နဲ့ Run၊ Explain၊ Download၊ Share၊ Copy ပါပါတယ်။ Profile မှာ "Teach Zolai GPT Zomi" ပါပါပြီ။', 'Web le Android kibang zaw hi.')],
    ['v114', L('Tap your pet (or its ✏️) for Change avatar, Edit name and Change voice, as in Muse. Verse of the day is a card, as on Android.', 'Pet (သို့) ✏️ ကို နှိပ်ရင် Avatar ပြောင်း၊ နာမည် ပြင်၊ အသံ ပြောင်း လုပ်လို့ရပါပြီ။ ယနေ့ ကျမ်းချက်က Android လို ကတ်ပုံစံ ဖြစ်ပါပြီ။', 'Na pet hen in.')],
    ['v111', L('Your pet now sits at the top of the chat in a round window, with its name and what it is doing under it (is coding, is reading the Bible, is thinking…). HTML code has a ▶ Run button, as on Android. The character tab is gone from the bottom bar: open characters from the menu or by tapping the pet.', 'Pet က Chat အပေါ် အလယ်မှာ ဝိုင်းလေးထဲ ရှိနေပြီး နာမည်နဲ့ လုပ်နေတာ (Code ရေးနေတယ်၊ ကျမ်းစာ ဖတ်နေတယ်၊ စဉ်းစားနေတယ်…) ကို အောက်မှာ ပြပါတယ်။ HTML code မှာ Android လိုပဲ ▶ Run ခလုတ် ပါပါပြီ။', 'Pet in chat tung ah a om hi.')],
    ['v110', L('All characters are now fluffy 3D pets: Zozo, Pumpum, Lavi, Mintu, Bubu, Sunny, Koko, Rosy and Puffy, plus Star, Cloud, Bean and Puff. In Live your character listens, thinks and moves its mouth as it talks. Any of them can also be your pet in the chat.', 'Character အားလုံး Fluffy 3D Pet ဖြစ်သွားပါပြီ: Zozo, Pumpum, Lavi, Mintu, Bubu, Sunny, Koko, Rosy, Puffy နဲ့ Star, Cloud, Bean, Puff။ Live မှာ နားထောင်၊ တွေးပြီး ပြောတဲ့အခါ ပါးစပ် လှုပ်ပါတယ်။ ဘယ်တစ်ကောင်မဆို chat ထဲက Pet အဖြစ် ရွေးလို့ ရပါတယ်။', 'Character te khempeuh 3D pet suak hi.')],
    ['v109', L('Fluffy pets in the chat: a 3D pet (Star, Cloud, Bean or Puff) sits above the message box and acts out what you ask — a laptop for code, turning pages for the Bible, an easel for pictures, a thinking cloud for questions, tears when you are sad, jumps when you are happy, and it gets sleepy when you are away. Tap it to change or hide it (also in Settings › Fluffy pet in chat).', 'Chat ထဲမှာ Fluffy Pet: 3D Pet (Star, Cloud, Bean, Puff) က စာရိုက်တဲ့ box အပေါ်မှာ နေပြီး ခိုင်းတာကို လုပ်ပြပါတယ် — code ဆို laptop၊ ကျမ်းစာဆို စာမျက်နှာလှန်၊ ပုံဆွဲခိုင်းရင် ပုံဆွဲ၊ မေးခွန်းဆို တွေး၊ ဝမ်းနည်းရင် ငို၊ ပျော်ရင် ခုန်ပြီး ကြာကြာ မသုံးရင် အိပ်ငိုက်ပါတယ်။ နှိပ်ပြီး ပြောင်း/ဖျောက်လို့ ရပါတယ် (Settings › Chat ထဲက Fluffy Pet)။', 'Chat sungah Fluffy pet: na thu nget bangin a hih hi. Hen in a khel thei hi.')],
    ['v108', L('Offline Village (More › Offline Village): no internet in the village? On Android, phones close to each other connect by Bluetooth and Wi-Fi — one phone with internet answers for everyone, chats are passed on and the newest app can be shared. On the web, chats travel as a small file you can share and open.', 'အော့ဖ်လိုင်း ရွာ (More › အော့ဖ်လိုင်း ရွာ): ရွာမှာ Internet မရှိဘူးလား? Android မှာ အနီးက ဖုန်းတွေ Bluetooth/Wi-Fi နဲ့ ချိတ်ပြီး Internet ရှိတဲ့ ဖုန်းတစ်လုံးက အားလုံးအတွက် ဖြေပေးမယ်၊ chat တွေ ပို့နိုင်ပြီး app အသစ်ကိုလည်း ဖုန်းချင်း ပို့နိုင်တယ်။ Web မှာတော့ chat တွေကို ဖိုင်လေးအဖြစ် ပို့/ဖွင့်နိုင်တယ်။', 'Internet om lo khua ah zong phone te kithuah thei uh hi.')],
    ['v107', L('Projects understand your code: open a project and add a ZIP or your files under "Code". Every chat in that project knows the whole file map and reads only the files each question needs (secrets like .env are left out). Also: pay with PayPal or a card right on the Plans page in one tap, and trusted Zomi speakers can now review community fixes (Teach › Review).', 'Project က သင့် code ကို နားလည်ပြီ: Project ဖွင့်ပြီး "Code" မှာ ZIP ဒါမှမဟုတ် ဖိုင်တွေ ထည့်ပါ။ အဲဒီ project ထဲက chat တိုင်းက ဖိုင်စာရင်း အကုန်သိပြီး မေးခွန်းအလိုက် လိုတဲ့ ဖိုင်ပဲ ဖတ်မယ် (.env လို လျှို့ဝှက်ဖိုင် မပါ)။ နောက်ပြီး Plans စာမျက်နှာမှာ PayPal/Card နဲ့ တစ်ချက်နှိပ်ရုံ ငွေချေနိုင်ပြီ၊ ယုံကြည်ရတဲ့ ဇိုမီ စကားပြောသူတွေ community ပြင်ဆင်ချက်တွေကို စစ်ပေးနိုင်ပြီ (Teach › Review)။', 'Project in na code a thei hi.')],
    ['v104', L('Elder Voice Line (More › Elder Voice Line): parents and grandparents who do not type can talk to Zolai GPT. Send a voice note to the Telegram bot and it answers in words and by voice; when the phone line is on, add their numbers and they simply call. Also: if your email is not verified yet, the chat now has "Send the email again" and "I\'ve verified" buttons.', 'သက်ကြီး အသံ Line (More › သက်ကြီး အသံ Line): စာမရိုက်တတ်တဲ့ မိဘ၊ အဘိုးအဘွားတွေ Zolai GPT နဲ့ စကားပြောနိုင်ပြီ။ Telegram bot ကို voice ပို့ရင် စာရော အသံရော ပြန်ဖြေမယ်။ ဖုန်း line ဖွင့်ထားရင် သူတို့ နံပါတ်ကို ထည့်ပေးရုံနဲ့ ဖုန်းခေါ်ပြီး ပြောလို့ရမယ်။ နောက်ပြီး email verify မလုပ်ရသေးရင် chat ထဲမှာ "Email ပြန်ပို့" နဲ့ "Verify လုပ်ပြီးပြီ" ခလုတ်တွေ ပါလာပြီ။', 'Upa te aw line: Pu le Pi te in Zolai GPT tawh pau thei uh hi.')],
    ['v102', L('Code you can trust: when an answer has Python, Zolai GPT runs it in a sandbox first and shows whether it works (and the output). If it fails, it makes the smallest fix, runs it again and shows exactly what changed. When you paste code to fix, "Changes to your code" shows the edits line by line.', 'ယုံရတဲ့ code: အဖြေထဲ Python ပါရင် sandbox ထဲ အရင် run ကြည့်ပြီး အလုပ်လုပ်/မလုပ်နဲ့ output ကို ပြမယ်။ Error တက်ရင် အနည်းဆုံး ပြင်ပြီး ပြန် run ကာ ဘာပြင်လဲ ပြမယ်။ Code ထည့်ပြီး ပြင်ခိုင်းရင် "သင့် code မှာ ပြင်ထားတာ" မှာ တစ်ကြောင်းချင်း ကြည့်နိုင်တယ်။', 'Python code sandbox ah tawh masa a, a khial leh khel hi.')],
    ['v101', L('Sermon Live Room (More › Sermon Live Room): preach in Zomi, Burmese or English and the congregation scans a QR code to read it live in their own language — Burmese, English, Malay, Thai, Chinese or Zomi — with no sign-in, and can listen with their phone voice. At the end everyone gets a summary, the verses and small-group questions.', 'တရားဒေသနာ Live Room (More › တရားဒေသနာ Live): ဇိုမီ/မြန်မာ/အင်္ဂလိပ်လို ဟောရင် ပရိသတ်က QR scan ဖတ်ပြီး ကိုယ့်ဘာသာ (မြန်မာ၊ အင်္ဂလိပ်၊ မလေး၊ ထိုင်း၊ တရုတ်၊ ဇိုမီ) နဲ့ တိုက်ရိုက် ဖတ်/နားထောင်နိုင်တယ် — sign in မလို။ ပြီးရင် အကျဉ်းချုပ်၊ ကျမ်းချက်၊ အုပ်စု မေးခွန်းတွေ ရမယ်။', 'Thugenna Live Room: QR scan in amau pau in sim thei uh hi.')],
    ['v100', L('Regenerate with another engine: tap ↻ under an answer and choose Deep Reason, the Council or Insight for just that answer — your usual engine stays as it is.', 'တခြား engine နဲ့ ပြန်ဖြေ: အဖြေအောက်က ↻ ကို နှိပ်ပြီး Deep Reason၊ Council ဒါမှမဟုတ် Insight ကို ဒီအဖြေတစ်ခုအတွက်ပဲ ရွေးလို့ရပြီ။', 'Engine dang tawh dawng kik thei.')],
    ['v99', L('New Council engine: three experts — Expert, Critic and Practical — answer your question first, then one balanced answer weighs them and ends with a verdict. Open "Council notes" under the answer to see what each said.', 'Council engine အသစ်: Expert၊ Critic၊ Practical ကျွမ်းကျင်သူ ၃ ယောက် အရင်ဖြေပြီး သူတို့ အမြင်တွေကို ချိန်ဆကာ အဖြေတစ်ခုတည်းနဲ့ ဆုံးဖြတ်ချက် ပေးတယ်။ အဖြေအောက်က "ကောင်စီ မှတ်ချက်များ" မှာ တစ်ယောက်ချင်းစီ ဘာပြောလဲ ကြည့်လို့ရတယ်။', 'Council engine thak.')],
    ['v98', L('Studio brief: under a Nano Banana Pro picture, open "Studio brief" to see the art direction the Studio engine wrote for it — edit it and redraw, or copy it.', 'Studio brief: Nano Banana Pro ပုံအောက်မှာ Studio engine ရေးပေးခဲ့တဲ့ ပုံဆွဲ prompt ကို ဖွင့်ကြည့်ပြီး ပြင်ဆွဲ ဒါမှမဟုတ် copy လုပ်လို့ရပြီ။', 'Studio brief en in khel thei.')],
    ['v97', L('Auto engine: it picks Deep Reason for maths, code and decisions, Insight for "why" and big questions, and Standard for the rest. When Deep Reason\'s check finds a problem, tap "Fix the answer".', 'Auto engine: သင်္ချာ/code/ဆုံးဖြတ်ချက် ဆို Deep Reason၊ "ဘာကြောင့်" လို မေးခွန်းကြီးတွေဆို Insight၊ ကျန်တာ ပုံမှန် ကို ကိုယ်တိုင် ရွေးပေးတယ်။ Deep Reason စစ်ဆေးမှုက အမှားတွေ့ရင် "အဖြေကို ပြင်ပေး" ကို နှိပ်ပါ။', 'Auto engine le "Dawnna khel".')],
    ['v96', L('Deep Reason now checks itself: after the answer, a separate checking pass redoes the working and shows ✓ Checked, ⚠ a problem it found (with the fix) or ? when it cannot be verified. The model line under answers also names the engine.', 'Deep Reason က ကိုယ့်ကိုယ်ကို ပြန်စစ်တယ်: အဖြေပြီးရင် သီးခြား စစ်ဆေးမှုက တွက်ချက်ပုံကို ပြန်လုပ်ပြီး ✓ မှန်၊ ⚠ အမှားတွေ့ (အမှန်နဲ့)၊ ? အတည်ပြုမရ လို့ ပြတယ်။ အဖြေအောက်က model စာကြောင်းမှာ engine နာမည်လည်း ပါလာပြီ။', 'Deep Reason in amah le amah enkik hi.')],
    ['v95', L('Answer engines: open the model menu and choose Deep Reason (plans, solves step by step and checks itself) or Insight (nuanced, many-sided expert answers). They work on every plan with the models you already use — no extra keys. The Analysis Engine second opinion now comes from the Skeptic engine, and Nano Banana Pro pictures get a Studio art-direction brief first.', 'အဖြေ Engine တွေ: model menu ထဲမှာ Deep Reason (အဆင့်ဆင့် တွေး၊ ဖြေ၊ ပြန်စစ်) သို့မဟုတ် Insight (ရှုထောင့်စုံ ကျွမ်းကျင်သူ အဖြေ) ရွေးပါ။ Plan တိုင်းမှာ ရှိပြီး key အသစ် မလိုပါ။ Analysis Engine ရဲ့ ဒုတိယ အမြင်ကို Skeptic engine က ပေးပြီး Nano Banana Pro ပုံတွေကို Studio engine က အရင် art direction ချပေးတယ်။', 'Deep Reason le Insight engine; Skeptic le Studio engine.')],
    ['v94', L('Frontier models: GPT-6.3 Astra (Pro) and Claude Fable 5.2 (Ultra) in the model menu; Nano Banana Pro for sharper pictures with readable text. New Analysis Engine: any plan, idea or answer taken apart — claims rated, strengths, risks, the other side, blind spots, a score — with a second opinion from another AI.', 'ထိပ်တန်း model တွေ: GPT-6.3 Astra (Pro) နဲ့ Claude Fable 5.2 (Ultra)၊ ပုံပိုကြည်ပြီး စာပါတဲ့ ပုံအတွက် Nano Banana Pro။ Analysis Engine အသစ်: plan/အကြံ/အဖြေ ကို အချက်တစ်ချက်ချင်း၊ အားသာ/အန္တရာယ်၊ တခြားရှုထောင့်၊ အမှတ်နဲ့ သုံးသပ်ပြီး နောက် AI တစ်ခုရဲ့ ဒုတိယ အမြင်ပါ ပေးတယ်။', 'GPT-6.3 Astra, Claude Fable 5.2, Nano Banana Pro, Analysis Engine.')],
    ['v93', L('Swipe a chat in the menu: right to pin it, left to archive it (with Undo). Under each answer you now see the model and how long it took, like "Fast · 2.1s".', 'Menu ထဲက chat ကို ညာဘက်ပွတ်ရင် pin၊ ဘယ်ဘက်ပွတ်ရင် archive (ပြန်ယူလို့ရ)။ အဖြေအောက်မှာ model နဲ့ ကြာချိန် ("Fast · 2.1s") ပြပြီ။', 'Houlimna ziat in: taklam pin, veilam archive.')],
    ['v92', L('While it works, the answer shows what it is really doing: the Google search it runs, then how many sites it is reading. Above the answer, "Searched: …" lists the searches; tap it for the sources.', 'အဖြေရေးနေစဉ် တကယ်လုပ်နေတာကို ပြမယ်: ဘာကို Google မှာ ရှာနေလဲ၊ site ဘယ်နှခု ဖတ်နေလဲ။ အဖြေအပေါ်မှာ "ရှာခဲ့တာ: …" ပြပြီး နှိပ်ရင် source တွေ ကြည့်လို့ရ။', 'A sem lai te: zonna le site sim lai.')],
    ['v91', L('Answers like Wikipedia: key names and places are blue links; tap one for a short Wikipedia summary. Sentences from the web get [1] numbers; tap one to see the site and what it supports.', 'Wikipedia လို အဖြေ: အရေးကြီး နာမည်၊ နေရာတွေက အပြာရောင် link ဖြစ်ပြီး နှိပ်ရင် Wikipedia အကျဉ်း ပြမယ်။ Web က လာတဲ့ စာကြောင်းနောက်မှာ [1] နံပါတ် ပါပြီး နှိပ်ရင် ဘယ် site ကလဲ၊ ဘာကို ထောက်ခံလဲ ပြမယ်။', 'Wikipedia bang dawnna: min thupi te link, [1] te source.')],
    ['v90', L('Answers: numbered steps become a checklist you can tick, tips and warnings show as coloured boxes, Regenerate can try a Faster or Smarter model once, and a double-tap on an answer copies it (phone).', 'အဖြေ: အဆင့်တွေကို tick ချလို့ရတဲ့ checklist ဖြစ်လာပြီ၊ Tip နဲ့ သတိပေးချက်တွေ အရောင်ဘောင်နဲ့ ပြမယ်၊ ပြန်ဖြေ ခလုတ်မှာ ပိုမြန်/ပိုတော် model နဲ့ တစ်ခါ စမ်းလို့ရ၊ အဖြေကို နှစ်ချက်နှိပ်ရင် copy ကူး (ဖုန်း)။', 'Dawnna: khalam te tick thei, tip le lauhuai te mel tawh.')],
    ['v89', L('Bible people: in the Bible menu, short profiles of 16 main people (Abraham to Paul), each with a mini-timeline and Read buttons, plus the family line from Abraham to Jesus.', 'ကျမ်းစာ လူပုဂ္ဂိုလ်များ: Bible menu မှာ အာဗြဟံမှ ပေါလုအထိ အဓိက လူ ၁၆ ယောက်ရဲ့ အကြောင်း၊ အချိန်ဇယားငယ်နဲ့ ဖတ်ရန် ခလုတ်တွေ၊ အာဗြဟံမှ ယေရှုအထိ မျိုးရိုးစဉ်လည်း ပါတယ်။', 'Lai Siangtho mite: mi thupi 16 te tangthu.')],
    ['v88', L('Gospel harmony: in the Bible menu, see the same events in Matthew, Mark, Luke and John side by side. Tap a reference to read it.', 'ခရစ်ဝင် နှိုင်းယှဉ်: Bible menu မှာ မဿဲ၊ မာကု၊ လုကာ၊ ယောဟန် တို့ရဲ့ တူညီတဲ့ အဖြစ်အပျက်တွေကို ဘေးချင်းယှဉ်ကြည့်နိုင်ပြီ။ ကျမ်းညွှန်းကို နှိပ်ရင် ဖတ်လို့ရ။', 'Lungdam thu li kizui: Matthai, Marka, Luka, Johan thu kibang te.')],
    ['v87', L('Context bar: under the chat name, chips show what the AI uses in this chat (project, Memory, Knowledge, Team, Web). Tap one to switch it off for this chat only.', 'Context bar: chat နာမည်အောက်မှာ AI က ဒီ chat မှာ ဘာတွေ သုံးနေလဲ (project, Memory, Knowledge, Team, Web) ပြတယ်။ နှိပ်ရင် ဒီ chat မှာပဲ ပိတ်လို့ရ။', 'AI in a zat te en thei, off thei.')],
    ['v86', L('Timeline scrubber: in a long chat, drag the dotted rail on the right edge to jump between your questions; a bubble shows which one you are on.', 'Timeline scrubber: chat ရှည်ရင် ညာဘက်အစွန်းက အစက်တန်းကို ဆွဲပြီး မေးခွန်းတွေကြား ခုန်လို့ရ။ ဘယ်မေးခွန်းလဲဆိုတာ bubble နဲ့ ပြတယ်။', 'Houlimna sau ah a dotna te kikal ah tawm thei.')],
    ['v85', L('Chat options: in a chat’s ⋮ menu, pick answer length, tone, answer language and web search for that chat only.', 'Chat options: chat ရဲ့ ⋮ menu ထဲမှာ အဲဒီ chat အတွက်ပဲ အဖြေအရှည်၊ ပုံစံ၊ ဘာသာ၊ web search ကို ရွေးလို့ရပြီ။', 'Houlimna khat ciat adingin options.')],
    ['v84', L('Haptics: on phones, a light tick when you send, when you stop and when an answer ends. Turn it off in Profile › Vibrate on send and answer.', 'Haptics: ဖုန်းမှာ ပို့တဲ့အချိန်၊ ရပ်တဲ့အချိန်နဲ့ အဖြေပြီးတဲ့အချိန် နည်းနည်း တုန်ခါတယ်။ Profile ထဲမှာ ပိတ်လို့ရတယ်။', 'Thot ciangin ling.')],
    ['v83', L('Offline queue: a question you send without internet waits (⏳) and goes out by itself when you are back online.', 'Offline queue: အင်တာနက် မရှိချိန် ပို့တဲ့ မေးခွန်းက ⏳ နဲ့ စောင့်ပြီး အင်တာနက် ပြန်ရရင် အလိုလို ပို့ပေးတယ်။', 'Internet om kik ciangin thot ding.')],
    ['v82', L('Archive now has Undo for 5 seconds, like delete. On Android, deleting a chat also gives Undo instead of asking “Are you sure?”.', 'Archive လုပ်ရင်လည်း ၅ စက္ကန့်အတွင်း ပြန်ယူ (Undo) လို့ရပြီ။ Android မှာ chat ဖျက်ရင်လည်း "သေချာလား" မမေးတော့ဘဲ Undo ပြတယ်။', 'Archive zong Lakkik thei.')],
    ['v81', L('Bible timeline: each era now shows what the world around was doing, from Egypt and Babylon to Persia, Greece and Rome.', 'ကျမ်းစာ အချိန်ဇယား: ခေတ်တိုင်းမှာ အီဂျစ်၊ ဗာဗုလုန်ကနေ ပါရှား၊ ဂရိ၊ ရောမ အထိ ကမ္ဘာ့အခြေအနေကို ယှဉ်ပြတယ်။', 'Hunbawl: hun khempeuh ah leitung thute zong en thei.')],
    ['v80', L('Bible maps, then and now: switch to Today’s countries to see modern borders over the journey. Tap a place to see what else happened there, from the other journeys.', 'Bible maps: "ယနေ့ နိုင်ငံများ" ကို နှိပ်ရင် ယနေ့ နယ်နိမိတ်တွေကို ခရီးစဉ်ပေါ်မှာ ပြတယ်။ နေရာတစ်ခုကို နှိပ်ရင် အဲဒီမှာ ဖြစ်ခဲ့တဲ့ တခြား အဖြစ်အပျက်တွေကို ပြတယ်။', 'Bible map: tu hun gamte zong en thei.')],
    ['v79', L('Bible maps: in the Bible ⋯ menu, watch Abraham, the Exodus, the exile, Jesus and Paul travel across a real map. Each stop has a caption and a Read button that opens the verse.', 'Bible maps: သမ္မာကျမ်း ⋯ menu ထဲမှာ အာဗြဟံ၊ ထွက်မြောက်ရာ၊ သုံ့ပန်းဘဝ၊ ယေရှုနဲ့ ပေါလု ခရီးတွေကို မြေပုံပေါ်မှာ လှုပ်ရှားပြီး ကြည့်လို့ရ။ နေရာတိုင်းမှာ Read ခလုတ်နဲ့ ကျမ်းပိုဒ်ကို ဖွင့်တယ်။', 'Bible map: Abraham, Paul te khualzinna map tungah en thei.')],
    ['v78', L('Branch map: a chat you branched shows ⋯ › Branches, a tree of every branch and where each one went its own way. Deep Research now cross-checks its sources on every paid plan and marks claims that only one source supports as uncertain.', 'Branch map: ခွဲဆက်ထားတဲ့ chat မှာ ⋯ › Branches နဲ့ branch အားလုံးကို သစ်ပင်ပုံ ကြည့်လို့ရ။ Deep Research က plan တိုင်းမှာ source တွေကို ပြန်စစ်ပြီး source တစ်ခုတည်းပဲ ထောက်ခံတာကို (uncertain) လို့ ပြတယ်။', 'Zomna te thingkung bang in en thei.')],
    ['v77', L('Ask my chats (Tools › Ask & research): find anything you talked about before and get an answer from your own chats, with [1] [2] links. Searching stays on your device.', 'ကိုယ့် chat တွေကို မေး (Tools): အရင်က ပြောခဲ့တာ ရှာပြီး ကိုယ့် chat တွေကနေ အဖြေ ရယူ။ ရှာတာက ကိုယ့်စက်ပေါ်မှာပဲ။', 'Ka chat te dong: ma-in na gen te zong in, dawnna ngah in.')],
    ['v76', L('Zomi Dictionary (Tools › Yours): add Zomi words with their meaning and vote on new ones. Approved words teach Zolai GPT right away.', 'Zomi အဘိဓာန် (Tools): Zomi စကားလုံးနဲ့ အဓိပ္ပာယ် ထည့်ပြီး အသစ်တွေကို vote ပေးပါ။ အတည်ပြုတဲ့ စကားလုံးကို Zolai GPT က ချက်ချင်း သုံးမယ်။', 'Zolai Laibu: kammal koih in, vote in. A pom kammal te Zolai GPT in zang pah ding.')],
    ['v75', L('Mini-apps in answers: ask for a calculator, quiz, checklist or converter and use it right in the chat. It runs locked down, with no internet access.', 'အဖြေထဲမှာ Mini-app: calculator၊ quiz၊ checklist စတာတွေ တောင်းပြီး chat ထဲမှာပဲ တန်းသုံးလို့ရပြီ။ Internet မချိတ်ဘဲ လုံခြုံစွာ run တယ်။', 'Dawnna sungah mini-app: calculator, quiz, checklist ngen in, chat sungah zang thei.')],
    ['v74', L('Notebook is now in Tools › Yours, on the web and in the Android app. Android also gets Pin to Notebook and Change this answer, like the web.', 'Notebook ကို Tools › ကိုယ်ပိုင် ထဲ ထည့်ပြီ (web နဲ့ Android နှစ်ခုလုံး)။', 'Notebook Tools ah om ta.')],
    ['v73', L('Offline AI (Tools › Connect): answers without internet, using Chrome\u2019s built-in AI or the same offline model as the Android app.', 'Offline AI (Tools): Internet မရှိလည်း ဖြေပေးတယ်။ Chrome ရဲ့ built-in AI (သို့) Android app နဲ့ အတူတူ offline model ကို သုံးတယ်။', 'Offline AI: internet om lo in dawng thei.')],
    ['v72', L('Bible Class (Tools › Yours): start a class from a ready course, share the code, read lessons and take quizzes together; the teacher sees the scores.', 'ကျမ်းစာ အတန်း (Tools): course ရွေးပြီး class ဖွင့်၊ code မျှဝေ၊ သင်ခန်းစာ ဖတ်ပြီး quiz ဖြေ။ ဆရာက အမှတ် ကြည့်လို့ရ။', 'Lai Siangtho sang: sang hong in, code hawm in, quiz dawng khawm un.')],
    ['v71', L('Rumor Check: share the result (verdict, summary and sources) back to the group where the rumor came from.', 'ကောလာဟလ စစ်: ရလဒ်ကို ကောလာဟလ ရောက်လာတဲ့ group ထဲ ပြန်မျှဝေလို့ရ။', 'Thu kician: a tawpna hawm thei.')],
    ['v70', L('Document Helper: add a deadline to your calendar, and draft a reply in Malay, English, Thai or Burmese.', 'စာရွက်စာတမ်း အကူ: နောက်ဆုံးရက်ကို calendar ထဲ ထည့်၊ Malay/English/Thai/မြန်မာ ပြန်စာ ရေးခိုင်း။', 'Laikhak huhna: ni calendar ah koih, dawnna laikhak gelh.')],
    ['v69', L('Family Tree (Tools › Yours): tell your family history and Zolai GPT draws the tree; ask how people are related.', 'မျိုးရိုးပင် (Tools): မိသားစု သမိုင်း ပြောရင် မျိုးရိုးပင် ဆွဲပေး၊ ဘာတော်လဲ မေးလို့ရ။', 'Khang: na khang tangthu gen in, khang hong bawl ding.')],
    ['v68', L('Check the facts: on any answer, open ⋯ › Check the facts to see which claims the web supports, with sources.', 'အချက်အလက် စစ်: အဖြေတိုင်းမှာ ⋯ › အချက်အလက် စစ် နှိပ်ရင် ဘယ်အချက်တွေ web က ထောက်ခံလဲ ရင်းမြစ်နဲ့ ပြ။', 'Thu kician: dawnna ah ⋯ › Thu kician.')],
    ['v67', L('Document Helper (Tools): take a photo of a letter, form or bill and get it explained simply, with deadlines and what to do.', 'စာရွက်စာတမ်း အကူ (Tools): စာ၊ form၊ ဘေလ်ကို ဓာတ်ပုံရိုက်ပြီး ရိုးရိုး ရှင်းပြချက်၊ နောက်ဆုံးရက်နဲ့ လုပ်ရမယ့်အရာ ရ။', 'Laikhak huhna: lim la in, gen sak ding.')],
    ['v66', L('Rumor Check (Tools): paste a forwarded message and see what is true, false or not proven, claim by claim, with sources.', 'ကောလာဟလ စစ် (Tools): ရလာတဲ့ စာကို ထည့်ပြီး မှန်/မှား/မသေချာ ကို တစ်ချက်ချင်း ရင်းမြစ်နဲ့ ကြည့်။', 'Thu kician: na thu ngah dik maw en in.')],
    ['v65', L('News alerts: follow up to 5 words or places (🔔 in News). New stories that mention them show at the top of News, and the phone app gets a notification.', 'သတင်း သတိပေးချက်: စကားလုံး/နေရာ ၅ ခုအထိ လိုက်ကြည့် (News ထဲက 🔔)။ ပါလာတဲ့ သတင်းအသစ်ကို News ထိပ်မှာပြ၊ ဖုန်း app ကို အသိပေး။', 'Thu kiphawkna: kammal 5 dong zui thei.')],
    ['v64', L('Share a chat as a read-only link (chat menu → Share chat). Anyone with the link can read it; see and delete your links any time.', 'Chat ကို ဖတ်ရုံ link နဲ့ မျှဝေနိုင်ပြီ (Chat menu → Share chat)။ Link ရှိသူ ဖတ်နိုင်၊ ကိုယ့် link တွေကို ကြည့်/ဖျက်နိုင်။', 'Chat link tawh hawm thei.')],
    ['v63', L('News story page: tap a story to see what each source says, how it unfolded and what is not known yet, with every source linked.', 'သတင်း စာမျက်နှာ: သတင်းကို နှိပ်ရင် ရင်းမြစ်တစ်ခုချင်း ဘာပြောလဲ၊ ဖြစ်စဉ်၊ မသိရသေးတာတွေကို ရင်းမြစ်လင့်ခ်တွေနဲ့ ပြ။', 'Thuthak: source khat ciat in bang gen hiam, a tawntung le theih nailoh te.')],
    ['v62', L('Family: Ultra owners can share Ultra with up to 5 people (Profile → Family). Each member gets a monthly amount of the owner\'s credits; the owner sees how much was used, never the chats.', 'မိသားစု: Ultra ပိုင်ရှင်တွေ လူ ၅ ယောက်အထိ Ultra မျှသုံးနိုင် (Profile → Family)။ တစ်ဦးချင်း လစဉ် credit ပမာဏ သတ်မှတ်ပေးနိုင်ပြီး သုံးတဲ့ပမာဏပဲ မြင်ရ၊ chat မမြင်ရ။', 'Innkuan: Ultra mi 5 tawh hawm thei.')],
    ['v61', L('Ultra: Deep Research goes deeper (8 parts, 10 sources each) and cross-checks the sources before writing; agents up to 10 steps with 4 background jobs and 10 scheduled agents; priority when the server is busy; a monthly fair-use meter in Usage; a gold ring and two extra chat colours.', 'Ultra: Deep Research ပိုနက် (အပိုင်း ၈၊ source ၁၀ စီ) ပြီး မရေးခင် source တွေကို ပြန်စစ်၊ Agent ၁၀ ဆင့်၊ နောက်ကွယ် job ၄ ခု၊ အချိန်ဇယား agent ၁၀ ခု၊ server များချိန် ဦးစားပေး၊ Usage မှာ လစဉ် fair-use meter၊ ရွှေကွင်းနဲ့ အရောင် ၂ မျိုး။', 'Ultra a thuk zaw hi.')],
    ['v60', L('Agent can work in the background: close the app and get a notification when it is done, follow it from any device, stop it any time. Ready-made jobs (find a job, plan a church event, compare prices, Bible study pack), and scheduled tasks can run as an Agent.', 'Agent ကို နောက်ကွယ်မှာ run လို့ရပြီ: App ပိတ်ထားလည်း ဆက်လုပ်ပြီး ပြီးရင် အသိပေး၊ ဘယ်စက်ကနေမဆို ကြည့်/ရပ်လို့ရ။ အသင့်သုံး job (အလုပ်ရှာ၊ ဘုရားကျောင်းပွဲ၊ ဈေးနှိုင်း၊ ကျမ်းစာလေ့လာ) နဲ့ အချိန်ဇယား task ကို Agent အဖြစ် run နိုင်။', 'Agent in nunglam ah a sem thei hi.')],
    ['v59', L('Agent shows its plan first: change the steps, see the cost and set a limit before it starts. It checks its own work, drafts emails and calendar events for you to approve, and Plugins shows every time a connected account was read.', 'Agent က အစီအစဉ်ကို အရင်ပြ: အဆင့်ပြင်၊ ကုန်ကျစရိတ်ကြည့်၊ limit သတ်မှတ်ပြီးမှ စ။ ကိုယ့်အလုပ်ကို ပြန်စစ်၊ email နဲ့ ပြက္ခဒိန်ပွဲကို မူကြမ်းရေးပေးပြီး သင်ခွင့်ပြုမှ လုပ်။ ချိတ်ထားတဲ့ account ကို ဖတ်တိုင်း Plugins မှာ မှတ်တမ်းပြ။', 'Agent in a ngeina masa in a lak hi; na phal ciang bek a sem hi.')],
    ['v58', L('Live: talk over it to interrupt, a soft chime when it heard you, a call timer, quicker short replies, and every call saved as a chat.', 'Live: ကြားဖြတ်ပြောရင် ရပ်ပြီး နားထောင်၊ ကြားပြီဆို အသံလေးမြည်၊ ပြောချိန်ပြ၊ တိုတိုပြောရင် ပိုမြန်၊ ပြောပြီးတာကို chat အဖြစ် သိမ်း။', 'Live: a gen lai in gen leh tawp hi, hun ki lang, houlimna chat in koih hi.')],
    ['v57', L('Help improve Zolai GPT (opt-in): your ratings, edits and better answers teach it; see and delete what you gave. "Fix the Zomi" on any answer.', 'Zolai GPT ကို ကူညီ (ကိုယ်တိုင်ဖွင့်): အမှတ်၊ ပြင်ဆင်ချက်၊ အဖြေကောင်းတွေက သင်ပေး၊ ပေးထားတာ ကြည့်/ဖျက်လို့ရ။ "Zomi ကို ပြင်" လုပ်လို့ရ။', 'Zolai GPT huh (na deih leh): na khelna te in a huh hi.')],
    ['v56', L('Instant answers: a question that means the same as a recent one is answered at once (⚡); Regenerate always makes a new one', 'ချက်ချင်းအဖြေ: အဓိပ္ပာယ်တူ မေးခွန်းကို ချက်ချင်းဖြေ (⚡)၊ Regenerate ဆိုရင် အသစ်အမြဲ', 'Pai pah dawnna (⚡); Regenerate in a thak')],
    ['v55', L('Bible cross references: tap a verse, then Cross-refs for a map of linked verses; tap one to jump there', 'ကျမ်းစာ ဆက်စပ်ကျမ်းချက်: ကျမ်းချက်နှိပ် → ဆက်စပ်၊ map ပေါ်က တစ်ခုနှိပ်ရင် အဲဒီကို ရောက်', 'Lai Siangtho kizom: tang hen in, Kizom ah map; hen leh tua ah tung')],
    ['v54', L('Living cards: weather, exchange rates, crypto and stock prices and air quality refresh themselves when you reopen a chat', 'Living cards: ရာသီဥတု၊ ငွေလဲနှုန်း၊ ဈေးနှုန်း၊ လေထု card တွေ chat ပြန်ဖွင့်ရင် အလိုလို update', 'Living cards: chat na hong kik ciangin amah in update hi')],
    ['v53', L('Tap any word in an answer: meaning here, English / Burmese / Zomi, how to say it, Ask about this', 'အဖြေထဲက စကားလုံး နှိပ်ရင် အဓိပ္ပာယ်၊ English/မြန်မာ/Zomi၊ အသံထွက်၊ ဒီအကြောင်းမေး', 'Dawnna sung kammal hen in: a deihna, English/Kawlpau/Zolai')],
    ['v52', L('Zoomable answers: long answers open short; tap Deeper for the outline, then all', 'အဖြေရှည်တွေကို အတိုအရင်ပြ၊ Deeper နှိပ်ရင် အဓိကချက်၊ ပြီးရင် အပြည့်', 'Dawnna sau te a tom in kilang; Deeper ah a thupi, tua khit a bup')],
    ['v51', L('Admin speed dashboard: time to first word per model; faster long chats', 'Admin speed dashboard: model တစ်ခုစီ ပထမစကားလုံး ရောက်ချိန်၊ chat ရှည်တွေ ပိုမြန်', 'Admin speed dashboard; chat sau te a manlang zaw hi')],
    ['v50', L('Coding class (Python, Web, Android, SQL); news from many sources in one card', 'Coding သင်တန်း (Python၊ Web၊ Android၊ SQL)၊ သတင်းရင်းမြစ် အများကို card တစ်ခုတည်းမှာ', 'Coding sinna; thuthak source tampi card khat ah')],
    ['v49', L('Swipe an answer to read it in English, Burmese or Zomi; Bible side by side', 'အဖြေကို ပွတ်ဆွဲပြီး ဘာသာပြောင်း၊ Bible ယှဉ်ဖတ်', 'Dawnna khoih in pau khel, Bible kiteh in sim')],
    ['v48', L("Settings in clear groups, What's new", 'Settings အုပ်စုသစ်၊ အသစ်တွေ', 'Settings, A thak te')],
    ['v47', L('Maths formulas, Python Run, Bible reading plans', 'သင်္ချာ ပုံသေနည်း၊ Python Run၊ Bible ဖတ်ရှုမှု plan', 'Maths, Python Run, Bible simna plan')],
    ['v46', L('Code cards: colours, line numbers, Run, Preview, Explain', 'Code card: အရောင်၊ နံပါတ်၊ Run၊ Preview၊ ရှင်းပြ', 'Code card: Run, Preview, Genna')],
    ['v45', L('Verse of the day, Bible streak, read-along, AI personality', 'ယနေ့ ကျမ်းချက်၊ Bible streak၊ Read-along၊ AI ပုံစံ', 'Tuni Lai Siangtho, streak, read-along, AI ziadan')],
    ['v44', L('Intent preview, Profile credits ring and stats, export my data', 'Intent preview၊ Profile credits ring၊ data ထုတ်ယူ', 'Intent preview, Profile, data la khia')],
    ['v43', L('Today in 60 seconds, Notebook, selection bar, question scrubber', 'ဒီနေ့ ၆၀ စက္ကန့်၊ Notebook၊ စာရွေး bar၊ Scrubber', 'Tuni seconds 60, Notebook, scrubber')],
    ['v42', L('Search everything (Ctrl+K), change answer, undo delete, Bible timeline', 'အားလုံး ရှာ (Ctrl+K)၊ အဖြေ ပြင်၊ Undo၊ Bible timeline', 'Khempeuh zong, Undo, Bible hunbawl')],
  ];
  w.innerHTML = `<h3>${esc(L("What's new", 'အသစ်တွေ', 'A thak te'))}</h3>` + items.map(([v, t]) => `<div class="vrow" style="cursor:default"><span><b>${esc(v)}</b><small>${esc(t)}</small></span></div>`).join('');
  A.openSheet(w);
}
// Export my data: chats, saved info, notebook, projects and bookmarks, as one JSON file.
function exportData() {
  const out = { app: 'Zolai GPT web', exported: new Date().toISOString(), account: A.user()?.email || '', data: {} };
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('zgapp-')) { try { out.data[k] = JSON.parse(localStorage.getItem(k)); } catch { out.data[k] = localStorage.getItem(k); } } } } catch {}
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
  a.download = `zolai-gpt-data-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function savedInfo(after) {
  const w = document.createElement('div');
  const list = store.get('zgapp-saved', []);
  w.innerHTML = `<h3>${esc(L('Saved info', 'မှတ်ထားတာ', 'Kikhol thu te'))}</h3><p class="muted" style="margin:0 4px 12px">${esc(L('Things Zolai GPT should remember about you in every chat.', 'Chat တိုင်းမှာ Zolai GPT မှတ်ထားရမယ့် အချက်။', 'Houlimna khempeuh ah Zolai GPT in a theih ding na thu te.'))}</p><div class="sv"></div><div class="sv-add"><input placeholder="e.g. I am a pastor in Tedim"><button class="btn dark">+</button></div>`;
  const draw = () => { $('.sv', w).innerHTML = ''; store.get('zgapp-saved', []).forEach((t, i) => { const r = document.createElement('div'); r.className = 'sv-row'; r.innerHTML = `<span>${esc(t)}</span><button class="icon-btn small">${IC.trash}</button>`; r.querySelector('button').onclick = () => { const l = store.get('zgapp-saved', []); l.splice(i, 1); store.set('zgapp-saved', l); A.memoryChanged?.(); draw(); after(); }; $('.sv', w).append(r); }); };
  $('.sv-add button', w).onclick = () => { const i = $('.sv-add input', w); const t = i.value.trim(); if (!t) return; store.set('zgapp-saved', [...store.get('zgapp-saved', []), t].slice(-50)); A.memoryChanged?.(); i.value = ''; draw(); after(); };
  if (A.memorySwitches) w.insertBefore(A.memorySwitches(after), $('.sv', w));
  draw(); A.openSheet(w);
}
