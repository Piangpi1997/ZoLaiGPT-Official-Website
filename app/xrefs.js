// Cross references for a verse: a small map of linked verses (tap to jump) and a list with the verse texts.
// Made once per verse on the server, then shared from its cache for everyone.

/**
 * @param A helpers (api, esc, el, openSheet, closeSheet, toast, t, lang)
 * @param o { version, book, chapter, verse, ref, name(code), isNT(code), go(book, chapter, verseIndex) }
 */
export async function openCrossRefs(A, o) {
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const w = document.createElement('div'); w.className = 'xr-sheet';
  w.innerHTML = `<h3>${A.esc(o.ref)}</h3><div class="xr-sub">${A.esc(L('Cross references', 'ဆက်စပ် ကျမ်းချက်များ', 'Kizom Lai Siangtho'))}</div><div class="thinking"><span class="shimmer">${A.esc(L('Finding linked verses…', 'ဆက်စပ်ကျမ်းချက် ရှာနေ…', 'Zong lai…'))}</span></div>`;
  A.openSheet(w, 'tall');
  const language = { en: 'en', my: 'my', zom: 'ctd' }[A.lang()] || 'en';
  let refs;
  try {
    const r = await A.api('/bible/xrefs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ version: o.version, book: o.book, chapter: o.chapter, verse: o.verse, language }) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 402) { A.closeSheet(); A.toast(d.message || A.t('noCredits') || 'No credits'); A.openPlans?.(); return; }
    if (r.status === 404 && !d.error) throw new Error(L('Please update the server to use cross references.', 'Server update လိုပါတယ်။', 'Server update kul hi.'));
    if (!r.ok || !Array.isArray(d.refs)) throw new Error(d.message || A.t('failed'));
    refs = d.refs;
  } catch (e) {
    if (w.isConnected) w.querySelector('.thinking').outerHTML = `<p class="muted">${A.esc(e.message || A.t('failed'))}</p>`;
    return;
  }
  if (!w.isConnected) return;
  const label = (x) => `${o.name(x.book)} ${x.chapter}:${x.verse}${x.to ? '–' + x.to : ''}`;
  const short = (x) => `${o.name(x.book).replace(/\s+/g, ' ').slice(0, 6).trim()} ${x.chapter}:${x.verse}`;
  w.querySelector('.thinking').remove();
  if (!refs.length) { w.insertAdjacentHTML('beforeend', `<p class="muted">${A.esc(L('No cross references found.', 'ဆက်စပ်ကျမ်းချက် မတွေ့ပါ။', 'Mu lo hi.'))}</p>`); return; }

  // The map: this verse in the middle, linked verses around it (Old Testament one colour, New Testament another).
  const W = 340, H = 250, cx = W / 2, cy = H / 2 - 4, R = 92;
  const nodes = refs.map((x, i) => { const a = -Math.PI / 2 + (i / refs.length) * Math.PI * 2; return { x, i, px: cx + Math.cos(a) * R * 1.35, py: cy + Math.sin(a) * R }; });
  const svg = `<svg class="xr-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${A.esc(L('Map of linked verses', 'ဆက်စပ်ပုံ', 'Kizom map'))}">
    ${nodes.map((n) => `<line x1="${cx}" y1="${cy}" x2="${n.px}" y2="${n.py}"/>`).join('')}
    <g class="xr-c"><circle cx="${cx}" cy="${cy}" r="30"/><text x="${cx}" y="${cy + 4}">${A.esc(short({ book: o.book, chapter: o.chapter, verse: o.verse }))}</text></g>
    ${nodes.map((n) => `<g class="xr-n ${o.isNT(n.x.book) ? 'nt' : 'ot'}" data-i="${n.i}" tabindex="0"><circle cx="${n.px}" cy="${n.py}" r="22"/><text x="${n.px}" y="${n.py + 4}">${A.esc(short(n.x))}</text></g>`).join('')}
  </svg>
  <div class="xr-key"><span class="ot">${A.esc(L('Old Testament', 'ဓမ္မဟောင်း', 'Thukhun Lui'))}</span><span class="nt">${A.esc(L('New Testament', 'ဓမ္မသစ်', 'Thukhun Thak'))}</span></div>`;
  const list = refs.map((x, i) => `<button class="xr-item ${o.isNT(x.book) ? 'nt' : 'ot'}" data-i="${i}"><div class="xr-top"><b>${A.esc(label(x))}</b>${x.theme ? `<span class="xr-theme">${A.esc(x.theme)}</span>` : ''}</div><div class="xr-text">${A.esc(x.text)}</div>${x.why ? `<div class="xr-why">${A.esc(x.why)}</div>` : ''}</button>`).join('');
  w.insertAdjacentHTML('beforeend', svg + `<div class="xr-list">${list}</div>`);
  const go = (i) => { const x = refs[i]; if (!x) return; A.closeSheet(); o.go(x.book, x.chapter, x.verse - 1); };
  w.addEventListener('click', (e) => { const t = e.target.closest('[data-i]'); if (t) go(+t.dataset.i); });
  w.addEventListener('keydown', (e) => { const t = e.target.closest('.xr-n'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(+t.dataset.i); } });
}
