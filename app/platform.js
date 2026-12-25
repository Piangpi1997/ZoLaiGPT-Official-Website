// Zolai GPT web app — Gem Store, Team / Church workspaces (with group chat), Telegram and Viber,
// Bible Study AI, MCP servers, Computer use and the owner's dashboard. Same server routes as the Android app.
import { icon3 } from './icons3.js?v=133';
import { openView, readSSE } from './features.js?v=133';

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
const TSVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TKINDS = {
  church: { c1: '#b8860b', c2: '#e8b23a', label: () => L('Church', 'အသင်းတော်', 'Pawlpi'), icon: '<path d="M12 2v5M9.5 4.5h5M6 21V11l6-4 6 4v10M4 21h16M10 21v-4a2 2 0 0 1 4 0v4"/>', hint: () => L('Answers grounded in the Bible, sermons and church notes.', 'ကျမ်းစာ၊ တရားဟောချက်နဲ့ အသင်းတော် မှတ်စုများပေါ် အခြေခံ အဖြေများ။', 'Lai Siangtho le pawlpi note tawh dawnna.') },
  team: { c1: '#5b4bff', c2: '#9a7bff', label: () => L('Team', 'Team', 'Team'), icon: '<circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 5.5 2 5.5 5"/>', hint: () => L('Work together with shared notes and documents.', 'မျှဝေ မှတ်စုနဲ့ စာရွက်စာတမ်းတွေနဲ့ အတူ အလုပ်လုပ်ပါ။', 'Note le laigelh khawm tawh na sem khawm un.') },
  school: { c1: '#0e9f8e', c2: '#41c9b6', label: () => L('School', 'ကျောင်း', 'Sangtu'), icon: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.5V16c2.5 2 7.5 2 10 0v-4.5"/>', hint: () => L('Lessons, notes and step-by-step explanations for students.', 'ကျောင်းသားများအတွက် သင်ခန်းစာ၊ မှတ်စုနဲ့ အဆင့်ဆင့် ရှင်းပြချက်။', 'Sangnaupang te adingin sinna.') },
};
const tkind = (k) => TKINDS[k] || TKINDS.team;
const TTEMPL = {
  church: ['Answer in Tedim (Zomi) unless asked otherwise.', 'Base answers on the Bible and quote the verse reference.', 'Be warm and pastoral; suggest a short prayer when it fits.'],
  team: ['Keep answers short and practical, with clear next steps.', 'Use our shared documents first and say which one you used.', 'Write in a friendly, professional tone.'],
  school: ['Explain step by step, like a patient teacher.', 'End with two short practice questions.', 'Use simple words for students.'],
};
const AVC = ['#6c4dff', '#0e9f8e', '#e8743b', '#d6457a', '#2f7fe0', '#b8860b'];
const avc = (e) => { let h = 0; for (const ch of e) h = (h * 31 + ch.charCodeAt(0)) | 0; return AVC[Math.abs(h) % AVC.length]; };
const roleL = (r) => r === 'owner' ? L('Owner', 'ပိုင်ရှင်', 'Neitu') : r === 'admin' ? L('Admin', 'Admin', 'Admin') : L('Member', 'အဖွဲ့ဝင်', 'Member');

export function openTeams() {
  openView(L('Team & Church', 'Team နဲ့ Church', 'Team le Pawlpi'), (body) => {
    const draw = async () => {
      body.innerHTML = `<div class="page"><p class="muted">…</p></div>`;
      let teams = [];
      try { teams = (await call('/teams')).teams; } catch (e) { body.innerHTML = `<div class="page"><p class="err-box">${A.esc(e.message)}</p></div>`; return; }
      const act = activeTeam();
      body.innerHTML = `<div class="page teams2">
        <div class="tm-hero"><div class="tm-kinds">${Object.values(TKINDS).map((k) => `<span style="--c1:${k.c1};--c2:${k.c2}">${TSVG(k.icon)}</span>`).join('')}</div>
          <b>${A.esc(L('One shared AI for your group', 'အဖွဲ့အတွက် မျှဝေ AI တစ်ခု', 'Pawl adingin AI khat'))}</b>
          <p>${A.esc(L("Shared instructions and documents that every member's chat uses, a group chat with Zolai GPT, and credits you can share.", 'အဖွဲ့ဝင်တိုင်း chat က သုံးမယ့် ညွှန်ကြားချက်နဲ့ စာရွက်စာတမ်း၊ Zolai GPT ပါတဲ့ အဖွဲ့ chat နဲ့ မျှဝေနိုင်တဲ့ credits။', 'Thuhilhna, laigelh, kihoulimna le credits khawm.'))}</p>
          <div class="tm-hbtn"><button class="tm-new">${TSVG('<path d="M12 5v14M5 12h14"/>')} ${A.esc(L('New team', 'Team အသစ်', 'Team thak'))}</button><button class="tm-join ghost">${TSVG('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>')} ${A.esc(L('Join with a code', 'Code နဲ့ ဝင်', 'Code tawh lut'))}</button></div></div>
        <div class="tm-sub">${A.esc(L('Your groups', 'သင့်အဖွဲ့များ', 'Na pawl te'))}</div>
        <div class="tm-list"></div></div>`;
      const box = body.querySelector('.tm-list');
      if (!teams.length) box.innerHTML = `<p class="muted">${A.esc(L('You are not in a team yet. Make one for your church, school or team, or join with a 6-digit code.', 'Team မရှိသေးပါ။ အသင်းတော်၊ ကျောင်း ဒါမှမဟုတ် team အတွက် တစ်ခု လုပ်ပါ၊ ဒါမှမဟုတ် code ၆ လုံးနဲ့ ဝင်ပါ။', 'Team om nai lo. Bawl in ahih kei leh code tawh lut in.'))}</p>`;
      for (const t of teams) {
        const k = tkind(t.kind), on = act === t.id;
        const r = document.createElement('div'); r.className = 'tm-card' + (on ? ' on' : ''); r.style.cssText = `--c1:${k.c1};--c2:${k.c2}`;
        const mem = (t.members || []).slice(0, 4).map((m) => `<i style="background:${avc(m.email)}">${A.esc(m.email[0]?.toUpperCase() || '?')}</i>`).join('') + (t.count > 4 ? `<i class="more">+${t.count - 4}</i>` : '');
        r.innerHTML = `<div class="tm-row"><span class="tm-av">${A.esc((t.name[0] || '?').toUpperCase())}</span><div class="tm-tx"><b>${A.esc(t.name)}</b><small>${TSVG(k.icon)} ${A.esc(k.label())} · ${A.esc(roleL(t.role))}</small></div>
          <button class="tm-use">${on ? '✓ ' + A.esc(L('In use', 'သုံးနေ', 'Zang lai')) : A.esc(L('Use in chat', 'Chat မှာ သုံး', 'Chat ah zang'))}</button></div>
          <div class="tm-foot"><span class="tm-mem">${mem}</span><small>${t.count} ${A.esc(L('members', 'ဦး', 'mi'))}</small><span class="tm-open">${A.esc(L('Open', 'ဖွင့်', 'Hong'))} ›</span></div>`;
        r.querySelector('.tm-use').onclick = (e) => { e.stopPropagation(); put('zgapp-team', on ? null : t.id); A.toast(on ? L('Chat is personal again.', 'Chat ကို ကိုယ်ပိုင် ပြန်ထားပြီး။', 'Chat na mah a hi kik.') : L(`Chat now uses ${t.name}.`, `Chat က ${t.name} ကို သုံးနေပါပြီ။`, `Chat in ${t.name} a zang hi.`)); draw(); };
        r.onclick = () => openTeam(t, draw);
        box.append(r);
      }
      body.querySelector('.tm-new').onclick = () => newTeamSheet(draw);
      body.querySelector('.tm-join').onclick = () => joinSheet(draw);
    };
    draw();
  });
}

function newTeamSheet(after) {
  const w = document.createElement('div'); w.className = 'tm-sheet2';
  let kind = 'church';
  const draw = () => {
    w.innerHTML = `<h3>${A.esc(L('New team', 'Team အသစ်', 'Team thak'))}</h3><p class="muted">${A.esc(L('What kind of group is it?', 'ဘယ်လို အဖွဲ့လဲ?', 'Pawl bang ahi hiam?'))}</p>
      <div class="tm-kpick">${Object.entries(TKINDS).map(([id, k]) => `<button data-k="${id}" class="${id === kind ? 'on' : ''}" style="--c1:${k.c1};--c2:${k.c2}">${TSVG(k.icon)}<span>${A.esc(k.label())}</span></button>`).join('')}</div>
      <p class="muted small">${A.esc(tkind(kind).hint())}</p>
      <input class="tm-name" maxlength="60" placeholder="${A.esc(L('Name, e.g. Tedim Baptist Church', 'နာမည် ဥပမာ Tedim Baptist Church', 'Min, e.g. Tedim Baptist Pawlpi'))}">
      <button class="tm-big" style="--c1:${tkind(kind).c1};--c2:${tkind(kind).c2}">${A.esc(L('Create', 'ဖန်တီး', 'Bawl'))}</button>`;
    const name = w.querySelector('.tm-name');
    w.querySelectorAll('.tm-kpick button').forEach((b) => { b.onclick = () => { const v = name.value; kind = b.dataset.k; draw(); w.querySelector('.tm-name').value = v; }; });
    w.querySelector('.tm-big').onclick = async () => {
      const n = w.querySelector('.tm-name').value.trim(); if (!n) return;
      try { await call('/teams', json('POST', { name: n, kind })); A.closeSheet(); after(); } catch (e) { A.toast(e.message); }
    };
  };
  draw(); A.openSheet(w);
  setTimeout(() => w.querySelector('.tm-name')?.focus(), 300);
}

function joinSheet(after) {
  const w = document.createElement('div'); w.className = 'tm-sheet2 center';
  w.innerHTML = `<h3>${A.esc(L('Join with a code', 'Code နဲ့ ဝင်', 'Code tawh lut'))}</h3><p class="muted">${A.esc(L('Ask the owner for the 6-digit invite code.', 'ပိုင်ရှင်ဆီက code ၆ လုံး တောင်းပါ။', 'Neitu kiangah code (6) ngen in.'))}</p>
    <label class="tm-otp"><input inputmode="numeric" autocomplete="one-time-code" maxlength="6">${'<span></span>'.repeat(6)}</label>
    <button class="tm-paste">${A.esc(L('Paste', 'Paste', 'Paste'))}</button>
    <button class="tm-big" style="--c1:#5b4bff;--c2:#9a7bff" disabled>${A.esc(L('Join', 'ဝင်မယ်', 'Lut'))}</button>`;
  const inp = w.querySelector('.tm-otp input'), boxes = [...w.querySelectorAll('.tm-otp span')], go = w.querySelector('.tm-big');
  const join = async () => { try { await call('/teams/join', json('POST', { code: inp.value })); A.closeSheet(); A.toast('✓'); after(); } catch (e) { A.toast(e.message); } };
  const show = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); boxes.forEach((b, i) => { b.textContent = inp.value[i] || ''; b.classList.toggle('now', i === inp.value.length); }); go.disabled = inp.value.length !== 6; if (inp.value.length === 6) join(); };
  inp.oninput = show; show();
  w.querySelector('.tm-paste').onclick = async () => { try { inp.value = (await navigator.clipboard.readText()) || ''; show(); } catch {} };
  go.onclick = join;
  A.openSheet(w);
  setTimeout(() => inp.focus(), 300);
}

function openTeam(t, after) {
  const w = document.createElement('div'); w.className = 'tm-sheet2 tm-one';
  const edit = t.role === 'owner' || t.role === 'admin', owner = t.role === 'owner';
  const k = tkind(t.kind); w.style.cssText = `--c1:${k.c1};--c2:${k.c2}`;
  const me = (A.user()?.email || '').toLowerCase();
  const draw = async () => {
    let docs = [];
    try { docs = (await call(`/teams/${t.id}/knowledge`)).docs; } catch {}
    const on = activeTeam() === t.id;
    w.innerHTML = `<div class="tm-oh"><span class="tm-ic">${TSVG(k.icon)}</span><div><b>${A.esc(t.name)}</b><small>${A.esc(k.label())} · ${t.count} ${A.esc(L('members', 'ဦး', 'mi'))} · ${A.esc(roleL(t.role))}</small></div></div>
      <div class="tm-acts"><button class="a-chat"><i>${TSVG('<path d="M4 5h16v11H9l-5 4z"/>')}</i>${A.esc(L('Group chat', 'အဖွဲ့ chat', 'Kihoulimna'))}</button>
        <button class="a-use"><i>${TSVG(on ? '<path d="M6 6l12 12M18 6L6 18"/>' : '<path d="M5 12l5 5L20 7"/>')}</i>${A.esc(on ? L('Stop using', 'မသုံးတော့', 'Zang nawn lo') : L('Use in chat', 'Chat မှာ သုံး', 'Chat ah zang'))}</button>
        ${owner ? `<button class="a-give"><i>${TSVG('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9 10.5c0-1 1.3-1.8 3-1.8s3 .8 3 1.8-1.3 1.5-3 1.5-3 .7-3 1.7 1.3 1.8 3 1.8 3-.8 3-1.8"/>')}</i>${A.esc(L('Share credits', 'Credits မျှ', 'Credits pia'))}</button>` : ''}</div>
      ${edit ? `<div class="pg-sec">${A.esc(L('Invite people', 'လူဖိတ်မယ်', 'Mi sap'))}</div>${t.code ? `<div class="tm-code"><b>${A.esc(t.code.slice(0, 3))}  ${A.esc(t.code.slice(3))}</b><small>${A.esc(L('Anyone with this code can join.', 'ဒီ code ရှိသူတိုင်း ဝင်နိုင်ပါတယ်။', 'Code nei peuh in a lut thei hi.'))}</small>
        <div><button class="c-copy">${A.esc(L('Copy', 'Copy', 'Copy'))}</button><button class="c-share">${A.esc(L('Share', 'မျှဝေ', 'Share'))}</button><button class="c-new">${A.esc(L('New code', 'Code အသစ်', 'Code thak'))}</button></div></div>` : `<button class="tm-big c-new">${A.esc(L('Make an invite code', 'ဖိတ်ခေါ် code လုပ်', 'Sapna code bawl'))}</button>`}` : ''}
      <div class="pg-sec">${A.esc(L('Shared instructions', 'မျှဝေ ညွှန်ကြားချက်', 'Thuhilhna'))}</div>
      <p class="muted small">${A.esc(L("Every member's chat follows these while the group is in use.", 'အဖွဲ့ကို သုံးနေချိန် အဖွဲ့ဝင်တိုင်းရဲ့ chat က ဒါတွေကို လိုက်နာပါမယ်။', 'Member khempeuh chat in hih a zui ding hi.'))}</p>
      <textarea class="tm-ins" rows="4" ${edit ? '' : 'readonly'} placeholder="${A.esc(edit ? L('e.g. Answer in Tedim. Quote Bible verses.', 'ဥပမာ Tedim လို ဖြေပါ။', 'e.g. Tedim in dawng in.') : L('No shared instructions yet.', 'ညွှန်ကြားချက် မရှိသေးပါ။', 'Thuhilhna om nai lo.'))}">${A.esc(t.instructions || '')}</textarea>
      ${edit ? `<div class="tm-tpl">${(TTEMPL[t.kind] || TTEMPL.team).map((x) => `<button data-t="${A.esc(x)}">+ ${A.esc(x)}</button>`).join('')}</div><button class="tm-big tm-save" hidden>${A.esc(L('Save', 'သိမ်း', 'Khol'))}</button>` : ''}
      <div class="pg-sec">${A.esc(L('Shared documents', 'မျှဝေ စာရွက်စာတမ်း', 'Laigelh khawm'))}</div>
      <div class="tm-docs">${docs.map((d) => `<div class="tm-doc"><i>${TSVG('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>')}</i><div><b>${A.esc(d.name)}</b><small>${d.passages} ${A.esc(L('passages', 'အပိုင်း', 'tawh'))} · ${(d.chars || 0).toLocaleString()} ${A.esc(L('characters', 'စာလုံး', 'laimal'))}</small></div>${edit ? `<button class="deldoc" data-id="${d.id}" aria-label="Delete">${TSVG('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')}</button>` : ''}</div>`).join('') || `<p class="muted small">${A.esc(L('No documents yet. Add sermons, notes, lessons or policies: Zolai GPT reads them when members ask.', 'စာရွက်စာတမ်း မရှိသေးပါ။ တရားဟောချက်၊ မှတ်စု၊ သင်ခန်းစာ ထည့်ပါ — အဖွဲ့ဝင်တွေ မေးရင် Zolai GPT က ဖတ်ပါမယ်။', 'Laigelh om nai lo.'))}</p>`}</div>
      ${edit ? `<label class="tm-up">${TSVG('<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>')} ${A.esc(L('Add a document', 'စာရွက်စာတမ်း ထည့်', 'Laigelh koih'))} (TXT, MD, CSV, JSON, HTML)<input type="file" accept=".txt,.md,.csv,.json,.html" hidden class="tm-file"></label>` : ''}
      <div class="pg-sec">${A.esc(L('Members', 'အဖွဲ့ဝင်များ', 'Member te'))} · ${t.count}</div>
      <div class="tm-mems">${t.members.map((m) => `<div class="tm-m"><i style="background:${avc(m.email)}">${A.esc(m.email[0]?.toUpperCase() || '?')}</i><div><b>${A.esc(m.email)}${m.email.toLowerCase() === me ? ' (' + A.esc(L('you', 'ကိုယ်', 'nang')) + ')' : ''}</b><small class="${m.role}">${A.esc(roleL(m.role))}</small></div>
        ${owner && m.role !== 'owner' ? `<button class="mk" data-e="${A.esc(m.email)}" data-r="${m.role === 'admin' ? 'member' : 'admin'}">${A.esc(m.role === 'admin' ? L('Make member', 'Member ပြန်လုပ်', 'Member') : L('Make admin', 'Admin လုပ်', 'Admin'))}</button>` : ''}
        ${edit && m.role !== 'owner' && m.email.toLowerCase() !== me ? `<button class="rm" data-e="${A.esc(m.email)}" aria-label="Remove">${TSVG('<path d="M6 6l12 12M18 6L6 18"/>')}</button>` : ''}</div>`).join('')}</div>
      <button class="tm-end">${A.esc(owner ? L('Delete team', 'Team ဖျက်', 'Team phiat') : L('Leave team', 'Team မှ ထွက်', 'Team pan pai'))}</button>`;
    const q = (s) => w.querySelector(s);
    q('.a-chat').onclick = () => { A.closeSheet(); openTeamChat(t); };
    q('.a-use').onclick = () => { put('zgapp-team', on ? null : t.id); after(); draw(); };
    q('.a-give') && (q('.a-give').onclick = () => giveSheet(t));
    const ins = q('.tm-ins'), saveB = q('.tm-save');
    if (saveB) {
      ins.oninput = () => { saveB.hidden = ins.value === (t.instructions || ''); };
      w.querySelectorAll('.tm-tpl button').forEach((b) => { b.onclick = () => { if (!ins.value.includes(b.dataset.t)) ins.value = (ins.value.trim() + '\n' + b.dataset.t).trim(); ins.oninput(); }; });
      saveB.onclick = async () => { try { t = (await call(`/teams/${t.id}`, json('PUT', { instructions: ins.value }))).team; A.toast('✓'); saveB.hidden = true; } catch (e) { A.toast(e.message); } };
    }
    const newCode = async () => { try { const j = await call(`/teams/${t.id}/invite`, json('POST')); t = { ...j.team, code: j.code || j.team.code }; draw(); } catch (e) { A.toast(e.message); } };
    w.querySelectorAll('.c-new').forEach((b) => { b.onclick = newCode; });
    q('.c-copy') && (q('.c-copy').onclick = async () => { try { await navigator.clipboard.writeText(t.code); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } catch {} });
    q('.c-share') && (q('.c-share').onclick = async () => { const text = `Join "${t.name}" on Zolai GPT: Team & Church → Join with a code → ${t.code}`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } } catch {} });
    q('.tm-file') && (q('.tm-file').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 2_000_000) { A.toast(L('That file is too big.', 'ဖိုင်ကြီးလွန်းပါတယ်။', 'File a lian lua.')); return; }
      A.toast(L('Adding…', 'ထည့်နေ…', 'Koih lai…'));
      try { await call(`/teams/${t.id}/knowledge`, json('POST', { name: f.name, text: await f.text() })); draw(); } catch (err) { A.toast(err.message); }
    });
    w.querySelectorAll('.deldoc').forEach((b) => { b.onclick = async () => { await A.api(`/teams/${t.id}/knowledge/${b.dataset.id}`, { method: 'DELETE' }).catch(() => {}); draw(); }; });
    w.querySelectorAll('.mk').forEach((b) => { b.onclick = async () => { try { t = (await call(`/teams/${t.id}/role`, json('POST', { email: b.dataset.e, role: b.dataset.r }))).team; draw(); } catch (e) { A.toast(e.message); } }; });
    w.querySelectorAll('.rm').forEach((b) => { b.onclick = async () => { if (!confirm(L('Remove this member?', 'ဒီအဖွဲ့ဝင်ကို ဖယ်မလား?', 'Phiat ding maw?'))) return; await A.api(`/teams/${t.id}/members/${encodeURIComponent(b.dataset.e)}`, { method: 'DELETE' }).catch(() => {}); t.members = t.members.filter((m) => m.email !== b.dataset.e); t.count = t.members.length; draw(); }; });
    q('.tm-end').onclick = async () => {
      if (!confirm(owner ? L('Delete this team for everyone?', 'Team ကို အားလုံးအတွက် ဖျက်မလား?', 'Team phiat ding maw?') : L('Leave this team?', 'ဒီ team က ထွက်မလား?', 'Team pan pai ding maw?'))) return;
      await A.api(owner ? `/teams/${t.id}` : `/teams/${t.id}/members/${encodeURIComponent(me)}`, { method: 'DELETE' }).catch(() => {});
      if (activeTeam() === t.id) put('zgapp-team', null); A.closeSheet(); after();
    };
  };
  draw(); A.openSheet(w, 'tall');
}

function giveSheet(t) {
  const w = document.createElement('div'); w.className = 'tm-sheet2';
  const k = tkind(t.kind); w.style.cssText = `--c1:${k.c1};--c2:${k.c2}`;
  w.innerHTML = `<h3>${A.esc(L('Share credits', 'Credits မျှ', 'Credits pia'))}</h3><p class="muted small">${A.esc(L('Credits leave your account and arrive as top-up credits for the member.', 'Credits က သင့်အကောင့်ကနေ အဖွဲ့ဝင်ဆီ ရောက်သွားပါမယ်။', 'Na credits member kiangah a tung ding hi.'))}</p>
    <div class="tm-chips">${t.members.filter((m) => m.role !== 'owner').map((m) => `<button data-e="${A.esc(m.email)}">${A.esc(m.email)}</button>`).join('')}</div>
    <input class="g-mail" type="email" placeholder="Email">
    <div class="tm-chips amt">${[100, 500, 1000].map((v) => `<button data-v="${v}" class="${v === 500 ? 'on' : ''}">${v}</button>`).join('')}</div>
    <input class="g-amt" inputmode="numeric" value="500">
    <button class="tm-big">${A.esc(L('Give', 'ပေးမယ်', 'Pia'))}</button>`;
  const mail = w.querySelector('.g-mail'), amt = w.querySelector('.g-amt');
  w.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => { mail.value = b.dataset.e; w.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('on', x === b)); }; });
  w.querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => { amt.value = b.dataset.v; w.querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x === b)); }; });
  w.querySelector('.tm-big').onclick = async () => { try { await call(`/teams/${t.id}/give`, json('POST', { email: mail.value.trim(), credits: Number(amt.value) || 0 })); A.toast('✓'); A.closeSheet(); } catch (e) { A.toast(e.message); } };
  A.openSheet(w);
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
      <button class="btn glass tchat-ask" title="Ask Zolai GPT">${icon3('✨')}</button><button class="btn dark tchat-send">${A.esc(L('Send', 'ပို့', 'Khak'))}</button></div></div>`;
    const list = body.querySelector('.tchat-list'), input = body.querySelector('.tchat-in');
    let last = 0, busy = false, alive = true;
    const draw = (msgs, replace) => {
      if (replace) list.innerHTML = '';
      for (const m of msgs) {
        const d = document.createElement('div'); d.className = 'tchat-msg' + (m.mine ? ' mine' : '') + (m.ai ? ' ai' : '');
        d.innerHTML = `<small>${A.esc(m.ai ? 'Zolai GPT' : m.name || m.by)}${m.ai ? ' ' + icon3('✨') : ''} · ${new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small><div class="md"></div>`;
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
    const IDEAS = [
      ['✈️', L('Cheapest flight Yangon → Kuala Lumpur next Friday on Google Flights', 'နောက်သောကြာ ရန်ကုန် → KL အပေါ့ဆုံး လေယာဉ်လက်မှတ် Google Flights မှာ ရှာ', 'Yangon → KL vanleng man neem pen zong in')],
      ['💱', L('Today\'s USD to MMK exchange rate from two websites', 'ဒီနေ့ USD → MMK ငွေလဲနှုန်း website နှစ်ခုကနေ', 'Tuni USD → MMK man')],
      ['📰', L('Top 5 Myanmar news headlines right now with links', 'အခု မြန်မာ သတင်းခေါင်းစဉ် ၅ ခု link နဲ့', 'Myanmar thuthak 5')],
      ['🌦️', L('Weather in Kalay for the next 3 days', 'ကလေးမြို့ ရာသီဥတု ၃ ရက်', 'Kalay khuahun ni 3')],
      ['🛒', L('Compare the price of iPhone 16 in Malaysia on 3 shops', 'Malaysia ဆိုင် ၃ ခုမှာ iPhone 16 ဈေးနှုန်း နှိုင်းယှဉ်', 'iPhone 16 man teh in')],
    ];
    const recent = get('zgapp-cu-recent', []);
    body.innerHTML = `<div class="page cu2">
      <div class="cu-hero"><div class="cu-win"><div class="cu-bar"><i></i><i></i><i></i><span class="cu-url">${A.esc(L('A real browser, run by AI', 'AI က ထိန်းတဲ့ browser အစစ်', 'AI in a zang browser'))}</span><em class="cu-live" hidden>LIVE</em></div>
        <div class="cu-screen"><img class="cu-shot" alt="" hidden><div class="cu-idle">${TSVG('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>')}<small>${A.esc(L('Zolai GPT opens websites, clicks, scrolls and reads for you, and shows each step here.', 'Zolai GPT က website တွေကို ဖွင့်၊ နှိပ်၊ ဖတ်ပေးပြီး အဆင့်တိုင်းကို ဒီမှာ ပြပါမယ်။', 'Zolai GPT in website a hong, a nek, a sim ding hi.'))}</small></div></div></div>
        <div class="cu-safe">${TSVG('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>')} ${A.esc(L('Safe: it never signs in, pays or sends anything.', 'လုံခြုံ: login၊ ငွေပေးချေ၊ ပို့ခြင်း ဘယ်တော့မှ မလုပ်ပါ။', 'Lungmuang: login, sum piak, khak kei hi.'))}</div></div>
      <div class="cu-box"><textarea class="cu-task" rows="2" placeholder="${A.esc(L('What should I do on the web?', 'Web ပေါ်မှာ ဘာလုပ်ပေးရမလဲ?', 'Web ah bang ka bawl ding hiam?'))}"></textarea>
        <div class="cu-tools"><button class="cu-mic" aria-label="Speak">${TSVG('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>')}</button><span></span><button class="cu-go">${TSVG('<path d="M5 12h14M13 6l6 6-6 6"/>')} ${A.esc(L('Start', 'စမယ်', 'Kipan'))}</button></div></div>
      <div class="cu-ideas">${IDEAS.map(([e, t]) => `<button data-t="${A.esc(t)}">${icon3(e)}<span>${A.esc(t)}</span></button>`).join('')}</div>
      <div class="cu-run" hidden><div class="cu-head"><b>${A.esc(L('Steps', 'အဆင့်များ', 'Kalsuan te'))}</b><button class="cu-stop">${A.esc(L('Stop', 'ရပ်', 'Khawl'))}</button></div><ol class="cu-steps"></ol></div>
      <div class="cu-result" hidden><div class="md cu-out"></div><div class="cu-acts"><button class="r-copy">${A.esc(L('Copy', 'Copy', 'Copy'))}</button><button class="r-share">${A.esc(L('Share', 'မျှဝေ', 'Share'))}</button><button class="r-chat">${A.esc(L('Continue in chat', 'Chat မှာ ဆက်', 'Chat ah zom'))}</button></div></div>
      ${recent.length ? `<div class="tm-sub">${A.esc(L('Recent', 'မကြာသေးခင်က', 'Tu-in'))}</div><div class="cu-recent">${recent.map((t) => `<button data-t="${A.esc(t)}">${TSVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>')}<span>${A.esc(t)}</span></button>`).join('')}</div>` : ''}
    </div>`;
    const q = (s) => body.querySelector(s);
    const task = q('.cu-task');
    body.querySelectorAll('.cu-ideas button, .cu-recent button').forEach((b) => { b.onclick = () => { task.value = b.dataset.t; task.focus(); }; });
    // Speak the task (the browser's own speech recognition, where it has one).
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const micB = q('.cu-mic');
    if (!SR) micB.hidden = true;
    else micB.onclick = () => {
      const r = new SR(); r.lang = { my: 'my-MM', en: 'en-US' }[A.lang()] || 'en-US'; r.interimResults = true;
      micB.classList.add('on'); const base = task.value ? task.value + ' ' : '';
      r.onresult = (e) => { task.value = base + [...e.results].map((x) => x[0].transcript).join(''); };
      r.onend = () => micB.classList.remove('on'); r.onerror = () => micB.classList.remove('on');
      r.start();
    };
    let ctrl = null, answer = '';
    const stepTitle = (t) => { const li = document.createElement('li'); li.className = 'now'; li.textContent = t; const ol = q('.cu-steps'); ol.querySelectorAll('li.now').forEach((x) => x.className = 'done'); ol.append(li); li.scrollIntoView({ block: 'nearest' }); };
    const finish = () => { q('.cu-steps').querySelectorAll('li.now').forEach((x) => x.className = 'done'); q('.cu-live').hidden = true; q('.cu-stop').hidden = true; q('.cu-go').disabled = false; ctrl = null; };
    q('.cu-stop').onclick = () => ctrl?.abort();
    q('.cu-go').onclick = async () => {
      const t = task.value.trim(); if (t.length < 4 || ctrl) return;
      put('zgapp-cu-recent', [t, ...recent.filter((x) => x !== t)].slice(0, 5));
      q('.cu-go').disabled = true; q('.cu-run').hidden = false; q('.cu-stop').hidden = false; q('.cu-steps').innerHTML = ''; q('.cu-result').hidden = true; answer = '';
      q('.cu-live').hidden = false; q('.cu-url').textContent = t.slice(0, 60);
      stepTitle(L('Opening the browser…', 'Browser ဖွင့်နေ…', 'Browser hong lai…'));
      ctrl = new AbortController();
      try {
        const res = await A.api('/agent/computer', { ...json('POST', { task: t, language: A.aiLang() }), signal: ctrl.signal });
        if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.message || A.tx('failed')); }
        await readSSE(res, (ev, d) => {
          if (ev === 'step') stepTitle(d.t);
          else if (ev === 'shot') { const im = q('.cu-shot'); im.hidden = false; q('.cu-idle').hidden = true; im.src = 'data:image/jpeg;base64,' + d.jpeg; }
          else if (ev === 'text') { answer = d.t; q('.cu-result').hidden = false; q('.cu-out').innerHTML = A.md(d.t); }
          else if (ev === 'error') { q('.cu-result').hidden = false; q('.cu-out').innerHTML = `<p class="err-box">${A.esc(d.message)}</p>`; }
        });
      } catch (e) { if (e.name !== 'AbortError') { q('.cu-result').hidden = false; q('.cu-out').innerHTML = `<p class="err-box">${A.esc(e.message)}</p>`; } else stepTitle(L('Stopped.', 'ရပ်လိုက်ပြီ။', 'Khawl zo.')); }
      finish();
    };
    q('.cu-shot').onclick = (e) => window.open(e.target.src, '_blank');
    q('.r-copy').onclick = async () => { try { await navigator.clipboard.writeText(answer); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } catch {} };
    q('.r-share').onclick = async () => { try { if (navigator.share) await navigator.share({ text: answer }); else { await navigator.clipboard.writeText(answer); A.toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi')); } } catch {} };
    q('.r-chat').onclick = () => { const t = task.value.trim(); A.closeView(); A.ask?.(`${t}\n\n${answer}`); };
    return () => ctrl?.abort();
  });
}

// ---------- Owner dashboard ----------
export function openAdmin() {
  openView(L('Dashboard', 'Dashboard', 'Dashboard'), (body) => {
    const draw = async () => {
      body.innerHTML = `<div class="page"><p class="muted">…</p></div>`;
      try {
        const [s, u, cl, lq, pc] = await Promise.all([call('/app/admin/stats'), call('/app/admin/usage'), call('/app/admin/claims?status=pending'), call('/app/admin/learning').catch(() => null), call('/app/admin/plan-cost').catch(() => null)]);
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
          <div class="pg-sec">${A.esc(L('Speed: time to first word (goal p50 under 0.7 s)', 'အမြန်နှုန်း: ပထမစာလုံး ရောက်ချိန် (ပန်းတိုင် p50 < 0.7s)', 'Manlakna'))}</div>
          <div class="adm-t">${(u.speed || []).map((x) => `<div class="rc"><div><b>${A.esc(x.model)}</b><small>${x.answers} ${A.esc(L('answers', 'အဖြေ', 'dawnna'))} · ${A.esc(L('full answer', 'အဖြေ အပြည့်', 'a bup'))} p50 ${(x.totalP50 / 1000).toFixed(1)}s</small></div><span class="spd ${!x.firstP50 ? '' : x.firstP50 <= 700 ? 'good' : x.firstP50 <= 1500 ? 'mid' : 'bad'}">${x.firstP50 ? (x.firstP50 / 1000).toFixed(2) + 's' : '—'}<small> p95 ${x.firstP95 ? (x.firstP95 / 1000).toFixed(1) + 's' : '—'}</small></span></div>`).join('') || `<p class="muted">${A.esc(L('No answers since this server started.', 'Server စပြီးကတည်းက အဖြေ မရှိသေးပါ။', 'Dawnna om nai lo.'))}</p>`}</div>
          ${u.cache ? `<div class="pg-sec">${A.esc(L('Answer cache', 'Answer cache', 'Answer cache'))}</div><div class="adm-t"><div class="rc"><div><b>${u.cache.exact + u.cache.similar}</b><small>${A.esc(L('answers with no AI cost', 'AI မကုန်ဘဲ ဖြေတာ', 'AI zang lo dawnna'))}: ${u.cache.exact} exact · ${u.cache.similar} same meaning (${u.cache.lookups} checked)</small></div></div></div>` : ''}
          ${pc?.plans?.length ? `<div class="pg-sec">${A.esc(L('AI cost per plan this month (goal: under 40% of the price)', 'ဒီလ plan အလိုက် AI ကုန်ကျ (ပန်းတိုင်: ဈေးရဲ့ 40% အောက်)', 'Kha sung plan in AI man'))}</div>
          <div class="adm-t">${pc.plans.map((x) => `<div class="rc"><div><b>${A.esc(x.plan)}</b><small>$${x.usd.toFixed(2)} · ${x.users} ${A.esc(L('users', 'ဦး', 'mi'))} · $${x.perUser.toFixed(2)} ${A.esc(L('each', 'တစ်ဦးလျှင်', 'khat ciat'))} · ${A.esc(L('top', 'အများဆုံး', 'a tam pen'))} $${x.top.toFixed(2)}</small></div>${x.share != null ? `<span class="${x.share > (pc.target || 0.4) ? 'bad' : ''}"><b>${Math.round(x.share * 100)}%</b></span>` : ''}</div>`).join('')}
          ${pc.lane ? `<div class="rc"><div><b>${A.esc(L('Priority lane', 'Priority lane', 'Priority lane'))}</b><small>${pc.lane.inflight} ${A.esc(L('running now', 'run နေ', 'sem lai'))} · ${A.esc(L('busy at', 'busy သတ်မှတ်', 'busy'))} ${pc.lane.busyAt} · ${pc.lane.waiting} ${A.esc(L('waiting', 'စောင့်နေ', 'ngak lai'))}</small></div></div>` : ''}</div>` : ''}
          ${lq ? `<div class="pg-sec">${A.esc(L('Learning: review queue', 'Learning: စစ်ဆေးရန်', 'Learning: enkhiat ding'))} (${lq.pending})</div>
          <div class="adm-grid lq-grid"><div><b>${lq.approved}</b><small>${A.esc(L('approved items', 'အတည်ပြုပြီး', 'pom zo'))}</small></div><div><b>${lq.approvedThisWeek}</b><small>${A.esc(L('this week', 'ဒီအပတ်', 'hih kal'))}</small></div><div><b>${Object.entries(lq.byKind || {}).map(([k, n]) => `${n} ${k}`).join(' · ') || '—'}</b><small>${A.esc(L('by kind', 'အမျိုးအစား', 'kind'))}</small></div></div>
          <div class="lq-list">${(lq.items || []).map((x) => `<div class="lq-item" data-id="${A.esc(x.id)}"><div class="lq-top"><b>${A.esc(x.kind)}</b><small>${A.esc(x.language || '')} · ${new Date(x.at).toLocaleDateString()}</small></div>${x.question ? `<div class="lq-q">Q: ${A.esc(x.question.slice(0, 300))}</div>` : ''}<div class="lq-old">${A.esc(x.answer.slice(0, 400))}</div><textarea class="lq-fix" rows="3">${A.esc(x.after || '')}</textarea><div class="lq-a"><button class="btn lq-no">${A.esc(L('Reject', 'ပယ်', 'Nial'))}</button><button class="btn dark lq-ok">${A.esc(L('Approve', 'အတည်ပြု', 'Pom'))}</button></div></div>`).join('') || `<p class="muted">${A.esc(L('Nothing to review.', 'စစ်စရာ မရှိပါ။', 'Enkhiat ding om lo.'))}</p>`}</div>` : ''}
          <div class="pg-sec">${A.esc(L('Features', 'Feature များ', 'Feature te'))}</div>
          <div class="adm-t">${u.features.map((f) => `<div class="rc"><div><b>${A.esc(f.name)}</b><small>${f.requests} · ${f.avgMs} ms</small></div><span>${f.errors ? `<b class="bad">${f.errors} err</b>` : ''}</span></div>`).join('')}</div>
          <div class="pg-sec">${A.esc(L('Recent errors', 'Error များ', 'Error te'))}</div>
          <div class="adm-t">${u.recentErrors.map((e) => `<div class="rc"><div><b>${A.esc(e.path)} · ${e.status}</b><small>${new Date(e.at).toLocaleTimeString()} ${A.esc(e.who)}</small></div></div>`).join('') || '<p class="muted">—</p>'}</div>
          <div class="pg-sec">${A.esc(L('Busiest accounts (last hour)', 'အသုံးအများဆုံး account များ', 'A zang mi tam'))}</div>
          <div class="adm-t">${u.busiest.map((b) => `<div class="rc"><div><b>${A.esc(b.email)}</b><small>${b.lastHour} req${u.abuse.some((x) => x.email === b.email) ? ' · ' + icon3('⚠') : ''}</small></div><button class="pill-btn blk" data-e="${A.esc(b.email)}">${u.blocked.includes(b.email) ? 'Unblock' : 'Block'}</button></div>`).join('') || '<p class="muted">—</p>'}</div>
          <div class="pg-sec">${A.esc(L('App crashes (7 days)', 'App crash (ရက် ၇)', 'Crash'))}</div>
          <div class="adm-t">${(s.crashes?.top || []).map((c) => `<div class="rc"><div><b>${A.esc(c.signature)}</b><small>${A.esc(c.version)}</small></div><span>${c.count}</span></div>`).join('') || '<p class="muted">—</p>'}</div>
          <button class="btn glass adm-tg">Telegram webhook setup</button><button class="btn glass adm-vb">Viber webhook setup</button></div>`;
        body.querySelectorAll('.lq-ok,.lq-no').forEach((b) => { b.onclick = async () => { const it = b.closest('.lq-item'); b.disabled = true; try { await call('/app/admin/learning', json('POST', { id: it.dataset.id, action: b.classList.contains('lq-ok') ? 'approve' : 'reject', fix: it.querySelector('.lq-fix').value })); it.remove(); } catch (e) { A.toast(e.message); b.disabled = false; } }; });
        body.querySelectorAll('.ok,.no').forEach((b) => { b.onclick = async () => { b.disabled = true; try { A.toast((await call(`/app/admin/claims/${b.dataset.id}`, json('POST', { approve: b.classList.contains('ok') }))).message); } catch (e) { A.toast(e.message); } draw(); }; });
        body.querySelectorAll('.blk').forEach((b) => { b.onclick = async () => { const on = b.textContent === 'Block'; if (on && !confirm('Block ' + b.dataset.e + '?')) return; try { await call('/app/admin/block', json('POST', { email: b.dataset.e, on })); } catch (e) { A.toast(e.message); } draw(); }; });
        body.querySelector('.adm-vb').onclick = async () => { try { A.toast('Webhook: ' + (await call('/telegram/viber/setup', json('POST'))).url); } catch (e) { A.toast(e.message); } };
        body.querySelector('.adm-tg').onclick = async () => { try { A.toast('Webhook: ' + (await call('/telegram/setup', json('POST'))).url); } catch (e) { A.toast(e.message); } };
      } catch (e) { body.innerHTML = `<div class="page"><p class="err-box">${A.esc(e.message)}</p></div>`; }
    };
    draw();
  });
}
