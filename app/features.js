// Zolai GPT web app — Live (voice + camera), Bible reader and PDF translation.
// Everything goes through the same signed-in /api/* calls as the Android app.
let A; // helpers from app.js: api, t, tx, lang(), toast, openPlans, el, esc, user(), ask(text)

import { icon3, iconText } from './icons3.js?v=133';
import { openCrossRefs } from './xrefs.js?v=133';
import { openTimeline } from './timeline.js?v=133';
import { openBibleMaps } from './biblemap.js?v=133';
import { openHarmony } from './harmony.js?v=133';
import { openPeople } from './people.js?v=133';
import { recordRead, streak, chaptersRead, openReadingPlans } from './bibleday.js?v=133';
import { byId as characterById, mountCharacter } from './characters.js?v=133';
import { petName, petPicture, petChoice } from './pet.js?v=133';
import { dress } from './toolkit.js?v=133';
import { openCard } from './card.js?v=133';
import { tapAt, verseWords, wordByWord } from './lens.js?v=133';
import { loadWords, withWords } from './words.js?v=133';
export function initFeatures(helpers) { A = helpers; }

const $ = (s, r = document) => r.querySelector(s);
const LANG_CODE = { en: 'en', my: 'my', zom: 'ctd' };
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;

// ---------- Full-screen view ----------
let onClose = null, nextTool = null;
/** The tool about to open (from the Tools page): its icon, family colour and what the pet does there. */
export function setNextTool(t) { nextTool = t; }
export function openView(title, render, cls = '') {
  const tool = nextTool || (document.getElementById('view').hidden || cls === 'plus-view' ? null : openView.tool); nextTool = null;
  closeView();
  const v = $('#view');
  v.className = 'view ' + cls; openView.tool = tool;
  if (tool) { v.dataset.tool = tool.id; v.dataset.act = tool.act; v.dataset.fam = tool.colour; v.style.setProperty('--c', `var(--w-${tool.colour})`); } else { delete v.dataset.tool; delete v.dataset.act; delete v.dataset.fam; v.style.removeProperty('--c'); }
  const mark = $('#viewMark'); if (mark) mark.innerHTML = tool ? tool.icon : '';
  const pet = $('#viewPet'); if (pet) { pet.hidden = !document.body.classList.contains('has-pet'); pet.querySelector('img').src = petPicture(petChoice(), (tool && tool.act) || 'face'); pet.classList.toggle('full', !!tool); }
  $('#viewTitle').textContent = title;
  const body = $('#viewBody'); body.innerHTML = ''; body.onclick = null; body.scrollTop = 0;
  const extra = $('#viewHeadExtra'); if (extra) extra.replaceChildren();
  v.hidden = false;
  onClose = render(body) || null;
  dress(body, tool);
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
// LIVE — talk with Zolai GPT; it can see through the camera
// =====================================================================
export function openLive() {
  openView('Live', (body) => {
    body.innerHTML = `
      <div class="live">
        <video class="live-cam" playsinline muted hidden></video>
        <div class="live-shade"></div>
        <div class="live-top"><button class="lt-btn x" aria-label="End"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><span class="live-mid"><span class="live-time" hidden>0:00</span></span><button class="lt-btn cc on" aria-label="Captions"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="currentColor" stroke="none"/><path d="M10 10.2a2.3 2.3 0 1 0 0 3.6M16.5 10.2a2.3 2.3 0 1 0 0 3.6" stroke="#fff"/></svg></button></div>
        <div class="orb-wrap"><button class="orb" aria-label="Talk"><canvas width="560" height="560"></canvas></button></div>
        <div class="live-card"><b></b><span class="live-state" aria-live="polite"></span></div>
        <div class="live-log"></div>
        <div class="live-bar">
          <button class="wavepill mic" aria-label="Mute"><span class="ticks">${'<i></i>'.repeat(15)}</span></button>
          <button class="hang end" aria-label="End"><svg viewBox="0 0 24 24"><path d="M3 14.5c4.8-4.6 13.2-4.6 18 0l-2.4 2.3-3.4-1.6v-2.6c-2.4-.8-4.1-.8-6.4 0v2.6l-3.4 1.6z" fill="currentColor" stroke="none"/></svg></button>
          <button class="dots more" aria-label="More"><svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg></button>
        </div>
        <div class="live-menu" hidden>
          <button class="cam"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span>Camera</span></button>
          <button class="screen"${navigator.mediaDevices?.getDisplayMedia ? '' : ' hidden'}><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg><span>Share screen</span></button>
          <button class="flip" hidden><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5"/></svg><span>Flip camera</span></button>
        </div>
      </div>`;
    const live = new Live(body);
    live.begin(); // opened by a tap, so the microphone and sound may start at once (as in the app)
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
    root.querySelector('.x').onclick = () => A.closeView();
    const menu = root.querySelector('.live-menu');
    root.querySelector('.more').onclick = () => { menu.hidden = !menu.hidden; };
    root.querySelector('.cc').onclick = (e) => { const on = e.currentTarget.classList.toggle('on'); this.ui.log.hidden = !on; };
    this.ticks = [...root.querySelectorAll('.ticks i')];
    this.ui.mic.onclick = () => { this.paused = !this.paused; this.ui.mic.classList.toggle('off', this.paused); if (!this.paused && this.state === 'idle') this.listen(); this.setState(this.paused ? 'paused' : this.state); };
    this.ui.cam.onclick = () => { menu.hidden = true; this.toggleCamera(); };
    const scr = root.querySelector('.screen');
    if (scr) scr.onclick = () => { menu.hidden = true; this.toggleScreen(scr); };
    this.ui.flip.onclick = () => { this.facing = this.facing === 'user' ? 'environment' : 'user'; this.startCamera(); };
    let who = ''; try { who = JSON.parse(localStorage.getItem('zgapp-character')) || ''; } catch { /* the pet */ }
    root.querySelector('.live-card b').textContent = who === 'photo' || who === 'orb' ? 'Zolai GPT' : petName(who || (petChoice() === 'off' ? 'koko' : petChoice()));
    this.setState('start');
    this.level = 0; this.drawOrb();
  }
  // The companion orb from the Android app: a glowing ball with a face that shows its mood.
  drawOrb() {
    const cv = this.root.querySelector('.orb canvas'); if (!cv) return;
    const g = cv.getContext('2d'); const W = cv.width, c = W / 2;
    const MOOD = { start: '#F6C443', listening: '#6FC7F5', hearing: '#6FC7F5', thinking: '#C6A6EE', speaking: '#F6C443', paused: '#63C48C', idle: '#6FC7F5', sad: '#5FA8E0' };
    const t0 = performance.now();
    let choice = petChoice() === 'off' ? 'koko' : petChoice(); try { choice = JSON.parse(localStorage.getItem('zgapp-character')) || choice; } catch {}
    const character = characterById(choice);
    let photo = null;
    if (choice === 'photo') { try { const src = JSON.parse(localStorage.getItem('zgapp-char-photo')); if (src) { photo = new Image(); photo.src = src; } } catch {} }
    const frame = () => {
      if (!this.root.isConnected || this.stopped) return;
      const clock = (performance.now() - t0) / 1000;
      const mood = this.sad ? 'sad' : this.state === 'listening' && this.camOn ? 'curious' : this.paused ? 'paused' : this.state;
      const col = mood === 'curious' ? '#39A9C9' : MOOD[mood] || '#6FC7F5';
      const talk = this.state === 'speaking' ? 0.35 + 0.35 * Math.abs(Math.sin(clock * 9)) : this.state === 'hearing' ? this.level : 0;
      const r = W * 0.3 * (1 + 0.04 * Math.sin(clock * 2) + talk * 0.08);
      if (this.ticks) this.ticks.forEach((t, i) => { const v = this.paused ? 0 : this.state === 'speaking' ? talk : this.level; t.style.height = (5 + 15 * v * Math.abs(Math.sin(clock * 7 + i * 0.9))) + 'px'; });
      // Your companion from the character tab: a Zolai GPT character or your photo (else the classic orb).
      if (character || photo) {
        const expr = { start: 'idle', listening: 'listen', hearing: 'listen', thinking: 'think', speaking: 'talk', paused: 'sleepy', sad: 'sad', curious: 'listen' }[mood] || 'idle';
        if (character) {
          // The live 3D pet: listens, thinks and moves its mouth with the voice.
          if (!this.pet3d) this.pet3d = mountCharacter(cv, character, { animate: true, expr: 'happy' });
          this.pet3d.set(expr, talk);
          if (!this.root.isConnected || this.stopped) this.pet3d.stop();
        }
        else {
          g.clearRect(0, 0, W, W);
          const pr = W * 0.34 * (1 + 0.02 * Math.sin(clock * 1.6) + talk * 0.06);
          let ring = g.createRadialGradient(c, c, pr * 0.9, c, c, pr * 1.35); ring.addColorStop(0, col + 'aa'); ring.addColorStop(1, col + '00');
          g.fillStyle = ring; g.beginPath(); g.arc(c, c, pr * 1.35, 0, 7); g.fill();
          if (photo.complete && photo.naturalWidth) { g.save(); g.beginPath(); g.arc(c, c, pr, 0, 7); g.clip(); g.drawImage(photo, c - pr, c - pr, pr * 2, pr * 2); g.restore(); }
        }
        requestAnimationFrame(frame); return;
      }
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
      start: L('Tap your friend to start talking', 'စကားပြောဖို့ Pet ကို နှိပ်ပါ', 'Houlim ding in nuai in'),
      listening: L('Listening…', 'နားထောင်နေတယ်…', 'Ngai lai…'), hearing: L('Listening…', 'နားထောင်နေတယ်…', 'Ngai lai…'),
      thinking: L('Thinking…', 'စဉ်းစားနေတယ်…', 'Ngaihsun lai…'), speaking: L('Speaking — just talk to interrupt', 'ပြောနေတယ် — ကြားဖြတ်ပြောလို့ရ', 'Gen lai — gen in a tawp ding'),
      paused: L('Paused', 'ခဏရပ်ထား', 'Tawp kawm'), idle: '',
    }[s] ?? '';
    this.ui.state.innerHTML = label && iconText(`${{ listening: '👂', hearing: '👂', thinking: '💭', speaking: '💬', paused: '⏸️', start: '😊' }[s] || ''} ${label}`);
    this.ui.orb.dataset.state = s;
  }
  line(who, text) {
    const d = document.createElement('div'); d.className = 'll ' + who; d.textContent = text;
    this.ui.log.append(d); while (this.ui.log.children.length > 2) this.ui.log.firstChild.remove();
    return d;
  }
  async tapOrb() {
    if (this.state === 'start') { await this.begin(); return; }
    if (this.state === 'speaking') { this.interrupt(); this.listen(); return; }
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
    this.startClock();
    this.greet();
  }
  // Call timer: how long this call has run (Live is metered per minute on the server).
  startClock() {
    this.t0 = Date.now(); const el = $('.live-time', this.root); if (!el) return; el.hidden = false;
    const tick = () => { const s = Math.floor((Date.now() - this.t0) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    tick(); this.clock = setInterval(tick, 1000);
  }
  // A soft two-note chime when the user's turn ends, so they know they were heard before the answer comes.
  chime() {
    const c = this.ctx; if (!c || this.quiet) return;
    try {
      const t = c.currentTime;
      for (const [f, at] of [[660, 0], [880, 0.09]]) {
        const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(0.06, t + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.16);
        o.connect(g); g.connect(c.destination); o.start(t + at); o.stop(t + at + 0.18);
      }
    } catch {}
  }
  greet() {
    const hi = L('Hi! How can I help?', 'မင်္ဂလာပါ! ဘာကူညီပေးရမလဲ?', 'Na dam maw? Bang ka huh thei ding hiam?');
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
    if (this.paused) return;
    // Barge-in: if the user starts talking while the AI speaks, stop and listen. The bar is higher than
    // normal speech so the AI's own voice (already reduced by echo cancellation) does not trigger it.
    if (this.state === 'speaking') {
      this.lead = (this.lead || []).concat([new Float32Array(data)]).slice(-6);
      if (rms > Math.max(0.06, this.floor * 8)) this.barge = (this.barge || 0) + ms; else this.barge = Math.max(0, (this.barge || 0) - ms / 2);
      if (this.barge > 380) {
        const lead = this.lead; this.barge = 0; this.lead = [];
        this.interrupt(); this.listen();
        this.chunks = lead; this.heard = true; this.speechMs = 380; this.setState('hearing');
      }
      return;
    }
    this.barge = 0;
    if (this.state !== 'listening' && this.state !== 'hearing') return;
    const loud = rms > Math.max(0.018, this.floor * 3);
    if (!this.heard) this.floor = this.floor * 0.95 + rms * 0.05;
    this.chunks.push(new Float32Array(data));
    if (loud) { this.speechMs += ms; this.silenceMs = 0; if (this.speechMs > 200 && !this.heard) { this.heard = true; this.setState('hearing'); } }
    else if (this.heard) this.silenceMs += ms;
    else if (this.chunks.length > 8) this.chunks.shift(); // keep a little lead-in only
    const total = this.chunks.length * ms;
    // Short replies ("yes", "go on") end sooner; long thoughts get a little more room to pause.
    const wait = this.speechMs < 1200 ? 800 : this.speechMs > 6000 ? 1400 : 1100;
    if ((this.heard && this.silenceMs > wait) || total > 20000) {
      const pcm = this.chunks; this.chunks = [];
      if (this.heard && this.speechMs > 350) this.turn(pcm); else this.listen();
    }
  }
  async turn(pcm) {
    this.setState('thinking'); this.chime();
    const wav = encodeWav(pcm, this.rate, 16000);
    const form = new FormData();
    form.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
    form.append('language', LANG_CODE[A.lang()] || (['es', 'fr', 'de', 'ja', 'pt', 'hi'].includes(A.lang()) ? A.lang() : 'en'));
    let text = '';
    try {
      const r = await A.api('/transcribe', { method: 'POST', body: form });
      if (!r.ok) { const e = await errorText(r); this.fail(e); return; }
      text = ((await r.json()).text || '').trim();
    } catch { this.fail({ message: A.tx('failed') }); return; }
    if (!text) { this.listen(); return; }
    this.line('you', text);
    const msg = { role: 'user', text };
    // Screen share wins over the camera: the AI sees what is on the user's screen.
    const shot = this.screenOn ? this.frame(this.screenVideo) : null;
    const frame = shot || (this.camOn ? this.frame() : null);
    if (frame) msg.images = [{ mimeType: 'image/jpeg', data: frame }];
    if (shot) msg.screen = true;
    // Older photos are dropped: only the newest camera frame goes with the question.
    const history = this.history.slice(-12).map(({ role, text }) => ({ role, text }));
    history.push(msg);
    const aiLine = this.line('ai', '');
    let answer = '', ended = false; const gen = this.gen = (this.gen || 0) + 1;
    const say = (t) => { if (gen === this.gen && !this.stopped) this.enqueue(t); };
    this.queue = []; this.speakAll([], null);
    try {
      const r = await A.api('/live', {
        method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
        body: JSON.stringify({ messages: history, context: { language: A.aiLang?.() || { en: 'English', my: 'Burmese', zom: 'Zomi (Tedim)' }[A.lang()] || 'English', userName: A.user()?.displayName || undefined, localTime: new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }) } }),
      });
      if (!r.ok || !r.body) { aiLine.remove(); this.fail(await errorText(r)); return; }
      await readSSE(r, (event, d) => {
        if (event === 'sentence' && d.t) { answer += (answer ? ' ' : '') + d.t; aiLine.textContent = answer; say(d.t); }
        else if (event === 'done') { ended = true; if (d.text && !answer) { answer = d.text; aiLine.textContent = answer; say(answer); } }
        else if (event === 'error') { aiLine.textContent = d.message || A.tx('failed'); }
      });
    } catch { aiLine.textContent = A.tx('failed'); }
    this.history.push({ role: 'user', text }, { role: 'model', text: answer });
    if (gen !== this.gen || this.stopped) return; // interrupted: the user is already talking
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
    const voice = A.voice?.() || '';
    // Short phrases (the greeting, "Sure!", ...) are kept on the device, so they play at once and cost nothing.
    const key = text.length <= 80 && self.caches ? new Request(`/__live-tts/${encodeURIComponent(voice)}/${encodeURIComponent(text)}`) : null;
    let box = null;
    try {
      if (key) { box = await caches.open('zg-live-tts'); const hit = await box.match(key); if (hit) return await this.ctx.decodeAudioData(await hit.arrayBuffer()); }
    } catch { box = null; }
    try {
      const r = await A.api('/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice }) });
      if (!r.ok) return null;
      const bytes = await r.arrayBuffer();
      if (box) box.put(key, new Response(bytes.slice(0), { headers: { 'content-type': r.headers.get('content-type') || 'audio/wav' } })).catch(() => {});
      return await this.ctx.decodeAudioData(bytes);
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
    this.playing = job; // busy while the audio is still coming, so a second sentence waits its turn
    const buffer = await job.audio;
    if (this.playing !== job) return; // interrupted meanwhile
    if (!buffer || !this.ctx) { this.playNext(); return; }
    const src = this.ctx.createBufferSource(); src.buffer = buffer; src.connect(this.ctx.destination);
    this.playing = src;
    src.onended = () => { if (this.playing === src) this.playNext(); };
    src.start();
  }
  // An interruption also drops the rest of the answer still streaming in.
  interrupt() { this.gen = (this.gen || 0) + 1; this.stopAudio(); }
  stopAudio() { const p = this.playing; this.playing = null; this.queue = []; this.after = null; try { p?.stop?.(); } catch {} }
  // ---- camera ----
  async toggleCamera() { if (this.camOn) this.stopCamera(); else await this.startCamera(); }
  async startCamera() {
    this.stopCamera(true);
    try {
      this.cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: this.facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
      const v = this.ui.video; v.srcObject = this.cam; v.hidden = false; await v.play().catch(() => {});
      v.classList.toggle('mirror', this.facing === 'user');
      this.camOn = true; this.ui.cam.classList.add('on'); this.ui.flip.hidden = false; this.root.querySelector('.live').classList.add('with-cam');
    } catch { A.toast(L('Allow the camera to let Zolai GPT see.', 'ကင်မရာ ခွင့်ပြုပါ။', 'Camera phal in.')); }
  }
  stopCamera(keepUi) {
    this.cam?.getTracks().forEach((t) => t.stop()); this.cam = null;
    if (keepUi) return;
    this.camOn = false; this.ui.video.hidden = true; this.ui.cam.classList.remove('on'); this.ui.flip.hidden = true; this.root.querySelector('.live')?.classList.remove('with-cam');
  }
  // Share screen (desktop browsers and Android Chrome; iPhone Safari cannot share the screen).
  async toggleScreen(btn) {
    if (this.screenOn) { this.stopScreen(btn); return; }
    try {
      this.screen = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 1600 } }, audio: false });
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = this.screen; await v.play().catch(() => {});
      this.screenVideo = v; this.screenOn = true; btn.classList.add('on');
      this.screen.getVideoTracks()[0]?.addEventListener('ended', () => this.stopScreen(btn));
      A.toast(L('Sharing your screen — ask about anything on it.', 'Screen မျှဝေနေပါတယ် — ပေါ်နေတာကို မေးပါ။', 'Screen hawm lai hi — a tung ah dong in.'));
    } catch { /* the user chose not to share */ }
  }
  stopScreen(btn) {
    this.screen?.getTracks().forEach((t) => t.stop()); this.screen = null; this.screenVideo = null; this.screenOn = false;
    btn?.classList.remove('on');
  }
  frame(video) {
    const v = video || this.ui.video; if (!v || !v.videoWidth) return null;
    const k = Math.min(1, (video ? 1280 : 896) / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8).split(',')[1];
  }
  stop() {
    if (this.stopped) return;
    this.stopped = true; this.pet3d?.stop(); this.pet3d = null; this.stopAudio(); this.stopCamera(); this.stopScreen(); clearInterval(this.clock);
    if (this.t0 && this.history.length) A.saveLive?.(this.history, Math.round((Date.now() - this.t0) / 1000));
    this.mic?.getTracks().forEach((t) => t.stop());
    try { this.proc?.disconnect(); } catch {}
    this.ctx?.close().catch(() => {}); this.ctx = null;
  }
}

export function encodeWav(chunks, inRate, outRate) {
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
// BIBLE — Tedim (TB77, TDB), Myanmar Judson (BJB), KJV, plus downloadable open texts
// =====================================================================
const VERSIONS = ['TB77', 'TDB', 'BJB', 'KJV'];
// The names the Judson Bible itself uses, for a share card with its text (the same list as Android's getMyanmarBookName).
export const BJB_BOOKS = Object.fromEntries('GEN ကမ္ဘာဦး|EXO ထွက်မြောက်ရာ|LEV ဝတ်ပြုရာ|NUM တောလည်ရာ|DEU တရားဟောရာ|JOS ယောရှု|JDG တရားသူကြီး|RUT ရုသ|1SA ၁ ဓမ္မရာဇဝင်|2SA ၂ ဓမ္မရာဇဝင်|1KI ၃ ဓမ္မရာဇဝင်|2KI ၄ ဓမ္မရာဇဝင်|1CH ၁ ရာဇဝင်ချုပ်|2CH ၂ ရာဇဝင်ချုပ်|EZR ဧဇရ|NEH နေဟမိ|EST ဧသတာ|JOB ယောဘ|PSA ဆာလံ|PRO သုတ္တံ|ECC ဒေသနာ|SNG ရှောလမုန်သီချင်း|ISA ဟေရှာယ|JER ယေရမိ|LAM ယေရမိမြည်တမ်းစကား|EZK ယေဇကျေလ|DAN ဒံယေလ|HOS ဟောရှေ|JOL ယောလ|AMO အာမုတ်|OBA ဩဗဒိ|JON ယောန|MIC မိက္ခာ|NAM နာဟုံ|HAB ဟဗက္ကုတ်|ZEP ဇေဖနိ|HAG ဟဂ္ဂဲ|ZEC ဇာခရိ|MAL မာလခိ|MAT ရှင်မဿဲ|MRK ရှင်မာကု|LUK ရှင်လုကာ|JHN ရှင်ယောဟန်|ACT တမန်တော်|ROM ရောမ|1CO ၁ ကောရိန္သု|2CO ၂ ကောရိန္သု|GAL ဂလာတိ|EPH ဧဖက်|PHP ဖိလိပ္ပိ|COL ကောလောသဲ|1TH ၁ သက်သာလောနိတ်|2TH ၂ သက်သာလောနိတ်|1TI ၁ တိမောသေ|2TI ၂ တိမောသေ|TIT တိတု|PHM ဖိလေမုန်|HEB ဟေဗြဲ|JAS ရှင်ယာကုပ်|1PE ၁ ရှင်ပေတရု|2PE ၂ ရှင်ပေတရု|1JN ၁ ရှင်ယောဟန်|2JN ၂ ရှင်ယောဟန်|3JN ၃ ရှင်ယောဟန်|JUD ရှင်ယုဒ|REV ဗျာဒိတ်'.split('|').map((x) => [x.slice(0, 3), x.slice(4)]));
let bookList = null, versionInfo = {};
const bibleCache = new Map();
/** The list of books, or a chapter ("TB77/JHN/3"). What was read once stays on this device, so it opens without internet too. */
async function bibleGet(path) {
  let box, r;
  try { box = await caches.open('zg-offline-bible'); } catch { /* a private window */ }
  const at = `/app/kept/bible/${path}`, kept = async () => { try { return await (await box.match(at)).json(); } catch { return null; } };
  try { r = await A.api(`/bible/${path}`); } catch (e) { const copy = await kept(); if (copy) return copy; throw e; }
  if (!r.ok) { const copy = r.status >= 500 && await kept(); if (copy) return copy; throw await errorText(r); }
  const j = await r.json();
  box?.put(at, new Response(JSON.stringify(j))).catch(() => { /* no room left */ });
  return j;
}
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const ICON = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;

// Bibles people can download and read offline, the same open texts as the Android app
// (scrollmapper/bible_databases). The whole file is kept in the browser's Cache Storage.
const DL_BASE = 'https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/';
const DL_CACHE = 'zg-bibles-v1';
const DOWNLOADS = [
  { id: 'WLC', abbr: 'WLC', name: 'Westminster Leningrad Codex', language: 'Hebrew · Old Testament', file: 'WLC.json', copy: 'Westminster Leningrad Codex · Public domain', mb: 9, lang: 'he', rtl: true, only: 'ot' },
  { id: 'SRGNT', abbr: 'SR GNT', name: 'Statistical Restoration Greek New Testament', language: 'Greek · New Testament', file: 'StatResGNT.json', copy: 'SR GNT, Alan Bunning, Center for New Testament Restoration · CC BY 4.0', mb: 7, lang: 'grc', only: 'nt' },
  { id: 'VULG', abbr: 'Vulgata', name: 'Clementine Vulgate', language: 'Latin', file: 'VulgClementine.json', copy: 'Vulgata Clementina · Public domain', mb: 9, lang: 'la' },
  { id: 'BSB', abbr: 'BSB', name: 'Berean Standard Bible', language: 'English', file: 'BSB.json', copy: 'Berean Standard Bible · Public domain (CC0)', mb: 8, lang: 'en' },
  { id: 'ASV', abbr: 'ASV', name: 'American Standard Version (1901)', language: 'English', file: 'ASV.json', copy: 'American Standard Version 1901 · Public domain', mb: 8, lang: 'en' },
];
const dlById = (id) => DOWNLOADS.find((d) => d.id === id);
const dlParsed = new Map(); // id -> { CODE: [[verse text, ...] per chapter] }
const dlBusy = new Map();   // id -> progress 0..1 while downloading
async function dlStore() { try { return await caches.open(DL_CACHE); } catch { return null; } }
async function dlHas(d) { if (dlParsed.has(d.id)) return true; const c = await dlStore(); return !!(c && await c.match(DL_BASE + d.file)); }
/** "I Samuel" → "1samuel", "Revelation of John" → "revelation" (as in the Android app). */
function bookKey(name) {
  const n = String(name).trim().replace(/^III\s+/, '3').replace(/^II\s+/, '2').replace(/^I\s+/, '1');
  const k = n.toLowerCase().replace(/[^a-z0-9]/g, '');
  return { revelationofjohn: 'revelation', revelations: 'revelation', songofsongs: 'songofsolomon', psalm: 'psalms' }[k] || k;
}
// The 66 books by their names in these files ("I Samuel", "Revelation of John").
const CANON = 'GEN genesis EXO exodus LEV leviticus NUM numbers DEU deuteronomy JOS joshua JDG judges RUT ruth 1SA 1samuel 2SA 2samuel 1KI 1kings 2KI 2kings 1CH 1chronicles 2CH 2chronicles EZR ezra NEH nehemiah EST esther JOB job PSA psalms PRO proverbs ECC ecclesiastes SNG songofsolomon ISA isaiah JER jeremiah LAM lamentations EZK ezekiel DAN daniel HOS hosea JOL joel AMO amos OBA obadiah JON jonah MIC micah NAM nahum HAB habakkuk ZEP zephaniah HAG haggai ZEC zechariah MAL malachi MAT matthew MRK mark LUK luke JHN john ACT acts ROM romans 1CO 1corinthians 2CO 2corinthians GAL galatians EPH ephesians PHP philippians COL colossians 1TH 1thessalonians 2TH 2thessalonians 1TI 1timothy 2TI 2timothy TIT titus PHM philemon HEB hebrews JAS james 1PE 1peter 2PE 2peter 1JN 1john 2JN 2john 3JN 3john JUD jude REV revelation'.split(' ');
function dlParse(d, json, books) {
  const byName = new Map();
  for (let i = 0; i < CANON.length; i += 2) byName.set(CANON[i + 1], CANON[i]);
  for (const b of books || []) if (!byName.has(bookKey(b.en))) byName.set(bookKey(b.en), b.code);
  const out = {};
  for (const b of json.books || []) {
    const code = byName.get(bookKey(b.name)); if (!code) continue;
    const chs = [];
    for (const c of b.chapters || []) { const vs = []; for (const v of c.verses || []) vs[v.verse - 1] = String(v.text || '').replace(/\s+/g, ' ').trim(); chs[c.chapter - 1] = vs; }
    out[code] = chs;
  }
  dlParsed.set(d.id, out); return out;
}
async function dlRead(d, books) {
  if (dlParsed.has(d.id)) return dlParsed.get(d.id);
  const c = await dlStore(); const r = c && await c.match(DL_BASE + d.file);
  if (!r) return null;
  return dlParse(d, await r.json(), books);
}
async function dlFetch(d, books, onProgress) {
  const r = await fetch(DL_BASE + d.file, { cache: 'no-store' });
  if (!r.ok) throw new Error(`Download failed (HTTP ${r.status}).`);
  const total = Number(r.headers.get('content-length')) || d.mb * 1e6;
  const parts = []; let got = 0;
  if (r.body?.getReader) {
    const rd = r.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(0.99, got / total)); }
  } else parts.push(new Uint8Array(await r.arrayBuffer()));
  const blob = new Blob(parts, { type: 'application/json' });
  const json = JSON.parse(await blob.text());
  if (!json.books?.length) throw new Error('No verses in ' + d.abbr + '.');
  const c = await dlStore();
  if (c) await c.put(DL_BASE + d.file, new Response(blob, { headers: { 'content-type': 'application/json' } }));
  dlParse(d, json, books); onProgress(1);
}
async function dlDelete(d) { dlParsed.delete(d.id); const c = await dlStore(); if (c) await c.delete(DL_BASE + d.file); }

// The Tedim Bible reader (BiblePages / TedimBibleScreen in the app).
export function openBible() {
  openView('Tedim Bible', (body) => {
    let pos = store.get('zgapp-bible2', { v: 'TB77', b: 'JHN', c: 1 });
    let prefs = store.get('zgapp-bible-prefs', { font: 'sans', size: 19, space: 'normal', theme: 'normal', layout: 'book' });
    let picked = null, listening = false, audio = null, selClearedAt = 0;
    body.innerHTML = `
      <div class="reader">
        <header class="rd-top">
          <button class="icon-btn back" aria-label="Back">${ICON('<path d="M19 12H5M11 6l-6 6 6 6"/>')}</button>
          <button class="icon-btn prev" aria-label="Previous chapter">${ICON('<path d="M14 6l-6 6 6 6"/>')}</button>
          <button class="rd-title"></button>
          <button class="icon-btn next" aria-label="Next chapter">${ICON('<path d="M10 6l6 6-6 6"/>')}</button>
          <button class="icon-btn search" aria-label="Search">${ICON('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>')}</button>
          <button class="icon-btn more" aria-label="More">${ICON('<circle cx="6" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.5" fill="currentColor" stroke="none"/>')}</button>
          <button class="ver-pill">${ICON('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>')}<span></span></button>
        </header>
        <div class="rd-menu" hidden>
          <button data-m="marks">${ICON('<path d="M7 4h10v16l-5-3.5L7 20z"/>')}<span>${L('Bookmarks', 'မှတ်ထားတာများ', 'Kikhol munte te')}</span></button>
          <button data-m="versions">${ICON('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>')}<span>${L('Versions', 'ဗားရှင်းများ', 'Version te')}</span></button>
          <button data-m="plans">${ICON('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M8 14l2 2 4-4"/>')}<span>${L('Reading plans', 'ဖတ်ရှုမှု အစီအစဉ်', 'Simna ding')}</span></button>
          <button data-m="maps">${ICON('<path d="M9 4l-5 2v14l5-2 6 2 5-2V4l-5 2z"/><path d="M9 4v14M15 6v14"/>')}<span>${L('Bible maps', 'ကျမ်းစာ မြေပုံ', 'Lai Siangtho map')}</span></button>
          <button data-m="timeline">${ICON('<path d="M4 12h16M7 8v8M12 6v12M17 9v6"/>')}<span>${L('Timeline B.C.–A.D.', 'အချိန်ဇယား BC–AD', 'Hunbawl BC–AD')}</span></button>
          <button data-m="harmony">${ICON('<path d="M4 5h4v14H4zM10 5h4v14h-4zM16 5h4v14h-4z"/>')}<span>${L('Gospel harmony', 'ခရစ်ဝင် နှိုင်းယှဉ်', 'Lungdam thu kizui')}</span></button>
          <button data-m="people">${ICON('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 19c0-3 3-5 6-5s6 2 6 5M15 14c3 0 6 1.5 6 4.5"/>')}<span>${L('Bible people', 'ကျမ်းစာ လူပုဂ္ဂိုလ်များ', 'Lai Siangtho mite')}</span></button>
          <button data-m="news">${ICON('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 10h17M9 10v9"/>')}<span>${L('Bible news', 'ကျမ်းစာ သတင်း', 'Lai Siangtho thu')}</span></button>
        </div>
        <div class="rd-scroll"><div class="rd-page"><div class="rd-label"></div><div class="rd-num serif"></div><div class="verses"></div><div class="rd-copy"></div></div></div>
        <div class="rd-pageno"></div>
        <div class="rd-bar">
          <span class="rd-time">${ICON('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>')}<span></span></span>
          <span class="rd-seg"><button class="on" data-x="read">${L('Read', 'ဖတ်', 'Sim')}</button><button data-x="listen">${L('Listen', 'နား', 'Ngai')}</button></span>
          <button class="rd-round theme" aria-label="Theme">${ICON('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>')}</button>
          <button class="rd-round tt" aria-label="Text">${ICON('<path d="M3 6h10M8 6v13M13 11h8M17 11v8" stroke-width="2.4"/>')}</button>
        </div>
        <div class="verse-bar" hidden><button class="btn dark studyv"></button><button class="btn glass askv"></button><button class="btn glass copyv"></button><button class="btn glass markv"></button></div>
      </div>`;
    const R = $('.reader', body), sc = $('.rd-scroll', body), verses = $('.verses', body), bar = $('.verse-bar', body), menu = $('.rd-menu', body);
    $('.back', body).onclick = () => A.closeView();
    $('.prev', body).onclick = () => move(-1); $('.next', body).onclick = () => move(1);
    $('.rd-title', body).onclick = pickBook;
    $('.ver-pill', body).onclick = versionsPage;
    $('.more', body).onclick = () => {
      menu.hidden = !menu.hidden;
      let st = menu.querySelector('.rd-streak'); if (!st) { st = document.createElement('div'); st.className = 'rd-streak'; menu.prepend(st); }
      const n = streak();
      st.innerHTML = iconText(`🔥 ${L(`${n}-day streak`, `${n} ရက် ဆက်တိုက်`, `ni ${n} kizom`)} · ${L(`${chaptersRead()} chapters read`, `အခန်း ${chaptersRead()} ဖတ်ပြီး`, `cang ${chaptersRead()} sim zo`)}`);
    };
    menu.onclick = (e) => { const m = e.target.closest('button')?.dataset.m; menu.hidden = true; if (m === 'marks') marks(); if (m === 'versions') versionsPage(); if (m === 'news') A.openDiscover(true); if (m === 'plans') openReadingPlans(A, (b, c) => { pos = { ...pos, b, c }; load(); }); if (m === 'timeline') openTimeline(A, (b, c) => { pos = { ...pos, b, c }; load(); }); if (m === 'maps') openBibleMaps(A, (b, c) => { pos = { ...pos, b, c }; load(); }); if (m === 'harmony') openHarmony(A, (b, c) => { pos = { ...pos, b, c }; load(); }); if (m === 'people') openPeople(A, (b, c) => { pos = { ...pos, b, c }; load(); }); };
    $('.search', body).onclick = search;
    $('.theme', body).onclick = () => { prefs.theme = { normal: 'sepia', sepia: 'night', night: 'normal' }[prefs.theme]; apply(); };
    $('.tt', body).onclick = settings;
    body.querySelectorAll('.rd-seg button').forEach((b) => { b.onclick = () => { body.querySelectorAll('.rd-seg button').forEach((x) => x.classList.toggle('on', x === b)); if (b.dataset.x === 'listen') listen(); else stopListen(); }; });
    $('.studyv', body).innerHTML = iconText('📖 ' + L('Study', 'လေ့လာ', 'Sin'));
    $('.askv', body).innerHTML = iconText('✨ ' + L('Ask', 'မေးမယ်', 'Dong'));
    $('.copyv', body).textContent = L('Copy', 'Copy', 'Copy');
    $('.markv', body).textContent = L('Save', 'မှတ်မယ်', 'Khol');
    const name = (code) => { const b = bookList?.find((x) => x.code === code); return b ? (pos.v === 'TB77' || pos.v === 'TDB' ? b.zo : b.en) : code; };
    const ref = (i) => `${name(pos.b)} ${pos.c}:${i + 1}`;
    // A card is read by others: its reference is in the language of the verse, with Burmese numbers in Burmese.
    const cardRef = (i) => (pos.v === 'BJB' && BJB_BOOKS[pos.b] ? `${BJB_BOOKS[pos.b]} ${pos.c}:${i + 1}`.replace(/\d/g, (d) => String.fromCharCode(0x1040 + +d)) : ref(i));
    const vtext = (i) => verses.querySelector(`[data-n="${i}"] .vt`)?.textContent || '';
    $('.askv', body).onclick = () => { const t = vtext(picked); A.closeView(); A.ask(L(`Explain ${ref(picked)}: "${t}"`, `${ref(picked)} ကို ရှင်းပြပါ: "${t}"`, `${ref(picked)} hilhcian in: "${t}"`)); };
    $('.studyv', body).onclick = () => A.study?.(dlById(pos.v) ? 'KJV' : pos.v, pos.b, pos.c, picked + 1, `${ref(picked)} (${pos.v})`);
    $('.copyv', body).onclick = async () => { try { await navigator.clipboard.writeText(`${vtext(picked)} — ${ref(picked)} (${dlById(pos.v)?.abbr || pos.v})`); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } catch {} };
    $('.markv', body).onclick = () => { const m = store.get('zgapp-marks', []); m.unshift({ v: pos.v, b: pos.b, c: pos.c, n: picked, t: vtext(picked).slice(0, 140), r: ref(picked) }); store.set('zgapp-marks', m.slice(0, 200)); A.toast(L('Saved', 'မှတ်ပြီးပါပြီ', 'Kikhol zo')); };

    // A verse's actions, the same sheet as the Android app: highlight, save, note, copy, share, compare, study, explain.
    const HL = ['#FDE047', '#86EFAC', '#93C5FD', '#F9A8D4', '#C4B5FD', '#FDBA74'];
    function hlKey(i) { return `${pos.v}|${pos.b}|${pos.c}|${i}`; }
    /** [tap]: the text that was tapped, its language and where in it: { text, lang, at } */
    function verseSheet(i, tap) {
      const t = vtext(i), r = ref(i), ver = dlById(pos.v)?.abbr || pos.v;
      const all = store.get('zgapp-hl', {}), cur = all[hlKey(i)];
      const w = document.createElement('div'); w.className = 'vsheet';
      w.innerHTML = `<div class="vs-ref">${A.esc(r)}</div>
        <div class="vs-colors">${HL.map((c) => `<button data-c="${c}" style="background:${c}" class="${c === cur ? 'on' : ''}" aria-label="Highlight"></button>`).join('')}${cur ? `<button data-c="" class="vs-clear" aria-label="Remove highlight">${ICON('<path d="M6 6l12 12M18 6L6 18"/>')}</button>` : ''}</div>
        <div class="vs-tiles"></div>`;
      // The words of the verse with their meaning, from the dictionary on this device (Tedim, English and Burmese versions).
      const said = tap || { text: t, lang: verses.lang, at: -1 };
      if (/^(ctd|en|my)$/.test(said.lang)) w.querySelector('.vs-ref').after(verseWords(said, { label: r, run: (at) => verseSheet(i, { ...said, at }) }));
      const tiles = [
        ['save', '<path d="M7 4h10v16l-5-3.5L7 20z"/>', L('Save', 'မှတ်မယ်', 'Khol')],
        ['note', '<path d="M4 7h12M4 12h12M4 17h7M15 17l5-5-2-2-5 5v2z"/>', L('Note', 'မှတ်စု', 'Note')],
        ['copy', '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M5 16V5a1 1 0 0 1 1-1h9"/>', L('Copy', 'Copy', 'Copy')],
        ['card', '<rect x="4.5" y="3.5" width="15" height="17" rx="3"/><path d="M8.5 8h7M8.5 11.5h4"/><circle cx="14.5" cy="15.5" r="2"/>', L('Card', 'ပုံကတ်', 'Lim')],
        ['share', '<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M8.3 10.8l6.4-3.6M8.3 13.2l6.4 3.6"/>', L('Share', 'မျှဝေမယ်', 'Share')],
        ['compare', '<path d="M7 4v16M7 4l-3 3M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3"/>', L('Compare', 'နှိုင်းယှဉ်', 'Teh')],
        ['study', '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.5V16c2.5 2 7.5 2 10 0v-4.5"/>', L('Study', 'လေ့လာ', 'Sin')],
        ['xrefs', '<circle cx="12" cy="12" r="2.5"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="M10 10.7L6.6 7.3M14 10.7l3.4-3.4M10 13.3l-3.4 3.4M14 13.3l3.4 3.4"/>', L('Cross-refs', 'ဆက်စပ်', 'Kizom')],
        ['explain', '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>', L('Explain', 'ရှင်းပြ', 'Hilhcian')],
      ];
      const box = w.querySelector('.vs-tiles');
      for (const [k, ic, label] of tiles) {
        const b = document.createElement('button'); b.className = 'vs-tile'; b.dataset.k = k;
        b.innerHTML = `${ICON(ic)}<span>${A.esc(label)}</span>`; box.append(b);
      }
      w.querySelectorAll('.vs-colors button').forEach((b) => { b.onclick = () => {
        const m = store.get('zgapp-hl', {}), c = b.dataset.c;
        if (!c || c === cur) delete m[hlKey(i)]; else m[hlKey(i)] = c;
        store.set('zgapp-hl', m);
        const p = verses.querySelector(`[data-n="${i}"]`); if (p) { if (m[hlKey(i)]) p.style.setProperty('--hl', m[hlKey(i)]); else p.style.removeProperty('--hl'); }
        A.closeSheet(); unpick();
      }; });
      const save = (note) => { const m = store.get('zgapp-marks', []); m.unshift({ v: pos.v, b: pos.b, c: pos.c, n: i, t: t.slice(0, 140), r, note }); store.set('zgapp-marks', m.slice(0, 200)); };
      box.onclick = async (e) => {
        const k = e.target.closest('.vs-tile')?.dataset.k; if (!k) return;
        A.closeSheet();
        if (k === 'save') { save(); A.toast(L('Saved', 'မှတ်ပြီးပါပြီ', 'Kikhol zo')); }
        if (k === 'note') { const n = prompt(L('Note for ', 'မှတ်စု: ', 'Note: ') + r); if (n) { save(n); A.toast(L('Note saved', 'မှတ်စု သိမ်းပြီးပါပြီ', 'Note kikhol zo')); } }
        if (k === 'copy') { try { await navigator.clipboard.writeText(`${t} — ${r} (${ver})`); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } catch {} }
        if (k === 'card') setTimeout(() => openCard({ text: t, ref: cardRef(i), ver }), 280);
        if (k === 'share') { const text = `${t} — ${r} (${ver})`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } } catch {} }
        if (k === 'compare') { A.closeView(); A.ask(L(`Compare ${r} in different Bible versions: "${t}"`, `${r} ကို ကျမ်းစာ ဗားရှင်းအမျိုးမျိုးနဲ့ နှိုင်းယှဉ်ပြပါ: "${t}"`, `${r} Lai Siangtho version tuamtuam tawh teh in: "${t}"`)); }
        if (k === 'study') A.study?.(dlById(pos.v) ? 'KJV' : pos.v, pos.b, pos.c, i + 1, `${r} (${pos.v})`);
        if (k === 'xrefs') openCrossRefs(A, { version: dlById(pos.v) ? 'KJV' : pos.v, book: pos.b, chapter: pos.c, verse: i + 1, ref: r, name, isNT: (code) => (bookList || []).findIndex((x) => x.code === code) >= 39, go: (b2, c2, n2) => { pos = { ...pos, b: b2, c: c2 }; load(n2); } });
        if (k === 'explain') { A.closeView(); A.ask(L(`Explain ${r}: "${t}"`, `${r} ကို ရှင်းပြပါ: "${t}"`, `${r} hilhcian in: "${t}"`)); }
        unpick();
      };
      A.openSheet(w);
    }
    // Long-press and drag to select words: a dark menu above the selection (Copy, Search, Ask, Share), as on Android.
    const selMenu = document.createElement('div'); selMenu.className = 'sel-menu'; selMenu.hidden = true;
    selMenu.innerHTML = [
      ['copy', '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M5 16V5a1 1 0 0 1 1-1h9"/>', L('Copy', 'Copy', 'Copy')],
      ['search', '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>', L('Search', 'ရှာမယ်', 'Zong')],
      ['ask', '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>', L('Ask', 'မေးမယ်', 'Dong')],
      ['share', '<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M8.3 10.8l6.4-3.6M8.3 13.2l6.4 3.6"/>', L('Share', 'မျှဝေမယ်', 'Share')],
    ].map(([k, ic, l]) => `<button data-k="${k}">${ICON(ic)}<span>${A.esc(l)}</span></button>`).join('');
    R.append(selMenu);
    let selText = '';
    const placeSel = () => {
      const sel = document.getSelection();
      if (!sel || sel.isCollapsed || !verses.contains(sel.anchorNode)) { if (!selMenu.hidden) selClearedAt = Date.now(); selMenu.hidden = true; return; }
      selText = sel.toString().trim(); if (!selText) { selMenu.hidden = true; return; }
      const r = sel.getRangeAt(0).getBoundingClientRect(), box = R.getBoundingClientRect();
      selMenu.hidden = false;
      const mw = selMenu.offsetWidth, mh = selMenu.offsetHeight;
      const x = Math.max(12, Math.min(box.width - mw - 12, r.left - box.left + r.width / 2 - mw / 2));
      let y = r.top - box.top - mh - 14;
      if (y < 90) y = r.bottom - box.top + 34;
      selMenu.style.left = x + 'px'; selMenu.style.top = Math.min(y, box.height - mh - 12) + 'px';
    };
    document.addEventListener('selectionchange', () => requestAnimationFrame(placeSel));
    sc.addEventListener('scroll', () => { if (!selMenu.hidden) placeSel(); });
    selMenu.addEventListener('pointerdown', (e) => e.preventDefault());
    selMenu.onclick = async (e) => {
      const k = e.target.closest('button')?.dataset.k; if (!k) return;
      const t = selText; selMenu.hidden = true; document.getSelection()?.removeAllRanges();
      if (k === 'copy') { try { await navigator.clipboard.writeText(t); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } catch {} }
      if (k === 'search') { search(); requestAnimationFrame(() => { const i = document.querySelector('.rd-search'); if (i) { i.value = t; i.dispatchEvent(new Event('input')); } }); }
      if (k === 'ask') { A.closeView(); A.ask(L(`Explain this from ${name(pos.b)} ${pos.c}: "${t}"`, `${name(pos.b)} ${pos.c} ထဲက ဒါကို ရှင်းပြပါ: "${t}"`, `${name(pos.b)} ${pos.c} sung pan hih hilhcian in: "${t}"`)); }
      if (k === 'share') { try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } } catch {} }
    };

    // "Word by word": under every word of a Tedim version its short meaning, in English, Burmese or both.
    function study() {
      const on = verses.lang === 'ctd' && prefs.ww || '';
      if (verses.dataset.ww === on) return;
      verses.dataset.ww = on;
      verses.querySelectorAll('.ww-t').forEach((x) => x.remove());
      if (!on) return;
      withWords((dict) => {
        if (verses.dataset.ww !== on) return;
        verses.querySelectorAll('p[data-n]').forEach((p) => {
          let t = p.querySelector('.ww-t');
          if (!t) { t = document.createElement('span'); t.className = 'ww-t'; p.querySelector('.vt').after(t); }
          t.innerHTML = wordByWord(dict, p.querySelector('.vt').textContent, on);
        });
        pageNo();
      }).catch(() => { verses.dataset.ww = ''; A.toast(L('Could not load the dictionary.', 'အဘိဓာန် မဖွင့်နိုင်ပါ။', 'Hong hong thei lo.')); });
    }
    // The dictionary is ready before the first tap.
    (window.requestIdleCallback || setTimeout)(() => loadWords().catch(() => {}));
    function unpick() { picked = null; verses.querySelectorAll('p.sel').forEach((x) => x.classList.remove('sel')); }

    function apply() {
      store.set('zgapp-bible-prefs', prefs);
      R.dataset.theme = prefs.theme; R.dataset.layout = prefs.layout;
      R.style.setProperty('--rsize', prefs.size + 'px');
      R.style.setProperty('--rline', { tight: 1.55, normal: 1.9, loose: 2.25 }[prefs.space]);
      R.classList.toggle('serif-text', prefs.font === 'serif');
      study(); pageNo(); sc._snap?.();
    }
    function pageNo() {
      const p = $('.rd-pageno', body);
      if (prefs.layout !== 'book') { p.textContent = ''; return; }
      const w = sc.clientWidth || 1, n = Math.max(1, Math.round(sc.scrollWidth / w)), i = Math.round(sc.scrollLeft / w) + 1;
      p.textContent = `${Math.min(i, n)} / ${n}`;
    }
    sc.addEventListener('scroll', () => requestAnimationFrame(pageNo));
    curlPages(R, sc, () => prefs.layout === 'book', move, pageNo);
    async function books() {
      if (bookList) return bookList;
      const j = await bibleGet('books'); bookList = j.books; versionInfo = j.versions || {}; return bookList;
    }
    function move(d) {
      const list = bookList || []; const i = list.findIndex((b) => b.code === pos.b);
      let c = pos.c + d, b = i;
      if (c < 1) { b = i - 1; if (b < 0) return; c = list[b].chapters; }
      else if (c > (list[i]?.chapters || 1)) { b = i + 1; if (b >= list.length) return; c = 1; }
      pos = { ...pos, b: list[b].code, c }; load();
    }
    function pickBook() {
      const wrap = document.createElement('div'); wrap.className = 'books-page';
      const nt = (bookList || []).findIndex((b) => b.code === pos.b) >= 39;
      wrap.innerHTML = `<div class="bp-head"><b>${L('Books', 'ကျမ်းစာအုပ်များ', 'Books')}</b><span class="ver-pill small">${pos.v} ▾</span></div>
        <div class="vlabel">${L('Recent', 'နောက်ဆုံးဖတ်', 'Tulai')}</div><button class="recent-chip">${name(pos.b)} ${pos.c}</button>
        <div class="glass-tabs testaments"><button data-t="ot">${L('Old Testament', 'ဓမ္မဟောင်း', 'Thuciamteng Lui')}</button><button data-t="nt">${L('New Testament', 'ဓမ္မသစ်', 'Thuciamteng Thak')}</button></div><div class="blist"></div>`;
      const list = $('.blist', wrap);
      const draw = (t) => {
        wrap.querySelectorAll('.testaments button').forEach((x) => x.classList.toggle('on', x.dataset.t === t));
        list.innerHTML = '';
        (bookList || []).slice(t === 'ot' ? 0 : 39, t === 'ot' ? 39 : 66).forEach((b) => {
          const x = document.createElement('button'); x.className = 'brow' + (b.code === pos.b ? ' on' : '');
          const zo = pos.v === 'TB77' || pos.v === 'TDB';
          x.innerHTML = `<span>${A.esc(zo ? b.zo : b.en)}</span><small>${A.esc(zo ? b.en : '')}</small>`;
          x.onclick = () => pickChapter(b); list.append(x);
        });
      };
      wrap.querySelectorAll('.testaments button').forEach((x) => { x.onclick = () => draw(x.dataset.t); });
      $('.recent-chip', wrap).onclick = () => A.closeSheet();
      $('.ver-pill', wrap).onclick = () => { A.closeSheet(); versionsPage(); };
      draw(nt ? 'nt' : 'ot');
      A.openSheet(wrap, 'tall');
    }
    function pickChapter(b) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `<h3>${pos.v === 'TB77' || pos.v === 'TDB' ? b.zo : b.en}</h3><div class="chaps"></div>`;
      for (let c = 1; c <= b.chapters; c++) {
        const x = document.createElement('button'); x.textContent = c;
        x.onclick = () => { pos = { ...pos, b: b.code, c }; A.closeSheet(); load(); };
        $('.chaps', wrap).append(x);
      }
      A.openSheet(wrap);
    }
    function versionsPage() {
      const w = document.createElement('div');
      w.innerHTML = `<h3>${L('Versions', 'ဗားရှင်းများ', 'Version te')}</h3><div class="vlabel">${L('Read', 'ဖတ်ရန်', 'Sim')}</div>`;
      for (const v of VERSIONS) {
        const info = versionInfo[v] || {};
        const b = document.createElement('button'); b.className = 'vrow' + (v === pos.v ? ' on' : '');
        b.innerHTML = `<span><b>${v} · ${A.esc(info.language === 'Tedim' ? 'Zomi (Tedim)' : info.language || '')}</b><small>${A.esc(info.name || '')}</small></span>${v === pos.v ? '<i>✓</i>' : ''}`;
        b.onclick = () => { pos.v = v; A.closeSheet(); load(); };
        w.append(b);
      }
      w.append(Object.assign(document.createElement('div'), { className: 'vlabel', textContent: L('Download', 'Download', 'Download') }));
      for (const d of DOWNLOADS) {
        const row = document.createElement('div'); row.className = 'vrow dlrow' + (d.id === pos.v ? ' on' : '');
        row.innerHTML = `<span class="dl-main"><b>${A.esc(d.abbr)} · ${A.esc(d.language)}</b><small>${A.esc(d.name)}</small></span><span class="dl-act"></span>`;
        const act = $('.dl-act', row);
        const pick = () => { pos.v = d.id; if (d.only === 'nt' && (bookList || []).findIndex((x) => x.code === pos.b) < 39) pos = { ...pos, b: 'MAT', c: 1 }; if (d.only === 'ot' && (bookList || []).findIndex((x) => x.code === pos.b) >= 39) pos = { ...pos, b: 'GEN', c: 1 }; A.closeSheet(); load(); };
        const draw = async () => {
          if (dlBusy.has(d.id)) { act.innerHTML = `<span class="dl-pill busy">${Math.round(dlBusy.get(d.id) * 100)}%</span>`; return; }
          if (await dlHas(d)) {
            act.innerHTML = `${d.id === pos.v ? '<i>✓</i>' : ''}<button class="dl-del" aria-label="${A.esc(L('Remove', 'ဖျက်မယ်', 'Phiat in'))}">${ICON('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>')}</button>`;
            $('.dl-main', row).onclick = pick;
            $('.dl-del', row).onclick = async (e) => { e.stopPropagation(); await dlDelete(d); if (pos.v === d.id) { pos.v = 'TB77'; load(); } draw(); };
            return;
          }
          act.innerHTML = `<button class="dl-pill">↓ ${d.mb} MB</button>`;
          const go = async () => {
            dlBusy.set(d.id, 0); draw();
            try {
              await books();
              await dlFetch(d, bookList, (p) => { dlBusy.set(d.id, p); const x = $('.dl-pill.busy', row); if (x) x.textContent = Math.round(p * 100) + '%'; });
              dlBusy.delete(d.id); A.toast(L(`${d.abbr} downloaded`, `${d.abbr} download ပြီးပါပြီ`, `${d.abbr} download zo hi`)); draw();
            } catch (e) { dlBusy.delete(d.id); A.toast(e?.message || A.tx('failed')); draw(); }
          };
          $('.dl-pill', row).onclick = go; $('.dl-main', row).onclick = go;
        };
        draw(); w.append(row);
      }
      w.append(Object.assign(document.createElement('p'), { className: 'muted vnote', textContent: L('Public-domain and openly licensed texts, kept on this device for offline reading.', 'လွတ်လပ်စွာ သုံးခွင့်ရှိတဲ့ ကျမ်းစာတွေပါ။ Internet မရှိလည်း ဖတ်လို့ရအောင် ဒီ device ထဲမှာ သိမ်းထားပါတယ်။', "Kuama' tawh hi lo, a vekpi' zat theih lai, internet om lo in sim theihna dingin na device sungah kem hi.") }));
      A.openSheet(w);
    }
    function marks() {
      const w = document.createElement('div');
      w.innerHTML = `<h3>${L('Bookmarks', 'မှတ်ထားတာများ', 'Kikhol munte te')}</h3>`;
      const list = store.get('zgapp-marks', []);
      if (!list.length) w.append(Object.assign(document.createElement('p'), { className: 'muted', textContent: L('Tap a verse, then Save.', 'အခန်းငယ်ကို နှိပ်ပြီး မှတ်ပါ။', 'Change khat nuai in, Khol in.') }));
      for (const m of list) {
        const b = document.createElement('button'); b.className = 'vrow';
        b.innerHTML = `<span><b>${A.esc(m.r)} · ${m.v}</b><small>${A.esc(m.t)}</small></span>`;
        b.onclick = () => { pos = { v: m.v, b: m.b, c: m.c }; A.closeSheet(); load(m.n); };
        w.append(b);
      }
      A.openSheet(w);
    }
    function search() {
      const w = document.createElement('div');
      w.innerHTML = `<h3>${L('Go to', 'သွားမယ်', 'Zuan in')}</h3><input class="rd-search" placeholder="Johan 3:16 · John 3 · Psalms"><div class="books res"></div>`;
      const inp = $('.rd-search', w), res = $('.res', w);
      inp.oninput = () => {
        const q = inp.value.trim().toLowerCase(); res.innerHTML = '';
        const m = q.match(/^(.+?)\s*(\d+)?(?::(\d+))?$/); if (!m) return;
        const key = m[1].replace(/\s+/g, '');
        for (const b of (bookList || []).filter((b) => [b.en, b.zo, b.code].some((n) => n.toLowerCase().replace(/\s+/g, '').startsWith(key))).slice(0, 8)) {
          const c = Math.min(b.chapters, Number(m[2]) || 1), v = Number(m[3]) || 0;
          const x = document.createElement('button'); x.textContent = `${pos.v === 'TB77' || pos.v === 'TDB' ? b.zo : b.en} ${c}${v ? ':' + v : ''}`;
          x.onclick = () => { pos = { ...pos, b: b.code, c }; A.closeSheet(); load(v ? v - 1 : null); }; res.append(x);
        }
      };
      A.openSheet(w); setTimeout(() => inp.focus(), 300);
    }
    function settings() {
      const w = document.createElement('div');
      const chips = (k, opts) => `<div class="chips-row">${opts.map(([v, l]) => `<button data-k="${k}" data-v="${v}" class="${(prefs[k] || '') === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      w.innerHTML = `<h3>${L('Reading', 'ဖတ်ပုံ', 'Simna')}</h3>
        <div class="set-l">${L('Font', 'စာလုံး', 'Laimal')}</div>${chips('font', [['sans', 'Sans'], ['serif', 'Serif']])}
        <div class="size-row"><span>A</span><input type="range" min="15" max="28" step="1" value="${prefs.size}"><span class="big">A</span></div>
        <div class="set-l">${L('Line spacing', 'စာကြောင်းကြား', 'Tangthu kikal')}</div>${chips('space', [['tight', L('Tight', 'ကျဉ်း', 'Kinai')], ['normal', L('Normal', 'ပုံမှန်', 'Pangngai')], ['loose', L('Loose', 'ကျယ်', 'Kigamla')]])}
        <div class="set-l">${L('Colour', 'အရောင်', 'Rong')}</div>${chips('theme', [['normal', L('Normal', 'ပုံမှန်', 'Pangngai')], ['sepia', L('Sepia', 'စက္ကူရောင်', 'Laidal')], ['night', L('Night', 'ည', 'Zan')]])}
        <div class="set-l">${L('Layout', 'ဖတ်ပုံစံ', 'Simdan')}</div>${chips('layout', [['scroll', L('Scroll', 'ဆွဲဖတ်', 'Khaikhia')], ['book', L('Book (pages)', 'စာအုပ် (စာမျက်နှာ)', 'Laibu (lai lehna)')]])}
        <div class="set-l">${L('Word by word (Tedim)', 'လေ့လာဖတ် (စကားလုံးတိုင်းအောက်မှာ အဓိပ္ပာယ်)')}</div>${chips('ww', [['', L('Off', 'ပိတ်', 'Off')], ['en', 'English'], ['my', 'မြန်မာ'], ['both', L('Both', 'နှစ်မျိုးလုံး')]])}
        <div class="set-l">${L('Compare with (side by side)', 'ယှဉ်ဖတ် (ဘာသာ ၂ ခု)', 'Kiteh in sim')}</div>${chips('pair', [['', L('Off', 'ပိတ်', 'Off')], ...Object.keys(versionInfo).filter((v) => v !== pos.v).map((v) => [v, v])])}`;
      w.onclick = (e) => { const b = e.target.closest('button[data-k]'); if (!b) return; prefs[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'pair') { store.set('zgapp-bible-prefs', prefs); load(); } b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); apply(); };
      $('input', w).oninput = (e) => { prefs.size = Number(e.target.value); apply(); };
      A.openSheet(w);
    }
    // Listen: the chapter read aloud, a few verses at a time.
    async function listen() {
      stopListen(); listening = true;
      const ps = [...verses.querySelectorAll('p')];
      const ctx = new (window.AudioContext || window.webkitAudioContext)(); audio = { ctx };
      for (let i = 0; i < ps.length && listening; i += 3) {
        const group = ps.slice(i, i + 3);
        verses.querySelectorAll('p.reading').forEach((x) => x.classList.remove('reading'));
        group.forEach((p) => p.classList.add('reading')); group[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
        try {
          const r = await A.api('/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: group.map((p) => p.querySelector('.vt').textContent).join(' ').slice(0, 1200) }) });
          if (!listening) break;
          // The server's voice is resting (daily quota): read it with the device's own voice.
          if (!r.ok) {
            if (!window.speechSynthesis) break;
            const u = new SpeechSynthesisUtterance(group.map((p) => p.querySelector('.vt').textContent).join(' '));
            u.lang = verses.lang === 'my' ? 'my-MM' : verses.lang === 'ctd' ? 'en-US' : verses.lang || 'en-US';
            await new Promise((res) => { u.onend = res; u.onerror = res; audio.utter = u; speechSynthesis.speak(u); });
            continue;
          }
          const buf = await ctx.decodeAudioData(await r.arrayBuffer());
          await new Promise((res) => { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.onended = res; audio.src = s; s.start(); });
        } catch { break; }
      }
      verses.querySelectorAll('p.reading').forEach((x) => x.classList.remove('reading'));
      if (listening) body.querySelector('.rd-seg [data-x=read]').click();
    }
    function stopListen() { listening = false; try { audio?.src?.stop(); } catch {} try { if (audio?.utter) speechSynthesis.cancel(); } catch {} audio?.ctx?.close().catch(() => {}); audio = null; }
    async function load(focus = null) {
      store.set('zgapp-bible2', pos); picked = null; bar.hidden = true; stopListen();
      body.querySelectorAll('.rd-seg button').forEach((x) => x.classList.toggle('on', x.dataset.x === 'read'));
      verses.innerHTML = `<div class="thinking"><span class="shimmer">…</span></div>`;
      try {
        await books();
        const dl = dlById(pos.v);
        if (!dl && !versionInfo[pos.v]) pos.v = Object.keys(versionInfo)[0] || 'TDB';
        $('.ver-pill span', body).textContent = dl ? dl.abbr : pos.v;
        $('.rd-title', body).textContent = `${name(pos.b)} ${pos.c}`;
        $('.rd-label', body).textContent = `${name(pos.b)} ${pos.c}`;
        $('.rd-num', body).textContent = pos.c;
        const key = `${pos.v}/${pos.b}/${pos.c}`;
        let ch = bibleCache.get(key);
        if (!ch && dl) {
          const all = await dlRead(dl, bookList);
          if (!all) { pos.v = 'TB77'; throw new Error(L(`${dl.abbr} is not downloaded on this device yet. Open Versions to download it.`, `${dl.abbr} ကို ဒီ device မှာ download မလုပ်ရသေးပါ။ Versions မှာ download လုပ်ပါ။`, `${dl.abbr} hih device ah download nai lo hi. Version te ah download in.`)); }
          const vs = all[pos.b]?.[pos.c - 1];
          if (!vs?.length) {
            const why = dl.only === 'ot' ? L('The Hebrew Bible (WLC) is the Old Testament only.', 'Hebrew ကျမ်း (WLC) မှာ ဓမ္မဟောင်းပဲ ပါပါတယ်။', 'Hebrew Lai Siangtho (WLC) in Thuciamteng Lui bek a nei hi.')
              : dl.only === 'nt' ? L('The Greek New Testament (SR GNT) has no Old Testament.', 'Greek ဓမ္မသစ် (SR GNT) မှာ ဓမ္မဟောင်း မပါပါ။', 'Greek Thuciamteng Thak (SR GNT) in Thuciamteng Lui a nei kei hi.')
              : L(`This book is not in ${dl.abbr}.`, `ဒီကျမ်းစာအုပ် ${dl.abbr} မှာ မပါပါ။`, `Hih laibu in a om kei hi: ${dl.abbr}.`);
            throw new Error(why + ' ' + L('Pick another version or book.', 'ဗားရှင်း ဒါမှမဟုတ် ကျမ်းစာအုပ် တခြား ရွေးပါ။', 'Version dang ahih kei leh laibu dang teel in.'));
          }
          ch = { verses: vs, copyright: dl.copy }; bibleCache.set(key, ch);
        }
        if (!ch) { ch = await bibleGet(key); bibleCache.set(key, ch); }
        verses.innerHTML = ''; delete verses.dataset.ww; recordRead(pos.b, pos.c);
        verses.lang = dl ? dl.lang : pos.v === 'BJB' ? 'my' : pos.v === 'KJV' ? 'en' : 'ctd';
        verses.dir = dl?.rtl ? 'rtl' : 'ltr';
        let words = 0;
        ch.verses.forEach((t, i) => {
          if (!t) return;
          words += t.split(/\s+/).length;
          const p = document.createElement('p'); p.dataset.n = i;
          p.innerHTML = `<sup>${i + 1}</sup><span class="vt"></span>`; p.querySelector('.vt').textContent = t;
          p.onclick = (e) => {
            const cs = document.getSelection(); if ((cs && !cs.isCollapsed && cs.toString().trim()) || Date.now() - selClearedAt < 500) return;
            verses.querySelectorAll('p.sel').forEach((x) => x.classList.remove('sel'));
            if (picked === i) { picked = null; bar.hidden = true; return; }
            picked = i; p.classList.add('sel');
            // Which word it was: a cell of "word by word", or the letter under the finger (also in the second version).
            const cell = e.target.closest('.ww-c'), tap = cell || !e.isTrusted ? null : tapAt(e.clientX, e.clientY, p);
            verseSheet(i, cell ? { text: t, lang: verses.lang, at: +cell.dataset.at } : tap && tap.node.parentElement.closest('.vt, .vt2') ? { text: tap.text, lang: tap.lang || verses.lang, at: tap.at } : null);
          };
          const hl = store.get('zgapp-hl', {})[hlKey(i)]; if (hl) p.style.setProperty('--hl', hl);
          verses.append(p);
        });
        // Side by side: the same chapter in a second version under each verse.
        if (prefs.pair && prefs.pair !== pos.v && versionInfo[prefs.pair]) {
          const want = `${prefs.pair}/${pos.b}/${pos.c}`;
          (async () => {
            let ch2 = bibleCache.get(want);
            if (!ch2) { ch2 = await bibleGet(want).catch(() => null); if (!ch2) return; bibleCache.set(want, ch2); }
            if (`${prefs.pair}/${pos.b}/${pos.c}` !== want) return;
            verses.querySelectorAll('p[data-n]').forEach((p) => { const t2 = ch2.verses?.[+p.dataset.n]; if (!t2 || p.querySelector('.vt2')) return; const sp = document.createElement('span'); sp.className = 'vt2'; sp.textContent = t2; sp.lang = prefs.pair === 'BJB' ? 'my' : prefs.pair === 'KJV' ? 'en' : 'ctd'; sp.dataset.v = prefs.pair; p.append(sp); });
            if (prefs.layout === 'book') pageNo();
          })();
        }
        $('.rd-time span', body).textContent = `${Math.max(1, Math.round(words / 200))} min`;
        $('.rd-copy', body).textContent = ch.copyright || '';
        sc.scrollTo(0, 0);
        if (focus != null) { const p = verses.querySelector(`[data-n="${focus}"]`); if (p) { p.click(); p.scrollIntoView({ block: 'center' }); } }
        apply();
        if (prefs.layout === 'book') {
          // Back from the next chapter: open on its last page, like turning back in a book.
          if (sc._toEnd) { sc._toEnd = false; sc.scrollLeft = sc.scrollWidth; }
          const w = sc.clientWidth || 1; sc.scrollLeft = Math.round(sc.scrollLeft / w) * w; pageNo();
        }
      } catch (e) {
        verses.innerHTML = ''; verses.append(Object.assign(document.createElement('div'), { className: 'err-box', textContent: e?.message || A.tx('failed') }));
      }
    }
    apply(); load();
    return () => stopListen();
  }, 'reader-view');
}

// =====================================================================
// PAGE CURL — book layout pages turn like paper (the same as the Android reader's PageCurl):
// drag a page and its corner folds over along a slanted line that follows the finger, the back
// of the page shows faintly, and the fold casts a shadow. Past a third it turns; else it falls back.
// =====================================================================
function curlPages(R, sc, isBook, move, after) {
  // A real paper turn, like the Android reader: the corner under your finger peels off, the fold
  // line is halfway between that corner and your finger, the back of the page shows the print
  // faintly through, and the page casts a soft shadow. Drawn once per frame, so it follows smoothly.
  let start = null, turn = null, dragged = false, frame = 0, last = null;
  const W = () => sc.clientWidth || 1;
  const pages = () => Math.max(1, Math.round(sc.scrollWidth / W()));
  const at = () => Math.round(sc.scrollLeft / W());
  const fit = () => { R.style.setProperty('--pw', W() + 'px'); };
  const snap = () => { if (!turn && isBook()) { const x = at() * W(); if (Math.abs(sc.scrollLeft - x) > 1) sc.scrollLeft = x; } };
  fit();

  const box = (cls) => {
    const d = document.createElement('div'); d.className = cls;
    d.style.cssText = `position:absolute;left:${sc.offsetLeft}px;top:${sc.offsetTop}px;width:${sc.offsetWidth}px;height:${sc.offsetHeight}px;pointer-events:none;overflow:hidden;contain:strict`;
    return d;
  };
  // A still copy of the page at index [i].
  function copyOf(i) {
    const c = sc.cloneNode(true);
    c.classList.add('curl-copy'); c.removeAttribute('id');
    c.style.cssText = `position:absolute;left:0;top:0;width:${sc.offsetWidth}px;height:${sc.offsetHeight}px;overflow:hidden;background:var(--bg);margin:0`;
    return c;
  }
  // The part of the w×h page on one side of the line through m with normal n (sign +1: the side n points to).
  function halfRect(w, h, m, n, sign) {
    const pts = [[0, 0], [w, 0], [w, h], [0, h]], out = [];
    const side = ([x, y]) => sign * ((x - m[0]) * n[0] + (y - m[1]) * n[1]);
    for (let k = 0; k < 4; k++) {
      const p = pts[k], q = pts[(k + 1) % 4], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const u = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); }
    }
    return out;
  }
  const poly = (pts) => pts.length ? `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})` : 'polygon(0 0,0 0,0 0)';

  // Draws the page with its corner at point P (P = the corner: flat; P = (-w, corner y): turned over).
  function draw() {
    const tr = turn, w = sc.offsetWidth, h = sc.offsetHeight, C = tr.corner;
    let P = [tr.p[0], tr.p[1]];
    // Paper does not stretch: the corner stays within one page width of the spine.
    const S = [0, C[1]], dx = P[0] - S[0], dy = P[1] - S[1], dist = Math.hypot(dx, dy);
    if (dist > w) { P = [S[0] + dx * w / dist, S[1] + dy * w / dist]; }
    const vx = C[0] - P[0], vy = C[1] - P[1], len = Math.hypot(vx, vy);
    if (len < 0.5) {
      tr.front.style.clipPath = 'none'; tr.flap.style.visibility = 'hidden'; tr.shadow.style.opacity = '0'; return;
    }
    tr.flap.style.visibility = 'visible';
    const n = [vx / len, vy / len], m = [(C[0] + P[0]) / 2, (C[1] + P[1]) / 2];
    tr.front.style.clipPath = poly(halfRect(w, h, m, n, -1));
    // The turned part, mirrored across the fold.
    const mn = m[0] * n[0] + m[1] * n[1];
    const a = 1 - 2 * n[0] * n[0], bc = -2 * n[0] * n[1], d = 1 - 2 * n[1] * n[1];
    tr.back.style.clipPath = poly(halfRect(w, h, m, n, 1));
    tr.back.style.transform = `matrix(${a},${bc},${bc},${d},${2 * mn * n[0]},${2 * mn * n[1]})`;
    // Light along the fold on the back, and a shadow on the page underneath.
    const deg = Math.atan2(n[1], n[0]) * 180 / Math.PI, D = Math.hypot(w, h) * 2;
    tr.gloss.style.transform = `translate(${m[0]}px,${m[1]}px) rotate(${deg}deg)`;
    tr.gloss.style.width = tr.gloss.style.height = D + 'px'; tr.gloss.style.marginTop = (-D / 2) + 'px';
    tr.shadow.style.transform = `translate(${m[0]}px,${m[1]}px) rotate(${deg}deg)`;
    const k = Math.min(1, len / (w * 0.5));
    tr.shadow.style.opacity = String(0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, len / (2 * w))) * k);
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (turn) draw(); }); };

  function begin(forward, y) {
    const i = at(), n = pages();
    if (forward && i >= n - 1) { move(1); return null; }
    if (!forward && i <= 0) { sc._toEnd = true; move(-1); return null; }
    const w = sc.offsetWidth, h = sc.offsetHeight, idx = forward ? i : i - 1;
    // Lift the bottom corner when you start low on the page, the top corner when high (as on Android).
    const corner = [w, y > h * 0.5 ? h : 0];
    const front = box('curl-front'), fc = copyOf(idx); front.append(fc);
    const shadowWrap = box('curl-shadow-wrap'); const shadow = document.createElement('div'); shadow.className = 'curl-shadow'; shadowWrap.append(shadow);
    const flap = box('curl-flap'); flap.style.overflow = 'visible'; flap.style.left = flap.style.top = '0'; // inside the clip box, which already sits over the page
    const back = document.createElement('div'); back.className = 'curl-back';
    back.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;transform-origin:0 0;overflow:hidden`;
    const bc = copyOf(idx); const veil = document.createElement('div'); veil.className = 'curl-veil';
    const gloss = document.createElement('div'); gloss.className = 'curl-gloss';
    back.append(bc, veil, gloss); flap.append(back);
    const clip = box('curl-clip'); clip.append(flap);
    R.append(front, shadowWrap, clip);
    fc.scrollLeft = bc.scrollLeft = idx * W();
    if (forward) sc.scrollLeft = (i + 1) * W();
    const tr = { forward, i, corner, front, shadowWrap, shadow, flap, back, gloss, clip, p: forward ? [...corner] : [-w, corner[1]] };
    turn = tr; draw();
    return tr;
  }

  function finish(done) {
    const tr = turn; if (!tr) return;
    const w = sc.offsetWidth, flat = [...tr.corner], over = [-w, tr.corner[1]];
    const to = tr.forward ? (done ? over : flat) : (done ? flat : over), from = [...tr.p];
    const ms = Math.max(180, Math.min(420, Math.hypot(to[0] - from[0], to[1] - from[1]) / w * 300)), t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      tr.p = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e]; draw();
      if (k < 1) return requestAnimationFrame(step);
      if (tr.forward && !done) sc.scrollLeft = tr.i * W();
      if (!tr.forward && done) sc.scrollLeft = (tr.i - 1) * W();
      tr.front.remove(); tr.shadowWrap.remove(); tr.clip.remove();
      if (turn === tr) turn = null;
      after();
    };
    requestAnimationFrame(step);
  }

  const local = (e) => { const r = sc.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  sc.addEventListener('pointerdown', (e) => {
    if (!isBook() || turn || e.button > 0) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId, l: local(e) }; dragged = false; last = null;
  });
  sc.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!turn) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
      // Dragging a text selection's handles does not turn the page.
      const sel = document.getSelection(); if (sel && !sel.isCollapsed && sc.contains(sel.anchorNode)) { start = null; return; }
      dragged = true;
      try { sc.setPointerCapture(e.pointerId); } catch {}
      if (!begin(dx < 0, start.l[1])) { start = null; return; }
    }
    const w = sc.offsetWidth, C = turn.corner, now = performance.now();
    // The corner follows the finger (a little ahead, so a thumb's reach turns the whole page).
    const px = turn.forward ? C[0] + dx * 1.7 : -w + dx * 1.7;
    const py = C[1] + dy * 0.7;
    turn.p = [Math.max(-w, Math.min(w, px)), py];
    if (last) turn.v = (e.clientX - last.x) / Math.max(1, now - last.t);
    last = { x: e.clientX, t: now };
    schedule();
  });
  const end = (e) => {
    if (!start || (e && e.pointerId !== start.id)) return;
    start = null;
    if (!turn) return;
    const w = sc.offsetWidth, v = turn.v || 0, x = turn.p[0];
    finish(turn.forward ? (v < -0.35 || (v < 0.35 && x < w * 0.45)) : (v > 0.35 || (v > -0.35 && x > -w * 0.55)));
  };
  sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
  // A drag that turned a page is not a tap on a verse.
  sc.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
  sc.addEventListener('scroll', () => requestAnimationFrame(snap));
  window.addEventListener('resize', () => { fit(); if (isBook()) { requestAnimationFrame(() => { sc.scrollLeft = at() * W(); after(); }); } });
  // After the text size or spacing changes, the pages flow again: stay on a whole page.
  new ResizeObserver(() => { fit(); requestAnimationFrame(() => { snap(); after(); }); }).observe(sc);
  sc._snap = () => requestAnimationFrame(() => { snap(); after(); });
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
        <label class="btn gold wide pick"><input type="file" accept="application/pdf,.pdf" hidden><span>${icon3('📄')} ${L('Choose a PDF', 'PDF ရွေးပါ', 'PDF teel in')}</span></label>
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
