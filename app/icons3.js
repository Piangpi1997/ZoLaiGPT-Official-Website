// Our own soft 3D icons (drawn by tools/icons in the app's repository), shown where a sign such as "🔔" stands as an icon.
// The same signs and pictures as in the Android app (brand/Icons3.kt, feature/shell/Tabs.kt). Words that people or the AI wrote keep their emoji.
const BY_SIGN = {
  '✈': 'plane', '💱': 'exchange', '💰': 'money', '🪙': 'money', '📰': 'news', '🌦': 'showers', '⛅': 'suncloud', '🌤': 'suncloud',
  '☀': 'sun', '☁': 'cloud', '🌧': 'rain', '⛈': 'storm', '🌨': 'snow', '🌫': 'fog', '🌡': 'thermometer', '💧': 'drop',
  '💨': 'wind', '🌙': 'moon', '🛒': 'cart', '⚖': 'scales', '🎯': 'target', '🧭': 'compass', '🧠': 'brain', '📈': 'trend',
  '📊': 'chart', '🔬': 'microscope', '🧪': 'flask', '💪': 'dumbbell', '🩹': 'bandage', '⚠': 'warning', '🔁': 'repeat', '🕳': 'eye',
  '🧲': 'magnet', '✅': 'check', '⚡': 'bolt', '🎙': 'mic', '🖼': 'picture', '🔗': 'link', '📱': 'phone', '🎁': 'gift',
  '🎉': 'party', '✨': 'sparkle', '💡': 'bulb', '📖': 'book', '🎓': 'cap', '🎨': 'palette', '🎵': 'music', '⚽': 'ball',
  '🍳': 'pan', '💼': 'briefcase', '🌏': 'globe', '🌐': 'globe', '🌱': 'sprout', '🚀': 'rocket', '❤': 'heart', '😀': 'smile',
  '🦉': 'owl', '☕': 'coffee', '🛠': 'tools', '📁': 'folder', '📚': 'books', '⛪': 'church', '✍': 'pencil', '✏': 'pencil',
  '📝': 'memo', '❓': 'question', '🔥': 'flame', '❄': 'snowflake', '📡': 'antenna', '⬆': 'upload', '⏳': 'hourglass', '📷': 'camera',
  '⏰': 'clock', '📄': 'doc', '🔔': 'bell', '✉': 'mail', '📅': 'calendar', '🔎': 'search', '🔍': 'search', '🧩': 'puzzle',
  '💎': 'gem', '👥': 'people', '🤖': 'robot', '💬': 'speech', '💭': 'thought', '💻': 'laptop', '🎬': 'film', '🔒': 'lock',
  '🤝': 'talk', '📋': 'clipboard', '🧳': 'suitcase', '⭐': 'star', '👂': 'headphones', '💤': 'zzz', '😊': 'smile', '🍪': 'cookie', '💜': 'love', '🕯': 'candle',
};
/** The picture of each tool (tabs.js HUB). */
export const TOOL3 = {
  projects: 'folder', library: 'picture', discover: 'compass', rumor: 'shield', analyze: 'chart', document: 'mail', interpreter: 'talk', podcast: 'headphones',
  canvas: 'memo', video: 'film', agent: 'robot', knowledge: 'doc', music: 'music', plugins: 'plug', research: 'microscope', scheduled: 'clock',
  store: 'shop', teams: 'people', computer: 'computer', offline: 'chip', village: 'antenna', elder: 'call', telegram: 'send', mcp: 'nodes',
  gems: 'gem', bible: 'bible', bibleclass: 'books', sermon: 'mic', memory: 'speech', notebook: 'notebook', khang: 'tree', plans: 'star',
  coding: 'laptop', pdf: 'pdf', admin: 'trend', dict: 'dict', teach: 'cap', customize: 'sliders', help: 'question',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SIGNS = new RegExp(`(?:${Object.keys(BY_SIGN).join('|')})\\uFE0F?`, 'gu');
const name = (sign) => BY_SIGN[String(sign ?? '').replace(/\uFE0F/g, '')];

/** A picture by its name; `alt` is what a screen reader says. */
export const pic3 = (n, cls = '', alt = '') => `<img class="i3 ${cls}" src="/app/icons3/${n}.webp?v=134" alt="${esc(alt)}" draggable="false">`;
/** The picture of a sign, or the sign itself when it has none (a Gem can have any emoji). */
export const icon3 = (sign, cls = '') => { const n = name(sign); return n ? pic3(n, cls, sign) : esc(sign); };
/** Plain words as HTML, with the signs in them as pictures. */
export const iconText = (words) => esc(words).replace(SIGNS, (s) => icon3(s));
