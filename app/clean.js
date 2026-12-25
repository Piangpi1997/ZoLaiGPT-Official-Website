// An answer as people paste it: no Markdown sign, lists with • and 1., a link with its address, x² and H₂O as letters.
// The same text with bold letters goes along for Word, Google Docs and Gmail. The Android app gives the same letters
// (feature/chat/CleanText.kt); its test compares the two.
import { toHtml } from './markdown.js?v=134';
import { line, RAISED, LOWERED } from './formula.js?v=134';

const LOOK = { STRONG: 'b', B: 'b', EM: 'i', I: 'i', CITE: 'i', VAR: 'i', S: 's', DEL: 's', STRIKE: 's', U: 'u', INS: 'u', CODE: 'tt', KBD: 'tt', SAMP: 'tt', TT: 'tt', A: 'a', IMG: 'a' };
const BLOCK = /^(P|H[1-6]|UL|OL|BLOCKQUOTE|PRE|TABLE|HR|DIV|SECTION|ARTICLE|CENTER|DETAILS|SUMMARY)$/;

const CODE_LANG = /^(html|css|js|javascript|ts|typescript|jsx|tsx|python|py|kotlin|kt|java|json|xml|yaml|yml|sql|bash|sh|shell|php|c|cpp|c\+\+|c#|csharp|go|rust|ruby|swift|dart|r|diff|dockerfile|toml|ini|miniapp|srt|vtt|csv)$/i;
const CODE_LINE = /[=(){}<>].*[;{}]\s*$|^\s*[{}\])]+[;,]?\s*$|^\s*(<\/?\w|#!|\$ |npm |pip |git |cd |sudo |import |from \w+ import|def |class |function |const |let |var |return|if \(|for \(|SELECT |\w+\s*=\s*["'\d\[{(]|"\w+":)|=>|\(\)|<\/\w+>|^\s*[\w./-]+\/[\w./-]+$/;
/**
 * Is this box a text to copy (a caption, a letter, a prayer) and not code? The same rule as in the app: a named
 * programming language is code; else fewer than a quarter of the lines may look like code.
 */
export function isDraft(language, code) {
  if (CODE_LANG.test((language || '').trim())) return false;
  const lines = code.split('\n').filter((l) => l.trim());
  return lines.length > 0 && lines.filter((l) => CODE_LINE.test(l)).length < lines.length * .25;
}
/** The words of a draft: the stars and # an AI sometimes leaves in them would only be copied along. */
export const draftText = (code) => code.replace(/^\n+|\n+$/g, '').replace(/\*\*(\S(?:[^*\n]*\S)?)\*\*/g, '$1').replace(/^#{1,6} +/gm, '');

/** The address to write behind the words of a link, or null when the words say it already. */
function address(url, word) {
  const unless = (short, shown) => (short && !word.includes(short) ? shown : null);
  if (/^http/.test(url)) return unless(url.replace(/^[^:]*:\/\//, '').replace(/\/+$/, ''), url);
  if (url.startsWith('mailto:')) return unless(url.slice(7), url.slice(7));
  return url.startsWith('tel:') && !/\d/.test(word) ? url.slice(4) : null;
}

/** Words with their looks, without the empty space around them. */
function words(nodes, source, aloud) {
  let text = ''; const spans = [];
  // The address as the answer has it: the browser writes Burmese letters in it as %E1%80….
  const plain = (u) => { if (source.includes(u)) return u; try { const d = decodeURI(u); return source.includes(d) ? d : u; } catch { return u; } };
  const put = (n) => {
    if (n.nodeType === 3) { text += n.data.replace(/\s*\n\s*/g, ' '); return; }
    if (n.nodeType !== 1 || n.tagName === 'INPUT') return;
    if (n.tagName === 'BR') { text += '\n'; return; }
    if (n.matches('.mx')) { text += line(n.dataset.tex); return; }
    if (n.tagName === 'SUP' || n.tagName === 'SUB') {
      const T = n.tagName === 'SUP' ? RAISED : LOWERED, bare = [...n.textContent.replace(/\s/g, '')];
      if (bare.length && !n.querySelector('sup,sub') && bare.every((c) => T[c] && !/\p{L}/u.test(c))) { text += bare.map((c) => T[c]).join(''); return; }
    }
    const look = LOOK[n.tagName], from = text.length, at = spans.length;
    if (n.tagName === 'IMG') text += n.alt || plain(n.getAttribute('src') || ''); else n.childNodes.forEach(put);
    const url = look === 'a' ? plain(n.getAttribute('href') || n.getAttribute('src') || '') : '';
    if (!look || text.length === from || (look === 'a' && !url)) return;
    if (url && !aloud) { const end = text.length, more = address(url, text.slice(from)); if (more) { text += ` (${more})`; for (const s of spans) if (s.to === end && s.from >= from) s.to = text.length; } }
    spans.splice(at, 0, { from, to: text.length, look, url });
  };
  nodes.forEach(put);
  const a = text.length - text.trimStart().length, b = text.trimEnd().length;
  return b <= a ? { text: '', spans: [] } : { text: text.slice(a, b), spans: spans.map((s) => ({ ...s, from: Math.max(s.from - a, 0), to: Math.min(s.to, b) - a })).filter((s) => s.to > s.from) };
}

/** {text, html} of an answer. [aloud]: only what is read to people, see [spoken]. */
export function clean(markdown, aloud) {
  const box = document.createElement('template'); box.innerHTML = toHtml(markdown);
  let text = '', indent = ''; const spans = [];
  const add = (t) => {
    const at = []; for (const c of t.text) { for (let i = 0; i < c.length; i++) at.push(text.length + i); text += c; if (c === '\n') text += indent; } at.push(text.length);
    for (const s of t.spans) if (s.to > s.from) spans.push({ ...s, from: at[s.from], to: at[s.to] });
  };
  const bold = (write) => { const from = text.length, at = spans.length; write(); if (text.length > from) spans.splice(at, 0, { from, to: text.length, look: 'b' }); };
  const cell = (t) => ({ ...t, text: t.text.replaceAll('\n', ' ') });

  function blocks(parent, inList) {
    let last = '', loose = [];
    const one = (kind, write) => {
      const end = text.length; if (last) text += (inList || last === 'H' ? '\n' : '\n\n') + indent;
      const from = text.length; write(); if (text.length === from) text = text.slice(0, end); else last = kind;
    };
    const flush = () => { const l = loose; loose = []; if (l.length) one('P', () => add(words(l, markdown, aloud))); };
    for (const n of parent.childNodes) {
      if (n.nodeType !== 1 || !BLOCK.test(n.tagName)) { loose.push(n); continue; }
      flush(); one(/^H[1-6]$/.test(n.tagName) ? 'H' : n.tagName, () => block(n));
    }
    flush();
  }
  function block(n) {
    const tag = n.tagName;
    if (n.matches('.mx')) add({ text: line(n.dataset.tex), spans: [] });
    else if (/^H[1-6]$/.test(tag)) bold(() => add(words([...n.childNodes], markdown, aloud)));
    else if (tag === 'UL' || tag === 'OL') [...n.children].forEach((li, i) => {
      if (i) text += '\n' + indent;
      const tick = li.querySelector(':scope > input, :scope > p:first-child > input'), before = indent;
      if (!aloud || tag === 'OL') text += tick ? (tick.checked ? '☑ ' : '☐ ') : tag === 'UL' ? '• ' : `${n.start + i}. `;
      indent += tag === 'UL' ? '  ' : '   '; blocks(li, true); indent = before;
    });
    else if (tag === 'PRE') {
      const code = n.textContent.trimEnd(), language = (n.querySelector('code')?.className || '').replace(/^language-/, '');
      if (isDraft(language, code)) add({ text: draftText(code), spans: [] }); else if (!aloud) add({ text: code, spans: [{ from: 0, to: code.length, look: 'tt' }] });
    } else if (tag === 'TABLE') { if (!aloud) [...n.rows].forEach((r, i) => {
      if (i) text += '\n' + indent;
      // A table without a word in its first corner begins with its second column.
      const row = () => [...r.cells].map((c) => cell(words([...c.childNodes], markdown))).filter((t, c) => c || t.text).forEach((t, c) => { if (c) text += ' · '; add(t); });
      if (i) row(); else bold(row);
    }); }
    else if (tag !== 'HR') blocks(n, false);
  }
  blocks(box.content, false);
  return { text, html: toRich(text, spans) };
}

/** Lines, bold letters and links only: a text field of a phone reads this form too, and it forgets lists and tables. */
function toRich(text, spans) {
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  // HTML would drop the spaces at the front of a line.
  const letters = (from, to) => esc(text.slice(from, to)).length ? [...text.slice(from, to)].reduce((r, c) => { const before = r.at ? text[r.at - 1] : '\n'; r.out += c === '\n' ? '<br>' : c === ' ' && (before === '\n' || before === ' ') ? '&nbsp;' : esc(c); r.at += c.length; return r; }, { out: '', at: from }).out : '';
  const edges = [...new Set([0, text.length, ...spans.flatMap((s) => [s.from, s.to])])].sort((a, b) => a - b);
  let out = '', open = [], at = 0;
  for (const edge of edges) {
    out += letters(at, edge); at = edge;
    const now = spans.filter((s) => s.from <= edge && s.to > edge); let same = 0; while (same < open.length && open[same] === now[same]) same++;
    for (const s of open.slice(same).reverse()) out += `</${s.look}>`;
    for (const s of now.slice(same)) out += s.look === 'a' ? `<a href="${s.url.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">` : `<${s.look}>`;
    open = now;
  }
  return out;
}

/** The words to read aloud on one line: a draft too, but no code, no table, no address and no bullet. */
export const spoken = (markdown) => clean(markdown, true).text.replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();

/** Puts an answer on the clipboard: clean words, and the same with bold letters. */
export async function copyAnswer(markdown) {
  const c = clean(markdown);
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([c.text], { type: 'text/plain' }), 'text/html': new Blob([c.html], { type: 'text/html' }) })]);
  } catch { await navigator.clipboard.writeText(c.text); }
}
