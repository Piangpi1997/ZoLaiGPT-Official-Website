// The Usage sheet: how full this chat's memory is, credits this month (by feature and today),
// when they renew, and bonus or top-up credits. Numbers come from /api/app/credits; the chat
// part is worked out here with the same limits the server uses to trim a chat's history.
let A = {};
export function initUsage(helpers) { A = helpers; }
const L = (en, my, zom) => ({ en, my, zom })[A.lang?.()] || en;
const esc = (s) => A.esc(String(s ?? ''));

// What the server keeps of a chat (ai-server/src/lib/turns.ts and routes/chat.ts).
const LIMITS = { fast: { turns: 16, chars: 24_000 }, other: { turns: 24, chars: 48_000 } };
const APP_PROMPT = 7_000; // Zolai GPT's own instructions and tool descriptions, about this many characters.

/** Rough tokens for text: Latin script ~4 characters a token, Burmese and other scripts fewer. */
function tokens(text) {
  let ascii = 0, other = 0;
  for (const ch of text || '') (ch.charCodeAt(0) < 128 ? ascii++ : other++);
  return Math.round(ascii / 4 + other / 1.6);
}
const k = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10_000 ? 0 : 1) + 'k' : String(Math.round(n)));
const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

/** What the AI reads of [messages]: the newest turns that fit, like the server does. */
function window(messages, mode) {
  const lim = mode === 'fast' ? LIMITS.fast : LIMITS.other;
  const list = (messages || []).filter((m) => m.text);
  const recent = list.slice(-lim.turns);
  let chars = 0, kept = 0, text = '';
  for (let i = recent.length - 1; i >= 0; i--) {
    const t = recent[i].text;
    if (chars + t.length > lim.chars && kept) break;
    chars += t.length; kept++; text += t;
  }
  return { kept, total: list.length, older: list.length - kept, tokens: tokens(text), limitTokens: Math.round(lim.chars / 3.2), lim };
}

const NAMES = {
  chat: ['Chat', 'Chat', 'Houlimna'], live: ['Live', 'Live', 'Live'], image: ['Images', 'ပုံ', 'Lim'], images: ['Images', 'ပုံ', 'Lim'],
  video: ['Video', 'Video', 'Video'], music: ['Music', 'သီချင်း', 'La'], research: ['Research', 'Research', 'Research'],
  agent: ['Agent', 'Agent', 'Agent'], transcribe: ['Voice typing', 'အသံ→စာ', 'Aw→laimal'], tts: ['Read aloud', 'အသံဖတ်', 'Aw tawh sim'],
  apk: ['App builds', 'App build', 'App build'], podcast: ['Audio overview', 'Audio overview', 'Audio overview'],
  interpret: ['Interpreter', 'စကားပြန်', 'Pau lettu'], studio: ['Studio', 'Studio', 'Studio'], pdf: ['PDF translate', 'PDF ဘာသာပြန်', 'PDF let'],
  computer: ['Computer use', 'Computer use', 'Computer use'], canvas: ['Canvas', 'Canvas', 'Canvas'], bible: ['Bible study', 'ကျမ်းစာ', 'Bible'],
};
const nameOf = (key) => { const n = NAMES[key]; return n ? L(...n) : key.charAt(0).toUpperCase() + key.slice(1); };
const COLORS = ['#4C7EF3', '#E8743B', '#3DB58A', '#E5B53A', '#D776A8', '#2F8F3A', '#8E6CFF', '#0E9FB0'];

export async function openUsage() {
  const box = document.createElement('div'); box.className = 'us';
  const draw = async (fresh) => {
    box.innerHTML = `<div class="us-head"><button class="us-x" aria-label="Close">✕</button><b>${esc(L('Usage', 'အသုံးပြုမှု', 'Zatna'))}</b><button class="us-r" aria-label="Refresh">↻</button></div><div class="us-body"><div class="us-load"><i></i></div></div>`;
    box.querySelector('.us-x').onclick = A.closeSheet;
    box.querySelector('.us-r').onclick = () => draw(true);
    const cr = (fresh ? await A.reloadCredits?.() : A.credits?.()) || (await A.reloadCredits?.()) || null;
    box.querySelector('.us-body').innerHTML = chatPart() + planPart(cr) + bonusPart(cr);
    box.querySelectorAll('.us-fold').forEach((b) => b.onclick = () => b.closest('.us-card').classList.toggle('open'));
    box.querySelector('.us-sum')?.addEventListener('click', () => { A.closeSheet(); A.summarise?.(); });
    box.querySelector('.us-top')?.addEventListener('click', () => { A.closeSheet(); A.openPlans?.(); });
    perksPart(box.querySelector('.us-body'));
  };
  A.openSheet(box, 'usage-sheet');
  draw(false);
}

function chatPart() {
  const chat = A.current?.();
  const w = window(chat?.messages, A.mode?.());
  const instr = tokens(chat?.gem?.instructions || '');
  const saved = tokens((A.savedInfo?.() || []).join('\n'));
  const app = Math.round(APP_PROMPT / 4);
  const total = w.limitTokens + app + Math.max(instr, 0) + Math.max(saved, 0);
  const parts = [
    [L('Messages', 'စာများ', 'Thute'), w.tokens, COLORS[0]],
    [L('Zolai GPT instructions and tools', 'Zolai GPT ညွှန်ကြားချက်နဲ့ tools', 'Zolai GPT thuhilh'), app, COLORS[1]],
    ...(instr ? [[chat?.project ? L('Project instructions', 'Project ညွှန်ကြားချက်', 'Project thuhilh') : L('Gem instructions', 'Gem ညွှန်ကြားချက်', 'Gem thuhilh'), instr, COLORS[2]]] : []),
    ...(saved ? [[L('Saved info (memory)', 'မှတ်ထားတာများ', 'Na khol te'), saved, COLORS[3]]] : []),
  ];
  const used = parts.reduce((n, p) => n + p[1], 0);
  const free = Math.max(0, total - used);
  const p = pct(used, total);
  const tip = w.older > 0 || p >= 80
    ? `<div class="us-tip">${esc(w.older > 0
        ? L(`${w.older} older messages are no longer read by the AI. Start fresh with a summary to keep the important parts.`, `အရင် message ${w.older} ခုကို AI က မဖတ်တော့ပါ။ အရေးကြီးတာ မပျောက်အောင် အနှစ်ချုပ်ပြီး chat အသစ် စပါ။`, `Thu lui ${w.older} AI in sim nawn lo hi.`)
        : L('This chat is getting long. A fresh chat with a summary answers faster and costs less.', 'ဒီ chat ရှည်လာပါပြီ။ အနှစ်ချုပ်နဲ့ chat အသစ် စရင် ပိုမြန်ပြီး ပိုသက်သာပါတယ်။', 'Hih houlimna sau zo hi.'))}</div>
       <button class="us-sum">${esc(L('Summarise and continue in a new chat', 'အနှစ်ချုပ်ပြီး chat အသစ်မှာ ဆက်', 'Tomkaina tawh houlimna thak ah'))}</button>` : '';
  return `<div class="us-lbl">${esc(L('This chat', 'ဒီ chat', 'Hih houlimna'))}</div>
    <div class="us-card">
      <button class="us-row us-fold"><span>${esc(L('Chat memory', 'Chat မှတ်ဉာဏ်', 'Houlimna theihna'))}</span><em>${p}% ${esc(L('used', 'သုံးပြီး', 'zang'))} <i>⌃</i></em></button>
      <div class="us-bar seg">${parts.map(([, n, c]) => `<i style="width:${(n / total) * 100}%;background:${c}"></i>`).join('')}</div>
      <small class="us-sub">≈ ${k(used)} ${esc(L('of', '/', 'sung'))} ${k(total)} tokens · ${w.kept} ${esc(L('of', '/', 'sung'))} ${w.total} ${esc(L('messages read', 'message ဖတ်', 'thu sim'))}</small>
      <div class="us-list">${parts.map(([n, v, c]) => `<div><span><i style="background:${c}"></i>${esc(n)}</span><b>${k(v)}</b><em>${(v / total * 100).toFixed(1)}%</em></div>`).join('')}
        <div><span><i class="free"></i>${esc(L('Free space', 'ကျန်နေရာ', 'Mun awng'))}</span><b>${k(free)}</b><em>${(free / total * 100).toFixed(1)}%</em></div></div>
      ${tip}
    </div>`;
}

function planPart(cr) {
  if (!cr) return `<div class="us-lbl">${esc(L('Plan usage', 'Plan အသုံးပြုမှု', 'Plan zatna'))}</div><div class="us-card"><small class="us-sub">${esc(L("Can't load your credits right now.", 'Credit ကို ယူလို့ မရသေးပါ။', 'Credit la thei lo.'))}</small></div>`;
  if (cr.unlimited) return `<div class="us-lbl">${esc(L('Plan usage', 'Plan အသုံးပြုမှု', 'Plan zatna'))}</div><div class="us-card"><div class="us-row"><span>${esc(L('Owner account', 'Owner account', 'Owner'))}</span><em>${esc(L('Unlimited', 'အကန့်အသတ်မဲ့', 'Tawp nei lo'))}</em></div></div>`;
  const plan = (cr.plans || []).find((x) => x.id === cr.plan);
  const tally = cr.tally || null;
  const byFeature = tally ? Object.entries(tally.feature || {}).filter(([, v]) => v > 0) : (() => {
    const m = {}; for (const h of cr.history || []) if (h.delta < 0) { const f = (h.what || '').toLowerCase().match(/[a-z]+/)?.[0] || 'other'; m[f] = (m[f] || 0) - h.delta; } return Object.entries(m);
  })();
  byFeature.sort((a, b) => b[1] - a[1]);
  const spent = tally ? byFeature.reduce((n, [, v]) => n + v, 0) : cr.used || 0;
  const left = Math.max(0, Math.round(cr.left || 0));
  const p = pct(spent, spent + left);
  const today = tally?.day?.[new Date().toISOString().slice(0, 10)] || 0;
  const until = cr.planUntil ? new Date(cr.planUntil) : null;
  const fmt = (d) => d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const renew = cr.plan === 'free'
    ? L('Free credits are a one-time gift; top up or pick a plan for more.', 'Free credit က တစ်ကြိမ်ပဲ ရပါတယ်။ ထပ်လိုရင် top up (သို့) plan ယူပါ။', 'Free credit vei khat bek hi.')
    : until ? (cr.subscription?.status === 'active' ? L('Renews', 'သက်တမ်းတိုး', 'Thak') : L('Ends', 'ကုန်ဆုံး', 'Bei')) + ' ' + fmt(until) : '';
  const max = Math.max(1, ...byFeature.map(([, v]) => v));
  return `<div class="us-lbl">${esc(L('Plan usage', 'Plan အသုံးပြုမှု', 'Plan zatna'))}</div>
    <div class="us-card">
      <div class="us-row"><span>${esc(plan?.name || cr.plan)} · ${esc(L('this month', 'ဒီလ', 'hih kha'))}</span><em>${p}% ${esc(L('used', 'သုံးပြီး', 'zang'))}</em></div>
      <div class="us-bar"><i class="${p >= 95 ? 'red' : p >= 80 ? 'amber' : ''}" style="width:${p}%"></i></div>
      <small class="us-sub">${left.toLocaleString()} ${esc(L('credits left', 'credit ကျန်', 'credit om lai'))}${renew ? ' · ' + esc(renew) : ''}</small>
    </div>
    <div class="us-card">
      <div class="us-row"><span>${esc(L('Today', 'ဒီနေ့', 'Tuni'))}</span><em>${tally ? Math.round(today).toLocaleString() + ' ' + esc(L('credits', 'credits', 'credits')) : '—'}</em></div>
      ${byFeature.length ? `<div class="us-feat">${byFeature.slice(0, 8).map(([f, v], i) => `<div><span>${esc(nameOf(f))}</span><div class="us-mini"><i style="width:${(v / max) * 100}%;background:${COLORS[i % COLORS.length]}"></i></div><b>${Math.round(v).toLocaleString()}</b></div>`).join('')}</div>
        <small class="us-sub">${esc(tally ? L('Credits used this month, by feature.', 'ဒီလ feature အလိုက် သုံးထားတဲ့ credit။', 'Hih kha a zat credit.') : L('From your recent activity.', 'မကြာသေးခင်က အသုံးပြုမှုကနေ။', 'Tu laitak a zat.'))}</small>`
        : `<small class="us-sub">${esc(L('Nothing used yet this month.', 'ဒီလ မသုံးရသေးပါ။', 'Hih kha zang nai lo.'))}</small>`}
    </div>`;
}

/** Ultra: this month's fair-use meters ("Deep Research 12 of 200"). Other paid plans: what Ultra adds. */
async function perksPart(into) {
  const r = await A.api?.('/app/perks').catch(() => null);
  const p = r?.ok ? await r.json().catch(() => null) : null;
  if (!p || !into?.isConnected || p.plan === 'free') return;
  const name = { research: L('Deep Research', 'Deep Research', 'Deep Research'), agent: L('Agent runs', 'Agent run', 'Agent'), job: L('Background agent jobs', 'နောက်ကွယ် Agent job', 'Nunglam Agent'), video: L('Videos', 'ဗီဒီယို', 'Video'), podcast: L('Audio overviews', 'Audio overview', 'Audio overview') };
  const card = document.createElement('div');
  if (p.plan === 'ultra') {
    card.innerHTML = `<div class="us-lbl">✦ ${esc(L('Ultra this month', 'ဒီလ Ultra', 'Kha sung Ultra'))}</div><div class="us-card">${p.perks.map((x) => `<div class="us-row"><span>${esc(name[x.id] || x.id)}</span><em>${x.used} / ${x.cap}</em></div><div class="us-bar"><i style="width:${Math.min(100, (x.used / Math.max(1, x.cap)) * 100)}%"></i></div>`).join('')}
      <small class="us-sub">${esc(L('Fair use: these reset on the 1st of each month.', 'Fair use: လဆန်း ၁ ရက်တိုင်း ပြန်စ။', 'Kha simin a kipan kik hi.'))}</small></div>`;
  } else {
    card.innerHTML = `<div class="us-lbl">✦ ${esc(L('What Ultra adds', 'Ultra မှာ ထပ်ရတာ', 'Ultra in a behlap'))}</div><div class="us-card ultra-adds">
      <div class="us-row"><span>${esc(L('Deep Research with 8 parts and a cross-check', 'အပိုင်း ၈ ခုနဲ့ ပြန်စစ်တဲ့ Deep Research', 'Deep Research thuk zaw'))}</span></div>
      <div class="us-row"><span>${esc(L('Agents up to 10 steps, 4 background jobs, 10 scheduled agents', 'Agent ၁၀ ဆင့်၊ နောက်ကွယ် job ၄ ခု၊ အချိန်ဇယား agent ၁၀ ခု', 'Agent kalsuan 10'))}</span></div>
      <div class="us-row"><span>${esc(L('Priority when the server is busy', 'Server များနေချိန် ဦးစားပေး', 'Masa pen'))}</span></div>
      <button class="us-top">${esc(L('See Ultra', 'Ultra ကြည့်', 'Ultra en'))}</button></div>`;
    card.querySelector('.us-top').onclick = () => { A.closeSheet(); A.openPlans?.(); };
  }
  into.append(...card.children);
}

function bonusPart(cr) {
  if (!cr || cr.unlimited) return '';
  const extra = Math.round(cr.extra || 0);
  const gifts = (cr.history || []).filter((h) => h.delta > 0 && /bonus|referral|credits by|gift|reward/i.test(h.what || '')).slice(0, 4);
  const rows = [
    ...(extra > 0 ? [`<div class="us-row"><span>${esc(L('Top-up credits', 'Top-up credit', 'Top-up credit'))}</span><em>${extra.toLocaleString()} · ${esc(L('never expire', 'သက်တမ်း မကုန်', 'bei ngei lo'))}</em></div>`] : []),
    ...gifts.map((h) => `<div class="us-row"><span>${esc(h.what.replace(/ by .*/, ''))}</span><em>+${Math.round(h.delta).toLocaleString()} · ${esc(new Date(h.at).toLocaleDateString())}</em></div>`),
  ];
  return `<div class="us-lbl">${esc(L('Bonuses and top-ups', 'Bonus နဲ့ Top-up', 'Bonus leh top-up'))}</div>
    <div class="us-card">${rows.length ? rows.join('') : `<div class="us-row"><span>${esc(L('No bonuses right now', 'လောလောဆယ် bonus မရှိပါ', 'Bonus om lo'))}</span></div><small class="us-sub">${esc(L('Invite a friend to get bonus credits; they show up here.', 'သူငယ်ချင်း ဖိတ်ရင် bonus credit ရပြီး ဒီမှာ ပေါ်ပါမယ်။', 'Lawm sam in, bonus na ngah ding hi.'))}</small>`}
      <button class="us-top">${esc(cr.plan === 'free' ? L('See plans', 'Plans ကြည့်', 'Plans en') : L('Top up', 'Top up', 'Top up'))}</button></div>`;
}
