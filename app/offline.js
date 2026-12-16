// Zolai GPT web app — Offline AI (as on Android): answers with no internet and no credits.
// 1) Chrome's built-in Gemini Nano (Prompt API) when the browser has it.
// 2) Otherwise the same on-device model as the Android app (a MediaPipe .task file from
//    /api/app/offline-model), downloaded once into this browser's cache and run with WebGPU.
import { openView } from './features.js?v=119';

let A; // helpers from app.js: api, lang(), toast, esc, md
export function initOffline(helpers) { A = helpers; }

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-genai@0.10.30';
// The runtime is kept in the same cache as the model, so Offline AI starts with no internet.
const RUNTIME = [`${MP}/genai_bundle.mjs`, `${MP}/wasm/genai_wasm_internal.js`, `${MP}/wasm/genai_wasm_internal.wasm`];
async function runtimeUrl(url, type) {
  const c = await caches.open(CACHE);
  let hit = await c.match(url);
  if (!hit) { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); await c.put(url, r.clone()); hit = r; }
  return URL.createObjectURL(new Blob([await hit.arrayBuffer()], { type }));
}
const CACHE = 'zg-offline-model';
const $ = (s, r = document) => r.querySelector(s);
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;

let engine = null; // { kind: 'nano' | 'mp', ask(prompt, onPart): Promise<string> }

async function nanoStatus() {
  try { return globalThis.LanguageModel ? await globalThis.LanguageModel.availability() : 'unavailable'; } catch { return 'unavailable'; }
}

async function cachedModel(url) {
  try { const c = await caches.open(CACHE); return await c.match(url); } catch { return null; }
}

/** Downloads the model into the cache with progress (0..1). */
async function downloadModel(url, sizeMb, onProgress) {
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length')) || sizeMb * 1048576 || 0;
  const reader = res.body.getReader();
  const parts = []; let done = 0;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    parts.push(value); done += value.length;
    if (total) onProgress(Math.min(1, done / total));
  }
  const blob = new Blob(parts, { type: 'application/octet-stream' });
  const c = await caches.open(CACHE);
  for (const u of RUNTIME) if (!(await c.match(u))) { const r = await fetch(u); if (r.ok) await c.put(u, r); }
  await c.put(url, new Response(blob, { headers: { 'content-length': String(blob.size) } }));
}

async function loadMediaPipe(url) {
  const hit = await cachedModel(url);
  if (!hit) throw new Error('not downloaded');
  const blobUrl = URL.createObjectURL(await hit.blob());
  const { LlmInference } = await import(await runtimeUrl(RUNTIME[0], 'text/javascript'));
  const files = { wasmLoaderPath: await runtimeUrl(RUNTIME[1], 'text/javascript'), wasmBinaryPath: await runtimeUrl(RUNTIME[2], 'application/wasm') };
  const llm = await LlmInference.createFromOptions(files, { baseOptions: { modelAssetPath: blobUrl }, maxTokens: 1280, topK: 40, temperature: 0.7 });
  return {
    kind: 'mp',
    ask: (prompt, onPart) => new Promise((resolve) => {
      let text = '';
      llm.generateResponse(prompt, (part, finished) => { text += part; onPart(text); if (finished) resolve(text); });
    }),
  };
}

async function loadNano(onProgress) {
  const s = await globalThis.LanguageModel.create({
    monitor(m) { m.addEventListener('downloadprogress', (e) => onProgress(e.loaded)); },
  });
  return {
    kind: 'nano',
    ask: async (prompt, onPart) => {
      let text = '';
      for await (const chunk of s.promptStreaming(prompt)) { text = chunk.startsWith(text) ? chunk : text + chunk; onPart(text); }
      return text;
    },
  };
}

export function openOffline() {
  openView(L('Offline AI', 'Offline AI', 'Offline AI'), (body) => {
    body.innerHTML = `<div class="page rc off">
      <p class="muted">${A.esc(L('Answers without internet and without credits, on this device. Good for simple questions, writing and translation when the network is down. Not as smart as the online AI.', 'Internet မလို၊ credit မကုန်ဘဲ ဒီစက်ပေါ်မှာ ဖြေပေးတယ်။ Internet ပြတ်ချိန် ရိုးရိုးမေးခွန်း၊ စာရေး၊ ဘာသာပြန်အတွက် သုံးပါ။ Online AI လောက် မတော်ပါ။', 'Internet om lo in zong a dawng thei hi.'))}</p>
      <div class="off-state"><p class="muted shimmer">…</p></div>
      <div class="off-chat" hidden><div class="off-turns"></div>
        <div class="off-row"><textarea class="rc-in off-in" rows="2" placeholder="${A.esc(L('Ask offline…', 'Offline မေးပါ…', 'Offline in dong in…'))}"></textarea><button class="btn dark off-send">${A.esc(L('Ask', 'မေး', 'Dong'))}</button></div></div></div>`;
    const state = $('.off-state', body), chat = $('.off-chat', body), turns = $('.off-turns', body);
    const bar = (p) => `<div class="off-bar"><i style="width:${Math.round(p * 100)}%"></i></div><small class="muted">${Math.round(p * 100)}%</small>`;
    const ready = () => {
      state.innerHTML = `<p class="off-ok">✓ ${A.esc(engine.kind === 'nano' ? L("Using Chrome's built-in AI (Gemini Nano)", 'Chrome ထဲက AI (Gemini Nano) သုံးနေ', 'Chrome AI zang') : L('Using the offline model on this device', 'ဒီစက်ပေါ်က offline model သုံးနေ', 'Offline model zang'))}</p>`
        + (engine.kind === 'mp' ? `<button class="btn glass sm off-del">${A.esc(L('Delete the model', 'Model ဖျက်', 'Model phiat'))}</button>` : '');
      chat.hidden = false;
      $('.off-del', state)?.addEventListener('click', async () => { if (!confirm(L('Delete the offline model from this browser?', 'Offline model ကို ဖျက်မလား?', 'Phiat ding?'))) return; await caches.delete(CACHE); engine = null; draw(); });
    };
    const send = async () => {
      const inp = $('.off-in', body), q = inp.value.trim(); if (!q || !engine) return;
      inp.value = '';
      const me = document.createElement('div'); me.className = 'off-me'; me.textContent = q; turns.append(me);
      const ai = document.createElement('div'); ai.className = 'off-ai md'; ai.innerHTML = '<span class="muted shimmer">…</span>'; turns.append(ai);
      $('.off-send', body).disabled = true;
      try { await engine.ask(q, (t) => { ai.innerHTML = A.md(t); }); } catch (e) { ai.innerHTML = `<p class="err-box">${A.esc(e?.message || 'Failed')}</p>`; }
      $('.off-send', body).disabled = false;
    };
    $('.off-send', body).onclick = send;
    $('.off-in', body).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });

    async function draw() {
      if (engine) { ready(); return; }
      chat.hidden = true;
      const nano = await nanoStatus();
      let model = { url: '', name: '', sizeMb: 0 };
      try { const r = await A.api('/app/offline-model'); if (r.ok) model = await r.json(); } catch {}
      const hasModel = model.url && await cachedModel(model.url);
      const gpu = !!navigator.gpu;
      const opts = [];
      if (nano !== 'unavailable') opts.push(`<button class="btn dark off-nano">${A.esc(nano === 'available' ? L("Use Chrome's built-in AI", 'Chrome ထဲက AI သုံး', 'Chrome AI zang') : L("Get Chrome's built-in AI (free download)", 'Chrome ထဲက AI ရယူ (အခမဲ့)', 'Chrome AI la'))}</button>`);
      if (model.url && gpu) opts.push(hasModel
        ? `<button class="btn dark off-load">${A.esc(L('Start the offline model', 'Offline model စ', 'Offline model kipan'))}</button>`
        : `<button class="btn glass off-get">${A.esc(L('Download', 'Download', 'Download'))} ${A.esc(model.name)}${model.sizeMb ? ` (${model.sizeMb} MB)` : ''}</button>`);
      state.innerHTML = opts.length ? `<div class="bc-acts">${opts.join('')}</div><div class="off-prog"></div>`
        : `<p class="muted">${A.esc(!gpu && model.url ? L('This browser cannot run the offline model (it needs WebGPU). Try Chrome or Edge on a computer, or the Android app.', 'ဒီ browser မှာ offline model မ run နိုင်ပါ (WebGPU လို)။ ကွန်ပျူတာ Chrome/Edge (သို့) Android app သုံးပါ။', 'Hih browser ah zang thei lo.') : L('Offline AI is not ready on this device yet.', 'ဒီစက်မှာ Offline AI မရသေးပါ။', 'Offline AI om nai lo.'))}</p>`;
      const prog = $('.off-prog', state);
      $('.off-nano', state)?.addEventListener('click', async () => {
        prog.innerHTML = bar(0);
        try { engine = await loadNano((p) => { prog.innerHTML = bar(p); }); ready(); } catch (e) { prog.innerHTML = `<p class="err-box">${A.esc(e?.message || 'Failed')}</p>`; }
      });
      $('.off-get', state)?.addEventListener('click', async (ev) => {
        ev.target.disabled = true; prog.innerHTML = bar(0);
        try { await downloadModel(model.url, model.sizeMb, (p) => { prog.innerHTML = bar(p); }); draw(); }
        catch (e) { ev.target.disabled = false; prog.innerHTML = `<p class="err-box">${A.esc(L('Could not download the model', 'Model download မရပါ', 'Download thei lo'))}: ${A.esc(e?.message || '')}</p>`; }
      });
      $('.off-load', state)?.addEventListener('click', async (ev) => {
        ev.target.disabled = true; prog.innerHTML = `<p class="muted shimmer">${A.esc(L('Starting… (about a minute the first time)', 'စနေ… (ပထမဆုံး ၁ မိနစ်လောက်)', 'Kipan lai…'))}</p>`;
        try { engine = await loadMediaPipe(model.url); ready(); } catch (e) { ev.target.disabled = false; prog.innerHTML = `<p class="err-box">${A.esc(e?.message || 'Failed')}</p>`; }
      });
    }
    draw();
  });
}

/**
 * Offline Village (the web side): a browser cannot use Bluetooth like the Android app, so chats travel
 * as a small file — shared with the phone's Share sheet (Quick Share, Bluetooth, Messenger…) or saved,
 * then opened on another phone or computer. Android reads and writes the same file.
 */
export function openVillage() {
  openView(L('Offline Village', 'အော့ဖ်လိုင်း ရွာ', 'Offline Khua'), (body) => {
    const list = (A.getChats?.() || []).filter((c) => c.messages?.some((m) => m.text)).slice(0, 40);
    body.innerHTML = `<div class="page rc vil">
      <p class="muted">${A.esc(L('No internet in the village? On Android, open More › Offline Village: phones close to each other connect by Bluetooth and Wi-Fi, one phone with internet answers for everyone, and the newest app can be passed on. Here you can pass chats as a small file and open files others sent you.', 'ရွာမှာ Internet မရှိဘူးလား? Android မှာ More › အော့ဖ်လိုင်း ရွာ ကိုဖွင့်ပါ — အနီးက ဖုန်းတွေ Bluetooth/Wi-Fi နဲ့ ချိတ်ပြီး Internet ရှိတဲ့ ဖုန်းတစ်လုံးက အားလုံးအတွက် ဖြေပေးမယ်၊ app အသစ်ကိုလည်း ဖုန်းချင်း ပို့နိုင်တယ်။ ဒီမှာတော့ chat တွေကို ဖိုင်လေးအဖြစ် ပို့နိုင်ပြီး တခြားသူ ပို့တဲ့ ဖိုင်ကို ဖွင့်နိုင်တယ်။', 'Internet om lo khua ah zong phone te kizopin a kithuah thei uh hi.'))}</p>
      <div class="pj-card"><b>${A.esc(L('Open a file someone sent', 'ပို့ထားတဲ့ ဖိုင် ဖွင့်', 'File hong'))}</b>
        <label class="btn dark vil-open-l">${A.esc(L('Choose file', 'ဖိုင် ရွေး', 'File teel'))}<input type="file" accept=".json,.zolai,application/json" hidden class="vil-open"></label></div>
      <div class="pj-card"><b>${A.esc(L('Share chats', 'Chat တွေ ပို့', 'Chat khak'))}</b>
        ${list.length ? `<div class="vil-list">${list.map((c, i) => `<label class="vil-row"><input type="checkbox" value="${i}"> <span>${A.esc(c.title || L('Chat', 'Chat', 'Chat'))}</span></label>`).join('')}</div>
        <button class="btn dark vil-share" disabled>${A.esc(L('Share as a file', 'ဖိုင်အဖြစ် ပို့', 'File in khak'))}</button>` : `<p class="muted">${A.esc(L('No chats yet', 'Chat မရှိသေး', 'Chat om nai lo'))}</p>`}</div></div>`;
    const picked = () => [...body.querySelectorAll('.vil-row input:checked')].map((x) => list[+x.value]);
    body.querySelectorAll('.vil-row input').forEach((x) => { x.onchange = () => { $('.vil-share', body).disabled = !picked().length; }; });
    $('.vil-share', body)?.addEventListener('click', async () => {
      const file = new File([JSON.stringify(villagePack(picked()))], `zolai-chats-${new Date().toISOString().slice(0, 10)}.zolai.json`, { type: 'application/json' });
      try {
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Zolai GPT' }); return; }
      } catch (e) { if (e.name === 'AbortError') return; }
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      A.toast(L('Saved. Send the file with Bluetooth, Messenger or Viber.', 'သိမ်းပြီ။ ဖိုင်ကို Bluetooth/Messenger/Viber နဲ့ ပို့ပါ။', 'Khol zo.'));
    });
    $('.vil-open', body).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 5e6) { A.toast(L('This file is too big.', 'ဖိုင် ကြီးလွန်းတယ်။', 'A lian lua.')); return; }
      const got = villageRead(await f.text());
      if (!got.length) { A.toast(L('This is not a Zolai GPT chat file.', 'Zolai GPT chat ဖိုင် မဟုတ်ပါ။', 'Zolai GPT file hi lo.')); return; }
      A.addChats(got);
      A.toast(L(`${got.length} chats added to your chats`, `Chat ${got.length} ခု ထည့်ပြီး`, `Chat ${got.length} guang zo`));
    };
  });
}

/** The shared file format (same as the Android app): {zolai:'village', v:1, chats:[{title, m:[{r:'u'|'m', t}]}]}. */
export function villagePack(list) {
  return { zolai: 'village', v: 1, chats: list.map((c) => ({ title: String(c.title || '').slice(0, 80), m: c.messages.filter((m) => m.text).slice(-200).map((m) => ({ r: m.role === 'user' ? 'u' : 'm', t: String(m.text).slice(0, 20000) })) })) };
}
export function villageRead(text) {
  let d; try { d = JSON.parse(text); } catch { return []; }
  if (d?.zolai !== 'village' || !Array.isArray(d.chats)) return [];
  const now = Date.now();
  return d.chats.slice(0, 100).map((c, i) => ({
    id: 'c' + (now + i).toString(36) + Math.random().toString(36).slice(2, 5),
    title: '📶 ' + String(c.title || 'Shared chat').slice(0, 80), updated: now - i,
    messages: (Array.isArray(c.m) ? c.m : []).filter((m) => typeof m?.t === 'string' && m.t.trim()).slice(0, 200).map((m) => ({ role: m.r === 'u' ? 'user' : 'model', text: m.t.slice(0, 20000) })),
  })).filter((c) => c.messages.length);
}
