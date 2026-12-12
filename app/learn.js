// Zolai GPT web app — Learning engine (roadmap N), the same as the Android app.
// "Help improve Zolai GPT" is off until the person turns it on. While it is on, a 👍/👎,
// a Regenerate and an answer they changed in Canvas are sent; the server removes personal
// data (emails, numbers, links with tokens, their name) and keeps it under a private id.
// Chats in a project or a team, and chats that used connectors or Knowledge, are never sent.
// Settings › Data and privacy › "What I gave" lists it and deletes any of it.
import { openView } from './features.js?v=56';

let A;
export function initLearn(helpers) { A = helpers; }
const K = 'zgapp-improve';
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const post = (path, body) => A.api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export const improveOn = () => { try { return JSON.parse(localStorage.getItem(K) || 'false') === true; } catch { return false; } };
const setOn = (on) => { try { localStorage.setItem(K, JSON.stringify(!!on)); } catch {} };

/** Sends one signal when "Help improve" is on. kind: vote | regenerate | edit | code | zomi. Never throws. */
export function give(kind, { question = '', answer = '', after, vote, note } = {}) {
  if (!improveOn() || !String(answer).trim()) return;
  post('/dataset/feedback', { kind, question, answer, after, vote, note, language: A.lang(), consent: true }).catch(() => {});
}

const WHAT = () => [
  L('What is sent: the question and the answer when you tap 👍 or 👎 or Regenerate, and an answer you changed in Canvas.',
    '👍 / 👎 / Regenerate နှိပ်တဲ့အခါ မေးခွန်းနဲ့ အဖြေ၊ Canvas မှာ ပြင်ထားတဲ့ အဖြေ တို့ကို ပို့ပါမယ်။',
    '👍 / 👎 / Regenerate na nek ciangin dotna leh dawnna, Canvas ah na khel dawnna khak ding hi.'),
  L('Emails, phone numbers, links with codes and your name are removed first. It is kept under a private number, not your account.',
    'Email၊ ဖုန်းနံပါတ်၊ code ပါတဲ့ link နဲ့ သင့်နာမည်ကို အရင်ဖယ်ပါတယ်။ သင့် account နဲ့ မဟုတ်ဘဲ private နံပါတ်နဲ့ပဲ သိမ်းပါတယ်။',
    'Email, phone number, code a neih link leh na min la khia masa hi. Na account hilo, number guk tawh khol hi.'),
  L('Never sent: chats in a project or a team, chats that used connectors or Knowledge, your files and photos.',
    'Project / Team ထဲက chat၊ connector သို့မဟုတ် Knowledge သုံးထားတဲ့ chat၊ သင့် file နဲ့ ဓာတ်ပုံတွေကို ဘယ်တော့မှ မပို့ပါ။',
    'Project / Team sung houlimna, connector ahih kei leh Knowledge zang houlimna, na file leh na lim te khak ngei lo ding hi.'),
  L('The owner reviews it before it is used to make Zolai GPT\'s answers and Zomi better. You can see and delete what you gave in Settings › Data and privacy.',
    'Zolai GPT အဖြေနဲ့ Zomi ကို ပိုကောင်းအောင် မသုံးခင် ပိုင်ရှင်က စစ်ပါတယ်။ Settings › Data နဲ့ ကိုယ်ရေး မှာ ကိုယ်ပေးထားတာကို ကြည့်ပြီး ဖျက်လို့ရပါတယ်။',
    'Zolai GPT dawnna leh Zomi hoihzawk nading a zat ma-in a neitu in en masa hi. Settings › Data le kidalna ah na piak te en in phiat thei hi.'),
];

/** Turns "Help improve Zolai GPT" on (after the person reads what it means) or off. */
export function toggleImprove(done) {
  if (improveOn()) { setOn(false); A.toast(L('Help improve: off', 'Help improve: ပိတ်ပြီး', 'Help improve: off')); done?.(); return; }
  const b = document.createElement('div'); b.className = 'lrn-sheet';
  b.innerHTML = `<h3>${A.esc(L('Help improve Zolai GPT', 'Zolai GPT ကို ပိုကောင်းအောင် ကူညီ', 'Zolai GPT hoihzawk nadingin huh'))}</h3>
    ${WHAT().map((p) => `<p>${A.esc(p)}</p>`).join('')}
    <div class="lrn-row"><button class="btn glass lrn-no">${A.esc(L('Not now', 'နောက်မှ', 'Tu-in hi lo'))}</button><button class="btn dark lrn-yes">${A.esc(L('Turn on', 'ဖွင့်မယ်', 'Hong'))}</button></div>`;
  b.querySelector('.lrn-no').onclick = () => A.closeSheet();
  b.querySelector('.lrn-yes').onclick = () => { setOn(true); A.closeSheet(); A.toast(L('Thank you! Help improve is on', 'ကျေးဇူးပါ! Help improve ဖွင့်ပြီး', 'Lungdam! Help improve hong zo')); done?.(); };
  A.openSheet(b);
}

/** "Fix the Zomi": the person writes the right Zomi for an answer. Pressing Send is their consent for this one fix. */
export function fixZomi(question, answer) {
  const b = document.createElement('div'); b.className = 'lrn-sheet';
  b.innerHTML = `<h3>${A.esc(L('Fix the Zomi', 'Zomi ကို ပြင်ပေး', 'Zomi khel'))}</h3>
    <p class="muted">${A.esc(L('Write the answer in correct Zomi. After the owner checks it, Zolai GPT uses it in its answers at once. Your name and contact details are removed, and you can delete it in Settings › Data and privacy.', 'အဖြေကို Zomi အမှန်နဲ့ ရေးပေးပါ။ ပိုင်ရှင် စစ်ပြီးတာနဲ့ Zolai GPT က ချက်ချင်း သုံးပါမယ်။ နာမည်နဲ့ ဆက်သွယ်ရန် အချက်တွေ ဖယ်ပြီး Settings › Data နဲ့ ကိုယ်ရေး မှာ ဖျက်လို့ရပါတယ်။', 'Dawnna Zomi dik tawh gelh in. A neitu in a en khit ciangin Zolai GPT in zang pah ding hi. Na min la khia ding a, Settings ah phiat thei hi.'))}</p>
    <textarea class="lrn-edit" rows="8"></textarea>
    <div class="lrn-row"><button class="btn glass lrn-no">${A.esc(L('Cancel', 'မလုပ်တော့', 'Nawl'))}</button><button class="btn dark lrn-yes">${A.esc(L('Send fix', 'ပြင်ထားတာ ပို့', 'Khak'))}</button></div>`;
  const ta = b.querySelector('textarea'); ta.value = answer;
  b.querySelector('.lrn-no').onclick = () => A.closeSheet();
  b.querySelector('.lrn-yes').onclick = async (e) => {
    const after = ta.value.trim();
    if (!after || after === answer.trim()) { A.toast(L('Change the text first', 'စာကို အရင် ပြင်ပါ', 'Khel masa in')); return; }
    e.target.disabled = true;
    try {
      const r = await post('/dataset/feedback', { kind: 'zomi', question, answer, after, language: 'zom', consent: true });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || 'Not sent');
      A.closeSheet(); A.toast(L('Thank you! Sent for review', 'ကျေးဇူးပါ! စစ်ဖို့ ပို့ပြီး', 'Lungdam! Khak zo'));
    } catch (err) { e.target.disabled = false; A.toast(err.message); }
  };
  A.openSheet(b);
}

const KIND = () => ({ vote: L('Rating', 'အဆင့်', 'Vote'), regenerate: 'Regenerate', edit: L('Your edit', 'ပြင်ထားတာ', 'Na khel'), code: 'Code', zomi: L('Zomi fix', 'Zomi ပြင်', 'Zomi khel') });

/** Settings › Data and privacy › What I gave: everything this person gave, and deleting any of it. */
export function openMyData() {
  openView(L('What I gave', 'ကိုယ်ပေးထားတာ', 'Ka piak te'), (body) => {
    const draw = async () => {
      body.innerHTML = `<div class="page lrn"><p class="muted">…</p></div>`;
      const page = body.querySelector('.lrn');
      try {
        const r = await A.api('/dataset/mine');
        const d = await r.json();
        if (!r.ok) throw new Error(d.message || 'Error');
        const items = d.items || [];
        page.innerHTML = `<p class="muted">${A.esc(L('What you gave to help improve Zolai GPT, with personal data already removed. Delete anything and it is gone from the review queue and the learning set.', 'Zolai GPT ကို ကူညီဖို့ ပေးထားတာတွေ (ကိုယ်ရေးအချက် ဖယ်ပြီးသား)။ ဖျက်လိုက်ရင် စစ်ဆေးစာရင်းနဲ့ သင်ယူမှုထဲက ပျောက်သွားပါမယ်။', 'Zolai GPT huh nadingin na piak te. Na phiat leh a mang ding hi.'))}</p>
          <div class="lrn-list"></div>`;
        const list = page.querySelector('.lrn-list');
        if (!items.length) list.innerHTML = `<p class="muted">${A.esc(L('Nothing yet.', 'ဘာမှ မရှိသေးပါ။', 'Om nai lo.'))}</p>`;
        for (const it of items) {
          const row = document.createElement('div'); row.className = 'rc lrn-it';
          const vote = it.vote === 1 ? ' 👍' : it.vote === -1 ? ' 👎' : '';
          const status = it.status === 'approved' ? L('used', 'သုံးပြီး', 'zang zo') : L('waiting for review', 'စစ်ရန် စောင့်', 'en ding');
          row.innerHTML = `<div><b></b><small></small><p class="lrn-q"></p></div><button class="pill-btn no" aria-label="Delete">✕</button>`;
          row.querySelector('b').textContent = (KIND()[it.kind] || it.kind) + vote;
          row.querySelector('small').textContent = `${new Date(it.at).toLocaleString()} · ${status}`;
          row.querySelector('.lrn-q').textContent = (it.question || it.answer || '').slice(0, 200);
          row.querySelector('button').onclick = async (e) => {
            if (!confirm(L('Delete this?', 'ဒါကို ဖျက်မလား?', 'Hih phiat ding hiam?'))) return;
            e.target.disabled = true;
            try { const x = await A.api('/dataset/mine/' + encodeURIComponent(it.id), { method: 'DELETE' }); if (!x.ok) throw new Error((await x.json().catch(() => ({}))).message || 'Error'); row.remove(); A.toast(L('Deleted', 'ဖျက်ပြီး', 'Phiat zo')); }
            catch (err) { e.target.disabled = false; A.toast(err.message); }
          };
          list.append(row);
        }
      } catch (e) { page.innerHTML = `<p class="err-box"></p>`; page.firstChild.textContent = e.message; }
    };
    draw();
  });
}
