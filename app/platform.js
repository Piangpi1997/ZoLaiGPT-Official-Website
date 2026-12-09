// ZoLaiGPT web app — Gem Store, Team / Church workspaces (with group chat), Telegram and Viber,
// Bible Study AI, MCP servers, Computer use and the owner's dashboard. Same server routes as the Android app.
import { openView, readSSE } from './features.js?v=33';

let A; // helpers from app.js: api, lang(), aiLang(), toast, esc, md, openSheet, closeSheet, startGem
export function initPlatform(helpers) { A = helpers; }
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const json = (method, body) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
async function call(path, init) {
  const r = await A.api(path, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || A.tx('failed'));
  return j;
}
const hex = (n) => typeof n === 'string' ? n : '#' + (Number(n) & 0xffffff).toString(16).padStart(6, '0');
const num = (c) => typeof c === 'number' ? c : (0xff000000 | parseInt(String(c || '#a8c7fa').replace('#', ''), 16)) >>> 0;

// ---------- Owner ----------
let admin = null;
export async function isAdmin() {
  if (admin !== null) return admin;
  try { admin = !!(await call('/app/me')).admin; } catch { admin = false; }
  return admin;
}

// ---------- Gem Store ----------
/** Shares one of your Gems with everyone. */
export async function shareGem(g) {
  const by = prompt(L('Your name as the author (shown in the store):', 'Store မှာ ပြမယ့် ကိုယ့်နာမည်:', 'Store ah na min:'), get('zgapp-author', ''));
  if (by == null) return;
  put('zgapp-author', by);
  const cat = prompt(L('Category: Study, Bible, Work, Writing, Language, Fun, Health, Other', 'အမျိုးအစား: Study, Bible, Work, Writing, Language, Fun, Health, Other', 'Category'), 'Other');
  try {
    await call('/store', json('POST', { name: g.name, tagline: g.tagline, instructions: g.instructions, voice: g.voice, color: num(g.color), category: cat || 'Other', by }));
    A.toast(L('Shared to the Gem Store.', 'Gem Store မှာ မျှဝေပြီးပါပြီ။', 'Gem Store ah koih zo.'));
  } catch (e) { A.toast(e.message); }
}

export function openGemStore() {
  openView(L('Gem Store', 'Gem Store', 'Gem Store'), (body) => {
    let sort = 'top', cat = '', q = '';
    body.innerHTML = `<div class="page store"><input class="plug-search" type="search" placeholder="${A.esc(L('Search Gems', 'Gem ရှာ', 'Gem zong'))}">
      <div class="chips-row st-sort"><button data-s="top" class="on">${A.esc(L('Top', 'ထိပ်တန်း', 'A sang'))}</button><button data-s="new">${A.esc(L('New', 'အသစ်', 'A thak'))}</button></div>
      <div class="chips-row st-cats"></div><div class="st-list"><p class="muted">…</p></div></div>`;
    const list = body.querySelector('.st-list'), cats = body.querySelector('.st-cats');
    const load = async () => {
      try {
        const j = await call(`/store?sort=${sort}&category=${encodeURIComponent(cat)}&q=${encodeURIComponent(q)}`);
        if (!cats.children.length) {
          cats.innerHTML = ['', ...j.categories].map((c) => `<button data-c="${A.esc(c)}" class="${c === cat ? 'on' : ''}">${A.esc(c || L('All', 'အားလုံး', 'Khempeuh'))}</button>`).join('');
          cats.querySelectorAll('button').forEach((b) => { b.onclick = () => { cat = b.dataset.c; cats.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); load(); }; });
        }
        list.replaceChildren();
        if (!j.gems.length) list.innerHTML = `<p class="muted">${A.esc(L('No Gems here yet. Share yours from Gems → Edit → Share.', 'Gem မရှိသေးပါ။ Gems → ပြင် → Share နဲ့ မျှဝေပါ။', 'Gem om nai lo.'))}</p>`;
        for (const g of j.gems) {
          const r = document.createElement('div'); r.className = 'gcard st-gem';
          r.innerHTML = `<span class="gav" style="width:44px;height:44px;background:${hex(g.color)}33;color:${hex(g.color)};font-size:18px">${A.esc((g.name || '?')[0].toUpperCase())}</span>
            <span class="st-txt"><b>${A.esc(g.name)}</b><small>${A.esc(g.tagline || g.category)}</small><small class="muted">${A.esc(g.by)} · ${g.uses} ${A.esc(L('uses', 'ကြိမ်သုံး', 'zang'))} · ♥ ${g.likes}</small></span>
            <span class="st-act"><button class="pill-btn add">${A.esc(L('Add', 'ထည့်', 'Koih'))}</button><button class="icon-btn more" aria-label="More">⋯</button></span>`;
          r.querySelector('.add').onclick = async () => {
            const mine = get('zgapp-gems', []);
            const gem = { id: 's' + g.id, name: g.name, tagline: g.tagline, instructions: g.instructions, voice: g.voice, color: hex(g.color), emoji: '' };
            put('zgapp-gems', [gem, ...mine.filter((x) => x.id !== gem.id)]);
            A.api(`/store/${g.id}/use`, json('POST')).catch(() => {});
            A.toast(L('Added to your Gems.', 'သင့် Gem ထဲ ထည့်ပြီးပါပြီ။', 'Na Gem ah koih zo.'));
            A.startGem?.(gem);
          };
          r.querySelector('.more').onclick = () => {
            const w = document.createElement('div'); w.className = 'st-sheet';
            w.innerHTML = `<h3>${A.esc(g.name)}</h3><p class="muted">${A.esc(g.tagline || '')}</p><pre class="st-ins">${A.esc(g.instructions)}</pre>
              <div class="chips-row"><button class="like">♥ ${A.esc(L('Like', 'ကြိုက်', 'Deih'))}</button><button class="report">${A.esc(L('Report', 'တိုင်ကြား', 'Report'))}</button>${g.mine ? `<button class="del">${A.esc(L('Remove', 'ဖယ်', 'Phiat'))}</button>` : ''}</div>`;
            w.querySelector('.like').onclick = async () => { await A.api(`/store/${g.id}/like`, json('POST')).catch(() => {}); A.closeSheet(); load(); };
            w.querySelector('.report').onclick = async () => { await A.api(`/store/${g.id}/report`, json('POST')).catch(() => {}); A.toast(L('Thank you. We will check it.', 'ကျေးဇူးပါ။ စစ်ဆေးပါမယ်။', 'Lungdam.')); A.closeSheet(); };
            const del = w.querySelector('.del'); if (del) del.onclick = async () => { await A.api(`/store/${g.id}`, { method: 'DELETE' }).catch(() => {}); A.closeSheet(); load(); };
            A.openSheet(w);
          };
          list.append(r);
        }
      } catch (e) { list.innerHTML = `<p class="err-box">${A.esc(e.message)}</p>`; }
    };
    body.querySelectorAll('.st-sort button').forEach((b) => { b.onclick = () => { sort = b.dataset.s; body.querySelectorAll('.st-sort button').forEach((x) => x.classList.toggle('on', x === b)); load(); }; });
    let t = 0; body.querySelector('.plug-search').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { q = e.target.value.trim(); load(); }, 300); };
    load();
  });
}

// ---------- Teams / Church ----------
/** The team whose instructions and documents chat uses (context.team). */
export const activeTeam = () => get('zgapp-team', null);
export function openTeams() {
  openView(L('Team & Church', 'Team နဲ့ Church', 'Team le Pawlpi'), (body) => {
    const draw = async () => {
      body.innerHTML = `<div class="page"><p class="muted">…</p></div>`;
      let teams = [];
      try { teams = (await call('/teams')).teams; } catch (e) { body.innerHTML = `<div class="page"><p class="err-box">${A.esc(e.message)}</p></div>`; return; }
      const act = activeTeam();
      body.innerHTML = `<div class="page teams"><p class="muted pg-note">${A.esc(L('A shared space for your team, church or school: shared instructions and documents that every member\'s chat can use.', 'Team၊ အသင်းတော် ဒါမှမဟုတ် ကျောင်းအတွက် မျှဝေနေရာ — အဖွဲ့ဝင်တိုင်းရဲ့ chat က သုံးနိုင်တဲ့ ညွှန်ကြားချက်နဲ့ စာရွက်စာတမ်းများ။', 'Team, pawlpi, sangtu te a ding: thuhilhna le laigelh khawm.'))}</p>
        <div class="tm-list"></div>
        <div class="chips-row"><button class="btn dark tm-new">+ ${A.esc(L('New team', 'Team အသစ်', 'Team thak'))}</button><button class="btn glass tm-join">${A.esc(L('Join with a code', 'Code နဲ့ ဝင်', 'Code tawh lut'))}</button></div></div>`;
      const box = body.querySelector('.tm-list');
      if (!teams.length) box.innerHTML = `<p class="muted">${A.esc(L('You are not in a team yet.', 'Team မရှိသေးပါ။', 'Team om nai lo.'))}</p>`;
      for (const t of teams) {
        const r = document.createElement('div'); r.className = 'task-card';
        r.innerHTML = `<div class="tc-head"><span><b>${A.esc(t.name)}</b><small>${A.esc(t.kind)} · ${t.count} ${A.esc(L('members', 'ဦး', 'mi'))} · ${A.esc(t.role)}</small></span><button class="pill-btn use ${act === t.id ? 'on' : ''}">${act === t.id ? '✓ ' + A.esc(L('In use', 'သုံးနေ', 'Zang lai')) : A.esc(L('Use in chat', 'Chat မှာ သုံး', 'Chat ah zang'))}</button></div><div class="tc-act"><button class="open">${A.esc(L('Open', 'ဖွင့်', 'Hong'))}</button></div>`;
        r.querySelector('.use').onclick = () => { put('zgapp-team', act === t.id ? null : t.id); A.toast(act === t.id ? L('Chat is personal again.', 'Chat ကို ကိုယ်ပိုင် ပြန်ထားပြီး။', 'Chat na mah a hi kik.') : L(`Chat now uses ${t.name}.`, `Chat က ${t.name} ကို သုံးနေပါပြီ။`, `Chat in ${t.name} a zang hi.`)); draw(); };
        r.querySelector('.open').onclick = () => openTeam(t, draw);
        box.append(r);
      }
      body.querySelector('.tm-new').onclick = async () => {
        const name = prompt(L('Team or church name', 'Team / အသင်းတော် နာမည်', 'Team / pawlpi min')); if (!name) return;
        const kind = /church|pawlpi|သင်းတော်/i.test(name) ? 'church' : 'team';
        try { await call('/teams', json('POST', { name, kind })); draw(); } catch (e) { A.toast(e.message); }
      };
      body.querySelector('.tm-join').onclick = async () => {
        const code = prompt(L('6-digit code', 'ဂဏန်း ၆ လုံး code', 'Code (6)')); if (!code) return;
        try { await call('/teams/join', json('POST', { code: code.trim() })); draw(); } catch (e) { A.toast(e.message); }
      };
    };
    draw();
  });
}

function openTeam(t, after) {
  const w = document.createElement('div'); w.className = 'tm-sheet';
  const edit = t.role === 'owner' || t.role === 'admin';
  const draw = async () => {
    let docs = [];
    try { docs = (await call(`/teams/${t.id}/knowledge`)).docs; } catch {}
    w.innerHTML = `<h3>${A.esc(t.name)}</h3>
      <button class="btn dark wide tm-chat">💬 ${A.esc(L('Group chat', 'အဖွဲ့ chat', 'Kihoulimna'))}</button>
      <div class="pg-sec">${A.esc(L('Shared instructions', 'မျှဝေ ညွှန်ကြားချက်', 'Thuhilhna'))}</div>
      <textarea class="tm-ins" rows="4" ${edit ? '' : 'readonly'} placeholder="${A.esc(L('e.g. We are Tedim Baptist Church. Answer in Tedim Zomi and quote the Tedim Bible.', 'ဥပမာ ကျွန်ုပ်တို့က Tedim Baptist Church ဖြစ်ပါတယ်။', 'e.g. Tedim Baptist Pawlpi i hi hang.'))}">${A.esc(t.instructions || '')}</textarea>
      ${edit ? `<button class="btn dark tm-save">${A.esc(L('Save', 'သိမ်း', 'Khol'))}</button>` : ''}
      <div class="pg-sec">${A.esc(L('Shared documents', 'မျှဝေ စာရွက်စာတမ်း', 'Laigelh khawm'))}</div>
      <div class="tm-docs">${docs.map((d) => `<div class="rc"><div><b>${A.esc(d.name)}</b><small>${d.passages} passages</small></div>${edit ? `<button class="icon-btn deldoc" data-id="${d.id}">✕</button>` : ''}</div>`).join('') || `<p class="muted">${A.esc(L('No documents yet.', 'စာရွက်စာတမ်း မရှိသေးပါ။', 'Laigelh om nai lo.'))}</p>`}</div>
      ${edit ? `<label class="btn glass">${A.esc(L('Add a text / Markdown file', 'Text ဖိုင် ထည့်', 'File koih'))}<input type="file" accept=".txt,.md,.csv,.json,.html" hidden class="tm-file"></label>` : ''}
      <div class="pg-sec">${A.esc(L('Members', 'အဖွဲ့ဝင်များ', 'Member te'))}</div>
      <div class="tm-mem">${t.members.map((m) => `<div class="rc"><div><b>${A.esc(m.email)}</b><small>${A.esc(m.role)}</small></div>${edit && m.role !== 'owner' ? `<button class="icon-btn rm" data-e="${A.esc(m.email)}">✕</button>` : ''}</div>`).join('')}</div>
      ${edit ? `<button class="btn glass tm-invite">${A.esc(L('Invite code', 'ဖိတ်ခေါ် code', 'Sapna code'))}${t.code ? ': ' + t.code : ''}</button>` : ''}
      ${t.role === 'owner' ? `<button class="btn glass tm-give">${A.esc(L('Give credits to a member', 'အဖွဲ့ဝင်ကို credits ပေး', 'Member credits pia'))}</button><button class="btn glass danger tm-del">${A.esc(L('Delete team', 'Team ဖျက်', 'Team phiat'))}</button>` : `<button class="btn glass danger tm-leave">${A.esc(L('Leave team', 'Team မှ ထွက်', 'Team pan pai'))}</button>`}`;
    const q = (s) => w.querySelector(s);
    q('.tm-chat').onclick = () => { A.closeSheet(); openTeamChat(t); };
    q('.tm-save') && (q('.tm-save').onclick = async () => { try { t = (await call(`/teams/${t.id}`, json('PUT', { instructions: q('.tm-ins').value }))).team; A.toast('✓'); } catch (e) { A.toast(e.message); } });
    q('.tm-invite') && (q('.tm-invite').onclick = async () => { try { const j = await call(`/teams/${t.id}/invite`, json('POST')); t = j.team; navigator.clipboard?.writeText(j.code).catch(() => {}); A.toast(L(`Code ${j.code} copied (7 days).`, `Code ${j.code} ကူးပြီး (ရက် ၇)။`, `Code ${j.code}.`)); draw(); } catch (e) { A.toast(e.message); } });
    q('.tm-file') && (q('.tm-file').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 2_000_000) { A.toast(L('That file is too big.', 'ဖိုင်ကြီးလွန်းပါတယ်။', 'File a lian lua.')); return; }
      A.toast(L('Adding…', 'ထည့်နေ…', 'Koih lai…'));
      try { await call(`/teams/${t.id}/knowledge`, json('POST', { name: f.name, text: await f.text() })); draw(); } catch (err) { A.toast(err.message); }
    });
    w.querySelectorAll('.deldoc').forEach((b) => { b.onclick = async () => { await A.api(`/teams/${t.id}/knowledge/${b.dataset.id}`, { method: 'DELETE' }).catch(() => {}); draw(); }; });
    w.querySelectorAll('.rm').forEach((b) => { b.onclick = async () => { if (!confirm(L('Remove this member?', 'ဒီအဖွဲ့ဝင်ကို ဖယ်မလား?', 'Phiat ding maw?'))) return; await A.api(`/teams/${t.id}/members/${encodeURIComponent(b.dataset.e)}`, { method: 'DELETE' }).catch(() => {}); t.members = t.members.filter((m) => m.email !== b.dataset.e); draw(); }; });
    q('.tm-give') && (q('.tm-give').onclick = async () => {
      const email = prompt(L('Member email', 'အဖွဲ့ဝင် email', 'Member email')); if (!email) return;
      const credits = Number(prompt(L('How many of your credits?', 'Credits ဘယ်လောက်?', 'Credits bang zah?'), '500'));
      try { await call(`/teams/${t.id}/give`, json('POST', { email, credits })); A.toast('✓'); } catch (e) { A.toast(e.message); }
    });
    q('.tm-del') && (q('.tm-del').onclick = async () => { if (!confirm(L('Delete this team for everyone?', 'Team ကို အားလုံးအတွက် ဖျက်မလား?', 'Team phiat ding maw?'))) return; await A.api(`/teams/${t.id}`, { method: 'DELETE' }).catch(() => {}); if (activeTeam() === t.id) put('zgapp-team', null); A.closeSheet(); after(); });
    q('.tm-leave') && (q('.tm-leave').onclick = async () => { await A.api(`/teams/${t.id}/members/${encodeURIComponent(A.user()?.email || '')}`, { method: 'DELETE' }).catch(() => {}); if (activeTeam() === t.id) put('zgapp-team', null); A.closeSheet(); after(); });
  };
  draw(); A.openSheet(w, 'tall');
}

// ---------- Telegram ----------
export async function openTelegram() {
  const w = document.createElement('div'); w.className = 'tg-sheet';
  w.innerHTML = `<h3>Telegram · Viber</h3><p class="muted">…</p>`;
  A.openSheet(w);
  const [tg, vb] = await Promise.all([call('/telegram').catch(() => ({})), call('/telegram/viber').catch(() => ({}))]);
  const none = !tg.ready && !vb.ready;
  w.innerHTML = `<h3>Telegram · Viber</h3>
    <p>${A.esc(none ? L('The Telegram and Viber bots are not set up yet.', 'Telegram နဲ့ Viber bot ကို မပြင်ဆင်ရသေးပါ။', 'Telegram le Viber bot om nai lo.') : L('Chat with Zolai GPT on Telegram or Viber. Your credits are used.', 'Telegram သို့မဟုတ် Viber မှာ Zolai GPT နဲ့ chat လုပ်ပါ။ သင့် credits ကို သုံးပါမယ်။', 'Telegram ahi zong Viber ah Zolai GPT tawh kihoulim in.'))}</p>
    <div class="tg-out"></div>
    ${tg.ready ? `<button class="btn dark wide tg-go">${A.esc(L('Link Telegram', 'Telegram ချိတ်', 'Telegram zom'))}</button>` : ''}
    ${vb.ready ? `<button class="btn glass wide vb-go">${A.esc(L('Link Viber', 'Viber ချိတ်', 'Viber zom'))}</button>` : ''}`;
  const out = w.querySelector('.tg-out');
  const show = (j, app, hint) => {
    out.innerHTML = `<div class="tg-code">${j.code}</div><p class="muted">${A.esc(hint)}</p>${j.url ? `<a class="btn dark wide" href="${A.esc(j.url)}" target="_blank" rel="noopener">${A.esc(L('Open ' + app, app + ' ဖွင့်', app + ' hong'))}</a>` : ''}`;
  };
  const tgb = w.querySelector('.tg-go');
  if (tgb) tgb.onclick = async () => { try { const j = await call('/telegram/link', json('POST')); show(j, 'Telegram', L('Open the bot and send: /start ' + j.code + ' (valid 15 minutes)', 'Bot ကိုဖွင့်ပြီး /start ' + j.code + ' ပို့ပါ (၁၅ မိနစ်)', '/start ' + j.code)); } catch (e) { A.toast(e.message); } };
  const vbb = w.querySelector('.vb-go');
  if (vbb) vbb.onclick = async () => { try { const j = await call('/telegram/viber/link', json('POST')); show(j, 'Viber', L('Open Viber; if it does not link by itself, send this code to the bot (valid 15 minutes).', 'Viber ဖွင့်ပါ။ အလိုလို မချိတ်ရင် ဒီ code ကို bot ဆီ ပို့ပါ (၁၅ မိနစ်)။', 'Viber hong in; code hih bot ah khak in.')); } catch (e) { A.toast(e.message); } };
}

// ---------- Bible Study AI ----------
/** A study of one verse: meaning, context, original words, cross references, application, prayer. */
export async function openStudy(version, book, chapter, verse, ref) {
  const w = document.createElement('div'); w.className = 'bs-sheet';
  w.innerHTML = `<h3>${A.esc(ref)}</h3><div class="thinking"><span class="shimmer">${A.esc(L('Studying this verse…', 'ဒီကျမ်းချက်ကို လေ့လာနေ…', 'Sin lai…'))}</span></div>`;
  A.openSheet(w, 'tall');
  const language = { en: 'en', my: 'my', zom: 'ctd' }[A.lang()] || 'en';
  try {
    const { study: s } = await call('/bible/study', json('POST', { version, book, chapter, verse, language }));
    const sec = (t, html) => html ? `<div class="pg-sec">${A.esc(t)}</div>${html}` : '';
    w.innerHTML = `<h3>${A.esc(ref)}</h3><p class="bs-sum"><b>${A.esc(s.summary)}</b></p>
      ${sec(L('Context', 'နောက်ခံ', 'Thu kipatna'), `<div class="md">${A.md(s.context)}</div>`)}
      ${sec(L('Meaning', 'အဓိပ္ပာယ်', 'A deihna'), `<div class="md">${A.md(s.meaning)}</div>`)}
      ${sec(L('Key words', 'အဓိက စကားလုံး', 'Kammal thupi'), s.words.map((x) => `<div class="rc"><div><b>${A.esc(x.word)} · <span class="bs-orig">${A.esc(x.original)}</span></b><small>${A.esc(x.transliteration)} — ${A.esc(x.meaning)}</small></div></div>`).join(''))}
      ${sec(L('Cross references', 'ဆက်စပ် ကျမ်းချက်', 'Kizom Lai Siangtho'), s.crossRefs.map((x) => `<div class="rc"><div><b>${A.esc(x.ref)}</b><small>${A.esc(x.why)}</small></div></div>`).join(''))}
      ${sec(L('For today', 'ယနေ့အတွက်', 'Tuni ading'), `<div class="md">${A.md(s.application)}</div>`)}
      ${sec(L('Prayer', 'ဆုတောင်းချက်', 'Thungetna'), `<p class="bs-pray">${A.esc(s.prayer)}</p>`)}
      <p class="muted bs-note">${A.esc(L('Written by AI — check with your Bible and your pastor.', 'AI ရေးထားတာပါ — ကျမ်းစာနဲ့ သင်းအုပ်ဆရာနဲ့ တိုက်စစ်ပါ။', 'AI in a gelh hi — na Lai Siangtho tawh en kik in.'))}</p>`;
  } catch (e) { w.innerHTML = `<h3>${A.esc(ref)}</h3><p class="err-box">${A.esc(e.message)}</p>`; }
}

// ---------- Team group chat ----------
function openTeamChat(t) {
  openView(t.name, (body) => {
    body.innerHTML = `<div class="page tchat"><div class="tchat-list"></div>
      <div class="tchat-foot"><textarea class="tchat-in" rows="1" placeholder="${A.esc(L('Message (@ai asks Zolai GPT)', 'စာ (@ai = Zolai GPT ကိုမေး)', 'Thu (@ai = Zolai GPT dong)'))}"></textarea>
      <button class="btn glass tchat-ask" title="Ask Zolai GPT">✨</button><button class="btn dark tchat-send">${A.esc(L('Send', 'ပို့', 'Khak'))}</button></div></div>`;
    const list = body.querySelector('.tchat-list'), input = body.querySelector('.tchat-in');
    let last = 0, busy = false, alive = true;
    const draw = (msgs, replace) => {
      if (replace) list.innerHTML = '';
      for (const m of msgs) {
        const d = document.createElement('div'); d.className = 'tchat-msg' + (m.mine ? ' mine' : '') + (m.ai ? ' ai' : '');
        d.innerHTML = `<small>${A.esc(m.ai ? 'Zolai GPT ✨' : m.name || m.by)} · ${new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small><div class="md"></div>`;
        d.querySelector('.md').innerHTML = A.md(m.text);
        list.append(d); last = Math.max(last, m.at);
      }
      if (msgs.length) list.scrollTop = list.scrollHeight;
    };
    const poll = async () => {
      if (!alive || !body.isConnected) { alive = false; return; }
      if (!busy) { try { draw((await call(`/teams/${t.id}/chat?after=${last}`)).messages); } catch {} }
      setTimeout(poll, 5000);
    };
    const send = async (ask) => {
      const text = input.value.trim(); if (!text || busy) return;
      busy = true; input.value = '';
      body.querySelector('.tchat-send').disabled = true;
      try {
        const r = await A.api(`/teams/${t.id}/chat`, json('POST', { text, ask }));
        const j = await r.json().catch(() => ({}));
        if (j.messages) draw(j.messages, true);
        if (!r.ok) A.toast(j.message || A.tx('failed'));
      } catch (e) { A.toast(e.message); }
      busy = false; body.querySelector('.tchat-send').disabled = false;
    };
    body.querySelector('.tchat-send').onclick = () => send(false);
    body.querySelector('.tchat-ask').onclick = () => send(true);
    input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(false); } };
    call(`/teams/${t.id}/chat`).then((j) => draw(j.messages, true)).catch((e) => { list.innerHTML = `<p class="err-box">${A.esc(e.message)}</p>`; }).finally(() => setTimeout(poll, 5000));
  });
}

// ---------- MCP servers ----------
export function openMcp() {
  openView(L('MCP servers', 'MCP servers', 'MCP servers'), (body) => {
    const draw = async () => {
      body.innerHTML = `<div class="page"><p class="muted">…</p></div>`;
      let j;
      try { j = await call('/mcp'); } catch (e) { body.innerHTML = `<div class="page"><p class="err-box">${A.esc(e.message)}</p></div>`; return; }
      body.innerHTML = `<div class="page mcp">
        <p class="muted pg-note">${A.esc(L('Connect your own tools with the Model Context Protocol (MCP): Notion, a calendar, your shop\'s database… Zolai GPT can then use them in chat. Remote https servers only.', 'MCP နဲ့ ကိုယ်ပိုင် tool (Notion၊ calendar၊ ဆိုင် database…) ကို ချိတ်ပါ။ Chat မှာ Zolai GPT က သုံးပေးပါမယ်။ https server သာ ရပါတယ်။', 'Na tool te MCP tawh zom in.'))}</p>
        ${j.allowed ? '' : `<p class="err-box">${A.esc(L('MCP servers are part of the paid plans.', 'MCP က ငွေပေး plan တွေမှာ ပါပါတယ်။', 'MCP pen plan pia te ah om hi.'))}</p>`}
        <div class="mcp-list">${j.servers.map((s) => `<div class="rc"><div><b>${A.esc(s.name)}</b><small>${A.esc(s.url)} · ${s.tools.length} tools${s.on ? '' : ' · off'}</small></div><span><button class="pill-btn tg" data-id="${s.id}">${s.on ? 'On' : 'Off'}</button><button class="pill-btn rf" data-id="${s.id}">↻</button><button class="pill-btn no del" data-id="${s.id}">✕</button></span></div>`).join('') || `<p class="muted">${A.esc(L('No servers yet.', 'Server မရှိသေးပါ။', 'Server om nai lo.'))}</p>`}</div>
        ${j.allowed ? `<div class="pg-sec">${A.esc(L('Add a server', 'Server ထည့်', 'Server koih'))}</div>
        <input class="mcp-name" placeholder="${A.esc(L('Name (e.g. Notion)', 'အမည် (ဥပမာ Notion)', 'Min'))}">
        <input class="mcp-url" placeholder="https://example.com/mcp" inputmode="url">
        <input class="mcp-token" placeholder="${A.esc(L('API key (optional)', 'API key (မလိုရင် ချန်)', 'API key'))}" type="password" autocomplete="off">
        <button class="btn dark mcp-add">${A.esc(L('Connect', 'ချိတ်', 'Zom'))}</button>` : ''}</div>`;
      const q = (s) => body.querySelector(s);
      q('.mcp-add') && (q('.mcp-add').onclick = async () => {
        q('.mcp-add').disabled = true;
        try { const r = await call('/mcp', json('POST', { name: q('.mcp-name').value, url: q('.mcp-url').value, token: q('.mcp-token').value })); A.toast(`✓ ${r.server.tools.length} tools`); draw(); } catch (e) { A.toast(e.message); q('.mcp-add').disabled = false; }
      });
      body.querySelectorAll('.tg').forEach((b) => { b.onclick = async () => { try { await call(`/mcp/${b.dataset.id}/toggle`, json('POST')); } catch (e) { A.toast(e.message); } draw(); }; });
      body.querySelectorAll('.rf').forEach((b) => { b.onclick = async () => { try { const r = await call(`/mcp/${b.dataset.id}/refresh`, json('POST')); A.toast(`✓ ${r.server.tools.length} tools`); } catch (e) { A.toast(e.message); } draw(); }; });
      body.querySelectorAll('.del').forEach((b) => { b.onclick = async () => { if (!confirm(L('Remove this server?', 'ဒီ server ကို ဖယ်မလား?', 'Phiat ding maw?'))) return; await A.api(`/mcp/${b.dataset.id}`, { method: 'DELETE' }).catch(() => {}); draw(); }; });
    };
    draw();
  });
}

// ---------- Computer use ----------
export function openComputer() {
  openView(L('Computer use', 'Computer use', 'Computer use'), (body) => {
    body.innerHTML = `<div class="page cu"><p class="muted pg-note">${A.esc(L('Zolai GPT opens a real browser on the server, clicks and reads websites for you, and shows each step. It never signs in, pays or sends anything.', 'Zolai GPT က server ပေါ်က browser အစစ်ကိုဖွင့်ပြီး website တွေကို နှိပ်/ဖတ်ပေးပါမယ်။ Login၊ ငွေပေးချေ၊ ပို့ခြင်း မလုပ်ပါ။', 'Zolai GPT in browser hong in website te sim sak ding hi.'))}</p>
      <textarea class="cu-task" rows="3" placeholder="${A.esc(L('e.g. Find the cheapest flight from Yangon to Kuala Lumpur next Friday on Google Flights', 'ဥပမာ နောက်သောကြာ ရန်ကုန်→KL အပေါ့ဆုံး လေယာဉ်လက်မှတ် ရှာ', 'e.g.'))}"></textarea>
      <button class="btn dark cu-go">${A.esc(L('Start', 'စမယ်', 'Kipan'))}</button>
      <img class="cu-shot" alt="" hidden><div class="cu-steps"></div><div class="md cu-out"></div></div>`;
    const q = (s) => body.querySelector(s);
    q('.cu-go').onclick = async () => {
      const task = q('.cu-task').value.trim(); if (task.length < 4) return;
      q('.cu-go').disabled = true; q('.cu-steps').innerHTML = ''; q('.cu-out').innerHTML = '';
      try {
        const res = await A.api('/agent/computer', json('POST', { task, language: A.aiLang() }));
        if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.message || A.tx('failed')); }
        await readSSE(res, (ev, d) => {
          if (ev === 'step') { const s = document.createElement('div'); s.className = 'cu-step'; s.textContent = '• ' + d.t; q('.cu-steps').append(s); }
          else if (ev === 'shot') { const im = q('.cu-shot'); im.hidden = false; im.src = 'data:image/jpeg;base64,' + d.jpeg; }
          else if (ev === 'text') q('.cu-out').innerHTML = A.md(d.t);
          else if (ev === 'error') q('.cu-out').innerHTML = `<p class="err-box">${A.esc(d.message)}</p>`;
        });
      } catch (e) { q('.cu-out').innerHTML = `<p class="err-box">${A.esc(e.message)}</p>`; }
      q('.cu-go').disabled = false;
    };
  });
}

// ---------- Owner dashboard ----------
export function openAdmin() {
  openView(L('Dashboard', 'Dashboard', 'Dashboard'), (body) => {
    const draw = async () => {
      body.innerHTML = `<div class="page"><p class="muted">…</p></div>`;
      try {
        const [s, u, cl] = await Promise.all([call('/app/admin/stats'), call('/app/admin/usage'), call('/app/admin/claims?status=pending')]);
        const money = (o) => Object.entries(o.amount || {}).map(([c, v]) => `${v} ${c}`).join(' + ') || '0';
        body.innerHTML = `<div class="page adm">
          <div class="adm-grid">
            <div><b>${s.users.total}</b><small>${A.esc(L('users', 'အသုံးပြုသူ', 'mi'))} (+${s.users.today} ${A.esc(L('today', 'ယနေ့', 'tuni'))})</small></div>
            <div><b>${s.payers}</b><small>${A.esc(L('paid', 'ငွေပေးသူ', 'a pia'))}</small></div>
            <div><b>${money(s.revenue.month)}</b><small>${A.esc(L('sales, 30 days', 'ရောင်းရငွေ ရက် ၃၀', 'zuak ni 30'))}</small></div>
            <div><b>$${Number(u.ai?.usd ?? 0).toFixed(2)}</b><small>${A.esc(L('AI cost today', 'ယနေ့ AI ကုန်ကျ', 'tuni AI man'))}</small></div>
            <div><b>${u.requests}</b><small>${A.esc(L('requests', 'request', 'request'))} · ${u.errors} ${A.esc(L('errors', 'error', 'error'))}</small></div>
            <div><b>${u.activeLastHour}</b><small>${A.esc(L('active last hour', 'နောက်ဆုံး ၁ နာရီ', 'hun khat sung'))}</small></div>
          </div>
          <div class="pg-sec">${A.esc(L('Payments to approve (KBZPay, WavePay, AYA Pay)', 'အတည်ပြုရန် ငွေပေးချေမှုများ', 'Pia te'))}</div>
          <div class="adm-claims">${cl.claims.map((c) => `<div class="rc"><div><b>${A.esc(c.email)} · ${A.esc(c.name)}</b><small>${A.esc(c.wallet)} · ${A.esc(c.ref)} · ${Number(c.amount).toLocaleString()} ${A.esc(c.currency)} · ${new Date(c.at).toLocaleString()}</small></div><span><button class="pill-btn ok" data-id="${c.id}">✓</button><button class="pill-btn no" data-id="${c.id}">✕</button></span></div>`).join('') || `<p class="muted">${A.esc(L('None waiting.', 'မရှိပါ။', 'Om lo.'))}</p>`}</div>
          <div class="pg-sec">${A.esc(L('Features', 'Feature များ', 'Feature te'))}</div>
          <div class="adm-t">${u.features.map((f) => `<div class="rc"><div><b>${A.esc(f.name)}</b><small>${f.requests} · ${f.avgMs} ms</small></div><span>${f.errors ? `<b class="bad">${f.errors} err</b>` : ''}</span></div>`).join('')}</div>
          <div class="pg-sec">${A.esc(L('Recent errors', 'Error များ', 'Error te'))}</div>
          <div class="adm-t">${u.recentErrors.map((e) => `<div class="rc"><div><b>${A.esc(e.path)} · ${e.status}</b><small>${new Date(e.at).toLocaleTimeString()} ${A.esc(e.who)}</small></div></div>`).join('') || '<p class="muted">—</p>'}</div>
          <div class="pg-sec">${A.esc(L('Busiest accounts (last hour)', 'အသုံးအများဆုံး account များ', 'A zang mi tam'))}</div>
          <div class="adm-t">${u.busiest.map((b) => `<div class="rc"><div><b>${A.esc(b.email)}</b><small>${b.lastHour} req${u.abuse.some((x) => x.email === b.email) ? ' · ⚠️' : ''}</small></div><button class="pill-btn blk" data-e="${A.esc(b.email)}">${u.blocked.includes(b.email) ? 'Unblock' : 'Block'}</button></div>`).join('') || '<p class="muted">—</p>'}</div>
          <div class="pg-sec">${A.esc(L('App crashes (7 days)', 'App crash (ရက် ၇)', 'Crash'))}</div>
          <div class="adm-t">${(s.crashes?.top || []).map((c) => `<div class="rc"><div><b>${A.esc(c.signature)}</b><small>${A.esc(c.version)}</small></div><span>${c.count}</span></div>`).join('') || '<p class="muted">—</p>'}</div>
          <button class="btn glass adm-tg">Telegram webhook setup</button><button class="btn glass adm-vb">Viber webhook setup</button></div>`;
        body.querySelectorAll('.ok,.no').forEach((b) => { b.onclick = async () => { b.disabled = true; try { A.toast((await call(`/app/admin/claims/${b.dataset.id}`, json('POST', { approve: b.classList.contains('ok') }))).message); } catch (e) { A.toast(e.message); } draw(); }; });
        body.querySelectorAll('.blk').forEach((b) => { b.onclick = async () => { const on = b.textContent === 'Block'; if (on && !confirm('Block ' + b.dataset.e + '?')) return; try { await call('/app/admin/block', json('POST', { email: b.dataset.e, on })); } catch (e) { A.toast(e.message); } draw(); }; });
        body.querySelector('.adm-vb').onclick = async () => { try { A.toast('Webhook: ' + (await call('/telegram/viber/setup', json('POST'))).url); } catch (e) { A.toast(e.message); } };
        body.querySelector('.adm-tg').onclick = async () => { try { A.toast('Webhook: ' + (await call('/telegram/setup', json('POST'))).url); } catch (e) { A.toast(e.message); } };
      } catch (e) { body.innerHTML = `<div class="page"><p class="err-box">${A.esc(e.message)}</p></div>`; }
    };
    draw();
  });
}
