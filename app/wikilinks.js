// Wikipedia-style answers: [[key terms]] become blue links with a summary card,
// and sentences that came from the web get [1] numbers that show their source.
const TERM = /\[\[([^\[\]|\n]{1,80})(?:\|([^\[\]\n]{1,80}))?\]\]/g;
/** A term the answer was cut off in: "… in the [[Chin Hi". */
const HALF_TERM = /\[\[([^\[\]|\n]{0,80})(?:\|[^\[\]\n]{0,80})?\]?$/;
const MARK = /〔(\d+(?:,\d+)*)〕/g;

/** Runs `fn` on the parts of Markdown outside code (``` blocks and `inline`), so code keeps its brackets. */
const outsideCode = (t, fn) => (t || '').split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/).map((p, i) => (i % 2 ? p : fn(p))).join('');

/** "[[shown|Title]]" → "shown". */
export const stripTerms = (t) => outsideCode(t, (p) => p.replace(TERM, '$1'));

/** Takes the [[terms]] out of a finished answer: the plain text and the list of terms. */
export function takeTerms(text) {
  const terms = []; const seen = new Set();
  for (const m of outsideCode(text, (p) => p).split(/```[\s\S]*?(?:```|$)|`[^`\n]*`/).join('\n').matchAll(TERM)) {
    const shown = m[1].trim(); const title = (m[2] || m[1]).trim();
    if (!seen.has(shown.toLowerCase())) { seen.add(shown.toLowerCase()); terms.push({ shown, title }); }
  }
  return { text: outsideCode(stripTerms(text), (p) => p.replace(HALF_TERM, '$1')), terms };
}

/**
 * An answer that is not whole, as it is shown: a mark that is open in its last line is closed ("**Fish" → "**Fish**"), and one with
 * nothing behind it yet is left out ("2. **" → nothing). Only for the screen. The app does the same (CutAnswer.kt).
 */
export function wholeEnd(text) {
  if ((text.match(/^ {0,3}(?:```|~~~)/gm) || []).length % 2) return text;
  const at = text.lastIndexOf('\n') + 1, open = [];
  const line = text.slice(at).replace(/\[([^\[\]]*)\]\([^()\s]*$/, '$1').replace(/\[\d{0,3}$/, '').replace(/(~~[^~]+)~$/, '$1');
  const lead = /^(?:\s+|>|[-*+](?=\s|$)|\d{1,9}[.)](?=\s|$)|#{1,6}(?=\s|$))*/.exec(line)[0]; let body = line.slice(lead.length);
  for (const m of body.matchAll(/`+|\*{1,3}|~~/g)) {
    let mark = m[0]; const end = m.index + mark.length, code = open.at(-1)?.mark[0] === '`';
    if (code && open.at(-1).mark !== mark) continue;
    if (/\S/.test(body[m.index - 1] ?? ' ')) while (mark && open.length && mark.startsWith(open.at(-1).mark)) mark = mark.slice(open.pop().mark.length);
    if (!mark || mark[0] !== '`' && /\s/.test(body[end] ?? '')) continue;   // it closed one, or it is no mark: "3 * 4"
    if (mark === '***') open.push({ mark: '*', at: end - 3 }, { mark: '**', at: end - 2 }); else open.push({ mark, at: end - mark.length });
  }
  for (const { mark, at: from } of open.reverse()) body = body.slice(from + mark.length).trim() ? body.trimEnd() + mark : body.slice(0, from);
  return body.trim() ? text.slice(0, at) + lead + body : text.slice(0, at).trimEnd();
}

const TABLE_ROW = /^[\s>]*\|/;
/** Where a formula begins that has no end yet, or -1. Prices ("$5 and") are no formulas. */
function openFormula(text) {
  const hide = (m) => 'x'.repeat(m.length);
  const t = text.replace(/```[\s\S]*?```|`[^`\n]*`/g, hide).replace(/\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)/g, hide);
  const long = t.search(/\$\$|\\\[|\\\(/); if (long >= 0) return long;
  const at = t.lastIndexOf('\n') + 1, line = t.slice(at).replace(/\$(?=\S)[^$\n]+?\S?\$(?![A-Za-z0-9_$])/g, hide), one = line.lastIndexOf('$');
  if (one < 0 || /[\\$A-Za-z0-9_]/.test(line[one - 1] ?? ' ')) return -1;
  const rest = line.slice(one + 1);
  return /^[\s0-9]/.test(rest) || !/[\\^_=]/.test(rest) && /[^\s\\]{3,}\s+\S/.test(rest) ? -1 : at + one;
}
/**
 * An answer while it is being written, as it is shown: a table, a formula, a list sign or a link that has only begun waits until it can
 * be drawn, and open marks are closed. So no **, $ or | flashes by. The app does the same (CutAnswer.kt).
 */
export function whileWriting(text) {
  if ((text.match(/^ {0,3}(?:```|~~~)/gm) || []).length % 2) return text.replace(/\n {0,3}(?:`{1,2}|~{1,2})$/, '');
  let t = text.replace(HALF_TERM, '$1').replace(/\\$/, '').replace(/<\/?[A-Za-z]{0,10}$/, '');
  const formula = openFormula(t); if (formula >= 0) t = t.slice(0, formula);
  const at = t.lastIndexOf('\n') + 1, last = t.slice(at);
  if (TABLE_ROW.test(last) || !last && TABLE_ROW.test(t.slice(t.lastIndexOf('\n', at - 2) + 1))) {
    const rows = t.split('\n'); let first = rows.length - 1; while (first > 0 && TABLE_ROW.test(rows[first - 1])) first--;
    const whole = rows.length - 1 - first;   // rows that have their end
    t = rows.slice(0, whole < 2 ? first : -1).join('\n');
  } else if (/^\s*(?:\d{1,3}|-+|=+|[*_]+)\s*$/.test(last)) t = t.slice(0, at).trimEnd();
  return wholeEnd(t);
}

/** Puts 〔1,2〕 marks after each cited sentence; the numbers are the answer's sources (1-based). */
export function markCites(text, cites, sources) {
  if (!cites?.length || !sources?.length) return text;
  const num = (u) => sources.findIndex((s) => s.url === u) + 1;
  const at = new Map();
  let from = 0;
  for (const c of cites) {
    const seg = stripTerms(c.text).trim(); if (!seg) continue;
    let i = text.indexOf(seg, from); if (i < 0) i = text.indexOf(seg); if (i < 0) continue;
    const end = i + seg.length; from = end;
    const ns = [...new Set(c.urls.map(num).filter((n) => n > 0))]; if (!ns.length) continue;
    at.set(end, [...new Set([...(at.get(end) || []), ...ns])].sort((a, b) => a - b));
  }
  let out = text;
  for (const end of [...at.keys()].sort((a, b) => b - a)) {
    // Never inside a code block.
    const before = out.slice(0, end);
    if ((before.match(/```/g) || []).length % 2) continue;
    out = before + '〔' + at.get(end).join(',') + '〕' + out.slice(end);
  }
  return out;
}

/** Turns the marks into [1] buttons and the terms into links, inside a rendered answer. */
export function decorate(body, m, A) {
  if (MARK.test(body.innerHTML)) {
    MARK.lastIndex = 0;
    body.innerHTML = body.innerHTML.replace(MARK, (_, ns) => ns.split(',').map((n) => `<sup class="cite"><button type="button" data-n="${n}">${n}</button></sup>`).join(''));
  }
  for (const t of m.terms || []) linkFirst(body, t);
  body.addEventListener('click', (e) => {
    const c = e.target.closest('.cite button');
    if (c) { e.preventDefault(); e.stopPropagation(); return citeCard(+c.dataset.n, m, A); }
    const w = e.target.closest('a.wl');
    if (w) { e.preventDefault(); e.stopPropagation(); return termCard(w.dataset.shown, w.dataset.title, A); }
  });
}

function linkFirst(body, t) {
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => n.parentElement.closest('a, code, pre, h1, h2, h3, h4, th, .cite, .tbl-head') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const i = n.data.indexOf(t.shown); if (i < 0) continue;
    const rest = n.splitText(i); rest.splitText(t.shown.length);
    const a = document.createElement('a'); a.className = 'wl'; a.href = '#'; a.dataset.shown = t.shown; a.dataset.title = t.title; a.textContent = t.shown;
    rest.replaceWith(a); return;
  }
}

/** A cited sentence without Markdown marks, for the source card. */
const plain = (t) => stripTerms(t).replace(/\*\*|__|`|^#+\s*|^[-*]\s+|^\d+\.\s+/gm, '').trim();

const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

function citeCard(n, m, A) {
  const L = A.L; const src = m.sources?.[n - 1]; if (!src) return;
  const said = (m.cites || []).filter((c) => c.urls.includes(src.url)).map((c) => plain(c.text)).slice(0, 3);
  const h = hostOf(src.url);
  const w = document.createElement('div'); w.className = 'cite-card';
  w.innerHTML = `<div class="cc-n">[${n}]</div>
    <a class="cc-src" href="${A.esc(src.url)}" target="_blank" rel="noopener"><img src="https://icons.duckduckgo.com/ip3/${encodeURIComponent(h)}.ico" alt="" onerror="this.style.visibility='hidden'"><span><b>${A.esc(src.title || h)}</b><small>${A.esc(h)}</small></span><i>↗</i></a>
    ${said.length ? `<div class="cc-why"><span>${A.esc(L('What this source supports', 'ဒီ source က ထောက်ခံတဲ့ စာကြောင်း', 'Hih source in a panpih'))}</span>${said.map((s) => `<q>${A.esc(s)}</q>`).join('')}</div>` : ''}
    <p class="muted cc-note">${A.esc(L('Check the page yourself for anything important.', 'အရေးကြီးတာကို စာမျက်နှာမှာ ကိုယ်တိုင် ပြန်စစ်ပါ။', 'A thupi te nangma mahmah in en kik in.'))}</p>`;
  A.openSheet(w, 'cite-sheet');
}

async function summary(lang, title) {
  const r = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
  if (!r.ok) return null;
  const d = await r.json();
  return d?.extract ? d : null;
}

async function termCard(shown, title, A) {
  const L = A.L;
  const w = document.createElement('div'); w.className = 'term-card';
  w.innerHTML = `<h3>${A.esc(shown)}</h3><div class="tc-body"><span class="shimmer">${A.esc(L('Loading…', 'ဖွင့်နေပါတယ်…', 'Hong lai…'))}</span></div>`;
  const ask = document.createElement('button'); ask.className = 'btn dark tc-ask';
  ask.textContent = L(`Ask Zolai GPT about ${shown}`, `${shown} အကြောင်း Zolai GPT ကို မေးမယ်`, `${shown} tungtang Zolai GPT dong`);
  ask.onclick = () => { A.closeSheet(); A.send(L(`Tell me more about ${shown}.`, `${shown} အကြောင်း ပိုပြောပြပါ။`, `${shown} tungtang hilh beh in.`)); };
  A.openSheet(w, 'term-sheet');
  let d = null;
  try {
    if (A.lang() === 'my') d = await summary('my', shown).catch(() => null);
    d ||= await summary('en', title);
  } catch { /* offline */ }
  const box = w.querySelector('.tc-body');
  if (!d) box.innerHTML = `<p class="muted">${A.esc(L('No Wikipedia page found for this.', 'Wikipedia စာမျက်နှာ မတွေ့ပါ။', 'Wikipedia ah mu lo.'))}</p>`;
  else {
    const url = d.content_urls?.mobile?.page || d.content_urls?.desktop?.page || '';
    box.innerHTML = `${d.thumbnail?.source ? `<img class="tc-img" src="${A.esc(d.thumbnail.source)}" alt="">` : ''}
      ${d.description ? `<p class="tc-desc">${A.esc(d.description)}</p>` : ''}<p class="tc-text">${A.esc(d.extract)}</p>
      ${url ? `<a class="tc-wiki" href="${A.esc(url)}" target="_blank" rel="noopener">${A.esc(L('Read on Wikipedia', 'Wikipedia မှာ ဖတ်ရန်', 'Wikipedia ah sim'))} ↗</a>` : ''}`;
  }
  w.append(ask);
}
