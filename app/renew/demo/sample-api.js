// Preview only: answers /api/* with samples so no server is asked and no credits are used.
(() => {
  if (!localStorage.getItem('zgapp-lang')) localStorage.setItem('zgapp-lang', '"my"');
  // ?tool=canvas opens that tool, ?theme=dark or light sets the theme: handy for looking at one screen.
  const q = new URLSearchParams(location.search);
  if (q.get('theme')) localStorage.setItem('zgapp-theme', JSON.stringify(q.get('theme')));
  if (q.get('lang')) localStorage.setItem('zgapp-lang', JSON.stringify(q.get('lang')));
  if (q.get('tool')) { const go = (sel, then) => { const t = setInterval(() => { const n = document.querySelector(sel); if (n) { clearInterval(t); n.click(); then?.(); } }, 60); };
    addEventListener('load', () => setTimeout(() => go('#main:not([hidden]) .tabbar button:last-child', () => { if (q.get('tool') !== 'all') go(`[data-tool="${q.get('tool')}"]`); }), 500)); }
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
    .map((title, i) => ({ id: 's' + i, title, summary: 'ဒီဇိုင်းပြဖို့ နမူနာစာသားပါ။ သတင်းအစစ် မဟုတ်ပါ။', source: 'နမူနာ', url: 'https://example.com/' + i, published: new Date(now - i * 36e5).toISOString() }));
  const BOOKS = [['GEN', 'Piancil', 50], ['PSA', 'Late', 150], ['MAT', 'Matthai', 28], ['JHN', 'Johan', 21]].map(([code, name, chapters]) => ({ code, name, chapters }));
  const R = [
    [/^\/app\/credits/, () => ({ enabled: true, plan: 'pro', left: 1240, total: 2000, unlimited: false, plans: [] })],
    [/^\/discover/, () => ({ stories: STORIES })],
    [/^\/bible\/books/, () => ({ books: BOOKS, versions: {} })],
    [/^\/bible\//, () => ({ verses: ['A kipat cil-in Pasian in vantung leh leitung a piangsak hi.', 'နမူနာ အခန်းငယ်။ ဒီ preview မှာ ကျမ်းစာအပြည့် မပါပါ။'], copyright: 'နမူနာ' })],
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
