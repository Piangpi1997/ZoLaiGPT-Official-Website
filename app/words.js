// The checked Zomi dictionary: English and Burmese words with their Zomi, checked with dictionaries and Tedim texts. It is kept on the device
// (zomi-words.json, made by datasets/zomi/build_dictionary.py in the app's repository; the Android app has the same file), so
// looking a word up works offline and costs no credits.
// Words that only one dictionary has are in a second, larger file (zomi-more.json); they come after the checked ones, without a tick.
const file = (name) => fetch(`/app/${name}.json?v=129`).then((r) => { if (!r.ok) throw new Error('no words'); return r.json(); });
let ready, whole_;
export const loadWords = () => (ready ||= file('zomi-words').then(indexWords).catch((e) => { ready = null; throw e; }));
export const loadMore = () => (whole_ ||= Promise.all([loadWords(), file('zomi-more')]).then(([w, more]) => addMore(w, more)).catch((e) => { whole_ = null; throw e; }));

const BURMESE = /[\u1000-\u109f]/;
/** "sang naupang", "sang-naupang" and "sangnaupang" are one word. */
const flat = (z) => z.toLowerCase().replace(/[ '-]/g, '');
const plain = (t) => String(t ?? '').normalize('NFC').toLowerCase().replace(/[‘’`´]/g, "'").replace(/[^\p{L}\p{M}\p{N}' -]/gu, ' ').replace(/\s+/g, ' ').trim();
/** Where a Burmese syllable begins: before a letter that is neither stacked under the last one nor closes it. */
const SYLLABLE = /(?=[\u1000-\u102a\u103f\u104e](?![\u103a\u1039]))/;
const syllables = (t) => t.split(SYLLABLE).reduce((l, s) => { if (l.length && l[l.length - 1].endsWith('\u1039')) l[l.length - 1] += s; else l.push(s); return l; }, []);

/** The file as maps: English word → entry, Zomi word → entries (surest first), Burmese word → [zomi, english] pairs. */
export function indexWords(file) {
  const en = new Map(), zo = new Map();
  for (const w of file.words) {
    en.set(w[0].toLowerCase(), w);
    w[2].forEach(([z, sure], place) => { const k = flat(z); if (!zo.has(k)) zo.set(k, []); zo.get(k).push([w, sure, place]); });
  }
  // Small words (hi, uh, nading): what they do in a sentence stands where the English word does.
  for (const [z, what, my, ref] of file.small || []) zo.set(flat(z), [[[what, [my], [[z, 3, ref]]], 4, 0], ...(zo.get(flat(z)) || [])]);
  for (const l of zo.values()) l.sort(surest);
  // size: English words with a tick; more: all others, once the second file is there.
  return { file, en, zo, my: new Map(file.burmese), forms: file.forms, second: { ...file.second, ...file.written }, size: file.words.filter((w) => w[2].some((z) => z[1] > 1)).length, more: 0 };
}
const surest = (a, b) => b[1] - a[1] || a[2] - b[2];

/** The second file into the maps of the first, without a tick: [zomi, 0]. A Zomi word may have what it means instead of an English word (place -1). */
export function addMore(w, more) {
  const back = (z, b) => { const k = flat(z); if (!w.zo.has(k)) w.zo.set(k, []); w.zo.get(k).push(b); };
  for (const [en, my, zo] of more.words) {
    const extra = zo.map(([z]) => [z, 0]);
    let e = w.en.get(en.toLowerCase());
    if (e) { if (!e[1].length) e[1] = my; e[2].push(...extra); } else w.en.set(en.toLowerCase(), e = [en, my, extra]);
    extra.forEach(([z], place) => back(z, [e, 0, place]));
  }
  for (const [z, what] of more.zomi) back(z, [[what, [], [[z, 0]]], 0, -1]);
  for (const l of w.zo.values()) l.sort(surest);
  for (const [my, pairs] of more.burmese) if (!w.my.has(my)) w.my.set(my, pairs);
  return Object.assign(w, { forms: { ...more.forms, ...w.forms }, more: w.en.size - w.size });
}

const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
/** went → go, houses → house */
function english(w, word) {
  if (w.en.has(word)) return w.en.get(word);
  const form = own(w.forms, word.replace(/'s$|'$/, ''));
  if (form) return w.en.get(form.toLowerCase());
  for (const [end, put] of [["'s", ''], ['ies', 'y'], ['es', ''], ['s', ''], ['ied', 'y'], ['ed', ''], ['ed', 'e'], ['ing', ''], ['ing', 'e']]) {
    if (word.endsWith(end) && word.length - end.length > 1 && w.en.has(word.slice(0, -end.length) + put)) return w.en.get(word.slice(0, -end.length) + put);
  }
}
/** innah → inn, laibute → laibu; a plural with a meaning of its own has both: galkapte = army, galkap = soldier. → [[word, entries]…], checked ones first */
function zomi(w, text) {
  const k = flat(text), stem = k.slice(0, -2), out = w.zo.has(k) ? [[k, w.zo.get(k)]] : [];
  if (k.length > 4 && w.zo.has(stem) && (out[0]?.[1][0][1] ? ['te'] : ['te', 'ah', 'in', 'un', 'uh']).includes(k.slice(-2))) out.push([stem, w.zo.get(stem)]);
  return out.length > 1 && !out[0][1][0][1] && out[1][1][0][1] ? out.reverse() : out;
}

/** A Zomi word is not cut inside a letter (kh, ph, th, ng). */
const whole = (k, i) => !(k[i] === 'h' && /[kpt]/.test(k[i - 1]) || k[i] === 'g' && k[i - 1] === 'n');
const ENDS = ['te', 'na', 'ah', 'in', 'un', 'uh', 'hi', 'a'];
/** The words that make up a written Zomi word which the dictionary does not have, four at most: kibawl = ki + bawl,
 *  theihding = theih + ding, nasepnate = nasep + na + te. One word when it is only written in another way: zat = zang, taang = tang. */
function partsOf(w, text) {
  // Only checked words; not one taken over from English (media, card), nor a short name (Rom).
  const known = (k) => !!w.zo.get(k)?.some(([[en, , zo], sure]) => sure && flat(en) !== k && zo.some(([z]) => flat(z) === k && (k.length > 4 || /^[a-z]/.test(z))));
  const root = (s) => {
    for (const t of [s, s.replace(/([aeiou])\1/g, '$1')]) {
      if (known(t)) return t;
      for (let i = 0; i < t.length - 1; i++) {
        const first = own(w.second, t.slice(i));
        if (first && (!i || /[^aeiou]/.test(t[i]) && whole(t, i)) && known(t.slice(0, i) + first)) return t.slice(0, i) + first;
      }
    }
  };
  // → [the words, a count]: the fewest words, then a small word before (ki-, a-), then one after (-te, -na), then two words with the longer one first.
  const cut = (s, n, start, plain) => {
    const r = s.length > 1 && root(s);
    if (r || !n) return r ? [[r], 0] : undefined;
    let best;
    const take = (first, rest, cost) => { if (first && rest && (!best || rest[1] + cost < best[1])) best = [[...first, ...rest[0]], rest[1] + cost]; };
    const half = s.slice(0, s.length / 2);
    if (half + half === s && root(half)) take([root(half)], [[root(half)], 0], 10);
    if (start && /^a[^a]|^ih/.test(s)) take([s[0]], cut(s.slice(1), n - 1, true, plain), 10);
    if (/^ki.{2}/.test(s)) take(['ki'], cut(s.slice(2), n - 1, false, plain), 10);
    for (const end of ENDS) {
      const i = s.length - end.length;
      if (!s.endsWith(end) || i < 2 || !whole(s, i) || end === 'a' && !/([mng]|uh)$/.test(s.slice(0, i))) continue;
      const head = cut(s.slice(0, i), n - 1, start, plain);
      if (head) take(head[0], [[end], head[1]], end === 'na' && i === 2 ? 11.5 : 11); // huna = hun + a
    }
    if (plain) for (let i = s.length - 2; i > 1; i--) {
      const head = /[^aeiou]/.test(s[i]) && whole(s, i) && root(s.slice(0, i));
      if (head) take([head], cut(s.slice(i), n - 1, false, false), 12);
    }
    return best;
  };
  const k = flat(text);
  if (!/^[a-z]{2,24}$/.test(k) || (w.file.whole || []).includes(k) || own(w.file.neighbours, k)) return undefined;
  // A hyphen shows where: hi-a, thu-um.
  const found = text.split('-').map(flat).filter(Boolean).map((p) => (known(p) ? [p] : cut(p, 3, true, true)?.[0]));
  return found.every(Boolean) ? found.flat() : undefined;
}

/** A word in any of the three languages: the word itself first, then the words of a phrase, then words that start the same. → [{ en, my: [], zo: [[zomi, sure, verse?]] }]
 *  [parts] gets the Zomi words that were taken apart: [["kibawl", ["ki", "bawl"]]] */
export function lookup(w, query, limit = 20, longer = true, parts = []) {
  const q = plain(query).slice(0, 80), found = new Map();
  const add = (e, first, my) => {
    if (!e || found.has(e[0]) || found.size >= limit) return;
    const zo = first ? [...e[2].filter(first), ...e[2].filter((z) => !first(z))] : e[2];
    found.set(e[0], { en: e[0], my: my && !e[1].includes(my) ? [my, ...e[1]].slice(0, 3) : e[1], zo });
  };
  if (!q) return [];
  if (BURMESE.test(q)) {
    const from = (my) => { for (const [zo, en] of w.my.get(my) || []) add(w.en.get(en.toLowerCase()) || [en, [], [[zo, 2]]], (z) => z[0] === zo, my); };
    from(q);
    if (!found.size) {
      const s = syllables(q.replace(/ /g, ''));
      for (let i = 0; i < s.length;) {
        let n = Math.min(8, s.length - i);
        while (n && !w.my.has(s.slice(i, i + n).join(''))) n--;
        if (n) from(s.slice(i, i + n).join(''));
        i += n || 1;
      }
    }
    if (longer) for (const my of w.my.keys()) if (my.startsWith(q)) from(my);
    return [...found.values()];
  }
  const from = (text) => {
    const e = english(w, text), back = zomi(w, text), sure = back.some(([, l]) => l[0][1]);
    const inside = !sure && !text.includes(' ') && (!e || own(w.second, text)) && partsOf(w, text);
    const late = sure && e && !e[2].some((z) => z[1]); // an English word that one dictionary has comes after a checked Zomi one: tan
    const said = (least) => { for (const [k, l] of back) for (const [b, , place] of l) if (place < least) add(b, (z) => flat(z[0]) === k); };
    if (!late) add(e);
    said(inside ? 0 : Infinity); // taken apart: what the word itself means, then its parts, then what else one dictionary has it for
    if (late) add(e);
    if (!inside) return !!e || back.length > 0;
    if (!parts.some(([t]) => t === text)) parts.push([text, inside.map((k) => w.zo.get(k)[0][0][2].find((z) => flat(z[0]) === k)[0])]);
    // The words that carry the meaning first, then what the small ones (ki, na, te) do.
    const small = (k) => w.zo.get(k)[0][1] > 3;
    for (const k of [...new Set([...inside.filter((k) => !small(k)), ...inside.filter(small)])]) for (const [b] of w.zo.get(k).slice(0, small(k) ? 1 : 3)) add(b, (z) => flat(z[0]) === k);
    said(Infinity);
    return true;
  };
  if (!from(q) && q.includes(' ')) {
    const s = q.split(' '), last = []; // "a little": little comes first, then a (Zomi: his)
    for (let i = 0; i < s.length;) { let n = Math.min(3, s.length - i); while (n && !(n === 1 && s[i].length === 1 ? last.push(s[i]) : from(s.slice(i, i + n).join(' ')))) n--; i += n || 1; }
    last.forEach(from);
  }
  if (longer && q.length > 1) {
    for (const [en, e] of w.en) if (en.startsWith(q)) add(e);
    const k = flat(q);
    if (k.length > 2) for (const [zo, back] of w.zo) if (zo !== k && zo.startsWith(k)) for (const [b] of back.slice(0, 2)) add(b, (z) => flat(z[0]) === zo);
  }
  return [...found.values()];
}

/** Words of Paite, Falam or Hakha that people and AI take for Tedim: [{ word, of, zo }] */
const strangers = (w, query) => [...new Set(plain(query).split(' '))].map((word) => [word, own(w.file.neighbours, word)]).filter(([, v]) => v?.[1]).slice(0, 3)
  .map(([word, [of, zo]]) => ({ word, of: { paite: 'Paite', falam: 'Falam', hakha: 'Hakha' }[of] || '', zo }));

/** What the page shows for a text: the words found, the neighbours' words in it, and the words it took apart. When there is nothing else, the Tedim word itself follows. */
export function search(w, query) {
  const parts = [], wrong = strangers(w, query), words = lookup(w, query, 20, true, parts);
  return { wrong, parts: parts.slice(0, 3), words: words.length ? words : wrong.flatMap((s) => lookup(w, s.zo, 4, false)) };
}

/** "JHN:4:14" → "Johan 4:14" */
export const verseName = (w, ref) => { const [b, c, v] = ref.split(':'); return `${w.file.books?.[b] || b} ${c}:${v}`; };

/** A verse cut so that the Zomi word can be marked: [[text, is it the word?]]. As it is written first ("naupang" also in "naupangte"),
 *  else with its letters apart or drawn out: melhoih = mel hoih, thum = thuum. */
export function inVerse(text, zo) {
  const safe = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), gap = "[ '’-]*", letters = [...flat(zo)].map((c) => (/[aeiou]/.test(c) ? c + '+' : safe(c)));
  for (const word of [zo.split(/[ '-]+/).map(safe).join(gap), letters.join(letters.length > 5 ? gap : '')]) {
    const find = new RegExp(`(^|[^a-z'’])(${word})(?=(?:te|ah|in|un|uh)?(?:[^a-z]|$))`, 'gi'), out = [];
    let at = 0;
    for (let m; (m = find.exec(text));) { const from = m.index + m[1].length; out.push([text.slice(at, from), false], [m[2], true]); at = find.lastIndex = from + m[2].length; }
    if (at) return [...out, [text.slice(at), false]].filter(([t]) => t);
  }
  return [[text, false]];
}
