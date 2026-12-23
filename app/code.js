// Code cards for answers: file name or language on top, syntax colours, line numbers,
// Copy, Download, Run (JavaScript, in a sandboxed frame), Preview (HTML/SVG) and Explain.
// A box with a text to copy (a caption, a letter, a prayer) is a draft card instead.
import { isDraft, draftText } from './clean.js?v=131';
let A, O;
export function initCode(helpers, opts) { A = helpers; O = opts; }
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const S = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const IC = {
  copy: S('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  dl: S('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  run: S('<path d="M8 5v14l11-7z"/>'),
  eye: S('<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
  share: S('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>'),
  pen: S('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>'),
  ok: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  ask: S('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
};
const EXT = { javascript: 'js', js: 'js', typescript: 'ts', ts: 'ts', python: 'py', py: 'py', html: 'html', css: 'css', json: 'json', kotlin: 'kt', java: 'java', bash: 'sh', sh: 'sh', shell: 'sh', sql: 'sql', xml: 'xml', yaml: 'yml', yml: 'yml', markdown: 'md', go: 'go', rust: 'rs', php: 'php', ruby: 'rb', swift: 'swift', c: 'c', cpp: 'cpp', csharp: 'cs', dart: 'dart', svg: 'svg', jsx: 'jsx', tsx: 'tsx' };

let hl = null;
function loadHighlighter() {
  if (window.hljs) return Promise.resolve(window.hljs);
  hl ||= new Promise((ok) => { const s = document.createElement('script'); s.src = '/app/vendor/hljs.min.js'; s.onload = () => ok(window.hljs); s.onerror = () => ok(null); document.head.append(s); });
  return hl;
}

// A first-line comment like "// src/App.kt" or "# file: main.py" names the file.
function fileName(src) {
  const m = src.match(/^\s*(?:\/\/|#|<!--|--|\/\*)\s*(?:file(?:name)?:\s*)?([\w./-]+\.[a-z0-9]{1,6})\s*(?:-->|\*\/)?\s*$/im);
  return m && src.indexOf(m[0]) < 3 ? m[1] : '';
}

const langOf = (code) => ([...code.classList].find((c) => c.startsWith('language-')) || '').slice(9).toLowerCase();
export function codeCards(body) {
  draftBoxes(body, true);
  for (const pre of body.querySelectorAll('pre')) {
    const code = pre.querySelector('code'); if (!code || pre.closest('.code-card')) continue;
    const lang = langOf(code);
    const src = code.textContent.replace(/\n$/, '');
    if (lang === 'miniapp') { miniApp(pre, src); continue; }
    const file = fileName(src);
    const card = document.createElement('div'); card.className = 'code-card';
    const head = document.createElement('div'); head.className = 'cc-head';
    head.innerHTML = `<span class="cc-name">${A.esc(file || lang || 'code')}</span>`;
    const btn = (icon, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${icon}<span>${A.esc(label)}</span>`; b.title = label; b.onclick = fn; head.append(b); return b; };
    const isWeb = ['html', 'svg', 'xml'].includes(lang) && /<(html|body|div|svg|canvas|script|style|h1|p)\b/i.test(src);
    const isJs = ['js', 'javascript'].includes(lang) && !/\b(require\(|import\s.+from|process\.|fs\.)/.test(src);
    if (isWeb) btn(IC.run, L('Run', 'Run', 'Run'), () => preview(card, src, lang));
    if (isJs) btn(IC.run, 'Run', () => runJs(card, src));
    const isPy = ['python', 'py'].includes(lang) && !/\binput\s*\(/.test(src);
    if (isPy) btn(IC.run, 'Run', () => runPy(card, src));
    btn(IC.ask, L('Explain', 'ရှင်းပြ', 'Genna'), () => O.send(L(`Explain this code line by line, simply:\n\`\`\`${lang}\n${src.slice(0, 6000)}\n\`\`\``, `ဒီ code ကို တစ်ကြောင်းချင်း လွယ်လွယ် ရှင်းပြပါ:\n\`\`\`${lang}\n${src.slice(0, 6000)}\n\`\`\``, `Hih code a kam khat ciat in baihtakin gen in:\n\`\`\`${lang}\n${src.slice(0, 6000)}\n\`\`\``)));
    btn(IC.dl, L('Download', 'သိမ်း', 'Download'), () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([src], { type: 'text/plain' }));
      a.download = file ? file.split('/').pop() : `code.${EXT[lang] || 'txt'}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    });
    btn(IC.share, L('Share', 'မျှဝေ', 'Hawm'), () => {
      if (navigator.share) navigator.share({ text: src }).catch(() => {});
      else navigator.clipboard.writeText(src).then(() => A.toast?.(L('Copied', 'ကူးပြီး', 'Copy zo'))).catch(() => {});
    });
    const cp = btn(IC.copy, L('Copy', 'ကူး', 'Copy'), () => navigator.clipboard.writeText(src).then(() => { cp.classList.add('ok'); setTimeout(() => cp.classList.remove('ok'), 1200); }).catch(() => {}));
    pre.replaceWith(card); card.append(head, pre);
    // Line numbers for blocks longer than a few lines.
    const n = src.split('\n').length;
    if (n > 3) { pre.classList.add('cc-lines'); pre.style.setProperty('--digits', String(n).length); const g = document.createElement('span'); g.className = 'cc-gutter'; g.setAttribute('aria-hidden', 'true'); g.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); pre.prepend(g); }
    loadHighlighter().then((h) => {
      if (!h || !code.isConnected) return;
      try { const r = lang && h.getLanguage(lang) ? h.highlight(src, { language: lang }) : h.highlightAuto(src); code.innerHTML = r.value; code.classList.add('hljs'); } catch {}
    });
  }
}

/** Names of a box that say nothing about what is written in it. */
const PLAIN = /^(text|txt|plaintext|plain|markdown|md|none|draft)?$/;
const drafts = () => { try { return JSON.parse(localStorage.getItem('zgapp-drafts')) || {}; } catch { return {}; } };
/** What people changed in a draft, kept on this device: the last 60. */
function keepDraft(key, text) {
  const all = drafts(); delete all[key]; if (text != null) all[key] = text;
  try { localStorage.setItem('zgapp-drafts', JSON.stringify(Object.fromEntries(Object.entries(all).slice(-60)))); } catch {}
}
/** A short name for a text (the app's String.hashCode), which is no longer than a number. */
const nameOf = (t) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return 'd' + h; };

/**
 * Texts to copy: ordinary letters and whole lines on a sheet of its own, a pen to change them, Share, and one big Copy.
 * [ready] is false while the answer is still being written: the sheet is there already, its buttons come at the end.
 */
export function draftBoxes(body, ready) {
  for (const pre of body.querySelectorAll('pre')) {
    const code = pre.querySelector('code'); if (!code || pre.closest('.code-card, .copybox')) continue;
    const lang = langOf(code), src = code.textContent.replace(/\n$/, ''); if (!isDraft(lang, src)) continue;
    const written = draftText(src), key = nameOf(written); let text = drafts()[key] ?? written, field = null;
    const card = document.createElement('div'); card.className = 'copybox';
    card.innerHTML = `<div class="cb-head"><span>${A.esc(L('Draft', 'စာမူ', 'Draft'))}${PLAIN.test(lang) ? '' : ' · ' + A.esc(lang)}</span></div><div class="cb-text"></div>`;
    const page = card.querySelector('.cb-text'); page.textContent = text; pre.replaceWith(card);
    if (!ready) { card.classList.add('writing'); continue; }
    const button = (icon, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn'; b.innerHTML = icon; b.title = label; b.setAttribute('aria-label', label); b.onclick = fn; card.firstChild.append(b); return b; };
    const show = (editing) => { card.classList.toggle('editing', editing); pen.innerHTML = editing ? IC.ok : IC.pen; const l = editing ? L('Done', 'ပြီးပြီ', 'Zo') : L('Edit', 'ပြင်', 'Khel'); pen.title = l; pen.setAttribute('aria-label', l); };
    const keep = () => { text = field.value.trim() ? field.value : written; field.replaceWith(page); field = null; page.textContent = text; keepDraft(key, text === written ? null : text); show(false); };
    const grow = () => { field.style.height = 'auto'; field.style.height = field.scrollHeight + 'px'; };
    const pen = button(IC.pen, '', () => {
      if (field) { keep(); return; }
      field = document.createElement('textarea'); field.className = 'cb-text'; field.value = text; field.oninput = grow; page.replaceWith(field); grow(); field.focus({ preventScroll: true }); show(true);
    });
    show(false);
    button(IC.share, L('Share', 'မျှဝေ', 'Hawmsawn'), () => { const t = field ? field.value : text; if (navigator.share) navigator.share({ text: t }).catch(() => {}); else navigator.clipboard.writeText(t).then(() => A.toast?.(L('Copied', 'ကူးပြီး', 'Copy zo'))).catch(() => {}); });
    const big = document.createElement('button'); big.type = 'button'; big.className = 'cb-copy';
    const say = (done) => { big.innerHTML = `${done ? IC.ok : IC.copy}<span>${A.esc(done ? L('Copied', 'ကူးပြီး', 'Copy zo hi') : L('Copy', 'ကူးယူရန်', 'Copy'))}</span>`; }; say(false);
    let timer; big.onclick = () => { if (field) keep(); navigator.clipboard.writeText(text).then(() => { say(true); clearTimeout(timer); timer = setTimeout(() => say(false), 1800); }).catch(() => {}); };
    card.append(big);
  }
}

// Generative mini-apps: an answer's ```miniapp block runs as a small tool, locked down (no network, no app access).
const MINI_CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:">`;
const MINI_SIZE = `<script>(()=>{const p=()=>parent.postMessage({zgMini:1,h:Math.ceil(document.body.getBoundingClientRect().bottom+parseFloat(getComputedStyle(document.body).marginBottom||0))},'*');addEventListener('load',p);new ResizeObserver(p).observe(document.body);})()<\/script>`;
export function miniDoc(src) {
  const head = MINI_CSP + '<meta name="viewport" content="width=device-width,initial-scale=1">';
  const doc = /<head[^>]*>/i.test(src) ? src.replace(/<head[^>]*>/i, (m) => m + head) : head + src;
  return /<\/body>/i.test(doc) ? doc.replace(/<\/body>/i, MINI_SIZE + '</body>') : doc + MINI_SIZE;
}
function miniApp(pre, src) {
  const card = document.createElement('div'); card.className = 'code-card mini';
  const head = document.createElement('div'); head.className = 'cc-head';
  head.innerHTML = `<span class="cc-name">${A.esc(L('Mini-app', 'Mini-app', 'Mini-app'))}</span>`;
  const btn = (icon, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${icon}<span>${A.esc(label)}</span>`; b.title = label; b.onclick = fn; head.append(b); return b; };
  pre.replaceWith(card); card.append(head);
  const done = /<\/(html|body|script)>\s*$/i.test(src.trim()) || /<\/html>/i.test(src);
  if (!done) { card.append(Object.assign(document.createElement('p'), { className: 'muted shimmer mini-wait', textContent: L('Building the mini-app…', 'Mini-app တည်ဆောက်နေ…', 'Mini-app bawl lai…') })); return; }
  const f = document.createElement('iframe'); f.className = 'mini-frame'; f.title = 'Mini-app';
  f.setAttribute('sandbox', 'allow-scripts allow-forms'); // no same-origin: it cannot reach the app or the account
  f.srcdoc = miniDoc(src);
  const on = (e) => { if (!f.isConnected) { removeEventListener('message', on); return; } if (e.source === f.contentWindow && e.data?.zgMini) f.style.height = Math.min(Math.max(+e.data.h || 0, 160), 900) + 'px'; };
  addEventListener('message', on);
  card.append(f);
  btn(IC.run, L('Restart', 'ပြန်စ', 'Kipat kik'), () => { f.srcdoc = miniDoc(src); });
  btn(IC.eye, L('Code', 'Code', 'Code'), () => { if (pre.isConnected) pre.remove(); else card.append(pre); });
  btn(IC.dl, 'Download', () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([src], { type: 'text/html' }));
    a.download = 'mini-app.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  });
}

function outBox(card) {
  let o = card.querySelector('.cc-out'); if (!o) { o = document.createElement('div'); o.className = 'cc-out'; card.append(o); }
  return o;
}
function preview(card, src, lang) {
  const o = outBox(card); o.innerHTML = '';
  const f = document.createElement('iframe'); f.className = 'cc-frame';
  f.setAttribute('sandbox', 'allow-scripts'); // no same-origin: the page cannot reach the app or the account
  f.srcdoc = lang === 'svg' && !/<html/i.test(src) ? `<body style="margin:0;display:grid;place-items:center;min-height:100vh">${src}</body>` : src;
  o.append(f);
}
function runJs(card, src) {
  const o = outBox(card); o.innerHTML = `<pre class="cc-log">…</pre>`;
  const log = o.querySelector('.cc-log');
  const id = Math.random().toString(36).slice(2);
  const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.style.display = 'none';
  const lines = [];
  const done = (fix) => {
    removeEventListener('message', on); f.remove();
    log.textContent = lines.join('\n') || L('(no output)', '(output မရှိ)', '(output om lo)');
    if (fix) { const b = document.createElement('button'); b.className = 'cc-fix'; b.textContent = L('Fix this error', 'ဒီ error ကို ပြင်ပေး', 'Hih error bawlpha in'); b.onclick = () => O.send(`This code fails with:\n${fix}\n\n\`\`\`js\n${src.slice(0, 6000)}\n\`\`\`\nFind the cause and show the fix.`); o.append(b); }
  };
  const on = (e) => {
    if (e.source !== f.contentWindow || e.data?.id !== id) return;
    if (e.data.t === 'log') lines.push(e.data.v);
    if (e.data.t === 'err') { lines.push('❌ ' + e.data.v); done(e.data.v); }
    if (e.data.t === 'end') done();
  };
  addEventListener('message', on);
  const boot = `<script>const id=${JSON.stringify(id)};const send=(t,v)=>parent.postMessage({id,t,v},'*');
const fmt=(a)=>a.map(x=>{try{return typeof x==='string'?x:JSON.stringify(x,null,1)}catch{return String(x)}}).join(' ');
console.log=console.info=console.warn=(...a)=>send('log',fmt(a));console.error=(...a)=>send('log','⚠ '+fmt(a));
addEventListener('error',e=>send('err',e.message));addEventListener('unhandledrejection',e=>send('err',String(e.reason)));
<\/script><script>(async()=>{try{${src.replace(/<\/script/gi, '<\\/script')}\n}catch(e){send('err',e.message);return}send('end')})()<\/script>`;
  f.srcdoc = boot; document.body.append(f);
  setTimeout(() => { if (f.isConnected) { lines.push(L('⏱ Stopped after 5 seconds', '⏱ ၅ စက္ကန့်ပြည့်လို့ ရပ်လိုက်ပြီ', '⏱ Seconds 5 ah tawp')); done(); } }, 5000);
}

// ---------- Python: Pyodide in one hidden sandboxed frame, kept warm after the first run ----------
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
let pyFrame = null, pyReady = null;
function pyHost() {
  if (pyReady) return pyReady;
  pyReady = new Promise((ok, bad) => {
    pyFrame = document.createElement('iframe'); pyFrame.setAttribute('sandbox', 'allow-scripts'); pyFrame.style.display = 'none';
    pyFrame.srcdoc = `<script src="${PYODIDE}pyodide.js"><\/script><script>
let py;
const ready = (typeof loadPyodide === 'function' ? loadPyodide({ indexURL: ${JSON.stringify(PYODIDE)} }) : Promise.reject(new Error('offline'))).then((p) => { py = p; parent.postMessage({ t: 'ready' }, '*'); }).catch((e) => parent.postMessage({ t: 'fail', v: String(e) }, '*'));
addEventListener('message', async (e) => {
  const { id, code } = e.data || {}; if (!id) return;
  const send = (t, v) => parent.postMessage({ id, t, v }, '*');
  await ready; if (!py) return send('err', 'Python could not load');
  py.setStdout({ batched: (s) => send('log', s) }); py.setStderr({ batched: (s) => send('log', '⚠ ' + s) });
  try { await py.loadPackagesFromImports(code); const r = await py.runPythonAsync(code); if (r !== undefined && r !== null) send('log', String(r)); send('end'); }
  catch (err) { send('err', String(err.message || err).split('\\n').filter(Boolean).slice(-3).join('\\n')); }
});
<\/script>`;
    const on = (e) => { if (e.source !== pyFrame.contentWindow) return; if (e.data?.t === 'ready') { removeEventListener('message', on); pyFrame.dataset.ok = '1'; ok(); } if (e.data?.t === 'fail') { removeEventListener('message', on); pyReady = null; pyFrame.remove(); bad(new Error(e.data.v)); } };
    addEventListener('message', on);
    document.body.append(pyFrame);
    setTimeout(() => { if (pyFrame && !pyFrame.dataset.ok) on({ source: pyFrame.contentWindow, data: { t: 'fail', v: 'timeout' } }); }, 45000);
  });
  return pyReady;
}
async function runPy(card, src) {
  const o = outBox(card); o.innerHTML = `<pre class="cc-log"></pre>`;
  const log = o.querySelector('.cc-log');
  log.textContent = pyFrame ? '…' : L('Starting Python (first time takes a few seconds)…', 'Python စတင်နေ (ပထမဆုံးအကြိမ် စက္ကန့်အနည်းငယ်)…', 'Python kipan (a masa in second tawm)…');
  try { await pyHost(); } catch (e) { log.textContent = '❌ ' + L('Python could not start. Check the internet and try again.', 'Python မစနိုင်ပါ။ Internet စစ်ပြီး ထပ်စမ်းပါ။', 'Python kipan thei lo. Internet en in, sin kik in.'); return; }
  const id = Math.random().toString(36).slice(2), lines = [];
  let timer;
  const done = (fix) => {
    clearTimeout(timer); removeEventListener('message', on);
    log.textContent = lines.join('\n') || L('(no output)', '(output မရှိ)', '(output om lo)');
    if (fix) { const b = document.createElement('button'); b.className = 'cc-fix'; b.textContent = L('Fix this error', 'ဒီ error ကို ပြင်ပေး', 'Hih error bawlpha in'); b.onclick = () => O.send(`This Python code fails with:\n${fix}\n\n\`\`\`python\n${src.slice(0, 6000)}\n\`\`\`\nFind the cause and show the fix.`); o.append(b); }
  };
  const on = (e) => {
    if (e.source !== pyFrame?.contentWindow || e.data?.id !== id) return;
    if (e.data.t === 'log') { lines.push(e.data.v); log.textContent = lines.join('\n'); }
    if (e.data.t === 'err') { lines.push('❌ ' + e.data.v); done(e.data.v); }
    if (e.data.t === 'end') done();
  };
  addEventListener('message', on);
  log.textContent = '…';
  pyFrame.contentWindow.postMessage({ id, code: src }, '*');
  // A runaway loop: stop waiting and reset the frame so the next run starts clean.
  timer = setTimeout(() => { lines.push(L('⏱ Stopped after 30 seconds', '⏱ ၃၀ စက္ကန့်ပြည့်လို့ ရပ်လိုက်ပြီ', '⏱ Seconds 30 ah tawp')); done(); pyFrame?.remove(); pyFrame = null; pyReady = null; }, 30000);
}
