// Design preview: pet stage, home, pet room, tools and one tool. Nothing here calls a server.
{
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { return localStorage.getItem('renew-' + k) || d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('renew-' + k, v); } catch { /* private mode */ } } };
  const PETS = { koko: 'Koko', zozo: 'Zozo', mintu: 'Mintu', sunny: 'Sunny', rosy: 'Rosy', lavi: 'Lavi', bubu: 'Bubu', pumpum: 'Pumpum', puffy: 'Puffy' };
  const KIND = { koko: 'လိမ္မော်ရောင်', zozo: 'ခရမ်းရောင်', mintu: 'စိမ်းပြာရောင်', sunny: 'အဝါရောင်', rosy: 'ပန်းရောင်', lavi: 'ခရမ်းနုရောင်', bubu: 'အပြာရောင်', pumpum: 'သန္တာရောင်', puffy: 'အဖြူရောင်' };
  // act → [what it is doing, what it says, scene]
  const A = {
    idle: ['ဒီမှာ ရှိတယ်', '', 'day'], hello: ['နှုတ်ဆက်နေတယ်', 'မင်္ဂလာပါ!', 'day'], jump: ['ခုန်နေတယ်', 'ခုန်ပြီနော်!', 'day'], dance: ['ကနေတယ်', 'အတူ ကကြမယ်!', 'party'], spin: ['လှည့်နေတယ်', 'ဝှီး!', 'party'], run: ['ပြေးနေတယ်', 'အမြန်ပြေးပြီ!', 'day'],
    clap: ['လက်ခုပ်တီးနေတယ်', 'တော်လိုက်တာ!', 'party'], highfive: ['လက်ဝါးရိုက်မယ်', 'လက်ဝါးရိုက်မယ်!', 'day'], bow: ['ဦးညွှတ်နေတယ်', 'ကျေးဇူးတင်ပါတယ်', 'dawn'], pray: ['ဆုတောင်းနေတယ်', 'အတူ ဆုတောင်းကြမယ်', 'dawn'], sit: ['ထိုင်နေတယ်', 'ထိုင်ပြီ', 'day'], stretch: ['အကြောဆန့်နေတယ်', 'အင်း… ကောင်းလိုက်တာ', 'dawn'],
    yawn: ['သမ်းနေတယ်', 'အိပ်ချင်လာပြီ…', 'night'], sleep: ['အိပ်နေတယ်', 'ကောင်းသောညပါ…', 'night'], think: ['စဉ်းစားနေတယ်', 'ခဏလေး စဉ်းစားမယ်', 'sea'], code: ['code ရေးနေတယ်', 'Code ရေးပေးနေတယ်', 'code'], read: ['စာဖတ်နေတယ်', 'ဖတ်ပြီး ပြောပြမယ်', 'dawn'], bible: ['ကျမ်းစာ ဖတ်နေတယ်', 'ကျမ်းစာထဲမှာ ရှာမယ်', 'dawn'],
    write: ['စာရေးနေတယ်', 'ရေးပေးနေတယ်', 'dawn'], draw: ['ပုံဆွဲနေတယ်', 'ပုံဆွဲပြမယ်', 'rose'], search: ['ရှာနေတယ်', 'ရှာပေးနေတယ်', 'sea'], translate: ['ဘာသာပြန်နေတယ်', 'ဘာသာပြန်ပေးမယ်', 'sea'], sing: ['သီချင်းဆိုနေတယ်', 'လာ… လာ… လား!', 'party'], talk: ['ပြောနေတယ်', '', 'day'], listen: ['နားထောင်နေတယ်', 'ပြောပါ၊ နားထောင်နေတယ်', 'sea'],
    eat: ['မုန့်စားနေတယ်', 'အရမ်း စားကောင်းတယ်!', 'day'], play: ['ဘောလုံးကစားနေတယ်', 'ပစ်လိုက်!', 'day'], love: ['ချစ်နေတယ်', 'ချစ်တယ်!', 'rose'], laugh: ['ရယ်နေတယ်', 'ဟားဟား!', 'rose'], happy: ['ပျော်နေတယ်', 'ပျော်တယ်!', 'rose'], pat: ['သဘောကျနေတယ်', 'ထပ်ပွတ်ပေးပါ!', 'rose'], tickle: ['ယားနေတယ်', 'ဟီးဟီး၊ ယားတယ်!', 'rose'],
    proud: ['ဂုဏ်ယူနေတယ်', 'ကြည့်စမ်း!', 'party'], shy: ['ရှက်နေတယ်', 'ရှက်တယ်ကွာ…', 'rose'], peek: ['ပုန်းတမ်းကစားနေတယ်', 'တူတူ… ဝါး!', 'day'], surprised: ['အံ့ဩနေတယ်', 'ဟင်!', 'heat'], angry: ['စိတ်ဆိုးနေတယ်', 'ဟွန်း!', 'heat'], cry: ['ဝမ်းနည်းနေတယ်', 'ငါ ဘေးမှာ ရှိတယ်နော်', 'rain'], groom: ['သန့်ရှင်းရေးလုပ်နေတယ်', '', 'day'], sniff: ['အနံ့ခံနေတယ်', '', 'day'], nod: ['ခေါင်းညိတ်နေတယ်', 'ဟုတ်ကဲ့!', 'day'], no: ['ခေါင်းခါနေတယ်', 'ဟင့်အင်း', 'day'],
  };
  const NAMES = { hello: 'လက်ပြ', highfive: 'လက်ဝါးရိုက်', clap: 'လက်ခုပ်တီး', jump: 'ခုန်', dance: 'က', spin: 'လှည့်', run: 'ပြေး', play: 'ဘောလုံးကစား', sit: 'ထိုင်', stretch: 'အကြောဆန့်', sleep: 'အိပ်', yawn: 'သမ်း', eat: 'မုန့်စား', groom: 'သန့်ရှင်းရေး', bow: 'ဦးညွှတ်', pray: 'ဆုတောင်း', love: 'ချစ်ပြ', happy: 'ပျော်', laugh: 'ရယ်', shy: 'ရှက်', peek: 'ပုန်းတမ်း', proud: 'ဂုဏ်ယူ', surprised: 'အံ့ဩ', cry: 'ငို', angry: 'စိတ်ဆိုး', nod: 'ခေါင်းညိတ်', no: 'ခေါင်းခါ', code: 'Code ရေး', bible: 'ကျမ်းစာဖတ်', write: 'စာရေး', draw: 'ပုံဆွဲ', search: 'ရှာ', translate: 'ဘာသာပြန်', sing: 'သီချင်းဆို', think: 'စဉ်းစား', listen: 'နားထောင်' };
  const SETS = [['လှုပ်ရှား', ['hello', 'highfive', 'clap', 'jump', 'dance', 'spin', 'run', 'play', 'stretch', 'nod', 'no']], ['ခံစားချက်', ['love', 'happy', 'laugh', 'shy', 'peek', 'proud', 'surprised', 'cry', 'angry']], ['နေ့စဉ်', ['sit', 'eat', 'groom', 'yawn', 'sleep', 'bow', 'pray']], ['အလုပ်', ['code', 'bible', 'write', 'draw', 'search', 'translate', 'sing', 'think', 'listen']]];

  let id = store.get('pet', 'koko'), style = store.get('style', 'real'), pet = null, sayT = 0, workT = 0, toastT = 0;
  if (!PETS[id]) id = 'koko';
  const still = () => { const box = $('#pet'); let i = box.querySelector('img'); if (!i) { i = new Image(); i.alt = ''; box.append(i); } return i; };
  const stillSrc = (a) => `stills/${id}-${style}-idle.webp`.replace('idle', id === 'koko' && style === 'real' && ['code', 'jump', 'sleep', 'love', 'read', 'sing', 'translate', 'dance'].includes(a === 'bible' ? 'read' : a) ? (a === 'bible' ? 'read' : a) : 'idle');
  function say(t) { const s = $('#say'); clearTimeout(sayT); if (!t) { s.classList.remove('on'); return; } s.textContent = t; s.classList.add('on'); sayT = setTimeout(() => s.classList.remove('on'), 2600); }
  function onAct(a) {
    const x = A[a] || A.idle; $('#doing').textContent = x[0]; document.body.dataset.scene = x[2]; say(x[1]);
    $$('#acts button').forEach((b) => b.classList.toggle('on', b.dataset.a === a)); if (!pet) still().src = stillSrc(a);
  }
  // Without WebGL the preview shows still pictures; the orders still change the picture and the sky.
  const fake = { q: [], t: 0, next() { clearTimeout(this.t); const s = this.q.shift(); if (!s) { onAct('idle'); return; } onAct(s.act); if (s.secs !== 0) this.t = setTimeout(() => this.next(), (s.secs || 4) * 1000); }, sequence(l) { this.q = l.slice(); this.next(); }, play(a, o = {}) { this.sequence([{ act: a, secs: o.secs }]); }, work(a) { this.q = []; clearTimeout(this.t); onAct(a); }, finish() { this.play('happy', { secs: 2.4 }); }, stop() { this.q = []; this.next(); }, poke() { this.play('pat'); }, setChar() {}, setStyle() {}, setFrame() {}, setGaze() {} };
  const P = () => pet || fake;
  function mountPet() {
    try { pet = ZolaiPet3.mount($('#pet'), { char: id, style, frame: 'full', quality: new URLSearchParams(location.search).get('q') || undefined, onAction: onAct, onLost() { pet = null; onAct('idle'); } }); $('#pet img')?.remove(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { pet.still('idle', 1); onAct('idle'); } } catch (e) { pet = null; console.warn(e); onAct('idle'); }
  }

  // --- home ---
  const CH = ['ခုန်ပြီး ကပြ', '၃ ခါ လှည့်', 'သီချင်းဆိုပြ', 'Laam in', 'Python calculator ရေးပေး', 'ဒီနေ့ စိတ်ညစ်တယ်', '၅ စက္ကန့် အိပ်'];
  $('#chips').innerHTML = CH.map((c) => `<button type="button">${esc(c)}</button>`).join('');
  $('#chips').onclick = (e) => { const b = e.target.closest('button'); if (b) order(b.textContent); };
  function row(cls, html) { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; $('#msgs').append(d); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return d; }
  function order(text) {
    text = text.trim(); if (!text) return; clearTimeout(workT);
    const r = ZolaiPetBrain.read(text, Object.values(PETS)); navigator.vibrate?.(12);
    ZolaiPetBrain.run(P(), r);
    if (r.command) { if (r.stop && !r.steps.length) say('အိုကေ၊ ရပ်လိုက်ပြီ'); return; }
    row('me', esc(text));
    if (!r.work) { row('ai', esc((A[r.steps[0].act] || A.idle)[1] || 'ဟုတ်ကဲ့')); return; }
    const d = row('ai', `<span class="work"><i></i><i></i><i></i></span>${esc(PETS[id])} ${esc(A[r.steps[0].act][0])}`);
    workT = setTimeout(() => { P().finish(); d.innerHTML = 'ပြီးပါပြီ။<small>AI အဖြေက ဒီနေရာမှာ ပေါ်မယ်။ ဒါက ပုံစံစမ်းကြည့်တာမို့ အဖြေအစစ် မပါပါ။</small>'; }, 6500);
  }
  $('#ask').onsubmit = (e) => { e.preventDefault(); order($('#q').value); $('#q').value = ''; };
  let typing = 0; $('#q').oninput = () => { if (P().working) return; if (!typing) P().play('listen', { secs: 3 }); clearTimeout(typing); typing = setTimeout(() => { typing = 0; }, 2500); };
  $('#plus').onclick = () => toast('ပုံ၊ ဖိုင်၊ ကင်မရာ menu က နောက်အဆင့်မှာ ပါမယ်');

  // --- touch the pet: head, tummy, paws ---
  let down = null; const st = $('#stage');
  st.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  st.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 12) return; const r = $('#pet').getBoundingClientRect(); navigator.vibrate?.(8); P().poke((e.clientX - r.left - r.width / 2) / Math.min(r.width, r.height) * 2, 1 - 2 * (e.clientY - r.top) / r.height); });

  // --- pet room ---
  function picks() { $('#picks').innerHTML = Object.keys(PETS).map((k) => `<button role="radio" aria-checked="${k === id}" data-k="${k}"><img src="stills/${k}-${style}-idle.webp" alt="" width="84" height="92">${PETS[k]}<br><small>${KIND[k]}</small></button>`).join(''); }
  $('#picks').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; id = b.dataset.k; store.set('pet', id); names(); picks(); P().setChar(id); P().play('hello'); };
  $('#style').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; style = b.dataset.s; store.set('style', style); seg(); picks(); P().setStyle(style); P().play('happy', { secs: 2.4 }); };
  const seg = () => $$('#style button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === style));
  $('#acts').innerHTML = SETS.map(([t, l]) => `<h3>${t}</h3><div class="acts">${l.map((a) => `<button data-a="${a}">${NAMES[a]}</button>`).join('')}</div>`).join('');
  $('#acts').onclick = (e) => { const b = e.target.closest('button'); if (b) P().play(b.dataset.a); };
  const names = () => { $('#petName').textContent = PETS[id];  };

  // --- tools ---
  const COL = ['var(--red)', 'var(--blue)', 'var(--green)', 'var(--gold)'];
  const TACT = { library: 'draw', video: 'play', music: 'sing', canvas: 'write', podcast: 'sing', research: 'search', memory: 'think', agent: 'code', discover: 'read', analyze: 'think', rumor: 'search', document: 'read', knowledge: 'read', interpreter: 'translate', computer: 'code', pdf: 'translate', bible: 'bible', bibleclass: 'bible', sermon: 'talk', khang: 'love', coding: 'code', dict: 'read', teach: 'proud', gems: 'happy', notebook: 'write', elder: 'listen', telegram: 'talk', offline: 'sleep', scheduled: 'nod' };
  const BIG = { library: 1, research: 1, plugins: 1, bible: 1 }; let fam = -1;
  function tools() {
    const f = $('#find').value.trim().toLowerCase();
    $('#fams').innerHTML = ['အားလုံး', ...ZT.map((g) => g.t)].map((t, i) => `<button data-i="${i - 1}" aria-pressed="${fam === i - 1}">${esc(t)}</button>`).join('');
    $('#tools').innerHTML = ZT.map((g, i) => {
      if (fam >= 0 && fam !== i) return ''; const l = g.ids.filter((x) => !f || (x.n + x.d + x.id).toLowerCase().includes(f)).sort((a, b) => (BIG[b.id] || 0) - (BIG[a.id] || 0)); if (!l.length) return '';
      return `<div class="fam" style="--c:${COL[i]}"><h2>${esc(g.t)}</h2><div class="grid2">${l.map((x) => `<button class="tile${BIG[x.id] ? ' big' : ''}" data-t="${x.id}"><svg viewBox="0 0 24 24">${x.i}</svg><b>${esc(x.n)}</b><small>${esc(x.d)}</small></button>`).join('')}</div></div>`;
    }).join('') || '<p class="small">မတွေ့ပါ။ တခြားစကားလုံးနဲ့ ရှာကြည့်ပါ။</p>';
  }
  $('#find').oninput = tools; $('#fams').onclick = (e) => { const b = e.target.closest('button'); if (b) { fam = +b.dataset.i; tools(); } };
  $('#tools').onclick = (e) => { const b = e.target.closest('.tile'); if (!b) return; const t = b.dataset.t; if (t === 'interpreter') { go('tool'); P().work('translate'); return; } P().play(TACT[t] || 'nod', { secs: 4 }); toast('ဒီ tool ရဲ့ အတွင်းပုံစံကို သင် သဘောတူမှ ပြောင်းပါမယ်။ «စကားပြန်» ကို ဖွင့်ကြည့်ပါ'); };
  $('#p-tool').onclick = (e) => { const b = e.target.closest('[data-act]'); if (b) P().play(b.dataset.act, { secs: 3 }); };
  let turned = 0; $('#swap').onclick = () => { const a = $('.from p'), b = $('.to p'), la = $('.from .lang'), lb = $('.to .lang'); [a.textContent, b.textContent] = [b.textContent, a.textContent]; [la.textContent, lb.textContent] = [lb.textContent, la.textContent]; $('#swap').style.transform = `rotate(${turned += 180}deg)`; P().play('spin'); };

  function toast(t) { const s = $('#toast'); s.textContent = t; s.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => s.classList.remove('on'), 3200); }
  function go(p) {
    const move = () => { document.body.dataset.page = p; $$('.page').forEach((x) => { x.hidden = x.id !== 'p-' + p; }); $$('#nav button').forEach((b) => { if (b.dataset.go === (p === 'tool' ? 'tools' : p)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); $('#back').hidden = p !== 'tool'; $('.word').hidden = p === 'tool'; P().setFrame(p === 'tools' || p === 'tool' ? 'close' : 'full'); if (P().working && p !== 'tool') P().stop(); };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(move); else move();
    history.replaceState(null, '', '#' + p);
  }
  $('#nav').onclick = (e) => { const b = e.target.closest('button'); if (b) go(b.dataset.go); }; $('#back').onclick = () => go('tools');
  const theme = (t) => { document.documentElement.dataset.theme = t; store.set('theme', t); }; theme(store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('#theme').onclick = () => theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  names(); picks(); seg(); tools(); mountPet();
  const h = location.hash.slice(1); if (['pet', 'tools', 'tool'].includes(h)) go(h);
}
