// ZoLaiGPT web app — Live (voice + camera), Bible reader and PDF translation.
// Everything goes through the same signed-in /api/* calls as the Android app.
let A; // helpers from app.js: api, t, tx, lang(), toast, openPlans, el, esc, user(), ask(text)

export function initFeatures(helpers) { A = helpers; }

const $ = (s, r = document) => r.querySelector(s);
const LANG_CODE = { en: 'en', my: 'my', zom: 'ctd' };
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;

// ---------- Full-screen view ----------
let onClose = null;
export function openView(title, render, cls = '') {
  closeView();
  const v = $('#view');
  v.className = 'view ' + cls;
  $('#viewTitle').textContent = title;
  const body = $('#viewBody'); body.innerHTML = '';
  v.hidden = false;
  onClose = render(body) || null;
}
export function closeView() {
  if (onClose) { try { onClose(); } catch {} onClose = null; }
  $('#view').hidden = true;
}

async function errorText(res) {
  const j = await res.json().catch(() => ({}));
  if (res.status === 402) return { credits: true, message: j.message || A.tx('noCredits') };
  if (res.status === 404 && !j.error) return { message: L('This needs the latest server update. Please try again later.', 'Server update လိုသေးပါတယ်။ နောက်မှ ပြန်ကြိုးစားပါ။', 'Server update kisam lai hi. Nungzawh ah sin kik in.') };
  return { message: j.message || A.tx('failed') };
}

// =====================================================================
// LIVE — talk with ZoLaiGPT; it can see through the camera
// =====================================================================
export function openLive() {
  openView('Live', (body) => {
    body.innerHTML = `
      <div class="live">
        <video class="live-cam" playsinline muted hidden></video>
        <div class="live-shade"></div>
        <div class="live-top"><span class="live-dot">● LIVE</span><span class="live-state"></span></div>
        <div class="orb-wrap"><button class="orb" aria-label="Talk"><canvas width="480" height="480"></canvas></button></div>
        <div class="live-log"></div>
        <div class="live-bar">
          <button class="round cam" aria-label="Camera"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></button>
          <button class="round flip" aria-label="Flip camera" hidden><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5"/></svg></button>
          <button class="round mic" aria-label="Mute"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
          <button class="round end" aria-label="End"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        </div>
      </div>`;
    const live = new Live(body);
    return () => live.stop();
  }, 'live-view');
}

class Live {
  constructor(root) {
    this.root = root; this.state = 'idle'; this.history = []; this.paused = false;
    this.facing = 'environment'; this.camOn = false; this.queue = []; this.playing = null;
    this.ui = { orb: $('.orb', root), state: $('.live-state', root), log: $('.live-log', root), video: $('.live-cam', root), cam: $('.cam', root), flip: $('.flip', root), mic: $('.mic', root), end: $('.end', root) };
    this.ui.orb.onclick = () => this.tapOrb();
    this.ui.end.onclick = () => A.closeView();
    this.ui.mic.onclick = () => { this.paused = !this.paused; this.ui.mic.classList.toggle('off', this.paused); if (!this.paused && this.state === 'idle') this.listen(); this.setState(this.paused ? 'paused' : this.state); };
    this.ui.cam.onclick = () => this.toggleCamera();
    this.ui.flip.onclick = () => { this.facing = this.facing === 'user' ? 'environment' : 'user'; this.startCamera(); };
    this.setState('start');
    this.level = 0; this.drawOrb();
  }
  // The companion orb from the Android app: a glowing ball with a face that shows its mood.
  drawOrb() {
    const cv = this.root.querySelector('.orb canvas'); if (!cv) return;
    const g = cv.getContext('2d'); const W = cv.width, c = W / 2;
    const MOOD = { start: '#F6C443', listening: '#6FC7F5', hearing: '#6FC7F5', thinking: '#C6A6EE', speaking: '#F6C443', paused: '#63C48C', idle: '#6FC7F5', sad: '#5FA8E0' };
    const t0 = performance.now();
    const frame = () => {
      if (!this.root.isConnected || this.stopped) return;
      const clock = (performance.now() - t0) / 1000;
      const mood = this.sad ? 'sad' : this.state === 'listening' && this.camOn ? 'curious' : this.paused ? 'paused' : this.state;
      const col = mood === 'curious' ? '#39A9C9' : MOOD[mood] || '#6FC7F5';
      const talk = this.state === 'speaking' ? 0.35 + 0.35 * Math.abs(Math.sin(clock * 9)) : this.state === 'hearing' ? this.level : 0;
      const r = W * 0.3 * (1 + 0.04 * Math.sin(clock * 2) + talk * 0.08);
      g.clearRect(0, 0, W, W);
      let grd = g.createRadialGradient(c, c, 0, c, c, r * 1.6); grd.addColorStop(0, col + '8c'); grd.addColorStop(1, col + '00');
      g.fillStyle = grd; g.beginPath(); g.arc(c, c, r * 1.6, 0, 7); g.fill();
      grd = g.createRadialGradient(c - r * 0.15, c - r * 0.2, 0, c, c, r * 1.12); grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.35, col); grd.addColorStop(0.9, col + 'd9'); grd.addColorStop(1, col + '00');
      g.fillStyle = grd; g.beginPath(); g.arc(c, c, r * 1.12, 0, 7); g.fill();
      // face
      g.strokeStyle = g.fillStyle = '#111'; g.lineCap = 'round'; g.lineWidth = r * 0.075;
      const blink = clock % 4.2 < 0.12, eyeY = c - r * 0.18, dx = r * 0.32;
      const look = mood === 'thinking' ? [-r * 0.08, -r * 0.08] : mood === 'curious' ? [r * 0.06 * Math.sin(clock), 0] : [0, 0];
      for (const side of [-1, 1]) {
        const ex = c + side * dx + look[0], ey = eyeY + look[1];
        g.beginPath();
        if (blink || mood === 'paused') { g.moveTo(ex - r * 0.1, ey); g.lineTo(ex + r * 0.1, ey); g.stroke(); }
        else if (mood === 'start' || mood === 'speaking') { g.arc(ex, ey + r * 0.04, r * 0.1, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
        else { g.ellipse(ex, ey, r * 0.075, r * 0.1, 0, 0, 7); g.fill(); }
      }
      const my = c + r * 0.2; g.beginPath();
      if (mood === 'speaking' && talk > 0.1) { g.ellipse(c, my + r * 0.04, r * 0.15, r * (0.04 + 0.12 * talk), 0, 0, 7); g.fill(); }
      else if (mood === 'thinking') { for (let i = 0; i <= 12; i++) { const x = c - r * 0.16 + (r * 0.32 * i) / 12, y = my + r * 0.03 * Math.sin(((x - c) / r) * Math.PI * 6); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      else if (mood === 'paused') { g.moveTo(c - r * 0.1, my); g.lineTo(c + r * 0.1, my); g.stroke(); }
      else if (mood === 'sad') { g.arc(c, my + r * 0.12, r * 0.16, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
      else { g.arc(c, my - r * 0.1, r * 0.2, Math.PI * 0.2, Math.PI * 0.8); g.stroke(); }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  setState(s) {
    if (s !== 'paused') this.state = s;
    const label = {
      start: L('Tap the circle to start talking', 'စကားပြောရန် စက်ဝိုင်းကို နှိပ်ပါ', 'Houlim ding in a kual nuai in'),
      listening: L('Listening…', 'နားထောင်နေတယ်…', 'Ngai lai…'), hearing: L('Listening…', 'နားထောင်နေတယ်…', 'Ngai lai…'),
      thinking: L('Thinking…', 'စဉ်းစားနေတယ်…', 'Ngaihsun lai…'), speaking: L('Speaking — tap to interrupt', 'ပြောနေတယ် — ဖြတ်ရန် နှိပ်ပါ', 'Gen lai — khamna in nuai in'),
      paused: L('Paused', 'ခဏရပ်ထား', 'Tawp kawm'), idle: '',
    }[s] ?? '';
    this.ui.state.textContent = label;
    this.ui.orb.dataset.state = s;
  }
  line(who, text) {
    const d = document.createElement('div'); d.className = 'll ' + who; d.textContent = text;
    this.ui.log.append(d); while (this.ui.log.children.length > 4) this.ui.log.firstChild.remove();
    return d;
  }
  async tapOrb() {
    if (this.state === 'start') { await this.begin(); return; }
    if (this.state === 'speaking') { this.stopAudio(); this.listen(); return; }
  }
  async begin() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      await this.ctx.resume();
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      A.toast(L('Allow the microphone to use Live.', 'Live သုံးရန် Microphone ခွင့်ပြုပါ။', 'Live zat ding in microphone phal in.'));
      this.setState('start'); return;
    }
    const src = this.ctx.createMediaStreamSource(this.mic);
    const proc = this.ctx.createScriptProcessor(4096, 1, 1);
    this.proc = proc; this.rate = this.ctx.sampleRate; this.floor = 0.01;
    proc.onaudioprocess = (ev) => this.onAudio(ev.inputBuffer.getChannelData(0));
    src.connect(proc); proc.connect(this.ctx.destination);
    this.greet();
  }
  greet() {
    const hi = L("Hi! I'm listening — ask me anything.", 'မင်္ဂလာပါ! ဘာမဆို မေးလို့ရပါတယ်။', 'Chibai! Bang hiam dong thei hi.');
    this.line('ai', hi); this.speakAll([hi], () => this.listen());
  }
  listen() {
    if (!this.ctx || this.paused) { this.setState(this.paused ? 'paused' : 'idle'); return; }
    this.chunks = []; this.speechMs = 0; this.silenceMs = 0; this.heard = false;
    this.setState('listening');
  }
  onAudio(data) {
    let sum = 0; for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    const rms = Math.sqrt(sum / data.length);
    const ms = (data.length / this.rate) * 1000;
    this.level = this.level * 0.7 + Math.min(1, rms * 12) * 0.3;
    if (this.state !== 'listening' && this.state !== 'hearing') return;
    if (this.paused) return;
    const loud = rms > Math.max(0.018, this.floor * 3);
    if (!this.heard) this.floor = this.floor * 0.95 + rms * 0.05;
    this.chunks.push(new Float32Array(data));
    if (loud) { this.speechMs += ms; this.silenceMs = 0; if (this.speechMs > 200 && !this.heard) { this.heard = true; this.setState('hearing'); } }
    else if (this.heard) this.silenceMs += ms;
    else if (this.chunks.length > 8) this.chunks.shift(); // keep a little lead-in only
    const total = this.chunks.length * ms;
    if ((this.heard && this.silenceMs > 1100) || total > 20000) {
      const pcm = this.chunks; this.chunks = [];
      if (this.heard && this.speechMs > 350) this.turn(pcm); else this.listen();
    }
  }
  async turn(pcm) {
    this.setState('thinking');
    const wav = encodeWav(pcm, this.rate, 16000);
    const form = new FormData();
    form.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
    form.append('language', LANG_CODE[A.lang()] || 'en');
    let text = '';
    try {
      const r = await A.api('/transcribe', { method: 'POST', body: form });
      if (!r.ok) { const e = await errorText(r); this.fail(e); return; }
      text = ((await r.json()).text || '').trim();
    } catch { this.fail({ message: A.tx('failed') }); return; }
    if (!text) { this.listen(); return; }
    this.line('you', text);
    const msg = { role: 'user', text };
    const frame = this.camOn ? this.frame() : null;
    if (frame) msg.images = [{ mimeType: 'image/jpeg', data: frame }];
    // Older photos are dropped: only the newest camera frame goes with the question.
    const history = this.history.slice(-12).map(({ role, text }) => ({ role, text }));
    history.push(msg);
    const aiLine = this.line('ai', '');
    let answer = '', ended = false;
    this.queue = []; this.speakAll([], null);
    try {
      const r = await A.api('/live', {
        method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
        body: JSON.stringify({ messages: history, context: { language: { en: 'English', my: 'Burmese', zom: 'Zomi (Tedim)' }[A.lang()], userName: A.user()?.displayName || undefined, localTime: new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }) } }),
      });
      if (!r.ok || !r.body) { aiLine.remove(); this.fail(await errorText(r)); return; }
      await readSSE(r, (event, d) => {
        if (event === 'sentence' && d.t) { answer += (answer ? ' ' : '') + d.t; aiLine.textContent = answer; this.enqueue(d.t); }
        else if (event === 'done') { ended = true; if (d.text && !answer) { answer = d.text; aiLine.textContent = answer; this.enqueue(answer); } }
        else if (event === 'error') { aiLine.textContent = d.message || A.tx('failed'); }
      });
    } catch { aiLine.textContent = A.tx('failed'); }
    this.history.push({ role: 'user', text }, { role: 'model', text: answer });
    this.streamDone = true;
    if (!this.playing && !this.queue.length) this.listen();
  }
  fail(e) {
    this.line('ai', e.message); this.sad = true; setTimeout(() => { this.sad = false; }, 2500);
    if (e.credits) { this.paused = true; this.setState('paused'); A.openPlans(); return; }
    setTimeout(() => this.listen(), 1200);
  }
  // ---- speech out ----
  enqueue(sentence) {
    const job = { text: sentence, audio: this.tts(sentence) };
    this.queue.push(job); this.streamDone = false;
    if (!this.playing) this.playNext();
  }
  speakAll(sentences, after) { this.after = after; for (const s of sentences) this.enqueue(s); this.streamDone = true; }
  async tts(text) {
    try {
      const r = await A.api('/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!r.ok) return null;
      return await this.ctx.decodeAudioData(await r.arrayBuffer());
    } catch { return null; }
  }
  async playNext() {
    const job = this.queue.shift();
    if (!job) {
      this.playing = null;
      if (this.streamDone) { const after = this.after; this.after = null; if (after) after(); else if (this.state === 'speaking' || this.state === 'thinking') this.listen(); }
      return;
    }
    this.setState('speaking');
    const buffer = await job.audio;
    if (!buffer || !this.ctx) { this.playNext(); return; }
    const src = this.ctx.createBufferSource(); src.buffer = buffer; src.connect(this.ctx.destination);
    this.playing = src;
    src.onended = () => { if (this.playing === src) this.playNext(); };
    src.start();
  }
  stopAudio() { const p = this.playing; this.playing = null; this.queue = []; this.after = null; try { p?.stop(); } catch {} }
  // ---- camera ----
  async toggleCamera() { if (this.camOn) this.stopCamera(); else await this.startCamera(); }
  async startCamera() {
    this.stopCamera(true);
    try {
      this.cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: this.facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
      const v = this.ui.video; v.srcObject = this.cam; v.hidden = false; await v.play().catch(() => {});
      v.classList.toggle('mirror', this.facing === 'user');
      this.camOn = true; this.ui.cam.classList.add('on'); this.ui.flip.hidden = false; this.root.querySelector('.live').classList.add('with-cam');
    } catch { A.toast(L('Allow the camera to let ZoLaiGPT see.', 'ကင်မရာ ခွင့်ပြုပါ။', 'Camera phal in.')); }
  }
  stopCamera(keepUi) {
    this.cam?.getTracks().forEach((t) => t.stop()); this.cam = null;
    if (keepUi) return;
    this.camOn = false; this.ui.video.hidden = true; this.ui.cam.classList.remove('on'); this.ui.flip.hidden = true; this.root.querySelector('.live')?.classList.remove('with-cam');
  }
  frame() {
    const v = this.ui.video; if (!v.videoWidth) return null;
    const k = Math.min(1, 896 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8).split(',')[1];
  }
  stop() {
    this.stopped = true; this.stopAudio(); this.stopCamera();
    this.mic?.getTracks().forEach((t) => t.stop());
    try { this.proc?.disconnect(); } catch {}
    this.ctx?.close().catch(() => {}); this.ctx = null;
  }
}

function encodeWav(chunks, inRate, outRate) {
  const len = chunks.reduce((n, c) => n + c.length, 0);
  const all = new Float32Array(len); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
  const ratio = inRate / outRate, n = Math.floor(len / ratio);
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, outRate, true); v.setUint32(28, outRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    // Average the samples that fall into each output sample (simple low-pass).
    const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio)); let s = 0;
    for (let j = a; j < b; j++) s += all[j];
    const x = Math.max(-1, Math.min(1, s / Math.max(1, b - a)));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return buf;
}

export async function readSSE(res, on) {
  const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let cut;
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, cut); buf = buf.slice(cut + 2);
      let event = 'message', data = '';
      for (const line of chunk.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) data += line.slice(5).trim();
      }
      let d = {}; try { d = data ? JSON.parse(data) : {}; } catch { continue; }
      on(event, d);
    }
  }
}

// =====================================================================
// BIBLE — Tedim (TDB), Myanmar Judson (BJB) and KJV, chapter by chapter
// =====================================================================
const VERSIONS = [['TDB', 'Tedim'], ['BJB', 'မြန်မာ'], ['KJV', 'KJV']];
let bookList = null;
const bibleCache = new Map();
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

export function openBible() {
  openView(L('Bible', 'သမ္မာကျမ်းစာ', 'Lai Siangtho'), (body) => {
    let pos = store.get('zgapp-bible', { v: A.lang() === 'my' ? 'BJB' : A.lang() === 'en' ? 'KJV' : 'TDB', b: 'JHN', c: 1 });
    let picked = null;
    body.innerHTML = `
      <div class="bible">
        <div class="seg ver"></div>
        <button class="book-btn"></button>
        <div class="verses" aria-live="polite"></div>
        <div class="bible-nav"><button class="btn glass prev">‹</button><span class="copy muted"></span><button class="btn glass next">›</button></div>
        <div class="verse-bar" hidden><button class="btn gold askv"></button><button class="btn glass copyv"></button></div>
      </div>`;
    const seg = $('.ver', body), verses = $('.verses', body), bookBtn = $('.book-btn', body), bar = $('.verse-bar', body);
    for (const [id, name] of VERSIONS) {
      const b = document.createElement('button'); b.textContent = name; b.dataset.v = id;
      b.onclick = () => { pos.v = id; load(); }; seg.append(b);
    }
    $('.prev', body).onclick = () => move(-1); $('.next', body).onclick = () => move(1);
    bookBtn.onclick = () => pickBook();
    $('.askv', body).textContent = '✨ ' + L('Ask ZoLaiGPT', 'ZoLaiGPT ကို မေး', 'ZoLaiGPT dong in');
    $('.copyv', body).textContent = L('Copy', 'Copy', 'Copy');
    const refOf = () => `${nameOf(pos.b)} ${pos.c}:${picked + 1}`;
    $('.askv', body).onclick = () => {
      const text = verses.querySelector(`[data-n="${picked}"] .vt`)?.textContent || '';
      A.closeView();
      A.ask(L(`Explain ${refOf()}: "${text}"`, `${refOf()} ကို ရှင်းပြပါ: "${text}"`, `${refOf()} hilhcian in: "${text}"`));
    };
    $('.copyv', body).onclick = async () => {
      const text = verses.querySelector(`[data-n="${picked}"] .vt`)?.textContent || '';
      try { await navigator.clipboard.writeText(`${text} — ${refOf()} (${pos.v})`); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } catch {}
    };
    const nameOf = (code) => { const b = bookList?.find((x) => x.code === code); return b ? (pos.v === 'TDB' ? b.zo : b.en) : code; };
    async function books() {
      if (bookList) return bookList;
      const r = await A.api('/bible/books');
      if (!r.ok) throw await errorText(r);
      bookList = (await r.json()).books; return bookList;
    }
    function move(d) {
      const list = bookList || []; const i = list.findIndex((b) => b.code === pos.b);
      let c = pos.c + d, b = i;
      if (c < 1) { b = i - 1; if (b < 0) return; c = list[b].chapters; }
      else if (c > (list[i]?.chapters || 1)) { b = i + 1; if (b >= list.length) return; c = 1; }
      pos = { ...pos, b: list[b].code, c }; load();
    }
    function pickBook() {
      const wrap = document.createElement('div');
      wrap.innerHTML = `<h3>${L('Books', 'ကျမ်းစာအုပ်များ', 'Laibu te')}</h3><div class="books"></div>`;
      const grid = $('.books', wrap);
      (bookList || []).forEach((b, i) => {
        if (i === 0 || i === 39) grid.append(Object.assign(document.createElement('div'), { className: 'testament', textContent: i === 0 ? L('Old Testament', 'ဓမ္မဟောင်း', 'Thuciam Lui') : L('New Testament', 'ဓမ္မသစ်', 'Thuciam Thak') }));
        const x = document.createElement('button'); x.textContent = pos.v === 'TDB' ? b.zo : b.en;
        x.onclick = () => pickChapter(b); grid.append(x);
      });
      A.openSheet(wrap);
    }
    function pickChapter(b) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `<h3>${pos.v === 'TDB' ? b.zo : b.en}</h3><div class="chaps"></div>`;
      for (let c = 1; c <= b.chapters; c++) {
        const x = document.createElement('button'); x.textContent = c;
        x.onclick = () => { pos = { ...pos, b: b.code, c }; A.closeSheet(); load(); };
        $('.chaps', wrap).append(x);
      }
      A.openSheet(wrap);
    }
    async function load() {
      store.set('zgapp-bible', pos); picked = null; bar.hidden = true;
      seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === pos.v)));
      verses.innerHTML = `<div class="thinking"><span class="dots"><span></span><span></span><span></span></span></div>`;
      try {
        await books();
        bookBtn.textContent = `${nameOf(pos.b)} ${pos.c} ▾`;
        const key = `${pos.v}/${pos.b}/${pos.c}`;
        let ch = bibleCache.get(key);
        if (!ch) {
          const r = await A.api(`/bible/${key}`);
          if (!r.ok) throw await errorText(r);
          ch = await r.json(); bibleCache.set(key, ch);
        }
        verses.innerHTML = '';
        verses.lang = pos.v === 'BJB' ? 'my' : pos.v === 'TDB' ? 'ctd' : 'en';
        ch.verses.forEach((t, i) => {
          if (!t) return;
          const p = document.createElement('p'); p.dataset.n = i;
          p.innerHTML = `<sup>${i + 1}</sup><span class="vt"></span>`; p.querySelector('.vt').textContent = t;
          p.onclick = () => {
            verses.querySelectorAll('p.sel').forEach((x) => x.classList.remove('sel'));
            if (picked === i) { picked = null; bar.hidden = true; return; }
            picked = i; p.classList.add('sel'); bar.hidden = false;
          };
          verses.append(p);
        });
        $('.copy', body).textContent = ch.copyright || '';
        verses.scrollTop = 0; $('#viewBody').scrollTop = 0;
      } catch (e) {
        verses.innerHTML = ''; verses.append(Object.assign(document.createElement('div'), { className: 'err-box', textContent: e?.message || A.tx('failed') }));
      }
    }
    load();
  });
}

// =====================================================================
// PDF TRANSLATE — up to 1000 pages, returns a new PDF
// =====================================================================
const TARGETS = ['English', 'Burmese', 'Zomi (Tedim)', 'Chinese', 'Thai', 'Malay', 'Hindi', 'Korean', 'Japanese', 'Spanish', 'French'];
let pdfjsReady = null;
function loadPdfJs() {
  pdfjsReady ??= new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = '/app/vendor/pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/app/vendor/pdf.worker.min.js'; resolve(window.pdfjsLib); };
    s.onerror = () => { pdfjsReady = null; reject(new Error('Could not load the PDF reader.')); };
    document.head.append(s);
  });
  return pdfjsReady;
}

export function openPdf() {
  openView(L('Translate a PDF', 'PDF ဘာသာပြန်', 'PDF letna'), (body) => {
    let pages = null, name = 'Document', ctrl = null, url = null;
    const def = { en: 'Burmese', my: 'English', zom: 'English' }[A.lang()] || 'English';
    body.innerHTML = `
      <div class="pdf">
        <div class="pdf-hero"><div class="pdf-ic">PDF</div>
          <p>${L('Translate a whole PDF — up to 1,000 pages — into another language. You get a new PDF back.', 'PDF တစ်အုပ်လုံး (စာမျက်နှာ ၁,၀၀၀ အထိ) ကို ဘာသာပြန်ပြီး PDF အသစ် ပြန်ရပါမယ်။', 'PDF khempeuh (a lai-mai 1,000 dong) let in, PDF thak na ngah ding hi.')}</p></div>
        <label class="btn gold wide pick"><input type="file" accept="application/pdf,.pdf" hidden><span>📄 ${L('Choose a PDF', 'PDF ရွေးပါ', 'PDF teel in')}</span></label>
        <div class="pdf-info muted"></div>
        <label class="field-label" for="pdfTo">${L('Translate into', 'ဘာသာပြန်မယ့် ဘာသာ', 'Kampau ah let ding')}</label>
        <select id="pdfTo">${TARGETS.map((t) => `<option ${t === def ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <button class="btn glass wide go" disabled>${L('Translate', 'ဘာသာပြန်မယ်', 'Let in')}</button>
        <div class="progress" hidden><div class="bar"><i></i></div><div class="ptext muted"></div></div>
        <div class="result"></div>
      </div>`;
    const input = $('input[type=file]', body), info = $('.pdf-info', body), go = $('.go', body), prog = $('.progress', body), barI = $('.bar i', body), ptext = $('.ptext', body), result = $('.result', body);
    input.onchange = async () => {
      const file = input.files[0]; if (!file) return;
      result.innerHTML = ''; go.disabled = true; pages = null;
      name = file.name.replace(/\.pdf$/i, '').slice(0, 60) || 'Document';
      info.textContent = L('Reading the PDF…', 'PDF ဖတ်နေတယ်…', 'PDF sim lai…');
      try {
        const pdfjs = await loadPdfJs();
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        if (doc.numPages > 1000) { info.textContent = L(`This PDF has ${doc.numPages} pages. The most is 1,000.`, `စာမျက်နှာ ${doc.numPages} ရှိပါတယ်။ အများဆုံး ၁,၀၀၀ ပါ။`, `A lai-mai ${doc.numPages} om hi. 1,000 bek thei hi.`); return; }
        const out = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const tc = await page.getTextContent();
          out.push(tc.items.map((it) => (it.str || '') + (it.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+\n/g, '\n').trim());
          if (i % 20 === 0) info.textContent = `${L('Reading', 'ဖတ်နေတယ်', 'Sim lai')} ${i}/${doc.numPages}…`;
        }
        const withText = out.filter((p) => p.length > 10).length;
        if (!withText) { info.textContent = L('This PDF has no text (it may be scanned pictures), so it cannot be translated here.', 'ဒီ PDF မှာ စာ မပါပါ (ပုံ scan ဖြစ်နိုင်)။', 'Hih PDF ah laimal om lo hi.'); return; }
        pages = out;
        const credits = Math.ceil(out.length / 2);
        info.innerHTML = `<b>${A.esc(file.name)}</b><br>${out.length} ${L('pages', 'မျက်နှာ', 'lai-mai')} · ≈ ${credits} credits`;
        go.disabled = false;
      } catch (e) { info.textContent = e?.message || A.tx('failed'); }
    };
    go.onclick = async () => {
      if (ctrl) { ctrl.abort(); return; }
      if (!pages) return;
      ctrl = new AbortController(); result.innerHTML = '';
      go.textContent = L('Stop', 'ရပ်မယ်', 'Tawp'); prog.hidden = false; barI.style.width = '2%'; ptext.textContent = L('Starting…', 'စတင်နေတယ်…', 'Kipan lai…');
      try {
        const r = await A.api('/pdf/translate', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream' }, body: JSON.stringify({ pages, to: $('#pdfTo', body).value, title: name }), signal: ctrl.signal });
        if (!r.ok || !r.body) { const e = await errorText(r); result.innerHTML = ''; result.append(Object.assign(document.createElement('div'), { className: 'err-box', textContent: e.message })); if (e.credits) A.openPlans(); }
        else await readSSE(r, (event, d) => {
          if (event === 'progress') {
            if (d.done === -1) { barI.style.width = '96%'; ptext.textContent = L('Making the PDF…', 'PDF ပြုလုပ်နေတယ်…', 'PDF bawl lai…'); }
            else if (d.total) { barI.style.width = Math.max(2, (d.done / d.total) * 94) + '%'; ptext.textContent = `${d.done} / ${d.total} ${L('pages', 'မျက်နှာ', 'lai-mai')}`; }
          } else if (event === 'file' && d.data) {
            const bytes = Uint8Array.from(atob(d.data), (ch) => ch.charCodeAt(0));
            if (url) URL.revokeObjectURL(url);
            url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
            result.innerHTML = `<a class="file" href="${url}" download="${A.esc(d.name)}" target="_blank" rel="noopener"><span class="ext">PDF</span><span><b>${A.esc(d.name)}</b><br><span class="muted" style="font-size:13px">${Math.max(1, Math.round(bytes.length / 1024))} KB · ${L('Tap to open or save', 'ဖွင့်ရန်/သိမ်းရန် နှိပ်ပါ', 'Hong ding/khol ding in nuai in')}</span></span></a>`;
          } else if (event === 'done') { barI.style.width = '100%'; ptext.textContent = d.failed ? `✓ ${L('Done', 'ပြီးပါပြီ', 'Zo hi')} · ${d.failed} ${L('pages not translated', 'မျက်နှာ မပြန်နိုင်', 'lai-mai let theih lo')}` : `✓ ${L('Done', 'ပြီးပါပြီ', 'Zo hi')}`; }
          else if (event === 'error') { result.append(Object.assign(document.createElement('div'), { className: 'err-box', textContent: d.message || A.tx('failed') })); }
        });
      } catch (e) {
        if (e?.name !== 'AbortError') result.append(Object.assign(document.createElement('div'), { className: 'err-box', textContent: A.tx('failed') }));
        else ptext.textContent = L('Stopped', 'ရပ်လိုက်ပြီ', 'Tawp zo');
      }
      ctrl = null; go.textContent = L('Translate', 'ဘာသာပြန်မယ်', 'Let in');
    };
    return () => { ctrl?.abort(); if (url) URL.revokeObjectURL(url); };
  });
}
