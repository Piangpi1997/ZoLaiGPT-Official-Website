// The app's one colour: the accent, the chat, the settings and the pet's fur always match, wherever you choose it (the pet's
// room or Profile > Chat colour). The same list as Android's brand/Theme.kt (ChatTint) and feature/avatar/PetColour.kt.
// key, accent light, accent dark, fur in a picture, its name in the pet engine (zolai-pet3.js, COLORS), the pet whose bow and cap go with it, names
export const TINTS = [
  ['purple', '#6e4aff', '#a48bff', '#6e4aff', '', '', ['Original', 'မူလ', 'Original']],
  ['black', '#2b2733', '#d9d5e3', '#3a3444', 'black', 'puffy', ['Black', 'အနက်', 'Vom']],
  ['brown', '#8d4b1f', '#d8914f', '#b86402', 'brown', 'zozo', ['Brown', 'အညို', 'Brown']],
  ['red', '#d02a1e', '#ff6a57', '#fb3116', 'red', 'pumpum', ['Red', 'အနီ', 'San']],
  ['orange', '#c75300', '#ff9142', '#fb7215', 'orange', 'koko', ['Orange', 'လိမ္မော်', 'Lemmo']],
  ['amber', '#a86200', '#ffb23e', '#faa115', 'amber', 'koko', ['Amber', 'လိမ္မော်ဝါ', 'Amber']],
  ['gold', '#8c6a00', '#ffdb57', '#facd15', 'gold', 'sunny', ['Yellow', 'အဝါ', 'Kham']],
  ['green', '#1b8439', '#2fe07a', '#06dd5d', 'green', 'puffy', ['Green', 'အစိမ်း', 'Hing']],
  ['teal', '#00807a', '#2cdcc8', '#05d9c2', 'teal', 'mintu', ['Teal', 'စိမ်းပြာ', 'Hing-dum']],
  ['blue', '#1a73e8', '#4c9bff', '#1473fa', 'blue', 'bubu', ['Blue', 'အပြာ', 'Dum']],
  ['violet', '#8a24db', '#b768ff', '#9c19fc', 'violet', 'zozo', ['Purple', 'ခရမ်း', 'Sanmuam']],
  ['rose', '#d01e7f', '#ff5fb8', '#fc18a0', 'rose', 'rosy', ['Pink', 'ပန်းရောင်', 'Pakpi']],
  ['graphite', '#62646e', '#c3c5cf', '#9b9ba9', 'graphite', 'puffy', ['Grey', 'မီးခိုး', 'Meikhu']],
  // Two more with Ultra; the fur takes the nearest colour.
  ['royal', '#7b2cbf', '#c77dff', '#9c19fc', 'violet', 'zozo', ['Royal ✦', 'Royal ✦', 'Royal ✦'], true],
  ['emerald', '#0b8a6a', '#5fe0b5', '#05d9c2', 'teal', 'mintu', ['Emerald ✦', 'Emerald ✦', 'Emerald ✦'], true],
].map(([key, light, dark, fur, pet, suit, names, ultra]) => ({ key, light, dark, fur, pet, suit, names, ultra: !!ultra }));

const KEY = 'zgapp-tint';
/** The colour that is chosen. */
export function tint() {
  let k = 'purple'; try { k = JSON.parse(localStorage.getItem(KEY) || '"purple"'); } catch { /* the original look */ }
  return TINTS.find((t) => t.key === k) || TINTS[0];
}
/** Chooses a colour for everything; whoever shows a pet or a colour hears "zg-tint". */
export function chooseTint(key) {
  try { localStorage.setItem(KEY, JSON.stringify(key)); } catch { /* private mode */ }
  applyTint(); dispatchEvent(new Event('zg-tint'));
}

// The fur of each pet in the pictures that come with the app. Puffy is white with dark eyes; in a colour it has white eyes, so its face has a second picture, in blue.
const FUR = { koko: 'fa7215', zozo: '9b18fb', mintu: '0aeab2', sunny: 'f9c114', rosy: 'fb17a0', lavi: 'c855fc', bubu: '1373f9', pumpum: 'f73117', puffy: 'e0d3ed', puffy2: '167cfa' }, STEM = '0a9a3c';
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16) / 255);
/** Turns the fur into the colour: greys, white eyes and shadows stay as they are, and Pumpum keeps its green stem (the same sums as PetColour.matrix on Android). */
export function furMatrix(pet, fur) {
  const to = rgb(fur); if (pet === 'puffy') return [[to[0], 0, 0], [0, to[1], 0], [0, 0, to[2]]];
  const a = rgb(FUR[pet]), b = [1, 1, 1], c = pet === 'pumpum' ? rgb(STEM) : [a[1] - a[2], a[2] - a[0], a[0] - a[1]];
  const x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], r = x(b, c), d = a[0] * r[0] + a[1] * r[1] + a[2] * r[2];
  const back = [r, x(c, a), x(a, b)].map((v) => v.map((n) => n / d));
  return [0, 1, 2].map((i) => [0, 1, 2].map((j) => to[i] * back[0][j] + back[1][j] + (pet === 'pumpum' ? c[i] : 0) * back[2][j]));
}
/** The filter for a picture of the pet (its own address, /app/pets/real/koko-face.webp), or ''. */
export const furFilter = (src) => { const m = tint().pet && /\/pets\/real\/(\w+)-/.exec(src); return m && FUR[m[1]] ? `url(#fur-${m[1]})` : ''; };

/** The page's own colours, and the filters that recolour every picture of a pet on it. */
export function applyTint() {
  const t = tint(), root = document.documentElement;
  if (t.key === 'purple') { delete root.dataset.tint; root.style.removeProperty('--tl'); root.style.removeProperty('--td'); root.style.removeProperty('--fur'); }
  else { root.dataset.tint = t.key; root.style.setProperty('--tl', t.light); root.style.setProperty('--td', t.dark); root.style.setProperty('--fur', t.fur); }
  let box = document.getElementById('fur');
  if (!t.pet) { box?.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'fur'; box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; (document.body || root).append(box); }
  const pets = Object.keys(FUR);
  box.innerHTML = `<svg width="0" height="0">${pets.map((p) => `<filter id="fur-${p}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${furMatrix(p, t.fur).map((r) => r.map((n) => n.toFixed(4)).join(' ') + ' 0 0').join(' ')} 0 0 0 1 0"/></filter>`).join('')}</svg><style>${pets.map((p) => `img[src*="/pets/real/${p}-"]{filter:url(#fur-${p})}`).join('')}</style>`;
}

/** The dots to choose with: in the pet's room and on the colour page. own: the pet whose colour the first dot shows. */
export function colourDots(L, own, ultra) {
  const box = document.createElement('div'), first = '#' + (FUR[own] || FUR.koko); box.className = 'tint-grid'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', L('Colour', 'အရောင်', 'Rong'));
  const bright = (h) => { const [r, g, b] = rgb(h); return .3 * r + .59 * g + .11 * b > .7; };
  const draw = () => {
    const now = tint();
    box.innerHTML = TINTS.filter((t) => !t.ultra || ultra || t === now).map((t) => `<button type="button" role="radio" data-k="${t.key}" aria-checked="${t === now}" class="${t === now ? 'on' : ''}${bright(t.fur) ? ' bright' : ''}"><span style="--c:${t.ultra ? t.light : t.fur}${t.pet ? '' : `;background:linear-gradient(135deg,${first} 50%,var(--c) 50%)`}">${t === now ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</span><small>${L(...t.names)}</small></button>`).join('');
  };
  box.onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; try { navigator.vibrate?.(8); } catch { /* no */ } const k = b.dataset.k; chooseTint(k); draw(); box.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }); };
  draw(); return { box, draw };
}
