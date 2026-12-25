// The Markdown of answers → safe HTML. The Android app reads answers by the same standard and with the same small repairs
// (feature/chat/MarkdownParser.kt); its test compares the two with examples (tools/markdown/web.mjs in the app's repository).
import { protectMath, restoreMath } from './math.js?v=135';

const CODE = /```[\s\S]*?(?:```|$)|`[^`\n]*`/g, LINK = /\]\([^)\n]*\)/g, RULE = /^[\s>]*\*(?:\s*\*){2,}\s*$/;
/** A line that begins something new: no pair of stars reaches over it. */
const BLOCK = /^\s*(?:[-+*]\s|[0-9]{1,9}[.)]\s|#{1,6}\s|>|\||```)/;
const FRONT = /^[\s>]*(?:(?:[-+*]|[0-9]{1,9}[.)])\s+)?(?:#{1,6}\s+)?$/;
/** An invisible sign that Markdown takes for a letter (word joiner): tieStars puts it in, render takes it out. */
const TIE = '\u2060';
const letter = (c) => /[\p{L}\p{N}\p{M}]/u.test(c), sum = (c) => !!c && /[A-Za-z0-9()[\]]/.test(c);
const charAt = (t, i) => String.fromCodePoint(t.codePointAt(i));
const charBefore = (t, i) => (/[\uDC00-\uDFFF]/.test(t[i - 1]) ? t.slice(i - 2, i) : t[i - 1]);

/**
 * The standard asks for a space or a sign beside the stars when a quotation mark, a full stop or a bracket stands
 * inside them. Burmese has no spaces there: **"Pasian"**ကို and **မှတ်ချက်:**ဒီမှာ would keep their stars on the screen.
 * So the sign is tied to the stars with a letter nobody sees, and a space inside the stars moves outside.
 */
export function tieStars(text) {
  if (!text.includes('*')) return text;
  // The same text with everything hidden that must not be touched: code, addresses, \*.
  const hide = (s) => s[0] + s.slice(1, -1).replace(/[^\n]/g, 'x') + (s.length > 1 ? s.at(-1) : '');
  const shown = text.replace(/\\\*/g, 'xx').replace(CODE, hide).replace(LINK, hide);
  let out = '', done = 0, open = null;
  const put = (at, skip, add) => { out += text.slice(done, at) + add; done = at + skip; };
  for (let start = 0; start <= shown.length;) {
    let end = shown.indexOf('\n', start); if (end < 0) end = shown.length;
    const line = shown.slice(start, end);
    if (!line.trim() || BLOCK.test(line)) open = null;
    if (line.includes('*') && !RULE.test(line)) for (const m of line.matchAll(/\*+/g)) {
      const n = m[0].length, from = m.index, to = from + n, first = open;
      if (n > 3) { open = null; continue; }
      if (!first || n > first.n || (n === first.n && first.from < start && (from === 0 || /\s/.test(line[from - 1])))) {
        // A pair begins here, but not with a bullet, at the end of a line or alone between two words (2 ** 3).
        const beside = to < line.length && !/\s/.test(line[to]);
        open = beside || (n > 1 && line.slice(to).trim() && FRONT.test(line.slice(0, from))) ? { from: start + from, to: start + to, n } : null;
        continue;
      }
      if (n < first.n) continue;
      open = null;
      const a = first.to, b = start + from, inner = shown.slice(a, b);
      if (!inner.trim() || (n === 1 && inner !== inner.trim())) continue;
      // 2*(3+4)*5 and 2**(n+1)**2 are sums, not italics.
      const before = sum(shown[first.from - 1]), after = sum(shown[start + to]);
      if (n === 1 ? before || after : before && after) continue;
      const lead = inner.length - inner.trimStart().length, trail = inner.length - inner.trimEnd().length;
      const sign = !letter(charAt(text, a + lead)), last = !letter(charBefore(text, b - trail));
      if (lead) put(first.from, 0, inner.slice(0, lead));
      if (lead || sign) put(a, lead, sign ? TIE : '');
      if (trail || last) put(b - trail, trail, last ? TIE : '');
      if (trail) put(start + to, 0, inner.slice(-trail));
    }
    start = end + 1;
  }
  return done ? out + text.slice(done) : text;
}

/** Tags an AI may write; any other <word> (List<String>) is part of the text. */
const TAGS = /^<\/?(?:a|abbr|article|b|bdi|bdo|big|blockquote|br|button|caption|center|cite|code|col|colgroup|dd|del|details|dfn|div|dl|dt|em|figcaption|figure|font|footer|h[1-6]|header|hr|i|img|input|ins|kbd|label|li|main|mark|nav|ol|p|picture|pre|q|s|samp|section|small|source|span|strike|strong|sub|summary|sup|table|tbody|td|tfoot|th|thead|time|tr|tt|u|ul|var|wbr)\b/i;
let reader = null;
const marked = () => (reader ||= new window.marked.Marked({
  gfm: true, breaks: true,
  tokenizer: {
    // A text that only begins with spaces (a letter, a poem) is not a code box.
    code() { return undefined; },
    // ~5 km and ~10 km are not struck through: that takes two signs.
    del(src) { return /^~~[^~]/.test(src) ? false : undefined; },
    html(src) { return /^ {0,3}<!/.test(src) || TAGS.test(src.trimStart()) ? false : undefined; },
    tag(src) { return src[0] !== '<' || src[1] === '!' || TAGS.test(src) ? false : undefined; },
  },
}));

/** HTML that has not been cleaned yet: for [toHtml] and the test only. */
export function render(text) {
  const p = protectMath(text || '');
  return { html: marked().parse(tieStars(p.text)).replaceAll(TIE, '').replaceAll('%E2%81%A0', ''), items: p.items };
}
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
/** The answer as HTML that is safe to show. Without the two libraries: the plain text. */
export function toHtml(text) {
  if (!window.marked || !window.DOMPurify) return esc(text || '').replace(/\n/g, '<br>');
  const r = render(text);
  return restoreMath(window.DOMPurify.sanitize(r.html), r.items);
}
