// Memory, chat sync, Deep Research and scheduled tasks for the web app — the
// same features and server routes as the Android app (/api/me, /api/research, /api/tasks).
import { openView, readSSE } from './features.js?v=16';

let A = null; // helpers from app.js
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const json = (method, body) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export function initAgent(h) { A = h; }

// =====================================================================
// MEMORY — "Saved info" learned from chats and kept in the cloud
// =====================================================================
export const learnOn = () => get('zgapp-learn', true);
export const syncOn = () => get('zgapp-sync', false);

let memTimer = 0;
/** Saved info changed on this device: send it to the cloud (a moment later, once). */
export function memoryChanged() {
  put('zgapp-saved-at', Date.now());
  clearTimeout(memTimer);
  memTimer = setTimeout(() => A.api('/me/memory', json('PUT', { items: get('zgapp-saved', []) })).catch(() => {}), 800);
}

/** New facts from the chat (the server's `memory` event). */
export function addMemories(list) {
  const saved = get('zgapp-saved', []);
  const fresh = (list || []).filter((f) => f && !saved.some((s) => s.toLowerCase() === f.toLowerCase()));
  if (!fresh.length) return;
  put('zgapp-saved', [...saved, ...fresh].slice(-50));
  memoryChanged();
  A.toast(L('Memory updated', 'မှတ်ဉာဏ် အသစ် မှတ်ထားပါပြီ', 'Theihna thak kikhol hi') + ' · ' + fresh[0]);
}

// =====================================================================
// SYNC — chats and memory the same on the phone app and the web app
// =====================================================================
const pendingPut = new Set();
let putTimer = 0;
/** A chat changed here: upload it (when sync is on). */
export function chatChanged(c) {
  if (!syncOn() || !c?.id || !c.messages?.length) return;
  pendingPut.add(c.id);
  clearTimeout(putTimer);
  putTimer = setTimeout(flush, 1500);
}
async function flush() {
  const ids = [...pendingPut]; pendingPut.clear();
  for (const id of ids) {
    const c = A.chats().find((x) => x.id === id); if (!c) continue;
    const body = { title: c.title, updated: c.updated, pinned: !!c.pinned, messages: c.messages.filter((m) => m.text).map((m) => ({ role: m.role, text: m.text })) };
    await A.api('/me/chats/' + encodeURIComponent(id), json('PUT', body)).catch(() => {});
  }
}
const seen = new Map();
/** After the chats are saved: upload the ones that changed since last time. */
export function syncChanged(list) {
  if (!syncOn()) return;
  for (const c of list) {
    const sig = `${c.updated}|${c.title}|${c.pinned ? 1 : 0}|${c.messages?.length}`;
    if (seen.get(c.id) !== sig) { if (seen.has(c.id) || c.updated > Date.now() - 10 * 60_000) chatChanged(c); seen.set(c.id, sig); }
  }
}
export function chatDeleted(id) { if (syncOn() && id) A.api('/me/chats/' + encodeURIComponent(id), { method: 'DELETE' }).catch(() => {}); }

/** On sign-in: bring memory and chats from the cloud, and send what only this device has. */
export async function pullAll() {
  let index;
  try { const r = await A.api('/me/sync'); if (!r.ok) return; index = await r.json(); } catch { return; }
  // Memory: the newer side wins.
  const localAt = get('zgapp-saved-at', 0);
  if ((index.memoryUpdated || 0) > localAt) { put('zgapp-saved', index.memory || []); put('zgapp-saved-at', index.memoryUpdated); }
  else if (localAt > (index.memoryUpdated || 0) && get('zgapp-saved', []).length) memoryChanged();
  if (index.on !== syncOn()) put('zgapp-sync', !!index.on);
  if (!index.on) return;
  const local = A.chats();
  let changed = false;
  for (const meta of index.chats || []) {
    const here = local.find((c) => c.id === meta.id);
    if (meta.deleted) { if (here) { A.removeChat(here); changed = true; } continue; }
    if (here && here.updated >= meta.updated) continue;
    try {
      const r = await A.api('/me/chats/' + encodeURIComponent(meta.id)); if (!r.ok) continue;
      const c = await r.json();
      const chat = { id: c.id, title: c.title, updated: c.updated, pinned: !!c.pinned, messages: c.messages.map((m) => ({ role: m.role, text: m.text })) };
      if (here) Object.assign(here, chat); else local.push(chat);
      changed = true;
    } catch {}
  }
  // Chats that only this device has go up.
  for (const c of local) if (c.messages?.length && !(index.chats || []).some((m) => m.id === c.id)) chatChanged(c);
  if (changed) A.chatsChanged();
}

export async function setSync(on) {
  put('zgapp-sync', on);
  try { await A.api('/me/sync', json('PUT', { on })); } catch {}
  if (on) { for (const c of A.chats()) chatChanged(c); }
}

/** The switches in Saved info: Memory and Sync. */
export function memorySwitches(after) {
  const w = document.createElement('div'); w.className = 'mem-switches';
  const row = (key, title, note, on, change) => {
    const r = document.createElement('label'); r.className = 'sw-row';
    r.innerHTML = `<span><b>${A.esc(title)}</b><small>${A.esc(note)}</small></span><input type="checkbox" ${on ? 'checked' : ''}>`;
    r.querySelector('input').onchange = (e) => { change(e.target.checked); after?.(); };
    w.append(r);
  };
  row('learn', L('Learn from chats', 'Chat ကနေ မှတ်သားမယ်', 'Houlimna pan sinna'), L('Zolai GPT saves lasting things you tell it (your name, work, likes). You can delete any of them here.', 'သင်ပြောတဲ့ နာမည်၊ အလုပ်၊ ကြိုက်တာတွေကို မှတ်ထားပါမယ်။ ဒီမှာ ဖျက်လို့ရပါတယ်။', 'Na genna te kikhol ding hi. Hi mun ah phiat thei hi.'), learnOn(), (v) => put('zgapp-learn', v));
  row('sync', L('Sync chats', 'Chat တွေ Sync လုပ်မယ်', 'Houlimna sync'), L('Your chats appear on the Android app and the web app. Off: chats stay on this device.', 'Android app နဲ့ web app နှစ်ခုလုံးမှာ chat တွေ တူတူ ပေါ်ပါမယ်။ ပိတ်ထားရင် ဒီ device မှာပဲ ရှိပါမယ်။', 'Android app le web app ah na houlimna te kilang ding hi.'), syncOn(), (v) => setSync(v));
  return w;
}

// =====================================================================
// DEEP RESEARCH
// =====================================================================
/** Runs Deep Research into [bot] (its `research` field drives the progress card). */
export async function runResearch(bot, question, signal, paint) {
  bot.research = { phase: 'plan', parts: [], status: [] };
  bot.model = L('Deep Research', 'Deep Research', 'Deep Research');
  paint();
  const res = await A.api('/research', { ...json('POST', { question, language: A.aiLang() }), headers: { 'content-type': 'application/json', accept: 'text/event-stream' }, signal });
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({}));
    if (res.status === 403) { bot.error = L('Deep Research is part of the paid plans (Fast, Pro, Ultra).', 'Deep Research က ငွေပေး plan (Fast, Pro, Ultra) တွေမှာ ပါပါတယ်။', 'Deep Research pen plan (Fast, Pro, Ultra) ah om hi.'); bot.errorKind = 'credits'; }
    else if (res.status === 402) { bot.error = j.message; bot.errorKind = 'credits'; }
    else bot.error = j.message || A.tx('failed');
    return;
  }
  await readSSE(res, (event, d) => {
    const r = bot.research;
    if (event === 'plan') { r.parts = d.parts || []; r.status = r.parts.map(() => 'wait'); r.phase = 'search'; }
    else if (event === 'step') r.status[d.i] = d.status;
    else if (event === 'sources') bot.sources = d.sources || [];
    else if (event === 'writing') r.phase = 'write';
    else if (event === 'text') { bot.text += d.t || ''; r.phase = 'write'; }
    else if (event === 'error') bot.error = d.message || A.tx('failed');
    else if (event === 'done') r.phase = 'done';
    else if (event === 'usage') A.setLeft?.(d.left);
    paint();
  });
}

/** The progress card above a research answer. */
export function researchCard(r) {
  const box = document.createElement('div'); box.className = 'research' + (r.phase === 'done' ? ' done' : '');
  const icon = (s) => s === 'done' ? '✓' : s === 'failed' ? '!' : s === 'searching' ? '<i class="spin"></i>' : '·';
  const head = { plan: L('Planning the research…', 'သုတေသန အစီအစဉ် ဆွဲနေတယ်…', 'Kantelna ngaihsun lai…'), search: L('Searching the web…', 'Web မှာ ရှာနေတယ်…', 'Web ah zong lai…'), write: L('Writing the report…', 'အစီရင်ခံစာ ရေးနေတယ်…', 'Report gelh lai…'), done: L('Research done', 'သုတေသန ပြီးပါပြီ', 'Kantelna zo hi') }[r.phase] || '';
  box.innerHTML = `<b>${A.esc(head)}</b>` + r.parts.map((p, i) => `<div class="rs ${r.status[i] || ''}"><span class="ri">${icon(r.status[i])}</span><span>${A.esc(p)}</span></div>`).join('');
  return box;
}

// =====================================================================
// SCHEDULED TASKS
// =====================================================================
const DAYS = () => [L('Sun', 'တနင်္ဂနွေ', 'Pi'), L('Mon', 'တနင်္လာ', 'Ni 1'), L('Tue', 'အင်္ဂါ', 'Ni 2'), L('Wed', 'ဗုဒ္ဓဟူး', 'Ni 3'), L('Thu', 'ကြာသပတေး', 'Ni 4'), L('Fri', 'သောကြာ', 'Ni 5'), L('Sat', 'စနေ', 'Ni 6')];
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const IDEAS = () => [
  { title: L('Morning news', 'မနက် သတင်း', 'Zingsang thuthak'), prompt: L('The most important news today for Myanmar and the Zomi community, in 5 short points.', 'ယနေ့ မြန်မာနဲ့ Zomi အသိုင်းအဝိုင်းအတွက် အရေးကြီးဆုံး သတင်း ၅ ချက် တိုတို။', 'Tuni Myanmar le Zomi te adingin thuthak thupi 5.'), time: '07:00' },
  { title: L('Verse of the day', 'ယနေ့ ကျမ်းချက်', 'Tuni Lai Siangtho'), prompt: L('One Bible verse for today in Tedim and English, with a two-sentence thought.', 'ယနေ့အတွက် ကျမ်းချက်တစ်ပိုဒ် (Tedim + English) နဲ့ အတွေး နှစ်ကြောင်း။', 'Tuni adingin Lai Siangtho cang khat, Tedim le English in.'), time: '06:30' },
  { title: L('Gold and dollar rate', 'ရွှေနဲ့ ဒေါ်လာ ဈေး', 'Kham le dollar man'), prompt: L('Today\'s gold price and USD to MMK and MYR exchange rates, with the change from yesterday.', 'ယနေ့ ရွှေဈေးနဲ့ USD→MMK၊ USD→MYR ငွေလဲနှုန်း၊ မနေ့ကနဲ့ ကွာခြားချက်။', 'Tuni kham man le USD to MMK, MYR.'), time: '09:00' },
];

async function loadTasks() { const r = await A.api('/tasks'); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'tasks'); return (await r.json()).tasks || []; }
async function saveTasks(list) { const r = await A.api('/tasks', json('PUT', { tasks: list })); if (!r.ok) throw new Error('save'); return (await r.json()).tasks; }

function notify(title, text) {
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body: text.replace(/[#*_`>\[\]]/g, '').slice(0, 180), icon: '/app/icons/icon-192.png' }); } catch {}
}

/** When the app opens: run the tasks that are due and show their results. */
export async function runDueTasks() {
  try {
    const r = await A.api('/tasks/run-due', json('POST', { language: A.aiLang() }));
    if (!r.ok) return;
    const { results } = await r.json();
    if (!results?.length) return;
    for (const x of results) notify(x.title, x.text);
    const w = document.createElement('div');
    w.innerHTML = `<h3>${A.esc(L('Your scheduled tasks', 'သင့် Scheduled task များ', 'Na task te'))}</h3>` + results.map((x) => `<div class="task-result"><b>${A.esc(x.title)}</b><div class="md">${A.md(x.text)}</div></div>`).join('');
    A.openSheet(w);
  } catch {}
}

export function openTasks() {
  openView(L('Scheduled', 'အချိန်ဇယား Task', 'Hun khat task'), (body) => {
    let list = [];
    const draw = (msg) => {
      body.innerHTML = `<div class="page tasks"><p class="muted pg-note">${A.esc(L('Zolai GPT does these for you at the time you choose: news, prices, a verse, reminders. Results show when you open the app (and as a notification on Android).', 'သင်ရွေးတဲ့ အချိန်မှာ Zolai GPT က လုပ်ပေးပါမယ် — သတင်း၊ ဈေး၊ ကျမ်းချက်၊ သတိပေးချက်။ App ဖွင့်ရင် ရလဒ် ပြပါမယ် (Android မှာ notification နဲ့)။', 'Na teel hun ah Zolai GPT in na sem sak ding hi.'))}</p>${msg ? `<p class="err-box">${A.esc(msg)}</p>` : ''}<div class="tl"></div><button class="btn dark add-task">+ ${A.esc(L('New task', 'Task အသစ်', 'Task thak'))}</button><div class="pg-sec">${A.esc(L('Ideas', 'အကြံ', 'Ngaihsutna'))}</div><div class="ideas"></div></div>`;
      const tl = body.querySelector('.tl');
      if (!list.length) tl.innerHTML = `<p class="muted">${A.esc(L('No tasks yet.', 'Task မရှိသေးပါ။', 'Task om nai lo hi.'))}</p>`;
      for (const t of list) {
        const card = document.createElement('div'); card.className = 'task-card';
        const days = t.days?.length ? t.days.map((d) => DAYS()[d]).join(', ') : L('Every day', 'နေ့တိုင်း', 'Ni simin');
        card.innerHTML = `<div class="tc-head"><span><b>${A.esc(t.title)}</b><small>${A.esc(t.time)} · ${A.esc(days)}${t.on ? '' : ' · ' + A.esc(L('Off', 'ပိတ်', 'Khak'))}</small></span><button class="pill-btn run">${A.esc(L('Run now', 'အခု လုပ်', 'Tu in sem'))}</button></div>${t.last ? `<div class="md tc-last">${A.md(t.last.text)}</div><small class="muted">${new Date(t.last.at).toLocaleString()}</small>` : ''}<div class="tc-act"><button class="edit">${A.esc(L('Edit', 'ပြင်', 'Khel'))}</button><button class="del">${A.esc(L('Delete', 'ဖျက်', 'Phiat'))}</button></div>`;
        card.querySelector('.edit').onclick = () => edit(t);
        card.querySelector('.del').onclick = async () => { list = list.filter((x) => x !== t); list = await saveTasks(list).catch(() => list); draw(); };
        card.querySelector('.run').onclick = async (e) => {
          const b = e.currentTarget; b.disabled = true; b.textContent = '…';
          const r = await A.api(`/tasks/${encodeURIComponent(t.id)}/run`, json('POST', { language: A.aiLang() })).catch(() => null);
          const j = await r?.json().catch(() => ({}));
          if (r?.ok) { t.last = j.result; draw(); } else { A.toast(j?.message || A.tx('failed')); b.disabled = false; }
        };
        tl.append(card);
      }
      body.querySelector('.add-task').onclick = () => edit(null);
      const ideas = body.querySelector('.ideas');
      for (const idea of IDEAS()) {
        const b = document.createElement('button'); b.className = 'idea'; b.innerHTML = `<b>${A.esc(idea.title)}</b><small>${A.esc(idea.time)}</small>`;
        b.onclick = () => edit({ ...idea, days: [], on: true, tz: tz() }, true);
        ideas.append(b);
      }
    };
    const edit = (t, fresh) => {
      const w = document.createElement('div'); w.className = 'task-edit';
      const days = new Set(t?.days || []);
      w.innerHTML = `<h3>${A.esc(t && !fresh ? L('Edit task', 'Task ပြင်', 'Task khel') : L('New task', 'Task အသစ်', 'Task thak'))}</h3>
        <input class="te-title" maxlength="80" placeholder="${A.esc(L('Name', 'နာမည်', 'Min'))}" value="${A.esc(t?.title || '')}">
        <textarea class="te-prompt" rows="4" maxlength="1500" placeholder="${A.esc(L('What should Zolai GPT do? e.g. Today\'s football results in short', 'ဘာလုပ်ပေးရမလဲ? ဥပမာ ယနေ့ ဘောလုံးရလဒ် အတိုချုပ်', 'Bang sem ding?'))}">${A.esc(t?.prompt || '')}</textarea>
        <label class="te-time">${A.esc(L('Time', 'အချိန်', 'Hun'))} <input type="time" value="${A.esc(t?.time || '08:00')}"></label>
        <div class="chips-row te-days">${DAYS().map((d, i) => `<button type="button" data-d="${i}" class="${days.has(i) ? 'on' : ''}">${A.esc(d)}</button>`).join('')}</div>
        <small class="muted">${A.esc(L('No day picked = every day', 'နေ့ မရွေးရင် နေ့တိုင်း', 'Ni teel lo = ni simin'))}</small>
        <label class="sw-row"><span><b>${A.esc(L('On', 'ဖွင့်', 'Hong'))}</b></span><input type="checkbox" class="te-on" ${t?.on === false ? '' : 'checked'}></label>
        <button class="btn dark te-save">${A.esc(L('Save', 'သိမ်း', 'Khol'))}</button>`;
      w.querySelectorAll('.te-days button').forEach((b) => { b.onclick = () => { const d = +b.dataset.d; if (days.has(d)) days.delete(d); else days.add(d); b.classList.toggle('on'); }; });
      w.querySelector('.te-save').onclick = async () => {
        const prompt = w.querySelector('.te-prompt').value.trim(); if (!prompt) return;
        const item = { ...(t && !fresh ? { id: t.id } : {}), title: w.querySelector('.te-title').value.trim(), prompt, time: w.querySelector('input[type=time]').value || '08:00', days: [...days], tz: tz(), on: w.querySelector('.te-on').checked };
        const next = t && !fresh ? list.map((x) => (x === t ? item : x)) : [...list, item];
        try { list = await saveTasks(next); A.closeSheet(); draw(); } catch { A.toast(A.tx('failed')); }
        if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
      };
      A.openSheet(w);
    };
    body.innerHTML = `<div class="page"><p class="muted">…</p></div>`;
    loadTasks().then((l) => { list = l; draw(); }).catch((e) => draw(e.message === 'tasks' ? A.tx('failed') : e.message));
  });
}
