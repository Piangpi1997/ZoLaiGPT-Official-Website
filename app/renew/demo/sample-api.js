// Preview only: answers /api/* with samples so no server is asked and no credits are used.
(() => {
  if (!localStorage.getItem('zgapp-lang')) localStorage.setItem('zgapp-lang', '"my"');
  // ?tool=canvas opens that tool, ?theme=dark or light sets the theme: handy for looking at one screen.
  const q = new URLSearchParams(location.search);
  if (q.get('theme')) localStorage.setItem('zgapp-theme', JSON.stringify(q.get('theme')));
  if (q.get('lang')) localStorage.setItem('zgapp-lang', JSON.stringify(q.get('lang')));
  // ?tap=.selector presses one more thing after that (?tool=home only waits for the home page).
  if (q.get('tap')) addEventListener('load', () => setTimeout(() => document.querySelector(q.get('tap'))?.click(), 2200));
  if (q.get('tool') && q.get('tool') !== 'home') { const go = (sel, then) => { const t = setInterval(() => { const n = document.querySelector(sel); if (n) { clearInterval(t); n.click(); then?.(); } }, 60); };
    addEventListener('load', () => setTimeout(() => go('#main:not([hidden]) .tabbar button:last-child', () => { const id = q.get('tool'); if (id !== 'all') go(`[data-tool="${id}"]`); }), 500)); }
  const real = window.fetch.bind(window), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  try { Object.defineProperty(navigator, 'serviceWorker', { value: { controller: null, addEventListener() {}, register: () => new Promise(() => {}), ready: new Promise(() => {}) } }); } catch { /* keep */ }
  const ANSWER = (q) => `**ဒါက ဒီဇိုင်းပြဖို့ နမူနာအဖြေပါ။** AI အစစ်ကို မမေးပါ။\n\nသင့်စာ: "${q.slice(0, 80)}"\n\n### အဖြေ ဒီလို ပေါ်ပါမယ်\n\n- စာပိုဒ်တိုတွေ၊ ခေါင်းစဉ်တွေနဲ့ ဖတ်ရလွယ်တယ်\n- **အရေးကြီးတာ** ကို စာလုံးထူနဲ့ ပြတယ်\n- Code၊ ဇယား၊ ကျမ်းချက်တွေ သူ့ကတ်နဲ့သူ\n\n| ဘာသာ | နှုတ်ဆက်စကား |\n|---|---|\n| မြန်မာ | မင်္ဂလာပါ |\n| Zomi | Na dam na |\n| English | Hello |\n\n\`\`\`python\nfor i in range(3):\n    print("Zolai GPT")\n\`\`\`\n`;
  function sse(text) {
    const enc = new TextEncoder();
    return new Response(new ReadableStream({ async start(c) {
      const send = (e, d) => c.enqueue(enc.encode(`event: ${e}\ndata: ${JSON.stringify(d)}\n\n`));
      await wait(1800); for (const w of text.match(/[\s\S]{1,14}/g)) { send('text', { t: w }); await wait(28); }
      send('done', { text }); c.close();
    } }), { headers: { 'content-type': 'text/event-stream' } });
  }
  const now = Date.now();
  const STORIES = ['နမူနာ သတင်းခေါင်းစဉ်: မိုးရာသီ လယ်ယာလုပ်ငန်း အခြေအနေ', 'နမူနာ သတင်းခေါင်းစဉ်: ဒေသတွင်း ကျောင်းများ ပြန်ဖွင့်', 'နမူနာ သတင်းခေါင်းစဉ်: လူငယ် ဂီတပွဲ', 'နမူနာ သတင်းခေါင်းစဉ်: ကျန်းမာရေး အသိပညာပေး']
    .map((title, i) => ({ id: 's' + i, title, summary: 'ဒီဇိုင်းပြဖို့ နမူနာစာသားပါ။ သတင်းအစစ် မဟုတ်ပါ။', source: 'နမူနာ', url: 'https://example.com/' + i, published: now - (i + 1) * 47e5 }));
  const BOOKS = [['GEN', 'Piancil', 50], ['PSA', 'Late', 150], ['MAT', 'Matthai', 28], ['JHN', 'Johan', 21]].map(([code, name, chapters]) => ({ code, zo: name, en: name, my: name, name, chapters }));
  const R = [
    [/^\/app\/credits/, () => ({ enabled: true, plan: 'pro', left: 1240, total: 2000, unlimited: false, plans: [{ id: 'free', name: 'Free', price: 0, credits: 100 }, ...[['plus', 'Plus', 1, 500], ['pro', 'Pro', 2, 2000], ['max', 'Max', 3, 5000]].map(([id, name, price, credits]) => ({ id, name, price, credits, days: 30 }))], packs: [{ id: 'p1', name: 'နမူနာ Top-up', price: 1, credits: 300 }], payment: { currency: 'USD' }, costs: { free: 1, fast: 2, thinking: 5, pro: 9, live: 3, voice: 1, image: 10, app: 20 } })],
    [/^\/discover/, () => ({ stories: STORIES })],
    [/^\/bible\/books/, () => ({ books: BOOKS, versions: {} })],
    [/^\/bible\//, () => ({ verses: ['A kipat cil-in Pasian in vantung leh leitung a piangsak hi.', 'နမူနာ အခန်းငယ်။ ဒီ preview မှာ ကျမ်းစာအပြည့် မပါပါ။'], copyright: 'နမူနာ' })],
    [/^\/plugins/, () => ({ plugins: [
      ['weather', 'Weather', 'မိုးလေဝသ', 'Everyday', '#2b66cc', 'W', 'data', true], ['crypto', 'Crypto prices', 'Coin ဈေး', 'Money', '#d9971c', 'C', 'data', true], ['maps', 'Maps', 'နေရာ ရှာ', 'Everyday', '#1e7d52', 'M', 'data', true], ['wiki', 'Encyclopedia', 'အသိပညာ', 'Study', '#5a5466', 'E', 'data', false, true],
      ['hotel', 'Hotels', 'ဟိုတယ် ရှာ', 'Travel', '#c4302b', 'H', 'app', false, true], ['share', 'Share', 'စာ ပို့', 'Everyday', '#1e7d52', 'S', 'app'], ['gmail_account', 'Mail', 'ဖတ်ရုံသာ', 'Accounts', '#c4302b', 'M', 'account'], ['github_account', 'Code account', 'ဖတ်ရုံသာ', 'Accounts', '#17121f', 'G', 'account'],
    ].map(([id, name, blurb, category, color, mark, kind, popular, isNew]) => ({ id, name, blurb, category, color, mark, kind, popular, isNew, ready: true })) })],
    [/^\/connect\/activity/, () => ({ items: [] })],
    [/^\/connect/, () => ({ providers: [{ id: 'google', connected: true, account: 'demo', plugins: ['gmail_account'], lastUsed: now - 36e5 }, { id: 'github', connected: false, plugins: ['github_account'] }] })],
    [/^\/teams/, () => ({ teams: [{ id: 't1', name: 'နမူနာ အသင်းတော်', kind: 'church', role: 'owner', count: 12, members: ['a@x', 'k@x', 's@x', 'm@x'].map((email) => ({ email, role: 'member' })), knowledge: [], code: '123456' }, { id: 't2', name: 'နမူနာ စာသင်ခန်း', kind: 'school', role: 'member', count: 3, members: ['b@x', 'd@x', 'l@x'].map((email) => ({ email, role: 'member' })), knowledge: [] }] })],
    [/^\/tasks/, () => ({ tasks: [{ id: 'k1', title: 'မနက် သတင်း', prompt: 'x', time: '07:00', days: [1, 2, 3, 4, 5], on: true, last: { text: '**နမူနာ ရလဒ်** ဒီနေ့ သတင်း ၃ ပုဒ် အကျဉ်းချုပ် ဒီမှာ ပေါ်ပါမယ်။', at: now - 5e6 } }] })],
    [/^\/mcp/, () => ({ allowed: true, servers: [{ id: 'm1', name: 'နမူနာ server', url: 'https://example.com/mcp', on: true, tools: [1, 2, 3, 4] }] })],
    [/^\/telegram\/viber/, () => ({ ready: true, enabled: true, bot: 'demo' })],
    [/^\/telegram/, () => ({ ready: true, enabled: true, bot: 'demo' })],
    [/^\/voiceline/, () => ({ ready: true, number: '+00 000 000', max: 5, phones: [{ label: 'အဘွား', phone: '+00 111 222' }] })],
    [/^\/knowledge/, () => ({ docs: [{ id: 'd1', name: 'နမူနာ စာအုပ်.pdf', chars: 182000, passages: 94 }, { id: 'd2', name: 'မှတ်စု.txt', chars: 8200, passages: 6 }] })],
    [/^\/store/, () => ({ categories: ['Church', 'Study', 'Work'], gems: [['နမူနာ ဆရာ', 'သင်ခန်းစာ ရှင်းပြ', '#2b66cc'], ['နမူနာ စာရေးသူ', 'စာ ကူရေး', '#c4302b'], ['နမူနာ ခရီးဖော်', 'ခရီး စီစဉ်', '#1e7d52']].map(([name, tagline, color], i) => ({ id: 'g' + i, name, tagline, color, category: 'Study', by: 'နမူနာ', uses: 40 - i * 9, likes: 12 - i * 3, instructions: 'နမူနာ' })) })],
    [/^\/class\/courses/, () => ({ courses: [{ id: 'c1', title: 'နမူနာ course: ယောဟန်', note: 'သင်ခန်းစာ ၈ ခု' }, { id: 'c2', title: 'နမူနာ course: ဆာလံ', note: 'သင်ခန်းစာ ၆ ခု' }] })],
    [/^\/class\/[^/]+$/, () => ({ code: 'ABC234', name: 'နမူနာ လူငယ်အတန်း', teacher: true, count: 3, current: 1, course: { title: 'နမူနာ course: ယောဟန်', lessons: ['၁', '၂', '၃'].map((n) => ({ title: 'သင်ခန်းစာ ' + n, passage: 'John ' + n })) }, members: [{ name: 'ဆရာ', teacher: true, you: true, scores: [100, null, null] }, { name: 'ကျောင်းသား', scores: [80, 60, null] }] })],
    [/^\/class/, () => ({ classes: [{ code: 'ABC234', name: 'နမူနာ လူငယ်အတန်း', course: 'နမူနာ course: ယောဟန်', count: 3, teacher: true }] })],
    [/^\/sermon\/[^/]+$/, () => ({ code: 'DEMO12', title: 'နမူနာ ဝတ်ပြုပွဲ', church: '', source: 'Zomi (Tedim)', langs: ['Burmese', 'English'], live: true, lines: [{ src: 'Na dam uh hia?', tr: { Burmese: 'နေကောင်းကြလား။' } }] })],
    [/^\/sermon/, () => ({ rooms: [{ code: 'DEMO12', title: 'နမူနာ ဝတ်ပြုပွဲ', created: now - 864e5, live: true, count: 1, lines: 1 }] })],
    [/^\/khang/, () => ({ people: [{ id: 'a', name: 'အဘိုး', born: '1930', died: '2001', village: 'ရွာ', parents: [], spouses: ['b'] }, { id: 'b', name: 'အဘွား', born: '1934', parents: [], spouses: ['a'] }, { id: 'c', name: 'အဖေ', born: '1958', parents: ['a', 'b'], spouses: ['d'] }, { id: 'd', name: 'အမေ', born: '1960', parents: [], spouses: ['c'] }, { id: 'e', name: 'ကိုယ်', born: '1990', parents: ['c', 'd'], spouses: [] }] })],
    [/^\/dict/, () => ({ approveAt: 3, words: [{ id: 'w1', word: 'Lungdam', en: 'thanks, joy', my: 'ကျေးဇူး၊ ဝမ်းမြောက်', approved: true, score: 5, up: 5, down: 0, myVote: 1 }, { id: 'w2', word: 'Pasian', en: 'God', my: 'ဘုရားသခင်', approved: true, score: 4, up: 4, down: 0 }] })],
    [/^\/dataset\/prompt/, () => ({ ready: true, total: 1200, prompt: { id: 'p1', text: 'A kipat cil-in Pasian in vantung leh leitung a piangsak hi.', topic: 'Piancil 1:1' } })],
    [/^\/review/, () => ({ reviewer: false })],
    [/^\/alerts/, () => ({ topics: [], hits: [] })],
    [/^\/family/, () => ({ members: [], owner: true })],
    [/^\/share/, () => ({ shares: [], links: [] })],
    [/^\/app\/offline-model/, () => ({ url: '', name: '', sizeMb: 0 })],
    [/^\/me\/sync/, () => ({ chats: [], items: [] })],
  ];
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return real(input, init);
    const path = url.pathname.slice(4) + url.search; await wait(120);
    if (path.startsWith('/chat')) { let q = ''; try { const b = JSON.parse(init.body); q = b.messages?.at(-1)?.text || b.text || ''; } catch { /* no text */ } return sse(ANSWER(q || '…')); }
    for (const [re, f] of R) if (re.test(path)) return J(f(path, init));
    window.__missed = (window.__missed || new Set()).add(path.split('?')[0]);
    return J({ message: 'ဒီ preview မှာ နမူနာ မပါသေးပါ။', demo: true }, /^get$/i.test(init.method || 'GET') ? 200 : 503);
  };
})();
