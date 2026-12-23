// The checked Zomi dictionary: English and Burmese words with their Zomi, checked with dictionaries and Tedim texts. It is kept on the device
// (zomi-words.json, made by datasets/zomi/build_dictionary.py in the app's repository; the Android app has the same file), so
// looking a word up works offline and costs no credits.
// Words that only one dictionary has are in a second, larger file (zomi-more.json); they come after the checked ones, without a tick.
// A third, small file (zomi-bible.json, made by datasets/zomi/bible_words.py) has short meanings that fit the Bible, and its names.
// Each file has the first letters of its SHA-256 in its address (tools/word_files.py writes them, into sw.js too): a new version of the app
// does not load two megabytes again.
const FILES = { 'zomi-words': '659f1ac3', 'zomi-bible': '3bae311c', 'zomi-more': 'd9bda530' };
const file = (name) => fetch(`/app/${name}.json?v=${FILES[name]}`).then((r) => { if (!r.ok) throw new Error('no words'); return r.json(); });
let ready, whole_;
export const loadWords = () => (ready ||= Promise.all([file('zomi-words'), file('zomi-bible').catch(() => null)]).then(([w, bible]) => indexWords(w, bible)).catch((e) => { ready = null; throw e; }));
export const loadMore = () => (whole_ ||= Promise.all([loadWords(), file('zomi-more')]).then(([w, more]) => addMore(w, more)).catch((e) => { whole_ = null; throw e; }));
/** [use] gets the words as soon as the first files are there, and once more when the larger one has come. */
export async function withWords(use) {
  const w = await loadWords();
  if (w.more) { use(w); return; }
  use(w);
  try { await loadMore(); } catch { return; }
  use(w);
}

const BURMESE = /[\u1000-\u109f]/;
/** "sang naupang", "sang-naupang" and "sangnaupang" are one word. */
const flat = (z) => z.toLowerCase().replace(/[ '-]/g, '');
const plain = (t) => String(t ?? '').normalize('NFC').toLowerCase().replace(/[‘’`´]/g, "'").replace(/[^\p{L}\p{M}\p{N}' -]/gu, ' ').replace(/\s+/g, ' ').trim();
/** Where a Burmese syllable begins: before a letter that is neither stacked under the last one nor closes it. */
const SYLLABLE = /(?=[\u1000-\u102a\u103f\u104e](?!\u1037?[\u103a\u1039]))/;
const syllables = (t) => t.split(SYLLABLE).reduce((l, s) => { if (l.length && l[l.length - 1].endsWith('\u1039')) l[l.length - 1] += s; else l.push(s); return l; }, []);

/** The file as maps: English word → entry, Zomi word → entries (surest first), Burmese word → [zomi, english] pairs. */
export function indexWords(file, bible) {
  const en = new Map(), zo = new Map();
  for (const w of file.words) {
    en.set(w[0].toLowerCase(), w);
    w[2].forEach(([z, sure], place) => { const k = flat(z); if (!zo.has(k)) zo.set(k, []); zo.get(k).push([w, sure, place]); });
  }
  // Words that the Bible uses often and the dictionaries do not have, or not with this meaning (keima, suanlekhak): read by hand, so they have a tick.
  for (const [z, what, my, ref] of bible?.words || []) { const k = flat(z); if (!zo.has(k)) zo.set(k, []); zo.get(k).push([[what, [my], [ref ? [z, 3, ref] : [z, 3]]], 3, -1]); }
  // Small words (hi, uh, nading): what they do in a sentence stands where the English word does.
  for (const [z, what, my, ref] of file.small || []) zo.set(flat(z), [[[what, [my], [[z, 3, ref]]], 4, 0], ...(zo.get(flat(z)) || [])]);
  for (const l of zo.values()) l.sort(surest);
  // The names of the Bible can be looked up from all three sides: John, ယောဟန်, Johan. Of several spellings the first is the usual one.
  // A word that is written like a name (job, lot) stays as it is; the name is then only in [called].
  const my = new Map(file.burmese), names = bible?.names || [], called = new Map(), words = en.size;
  for (const n of names) {
    const [z, name, burmese, ref] = n, key = (name || z).toLowerCase(), k = flat(z), to = ref ? [z, 3, ref] : [z, 3];
    let e = en.get(key);
    if (!called.has(key)) {
      called.set(key, n);
      if (!e) en.set(key, e = [name || z, burmese ? [burmese] : [], [to]]);
      else if (/^[A-Z]/.test(e[0])) { if (!e[1].length && burmese) e[1] = [burmese]; e[2] = [to, ...e[2].filter(([x]) => x !== z)]; }
      if (burmese && !my.has(burmese)) my.set(burmese, [[z, e[0]]]);
    }
    if (!zo.has(k)) zo.set(k, [[/^[A-Z]/.test(e[0]) ? e : [name || z, burmese ? [burmese] : [], [to]], 3, -2]]);
  }
  // size: English words with a tick; more: all others, once the second file is there.
  const pairs = (list) => new Map((list || []).map(([z, e, b]) => [z, [e, b]]));
  return { file, en, zo, my, forms: file.forms, second: { ...file.second, ...file.written }, short: pairs(bible?.short), ends: pairs(bible?.ends), names: new Map(names.map((n) => [n[0].toLowerCase(), n])), called, size: file.words.filter((w) => w[2].some((z) => z[1] > 1)).length, named: en.size - words, more: 0 };
}
const surest = (a, b) => b[1] - a[1] || a[2] - b[2];

/** An entry that came with the names of the Bible */
const isName = (w, e) => !!w.zo.get(flat(e[2][0][0]))?.some(([b, , place]) => b === e && place === -2);

/** The second file into the maps of the first, without a tick: [zomi, 0]. A Zomi word may have what it means instead of an English word (place -1). */
export function addMore(w, more) {
  const back = (z, b) => { const k = flat(z); if (!w.zo.has(k)) w.zo.set(k, []); w.zo.get(k).push(b); };
  for (const [en, my, zo] of more.words) {
    const extra = zo.map(([z]) => [z, 0]);
    let e = w.en.get(en.toLowerCase());
    if (e && /^[a-z]/.test(en) && isName(w, e)) { e = undefined; w.named--; } // gad is not Gad
    if (e) { if (!e[1].length) e[1] = my; e[2].push(...extra); } else w.en.set(en.toLowerCase(), e = [en, my, extra]);
    extra.forEach(([z], place) => back(z, [e, 0, place]));
  }
  for (const [z, what] of more.zomi) back(z, [[what, [], [[z, 0]]], 0, -1]);
  for (const l of w.zo.values()) l.sort(surest);
  for (const [my, pairs] of more.burmese) if (!w.my.has(my)) w.my.set(my, pairs);
  return Object.assign(w, { forms: { ...more.forms, ...w.forms }, more: w.en.size - w.size - w.named });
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
  // A hyphen shows where the ending begins: do-in is do, gei-a is gei.
  const before = flat(text.match(/^(.{2,})-(?:te|ah|in|un|uh|a)$/)?.[1] || '');
  if (w.zo.get(before)?.[0][1]) return [[before, w.zo.get(before)], ...out];
  if (k.length > 4 && w.zo.has(stem) && (out[0]?.[1][0][1] ? ['te'] : ['te', 'ah', 'in', 'un', 'uh']).includes(k.slice(-2))) out.push([stem, w.zo.get(stem)]);
  return out.length > 1 && !out[0][1][0][1] && out[1][1][0][1] ? out.reverse() : out;
}

/** A Zomi word is not cut inside a letter (kh, ph, th, ng). */
const whole = (k, i) => !(k[i] === 'h' && /[kpt]/.test(k[i - 1]) || k[i] === 'g' && k[i - 1] === 'n');
const ENDS = ['te', 'na', 'ah', 'in', 'un', 'uh', 'hi', 'a'];
/** The words that make up a written Zomi word which the dictionary does not have, four at most: kibawl = ki + bawl,
 *  theihding = theih + ding, nasepnate = nasep + na + te. One word when it is only written in another way: zat = zang, taang = tang. */
function partsOf(w, text) {
  // Only checked words; not one taken over from English (media, card), nor a name (Johan, Rom).
  const known = (k) => !!w.zo.get(k)?.some(([[en, , zo], sure, place]) => sure && place > -2 && flat(en) !== k && zo.some(([z]) => flat(z) === k && (k.length > 4 || /^[a-z]/.test(z))));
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
 *  [parts] gets the Zomi words that were taken apart: [["kibawl", ["ki", "bawl"]]]. [lang]: 'zo' or 'en' when the text is known to be in that language. */
export function lookup(w, query, limit = 20, longer = true, parts = [], lang = '') {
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
    const e = lang === 'zo' ? undefined : english(w, text), back = lang === 'en' ? [] : zomi(w, text), sure = back.some(([, l]) => l[0][1]);
    const inside = !sure && lang !== 'en' && !text.includes(' ') && (!e || own(w.second, text)) && partsOf(w, text);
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

// ---------- a tapped word ----------
const WORD = /[\u1000-\u1049\u104e\u1050-\u109f\uaa60-\uaa7f]+|[\p{L}\p{N}\p{M}]+(?:['’-][\p{L}\p{M}]+)*['’]?/gu;
/** Burmese is written without spaces: the longest words that the dictionary has, and what stands between them. */
function burmeseWords(w, run) {
  const s = syllables(run), out = [];
  let rest = '';
  for (let i = 0; i < s.length;) {
    let n = Math.min(8, s.length - i);
    while (n && !w.my.has(s.slice(i, i + n).join(''))) n--;
    if (n) { if (rest) out.push(rest); out.push(s.slice(i, i + n).join('')); rest = ''; } else rest += s[i];
    i += n || 1;
  }
  return rest ? [...out, rest] : out;
}
/** A text cut into its words and what stands between them: [[text, is it a word?]]. All pieces together are the text again. */
export function pieces(w, text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(WORD)) {
    if (m.index > at) out.push([text.slice(at, m.index), false]);
    if (BURMESE.test(m[0])) for (const p of burmeseWords(w, m[0])) out.push([p, true]); else out.push([m[0], /\p{L}/u.test(m[0])]);
    at = m.index + m[0].length;
  }
  return at < text.length ? [...out, [text.slice(at), false]] : out;
}
/** As it is looked up: Topa'n → topa, Israel-te → israel-te; ke'n is kei + in, and na'ng is nading */
const bare = (word) => plain(word).replace(/^ke'n$/, 'kei').replace(/^na'ng$/, 'nading').replace(/'(?:n|in)?$/, '');
/** The name without the small words after it: Israel-te → israel, Jerusalem-ah → jerusalem */
function nameOf(w, word) {
  if (!/^\p{Lu}/u.test(word)) return undefined;
  let k = bare(word);
  for (let i = 0; i < 3; i++) {
    const hit = w.names.get(k);
    if (hit) return hit;
    k = k.replace(i < 2 ? /[-'](?:te|ah|in|un|uh|a|na|pa|nu|mi|mite)$/ : /te$/, '');
  }
  return w.names.get(k);
}
/** The dictionary's words that a written Zomi word goes back to: innah → [inn], kibawl → [ki, bawl] and that it was taken apart */
function roots(w, text) {
  const back = zomi(w, text), apart = !back.some(([, l]) => l[0][1]) && partsOf(w, text);
  return [apart || back.map(([k]) => k), !!apart];
}
const isSmall = (w, k) => w.zo.get(k)?.[0][1] > 3;
/** Which word the short meaning of a written Zomi word belongs to: laibute → laibu, nasepnate → nasepna; '@' for a name, '' when there is none */
export function rootOf(w, word) {
  if (nameOf(w, word)) return '@';
  const text = bare(word), k = flat(text);
  if (w.short.has(k)) return k;
  const [found] = roots(w, text);
  return found.find((r) => !isSmall(w, r)) || found[0] || '';
}
/** The short meaning of a word of the dictionary: read by hand or chosen by the verses (zomi-bible.json), else its first meaning */
function meaningOf(w, k) {
  if (w.short.has(k)) return w.short.get(k);
  const [e, sure, place] = w.zo.get(k)[0];
  return sure === 4 || place === -1 && sure === 0 && e[0].length > 24 ? ['', ''] : [e[0], e[1][0] || ''];
}
/** What stands beside a small word tells what it does: "Pasian in" is the one who did it, "Pai in." asks for it, "Tho in la, pai in" is "get up and go",
 *  "pai a," is "went and", and kei is I in "Kei", "in kei" and "kei hong", but not in "thei kei hi". */
const beside = (k, word, after, before) => (k === 'la' ? /^(?:in|un|hen)$/i.test(before) : k === 'a' ? /^[,;:]/.test(after)
  : k === 'kei' ? /^(?:K|ke.n$)/.test(word) || /^(?:in|leh)$/i.test(before) || /^[\s\u00a0]+(?:hong|nong|ka|kiang|tung|sang|lam|tawh|pen|zong|mah|adin)/.test(after)
    : /^\s*(?:[.;:!]|,?[”’]|la(?![a-z'’-]))/.test(after));
/** A meaning short enough to stand under a Zomi word: [English, Burmese], or null. A word that was taken apart has what its parts say: meigong = fire + mouth.
 *  [after]: the text behind the word, [before]: the word before it */
export function short(w, word, after = '', before = '') {
  const name = nameOf(w, word);
  if (name) return [name[1] || name[0], name[2] || ''];
  const text = bare(word), k = flat(text), here = beside(k, word, after, before) && w.short.get(k + '.');
  if (here) return here;
  const [found, apart] = w.short.has(k) ? [[k], false] : roots(w, text), parts = found.filter((r) => !isSmall(w, r));
  if (!found.length) return null;
  let out = meaningOf(w, parts[0] || found[0]);
  if (apart && parts.length > 1) {
    const all = parts.slice(0, 3).map((r, i) => (i && w.ends.get(r) || meaningOf(w, r)).map((t) => t.split(/[;,၊]/)[0].trim()));
    if (all.every(([e]) => e)) out = [all.map(([e]) => e).join(' + '), all.every(([, my]) => my) ? all.map(([, my]) => my).join(' + ') : ''];
  }
  return out[0] ? out : null;
}
/** The language of a sentence, by the words that only one of the two has: 'zo', 'en' or ''. "a", "an" and "at" stand in both; "the" and "of" are English (the cicada is a rare guest). */
export function languageOf(w, words) {
  let zo = 0, en = 0;
  for (const word of words.slice(0, 60)) {
    if (BURMESE.test(word)) return 'my';
    const text = bare(word), e = /^(?:the|of)$/.test(text) || !!english(w, text), z = text !== 'the' && !!w.zo.get(flat(text))?.[0][1];
    if (/^(?:a|an|at|ok)$/.test(text)) continue;
    if (z && !e) zo++; else if (e && !z) en++;
  }
  return zo > en ? 'zo' : en > zo ? 'en' : '';
}
/** The phrase of two or three words that a word stands in, when the dictionary has it: "sang naupang" for "sang". → { text, from, to } or undefined
 *  It has it written apart too (mi khat), or in one word and no part is a small one (sangnaupang; but "a sia" is not Asia). */
function phraseAt(w, list, i, lang) {
  for (const n of [3, 2]) for (let from = Math.max(0, i - n + 1); from <= i && from + n <= list.length; from++) {
    const ws = list.slice(from, from + n).map(bare), text = ws.join(' '), long = ws.every((x) => flat(x).length > 2);
    if (ws.some((x) => !x || BURMESE.test(x))) continue;
    const written = (l) => l?.some(([e, sure, place]) => sure && sure < 4 && place > -2 && (long || e[2].some(([z]) => z.toLowerCase().split(/[ -]/).join(' ') === text)));
    if (lang !== 'en' && written(w.zo.get(flat(text))) || lang !== 'zo' && w.en.has(text)) return { text, from, to: from + n };
  }
}
/** Small English words that are written like Zomi ones: "the" is not the cicada (the), nor "at" to reap (at). They stand before another word; a Zomi word that is explained does not: "Food is an." */
const little = (text, after) => /^(?:a|an|at|hi|ok|the)$/.test(text) && /^(?:[\s\u00a0]+[a-z]|[,!])/i.test(after);
/** What a tapped word means. [list]: the words of its sentence, [i]: its place in it, [lang]: 'zo', 'en', 'my' or '' (then the sentence tells), [after]: the text behind it.
 *  → { word, lang, phrase?: { text, from, to, short?, words }, name?: [Zomi, English, Burmese, verse], short?: [English, Burmese], words, parts, wrong } */
export function tapped(w, list, i, lang = '', after = '') {
  const word = list[i], text = bare(word), parts = [], out = { word, lang: BURMESE.test(word) ? 'my' : lang || languageOf(w, list.filter((x) => !BURMESE.test(x))) };
  // In an English text a name shows when the word itself is something else: Job, Mark.
  const e = out.lang === 'en' && english(w, text), nameIn = (known) => (/^\p{Lu}/u.test(word) && (known ? i && !/^[A-Z]/.test(known[0]) : true) ? w.called.get(text) : undefined);
  const found = phraseAt(w, list, i, out.lang), name = out.lang === 'my' ? undefined : out.lang === 'en' ? nameIn(e) : nameOf(w, word);
  if (found) out.phrase = { ...found, short: out.lang === 'zo' ? short(w, found.text) : null, words: lookup(w, found.text, 2, false, [], out.lang) };
  if (name) out.name = name;
  // A name that is also a word (Dan: dan = law) has both; for one that is not, the name says it all.
  const look = (of) => lookup(w, text, 8, false, parts, of);
  out.words = name && !e && !w.zo.get(flat(text))?.some(([, sure, place]) => sure && place > -2) ? [] : look(out.lang);
  // A Zomi word in an English sentence, or an English one in a Zomi sentence.
  const other = { zo: 'en', en: little(text, after) ? '' : 'zo' }[out.lang];
  if (!out.words.length && !name && other) { out.words = look(other); if (out.words.length) out.lang = other; }
  out.parts = parts;
  out.wrong = out.words.length || name ? [] : strangers(w, text);
  if (out.lang === 'zo') out.short = short(w, word, after, list[i - 1]);
  return out;
}
