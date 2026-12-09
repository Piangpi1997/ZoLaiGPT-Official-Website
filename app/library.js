// Images (your library) and Projects for the web app, like the Android app.
// Images live in this browser's IndexedDB (they are too big for localStorage);
// projects live in localStorage, and a project's chats are ordinary chats tagged with it.
import { openView, closeView } from './features.js?v=39';
import { openImageViewer } from './imgedit.js?v=39';

let A = {};
export function initLibrary(helpers) { A = helpers; }
const L = (en, my, zom) => ({ en, my, zom })[A.lang?.()] || en;
const esc = (s) => A.esc(String(s ?? ''));

// ---------- Image store ----------
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((ok, no) => {
    const r = indexedDB.open('zgapp-media', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('imgs', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  return dbp;
}
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('imgs', mode); const s = t.objectStore('imgs'); const r = fn(s); t.oncomplete = () => ok(r?.result); t.onerror = () => no(t.error); }); };
/** Keep a picture Zolai GPT made, so it shows in Images. */
export function keepImage(src, prompt = '') {
  if (!/^data:image\//.test(src || '')) return;
  tx('readwrite', (s) => s.put({ id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), src, prompt: String(prompt).slice(0, 400), at: Date.now() })).catch(() => {});
}
const allImages = () => tx('readonly', (s) => s.getAll()).then((a) => (a || []).sort((x, y) => y.at - x.at)).catch(() => []);
const dropImage = (id) => tx('readwrite', (s) => s.delete(id)).catch(() => {});

const SV = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = {
  img: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9 8.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  dots: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
};

// ---------- Images ----------
export function openLibrary() {
  openView(L('Images', 'ပုံများ', 'Limte'), (body) => {
    let filter = 'all', items = [], q = '';
    body.innerHTML = `<div class="page lb">
      <div class="lb-hero"><div><b>${esc(L('Your pictures', 'သင့်ပုံများ', 'Na limte'))}</b><small>${esc(L('Everything Zolai GPT drew for you, kept on this device.', 'Zolai GPT ဆွဲပေးခဲ့တဲ့ ပုံအားလုံး၊ ဒီ device မှာ သိမ်းထားပါတယ်။', 'Zolai GPT in na adingin a bawl limte.'))}</small></div>
        <button class="lb-new">${SV(IC.spark)} ${esc(L('Create', 'ဖန်တီး', 'Bawl'))}</button></div>
      <div class="lb-bar"><input class="lb-q" type="search" placeholder="${esc(L('Search by what you asked…', 'တောင်းခဲ့တာနဲ့ ရှာ…', 'Na nget tawh zong…'))}">
        <div class="lb-chips"><button data-f="all" class="on">${esc(L('All', 'အားလုံး', 'Khempeuh'))}</button><button data-f="week">${esc(L('This week', 'ဒီအပတ်', 'Hih kal'))}</button><button data-f="month">${esc(L('This month', 'ဒီလ', 'Hih kha'))}</button></div></div>
      <div class="lb-grid"></div></div>`;
    const grid = body.querySelector('.lb-grid');
    const draw = () => {
      const now = Date.now(), day = 864e5;
      const shown = items.filter((i) => (filter === 'week' ? now - i.at < 7 * day : filter === 'month' ? now - i.at < 31 * day : true) && (!q || i.prompt.toLowerCase().includes(q)));
      if (!shown.length) {
        grid.className = 'lb-grid empty';
        grid.innerHTML = `<div class="lb-empty"><span>${SV(IC.img)}</span><b>${esc(items.length ? L('Nothing matches', 'ကိုက်တာ မရှိပါ', 'Kituak om lo') : L('No pictures yet', 'ပုံ မရှိသေးပါ', 'Lim om nai lo'))}</b>
          <small>${esc(L('Describe a picture and Zolai GPT draws it. It will show up here.', 'လိုချင်တဲ့ ပုံကို ပြောပြရင် Zolai GPT က ဆွဲပေးပြီး ဒီမှာ ပေါ်ပါမယ်။', 'Lim gen in, Zolai GPT in bawl ding hi.'))}</small>
          <button class="lb-new2">${SV(IC.spark)} ${esc(L('Create an image', 'ပုံ ဖန်တီး', 'Lim bawl'))}</button></div>`;
        grid.querySelector('.lb-new2').onclick = create;
        return;
      }
      grid.className = 'lb-grid';
      grid.replaceChildren(...shown.map((i) => {
        const b = document.createElement('button'); b.className = 'lb-tile';
        b.innerHTML = `<img alt="" loading="lazy"><span class="lb-cap"></span><i class="lb-del" title="Delete">${SV(IC.trash)}</i>`;
        b.querySelector('img').src = i.src; b.querySelector('.lb-cap').textContent = i.prompt;
        b.onclick = (e) => {
          if (e.target.closest('.lb-del')) {
            if (!confirm(L('Delete this picture?', 'ဒီပုံကို ဖျက်မလား?', 'Hih lim phiat ding maw?'))) return;
            dropImage(i.id); items = items.filter((x) => x !== i); draw(); return;
          }
          openImageViewer(i.src, { L, toast: A.toast });
        };
        return b;
      }));
    };
    const create = () => { closeView(); A.startImage?.(); };
    body.querySelector('.lb-new').onclick = create;
    body.querySelector('.lb-q').oninput = (e) => { q = e.target.value.trim().toLowerCase(); draw(); };
    body.querySelectorAll('.lb-chips button').forEach((b) => b.onclick = () => { filter = b.dataset.f; body.querySelectorAll('.lb-chips button').forEach((x) => x.classList.toggle('on', x === b)); draw(); });
    allImages().then((a) => { items = a; draw(); });
  }, 'studio-view');
}

// ---------- Projects ----------
const COLORS = ['#5B8DEF', '#8E6CFF', '#E0457B', '#FF8A3D', '#1FAE7A', '#0E9FB0', '#D4A017', '#6B7280'];
const EMOJI = ['📁', '📚', '⛪', '💼', '🎓', '🧪', '✍️', '💡', '🌾', '🏥', '🎵', '🛠️'];
const key = () => 'zgapp-projects-' + (A.user?.()?.uid || 'x');
const load = () => { try { return JSON.parse(localStorage.getItem(key()) || '[]'); } catch { return []; } };
const save = (list) => { try { localStorage.setItem(key(), JSON.stringify(list)); } catch {} };
export const projectList = load;

function projectSheet(p, done) {
  const isNew = !p;
  p = p || { id: 'p' + Date.now().toString(36), name: '', emoji: '📁', color: COLORS[0], instructions: '', updated: Date.now() };
  const box = document.createElement('div'); box.className = 'pj-sheet';
  box.innerHTML = `<h3>${esc(isNew ? L('New project', 'Project အသစ်', 'Project thak') : L('Edit project', 'Project ပြင်', 'Project khel'))}</h3>
    <div class="pj-prev"><span class="pj-ic"></span><input class="pj-name" maxlength="60" placeholder="${esc(L('Project name', 'Project နာမည်', 'Project min'))}"></div>
    <div class="pj-lbl">${esc(L('Icon', 'Icon', 'Icon'))}</div><div class="pj-emo">${EMOJI.map((e) => `<button data-e="${e}">${e}</button>`).join('')}</div>
    <div class="pj-lbl">${esc(L('Colour', 'အရောင်', 'Meel'))}</div><div class="pj-col">${COLORS.map((c) => `<button data-c="${c}" style="background:${c}"></button>`).join('')}</div>
    <div class="pj-lbl">${esc(L('Instructions for every chat in it', 'အထဲက chat တိုင်းအတွက် ညွှန်ကြားချက်', 'A sung houlimna khempeuh adingin thuhilh'))}</div>
    <textarea class="pj-ins" rows="5" maxlength="4000" placeholder="${esc(L('e.g. You help me write Sunday sermons in Tedim. Keep answers short and cite verses.', 'ဥပမာ - တနင်္ဂနွေ တရားဒေသနာ ရေးဖို့ ကူညီပါ။ အတိုချုပ် ဖြေပြီး ကျမ်းချက် ကိုးကားပါ။', 'Entekna: Sunday thugenna gelh dingin hong huh in.'))}"></textarea>
    <button class="pj-save">${esc(isNew ? L('Create project', 'Project ဖန်တီး', 'Project bawl') : L('Save', 'သိမ်း', 'Khol'))}</button>`;
  const ic = box.querySelector('.pj-ic'), name = box.querySelector('.pj-name'), ins = box.querySelector('.pj-ins');
  name.value = p.name; ins.value = p.instructions;
  const paint = () => {
    ic.textContent = p.emoji; ic.style.background = p.color;
    box.querySelectorAll('.pj-emo button').forEach((b) => b.classList.toggle('on', b.dataset.e === p.emoji));
    box.querySelectorAll('.pj-col button').forEach((b) => b.classList.toggle('on', b.dataset.c === p.color));
  };
  box.querySelectorAll('.pj-emo button').forEach((b) => b.onclick = () => { p.emoji = b.dataset.e; paint(); });
  box.querySelectorAll('.pj-col button').forEach((b) => b.onclick = () => { p.color = b.dataset.c; paint(); });
  box.querySelector('.pj-save').onclick = () => {
    if (!name.value.trim()) { name.focus(); return; }
    p.name = name.value.trim(); p.instructions = ins.value.trim(); p.updated = Date.now();
    const list = load().filter((x) => x.id !== p.id); list.unshift(p); save(list);
    A.closeSheet(); done?.(p);
  };
  paint(); A.openSheet(box); setTimeout(() => isNew && name.focus(), 250);
}

const gemOf = (p) => ({ name: p.name, emoji: p.emoji, instructions: p.instructions || `This chat is part of the project "${p.name}".`, project: p.id });
const chatsOf = (p) => (A.chats?.() || []).filter((c) => c.project === p.id && c.messages?.length).sort((a, b) => b.updated - a.updated);
const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? L('now', 'အခု', 'tu') : m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; };

export function openProjects() {
  openView(L('Projects', 'Projects', 'Projects'), (body) => {
    const draw = () => {
      const list = load().sort((a, b) => b.updated - a.updated);
      body.innerHTML = `<div class="page pj">
        <div class="pj-hero"><span>${SV(IC.folder)}</span><div><b>${esc(L('Chats and files together', 'Chat နဲ့ ဖိုင်တွေ အတူတကွ', 'Houlimna leh file khawm'))}</b>
          <small>${esc(L('A project keeps related chats in one place, with instructions every chat in it follows.', 'Project တစ်ခုက ဆက်စပ်တဲ့ chat တွေကို တစ်နေရာတည်းမှာ စုထားပြီး chat တိုင်း လိုက်နာမယ့် ညွှန်ကြားချက် ပါပါတယ်။', 'Project in houlimna kizom te mun khatah koih a, thuhilh nei hi.'))}</small></div></div>
        <button class="pj-add">${SV(IC.plus)} ${esc(L('New project', 'Project အသစ်', 'Project thak'))}</button>
        <div class="pj-list">${list.length ? '' : `<div class="pj-none">${esc(L('No projects yet. Make one for a class, a church ministry, a job or anything you keep coming back to.', 'Project မရှိသေးပါ။ အတန်း၊ အသင်းတော် လုပ်ငန်း၊ အလုပ် စတာတွေအတွက် ဖန်တီးပါ။', 'Project om nai lo.'))}</div>`}</div></div>`;
      body.querySelector('.pj-add').onclick = () => projectSheet(null, (p) => openProject(p));
      const box = body.querySelector('.pj-list');
      for (const p of list) {
        const n = chatsOf(p).length;
        const row = document.createElement('button'); row.className = 'pj-row';
        row.innerHTML = `<span class="pj-ic" style="background:${esc(p.color)}">${esc(p.emoji)}</span><div><b></b><small>${n} ${esc(n === 1 ? L('chat', 'chat', 'houlimna') : L('chats', 'chats', 'houlimna'))} · ${esc(ago(p.updated))}</small></div><i>›</i>`;
        row.querySelector('b').textContent = p.name;
        row.onclick = () => openProject(p);
        box.append(row);
      }
    };
    draw();
  }, 'studio-view');
}

function openProject(p) {
  openView(p.name, (body) => {
    const draw = () => {
      const chats = chatsOf(p);
      body.innerHTML = `<div class="page pj">
        <div class="pj-head"><span class="pj-ic big" style="background:${esc(p.color)}">${esc(p.emoji)}</span><div><b></b><small>${chats.length} ${esc(L('chats', 'chats', 'houlimna'))}</small></div>
          <button class="pj-more" aria-label="More">${SV(IC.dots)}</button></div>
        <button class="pj-start">${SV(IC.chat)} ${esc(L('New chat in this project', 'ဒီ project ထဲမှာ chat အသစ်', 'Hih project ah houlimna thak'))}</button>
        <div class="pj-card"><div class="pj-card-h"><b>${esc(L('Instructions', 'ညွှန်ကြားချက်', 'Thuhilh'))}</b><button class="pj-edit">${SV(IC.edit)} ${esc(L('Edit', 'ပြင်', 'Khel'))}</button></div><p class="pj-ins-t"></p></div>
        <div class="pj-lbl">${esc(L('Chats', 'Chats', 'Houlimna'))}</div><div class="pj-chats"></div></div>`;
      body.querySelector('.pj-head b').textContent = p.name;
      body.querySelector('.pj-ins-t').textContent = p.instructions || L('No instructions yet. Add some so every chat here knows the context.', 'ညွှန်ကြားချက် မရှိသေးပါ။', 'Thuhilh om nai lo.');
      body.querySelector('.pj-start').onclick = () => { touch(p); A.startProject(gemOf(p)); };
      body.querySelector('.pj-edit').onclick = () => projectSheet({ ...p }, (np) => { Object.assign(p, np); for (const c of A.chats?.() || []) if (c.project === p.id) c.gem = gemOf(p); A.chatsChanged?.(); draw(); });
      body.querySelector('.pj-more').onclick = () => {
        if (!confirm(L('Delete this project? Its chats stay in your chat list.', 'ဒီ project ကို ဖျက်မလား? Chat တွေကတော့ ကျန်နေပါမယ်။', 'Hih project phiat ding maw?'))) return;
        save(load().filter((x) => x.id !== p.id));
        for (const c of A.chats?.() || []) if (c.project === p.id) { delete c.project; c.gem = null; }
        A.chatsChanged?.(); openProjects();
      };
      const box = body.querySelector('.pj-chats');
      if (!chats.length) box.innerHTML = `<div class="pj-none">${esc(L('No chats here yet. Start one above, or move a chat here from its menu.', 'Chat မရှိသေးပါ။ အပေါ်က စတင်ပါ၊ ဒါမှမဟုတ် chat menu ကနေ ရွှေ့ပါ။', 'Houlimna om nai lo.'))}</div>`;
      for (const c of chats) {
        const last = [...c.messages].reverse().find((m) => m.text)?.text || '';
        const row = document.createElement('button'); row.className = 'pj-chat';
        row.innerHTML = `<div><b></b><small></small></div><i>${esc(ago(c.updated))}</i>`;
        row.querySelector('b').textContent = c.title || L('Chat', 'Chat', 'Houlimna');
        row.querySelector('small').textContent = last.replace(/[#*_`>]/g, '').slice(0, 120);
        row.onclick = () => { closeView(); A.openChat(c.id); };
        box.append(row);
      }
    };
    draw();
  }, 'studio-view');
}
function touch(p) { p.updated = Date.now(); const list = load().map((x) => (x.id === p.id ? p : x)); save(list); }

/** "Move to project" from a chat's menu. */
export function moveToProject(chat, done) {
  const list = load();
  const box = document.createElement('div'); box.className = 'pj-sheet';
  box.innerHTML = `<h3>${esc(L('Move to project', 'Project ထဲ ရွှေ့', 'Project ah suan'))}</h3><div class="pj-list"></div>`;
  const wrap = box.querySelector('.pj-list');
  const add = (label, ic, color, run) => { const b = document.createElement('button'); b.className = 'pj-row'; b.innerHTML = `<span class="pj-ic" style="background:${color}">${ic}</span><div><b></b></div>`; b.querySelector('b').textContent = label; b.onclick = () => { run(); A.closeSheet(); done?.(); }; wrap.append(b); };
  for (const p of list) add(p.name + (chat.project === p.id ? ' ✓' : ''), esc(p.emoji), esc(p.color), () => { chat.project = p.id; chat.gem = gemOf(p); touch(p); });
  if (chat.project) add(L('Remove from project', 'Project ထဲက ထုတ်', 'Project panin la khia'), '✕', '#6B7280', () => { delete chat.project; chat.gem = null; });
  add(L('New project…', 'Project အသစ်…', 'Project thak…'), '+', '#5B8DEF', () => setTimeout(() => projectSheet(null, (p) => { chat.project = p.id; chat.gem = gemOf(p); done?.(); }), 300));
  A.openSheet(box);
}
