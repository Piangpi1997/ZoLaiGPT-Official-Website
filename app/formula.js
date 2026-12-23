// A formula as one line of ordinary letters, for Copy and Share: ½mv², (a + b)/2, √(b² − 4ac). KaTeX reads it; where a
// space or a bracket stands is decided as in the Android app (feature/chat/Maths.kt, TexLine). A list of school formulas
// checks both (tools/markdown/formulas.json in the app's repository).
const pairs = (s) => { const c = [...s], o = {}; for (let i = 0; i < c.length; i += 2) o[c[i]] = c[i + 1]; return o; };
export const RAISED = pairs('0⁰1¹2²3³4⁴5⁵6⁶7⁷8⁸9⁹+⁺−⁻-⁻=⁼(⁽)⁾aᵃbᵇcᶜdᵈeᵉfᶠgᵍhʰiⁱjʲkᵏlˡmᵐnⁿoᵒpᵖrʳsˢtᵗuᵘvᵛwʷxˣyʸzᶻTᵀ′′**');
export const LOWERED = pairs('0₀1₁2₂3₃4₄5₅6₆7₇8₈9₉+₊−₋-₋=₌(₍)₎aₐeₑhₕiᵢjⱼkₖlₗmₘnₙoₒpₚrᵣsₛtₜuᵤvᵥxₓ');
const VULGAR = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/5': '⅕', '2/5': '⅖', '3/5': '⅗', '4/5': '⅘', '1/6': '⅙', '5/6': '⅚', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞' };
const DOUBLE = pairs('RℝNℕZℤQℚCℂPℙHℍ'), USUAL = pairs('⋅·∣|ϵεϕφ⟶→⟵←⟹⇒⟸⇐⟺⇔⟷↔⟼↦⋯…');
const MARK = { bar: '\u0305', vec: '\u20D7', hat: '\u0302', tilde: '\u0303', dot: '\u0307', ddot: '\u0308', cancel: '\u0336' };
const ACCENT = { bar: 'bar', vec: 'vec', overrightarrow: 'vec', hat: 'hat', widehat: 'hat', tilde: 'tilde', widetilde: 'tilde', dot: 'dot', ddot: 'ddot', cancel: 'cancel', bcancel: 'cancel', xcancel: 'cancel', sout: 'cancel' };
const LIMITS = ['lim', 'lim sup', 'lim inf', 'max', 'min', 'sup', 'inf', 'det', 'gcd', 'Pr'];
/** What a sign does decides the space around it. */
const [WORD, BIG, PLUS, EQUALS, OPEN, CLOSE, COMMA, NAME] = ['word', 'big', 'plus', 'equals', 'open', 'close', 'comma', 'name'];
const ROLE = { bin: PLUS, mbin: PLUS, rel: EQUALS, mrel: EQUALS, open: OPEN, mopen: OPEN, close: CLOSE, mclose: CLOSE, punct: COMMA, mpunct: COMMA };

/** \ce{2H2 + O2 -> 2H2O} in ordinary LaTeX: small numbers behind a letter, charges, arrows. */
export const chemistry = (tex) => tex.replace(/\\ce\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, s) => `\\mathrm{${s.replace(/<=>|<->|->|<-|\^\{?([0-9+-]+)\}?|([A-Za-z)\]])_?([0-9]+)|(?<=[A-Za-z0-9)\]])([+-]+)(?=[\s)\]]|$)|\s\+\s|\s+/g,
  (m, up, letter, n, charge) => (m === '->' ? '\\rightarrow ' : m === '<-' ? '\\leftarrow ' : m[0] === '<' ? '\\rightleftharpoons ' : letter ? `${letter}_{${n}}` : up || charge ? `^{${up || charge}}` : m.includes('+') ? '+' : ''))}}`);

// ---------- KaTeX's tree → a small tree: {t, role} a sign · {row} · {em} a space · {top, bottom, bar} · {root, index}
// · {base, up, down, limits} · {left, body, right} · {rows, lines, left, right} · {over, mark} ----------
const EMPTY = { row: [] }, names = {};
const isSign = (x) => x.t != null, digit = (c) => /^\p{Nd}/u.test(c || '');
/** \times → × */
function letter(name) {
  if (name.length === 1 ? name !== '-' && name !== '*' : name[0] !== '\\') return USUAL[name] || name;
  names[name] ??= (/<m[ion][^>]*>([^<]+)</.exec(window.katex.renderToString(name, { output: 'mathml', throwOnError: false, strict: 'ignore' })) || ['', name.slice(1)])[1].replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&');
  return USUAL[names[name]] || names[name];
}
const sign = (t, role = WORD, n) => ({ t, role, at: n?.loc });
const fence = (d) => (!d || d === '.' ? '' : { '<': '⟨', '>': '⟩', '\\|': '‖', '\\Vert': '‖' }[d] || letter(d));
/** The letters of \text{…} and of a name. */
const words = (n) => (Array.isArray(n) ? n.map(words).join('') : n.body != null ? words(n.body) : n.text ? (/^(\\ |\\space|~)$/.test(n.text) ? ' ' : letter(n.text)) : n.dimension ? ' ' : '');
const foreign = (c) => { const n = c.codePointAt(0); return n > 0x2AF && !(n >= 0x370 && n <= 0x3FF) && !(n >= 0x2000 && n <= 0x2BFF) && /^[\p{L}\p{M}]/u.test(c); };

function read(n) {
  if (!n) return EMPTY;
  if (Array.isArray(n)) return row(n);
  const inner = () => read(n.body);
  switch (n.type) {
    case 'mathord': case 'textord': return sign(letter(n.text), WORD, n);
    case 'atom': return sign(letter(n.text), /[!?]/.test(n.text) ? WORD : ROLE[n.family] || WORD, n);
    case 'spacing': return { em: .3 };
    case 'kern': return { em: n.dimension.number / (n.dimension.unit === 'mu' ? 18 : 1) };
    case 'text': return sign(words(n.body));
    case 'font': { const x = inner(); return n.font === 'mathbb' && isSign(x) ? sign(DOUBLE[x.t] || x.t, x.role) : x; }
    // {,} is a comma inside a number, without a space.
    case 'ordgroup': { const x = inner(); return isSign(x) && x.role === COMMA ? sign(x.t) : x; }
    case 'mclass': { const x = inner(); return isSign(x) && x.role !== BIG && x.role !== NAME ? sign(x.t, ROLE[n.mclass] || x.role) : x; }
    case 'op': return n.body ? inner() : n.symbol ? sign(letter(n.name), BIG) : sign(n.name.slice(1), NAME);
    case 'operatorname': return sign(words(n.body), NAME);
    case 'genfrac': return { top: read(n.numer), bottom: read(n.denom), bar: n.hasBarLine };
    case 'sqrt': return { root: inner(), index: n.index && read(n.index) };
    case 'supsub': {
      const base = n.base ? read(n.base) : EMPTY, up = n.sup && read(n.sup), down = n.sub && read(n.sub);
      // 90^\circ is 90°.
      if (!down && up?.t === '∘') return base === EMPTY ? sign('°') : { row: [base, sign('°')] };
      return { base, up, down, limits: (base.role === BIG && !'∫∬∭∮'.includes(base.t)) || (base.role === NAME && LIMITS.includes(base.t)) || base.mark === 'brace' };
    }
    case 'accent': return { over: read(n.base), mark: ACCENT[n.label.slice(1)] };
    case 'overline': return { over: inner(), mark: 'bar' };
    case 'horizBrace': return { over: read(n.base), mark: 'brace' };
    case 'enclose': return { over: inner(), mark: ACCENT[n.label.slice(1)] };
    case 'leftright': { const a = n.body.length === 1 && n.body[0].type === 'array' ? read(n.body[0]) : null; return a ? { ...a, left: fence(n.left), right: fence(n.right) } : { left: fence(n.left), body: inner(), right: fence(n.right) }; }
    case 'middle': return sign(fence(n.delim));
    case 'delimsizing': return sign(fence(n.delim), ROLE[n.mclass] || WORD);
    case 'array': return { rows: n.body.map((r) => r.map(read)), lines: /^align/.test(n.colSeparationType || ''), left: '', right: '' };
    case 'xArrow': return { base: sign({ '\\xrightarrow': '⟶', '\\xleftarrow': '⟵', '\\xrightleftharpoons': '⇌' }[n.label] || '⟶', EQUALS), up: n.body && read(n.body), down: n.below && read(n.below), limits: true };
    case 'htmlmathml': return read(n.mathml);
    case 'mathchoice': return read(n.display);
    case 'tag': return { row: [inner(), { em: 1 }, sign(`(${words(n.tag)})`)] };
    case 'cr': return { cr: true };
    case 'phantom': case 'vphantom': case 'hphantom': case 'internal': case 'rule': return EMPTY;
    default: return n.body ? inner() : n.base ? read(n.base) : EMPTY;
  }
}
/** Neighbours in a row; the digits of a number and the letters of a Burmese word stay together. */
function row(list) {
  const parts = [];
  const open = (nodes) => { for (const n of nodes) {
    // \displaystyle and colours only wrap what follows them. A command KaTeX does not know comes in red: its name is a word.
    if (n.type === 'color' && /^\\[A-Za-z]/.test(words(n.body))) parts.push(sign(words(n.body).slice(1), NAME));
    else if (/^(styling|color|sizing)$/.test(n.type)) open(n.body);
    else { const x = read(n); if (x !== EMPTY || n.type === 'ordgroup') parts.push(x); }
  } };
  open(list);
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const x = parts[i], last = out.at(-1), one = isSign(x) ? x : x.base && isSign(x.base) && !x.limits ? x.base : null;
    // 1,000 is one number, 1, 2, 3 are three: KaTeX leaves the empty space out, but says where each sign stood.
    const next = parts[i + 1]?.t != null ? parts[i + 1] : parts[i + 1]?.base, beside = (a, b) => !a?.at || !b?.at || a.at.end === b.at.start;
    const number = last && isSign(last) && digit(last.t) && one && (digit(one.t) || (one === x && /^[.,]$/.test(x.t) && digit(next?.t) && (x.role === WORD || beside(x, next))));
    const word = last && isSign(last) && last.role === WORD && one && one.role === WORD && foreign(last.t) && foreign(one.t);
    if (!number && !word) { out.push(x); continue; }
    out.pop(); const t = { ...sign(last.t + one.t), at: one.at }; out.push(one === x ? t : { ...x, base: t });
  }
  return out.length === 1 ? out[0] : { row: out };
}

// ---------- The tree → one line ----------
const role = (x) => (isSign(x) ? x.role : x.base ? role(x.base) : x.over ? role(x.over) : x.body ? OPEN : WORD);
/** The space between two neighbours: 0 none (2ab), 1 thin (sin x), 2 around +, 3 around =. */
function gaps(parts) {
  const roles = [];
  for (const x of parts) {
    const r = role(x), last = roles.at(-1);
    // A sign with nothing to add to is the sign of a number: −b, = −3.
    roles.push(r === PLUS && (!last || [PLUS, EQUALS, COMMA, NAME, BIG].includes(last) || (last === OPEN && !parts[roles.length - 1].body)) ? WORD : r);
  }
  return parts.map((x, i) => {
    if (!i || x.em != null || parts[i - 1].em != null) return 0;
    const a = roles[i - 1], b = roles[i];
    if (a === EQUALS || b === EQUALS) return 3;
    if (a === PLUS || b === PLUS) return 2;
    if (a === COMMA) return 1;
    if (a === NAME || a === BIG) return [OPEN, CLOSE, COMMA].includes(b) ? 0 : 1;
    if (b === NAME || b === BIG) return a === WORD || a === CLOSE || parts[i - 1].body ? 1 : 0;
    return 0;
  });
}
const plain = (x) => (isSign(x) ? x.t : x.row ? x.row.map(plain).join('') : x.base && x.up && !x.down && /^′+$/.test(plain(x.up)) ? plain(x.base) + plain(x.up) : '?');
/** One number, letter or word: needs no bracket after √ or beside /. */
const single = (x) => (isSign(x) ? !/\s/.test(x.t) : x.row ? x.row.length === 1 && single(x.row[0]) : x.over ? single(x.over) : !!(x.body || x.root));
/** Needs brackets above a slash: a sum or a function does (outside its own brackets), a product does not. */
function sums(x) {
  if (isSign(x)) return /\s/.test(x.t);
  if (!x.row) return !!x.top;
  const g = gaps(x.row); let open = 0;
  return x.row.some((p, i) => { const r = role(p); if (isSign(p)) open += r === OPEN ? 1 : r === CLOSE ? -1 : 0; return open <= 0 && (g[i] >= 2 || r === NAME || r === BIG); });
}
/** (4/3)πr³ and not 4/3πr³: a fraction with a slash beside something it is multiplied with. */
function isFactor(parts, g, i) {
  if (!parts[i].bar || VULGAR[`${plain(parts[i].top)}/${plain(parts[i].bottom)}`]) return false;
  const next = parts.slice(i + 1).find((x) => x.em == null), last = parts[i - 1];
  if (next && g[i + 1] < 2 && [WORD, NAME, BIG, OPEN].includes(role(next)) && !(isSign(next) && /^[.!%°]/.test(next.t))) return true;
  if (!last || g[i] >= 2 || (last.base && last.limits)) return false;
  const r = role(last);
  return r === WORD ? !(isSign(last) && digit([...last.t].at(-1))) && last.em == null : r === CLOSE || r === NAME || (r === OPEN && !!last.body);
}

/** LaTeX as one line. Without KaTeX (it did not load) or when it cannot read it: the words without \ and { }. */
export function line(tex) {
  let list; try { list = window.katex.__parse(chemistry(tex), { displayMode: true, throwOnError: false, strict: 'ignore' }); } catch { return tex.replace(/\\([A-Za-z]+)/g, '$1 ').replace(/[\\${}]/g, '').replace(/ {2,}/g, ' ').trim(); }
  let out = '', small = 0;
  const space = () => { if (out && !/\s$/.test(out)) out += ' '; }, bracket = (x) => { out += '('; put(x); out += ')'; };
  const part = (x) => { const keep = out; out = ''; small++; put(x); small--; const s = out; out = keep; return s; };
  const level = (x, up) => { const s = part(x), bare = [...s.replace(/\s/g, '')], T = up ? RAISED : LOWERED; out += bare.every((c) => T[c]) ? bare.map((c) => T[c]).join('') : (up ? '^' : '_') + ([...s].length === 1 ? s : `(${s})`); };
  function put(x) {
    if (isSign(x)) out += x.t;
    else if (x.row) { const g = gaps(x.row); x.row.forEach((p, i) => { if (g[i] && (!small || g[i] === 1) && !(g[i] === 1 && /[−+±]$/.test(out))) space(); if (p.top && isFactor(x.row, g, i)) bracket(p); else put(p); }); }
    else if (x.em != null) { if (x.em >= .16) space(); }
    else if (x.top) frac(x);
    else if (x.root) { if (x.index) level(x.index, true); out += '√'; if (single(x.root)) put(x.root); else bracket(x.root); }
    else if (x.base) {
      put(x.base); const under = x.base.mark === 'brace' && (x.up || x.down);
      if (under) { space(); bracket(under); } else { if (x.down) level(x.down, false); if (x.up) level(x.up, true); }
    } else if (x.rows) { out += x.left; x.rows.forEach((r, i) => { if (i) out += x.lines ? '\n' : '; '; r.forEach((c, k) => { if (k) { if (x.lines) space(); else out += ', '; } put(c); }); }); out += x.right; }
    else if (x.body) { out += x.left; put(x.body); out += x.right; }
    else if (x.over) {
      const m = MARK[x.mark], w = plain(x.over);
      if (!m || w.includes('?')) put(x.over); else out += x.mark === 'bar' || x.mark === 'cancel' ? [...w].map((c) => c + m).join('') : w + m;
    }
  }
  function frac(x) {
    if (!x.bar) { out += 'C('; put(x.top); out += ', '; put(x.bottom); out += ')'; return; }
    const whole = VULGAR[`${plain(x.top)}/${plain(x.bottom)}`]; if (whole) { out += whole; return; }
    if (digit(out.at(-1))) out += ' ';
    if (sums(x.top)) bracket(x.top); else put(x.top);
    out += '/';
    // dy/dx, Δx/Δt and f(x)/g(x) have one thing below the line; 1/(2a) has not.
    const b = x.bottom, two = b.row?.length === 2 && ['d', 'Δ', '∂', 'δ'].includes(plain(b.row[0])) && (single(b.row[1]) || b.row[1].base);
    if (single(b) || two || (b.row && /^[fghFGHP]′*\([^()]*\)$/.test(plain(b))) || (b.base && !sums(b))) put(b); else bracket(b);
  }
  const lines = [[]]; for (const n of list) if (n.type === 'cr') lines.push([]); else lines.at(-1).push(n);
  lines.forEach((l, i) => { if (i) out += '\n'; put(row(l)); });
  return out.trim();
}
