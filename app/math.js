// Maths in answers: LaTeX between $$…$$, \[…\], \(…\) or $…$ is kept away from Markdown,
// then drawn with KaTeX (loaded only when an answer has maths).
import { chemistry } from './formula.js?v=133';
const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]*`)/g;
const MATH = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<![\\$\w])\$(?=\S)([^$\n]+?)(?<=\S)\$(?![\w$])/g;
const TOKEN = (i) => `ZGMX${i}XMGZ`;

/** Returns the text with maths replaced by tokens, and the list of formulas. (The app: feature/chat/Maths.kt, takeOut.) */
export function protectMath(text) {
  const items = [];
  if (!/\$|\\\(|\\\[/.test(text)) return { text, items };
  let out = '';
  text.split(CODE).forEach((part, i) => {
    if (i % 2) { out += part; return; } // code stays as it is
    let last = 0;
    for (const m of part.matchAll(MATH)) {
      const [all, d1, d2, i1, i2] = m; let tex = d1 ?? d2 ?? i1 ?? i2; const display = d1 != null || d2 != null;
      // A lone $…$ must look like maths, so prices such as "$5 and $10" stay text.
      if (i2 != null && !/[\\^_=]|^[a-zA-Z]$/.test(i2)) continue;
      out += part.slice(last, m.index); last = m.index + all.length;
      const token = TOKEN(items.length), line = out.slice(out.lastIndexOf('\n') + 1);
      if (!display || line.trimStart().startsWith('|')) { items.push({ tex: tex.trim(), display }); out += token; continue; }
      // On a line of its own, and still inside the list or the quote it stands in.
      const [front, quote, mark = ''] = /^([\s>]*)((?:[-*+]|[0-9]{1,9}[.)])\s+)?/.exec(line); const edge = quote + ' '.repeat(mark.length);
      if (edge.includes('>')) tex = tex.replace(/\n[\s>]*/g, '\n');
      items.push({ tex: tex.trim(), display });
      out += (!mark || line.length > front.length ? `\n${edge}\n${edge}` : '') + `${token}\n${edge}\n${edge}`;
    }
    out += part.slice(last);
  });
  return { text: out, items };
}

/** Puts placeholders back into sanitized HTML. */
export function restoreMath(html, items) {
  if (!items.length) return html;
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return html.replace(/(?:<p>)?ZGMX(\d+)XMGZ(?:<\/p>)?/g, (all, n) => {
    const it = items[+n]; if (!it) return all;
    const tag = it.display ? 'div' : 'span';
    return `<${tag} class="mx${it.display ? ' mx-d' : ''}" data-tex="${esc(it.tex)}">${esc(it.tex)}</${tag}>`;
  });
}

let ready = null;
/** KaTeX, loaded with the first formula. */
export function load() {
  if (window.katex) return Promise.resolve(window.katex);
  ready ||= new Promise((ok) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/app/vendor/katex/katex.min.css'; document.head.append(css);
    const s = document.createElement('script'); s.src = '/app/vendor/katex/katex.min.js'; s.onload = () => ok(window.katex); s.onerror = () => ok(null); document.head.append(s);
  });
  return ready;
}

/** A formula a little wider than its place gets smaller, down to three fifths. A longer one keeps its size, fades at the edge and can be pushed sideways. */
function fit(n) {
  n.style.fontSize = ''; const k = n.clientWidth / n.scrollWidth;
  if (n.clientWidth && k < 1 && k >= .62) n.style.fontSize = Math.floor(k * 98) / 100 + 'em';
  edge(n);
}
function edge(n) { const rest = n.scrollWidth - n.clientWidth; n.classList.toggle('more-l', rest > 2 && n.scrollLeft > 2); n.classList.toggle('more-r', rest > 2 && n.scrollLeft < rest - 2); }
let watch = null; const widths = new WeakMap();
/** Fits it now, and again when its place gets another width (a turned phone, the list beside the chat). */
function keepFit(n) {
  watch ||= new ResizeObserver((all) => { for (const { target: x } of all) { if (!x.isConnected) { watch.unobserve(x); continue; } const w = x.clientWidth; if (widths.get(x) !== w) { widths.set(x, w); fit(x); } } });
  watch.observe(n); n.addEventListener('scroll', () => edge(n), { passive: true });
}
/** Draws every formula placeholder inside `root`. */
export function renderMath(root) {
  const list = root.querySelectorAll('.mx:not(.mx-on)'); if (!list.length) return;
  load().then((k) => {
    if (!k) return;
    for (const n of list) {
      try { k.render(chemistry(n.dataset.tex), n, { displayMode: n.classList.contains('mx-d'), throwOnError: false, output: 'html' }); n.classList.add('mx-on'); } catch { continue; }
      if (n.classList.contains('mx-d')) keepFit(n);
    }
    // The letters of formulas are loaded with the first one: measure again when they are there.
    document.fonts.ready.then(() => { for (const n of list) if (n.isConnected && n.classList.contains('mx-d')) fit(n); });
  });
}
