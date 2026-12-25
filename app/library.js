// Images (your library) and Projects for the web app, like the Android app.
// Images live in this browser's IndexedDB (they are too big for localStorage);
// projects live in localStorage, and a project's chats are ordinary chats tagged with it.
import { icon3 } from './icons3.js?v=133';
import { openView, closeView } from './features.js?v=133';
import { openImageViewer } from './imgedit.js?v=133';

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
    <div class="pj-lbl">${esc(L('Icon', 'Icon', 'Icon'))}</div><div class="pj-emo">${EMOJI.map((e) => `<button data-e="${e}">${icon3(e)}</button>`).join('')}</div>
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
        row.innerHTML = `<span class="pj-ic" style="background:${esc(p.color)}">${icon3(p.emoji)}</span><div><b></b><small>${n} ${esc(n === 1 ? L('chat', 'chat', 'houlimna') : L('chats', 'chats', 'houlimna'))} · ${esc(ago(p.updated))}</small></div><i>›</i>`;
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
        <div class="pj-head"><span class="pj-ic big" style="background:${esc(p.color)}">${icon3(p.emoji)}</span><div><b></b><small>${chats.length} ${esc(L('chats', 'chats', 'houlimna'))}</small></div>
          <button class="pj-more" aria-label="More">${SV(IC.dots)}</button></div>
        <button class="pj-start">${SV(IC.chat)} ${esc(L('New chat in this project', 'ဒီ project ထဲမှာ chat အသစ်', 'Hih project ah houlimna thak'))}</button>
        <div class="pj-card"><div class="pj-card-h"><b>${esc(L('Instructions', 'ညွှန်ကြားချက်', 'Thuhilh'))}</b><button class="pj-edit">${SV(IC.edit)} ${esc(L('Edit', 'ပြင်', 'Khel'))}</button></div><p class="pj-ins-t"></p></div>
        <div class="pj-lbl">${esc(L('Code', 'Code ဖိုင်များ', 'Code'))}</div><div class="pj-card pj-code"><p class="muted">…</p></div>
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
      codeCard(p, body.querySelector('.pj-code'));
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
  for (const p of list) add(p.name + (chat.project === p.id ? ' ✓' : ''), icon3(p.emoji), esc(p.color), () => { chat.project = p.id; chat.gem = gemOf(p); touch(p); });
  if (chat.project) add(L('Remove from project', 'Project ထဲက ထုတ်', 'Project panin la khia'), '✕', '#6B7280', () => { delete chat.project; chat.gem = null; });
  add(L('New project…', 'Project အသစ်…', 'Project thak…'), '+', '#5B8DEF', () => setTimeout(() => projectSheet(null, (p) => { chat.project = p.id; chat.gem = gemOf(p); done?.(); }), 300));
  A.openSheet(box);
}

// ---------- Teach Zomi (read Zomi sentences aloud for the open Zomi voice dataset) ----------
// Same as the Android app: nothing is sent until the person agrees and presses Send.
export function openTeach() {
  openView(L('Teach Zomi', 'Zomi သင်ပေး', 'Zomi hilh'), (body) => {
    const K = 'zgapp-teach';
    const st = (() => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch { return {}; } })();
    st.seen ||= []; st.given ||= 0;
    const keep = () => { try { localStorage.setItem(K, JSON.stringify(st)); } catch {} };
    let prompt = null, total = 0, stage = 'loading', msg = '', edited = null, wav = null, audio = null, rec = null, level = 0;

    body.innerHTML = '<div class="rv-bar"></div><div class="page tz"></div>';
    const root = body.querySelector('.tz');
    // Trusted Zomi speakers (and the owner) also review what others gave.
    A.api('/review').then((r) => r.json()).then((d) => {
      if (!d?.reviewer) return;
      const bar = body.querySelector('.rv-bar');
      bar.innerHTML = `<button class="rv-open">${icon3('✅')} ${esc(L('Review Zomi fixes', 'Zomi ပြင်ဆင်ချက်များ စစ်ပေး', 'Zomi khelna enkik'))} <b>${d.pending}</b></button>`;
      bar.querySelector('.rv-open').onclick = openReview;
    }).catch(() => {});

    const intro = () => {
      root.innerHTML = `<div class="tz-hero"><span>${icon3('🎙')}</span><b>${esc(L('Help Zolai GPT speak Zomi', 'Zolai GPT ကို Zomi စကား သင်ပေးပါ', 'Zolai GPT in Zomi a pau theihna dingin huh in'))}</b>
        <p>${esc(L('Zolai GPT is building an open Zomi (Tedim) voice and speech dataset, so it can speak Zomi with a real Zomi voice instead of an English accent, and understand spoken Zomi.', 'Zolai GPT က Zomi (Tedim) အသံ dataset ကို တည်ဆောက်နေပါတယ်။ ဒါမှ English လေသံ မဟုတ်ဘဲ Zomi အသံအစစ်နဲ့ ပြောနိုင်ပြီး ပြောတဲ့ Zomi ကိုလည်း နားလည်မှာပါ။', 'Zolai GPT in Zomi aw dataset a bawl hi.'))}</p></div>
        <div class="tz-card"><p>${esc(L('How it works: you read short Zomi sentences from Zomi Daily and Agape Digest. Each recording you choose to send is stored with a private speaker number (not your name or email) and may be used to train Zolai GPT and shared openly for Zomi language research under CC BY 4.0.', 'Zomi Daily နဲ့ Agape Digest ထဲက Zomi စာကြောင်းတိုတွေကို ဖတ်ပေးရပါမယ်။ ပို့လိုက်တဲ့ အသံတိုင်းကို နာမည်၊ email မပါဘဲ private speaker နံပါတ်နဲ့ပဲ သိမ်းပြီး Zolai GPT ကို train လုပ်ဖို့နဲ့ Zomi ဘာသာ သုတေသနအတွက် CC BY 4.0 နဲ့ မျှဝေနိုင်ပါတယ်။', 'Zomi Daily leh Agape Digest panin Zomi thu tomte na sim ding hi.'))}</p>
        <p>${esc(L('Please read only in a quiet place, only your own voice, and do not say personal information. You can stop at any time.', 'တိတ်ဆိတ်တဲ့ နေရာမှာ ကိုယ့်အသံနဲ့ပဲ ဖတ်ပါ။ ကိုယ်ရေးအချက်အလက် မပြောပါနဲ့။ ဘယ်အချိန်မဆို ရပ်လို့ ရပါတယ်။', 'Mun daihah na aw mah tawh sim in.'))}</p></div>
        <button class="tz-go">${esc(L("I agree, let's start", 'သဘောတူပါတယ်၊ စမယ်', 'Ka pom hi, kipan ni'))}</button>`;
      root.querySelector('.tz-go').onclick = () => { st.consent = true; keep(); next(); };
    };

    const draw = () => {
      if (!st.consent) return intro();
      const text = edited || prompt?.text || '';
      const big = (icon, title, sub, btn) => `<div class="tz-hero"><span>${icon}</span><b>${esc(title)}</b>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${btn || ''}`;
      if (stage === 'loading') root.innerHTML = '<div class="tz-load"><i></i></div>';
      else if (stage === 'closed') root.innerHTML = big(icon3('⏳'), L('Recording is not open yet. Please check back soon.', 'အသံသွင်းတာ မဖွင့်သေးပါ။ နောက်မှ ပြန်လာကြည့်ပါ။', 'Aw khumna hong nai lo.'));
      else if (stage === 'done') root.innerHTML = big(icon3('🎉'), L('You have read every sentence. Thank you!', 'စာကြောင်းအားလုံး ဖတ်ပြီးပါပြီ။ ကျေးဇူးတင်ပါတယ်!', 'Thu khempeuh na sim zo hi. Lungdam!'));
      else if (stage === 'error') { root.innerHTML = big(icon3('⚠'), L("Can't load a sentence right now.", 'စာကြောင်း ယူလို့ မရသေးပါ။', 'Thu la thei lo.'), msg, `<button class="tz-go">${esc(L('Try again', 'ပြန်ကြိုးစား', 'Sin kik'))}</button>`); root.querySelector('.tz-go').onclick = () => next(); }
      else {
        root.innerHTML = `<div class="tz-top"><span class="tz-count">${icon3('🎙')} ${st.given}</span><small>${esc(L('recordings given', 'ပေးပြီးသား အသံ', 'aw na piakte'))}${total ? ' · ' + total.toLocaleString() + ' ' + esc(L('sentences', 'စာကြောင်း', 'thu')) : ''}</small></div>
          <p class="tz-lead">${esc(L('Read the Zomi sentence aloud in your natural Tedim voice, then send it. Every recording helps Zolai GPT speak and understand Zomi better.', 'Zomi စာကြောင်းကို ကိုယ့်ရဲ့ သဘာဝ Tedim အသံနဲ့ ဖတ်ပြီး ပို့ပါ။', 'Zomi thu na aw takpi tawh sim in, tua khit ciangin khak in.'))}</p>
          <div class="tz-sent">${prompt?.topic ? `<small>${esc(prompt.topic)}</small>` : ''}<div class="tz-text"></div>
            <button class="tz-fix">${SV(IC.edit)} ${esc(L('Correct the spelling, then read it', 'စာလုံးပေါင်း ပြင်ပြီးမှ ဖတ်ပါ', 'Laimal khel in'))}</button></div>
          ${msg ? `<div class="tz-msg"></div>` : ''}
          <div class="tz-ctl">
            <button class="tz-skip">${esc(L('Skip', 'ကျော်', 'Khen'))}</button>
            <button class="tz-mic ${stage}" aria-label="Record"><span class="tz-ring"></span>${stage === 'recording' ? '■' : icon3('🎙')}</button>
            <button class="tz-play" ${stage === 'recorded' ? '' : 'disabled'}>${esc(audio ? L('Stop', 'ရပ်', 'Tawp') : L('Listen', 'နားထောင်', 'Ngai'))}</button>
          </div>
          <div class="tz-hint">${esc(stage === 'recording' ? L('Recording… tap to stop when you finish the sentence.', 'အသံသွင်းနေတယ်… ပြီးရင် နှိပ်ပြီး ရပ်ပါ။', 'Aw khum lai…') : stage === 'recorded' ? L('Listen back, then send — or record again.', 'ပြန်နားထောင်ပြီး ပို့ပါ — ဒါမှမဟုတ် ပြန်သွင်းပါ။', 'Ngai kik in, khak in.') : stage === 'sending' ? L('Sending…', 'ပို့နေတယ်…', 'Khak lai…') : L('Tap the microphone and read.', 'Mic ကို နှိပ်ပြီး ဖတ်ပါ။', 'Mic nek in sim in.'))}</div>
          <button class="tz-send" ${stage === 'recorded' ? '' : 'disabled'}>${esc(L('Send recording', 'အသံ ပို့', 'Aw khak'))}</button>
          <button class="tz-stop">${esc(L('Stop sharing recordings', 'အသံ မျှဝေတာ ရပ်', 'Aw hawm tawp'))}</button>`;
        root.querySelector('.tz-text').textContent = text;
        if (msg) root.querySelector('.tz-msg').textContent = msg;
        root.querySelector('.tz-skip').onclick = () => { if (prompt) { st.seen.push(prompt.id); st.seen = st.seen.slice(-500); keep(); } next(); };
        root.querySelector('.tz-mic').onclick = () => (stage === 'recording' ? rec?.stop() : record());
        root.querySelector('.tz-play').onclick = play;
        root.querySelector('.tz-send').onclick = send;
        root.querySelector('.tz-fix').onclick = fix;
        root.querySelector('.tz-stop').onclick = () => { st.consent = false; keep(); stopAll(); draw(); };
      }
    };

    const fix = () => {
      const box = root.querySelector('.tz-sent');
      box.innerHTML = `<textarea class="tz-edit" rows="3"></textarea><div class="tz-row"><button class="tz-cancel">${esc(L('Cancel', 'မလုပ်တော့', 'Nawl'))}</button><button class="tz-save">${esc(L('Save', 'သိမ်း', 'Khol'))}</button></div>`;
      const ta = box.querySelector('textarea'); ta.value = edited || prompt.text; ta.focus();
      box.querySelector('.tz-cancel').onclick = draw;
      box.querySelector('.tz-save').onclick = () => { const t = ta.value.trim().replace(/\s+/g, ' '); edited = t && t !== prompt.text ? t : null; draw(); };
    };

    async function next() {
      stopAll(); stage = 'loading'; msg = ''; edited = null; wav = null; draw();
      try {
        const r = await A.api('/dataset/prompt?skip=' + encodeURIComponent(st.seen.join(',')));
        const j = await r.json();
        if (!r.ok) throw new Error(j.message || 'Failed');
        total = j.total || 0; prompt = j.prompt || null;
        stage = !j.ready ? 'closed' : !prompt ? 'done' : 'ready';
      } catch (e) { stage = 'error'; msg = e.message || ''; }
      draw();
    }

    async function record() {
      stopAll();
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
      catch { A.toast(L('Allow the microphone to record.', 'Mic ကို ခွင့်ပြုပေးပါ။', 'Mic phal in.')); return; }
      const ctx = new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume();
      const src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(4096, 1, 1);
      const chunks = []; const start = Date.now();
      proc.onaudioprocess = (e) => {
        const d = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d));
        let s = 0; for (const v of d) s += v * v; level = Math.min(1, Math.sqrt(s / d.length) * 8);
        root.querySelector('.tz-mic')?.style.setProperty('--lv', level.toFixed(2));
        if (Date.now() - start > 38e3) rec?.stop();
      };
      src.connect(proc); proc.connect(ctx.destination);
      rec = { stop: async () => {
        rec = null; proc.disconnect(); stream.getTracks().forEach((t) => t.stop());
        const rate = ctx.sampleRate; ctx.close().catch(() => {});
        const { encodeWav } = await import('./features.js?v=133');
        const buf = encodeWav(chunks, rate, 16000);
        const problem = quality(buf);
        if (problem) { stage = 'ready'; msg = problem; wav = null; }
        else { stage = 'recorded'; msg = ''; wav = new Blob([buf], { type: 'audio/wav' }); }
        draw();
      } };
      stage = 'recording'; msg = ''; draw();
    }

    // Same checks as the Android app: long enough, not too quiet, not distorted.
    function quality(buf) {
      const n = (buf.byteLength - 44) / 2; if (n <= 0) return L('Nothing was heard. Read the sentence again.', 'ဘာမှ မကြားရပါ။ ပြန်ဖတ်ပါ။', 'Bangmah za lo.');
      const v = new DataView(buf, 44); let peak = 0, clip = 0, sum = 0;
      for (let i = 0; i < n; i++) { const x = Math.abs(v.getInt16(i * 2, true)); if (x > peak) peak = x; if (x >= 32000) clip++; sum += x * x; }
      const rms = Math.sqrt(sum / n) / 32768, secs = n / 16000;
      const words = (edited || prompt?.text || '').split(' ').filter(Boolean).length;
      if (secs < 1) return L('Too short. Read the whole sentence, then tap stop.', 'တိုလွန်းတယ်။ စာကြောင်းအပြည့် ဖတ်ပြီးမှ ရပ်ပါ။', 'Tom lua hi.');
      if (words > 3 && secs < words * 0.18) return L('That was very fast or cut off. Read the whole sentence at a normal speed.', 'မြန်လွန်း (သို့) ပြတ်သွားတယ်။ ပုံမှန်အမြန်နှုန်းနဲ့ ပြန်ဖတ်ပါ။', 'Manlua hi.');
      if (peak < 2500 || rms < 0.008) return L('Too quiet. Hold the phone a little closer (about 15–20 cm) and read again.', 'အသံ တိုးလွန်းတယ်။ ဖုန်းကို နည်းနည်း နီးနီး (15–20 cm) ကိုင်ပြီး ပြန်ဖတ်ပါ။', 'Aw neem lua hi.');
      if (clip > n / 400) return L('Too loud: the sound is distorted. Hold the phone a little further away and read again.', 'အသံ ကျယ်လွန်းပြီး ပျက်နေတယ်။ ဖုန်းကို နည်းနည်း ဝေးဝေး ကိုင်ပြီး ပြန်ဖတ်ပါ။', 'Aw ngaih lua hi.');
      return null;
    }

    function play() {
      if (audio) { stopAll(); draw(); return; }
      if (!wav) return;
      audio = new Audio(URL.createObjectURL(wav)); audio.onended = () => { audio = null; draw(); };
      audio.play().catch(() => { audio = null; }); draw();
    }
    function stopAll() { if (audio) { audio.pause(); audio = null; } if (rec) rec.stop(); }

    async function send() {
      if (!wav || !prompt || !st.consent) return;
      stopAll(); stage = 'sending'; draw();
      const form = new FormData();
      form.append('file', wav, 'voice.wav'); form.append('promptId', prompt.id); form.append('text', edited || prompt.text); form.append('consent', 'yes');
      try {
        const r = await A.api('/dataset/voice', { method: 'POST', body: form });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.message || L('Sending failed. Try again.', 'ပို့လို့ မရပါ။ ပြန်ကြိုးစားပါ။', 'Khak thei lo.'));
        st.given++; st.seen.push(prompt.id); st.seen = st.seen.slice(-500); keep();
        A.toast(L('Lungdam! Keep the same quiet place and the same distance from the phone.', 'Lungdam! တိတ်ဆိတ်တဲ့ နေရာ၊ ဖုန်းနဲ့ အကွာအဝေး အတူတူပဲ ဆက်ထားပါ။', 'Lungdam!'));
        next();
      } catch (e) { stage = 'recorded'; msg = e.message; draw(); }
    }

    if (st.consent) next(); else draw();
    return () => stopAll();
  }, 'studio-view');
}

/** Review queue for trusted Zomi speakers: approve, fix or reject what people gave; two approvals make it gold. */
export function openReview() {
  openView(L('Review Zomi fixes', 'Zomi ပြင်ဆင်ချက် စစ်ပေး', 'Zomi khelna enkik'), (body) => {
    body.innerHTML = '<div class="page rv"></div>';
    const root = body.querySelector('.rv');
    const post = (path, b) => A.api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    const load = async () => {
      root.innerHTML = '<p class="muted">…</p>';
      const d = await A.api('/review').then((r) => r.json()).catch(() => null);
      if (!d?.reviewer) { root.innerHTML = `<p class="muted">${esc(L('Only Zomi reviewers can see this. Ask the owner to add you.', 'Zomi reviewer တွေပဲ မြင်ရပါတယ်။ Owner ကို ထည့်ခိုင်းပါ။', 'Reviewer te bek in mu thei hi.'))}</p>`; return; }
      root.innerHTML = `<p class="muted">${esc(L(`Check each item: is the new version correct, natural Zomi (Tedim)? Fix it if needed. When ${d.need} reviewers approve, it becomes "gold" and Zolai GPT starts using it within minutes. You never see who gave it.`, `ပြင်ထားတဲ့ စာက မှန်ကန်ပြီး သဘာဝကျတဲ့ ဇိုမီ (Tedim) ဖြစ်လား စစ်ပါ။ လိုရင် ပြင်ပါ။ Reviewer ${d.need} ယောက် approve လုပ်ရင် "gold" ဖြစ်ပြီး မိနစ်ပိုင်းအတွင်း Zolai GPT သုံးပါမယ်။ ဘယ်သူပေးလဲ မမြင်ရပါ။`, `Reviewer ${d.need} in a pom ciangin "gold" suak hi.`))}</p>
        <div class="pg-sec">${esc(L('Waiting for review', 'စစ်ရန် ကျန်', 'Enkik ding'))} (${d.pending})</div>
        <div class="rv-list">${d.items.map((x) => `<div class="lq-item" data-id="${esc(x.id)}"><div class="lq-top"><b>${esc(x.kind)}</b><small>${esc(x.language || '')} · ${x.approvals}/${d.need} ✓</small></div>${x.question ? `<div class="lq-q">${esc(x.question.slice(0, 300))}</div>` : ''}<div class="lq-old">${esc(x.answer.slice(0, 500))}</div><small class="muted">${esc(L('New version (edit if needed):', 'ပြင်ထားတာ (လိုရင် ပြင်ပါ):', 'Thak (khel thei):'))}</small><textarea class="lq-fix" rows="3">${esc(x.after || '')}</textarea>${x.note ? `<small class="muted">${esc(x.note)}</small>` : ''}<div class="lq-a"><button class="btn lq-no">${esc(L('Wrong', 'မှား', 'Khial'))}</button><button class="btn dark lq-ok">${esc(L('Correct', 'မှန်', 'Man'))}</button></div></div>`).join('') || `<p class="muted">${icon3('🎉')} ${esc(L('Nothing to review now. Thank you!', 'စစ်စရာ မရှိသေးပါ။ ကျေးဇူးတင်ပါတယ်!', 'Enkik ding om nai lo. Lungdam!'))}</p>`}</div>
        ${d.owner ? `<div class="pg-sec">${esc(L('Reviewers (owner)', 'Reviewer များ (owner)', 'Reviewer te'))}</div><div class="rv-who"></div><input class="rc-in rv-email" type="email" placeholder="name@gmail.com"><div class="bc-acts"><button class="btn rv-add">${esc(L('Add reviewer', 'Reviewer ထည့်', 'Reviewer guang'))}</button></div>` : ''}`;
      root.querySelectorAll('.lq-ok,.lq-no').forEach((b) => { b.onclick = async () => {
        const it = b.closest('.lq-item'); b.disabled = true;
        const original = it.querySelector('.lq-fix').defaultValue, fix = it.querySelector('.lq-fix').value;
        const r = await post('/review', { id: it.dataset.id, ok: b.classList.contains('lq-ok'), fix: fix !== original ? fix : '' });
        const j = await r.json().catch(() => ({}));
        if (r.ok) { A.toast(j.result === 'gold' ? L('Approved — now gold ✨', 'Approve ပြီး — gold ဖြစ်ပြီ ✨', 'Gold suak zo ✨') : L('Thank you', 'ကျေးဇူးပါ', 'Lungdam')); it.remove(); } else { A.toast(j.message || 'Failed'); b.disabled = false; }
      }; });
      if (d.owner) {
        const who = root.querySelector('.rv-who');
        const paintWho = (emails) => { who.innerHTML = emails.map((e) => `<div class="vrow el-row"><span><b>${esc(e)}</b></span><button class="btn rv-del" data-e="${esc(e)}">${esc(L('Remove', 'ဖယ်', 'Paikhia'))}</button></div>`).join('') || '<p class="muted">—</p>';
          who.querySelectorAll('.rv-del').forEach((b) => { b.onclick = async () => paintWho((await (await post('/review/reviewers', { email: b.dataset.e, on: false })).json()).emails || []); }); };
        A.api('/review/reviewers').then((r) => r.json()).then((j) => paintWho(j.emails || []));
        root.querySelector('.rv-add').onclick = async () => { const r = await post('/review/reviewers', { email: root.querySelector('.rv-email').value, on: true }); const j = await r.json().catch(() => ({})); if (r.ok) { root.querySelector('.rv-email').value = ''; paintWho(j.emails || []); } else A.toast(j.message || 'Failed'); };
      }
    };
    load();
  });
}

/** The project's code (project cache): upload a ZIP or files once; each question then reads only the files that matter. */
function codeCard(p, box) {
  const id = String(p.id).replace(/[^\w-]/g, '').slice(0, 80);
  const call = async (method, b) => { const r = await A.api('/projects/' + id, { method, ...(b ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : {}) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || 'Failed'); return j; };
  const paint = (d) => {
    const files = d.files || [];
    box.innerHTML = `<p class="muted">${esc(files.length
      ? L(`${files.length} files · ${Math.round((d.total || 0) / 1000)}k characters. Each question reads only the files that matter.`, `ဖိုင် ${files.length} ခု · စာလုံး ${Math.round((d.total || 0) / 1000)}k။ မေးတိုင်း သက်ဆိုင်တဲ့ ဖိုင်တွေကိုပဲ ဖတ်ပါမယ်။`, `File ${files.length}.`)
      : L('Add your code (a ZIP or files) once. Every chat in this project then knows it and reads only the files each question needs. .env, keys and build folders are left out.', 'Code (ZIP ဒါမှမဟုတ် ဖိုင်များ) ကို တစ်ခါ ထည့်ပါ။ ဒီ project ထဲက chat တိုင်းက သိပြီး မေးခွန်းအလိုက် လိုတဲ့ ဖိုင်ပဲ ဖတ်ပါမယ်။ .env၊ key နဲ့ build folder တွေ မပါပါ။', 'Na code koih in.'))}</p>
      ${d.skipped ? `<p class="muted">${esc(L(`${d.skipped} files left out (not code, too big or secret).`, `ဖိုင် ${d.skipped} ခု မထည့်ပါ (code မဟုတ်/ကြီးလွန်း/လျှို့ဝှက်)။`, `File ${d.skipped} koih lo.`))}</p>` : ''}
      <details class="pj-files"${files.length ? '' : ' hidden'}><summary>${esc(L('Files', 'ဖိုင်များ', 'File te'))}</summary>${files.map((f) => `<div class="pj-f"><span><b>${esc(f.path)}</b><small>${esc(f.symbols.slice(0, 6).join(', '))}</small></span><button data-p="${esc(f.path)}" aria-label="Remove">✕</button></div>`).join('')}</details>
      <div class="pj-code-acts"><label class="btn dark">${esc(files.length ? L('Replace with a ZIP', 'ZIP နဲ့ အစားထိုး', 'ZIP tawh laih') : L('Upload a ZIP', 'ZIP တင်', 'ZIP koih'))}<input type="file" accept=".zip" hidden class="pj-zip"></label><label class="btn">${esc(L('Add files', 'ဖိုင် ထည့်', 'File guang'))}<input type="file" multiple hidden class="pj-add-f"></label>${files.length ? `<button class="btn pj-clear">${esc(L('Remove all', 'အားလုံး ဖယ်', 'Khempeuh paikhia'))}</button>` : ''}</div>`;
    const busy = async (fn) => { box.classList.add('busy'); try { paint(await fn()); A.toast(L('Project code saved', 'Project code သိမ်းပြီး', 'Code khol zo')); } catch (e) { A.toast(e.message); box.classList.remove('busy'); } box.classList.remove('busy'); };
    box.querySelector('.pj-zip').onchange = (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 10e6) { A.toast(L('ZIP is too big (10 MB max).', 'ZIP ကြီးလွန်း (10 MB အထိ)။', 'ZIP a lian lua.')); return; } busy(async () => { const b64 = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(f); }); return call('PUT', { zip: b64 }); }); };
    box.querySelector('.pj-add-f').onchange = (e) => { const list = [...e.target.files].filter((f) => f.size < 200e3); if (!list.length) return; busy(async () => call('POST', { files: await Promise.all(list.map(async (f) => ({ path: f.webkitRelativePath || f.name, text: await f.text() }))) })); };
    box.querySelector('.pj-clear')?.addEventListener('click', () => { if (confirm(L('Remove all code from this project?', 'Project ထဲက code အားလုံး ဖယ်မလား?', 'Code khempeuh paikhia ding maw?'))) busy(() => call('DELETE')); });
    box.querySelectorAll('.pj-f button').forEach((b) => { b.onclick = () => busy(async () => { const r = await A.api(`/projects/${id}/file?path=${encodeURIComponent(b.dataset.p)}`, { method: 'DELETE' }); return r.json(); }); });
  };
  call('GET').then(paint).catch(() => paint({ files: [] }));
}
