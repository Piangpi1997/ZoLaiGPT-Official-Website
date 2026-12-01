// ZoLaiGPT web app (/app/) — installable on iPhone, iPad and any phone.
// Same Firebase account and same AI server as the Android app: requests go to
// /api/* on this site (functions/api), which passes them to the AI server with
// the user's own Firebase ID token. The server checks sign-in, plan and credits.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup,
  GoogleAuthProvider, signOut,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

// Public web client configuration (the same as /assets/js/auth.js) — not a secret.
const firebaseConfig = {
  apiKey: 'AIzaSyDRo3HIpnVA_L3vI5WSm9UiYJFfvGuCy-E',
  authDomain: 'myapplication-8e3f3a00.firebaseapp.com',
  projectId: 'myapplication-8e3f3a00',
  storageBucket: 'myapplication-8e3f3a00.firebasestorage.app',
  messagingSenderId: '84612259794',
  appId: '1:84612259794:web:7771c5c8a94b7d3006320b',
};
import { initFeatures, openLive, openBible, openPdf, closeView } from './features.js?v=3';
const auth = getAuth(initializeApp(firebaseConfig));

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};

// ---------- Language ----------
const T = {
  en: {},
  my: {
    tagline: 'Zomi၊ မြန်မာ၊ English ပြောတတ်တဲ့ AI', google: 'Google နဲ့ ဝင်မယ်', or: 'သို့မဟုတ်', login: 'ဝင်မယ်',
    gmailOnly: '@gmail.com အကောင့်ကို သုံးပါ။ အကောင့်မရှိသေးဘူးလား?', createAccount: 'အကောင့်ဖွင့်မယ်',
    askAnything: 'Zomi၊ မြန်မာ ဒါမှမဟုတ် English နဲ့ ဘာမဆို မေးပါ', mistakes: 'Zolai GPT က AI ဖြစ်လို့ မှားနိုင်ပါတယ်။',
    newChat: 'Chat အသစ်', live: 'Live', bible: 'သမ္မာကျမ်းစာ', pdf: 'PDF ဘာသာပြန်', plans: 'Plan နဲ့ Credits', android: 'Android app', chats: 'Chat များ', 'Ask Zolai GPT': 'Zolai GPT ကို မေးပါ',
    Copy: 'Copy', Copied: 'Copy ပြီးပါပြီ', Share: 'မျှဝေ', Retry: 'ပြန်ကြိုးစား', Sources: 'ရင်းမြစ်များ', Delete: 'ဖျက်',
    'Choose a model': 'Model ရွေးပါ', 'Plans & credits': 'Plan နဲ့ Credits', 'credits left': 'credits ကျန်',
    'Needs a paid plan': 'Plan ဝယ်ရန် လို', 'How to pay': 'ငွေပေးချေနည်း', 'Send the screenshot on WhatsApp': 'Screenshot ကို WhatsApp ပို့ပါ',
    'Signing in…': 'ဝင်နေပါတယ်…', 'Thinking…': 'စဉ်းစားနေတယ်…',
    installIos: 'iPhone မှာ App အဖြစ် ထည့်ရန်: အောက်က <b>Share</b> {share} ကို နှိပ်ပြီး <b>Add to Home Screen</b> ကို ရွေးပါ။',
    installBtn: 'Home screen မှာ App အဖြစ် ထည့်မယ်',
    noCredits: 'Credits ကုန်သွားပါပြီ။ Plan ဝယ် ဒါမှမဟုတ် Top-up လုပ်ပါ။', seePlans: 'Plan တွေ ကြည့်မယ်',
    signedOut: 'Sign-in သက်တမ်းကုန်သွားလို့ ပြန်ဝင်ပေးပါ။', failed: 'အဖြေ မရပါ။ အင်တာနက် စစ်ပြီး ပြန်ကြိုးစားပါ။',
  },
  zom: {
    tagline: 'Zomi, Kawl leh English pau thei AI', google: 'Google tawh pai suak', or: 'ahih kei leh', login: 'Lut in',
    gmailOnly: '@gmail.com account zang in. Account na neih loh leh?', createAccount: 'Account bawl in',
    askAnything: 'Zomi, Kawl ahih kei leh English in bang hiam dong in', mistakes: 'Zolai GPT pen AI hi a, a khial thei hi.',
    newChat: 'Houlimna thak', live: 'Live', bible: 'Lai Siangtho', pdf: 'PDF letna', plans: 'Plan te', android: 'Android app', chats: 'Houlimna te', 'Ask Zolai GPT': 'Zolai GPT dong in',
    Copy: 'Copy', Copied: 'Copy zo hi', Share: 'Hawmsawn', Sources: 'A bulpi te', Delete: 'Phiat',
    'Plans & credits': 'Plan te leh credits', 'See plans': 'Plan te en in',
    installIos: 'iPhone ah App bang in koih nadingin: a nuai a <b>Share</b> {share} nuai in <b>Add to Home Screen</b> teel in.',
    installBtn: 'Home screen ah App bang in koih in',
  },
};
let lang = store.get('zgapp-lang', null) || (/^my\b/i.test(navigator.language) ? 'my' : 'en');
const t = (k) => (T[lang] && T[lang][k]) || k;
const AI_LANG = { en: 'English', my: 'Burmese', zom: 'Zomi (Tedim)' };
const DEFAULT_TEXT = {
  tagline: 'AI that speaks Zomi, Burmese and English.', google: 'Continue with Google', or: 'or', login: 'Log in',
  gmailOnly: 'Use a @gmail.com account. New here?', createAccount: 'Create an account', askAnything: 'Ask anything, in Zomi, Burmese or English',
  mistakes: 'Zolai GPT is AI and can make mistakes.', newChat: 'New chat', live: 'Live', bible: 'Bible', pdf: 'Translate PDF', plans: 'Plans & credits', android: 'Android app', chats: 'Chats',
  installIos: 'Add ZoLaiGPT to your iPhone: tap <b>Share</b> {share} below, then <b>Add to Home Screen</b>.', installBtn: 'Install ZoLaiGPT on this phone',
  noCredits: 'You are out of credits. Get a plan or a top-up to keep going.', seePlans: 'See plans',
  signedOut: 'Your sign-in expired. Please sign in again.', failed: 'Could not get an answer. Check your connection and try again.',
};
const tx = (k) => (T[lang] && T[lang][k]) || DEFAULT_TEXT[k] || k;
function applyLang() {
  document.documentElement.lang = lang === 'my' ? 'my' : lang === 'zom' ? 'ctd' : 'en';
  document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = tx(n.dataset.t); });
  $('#input').placeholder = t('Ask Zolai GPT');
  document.querySelectorAll('[data-lang-row]').forEach((row) => {
    row.innerHTML = '';
    for (const [code, label] of [['en', 'Eng'], ['my', 'Myan'], ['zom', 'Zom']]) {
      const b = el('button', null, label); b.type = 'button'; b.setAttribute('aria-pressed', String(code === lang));
      b.onclick = () => { lang = code; store.set('zgapp-lang', lang); applyLang(); renderSuggest(); showInstall(); };
      row.append(b);
    }
  });
}

// ---------- Toast ----------
let toastTimer;
function toast(msg) { const n = $('#toast'); n.textContent = msg; n.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => n.classList.remove('show'), 2200); }

// ---------- Auth ----------
let user = null;
async function token(force = false) { return user ? user.getIdToken(force) : ''; }
function show(id) { for (const s of ['splash', 'login', 'main']) $('#' + s).hidden = s !== id; }
function loginStatus(msg, err) { const s = $('#loginStatus'); s.textContent = msg || ''; s.classList.toggle('err', !!err); }
function authError(e) {
  const c = e?.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Email or password is wrong.';
  if (c.includes('popup-blocked')) return 'The sign-in window was blocked. Allow pop-ups, or log in with email and password.';
  if (c.includes('popup-closed')) return 'The Google window was closed before finishing.';
  if (c.includes('network')) return 'Network problem. Check your connection.';
  if (c.includes('too-many')) return 'Too many tries. Wait a few minutes.';
  return e?.message || 'Sign-in failed. Try again.';
}
$('#google').onclick = async () => {
  loginStatus(t('Signing in…'));
  try { await signInWithPopup(auth, new GoogleAuthProvider()); loginStatus(''); }
  catch (e) { loginStatus(authError(e), true); }
};
$('#emailForm').onsubmit = async (ev) => {
  ev.preventDefault();
  const email = $('#email').value.trim(), pw = $('#password').value;
  if (!email || !pw) return loginStatus('Enter your email and password.', true);
  loginStatus(t('Signing in…'));
  try { await signInWithEmailAndPassword(auth, email, pw); loginStatus(''); }
  catch (e) { loginStatus(authError(e), true); }
};
$('#signOut').onclick = async () => { closeDrawer(); await signOut(auth); };

onAuthStateChanged(auth, (u) => {
  user = u || null;
  if (!user) { show('login'); return; }
  show('main');
  const name = user.displayName || (user.email || '').split('@')[0];
  $('#meName').textContent = name; $('#meEmail').textContent = user.email || '';
  const av = $('#avatar');
  if (user.photoURL) { av.style.backgroundImage = `url("${user.photoURL.replace(/"/g, '')}")`; av.textContent = ''; } else av.textContent = (name[0] || '?').toUpperCase();
  $('#hello').textContent = (lang === 'my' ? 'မင်္ဂလာပါ ' : lang === 'zom' ? 'Chibai ' : 'Hi ') + (user.displayName || name).split(' ')[0] + '!';
  loadChats(); openChat(null); loadCredits(); showInstall();
});

// ---------- Credits & models ----------
let credits = null;
const MODELS = [
  { id: 'auto', name: 'Auto', icon: '✨', desc: { en: 'Picks the best model for each question', my: 'မေးခွန်းအလိုက် အကောင်းဆုံး model ရွေးပေး', zom: 'Dotna ading model hoih pen teel' } },
  { id: 'fast', name: 'Fast', icon: '⚡', desc: { en: 'Everyday questions, translations', my: 'နေ့စဉ်မေးခွန်း၊ ဘာသာပြန်', zom: 'Nikhua dotna, letkhiatna' } },
  { id: 'thinking', name: 'Thinking', icon: '🧠', desc: { en: 'Maths, code and analysis', my: 'သင်္ချာ၊ code၊ ခွဲခြမ်းစိတ်ဖြာ', zom: 'Sanzat, code leh kantelna' } },
  { id: 'pro', name: 'Pro', icon: '✦', desc: { en: 'Study, writing and long files', my: 'စာလေ့လာ၊ စာရေး၊ ရှည်လျားတဲ့ ဖိုင်', zom: 'Laisim, laigelh leh file sau' } },
  { id: 'gpt', name: 'GPT Pro', icon: '◎', desc: { en: 'Our most capable model', my: 'အထက်တန်းအကျဆုံး ဉာဏ်ရည်', zom: 'Model hoih pen' } },
];
let mode = store.get('zgapp-mode', 'auto');
function allowed(id) {
  if (id === 'auto' || !credits || credits.unlimited) return true;
  const plan = (credits.plans || []).find((p) => p.id === credits.plan);
  return !plan || (plan.models || []).includes(id);
}
function setModelLabel() { $('#modelName').textContent = MODELS.find((m) => m.id === mode)?.name || 'Auto'; }
async function api(path, opts = {}) {
  const go = async (force) => fetch('/api' + path, { ...opts, headers: { ...(opts.headers || {}), authorization: 'Bearer ' + (await token(force)) } });
  let res = await go(false);
  if (res.status === 401) res = await go(true);
  return res;
}
async function loadCredits() {
  try {
    const r = await api('/app/credits');
    if (!r.ok) return;
    credits = await r.json();
    if (!allowed(mode)) { mode = 'auto'; store.set('zgapp-mode', mode); }
    setModelLabel();
    $('#dCredits').textContent = credits.unlimited ? '∞' : (credits.left ?? 0).toLocaleString();
  } catch { /* offline: keep going */ }
}
$('#modelBtn').onclick = () => {
  const body = el('div');
  body.append(el('h3', null, esc(t('Choose a model'))));
  for (const m of MODELS) {
    const ok = allowed(m.id);
    const b = el('button', 'opt' + (m.id === mode ? ' on' : ''),
      `<span class="ic">${m.icon}</span><span class="tx"><b>${esc(m.name)}</b><span>${esc(m.desc[lang] || m.desc.en)}</span></span>${ok ? '' : `<span class="lock">🔒 ${esc(t('Needs a paid plan'))}</span>`}`);
    b.onclick = () => {
      if (!ok) { openPlans(); return; }
      mode = m.id; store.set('zgapp-mode', mode); setModelLabel(); closeSheet();
    };
    body.append(b);
  }
  openSheet(body);
};

// ---------- Plans ----------
function money(v, cur) { const n = Number(v) || 0; return (cur === 'USD' || !cur ? '$' : cur + ' ') + (Number.isInteger(n) ? n : n.toFixed(2)); }
async function openPlans() {
  closeDrawer();
  const body = el('div');
  body.append(el('h3', null, esc(t('Plans & credits'))));
  openSheet(body, 'plans-sheet');
  if (!credits) await loadCredits();
  if (!credits) { body.append(el('p', 'muted', esc(tx('failed')))); return; }
  const c = credits, cur = c.payment?.currency || 'USD';
  const off = c.promo?.percent || 0;
  const disc = (p) => off ? Math.round(p * (100 - off)) / 100 : p;
  const planName = (c.plans || []).find((p) => p.id === c.plan)?.name || (c.plan || 'free').replace(/^./, (x) => x.toUpperCase());
  body.append(el('div', 'credit-card', `<div><div class="n">${c.unlimited ? '∞' : (c.left ?? 0).toLocaleString()}</div><div style="font-size:19px;margin-top:4px">${esc(t('credits left'))}</div><span class="plan-pill">${esc(planName)}${c.planUntil ? ' · ' + new Date(c.planUntil).toLocaleDateString() : c.plan === 'free' ? ' · refills on the 1st' : ''}</span></div><div class="coin">🪙</div>`));
  if (c.promo) body.append(el('div', 'promo', `<div class="gift">🎁</div><div style="font-size:24px;font-weight:700">${esc(c.promo.label.replace(/·.*$/, '').trim() || 'Sale')}</div><div class="pct">${c.promo.percent}% off 🎄</div>${c.promo.until ? `<div style="font-size:13px;color:#f4dfe3">Ends ${new Date(c.promo.until).toLocaleDateString()}</div>` : ''}`));
  let picked = null;
  const items = [...(c.plans || []).filter((p) => p.price > 0).map((p) => ({ ...p, kind: 'plan' })), ...(c.packs || []).map((p) => ({ ...p, kind: 'top-up' }))];
  const list = el('div');
  const draw = () => {
    list.innerHTML = '';
    for (const p of items) {
      const b = el('button', 'plan' + (picked === p ? ' on' : ''),
        `<span class="tx"><b>${esc(p.name)}</b><span>${p.credits.toLocaleString()} credits${p.days ? ' · ' + p.days + ' days' : ' · never expire'}</span></span><span class="pr">${off ? `<s>${money(p.price, cur)}</s>` : ''}<b>${money(disc(p.price), cur)}</b></span>`);
      b.onclick = () => { picked = p; draw(); };
      list.append(b);
    }
  };
  picked = items.find((p) => p.id === 'pro') || items[0]; draw();
  body.append(list);
  body.append(el('h3', null, esc(t('How to pay'))));
  body.append(el('ol', 'steps', `<li>Choose a plan above.</li><li>Pay with Touch 'n Go eWallet or PayPal — scan the QR, or save it and open it in your banking app.</li><li>Send the payment screenshot on WhatsApp.</li><li>Your credits are added after the payment is checked (usually within a few hours).</li>`));
  const methods = [];
  if (c.payment?.tng !== false) methods.push(['Touch \'n Go', '/app/pay/tng.jpg']);
  if (c.payment?.paypal !== false) methods.push(['PayPal', '/app/pay/paypal.jpg']);
  if (methods.length) {
    const tabs = el('div', 'pay-tabs'); const img = el('img', 'qr-img'); img.alt = 'Payment QR';
    methods.forEach(([name, src], i) => {
      const b = el('button', null, esc(name)); b.type = 'button';
      b.onclick = () => { tabs.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); img.src = src; };
      tabs.append(b); if (i === 0) { b.setAttribute('aria-pressed', 'true'); img.src = src; }
    });
    body.append(tabs, img);
    if (c.payment?.paypalLink) { const a = el('a', 'btn glass wide', 'Open PayPal'); a.href = c.payment.paypalLink; a.target = '_blank'; a.rel = 'noopener'; a.style.marginTop = '10px'; body.append(a); }
  }
  const wa = (c.payment?.whatsapp || '').replace(/^\+/, '');
  const btn = el('button', 'btn green wide', '💬 ' + esc(t('Send the screenshot on WhatsApp'))); btn.style.marginTop = '14px';
  btn.disabled = !wa;
  btn.onclick = () => {
    const p = picked;
    const msg = `Hello! I paid for ZoLaiGPT.\n${p ? `${p.kind === 'plan' ? 'Plan' : 'Top-up'}: ${p.name} (${p.credits.toLocaleString()} credits) — ${money(disc(p.price), cur)}\n` : ''}My account: ${user?.email || ''}\nPayment screenshot attached.`;
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  };
  body.append(btn);
  if (c.payment?.note) body.append(el('p', 'muted', esc(c.payment.note)));
}
$('#dPlans').onclick = openPlans;

// ---------- Sheet & drawer ----------
function openSheet(content, cls = '') { $('#sheet').className = 'sheet ' + cls; $('#sheetBody').innerHTML = ''; $('#sheetBody').append(content); $('#sheetShade').hidden = false; requestAnimationFrame(() => $('#sheet').classList.add('open')); $('#sheet').scrollTop = 0; }
function closeSheet() { $('#sheet').classList.remove('open'); $('#sheetShade').hidden = true; }
$('#sheetShade').onclick = closeSheet;
function openDrawer() { renderChatList(); $('#drawer').classList.add('open'); $('#drawerShade').hidden = false; }
function closeDrawer() { $('#drawer').classList.remove('open'); $('#drawerShade').hidden = true; }
$('#menuBtn').onclick = openDrawer; $('#drawerShade').onclick = closeDrawer;
$('#newBtn').onclick = () => openChat(null);
$('#dNew').onclick = () => { closeDrawer(); openChat(null); };

// ---------- Chats (kept on this device, per account) ----------
let chats = [], current = null;
const chatKey = () => 'zgapp-chats-' + (user?.uid || 'x');
function loadChats() { chats = store.get(chatKey(), []); }
function saveChats() {
  chats.sort((a, b) => b.updated - a.updated);
  chats = chats.filter((c) => c.messages.length).slice(0, 60);
  // Photos are sent once; only small previews are kept. Made files live only while the page is open.
  for (const c of chats) for (const m of c.messages) { delete m.images; if (m.files) m.files = m.files.map(({ name, size }) => ({ name, size })); }
  // Keep storage small: drop old photo previews if the device is full.
  if (!store.set(chatKey(), chats)) { for (const c of chats) for (const m of c.messages) delete m.thumbs; store.set(chatKey(), chats); }
}
function openChat(id) {
  current = chats.find((c) => c.id === id) || { id: 'c' + Date.now().toString(36), title: '', messages: [], updated: Date.now() };
  renderMessages(); closeDrawer();
}
function renderChatList() {
  const list = $('#chatList'); list.innerHTML = '';
  for (const c of chats.filter((x) => x.messages.length)) {
    const row = el('div', 'chat-item' + (c === current ? ' active' : ''));
    const o = el('button', 'open', esc(c.title || 'Chat')); o.onclick = () => openChat(c.id);
    const d = el('button', 'icon-btn small', '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>');
    d.setAttribute('aria-label', t('Delete'));
    d.onclick = () => { if (!confirm(t('Delete') + '?')) return; chats = chats.filter((x) => x !== c); saveChats(); if (c === current) openChat(null); renderChatList(); };
    row.append(o, d); list.append(row);
  }
}

// ---------- Suggestions ----------
const SUGGEST = {
  en: [['📖', 'John 3:16'], ['🎄', 'Write a short Christmas program for our church'], ['🌐', 'Translate "God bless you" into Zomi and Burmese'], ['💡', 'Explain how AI works, simply']],
  my: [['📖', 'ယောဟန် ၃:၁၆'], ['🎄', 'ခရစ္စမတ်ပွဲအတွက် အစီအစဉ်လေး ရေးပေးပါ'], ['🌐', '"God bless you" ကို Zomi လို ဘာသာပြန်ပေးပါ'], ['💡', 'AI ဘယ်လို အလုပ်လုပ်လဲ လွယ်လွယ် ရှင်းပြပါ']],
  zom: [['📖', 'Johan 3:16'], ['🎄', 'Khrismas pawi ading program tawm khat gelh in'], ['🌐', '"God bless you" Kawl pau in let in'], ['💡', 'AI bangci sem ahi hiam, a baihlam in gen in']],
};
function renderSuggest() {
  const s = $('#suggest'); s.innerHTML = '';
  for (const [icon, text] of SUGGEST[lang] || SUGGEST.en) {
    const b = el('button', null, `<span>${icon}</span><span>${esc(text)}</span>`); b.onclick = () => send(text); s.append(b);
  }
}

// ---------- Rendering ----------
const ICON = {
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/></svg>',
  retry: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg>',
};
function md(text) {
  const html = window.marked ? window.marked.parse(text || '', { breaks: true, gfm: true }) : esc(text).replace(/\n/g, '<br>');
  const clean = window.DOMPurify ? window.DOMPurify.sanitize(html) : esc(text);
  return clean;
}
function scrollDown(force) { const s = $('#scroll'); if (force || s.scrollHeight - s.scrollTop - s.clientHeight < 200) s.scrollTop = s.scrollHeight; }
function renderMessages() {
  const box = $('#msgs'); box.innerHTML = '';
  $('#empty').hidden = !!current.messages.length;
  current.messages.forEach((m, i) => box.append(m.role === 'user' ? userNode(m) : botNode(m, i)));
  scrollDown(true);
}
function userNode(m) {
  const n = el('div', 'msg user');
  for (const src of m.thumbs || []) { const im = el('img'); im.src = src; im.alt = ''; n.append(im); }
  n.append(document.createTextNode(m.text || ''));
  return n;
}
function botNode(m, index) {
  const n = el('div', 'msg bot');
  n.append(el('div', 'bot-head', `<img src="/assets/brand/zolaigpt-mark-dark-512.webp" alt="">${m.model ? `<span>${esc(m.model)}</span>` : ''}`));
  const body = el('div', 'md');
  if (m.pending && !m.text) body.append(el('div', 'thinking', `<span class="dots"><span></span><span></span><span></span></span>${esc(t('Thinking…'))}`));
  else body.innerHTML = md(m.text);
  if (m.pending && m.text) body.classList.add('cursor');
  n.append(body);
  if (m.files?.length) {
    const f = el('div', 'files');
    for (const file of m.files) {
      const a = el('a', 'file', `<span class="ext">${esc((file.name.split('.').pop() || 'file').slice(0, 4).toUpperCase())}</span><span><b>${esc(file.name)}</b><br><span class="muted" style="font-size:13px">${Math.max(1, Math.round(file.size / 1024))} KB</span></span>`);
      if (file.url) { a.href = file.url; a.download = file.name; } f.append(a);
    }
    n.append(f);
  }
  if (m.error) {
    const e = el('div', 'err-box', esc(m.error));
    if (m.errorKind === 'credits') { const b = el('button', 'btn gold', esc(tx('seePlans'))); b.onclick = openPlans; e.append(el('br'), b); }
    else { const b = el('button', 'btn glass', esc(t('Retry'))); b.onclick = () => retry(index); e.append(el('br'), b); }
    n.append(e);
  }
  if (m.sources?.length) {
    const c = el('div', 'chips');
    for (const s of m.sources.slice(0, 8)) {
      let host = ''; try { host = new URL(s.url).hostname.replace(/^www\./, ''); } catch { continue; }
      const a = el('a', 'chip', `<img src="https://icons.duckduckgo.com/ip3/${esc(host)}.ico" alt="" loading="lazy" onerror="this.remove()">${esc(s.title || host)}`);
      a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; c.append(a);
    }
    n.append(c);
  }
  if (!m.pending && m.text) {
    const a = el('div', 'actions');
    const cp = el('button', 'icon-btn', ICON.copy); cp.setAttribute('aria-label', t('Copy'));
    cp.onclick = async () => { try { await navigator.clipboard.writeText(m.text); toast(t('Copied')); } catch { toast('Copy failed'); } };
    a.append(cp);
    if (navigator.share) { const sh = el('button', 'icon-btn', ICON.share); sh.setAttribute('aria-label', t('Share')); sh.onclick = () => navigator.share({ text: m.text }).catch(() => {}); a.append(sh); }
    if (index === current.messages.length - 1) { const r = el('button', 'icon-btn', ICON.retry); r.setAttribute('aria-label', t('Retry')); r.onclick = () => retry(index); a.append(r); }
    n.append(a);
  }
  if (!m.pending && m.followups?.length && index === current.messages.length - 1) {
    const f = el('div', 'fu');
    for (const q of m.followups.slice(0, 3)) { const b = el('button', null, esc(q)); b.onclick = () => send(q); f.append(b); }
    n.append(f);
  }
  return n;
}
function updateLast() {
  const box = $('#msgs'); const i = current.messages.length - 1;
  const node = botNode(current.messages[i], i);
  if (box.lastElementChild) box.replaceChild(node, box.lastElementChild); else box.append(node);
  scrollDown();
}

// ---------- Photos ----------
let pending = []; // {data, mimeType, thumb}
function shrink(file, max, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Not an image')); };
    img.src = url;
  });
}
$('#fileInput').onchange = async (ev) => {
  for (const f of [...ev.target.files].slice(0, 4 - pending.length)) {
    try {
      const big = await shrink(f, 1536, 0.85), thumb = await shrink(f, 240, 0.7);
      pending.push({ mimeType: 'image/jpeg', data: big.split(',')[1], thumb });
    } catch { toast('Could not read that photo'); }
  }
  ev.target.value = ''; drawAttach();
};
function drawAttach() {
  const row = $('#attachRow'); row.innerHTML = ''; row.hidden = !pending.length;
  pending.forEach((p, i) => { const d = el('div', 'th'); const im = el('img'); im.src = p.thumb; const x = el('button', null, '✕'); x.onclick = () => { pending.splice(i, 1); drawAttach(); }; d.append(im, x); row.append(d); });
  updateSend();
}

// ---------- Sending ----------
let controller = null;
const input = $('#input');
function updateSend() {
  const b = $('#sendBtn');
  const voice = !controller && !input.value.trim() && !pending.length;
  b.classList.toggle('stop', !!controller); b.classList.toggle('voice', voice);
  b.setAttribute('aria-label', controller ? 'Stop' : voice ? 'Live' : 'Send');
  b.innerHTML = controller ? '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>'
    : voice ? '<svg viewBox="0 0 24 24"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  b.disabled = false;
}
input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; updateSend(); });
input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#composer').requestSubmit(); } });
$('#composer').onsubmit = (e) => {
  e.preventDefault();
  if (controller) { controller.abort(); return; }
  if (!input.value.trim() && !pending.length) { openLive(); return; }
  send(input.value);
};

function send(text) {
  text = String(text || '').trim();
  if ((!text && !pending.length) || controller) return;
  const msg = { role: 'user', text, images: pending.map(({ mimeType, data }) => ({ mimeType, data })), thumbs: pending.map((p) => p.thumb) };
  pending = []; drawAttach();
  input.value = ''; input.style.height = 'auto';
  current.messages.push(msg);
  if (!current.title) current.title = (text || 'Photo').slice(0, 60);
  if (!chats.includes(current)) chats.unshift(current);
  current.updated = Date.now();
  $('#empty').hidden = true;
  $('#msgs').append(userNode(msg));
  ask();
}
function retry(index) {
  if (controller) return;
  current.messages.splice(index);
  if (!current.messages.length || current.messages[current.messages.length - 1].role !== 'user') return renderMessages();
  renderMessages(); ask();
}
async function ask() {
  const bot = { role: 'model', text: '', pending: true };
  current.messages.push(bot);
  $('#msgs').append(botNode(bot, current.messages.length - 1)); scrollDown(true);
  controller = new AbortController(); updateSend();
  const history = current.messages.slice(0, -1).map((m, i, all) => {
    const out = { role: m.role, text: m.text || '' };
    if (i === all.length - 1 && m.images?.length) out.images = m.images;
    return out;
  }).filter((m) => m.text || m.images);
  const now = new Date();
  const body = {
    messages: history, mode,
    context: {
      language: AI_LANG[lang], userName: user?.displayName || undefined,
      localTime: now.toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };
  let frame = 0;
  const paint = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; updateLast(); }); };
  try {
    const res = await api('/chat', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream' }, body: JSON.stringify(body), signal: controller.signal });
    if (!res.ok || !res.body) {
      const j = await res.json().catch(() => ({}));
      if (res.status === 402) { bot.error = j.message || tx('noCredits'); bot.errorKind = 'credits'; }
      else if (res.status === 401) bot.error = tx('signedOut');
      else bot.error = j.message || tx('failed');
    } else {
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
          if (event === 'text') { bot.text += d.t || ''; paint(); }
          else if (event === 'meta') { bot.model = d.model && /bible/i.test(d.model) ? d.model : mode === 'auto' ? '' : MODELS.find((m) => m.id === mode)?.name || ''; }
          else if (event === 'sources') { bot.sources = d.sources || []; paint(); }
          else if (event === 'file' && d.data) {
            const bytes = Uint8Array.from(atob(d.data), (ch) => ch.charCodeAt(0));
            (bot.files ||= []).push({ name: d.name, size: d.size, url: URL.createObjectURL(new Blob([bytes], { type: d.mime || 'application/octet-stream' })) });
            paint();
          } else if (event === 'error') { bot.error = d.message || tx('failed'); }
          else if (event === 'done') { bot.pending = false; updateLast(); }
          else if (event === 'followups') { bot.followups = d.questions || []; updateLast(); }
          else if (event === 'usage' && credits && Number.isFinite(d.left)) { credits.left = d.left; $('#dCredits').textContent = d.left.toLocaleString(); }
        }
      }
    }
  } catch (e) {
    if (e?.name !== 'AbortError') bot.error = tx('failed');
  }
  bot.pending = false;
  if (!bot.text && !bot.error && !bot.files) bot.error = tx('failed');
  controller = null; updateSend(); updateLast();
  current.updated = Date.now();
  saveChats();
  if (!credits?.unlimited) loadCredits();
}

// ---------- Install banner ----------
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; showInstall(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function showInstall() {
  const box = $('#install');
  if (standalone() || store.get('zgapp-install-closed', 0) > Date.now()) { box.hidden = true; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const share = '<span class="share"><svg viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5M5 11v10h14V11"/></svg></span>';
  if (ios) { box.querySelector('.install-text').innerHTML = tx('installIos').replace('{share}', share); box.hidden = false; }
  else if (deferredPrompt) {
    const tEl = box.querySelector('.install-text'); tEl.innerHTML = '';
    const b = el('button', 'btn gold', esc(tx('installBtn'))); b.style.minHeight = '40px';
    b.onclick = async () => { deferredPrompt.prompt(); await deferredPrompt.userChoice.catch(() => {}); deferredPrompt = null; box.hidden = true; };
    tEl.append(b); box.hidden = false;
  } else box.hidden = true;
}
$('#installClose').onclick = () => { store.set('zgapp-install-closed', Date.now() + 7 * 864e5); $('#install').hidden = true; };

// ---------- Live, Bible, PDF ----------
initFeatures({
  api, t, tx, lang: () => lang, toast, openPlans, el, esc, user: () => user, openSheet, closeSheet, closeView,
  ask: (text) => { if (current?.messages.length) openChat(null); send(text); },
});
for (const [id, fn] of [['dLive', openLive], ['dBible', openBible], ['dPdf', openPdf], ['qLive', openLive], ['qBible', openBible], ['qPdf', openPdf]]) {
  const b = document.getElementById(id); if (b) b.onclick = () => { closeDrawer(); fn(); };
}
$('#viewBack').onclick = closeView;

// ---------- Start ----------
applyLang(); renderSuggest(); setModelLabel(); updateSend();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).catch(() => {});
