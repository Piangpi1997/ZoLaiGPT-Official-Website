// The dictionary's cards, the same on the dictionary page (studio.js) and in the sheet of a tapped word (lens.js): a word with its Burmese and
// every Zomi word for it, a verse that uses it, a word taken apart, and a word of a neighbour language.
import { verseName, inVerse } from './words.js?v=130';

let A;
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
export const initWordCards = (helpers) => { A = helpers; };
const BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1v-13c-3-1-6-1-9 1zM12 6.5v13"/></svg>';

/** The button that opens a verse under itself, with the Zomi word marked in it. */
export const versePill = (dict, ref, zo) => `<button class="dl-ref" data-ref="${A.esc(ref)}" data-zo="${A.esc(zo)}" aria-expanded="false">${BOOK}${A.esc(verseName(dict, ref))}</button>`;

/** One English word: its Burmese, every Zomi word for it (a tap copies it), the checked ones first, and a verse that uses it. */
export const wordCard = (dict, e) => {
  const at = e.zo.find((z) => z[2]);
  return `<div class="dc-item dl"><div class="dl-src"><span>${A.esc(e.en)}</span>${e.my.length ? `<span lang="my">${A.esc(e.my.join('၊ '))}</span>` : ''}</div>
    <div class="dl-zo">${e.zo.map(([z, sure]) => `<button data-copy="${A.esc(z)}" lang="ctd" title="${A.esc(L('Copy', 'Copy ကူး', 'Copy'))}"${sure > 1 ? '' : ' class="dl-un"'}>${A.esc(z)}${sure > 1 ? '<i>✓</i>' : ''}</button>`).join('')}</div>
    ${at ? versePill(dict, at[2], at[0]) : ''}</div>`;
};

/** kibawl = ki + bawl; a part is looked up with a tap. */
export const partsCard = ([word, of]) => `<div class="dc-item dl-parts"><span class="muted">${A.esc(of.length > 1
  ? L(`“${word}” is not in the dictionary as one word. It looks made of:`, `“${word}” ကို တစ်လုံးတည်းအနေနဲ့ မတွေ့သေးပါ။ ဒါတွေ ပေါင်းထားပုံရပါတယ်။`, `“${word}” =`)
  : L(`“${word}” is another form of:`, `“${word}” က ဒီစကားလုံးရဲ့ နောက်ပုံစံတစ်မျိုးပါ။`, `“${word}” =`))}</span><div>${of.map((z) => `<button data-try="${A.esc(z)}" lang="ctd">${A.esc(z)}</button>`).join('<i>+</i>')}</div></div>`;

/** A word of Paite, Falam or Hakha, and the Tedim word for it. */
export const wrongCard = (s) => `<div class="dc-item dl-not"><span>${A.esc(L(`“${s.word}” is a ${s.of} word. In Tedim:`, `“${s.word}” က ${s.of} စကားပါ။ Tedim လို`, `“${s.word}” pen ${s.of} pau ahi hi. Tedim:`))}</span> <button data-try="${A.esc(s.zo)}">${A.esc(s.zo)}</button></div>`;

/** The verse under its button: Tedim with the word marked, and English. A second tap closes it. */
export async function showVerse(b) {
  const open = b.nextElementSibling;
  if (open?.classList.contains('dc-ex')) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  const [book, chapter, n] = b.dataset.ref.split(':');
  const text = async (version) => { try { const r = await A.api(`/bible/${version}/${book}/${chapter}`); return r.ok ? (await r.json()).verses?.[n - 1] : ''; } catch { return ''; } };
  b.disabled = true;
  const [zo, en] = await Promise.all([text('TB77'), text('KJV')]);
  b.disabled = false;
  if (!zo) { A.toast(L('Could not load the verse. Check your internet.', 'ကျမ်းပိုဒ် မဖွင့်နိုင်ပါ။ Internet ကို စစ်ကြည့်ပါ။', 'Internet kisam hi.')); return; }
  b.setAttribute('aria-expanded', 'true');
  b.insertAdjacentHTML('afterend', `<div class="dc-ex"><p lang="ctd">${inVerse(zo, b.dataset.zo).map(([t, on]) => (on ? `<mark>${A.esc(t)}</mark>` : A.esc(t))).join('')}</p>${en ? `<p class="muted">${A.esc(en)}</p>` : ''}</div>`);
}

/** What a tap inside the cards does: copy a word, open a verse. → true when it was one of these */
export function cardTap(e) {
  const copy = e.target.closest('[data-copy]'), ref = e.target.closest('.dl-ref');
  if (copy) navigator.clipboard.writeText(copy.dataset.copy).then(() => A.toast(`${L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo')}: ${copy.dataset.copy}`)).catch(() => {});
  if (ref) showVerse(ref);
  return !!(copy || ref);
}
