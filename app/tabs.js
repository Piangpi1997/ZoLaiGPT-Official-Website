// The tab bar (Home, your character, pinned places, More), the More grid and the
// Characters page — the same as the Android app (feature/shell/Tabs.kt,
// feature/more/MoreScreen.kt, feature/avatar/CharactersScreen.kt).
import { homeWidgets } from './widgets.js?v=134';
import { homeVerse } from './bibleday.js?v=134';
import { TOOL3, pic3 } from './icons3.js?v=134';
import { CHARACTERS, byId, mountCharacter } from './characters.js?v=134';
import { rowSheet } from './more.js?v=134';
import { petPicture, petChoice, petKind, openPetRoom, setPetChoice } from './pet.js?v=134';

let H = null; // helpers from app.js
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const L = (en, my, zom) => ({ en, my, zom })[H.lang()] || en;
const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;

/** The owner's Dashboard tile shows only for the owner (GET /api/app/me). */
let owner = false;
export function setOwner(v) { owner = !!v; }

export const HUB = [
  { id: 'projects', label: ['Projects', 'Project များ', 'Project te'], note: ['Chats and files together', 'Chat နဲ့ ဖိုင်တွေ အတူ', 'Chat le file te khawm'], icon: svg('<path d="M3.5 7.5V18a1.5 1.5 0 0 0 1.5 1.5h14a1.5 1.5 0 0 0 1.5-1.5V9a1.5 1.5 0 0 0-1.5-1.5h-7l-2-2.5H5A1.5 1.5 0 0 0 3.5 6.5z"/>') },
  { id: 'library', label: ['Images', 'ပုံများ', 'Lim te'], note: ['Pictures you made and shared', 'ဖန်တီး/မျှဝေခဲ့တဲ့ ပုံတွေ', 'Na bawl lim te'], icon: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9 8.5"/>') },
  { id: 'discover', label: ['Discover', 'သတင်း', 'Thuthak'], note: ['News and ideas to ask about', 'မေးစရာ သတင်းနဲ့ အကြံ', 'Thuthak le ngaihsutna'], icon: svg('<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>') },
  { id: 'rumor', label: ['Rumor Check', 'ကောလာဟလ စစ်', 'Thu kician'], note: ['Is this message true?', 'ဒီစာ မှန်လား?', 'Hih thu dik maw?'], icon: svg('<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>') },
  { id: 'analyze', label: ['Analysis Engine', 'သုံးသပ်ခြင်း Engine', 'Ensuitna Engine'], note: ['Take any idea apart, with a second AI', 'အကြံ/plan ကို နက်နက်နဲနဲ သုံးသပ်', 'Ngaihsutna ensuit'], icon: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/><circle cx="16" cy="8" r="2.2"/>') },
  { id: 'sermon', label: ['Sermon Live Room', 'တရားဒေသနာ Live', 'Thugenna Live'], note: ['Preach — everyone reads it live in their language', 'ဟော — လူတိုင်း ကိုယ့်ဘာသာနဲ့ တိုက်ရိုက် ဖတ်', 'Gen in — mi khempeuh in amau pau in sim'], icon: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>') },
  { id: 'bibleclass', label: ['Bible Class', 'ကျမ်းစာ အတန်း', 'Lai Siangtho sang'], note: ['Courses, lessons and quizzes together', 'Course၊ သင်ခန်းစာ၊ quiz အတူတူ', 'Sinna le quiz khawm'], icon: svg('<path d="M3 8l9-4 9 4-9 4z"/><path d="M7 10v5c0 1.5 2.5 3 5 3s5-1.5 5-3v-5M21 8v6"/>') },
  { id: 'memory', label: ['Ask my chats', 'ကိုယ့် chat တွေကို မေး', 'Ka chat te dong'], note: ['Find and answer from your past chats', 'အရင် chat တွေထဲက ရှာပြီး ဖြေ', 'Chat lui te pan dawng'], icon: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4M8.5 11h5M11 8.5v5"/>') },
  { id: 'notebook', label: ['Notebook', 'Notebook', 'Notebook'], note: ['Facts, verses and code you pinned', 'Pin လုပ်ထားတဲ့ အချက်၊ ကျမ်းချက်၊ code', 'Na pin te'], icon: svg('<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>') },
  { id: 'khang', label: ['Family Tree', 'မျိုးရိုးပင်', 'Khang'], note: ['Family stories become a tree', 'မိသားစု ဇာတ်လမ်းကနေ မျိုးရိုးပင်', 'Tangthu pan khang'], icon: svg('<circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M12 7.5V12M6 15.5V12h12v3.5"/>') },
  { id: 'document', label: ['Document Helper', 'စာရွက်စာတမ်း အကူ', 'Laikhak huhna'], note: ['Letters, forms and bills explained', 'စာ၊ form၊ ဘေလ် ရှင်းပြ', 'Laikhak gen sak'], icon: svg('<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>') },
  { id: 'interpreter', label: ['Interpreter', 'စကားပြန်', 'Pau lettu'], note: ['Talk across two languages', 'ဘာသာနှစ်ခုကြား စကားပြန်', 'Pau nih kikal ah let'], icon: svg('<path d="M4 5h8M8 3v2M5.5 5c.8 3 3 5.5 6 7M10.5 5c-.8 3-3 5.5-6 7"/><path d="M13 21l4-9 4 9M14.5 18h5"/>') },
  { id: 'podcast', label: ['Audio overview', 'အသံ အကျဉ်းချုပ်', 'Aw tawh genna'], note: ['Any text as a two-voice podcast', 'စာကို podcast အဖြစ်', 'Laigelh podcast in'], icon: svg('<path d="M12 3a4 4 0 0 0-4 4v4a4 4 0 0 0 8 0V7a4 4 0 0 0-4-4z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>') },
  { id: 'canvas', label: ['Canvas', 'Canvas', 'Canvas'], note: ['Write and edit with AI', 'AI နဲ့ အတူ ရေး/ပြင်', 'AI tawh gelh / khel'], icon: svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>') },
  { id: 'video', label: ['Video', 'ဗီဒီယို', 'Video'], note: ['Short clips from words', 'စာကနေ ဗီဒီယိုတို', 'Laigelh pan video'], icon: svg('<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3"/>') },
  { id: 'plugins', label: ['Plugins', 'Plugin များ', 'Plugin te'], note: ['WhatsApp, Gmail, Binance, Agoda…', 'WhatsApp၊ Gmail၊ Binance၊ Agoda…', 'WhatsApp, Gmail, Binance, Agoda…'], icon: svg('<path d="M9 3v4M15 3v4M6 7h12v4a6 6 0 0 1-12 0zM12 17v4"/>') },
  { id: 'agent', label: ['Agent', 'Agent', 'Agent'], note: ['Plans and does a whole job', 'အလုပ်တစ်ခုလုံး လုပ်ပေး', 'Na khempeuh sem'], icon: svg('<rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9.5 15.5h5"/>') },
  { id: 'knowledge', label: ['Knowledge', 'Knowledge', 'Knowledge'], note: ['Answers from your documents', 'ကိုယ့်ဖိုင်တွေကနေ ဖြေ', 'Na file pan dawng'], icon: svg('<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8 12h8M8 16h5"/>') },
  { id: 'music', label: ['Music', 'သီချင်း', 'La'], note: ['Songs and music from words', 'စာကနေ သီချင်း ဖန်တီး', 'Laigelh pan la'], icon: svg('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>') },
  { id: 'research', label: ['Deep research', 'Deep research', 'Deep research'], note: ['Many sources, one cited report', 'ကိုးကားချက်ပါ အစီရင်ခံစာ', 'Source tampi, report khat'], icon: svg('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5M10.5 8v5"/>') },
  { id: 'offline', label: ['Offline AI', 'Offline AI', 'Offline AI'], note: ['Answers without internet', 'Internet မလိုဘဲ ဖြေ', 'Internet om lo in dawng'], icon: svg('<path d="M3 3l18 18M8.5 8.6A5 5 0 0 0 6 13H5a4 4 0 0 0 0 8h12m3.7-1.6A4 4 0 0 0 17 13h-.3A6 6 0 0 0 10.6 7.1"/>') },
  { id: 'scheduled', label: ['Scheduled', 'အချိန်ဇယား', 'Hun khat'], note: ['Tasks done for you on time', 'အချိန်တန် လုပ်ပေးမယ့် task', 'Hun ah na sem sak'], icon: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9 3h6"/>') },
  { id: 'store', label: ['Gem Store', 'Gem Store', 'Gem Store'], note: ['Gems others shared', 'တခြားသူ မျှဝေတဲ့ Gem', 'Mi dangte Gem'], icon: svg('<path d="M4 9l1.5-4.5h13L20 9M4 9h16v10.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M9 13h6"/>') },
  { id: 'teams', label: ['Team & Church', 'Team / Church', 'Team / Pawlpi'], note: ['Shared instructions and documents', 'မျှဝေ ညွှန်ကြားချက်နဲ့ စာရွက်', 'Thuhilhna le laigelh khawm'], icon: svg('<circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M3 19c.5-3 2.7-5 5-5s4.5 2 5 5M14 14.5c2.5 0 4.3 1.6 5 4.5"/>') },
  { id: 'computer', label: ['Computer use', 'Computer use', 'Computer use'], note: ['Browses websites for you', 'Website တွေ ကိုယ်စား ဖွင့်ကြည့်', 'Website na sim sak'], icon: svg('<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8 20h8M12 16.5V20M10 9.5l2 3 1.5-1.5 2 2"/>') },
  { id: 'mcp', label: ['MCP servers', 'MCP servers', 'MCP servers'], note: ['Connect your own tools', 'ကိုယ်ပိုင် tool ချိတ်', 'Na tool zom'], icon: svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/><path d="M11 7.5h3.5a2 2 0 0 1 2 2V13M13 16.5H9.5a2 2 0 0 1-2-2V11"/>') },
  { id: 'village', label: ['Offline Village', 'အော့ဖ်လိုင်း ရွာ', 'Offline Khua'], note: ['Phones nearby help each other with no internet', 'Internet မရှိလည်း အနီးက ဖုန်းချင်း ကူညီ', 'Internet om lo in phone te kithuah'], icon: svg('<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r="1"/>') },
  { id: 'elder', label: ['Elder Voice Line', 'သက်ကြီး အသံ Line', 'Upa te aw line'], note: ['Grandparents call or send a voice note and talk', 'အဘိုးအဘွားတွေ ဖုန်းခေါ်/voice ပို့ပြီး စကားပြော', 'Pu le Pi te in phone in hong pau thei'], icon: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>') },
  { id: 'telegram', label: ['Telegram · Viber', 'Telegram · Viber', 'Telegram · Viber'], note: ['Chat with Zolai GPT on Telegram or Viber', 'Telegram / Viber မှာ chat', 'Telegram / Viber ah kihoulim'], icon: svg('<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/><path d="M9 13l8-6"/>') },
  { id: 'admin', label: ['Dashboard', 'Dashboard', 'Dashboard'], note: ['Owner: users, sales, errors', 'Owner: user၊ ရောင်းအား၊ error', 'Owner'], icon: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>') },
  { id: 'gems', label: ['Gems', 'Gem များ', 'Gem te'], note: ['Helpers for one job', 'အလုပ်တစ်ခုအတွက် အကူ', 'Nasep khat panpihna'], icon: svg('<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18"/>') },
  { id: 'bible', label: ['Tedim Bible', 'Tedim Bible', 'Tedim Bible'], note: ['Read and ask', 'ဖတ်ပြီး မေးပါ', 'Sim in, dong in'], icon: svg('<path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5v13"/>') },
  { id: 'plans', label: ['Plans', 'Plan များ', 'Plan te'], note: ['Credits and upgrades', 'Credits နဲ့ upgrade', 'Credits le upgrade'], icon: svg('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>') },
  { id: 'coding', label: ['Coding class', 'Coding သင်တန်း', 'Coding sinna'], note: ['Learn Python, web and Android step by step', 'Python၊ Web၊ Android အဆင့်လိုက် သင်', 'Python, web, Android sin'], icon: svg('<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>') },
  { id: 'dict', label: ['Zomi Dictionary', 'Zomi အဘိဓာန်', 'Zolai Laibu'], note: ['Look a word up, even with no internet', 'စကားလုံး ရှာ၊ Internet မရှိလည်း ရ', 'Kammal zong, koih, vote'], icon: svg('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>') },
  { id: 'teach', label: ['Teach Zomi', 'Zomi သင်ပေး', 'Zomi hilh'], note: ['Help the AI learn Zomi', 'AI ကို Zomi သင်ပေးပါ', 'AI in Zomi a sin nading'], icon: svg('<path d="M2.5 9L12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v5c3 2.5 8 2.5 11 0v-5"/>') },
  { id: 'customize', label: ['Customize', 'စိတ်ကြိုက်', 'Kibawlna'], note: ['Theme, voice, language', 'Theme၊ အသံ၊ ဘာသာစကား', 'Theme, aw, pau'], icon: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>') },
  { id: 'help', label: ['Help', 'အကူအညီ', 'Panpihna'], note: ['Questions and support', 'မေးခွန်းနဲ့ အကူအညီ', 'Dotna le panpihna'], icon: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.3"/>') },
  { id: 'pdf', label: ['Translate PDF', 'PDF ဘာသာပြန်', 'PDF letkhiat'], note: ['A whole file, page by page', 'ဖိုင်တစ်ခုလုံး စာမျက်နှာလိုက်', 'File khempeuh'], icon: svg('<path d="M6 3h8.5L19 7.5V21H6zM14 3v5h5"/><path d="M9 13h6M9 16.5h4"/>') },
];
const hubLabel = (h) => L(...h.label);
const HOME_ICON = svg('<path d="M4 10.5L12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>');
const MORE_ICON = svg('<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>');
const PIN = svg('<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" fill="currentColor"/>');

export const characterId = () => { const id = get('zgapp-character', petChoice() === 'off' ? 'koko' : petChoice()); return id === 'photo' || id === 'orb' ? id : petKind(id); };
export const currentCharacter = () => byId(characterId()) || CHARACTERS[0];
const pins = () => get('zgapp-pins', []).filter((id) => HUB.some((h) => h.id === id)).slice(-2);

export function initTabs(helpers) { H = helpers; addEventListener('zg-characters', () => openCharacters()); }

/** The tab bar inside [host]; [selected] is 'home', 'character', 'more' or a pinned id. */
export function renderTabbar(host, selected) {
  host.innerHTML = '';
  host.className = 'tabbar';
  const add = (id, label, icon) => {
    const b = document.createElement('button'); b.type = 'button';
    b.className = selected === id ? 'on' : '';
    b.innerHTML = `<span class="ti">${icon}</span><span class="tl">${H.esc(label)}</span>`;
    b.onclick = () => go(id);
    host.append(b); return b;
  };
  add('home', L('Home', 'ပင်မ', 'Inn'), HOME_ICON);
  // Characters open from the drawer and from the pet at the top of the chat (no tab).
  for (const id of pins()) { const h = HUB.find((x) => x.id === id); add(id, hubLabel(h), h.icon); }
  add('more', L('Tools', 'Tool များ', 'Tool te'), MORE_ICON);
}

function closePages() { document.querySelectorAll('.tabpage').forEach((p) => p.remove()); }
export { closePages as closeTabPages };

function go(id) {
  if (id === 'home') { closePages(); H.refreshTabbar(); return; }
  if (id === 'more') return openMore();
  if (id === 'character') return openCharacters();
  openHub(id);
}

export function openHub(id) {
  const soon = () => H.toast(L('This is in the Android app for now.', 'ဒါက လောလောဆယ် Android app မှာ ရှိပါတယ်။', 'Tu in Android app ah om hi.'));
  const run = {
    projects: () => H.openProjects(), coding: () => H.openCodingClass(), library: () => H.openLibrary(), teach: () => H.openTeach(),
    discover: () => H.openDiscover(false), gems: () => H.openGems(), bible: () => H.openBible(), plans: () => H.openPlans(),
    customize: () => H.openProfile(), help: () => window.open('/contact/', '_blank'), pdf: () => H.openPdf(),
    research: () => H.startResearch(), scheduled: () => H.openTasks(), offline: () => H.openOffline(), village: () => H.openVillage(),
    interpreter: () => H.openInterpreter(), rumor: () => H.openRumorCheck(), analyze: () => H.openAnalyze(), document: () => H.openDocHelper(), khang: () => H.openFamilyTree(), notebook: () => H.openNotebook(), dict: () => H.openDictionary(), memory: () => H.openAskChats(), bibleclass: () => H.openBibleClass(), sermon: () => H.openSermon(), podcast: () => H.openPodcast(), canvas: () => H.openCanvas(), video: () => H.openVideo(), plugins: () => H.openPlugins(), agent: () => H.startAgent(), knowledge: () => H.openKnowledge(), music: () => H.openMusic(),
    store: () => H.openGemStore(), teams: () => H.openTeams(), computer: () => H.openComputer(), telegram: () => H.openTelegram(), elder: () => H.openElderLine(), mcp: () => H.openMcp(), admin: () => H.openAdmin(),
  }[id];
  const h = HUB.find((x) => x.id === id), g = HUB_GROUPS.find((x) => x[1].includes(id));
  H.setNextTool?.(h && g ? { id, icon: pic3(TOOL3[id]), colour: g[2], act: PET_ACT[id] || 'idle' } : null);
  if (run) run();
  H.setNextTool?.(null);
}
/** What the pet does at the top of each tool. */
const PET_ACT = { library: 'love', video: 'dance', music: 'sing', canvas: 'read', podcast: 'sing', projects: 'read', research: 'read', memory: 'read', agent: 'code', discover: 'read', analyze: 'read', rumor: 'read', document: 'read', knowledge: 'read', interpreter: 'sing', computer: 'code', pdf: 'read', plugins: 'code', mcp: 'code', telegram: 'sing', elder: 'love', teams: 'dance', offline: 'sleep', village: 'dance', gems: 'jump', store: 'jump', notebook: 'read', bible: 'bible', bibleclass: 'bible', sermon: 'sing', khang: 'love', coding: 'code', dict: 'read', teach: 'jump', plans: 'jump' };

function page(selected, build) {
  closePages();
  const p = document.createElement('section'); p.className = 'tabpage';
  const scroll = document.createElement('div'); scroll.className = 'tp-scroll';
  const foot = document.createElement('div'); foot.className = 'tp-foot';
  const bar = document.createElement('nav'); foot.append(bar);
  p.append(scroll, foot); document.body.append(p);
  build(scroll);
  renderTabbar(bar, selected);
  return { p, scroll, bar };
}

/** The four families of tools, each with one colour (app.css: --w-red, --w-blue, --w-green, --w-gold). Same as Android. */
const HUB_GROUPS = [
  [['Create', 'ဖန်တီး', 'Bawl'], ['library', 'video', 'music', 'canvas', 'podcast', 'projects'], 'red', 'library'],
  [['Ask & research', 'မေး / သုတေသန', 'Dotna'], ['research', 'memory', 'agent', 'discover', 'analyze', 'rumor', 'document', 'knowledge', 'interpreter', 'computer', 'pdf'], 'blue', 'research'],
  [['Connect', 'ချိတ်ဆက်', 'Zopna'], ['plugins', 'mcp', 'telegram', 'elder', 'teams', 'scheduled', 'offline', 'village'], 'green', 'plugins'],
  [['Yours', 'ကိုယ်ပိုင်', 'Na mah'], ['gems', 'store', 'notebook', 'bible', 'bibleclass', 'sermon', 'khang', 'coding', 'dict', 'teach', 'plans', 'customize', 'help', 'admin'], 'gold', 'bible'],
];
const FACE = svg('<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 0 0 7 0"/>');
const CHEV = svg('<path d="M9 6l6 6-6 6"/>');

/** Your avatar (a selfie kept in this browser), its @handle and whether prompts may use it. */
export const meAvatar = () => { try { return localStorage.getItem('zgapp-me-avatar') || null; } catch { return null; } };
export const meHandle = () => {
  const u = H?.user?.(); const base = (u?.email || '').split('@')[0] || u?.displayName || 'me';
  return base.toLowerCase().replace(/[^\p{L}\p{N}_.]/gu, '') || 'me';
};
export const meAvatarOn = () => get('zgapp-me-use', true);

let family = -1; // the family shown, or -1 for all
export function openMore() {
  H.closeDrawer();
  const draw = () => page('more', (s) => {
    s.classList.add('tools');
    const face = document.body.classList.contains('has-pet') ? `<button type="button" class="tools-pet" aria-label="${H.esc(L('Pet room', 'Pet အခန်း', 'Pet'))}"><img src="${petPicture(petChoice(), 'face')}" alt=""></button>` : '';
    s.innerHTML = `<header class="tools-top"><h1>${H.esc(L('Tools', 'Tool များ', 'Tool te'))}</h1>${face}</header>
      <label class="tools-find">${svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>')}<input type="search" autocomplete="off" placeholder="${H.esc(L('Find a tool', 'Tool ရှာရန်', 'Tool zong'))}"></label>
      <div class="tools-fams"></div><div class="tools-hw"></div><div class="tools-list"></div>`;
    const fams = s.querySelector('.tools-fams'), list = s.querySelector('.tools-list'), wid = s.querySelector('.tools-hw'), find = s.querySelector('input');
    s.querySelector('.tools-pet')?.addEventListener('click', () => { closePages(); H.refreshTabbar(); openPetRoom(); });
    // The widgets stand here, never in the chat (as on Android: feature/more/WidgetHub.kt). They step aside while you look for a tool.
    if (H.user?.()) setTimeout(() => {
      const grid = get('zgapp-hw', true) ? homeWidgets(H, wid, { live: () => H.openLive(), bible: () => openHub('bible'), news: () => openHub('discover'), tasks: () => openHub('scheduled') }) : null;
      if (get('zgapp-votd', true)) homeVerse(H, grid || wid);
    }, 0);
    const fill = () => {
      const q = find.value.trim().toLowerCase(), pinned = pins();
      wid.hidden = !!q || family >= 0;
      fams.innerHTML = '';
      [[L('All', 'အားလုံး', 'Khempeuh'), -1], ...HUB_GROUPS.map((g, i) => [L(...g[0]), i])].forEach(([t, i]) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', String(family === i));
        b.onclick = () => { family = i; fill(); }; fams.append(b);
      });
      list.innerHTML = '';
      HUB_GROUPS.forEach(([title, ids, colour, star], gi) => {
        if (!q && family >= 0 && family !== gi) return;
        const items = [star, ...ids.filter((id) => id !== star)].map((id) => HUB.find((h) => h.id === id))
          .filter((h) => h && (h.id !== 'admin' || owner) && (!q || [...h.label, ...h.note, h.id].join(' ').toLowerCase().includes(q)));
        if (!items.length) return;
        const sec = document.createElement('section'); sec.className = 'fam'; sec.style.setProperty('--c', `var(--w-${colour})`);
        sec.innerHTML = `<h2>${H.esc(L(...title))}</h2>`;
        const grid = document.createElement('div'); grid.className = 'fam-grid';
        for (const h of items) grid.append(tile(h, h.id === star && !q, pinned.includes(h.id), fill));
        sec.append(grid); list.append(sec);
      });
      if (!list.children.length) list.innerHTML = `<p class="tools-none">${H.esc(L('Nothing found. Try another word.', 'မတွေ့ပါ။ တခြားစကားလုံးနဲ့ ရှာကြည့်ပါ။', 'Mu lo hi.'))}</p>`;
      else if (!q && family < 0) {
        const me = meAvatar(), hero = document.createElement('button'); hero.type = 'button'; hero.className = 'me-hero';
        hero.innerHTML = `<span class="me-ph">${me ? `<img src="${me}" alt="">` : FACE}</span><span class="me-tx"><b>${H.esc(L('Your avatar', 'သင့် Avatar', 'Na avatar'))}</b><small>${H.esc(me ? '@' + meHandle() + ' · ' + L('put yourself in pictures', 'ပုံထဲ ကိုယ်တိုင် ပါအောင်', 'lim sungah na kihel thei') : L('Take a selfie and put yourself in pictures', 'Selfie ရိုက်ပြီး ပုံထဲ ကိုယ်တိုင် ပါအောင်', 'Selfie la in lim sungah kihel in'))}</small></span><span class="me-go">${CHEV}</span>`;
        hero.onclick = openAvatar; list.children[0].append(hero);
        list.append(Object.assign(document.createElement('p'), { className: 'hub-hint', textContent: L('Tap and hold an item to pin it to the tab bar', 'Tab bar မှာ pin လုပ်ရန် item ကို ဖိထားပါ', 'Tab bar ah pin nading in a nuai den in') }));
      }
    };
    find.oninput = fill; fill();
  });
  draw();
}
/** One tool: tap to open, hold to pin it to the tab bar. */
function tile(h, big, pinned, redraw) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'tile' + (big ? ' big' : ''); b.dataset.tool = h.id;
  b.innerHTML = `<span class="ti">${pic3(TOOL3[h.id])}</span>${pinned ? `<span class="pin">${PIN}</span>` : ''}<b>${H.esc(hubLabel(h))}</b><small>${H.esc(L(...h.note))}</small>`;
  let timer = null, held = false;
  const hold = () => {
    held = true;
    const now = pins(), on = !now.includes(h.id);
    put('zgapp-pins', on ? [...now, h.id].slice(-2) : now.filter((x) => x !== h.id));
    if (navigator.vibrate) navigator.vibrate(20);
    H.toast(on ? L('Pinned to the tab bar', 'Tab bar မှာ pin လုပ်ပြီးပါပြီ', 'Tab bar ah pin zo hi') : L('Removed from the tab bar', 'Tab bar ကနေ ဖယ်ပြီးပါပြီ', 'Tab bar pan phiat zo hi'));
    redraw(); const bar = document.querySelector('.tabpage .tp-foot nav'); if (bar) renderTabbar(bar, 'more');
  };
  b.addEventListener('touchstart', () => { held = false; timer = setTimeout(hold, 550); }, { passive: true });
  b.addEventListener('touchend', (e) => { clearTimeout(timer); if (held) e.preventDefault(); });
  b.addEventListener('touchmove', () => clearTimeout(timer), { passive: true });
  b.oncontextmenu = (e) => { e.preventDefault(); clearTimeout(timer); if (!held) hold(); };
  b.onclick = () => { if (!held) openHub(h.id); held = false; };
  return b;
}

/** Your avatar page (as on Android): selfie, @handle, who can use it, share, delete, Use avatar. */
export function openAvatar() {
  const draw = () => page('more', (s) => {
    const me = meAvatar(), h = meHandle(), on = meAvatarOn(), u = H.user?.();
    s.classList.add('me-page');
    s.innerHTML = `
      <div class="me-top"><button class="icon-btn me-back" aria-label="Back">${svg('<path d="M15 6l-6 6 6 6"/>')}</button><b>${H.esc(L('Your avatar', 'သင့် Avatar', 'Na avatar'))}</b></div>
      <div class="me-card">
        <div class="me-row"><button class="me-photo" aria-label="Edit">${me ? `<img src="${me}" alt="">` : FACE}<span class="me-edit">${svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/>')}</span></button>
          <div class="me-name"><b>${H.esc(u?.displayName || (u?.email || '').split('@')[0] || L('You', 'သင်', 'Nang'))}</b><small>@${H.esc(h)}</small></div></div>
        <button class="me-main">${H.esc(me ? L('Share', 'မျှဝေ', 'Hawmsawn') : L('Create an avatar', 'Avatar ဖန်တီးမယ်', 'Avatar bawl'))}</button>
      </div>
      ${me ? '' : `<ol class="me-steps"><li>${H.esc(L('Take a selfie: face the camera in good light, no sunglasses or hats.', 'Selfie ရိုက်ပါ — အလင်းကောင်းတဲ့နေရာ၊ နေကာမျက်မှန်/ဦးထုပ် မပါစေနဲ့။', 'Selfie la in — khuavak hoih ah.'))}</li><li>${H.esc(L(`Type @${h} in a prompt, e.g. "@${h} on a beach at sunset".`, `Prompt မှာ @${h} လို့ ရိုက်ပါ၊ ဥပမာ "@${h} on a beach at sunset"။`, `Prompt ah @${h} gelh in.`))}</li><li>${H.esc(L('Zolai GPT puts you into the picture it makes.', 'Zolai GPT က ဖန်တီးတဲ့ ပုံထဲ သင့်ကို ထည့်ပေးပါမယ်။', 'Zolai GPT in a bawl lim sungah na koih ding hi.'))}</li></ol>`}
      <div class="me-list">
        <label class="me-li ${me ? '' : 'off'}">${svg('<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/>')}<span><b>${H.esc(L('Who can use your avatar', 'Avatar ကို ဘယ်သူ သုံးနိုင်လဲ', 'Kua in zang thei ding'))}</b><small>${H.esc(L('Only you, in pictures you create. It stays in this browser.', 'သင်ကိုယ်တိုင် ဖန်တီးတဲ့ ပုံတွေမှာသာ။ ဒီ browser ထဲမှာပဲ သိမ်းထားပါတယ်။', 'Nang bek, na bawl lim te ah.'))}</small></span><input type="checkbox" class="switch me-use" ${on && me ? 'checked' : ''} ${me ? '' : 'disabled'}></label>
        ${me ? `<button class="me-li me-share">${svg('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4M8.2 13.2l7.6 4"/>')}<span><b>${H.esc(L('Share your avatar', 'Avatar မျှဝေ', 'Avatar hawmsawn'))}</b></span></button>` : ''}
        <button class="me-li danger me-del" ${me ? '' : 'disabled'}>${svg('<path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>')}<span><b>${H.esc(L('Delete', 'ဖျက်', 'Phiat'))}</b></span></button>
      </div>
      <div class="me-foot"><button class="me-use-btn" ${me && on ? '' : 'disabled'}>${H.esc(L('Use avatar', 'Avatar သုံးမယ်', 'Avatar zang'))}</button>
      <p>${H.esc(L(`Add yourself to pictures you create by typing @${h} into your prompt`, `ပုံဖန်တီးတဲ့အခါ prompt ထဲမှာ @${h} လို့ ရိုက်ရင် သင့်ကို ပုံထဲ ထည့်ပေးပါမယ်`, `Prompt ah @${h} gelh in lim sungah kihel in`))}</p></div>
      <input type="file" accept="image/*" capture="user" class="me-cam" hidden><input type="file" accept="image/*" class="me-pick" hidden>`;
    const $ = (q) => s.querySelector(q);
    $('.me-back').onclick = openMore;
    const take = async (inp) => {
      const f = inp.files?.[0]; if (!f) return;
      try { const d = await shrinkPhoto(f, 512); localStorage.setItem('zgapp-me-avatar', d); H.toast(L('Your avatar is ready', 'Avatar အသင့်ဖြစ်ပါပြီ', 'Na avatar kiging zo')); draw(); }
      catch { H.toast(L('Could not use that photo', 'ဒီပုံကို သုံးလို့ မရပါ', 'Lim zang thei lo')); }
    };
    $('.me-cam').onchange = () => take($('.me-cam')); $('.me-pick').onchange = () => take($('.me-pick'));
    const menu = () => rowSheet('', [
      { label: L('Take a selfie', 'Selfie ရိုက်မယ်', 'Selfie la'), run: () => $('.me-cam').click() },
      { label: L('Choose from Photos', 'ဓာတ်ပုံထဲက ရွေးမယ်', 'Lim te sung pan teel'), run: () => $('.me-pick').click() },
      ...(meAvatar() ? [{ label: L('Remove', 'ဖယ်ရှား', 'Phiat'), danger: true, run: () => { localStorage.removeItem('zgapp-me-avatar'); draw(); } }] : []),
    ]);
    $('.me-photo').onclick = menu;
    const share = async () => {
      const d = meAvatar(); if (!d) return;
      try { const blob = await (await fetch(d)).blob(); const file = new File([blob], 'my-avatar.jpg', { type: 'image/jpeg' });
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
        else { const a = document.createElement('a'); a.href = d; a.download = 'my-avatar.jpg'; a.click(); } } catch {}
    };
    $('.me-main').onclick = () => (meAvatar() ? share() : $('.me-cam').click());
    $('.me-share')?.addEventListener('click', share);
    $('.me-use').onchange = (e) => { put('zgapp-me-use', e.target.checked); draw(); };
    $('.me-del').onclick = () => { localStorage.removeItem('zgapp-me-avatar'); H.toast(L('Avatar deleted', 'Avatar ဖျက်ပြီးပါပြီ', 'Avatar phiat zo')); draw(); };
    $('.me-use-btn').onclick = () => H.useAvatar?.('@' + meHandle() + ' ');
  });
  draw();
}

function shrinkPhoto(file, max = 384) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const side = Math.min(img.width, img.height), k = Math.min(1, max / side);
      const c = document.createElement('canvas'); c.width = c.height = Math.round(side * k);
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}

export function openCharacters() {
  H.closeDrawer();
  const draw = () => page('character', (s) => {
    const id = characterId(); const ch = byId(id); const photo = get('zgapp-char-photo', null);
    const hero = document.createElement('div'); hero.className = 'chars-hero';
    if (id === 'photo' && photo) hero.innerHTML = `<img class="ph" alt="" src="${photo}">`;
    else hero.innerHTML = '<canvas width="600" height="600"></canvas>';
    hero.insertAdjacentHTML('beforeend', `<h2>${H.esc(ch ? ch.name : id === 'photo' ? L('My photo', 'ကိုယ့်ပုံ', 'Ka lim') : L('Classic orb', 'မူလ orb', 'Orb'))}</h2><p>${H.esc(ch ? ch.tag : L('Your own look', 'ကိုယ်ပိုင်ပုံစံ', 'Na mahmah'))}</p>`);
    const talk = document.createElement('button'); talk.className = 'talk-btn';
    talk.innerHTML = `${svg('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>')}<span>${H.esc(L('Start talking', 'စကားစပြောမယ်', 'Kikup kipan in'))}</span>`;
    talk.onclick = () => { closePages(); H.openLive(); };
    hero.append(talk);
    s.append(hero);
    const hc = hero.querySelector('canvas'); if (hc) mountCharacter(hc, ch || CHARACTERS[0], { expr: 'happy' });
    s.append(Object.assign(document.createElement('div'), { className: 'chars-label', textContent: L('Choose a character', 'ကာရိုက်တာ ရွေးပါ', 'Character khat teel in') }));
    const grid = document.createElement('div'); grid.className = 'chars-grid';
    const tile = (key, label, inner, onPick) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = id === key ? 'on' : '';
      b.innerHTML = `<span class="ct">${inner}</span><span>${H.esc(label)}</span>`;
      b.onclick = onPick; grid.append(b); return b;
    };
    for (const c of CHARACTERS) {
      const b = tile(c.id, c.name, '<canvas width="220" height="220"></canvas>', () => { put('zgapp-character', c.id); if (petChoice() !== 'off') setPetChoice(c.id); draw(); });
      mountCharacter(b.querySelector('canvas'), c, { animate: false });
    }
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.hidden = true;
    input.onchange = async () => {
      const f = input.files?.[0]; if (!f) return;
      try { put('zgapp-char-photo', await shrinkPhoto(f)); put('zgapp-character', 'photo'); draw(); }
      catch { H.toast(L("Couldn't open that image.", 'ဒီပုံကို ဖွင့်မရပါ။', 'Hih lim hong thei lo hi.')); }
    };
    s.append(input);
    tile('photo', L('My photo', 'ကိုယ့်ပုံ', 'Ka lim'), photo ? `<img alt="" src="${photo}">` : svg('<path d="M12 5v14M5 12h14"/>'), () => {
      if (photo && id !== 'photo') { put('zgapp-character', 'photo'); draw(); } else input.click();
    });
    tile('orb', L('Classic orb', 'မူလ orb', 'Orb'), '<span class="orbdot"></span>', () => { put('zgapp-character', 'orb'); draw(); });
    s.append(grid);
  });
  draw();
}
