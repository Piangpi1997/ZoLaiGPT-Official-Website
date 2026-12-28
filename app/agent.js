// Memory, chat sync, Deep Research and scheduled tasks for the web app — the
// same features and server routes as the Android app (/api/me, /api/research, /api/tasks).
import { icon3 } from './icons3.js?v=136';
import { openView, readSSE } from './features.js?v=136';
import { petChoice, petLook } from './pet.js?v=136';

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
    const c = A.chats().find((x) => x.id === id); if (!c || c.messages.some((m) => m.pending && !m.agent)) continue; // still answering: when it is done
    const body = { title: c.title, updated: c.updated, pinned: !!c.pinned, messages: c.messages.filter((m) => m.text || m.pics?.length).map((m) => ({ role: m.role, text: m.text || '🖼️' })) };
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
    else if (event === 'step') { if (d.t && d.i >= r.parts.length) r.parts[d.i] = '↪ ' + d.t; r.status[d.i] = d.status; }
    else if (event === 'check') r.check = { n: (d.followups || []).length, notes: d.notes || '' };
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
  box.innerHTML = `<b>${A.esc(head)}</b>` + r.parts.map((p, i) => `<div class="rs ${r.status[i] || ''}"><span class="ri">${icon(r.status[i])}</span><span>${A.esc(p)}</span></div>`).join('') +
    (r.check ? `<div class="ag-check ok" title="${A.esc(r.check.notes)}">${icon3('⚖')} ${A.esc(L(`Ultra cross-check: sources compared${r.check.n ? `, ${r.check.n} follow-up search${r.check.n > 1 ? 'es' : ''}` : ''}`, `Ultra စစ်ဆေးမှု: source တွေ နှိုင်းယှဉ်ပြီး${r.check.n ? `၊ ထပ်ရှာ ${r.check.n} ခု` : ''}`, `Ultra etna: source te teh zo${r.check.n ? `, zong behlap ${r.check.n}` : ''}`))}</div>` : '');
  return box;
}

// =====================================================================
// AGENT MODE — plans the job, then searches, reads, runs code and uses plugins itself
// =====================================================================
const decide = new WeakMap(); // agent card → the Start/Cancel choice the run waits for
export async function runAgentTask(bot, task, history, signal, paint, on) {
  bot.agent = { phase: 'plan', steps: [], log: [] };
  bot.model = L('Agent', 'Agent', 'Agent');
  paint();
  const now = new Date();
  // 1. The plan comes first: the user can change it, see the cost, set a limit, then start.
  let plan = null, limit = 0;
  const pr = await A.api('/agent/plan', { ...json('POST', { task, language: A.aiLang() }), signal }).catch((e) => { if (e?.name === 'AbortError') throw e; return null; });
  if (pr?.ok) {
    const p = await pr.json().catch(() => ({}));
    const g = bot.agent; g.phase = 'review'; g.steps = p.steps || []; g.maxSteps = p.maxSteps || 6; g.estimate = p.estimate || null; g.accounts = p.accounts || [];
    g.limit = p.estimate?.high ? Math.ceil(p.estimate.high * 1.5 / 10) * 10 : 0;
    paint();
    const go = await new Promise((resolve) => { decide.set(g, resolve); signal?.addEventListener('abort', () => resolve(false), { once: true }); });
    decide.delete(g);
    if (!go) { g.phase = 'cancelled'; bot.text = bot.text || L('Agent run cancelled.', 'Agent ကို ပယ်ဖျက်လိုက်ပါပြီ။', 'Agent khak zo hi.'); paint(); return; }
    plan = g.steps.map((x) => x.trim()).filter(Boolean); limit = g.limit || 0;
    g.phase = 'work'; paint();
    if (go === 'bg') {
      const jr = await A.api('/agent/jobs', json('POST', { task, messages: history, plan, limit, language: A.aiLang(), localTime: now.toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }) })).catch(() => null);
      const jj = await jr?.json().catch(() => ({}));
      if (!jr?.ok || !jj.job?.id) { bot.error = jj?.message || (jr?.status === 404 ? L('Background jobs need the latest server update.', 'Server update လိုသေးပါတယ်။', 'Server update kisam lai hi.') : A.tx('failed')); g.phase = 'cancelled'; return; }
      g.job = jj.job.id; g.bg = true; g.status = 'queued';
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
      return;
    }
  } else if (pr && pr.status !== 404) {
    const j = await pr.json().catch(() => ({}));
    if (pr.status === 403 || pr.status === 402) { bot.error = j.message || L('Agent mode is part of the paid plans.', 'Agent mode က ငွေပေး plan တွေမှာ ပါပါတယ်။', 'Agent mode pen plan ah om hi.'); bot.errorKind = 'credits'; return; }
  }
  const res = await A.api('/agent', { ...json('POST', { task, messages: history, language: A.aiLang(), localTime: now.toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }), ...(plan?.length ? { plan } : {}), ...(limit ? { limit } : {}) }), headers: { 'content-type': 'application/json', accept: 'text/event-stream' }, signal });
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({}));
    if (res.status === 403 || res.status === 402) { bot.error = j.message || L('Agent mode is part of the paid plans.', 'Agent mode က ငွေပေး plan တွေမှာ ပါပါတယ်။', 'Agent mode pen plan ah om hi.'); bot.errorKind = 'credits'; }
    else if (res.status === 404) bot.error = L('Agent mode needs the latest server update.', 'Server update လိုသေးပါတယ်။', 'Server update kisam lai hi.');
    else bot.error = j.message || A.tx('failed');
    return;
  }
  await readSSE(res, (event, d) => {
    const g = bot.agent;
    if (event === 'plan') { g.steps = d.steps || []; g.phase = 'work'; }
    else if (event === 'step') { g.log.push(d); if (g.log.length > 40) g.log.shift(); }
    else if (event === 'text') { bot.text += d.t || ''; }
    else if (event === 'sources') bot.sources = [...(bot.sources || []), ...(d.sources || [])];
    else if (event === 'file' || event === 'action') on?.(event, d);
    else if (event === 'check') g.check = { ok: !!d.ok, gaps: d.gaps || [] };
    else if (event === 'error') bot.error = d.message || A.tx('failed');
    else if (event === 'done') g.phase = 'done';
    else if (event === 'usage') A.setLeft?.(d.left);
    paint();
  });
}

const KIND_ICON = { search: '🔎', read: '📄', code: '🐍', plugin: '🧩', draft: '✍️', limit: '⛔' };
/** The plan before it runs: edit, add or remove steps, see the cost, pick a credit limit, then Start. */
function reviewCard(g) {
  const box = document.createElement('div'); box.className = 'research agent ag-review';
  const est = g.estimate ? L(`About ${g.estimate.low}–${g.estimate.high} credits`, `ခန့်မှန်း credit ${g.estimate.low}–${g.estimate.high}`, `Credit ${g.estimate.low}–${g.estimate.high} bang`) : '';
  box.innerHTML = `<b>${A.esc(L('Here is my plan — change anything, then start', 'ဒါ အစီအစဉ်ပါ — ပြင်ချင်တာ ပြင်ပြီး စပါ', 'Hih ka ngeina ahi — khel in, tua ciangin pan in'))}</b><div class="ag-steps"></div>
    <button class="ag-add">+ ${A.esc(L('Add a step', 'အဆင့် ထည့်', 'Kalsuan behlap'))}</button>
    <div class="ag-meta"><span>${A.esc(est)}</span>${g.accounts?.length ? `<span>· ${A.esc(L('can read your connected accounts', 'ချိတ်ထားတဲ့ account ကို ဖတ်နိုင်', 'na account te sim thei'))}</span>` : ''}</div>
    <label class="ag-limit">${A.esc(L('Stop at', 'ဒီလောက်မှာ ရပ်', 'Tawp na'))} <select>${[g.limit, g.limit * 2, 0].filter((v, i, a) => a.indexOf(v) === i).map((v) => `<option value="${v}"${v === g.limit ? ' selected' : ''}>${v ? v + ' credits' : A.esc(L('No limit', 'ကန့်သတ်မထား', 'Khaam lo'))}</option>`).join('')}</select></label>
    <div class="ag-go"><button class="btn glass ag-cancel">${A.esc(L('Cancel', 'မလုပ်တော့', 'Khak'))}</button><button class="btn glass ag-bg" title="${A.esc(L('Keeps working when you close the app; you get a notification', 'App ပိတ်လည်း ဆက်လုပ်၊ ပြီးရင် အသိပေး', 'App khak zongin sem zel hi'))}">${A.esc(L('In background', 'နောက်ကွယ်မှာ', 'Nunglam ah'))}</button><button class="btn dark ag-start">${A.esc(L('Start', 'စမယ်', 'Pan'))}</button></div>`;
  const list = box.querySelector('.ag-steps');
  const draw = () => {
    list.replaceChildren(...g.steps.map((st, i) => {
      const row = document.createElement('div'); row.className = 'ag-step';
      row.innerHTML = `<span class="ri">${i + 1}</span><input value="${A.esc(st)}" maxlength="160"><button aria-label="Remove">×</button>`;
      row.querySelector('input').oninput = (e) => { g.steps[i] = e.target.value; };
      row.querySelector('button').onclick = () => { g.steps.splice(i, 1); draw(); };
      return row;
    }));
    box.querySelector('.ag-add').hidden = g.steps.length >= (g.maxSteps || 6);
  };
  draw();
  box.querySelector('.ag-add').onclick = () => { g.steps.push(''); draw(); list.lastChild?.querySelector('input')?.focus(); };
  box.querySelector('select').onchange = (e) => { g.limit = Number(e.target.value) || 0; };
  box.querySelector('.ag-start').onclick = () => { if (!g.steps.some((x) => x.trim())) return; decide.get(g)?.(true); };
  box.querySelector('.ag-cancel').onclick = () => decide.get(g)?.(false);
  box.querySelector('.ag-bg').onclick = () => { if (!g.steps.some((x) => x.trim())) return; decide.get(g)?.('bg'); };
  return box;
}
export function agentCard(g) {
  if (g.phase === 'review') { if (decide.has(g)) return reviewCard(g); g.phase = 'cancelled'; }
  const box = document.createElement('div'); box.className = 'research agent' + (g.phase === 'done' ? ' done' : '');
  const head = { plan: L('Planning…', 'အစီအစဉ် ဆွဲနေတယ်…', 'Ngaihsun lai…'), work: L('Working on it…', 'လုပ်ဆောင်နေတယ်…', 'Sem lai…'), done: L('Agent finished', 'Agent ပြီးပါပြီ', 'Agent zo hi'), cancelled: L('Cancelled', 'ပယ်ဖျက်ပြီး', 'Khak zo') }[g.phase] || '';
  const label = (s) => ({ search: L('Searching', 'ရှာနေ', 'Zong'), read: L('Reading', 'ဖတ်နေ', 'Sim'), code: L('Running', 'Run နေ', 'Run'), plugin: L('Using', 'သုံးနေ', 'Zang'), draft: L('Drafted', 'Draft လုပ်ပြီး', 'Draft bawl'), limit: L('Stopped at the credit limit', 'Credit limit မှာ ရပ်လိုက်ပြီ', 'Credit khaamna ah tawp') })[s.kind] || '';
  box.innerHTML = `<b>${A.esc(head)}</b>` +
    g.steps.map((p, i) => `<div class="rs ${g.phase === 'done' ? 'done' : ''}"><span class="ri">${g.phase === 'done' ? '✓' : i + 1}</span><span>${A.esc(p)}</span></div>`).join('') +
    (g.log.length ? `<div class="ag-log">${g.log.slice(-6).map((s) => `<span>${icon3(KIND_ICON[s.kind] || '•')} ${A.esc(label(s))} ${A.esc(s.t)}</span>`).join('')}</div>` : '') +
    (g.check ? `<div class="ag-check ${g.check.ok ? 'ok' : ''}">${g.check.ok ? '✓ ' + A.esc(L('Checked: nothing important missing', 'စစ်ပြီး: လိုတာ မရှိ', 'Et zo: a kiam om lo')) : '✓ ' + A.esc(L('Checked and added: ', 'စစ်ပြီး ဖြည့်ခဲ့: ', 'Et in behlap: ')) + A.esc(g.check.gaps.join(' · '))}</div>` : '') +
    (g.phase === 'work' ? '<div class="rs searching"><span class="ri"><i class="spin"></i></span><span></span></div>' : '');
  if (g.bg && g.phase === 'work') {
    const n = document.createElement('div'); n.className = 'ag-bgnote';
    n.innerHTML = `<span>${icon3('☁')} ${A.esc(g.status === 'queued' ? L('Starting in the background…', 'နောက်ကွယ်မှာ စနေတယ်…', 'Nunglam ah pan lai…') : L('Working in the background — you can close the app. You will get a notification.', 'နောက်ကွယ်မှာ လုပ်နေတယ် — App ပိတ်လို့ရ၊ ပြီးရင် အသိပေးမယ်။', 'Nunglam ah sem lai — app khak thei, a zawh ciangin theisak ding.'))}</span><button class="btn glass">${A.esc(L('Stop', 'ရပ်', 'Tawp'))}</button>`;
    n.querySelector('button').onclick = (e) => { e.currentTarget.disabled = true; A.api(`/agent/jobs/${g.job}/stop`, { method: 'POST' }).catch(() => {}); };
    box.append(n);
  }
  return box;
}

// ---- Following a background job (also after the app is reopened) ----
const following = new Set();
const FINAL = new Set(['done', 'failed', 'stopped']);
/** Keeps [m] (an Agent answer running on the server) up to date until the job ends. */
export async function followJob(m, changed) {
  const g = m.agent; if (!g?.job || following.has(g.job)) return;
  following.add(g.job);
  try {
    for (let miss = 0; miss < 20;) {
      const r = await A.api('/agent/jobs/' + g.job).catch(() => null);
      if (r?.status === 404) { m.error = A.tx('failed'); g.phase = 'done'; m.pending = false; changed(); return; }
      const j = r?.ok ? (await r.json().catch(() => ({}))).job : null;
      if (!j) { miss++; await new Promise((res) => setTimeout(res, 5000)); continue; }
      miss = 0;
      g.status = j.status; g.steps = j.steps?.length ? j.steps : g.steps; g.log = j.log || g.log; if (j.check) g.check = j.check;
      m.text = j.text || ''; if (j.sources?.length) m.sources = j.sources;
      if (j.drafts?.length) { const old = m.drafts || []; m.drafts = j.drafts.map((d, i) => ({ ...d, ...(old[i] ? { state: old[i].state, editing: old[i].editing } : {}) })); }
      if (FINAL.has(j.status)) {
        g.phase = 'done'; m.pending = false;
        if (j.status === 'failed') m.error = j.error || A.tx('failed');
        if (j.status === 'stopped' && !m.text) m.text = L('Stopped.', 'ရပ်လိုက်ပြီ။', 'Tawp zo.');
        changed();
        if (document.hidden) notify(L('Agent finished', 'Agent ပြီးပါပြီ', 'Agent zo hi'), m.text || m.error || '');
        return;
      }
      changed();
      await new Promise((res) => setTimeout(res, document.hidden ? 15000 : 3000));
    }
  } finally { following.delete(g.job); }
}

/** Ready-made Agent jobs for real needs (tap to fill the box, then change the details). */
export const AGENT_TEMPLATES = () => [
  ['💼', L('Find a job + cover letter', 'အလုပ်ရှာ + cover letter', 'Nasep zong + cover letter'), L('Find 5 current job openings in Kuala Lumpur for a waiter or kitchen helper that accept Myanmar workers, compare pay and requirements in a table, and draft a short cover letter for the best one.', 'ကွာလာလမ်ပူမှာ မြန်မာအလုပ်သမား လက်ခံတဲ့ စားပွဲထိုး/မီးဖိုချောင်လက်ထောက် အလုပ် ၅ ခု ရှာပြီး လစာနဲ့ လိုအပ်ချက်ကို ဇယားနဲ့ နှိုင်းယှဉ်၊ အကောင်းဆုံးအတွက် cover letter အတို ရေးပေးပါ။', 'Kuala Lumpur ah nasep 5 zong in, table in teh in, cover letter tawm khat gelh in.')],
  ['⛪', L('Plan a church event', 'ဘုရားကျောင်း ပွဲ စီစဉ်', 'Biakinn pawi ngaihsut'), L('Plan a youth fellowship day for 60 people next month: budget table, schedule, a shopping list, an announcement in Zomi and English, and a calendar event.', 'နောက်လ လူ ၆၀ အတွက် လူငယ်ပွဲ စီစဉ်ပေးပါ: ဘတ်ဂျက်ဇယား၊ အချိန်ဇယား၊ ဝယ်စရာစာရင်း၊ ဇိုမီ/အင်္ဂလိပ် ကြေညာချက်နဲ့ calendar event။', 'Kha hong tung ding ah tangval pawi ngaihsut in: budget, hun, lei ding, thuzaksakna, calendar.')],
  ['🛒', L('Compare prices', 'ဈေးနှုန်း နှိုင်းယှဉ်', 'Man teh'), L('Compare the cheapest ways to send 1,000 MYR to Myanmar this week (fees, rate, speed) and tell me the best one.', 'ဒီအပတ် မလေးရှားကနေ မြန်မာကို 1,000 MYR ပို့ဖို့ အသက်သာဆုံးနည်းတွေ (ကြေး၊ ငွေလဲနှုန်း၊ မြန်နှုန်း) နှိုင်းယှဉ်ပြီး အကောင်းဆုံးကို ပြောပါ။', 'Myanmar ah MYR 1,000 khak ding man teh in.')],
  ['📖', L('Weekly Bible study pack', 'အပတ်စဉ် ကျမ်းစာလေ့လာမှု', 'Kal simin Lai Siangtho sinna'), L('Make a Bible study pack on Psalm 23 for a small group: background, 5 discussion questions, a short memory verse in Tedim and English, and a closing prayer.', 'ဆာလံ ၂၃ အတွက် အုပ်စုလေ့လာမှု ပြင်ပေးပါ: နောက်ခံ၊ ဆွေးနွေးမေးခွန်း ၅ ခု၊ တီးတိန်/အင်္ဂလိပ် အလွတ်ကျက်ကျမ်းချက်နဲ့ ဆုတောင်းချက်။', 'Late 23 sinna bawl in: a tunglam, dotna 5, lai ki phawk ding, thungetna.')],
];

// ---- Draft cards: the agent prepares an email or event; nothing happens until the user approves ----
const gmailUrl = (d) => { const q = new URLSearchParams({ view: 'cm', fs: '1', ...(d.to ? { to: d.to } : {}), su: d.subject || '', body: d.body || '' }); return 'https://mail.google.com/mail/?' + q; };
const ct = (v) => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/); return m ? (m[4] ? `${m[1]}${m[2]}${m[3]}T${m[4]}${m[5]}00` : `${m[1]}${m[2]}${m[3]}`) : null; };
const calUrl = (d) => {
  const s = ct(d.start); if (!s) return null;
  let e = ct(d.end);
  if (!e) { const x = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8) + (s.length === 8 ? 1 : 0), s.length === 8 ? 0 : +s.slice(9, 11) + 1, s.length === 8 ? 0 : +s.slice(11, 13))); e = x.toISOString().replace(/[-:]/g, '').slice(0, s.length === 8 ? 8 : 15); }
  const q = new URLSearchParams({ action: 'TEMPLATE', text: d.title || '', dates: `${s}/${e}`, ...(d.location ? { location: d.location } : {}), ...(d.details ? { details: d.details } : {}), ...(d.recur ? { recur: d.recur } : {}) });
  return 'https://calendar.google.com/calendar/render?' + q;
};
const when = (v) => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/); if (!m) return v || ''; const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)); return d.toLocaleString(undefined, { dateStyle: 'medium', ...(m[4] ? { timeStyle: 'short' } : {}) }); };
export function draftCards(m, changed) {
  const wrap = document.createElement('div'); wrap.className = 'drafts';
  for (const d of m.drafts) {
    const card = document.createElement('div'); card.className = 'draft ' + (d.state || '');
    const email = d.kind === 'email';
    const fields = email ? [['to', L('To', 'သို့', 'Tung'), 'email'], ['subject', L('Subject', 'ခေါင်းစဉ်', 'Thupi'), 'text'], ['body', L('Message', 'စာ', 'Laigelh'), 'area']]
      : [['title', L('Event', 'ပွဲ', 'Hun'), 'text'], ['start', L('Starts', 'စချိန်', 'Pan hun'), 'datetime-local'], ['end', L('Ends', 'ပြီးချိန်', 'Zo hun'), 'datetime-local'], ['location', L('Where', 'နေရာ', 'Mun'), 'text'], ['details', L('Details', 'အသေးစိတ်', 'Kicinna'), 'area']];
    const head = `<div class="dr-head">${email ? icon3('✉') + ' ' + A.esc(L('Email draft', 'Email မူကြမ်း', 'Email draft')) : d.kind === 'alarm' ? icon3('⏰') + ' ' + A.esc(L('Alarm', 'နှိုးစက်')) : icon3('📅') + ' ' + A.esc(L('Calendar event', 'ပြက္ခဒိန် ပွဲ', 'Calendar hun'))}<span>${d.state === 'done' ? A.esc(L('Opened', 'ဖွင့်ပြီး', 'Hong zo')) : d.state === 'cancelled' ? A.esc(L('Cancelled', 'ပယ်ပြီး', 'Khak zo')) : A.esc(L('Needs your OK', 'သင့်ခွင့်ပြုချက် လို', 'Na phalna kisam'))}</span></div>`;
    if (d.editing) {
      card.innerHTML = head + fields.map(([k, label, type]) => `<label class="dr-f"><span>${A.esc(label)}</span>${type === 'area' ? `<textarea data-k="${k}" rows="5">${A.esc(d[k] || '')}</textarea>` : `<input data-k="${k}" type="${type}" value="${A.esc(type === 'datetime-local' ? String(d[k] || '').slice(0, 16) : d[k] || '')}">`}</label>`).join('') +
        `<div class="dr-act"><button class="btn dark dr-save">${A.esc(L('Done', 'ပြီးပြီ', 'Zo'))}</button></div>`;
      card.querySelector('.dr-save').onclick = () => { card.querySelectorAll('[data-k]').forEach((x) => { d[x.dataset.k] = x.value.trim(); }); d.editing = false; changed(); };
    } else {
      const rows = email ? [[L('To', 'သို့', 'Tung'), d.to || '—'], [L('Subject', 'ခေါင်းစဉ်', 'Thupi'), d.subject]] : [[L('When', 'ဘယ်အချိန်', 'Hun'), when(d.start) + (d.end ? ' – ' + when(d.end) : '')], [L('Where', 'နေရာ', 'Mun'), d.location]];
      card.innerHTML = head + (email ? '' : `<div class="dr-title">${A.esc(d.title || '')}</div>`) + rows.filter((r) => r[1]).map(([k, v]) => `<div class="dr-row"><span>${A.esc(k)}</span><b>${A.esc(v)}</b></div>`).join('') +
        `<div class="dr-body">${A.esc((email ? d.body : d.details) || '')}</div>` +
        (d.kind === 'alarm' && !d.state ? `<div class="dr-note">${A.esc(L("A browser cannot set the phone's clock. Add it to your calendar and the calendar reminds you, or ask in the Android app.", 'Browser က ဖုန်းရဲ့ နာရီကို မသတ်မှတ်နိုင်ပါ။ Calendar ထဲ ထည့်ရင် Calendar က သတိပေးပါမယ်။ ဒါမှမဟုတ် Android app ထဲမှာ ခိုင်းပါ။'))}</div>` : '') +
        (d.state ? '' : `<div class="dr-act"><button class="btn glass dr-cancel">${A.esc(L('Cancel', 'မလုပ်တော့', 'Khak'))}</button><button class="btn glass dr-edit">${A.esc(L('Edit', 'ပြင်', 'Khel'))}</button><button class="btn dark dr-ok">${A.esc(email ? L('Open in Gmail', 'Gmail မှာ ဖွင့်', 'Gmail ah hong') : L('Add to Calendar', 'Calendar ထဲ ထည့်', 'Calendar ah koih'))}</button></div>`);
      card.querySelector('.dr-ok')?.addEventListener('click', () => { const u = email ? gmailUrl(d) : calUrl(d); if (!u) return A.toast(L('Check the date and time.', 'ရက်နဲ့ အချိန်ကို စစ်ပါ။', 'Ni leh hun et in.')); window.open(u, '_blank', 'noopener'); d.state = 'done'; changed(); });
      card.querySelector('.dr-edit')?.addEventListener('click', () => { d.editing = true; changed(); });
      card.querySelector('.dr-cancel')?.addEventListener('click', () => { d.state = 'cancelled'; changed(); });
    }
    wrap.append(card);
  }
  return wrap;
}

/** Every time Zolai GPT read a connected account: when, which, and what it looked for. */
export async function openConnActivity() {
  const r = await A.api('/connect/activity').catch(() => null);
  const items = r?.ok ? ((await r.json().catch(() => ({}))).items || []) : [];
  const name = { google: 'Google', github: 'GitHub' };
  const tool = { gmail_search: L('searched Gmail', 'Gmail ရှာ', 'Gmail zong'), gmail_read: L('read an email', 'email ဖတ်', 'email sim'), drive_search: L('searched Drive', 'Drive ရှာ', 'Drive zong'), drive_read: L('read a file', 'file ဖတ်', 'file sim'), github_mine: L('listed GitHub', 'GitHub စာရင်း', 'GitHub list'), github_file: L('read a file', 'file ဖတ်', 'file sim') };
  const box = document.createElement('div'); box.className = 'act-sheet';
  box.innerHTML = `<h3>${A.esc(L('Account activity', 'Account သုံးခဲ့တာ', 'Account zatna'))}</h3>
    <p class="muted" style="margin:0 0 8px">${A.esc(L('Zolai GPT can only read your connected accounts, and only when you ask. Every read is listed here.', 'Zolai GPT က သင်ချိတ်ထားတဲ့ account ကို သင်မေးမှသာ ဖတ်ပြီး၊ ဖတ်တိုင်း ဒီမှာ ပြပါတယ်။', 'Na dot ciang bek sim hi; sim khempeuh hih ah kilang hi.'))}</p>
    ${items.length ? items.map((a) => `<div class="act-row ${a.ok ? '' : 'bad'}"><b>${A.esc(name[a.provider] || a.provider)}</b><span>${A.esc(tool[a.tool] || a.tool)}${a.what ? ' · ' + A.esc(a.what) : ''}</span><time>${A.esc(new Date(a.at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }))}</time></div>`).join('') : `<div class="muted">${A.esc(L('Nothing yet.', 'မရှိသေးပါ။', 'Om nai lo hi.'))}</div>`}`;
  A.openSheet(box);
}

// =====================================================================
// KNOWLEDGE BASE — the user's own documents, used in chat answers
// =====================================================================
export const knowledgeOn = () => { try { return localStorage.getItem('zgapp-kb') === '1'; } catch { return false; } };
export function openKnowledge(readDoc) {
  openView(L('Knowledge', 'Knowledge (ကိုယ်ပိုင် ဖိုင်)', 'Knowledge'), (body) => {
    body.classList.add('page');
    body.innerHTML = `<p class="muted">${A.esc(L('Add your documents (PDF, Word as text, notes, CSV). When it is on, Zolai GPT answers from them and names the document.', 'ကိုယ့်ဖိုင်တွေ (PDF၊ စာ၊ မှတ်စု၊ CSV) ထည့်ထားပါ။ ဖွင့်ထားရင် Zolai GPT က အဲဒီဖိုင်တွေကနေ ဖြေပြီး ဘယ်ဖိုင်က ဆိုတာ ပြောပြပါမယ်။', 'Na file te koih in. Zolai GPT in tua pan a dawng ding hi.'))}</p>
      <label class="switch-row"><span>${A.esc(L('Use in chat', 'Chat မှာ သုံးမယ်', 'Chat ah zang'))}</span><input type="checkbox" class="kb-on" ${knowledgeOn() ? 'checked' : ''}></label>
      <button class="btn dark kb-add">+ ${A.esc(L('Add a document', 'ဖိုင် ထည့်မယ်', 'File koih'))}</button>
      <input type="file" class="kb-file" accept=".pdf,.txt,.md,.csv,.json,.html,.srt,.tsv,text/*,application/pdf" hidden multiple>
      <div class="kb-list"></div>`;
    const list = body.querySelector('.kb-list');
    body.querySelector('.kb-on').onchange = (e) => { try { localStorage.setItem('zgapp-kb', e.target.checked ? '1' : '0'); } catch {} };
    const draw = (docs) => {
      list.replaceChildren();
      if (!docs.length) { list.innerHTML = `<p class="muted">${A.esc(L('No documents yet.', 'ဖိုင် မရှိသေးပါ။', 'File om nai lo hi.'))}</p>`; return; }
      for (const d of docs) {
        const row = document.createElement('div'); row.className = 'plug';
        row.innerHTML = `<span class="plug-ic" style="background:#5B6CFF">${icon3('📄')}</span><span class="plug-txt"><b>${A.esc(d.name)}</b><span>${Math.round(d.chars / 1000)}k ${A.esc(L('characters', 'စာလုံး', 'laimal'))} · ${d.passages} ${A.esc(L('passages', 'အပိုင်း', 'tawm'))}</span></span><button class="plug-btn">${A.esc(L('Remove', 'ဖျက်', 'Phiat'))}</button>`;
        row.querySelector('button').onclick = async () => { const r = await A.api('/knowledge/' + encodeURIComponent(d.id), { method: 'DELETE' }); if (r.ok) draw((await r.json()).docs || []); };
        list.append(row);
      }
    };
    const load = async () => {
      const r = await A.api('/knowledge');
      if (!r.ok) { list.innerHTML = `<p class="muted">${A.esc(r.status === 404 ? L('Needs the latest server update.', 'Server update လိုသေးပါတယ်။', 'Server update kisam lai hi.') : L('Could not load.', 'ဖွင့်မရပါ။', 'Hong thei lo.'))}</p>`; return; }
      draw((await r.json()).docs || []);
    };
    const input = body.querySelector('.kb-file');
    body.querySelector('.kb-add').onclick = () => input.click();
    input.onchange = async () => {
      for (const f of [...input.files].slice(0, 5)) {
        A.toast(L('Reading ', 'ဖတ်နေတယ် ', 'Sim lai ') + f.name + '…');
        try {
          const text = (await readDoc(f, 400000)).trim();
          if (!text) { A.toast(L('No text found in that file.', 'ဖိုင်ထဲမှာ စာ မတွေ့ပါ။', 'Laimal om lo hi.')); continue; }
          const r = await A.api('/knowledge', json('POST', { name: f.name, text }));
          const j = await r.json().catch(() => ({}));
          if (!r.ok) { A.toast(j.message || A.tx('failed')); continue; }
          draw(j.docs || []);
          try { localStorage.setItem('zgapp-kb', '1'); body.querySelector('.kb-on').checked = true; } catch {}
        } catch { A.toast(A.tx('failed')); }
      }
      input.value = '';
    };
    load();
  });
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
  { title: L('Church emails → to-do', 'ဘုရားကျောင်း email → လုပ်စရာ', 'Biakinn email → sem ding'), prompt: L('Read my emails from this week about church or choir and make a short to-do list with dates.', 'ဒီအပတ် ဘုရားကျောင်း/ဓမ္မတေး email တွေ ဖတ်ပြီး ရက်စွဲနဲ့ လုပ်စရာစာရင်း လုပ်ပေးပါ။', 'Tu kal sung biakinn email te sim in, sem ding list bawl in.'), time: '07:30', agent: true },
  { title: L('Bitcoin alert', 'Bitcoin သတိပေး', 'Bitcoin alert'), prompt: L('Check the Bitcoin price in USD.', 'Bitcoin ဈေး (USD) စစ်ပါ။', 'Bitcoin man en in.'), time: '08:00', hourly: true, when: L('Bitcoin is under $60,000', 'Bitcoin $60,000 အောက် ရောက်ရင်', 'Bitcoin $60,000 nuai ah a tum leh') },
];

async function loadTasks() { const r = await A.api('/tasks'); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'tasks'); return (await r.json()).tasks || []; }
async function saveTasks(list) { const r = await A.api('/tasks', json('PUT', { tasks: list })); if (!r.ok) throw new Error('save'); return (await r.json()).tasks; }

/** Your pet brings the finished task (the app's own picture when the pet is put away). */
async function notify(title, text) {
  const icon = petChoice() === 'off' ? '/app/icons/icon-192.png' : await petLook(petChoice(), 'complete');
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body: text.replace(/[#*_`>\[\]]/g, '').slice(0, 180), icon }); } catch {}
}

/** When the app opens: run the tasks that are due and show their results. */
export async function runDueTasks() {
  try {
    const r = await A.api('/tasks/run-due', json('POST', { language: A.aiLang() }));
    if (!r.ok) return;
    const { results } = await r.json();
    if (!results?.length) return;
    const shown = results.filter((x) => x.alert !== false);
    if (!shown.length) return;
    for (const x of shown) notify((x.alert ? '🔔 ' : '') + x.title, x.text);
    const w = document.createElement('div');
    w.innerHTML = `<h3>${A.esc(L('Your scheduled tasks', 'သင့် Scheduled task များ', 'Na task te'))}</h3>` + shown.map((x) => `<div class="task-result"><b>${x.alert ? icon3('🔔') + ' ' : ''}${A.esc(x.title)}</b><div class="md">${A.md(x.text)}</div></div>`).join('');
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
        card.innerHTML = `<div class="tc-head"><span><b>${A.esc(t.title)}</b><small>${A.esc(t.time)}${t.hourly ? ' · ' + A.esc(L('hourly', 'နာရီတိုင်း', 'hun simin')) : ''} · ${A.esc(days)}${t.on ? '' : ' · ' + A.esc(L('Off', 'ပိတ်', 'Khak'))}${t.when ? ' · ' + icon3('🔔') + ' ' + A.esc(t.when) : ''}</small></span><button class="pill-btn run">${A.esc(L('Run now', 'အခု လုပ်', 'Tu in sem'))}</button></div>${t.last ? `<div class="md tc-last">${A.md(t.last.text)}</div><small class="muted">${new Date(t.last.at).toLocaleString()}</small>` : ''}<div class="tc-act"><button class="edit">${A.esc(L('Edit', 'ပြင်', 'Khel'))}</button><button class="del">${A.esc(L('Delete', 'ဖျက်', 'Phiat'))}</button></div>`;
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
        <input class="te-when" maxlength="300" placeholder="${A.esc(L('Alert only when… (optional) e.g. Bitcoin is under $60,000', 'ဒီလိုဖြစ်မှ သတိပေး… (မထည့်လည်းရ) ဥပမာ Bitcoin $60,000 အောက်ရောက်ရင်', 'Hih bang hi leh bek…'))}" value="${A.esc(t?.when || '')}">
        <label class="sw-row"><span><b>${A.esc(L('Every hour', 'နာရီတိုင်း', 'Hun simin'))}</b><small>${A.esc(L('From the time above until midnight', 'အပေါ်က အချိန်ကနေ ညသန်းခေါင်ထိ', 'Hun tung pan'))}</small></span><input type="checkbox" class="te-hourly" ${t?.hourly ? 'checked' : ''}></label>
        <label class="sw-row"><span><b>${icon3('🤖')} ${A.esc(L('Do it as an Agent', 'Agent အဖြစ် လုပ်', 'Agent bangin sem'))}</b><small>${A.esc(L('Plans, searches, reads your connected accounts and checks itself (paid plans)', 'အစီအစဉ်ဆွဲ၊ ရှာ၊ ချိတ်ထားတဲ့ account ဖတ်ပြီး ပြန်စစ် (ငွေပေး plan)', 'Ngaihsun, zong, sim in et kik hi (pen plan)'))}</small></span><input type="checkbox" class="te-agent" ${t?.agent ? 'checked' : ''}></label>
        <label class="sw-row"><span><b>${A.esc(L('On', 'ဖွင့်', 'Hong'))}</b></span><input type="checkbox" class="te-on" ${t?.on === false ? '' : 'checked'}></label>
        <button class="btn dark te-save">${A.esc(L('Save', 'သိမ်း', 'Khol'))}</button>`;
      w.querySelectorAll('.te-days button').forEach((b) => { b.onclick = () => { const d = +b.dataset.d; if (days.has(d)) days.delete(d); else days.add(d); b.classList.toggle('on'); }; });
      w.querySelector('.te-save').onclick = async () => {
        const prompt = w.querySelector('.te-prompt').value.trim(); if (!prompt) return;
        const item = { ...(t && !fresh ? { id: t.id } : {}), title: w.querySelector('.te-title').value.trim(), prompt, time: w.querySelector('input[type=time]').value || '08:00', days: [...days], tz: tz(), on: w.querySelector('.te-on').checked, when: w.querySelector('.te-when').value.trim() || undefined, hourly: w.querySelector('.te-hourly').checked || undefined, agent: w.querySelector('.te-agent').checked || undefined };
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
