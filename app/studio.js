// Zolai GPT web app — Studio: Live Interpreter, Audio Overview (podcast), Canvas, Video.
import { openView, closeView, readSSE, encodeWav } from './features.js?v=129';
import { loadWords, loadMore, search, verseName, inVerse } from './words.js?v=129';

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
const LANGS = [['English', '🇬🇧'], ['Burmese', '🇲🇲'], ['Zomi (Tedim)', '🟢'], ['Chinese', '🇨🇳'], ['Thai', '🇹🇭'], ['Malay', '🇲🇾'], ['Korean', '🇰🇷'], ['Japanese', '🇯🇵'], ['Hindi', '🇮🇳'], ['Spanish', '🇪🇸'], ['French', '🇫🇷'], ['German', '🇩🇪'], ['Indonesian', '🇮🇩'], ['Vietnamese', '🇻🇳'], ['Arabic', '🇸🇦'], ['Portuguese', '🇵🇹'], ['Russian', '🇷🇺']];
const flag = (l) => (LANGS.find((x) => x[0] === l) || [0, '🌐'])[1];
const SVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
  vol: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M8.3 10.8l6.4-3.6M8.3 13.2l6.4 3.6"/>',
  clear: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  swap: '<path d="M7 4v16M7 4L4 7M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M5 16V5a1 1 0 0 1 1-1h9"/>',
  face: '<path d="M4 5h16v11H9l-5 4z"/>',
  hands: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  tr: '<path d="M4 5h9M8.5 3v2c0 4-2 7-5 8.5M6 9c1.5 2.5 4 4 7 4.5M13 20l4-9 4 9M14.5 17h5"/>',
};

export function openInterpreter() {
  openView(L('Interpreter', 'စကားပြန်', 'Pau lettu'), (body) => {
    const pick = store.get('zgapp-interp', { a: A.aiLang?.() || 'English', b: 'Burmese', face: false, speak: true });
    if (pick.speak == null) pick.speak = true;
    if (pick.a === pick.b) pick.b = pick.a === 'English' ? 'Burmese' : 'English';
    const opts = (v) => LANGS.map(([l, f]) => `<option value="${A.esc(l)}" ${l === v ? 'selected' : ''}>${A.esc(l)}</option>`).join('');
    const side = (s, who) => `<div class="ip-side ${s}"><div class="ip-top"><label class="ip-lang"><span class="ip-flag"></span><select>${opts(pick[s])}</select><i>▾</i></label><small>${A.esc(who)}</small></div>
        <div class="ip-mid"><div class="ip-last"></div><button class="ip-mic" data-s="${s}" aria-label="Talk"><span class="ip-ring"></span>${SVG(IC.mic)}</button></div></div>`;
    body.innerHTML = `<div class="page interp ${pick.face ? 'face' : ''}">
      <div class="ip-head"><div><b>${A.esc(L('Interpreter', 'စကားပြန်', 'Pau lettu'))}</b><small>${A.esc(L('Live voice translation', 'အသံနဲ့ တိုက်ရိုက် ဘာသာပြန်', 'Aw tawh let'))}</small></div>
        <button class="ip-tool speak ${pick.speak ? 'on' : ''}" aria-label="Speak">${SVG(pick.speak ? IC.vol : IC.mute)}</button><button class="ip-tool share" aria-label="Share">${SVG(IC.share)}</button><button class="ip-tool clear" aria-label="Clear">${SVG(IC.clear)}</button></div>
      ${side('b', L('Them', 'သူတို့', 'Amah'))}
      <div class="ip-swapw"><button class="ip-swap">${SVG(IC.swap)} ${A.esc(L('Swap', 'လဲမယ်', 'Khek'))}</button></div>
      <div class="ip-log"><div class="ip-empty"><span>${SVG(IC.tr)}</span><b>${A.esc(L('Talk in your language', 'ကိုယ့်ဘာသာနဲ့ ပြောပါ', 'Na pau in gen in'))}</b><small>${A.esc(L('Tap a microphone and speak. Zolai GPT hears it, translates it and says it aloud for the other person.', 'Mic ကို နှိပ်ပြီး ပြောပါ။ Zolai GPT က ဘာသာပြန်ပြီး တစ်ဖက်လူအတွက် အသံထွက် ဖတ်ပေးပါမယ်။', 'Mic nek in gen in. Zolai GPT in a let in a dang adingin aw tawh a gen ding hi.'))}</small></div></div>
      ${side('a', L('You', 'ကိုယ်', 'Nang'))}
      <div class="ip-modes"><button class="ip-mode face ${pick.face ? 'on' : ''}">${SVG(IC.face)} ${A.esc(L('Face to face', 'မျက်နှာချင်းဆိုင်', 'Maitang kituak'))}</button><button class="ip-mode hands">${SVG(IC.mic)} ${A.esc(L('Hands-free', 'လက်မလို', 'Khut kisam lo'))}</button></div>
      <form class="ip-type"><input placeholder=""><button aria-label="Send">${SVG(IC.send)}</button></form>
    </div>`;
    const w = $('.interp', body);
    const [selB, selA] = [$('.ip-side.b select', w), $('.ip-side.a select', w)];
    const drawFlags = () => { $('.ip-side.a .ip-flag', w).textContent = flag(selA.value); $('.ip-side.b .ip-flag', w).textContent = flag(selB.value); $('.ip-type input', w).placeholder = `${L('Or type…', 'ဒါမှမဟုတ် ရိုက်ပါ…', 'Ahih kei leh gelh in…')} (${flag(selA.value)} → ${flag(selB.value)})`; };
    const save = () => { pick.a = selA.value; pick.b = selB.value; store.set('zgapp-interp', pick); drawFlags(); };
    selA.onchange = selB.onchange = save; drawFlags();
    $('.ip-swap', w).onclick = () => { const t = selA.value; selA.value = selB.value; selB.value = t; save(); };
    $('.ip-mode.face', w).onclick = (e) => { pick.face = !pick.face; w.classList.toggle('face', pick.face); e.currentTarget.classList.toggle('on', pick.face); save(); };
    let handsFree = false;
    $('.ip-mode.hands', w).onclick = (e) => { handsFree = !handsFree; e.currentTarget.classList.toggle('on', handsFree); if (handsFree && !rec && !busy) listen('a'); if (!handsFree) rec?.stop(true); };
    $('.speak', w).onclick = (e) => { pick.speak = !pick.speak; e.currentTarget.classList.toggle('on', pick.speak); e.currentTarget.innerHTML = SVG(pick.speak ? IC.vol : IC.mute); save(); if (!pick.speak) stopPlay(); };
    const turns = [];
    const transcript = () => turns.map((t) => `${t.fromLang}: ${t.heard}\n${t.toLang}: ${t.text}`).join('\n\n');
    $('.share', w).onclick = async () => { if (!turns.length) return; const text = transcript(); try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } } catch {} };
    $('.clear', w).onclick = () => { turns.length = 0; w.querySelectorAll('.ip-row').forEach((r) => r.remove()); w.querySelectorAll('.ip-last').forEach((x) => x.textContent = ''); $('.ip-empty', w).hidden = false; stopPlay(); };

    const label = (st) => ({ idle: L('Tap the mic to speak', 'Mic ကို နှိပ်ပြီး ပြောပါ', 'Mic nek in gen in'), rec: L('Listening…', 'နားထောင်နေတယ်…', 'Ka ngai hi…'), busy: L('Translating…', 'ဘာသာပြန်နေတယ်…', 'Ka let lai hi…') })[st];
    const mics = [...w.querySelectorAll('.ip-mic')];
    let busy = false;
    const setMic = (sd, st) => {
      busy = st === 'busy';
      mics.forEach((m) => {
        const mine = m.dataset.s === sd;
        m.className = 'ip-mic' + (mine && st !== 'idle' ? ' ' + st : '');
        m.disabled = st === 'busy' || (st === 'rec' && !mine);
        m.querySelector('svg').outerHTML = SVG(mine && st === 'rec' ? IC.stop : IC.mic);
        const last = m.parentElement.querySelector('.ip-last');
        if (mine && st !== 'idle') { last.dataset.keep = last.dataset.keep ?? last.textContent; last.textContent = label(st); last.classList.add('status'); }
        else if (last.classList.contains('status')) { last.textContent = last.dataset.keep || ''; delete last.dataset.keep; last.classList.remove('status'); }
        if (!last.textContent) last.textContent = '';
      });
      w.querySelectorAll('.ip-last').forEach((x) => { if (!x.textContent) x.dataset.hint = label('idle'); });
    };
    setMic('a', 'idle');

    let rec = null, ctx = null, player = null;
    const stopPlay = () => { try { player?.stop(); } catch {} player = null; w.querySelectorAll('.ip-play.on').forEach((b) => b.classList.remove('on')); };
    const stopAll = () => { handsFree = false; try { rec?.stop(true); } catch {} stopPlay(); ctx?.close().catch(() => {}); ctx = null; };

    async function translate(sd, payload) {
      setMic(sd, 'busy');
      let ok = false;
      try {
        const r = await A.api('/studio/interpret', json({ a: selA.value, b: selB.value, ...payload }));
        if (!r.ok) { const m = await problem(r); if (m) A.toast(m); return false; }
        const out = await r.json();
        if (!out.text) return false;
        const fromSide = out.from === 'b' ? 'b' : 'a', toSide = fromSide === 'a' ? 'b' : 'a';
        const t = { from: fromSide, heard: out.heard || payload.text || '', text: out.text, fromLang: fromSide === 'a' ? selA.value : selB.value, toLang: fromSide === 'a' ? selB.value : selA.value };
        turns.push(t);
        $('.ip-empty', w).hidden = true;
        const row = document.createElement('div'); row.className = 'ip-row ' + fromSide;
        row.innerHTML = `<small>${flag(t.fromLang)} ${A.esc(t.heard)}</small><b>${A.esc(t.text)}</b>
          <div class="ip-acts"><span>${flag(t.toLang)} ${A.esc(t.toLang)}</span><button class="ip-play" aria-label="Listen">${SVG(IC.vol)}</button><button class="ip-copy" aria-label="Copy">${SVG(IC.copy)}</button></div>`;
        $('.ip-play', row).onclick = (e) => { const b = e.currentTarget; if (b.classList.contains('on')) { stopPlay(); return; } stopPlay(); b.classList.add('on'); speak(t.text).finally(() => b.classList.remove('on')); };
        $('.ip-copy', row).onclick = async () => { try { await navigator.clipboard.writeText(t.text); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } catch {} };
        $('.ip-log', w).prepend(row);
        const last = $(`.ip-side.${toSide} .ip-last`, w); last.textContent = out.text; delete last.dataset.keep;
        ok = true;
        setMic(sd, 'idle');
        if (pick.speak) { const b = $('.ip-play', row); b.classList.add('on'); await speak(out.text); b.classList.remove('on'); }
        return true;
      } catch { A.toast(L('No connection.', 'အင်တာနက် မရပါ။', 'Internet om lo hi.')); return false; } finally { if (!ok) setMic(sd, 'idle'); }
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
    async function listen(sd) {
      stopPlay();
      const mic = mics.find((m) => m.dataset.s === sd);
      try {
        rec = await record(async (pcm, rate) => {
          rec = null; mic.style.removeProperty('--lv');
          if (!pcm) { setMic(sd, 'idle'); if (handsFree) handsFree = false, $('.ip-mode.hands', w).classList.remove('on'); return; }
          const wav = encodeWav(pcm, rate, 16000);
          let s = ''; const u = new Uint8Array(wav); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
          const ok = await translate(sd, { audio: { mimeType: 'audio/wav', data: btoa(s) } });
          // Hands-free: the other person answers without touching the screen.
          if (ok && handsFree && w.isConnected) listen(sd === 'a' ? 'b' : 'a');
        }, (lv) => mic.style.setProperty('--lv', Math.min(1, lv * 9).toFixed(2)));
        setMic(sd, 'rec');
      } catch { A.toast(L('Allow the microphone to use the interpreter.', 'Microphone ခွင့်ပြုပါ။', 'Microphone phal in.')); }
    }
    mics.forEach((m) => m.onclick = () => { if (rec) { rec.stop(); return; } listen(m.dataset.s); });
    $('.ip-type', w).onsubmit = (e) => { e.preventDefault(); const i = $('.ip-type input', w); const t = i.value.trim(); if (!t || busy) return; i.value = ''; translate('a', { text: t }); };
    return stopAll;
  }, 'studio-view');
}

/** Records until stopped or ~1.4 s of silence after speech; calls done(pcmChunks, rate) (null = nothing heard). */
async function record(done, onLevel) {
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
    chunks.push(new Float32Array(d)); onLevel?.(rms);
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
    const pref = store.get('zgapp-pod', { min: 4, lang: A.aiLang?.() || 'English' });
    const LANG_OPTS = ['English', 'Burmese', 'Zomi (Tedim)'];
    if (!LANG_OPTS.includes(pref.lang)) LANG_OPTS.unshift(pref.lang);
    body.innerHTML = `<div class="page pod2">
      <div class="pd-hero"><div class="pd-hosts"><span class="h1">A</span><span class="h2">B</span></div>
        <div class="pd-wave">${'<i></i>'.repeat(28)}</div>
        <b>${A.esc(L('Turn anything into a podcast', 'ဘာမဆို podcast အဖြစ် ပြောင်းပါ', 'Bangpeuh podcast ah khek in'))}</b>
        <small>${A.esc(L('Two AI hosts talk your notes, an article or a topic through, in natural voices. Paid plans.', 'AI host နှစ်ယောက်က သင့်မှတ်စု၊ ဆောင်းပါး ဒါမှမဟုတ် ခေါင်းစဉ်ကို သဘာဝ အသံနဲ့ ဆွေးနွေးပေးပါမယ်။ Paid plan လိုပါတယ်။', 'AI host nih in na thu a gen ding uh hi. Paid plan kisam hi.'))}</small></div>
      <div class="pd-card">
        <textarea class="pod-src" rows="6" placeholder="${A.esc(L('Paste text, notes or an article — or write a topic to explain…', 'စာ၊ မှတ်စု ဒါမှမဟုတ် ဆောင်းပါး ထည့်ပါ — ဒါမှမဟုတ် ရှင်းပြစေချင်တဲ့ ခေါင်းစဉ် ရေးပါ…', 'Laigelh, note ahih kei leh thupi koih in…'))}"></textarea>
        <div class="pd-meta"><label class="pd-file">${SVG('<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>')} ${A.esc(L('Add a file', 'ဖိုင် ထည့်', 'File koih'))}<input type="file" accept=".txt,.md,.csv,.json,.html,.srt,.vtt" hidden></label><span class="pd-count"></span></div>
      </div>
      <div class="pd-sec">${A.esc(L('Length', 'အရှည်', 'A sawtna'))}</div>
      <div class="pd-chips len">${[2, 4, 6].map((m) => `<button data-m="${m}" class="${m === pref.min ? 'on' : ''}">${m} min</button>`).join('')}</div>
      <div class="pd-sec">${A.esc(L('Language', 'ဘာသာစကား', 'Pau'))}</div>
      <div class="pd-chips lang">${LANG_OPTS.map((l) => `<button data-l="${A.esc(l)}" class="${l === pref.lang ? 'on' : ''}">${flag(l)} ${A.esc(l)}</button>`).join('')}</div>
      <button class="pd-go">${SVG('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>')} ${A.esc(L('Make audio overview', 'Audio ထုတ်မယ်', 'Audio bawl'))}</button>
      <div class="pod-out"></div></div>`;
    const w = $('.pod2', body);
    const src = $('.pod-src', w), count = $('.pd-count', w);
    const upd = () => { const n = src.value.trim().split(/\s+/).filter(Boolean).length; count.textContent = n ? `${n.toLocaleString()} ${L('words', 'စကားလုံး', 'kammal')}` : ''; };
    src.value = source; src.oninput = upd; upd();
    $('.pd-file input', w).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 3_000_000) { A.toast(L('That file is too big.', 'ဖိုင်ကြီးလွန်းပါတယ်။', 'File a lian lua.')); return; } src.value = (await f.text()).slice(0, 200000); upd(); };
    w.querySelectorAll('.len button').forEach((b) => { b.onclick = () => { pref.min = Number(b.dataset.m); store.set('zgapp-pod', pref); w.querySelectorAll('.len button').forEach((x) => x.classList.toggle('on', x === b)); }; });
    w.querySelectorAll('.lang button').forEach((b) => { b.onclick = () => { pref.lang = b.dataset.l; store.set('zgapp-pod', pref); w.querySelectorAll('.lang button').forEach((x) => x.classList.toggle('on', x === b)); }; });
    let ctrl = null, url = null;
    $('.pd-go', w).onclick = async () => {
      const text = src.value.trim();
      if (text.length < 40) { A.toast(L('Add a bit more text (or a topic with a few sentences).', 'စာ နည်းနည်း ထပ်ထည့်ပါ။', 'Laigelh tawm khat behlap in.')); return; }
      const out = $('.pod-out', w); const go = $('.pd-go', w); go.disabled = true;
      out.innerHTML = `<div class="pd-make"><div class="pd-eq">${'<i></i>'.repeat(5)}</div><div><b class="pod-stage">${A.esc(L('Writing the conversation…', 'ဆွေးနွေးချက် ရေးနေတယ်…', 'Kihona ka gelh lai hi…'))}</b><div class="pd-prog"><i style="width:8%"></i></div></div></div>`;
      out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      ctrl = new AbortController();
      try {
        const r = await A.api('/studio/podcast', { ...json({ source: text, language: pref.lang, minutes: pref.min }), signal: ctrl.signal });
        if (!r.ok) { const m = await problem(r); out.innerHTML = m ? `<p class="err">${A.esc(m)}</p>` : ''; return; }
        let script = null;
        await readSSE(r, (ev, d) => {
          if (ev === 'script') { script = d; $('.pod-stage', out).textContent = L('Recording the voices…', 'အသံ သွင်းနေတယ်…', 'Aw ka lak lai hi…'); $('.pd-prog i', out).style.width = '20%'; }
          else if (ev === 'progress') { $('.pod-stage', out).textContent = `${L('Recording the voices…', 'အသံ သွင်းနေတယ်…', 'Aw ka lak lai hi…')} ${d.done + 1}/${d.total}`; $('.pd-prog i', out).style.width = (20 + 78 * (d.done + 1) / Math.max(1, d.total)) + '%'; }
          else if (ev === 'audio') {
            const blob = b64ToBlob(d.data, d.mime || 'audio/wav'); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
            const name = (script?.title || title || 'Audio overview').slice(0, 80);
            const lines = script?.lines || [];
            out.innerHTML = `<div class="pd-player"><div class="pd-ph"><div class="pd-hosts sm"><span class="h1">A</span><span class="h2">B</span></div><div><b>${A.esc(name)}</b><small>${pref.min} min · ${A.esc(pref.lang)}</small></div></div>
              <audio src="${url}" preload="auto"></audio>
              <div class="pd-ctl"><button class="pd-back" aria-label="Back 10 s">${SVG('<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>')}</button><button class="pd-play" aria-label="Play">${SVG('<path d="M8 5v14l11-7z" fill="currentColor"/>')}</button><button class="pd-fwd" aria-label="Forward 10 s">${SVG('<path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4"/>')}</button></div>
              <input class="pd-seek" type="range" min="0" max="1000" value="0"><div class="pd-time"><span>0:00</span><button class="pd-speed">1×</button><span class="pd-dur">0:00</span></div>
              <div class="pd-acts"><button class="pd-dl">${SVG('<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>')} ${A.esc(L('Download', 'ဒေါင်းလုဒ်', 'Download'))}</button><button class="pd-share">${SVG('<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M8.3 10.8l6.4-3.6M8.3 13.2l6.4 3.6"/>')} ${A.esc(L('Share', 'မျှဝေ', 'Share'))}</button></div>
              ${lines.length ? `<div class="pd-sec">${A.esc(L('Transcript', 'စာသား', 'Laigelh'))}</div><div class="pd-lines">${lines.map((l, i) => `<p data-i="${i}" class="${l.s === 'A' ? 'a' : 'b'}"><b>${l.s === 'A' ? 'Host' : 'Guest'}</b>${A.esc(l.t)}</p>`).join('')}</div>` : ''}</div>`;
            const au = $('audio', out), play = $('.pd-play', out), seek = $('.pd-seek', out);
            const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
            // Which line is being spoken: estimated from each line's length (the audio is one file).
            const total = lines.reduce((n, l) => n + l.t.length, 0) || 1; let acc = 0;
            const starts = lines.map((l) => { const s0 = acc / total; acc += l.t.length; return s0; });
            const icon = () => { play.innerHTML = SVG(au.paused ? '<path d="M8 5v14l11-7z" fill="currentColor"/>' : '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>'); };
            play.onclick = () => { au.paused ? au.play().catch(() => {}) : au.pause(); };
            au.onplay = au.onpause = icon;
            au.onloadedmetadata = () => { $('.pd-dur', out).textContent = fmt(au.duration || 0); };
            let lastI = -1;
            au.ontimeupdate = () => {
              const f = au.duration ? au.currentTime / au.duration : 0;
              seek.value = String(Math.round(f * 1000)); $('.pd-time span', out).textContent = fmt(au.currentTime);
              let i = 0; while (i + 1 < starts.length && starts[i + 1] <= f) i++;
              if (i !== lastI && lines.length) { out.querySelectorAll('.pd-lines p.on').forEach((x) => x.classList.remove('on')); const p = out.querySelector(`.pd-lines p[data-i="${i}"]`); p?.classList.add('on'); lastI = i; }
            };
            seek.oninput = () => { if (au.duration) au.currentTime = au.duration * Number(seek.value) / 1000; };
            $('.pd-back', out).onclick = () => { au.currentTime = Math.max(0, au.currentTime - 10); };
            $('.pd-fwd', out).onclick = () => { au.currentTime = Math.min(au.duration || 0, au.currentTime + 10); };
            const speeds = [1, 1.25, 1.5, 2, 0.75]; let si = 0;
            $('.pd-speed', out).onclick = (e) => { si = (si + 1) % speeds.length; au.playbackRate = speeds[si]; e.target.textContent = speeds[si] + '×'; };
            out.querySelectorAll('.pd-lines p').forEach((p) => { p.onclick = () => { if (au.duration) { au.currentTime = au.duration * starts[Number(p.dataset.i)] + 0.05; au.play().catch(() => {}); } }; });
            const fname = name.replace(/[^\p{L}\p{N} _-]+/gu, '') + '.wav';
            $('.pd-dl', out).onclick = () => download(blob, fname);
            $('.pd-share', out).onclick = async () => { try { const file = new File([blob], fname, { type: blob.type }); if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: name }); else download(blob, fname); } catch {} };
            au.play().catch(() => {});
          } else if (ev === 'usage') A.setLeft?.(d.left);
          else if (ev === 'error') out.innerHTML = `<p class="err">${A.esc(d.message)}</p>`;
        });
      } catch (e) { if (e.name !== 'AbortError') out.innerHTML = `<p class="err">${A.esc(L('No connection.', 'အင်တာနက် မရပါ။', 'Internet om lo hi.'))}</p>`; }
      finally { go.disabled = false; }
    };
    if (source) setTimeout(() => $('.pd-go', w).click(), 50);
    return () => { ctrl?.abort(); };
  }, 'studio-view');
}

// =====================================================================
// CANVAS — a document or code you edit together with Zolai GPT
// =====================================================================
const codeOnly = (t) => /^\s*```[\w+-]*\n[\s\S]*\n```\s*$/.test(t) && (t.match(/```/g) || []).length === 2;

export function openCanvas(text = '', onSave = null) {
  let kind = codeOnly(text) ? 'code' : 'text';
  let doc = kind === 'code' ? text.replace(/^\s*```[\w+-]*\n/, '').replace(/\n```\s*$/, '') : text;
  const fence = kind === 'code' ? (text.match(/^\s*```([\w+-]*)/)?.[1] || '') : '';
  openView('Canvas', (body) => {
    body.innerHTML = `<div class="page canvas ${kind}">
      <div class="cv-tools"><button data-a="undo" disabled>↶ ${A.esc(L('Undo', 'နောက်ပြန်', 'Kik'))}</button><button data-a="copy">${A.esc(L('Copy', 'ကူး', 'Copy'))}</button><button data-a="dl">${A.esc(L('Download', 'ဒေါင်းလုဒ်', 'Download'))}</button>${onSave ? `<button data-a="save">${A.esc(L('Save to chat', 'Chat ထဲ သိမ်း', 'Chat ah koih'))}</button>` : ''}
        <select class="cv-kind"><option value="text">${A.esc(L('Document', 'စာရွက်', 'Laigelh'))}</option><option value="code">Code</option></select><button data-a="view" class="cv-view" aria-pressed="false">${A.esc(L('Preview', 'ပုံစံကြည့်', 'Preview'))}</button><span class="cv-count"></span></div>
      <div class="cv-quick">${(kind === 'code' ? [L('Add comments', 'Comment ထည့်', 'Comment behlap'), L('Find bugs and fix them', 'Bug ရှာပြင်', 'Bug zong in bawl'), L('Make it faster', 'ပိုမြန်အောင်', 'Manlang zaw in')] : [L('Make it shorter', 'ပိုတိုအောင်', 'Tomzaw in'), L('Make it more formal', 'ပိုတရားဝင်အောင်', 'Formal zaw in'), L('Fix grammar and spelling', 'သဒ္ဒါ ပြင်', 'Grammar bawl'), L('Translate to Burmese', 'မြန်မာလို ပြန်', 'Kawl in let')]).map((q) => `<button>${A.esc(q)}</button>`).join('')}</div>
      <textarea class="cv-doc" spellcheck="${kind === 'text'}"></textarea><div class="cv-page md" hidden></div>
      <form class="cv-ask"><span class="cv-sel"></span><input placeholder="${A.esc(L('Ask for a change (select text to change only that part)', 'ပြင်ချင်တာ ပြောပါ (စာကို ရွေးရင် အဲ့အပိုင်းပဲ ပြင်မယ်)', 'Khel ding gen in (laigelh teel leh tua bek khel ding)'))}"><button aria-label="Send"><svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form></div>`;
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
    $('.cv-kind', w).onchange = (e) => { kind = e.target.value; w.className = "page canvas " + kind; ta.spellcheck = kind === 'text'; if (seen) preview(true); };
    // The page as it will look: formatted text, or a web page that runs in a closed box.
    const pageEl = $('.cv-page', w), count = $('.cv-count', w); let seen = false;
    const tally = () => { const n = [...ta.value].length; count.textContent = n ? L(`${n.toLocaleString()} letters`, `စာလုံး ${n.toLocaleString()}`, `${n.toLocaleString()}`) : ''; };
    const changed = () => { ta.dispatchEvent(new Event('input', { bubbles: true })); if (seen) preview(true); };
    function preview(on) {
      seen = on; $('.cv-view', w).setAttribute('aria-pressed', String(on)); pageEl.hidden = !on; ta.hidden = on; if (!on) return;
      if (kind === 'code' && /<(!doctype|html|body|div|svg|script|style|h1|p)\b/i.test(ta.value)) { pageEl.innerHTML = '<iframe sandbox="allow-scripts" title="Preview"></iframe>'; pageEl.firstChild.srcdoc = ta.value; }
      else pageEl.innerHTML = A.md(kind === 'code' ? '```\n' + ta.value + '\n```' : ta.value);
    }
    ta.addEventListener('input', tally); tally();
    const full = () => (kind === 'code' ? '```' + fence + '\n' + ta.value + '\n```' : ta.value);
    w.querySelector('.cv-tools').onclick = async (e) => {
      const a = e.target.closest('button')?.dataset.a; if (!a) return;
      if (a === 'undo' && history.length) { ta.value = history.pop(); $('[data-a=undo]', w).disabled = !history.length; changed(); }
      if (a === 'view') preview(!seen);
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
        trackSel(); changed();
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
      <div class="vf"><div class="vf-screen" data-r="16:9"><img alt="" hidden><svg viewBox="0 0 24 24"><path d="M9 6.5v11l9-5.5z"/></svg><span class="vf-t">0:08</span></div></div>
      <textarea class="vid-prompt" rows="3" placeholder="${A.esc(L('A drone flies over misty Chin hills at sunrise…', 'နေထွက်ချိန် မြူဆိုင်းနေတဲ့ ချင်းတောင်တန်းပေါ် drone ပျံ…', 'Ni suah hun in Chin mual tung ah drone leng…'))}"></textarea>
      <div class="t-opts">
        <div class="t-opt"><span>${A.esc(L('Shape', 'ပုံစံ', 'Shape'))}</span><div class="t-seg vid-ratio" role="radiogroup"><button type="button" data-v="16:9" class="on" aria-label="16:9"><i style="width:26px;height:15px"></i>16:9</button><button type="button" data-v="9:16" aria-label="9:16"><i style="width:13px;height:22px"></i>9:16</button></div></div>
        <div class="t-opt"><span>${A.esc(L('Length', 'အရှည်', 'A sawtna'))}</span><div class="t-seg vid-len" role="radiogroup"><button type="button" data-v="8" class="on">8 s</button><button type="button" data-v="15">15 s</button><button type="button" data-v="30">30 s</button><button type="button" data-v="60">1 min</button></div></div>
        <label class="t-opt vid-photo"><span>${A.esc(L('First picture', 'ပထမဆုံး ပုံ', 'Photo'))}</span><b class="vid-pname">${A.esc(L('Add a photo', 'ပုံ ထည့်', 'Photo koih'))}</b><input type="file" accept="image/*" hidden></label>
      </div>
      <button class="btn dark wide vid-go">${A.esc(L('Make video', 'ဗီဒီယို ထုတ်', 'Video bawl'))}</button>
      <p class="muted vid-cost"></p><div class="vid-out"></div></div>`;
    const w = $('.vid', body), screen = $('.vf-screen', w);
    const val = (q) => $(q + ' .on', w).dataset.v;
    // The screen on top takes the shape, the length and the first picture you choose.
    segs(w, (seg) => { if (seg.classList.contains('vid-ratio')) screen.dataset.r = val('.vid-ratio'); else { $('.vf-t', w).textContent = mmss(val('.vid-len')); showCost(); } });
    // Credits for each length come from the server (8 s ≈ 2,667; 1 min ≈ 19,000).
    const showCost = () => {
      const sec = val('.vid-len'), cr = A.credits?.()?.videoCredits?.[sec];
      const time = { 8: '1–3', 15: '3–6', 30: '6–12', 60: '12–25' }[sec];
      $('.vid-cost', w).textContent = 'Ultra plan · ' + (cr ? L(`About ${Number(cr).toLocaleString()} credits`, `credits ${Number(cr).toLocaleString()} ခန့်`, `credits ${Number(cr).toLocaleString()} val`) + ' · ' : '') + L(`takes ${time} minutes`, `${time} မိနစ် ကြာမယ်`, `minute ${time} sawt ding`);
    };
    showCost();
    let photo = null, ctrl = null, tick = null;
    $('.vid-photo input', w).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const data = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(f); });
      photo = { mimeType: f.type || 'image/jpeg', data }; $('.vid-pname', w).textContent = f.name; const im = $('.vf-screen img', w); im.src = `data:${photo.mimeType};base64,${data}`; im.hidden = false;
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
        const r = await A.api('/studio/video', { ...json({ prompt, image: photo, aspectRatio: val('.vid-ratio'), seconds: Number(val('.vid-len')) }), signal: ctrl.signal });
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
/** Segmented choices (.t-seg): one is always on. */
function segs(w, on) {
  w.querySelectorAll('.t-seg:not(.mus-lens)').forEach((seg) => { seg.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; seg.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); try { navigator.vibrate?.(6); } catch { /* no */ } on(seg); }; });
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export function openMusic() {
  openView(L('Music', 'သီချင်း', 'La'), (body) => {
    body.innerHTML = `<div class="page studio mus">
      <div class="mw" aria-hidden="true">${Array.from({ length: 48 }, (_, i) => `<i style="--h:${(28 + 62 * Math.abs(Math.sin(i * .55) * Math.cos(i * .21 + .6))).toFixed(0)}%;--d:${(i % 7) * -.17}s"></i>`).join('')}<b class="mw-t">0:30</b></div>
      <textarea class="mus-prompt" rows="3" placeholder="${A.esc(L('A warm acoustic worship song about the Chin hills at sunrise…', 'နေထွက်ချိန် ချင်းတောင်တန်းအကြောင်း နွေးထွေးတဲ့ acoustic သီချင်း…', 'Ni suah hun Chin mual tung tawh kisai la nuam…'))}"></textarea>
      <div class="t-opts">
        <div class="t-opt"><span>${A.esc(L('Length', 'အရှည်', 'A sawtna'))}</span><div class="t-seg mus-lens" role="radiogroup">${MUS_LENS.map(([n, t]) => `<button type="button" class="${n === 30 ? 'on' : ''}" data-s="${n}" role="radio" aria-checked="${n === 30}">${t}</button>`).join('')}</div></div>
        <label class="t-opt mus-inst"><span>${A.esc(L('Instrumental', 'တူရိယာသက်သက်', 'Tumging bek'))}</span><input type="checkbox" class="t-sw"></label>
      </div>
      <textarea class="mus-lyrics" rows="2" placeholder="${A.esc(L('Your own lyrics (optional)', 'ကိုယ်ပိုင် သီချင်းစာသား (မထည့်လည်း ရ)', 'Na la kammal (deih leh)'))}"></textarea>
      <div class="t-go"><button class="btn glass mus-plan">${A.esc(L('Plan', 'Plan ဆွဲ', 'Plan'))}</button><button class="btn dark mus-go">${A.esc(L('Make music', 'သီချင်း ဖန်တီး', 'La bawl'))}</button></div>
      <p class="muted mus-cost"></p>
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
      $('.mw-t', w).textContent = mmss(seconds);
      if (spec) { spec = null; $('.mus-spec', w).innerHTML = `<p class="muted">${A.esc(L('Length changed: tap Plan again for a new plan.', 'အရှည် ပြောင်းသွားလို့ Plan ကို ပြန်နှိပ်ပါ။', 'A sauh a kikhel: Plan nek kik in.'))}</p>`; }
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

// ---------- Rumor Check: is a forwarded message true? ----------
const VERDICT = {
  true: ['#188038', 'True', 'မှန်', 'Dik'], false: ['#C5221F', 'False', 'မှား', 'Diklo'], misleading: ['#E37400', 'Misleading', 'လွဲမှားစေ', 'Khemna'],
  unproven: ['#5F6368', 'Not proven', 'မသေချာ', 'Kician lo'], opinion: ['#1A73E8', 'Opinion', 'ထင်မြင်ချက်', 'Ngaihsutna'],
};
const vLabel = (v) => { const x = VERDICT[v] || VERDICT.unproven; return L(x[1], x[2], x[3]); };
// The result of a check (Rumor Check and "Check the facts" on an answer): verdict, claim by claim, tips, sources.
// "Share the result": a short text with the verdict and sources, to send back where the rumor came from.
function shareButton(out, d, claim) {
  const b = document.createElement('button'); b.className = 'btn glass rc-share';
  b.textContent = '↗ ' + L('Share the result', 'ရလဒ်ကို မျှဝေ', 'A tawpna hawm');
  b.onclick = async () => {
    const text = [`${vLabel(d.verdict)}: ${claim.slice(0, 200)}${claim.length > 200 ? '…' : ''}`, '', d.summary,
      ...(d.sources || []).slice(0, 3).map((x) => `• ${x.title || ''} ${x.url}`), '', L('Checked with Zolai GPT', 'Zolai GPT နဲ့ စစ်ထား', 'Zolai GPT tawh en') + ' · https://zolaigptofficial.com'].join('\n');
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); A.toast(L('Copied', 'Copy ပြီး', 'Copy zo')); } } catch {}
  };
  out.append(b);
}
function rumorHtml(d) {
  const c = VERDICT[d.verdict] || VERDICT.unproven;
  return `<div class="rc-v" style="--c:${c[0]}"><b>${A.esc(vLabel(d.verdict))}</b><p>${A.esc(d.summary)}</p></div>`
    + (d.claims?.length ? `<div class="pg-sec">${A.esc(L('Claim by claim', 'တစ်ချက်ချင်း', 'Khat zel'))}</div>` + d.claims.map((x) => `<div class="rc-claim" style="--c:${(VERDICT[x.verdict] || VERDICT.unproven)[0]}"><small>${A.esc(vLabel(x.verdict))}</small><b>${A.esc(x.claim)}</b><span>${A.esc(x.why)}</span></div>`).join('') : '')
    + (d.tips?.length ? `<div class="pg-sec">${A.esc(L('What to do', 'ဘာလုပ်သင့်လဲ', 'Bang hih ding'))}</div><ul class="rc-tips">${d.tips.map((x) => `<li>${A.esc(x)}</li>`).join('')}</ul>` : '')
    + (d.sources?.length ? `<div class="pg-sec">${A.esc(L('Sources', 'ရင်းမြစ်', 'Source te'))}</div>` + d.sources.map((x) => `<a class="vrow" href="${A.esc(x.url)}" target="_blank" rel="noopener noreferrer"><span><b>${A.esc(x.title || x.url)}</b></span></a>`).join('') : '')
    + `<p class="muted" style="font-size:13px">${A.esc(L('AI can be wrong. For health or money, ask a doctor or an official source.', 'AI မှားနိုင်ပါတယ်။ ကျန်းမာရေး/ငွေကြေးဆို ဆရာဝန် သို့ တရားဝင် ရင်းမြစ်ကို မေးပါ။', 'AI a khial thei hi.'))}</p>`;
}

// "Check the facts" on an answer (confidence marks): the answer's main claims checked against the web, with sources.
export async function openFactCheck(answer, question = '') {
  const box = document.createElement('div'); box.className = 'rc';
  box.innerHTML = `<h3>${A.esc(L('Check the facts', 'အချက်အလက် စစ်', 'Thu kician'))}</h3>
    <p class="muted" style="font-size:13px">${A.esc(L('The main claims in this answer, checked against the web.', 'ဒီအဖြေထဲက အဓိက အချက်တွေကို web နဲ့ စစ်ထားတာပါ။', 'Hih dawnna sung thu te web tawh en.'))}</p>
    <div class="rc-out"><p class="muted shimmer">${A.esc(L('Checking with the web…', 'Web နဲ့ စစ်နေ…', 'En lai…'))}</p></div>`;
  A.openSheet(box);
  const out = $('.rc-out', box);
  try {
    const r = await A.api('/studio/check', json({ text: String(answer).slice(0, 6000), kind: 'answer', question: String(question).slice(0, 500), lang: A.aiLang?.() || 'English' }));
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { out.innerHTML = `<p class="err-box">${A.esc(d.message || 'Could not check.')}</p>`; if (r.status === 402) A.openPlans(); return; }
    out.innerHTML = rumorHtml(d);
  } catch { out.innerHTML = `<p class="err-box">${A.esc(L('Could not check. Check your connection.', 'မစစ်နိုင်ပါ။ အင်တာနက် စစ်ပါ။', 'En thei lo.'))}</p>`; }
}

export function openRumorCheck(text = '') {
  openView(L('Rumor Check', 'ကောလာဟလ စစ်', 'Thu kician'), (body) => {
    body.innerHTML = `<div class="page rc">
      <p class="muted">${A.esc(L('Paste a message, post or claim you received. Zolai GPT checks it against the web and shows its sources.', 'ရလာတဲ့ စာ၊ post သို့ ပြောစကားကို ထည့်ပါ။ Web နဲ့ စစ်ပြီး ရင်းမြစ်တွေ ပြပေးမယ်။', 'Na thu ngah koih in; web tawh en ding.'))}</p>
      <textarea class="rc-in" rows="6" maxlength="6000" placeholder="${A.esc(L('e.g. "Drinking hot water with lemon cures dengue." Forward to 10 people!', 'ဥပမာ "သံပုရာရည်နွေး သောက်ရင် သွေးလွန်တုပ်ကွေး ပျောက်"', 'e.g. "Lemon tui in dengue a damsak"'))}"></textarea>
      <button class="btn dark rc-go">${A.esc(L('Check it', 'စစ်မယ်', 'En in'))}</button>
      <div class="rc-out"></div></div>`;
    const input = $('.rc-in', body), out = $('.rc-out', body), go = $('.rc-go', body);
    input.value = text;
    go.onclick = async () => {
      const t = input.value.trim(); if (t.length < 10) { input.focus(); return; }
      go.disabled = true; out.innerHTML = `<p class="muted shimmer">${A.esc(L('Checking with the web…', 'Web နဲ့ စစ်နေ…', 'En lai…'))}</p>`;
      try {
        const r = await A.api('/studio/check', json({ text: t, lang: A.aiLang?.() || 'English' }));
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { out.innerHTML = `<p class="err-box">${A.esc(d.message || 'Could not check.')}</p>`; if (r.status === 402) A.openPlans(); return; }
        out.innerHTML = rumorHtml(d);
        shareButton(out, d, t);
      } catch { out.innerHTML = `<p class="err-box">${A.esc(L('Could not check. Check your connection.', 'မစစ်နိုင်ပါ။ အင်တာနက် စစ်ပါ။', 'En thei lo.'))}</p>`; }
      finally { go.disabled = false; }
    };
  });
}

// ---------- Document Helper: a letter, form or bill explained in plain words ----------
async function shrinkPhoto(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}
// A deadline as a calendar file (.ics): opens in the phone's or computer's calendar, reminds a day before.
function remind(x, kind) {
  const day = x.iso.replace(/-/g, ''), next = new Date(Date.parse(x.iso) + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const esc = (t) => String(t || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, ' ');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Zolai GPT//Document Helper//EN', 'BEGIN:VEVENT', `UID:${Date.now()}@zolaigpt`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${next}`,
    `SUMMARY:${esc(x.what)}`, `DESCRIPTION:${esc(kind)}`, 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${esc(x.what)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'reminder.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function openDocHelper() {
  openView(L('Document Helper', 'စာရွက်စာတမ်း အကူ', 'Laikhak huhna'), (body) => {
    body.innerHTML = `<div class="page rc dh">
      <p class="muted">${A.esc(L('Take a photo of a letter, form, bill or notice (or paste its text). Zolai GPT explains it simply: what it says, deadlines and what to do.', 'စာ၊ form၊ ဘေလ် သို့ အသိပေးစာကို ဓာတ်ပုံရိုက် (သို့) စာသား ထည့်ပါ။ ဘာပြောလဲ၊ နောက်ဆုံးရက်၊ ဘာလုပ်ရမလဲ ရိုးရိုး ရှင်းပြမယ်။', 'Laikhak lim la in; a gen dan, ni le na hih ding gen ding.'))}</p>
      <label class="btn glass dh-pick">📷 ${A.esc(L('Take or choose a photo', 'ဓာတ်ပုံ ရိုက်/ရွေး', 'Lim la'))}<input type="file" accept="image/*" capture="environment" hidden></label>
      <img class="dh-prev" alt="" hidden>
      <textarea class="rc-in dh-text" rows="4" maxlength="30000" placeholder="${A.esc(L('…or paste the text here', '…သို့ စာသား ဒီမှာ ထည့်ပါ', '…a laimal koih in'))}"></textarea>
      <input class="rc-in dh-q" maxlength="500" placeholder="${A.esc(L('Your question (optional), e.g. Do I have to pay?', 'မေးခွန်း (မထည့်လည်းရ)', 'Na dotna'))}">
      <button class="btn dark rc-go">${A.esc(L('Explain it', 'ရှင်းပြပါ', 'Gen in'))}</button>
      <div class="rc-out"></div></div>`;
    let photo = null;
    const file = $('.dh-pick input', body), prev = $('.dh-prev', body), out = $('.rc-out', body), go = $('.rc-go', body);
    file.onchange = async () => {
      const f = file.files?.[0]; if (!f) return;
      try { photo = await shrinkPhoto(f); prev.src = 'data:image/jpeg;base64,' + photo; prev.hidden = false; } catch { A.toast(L('Could not open this photo.', 'ဓာတ်ပုံ မဖွင့်နိုင်ပါ။', 'Lim hong thei lo.')); }
    };
    go.onclick = async () => {
      const text = $('.dh-text', body).value.trim();
      if (!photo && !text) { A.toast(L('Take a photo or paste the text first.', 'ဓာတ်ပုံ (သို့) စာသား အရင်ထည့်ပါ။', 'Lim/laimal koih masa in.')); return; }
      go.disabled = true; out.innerHTML = `<p class="muted shimmer">${A.esc(L('Reading the document…', 'ဖတ်နေ…', 'Sim lai…'))}</p>`;
      try {
        const r = await A.api('/studio/document', json({ text, image: photo ? { mimeType: 'image/jpeg', data: photo } : undefined, question: $('.dh-q', body).value.trim(), lang: A.aiLang?.() || 'English' }));
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { out.innerHTML = `<p class="err-box">${A.esc(d.message || 'Could not read it.')}</p>`; if (r.status === 402) A.openPlans(); return; }
        const sec = (t, items) => (items?.length ? `<div class="pg-sec">${A.esc(t)}</div><ul class="rc-tips">${items.map((x) => `<li>${A.esc(x)}</li>`).join('')}</ul>` : '');
        out.innerHTML = `<div class="rc-v" style="--c:#1A73E8"><b>${A.esc(d.kind || L('Document', 'စာရွက်စာတမ်း', 'Laikhak'))}</b><p>${A.esc(d.summary)}</p></div>`
          + sec(L('Key points', 'အဓိကအချက်', 'A thupi'), d.points)
          + (d.dates?.length ? `<div class="pg-sec">${A.esc(L('Dates and deadlines', 'ရက်စွဲ / နောက်ဆုံးရက်', 'Ni te'))}</div><ol class="sp-tl">${d.dates.map((x) => `<li><b>${A.esc(x.when)}</b><span>${A.esc(x.what)}</span>${x.iso ? `<button class="btn glass sm dh-rem" data-i="${d.dates.indexOf(x)}">⏰ ${A.esc(L('Add reminder', 'သတိပေးချက် ထည့်', 'Phawkna koih'))}</button>` : ''}</li>`).join('')}</ol>` : '')
          + (d.actions?.length ? `<div class="pg-sec">${A.esc(L('What to do', 'ဘာလုပ်ရမလဲ', 'Bang hih ding'))}</div><ol class="rc-tips">${d.actions.map((x) => `<li>${A.esc(x)}</li>`).join('')}</ol>` : '')
          + (d.careful?.length ? `<div class="rc-v" style="--c:#E37400;margin-top:12px"><b>⚠ ${A.esc(L('Be careful', 'သတိထားပါ', 'Kidawm in'))}</b><p>${d.careful.map(A.esc).join('<br>')}</p></div>` : '')
          + `<div class="pg-sec">${A.esc(L('Draft a reply', 'ပြန်စာ ရေး', 'Dawnna laikhak'))}</div>
            <input class="rc-in dh-wish" maxlength="1000" placeholder="${A.esc(L('What do you want to say? (optional)', 'ဘာပြောချင်လဲ (မထည့်လည်းရ)', 'Bang gen nuam na hi a?'))}">
            <div class="dh-langs">${['Malay', 'English', 'Thai', 'Burmese'].map((x) => `<button class="btn glass sm dh-to" data-to="${x}">${x}</button>`).join('')}</div>
            <div class="dh-reply"></div>`
          + `<p class="muted" style="font-size:13px">${A.esc(L('This is help to understand, not legal advice. For important papers, check with the office that sent it.', 'နားလည်ဖို့ အကူပါ၊ ဥပဒေ အကြံဉာဏ် မဟုတ်ပါ။ အရေးကြီးရင် ပို့တဲ့ ရုံးကို မေးပါ။', 'Theihsiam nadingin ahi.'))}</p>`;
        out.querySelectorAll('.dh-rem').forEach((b) => { b.onclick = () => remind(d.dates[+b.dataset.i], d.kind); });
        const docText = [d.kind, d.summary, ...(d.points || []), ...(d.dates || []).map((x) => `${x.when}: ${x.what}`)].join('\n');
        out.querySelectorAll('.dh-to').forEach((b) => { b.onclick = async () => {
          const box = $('.dh-reply', out); box.innerHTML = `<p class="muted shimmer">${A.esc(L('Writing…', 'ရေးနေ…', 'Gelh lai…'))}</p>`;
          try {
            const r2 = await A.api('/studio/document/reply', json({ doc: docText, wish: $('.dh-wish', out).value.trim(), to: b.dataset.to }));
            const x = await r2.json().catch(() => ({}));
            if (!r2.ok) { box.innerHTML = `<p class="err-box">${A.esc(x.message || 'Could not write it.')}</p>`; if (r2.status === 402) A.openPlans(); return; }
            box.innerHTML = `<pre class="dh-out"></pre><button class="btn glass sm dh-copy">${A.esc(L('Copy', 'Copy', 'Copy'))}</button>`;
            $('.dh-out', box).textContent = x.text;
            $('.dh-copy', box).onclick = () => navigator.clipboard.writeText(x.text).then(() => A.toast(L('Copied', 'Copy ပြီး', 'Copy zo'))).catch(() => {});
          } catch { box.innerHTML = `<p class="err-box">${A.esc(L('Could not write it.', 'မရေးနိုင်ပါ။', 'Gelh thei lo.'))}</p>`; }
        }; });
      } catch { out.innerHTML = `<p class="err-box">${A.esc(L('Could not read it. Check your connection.', 'မဖတ်နိုင်ပါ။', 'Sim thei lo.'))}</p>`; }
      finally { go.disabled = false; }
    };
  });
}

// ---------- Family Tree (Khang): family stories become a tree; ask about it ----------
export function openFamilyTree() {
  openView(L('Family Tree', 'မိသားစု မျိုးရိုးပင်', 'Khang'), (body) => {
    let tree = { people: [] };
    body.innerHTML = `<div class="page rc kh">
      <p class="muted">${A.esc(L('Tell your family history: who married whom, their children, villages and years. Zolai GPT draws the tree. Tell more stories to grow it.', 'မိသားစု သမိုင်းကို ပြောပြပါ: ဘယ်သူ ဘယ်သူနဲ့ လက်ထပ်၊ သားသမီး၊ ရွာ၊ ခုနှစ်။ မျိုးရိုးပင် ဆွဲပေးမယ်။ ထပ်ပြောရင် ထပ်ကြီးလာမယ်။', 'Na khang tangthu gen in: kua in kua a teen, a ta te, khua le kum. Khang hong bawl ding hi.'))}</p>
      <textarea class="rc-in kh-story" rows="5" maxlength="12000" placeholder="${A.esc(L('e.g. My grandfather Pau Khan was born in Tedim in 1920. He married Niang Cing. Their children were Thang Lian and Cing Huai.', 'ဥပမာ ကျွန်တော့်အဘိုး Pau Khan ကို ၁၉၂၀ မှာ Tedim မှာ မွေးတယ်။ Niang Cing နဲ့ လက်ထပ်တယ်…', 'e.g. Ka pu Pau Khan Tedim ah 1920 in suak hi. Niang Cing a teen hi…'))}"></textarea>
      <button class="btn dark kh-add">${A.esc(L('Add to the tree', 'မျိုးရိုးပင်ထဲ ထည့်', 'Khang ah koih'))}</button>
      <div class="kh-msg"></div>
      <div class="kh-tree"></div>
      <div class="kh-askbox" hidden>
        <div class="pg-sec">${A.esc(L('Ask about your family', 'မိသားစုအကြောင်း မေး', 'Na innkuan thu dong'))}</div>
        <input class="rc-in kh-q" maxlength="500" placeholder="${A.esc(L('e.g. How is Cing Huai related to me?', 'ဥပမာ Cing Huai က ကျွန်တော်နဲ့ ဘာတော်လဲ', 'e.g. Cing Huai bang ka hi a?'))}">
        <button class="btn glass kh-ask">${A.esc(L('Ask', 'မေး', 'Dong'))}</button>
        <div class="kh-ans"></div>
      </div></div>`;
    const msg = $('.kh-msg', body), box = $('.kh-tree', body);
    const draw = () => {
      const ps = tree.people || [];
      $('.kh-askbox', body).hidden = !ps.length;
      if (!ps.length) { box.innerHTML = `<p class="muted">${A.esc(L('No one yet. Start with your grandparents.', 'လူ မရှိသေးပါ။ အဘိုးအဘွားကနေ စပါ။', 'Mi om nai lo.'))}</p>`; return; }
      const byId = new Map(ps.map((p) => [p.id, p])), done = new Set();
      const kids = (ids) => ps.filter((c) => c.parents.some((x) => ids.includes(x)));
      const card = (p) => `<button class="kh-p" data-id="${A.esc(p.id)}"><b>${A.esc(p.name)}</b><small>${A.esc([p.born && `${p.born}${p.died ? '–' + p.died : ''}`, p.village].filter(Boolean).join(' · '))}</small></button>`;
      const node = (p, depth) => {
        if (done.has(p.id) || depth > 12) return '';
        done.add(p.id);
        const sp = p.spouses.map((x) => byId.get(x)).filter((s) => s && !done.has(s.id));
        sp.forEach((s) => done.add(s.id));
        const ch = kids([p.id, ...sp.map((s) => s.id)]).filter((c) => !done.has(c.id));
        return `<div class="kh-n"><div class="kh-c">${card(p)}${sp.map((s) => `<span class="kh-amp">♥</span>${card(s)}`).join('')}</div>${ch.length ? `<div class="kh-kids">${ch.map((c) => node(c, depth + 1)).join('')}</div>` : ''}</div>`;
      };
      const roots = ps.filter((p) => !p.parents.length && !p.spouses.some((s) => byId.get(s)?.parents.length));
      let html = roots.map((p) => node(p, 0)).join('');
      html += ps.filter((p) => !done.has(p.id)).map((p) => node(p, 0)).join('');
      box.innerHTML = `<div class="pg-sec">${A.esc(L('Your tree', 'မျိုးရိုးပင်', 'Na khang'))} · ${ps.length}</div><div class="kh-wrap">${html}</div>`;
      box.querySelectorAll('.kh-p').forEach((b) => { b.onclick = () => edit(byId.get(b.dataset.id)); });
    };
    const save = async (people) => {
      const r = await A.api('/khang', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ people }) });
      if (r.ok) { tree = await r.json(); draw(); } else A.toast(L('Could not save.', 'မသိမ်းနိုင်ပါ။', 'Khol thei lo.'));
    };
    const edit = (p) => {
      if (!p) return;
      const opts = (sel) => `<option value="">—</option>` + tree.people.filter((x) => x.id !== p.id).map((x) => `<option value="${A.esc(x.id)}"${x.id === sel ? ' selected' : ''}>${A.esc(x.name)}</option>`).join('');
      const w = document.createElement('div'); w.className = 'rc kh-edit';
      w.innerHTML = `<h3>${A.esc(p.name)}</h3>
        ${[['name', L('Name', 'နာမည်', 'Min')], ['born', L('Born', 'မွေး', 'Suak')], ['died', L('Died', 'ကွယ်လွန်', 'Si')], ['village', L('Village', 'ရွာ', 'Khua')], ['note', L('Note', 'မှတ်ချက်', 'Thu')]]
          .map(([k, l]) => `<label class="kh-f"><span>${A.esc(l)}</span><input class="rc-in" data-k="${k}" value="${A.esc(p[k] || '')}"></label>`).join('')}
        <label class="kh-f"><span>${A.esc(L('Parent', 'မိဘ', 'Nu le pa'))} 1</span><select class="rc-in" data-r="p0">${opts(p.parents[0])}</select></label>
        <label class="kh-f"><span>${A.esc(L('Parent', 'မိဘ', 'Nu le pa'))} 2</span><select class="rc-in" data-r="p1">${opts(p.parents[1])}</select></label>
        <label class="kh-f"><span>${A.esc(L('Married to', 'အိမ်ထောင်ဖက်', 'A zi/pasal'))}</span><select class="rc-in" data-r="s0">${opts(p.spouses[0])}</select></label>
        <div class="kh-row"><button class="btn dark kh-save">${A.esc(L('Save', 'သိမ်း', 'Khol'))}</button><button class="btn glass kh-del">${A.esc(L('Remove', 'ဖယ်', 'Paikhia'))}</button></div>`;
      A.openSheet(w);
      $('.kh-save', w).onclick = () => {
        const q = { ...p }; w.querySelectorAll('[data-k]').forEach((i) => { q[i.dataset.k] = i.value.trim(); });
        if (!q.name) return;
        const v = (k) => $(`[data-r="${k}"]`, w).value;
        q.parents = [v('p0'), v('p1')].filter(Boolean);
        const s0 = v('s0'); q.spouses = [s0, ...p.spouses.slice(1)].filter(Boolean);
        const people = tree.people.map((x) => {
          if (x.id === p.id) return q;
          const sp = x.spouses.filter((y) => y !== p.id || q.spouses.includes(x.id));
          if (q.spouses.includes(x.id) && !sp.includes(p.id)) sp.push(p.id);
          return { ...x, spouses: sp };
        });
        A.closeSheet?.(); save(people);
      };
      $('.kh-del', w).onclick = () => { if (!confirm(L(`Remove ${p.name} from the tree?`, `${p.name} ကို ဖယ်မလား?`, `${p.name} paikhia ding?`))) return; A.closeSheet?.(); save(tree.people.filter((x) => x.id !== p.id)); };
    };
    $('.kh-add', body).onclick = async () => {
      const ta = $('.kh-story', body), t = ta.value.trim(); if (t.length < 10) { ta.focus(); return; }
      const go = $('.kh-add', body); go.disabled = true;
      msg.innerHTML = `<p class="muted shimmer">${A.esc(L('Finding the people in your story…', 'ဇာတ်လမ်းထဲက လူတွေကို ရှာနေ…', 'Mi te zong lai…'))}</p>`;
      try {
        const r = await A.api('/khang/story', json({ text: t }));
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { msg.innerHTML = `<p class="err-box">${A.esc(d.message || 'Could not read the story.')}</p>`; if (r.status === 402) A.openPlans(); return; }
        tree = d.tree; ta.value = ''; draw();
        msg.innerHTML = `<p class="muted">${A.esc(L(`${d.added} new people added. Tap a person to fix or link them.`, `လူသစ် ${d.added} ယောက် ထည့်ပြီး။ ပြင်ချင်ရင် နာမည်ကို နှိပ်ပါ။`, `Mi thak ${d.added} koih zo.`))}</p>`;
      } catch { msg.innerHTML = `<p class="err-box">${A.esc(L('Could not add. Check your connection.', 'မထည့်နိုင်ပါ။ အင်တာနက် စစ်ပါ။', 'Koih thei lo.'))}</p>`; }
      finally { go.disabled = false; }
    };
    $('.kh-ask', body).onclick = async () => {
      const q = $('.kh-q', body).value.trim(); if (!q) return;
      const ans = $('.kh-ans', body); ans.innerHTML = `<p class="muted shimmer">…</p>`;
      try {
        const r = await A.api('/khang/ask', json({ question: q, lang: A.aiLang?.() || 'English' }));
        const d = await r.json().catch(() => ({}));
        ans.innerHTML = r.ok ? `<div class="md">${A.md(d.text || '')}</div>` : `<p class="err-box">${A.esc(d.message || 'Could not answer.')}</p>`;
        if (r.status === 402) A.openPlans();
      } catch { ans.innerHTML = `<p class="err-box">${A.esc(L('Could not answer.', 'မဖြေနိုင်ပါ။', 'Dawng thei lo.'))}</p>`; }
    };
    draw();
    A.api('/khang').then((r) => r.ok ? r.json() : null).then((d) => { if (d) { tree = d; draw(); } }).catch(() => {});
  });
}

// ---------- Bible Class: ready courses, join codes, lessons with quizzes, the teacher's scores ----------
const lessonLang = () => ({ en: 'English', my: 'Burmese', zom: 'Zomi (Tedim)' })[A.lang()] || 'English';
export function openBibleClass(joinCode = '') {
  openView(L('Bible Class', 'ကျမ်းစာ အတန်း', 'Lai Siangtho sang'), (body) => {
    const root = document.createElement('div'); root.className = 'page rc bc'; body.append(root);
    const err = (d, fallback) => `<p class="err-box">${A.esc(d?.message || fallback)}</p>`;
    const call = async (path, opts) => { const r = await A.api('/class' + path, opts); const d = await r.json().catch(() => ({})); if (r.status === 402) A.openPlans(); return { ok: r.ok, d }; };

    async function home() {
      root.innerHTML = `<p class="muted">${A.esc(L('Study the Bible together. A teacher starts a class from a ready course and shares the code; everyone reads each lesson and takes its quiz.', 'အတူတူ ကျမ်းစာ လေ့လာပါ။ ဆရာက course ရွေးပြီး class ဖွင့်၊ code ကို မျှဝေ။ လူတိုင်း သင်ခန်းစာ ဖတ်ပြီး quiz ဖြေ။', 'Lai Siangtho khawm sin ni. Sia in sang a hong in code a hawm hi.'))}</p>
        <div class="bc-acts"><button class="btn dark bc-new">${A.esc(L('Start a class', 'Class ဖွင့်', 'Sang hong'))}</button><button class="btn glass bc-join">${A.esc(L('Join with a code', 'Code နဲ့ ဝင်', 'Code tawh lut'))}</button></div>
        <div class="bc-list"><p class="muted shimmer">…</p></div>`;
      $('.bc-new', root).onclick = create;
      $('.bc-join', root).onclick = () => join('');
      const { ok, d } = await call('');
      const list = $('.bc-list', root);
      if (!ok) { list.innerHTML = err(d, 'Could not load your classes.'); return; }
      list.innerHTML = d.classes?.length ? `<div class="pg-sec">${A.esc(L('Your classes', 'သင့် class များ', 'Na sang te'))}</div>` + d.classes.map((k) => `<button class="vrow bc-row" data-code="${A.esc(k.code)}"><span><b>${A.esc(k.name)}</b><small>${A.esc(k.course)} · ${k.count} ${A.esc(L('people', 'ယောက်', 'mi'))}${k.teacher ? ' · ' + A.esc(L('Teacher', 'ဆရာ', 'Sia')) : ''}</small></span></button>`).join('')
        : `<p class="muted">${A.esc(L('No classes yet.', 'Class မရှိသေးပါ။', 'Sang om nai lo.'))}</p>`;
      list.querySelectorAll('.bc-row').forEach((b) => { b.onclick = () => open(b.dataset.code); });
    }

    async function create() {
      const { d } = await call('/courses');
      root.innerHTML = `<div class="pg-sec">${A.esc(L('Choose a course', 'Course ရွေး', 'Course teel'))}</div>
        ${(d.courses || []).map((c) => `<label class="vrow bc-course"><input type="radio" name="bc-c" value="${A.esc(c.id)}"><span><b>${A.esc(c.title)}</b><small>${A.esc(c.note)}</small></span></label>`).join('')}
        <input class="rc-in bc-name" maxlength="60" placeholder="${A.esc(L('Class name (optional), e.g. Youth group', 'Class နာမည် (မထည့်လည်းရ)', 'Sang min'))}">
        <input class="rc-in bc-me" maxlength="60" placeholder="${A.esc(L('Your name', 'သင့်နာမည်', 'Na min'))}">
        <div class="bc-acts"><button class="btn dark bc-go">${A.esc(L('Start', 'စ', 'Kipan'))}</button><button class="btn glass bc-back">${A.esc(L('Back', 'နောက်သို့', 'Kik'))}</button></div><div class="bc-msg"></div>`;
      $('.bc-back', root).onclick = home;
      $('.bc-go', root).onclick = async () => {
        const course = root.querySelector('input[name=bc-c]:checked')?.value;
        if (!course) { A.toast(L('Choose a course.', 'Course ရွေးပါ။', 'Course teel in.')); return; }
        const r = await call('', json({ course, name: $('.bc-name', root).value, me: $('.bc-me', root).value }));
        if (r.ok) show(r.d); else $('.bc-msg', root).innerHTML = err(r.d, 'Could not start the class.');
      };
    }

    function join(code) {
      root.innerHTML = `<div class="pg-sec">${A.esc(L('Join a class', 'Class ဝင်', 'Sang lut'))}</div>
        <input class="rc-in bc-code" maxlength="6" autocapitalize="characters" placeholder="ABC234" value="${A.esc(code)}">
        <input class="rc-in bc-me" maxlength="60" placeholder="${A.esc(L('Your name', 'သင့်နာမည်', 'Na min'))}">
        <div class="bc-acts"><button class="btn dark bc-go">${A.esc(L('Join', 'ဝင်', 'Lut'))}</button><button class="btn glass bc-back">${A.esc(L('Back', 'နောက်သို့', 'Kik'))}</button></div><div class="bc-msg"></div>`;
      $('.bc-back', root).onclick = home;
      $('.bc-go', root).onclick = async () => {
        const r = await call('/join', json({ code: $('.bc-code', root).value, me: $('.bc-me', root).value }));
        if (r.ok) show(r.d); else $('.bc-msg', root).innerHTML = err(r.d, 'Could not join.');
      };
    }

    async function open(code) {
      root.innerHTML = '<p class="muted shimmer">…</p>';
      const r = await call('/' + encodeURIComponent(code));
      if (r.ok) show(r.d); else { root.innerHTML = err(r.d, 'Could not open the class.'); }
    }

    function show(k) {
      const link = `https://zolaigptofficial.com/app/?class=${k.code}`;
      const lessons = k.course.lessons;
      const me = k.members.find((m) => m.you);
      root.innerHTML = `<div class="bc-head"><b>${A.esc(k.name)}</b><small>${A.esc(k.course.title)} · ${k.count} ${A.esc(L('people', 'ယောက်', 'mi'))}</small></div>
        ${k.teacher ? `<div class="bc-code-box"><span>${A.esc(L('Join code', 'ဝင်ရန် code', 'Lutna code'))}</span><b>${A.esc(k.code)}</b><button class="btn glass sm bc-share">↗ ${A.esc(L('Share', 'မျှဝေ', 'Hawm'))}</button></div>` : ''}
        <div class="pg-sec">${A.esc(L('Lessons', 'သင်ခန်းစာများ', 'Sinna te'))}</div>
        ${lessons.map((l, i) => `<div class="vrow bc-l${i === k.current ? ' on' : ''}"><button class="bc-open" data-n="${i}"><b>${i + 1}. ${A.esc(l.title)}</b><small>${A.esc(l.passage)}${i === k.current ? ' · ' + A.esc(L('This week', 'ဒီအပတ်', 'Hih kal')) : ''}${me?.scores?.[i] != null ? ` · ${me.scores[i]}%` : ''}</small></button>${k.teacher && i !== k.current ? `<button class="btn glass sm bc-cur" data-n="${i}">${A.esc(L('Set for class', 'အတန်းအတွက် ရွေး', 'Sang ading'))}</button>` : ''}</div>`).join('')}
        ${k.teacher ? `<div class="pg-sec">${A.esc(L('Scores', 'အမှတ်များ', 'Mak te'))}</div><div class="bc-scores"><table><tr><th></th>${lessons.map((_, i) => `<th>${i + 1}</th>`).join('')}</tr>${k.members.map((m) => `<tr><td>${A.esc(m.name)}${m.teacher ? ' ★' : ''}</td>${lessons.map((_, i) => `<td>${m.scores[i] != null ? m.scores[i] : '–'}</td>`).join('')}</tr>`).join('')}</table></div>` : ''}
        <div class="bc-acts"><button class="btn glass bc-back">${A.esc(L('All classes', 'Class အားလုံး', 'Sang te'))}</button><button class="btn glass bc-leave">${A.esc(k.teacher ? L('Delete class', 'Class ဖျက်', 'Sang phiat') : L('Leave', 'ထွက်', 'Pawt'))}</button></div>`;
      $('.bc-back', root).onclick = home;
      $('.bc-share', root)?.addEventListener('click', async () => {
        const text = `${L('Join my Bible class', 'ကျမ်းစာ အတန်းကို ဝင်ပါ', 'Ka Lai Siangtho sang ah lut in')} "${k.name}" · code ${k.code}\n${link}`;
        try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); A.toast(L('Copied', 'Copy ပြီး', 'Copy zo')); } } catch {}
      });
      root.querySelectorAll('.bc-open').forEach((b) => { b.onclick = () => lesson(k, +b.dataset.n); });
      root.querySelectorAll('.bc-cur').forEach((b) => { b.onclick = async () => { const r = await call(`/${k.code}/current`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ n: +b.dataset.n }) }); if (r.ok) show(r.d); }; });
      $('.bc-leave', root).onclick = async () => {
        if (!confirm(k.teacher ? L('Delete this class for everyone?', 'ဒီ class ကို အားလုံးအတွက် ဖျက်မလား?', 'Hih sang phiat ding?') : L('Leave this class?', 'ဒီ class က ထွက်မလား?', 'Hih sang pan pawt ding?'))) return;
        await call('/' + k.code, { method: 'DELETE' }); home();
      };
    }

    async function lesson(k, n) {
      root.innerHTML = `<p class="muted shimmer">${A.esc(L('Opening the lesson… (the first time takes a little longer)', 'သင်ခန်းစာ ဖွင့်နေ… (ပထမဆုံးအကြိမ် နည်းနည်း ကြာ)', 'Sinna hong lai…'))}</p>`;
      const lang = lessonLang();
      const r = await call(`/${k.code}/lesson/${n}?lang=${encodeURIComponent(lang)}`);
      if (!r.ok) { root.innerHTML = err(r.d, 'Could not open the lesson.') + `<button class="btn glass bc-back">${A.esc(L('Back', 'နောက်သို့', 'Kik'))}</button>`; $('.bc-back', root).onclick = () => show(k); return; }
      const l = r.d;
      const list = (t, xs, tag = 'ul') => (xs?.length ? `<div class="pg-sec">${A.esc(t)}</div><${tag} class="rc-tips">${xs.map((x) => `<li>${A.esc(x)}</li>`).join('')}</${tag}>` : '');
      root.innerHTML = `<div class="bc-head"><b>${n + 1}. ${A.esc(l.title)}</b><small>📖 ${A.esc(l.passage)}</small></div>
        <div class="md bc-sum">${A.md(l.summary)}</div>
        ${list(L('Key lessons', 'အဓိက သင်ခန်းစာ', 'A thupi'), l.points)}
        ${list(L('Talk about it', 'ဆွေးနွေးရန်', 'Kikum ding'), l.questions, 'ol')}
        ${l.apply ? `<div class="rc-v" style="--c:#188038;margin-top:12px"><b>${A.esc(L('This week', 'ဒီအပတ်', 'Hih kal'))}</b><p>${A.esc(l.apply)}</p></div>` : ''}
        <div class="pg-sec">${A.esc(L('Quiz', 'Quiz', 'Quiz'))}</div>
        ${l.quiz.map((q, i) => `<div class="bc-q" data-i="${i}"><b>${i + 1}. ${A.esc(q.q)}</b>${q.options.map((o, j) => `<label class="bc-o"><input type="radio" name="bc-q${i}" value="${j}"><span>${A.esc(o)}</span></label>`).join('')}<small class="bc-why" hidden></small></div>`).join('')}
        <div class="bc-acts"><button class="btn dark bc-check">${A.esc(L('Check my answers', 'အဖြေ စစ်', 'Dawnna en'))}</button><button class="btn glass bc-back">${A.esc(L('Back to the class', 'Class သို့', 'Sang ah kik'))}</button></div><div class="bc-res"></div>`;
      $('.bc-back', root).onclick = () => open(k.code);
      $('.bc-check', root).onclick = async () => {
        const answers = l.quiz.map((_, i) => Number(root.querySelector(`input[name=bc-q${i}]:checked`)?.value ?? -1));
        if (answers.includes(-1)) { A.toast(L('Answer every question first.', 'မေးခွန်းအားလုံး အရင်ဖြေပါ။', 'Dotna khempeuh dawng masa in.')); return; }
        const g = await call(`/${k.code}/lesson/${n}/quiz`, json({ answers, lang }));
        if (!g.ok) { $('.bc-res', root).innerHTML = err(g.d, 'Could not check.'); return; }
        root.querySelectorAll('.bc-q').forEach((el, i) => {
          el.classList.toggle('ok', g.d.right[i]); el.classList.toggle('no', !g.d.right[i]);
          const w = $('.bc-why', el); w.hidden = false; w.textContent = (g.d.right[i] ? '✓ ' : '✗ ' + l.quiz[i].options[l.quiz[i].answer] + ' — ') + l.quiz[i].why;
        });
        $('.bc-res', root).innerHTML = `<div class="rc-v" style="--c:${g.d.score === g.d.total ? '#188038' : '#1A73E8'}"><b>${g.d.score} / ${g.d.total}</b><p>${A.esc(g.d.score === g.d.total ? L('Well done!', 'တော်လိုက်တာ!', 'Hoih mahmah!') : L('Read the verses again and try once more.', 'ကျမ်းပိုဒ်ကို ပြန်ဖတ်ပြီး ထပ်ကြိုးစားပါ။', 'Sim kik in, sin kik in.'))}</p></div>`;
      };
    }

    if (joinCode) join(joinCode); else home();
  });
}

// Zomi Dictionary. Look up: the checked words on this device (words.js), in English, Burmese or Zomi. Living Dictionary: people add
// Zomi words, others vote; approved words teach the AI.
export function openDictionary(ask = '') {
  openView(L('Zomi Dictionary', 'Zomi အဘိဓာန်', 'Zolai Laibu'), (body) => {
    let tab = 'look', approveAt = 3, timer = 0, turn = 0, size = 0, more = 0, asked = false, best = null, made = false;
    const n = (x) => x.toLocaleString('en');
    const about = () => A.esc(tab === 'look'
      ? L(`${size ? n(size) + ' words' : 'Words'} checked with dictionaries and real Zomi texts (✓)${more ? `, and ${n(more)} less sure ones` : ''}. Works without internet and costs no credits.`, `အဘိဓာန်နဲ့ တကယ့် Zomi စာတွေနဲ့ တိုက်စစ်ထားတဲ့ (✓) စကားလုံး${size ? ' ' + n(size) + ' လုံး' : 'များ'}${more ? `နဲ့ သိပ်မသေချာသေးတဲ့ စကားလုံး ${n(more)} လုံး` : ''}။ Internet မရှိလည်း ရှာလို့ရပြီး credit မကုန်ပါဘူး။`, `Kammal${size ? ' ' + n(size + more) : ''}. Internet om kei zong zat theih, credit kisam lo hi.`)
      : L('Words added by Zomi speakers. Vote on new words: when a word gets enough votes it is approved and Zolai GPT starts using it.', 'Zomi စကားပြောသူတွေ ထည့်ထားတဲ့ စကားလုံးများ။ စကားလုံးအသစ်တွေကို vote ပေးပါ။ vote လုံလောက်ရင် အတည်ပြုပြီး Zolai GPT က သုံးလာမယ်။', 'Zomi te in a koih kammal te. Kammal thak te vote in; vote a tam leh Zolai GPT in zang ding hi.'));
    body.innerHTML = `<div class="page rc dc">
      <p class="muted dc-about"></p>
      <div class="seg dc-tabs"><button data-t="look" class="on">${A.esc(L('Look up', 'ရှာဖွေ', 'Zong'))}</button><button data-t="approved">${A.esc(L('Approved', 'အတည်ပြုပြီး', 'Pom zo'))}</button><button data-t="new">${A.esc(L('Vote', 'Vote ပေး', 'Vote'))}</button><button data-t="mine">${A.esc(L('Mine', 'ကိုယ့်ဟာ', 'Ka hia'))}</button></div>
      <input class="rc-in dc-q" type="search" maxlength="60" enterkeyhint="search" autocapitalize="off" autocomplete="off">
      <div class="dc-list" aria-live="polite"></div>
      <details class="dc-add"><summary class="btn dark">${A.esc(L('Add a word', 'စကားလုံး ထည့်', 'Kammal koih'))}</summary>
        <input class="rc-in dc-w" maxlength="60" placeholder="${A.esc(L('Zomi word, e.g. Lungdam', 'Zomi စကားလုံး ဥပမာ Lungdam', 'Zolai kammal'))}">
        <input class="rc-in dc-en" maxlength="200" placeholder="${A.esc(L('Meaning in English, e.g. thanks, joy', 'English အဓိပ္ပာယ်', 'English in a deihna'))}">
        <input class="rc-in dc-my" maxlength="200" placeholder="${A.esc(L('Meaning in Burmese (optional)', 'မြန်မာ အဓိပ္ပာယ် (မထည့်လည်းရ)', 'Kawlpau in (a deih leh)'))}">
        <input class="rc-in dc-exin" maxlength="300" placeholder="${A.esc(L('Example sentence (optional)', 'ဥပမာ စာကြောင်း (မထည့်လည်းရ)', 'Entelna (a deih leh)'))}">
        <button class="btn dark dc-save">${A.esc(L('Add', 'ထည့်', 'Koih'))}</button>
      </details></div>`;
    const list = $('.dc-list', body), q = $('.dc-q', body), addBox = $('.dc-add', body);
    const card = (w) => `<div class="dc-item${w.approved ? ' ok' : ''}" data-id="${A.esc(w.id)}">
      <div class="dc-top"><b>${A.esc(w.word)}</b>${w.approved ? `<span class="dc-badge">✓ ${A.esc(L('Approved', 'အတည်ပြုပြီး', 'Pom zo'))}</span>` : `<span class="dc-badge muted">${w.score}/${approveAt}</span>`}</div>
      <div>${A.esc(w.en)}</div>${w.my ? `<div class="muted">${A.esc(w.my)}</div>` : ''}${w.example ? `<div class="dc-ex"><i>${A.esc(w.example)}</i></div>` : ''}
      <div class="dc-acts"><button data-v="1" class="${w.myVote === 1 ? 'on' : ''}" aria-label="Right">👍 ${w.up}</button><button data-v="-1" class="${w.myVote === -1 ? 'on' : ''}" aria-label="Wrong">👎 ${w.down}</button>${w.mine ? `<button data-del aria-label="Delete">✕</button>` : ''}</div></div>`;
    /** One English word: its Burmese, every Zomi word for it (a tap copies it), the checked ones first, and a verse that uses it. */
    const wordCard = (dict, e) => {
      const at = e.zo.find((z) => z[2]);
      return `<div class="dc-item dl"><div class="dl-src"><span>${A.esc(e.en)}</span>${e.my.length ? `<span lang="my">${A.esc(e.my.join('၊ '))}</span>` : ''}</div>
        <div class="dl-zo">${e.zo.map(([z, sure]) => `<button data-copy="${A.esc(z)}" lang="ctd" title="${A.esc(L('Copy', 'Copy ကူး', 'Copy'))}"${sure > 1 ? '' : ' class="dl-un"'}>${A.esc(z)}${sure > 1 ? '<i>✓</i>' : ''}</button>`).join('')}</div>
        ${at ? `<button class="dl-ref" data-ref="${A.esc(at[2])}" data-zo="${A.esc(at[0])}" aria-expanded="false">${SVG('<path d="M12 6.5c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1v-13c-3-1-6-1-9 1zM12 6.5v13"/>')}${A.esc(verseName(dict, at[2]))}</button>` : ''}</div>`;
    };
    const look = async () => {
      const mine = ++turn, text = q.value.trim();
      let dict;
      try { dict = await loadWords(); } catch { if (mine === turn) list.innerHTML = `<div class="err-box">${A.esc(L('Could not load the dictionary.', 'အဘိဓာန် မဖွင့်နိုင်ပါ။', 'Hong hong thei lo.'))}</div>`; return; }
      if (size !== dict.size || more !== dict.more) { size = dict.size; more = dict.more; if (tab === 'look') $('.dc-about', body).innerHTML = about(); }
      // The words that only one dictionary has come a moment later; then the same question is asked again.
      if (!asked) { asked = true; loadMore().then(() => { if (tab === 'look' && list.isConnected) look(); }, () => { asked = false; }); }
      if (mine !== turn || tab !== 'look') return;
      if (!text) { list.innerHTML = `<div class="chips-row dl-try">${['water', 'ကျေးဇူးတင်ပါတယ်', 'lawm', 'family', 'မနက်ဖြန်', 'thungetna'].map((w) => `<button data-try="${w}">${w}</button>`).join('')}</div>`; return; }
      const { words, wrong, parts } = search(dict, text);
      best = words[0]; made = parts.length > 0 && !/\s/.test(text);
      list.innerHTML = wrong.map((s) => `<div class="dc-item dl-not"><span>${A.esc(L(`“${s.word}” is a ${s.of} word. In Tedim:`, `“${s.word}” က ${s.of} စကားပါ။ Tedim လို`, `“${s.word}” pen ${s.of} pau ahi hi. Tedim:`))}</span> <button data-try="${A.esc(s.zo)}">${A.esc(s.zo)}</button></div>`).join('')
        + parts.map(([word, of]) => `<div class="dc-item dl-parts"><span class="muted">${A.esc(of.length > 1
          ? L(`“${word}” is not in the dictionary as one word. It looks made of:`, `“${word}” ကို တစ်လုံးတည်းအနေနဲ့ မတွေ့သေးပါ။ ဒါတွေ ပေါင်းထားပုံရပါတယ်။`, `“${word}” =`)
          : L(`“${word}” is another form of:`, `“${word}” က ဒီစကားလုံးရဲ့ နောက်ပုံစံတစ်မျိုးပါ။`, `“${word}” =`))}</span><div>${of.map((z) => `<button data-try="${A.esc(z)}" lang="ctd">${A.esc(z)}</button>`).join('<i>+</i>')}</div></div>`).join('')
        + words.map((e) => wordCard(dict, e)).join('')
        + (words.length ? `<p class="muted dl-note">${A.esc(L('✓ = checked with dictionaries and Zomi texts. No ✓ = less sure, ask a speaker.', '✓ = အဘိဓာန်နဲ့ Zomi စာတွေနဲ့ တိုက်စစ်ပြီးသား။ ✓ မပါရင် သိပ်မသေချာသေးလို့ Zomi စကားပြောသူကို မေးပါ။'))} <button class="dl-better">${A.esc(L('Know a better word? Add it', 'ပိုကောင်းတဲ့ စကားလုံး သိရင် ထည့်ပါ', 'A hoihzaw kammal koih in'))}</button></p>`
          : wrong.length ? '' : `<div class="dl-none"><p>${A.esc(L('No Zomi word for this yet. If you know it, add it for everyone.', 'ဒီအတွက် Zomi စကားလုံး မရှိသေးပါ။ သိရင် အားလုံးအတွက် ထည့်ပေးပါ။', 'Kammal om nai lo. Na theih leh koih in.'))}</p><button class="btn dark dl-better">${A.esc(L('Add a word', 'စကားလုံး ထည့်', 'Kammal koih'))}</button></div>`)
        + '<div class="dl-more"></div>';
      // Words people added themselves, when there is internet.
      clearTimeout(timer);
      if (text.length > 1) timer = setTimeout(async () => {
        const r = await A.api(`/dict?tab=approved&q=${encodeURIComponent(text)}`).catch(() => null), d = r?.ok ? await r.json().catch(() => null) : null;
        const more = $('.dl-more', list);
        if (mine !== turn || !more || !d?.words?.length) return;
        approveAt = d.approveAt || 3;
        more.innerHTML = `<h3 class="pg-sec">${A.esc(L('Added by Zomi speakers', 'Zomi စကားပြောသူတွေ ထည့်ထားတာ', 'Zomi te in a koih kammal te'))}</h3>` + d.words.slice(0, 5).map(card).join('');
      }, 450);
    };
    /** The verse under its card: Tedim with the word marked, and English. */
    const verse = async (b) => {
      const open = b.nextElementSibling;
      if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
      const [book, chapter, n] = b.dataset.ref.split(':');
      const text = async (version) => { try { const r = await A.api(`/bible/${version}/${book}/${chapter}`); return r.ok ? (await r.json()).verses?.[n - 1] : ''; } catch { return ''; } };
      b.disabled = true;
      const [zo, en] = await Promise.all([text('TB77'), text('KJV')]);
      b.disabled = false;
      if (!zo) { A.toast(L('Could not load the verse. Check your internet.', 'ကျမ်းပိုဒ် မဖွင့်နိုင်ပါ။ Internet ကို စစ်ကြည့်ပါ။', 'Internet kisam hi.')); return; }
      b.setAttribute('aria-expanded', 'true');
      b.insertAdjacentHTML('afterend', `<div class="dc-ex"><p lang="ctd">${inVerse(zo, b.dataset.zo).map(([t, on]) => (on ? `<mark>${A.esc(t)}</mark>` : A.esc(t))).join('')}</p>${en ? `<p class="muted">${A.esc(en)}</p>` : ''}</div>`);
    };
    const load = async () => {
      if (tab === 'look') return look();
      const mine = ++turn;
      const r = await A.api(`/dict?tab=${tab}&q=${encodeURIComponent(q.value.trim())}`).catch(() => null);
      const d = r?.ok ? await r.json() : null;
      if (mine !== turn) return;
      if (!d) { list.innerHTML = `<div class="err-box">${A.esc(L('Could not load the dictionary.', 'အဘိဓာန် မဖွင့်နိုင်ပါ။', 'Hong hong thei lo.'))}</div>`; return; }
      approveAt = d.approveAt || 3;
      list.innerHTML = d.words.length ? d.words.map(card).join('') : `<p class="muted">${A.esc(tab === 'new' ? L('No new words to vote on.', 'Vote ပေးစရာ စကားလုံးအသစ် မရှိပါ။', 'Vote ding om lo.') : L('No words yet. Add the first one.', 'စကားလုံး မရှိသေးပါ။ ပထမဆုံး ထည့်ပါ။', 'Kammal om nai lo.'))}</p>`;
    };
    const show = (t) => {
      tab = t; clearTimeout(timer);
      body.querySelectorAll('.dc-tabs button').forEach((x) => x.classList.toggle('on', x.dataset.t === t));
      $('.dc-about', body).innerHTML = about();
      q.placeholder = t === 'look' ? L('English, Burmese or Zomi word', 'English၊ မြန်မာ၊ Zomi စကားလုံး', 'English, Kawlpau, Zopau') : L('Search a word or meaning', 'စကားလုံး (သို့) အဓိပ္ပာယ် ရှာ', 'Kammal zong');
      list.innerHTML = ''; load();
    };
    list.onclick = async (e) => {
      const to = e.target.closest('[data-try]'), copy = e.target.closest('[data-copy]'), ref = e.target.closest('.dl-ref');
      if (to) { q.value = to.dataset.try; look(); return; }
      if (copy) { try { await navigator.clipboard.writeText(copy.dataset.copy); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo') + ': ' + copy.dataset.copy); } catch { /* no clipboard here */ } return; }
      if (ref) { verse(ref); return; }
      if (e.target.closest('.dl-better')) {
        // The form knows what was looked for; the person writes the Zomi word.
        const text = q.value.trim(), t = text.toLowerCase(), burmese = /[\u1000-\u109f]/.test(text);
        const whole = best && [best.en, ...best.my, ...best.zo.map((z) => z[0])].some((x) => x.toLowerCase() === t);
        $('.dc-w', body).value = made ? text : '';
        $('.dc-en', body).value = whole ? best.en : burmese || made ? '' : text;
        $('.dc-my', body).value = burmese ? text : '';
        addBox.open = true; addBox.scrollIntoView({ behavior: 'smooth', block: 'center' }); $(made ? '.dc-en' : '.dc-w', body).focus({ preventScroll: true });
        return;
      }
      const it = e.target.closest('.dc-item[data-id]'); if (!it) return;
      const id = it.dataset.id;
      if (e.target.closest('[data-del]')) {
        const r = await A.api(`/dict/${id}`, { method: 'DELETE' }).catch(() => null);
        if (r?.ok) it.remove(); return;
      }
      const b = e.target.closest('[data-v]'); if (!b) return;
      const v = b.classList.contains('on') ? 0 : +b.dataset.v;
      const r = await A.api(`/dict/${id}/vote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v }) }).catch(() => null);
      if (r?.ok) { const { word } = await r.json(); it.outerHTML = card(word); } else A.toast(L('Could not vote.', 'Vote မပေးနိုင်ပါ။', 'Vote thei lo.'));
    };
    body.querySelector('.dc-tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) show(b.dataset.t); };
    q.oninput = () => { if (tab === 'look') { look(); return; } clearTimeout(timer); timer = setTimeout(load, 300); };
    $('.dc-save', body).onclick = async () => {
      const val = (c) => $(c, body).value.trim();
      if (!val('.dc-w') || !val('.dc-en')) { A.toast(L('Write the Zomi word and its meaning.', 'Zomi စကားလုံးနဲ့ အဓိပ္ပာယ် ရေးပါ။', 'Kammal le a deihna gelh in.')); return; }
      const r = await A.api('/dict', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ word: val('.dc-w'), en: val('.dc-en'), my: val('.dc-my'), example: val('.dc-exin') }) }).catch(() => null);
      const d = r ? await r.json().catch(() => ({})) : {};
      if (!r?.ok) { A.toast(d.message || L('Could not add.', 'မထည့်နိုင်ပါ။', 'Koih thei lo.')); return; }
      ['.dc-w', '.dc-en', '.dc-my', '.dc-exin'].forEach((c) => { $(c, body).value = ''; });
      addBox.open = false; q.value = '';
      A.toast(L('Added. It is approved after enough votes.', 'ထည့်ပြီး။ Vote လုံလောက်ရင် အတည်ပြုမယ်။', 'Koih zo. Vote a tam leh pom ding.'));
      show('mine');
    };
    q.value = typeof ask === 'string' ? ask : '';
    show('look');
  });
}

// ---------- Analysis Engine: a text, plan or idea taken apart like an expert reviewer, with a second AI's view ----------
const LENS = [
  ['balanced', '⚖️', 'Balanced', 'မျှမျှတတ', 'Kibang'], ['critic', '🎯', 'Tough critic', 'ပြင်းထန်စွာ ဝေဖန်', 'Khial zong'],
  ['decision', '🧭', 'Decision', 'ဆုံးဖြတ်ချက်', 'Thukhenna'], ['argument', '🧠', 'Logic', 'ယုတ္တိ', 'Ngaihsutna'],
  ['business', '📈', 'Business', 'စီးပွားရေး', 'Sumbawlna'], ['science', '🔬', 'Science / health', 'သိပ္ပံ / ကျန်းမာရေး', 'Science'],
];
const RATE = { supported: ['#188038', 'Supported', 'အထောက်အထား ခိုင်', 'Kician'], weak: ['#E37400', 'Weak', 'အားနည်း', 'Hat lo'], unsupported: ['#C5221F', 'Unsupported', 'အထောက်အထား မရှိ', 'Kician lo'], opinion: ['#1A73E8', 'Opinion', 'ထင်မြင်ချက်', 'Ngaihsutna'] };
const AGREE = { agree: ['#188038', 'Agrees', 'သဘောတူ', 'Pom'], partly: ['#E37400', 'Partly agrees', 'တစ်စိတ်တစ်ပိုင်း သဘောတူ', 'Pom deuh'], disagree: ['#C5221F', 'Disagrees', 'သဘောမတူ', 'Pom lo'] };
const SECTIONS = [
  ['strengths', '💪', 'Strengths', 'အားသာချက်', 'Hatna'], ['weaknesses', '🩹', 'Weaknesses', 'အားနည်းချက်', 'Hatlohna'],
  ['risks', '⚠️', 'Risks', 'အန္တရာယ်', 'Lauhuaina'], ['counterpoints', '🔁', 'The other side', 'အခြားတစ်ဘက်ရှုထောင့်', 'Midang ngaihsutna'],
  ['blindspots', '🕳️', 'Blind spots & assumptions', 'မမြင်ရသေးတာ / ယူဆချက်', 'Muh loh te'], ['biases', '🧲', 'Possible bias', 'ဘက်လိုက်မှု ဖြစ်နိုင်ချေ', 'Langkhat panna'],
  ['next', '✅', 'Next steps', 'နောက်တစ်ဆင့်', 'A zom ding'],
];
function analysisHtml(d) {
  const tone = d.score >= 70 ? '#188038' : d.score >= 45 ? '#E37400' : '#C5221F';
  const conf = { low: L('Low confidence', 'ယုံကြည်မှု နည်း', 'Up nuam lo'), medium: L('Medium confidence', 'ယုံကြည်မှု အလယ်အလတ်', 'Up nuam deuh'), high: L('High confidence', 'ယုံကြည်မှု မြင့်', 'Up nuam') }[d.confidence] || '';
  const sec = (k, ic, en, my, zom) => d[k]?.length ? `<div class="an-sec an-${k}"><div class="pg-sec">${ic} ${A.esc(L(en, my, zom))}</div><ul>${d[k].map((x) => `<li>${A.esc(x)}</li>`).join('')}</ul></div>` : '';
  const s2 = d.second;
  return `<div class="an-head" style="--c:${tone}">
      <div class="an-score" style="--p:${d.score}"><b>${d.score}</b><small>/100</small></div>
      <div><small class="an-title">${A.esc(d.title || '')}</small><p class="an-verdict">${A.esc(d.verdict || '')}</p><span class="an-conf">${A.esc(conf)}</span></div>
    </div>
    ${d.summary ? `<p class="an-sum">${A.esc(d.summary)}</p>` : ''}
    ${d.claims?.length ? `<div class="pg-sec">🔎 ${A.esc(L('Claim by claim', 'တစ်ချက်ချင်း', 'Khat zel'))}</div>` + d.claims.map((x) => { const r = RATE[x.rating] || RATE.weak; return `<div class="rc-claim" style="--c:${r[0]}"><small>${A.esc(L(r[1], r[2], r[3]))}</small><b>${A.esc(x.claim)}</b>${x.why ? `<span>${A.esc(x.why)}</span>` : ''}</div>`; }).join('') : ''}
    <div class="an-grid">${SECTIONS.map((x) => sec(...x)).join('')}</div>
    ${s2 ? `<div class="an-second" style="--c:${(AGREE[s2.agree] || AGREE.partly)[0]}"><div class="an-2h"><b>🤝 ${A.esc(L('Second opinion', 'ဒုတိယ အမြင်', 'Ngaihsutna nihna'))} · ${A.esc(s2.model)}</b><span>${A.esc(L(...(AGREE[s2.agree] || AGREE.partly).slice(1)))}</span></div>${s2.summary ? `<p>${A.esc(s2.summary)}</p>` : ''}${s2.notes?.length ? `<ul>${s2.notes.map((x) => `<li>${A.esc(x)}</li>`).join('')}</ul>` : ''}</div>`
      : d.secondAsked ? `<p class="muted an-note">${A.esc(L('The second opinion could not be loaded this time.', 'ဒုတိယ အမြင် ဒီတစ်ခါ မရပါ။', 'Ngaihsutna nihna ngah lo.'))}</p>` : ''}
    <p class="muted" style="font-size:13px">${A.esc(L('AI analysis can be wrong. Use it to think, not as the final word.', 'AI သုံးသပ်ချက် မှားနိုင်ပါတယ်။ စဉ်းစားဖို့ အကူအညီအဖြစ်သာ သုံးပါ။', 'AI a khial thei hi.'))}</p>`;
}
function analysisText(d) {
  const lines = [`${d.title || 'Analysis'} — ${d.score}/100`, d.verdict, '', d.summary];
  for (const [k, , en] of SECTIONS) if (d[k]?.length) lines.push('', en + ':', ...d[k].map((x) => '• ' + x));
  if (d.second) lines.push('', `Second opinion (${d.second.model}): ${d.second.agree}`, d.second.summary, ...(d.second.notes || []).map((x) => '• ' + x));
  return lines.filter((x) => x != null).join('\n');
}
/** The Analysis Engine page. [text]: start with this (e.g. an answer), [question]: what it answered. */
export function openAnalyze(text = '', question = '') {
  openView(L('Analysis Engine', 'သုံးသပ်ခြင်း Engine', 'Ensuitna Engine'), (body) => {
    let lens = store.get('zg-an-lens', 'balanced');
    let second = store.get('zg-an-second', true);
    body.innerHTML = `<div class="page an">
      <p class="muted">${A.esc(L('Paste a plan, article, claim, answer or idea. Zolai GPT takes it apart like an expert reviewer: claims, strengths, weaknesses, risks, the other side and blind spots — and another AI gives a second opinion.', 'Plan၊ ဆောင်းပါး၊ ပြောချက်၊ အဖြေ သို့ အကြံကို ထည့်ပါ။ ကျွမ်းကျင်သူလို ခွဲခြမ်းစိတ်ဖြာပေးမယ် — အချက်တစ်ချက်ချင်း၊ အားသာ/အားနည်းချက်၊ အန္တရာယ်၊ တခြားရှုထောင့်၊ မမြင်ရသေးတာတွေ — နောက် AI တစ်ခုက ဒုတိယ အမြင်ပေးမယ်။', 'Na thu koih in; ensuit ding hi.'))}</p>
      <textarea class="an-in" rows="7" maxlength="40000" placeholder="${A.esc(L('e.g. My plan: open a small tea shop near the university with $3,000…', 'ဥပမာ - တက္ကသိုလ်နား $3,000 နဲ့ လက်ဖက်ရည်ဆိုင် ဖွင့်ဖို့ plan…', 'e.g. Ka plan…'))}"></textarea>
      <input class="an-q" maxlength="500" placeholder="${A.esc(L('Your question (optional): Should I do it?', 'မေးခွန်း (မထည့်လည်းရ) - လုပ်သင့်လား?', 'Na dotna (deih leh)'))}">
      <div class="an-lens">${LENS.map(([id, ic, en, my, zom]) => `<button class="chip${id === lens ? ' on' : ''}" data-l="${id}">${ic} ${A.esc(L(en, my, zom))}</button>`).join('')}</div>
      <label class="an-two"><input type="checkbox" ${second ? 'checked' : ''}> <span>🤝 ${A.esc(L('Second opinion from the Skeptic engine', 'Skeptic engine ရဲ့ ဒုတိယ အမြင် (သီးခြား ပြန်စစ်)', 'Skeptic engine ngaihsutna'))}</span></label>
      <button class="btn dark an-go">${A.esc(L('Analyse', 'သုံးသပ်မယ်', 'Ensuit in'))}</button>
      <div class="an-out"></div></div>`;
    const input = $('.an-in', body), q = $('.an-q', body), out = $('.an-out', body), go = $('.an-go', body);
    input.value = text; q.value = question;
    $('.an-lens', body).onclick = (e) => { const b = e.target.closest('[data-l]'); if (!b) return; lens = b.dataset.l; store.set('zg-an-lens', lens); body.querySelectorAll('.an-lens .chip').forEach((x) => x.classList.toggle('on', x === b)); };
    $('.an-two input', body).onchange = (e) => { second = e.target.checked; store.set('zg-an-second', second); };
    go.onclick = async () => {
      const t = input.value.trim(); if (t.length < 20) { input.focus(); A.toast(L('Add a bit more text to analyse.', 'သုံးသပ်ဖို့ စာ နည်းနည်း ထပ်ထည့်ပါ။', 'Thu tam zaw koih in.')); return; }
      go.disabled = true;
      out.innerHTML = `<p class="muted shimmer">${A.esc(second ? L('Analysing, then asking a second AI…', 'သုံးသပ်ပြီး နောက် AI ကို မေးနေ…', 'Ensuit lai…') : L('Analysing…', 'သုံးသပ်နေ…', 'Ensuit lai…'))}</p>`;
      try {
        const r = await A.api('/studio/analyze', json({ text: t, question: q.value.trim(), lens, second, lang: A.aiLang?.() || 'English' }));
        if (!r.ok) { const m = await problem(r); out.innerHTML = m ? `<p class="err-box">${A.esc(m)}</p>` : ''; return; }
        const d = await r.json();
        out.innerHTML = analysisHtml(d);
        const row = document.createElement('div'); row.className = 'an-acts';
        const copy = document.createElement('button'); copy.className = 'btn glass'; copy.textContent = '⧉ ' + L('Copy', 'Copy', 'Copy');
        copy.onclick = async () => { try { await navigator.clipboard.writeText(analysisText(d)); A.toast(L('Copied', 'Copy ပြီး', 'Copy zo')); } catch {} };
        const share = document.createElement('button'); share.className = 'btn glass'; share.textContent = '↗ ' + L('Share', 'မျှဝေ', 'Hawm');
        share.onclick = async () => { const tx = analysisText(d) + '\n\n' + L('Analysed with Zolai GPT', 'Zolai GPT နဲ့ သုံးသပ်ထား', 'Zolai GPT tawh') + ' · https://zolaigptofficial.com'; try { if (navigator.share) await navigator.share({ text: tx }); else { await navigator.clipboard.writeText(tx); A.toast(L('Copied', 'Copy ပြီး', 'Copy zo')); } } catch {} };
        row.append(copy, share);
        if (A.send) {
          const chat = document.createElement('button'); chat.className = 'btn glass'; chat.textContent = '💬 ' + L('Discuss in chat', 'Chat မှာ ဆွေးနွေး', 'Chat ah kikum');
          chat.onclick = () => { closeView(); A.send(L('Help me improve this, based on the analysis:', 'ဒီသုံးသပ်ချက်အရ ပိုကောင်းအောင် ကူညီပါ:', 'Hih ensuitna zui in hoihsak in:') + '\n\n' + t.slice(0, 3000) + '\n\n' + analysisText(d).slice(0, 3000)); };
          row.append(chat);
        }
        out.append(row);
      } catch { out.innerHTML = `<p class="err-box">${A.esc(L('Could not analyse. Check your connection.', 'မသုံးသပ်နိုင်ပါ။ အင်တာနက် စစ်ပါ။', 'Ensuit thei lo.'))}</p>`; }
      finally { go.disabled = false; }
    };
    if (text) setTimeout(() => go.click(), 50);
  });
}

// =====================================================================
// Sermon Live Room (host): the sermon goes to the server in ~12 s audio pieces; each piece is
// written down and translated once; listeners scan the QR code and read along without signing in.
// =====================================================================
let qrLib = null;
function loadQr() {
  if (qrLib) return qrLib;
  qrLib = new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/app/vendor/qrcode.min.js?v=1'; s.onload = () => ok(window.qrcode); s.onerror = no; document.head.append(s); });
  return qrLib;
}
const SERMON_LANGS = ['Zomi (Tedim)', 'Burmese', 'English', 'Malay', 'Thai', 'Chinese'];
const roomLink = (code) => `${location.origin}/room/?c=${code}`;

export function openSermon() {
  let rec = null, stream = null, cycle = 0, sending = 0, stopped = true, poller = 0;
  const stopMic = () => { stopped = true; clearTimeout(cycle); try { rec?.state !== 'inactive' && rec?.stop(); } catch {} stream?.getTracks().forEach((t) => t.stop()); stream = null; };
  openView(L('Sermon Live Room', 'တရားဒေသနာ Live Room', 'Thugenna Live Room'), (body) => {
    const root = document.createElement('div'); root.className = 'page rc bc sermon'; body.append(root);
    const err = (d, fallback) => `<p class="err-box">${A.esc(d?.message || fallback)}</p>`;
    const call = async (path, opts) => { const r = await A.api('/sermon' + path, opts); const d = await r.json().catch(() => ({})); if (r.status === 402) A.openPlans(); return { ok: r.ok, status: r.status, d }; };

    async function home() {
      stopMic(); clearTimeout(poller);
      root.innerHTML = `<p class="muted">${A.esc(L('Preach in Zomi, Burmese or English — the congregation scans a QR code and reads it live in their own language (and can listen with their phone voice). At the end everyone gets a summary, the verses and small-group questions.', 'ဇိုမီ၊ မြန်မာ ဒါမှမဟုတ် အင်္ဂလိပ်လို ဟောပါ — ပရိသတ်က QR scan ဖတ်ပြီး ကိုယ့်ဘာသာနဲ့ တိုက်ရိုက် ဖတ်/နားထောင်နိုင်တယ်။ ပြီးရင် အကျဉ်းချုပ်၊ ကျမ်းချက်၊ အုပ်စု ဆွေးနွေးရန် မေးခွန်းတွေ ရမယ်။', 'Zolai, Kawlpau ahih kei leh Mangpau in gen in — mipite in QR scan in amau pau in sim thei uh hi.'))}</p>
        <div class="bc-acts"><button class="btn dark sr-new">${A.esc(L('Start a room', 'Room ဖွင့်', 'Room hong'))}</button></div>
        <div class="bc-list"><p class="muted shimmer">…</p></div>`;
      $('.sr-new', root).onclick = create;
      const { ok, d } = await call('');
      const list = $('.bc-list', root);
      if (!ok) { list.innerHTML = err(d, 'Could not load your rooms.'); return; }
      list.innerHTML = d.rooms?.length ? `<div class="pg-sec">${A.esc(L('Your rooms', 'သင့် room များ', 'Na room te'))}</div>` + d.rooms.map((r) => `<button class="vrow bc-row" data-code="${A.esc(r.code)}"><span><b>${A.esc(r.title)}</b><small>${A.esc(r.code)} · ${new Date(r.created).toLocaleDateString()} · ${r.live ? '🔴 LIVE' : A.esc(L('ended', 'ပြီး', 'zo'))} · ${r.lines} ${A.esc(L('lines', 'ကြောင်း', 'kiang'))}</small></span></button>`).join('')
        : `<p class="muted">${A.esc(L('No rooms yet.', 'Room မရှိသေးပါ။', 'Room om nai lo.'))}</p>`;
      list.querySelectorAll('.bc-row').forEach((b) => { b.onclick = () => open(b.dataset.code); });
    }

    function create() {
      const opt = (l, on) => `<label class="sr-l"><input type="checkbox" value="${A.esc(l)}"${on ? ' checked' : ''}> ${A.esc(l)}</label>`;
      root.innerHTML = `<div class="pg-sec">${A.esc(L('New room', 'Room အသစ်', 'Room thak'))}</div>
        <input class="rc-in sr-title" maxlength="80" placeholder="${A.esc(L('Title, e.g. Sunday service', 'ခေါင်းစဉ်၊ ဥပမာ တနင်္ဂနွေ ဝတ်ပြု', 'Min'))}">
        <input class="rc-in sr-church" maxlength="80" placeholder="${A.esc(L('Church (optional)', 'ဘုရားကျောင်း (မထည့်လည်းရ)', 'Biakinn'))}">
        <label class="muted">${A.esc(L('The preacher speaks', 'ဟောပြောသူ ပြောမယ့် ဘာသာ', 'Gen pau'))}</label>
        <select class="rc-in sr-src">${SERMON_LANGS.map((l) => `<option>${A.esc(l)}</option>`).join('')}</select>
        <label class="muted">${A.esc(L('Translate into (up to 4)', 'ဘာသာပြန်မယ့် ဘာသာများ (၄ ခုထိ)', 'Let ding pau'))}</label>
        <div class="sr-langs">${SERMON_LANGS.map((l) => opt(l, l === 'Burmese' || l === 'English')).join('')}</div>
        <div class="bc-acts"><button class="btn dark sr-go">${A.esc(L('Open the room', 'Room ဖွင့်', 'Room hong'))}</button><button class="btn glass sr-back">${A.esc(L('Back', 'နောက်သို့', 'Kik'))}</button></div><div class="bc-msg"></div>`;
      $('.sr-back', root).onclick = home;
      $('.sr-go', root).onclick = async () => {
        const langs = [...root.querySelectorAll('.sr-langs input:checked')].map((x) => x.value);
        const r = await call('', json({ title: $('.sr-title', root).value, church: $('.sr-church', root).value, source: $('.sr-src', root).value, langs }));
        if (r.ok) show(r.d); else $('.bc-msg', root).innerHTML = err(r.d, 'Could not open the room.');
      };
    }

    async function open(code) {
      const r = await call('/' + code);
      if (r.ok) show(r.d); else A.toast(r.d?.message || 'Not found');
    }

    function show(room) {
      const link = roomLink(room.code);
      root.innerHTML = `<div class="bc-head"><b>${A.esc(room.title)}</b><small>${A.esc([room.church, room.source + ' → ' + room.langs.join(', ')].filter(Boolean).join(' · '))}</small></div>
        <div class="sr-share"><div class="sr-qr" aria-label="QR code"></div><div class="sr-codebox"><span>${A.esc(L('Code', 'Code', 'Code'))}</span><b>${A.esc(room.code)}</b><small>${A.esc(link.replace(/^https?:\/\//, ''))}</small>
          <div class="bc-acts"><button class="btn glass sr-copy">${A.esc(L('Copy link', 'Link copy', 'Link copy'))}</button><button class="btn glass sr-big">${A.esc(L('Show big', 'အကြီးပြ', 'Lian in lak'))}</button></div></div></div>
        ${room.live ? `<div class="sr-mic"><button class="btn dark sr-rec">🎙️ ${A.esc(L('Start listening', 'နားထောင်ခြင်း စ', 'Ngaih kipan'))}</button><span class="sr-status muted"></span></div>
        <div class="sr-type"><input class="rc-in sr-text" placeholder="${A.esc(L('…or type what is said and press Enter', '…ဒါမှမဟုတ် ပြောတာကို ရိုက်ပြီး Enter နှိပ်', '…ahih kei leh at in Enter'))}"></div>` : ''}
        <div class="sr-lines"></div>
        ${room.live ? `<div class="bc-acts"><button class="btn glass sr-end">${A.esc(L('End and make the summary', 'ပြီးဆုံးပြီး အကျဉ်းချုပ် လုပ်', 'Zo sak in tomkaina bawl'))}</button></div>` : ''}
        <div class="sr-pack"></div>
        <div class="bc-acts"><button class="btn glass sr-back">${A.esc(L('All rooms', 'Room အားလုံး', 'Room te'))}</button><button class="btn glass sr-del">${A.esc(L('Delete room', 'Room ဖျက်', 'Room phiat'))}</button></div>`;
      loadQr().then((qr) => { const q = qr(0, 'M'); q.addData(link); q.make(); $('.sr-qr', root).innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); }).catch(() => {});
      $('.sr-copy', root).onclick = () => navigator.clipboard.writeText(link).then(() => A.toast(L('Link copied', 'Link copy ပြီး', 'Copy zo'))).catch(() => {});
      $('.sr-big', root).onclick = () => { const s = $('.sr-share', root); s.classList.toggle('big'); if (s.classList.contains('big')) s.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen?.(); };
      $('.sr-back', root).onclick = home;
      $('.sr-del', root).onclick = async () => { if (!confirm(L('Delete this room for everyone?', 'ဒီ room ကို အားလုံးအတွက် ဖျက်မလား?', 'Phiat ding ahi hiam?'))) return; await call('/' + room.code, { method: 'DELETE' }); home(); };
      const lines = $('.sr-lines', root);
      const addLine = (x) => { const first = room.langs[0]; const p = document.createElement('div'); p.className = 'sr-line'; p.innerHTML = `<b>${A.esc(x.src)}</b>${x.tr?.[first] ? `<span>${A.esc(first)}: ${A.esc(x.tr[first])}</span>` : ''}`; lines.append(p); p.scrollIntoView({ block: 'nearest' }); };
      (room.lines || []).forEach(addLine);
      if (room.pack) drawPack(room);
      if (!room.live) return;
      const status = $('.sr-status', root);
      const setStatus = () => { status.textContent = stopped ? '' : sending ? L(`🔴 Live · translating ${sending}…`, `🔴 Live · ဘာသာပြန်နေ ${sending}…`, `🔴 Live · let lai ${sending}…`) : L('🔴 Live · listening', '🔴 Live · နားထောင်နေ', '🔴 Live · ngai lai'); };
      async function sendPiece(payload) {
        sending++; setStatus();
        try {
          const r = await call(`/${room.code}/piece`, json(payload));
          if (r.ok && r.d.line) addLine(r.d.line);
          else if (!r.ok) { A.toast(r.d?.message || L('A piece could not be translated.', 'တစ်ပိုင်း ဘာသာမပြန်နိုင်ပါ။', 'Let thei lo.')); if (r.status === 402 || r.status === 403) stopMic(); }
        } catch { A.toast(L('No connection — that piece was skipped.', 'Internet မရ — အဲဒီအပိုင်း ကျော်သွားတယ်။', 'Internet om lo.')); }
        sending--; setStatus();
      }
      const toB64 = (blob) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.readAsDataURL(blob); });
      function piece() {
        if (stopped || !stream) return;
        const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';
        rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
        const parts = [];
        rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
        rec.onstop = async () => {
          if (!stopped) piece(); // the next piece starts at once
          const blob = new Blob(parts, { type: rec?.mimeType || type || 'audio/webm' });
          if (blob.size > 3000) sendPiece({ audio: { mimeType: blob.type.split(';')[0] || 'audio/webm', data: await toB64(blob) } });
        };
        rec.start();
        cycle = setTimeout(() => { try { rec.stop(); } catch {} }, 12_000);
      }
      const recBtn = $('.sr-rec', root);
      recBtn.onclick = async () => {
        if (!stopped) { stopMic(); recBtn.innerHTML = '🎙️ ' + A.esc(L('Start listening', 'နားထောင်ခြင်း စ', 'Ngaih kipan')); setStatus(); return; }
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
        catch { A.toast(L('Allow the microphone to start.', 'Microphone ခွင့်ပြုပါ။', 'Microphone phal in.')); return; }
        stopped = false; piece(); setStatus();
        recBtn.innerHTML = '⏸ ' + A.esc(L('Pause', 'ခဏရပ်', 'Tawl'));
      };
      const text = $('.sr-text', root);
      text.onkeydown = (e) => { if (e.key === 'Enter' && text.value.trim()) { sendPiece({ text: text.value.trim() }); text.value = ''; } };
      $('.sr-end', root).onclick = async (e) => {
        if (!confirm(L('End the room? Listeners keep the text and get the summary.', 'Room ကို ပိတ်မလား? နားထောင်သူတွေ စာနဲ့ အကျဉ်းချုပ် ရမယ်။', 'Zo sak ding?'))) return;
        stopMic(); e.target.disabled = true; e.target.textContent = L('Making the summary…', 'အကျဉ်းချုပ် လုပ်နေ…', 'Bawl lai…');
        const r = await call(`/${room.code}/end`, { method: 'POST' });
        if (r.ok) show(r.d); else { A.toast(r.d?.message || 'Failed'); e.target.disabled = false; }
      };
    }

    function drawPack(room) {
      const p = room.pack, box = $('.sr-pack', root);
      const langs = [room.source, ...room.langs].filter((l) => p.summary?.[l] || p.questions?.[l]);
      if (!langs.length && !p.verses?.length) return;
      const draw = (l) => {
        box.innerHTML = `<div class="pg-sec">${A.esc(L('Take-home pack', 'အိမ်ယူသွားရန်', 'Inn ah la ding'))}</div>
          <div class="bc-acts">${langs.map((x) => `<button class="chip${x === l ? ' on' : ''}" data-l="${A.esc(x)}">${A.esc(x)}</button>`).join('')}</div>
          ${p.summary?.[l] ? `<p>${A.esc(p.summary[l])}</p>` : ''}
          ${p.verses?.length ? `<b>${A.esc(L('Verses', 'ကျမ်းချက်များ', 'Lai Siangtho'))}</b><ul>${p.verses.map((v) => `<li>${A.esc(v)}</li>`).join('')}</ul>` : ''}
          ${p.questions?.[l]?.length ? `<b>${A.esc(L('Small-group questions', 'အုပ်စု ဆွေးနွေးရန်', 'Dotnate'))}</b><ol>${p.questions[l].map((v) => `<li>${A.esc(v)}</li>`).join('')}</ol>` : ''}`;
        box.querySelectorAll('[data-l]').forEach((b) => { b.onclick = () => draw(b.dataset.l); });
      };
      draw(langs[0] || room.source);
    }

    home();
    return () => { stopMic(); clearTimeout(poller); };
  });
}

/** Elder Voice Line: grandparents call a phone number (numbers added here) or send a voice note on Telegram. */
export function openElderLine() {
  openView(L('Elder Voice Line', 'သက်ကြီး အသံ Line', 'Upa te aw line'), (body) => {
    const root = document.createElement('div'); root.className = 'page rc bc elder'; body.append(root);
    const paint = (d, msg = '') => {
      const phones = d.phones || [];
      root.innerHTML = `<p class="muted">${A.esc(L('For parents and grandparents who speak rather than type. They call the line (or send a voice note to the Zolai GPT Telegram bot) and talk in Zomi, Burmese or English; Zolai GPT answers warmly by voice. Answers are paid from your credits.', 'စာမရိုက်ဘဲ ပြောချင်တဲ့ မိဘ၊ အဘိုးအဘွားတွေအတွက်ပါ။ Line ကို ဖုန်းခေါ် (ဒါမှမဟုတ် Telegram bot ကို voice ပို့) ပြီး ဇိုမီ/မြန်မာ/အင်္ဂလိပ်လို ပြောရုံပါပဲ — Zolai GPT က အသံနဲ့ နွေးနွေးထွေးထွေး ပြန်ဖြေမယ်။ သင့် credit နဲ့ ပေးချေပါတယ်။', 'Ca at thei lo Pu le Pi te adingin: phone in hong sam in hong pau thei uh hi.'))}</p>
        ${d.ready && d.number ? `<div class="el-num"><small>${A.esc(L('The line', 'ဖုန်း Line', 'Phone line'))}</small><a href="tel:${A.esc(d.number.replace(/[^+\d]/g, ''))}">${A.esc(d.number)}</a></div>` : `<p class="err-box">${A.esc(L('The phone line is not switched on yet. Voice notes on Telegram already work (More › Telegram · Viber).', 'ဖုန်း line ကို မဖွင့်ရသေးပါ။ Telegram voice ကတော့ သုံးလို့ရပြီ (More › Telegram · Viber)။', 'Phone line hong nai lo. Telegram aw a nasem zo hi.'))}</p>`}
        <div class="pg-sec">${A.esc(L('Numbers that may call', 'ခေါ်ခွင့်ရှိတဲ့ နံပါတ်များ', 'Sam thei number te'))} (${phones.length}/${d.max || 5})</div>
        <div class="bc-list">${phones.map((p) => `<div class="vrow el-row"><span><b>${A.esc(p.label || p.phone)}</b><small>${A.esc(p.phone)}</small></span><button class="btn el-del" data-p="${A.esc(p.phone)}">${A.esc(L('Remove', 'ဖယ်', 'Paikhia'))}</button></div>`).join('') || `<p class="muted">${A.esc(L('No numbers yet.', 'နံပါတ် မရှိသေးပါ။', 'Number om nai lo.'))}</p>`}</div>
        ${phones.length < (d.max || 5) ? `<input class="rc-in el-label" maxlength="40" placeholder="${A.esc(L('Who is it? e.g. Grandma', 'ဘယ်သူလဲ၊ ဥပမာ အဘွား', 'Kua hiam? Pi'))}">
        <input class="rc-in el-phone" inputmode="tel" placeholder="+95 9 123 456 789">
        <div class="bc-acts"><button class="btn dark el-add">${A.esc(L('Add number', 'နံပါတ် ထည့်', 'Number guang'))}</button></div>` : ''}
        ${msg ? `<p class="err-box">${A.esc(msg)}</p>` : ''}`;
      root.querySelectorAll('.el-del').forEach((b) => { b.onclick = async () => { const r = await A.api('/voiceline/' + encodeURIComponent(b.dataset.p), { method: 'DELETE' }); const j = await r.json().catch(() => ({})); paint({ ...d, phones: j.phones || [] }); }; });
      const add = $('.el-add', root);
      if (add) add.onclick = async () => {
        add.disabled = true;
        const r = await A.api('/voiceline', json({ phone: $('.el-phone', root).value, label: $('.el-label', root).value }));
        const j = await r.json().catch(() => ({}));
        if (r.ok) { A.toast(L('Added. They can call now.', 'ထည့်ပြီး။ အခု ခေါ်လို့ရပြီ။', 'Guang zo.')); paint({ ...d, phones: j.phones || [] }); } else paint(d, j.message || 'Failed');
      };
    };
    root.innerHTML = '<p class="muted shimmer">…</p>';
    A.api('/voiceline').then((r) => r.json()).then((d) => paint(d)).catch(() => { root.innerHTML = `<p class="err-box">${A.esc(L('Could not load.', 'ဖွင့်မရပါ။', 'Hong thei lo.'))}</p>`; });
  });
}
