// ZoLaiGPT web app — Studio: Live Interpreter, Audio Overview (podcast), Canvas, Video.
import { openView, closeView, readSSE, encodeWav } from './features.js?v=29';

let A; // helpers from app.js: api, lang(), aiLang(), toast, esc, md, openPlans, voice()
export function initStudio(helpers) { A = helpers; }

const $ = (s, r = document) => r.querySelector(s);
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const json = (body) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const b64ToBlob = (b64, type) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type }); };
const download = (blob, name) => { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };

/** A failed request: plan or credits problems lead to Plans. */
async function problem(res) {
  const j = await res.json().catch(() => ({}));
  if (res.status === 402 || j.error === 'PLAN_REQUIRED') { A.toast(j.message || L('This needs a plan.', 'Plan လိုပါတယ်။', 'Plan kisam hi.')); A.openPlans?.(); return null; }
  if (res.status === 404 && !j.error) return L('This needs the latest server update.', 'Server update လိုသေးပါတယ်။', 'Server update kisam lai hi.');
  return j.message || L('Something went wrong. Please try again.', 'တစ်ခုခု မှားသွားပါတယ်။ ပြန်ကြိုးစားပါ။', 'Khat peuhmah khial hi. Sin kik in.');
}

// =====================================================================
// LIVE INTERPRETER — two people, two languages, one phone between them
// =====================================================================
const LANGS = ['English', 'Burmese', 'Zomi (Tedim)', 'Chinese', 'Thai', 'Malay', 'Korean', 'Japanese', 'Hindi', 'Spanish', 'French'];

export function openInterpreter() {
  openView(L('Interpreter', 'စကားပြန်', 'Pau lettu'), (body) => {
    const pick = store.get('zgapp-interp', { a: A.aiLang?.() || 'English', b: 'Burmese', face: false });
    if (pick.a === pick.b) pick.b = pick.a === 'English' ? 'Burmese' : 'English';
    const opts = (v) => LANGS.map((l) => `<option ${l === v ? 'selected' : ''}>${A.esc(l)}</option>`).join('');
    body.innerHTML = `<div class="page interp ${pick.face ? 'face' : ''}">
      <div class="ip-side b"><select class="ip-lang">${opts(pick.b)}</select><div class="ip-last"></div><button class="ip-mic" data-s="b"><span></span></button></div>
      <div class="ip-log"></div>
      <div class="ip-side a"><select class="ip-lang">${opts(pick.a)}</select><div class="ip-last"></div><button class="ip-mic" data-s="a"><span></span></button></div>
      <div class="ip-bar"><label class="ip-face"><input type="checkbox" ${pick.face ? 'checked' : ''}> ${A.esc(L('Face to face', 'မျက်နှာချင်းဆိုင်', 'Maitang kituak'))}</label>
        <form class="ip-type"><input placeholder="${A.esc(L('Or type…', 'ဒါမှမဟုတ် ရိုက်ပါ…', 'Ahih kei leh gelh in…'))}"><button>➜</button></form></div>
    </div>`;
    const w = $('.interp', body);
    const [selB, selA] = [$('.ip-side.b select', w), $('.ip-side.a select', w)];
    const save = () => { pick.a = selA.value; pick.b = selB.value; store.set('zgapp-interp', pick); };
    selA.onchange = selB.onchange = save;
    $('.ip-face input', w).onchange = (e) => { pick.face = e.target.checked; w.classList.toggle('face', pick.face); save(); };
    const label = (s) => ({ idle: L('Tap to talk', 'နှိပ်ပြီး ပြောပါ', 'Nek in gen in'), rec: L('Listening… tap to stop', 'နားထောင်နေတယ်… ရပ်ရန် နှိပ်ပါ', 'Ka ngai hi… khawlna ding nek in'), busy: L('Translating…', 'ဘာသာပြန်နေတယ်…', 'Ka let lai hi…') })[s];
    const mics = [...w.querySelectorAll('.ip-mic')];
    const setMic = (side, state) => mics.forEach((m) => { const mine = m.dataset.s === side; m.className = 'ip-mic' + (mine ? ' ' + state : ''); m.disabled = state === 'busy' || (state === 'rec' && !mine); m.firstChild.textContent = mine ? label(state) : label('idle'); });
    mics.forEach((m) => { m.firstChild.textContent = label('idle'); });

    let rec = null, ctx = null, player = null;
    const stopAll = () => { try { rec?.stop(true); } catch {} try { player?.stop(); } catch {} ctx?.close().catch(() => {}); ctx = null; };

    async function translate(side, payload) {
      setMic(side, 'busy');
      try {
        const r = await A.api('/studio/interpret', json({ a: selA.value, b: selB.value, ...payload }));
        if (!r.ok) { const m = await problem(r); if (m) A.toast(m); return; }
        const out = await r.json();
        if (!out.text) return;
        const fromSide = out.from === 'b' ? 'b' : 'a', toSide = fromSide === 'a' ? 'b' : 'a';
        const row = document.createElement('div'); row.className = 'ip-row ' + fromSide;
        row.innerHTML = `<small>${A.esc(out.heard || payload.text || '')}</small><b>${A.esc(out.text)}</b>`;
        $('.ip-log', w).prepend(row);
        $(`.ip-side.${toSide} .ip-last`, w).textContent = out.text;
        $(`.ip-side.${fromSide} .ip-last`, w).textContent = '';
        await speak(out.text);
      } catch { A.toast(L('No connection.', 'အင်တာနက် မရပါ။', 'Internet om lo hi.')); } finally { setMic(side, 'idle'); }
    }
    async function speak(text) {
      try {
        const r = await A.api('/tts', json({ text: text.slice(0, 1200), voice: A.voice?.() }));
        if (!r.ok) return;
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        const buf = await ctx.decodeAudioData(await r.arrayBuffer());
        await new Promise((done) => { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.onended = done; player = s; s.start(); });
      } catch {}
    }
    mics.forEach((m) => m.onclick = async () => {
      const side = m.dataset.s;
      if (rec) { rec.stop(); return; }
      try {
        rec = await record((pcm, rate) => {
          rec = null;
          if (!pcm) { setMic(side, 'idle'); return; }
          const wav = encodeWav(pcm, rate, 16000);
          let s = ''; const u = new Uint8Array(wav); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
          translate(side, { audio: { mimeType: 'audio/wav', data: btoa(s) } });
        });
        setMic(side, 'rec');
      } catch { A.toast(L('Allow the microphone to use the interpreter.', 'Microphone ခွင့်ပြုပါ။', 'Microphone phal in.')); }
    });
    $('.ip-type', w).onsubmit = (e) => { e.preventDefault(); const i = $('.ip-type input', w); const t = i.value.trim(); if (!t) return; i.value = ''; translate('a', { text: t }); };
    return stopAll;
  }, 'studio-view');
}

/** Records until stopped or ~1.4 s of silence after speech; calls done(pcmChunks, rate) (null = nothing heard). */
async function record(done) {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  await ctx.resume();
  const src = ctx.createMediaStreamSource(mic);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const chunks = []; let heard = 0, quiet = 0, floor = 0.01, ended = false;
  const finish = (cancel) => {
    if (ended) return; ended = true;
    try { proc.disconnect(); src.disconnect(); } catch {}
    mic.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {});
    done(!cancel && heard > 250 ? chunks : null, ctx.sampleRate);
  };
  proc.onaudioprocess = (ev) => {
    const d = ev.inputBuffer.getChannelData(0); let sum = 0; for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
    const rms = Math.sqrt(sum / d.length), ms = d.length / ctx.sampleRate * 1000;
    chunks.push(new Float32Array(d));
    if (rms > Math.max(0.018, floor * 3)) { heard += ms; quiet = 0; } else { if (!heard) floor = floor * 0.95 + rms * 0.05; else quiet += ms; }
    if ((heard > 300 && quiet > 1400) || chunks.length * ms > 30000) finish(false);
  };
  src.connect(proc); proc.connect(ctx.destination);
  return { stop: (cancel) => finish(!!cancel) };
}

// =====================================================================
// AUDIO OVERVIEW — two hosts talk your material through
// =====================================================================
export function openPodcast(source = '', title = '') {
  openView(L('Audio overview', 'အသံ အကျဉ်းချုပ်', 'Aw tawh genna'), (body) => {
    body.innerHTML = `<div class="page studio pod">
      <p class="muted">${A.esc(L('Two AI hosts talk through a document, an answer or a topic, like a podcast. Paid plans.', 'AI host နှစ်ယောက်က podcast လို ဆွေးနွေးပေးပါမယ်။ Paid plan လိုပါတယ်။', 'AI host nih in podcast bangin a gen ding uh hi. Paid plan kisam hi.'))}</p>
      <textarea class="pod-src" rows="8" placeholder="${A.esc(L('Paste text, notes or an article — or write a topic to explain…', 'စာ၊ မှတ်စု ဒါမှမဟုတ် ဆောင်းပါး ထည့်ပါ…', 'Laigelh, note ahih kei leh thupi koih in…'))}"></textarea>
      <div class="pod-row"><select class="pod-min"><option value="2">2 min</option><option value="4" selected>4 min</option><option value="6">6 min</option></select>
      <button class="btn dark pod-go">${A.esc(L('Make audio overview', 'Audio ထုတ်မယ်', 'Audio bawl'))}</button></div>
      <div class="pod-out"></div></div>`;
    const w = $('.pod', body);
    $('.pod-src', w).value = source;
    let ctrl = null;
    $('.pod-go', w).onclick = async () => {
      const text = $('.pod-src', w).value.trim();
      if (text.length < 40) { A.toast(L('Add a bit more text (or a topic with a few sentences).', 'စာ နည်းနည်း ထပ်ထည့်ပါ။', 'Laigelh tawm khat behlap in.')); return; }
      const out = $('.pod-out', w); const go = $('.pod-go', w); go.disabled = true;
      out.innerHTML = `<div class="research"><div class="rs"><span class="ri"><i class="spin"></i></span><span class="pod-stage">${A.esc(L('Writing the conversation…', 'ဆွေးနွေးချက် ရေးနေတယ်…', 'Kihona ka gelh lai hi…'))}</span></div></div>`;
      ctrl = new AbortController();
      try {
        const r = await A.api('/studio/podcast', { ...json({ source: text, language: A.aiLang?.(), minutes: Number($('.pod-min', w).value) }), signal: ctrl.signal });
        if (!r.ok) { const m = await problem(r); out.innerHTML = m ? `<p class="err">${A.esc(m)}</p>` : ''; return; }
        let script = null;
        await readSSE(r, (ev, d) => {
          if (ev === 'script') { script = d; $('.pod-stage', out).textContent = L('Recording the voices…', 'အသံ သွင်းနေတယ်…', 'Aw ka lak lai hi…'); }
          else if (ev === 'progress') $('.pod-stage', out).textContent = `${L('Recording the voices…', 'အသံ သွင်းနေတယ်…', 'Aw ka lak lai hi…')} ${d.done + 1}/${d.total}`;
          else if (ev === 'audio') {
            const blob = b64ToBlob(d.data, d.mime || 'audio/wav'); const url = URL.createObjectURL(blob);
            const name = (script?.title || title || 'Audio overview').slice(0, 60);
            out.innerHTML = `<div class="pod-card"><b>${A.esc(name)}</b><audio controls src="${url}"></audio>
              <button class="btn pod-dl">${A.esc(L('Download', 'ဒေါင်းလုဒ်', 'Download'))}</button>
              <details><summary>${A.esc(L('Transcript', 'စာသား', 'Laigelh'))}</summary>${(script?.lines || []).map((l) => `<p><b>${l.s === 'A' ? 'Host' : 'Guest'}:</b> ${A.esc(l.t)}</p>`).join('')}</details></div>`;
            $('.pod-dl', out).onclick = () => download(blob, name.replace(/[^\p{L}\p{N} _-]+/gu, '') + '.wav');
            $('audio', out).play().catch(() => {});
          } else if (ev === 'usage') A.setLeft?.(d.left);
          else if (ev === 'error') out.innerHTML = `<p class="err">${A.esc(d.message)}</p>`;
        });
      } catch (e) { if (e.name !== 'AbortError') out.innerHTML = `<p class="err">${A.esc(L('No connection.', 'အင်တာနက် မရပါ။', 'Internet om lo hi.'))}</p>`; }
      finally { go.disabled = false; }
    };
    if (source) setTimeout(() => $('.pod-go', w).click(), 50);
    return () => ctrl?.abort();
  }, 'studio-view');
}

// =====================================================================
// CANVAS — a document or code you edit together with ZoLaiGPT
// =====================================================================
const codeOnly = (t) => /^\s*```[\w+-]*\n[\s\S]*\n```\s*$/.test(t) && (t.match(/```/g) || []).length === 2;

export function openCanvas(text = '', onSave = null) {
  let kind = codeOnly(text) ? 'code' : 'text';
  let doc = kind === 'code' ? text.replace(/^\s*```[\w+-]*\n/, '').replace(/\n```\s*$/, '') : text;
  const fence = kind === 'code' ? (text.match(/^\s*```([\w+-]*)/)?.[1] || '') : '';
  openView('Canvas', (body) => {
    body.innerHTML = `<div class="page canvas ${kind}">
      <div class="cv-tools"><button data-a="undo" disabled>↶ ${A.esc(L('Undo', 'နောက်ပြန်', 'Kik'))}</button><button data-a="copy">${A.esc(L('Copy', 'ကူး', 'Copy'))}</button><button data-a="dl">${A.esc(L('Download', 'ဒေါင်းလုဒ်', 'Download'))}</button>${onSave ? `<button data-a="save">${A.esc(L('Save to chat', 'Chat ထဲ သိမ်း', 'Chat ah koih'))}</button>` : ''}
        <select class="cv-kind"><option value="text">${A.esc(L('Document', 'စာရွက်', 'Laigelh'))}</option><option value="code">Code</option></select></div>
      <div class="cv-quick">${(kind === 'code' ? [L('Add comments', 'Comment ထည့်', 'Comment behlap'), L('Find bugs and fix them', 'Bug ရှာပြင်', 'Bug zong in bawl'), L('Make it faster', 'ပိုမြန်အောင်', 'Manlang zaw in')] : [L('Make it shorter', 'ပိုတိုအောင်', 'Tomzaw in'), L('Make it more formal', 'ပိုတရားဝင်အောင်', 'Formal zaw in'), L('Fix grammar and spelling', 'သဒ္ဒါ ပြင်', 'Grammar bawl'), L('Translate to Burmese', 'မြန်မာလို ပြန်', 'Kawl in let')]).map((q) => `<button>${A.esc(q)}</button>`).join('')}</div>
      <textarea class="cv-doc" spellcheck="${kind === 'text'}"></textarea>
      <form class="cv-ask"><span class="cv-sel"></span><input placeholder="${A.esc(L('Ask for a change (select text to change only that part)', 'ပြင်ချင်တာ ပြောပါ (စာကို ရွေးရင် အဲ့အပိုင်းပဲ ပြင်မယ်)', 'Khel ding gen in (laigelh teel leh tua bek khel ding)'))}"><button aria-label="Send">➜</button></form></div>`;
    const w = $('.canvas', body), ta = $('.cv-doc', w), selInfo = $('.cv-sel', w);
    ta.value = doc; $('.cv-kind', w).value = kind;
    const history = [];
    let sel = null;
    const remember = () => { history.push(ta.value); $('[data-a=undo]', w).disabled = false; };
    const trackSel = () => {
      const s = ta.selectionStart, e = ta.selectionEnd;
      sel = e > s ? { s, e } : null;
      selInfo.textContent = sel ? L(`${e - s} chars selected`, `စာလုံး ${e - s} ရွေးထား`, `${e - s} teel`) : '';
    };
    ['select', 'keyup', 'mouseup'].forEach((ev) => ta.addEventListener(ev, trackSel));
    $('.cv-kind', w).onchange = (e) => { kind = e.target.value; w.className = "page canvas " + kind; ta.spellcheck = kind === 'text'; };
    const full = () => (kind === 'code' ? '```' + fence + '\n' + ta.value + '\n```' : ta.value);
    w.querySelector('.cv-tools').onclick = async (e) => {
      const a = e.target.closest('button')?.dataset.a; if (!a) return;
      if (a === 'undo' && history.length) { ta.value = history.pop(); $('[data-a=undo]', w).disabled = !history.length; }
      if (a === 'copy') { await navigator.clipboard.writeText(ta.value).catch(() => {}); A.toast(L('Copied', 'ကူးပြီး', 'Copy zo')); }
      if (a === 'dl') download(new Blob([ta.value], { type: 'text/plain' }), kind === 'code' ? `canvas.${fence || 'txt'}` : 'canvas.md');
      if (a === 'save') { onSave(full()); A.toast(L('Saved to the chat', 'Chat ထဲ သိမ်းပြီး', 'Chat ah koih zo')); }
    };
    async function change(instruction) {
      if (!ta.value.trim()) { A.toast(L('Write or paste something first.', 'အရင် စာ ရေးပါ။', 'A masa in gelh in.')); return; }
      const part = sel ? ta.value.slice(sel.s, sel.e) : undefined;
      w.classList.add('busy');
      try {
        const r = await A.api('/studio/canvas', json({ doc: ta.value, instruction, selection: part, kind, language: A.aiLang?.() }));
        if (!r.ok) { const m = await problem(r); if (m) A.toast(m); return; }
        const { text: out } = await r.json();
        remember();
        if (sel) { ta.value = ta.value.slice(0, sel.s) + out + ta.value.slice(sel.e); ta.setSelectionRange(sel.s, sel.s + out.length); }
        else ta.value = out;
        trackSel();
      } catch { A.toast(L('No connection.', 'အင်တာနက် မရပါ။', 'Internet om lo hi.')); }
      finally { w.classList.remove('busy'); }
    }
    $('.cv-ask', w).onsubmit = (e) => { e.preventDefault(); const i = $('.cv-ask input', w); const q = i.value.trim(); if (!q) return; i.value = ''; change(q); };
    $('.cv-quick', w).onclick = (e) => { const b = e.target.closest('button'); if (b) change(b.textContent); };
    if (!doc) ta.focus();
  }, 'studio-view canvas-view');
}

// =====================================================================
// VIDEO — Veo: a short clip from words (and a photo)
// =====================================================================
export function openVideo() {
  openView(L('Video', 'ဗီဒီယို', 'Video'), (body) => {
    body.innerHTML = `<div class="page studio vid">
      <p class="muted">${A.esc(L('Describe a video, from 8 seconds up to 1 minute. Add a photo to bring it to life. Ultra plan.', 'စက္ကန့် ၈ ကနေ ၁ မိနစ်အထိ ဗီဒီယို ဖော်ပြပါ။ ပုံထည့်ရင် လှုပ်ရှားအောင် လုပ်ပေးမယ်။ Ultra plan လိုပါတယ်။', 'Second 8 pan minute 1 dong video gen in. Photo koih leh a kilawng ding hi. Ultra plan kisam hi.'))}</p>
      <textarea class="vid-prompt" rows="4" placeholder="${A.esc(L('A drone flies over misty Chin hills at sunrise…', 'နေထွက်ချိန် မြူဆိုင်းနေတဲ့ ချင်းတောင်တန်းပေါ် drone ပျံ…', 'Ni suah hun in Chin mual tung ah drone leng…'))}"></textarea>
      <div class="pod-row"><select class="vid-ratio"><option value="16:9">16:9</option><option value="9:16">9:16</option></select>
        <select class="vid-len"><option value="8">8 s</option><option value="15">15 s</option><option value="30">30 s</option><option value="60">1 min</option></select>
        <label class="btn vid-photo">${A.esc(L('Photo', 'ပုံ', 'Photo'))}<input type="file" accept="image/*" hidden></label><span class="vid-pname muted"></span>
        <button class="btn dark vid-go">${A.esc(L('Make video', 'ဗီဒီယို ထုတ်', 'Video bawl'))}</button></div>
      <p class="muted vid-cost"></p><div class="vid-out"></div></div>`;
    const w = $('.vid', body);
    // Credits for each length come from the server (8 s ≈ 2,667; 1 min ≈ 19,000).
    const showCost = () => {
      const sec = $('.vid-len', w).value, cr = A.credits?.()?.videoCredits?.[sec];
      const time = { 8: '1–3', 15: '3–6', 30: '6–12', 60: '12–25' }[sec];
      $('.vid-cost', w).textContent = (cr ? L(`About ${Number(cr).toLocaleString()} credits`, `credits ${Number(cr).toLocaleString()} ခန့်`, `credits ${Number(cr).toLocaleString()} val`) + ' · ' : '') + L(`takes ${time} minutes`, `${time} မိနစ် ကြာမယ်`, `minute ${time} sawt ding`);
    };
    $('.vid-len', w).onchange = showCost; showCost();
    let photo = null, ctrl = null, tick = null;
    $('.vid-photo input', w).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const data = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(f); });
      photo = { mimeType: f.type || 'image/jpeg', data }; $('.vid-pname', w).textContent = f.name;
    };
    $('.vid-go', w).onclick = async () => {
      const prompt = $('.vid-prompt', w).value.trim();
      if (prompt.length < 3) { A.toast(L('Describe the video first.', 'ဗီဒီယို အရင် ဖော်ပြပါ။', 'Video a masa in gen in.')); return; }
      const out = $('.vid-out', w), go = $('.vid-go', w); go.disabled = true;
      const t0 = Date.now();
      out.innerHTML = `<div class="research"><div class="rs"><span class="ri"><i class="spin"></i></span><span class="vid-stage">${A.esc(L('Making your video…', 'ဗီဒီယို ထုတ်နေတယ်…', 'Video ka bawl lai hi…'))}</span> <span class="vid-part muted"></span> <span class="vid-time muted"></span></div></div>`;
      tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); const t = $('.vid-time', out); if (t) t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 1000);
      ctrl = new AbortController();
      try {
        const r = await A.api('/studio/video', { ...json({ prompt, image: photo, aspectRatio: $('.vid-ratio', w).value, seconds: Number($('.vid-len', w).value) }), signal: ctrl.signal });
        if (!r.ok) { const m = await problem(r); out.innerHTML = m ? `<p class="err">${A.esc(m)}</p>` : ''; return; }
        await readSSE(r, (ev, d) => {
          if (ev === 'video') {
            const blob = b64ToBlob(d.data, d.mime || 'video/mp4'); const url = URL.createObjectURL(blob);
            out.innerHTML = `<div class="pod-card">${d.note ? `<p class="muted">${A.esc(d.note)}</p>` : ''}<video controls autoplay loop playsinline src="${url}"></video><button class="btn vid-dl">${A.esc(L('Download', 'ဒေါင်းလုဒ်', 'Download'))}</button></div>`;
            $('.vid-dl', out).onclick = () => download(blob, 'zolai-video.mp4');
          } else if (ev === 'progress' && d.parts > 1) { const x = $('.vid-part', out); if (x) x.textContent = `${d.part} / ${d.parts}`; }
          else if (ev === 'usage') A.setLeft?.(d.left);
          else if (ev === 'error') out.innerHTML = `<p class="err">${A.esc(d.message)}</p>`;
        });
      } catch (e) { if (e.name !== 'AbortError') out.innerHTML = `<p class="err">${A.esc(L('No connection.', 'အင်တာနက် မရပါ။', 'Internet om lo hi.'))}</p>`; }
      finally { clearInterval(tick); go.disabled = false; }
    };
    return () => { ctrl?.abort(); clearInterval(tick); };
  }, 'studio-view');
}

// =====================================================================
// MUSIC — Lyria 3: a 30-second clip or a full song, with lyrics
// =====================================================================
const MUS_LENS = [[30, '30 s'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']];
const MUS_WAIT = { 30: '1', 60: '1–2', 120: '1–3', 180: '2–4', 300: '2–5' };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export function openMusic() {
  openView(L('Music', 'သီချင်း', 'La'), (body) => {
    body.innerHTML = `<div class="page studio mus">
      <p class="muted">${A.esc(L('Describe the music, or tap ✨ Plan for a full song plan (title, tempo, key, instruments, timed parts and lyrics) and new ideas. 30 seconds on paid plans; 1 to 5 minutes on Pro and Ultra.', 'သီချင်းကို ဖော်ပြပါ၊ ဒါမှမဟုတ် ✨ Plan ကိုနှိပ်ပြီး သီချင်း plan (ခေါင်းစဉ်၊ tempo၊ key၊ တူရိယာ၊ အချိန်နဲ့ အပိုင်းတွေ၊ စာသား) နဲ့ idea အသစ်တွေ ယူပါ။ စက္ကန့် ၃၀ က ငွေပေး plan၊ ၁ မိနစ်ကနေ ၅ မိနစ်ထိ Pro / Ultra။', 'La gen in, ahih kei leh ✨ Plan ah nek in: la plan (min, tempo, key, tumging, hun tawh a tawmte, kammal) le ngaihsutna thak. Second 30 pen plan ah; minute 1 panin 5 dong Pro / Ultra.'))}</p>
      <textarea class="mus-prompt" rows="3" placeholder="${A.esc(L('A warm acoustic worship song about the Chin hills at sunrise…', 'နေထွက်ချိန် ချင်းတောင်တန်းအကြောင်း နွေးထွေးတဲ့ acoustic သီချင်း…', 'Ni suah hun Chin mual tung tawh kisai la nuam…'))}"></textarea>
      <textarea class="mus-lyrics" rows="3" placeholder="${A.esc(L('Your own lyrics (optional)', 'ကိုယ်ပိုင် သီချင်းစာသား (မထည့်လည်း ရ)', 'Na la kammal (deih leh)'))}"></textarea>
      <div class="mus-lens" role="radiogroup">${MUS_LENS.map(([n, t]) => `<button class="chip-btn${n === 30 ? ' on' : ''}" data-s="${n}" role="radio" aria-checked="${n === 30}">${t}</button>`).join('')}</div>
      <div class="pod-row">
        <label class="mus-inst"><input type="checkbox"> ${A.esc(L('Instrumental', 'တူရိယာသက်သက်', 'Tumging bek'))}</label>
        <span class="mus-cost muted"></span></div>
      <div class="pod-row">
        <button class="btn mus-plan">✨ ${A.esc(L('Plan', 'Plan ဆွဲ', 'Plan'))}</button>
        <button class="btn dark mus-go">${A.esc(L('Make music', 'သီချင်း ဖန်တီး', 'La bawl'))}</button></div>
      <div class="mus-spec"></div>
      <div class="mus-out"></div></div>`;
    const w = $('.mus', body);
    let ctrl = null, tick = null, seconds = 30, spec = null, lyricsFromPlan = '';
    const cost = () => {
      const c = A.credits?.()?.musicCredits?.[seconds];
      $('.mus-cost', w).textContent = (c ? `≈ ${Number(c).toLocaleString()} ${L('credits', 'credit', 'credit')} · ` : '') + `${MUS_WAIT[seconds]} ${L('min to make', 'မိနစ် ကြာမယ်', 'minute sawt')}` + (seconds > 30 ? ` · Pro / Ultra` : '');
    };
    w.querySelectorAll('.mus-lens button').forEach((b) => b.onclick = () => {
      seconds = Number(b.dataset.s);
      w.querySelectorAll('.mus-lens button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
      if (spec) { spec = null; $('.mus-spec', w).innerHTML = `<p class="muted">${A.esc(L('Length changed: tap ✨ Plan again for a new plan.', 'အရှည် ပြောင်းသွားလို့ ✨ Plan ကို ပြန်နှိပ်ပါ။', 'A sauh a kikhel: ✨ Plan nek kik in.'))}</p>`; }
      cost();
    });
    cost();
    const drawSpec = (sp) => {
      spec = sp;
      const box = $('.mus-spec', w);
      const meta = [sp.genre, sp.mood, sp.bpm ? `${sp.bpm} BPM` : '', sp.key].filter(Boolean);
      box.innerHTML = `<div class="spec-card">
        <div class="spec-head"><b>${A.esc(sp.title)}</b><span class="muted">${mmss(sp.seconds)}</span><button class="spec-x" aria-label="${A.esc(L('Remove plan', 'Plan ဖယ်', 'Plan phiat'))}">✕</button></div>
        ${meta.length ? `<div class="spec-tags">${meta.map((m) => `<span>${A.esc(m)}</span>`).join('')}</div>` : ''}
        ${sp.instruments?.length ? `<p><span class="muted">${A.esc(L('Instruments', 'တူရိယာ', 'Tumging'))}:</span> ${A.esc(sp.instruments.join(', '))}</p>` : ''}
        ${sp.vocals ? `<p><span class="muted">${A.esc(L('Vocals', 'အဆို', 'Sa'))}:</span> ${A.esc(sp.vocals)}</p>` : ''}
        <ol class="spec-parts">${sp.sections.map((s) => `<li><span class="spec-t">${mmss(s.start)}–${mmss(s.end)}</span><b>${A.esc(s.name)}</b>${s.notes ? `<span class="muted"> · ${A.esc(s.notes)}</span>` : ''}</li>`).join('')}</ol>
        ${sp.ideas?.length ? `<p class="muted">${A.esc(L('More ideas', 'Idea နောက်ထပ်', 'Ngaihsutna dang'))}</p><div class="spec-ideas">${sp.ideas.map((i) => `<button class="chip-btn">${A.esc(i)}</button>`).join('')}</div>` : ''}
      </div>`;
      $('.spec-x', box).onclick = () => { spec = null; box.innerHTML = ''; };
      box.querySelectorAll('.spec-ideas button').forEach((b) => b.onclick = () => { $('.mus-prompt', w).value = b.textContent; if ($('.mus-lyrics', w).value === lyricsFromPlan) $('.mus-lyrics', w).value = ''; plan(); });
      const ly = $('.mus-lyrics', w);
      if (sp.lyrics && (!ly.value.trim() || ly.value === lyricsFromPlan)) { ly.value = sp.lyrics; ly.rows = 8; }
      lyricsFromPlan = sp.lyrics || '';
    };
    const plan = async () => {
      const btn = $('.mus-plan', w); btn.disabled = true;
      $('.mus-spec', w).innerHTML = `<p class="muted"><i class="spin"></i> ${A.esc(L('Planning the song…', 'သီချင်း plan ဆွဲနေတယ်…', 'La plan bawl lai…'))}</p>`;
      try {
        const ly = $('.mus-lyrics', w).value;
        const r = await A.api('/studio/music/plan', json({ prompt: $('.mus-prompt', w).value.trim(), lyrics: ly === lyricsFromPlan ? '' : ly, instrumental: $('.mus-inst input', w).checked, seconds, language: A.aiLang() }));
        if (!r.ok) { const m = await problem(r); $('.mus-spec', w).innerHTML = m ? `<p class="err">${A.esc(m)}</p>` : ''; return; }
        drawSpec((await r.json()).spec);
      } catch { $('.mus-spec', w).innerHTML = `<p class="err">${A.esc(L('No connection.', 'အင်တာနက် မရပါ။', 'Internet om lo hi.'))}</p>`; }
      finally { btn.disabled = false; }
    };
    $('.mus-plan', w).onclick = plan;
    $('.mus-go', w).onclick = async () => {
      const prompt = $('.mus-prompt', w).value.trim();
      if (prompt.length < 3 && !spec) { A.toast(L('Describe the music first, or tap ✨ Plan.', 'သီချင်းကို အရင် ဖော်ပြပါ၊ ဒါမှမဟုတ် ✨ Plan ကို နှိပ်ပါ။', 'La a masa in gen in, ahih kei leh ✨ Plan nek in.')); return; }
      const out = $('.mus-out', w), go = $('.mus-go', w); go.disabled = true;
      const t0 = Date.now();
      out.innerHTML = `<div class="research"><div class="rs"><span class="ri"><i class="spin"></i></span><span>${A.esc(L('Composing…', 'သီချင်း ဖန်တီးနေတယ်…', 'La phuah lai…'))}</span> <span class="mus-part muted"></span> <span class="mus-time muted"></span></div></div>`;
      tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); const t = $('.mus-time', out); if (t) t.textContent = mmss(s); }, 1000);
      ctrl = new AbortController();
      try {
        const r = await A.api('/studio/music', { ...json({ prompt, lyrics: $('.mus-lyrics', w).value, instrumental: $('.mus-inst input', w).checked, song: seconds > 30, seconds, spec: spec || undefined, language: A.aiLang() }), signal: ctrl.signal });
        if (!r.ok) { const m = await problem(r); out.innerHTML = m ? `<p class="err">${A.esc(m)}</p>` : ''; return; }
        await readSSE(r, (ev, d) => {
          if (ev === 'spec') drawSpec(d);
          else if (ev === 'progress') { const p = $('.mus-part', out); if (p && d.parts > 1) p.textContent = `(${L('part', 'အပိုင်း', 'tawm')} ${d.part} / ${d.parts})`; }
          else if (ev === 'music') {
            const blob = b64ToBlob(d.data, d.mime || 'audio/mpeg'); const url = URL.createObjectURL(blob);
            const ext = /wav/.test(d.mime || '') ? 'wav' : 'mp3';
            const name = (d.title || 'zolai-music').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'zolai-music';
            out.innerHTML = `<div class="pod-card">${d.title ? `<b>${A.esc(d.title)}</b>` : ''}<audio controls autoplay src="${url}"></audio><button class="btn mus-dl">${A.esc(L('Download', 'ဒေါင်းလုဒ်', 'Download'))}</button>${d.lyrics ? `<pre class="mus-lyr">${A.esc(d.lyrics)}</pre>` : ''}</div>`;
            $('.mus-dl', out).onclick = () => download(blob, `${name}.${ext}`);
          } else if (ev === 'usage') A.setLeft?.(d.left);
          else if (ev === 'error') out.innerHTML = `<p class="err">${A.esc(d.message)}</p>`;
        });
      } catch (e) { if (e.name !== 'AbortError') out.innerHTML = `<p class="err">${A.esc(L('No connection.', 'အင်တာနက် မရပါ။', 'Internet om lo hi.'))}</p>`; }
      finally { clearInterval(tick); go.disabled = false; }
    };
    return () => { ctrl?.abort(); clearInterval(tick); };
  }, 'studio-view');
}
