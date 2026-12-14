// "Help improve Zolai GPT" (opt-in, off by default): votes, regenerates, Canvas edits and suggested
// better answers are sent with consent; the server removes personal data before keeping anything.
// Settings › Data and privacy › "Help improve Zolai GPT" lists what was given, and each can be deleted.
let A, O;
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const KEY = 'zgapp-improve';

export function initLearn(helpers, opts) { A = helpers; O = opts; }
export function improveOn() { try { return JSON.parse(localStorage.getItem(KEY) || 'false') === true; } catch { return false; } }
export function setImprove(on) { try { localStorage.setItem(KEY, JSON.stringify(!!on)); } catch { /* private mode */ } }

/** Sends one signal when the person agreed (never from team or project chats). Fire and forget. */
export function teach(kind, data) {
  if (!A || !improveOn() || O?.private?.()) return;
  const body = { kind, consent: true, language: O?.language?.(), ...data };
  A.api('/dataset/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
}

/** "Suggest a better answer": the person writes the answer they wanted (a Zomi fix when the answer is in Zomi). */
export function suggestBetter(question, answer, zomi) {
  if (O?.private?.()) { A.toast(L('Not available in team or project chats.', 'Team/Project chat မှာ မရပါ။', 'Team chat ah om lo.')); return; }
  if (!improveOn()) {
    if (!confirm(L('Turn on "Help improve Zolai GPT" to send this?', '"Zolai GPT ကို ကူညီ" ဖွင့်ပြီး ပို့မလား?', '"Zolai GPT huh" on in a?'))) return;
    setImprove(true);
  }
  const w = document.createElement('div'); w.className = 'lr-sheet';
  w.innerHTML = `<h3>${A.esc(zomi ? L('Fix the Zomi', 'Zomi ကို ပြင်', 'Zolai khel') : L('Suggest a better answer', 'ပိုကောင်းတဲ့ အဖြေ ပေး', 'Dawnna hoih zaw'))}</h3>
    <p class="muted">${A.esc(L('Write it the way it should be. A reviewer checks it before it is used; names and contacts are removed.', 'ဖြစ်သင့်တဲ့အတိုင်း ရေးပါ။ စစ်ဆေးပြီးမှ သုံးမယ်၊ နာမည်နဲ့ ဆက်သွယ်ရန်တွေ ဖယ်ထားမယ်။', 'A hih dingbang in gelh in. Enkhia masa ding hi.'))}</p>
    <textarea class="lr-ta" rows="8"></textarea>
    <div class="lr-a"><button class="btn" data-x>${A.esc(L('Cancel', 'မလုပ်တော့', 'Nawl'))}</button><button class="btn dark" data-send>${A.esc(L('Send', 'ပို့', 'Khak'))}</button></div>`;
  const ta = w.querySelector('textarea'); ta.value = answer;
  w.onclick = (e) => {
    if (e.target.closest('[data-x]')) A.closeSheet();
    if (e.target.closest('[data-send]')) {
      const after = ta.value.trim();
      if (!after || after === answer.trim()) { A.toast(L('Change the text first', 'စာကို အရင်ပြင်ပါ', 'Khel masa in')); return; }
      teach(zomi ? 'zomi' : 'edit', { question, answer, after });
      A.closeSheet(); A.toast(L('Thank you! Sent for review.', 'ကျေးဇူးပါ! စစ်ဆေးဖို့ ပို့ပြီးပါပြီ။', 'Ka lungdam hi!'));
    }
  };
  A.openSheet(w, 'tall'); setTimeout(() => ta.focus(), 250);
}

const KIND = () => ({ vote: L('Rating', 'အမှတ်', 'Vote'), regenerate: L('Regenerated', 'ပြန်ဖြေခိုင်း', 'Dawng kik'), edit: L('Edited answer', 'ပြင်ထားတဲ့ အဖြေ', 'Khelna'), code: 'Code', zomi: L('Zomi fix', 'Zomi ပြင်ဆင်', 'Zolai khelna') });

/** Settings › "Help improve Zolai GPT": the switch, and everything this person sent, with Delete. */
export async function openMyData(onChange) {
  const w = document.createElement('div'); w.className = 'lr-sheet';
  w.innerHTML = `<h3>${A.esc(L('Help improve Zolai GPT', 'Zolai GPT ကို ကူညီ', 'Zolai GPT huh'))}</h3>
    <label class="lr-sw"><input type="checkbox" ${improveOn() ? 'checked' : ''}><span>${A.esc(L('Use my ratings and edits to improve Zolai GPT', 'ကျွန်ုပ်ရဲ့ အမှတ်နဲ့ ပြင်ဆင်ချက်တွေ သုံးခွင့်ပြု', 'Ka vote le ka khelna zang thei hi'))}</span></label>
    <p class="muted">${A.esc(L('When on, your 👍/👎, regenerates, Canvas edits and suggested answers help train Zolai GPT. Names, emails, phone numbers and links are removed first. Team and project chats are never used. Off by default.', 'ဖွင့်ထားရင် 👍/👎၊ ပြန်ဖြေခိုင်းတာ၊ Canvas ပြင်တာ၊ အကြံပြုအဖြေတွေက Zolai GPT ကို သင်ပေးပါမယ်။ နာမည်၊ email၊ ဖုန်း၊ link တွေ အရင်ဖယ်ပါတယ်။ Team/Project chat တွေ မသုံးပါ။ ပုံမှန်အားဖြင့် ပိတ်ထားပါတယ်။', 'On leh na 👍/👎 le na khelna te in Zolai GPT a huh hi. Min, email, phone te la khia masa hi.'))}</p>
    <div class="pg-sec">${A.esc(L('What I gave', 'ကျွန်ုပ် ပေးထားတာ', 'Ka piak te'))}</div>
    <div class="lr-list"><div class="thinking"><span class="shimmer">…</span></div></div>`;
  w.querySelector('input').onchange = (e) => { setImprove(e.target.checked); onChange?.(); A.toast(e.target.checked ? L('Thank you!', 'ကျေးဇူးပါ!', 'Ka lungdam hi!') : L('Turned off', 'ပိတ်ပြီး', 'Off zo')); };
  A.openSheet(w, 'tall');
  const box = w.querySelector('.lr-list');
  try {
    const r = await A.api('/dataset/mine'); const d = await r.json();
    const items = d.items || [];
    if (!items.length) { box.innerHTML = `<p class="muted">${A.esc(L('Nothing yet.', 'ဘာမှ မရှိသေးပါ။', 'Om nai lo.'))}</p>`; return; }
    box.innerHTML = items.map((x) => `<div class="lr-item" data-id="${A.esc(x.id)}"><div class="lr-top"><b>${A.esc(KIND()[x.kind] || x.kind)}${x.vote ? (x.vote > 0 ? ' 👍' : ' 👎') : ''}</b><small>${A.esc(new Date(x.at).toLocaleDateString())} · ${A.esc(x.status === 'approved' ? L('used', 'သုံးပြီး', 'zang zo') : L('waiting for review', 'စစ်ဆေးဖို့ စောင့်', 'enkhiat ding'))}</small></div><div class="lr-q">${A.esc((x.question || '').slice(0, 140))}</div>${x.after ? `<div class="lr-after">${A.esc(x.after.slice(0, 200))}</div>` : ''}<button class="btn lr-del">${A.esc(L('Delete', 'ဖျက်', 'Phiat'))}</button></div>`).join('');
    box.onclick = async (e) => {
      const b = e.target.closest('.lr-del'); if (!b) return;
      const row = b.closest('.lr-item'); b.disabled = true;
      const r2 = await A.api('/dataset/mine/' + encodeURIComponent(row.dataset.id), { method: 'DELETE' }).catch(() => null);
      if (r2?.ok) row.remove(); else { b.disabled = false; A.toast(A.t('failed')); }
    };
  } catch { box.innerHTML = `<p class="muted">${A.esc(A.t('failed'))}</p>`; }
}
