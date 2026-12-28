// Zolai GPT web app (/app/) — the Android app's screens in the browser, installable
// on iPhone, iPad and any phone. Same Firebase account and same AI server as the
// app: requests go to /api/* on this site (functions/api), which passes them on
// with the user's own Firebase ID token. The server checks sign-in, plan and credits.
import { icon3 } from './icons3.js?v=136';
import { alarmNote, phoneAction, runTimer } from './phone.js?v=136';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup,
  GoogleAuthProvider, signOut, sendEmailVerification, reload,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initFeatures, openLive, openBible, openPdf, closeView, openView, readSSE, setNextTool } from './features.js?v=136';
import { initScreens, openDiscover, openPlansScreen, prefetchNews } from './screens.js?v=136';
import { toHtml as md } from './markdown.js?v=136';
import { renderMath } from './math.js?v=136';
import { clean, copyAnswer, spoken } from './clean.js?v=136';
import { initCode, codeCards, draftBoxes } from './code.js?v=136';
import { initOffline, openOffline, openVillage } from './offline.js?v=136';
import { initLearn, teach, suggestBetter } from './learn.js?v=136';
import { initLiveCards, addCard, cardsNode } from './livecards.js?v=136';
import { initLens, openLens } from './lens.js?v=136';
import { initWordCards } from './wordcards.js?v=136';
import { initNotebook, openNotebook, pin as pinNote, PIN_IC } from './notebook.js?v=136';
import { initMemory, openAskChats } from './memory.js?v=136';
import { initScrubber } from './scrubber.js?v=136';
import { initMore, openProfile, openGems, openAttach, popMenu, rowSheet, gemAvatar, IC } from './more.js?v=136';
import { openImageViewer, pictureTo } from './imgedit.js?v=136';
import { initTabs, renderTabbar, openMore, openCharacters, closeTabPages, currentCharacter, characterId, setOwner, meAvatar, meHandle, meAvatarOn, HUB, openHub } from './tabs.js?v=136';
import { mountCharacter } from './characters.js?v=136';
import { track } from './toolkit.js?v=136';
import { initGlass } from './glass.js?v=136';
import { initWear } from './wear.js?v=136';
import { applyTint } from './tints.js?v=136';
import { initPet, petAsk, petDone, petSpeak, petOrder, petChoice, petName, petPicture, FACE } from './pet.js?v=136';
import { initBond, record as bondRecord } from './bond.js?v=136';
import { initCard } from './card.js?v=136';
import { tngButton } from './tng.js?v=136';
import { initPlugins, openPlugins, enabledPlugins, afterConnect } from './plugins.js?v=136';
import { initPlatform, openGemStore, openTeams, openTelegram, openComputer, openAdmin, openMcp, openStudy, activeTeam, isAdmin, shareGem } from './platform.js?v=136';
import { stripTerms, takeTerms, wholeEnd, whileWriting, markCites, decorate } from './wikilinks.js?v=136';
import { initFollow } from './follow.js?v=136';
import { initLibrary, openLibrary, openProjects, openTeach, keepImage, moveToProject } from './library.js?v=136';
import { initAgent, learnOn, addMemories, memoryChanged, memorySwitches, syncChanged, chatDeleted, pullAll, runResearch, researchCard, runDueTasks, openTasks, runAgentTask, agentCard, draftCards, followJob, AGENT_TEMPLATES, knowledgeOn, openKnowledge } from './agent.js?v=136';

// Large pages that nobody sees at the start are loaded after it (or at once, when they are asked for), so the chat opens sooner.
const later = (file, setUp) => {
  let m; const load = () => m ||= import(file).then((x) => { setUp?.(x); return x; }, (e) => { m = null; throw e; });
  const page = (name) => (...a) => load().catch((e) => { console.error(e); toast(L3('No internet. Try again when you are online.', 'Internet မရှိပါ။ ပြန်ရရင် ထပ်စမ်းပါ။', 'Internet om lo hi. Sin kik in.')); }).then((x) => x?.[name](...a));
  page.load = load; return page;
};
const studio = later('./studio.js?v=136', (m) => m.initStudio(studioTools)), coding = later('./coding.js?v=136'), usagePage = later('./usage.js?v=136', (m) => m.initUsage(usageTools));
const [openInterpreter, openPodcast, openCanvas, openVideo, openMusic, openRumorCheck, openDocHelper, openFactCheck, openFamilyTree, openBibleClass, openDictionary, openAnalyze, openSermon, openElderLine] = ['Interpreter', 'Podcast', 'Canvas', 'Video', 'Music', 'RumorCheck', 'DocHelper', 'FactCheck', 'FamilyTree', 'BibleClass', 'Dictionary', 'Analyze', 'Sermon', 'ElderLine'].map((n) => studio('open' + n));
const openCodingClass = coding('openCodingClass'), openUsage = usagePage('openUsage');

// Public web client configuration (the same as /assets/js/auth.js) — not a secret.
const firebaseConfig = {
  apiKey: 'AIzaSyDRo3HIpnVA_L3vI5WSm9UiYJFfvGuCy-E',
  authDomain: 'myapplication-8e3f3a00.firebaseapp.com',
  projectId: 'myapplication-8e3f3a00',
  storageBucket: 'myapplication-8e3f3a00.firebasestorage.app',
  messagingSenderId: '84612259794',
  appId: '1:84612259794:web:7771c5c8a94b7d3006320b',
};
const auth = getAuth(initializeApp(firebaseConfig));

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24"${extra}>${d}</svg>`;
const I = {
  canvas: svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>'),
  podcast: svg('<path d="M12 3a4 4 0 0 0-4 4v4a4 4 0 0 0 8 0V7a4 4 0 0 0-4-4z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  like: svg('<path d="M7 11v9H4v-9zM7 11l4-7a2 2 0 0 1 3 2l-1 4h5.5a2 2 0 0 1 2 2.4l-1.3 6A2 2 0 0 1 17.2 20H7"/>'),
  dislike: svg('<path d="M17 13V4h3v9zM17 13l-4 7a2 2 0 0 1-3-2l1-4H5.5a2 2 0 0 1-2-2.4l1.3-6A2 2 0 0 1 6.8 4H17"/>'),
  retry: svg('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>'),
  copy: svg('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  share: svg('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4M8.2 13.2l7.6 4"/>'),
  listen: svg('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6.5" rx="2"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="2"/>'),
  stopListen: svg('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>'),
  download: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  dots: svg('<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>'),
  branch: svg('<path d="M6 3v6a6 6 0 0 0 6 6h6M14 11l4 4-4 4M6 21v-6"/>'),
  follow: svg('<path d="M6 4v8a3 3 0 0 0 3 3h10M15 11l4 4-4 4"/>'),
  wave: svg('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>'),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  stop: svg('<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  warn: svg('<path d="M12 4l9 16H3zM12 10v4M12 17.2v.3"/>', ' style="color:#e37400"'),
  trash: svg('<path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  image: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9 8.5"/>'),
  write: svg('<path d="M4 6h12M4 11h9M4 16h6"/><path d="M14.5 19.5l1-3.5 4.6-4.6a1.6 1.6 0 0 1 2.3 2.3L17.8 18.3z"/>'),
  learn: svg('<path d="M2.5 9L12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v5c3 2.5 8 2.5 11 0v-5M21.5 9v5"/>'),
  boost: svg('<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6zM18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8zM5.5 15l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/>'),
  trip: svg('<path d="M3 20h18M4.5 14.5l14-5.5a2 2 0 0 1 1.5 3.7L7 17.5l-3.5-1.5L4.5 13l2.5 1M9 10.5L7 5.5l2-.8 5 4"/>'),
  auto: svg('<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>'),
  bolt: svg('<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" fill="currentColor"/>'),
  think: svg('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
  star: svg('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="currentColor"/>'),
  gpt: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/>'),
  fable: svg('<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>'),
  analyze: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/><circle cx="16" cy="8" r="2.2"/>'),
  gem: svg('<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18"/>'),
  globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>'),
  phone: svg('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>'),
  out: svg('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'),
  plus: svg('<path d="M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6z"/>'),
};

// ---------- Language ----------
const T = {
  my: {
    meet: 'Zolai GPT နဲ့ တွေ့ဆုံပါ။', companion: 'သင့်ရဲ့ Zomi AI အဖော်။', google: 'Google နဲ့ ဆက်သွားမယ်', useEmail: 'Email သုံးမယ်', login: 'ဝင်မယ်',
    iAgree: 'ကျွန်ုပ် သဘောတူပါတယ်:', terms: 'Terms of Use', and: 'နဲ့', privacy: 'Privacy Policy', createAccount: 'အကောင့်ဖွင့်မယ်',
    gmailOnly: 'Zolai GPT က @gmail.com အကောင့်တွေအတွက် ဖြစ်ပါတယ်။', mistakes: 'Zolai GPT က AI ဖြစ်လို့ မှားနိုင်ပါတယ်။',
    home: 'ပင်မ', more: 'နောက်ထပ်', toolsTab: 'Tool များ', new: 'အသစ်', newChat: 'Chat အသစ်', searchChats: 'Chat ရှာမယ်', discover: 'သတင်း', gems: 'Gem များ', live: 'Live', bible: 'Tedim Bible', pdf: 'PDF ဘာသာပြန်', plans: 'Plan နဲ့ Credits', recent: 'မကြာသေးခင်က', settingsHelp: 'Setting နဲ့ အကူအညီ',
    'Ask Zolai GPT': 'Zolai GPT ကို မေးပါ', 'Search for chats': 'Chat ရှာမယ်', Copied: 'Copy ပြီးပါပြီ', Delete: 'ဖျက်', Retry: 'ပြန်ကြိုးစား', sources: 'ရင်းမြစ်', source: 'ရင်းမြစ်',
    'Models': 'Model များ', 'Plans & credits': 'Plan နဲ့ Credits', 'credits left': 'credits ကျန်', 'How to pay': 'ငွေပေးချေနည်း',
    'Send the screenshot on WhatsApp': 'Screenshot ကို WhatsApp ပို့ပါ', 'Signing in…': 'ဝင်နေပါတယ်…', 'Thinking…': 'စဉ်းစားနေတယ်…',
    'Listening…': 'နားထောင်နေတယ်…', 'Language': 'ဘာသာစကား', 'Sign out': 'ထွက်မယ်', 'Install the app': 'App အဖြစ် ထည့်မယ်', 'Android app': 'Android app',
    agreeFirst: 'အရင်ဆုံး Terms နဲ့ Privacy ကို သဘောတူကြောင်း အမှန်ခြစ်ပါ။',
    installIos: 'App အဖြစ် ထည့်ရန်: အောက်က <b>Share</b> {share} ကို နှိပ်ပြီး <b>Add to Home Screen</b> ကို ရွေးပါ။', installBtn: 'Home screen မှာ App အဖြစ် ထည့်မယ်',
    noCredits: 'Credits ကုန်သွားပါပြီ။ Plan ဝယ် ဒါမှမဟုတ် Top-up လုပ်ပါ။', seePlans: 'Plan တွေ ကြည့်မယ်',
    signedOut: 'Sign-in သက်တမ်းကုန်သွားလို့ ပြန်ဝင်ပေးပါ။', failed: 'Zolai GPT က ဒီမေးခွန်းကို မဖြေနိုင်ပါ။ ပြန်ကြိုးစားကြည့်ပါ။',
    proOnly: 'Read aloud က Pro plan အတွက်ပါ။',
  },
  zom: {
    home: 'Inn', more: 'A dang te', toolsTab: 'Tool te', new: 'Thak',
    meet: 'Zolai GPT tawh kimu in.', companion: 'Na Zomi AI lawmpa.', google: 'Google tawh pai suak', useEmail: 'Email zang', login: 'Lut in',
    iAgree: 'Ka pom hi:', terms: 'Zatdan thukhun', and: 'leh', privacy: 'Privacy Policy', createAccount: 'Account bawl in',
    gmailOnly: 'Zolai GPT pen @gmail.com account te adingin hi.', mistakes: 'Zolai GPT pen AI hi a, a khial thei hi.',
    newChat: 'Houlimna thak', searchChats: 'Houlimna zong', discover: 'Thuthak', gems: 'Gem te', live: 'Live', bible: 'Tedim Bible', pdf: 'PDF letna', plans: 'Plan te', recent: 'Tu-in', settingsHelp: 'Setting leh huhna',
    'Ask Zolai GPT': 'Zolai GPT dong in', 'Search for chats': 'Houlimna zong', Copied: 'Copy zo hi', Delete: 'Phiat', sources: 'a bulpi', source: 'a bulpi',
    'Plans & credits': 'Plan te leh credits', 'Language': 'Kampau', 'Sign out': 'Paikhia',
    installIos: 'iPhone ah App bang in koih nadingin: a nuai a <b>Share</b> {share} nuai in <b>Add to Home Screen</b> teel in.', installBtn: 'Home screen ah App bang in koih in',
    seePlans: 'Plan te en in', proOnly: 'Aw-in sim pen Pro adingin hi.',
  },
};
const EN = {
  meet: 'Meet Zolai GPT.', companion: 'Your Zomi AI companion.', google: 'Continue with Google', useEmail: 'Use email', login: 'Log in',
  iAgree: 'I agree to the', terms: 'Terms of Use', and: 'and', privacy: 'Privacy Policy', createAccount: 'Create an account',
  gmailOnly: 'Zolai GPT is for @gmail.com accounts.', mistakes: 'Zolai GPT is AI and can make mistakes.',
  home: 'Home', more: 'More', toolsTab: 'Tools', new: 'New', newChat: 'New chat', searchChats: 'Search chats', discover: 'Discover', gems: 'Gems', live: 'Live', bible: 'Tedim Bible', pdf: 'Translate PDF', plans: 'Plans & credits', recent: 'Recent', settingsHelp: 'Settings & help',
  sources: 'sources', source: 'source', agreeFirst: 'Tick the box to agree to the Terms and Privacy Policy first.',
  installIos: 'Add Zolai GPT to your iPhone: tap <b>Share</b> {share} below, then <b>Add to Home Screen</b>.', installBtn: 'Install Zolai GPT on this phone',
  noCredits: 'You are out of credits. Get a plan or a top-up to keep going.', seePlans: 'See plans',
  signedOut: 'Your sign-in expired. Please sign in again.', failed: 'Zolai GPT could not handle that request. Try rephrasing it.',
  proOnly: 'Read aloud is part of the Pro plan.',
};
let lang = store.get('zgapp-lang', null) || (/^my\b/i.test(navigator.language) ? 'my' : 'en');
const t = (k) => (T[lang] && T[lang][k]) || EN[k] || k;
const tx = t;
/** The words in the empty text field, on one line. On a narrow phone the letters get a little smaller first; only then the line ends in "…" (as in the app). */
let hintWords = '', hintPen = null;
function hint(words = hintWords) {
  if (!words) return;
  const field = $('#input'), look = getComputedStyle(field), full = parseFloat(look.fontSize); hintWords = words;
  field.placeholder = words; field.setAttribute('aria-label', words); field.style.removeProperty('--hint');
  const room = field.clientWidth - parseFloat(look.paddingLeft) - parseFloat(look.paddingRight); if (!(room > 0)) return;
  hintPen ||= document.createElement('canvas').getContext('2d');
  const wide = (text, size) => { hintPen.font = `${look.fontWeight} ${size}px ${look.fontFamily}`; return hintPen.measureText(text).width + 1; };
  const size = Math.max(13.5, Math.min(full, Math.floor(full * room / wide(words, full) * 10) / 10)); if (size < full) field.style.setProperty('--hint', size + 'px');
  // Whole letters only: a Burmese letter and its signs stay together.
  if (wide(words, size) > room) { const letters = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter(lang === 'my' ? 'my' : 'en').segment(words)].map((x) => x.segment) : [...words]; while (letters.length > 1 && wide(letters.join('').trimEnd() + '…', size) > room) letters.pop(); field.placeholder = letters.join('').trimEnd() + '…'; }
}
// The app's language. English, Burmese and Zomi change the screens too; the others change only the AI's replies (as in the Android app).
const AI_LANG = { en: 'English', my: 'Burmese', zom: 'Zomi (Tedim)', es: 'Spanish', fr: 'French', de: 'German', ja: 'Japanese', pt: 'Portuguese', hi: 'Hindi' };
function applyLang() {
  document.documentElement.lang = lang === 'zom' ? 'ctd' : AI_LANG[lang] ? lang : 'en';
  document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t(n.dataset.t); });
  hint(t('Ask Zolai GPT'));
  $('#chatSearch').placeholder = t('Search for chats');
  document.querySelectorAll('[data-lang-row]').forEach(drawLangRow);
  greet(); renderSuggest(); dispatchEvent(new Event('zg-pet-lang'));
}
function drawLangRow(row) {
  row.innerHTML = '';
  for (const [code, label] of [['en', 'Eng'], ['my', 'Myan'], ['zom', 'Zom']]) {
    const b = el('button', null, label); b.type = 'button'; b.setAttribute('aria-pressed', String(code === lang));
    b.onclick = () => { lang = code; store.set('zgapp-lang', lang); applyLang(); showInstall(); };
    row.append(b);
  }
}
function greet() {
  if (current?.gem) {
    const g = current.gem;
    $('#emptyMark').innerHTML = gemAvatar(g, 64);
    $('#hello').textContent = g.name; $('#hello').classList.remove('serif');
    $('#hello').insertAdjacentHTML('beforeend', g.tagline ? `<small class="gem-tag">${esc(g.tagline)}</small>` : '');
    return;
  }
  $('#emptyMark').innerHTML = '<img class="logo" src="/assets/brand/zolaigpt-mark-dark-512.webp" alt="" width="64" height="64">'; $('#hello').classList.add('serif');
  const first = (user?.displayName || '').split(' ')[0] || (user?.email || '').split('@')[0];
  const name = first ? first[0].toUpperCase() + first.slice(1) : '';
  $('#hello').textContent = lang === 'my' ? `မင်္ဂလာပါ${name ? ' ' + name : ''}၊ ဘာကူညီပေးရမလဲ?`
    : lang === 'zom' ? `${name ? 'Hi ' + name : 'Chibai'}, bang kong panpih thei diam?`
    : `${name ? 'Hi ' + name : 'Hi there'}, what can I help with?`;
}

let toastTimer;
function snack(msg, action, undo) {
  document.getElementById('snack')?.remove();
  const n = el('div', 'snack', `<span>${esc(msg)}</span>`); n.id = 'snack';
  const b = el('button', null, esc(action)); b.onclick = () => { n.remove(); undo(); }; n.append(b);
  document.body.append(n); setTimeout(() => n.remove(), 5000);
}
function toast(msg) { const n = $('#toast'); n.textContent = msg; n.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => n.classList.remove('show'), 2400); }

// ---------- Welcome (orb fountain) ----------
const ORBS = [
  ['#6E8BFF', '#B07CFF', '<path d="M5 5h14v10H9l-4 4z" fill="#fff" stroke="none"/>'],
  ['#FF7EB6', '#FFB86B', '<path d="M5 10v4M9 7v10M13 4v16M17 7v10M21 10v4"/>'],
  ['#FFC542', '#FF7A59', '<path d="M6 4h11v14H7a2 2 0 0 0-2 2V5z" fill="#fff" stroke="none"/>'],
  ['#3DD6B5', '#2F8BFF', '<path d="M4 6h9M8.5 4v2M6 6c0 4 3 7 6 8M11 6c0 3-3 7-6 8M13 20l4-9 4 9M14.5 17h5"/>'],
  ['#FF5A8A', '#8A5CFF', '<rect x="4" y="5" width="16" height="14" rx="2" fill="#fff" stroke="none"/>'],
  ['#63E08A', '#1FA2FF', '<circle cx="12" cy="12" r="8"/><path d="M15 9l-2 4-4 2 2-4z" fill="#fff"/>'],
  ['#B07CFF', '#4F8BFF', '<path d="M6 5h12l3 5-9 10L3 10z" fill="#fff" stroke="none"/>'],
  ['#FFE15A', '#FF8A3D', '<path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff" stroke="none"/>'],
  ['#FF8AD0', '#7ACBFF', '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2.4" fill="#fff"/><circle cx="17" cy="16" r="2.4" fill="#fff"/>'],
];
function drawOrbs() {
  const box = $('#orbs'); if (box.childElementCount) return;
  const W = innerWidth, H = innerHeight, ox = W / 2, oy = H * 0.4;
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const n = W < 500 ? 34 : 46;
  for (let i = 0; i < n; i++) {
    const big = i < 9;
    const size = big ? 44 + rnd() * 30 : 12 + rnd() * 24;
    const x = 0.06 * W + rnd() * 0.88 * W, y = 0.02 * H + rnd() * (oy - 0.08 * H) * 0.95;
    if (Math.hypot(x - ox, y - oy) < 70) continue;
    const [c1, c2, icon] = ORBS[i % ORBS.length];
    const o = el('div', 'orb-b', big ? `<svg viewBox="0 0 24 24">${icon}</svg>` : '');
    o.style.cssText = `width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px;background:radial-gradient(circle at 32% 28%,${c1},${c2});--fx:${ox - x}px;--fy:${oy - y}px;--d:${(i * 0.04).toFixed(2)}s`;
    box.append(o);
  }
}
$('#plusBtn').onclick = () => { $('#orbs').innerHTML = ''; drawOrbs(); };

// ---------- Auth ----------
let user = null;
async function token(force = false) { return user ? user.getIdToken(force) : ''; }
function show(id) { for (const s of ['splash', 'login', 'main']) $('#' + s).hidden = s !== id; }
function loginStatus(msg, ok) { const s = $('#loginStatus'); s.textContent = msg || ''; s.classList.toggle('ok', !!ok); }
function authError(e) {
  const c = e?.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Email or password is wrong.';
  if (c.includes('popup-blocked')) return 'The sign-in window was blocked. Allow pop-ups, or use email.';
  if (c.includes('popup-closed')) return 'The Google window was closed before finishing.';
  if (c.includes('network')) return 'Network problem. Check your connection.';
  if (c.includes('too-many')) return 'Too many tries. Wait a few minutes.';
  return e?.message || 'Sign-in failed. Try again.';
}
$('#agree').checked = store.get('zgapp-agreed', false);
function agreed() {
  if ($('#agree').checked) { store.set('zgapp-agreed', true); return true; }
  const a = $('.agree'); a.classList.remove('nudge'); void a.offsetWidth; a.classList.add('nudge');
  loginStatus(t('agreeFirst')); return false;
}
$('#google').onclick = async () => {
  if (!agreed()) return;
  loginStatus(t('Signing in…'), true);
  try { await signInWithPopup(auth, new GoogleAuthProvider()); loginStatus(''); } catch (e) { loginStatus(authError(e)); }
};
$('#useEmail').onclick = () => {
  if (!agreed()) return;
  $('#emailForm').hidden = false; $('#useEmail').hidden = true; $('#google').hidden = true; $('#email').focus();
};
$('#emailForm').onsubmit = async (ev) => {
  ev.preventDefault();
  const email = $('#email').value.trim(), pw = $('#password').value;
  if (!email || !pw) return loginStatus('Enter your email and password.');
  loginStatus(t('Signing in…'), true);
  try { await signInWithEmailAndPassword(auth, email, pw); loginStatus(''); } catch (e) { loginStatus(authError(e)); }
};

onAuthStateChanged(auth, (u) => {
  user = u || null;
  if (user) isAdmin().then(setOwner).catch(() => {});
  if (!user) { show('login'); requestAnimationFrame(drawOrbs); return; }
  show('main');
  const name = user.displayName || (user.email || '').split('@')[0];
  const av = $('#avatar');
  if (user.photoURL) { av.style.backgroundImage = `url("${user.photoURL.replace(/"/g, '')}")`; av.textContent = ''; } else av.textContent = (name[0] || '?').toUpperCase();
  greet(); loadChats(); openChat(null); loadCredits(); showInstall(); setTimeout(() => prefetchNews(), 1500);
  pullAll().then(() => { renderChatList(); }).finally(() => setTimeout(runDueTasks, 1200));
  // Back from PayPal: say so, show the new credits and clean the address.
  const paid = new URLSearchParams(location.search).get('paid');
  if (paid !== null) {
    history.replaceState(null, '', location.pathname);
    if (paid === '1') { toast(L3('Payment complete — credits added', 'ငွေပေးချေပြီးပါပြီ — credits ဝင်ပါပြီ', 'Pia zo — credits lut zo')); setTimeout(() => loadCredits(), 800); }
  }
  // App icon shortcuts (…/app/?open=live|bible|news|tasks), the same as on Android.
  const openKey = new URLSearchParams(location.search).get('open');
  if (openKey) {
    history.replaceState(null, '', location.pathname);
    const run = { live: () => openLive(), bible: () => openBible(), news: () => openDiscover(), tasks: () => openTasks() }[openKey];
    if (run) setTimeout(run, 500);
  }
  // A Bible class invite link (…/app/?class=CODE): open the class page with the code filled in.
  const classCode = new URLSearchParams(location.search).get('class');
  if (classCode) { history.replaceState(null, '', location.pathname); setTimeout(() => openBibleClass(classCode.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase()), 600); }
});

// ---------- Credits & models ----------
let credits = null;
const MODELS = [
  { id: 'auto', name: 'Auto', icon: I.auto, desc: { en: 'Picks the best model for each question', my: 'မေးခွန်းအလိုက် အကောင်းဆုံး model ကို ရွေးပေး', zom: 'Dotna ading model hoih pen teel' } },
  { id: 'fast', name: 'Fast', icon: I.bolt, desc: { en: 'Answers quickly', my: 'မြန်မြန် ဖြေ', zom: 'A manlang in dawng' } },
  { id: 'thinking', name: 'Thinking', icon: I.think, badge: 'Fast plan', desc: { en: 'Solves complex problems', my: 'ခက်ခဲတဲ့ ပြဿနာ ဖြေရှင်း', zom: 'Thu haksa te suaktheih' } },
  { id: 'pro', name: 'Pro', icon: I.star, badge: 'Pro plan', desc: { en: 'Advanced reasoning and coding', my: 'အဆင့်မြင့် စဉ်းစားခြင်းနဲ့ code', zom: 'Ngaihsutna sang leh code' } },
  { id: 'gpt', name: 'GPT Pro', icon: I.gpt, badge: 'Pro plan', desc: { en: 'OpenAI\'s model · no web search', my: 'OpenAI model · web search မပါ', zom: 'OpenAI model · web zonna om lo' } },
];
let mode = store.get('zgapp-mode', 'auto');
function allowed(id) {
  if (id === 'auto' || !credits || credits.unlimited) return true;
  const plan = (credits.plans || []).find((p) => p.id === credits.plan);
  return !plan || (plan.models || []).includes(id);
}
// Answer engines: the same models answer with a different method (deep reasoning or nuanced insight). Every plan.
const ENGINES = [
  { id: '', name: { en: 'Standard', my: 'ပုံမှန်', zom: 'Pangngai' }, icon: I.write, desc: { en: 'Quick, clear answers', my: 'မြန်ပြီး ရှင်းတဲ့ အဖြေ', zom: 'Dawnna olno' } },
  { id: 'auto', name: { en: 'Auto engine', my: 'Auto engine', zom: 'Auto engine' }, icon: I.auto, desc: { en: 'Picks Deep Reason, Insight or Standard for each question', my: 'မေးခွန်းအလိုက် Deep Reason / Insight / ပုံမှန် ကို ရွေးပေး', zom: 'Dotna bangin engine tel' } },
  { id: 'reason', name: { en: 'Deep Reason', my: 'Deep Reason', zom: 'Deep Reason' }, icon: I.think, desc: { en: 'Plans, solves step by step and checks itself · maths, code, decisions', my: 'အဆင့်ဆင့် တွေး၊ ဖြေ၊ ပြန်စစ် · သင်္ချာ၊ code၊ ဆုံးဖြတ်ချက်', zom: 'Khen khat zawh khat in ngaihsut, enkik' } },
  { id: 'council', name: { en: 'Council', my: 'Council', zom: 'Council' }, icon: I.gem, desc: { en: 'Three experts (Expert, Critic, Practical) answer first; one balanced verdict', my: 'ကျွမ်းကျင်သူ ၃ ယောက် (Expert၊ Critic၊ Practical) အရင်ဖြေ၊ ပြီးမှ တစ်ခုတည်း ဆုံးဖြတ်', zom: 'Siamna 3 te dawng masa, thukhenna khat' } },
  { id: 'insight', name: { en: 'Insight', my: 'Insight', zom: 'Insight' }, icon: I.fable, desc: { en: 'Nuanced, many-sided expert writing · honest about uncertainty', my: 'ရှုထောင့်စုံ၊ နက်နဲ ကျွမ်းကျင်သူလို ရေး · မသေချာတာ ပွင့်ပွင့်ပြော', zom: 'Lam tuamtuam pan thugil in gen' } },
];
const engine = () => { const e = store.get('zgapp-engine', ''); return ENGINES.some((x) => x.id === e) ? e : ''; };
function setModelLabel() { $('#modelName').textContent = MODELS.find((m) => m.id === mode)?.name || 'Auto'; }
async function api(path, opts = {}) { return track(path, opts.method, request(path, opts)); }
/** When the server was last asked: after a few quiet minutes it may be asleep, so the first letter typed wakes it for the question. */
let asked = 0;
const wakeServer = () => { if (user && navigator.onLine && Date.now() - asked > 240_000) { asked = Date.now(); loadCredits(); } };
async function request(path, opts = {}) {
  const go = async (force) => fetch('/api' + path, { ...opts, headers: { ...(opts.headers || {}), authorization: 'Bearer ' + (await token(force)) } });
  asked = Date.now();
  let res = await go(false);
  if (res.status === 401) res = await go(true);
  return res;
}
// A small "credits left · Get more" line above the composer when an account is nearly out.
function lowCredits() {
  const foot = document.querySelector('.composer-wrap .foot'); if (!foot) return;
  const left = credits?.left ?? 0, low = credits?.enabled && !credits.unlimited && left <= 20;
  foot.classList.toggle('low', !!low);
  if (!low) { foot.textContent = t('mistakes'); foot.onclick = null; return; }
  foot.innerHTML = `${left <= 0 ? esc(L3('No credits left', 'Credits ကုန်သွားပါပြီ', 'Credits bei zo')) : esc(L3(`${left} credits left`, `Credits ${left} ကျန်`, `Credits ${left} om lai`))} · <b>${esc(L3('Get more', 'ထပ်ဝယ်မယ်', 'Lak behlap'))}</b>`;
  foot.onclick = openPlans;
}
async function loadCredits() {
  try {
    const r = await api('/app/credits');
    if (!r.ok) return;
    credits = await r.json();
    document.documentElement.classList.toggle('is-ultra', credits.plan === 'ultra');
    if (!allowed(mode)) { mode = 'auto'; store.set('zgapp-mode', mode); }
    setModelLabel();
    lowCredits();
  } catch { /* offline: keep going */ }
}
function closeModelMenu() { $('#modelMenu').hidden = true; $('#menuShade').hidden = true; }
$('#menuShade').onclick = closeModelMenu;
$('#modelBtn').onclick = () => {
  const m = $('#modelMenu');
  if (!m.hidden) { closeModelMenu(); return; }
  m.innerHTML = `<div class="mm-label">${esc(t('Models'))}</div>`;
  const tabs = el('div', 'mm-tabs');
  for (const x of MODELS) {
    const b = el('button', x.id === mode ? 'on' : '', esc(x.name === 'GPT Pro' ? 'GPT' : x.name)); b.type = 'button';
    b.onclick = () => pick(x); tabs.append(b);
  }
  m.append(tabs);
  for (const x of MODELS) {
    const row = el('button', 'mm-row', `${x.icon}<span class="tx"><b>${esc(x.name)}</b>${x.badge ? `<span class="badge">${esc(x.badge)}</span>` : ''}<span class="d">${esc(x.desc[lang] || x.desc.en)}</span></span>${x.id === mode ? `<span class="check">${I.check}</span>` : ''}`);
    row.type = 'button'; row.onclick = () => pick(x); m.append(row);
  }
  m.append(el('div', 'mm-label mm-eng', esc(L3('Answer engine', 'အဖြေ Engine', 'Dawnna engine'))));
  for (const x of ENGINES) {
    const on = x.id === engine();
    const row = el('button', 'mm-row', `${x.icon}<span class="tx"><b>${esc(x.name[lang] || x.name.en)}</b><span class="d">${esc(x.desc[lang] || x.desc.en)}</span></span>${on ? `<span class="check">${I.check}</span>` : ''}`);
    row.type = 'button';
    row.onclick = () => { store.set('zgapp-engine', x.id); closeModelMenu(); updateSend(); if (x.id) { const nm = (k) => /engine$/i.test(x.name[k]) ? x.name[k] : x.name[k] + ' engine'; toast(L3(`${nm('en')} on`, `${nm('my')} ဖွင့်ပြီ`, `${nm('zom')} on`)); } };
    m.append(row);
  }
  m.hidden = false; $('#menuShade').hidden = false;
  function pick(x) {
    if (!allowed(x.id)) { closeModelMenu(); openPlans(); return; }
    mode = x.id; store.set('zgapp-mode', mode); setModelLabel(); closeModelMenu();
  }
};

// ---------- Plans & credits (navy, as in the app) ----------
function money(v, cur) { const n = Number(v) || 0; return (cur === 'USD' || !cur ? '$' : cur + ' ') + (Number.isInteger(n) ? n : n.toFixed(2)); }
async function openPlans() { closeDrawer(); closeModelMenu(); return openPlansScreen(); }
async function openPlansSheet() {
  closeDrawer(); closeModelMenu();
  const body = el('div');
  body.append(el('h3', null, esc(t('Plans & credits'))));
  openSheet(body, 'plans-sheet');
  if (!credits) await loadCredits();
  if (!credits) { body.append(el('p', 'muted', esc(t('failed')))); return; }
  const c = credits, cur = c.payment?.currency || 'USD';
  const off = c.promo?.percent || 0;
  const disc = (p) => off ? Math.round(p * (100 - off)) / 100 : p;
  const planName = (c.plans || []).find((p) => p.id === c.plan)?.name || (c.plan || 'free').replace(/^./, (x) => x.toUpperCase());
  body.append(el('div', 'credit-card', `<div><div class="n">${c.unlimited ? '∞' : (c.left ?? 0).toLocaleString()}</div><div style="font-size:20px;margin-top:6px">${esc(t('credits left'))}</div><span class="plan-pill">${esc(planName)}${c.planUntil ? ' · ' + new Date(c.planUntil).toLocaleDateString() : c.plan === 'free' ? ' · one-time credits' : ''}</span></div><div class="coin">${icon3('🪙')}</div>`));
  if (c.promo) body.append(el('div', 'promo', `<div class="gift">${icon3('🎁')}</div><div style="font-size:26px;line-height:34px">${esc(c.promo.label.replace(/·.*$/, '').trim() || 'Sale')}</div><div class="pct">${c.promo.percent}% off 🎄</div>${c.promo.until ? `<div style="font-size:13px;color:#f4dfe3">Ends ${new Date(c.promo.until).toLocaleDateString()}</div>` : ''}`));
  let picked = null;
  const items = [...(c.plans || []).filter((p) => p.price > 0).map((p) => ({ ...p, kind: 'plan' })), ...(c.packs || []).map((p) => ({ ...p, kind: 'top-up' }))];
  const list = el('div');
  const buy = el('button', 'getpro');
  const draw = () => {
    list.innerHTML = '';
    for (const p of items) {
      const b = el('button', 'plan' + (picked === p ? ' on' : ''),
        `<span class="tx"><b>${esc(p.name)}</b><span>${p.credits.toLocaleString()} credits${p.days ? ' · ' + p.days + ' days' : ' · never expire'}</span></span><span class="pr">${off ? `<s>${money(p.price, cur)}</s>` : ''}<b>${money(disc(p.price), cur)}</b></span>`);
      b.onclick = () => { picked = p; draw(); };
      list.append(b);
    }
    buy.textContent = picked ? `Get ${picked.name} · ${money(disc(picked.price), cur)}` : '';
  };
  picked = items.find((p) => p.id === 'pro') || items[0]; draw();
  body.append(list);
  body.append(el('h3', null, esc(t('How to pay'))));
  body.append(el('ol', 'steps', `<li>Choose a plan above.</li><li>Pay with Touch 'n Go eWallet or PayPal: scan the QR below, or save it and open it in your banking app.</li><li>Send the payment screenshot on WhatsApp. The message already has your account and plan.</li><li>Your credits are added as soon as the payment is checked (usually within a few hours).</li>`));
  const methods = [];
  if (c.payment?.tng !== false) methods.push(['Touch \'n Go', '/app/pay/tng.jpg']);
  if (c.payment?.paypal !== false) methods.push(['PayPal', '/app/pay/paypal.jpg']);
  if (methods.length) {
    const tabs = el('div', 'pay-tabs'); const img = el('img', 'qr-img'); img.alt = 'Payment QR';
    const tng = tngButton(toast, (en, my, zom) => ({ en, my, zom })[lang] || en);
    methods.forEach(([name, src], i) => {
      const b = el('button', null, esc(name)); b.type = 'button';
      b.onclick = () => { tabs.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); img.src = src; tng.hidden = !src.includes('tng'); };
      tabs.append(b); if (i === 0) { b.setAttribute('aria-pressed', 'true'); img.src = src; tng.hidden = !src.includes('tng'); }
    });
    body.append(tabs, img, tng);
    if (c.payment?.paypalLink) { const a = el('a', 'btn glass wide', 'Open PayPal'); a.href = c.payment.paypalLink; a.target = '_blank'; a.rel = 'noopener'; a.style.marginTop = '10px'; body.append(a); }
  }
  const wa = (c.payment?.whatsapp || '').replace(/^\+/, '');
  const send = () => {
    const p = picked;
    const msg = `Hello! I paid for Zolai GPT.\n${p ? `${p.kind === 'plan' ? 'Plan' : 'Top-up'}: ${p.name} (${p.credits.toLocaleString()} credits) — ${money(disc(p.price), cur)}\n` : ''}My account: ${user?.email || ''}\nPayment screenshot attached.`;
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  };
  const btn = el('button', 'btn green wide', esc(t('Send the screenshot on WhatsApp'))); btn.style.marginTop = '14px';
  btn.disabled = !wa; btn.onclick = send;
  body.append(btn);
  if (c.payment?.note) body.append(el('p', 'muted', esc(c.payment.note)));
  buy.onclick = () => { $('#sheet').scrollTo({ top: list.offsetTop + list.offsetHeight, behavior: 'smooth' }); };
  body.append(buy);
}


// ---------- Sheet, drawer, settings ----------
function openSheet(content, cls = '') { $('#sheet').className = 'sheet ' + cls; $('#sheetBody').innerHTML = ''; $('#sheetBody').append(content); $('#sheetShade').hidden = false; requestAnimationFrame(() => $('#sheet').classList.add('open')); $('#sheet').scrollTop = 0; }
function closeSheet() { $('#sheet').classList.remove('open'); $('#sheetShade').hidden = true; }
$('#sheetShade').onclick = closeSheet;
function drawerPet() { $('#dCharName').textContent = characterId() === 'photo' ? L3('My photo', 'ကိုယ့်ပုံ', 'Ka lim') : petName(petChoice()); $('#dChar img').src = petPicture(petChoice(), 'face'); }
function openDrawer() {
  drawerPet();
  renderChatList(); input.blur(); $('#drawer').classList.add('open'); document.body.classList.add('menu-open'); }
function closeDrawer() { $('#drawer').classList.remove('open'); document.body.classList.remove('menu-open'); }

// Swipe right anywhere on the chat to open the menu, left on the menu to close it; the menu
// fades in over the blurred chat and follows the finger (ChatGPT-style).
(() => {
  const D = $('#drawer'), M = $('#main');
  let s = null;
  const sideways = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; } return false; };
  const set = (p) => {
    D.style.opacity = p; D.style.visibility = p > 0 ? 'visible' : '';
    for (const c of D.children) c.style.transform = `translateX(${-40 * (1 - p)}px)`;
    M.style.filter = `blur(${8 * p}px)`; M.style.opacity = 1 - 0.45 * p; M.style.transform = `translateX(${18 * p}px)`;
  };
  const clear = () => { D.style.opacity = D.style.visibility = M.style.filter = M.style.opacity = M.style.transform = ''; for (const c of D.children) c.style.transform = ''; D.classList.remove('dragging'); document.body.classList.remove('menu-drag'); };
  const start = (e, opening) => {
    const t = e.touches[0];
    if (opening && (M.hidden || !$('#view').hidden || document.querySelector('.tabpage, .iv') || sideways(e.target))) return;
    s = { x: t.clientX, y: t.clientY, opening, p: opening ? 0 : 1, on: false };
  };
  const move = (e) => {
    if (!s) return;
    const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dx) < 14) return;
      if (Math.abs(dy) > Math.abs(dx) || (s.opening ? dx < 0 : dx > 0)) { s = null; return; }
      s.on = true; D.classList.add('dragging'); document.body.classList.add('menu-drag');
      if (s.opening) { renderChatList(); input.blur(); }
    }
    s.p = Math.min(1, Math.max(0, (s.opening ? 0 : 1) + dx / (innerWidth * 0.7))); set(s.p);
  };
  const end = () => {
    if (!s) return; const st = s; s = null; if (!st.on) return;
    const open = st.p > 0.35; clear();
    if (open) openDrawer(); else closeDrawer();
  };
  M.addEventListener('touchstart', (e) => start(e, true), { passive: true });
  D.addEventListener('touchstart', (e) => start(e, false), { passive: true });
  for (const el of [M, D]) { el.addEventListener('touchmove', move, { passive: true }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end); }
})();

// At the bottom of a chat, pull up and let go for a new chat; the button fades in as you pull.
(() => {
  const sc = $('#scroll'), tip = document.createElement('div'); tip.className = 'pull-new';
  tip.innerHTML = `<i><svg viewBox="0 0 24 24"><path d="M4 6h12M4 11h9M4 16h6"/><path d="M14.5 19.5l1-3.5 4.6-4.6a1.6 1.6 0 0 1 2.3 2.3L17.8 18.3z"/></svg></i><span></span>`;
  sc.after(tip); // #main is position:fixed, so the tip can sit just above the composer
  const need = 110; let y0 = null, pull = 0;
  const atEnd = () => sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2;
  const show = () => {
    const k = Math.min(1, pull / need);
    tip.style.bottom = (sc.parentElement.clientHeight - sc.offsetTop - sc.offsetHeight + 8) + 'px';
    tip.style.opacity = k; tip.style.transform = `translate(-50%, ${-pull * 0.35}px)`;
    tip.querySelector('span').textContent = k >= 1 ? L3('Release for a new chat', 'လွှတ်လိုက်ရင် Chat အသစ်', 'Khah in, houlimna thak') : L3('New chat', 'Chat အသစ်', 'Houlimna thak');
  };
  sc.addEventListener('touchstart', (e) => { y0 = current?.messages.length && atEnd() ? e.touches[0].clientY : null; pull = 0; }, { passive: true });
  sc.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    const d = y0 - e.touches[0].clientY;
    if (d <= 0 || !atEnd()) { pull = 0; show(); return; }
    const was = pull; pull = Math.min(need * 1.4, d * 0.5); show();
    if (was < need && pull >= need && navigator.vibrate) navigator.vibrate(15);
  }, { passive: true });
  const done = () => { if (y0 != null && pull >= need && !controller) openChat(null); y0 = null; pull = 0; tip.style.opacity = 0; tip.style.transform = 'translate(-50%,0)'; };
  sc.addEventListener('touchend', done); sc.addEventListener('touchcancel', done);
})();
$('#menuBtn').onclick = openDrawer; $('#drawerShade').onclick = closeDrawer;
$('#newBtn').onclick = () => openChat(null);
$('#dNew').onclick = () => { closeDrawer(); openChat(null); };
$('#chatSearch').oninput = renderChatList;
function openSettings() {
  closeDrawer();
  const b = el('div');
  b.append(el('h3', null, esc(t('settingsHelp'))));
  b.append(el('div', 'muted', `${esc(user?.email || '')}`));
  const lr = el('div', 'set-row', `${I.globe}<span>${esc(t('Language'))}</span>`); const row = el('div'); row.style.marginLeft = 'auto'; drawLangRow(row); lr.append(row);
  const plans = el('button', 'set-row', `${I.gem}<span>${esc(t('Plans & credits'))}</span><span class="r">${credits?.unlimited ? '∞' : (credits?.left ?? '')}</span>`); plans.onclick = openPlans;
  const and = el('a', 'set-row', `${I.phone}<span>${esc(t('Android app'))}</span>`); and.href = '/apps/zolaigpt-android/';
  const terms = el('a', 'set-row', `${I.write}<span>${esc(t('terms'))} · ${esc(t('privacy'))}</span>`); terms.href = '/terms-of-use'; terms.target = '_blank';
  const out = el('button', 'set-row danger', `${I.out}<span>${esc(t('Sign out'))}</span>`); out.onclick = async () => { closeSheet(); await signOut(auth); };
  b.append(lr, plans, and, terms, out);
  openSheet(b);
}
$('#meBtn').onclick = () => { closeDrawer(); openProfile(); };
$('#drawerClose').onclick = closeDrawer;
$('#dSearch').onclick = () => { const b = $('#searchBox'); b.hidden = !b.hidden; if (!b.hidden) $('#chatSearch').focus(); else { $('#chatSearch').value = ''; renderChatList(); } };
$('#moreBtn').onclick = (e) => {
  const anchor = e.currentTarget;
  const settings = { icon: IC.gear, label: t('settingsHelp'), run: openProfile };
  const usage = { icon: IC.usage, label: L3('Usage', 'အသုံးပြုမှု', 'Zatna'), run: openUsage };
  const find = { icon: SEARCH_IC, label: L3('Search everything', 'အားလုံး ရှာ', 'Khempeuh zong'), run: openPalette };
  const note = { icon: PIN_IC, label: 'Notebook', run: openNotebook };
  if (!current?.messages.length) { popMenu(anchor, [find, note, usage, settings]); return; }
  popMenu(anchor, [find, ...chatActions(current), note, usage, { icon: IC.feedback, label: L3('Feedback', 'အကြံပြုချက်', 'Thugen'), run: () => window.open('/contact/', '_blank') }, settings], current.title);
};

// ---------- Command palette: one search for tools, chats and settings (Ctrl+K) ----------
const SEARCH_IC = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>';
function openPalette() {
  const box = el('div', 'pal');
  box.innerHTML = `<div class="pal-in">${SEARCH_IC}<input type="search" autocomplete="off" placeholder="${esc(L3('Search tools, chats, settings', 'Tool၊ chat၊ setting ရှာ', 'Tool, houlimna, setting zong'))}"></div><div class="pal-list"></div>`;
  const input = box.querySelector('input'), list = box.querySelector('.pal-list');
  const L = (a) => a[{ en: 0, my: 1, zom: 2 }[lang] ?? 0];
  const fixed = [
    { icon: I.plus, label: L3('New chat', 'Chat အသစ်', 'Houlimna thak'), keys: 'new chat', run: () => openChat(null) },
    { icon: IC.gear, label: t('settingsHelp'), keys: 'settings profile account theme language', run: openProfile },
    { icon: IC.usage, label: L3('Usage', 'အသုံးပြုမှု', 'Zatna'), keys: 'usage credits memory limit', run: openUsage },
    ...HUB.filter((h) => h.id !== 'admin').map((h) => ({ icon: h.icon, label: L(h.label), sub: L(h.note), keys: [...h.label, ...h.note, h.id].join(' '), run: () => openHub(h.id) })),
  ];
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const hit = (x) => !q || (x.label + ' ' + (x.keys || '') + ' ' + (x.sub || '')).toLowerCase().includes(q);
    const tools = fixed.filter(hit).slice(0, q ? 8 : 6);
    const found = chats.filter((c) => !q ? true : (c.title || '').toLowerCase().includes(q) || c.messages.some((m) => (m.text || '').toLowerCase().includes(q))).slice(0, q ? 8 : 5)
      .map((c) => ({ icon: I.write, label: c.title || 'Chat', sub: new Date(c.updated).toLocaleDateString(), run: () => { openChat(c.id); renderChatList(); } }));
    list.innerHTML = '';
    const group = (title, items) => {
      if (!items.length) return;
      list.append(el('div', 'pal-g', esc(title)));
      for (const it of items) { const b = el('button', 'pal-i', `<span class="pal-ic">${it.icon || ''}</span><span><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>`); b.onclick = () => { closeSheet(); it.run(); }; list.append(b); }
    };
    group(L3('Tools', 'Tool များ', 'Tool te'), tools);
    group(L3('Chats', 'Chat များ', 'Houlimna te'), found);
    if (!list.children.length) list.append(el('p', 'pal-none', esc(L3('Nothing found. Press Enter to ask Zolai GPT.', 'မတွေ့ပါ။ Enter နှိပ်ပြီး Zolai GPT ကို မေးပါ။', 'Mu lo hi. Enter nuai in Zolai GPT dong in.'))));
  };
  input.oninput = draw;
  input.onkeydown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const first = list.querySelector('.pal-i'); if (first) first.click(); else if (input.value.trim()) { closeSheet(); helpers.ask(input.value.trim()); } }
  };
  draw(); openSheet(box, 'pal-sheet'); setTimeout(() => input.focus(), 60);
}
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); } });

// ---------- Chats (kept on this device, per account) ----------
let chats = [], current = null;
const chatKey = () => 'zgapp-chats-' + (user?.uid || 'x');
function loadChats() { chats = store.get(chatKey(), []).map((c) => ({ ...c, messages: lasting(c.messages || []) })); setTimeout(resumeJobs, 1200); }
/**
 * The messages as they stay on this device. Photos of a question and drawn pictures are too large (they stay in the open page, and drawn ones in the
 * Library), and the address of a file ends with the page. An answer that is still being written stays as far as it is there, with its sign (cutNode);
 * without a word yet it is left out. An Agent job goes on on the server and is followed again.
 */
const lasting = (list) => list.filter((m) => !m.pending || m.agent?.job || m.text && !m.agent && !m.research).map(({ images, pics, files, pending, checking, running, ...m }) => ({
  ...m, ...(pics ? { text: wordsOf({ ...m, pics }) } : null), ...(files ? { files: files.map(({ name, size }) => ({ name, size })) } : null), ...(pending && m.agent?.job ? { pending } : null),
}));
const storeChats = () => store.set(chatKey(), chats.map((c) => ({ ...c, messages: lasting(c.messages) })));
/** A background Agent job's answer changed: save it and redraw it if its chat is open. */
const jobChanged = (m) => () => { saveChats(); if (current?.messages.includes(m)) updateAt(current.messages.indexOf(m)); };
/** Agent jobs still running on the server (the app was closed meanwhile): follow them again. */
function resumeJobs() {
  for (const c of chats) for (const m of c.messages || []) if (m.agent?.bg && m.agent.job && m.agent.phase === 'work') followJob(m, jobChanged(m));
}
/** The words of a message where only words go; a drawn picture is "🖼️". */
const wordsOf = (m) => m.text || (m.pics?.length ? '🖼️' : '');
function saveChats() {
  chats.sort((a, b) => b.updated - a.updated);
  chats = chats.filter((c) => c.messages.length).slice(0, 60);
  if (!storeChats()) { for (const c of chats) for (const m of c.messages) delete m.thumbs; storeChats(); }
  syncChanged(chats);
}
// The page goes away while an answer is being written (another app, a call, the tab is closed): what is there so far stays.
const keepSoFar = () => { if (controller && current) saveChats(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) keepSoFar(); });
addEventListener('pagehide', keepSoFar);
function openChat(id, gem) {
  current = chats.find((c) => c.id === id) || { id: 'c' + Date.now().toString(36), title: '', messages: [], updated: Date.now(), gem: gem || null };
  if (gem?.project && !current.project) current.project = gem.project;
  imageMode = false; stopReading(); renderMessages(); closeDrawer(); greet(); updateSend(); flushQueued();
  $('#headName').textContent = current.gem ? current.gem.name : 'Zolai GPT';
  $('#modelName').hidden = !!current.gem; $('#modelBtn').classList.toggle('gem', !!current.gem);
  // On a computer the list stays open beside the chat: light the open one.
  document.querySelectorAll('.chat-item').forEach((r) => r.classList.toggle('active', r.dataset.chat === current.id));
}
const L3 = (en, my, zom) => ({ en, my, zom })[lang] || en;
/** Why there is no answer: the server's own words (gemini.ts, credits.ts), in Burmese. */
const REASONS = {
  "Zolai GPT's AI is resting for a short time. This is not about your own credits. Please try again later.": "Zolai GPT ရဲ့ AI ခဏ နားနေပါတယ်။ သင့် credits ကြောင့် မဟုတ်ပါ။ နောက်မှ ပြန်စမ်းကြည့်ပါ။",
  "Zolai GPT's AI credits have run out. The app owner has been told; please try again later.": "Zolai GPT ရဲ့ AI ခဏ နားနေပါတယ်။ သင့် credits ကြောင့် မဟုတ်ပါ။ နောက်မှ ပြန်စမ်းကြည့်ပါ။",
  "Zolai GPT's AI service is not set up correctly. Please try again later.": "Zolai GPT ရဲ့ AI ကို ခဏ ဆက်သွယ်လို့ မရသေးပါ။ နောက်မှ ပြန်စမ်းကြည့်ပါ။",
  "Zolai GPT is very busy right now. Please try again in a minute.": "Zolai GPT အခု အရမ်း အလုပ်များနေပါတယ်။ တစ်မိနစ်လောက်နေမှ ပြန်စမ်းကြည့်ပါ။",
  "Zolai GPT could not handle that request. Try rephrasing it or removing an attachment.": "ဒီမေးခွန်းကို ဖြေလို့ မရသေးပါ။ တစ်မျိုး ပြန်ရေးကြည့်ပါ၊ ဒါမှမဟုတ် တွဲထားတဲ့ ဖိုင်ကို ဖယ်ကြည့်ပါ။",
  "Zolai GPT could not answer right now. Please try again.": "Zolai GPT အခု ဖြေလို့ မရသေးပါ။ ထပ်စမ်းကြည့်ပါ။",
  "Zolai GPT could not answer right now.": "Zolai GPT အခု ဖြေလို့ မရသေးပါ။",
  "Credits are temporarily unavailable. Please try again later.": "Credits စနစ် ခဏ မရသေးပါ။ နောက်မှ ပြန်စမ်းကြည့်ပါ။",
  "The daily AI request limit has been reached. Please try again tomorrow.": "ဒီနေ့အတွက် AI မေးခွန်း အရေအတွက် ပြည့်သွားပါပြီ။ မနက်ဖြန် ပြန်စမ်းကြည့်ပါ။",
  "Free answers are paused for today because many people used them. They start again tomorrow, or choose a plan in Plans to keep going now.": "ဒီနေ့ လူအများကြီး သုံးထားလို့ အခမဲ့ အဖြေတွေကို ခဏ ရပ်ထားပါတယ်။ မနက်ဖြန် ပြန်ရပါမယ်။ အခုပဲ ဆက်သုံးချင်ရင် Plans မှာ plan တစ်ခု ရွေးပါ။",
};
const reason = (m) => (lang === 'my' && REASONS[String(m || '').trim()]) || m;
/** What the Wikipedia-style links and [1] citations need from the app. */
const WIKI = { L: (...a) => L3(...a), esc: (s) => esc(s), openSheet: (...a) => openSheet(...a), closeSheet: () => closeSheet(), send: (q) => send(q), lang: () => lang };
// Share a chat: a read-only link anyone can open (a copy taken now), or the text itself.
/** Per-chat options: answer length, tone, language and web search, for this chat only (same as Android). */
function chatOptions(c) {
  const o = c.opts || {};
  const groups = [
    ['length', L3('Answer length', 'အဖြေ အရှည်', 'Dawnna sau'), [['', L3('Auto', 'အလိုအလျောက်', 'Auto')], ['short', L3('Short', 'တို', 'Tom')], ['long', L3('Long', 'ရှည်', 'Sau')]]],
    ['tone', L3('Tone', 'ပုံစံ', 'Ziadan'), [['', L3('Same as Profile', 'Profile အတိုင်း', 'Profile bang')], ['Friendly', L3('Friendly', 'ရင်းနှီး', 'Lawm bang')], ['Teacher', L3('Teacher', 'ဆရာ', 'Sia')], ['Bible study', L3('Bible study', 'ကျမ်းစာ လေ့လာ', 'Lai Siangtho sinna')], ['Kids', L3('Kids', 'ကလေး', 'Naupang')], ['Calm', L3('Calm', 'အေးဆေး', 'Nem')], ['Short and direct', L3('Short and direct', 'တိုတို တိုက်ရိုက်', 'Tom le tangtak')]]],
    ['lang', L3('Answer language', 'အဖြေ ဘာသာ', 'Dawnna pau'), [['', L3('App language', 'App ဘာသာ', 'App pau')], ['English', 'English'], ['Burmese', 'မြန်မာ'], ['Zomi (Tedim)', 'Zomi']]],
    ['web', L3('Web search', 'Web ရှာဖွေ', 'Web zonna'), [['', L3('On', 'ဖွင့်', 'On')], ['off', L3('Off', 'ပိတ်', 'Off')]]],
  ];
  const w = el('div', 'copts');
  const draw = () => {
    w.innerHTML = `<h3>${esc(L3('Chat options', 'ဒီ chat ရဲ့ options', 'Houlimna options'))}</h3><p class="muted">${esc(L3('Only for this chat. Everything else follows your Profile.', 'ဒီ chat အတွက်ပဲ။ ကျန်တာ Profile အတိုင်း။', 'Hih houlimna adingbek.'))}</p>` +
      groups.map(([k, label, opts]) => `<div class="set-l">${esc(label)}</div><div class="chips-row">${opts.map(([v, l]) => `<button data-k="${k}" data-v="${esc(v)}" class="${(o[k] || '') === v ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`).join('');
  };
  w.onclick = (e) => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    if (b.dataset.v) o[b.dataset.k] = b.dataset.v; else delete o[b.dataset.k];
    if (Object.keys(o).length) c.opts = o; else delete c.opts;
    saveChats(); draw(); drawCtx();
  };
  draw(); openSheet(w);
}
function shareChat(c) {
  const asText = () => { const text = c.messages.map((m) => (m.role === 'user' ? '🙂 ' + (m.text || '') : '🤖 ' + clean(stripTerms(wordsOf(m))).text)).join('\n\n'); if (navigator.share) navigator.share({ title: c.title, text }).catch(() => {}); else navigator.clipboard.writeText(text).then(() => toast(t('Copied'))); };
  rowSheet(L3('Share chat', 'Chat မျှဝေ', 'Houlimna hawmsawn'), [
    { icon: IC.share, label: L3('Share a link (read-only)', 'Link နဲ့ မျှဝေ (ဖတ်ရုံ)', 'Link tawh hawm'), run: async () => {
      toast(L3('Making a link…', 'Link လုပ်နေ…', 'Link bawl lai…'));
      try {
        const r = await api('/share', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: c.title, messages: c.messages.filter((m) => wordsOf(m) && !m.pending).map((m) => ({ role: m.role === 'user' ? 'user' : 'model', text: wordsOf(m) })) }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.url) { toast(d.message || t('failed')); return; }
        if (navigator.share) navigator.share({ title: c.title, url: d.url }).catch(() => {}); else navigator.clipboard.writeText(d.url).then(() => toast(L3('Link copied. Anyone with it can read this chat.', 'Link ကူးပြီး။ Link ရှိသူ ဖတ်နိုင်ပါတယ်။', 'Link copy zo.')));
      } catch { toast(t('failed')); }
    } },
    { icon: I.copy, label: L3('Share as text', 'စာသားအဖြစ် မျှဝေ', 'Laimal in hawm'), run: asText },
    { icon: IC.archive, label: L3('Your shared links', 'မျှဝေထားတဲ့ link များ', 'Na link hawm te'), run: openSharedLinks },
  ]);
}
async function openSharedLinks() {
  const w = el('div', 'shl'); w.innerHTML = `<h3>${esc(L3('Your shared links', 'မျှဝေထားတဲ့ link များ', 'Na link hawm te'))}</h3><p class="muted">${esc(L3('Anyone with a link can read that chat as it was when shared. Delete a link to stop it.', 'Link ရှိသူတိုင်း မျှဝေခဲ့တုန်းက chat ကို ဖတ်နိုင်ပါတယ်။ ရပ်ချင်ရင် ဖျက်ပါ။', 'Link nei peuh in a sim thei hi.'))}</p><div class="shl-list"><p class="muted shimmer">…</p></div>`;
  openSheet(w);
  const list = w.querySelector('.shl-list');
  const r = await api('/share').catch(() => null); const d = r?.ok ? await r.json() : { shares: [] };
  list.innerHTML = d.shares?.length ? '' : `<p class="muted">${esc(L3('No shared links yet.', 'မျှဝေထားတာ မရှိသေးပါ။', 'Om nailo.'))}</p>`;
  for (const s of d.shares || []) {
    const row = el('div', 'vrow', `<span><b>${esc(s.title)}</b><small>${esc(new Date(s.created).toLocaleDateString())} · ${s.views} ${esc(L3('views', 'ကြိမ် ကြည့်', 'en'))}</small></span><button class="btn glass sm shl-copy">${esc(L3('Copy', 'Copy', 'Copy'))}</button><button class="btn glass sm shl-del">✕</button>`);
    row.querySelector('.shl-copy').onclick = () => navigator.clipboard.writeText(s.url).then(() => toast(t('Copied')));
    row.querySelector('.shl-del').onclick = async () => { const x = await api('/share/' + s.id, { method: 'DELETE' }).catch(() => null); if (x?.ok) row.remove(); else toast(t('failed')); };
    list.append(row);
  }
}
// Branch map: the chat it was branched from and every branch made from them, as a tree.
function branchFamily(c) {
  const byId = new Map(chats.map((x) => [x.id, x]));
  let root = c; const seen = new Set();
  while (root.branchOf && byId.has(root.branchOf) && !seen.has(root.id)) { seen.add(root.id); root = byId.get(root.branchOf); }
  const kids = (id) => chats.filter((x) => x.branchOf === id && x.messages.length);
  const rows = []; const walk = (x, d) => { if (rows.some((r) => r.c === x) || d > 8) return; rows.push({ c: x, d }); kids(x.id).forEach((k) => walk(k, d + 1)); };
  walk(root, 0);
  return rows;
}
function openBranchMap(c) {
  const rows = branchFamily(c);
  const w = el('div', 'bmap');
  w.innerHTML = `<h3>${esc(L3('Branches', 'ခွဲဆက်ထားတာများ', 'Zomna te'))}</h3><p class="muted">${esc(L3('Each branch shares the start of the chat, then goes its own way. Tap one to open it.', 'Branch တိုင်းက chat ရဲ့ အစကို မျှပြီး ကိုယ့်လမ်းကိုယ် ဆက်တယ်။ ဖွင့်ဖို့ နှိပ်ပါ။', 'Zomna khempeuh in a kipatna tawh kibang hi.'))}</p>`;
  const firstNew = (x) => { const m = x.messages.slice(x.branchAt || 0).find((y) => y.role === 'user' && y.text); return m ? m.text : ''; };
  for (const r of rows) {
    const b = el('button', 'bmap-row' + (r.c === c ? ' on' : ''));
    b.style.marginInlineStart = (r.d * 18) + 'px';
    b.innerHTML = `<b>${r.d ? '↳ ' : ''}${esc(r.c.title || 'Chat')}</b><small>${esc(`${r.c.messages.length} ${L3('messages', 'စာ', 'thu')}`)}${r.c.branchAt ? ' · ' + esc(L3(`after message ${r.c.branchAt}`, `စာ ${r.c.branchAt} ပြီးနောက်`, `thu ${r.c.branchAt} zawh`)) : ''}</small>${firstNew(r.c) ? `<span>${esc(firstNew(r.c).slice(0, 140))}</span>` : ''}`;
    b.onclick = () => { closeSheet(); openChat(r.c.id, r.c.gem); renderChatList(); };
    w.append(b);
  }
  openSheet(w);
}
function toggleArchive(c) {
  const was = c.archived; c.archived = !was; saveChats(); if (c === current && c.archived) openChat(null); renderChatList();
  // Undo for 5 seconds, as for delete.
  snack(was ? L3('Moved back to Recent', 'Recent ထဲ ပြန်ရွှေ့ပြီး', 'Recent ah kik koih') : L3('Archived', 'Archive လုပ်ပြီး', 'Koihkhol zo hi'), L3('Undo', 'ပြန်ယူ', 'Lakkik'), () => { c.archived = was; saveChats(); renderChatList(); });
}
function togglePin(c) {
  c.pinned = !c.pinned; saveChats(); renderChatList();
  toast(c.pinned ? L3('Pinned', 'Pin ထားပြီ', 'Pin zo') : L3('Unpinned', 'Pin ဖြုတ်ပြီ', 'Pin phiat zo'));
}
/** Swipe a chat in the list: right to pin, left to archive (with Undo). Long-press still opens the menu. */
function swipeRow(row, c) {
  const wrap = el('div', 'ci-wrap');
  const pinL = el('span', 'ci-act ci-pin', `${IC.pin}<b>${esc(c.pinned ? L3('Unpin', 'Pin ဖြုတ်', 'Pin phiat') : 'Pin')}</b>`);
  const arcL = el('span', 'ci-act ci-arc', `<b>${esc(L3('Archive', 'Archive', 'Archive'))}</b>${IC.archive}`);
  wrap.append(pinL, arcL, row);
  let s = null;
  row.addEventListener('touchstart', (e) => { const t = e.touches[0]; s = { x: t.clientX, y: t.clientY, on: false, dx: 0 }; }, { passive: true });
  row.addEventListener('touchmove', (e) => {
    if (!s) return;
    const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (!s.on) { if (Math.abs(dx) < 14 || Math.abs(dy) > Math.abs(dx)) { if (Math.abs(dy) > 10) s = null; return; } s.on = true; wrap.classList.add('swiping'); }
    e.stopPropagation(); // keep the menu's own swipe-to-close out of it
    s.dx = Math.max(-140, Math.min(140, dx));
    row.style.transform = `translateX(${s.dx}px)`;
    wrap.dataset.dir = s.dx > 0 ? 'pin' : 'arc'; wrap.classList.toggle('armed', Math.abs(s.dx) > 80);
  }, { passive: true });
  row.addEventListener('touchend', (e) => {
    if (!s?.on) { s = null; return; }
    e.preventDefault(); e.stopPropagation();
    const dx = s.dx; s = null;
    row.style.transition = 'transform .18s'; row.style.transform = '';
    setTimeout(() => { row.style.transition = ''; wrap.classList.remove('swiping', 'armed'); }, 200);
    if (Math.abs(dx) > 80) { buzz(10); if (dx > 0) togglePin(c); else toggleArchive(c); }
  });
  return wrap;
}
function chatActions(c) {
  const fam = branchFamily(c).length;
  return [
    ...(fam > 1 ? [{ icon: I.branch, label: L3(`Branches (${fam})`, `Branch များ (${fam})`, `Zomna (${fam})`), run: () => openBranchMap(c) }] : []),
    { icon: IC.share, label: L3('Share chat', 'Chat မျှဝေ', 'Houlimna hawmsawn'), run: () => shareChat(c) },
    { icon: IC.gear, label: L3('Chat options', 'ဒီ chat ရဲ့ options', 'Houlimna options') + (c.opts && Object.keys(c.opts).length ? ' •' : ''), run: () => chatOptions(c) },
    { icon: IC.pin, label: c.pinned ? L3('Unpin', 'Pin ဖြုတ်', 'Pin phiat') : 'Pin', run: () => togglePin(c) },
    { icon: IC.edit, label: L3('Rename', 'နာမည်ပြောင်း', 'Min khel'), run: () => { const n = prompt(L3('Rename', 'နာမည်ပြောင်း', 'Min khel'), c.title); if (n && n.trim()) { c.title = n.trim().slice(0, 80); saveChats(); renderChatList(); } } },
    { icon: IC.archive, label: c.project ? L3('Move or remove project', 'Project ပြောင်း', 'Project khel') : L3('Move to project', 'Project ထဲ ရွှေ့', 'Project ah suan'), run: () => moveToProject(c, () => { saveChats(); renderChatList(); if (c === current) { $('#headName').textContent = c.gem ? c.gem.name : 'Zolai GPT'; $('#modelName').hidden = !!c.gem; } }) },
    { icon: IC.archive, label: c.archived ? L3('Unarchive', 'Archive ဖြုတ်', 'Archive phiat') : 'Archive', run: () => toggleArchive(c) },
    { icon: IC.trash, label: L3('Delete', 'ဖျက်', 'Phiat'), danger: true, run: () => { const at = chats.indexOf(c); chats = chats.filter((x) => x !== c); saveChats(); if (c === current) openChat(null); renderChatList();
      // Undo instead of a confirm box: the server copy is removed only after 5 seconds.
      const timer = setTimeout(() => chatDeleted(c.id), 5000);
      snack(L3('Chat deleted', 'Chat ဖျက်ပြီး', 'Houlimna phiat zo'), L3('Undo', 'ပြန်ယူ', 'Lakkik'), () => { clearTimeout(timer); chats.splice(Math.max(0, at), 0, c); saveChats(); renderChatList(); }); } },
  ];
}
function renderChatList() {
  const list = $('#chatList'); list.innerHTML = '';
  const q = $('#chatSearch').value.trim().toLowerCase();
  const shown = chats.filter((c) => c.messages.length && (q ? ((c.title || '').toLowerCase().includes(q) || c.messages.some((m) => (m.text || '').toLowerCase().includes(q))) : !c.archived));
  if (!shown.length) { list.append(el('div', 'label', esc(t('recent')))); list.append(el('div', 'empty-note', esc(q ? L3('No chats match', 'ကိုက်တဲ့ chat မရှိ', 'Kituak houlimna om lo') : L3('No chats yet', 'Chat မရှိသေး', 'Houlimna om nai lo')))); return; }
  const day = 864e5, today = new Date(); today.setHours(0, 0, 0, 0);
  const group = (c) => c.pinned ? L3('Pinned', 'Pin ထားတာ', 'Pin te') : c.updated >= +today ? L3('Today', 'ယနေ့', 'Tuni') : c.updated >= today - day ? L3('Yesterday', 'မနေ့က', 'Zan') : c.updated >= today - 7 * day ? L3('Previous 7 days', 'ပြီးခဲ့သော ၇ ရက်', 'Ni 7 sung') : c.updated >= today - 30 * day ? L3('Previous 30 days', 'ပြီးခဲ့သော ၃၀ ရက်', 'Ni 30 sung') : L3('Older', 'အရင်က', 'A lui');
  let last = '';
  for (const c of [...shown].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updated - a.updated)) {
    const g = group(c); if (g !== last) { list.append(el('div', 'label', esc(g))); last = g; }
    const row = el('button', 'chat-item' + (c === current ? ' active' : ''), `${c.gem ? `<span class="ci-gem">${gemAvatar(c.gem, 22)}</span>` : ''}<span class="ci-t">${esc(c.title || 'Chat')}</span>`); row.dataset.chat = c.id;
    row.onclick = () => openChat(c.id);
    let timer; const menu = () => rowSheet(c.title, chatActions(c));
    row.oncontextmenu = (e) => { e.preventDefault(); menu(); };
    row.addEventListener('touchstart', () => { timer = setTimeout(() => { timer = 'fired'; menu(); }, 550); }, { passive: true });
    row.addEventListener('touchend', (e) => { if (timer === 'fired') e.preventDefault(); clearTimeout(timer); });
    row.addEventListener('touchmove', () => clearTimeout(timer), { passive: true });
    list.append(swipeRow(row, c));
  }
}

// ---------- Starter suggestions (the app's starter chips) ----------
const SUGGEST = [
  [I.image, { en: 'Create an image', my: 'ပုံ ဖန်တီး', zom: 'Lim bawl' }, null],
  [I.write, { en: 'Write anything', my: 'တစ်ခုခု ရေးပေး', zom: 'Bang hiam gelh in' }, { en: 'Help me write ', my: 'ရေးပေးပါ: ', zom: 'Gelh dingin hong huh in: ' }],
  [I.learn, { en: 'Help me learn', my: 'လေ့လာဖို့ ကူညီ', zom: 'Sin dingin hong huh in' }, { en: 'Help me learn about ', my: 'ဒီအကြောင်း လေ့လာဖို့ ကူညီပါ: ', zom: 'Hih thu sin dingin hong huh in: ' }],
  [I.boost, { en: 'Boost my day', my: 'ဒီနေ့ကို အားတက်စေ', zom: 'Tuni ka ni hoihsak in' }, { en: 'Give me a few ideas to boost my day today.', my: 'ဒီနေ့ကို ပိုကောင်းစေမယ့် အကြံလေးတွေ ပေးပါ။', zom: 'Tuni ka ni a hoih nadingin ngaihsutna tawmkha hong pia in.' }],
  [I.trip, { en: 'Plan a trip', my: 'ခရီးစဉ် စီစဉ်', zom: 'Khualzinna ngaihsun' }, { en: 'Help me plan a trip to ', my: 'ခရီးစဉ် စီစဉ်ပေးပါ: ', zom: 'Khualzin ding hong ngaihsun sak in: ' }],
];
// Things to tell the pet (shown while it is on): done on this device, no credits.
const PET_SUGGEST = [
  [FACE, { en: 'Jump and dance', my: 'ခုန်ပြီး ကပြ', zom: 'Laam in' }],
  [FACE, { en: 'Peekaboo', my: 'တူတူရေ', zom: 'Diang in' }],
];
addEventListener('zg-pet', () => setTimeout(renderSuggest));
function renderSuggest() {
  const s = $('#suggest'); s.innerHTML = '';
  const pets = petChoice() === 'off' ? [] : PET_SUGGEST.map(([i, l]) => [i, l, l]);
  for (const [icon, label, prompt] of [pets[0], ...SUGGEST, pets[1]].filter(Boolean)) {
    const b = el('button', null, `${icon}<span>${esc(label[lang] || label.en)}</span>`); b.type = 'button';
    b.onclick = () => {
      if (!prompt) { startImage(); return; }
      const p = prompt[lang] || prompt.en;
      if (!/[ :]$/.test(p)) { send(p); return; }
      input.value = p; input.focus(); input.setSelectionRange(p.length, p.length); input.dispatchEvent(new Event('input'));
    };
    s.append(b);
  }
}
function emptyState(on) { $('#empty').hidden = !on; $('#suggest').hidden = !on; }

// ---------- Rendering ----------
const copied = () => toast(t('Copied'));
/** Copy and Share give an answer as clean words (clean.js), not its Markdown. */
const copyClean = (text) => copyAnswer(text).then(() => { copied(); buzz(10); }).catch(() => toast(L3('Copy failed', 'မကူးနိုင်ပါ', 'Copy theih loh')));
const shareClean = (text) => { const words = clean(stripTerms(text)).text; if (navigator.share) navigator.share({ text: words }).catch(() => {}); else navigator.clipboard.writeText(words).then(copied).catch(() => {}); };
/** "3 sources" in the three languages. */
const srcLabel = (n) => L3(n === 1 ? '1 source' : `${n} sources`, `ရင်းမြစ် ${n} ခု`, `${n} a bulpi`);
const following = initFollow($('#scroll'), $('#msgs'), { composer: $('.composer-wrap'), on: () => store.get('zgapp-stay', true), writing: () => !!controller });
/** The words of an answer that is being written: only the blocks that changed are drawn again, each in its final look. */
const written = new WeakMap();
function writeInto(body, words, m) {
  const box = el('div'); box.innerHTML = md(whileWriting(words));
  const fresh = [...box.childNodes].filter((x) => x.nodeType === 1 || x.data?.trim()), html = fresh.map((x) => x.outerHTML ?? x.data), old = written.get(body) || [];
  let same = 0; while (same < html.length && html[same] === old[same]) same++;
  while (body.childNodes.length > same) body.lastChild.remove();
  written.set(body, html); if (same === fresh.length) return;
  box.replaceChildren(...fresh.slice(same));
  tableCards(box); codeCards(box); callouts(box); stepCards(box, m); renderMath(box);
  body.append(...box.childNodes);
}
/** Everything of a message but its words: when that has changed, the whole message is drawn again. */
const besides = (m) => Object.keys(m).filter((k) => k !== 'text' && k !== 'thoughts').map((k) => k + (Array.isArray(m[k]) ? m[k].length : typeof m[k] === 'object' ? '' : m[k])).join();
function renderMessages() {
  const box = $('#msgs'); box.innerHTML = '';
  emptyState(!current.messages.length);
  current.messages.forEach((m, i) => box.append(m.role === 'user' ? userNode(m, i) : botNode(m, i)));
  following.reset();
}
function userNode(m, index) {
  const n = el('div', 'msg user');
  for (const src of m.thumbs || []) { const im = el('img'); im.src = src; im.alt = ''; n.append(im); }
  n.append(document.createTextNode(m.shown ?? m.text ?? ''));
  if (m.queued) n.append(el('div', 'queued', esc(L3('⏳ Sends when you are back online', '⏳ အင်တာနက် ပြန်ရရင် ပို့ပါမယ်', '⏳ Internet om kik ciangin thot ding'))));
  // Long-press (or right-click): the same menu as the Android app.
  const text = () => m.shown ?? m.text ?? '';
  const menu = () => rowSheet('', [
    { icon: I.copy, label: L3('Copy', 'ကူး', 'Copy'), run: () => navigator.clipboard.writeText(text()).then(() => toast(t('Copied'))).catch(() => {}) },
    { icon: IC.edit, label: L3('Edit', 'ပြင်', 'Khel'), run: () => { if (controller) return; const i = current.messages.indexOf(m); if (i < 0) return; current.messages.splice(i); saveChats(); renderMessages(); input.value = m.text || ''; input.focus(); input.dispatchEvent(new Event('input')); } },
    { icon: I.retry, label: L3('Resend', 'ပြန်ပို့', 'Thot kik'), run: () => { if (controller) return; const i = current.messages.indexOf(m); if (i >= 0) retry(i + 1); } },
    { icon: '<b class="tt-ic">Tt</b>', label: L3('Select text', 'စာ ရွေးမယ်', 'Laimal teel'), run: () => { n.style.userSelect = n.style.webkitUserSelect = 'text'; const r = document.createRange(); r.selectNodeContents(n); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } },
    { icon: IC.share, label: L3('Share', 'မျှဝေ', 'Hawmsawn'), run: () => { if (navigator.share) navigator.share({ text: text() }).catch(() => {}); else navigator.clipboard.writeText(text()).then(() => toast(t('Copied'))); } },
    { icon: IC.trash, label: L3('Delete', 'ဖျက်', 'Phiat'), danger: true, run: () => { if (controller) return; const i = current.messages.indexOf(m); if (i < 0) return; current.messages.splice(i, current.messages[i + 1]?.role === 'model' ? 2 : 1); current.updated = Date.now(); saveChats(); renderMessages(); } },
  ]);
  let timer;
  n.oncontextmenu = (e) => { e.preventDefault(); menu(); };
  n.addEventListener('touchstart', () => { timer = setTimeout(() => { timer = 'fired'; menu(); }, 500); }, { passive: true });
  n.addEventListener('touchend', (e) => { if (timer === 'fired') e.preventDefault(); clearTimeout(timer); });
  n.addEventListener('touchmove', () => clearTimeout(timer), { passive: true });
  return n;
}
/** Tables as cards, like the Android app: a "Table" header with Copy (tab-separated) and Download (CSV). */
function tableCards(body) {
  for (const tb of body.querySelectorAll('table')) {
    if (tb.closest('.tbl-card')) continue;
    const card = el('div', 'tbl-card');
    const head = el('div', 'tbl-head', `<span>${esc(L3('Table', 'ဇယား', 'Tabul'))}</span>`);
    const rows = () => [...tb.rows].map((r) => [...r.cells].map((c) => c.textContent.trim()));
    const b = (icon, label, fn) => { const x = el('button', 'icon-btn', icon); x.title = label; x.setAttribute('aria-label', label); x.onclick = fn; head.append(x); };
    b(I.copy, L3('Copy table', 'ဇယား ကူး', 'Tabul copy'), () => navigator.clipboard.writeText(rows().map((r) => r.join('\t')).join('\n')).then(() => toast(t('Copied'))).catch(() => {}));
    b(I.download, L3('Export as CSV', 'CSV အဖြစ် ထုတ်', 'CSV in pusuah'), () => {
      const csv = rows().map((r) => r.map((c) => /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(',')).join('\n');
      const u = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); const a = el('a'); a.href = u; a.download = 'table.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000);
    });
    const wrap = el('div', 'tbl-wrap');
    tb.replaceWith(card); wrap.append(tb); card.append(head, wrap); fitTable(wrap);
  }
}
/** Its cells stand a little closer together when only that brings the last column onto the screen; the edge fades where a wider one goes on. */
function fitTable(box) {
  let was; const over = () => box.scrollWidth > box.clientWidth + 1;
  const edge = () => { const rest = box.scrollWidth - box.clientWidth; box.classList.toggle('more-l', box.scrollLeft > 4); box.classList.toggle('more-r', rest > 4 && box.scrollLeft < rest - 4); };
  const fit = () => {
    const now = box.clientWidth + getComputedStyle(box).fontSize; if (now === was || !box.clientWidth) return edge(); was = now;
    box.classList.remove('tight', 'wider'); if (over()) { box.classList.add('tight'); if (over()) box.classList.replace('tight', 'wider'); }
    edge();
  };
  new ResizeObserver(fit).observe(box); document.fonts.ready.then(() => { was = null; fit(); }); box.addEventListener('scroll', edge, { passive: true });
}
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const fav = (h) => `https://icons.duckduckgo.com/ip3/${encodeURIComponent(h)}.ico`;
/** The "Save as file" choices for an answer (the same as the Android app). */
function exportItems(text) {
  const items = [];
  const sub = /\d\d:\d\d:\d\d[,.]\d{3}\s*-->/.test(text);
  if (sub) items.push({ icon: IC.file, label: L3('Save subtitles', 'Subtitle သိမ်း', 'Subtitle khol') + ' (.srt)', run: () => exportAs(text, 'srt') });
  if (/```/.test(text)) items.push({ icon: IC.archive, label: L3('Save code as ZIP', 'Code ကို ZIP သိမ်း', 'Code ZIP in khol'), run: () => exportAs(text, 'zip') });
  items.push({ icon: IC.file, label: L3('Save as PDF', 'PDF အဖြစ် သိမ်း', 'PDF in khol'), run: () => exportAs(text, 'pdf') });
  items.push({ icon: IC.file, label: L3('Save as Word', 'Word အဖြစ် သိမ်း', 'Word in khol'), run: () => exportAs(text, 'docx') });
  if (/^\s*\|.*\|\s*$/m.test(text) && /^\s*\|?\s*:?-{3,}/m.test(text)) items.push({ icon: IC.file, label: L3('Save table as Excel', 'ဇယားကို Excel သိမ်း', 'Table Excel in khol'), run: () => exportAs(text, 'xlsx') });
  return items;
}
async function exportAs(text, format) {
  toast(L3('Making the file…', 'File လုပ်နေတယ်…', 'File bawl lai…'));
  try {
    const r = await api('/export', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, format, title: current?.title || '' }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.data) return toast(d.message || 'The file could not be made.');
    const bin = atob(d.data), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const u = URL.createObjectURL(new Blob([bytes], { type: d.mime || 'application/octet-stream' }));
    const x = el('a'); x.href = u; x.download = d.name || 'answer.' + format; x.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  } catch { toast('The file could not be made.'); }
}
/** "Branch in new chat": a new chat with the conversation up to this answer. */
function branchChat(index) {
  const from = current;
  const copy = { id: 'c' + Date.now().toString(36), title: (from.title || 'Chat').slice(0, 50) + ' ↳', messages: JSON.parse(JSON.stringify(from.messages.slice(0, index + 1))), updated: Date.now(), gem: from.gem || null, branchOf: from.id, branchAt: index + 1 };
  chats.unshift(copy); saveChats(); openChat(copy.id, copy.gem); renderChatList?.();
  toast(L3('Branched into a new chat', 'Chat အသစ်မှာ ခွဲဆက်ပြီ', 'Houlimna thak ah zom zo'));
}
// Swipe an answer (or use ⋯ → Translate here) to read it in English, Burmese or Zomi; each translation is kept with the chat.
const TR = [[null, 'Original'], ['English', 'English'], ['Burmese', 'မြန်မာ'], ['Zomi (Tedim)', 'Zomi']];
async function viewIn(m, index, to) {
  if (!to || m.tr?.[to]) { m.view = to; saveChats(); updateAt(index); return; }
  toast(L3('Translating…', 'ဘာသာပြန်နေ…', 'Let lai…'));
  try {
    const r = await api('/studio/translate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: m.text.slice(0, 12000), to }) });
    if (r.status === 402) { toast(t('noCredits') || 'No credits'); openPlans(); return; }
    if (!r.ok) throw Object.assign(new Error(), { status: r.status });
    const d = await r.json(); if (!d.text) throw new Error();
    m.tr = { ...(m.tr || {}), [to]: d.text }; m.view = to; saveChats(); updateAt(index);
  } catch (e) {
    // Older server without /studio/translate: ask in the chat instead (works for the last answer).
    if (e.status === 404 && index === current.messages.length - 1) send(`Translate your last answer into ${to}.`);
    else toast(t('failed'));
  }
}
function swipeLang(body, m, index) {
  let x0 = 0, y0 = 0, t0 = 0;
  body.addEventListener('touchstart', (e) => { const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; t0 = Date.now(); }, { passive: true });
  body.addEventListener('touchend', (e) => {
    const p = e.changedTouches[0]; const dx = p.clientX - x0, dy = p.clientY - y0;
    if (Date.now() - t0 > 600 || Math.abs(dx) < 70 || Math.abs(dy) > 40 || e.target.closest('pre, table, .mx-d, .tbl-card')) return;
    if (getSelection()?.toString()) return;
    const at = TR.findIndex((x) => x[0] === (m.view || null));
    const next = TR[(at + (dx < 0 ? 1 : TR.length - 1)) % TR.length][0];
    body.classList.add(dx < 0 ? 'sw-l' : 'sw-r');
    viewIn(m, index, next);
  }, { passive: true });
}
// Zoomable answers: a long answer in an old chat opens short (its first lines); "Deeper" shows the outline, then all.
const freshAnswers = new WeakSet();
const ZOOM = ['short', 'outline', 'full'];
function zoomable(n, body, m, index) {
  const parts = [...body.children].filter((x) => !x.classList.contains('tr-chip'));
  if ((body.textContent || '').length < 1400 || parts.length < 5) return;
  const level = m.zoom || (freshAnswers.has(m) || !store.get('zgapp-zoom', true) ? 'full' : 'short');
  const isHead = (x) => /^H[1-4]$/.test(x.tagName);
  // Short: the opening blocks up to ~300 characters. Outline: those, plus every heading and the block after it.
  const keep = new Set(); let len = 0;
  for (const x of parts) { if (len >= 300 && keep.size) break; keep.add(x); if (!isHead(x)) len += x.textContent.length; }
  if (level === 'outline') parts.forEach((x, i) => { if (isHead(x)) { keep.add(x); if (parts[i + 1]) keep.add(parts[i + 1]); } });
  if (level !== 'full') parts.forEach((x) => { if (!keep.has(x)) x.classList.add('zh'); });
  const hidden = parts.filter((x) => x.classList.contains('zh')).length;
  const set = (z) => { m.zoom = z; saveChats(); updateAt(index); };
  const bar = el('div', 'zoom-bar');
  const chip = (z, label) => { const b = el('button', z === level ? 'on' : '', esc(label)); b.onclick = () => set(z); bar.append(b); };
  chip('short', L3('Short', 'အတို', 'A tom'));
  chip('outline', L3('Outline', 'အဓိကချက်', 'A thupi'));
  chip('full', L3('Full', 'အပြည့်', 'A bup'));
  n.insertBefore(bar, body);
  if (level !== 'full' && hidden) {
    const more = el('button', 'zoom-more', `${esc(L3('Deeper', 'ပိုအသေးစိတ်', 'Thuk zaw'))} <small>· ${hidden} ${esc(L3('more parts', 'အပိုင်း ကျန်', 'a dang om'))}</small> ↓`);
    more.onclick = () => set(ZOOM[ZOOM.indexOf(level) + 1]);
    n.insertBefore(more, body.nextSibling);
  }
}
const askedBefore = (index) => { for (let i = index - 1; i >= 0; i--) if (current.messages[i]?.role === 'user') return current.messages[i].text || ''; return ''; };
const looksZomi = (t, q = '') => lang === 'zom' || /\b(zomi|zolai|tedim)\b/i.test(q) || (t.slice(0, 400).match(/\b(hi|ahi|uh|in|leh|tawh|hiam|zong|khat|ding|maw)\b/gi) || []).length >= 6;
/**
 * Under an answer: Copy · Listen · 👍 · 👎 · ↻ (the last answer only) · ⋯, and "Fast · 2.1s" at the right where there is room
 * for it. A picture has Share and Save in the place of Copy and Listen. Everything else is in ⋯. (The app: ActionRow.)
 */
function actionRow(m, index) {
  const a = el('div', 'actions'), last = index === current.messages.length - 1, pic = m.pics?.[0], text = (m.view && m.tr?.[m.view]) || m.text;
  const btn = (icon, label, fn, on) => { const b = el('button', 'icon-btn' + (on ? ' on' : ''), icon); b.setAttribute('aria-label', label); b.title = label; b.onclick = fn; a.append(b); return b; };
  const vote = (v) => () => { m.vote = m.vote === v ? 0 : v; if (m.vote) teach('vote', { question: askedBefore(index), answer: m.text, vote: v }); saveChats(); updateAt(index); };
  const picture = (what) => () => pictureTo(what, pic, { L: L3, toast });
  if (pic) {
    btn(I.share, L3('Share', 'မျှဝေ', 'Hawmsawn'), picture('share'));
    btn(I.download, L3('Save image', 'ပုံ သိမ်း', 'Lim khol'), picture('save'));
  } else if (m.text) {
    btn(I.copy, L3('Copy', 'ကူး', 'Copy'), () => copyClean(text));
    btn(reading === m ? I.stopListen : I.listen, reading === m ? L3('Stop reading', 'ဖတ်တာ ရပ်', 'Sim tawp in') : L3('Read aloud', 'အသံနဲ့ ဖတ်', 'Aw tawh sim'), () => readAloud(m, index), reading === m);
  }
  btn(I.like, L3('Good response', 'အဖြေကောင်း', 'Good response'), vote(1), m.vote === 1);
  btn(I.dislike, L3('Bad response', 'အဖြေမကောင်း', 'Bad response'), vote(-1), m.vote === -1);
  if (last) { const rb = btn(I.retry, pic ? L3('Create again', 'ထပ်ဖန်တီး', 'Create again') : L3('Regenerate', 'ပြန်ဖြေ', 'Dawng kik'), () => (pic ? retry(index) : popMenu(rb, regenItems(index)))); }
  // Which model answered and how long it took: "Fast · 2.1s" (⚡ when it came from the answer cache).
  const engine = { reason: 'Deep Reason', insight: 'Insight', council: 'Council' }[m.engine] || (m.model && m.model !== 'Auto' ? m.model : /gpt/i.test(m.used || '') ? 'GPT' : /pro/i.test(m.used || '') ? 'Pro' : /flash/i.test(m.used || '') ? 'Fast' : '');
  const meta = m.ms && m.text ? [m.instant ? '⚡' : '', engine, (m.ms / 1000).toFixed(m.ms < 10000 ? 1 : 0) + 's'].filter(Boolean).join(' · ') : '';
  const more = btn(I.dots, L3('More', 'နောက်ထပ်', 'A dang te'), () => {
    const chat = current, items = [], put = (icon, label, run) => items.push({ icon, label, run }), then = (list, title) => () => setTimeout(() => popMenu(more, list(), title), 0);
    if (!pic && m.text) {
      put(I.share, L3('Share', 'မျှဝေ', 'Hawmsawn'), () => shareClean(text));
      // Subtitles, a ZIP of the code, PDF, Word, Excel.
      put(I.download, L3('Save as file', 'File အဖြစ် သိမ်း', 'File in khol'), then(() => exportItems(m.text)));
      put(I.copy, L3('Copy as Markdown', 'Markdown အတိုင်း ကူး', 'Copy as Markdown'), () => navigator.clipboard.writeText(text).then(copied).catch(() => {}));
    }
    put(I.branch, L3('Branch in new chat', 'Chat အသစ်မှာ ခွဲဆက်', 'Houlimna thak ah zom'), () => branchChat(index));
    if (pic) {
      put(I.copy, L3('Copy image', 'ပုံ ကူး', 'Lim copy'), picture('copy'));
      put(IC.edit, L3('Edit image', 'ပုံ ပြင်', 'Lim bawlphat'), () => viewPicture(pic));
    } else if (m.text) {
      put(I.canvas, L3('Open in Canvas', 'Canvas မှာ ဖွင့်', 'Canvas ah hong'), () => openCanvas(m.text, (tx) => { if (tx && tx !== m.text) teach('edit', { question: askedBefore(index), answer: m.text, after: tx }); m.text = tx; chat.updated = Date.now(); saveChats(); if (chat === current) updateAt(index); }));
      put(I.listen, L3('Audio overview', 'အသံ အကျဉ်းချုပ်', 'Aw tawh genna'), () => openPodcast(m.text, chat?.title || ''));
      put(I.globe, L3('Translate here', 'ဒီမှာ ဘာသာပြန်', 'Hih ah let'), then(() => TR.map(([k, l]) => ({ icon: (m.view || null) === k ? I.check : I.globe, label: k ? l : L3('Original', 'မူရင်း', 'A bulpi'), run: () => viewIn(m, index, k) })), L3('Swipe the answer to switch', 'အဖြေကို ပွတ်ဆွဲပြီးလည်း ပြောင်းလို့ရ', 'Dawnna khoih in khel thei')));
      const zomi = looksZomi(m.text, askedBefore(index));
      put(I.write, zomi ? L3('Fix the Zomi', 'Zomi ကို ပြင်', 'Zolai khel') : L3('Suggest a better answer', 'ပိုကောင်းတဲ့ အဖြေ ပေး', 'Dawnna hoih zaw'), () => suggestBetter(askedBefore(index), m.text, zomi));
      put(I.check, L3('Check the facts', 'အချက်အလက် စစ်', 'Thu kician'), () => openFactCheck(m.text, askedBefore(index)));
      put(I.analyze, L3('Analyse deeply', 'နက်နက်နဲနဲ သုံးသပ်', 'Thuk takin ensuit'), () => { closeTabPages(); openAnalyze(m.text, askedBefore(index)); });
      put(PIN_IC, L3('Pin to Notebook', 'Notebook ထဲ Pin', 'Notebook ah pin'), () => pinNote(m.text, true));
      if (last) put(I.write, L3('Change this answer…', 'ဒီအဖြေကို ပြင်…', 'Hih dawnna khel…'), then(adjustItems, L3('Change answer', 'အဖြေ ပြင်', 'Dawnna khel')));
    }
    popMenu(more, items);
    // Also where the row had no room for it.
    const used = meta || m.model || m.used;
    if (used) document.getElementById('pop')?.append(el('div', 'pop-foot', esc(`${L3('Answered by', 'ဖြေတဲ့ model', 'Answered by')}: ${used}`)));
  });
  // The empty first part makes the line break, and the words disappear below it, when they do not fit beside the buttons.
  if (meta) a.append(el('span', 'ans-meta', `<i></i><span>${esc(meta)}</span>`));
  return a;
}
/**
 * An answer that stopped before its end says so (m.cut), and "Continue" under the newest one has the rest written into it (as CutAnswer.kt on Android; the
 * server: ai-server/src/lib/unfinished.ts). 'length': its length limit; 'stopped': the connection was lost, or the AI gave up; 'open': it is being written,
 * and still so if the page was closed meanwhile. Without the photos of its question (gone when the page is loaded again) the rest would be guessed.
 */
function cutNode(m, index) {
  const n = el('div', 'ans-cut', `<span>${esc(m.cut === 'length' ? L3('This answer reached its length limit.', 'အဖြေ ရှည်လွန်းလို့ ဒီနေရာမှာ ရပ်သွားတယ်။', 'Dawnna pen kicing nai lo hi.') : L3('This answer stopped before its end.', 'အဖြေ မပြီးခင် ရပ်သွားတယ်။', 'Dawnna pen kicing nai lo hi.'))}</span>`);
  const asked = current.messages.slice(0, index).reverse().find((x) => x.role === 'user');
  if (index !== current.messages.length - 1 || asked?.thumbs?.length && !asked.images?.length) return n;
  const b = el('button', null, `<b>${esc(L3('Continue', 'ဆက်ရေး', 'Zom in'))}</b>`); b.type = 'button';
  b.onclick = () => { if (!controller) { buzz(10); ask(false, false, false, null, m); } };
  n.append(b); return n;
}
/** "Continue" was pressed and nothing new has come yet: the answer stands as it was. */
const goingOn = (m) => !!(m.pending && m.cut && m.cut !== 'open');
/** What an answer had before its rest was asked for: only what comes after it is news. */
const had = new WeakMap();
function botNode(m, index) {
  const n = el('div', 'msg bot'), writing = m.pending && !goingOn(m);
  // No logo above answers: the pet at the top shows who is answering.
  if (m.instant && !m.pending) n.append(el('div', 'bot-instant', `⚡ ${esc(L3('Instant answer · tap ↻ for a new one', 'ချက်ချင်းအဖြေ · အသစ်လိုရင် ↻ နှိပ်', 'Pai pah dawnna · a thak ding ↻'))}`));
  if (m.research) n.append(researchCard(m.research));
  if (m.agent) n.append(agentCard(m.agent));
  if (m.cards?.length) { const lc = cardsNode(m, saveChats); if (lc) n.append(lc); }
  const body = el('div', 'md');
  if (m.text && m.steps?.some((x) => x.kind === 'search') && !m.research && !m.agent) n.append(searchedLine(m));
  if (m.pending && !m.text && !m.research && !m.agent) body.append(el('div', 'thinking', `<span class="shimmer">${esc(stepLabel(m))}</span>`));
  else if (m.text) {
    // A finished answer keeps its [[terms]] aside and plain text in m.text (copy, share, read aloud stay clean).
    if (!writing && m.text.includes('[[')) { const tt = takeTerms(m.text); m.text = tt.text; m.terms = [...(m.terms || []), ...tt.terms.filter((x) => !m.terms?.some((y) => y.shown.toLowerCase() === x.shown.toLowerCase()))]; }
    const translated = m.view && m.tr?.[m.view], words = translated || m.text;
    const shown = translated || (writing ? stripTerms(m.text) : markCites(m.text, m.cites, m.sources));
    if (writing) { writeInto(body, shown, m); n.besides = besides(m); n.words = body; }
    else { body.innerHTML = md(m.cut ? wholeEnd(shown) : shown); if (!translated) decorate(body, m, WIKI); tableCards(body); codeCards(body); renderMath(body); callouts(body); stepCards(body, m); swipeLang(body, m, index); tapCopy(body, words); }
    if (m.view && m.tr?.[m.view]) { const chip = el('button', 'tr-chip', `${I.globe}<span>${esc(TR.find((x) => x[0] === m.view)?.[1] || m.view)} · ${esc(L3('Show original', 'မူရင်း ပြ', 'A bulpi'))}</span>`); chip.onclick = () => viewIn(m, index, null); body.prepend(chip); }
  }
  if (writing && m.text) body.classList.add('cursor');
  if (m.text || m.pending) n.append(body);
  if (m.text && !m.pending && !m.view) zoomable(n, body, m, index);
  if (m.cut && !m.pending) n.append(cutNode(m, index));
  else if (goingOn(m)) n.append(el('div', 'thinking ans-more', `<span class="shimmer">${esc(stepLabel(m))}</span>`));
  if (m.pics?.length) { const g = el('div', 'pics'); for (const src of m.pics) { const a = el('a'); a.href = src; a.download = 'zolai-gpt.png'; a.onclick = (e) => { e.preventDefault(); viewPicture(src); }; const im = el('img'); im.src = src; im.alt = ''; a.append(im); g.append(a); } n.append(g); }
  // Studio engine: the art-direction brief that drew a Nano Banana Pro picture; edit it and draw again.
  if (m.brief && m.pics?.length) {
    const d = el('details', 'studio-brief', `<summary>🎬 ${esc(L3('Studio brief', 'Studio brief (ပုံဆွဲခဲ့တဲ့ prompt)', 'Studio brief'))}</summary><p>${esc(m.brief)}</p>`);
    const row = el('div', 'sb-row');
    const use = el('button', null, esc(L3('Edit & redraw', 'ပြင်ပြီး ပြန်ဆွဲ', 'Khel in lim kik')));
    use.type = 'button'; use.onclick = () => { startImage(); input.value = m.brief; input.dispatchEvent(new Event('input')); input.focus(); };
    const cp = el('button', null, esc(L3('Copy', 'Copy', 'Copy')));
    cp.type = 'button'; cp.onclick = () => navigator.clipboard.writeText(m.brief).then(() => toast(t('Copied'))).catch(() => {});
    row.append(use, cp); d.append(row); n.append(d);
  }
  if (m.files?.length) {
    const f = el('div', 'files');
    for (const file of m.files) {
      const a = el('a', 'file', `<span class="ext">${esc((file.name.split('.').pop() || 'file').slice(0, 4).toUpperCase())}</span><span><b>${esc(file.name)}</b><br><span class="muted" style="font-size:13px">${Math.max(1, Math.round(file.size / 1024))} KB</span></span>`);
      if (file.url) { a.href = file.url; a.download = file.name; } f.append(a);
    }
    n.append(f);
  }
  if (m.drafts?.length) n.append(draftCards(m, () => { saveChats(); updateAt(index); }));
  if (m.links?.length) {
    const f = el('div', 'links');
    for (const l of m.links) {
      if (l.icon) { f.append(phoneCard(l)); continue; }
      const a = el('a', 'link-card', `<img src="${fav(hostOf(l.url))}" alt="" onerror="this.remove()"><span><b>${esc(l.title)}</b><br><span class="muted">${esc(hostOf(l.url))}</span></span><span class="go">↗</span>`);
      a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; f.append(a);
    }
    n.append(f);
  }
  if (m.error) {
    const e = el('div', 'err-box', `${I.warn}<div>${esc(m.error)}</div>`);
    if (m.errorKind === 'credits') { const b = el('button', 'btn dark', esc(t('seePlans'))); b.onclick = openPlans; e.lastChild.append(el('br'), b); }
    // Email sign-up not verified yet: send the email again, or check again after opening the link.
    if (/verification link/i.test(m.error) && user) {
      e.lastChild.append(el('p', 'err-help', esc(L3(`We sent the link to ${user.email}. Look in Inbox, Spam and Promotions, open the link, then tap "I've verified".`, `${user.email} ကို link ပို့ထားတယ်။ Inbox၊ Spam၊ Promotions မှာ ရှာပြီး link ကို ဖွင့်ပါ၊ ပြီးရင် "Verify လုပ်ပြီးပြီ" ကို နှိပ်ပါ။`, `${user.email} ah link kong khak hi. Inbox, Spam ah zong en in, link hong in.`))));
      const row = el('div', 'err-btns');
      const done = el('button', 'btn dark', esc(L3("I've verified — try again", 'Verify လုပ်ပြီးပြီ — ပြန်စမ်း', 'Verify zo — sin kik')));
      done.onclick = async () => {
        try { await reload(user); await user.getIdToken(true); } catch {}
        if (user.emailVerified) retry(index); else toast(L3('Not verified yet. Open the link in the email first.', 'Verify မဖြစ်သေးဘူး။ Email ထဲက link ကို အရင်ဖွင့်ပါ။', 'Verify nai lo. Link hong masa in.'));
      };
      const again = el('button', 'btn', esc(L3('Send the email again', 'Email ပြန်ပို့', 'Email kik khak')));
      again.onclick = () => sendEmailVerification(user).then(() => toast(L3('Sent. Check your inbox and spam.', 'ပို့ပြီး။ Inbox နဲ့ Spam ကို ကြည့်ပါ။', 'Khak zo.'))).catch(() => toast(L3('Please wait a minute and try again.', 'ခဏစောင့်ပြီး ပြန်စမ်းပါ။', 'Hun khat ngak in.')));
      row.append(done, again);
      e.lastChild.append(row);
    }
    n.append(e);
  }
  if (!m.pending) {
    // The sources have a line of their own, so that no button below is pushed off a small phone.
    if (m.sources?.length) {
      const hosts = [...new Set(m.sources.map((s) => hostOf(s.url)).filter(Boolean))].slice(0, 3);
      const chip = el('button', 'src-chip', `<span class="favs">${hosts.map((h) => `<img src="${fav(h)}" alt="" onerror="this.replaceWith(document.createElement('i'))">`).join('')}</span>${esc(srcLabel(m.sources.length))}`);
      chip.onclick = () => openSources(m.sources); n.append(chip);
    }
    n.append(actionRow(m, index));
  }
  // Council engine: what each expert said, under the answer.
  if (m.council?.length && !m.pending) {
    const ic = { expert: '🎓', critic: '🧐', practical: '🛠️' };
    const d = el('details', 'council', `<summary>🏛️ ${esc(L3('Council notes', 'ကောင်စီ မှတ်ချက်များ', 'Council thugen'))} · ${m.council.map((v) => ic[v.role] || '•').join(' ')}</summary>`);
    for (const v of m.council) d.append(el('div', 'cn-v', `<b>${ic[v.role] || '•'} ${esc(v.name)}</b><p>${esc(v.text)}</p>`));
    n.append(d);
  }
  // Code answers: what changed in the code you pasted, and the sandbox run of the Python.
  if (m.diff?.lines?.length && !m.pending) {
    const d = el('details', 'code-diff', `<summary>± ${esc(L3('Changes to your code', 'သင့် code မှာ ပြင်ထားတာ', 'Na code ah khelna'))} <i class="cd-add">+${m.diff.added}</i> <i class="cd-del">−${m.diff.removed}</i></summary>`);
    d.append(diffPre(m.diff.lines));
    n.append(d);
  }
  if (m.running || m.run) {
    const r = m.run;
    const kind = !r ? 'wait' : r.ok ? 'ok' : r.fixed ? 'fixed' : 'fail';
    const title = { wait: L3('Running the code in a sandbox…', 'Code ကို sandbox ထဲ run ကြည့်နေ…', 'Code sandbox ah tawh lai…'), ok: L3('Ran in a sandbox — it works', 'Sandbox ထဲ run ကြည့်ပြီး — အလုပ်လုပ်တယ်', 'Sandbox ah tawh, a nasem hi'), fixed: L3('The code had an error — fixed and re-run', 'Code မှာ error ရှိခဲ့ — ပြင်ပြီး ပြန် run ပြီး', 'Code ah khialhna om — khel in tawh kik'), fail: L3('The code raised an error', 'Code က error တက်တယ်', 'Code ah khialhna om') }[kind];
    const card = el('div', 'code-run ' + kind, `<b>${{ wait: '…', ok: '▶', fixed: '🛠', fail: '✗' }[kind]} ${esc(title)}</b>${r?.error ? `<pre class="cr-err">${esc(r.error)}</pre>` : ''}`);
    if (r?.output) { const o = el('details', 'cr-out', `<summary>${esc(L3('Output', 'ထွက်လာတဲ့ ရလဒ်', 'Output'))}</summary><pre>${esc(r.output)}</pre>`); card.append(o); }
    if (r?.diff?.length) { const o = el('details', 'cr-fix', `<summary>${esc(L3('What was fixed', 'ပြင်လိုက်တာ', 'Khelna'))}</summary>`); o.append(diffPre(r.diff)); card.append(o); }
    if (r?.fixed) {
      const b = el('button', 'ck-fix', esc(L3('Copy the fixed code', 'ပြင်ပြီး code ကို ကူး', 'Code khelsa copy')));
      b.type = 'button'; b.onclick = () => navigator.clipboard.writeText(r.fixed).then(() => toast(t('Copied')));
      card.append(b);
    } else if (kind === 'fail' && !m.pending && index === current.messages.length - 1) {
      const b = el('button', 'ck-fix', esc(L3('Fix the code', 'Code ကို ပြင်ပေး', 'Code khel')));
      b.type = 'button'; b.onclick = () => send(L3(`Running your code gave this error:\n${r.error}\nPlease fix it and give the full corrected code.`, `Code ကို run တော့ ဒီ error တက်တယ်:\n${r.error}\nပြင်ပြီး code အပြည့်အစုံ ပေးပါ။`, `Code tawh ciangin hih khialhna om:\n${r.error}\nKhel in code buching pia in.`));
      card.append(b);
    }
    n.append(card);
  }
  // Deep Reason: the independent checking pass under the answer.
  if (m.checking || m.check) {
    const v = m.check?.verdict, look = { ok: ['✓', 'ok', L3('Checked', 'ပြန်စစ်ပြီး မှန်', 'Enkik, a man')], issue: ['⚠', 'issue', L3('Check found a problem', 'ပြန်စစ်ရာ အမှား တွေ့', 'Enkik in a khial mu')], unsure: ['?', 'unsure', L3('Could not be verified', 'အတည်ပြုလို့ မရ', 'Enkik thei lo')] }[v] || ['…', 'wait', L3('Checking the answer…', 'အဖြေကို ပြန်စစ်နေ…', 'Dawnna enkik lai…')];
    const card = el('div', 'ans-check ' + look[1], `<b>${look[0]} ${esc(look[2])}</b>${m.check?.note ? `<span>${esc(m.check.note)}</span>` : ''}`);
    if (v === 'issue' && !m.pending && index === current.messages.length - 1) {
      const fix = el('button', 'ck-fix', esc(L3('Fix the answer', 'အဖြေကို ပြင်ပေး', 'Dawnna khel')));
      fix.type = 'button';
      fix.onclick = () => send(L3(`Your checking pass found a problem: "${m.check.note}" Please correct your previous answer and give the corrected final answer.`, `စစ်ဆေးမှုက ပြဿနာ တွေ့တယ်: "${m.check.note}" အရင်အဖြေကို ပြင်ပြီး အမှန် အဖြေကို ပေးပါ။`, `Enkikna in a khial mu hi: "${m.check.note}" Dawnna khel in a man pen pia in.`));
      card.append(fix);
    }
    n.append(card);
  }
  if (!m.pending && m.followups?.length && index === current.messages.length - 1) {
    const f = el('div', 'fu');
    for (const q of m.followups.slice(0, 3)) { const b = el('button', null, `${I.follow}<span>${esc(q)}</span>`); b.onclick = () => send(q); f.append(b); }
    n.append(f);
  }
  return n;
}
/** A line diff (+ added, − removed, … unchanged lines left out). */
function diffPre(lines) {
  const pre = el('pre', 'diff');
  for (const l of lines) { const row = document.createElement('span'); row.className = l.t === '+' ? 'd-add' : l.t === '-' ? 'd-del' : l.s === '…' ? 'd-gap' : 'd-eq'; row.textContent = (l.t === '+' ? '+ ' : l.t === '-' ? '− ' : '  ') + l.s; pre.append(row); }
  return pre;
}
/** The live step while waiting for the first words: real signals from the server only. */
function stepLabel(m) {
  const was = had.get(m), last = m.steps?.slice(was?.steps || 0).at(-1), sites = (m.sources?.length || 0) - (was?.sources || 0);
  if (sites) return L3(`Reading ${sites} sites…`, `site ${sites} ခု ဖတ်နေတယ်…`, `Site ${sites} sim lai…`);
  if (last?.kind === 'search') return L3(`Searching: “${last.t}”`, `ရှာနေတယ်: “${last.t}”`, `Zong lai: “${last.t}”`);
  if (last?.kind === 'tool' && last.t === 'council') return L3('The council is meeting: Expert, Critic, Practical…', 'ကောင်စီ ဆွေးနွေးနေတယ်: Expert၊ Critic၊ Practical…', 'Council kikum lai…');
  if (last?.kind === 'project') return L3(`Reading your project: ${last.t}`, `Project ဖိုင် ဖတ်နေတယ်: ${last.t}`, `Project sim lai: ${last.t}`);
  if (last?.kind === 'tool') return L3('Working on it…', 'လုပ်ဆောင်နေတယ်…', 'Sem lai…');
  return was ? L3('Writing the rest…', 'ကျန်တာ ဆက်ရေးနေတယ်…') : t('Thinking…');
}
/** "Searched: q1 · q2 · 6 sites" above an answer; tap to see the sources. */
function searchedLine(m) {
  const qs = m.steps.filter((x) => x.kind === 'search').map((x) => x.t);
  const b = el('button', 'searched', `${I.globe}<span>${esc(L3('Searched', 'ရှာခဲ့တာ', 'Zong'))}: ${esc(qs.join(' · '))}${m.sources?.length ? ` · ${esc(srcLabel(m.sources.length))}` : ''}</span>`);
  b.onclick = () => { if (m.sources?.length) openSources(m.sources); else b.classList.toggle('open'); };
  return b;
}
/** ⚠️ / 💡 / ✅ quotes become coloured callout boxes (the server writes them as "> 💡 Tip: …"). */
function callouts(body) {
  for (const q of body.querySelectorAll('blockquote')) {
    const t = q.textContent.trim();
    const k = /^⚠️?/.test(t) ? 'warn' : /^💡/.test(t) ? 'tip' : /^✅/.test(t) ? 'done' : '';
    if (k) q.classList.add('callout', 'co-' + k);
  }
}
/** Numbered lists of 3+ steps get tick circles; ticks are kept with the message. Not inside a quote or another list. */
function stepCards(body, m) {
  [...body.children].filter((ol) => ol.tagName === 'OL' && ol.children.length >= 3).forEach((ol, k) => {
    ol.classList.add('steps'); ol.style.counterReset = `st ${ol.start - 1}`;
    const done = new Set(m.ticks?.[k] || []);
    [...ol.children].forEach((li, i) => {
      const b = el('button', 'step-tick'); b.type = 'button'; b.setAttribute('aria-label', L3(`Step ${ol.start + i}`, `အဆင့် ${ol.start + i}`, `Step ${ol.start + i}`)); b.setAttribute('aria-pressed', done.has(i));
      li.classList.toggle('ticked', done.has(i)); li.prepend(b);
      b.onclick = (e) => {
        e.stopPropagation(); done.has(i) ? done.delete(i) : done.add(i);
        (m.ticks ||= {})[k] = [...done]; li.classList.toggle('ticked', done.has(i)); b.setAttribute('aria-pressed', done.has(i)); saveChats();
        if (done.size === ol.children.length) { buzz([6, 60, 6]); toast(L3('All steps done ✅', 'အဆင့်အားလုံး ပြီးပြီ ✅', 'Khalam khempeuh zo ✅')); }
      };
    });
  });
}
/** Double-tap an answer on a touch screen to copy it (on a PC a double-click still selects a word). */
function tapCopy(body, text) {
  let last = 0, moved = false;
  body.addEventListener('touchstart', () => { moved = false; }, { passive: true });
  body.addEventListener('touchmove', () => { moved = true; }, { passive: true });
  body.addEventListener('touchend', (e) => {
    if (moved || e.target.closest('a, button, input, pre, .tbl-card')) return;
    const now = Date.now();
    if (now - last < 320) { last = 0; copyClean(text); }
    else last = now;
  });
}
// Quick follow-ups that reshape the last answer: shorter, longer, simpler, or another language.
function adjustItems() {
  const ask = (q) => () => send(q);
  return [
    { icon: I.write, label: L3('Shorter', 'ပိုတို', 'Tomzaw'), run: ask('Make your last answer shorter. Keep only the key points.') },
    { icon: I.write, label: L3('Longer, more detail', 'ပိုအသေးစိတ်', 'Kicing zaw'), run: ask('Expand your last answer with more detail and examples.') },
    { icon: I.learn, label: L3('Simpler', 'ပိုလွယ်', 'Baihzaw'), run: ask('Explain your last answer more simply, as if to a beginner.') },
    { icon: I.check, label: L3('As a list', 'စာရင်း ပုံစံ', 'List bang'), run: ask('Rewrite your last answer as a short numbered list.') },
    { icon: I.globe, label: 'English', run: ask('Translate your last answer into English.') },
    { icon: I.globe, label: 'မြန်မာ', run: ask('Translate your last answer into Burmese (Myanmar).') },
    { icon: I.globe, label: 'Zomi (Tedim)', run: ask('Translate your last answer into Zomi (Tedim). Put English in brackets for any word you are not sure of.') },
  ];
}
function openSources(sources) {
  const b = el('div');
  b.append(el('h3', null, esc(srcLabel(sources.length))));
  const list = el('div', 'src-list');
  for (const s of sources) {
    const h = hostOf(s.url); if (!h) continue;
    const a = el('a', null, `<img src="${fav(h)}" alt="" onerror="this.style.visibility='hidden'"><span><b>${esc(s.title || h)}</b><span>${esc(h)}</span></span>`);
    a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; list.append(a);
  }
  b.append(list); openSheet(b);
}
function updateAt(i) {
  const box = $('#msgs'); const node = box.children[i]; if (!node) return;
  box.replaceChild(current.messages[i].role === 'user' ? userNode(current.messages[i], i) : botNode(current.messages[i], i), node);
}
function updateLast() {
  const i = current.messages.length - 1, m = current.messages[i], node = $('#msgs').children[i];
  if (node?.words && m.pending && m.text && !goingOn(m) && !m.agent && !m.research && !m.cards?.length && node.besides === besides(m)) writeInto(node.words, stripTerms(m.text), m);
  else updateAt(i);
  following.grown();
}

// ---------- Read aloud (Pro, like the app) ----------
let reading = null, audio = null;
function stopReading() { if (audio) { audio.pause(); audio = null; } const was = reading; reading = null; if (was && current) { const i = current.messages.indexOf(was); if (i >= 0) updateAt(i); } }
// Read-along: highlight the paragraph being spoken (estimated from its share of the text).
function followAlong(a, index) {
  const node = $('#msgs').children[index]; if (!node) return;
  const blocks = [...node.querySelectorAll('.md p, .md li, .md h1, .md h2, .md h3, .md h4, .md blockquote, .md .cb-text')].filter((b) => !b.querySelector('p, li'));
  if (!blocks.length) return;
  let sum = 0; const ends = blocks.map((b) => (sum += Math.max(1, b.textContent.length)));
  const total = Math.min(sum, 1200);
  let last = -1;
  a.ontimeupdate = () => {
    if (!a.duration || !isFinite(a.duration)) return;
    const pos = (a.currentTime / a.duration) * total;
    const i = Math.max(0, ends.findIndex((e) => e >= pos));
    if (i === last) return;
    blocks[last]?.classList.remove('ra-on'); blocks[i].classList.add('ra-on'); last = i;
    const r = blocks[i].getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 160) blocks[i].scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
}
async function readAloud(m, index) {
  if (reading === m) { stopReading(); return; }
  stopReading(); reading = m; updateAt(index);
  try {
    const r = await api('/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: spoken(m.text).slice(0, 1200), readAloud: true }) });
    if (r.status === 403) { reading = null; updateAt(index); toast(t('proOnly')); openPlans(); return; }
    if (!r.ok) throw new Error();
    audio = new Audio(URL.createObjectURL(await r.blob()));
    audio.onended = () => stopReading();
    followAlong(audio, index);
    if (reading === m) await audio.play();
  } catch { reading = null; updateAt(index); toast(t('failed')); }
}

// ---------- Photos ----------
let pending = [], docs = [], imageMode = false, researchMode = false, agentMode = false;
function startAgent() {
  imageMode = false; researchMode = false; agentMode = true; closeTabPages(); closeView();
  drawAttach();
  hint(L3('What should the agent do?', 'Agent ကို ဘာလုပ်ခိုင်းမလဲ?', 'Agent in bang sem ding?')); input.focus(); updateSend();
  toast(L3('Agent mode: give a job — I plan it, search, read, calculate and use plugins myself.', 'Agent mode: အလုပ်တစ်ခု ခိုင်းပါ — ကိုယ်တိုင် plan ဆွဲ၊ ရှာ၊ ဖတ်၊ တွက်ပြီး plugin တွေ သုံးပြီး လုပ်ပေးပါမယ်။', 'Agent mode: na khat sem sak in.'));
}
function startResearch() {
  imageMode = false; agentMode = false; researchMode = true; closeTabPages(); closeView(); drawAttach();
  hint(L3('What should I research?', 'ဘာကို သုတေသန လုပ်ပေးရမလဲ?', 'Bang kan ding?')); input.focus(); updateSend();
  toast(L3('Deep Research: ask a big question — I search many sources and write a report.', 'Deep Research: မေးခွန်းကြီး မေးပါ — အရင်းအမြစ် အများကြီး ရှာပြီး အစီရင်ခံစာ ရေးပေးပါမယ်။', 'Deep Research: dotna lian dong in.'));
}
function startImage() {
  imageMode = true; hint(L3('Describe the image you want', 'လိုချင်တဲ့ ပုံကို ဖော်ပြပါ', 'Na deih lim gen in')); input.focus(); updateSend();
  toast(L3('Image mode: describe a picture', 'ပုံဖန်တီး mode: ပုံကို ဖော်ပြပါ', 'Lim bawlna: lim gen in'));
}
async function readDoc(file, limit = 60000) {
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
    if (!window.pdfjsLib) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = '/app/vendor/pdf.min.js'; sc.onload = res; sc.onerror = rej; document.head.append(sc); });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/app/vendor/pdf.worker.min.js';
    const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    let out = '';
    for (let i = 1; i <= Math.min(pdf.numPages, limit > 60000 ? 400 : 60) && out.length < limit; i++) { const tc = await (await pdf.getPage(i)).getTextContent(); out += tc.items.map((x) => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n\n'; }
    return out;
  }
  return (await file.text()).slice(0, limit);
}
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
$('#plusBtn2').onclick = () => openAttach({
  camera: () => $('#camInput').click(), photos: () => $('#fileInput').click(), files: () => $('#docInput').click(),
  live: () => openLive(), image: startImage, bible: () => openBible(), research: startResearch, agent: startAgent,
  make: () => { input.value = L3('Make a file: ', 'ဖိုင် ပြုလုပ်ပေးပါ: ', 'File bawl in: '); input.focus(); input.dispatchEvent(new Event('input')); },
});
$('#camInput').onchange = (ev) => { $('#fileInput').onchange({ target: ev.target }); };
$('#docInput').onchange = async (ev) => {
  for (const f of [...ev.target.files].slice(0, 3)) {
    try { const text = (await readDoc(f)).trim(); if (!text) { toast(L3('No text found in that file.', 'ဖိုင်ထဲမှာ စာ မတွေ့ပါ။', 'File sungah laimal om lo hi.')); continue; } docs.push({ name: f.name, text }); }
    catch { toast('Could not read ' + f.name); }
  }
  ev.target.value = ''; drawAttach();
};
$('#fileInput').onchange = async (ev) => {
  for (const f of [...ev.target.files].slice(0, 4 - pending.length)) {
    try {
      const big = await shrink(f, 1536, 0.85), thumb = await shrink(f, 240, 0.7);
      pending.push({ mimeType: 'image/jpeg', data: big.split(',')[1], thumb });
    } catch { toast('Could not read that photo'); }
  }
  ev.target.value = ''; drawAttach();
};
// Tap a picture: full screen with Share / Copy / Save / Edit (the same as the Android app).
function viewPicture(src) {
  openImageViewer(src, { L: L3, toast, edit: async (dataUrl, prompt) => {
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const big = await shrink(blob, 1536, 0.9), thumb = await shrink(blob, 240, 0.7);
      pending = [{ mimeType: 'image/jpeg', data: big.split(',')[1], thumb }]; drawAttach();
      imageMode = true; researchMode = false; agentMode = false; drawAttach();
      if (prompt) send(prompt);
      else { hint(L3('Describe the change you want', 'ဘာပြောင်းချင်လဲ ရေးပါ', 'Na khel nop gen in')); input.focus(); updateSend(); }
    } catch { toast(L3('Could not open that picture', 'ပုံကို ဖွင့်လို့ မရပါ', 'Lim hong thei lo')); }
  } });
}
function drawAttach() {
  const row = $('#attachRow'); row.innerHTML = ''; row.hidden = !pending.length;
  row.hidden = !pending.length && !docs.length && !agentMode;
  if (agentMode) {
    const c = el('div', 'mode-chip', `🤖 ${esc(L3('Agent mode', 'Agent mode', 'Agent mode'))}`);
    const x = el('button', null, '✕'); x.setAttribute('aria-label', 'Turn off Agent mode');
    x.onclick = () => { agentMode = false; hint(t('Ask Zolai GPT')); drawAttach(); };
    c.append(x); row.append(c);
    if (!input.value.trim()) for (const [sign, label, text] of AGENT_TEMPLATES()) {
      const b = el('button', 'tpl-chip', `${icon3(sign)} ${esc(label)}`);
      b.onclick = () => { input.value = text; input.dispatchEvent(new Event('input')); input.focus(); drawAttach(); };
      row.append(b);
    }
  }
  pending.forEach((p, i) => { const d = el('div', 'th'); const im = el('img'); im.src = p.thumb; const x = el('button', null, '✕'); x.onclick = () => { pending.splice(i, 1); drawAttach(); }; d.append(im, x); row.append(d); });
  docs.forEach((f, i) => { const d = el('div', 'th doc', `<span class="ext">${esc((f.name.split('.').pop() || 'TXT').slice(0, 4).toUpperCase())}</span><span class="dn">${esc(f.name)}</span>`); const x = el('button', null, '✕'); x.onclick = () => { docs.splice(i, 1); drawAttach(); }; d.append(x); row.append(d); });
  updateSend();
}

// ---------- Dictation (the mic in the composer) ----------
let rec = null;
$('#micBtn').onclick = async () => {
  if (rec) { rec.stop(); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { toast('Allow the microphone to dictate.'); return; }
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume();
  const src = ctx.createMediaStreamSource(stream); const proc = ctx.createScriptProcessor(4096, 1, 1);
  const chunks = []; let quiet = 0, heard = false;
  proc.onaudioprocess = (e) => {
    const d = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d));
    let s = 0; for (const v of d) s += v * v; const loud = Math.sqrt(s / d.length) > 0.02;
    if (loud) { heard = true; quiet = 0; } else if (heard) quiet += d.length / ctx.sampleRate;
    if ((heard && quiet > 1.6) || chunks.length * d.length / ctx.sampleRate > 45) rec?.stop();
  };
  src.connect(proc); proc.connect(ctx.destination);
  $('#micBtn').classList.add('rec'); hint(t('Listening…'));
  rec = {
    stop: async () => {
      rec = null; proc.disconnect(); stream.getTracks().forEach((x) => x.stop());
      $('#micBtn').classList.remove('rec'); hint(t('Ask Zolai GPT'));
      const rate = ctx.sampleRate; ctx.close().catch(() => {});
      if (!heard) return;
      const { encodeWav } = await import('./features.js?v=136');
      const form = new FormData();
      form.append('file', new Blob([encodeWav(chunks, rate, 16000)], { type: 'audio/wav' }), 'speech.wav');
      form.append('language', { zom: 'ctd' }[lang] || (AI_LANG[lang] ? lang : 'en'));
      try {
        const r = await api('/transcribe', { method: 'POST', body: form });
        const j = await r.json().catch(() => ({}));
        if (r.status === 402) { toast(j.message || t('noCredits')); return; }
        if (j.text) { input.value = (input.value ? input.value.trimEnd() + ' ' : '') + j.text; input.dispatchEvent(new Event('input')); input.focus(); }
      } catch { toast(t('failed')); }
    },
  };
};

// ---------- Context bar: what the AI uses in this chat; tap a chip to switch it off here ----------
const ctxOff = (k) => !!current?.opts?.off?.includes(k);
function drawCtx() {
  let bar = document.getElementById('ctxbar');
  if (!bar) { bar = el('div', 'ctxbar'); bar.id = 'ctxbar'; document.querySelector('.composer-wrap').prepend(bar); }
  if (!current?.messages.length) { bar.hidden = true; return; }
  const o = current.opts || {};
  const chips = [];
  const proj = current.project?.name || current.gem?.project;
  if (proj) chips.push({ t: '📁 ' + proj, info: L3(`This chat is in the project “${proj}”; its instructions apply.`, `ဒီ chat က “${proj}” project ထဲမှာ ရှိလို့ project ညွှန်ကြားချက်တွေ သက်ရောက်တယ်။`, `Project “${proj}” sung ah om hi.`) });
  else if (current.gem) chips.push({ t: '💎 ' + current.gem.name, info: L3('This chat uses a Gem.', 'ဒီ chat က Gem သုံးတယ်။', 'Gem zang hi.') });
  if (store.get('zgapp-saved', []).length || learnOn()) chips.push({ k: 'memory', t: '🧠 ' + L3('Memory', 'Memory', 'Memory') });
  if (knowledgeOn()) chips.push({ k: 'knowledge', t: '📚 Knowledge' });
  if (activeTeam()) chips.push({ k: 'team', t: '👥 Team' });
  if (mode !== 'gpt') chips.push({ k: 'web', t: '🌐 Web', off: o.web === 'off' });
  if (o.length) chips.push({ t: o.length === 'short' ? L3('Short answers', 'အဖြေတို', 'Dawnna tom') : L3('Long answers', 'အဖြေရှည်', 'Dawnna sau'), opts: true });
  if (o.lang) chips.push({ t: o.lang, opts: true });
  if (o.tone) chips.push({ t: o.tone, opts: true });
  if (!chips.length) { bar.hidden = true; return; }
  bar.hidden = false; bar.innerHTML = '';
  for (const c of chips) {
    const off = c.k === 'web' ? c.off : c.k && ctxOff(c.k);
    const b = el('button', 'ctx-chip' + (off ? ' off' : ''), esc(c.t)); b.type = 'button';
    if (c.k) b.title = off ? L3('Off in this chat · tap to turn on', 'ဒီ chat မှာ ပိတ်ထား · နှိပ်ရင် ဖွင့်', 'Off · on nadingin nuai in') : L3('Used in this chat · tap to turn off here', 'ဒီ chat မှာ သုံးနေ · နှိပ်ရင် ဒီမှာ ပိတ်', 'Zang hi · off nadingin nuai in');
    b.onclick = () => {
      if (c.info) { toast(c.info); return; }
      if (c.opts) { chatOptions(current); return; }
      const opts = current.opts || (current.opts = {});
      if (c.k === 'web') { if (opts.web === 'off') delete opts.web; else opts.web = 'off'; }
      else { const list = new Set(opts.off || []); if (list.has(c.k)) list.delete(c.k); else list.add(c.k); if (list.size) opts.off = [...list]; else delete opts.off; }
      if (!Object.keys(opts).length) delete current.opts;
      saveChats(); drawCtx();
      toast(off ? L3(`${c.t} is on for this chat`, `${c.t} ဒီ chat မှာ ဖွင့်ပြီ`, `${c.t} on`) : L3(`${c.t} is off for this chat`, `${c.t} ဒီ chat မှာ ပိတ်ပြီ`, `${c.t} off`));
    };
    bar.append(b);
  }
}

// ---------- Sending ----------
let controller = null;
const input = $('#input');
new ResizeObserver(() => { const w = input.clientWidth; if (w !== hint.was) { hint.was = w; hint(); } }).observe(input); document.fonts.ready.then(() => hint());
// Intent preview: while typing, one quiet line says what will happen (mode, context, cost). Tap the mode to change it.
function drawIntent(empty) {
  let bar = document.getElementById('intent');
  if (!bar) { bar = el('div', 'intent'); bar.id = 'intent'; $('#composer').before(bar); }
  if (empty || controller) { bar.hidden = true; return; }
  const parts = [];
  const m = MODELS.find((x) => x.id === mode);
  const what = imageMode ? [I.image, L3('Make an image', 'ပုံ ဖန်တီး', 'Lim bawl')] : researchMode ? [I.globe, 'Deep research'] : agentMode ? [I.auto, 'Agent'] : [m?.icon || I.auto, m?.name || 'Auto'];
  parts.push(`<button type="button" class="in-mode">${what[0]}<span>${esc(what[1])}</span></button>`);
  const eng = !imageMode && ENGINES.find((x) => x.id && x.id === engine());
  if (eng) parts.push(`<span>⚙ ${esc(eng.name[lang] || eng.name.en)}</span>`);
  const chip = (txt) => parts.push(`<span>${esc(txt)}</span>`);
  if (current?.gem?.project) chip('📁 ' + current.gem.project); else if (current?.gem) chip('💎 ' + current.gem.name);
  if ((store.get('zgapp-saved', []).length || learnOn()) && !ctxOff('memory')) chip(L3('Memory', 'Memory', 'Memory'));
  const files = pending.length + docs.length; if (files) chip(files + ' ' + L3(files === 1 ? 'file' : 'files', 'ဖိုင်', 'file'));
  if (knowledgeOn() && !ctxOff('knowledge')) chip('Knowledge'); if (activeTeam() && !ctxOff('team')) chip('Team');
  if (mode === 'gpt' && !imageMode && !researchMode) chip(L3('No web', 'Web မပါ', 'Web om lo'));
  if (imageMode) { const pro = store.get('zgapp-imgpro', false); parts.push(`<button type="button" class="img-q${pro ? ' on' : ''}" title="${esc(L3('Nano Banana Pro: sharper detail and readable text in pictures (paid plans)', 'Nano Banana Pro: ပိုကြည်လင်ပြီး ပုံထဲ စာ ရေးနိုင် (ငွေပေး plan)', 'Nano Banana Pro'))}">🍌 ${esc(pro ? 'Nano Banana Pro' : L3('Standard · tap for Pro', 'ပုံမှန် · Pro အတွက် နှိပ်', 'Tavuan · Pro'))}</button>`); }
  const cost = !imageMode && !researchMode && !agentMode && credits?.costs?.[mode];
  if (cost && !credits?.unlimited) chip(`~${cost} credits`);
  bar.innerHTML = parts.join('<i>·</i>'); bar.hidden = false;
  bar.querySelector('.in-mode').onclick = () => { if (!imageMode && !researchMode && !agentMode) $('#modelBtn').click(); };
  const q = bar.querySelector('.img-q'); if (q) q.onclick = () => { store.set('zgapp-imgpro', !store.get('zgapp-imgpro', false)); drawIntent(false); input.focus(); };
}
let petBusy = false;
function updateSend() {
  const b = $('#sendBtn');
  const empty = !input.value.trim() && !pending.length && !docs.length;
  b.className = 'send' + (controller ? ' stop' : empty ? '' : ' go');
  // The pet acts while an answer is coming, then shows it is done (or sad when it failed).
  if (controller) petBusy = true; else if (petBusy) { petBusy = false; const last = current?.messages?.at(-1); petDone(last?.role === 'model' && !!(last.error || last.cut === 'stopped')); }
  b.setAttribute('aria-label', controller ? 'Stop' : empty ? 'Live' : 'Send');
  b.innerHTML = controller ? I.stop : empty ? I.wave : I.up;
  if (typeof refreshTabbar === 'function') refreshTabbar();
  drawIntent(empty); drawCtx();
}
input.addEventListener('input', () => { wakeServer(); input.style.height = 'auto'; input.style.height = Math.min(168, input.scrollHeight) + 'px'; updateSend(); if (agentMode) drawAttach(); });
input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#composer').requestSubmit(); } });
$('#composer').onsubmit = (e) => {
  e.preventDefault();
  if (controller) { buzz(25); controller.abort(); return; }
  if (!input.value.trim() && !pending.length && !docs.length) { openLive(); return; }
  buzz(10); send(input.value);
};

/** Haptics (phones that support it): a tick on send, on stop and when an answer ends; off in Profile. */
function buzz(pattern) { try { if (store.get('zgapp-haptics', true)) navigator.vibrate?.(pattern); } catch { /* not supported */ } }
function send(text) {
  text = String(text || '').trim();
  if ((!text && !pending.length && !docs.length) || controller) return;
  // "Jump and dance": an order for the pet. It does it at once, on this device; the AI is not asked.
  if (!pending.length && !docs.length && !imageMode && !researchMode && !agentMode && petOrder(text)) { if (input.value.trim() === text) { input.value = ''; input.style.height = 'auto'; updateSend(); } return; }
  // "@handle on a beach": your avatar photo goes with the prompt (as on Android).
  const myPic = meAvatar();
  const avatarRe = new RegExp(`(^|\\s)@(${meHandle().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|me)\\b`, 'i');
  const usesAvatar = !!(myPic && meAvatarOn() && avatarRe.test(text) && !pending.some((p) => p.avatar));
  if (usesAvatar) pending.unshift({ mimeType: 'image/jpeg', data: myPic.split(',')[1], thumb: myPic, avatar: true });
  const attached = docs.map((f) => `📎 ${f.name}\n\n${f.text}`).join('\n\n');
  const msg = { role: 'user', text: text + (attached ? (text ? '\n\n' : '') + attached : ''), shown: docs.length ? text + '\n' + docs.map((f) => '📎 ' + f.name).join('\n') : undefined, images: pending.map(({ mimeType, data }) => ({ mimeType, data })), thumbs: pending.map((p) => p.thumb) };
  if (usesAvatar) msg.avatar = true;
  const makeImage = imageMode; imageMode = false; const research = researchMode; researchMode = false; const agentRun = agentMode; if (!agentMode) hint(t('Ask Zolai GPT'));
  petAsk(text, { image: makeImage, research, agent: agentRun }); bondRecord('chat');
  pending = []; docs = []; drawAttach();
  input.value = ''; input.style.height = 'auto';
  current.messages.push(msg);
  if (!current.title) current.title = (text || 'Photo').slice(0, 60);
  if (!chats.includes(current)) chats.unshift(current);
  current.updated = Date.now();
  emptyState(false);
  // Offline queue: a plain question waits and goes out by itself when the internet is back.
  if (!navigator.onLine && !makeImage && !research && !agentRun) { msg.queued = true; saveChats(); $('#msgs').append(userNode(msg)); following.reset(); return; }
  $('#msgs').append(userNode(msg));
  if (makeImage) createImage(msg); else ask(research, agentRun);
}
/** Sends the open chat's waiting message, if it has one and the internet is back. */
function flushQueued() {
  if (!navigator.onLine || controller || !current) return;
  const last = current.messages[current.messages.length - 1];
  if (!last?.queued) return;
  delete last.queued; saveChats(); renderMessages(); ask();
}
async function createImage(msg) {
  const bot = { role: 'model', text: '', pending: true, model: L3('Image', 'ပုံ', 'Lim') };
  current.messages.push(bot); $('#msgs').append(botNode(bot, current.messages.length - 1)); following.start();
  controller = new AbortController(); updateSend();
  try {
    const r = await api('/image', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ quality: store.get('zgapp-imgpro', false) ? 'pro' : null, prompt: msg.avatar ? msg.text.replace(new RegExp(`@(${meHandle().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|me)\\b`, 'gi'), 'the person in this photo (keep their face exactly the same)') : msg.text, image: msg.images?.[0] || null }), signal: controller.signal });
    const j = await r.json().catch(() => ({}));
    if (r.status === 402) { bot.error = j.message || t('noCredits'); bot.errorKind = 'credits'; }
    else if (!r.ok) bot.error = j.message || t('failed');
    else { if (j.model === 'pro') bot.model = 'Nano Banana Pro'; if (j.brief) bot.brief = String(j.brief).slice(0, 1200); bot.pics = (j.images || []).map((x) => `data:${x.mimeType};base64,${x.data}`); for (const src of bot.pics) keepImage(src, msg.text); bot.text = j.text || ''; if (!bot.pics.length && !bot.text) bot.error = t('failed'); }
  } catch (e) { if (e?.name !== 'AbortError') bot.error = t('failed'); }
  bot.pending = false; controller = null; updateSend(); updateLast(); current.updated = Date.now(); saveChats(); loadCredits();
}
/** Regenerate choices: the same model, or once with a faster or a smarter one. */
function regenItems(index) {
  const once = (id) => () => { if (!allowed(id)) return toast(L3('Needs a higher plan', 'Plan မြင့်မှ ရပါမယ်', 'Plan sang kisam')); retry(index, id); };
  return [
    { icon: I.retry, label: L3('Regenerate', 'ပြန်ဖြေ', 'Dawng kik'), run: () => retry(index) },
    { icon: I.bolt, label: L3('Faster (Fast model)', 'ပိုမြန် (Fast)', 'Manlang zaw (Fast)'), run: once('fast') },
    { icon: I.think, label: L3('Smarter (Thinking model)', 'ပိုတော် (Thinking)', 'Pil zaw (Thinking)'), run: once('thinking') },
    // Once with another answer engine (the chosen engine stays as it is).
    { icon: I.think, label: L3('Reason it through (Deep Reason)', 'အဆင့်ဆင့် တွေးပြီး ပြန်စစ် (Deep Reason)', 'Ngaihsut kik (Deep Reason)'), run: () => retry(index, 'engine:reason') },
    { icon: I.gem, label: L3('Ask the Council', 'ကောင်စီကို မေး (Council)', 'Council dong'), run: () => retry(index, 'engine:council') },
    { icon: I.fable, label: L3('Deeper insight (Insight)', 'ရှုထောင့်စုံ (Insight)', 'Thuk zaw (Insight)'), run: () => retry(index, 'engine:insight') },
    { icon: I.write, label: L3('Shorter', 'ပိုတို', 'Tomzaw'), run: () => send('Make your last answer shorter. Keep only the key points.') },
    { icon: I.write, label: L3('Longer, more detail', 'ပိုအသေးစိတ်', 'Kicing zaw'), run: () => send('Expand your last answer with more detail and examples.') },
  ];
}
function retry(index, once) {
  if (controller) return;
  const was = current.messages[index]; if (was?.role === 'model' && was.text) teach('regenerate', { question: askedBefore(index), answer: was.text });
  current.messages.splice(index);
  if (!current.messages.length || current.messages[current.messages.length - 1].role !== 'user') return renderMessages();
  renderMessages(); ask(false, false, true, once);
}
/** A map, message, call, song or timer that waits for a tap. */
function phoneCard(l) {
  const a = el(l.url ? 'a' : 'button', 'link-card', `<span class="ph-i">${icon3(l.icon)}</span><span><b>${esc(l.title)}</b><br><span class="muted">${esc(l.sub)}</span></span><span class="go">${l.timer ? '▶' : '↗'}</span>`);
  if (l.url) { a.href = l.url; if (/^https:/.test(l.url)) { a.target = '_blank'; a.rel = 'noopener'; } }
  else if (l.timer) { a.type = 'button'; const note = a.querySelector('.muted'); a.onclick = () => runTimer(note, l.timer, l.sub, L3('Time is up!', 'အချိန် ပြည့်ပါပြီ!')); }
  else { a.type = 'button'; a.onclick = () => (navigator.share ? navigator.share({ text: l.share }) : navigator.clipboard.writeText(l.share).then(() => toast(t('Copied')))).catch(() => {}); }
  return a;
}
/** Files (and charts from the Code Interpreter) and app links that come with an answer. */
function extra(bot, event, d, paint) {
  if (event === 'file' && d.data) {
    const bytes = Uint8Array.from(atob(d.data), (ch) => ch.charCodeAt(0));
    const mime = d.mime || 'application/octet-stream';
    if (/^image\//.test(mime)) (bot.pics ||= []).push(`data:${mime};base64,${d.data}`);
    else (bot.files ||= []).push({ name: d.name, size: d.size, url: URL.createObjectURL(new Blob([bytes], { type: mime })) });
  } else if (event === 'action' && d.name === 'draft' && d.args && /^https:\/\/(mail|calendar)\.google\.com\//.test(d.args.url || '')) {
    (bot.drafts ||= []).push({ ...d.args });
  } else if (event === 'action' && d.name === 'open_website' && /^https:\/\//.test(d.args?.url || '')) {
    (bot.links ||= []).push({ url: d.args.url, title: d.args.title || hostOf(d.args.url) });
  } else if (event === 'action') {
    const made = phoneAction(d.name, d.args, lang);
    if (made?.draft) (bot.drafts ||= []).push(made.draft); if (made?.link) (bot.links ||= []).push(made.link);
  }
  paint();
}
const cannotGoOn = () => L3('Zolai GPT could not go on right now. Please try again.', 'အခု ဆက်မရေးနိုင်သေးဘူး။ ခဏနေ ထပ်ကြိုးစားကြည့်ပါ။');
/** [half]: an answer that was cut off (the last message): its rest is written into it. */
async function ask(research = false, agentRun = false, fresh = false, once = null, half = null) {
  // "engine:reason" etc.: this one answer with another engine, on the usual model.
  const onceEngine = typeof once === 'string' && once.startsWith('engine:') ? once.slice(7) : null;
  if (onceEngine) once = null;
  const bot = half || { role: 'model', text: '', pending: true }; freshAnswers.add(bot);
  if (half) {
    had.set(half, { steps: half.steps?.length || 0, sources: half.sources?.length || 0 });
    half.pending = true; if (half.cut !== 'length') half.cut = 'stopped'; delete half.view; delete half.zoom; updateLast();
  } else {
    current.messages.push(bot);
    $('#msgs').append(botNode(bot, current.messages.length - 1)); following.start();
  }
  controller = new AbortController(); updateSend();
  const turns = half ? current.messages : current.messages.slice(0, -1), asked = turns.map((m) => m.role).lastIndexOf('user');
  const history = turns.map((m, i) => {
    const out = { role: m.role, text: wordsOf(m) };
    if (i === asked && m.images?.length) out.images = m.images;
    // The answer goes back exactly as it is here (the server counts how much of it stays); a file it already has is not made again.
    if (m === half && m.files?.length) out.made = true;
    return out;
  }).filter((m) => m.text || m.images);
  if (half) history.push({ role: 'user', text: 'Continue exactly where you stopped.' });
  const now = new Date();
  const body = {
    messages: history, resume: half ? true : undefined, mode: once || mode, gem: current.gem ? { name: current.gem.name, instructions: current.gem.instructions } : null,
    context: {
      ...(current.project ? { project: { id: current.project, name: current.gem?.name || 'Project' } } : {}),
      savedInfo: [alarmNote(history.filter((m) => m.role === 'user').at(-1)?.text), ...(ctxOff('memory') ? [] : store.get('zgapp-saved', []))].filter(Boolean), learn: !ctxOff('memory') && learnOn(),
      language: current.opts?.lang || AI_LANG[lang], userName: user?.displayName || undefined,
      length: current.opts?.length || undefined, noWeb: current.opts?.web === 'off' || undefined,
      localTime: now.toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      plugins: enabledPlugins(), knowledge: (!ctxOff('knowledge') && knowledgeOn()) || undefined, team: (!ctxOff('team') && activeTeam()) || undefined,
      personality: current.opts?.tone || (store.get('zgapp-personality', 'Default') === 'Default' ? undefined : store.get('zgapp-personality')),
      engine: onceEngine || engine() || undefined, fresh: fresh || undefined, terms: true,
    },
  };
  // Drawing takes at most about a quarter of the time, so scrolling stays smooth on a slow phone and in a very long answer.
  let frame = 0, rest = 0;
  const paint = () => {
    if (frame) return; frame = 1;
    const draw = () => requestAnimationFrame(() => { frame = 0; if (!bot.pending) return; const from = performance.now(); updateLast(); rest = from + (performance.now() - from) * 4; });
    const wait = rest - performance.now(); if (wait > 8) setTimeout(draw, wait); else draw();
  };
  if (agentRun) {
    try { await runAgentTask(bot, history.at(-1)?.text || '', history.slice(0, -1).slice(-10), controller.signal, paint, (event, d) => extra(bot, event, d, paint)); }
    catch (e) { if (e?.name !== 'AbortError') bot.error = t('failed'); }
    if (bot.agent?.bg && !bot.error) {
      // Background job: the composer is free again; the answer fills in as the server works.
      controller = null; updateSend(); updateLast(); current.updated = Date.now(); saveChats();
      followJob(bot, jobChanged(bot));
      return;
    }
    bot.pending = false;
    if (!bot.text && !bot.error && !bot.drafts && !bot.links) bot.error = t('failed');
    controller = null; updateSend(); updateLast(); current.updated = Date.now(); saveChats();
    if (!credits?.unlimited) loadCredits();
    return;
  }
  if (research) {
    try { await runResearch(bot, history.at(-1)?.text || '', controller.signal, paint); }
    catch (e) { if (e?.name !== 'AbortError') bot.error = t('failed'); }
    bot.pending = false;
    if (!bot.text && !bot.error) bot.error = t('failed');
    controller = null; updateSend(); updateLast(); current.updated = Date.now(); saveChats();
    if (!credits?.unlimited) loadCredits();
    return;
  }
  // The server says whether an answer that is cut off can be gone on with, and (keep) how much of a half one stays: only then new words are written.
  let canGoOn = false, joined = !half, ended = false, note = '', plans = false; const spent = half?.ms || 0, from = Date.now();
  /** It went wrong. What can be gone on with stays as it is, with its sign; otherwise the reason stands under it. After "done" only extras were still on their way. */
  const failed = (words) => {
    if (ended) return; ended = true;
    const why = reason(words);
    if (!joined || canGoOn && bot.text.trim()) { if (joined) bot.cut = 'stopped'; if (half) note = why; } else { delete bot.cut; bot.error = why; }
  };
  try {
    const res = await api('/chat', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream' }, body: JSON.stringify(body), signal: controller.signal });
    if (!res.ok || !res.body) {
      const j = await res.json().catch(() => ({}));
      if (res.status === 402) { failed(j.message || t('noCredits')); if (half) plans = true; else bot.errorKind = 'credits'; }
      else failed(res.status === 401 ? t('signedOut') : j.message || t('failed'));
    } else {
      await readSSE(res, (event, d) => {
        // (A server that does not know how to go on answers the short request like any question.)
        if (event === 'text') { if (!joined) { joined = true; delete bot.cut; bot.text += '\n\n'; } bot.text += d.t || ''; paint(); if (bot.text) petSpeak(); }
        else if (event === 'keep') { if (!joined) { joined = true; bot.text = bot.text.slice(0, Math.max(0, d.n | 0)); bot.cut = 'open'; delete bot.tr; delete bot.view; paint(); } }
        else if (event === 'meta') { canGoOn = !!d.resume; if (d.engine) bot.engine = d.engine; if (half) return; if (canGoOn) bot.cut = 'open'; if (d.model) bot.used = d.model; if (d.cached) bot.instant = true; const um = once || mode; bot.model = d.model && /bible/i.test(d.model) ? d.model : um === 'auto' ? '' : MODELS.find((m) => m.id === um)?.name || ''; }
        else if (event === 'sources') { const have = bot.sources || []; bot.sources = [...have, ...(d.sources || []).filter((x) => !have.some((y) => y.url === x.url))]; paint(); }
        else if (event === 'step') { (bot.steps ||= []).push({ kind: d.kind, t: String(d.t || '').slice(0, 120) }); paint(); }
        else if (event === 'cites') { (bot.cites ||= []).push(...(d.cites || [])); }
        else if (event === 'card') { addCard(bot, d); paint(); }
        else if (event === 'file' || event === 'action') extra(bot, event, d, paint);
        else if (event === 'error') failed(d.code === 'TOO_LONG' ? L3(d.message, 'အဖြေတစ်ခုတည်းနဲ့ ရေးဖို့ ရှည်လွန်းနေတယ်။ ပိုတိုတာ မေးကြည့်ပါ၊ ဒါမှမဟုတ် တစ်ပိုင်းချင်းစီ မေးပါ။') : d.message || t('failed'));
        // It is whole (follow-up questions may still come), or it stops here before its end.
        else if (event === 'done') {
          ended = true; bot.pending = false;
          if (!d.cut) delete bot.cut; else if (joined) bot.cut = d.cut; else note = cannotGoOn();
          if (joined && Number.isFinite(d.ms)) bot.ms = spent + d.ms;
          if (!d.cut && bot.engine === 'reason' && bot.text) bot.checking = true;
          if (!d.cut && /```(?:python|py|python3)\n/.test(bot.text) && !bot.files?.length) bot.running = true;
          updateLast();
        }
        else if (event === 'diff') { bot.diff = { lines: (d.lines || []).slice(0, 600), added: d.added | 0, removed: d.removed | 0 }; updateLast(); }
        else if (event === 'run') { bot.run = { ok: !!d.ok, output: String(d.output || '').slice(0, 2000), error: String(d.error || '').slice(0, 600), fixed: d.fixed ? String(d.fixed) : '', diff: (d.diff || []).slice(0, 600) }; bot.running = false; updateLast(); }
        else if (event === 'council') { bot.council = (d.views || []).slice(0, 3).map((v) => ({ role: String(v.role || ''), name: String(v.name || ''), text: String(v.text || '').slice(0, 1200) })); paint(); }
        else if (event === 'check') { bot.check = { verdict: d.verdict, note: String(d.note || '').slice(0, 400) }; bot.checking = false; updateLast(); }
        else if (event === 'followups') { bot.followups = d.questions || []; updateLast(); }
        else if (event === 'usage' && credits && Number.isFinite(d.left)) { credits.left = d.left; }
        else if (event === 'memory') addMemories(d.add);
      });
      // No "done": the connection was lost on the way.
      if ((canGoOn || half) && bot.text.trim()) failed(cannotGoOn());
    }
  } catch (e) {
    // Their own Stop is the end they wanted.
    if (e?.name !== 'AbortError') failed(half ? cannotGoOn() : t('failed')); else if (joined) delete bot.cut;
  }
  bot.pending = false; bot.checking = false; bot.running = false;
  if (!bot.text.trim()) delete bot.cut; else if (joined && bot.cut === 'stopped') bot.ms = spent + Date.now() - from;
  if (!bot.text && !bot.error && !bot.files && !bot.links && !bot.pics && !bot.drafts) bot.error = t('failed');
  if (!controller?.signal.aborted && !note) buzz([6, 60, 6]);
  controller = null; updateSend(); updateLast();
  // It did not work: the answer and its sign are still there.
  if (note) { toast(note); if (plans) openPlans(); }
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
  if (!user || standalone() || store.get('zgapp-install-closed', 0) > Date.now()) { box.hidden = true; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const share = `<span class="share">${svg('<path d="M12 15V3M7 8l5-5 5 5M5 11v10h14V11"/>')}</span>`;
  if (ios) { box.querySelector('.install-text').innerHTML = t('installIos').replace('{share}', share); box.hidden = false; }
  else if (deferredPrompt) {
    const tEl = box.querySelector('.install-text'); tEl.innerHTML = '';
    const b = el('button', 'btn dark', esc(t('installBtn')));
    b.onclick = async () => { deferredPrompt.prompt(); await deferredPrompt.userChoice.catch(() => {}); deferredPrompt = null; box.hidden = true; };
    tEl.append(b); box.hidden = false;
  } else box.hidden = true;
}
$('#installClose').onclick = () => { store.set('zgapp-install-closed', Date.now() + 7 * 864e5); $('#install').hidden = true; };

// ---------- Live, Bible, PDF ----------
initFeatures({
  api, t, tx, lang: () => lang, aiLang: () => AI_LANG[lang], toast, openPlans, el, esc, user: () => user, openSheet, closeSheet, closeView, openDiscover: (b) => openDiscover(b),
  study: (v, b, c, n, ref) => openStudy(v, b, c, n, ref),
  voice: () => current?.gem?.voice || store.get('zgapp-voice', 'Aoede'),
  ask: (text) => { if (current?.messages.length || current?.gem) openChat(null); send(text); },
  saveLive: (turns, secs) => saveLive(turns, secs),
});
/** A finished Live call is kept as a chat, so it can be read, searched and continued later. */
function saveLive(turns, secs) {
  const messages = turns.filter((m) => m.text && m.text.trim()).map((m) => ({ role: m.role === 'user' ? 'user' : 'model', text: m.text.trim() }));
  if (!messages.some((m) => m.role === 'user')) return;
  const first = messages.find((m) => m.role === 'user').text;
  const mins = Math.max(1, Math.round(secs / 60));
  const c = { id: 'c' + Date.now().toString(36), title: '🎙 ' + first.slice(0, 46), messages, updated: Date.now(), live: { secs } };
  chats.unshift(c); saveChats(); renderChatList?.();
  snack(L3(`Live call saved as a chat (${mins} min)`, `Live ပြောခဲ့တာကို chat အဖြစ် သိမ်းပြီ (${mins} မိနစ်)`, `Live houlimna chat in koih zo (${mins} min)`), L3('Open', 'ဖွင့်', 'Hong'), () => openChat(c.id));
}
$('#dHome').onclick = () => { closeDrawer(); closeTabPages(); closeView(); refreshTabbar(); };
addEventListener('zg-pet', () => drawerPet()); addEventListener('zg-tint', () => { drawerPet(); renderSuggest(); }); drawerPet();
$('#dChar').onclick = () => { closeDrawer(); closeView(); openCharacters(); };
$('#dMore').onclick = () => { closeDrawer(); closeView(); openMore(); };
$('#viewBack').onclick = closeView;

// ---------- Look (theme and text size from Profile) ----------
function applyLook() {
  const th = store.get('zgapp-theme', 'system');
  if (th === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = th;
  applyTint();
  // The same four steps as in the app (Settings › Text size); the chat's sizes are written with --ts.
  document.documentElement.style.setProperty('--ts', { s: .9, l: 1.15, xl: 1.3 }[store.get('zgapp-size', 'm')] || 1); hint();
}
applyLook();
const helpers = {
  openCodingClass: () => openCodingClass(helpers), openView: (...a) => openView(...a), startLesson: (g, text) => { closeView(); openChat(null, g); send(text); },
  api, t, tx, lang: () => lang, toast, openPlans, openUsage, el, esc, openProjects: () => openProjects(), openLibrary: () => openLibrary(), openNotebook: () => openNotebook(), openTeams: () => openTeams(), allChats: () => chats, user: () => user, openSheet, closeSheet, closeView, openBible, openDiscover,
  voice: () => current?.gem?.voice || store.get('zgapp-voice', 'Aoede'),
  credits: () => credits, reloadCredits: async () => { await loadCredits(); return credits; },
  ask: (text) => { if (current?.messages.length || current?.gem) openChat(null); send(text); },
  startGem: (g) => { closeView(); openChat(null, { name: g.name, tagline: g.tagline, instructions: g.instructions, color: g.color, emoji: g.emoji, voice: g.voice }); },
  setLang: (k) => { lang = k; store.set('zgapp-lang', k); applyLang(); }, applyLook, memoryChanged, memorySwitches, signOut: async () => { closeView(); await signOut(auth); },
};
initScreens(helpers); initMore(helpers); initGlass(); initWear({ L3, toast }); initPet({ L3, openSheet, closeSheet, isUltra: () => { const c = helpers.credits?.(); return c?.plan === 'ultra' || !!c?.unlimited; } }); initCard({ L3, openSheet, closeSheet, toast }); initBond({ ...helpers, L3, lang: () => lang, openDictionary: () => { closeTabPages(); openDictionary(); } });
initCode(helpers, { send: (q) => send(q) });
initLiveCards({ ...helpers, lang: () => lang });
initLearn({ ...helpers, lang: () => lang, closeSheet }, { private: () => !!activeTeam() || !!current?.project, language: () => AI_LANG[lang] });
initLens({ ...helpers, openPlans, closeSheet, lang: () => lang }, { enabled: () => store.get('zgapp-lens', true), send: (q) => send(q), pin: (x) => pinNote(x), dictionary: (word) => { closeTabPages(); openDictionary(word); } });
initWordCards({ ...helpers, lang: () => lang });
initMemory(helpers, { ask: (text) => { if (current?.messages.length || current?.gem) openChat(null); send(text); }, openChat: (id) => { if (chats.some((c) => c.id === id)) { closeView(); openChat(id); renderChatList(); } } });
initNotebook(helpers, { lens: (w, ctx) => openLens(w, ctx), send: (q) => send(q), chatTitle: () => current?.title, chatId: () => current?.id, openChat: (id) => { if (chats.some((c) => c.id === id)) { closeView(); openChat(id); renderChatList(); } else toast(L3('That chat was deleted', 'အဲဒီ chat ဖျက်ပြီးပါပြီ', 'Tua houlimna phiat zo')); } });
initScrubber($('#scroll'), $('#msgs'), (en, my, zom) => L3(en, my, zom));
// Offline mode: a thin bar while there is no internet (saved chats can still be read).
(() => {
  const bar = document.createElement('div');
  bar.className = 'offbar';
  bar.textContent = L3('You are offline. Saved chats still open, and what you send goes out when you are back online.', 'အင်တာနက် မရှိပါ။ သိမ်းထားတဲ့ chat တွေ ဖတ်လို့ရပြီး ပို့တဲ့ message တွေကို အင်တာနက် ပြန်ရရင် ပို့ပေးပါမယ်။', 'Internet na nei kei hi. Na chat te sim thei lai hi.');
  document.body.append(bar);
  const sync = () => bar.classList.toggle('show', !navigator.onLine);
  addEventListener('online', () => {
    sync();
    const waiting = chats.filter((c) => c.messages[c.messages.length - 1]?.queued).length;
    toast(waiting ? L3(`Back online · sending ${waiting} waiting message${waiting > 1 ? 's' : ''}`, `အင်တာနက် ပြန်ရပြီ · စောင့်နေတဲ့ message ${waiting} ခု ပို့နေ`, 'Internet om kik hi') : L3('Back online', 'အင်တာနက် ပြန်ရပါပြီ', 'Internet om kik hi'));
    flushQueued();
  });
  addEventListener('offline', sync);
  sync();
})();
// The tab bar (Home, character, pinned places, More) under the composer.
function refreshTabbar() {
  const bar = $('#tabbar'); if (!bar) return;
  // Like ChatGPT: under the composer in every chat while the keyboard is away.
  const on = !input.value.trim() && document.activeElement !== input && !pending.length && !docs.length && !controller;
  bar.hidden = !on; $('.foot').hidden = on;
  if (on) renderTabbar(bar, 'home');
}
input.addEventListener('focus', () => setTimeout(refreshTabbar, 0));
input.addEventListener('blur', () => setTimeout(refreshTabbar, 150));
initPlugins({ api, lang: () => lang, toast, esc });
if (afterConnect()) setTimeout(() => toast(({ my: 'Account ချိတ်ပြီးပါပြီ။ Email၊ ဖိုင်၊ repo အကြောင်း မေးလို့ရပါပြီ။', zom: 'Account zom zo.' })[lang] || 'Account connected. Ask about your email, files or repos.'), 1500);
initPlatform({ api, lang: () => lang, aiLang: () => AI_LANG[lang], toast, esc, tx, md, openSheet, closeSheet, user: () => user, startGem: (g) => helpers.startGem(g) });
initOffline({ api, lang: () => lang, toast, esc, md, getChats: () => chats, addChats: (list) => { chats.unshift(...list); saveChats(); renderChatList?.(); } });
const studioTools = { api, send: (q) => send(q), openSheet, closeSheet, lang: () => lang, aiLang: () => AI_LANG[lang], toast, esc, md, openPlans, credits: () => credits, voice: () => current?.gem?.voice || store.get('zgapp-voice', 'Aoede'), setLeft: (left) => { if (credits && Number.isFinite(left)) credits.left = left; } };
initAgent({
  api, lang: () => lang, aiLang: () => AI_LANG[lang], toast, esc, tx, md, openSheet, closeSheet,
  chats: () => chats, removeChat: (c) => { chats = chats.filter((x) => x !== c); if (c === current) openChat(null); },
  chatsChanged: () => { storeChats(); renderChatList(); if (current && !current.messages.length) return; if (current) renderMessages(); },
  setLeft: (left) => { if (credits && Number.isFinite(left)) credits.left = left; },
});
const usageTools = {
  api, lang: () => lang, esc, openSheet, closeSheet, openPlans, current: () => current, mode: () => mode,
  savedInfo: () => store.get('zgapp-saved', []), credits: () => credits, reloadCredits: async () => { await loadCredits(); return credits; },
  summarise: () => {
    const old = current; if (!old?.messages.length) return;
    const lines = old.messages.filter((m) => m.text).map((m) => (m.role === 'user' ? 'Me: ' : 'Zolai GPT: ') + m.text);
    let text = ''; for (let i = lines.length - 1; i >= 0 && text.length < 6000; i--) text = lines[i] + '\n\n' + text;
    closeView(); openChat(null, old.gem || null); if (old.project) current.project = old.project;
    send(L3('Here is our earlier chat (the latest part). Give a short summary of what matters, then keep helping me from there.', 'ဒါက အရင် chat (နောက်ဆုံးအပိုင်း) ပါ။ အရေးကြီးတာကို အတိုချုပ်ပြီး အဲဒီကနေ ဆက်ကူညီပေးပါ။', 'Hih pen houlimna masa ahi hi. Tomkaina gen inla, tua panin hong huh suak in.') + '\n\n---\n' + text.trim());
  },
};
initLibrary({
  api, lang: () => lang, esc, toast, user: () => user, openSheet, closeSheet, chats: () => chats,
  chatsChanged: () => { saveChats(); renderChatList(); },
  openChat: (id) => { closeTabPages(); openChat(id); }, startImage: () => { closeTabPages(); openChat(null); startImage(); },
  startProject: (gem) => { closeTabPages(); closeView(); openChat(null, gem); input.focus(); },
});
initTabs({ setNextTool,
  lang: () => lang, esc, toast, user: () => user, api, credits: () => credits,
  useAvatar: (draft) => { closeTabPages(); closeView(); openChat(null); startImage(); input.value = draft; input.dispatchEvent(new Event('input')); input.focus(); }, closeDrawer, refreshTabbar, openTasks: () => { closeTabPages(); openTasks(); }, startResearch,
  openInterpreter: () => { closeTabPages(); openInterpreter(); }, openRumorCheck: () => { closeTabPages(); openRumorCheck(); }, openAnalyze: () => { closeTabPages(); openAnalyze(); }, openDocHelper: () => { closeTabPages(); openDocHelper(); }, openFamilyTree: () => { closeTabPages(); openFamilyTree(); }, openBibleClass: () => { closeTabPages(); openBibleClass(); }, openSermon: () => { closeTabPages(); openSermon(); }, openElderLine: () => { closeTabPages(); openElderLine(); }, openOffline: () => { closeTabPages(); openOffline(); }, openVillage: () => { closeTabPages(); openVillage(); }, openNotebook: () => { closeTabPages(); openNotebook(); }, openDictionary: () => { closeTabPages(); openDictionary(); }, openAskChats: () => { closeTabPages(); openAskChats(); }, openPodcast: () => { closeTabPages(); openPodcast(); }, openCanvas: () => { closeTabPages(); openCanvas(''); }, openVideo: () => { closeTabPages(); openVideo(); }, openPlugins: () => { closeTabPages(); openPlugins(); }, startAgent, openKnowledge: () => { closeTabPages(); openKnowledge(readDoc); }, openMusic: () => { closeTabPages(); openMusic(); },
  openGemStore: () => { closeTabPages(); openGemStore(); }, openTeams: () => { closeTabPages(); openTeams(); }, openTelegram: () => { closeTabPages(); openTelegram(); }, openComputer: () => { closeTabPages(); openComputer(); }, openAdmin: () => { closeTabPages(); openAdmin(); }, openMcp: () => { closeTabPages(); openMcp(); },
  openDiscover: (b) => { closeTabPages(); openDiscover(b); }, openGems: () => { closeTabPages(); openGems(); },
  openBible: () => { closeTabPages(); openBible(); }, openPlans: () => { closeTabPages(); openPlans(); },
  openLibrary: () => { closeTabPages(); openLibrary(); }, openTeach: () => { closeTabPages(); openTeach(); }, openProjects: () => { closeTabPages(); openProjects(); },
  openProfile: () => { closeTabPages(); openProfile(); }, openCodingClass: () => { closeTabPages(); openCodingClass(helpers); }, openPdf: () => { closeTabPages(); openPdf(); }, openLive: () => { closeTabPages(); openLive(); },
});

// ---------- Start ----------
applyLang(); setModelLabel(); updateSend();
// A new version takes over by itself: check when the app comes back to the front,
// and reload once the new service worker is in charge (an installed app can stay open for days).
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloading && !controller) { reloading = true; location.reload(); return; }
    // No reload: the new worker does not have this page's files yet.
    navigator.serviceWorker.controller?.postMessage({ keep: performance.getEntriesByType('resource').map((r) => r.name) });
  });
  // Later, when nothing is asked: the worker fetches the pages that were not opened yet, so they open at once and without internet.
  setTimeout(() => navigator.serviceWorker.controller?.postMessage({ keep: [] }), 6000);
  navigator.serviceWorker.register('/app/sw.js', { scope: '/app/', updateViaCache: 'none' }).then((reg) => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 30 * 60e3);
  }).catch(() => {});
}
