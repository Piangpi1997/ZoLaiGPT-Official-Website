// Maths in answers: LaTeX between $$…$$, \[…\], \(…\) or $…$ is kept away from Markdown,
// then drawn with KaTeX (loaded only when an answer has maths).
const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]*`)/g;
const MATH = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<![\\$\w])\$(?=\S)([^$\n]+?)(?<=\S)\$(?![\w$])/g;
const TOKEN = (i) => `ZGMX${i}XMGZ`;

/** Returns the text with maths replaced by tokens, and the list of formulas. */
export function protectMath(text) {
  const items = [];
  if (!/\$|\\\(|\\\[/.test(text)) return { text, items };
  const out = text.split(CODE).map((part, i) => {
    if (i % 2) return part; // code stays as it is
    return part.replace(MATH, (all, d1, d2, i1, i2) => {
      const tex = d1 ?? d2 ?? i1 ?? i2; const display = d1 != null || d2 != null;
      // A lone $…$ must look like maths, so prices such as "$5 and $10" stay text.
      if (i2 != null && !/[\\^_=]|^[a-zA-Z]$/.test(i2)) return all;
      items.push({ tex: tex.trim(), display });
      return display ? `\n\n${TOKEN(items.length - 1)}\n\n` : TOKEN(items.length - 1);
    });
  }).join('');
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
function load() {
  if (window.katex) return Promise.resolve(window.katex);
  ready ||= new Promise((ok) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/app/vendor/katex/katex.min.css'; document.head.append(css);
    const s = document.createElement('script'); s.src = '/app/vendor/katex/katex.min.js'; s.onload = () => ok(window.katex); s.onerror = () => ok(null); document.head.append(s);
  });
  return ready;
}

/** Draws every formula placeholder inside `root`. */
export function renderMath(root) {
  const list = root.querySelectorAll('.mx:not(.mx-on)'); if (!list.length) return;
  load().then((k) => {
    if (!k) return;
    for (const n of list) {
      try { k.render(n.dataset.tex, n, { displayMode: n.classList.contains('mx-d'), throwOnError: false, output: 'html' }); n.classList.add('mx-on'); } catch {}
    }
  });
}
