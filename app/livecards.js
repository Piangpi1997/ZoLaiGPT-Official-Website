// Living cards: weather, exchange rates, crypto/stock prices and air quality shown as cards that
// refresh themselves when the chat is opened again ("Updated 2 min ago").
import { icon3 } from './icons3.js?v=134';
let A;
const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
const STALE = 10 * 60_000;
const busy = new Set();
const SKY = [[/thunder/, '⛈️'], [/snow/, '🌨️'], [/rain|drizzle|shower/, '🌧️'], [/fog/, '🌫️'], [/overcast/, '☁️'], [/partly|mostly clear/, '⛅'], [/clear/, '☀️']];
const sky = (s = '') => (SKY.find(([r]) => r.test(s)) || [, '🌡️'])[1];
const skyPic = (s) => icon3(sky(s));
const num = (n, d = 2) => (Number.isFinite(+n) ? (+n).toLocaleString('en-US', { maximumFractionDigits: Math.abs(+n) >= 100 ? 0 : d }) : '—');
const keyOf = (c) => c.kind + JSON.stringify(c.args || {});

export function initLiveCards(helpers) { A = helpers; }

/** The number people look at: the words of the answer may name it, and the card is renewed later. */
function headline({ kind, data: d }) {
  const say = (n, f) => (n != null && Number.isFinite(+n) ? f(+n) : null);
  switch (kind) {
    case 'crypto_price': return say(d?.price, (n) => '$' + num(n));
    case 'stock_price': return say(d?.price, (n) => num(n));
    case 'convert_currency': return say(d?.converted, (n) => `${num(n)} ${d.to || ''}`);
    case 'get_weather': return say(d?.now?.temp_c, (n) => num(n, 0) + '°C');
    case 'air_quality': return say(d?.us_aqi, (n) => 'AQI ' + num(n, 0));
    default: return null;
  }
}

/** Remember a card sent with an answer (one per kind + arguments, at most 3). */
export function addCard(m, d) {
  if (!d?.kind || !d.data) return;
  m.cards = (m.cards || []).filter((c) => keyOf(c) !== keyOf(d));
  m.cards.push({ kind: d.kind, args: d.args || {}, data: d.data, at: d.at || Date.now(), then: headline(d) });
  m.cards = m.cards.slice(-3);
}

function ago(at) {
  const s = Math.max(0, Math.round((Date.now() - at) / 1000));
  if (s < 60) return L('just now', 'ခုနက', 'tu-in');
  const m = Math.round(s / 60); if (m < 60) return L(`${m} min ago`, `${m} မိနစ်က`, `minit ${m} khit`);
  const h = Math.round(m / 60); if (h < 48) return L(`${h} h ago`, `${h} နာရီက`, `nai ${h} khit`);
  return new Date(at).toLocaleDateString();
}

function spark(points) {
  const v = points.map(Number).filter(Number.isFinite); if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), w = 120, h = 34, k = hi - lo || 1;
  const d = v.map((x, i) => `${(i / (v.length - 1)) * w},${h - 3 - ((x - lo) / k) * (h - 6)}`).join(' ');
  return `<svg class="lc-spark ${v[v.length - 1] >= v[0] ? 'up' : 'down'}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${d}" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
const chg = (p) => (Number.isFinite(+p) ? `<span class="lc-chg ${+p >= 0 ? 'up' : 'down'}">${+p >= 0 ? '▲' : '▼'} ${Math.abs(+p).toFixed(2)}%</span>` : '');

function inner(c) {
  const d = c.data || {}, e = A.esc;
  switch (c.kind) {
    case 'get_weather': return {
      title: d.place, src: d.source,
      html: `<div class="lc-big">${skyPic(d.now?.sky)} ${num(d.now?.temp_c, 0)}°C<small>${e(d.now?.sky || '')}</small></div>
        <div class="lc-sub">${e(L('Feels', 'ခံစားရ', 'Zak'))} ${num(d.now?.feels_c, 0)}° · ${icon3('💧')} ${num(d.now?.humidity, 0)}% · ${icon3('💨')} ${num(d.now?.wind_kmh, 0)} km/h</div>
        <div class="lc-days">${(d.days || []).slice(0, 5).map((x) => `<div><small>${e(new Date(x.date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short' }))}</small><span>${skyPic(x.sky)}</span><b>${num(x.max_c, 0)}°</b><small>${num(x.min_c, 0)}°${x.rain_chance ? ` · ${x.rain_chance}%` : ''}</small></div>`).join('')}</div>` };
    case 'convert_currency': return {
      title: `${d.from} → ${d.to}`, src: 'open.er-api.com',
      html: `<div class="lc-big">${num(d.converted)} <small>${e(d.to || '')}</small></div>
        <div class="lc-sub">${num(d.amount)} ${e(d.from || '')} · 1 ${e(d.from || '')} = ${num(d.rate, 4)} ${e(d.to || '')}</div>
        ${d.to === 'MMK' || d.from === 'MMK' ? `<div class="lc-note">${e(L('Official reference rate; market rates in Myanmar can differ.', 'တရားဝင် နှုန်းပါ၊ ပြင်ပဈေး ကွာနိုင်ပါတယ်။', 'Official rate; pualam man kibang lo thei.'))}</div>` : ''}` };
    case 'crypto_price': return {
      title: d.pair, src: 'Binance',
      html: `<div class="lc-row"><div><div class="lc-big">$${num(d.price)}</div><div class="lc-sub">${chg(d.change_24h_percent)} 24h · ${e(L('High', 'အမြင့်', 'Sang'))} ${num(d.high_24h)} · ${e(L('Low', 'အနိမ့်', 'Niam'))} ${num(d.low_24h)}</div></div>${spark((d.last_7_days || []).map((x) => x.close))}</div>` };
    case 'stock_price': return {
      title: d.symbol, src: 'Stooq',
      html: `<div class="lc-big">${num(d.price)}</div><div class="lc-sub">${chg(d.change_today_percent)} ${e(L('today', 'ယနေ့', 'tuni'))} · ${e(L('High', 'အမြင့်', 'Sang'))} ${num(d.high)} · ${e(L('Low', 'အနိမ့်', 'Niam'))} ${num(d.low)}</div><div class="lc-note">${e(L('Delayed price, not for trading.', 'နောက်ကျ ဈေးနှုန်းပါ။', 'Man nung zawh.'))}</div>` };
    case 'air_quality': {
      const a = +d.us_aqi, cls = a <= 50 ? 'good' : a <= 100 ? 'mid' : 'bad';
      return { title: d.place, src: 'Open-Meteo',
        html: `<div class="lc-big"><span class="lc-aqi ${cls}">${num(a, 0)}</span><small>AQI · ${e(d.level || '')}</small></div><div class="lc-sub">PM2.5 ${num(d.pm2_5, 1)} · PM10 ${num(d.pm10, 1)} · UV ${num(d.uv_index, 1)}</div>` };
    }
  }
  return null;
}

function draw(box, c, state = '') {
  const x = inner(c); if (!x) { box.remove(); return; }
  // The words of the answer keep the number of their own time: show both when it has moved since.
  const now = headline(c), moved = c.then && now && c.then !== now;
  box.innerHTML = `<div class="lc-head"><span class="lc-live"></span><b>${A.esc(x.title || '')}</b></div>${x.html}
    ${moved ? `<div class="lc-then">${A.esc(L(`When answered ${c.then} → now ${now}`, `ဖြေချိန်က ${c.then} → အခု ${now}`, `When answered ${c.then} → now ${now}`))}</div>` : ''}
    <div class="lc-foot"><span>${A.esc(state || L('Updated', 'Update', 'Update') + ' ' + ago(c.at))} · ${A.esc(x.src || '')}</span><button class="icon-btn lc-ref" aria-label="Refresh">↻</button></div>`;
}

async function refresh(box, c, save, quiet) {
  const k = keyOf(c); if (busy.has(k)) return; busy.add(k);
  box.classList.add('lc-busy'); if (!quiet) draw(box, c, L('Updating…', 'Update လုပ်နေ…', 'Update lai…'));
  try {
    const r = await A.api('/plugins/card', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: c.kind, args: c.args }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.data) { c.then ??= headline(c); c.data = d.data; c.at = d.at || Date.now(); save(); }
    else if (!quiet) A.toast(d.message || A.t('failed'));
  } catch { if (!quiet) A.toast(A.t('failed')); }
  busy.delete(k); box.classList.remove('lc-busy'); if (box.isConnected) draw(box, c);
}

/** The cards for an answer; stale ones refresh themselves in the background. */
export function cardsNode(m, save) {
  const wrap = document.createElement('div'); wrap.className = 'lcards';
  for (const c of m.cards || []) {
    const box = document.createElement('div'); box.className = 'lcard lc-' + c.kind;
    draw(box, c); if (!box.isConnected && !box.innerHTML) continue;
    box.addEventListener('click', (e) => { if (e.target.closest('.lc-ref')) refresh(box, c, save, false); });
    wrap.append(box);
    if (Date.now() - c.at > STALE && navigator.onLine !== false) setTimeout(() => refresh(box, c, save, true), 300);
  }
  return wrap.children.length ? wrap : null;
}
