// Code cards for answers: file name or language on top, syntax colours, line numbers,
// Copy, Download, Run (JavaScript, in a sandboxed frame), Preview (HTML/SVG) and Explain.
let A, O;
export function initCode(helpers, opts) { A = helpers; O = opts; }
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const S = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const IC = {
  copy: S('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  dl: S('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  run: S('<path d="M8 5v14l11-7z"/>'),
  eye: S('<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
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

export function codeCards(body) {
  for (const pre of body.querySelectorAll('pre')) {
    const code = pre.querySelector('code'); if (!code || pre.closest('.code-card')) continue;
    const lang = ([...code.classList].find((c) => c.startsWith('language-')) || '').slice(9).toLowerCase();
    const src = code.textContent.replace(/\n$/, '');
    const file = fileName(src);
    const card = document.createElement('div'); card.className = 'code-card';
    const head = document.createElement('div'); head.className = 'cc-head';
    head.innerHTML = `<span class="cc-name">${A.esc(file || lang || 'code')}</span>`;
    const btn = (icon, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${icon}<span>${A.esc(label)}</span>`; b.title = label; b.onclick = fn; head.append(b); return b; };
    const isWeb = ['html', 'svg', 'xml'].includes(lang) && /<(html|body|div|svg|canvas|script|style|h1|p)\b/i.test(src);
    const isJs = ['js', 'javascript'].includes(lang) && !/\b(require\(|import\s.+from|process\.|fs\.)/.test(src);
    if (isWeb) btn(IC.eye, L('Preview', 'ကြည့်', 'En'), () => preview(card, src, lang));
    if (isJs) btn(IC.run, 'Run', () => runJs(card, src));
    btn(IC.ask, L('Explain', 'ရှင်းပြ', 'Genna'), () => O.send(L(`Explain this code line by line, simply:\n\`\`\`${lang}\n${src.slice(0, 6000)}\n\`\`\``, `ဒီ code ကို တစ်ကြောင်းချင်း လွယ်လွယ် ရှင်းပြပါ:\n\`\`\`${lang}\n${src.slice(0, 6000)}\n\`\`\``, `Hih code a kam khat ciat in baihtakin gen in:\n\`\`\`${lang}\n${src.slice(0, 6000)}\n\`\`\``)));
    btn(IC.dl, 'Download', () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([src], { type: 'text/plain' }));
      a.download = file ? file.split('/').pop() : `code.${EXT[lang] || 'txt'}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    });
    const cp = btn(IC.copy, 'Copy', () => navigator.clipboard.writeText(src).then(() => { cp.classList.add('ok'); setTimeout(() => cp.classList.remove('ok'), 1200); }).catch(() => {}));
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
