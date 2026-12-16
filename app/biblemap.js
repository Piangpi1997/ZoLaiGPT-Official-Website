// Maps that move (roadmap K2): Bible journeys drawn on a real map, stop by stop, with the verse for each place.
// Map: Natural Earth (public domain), cut to the Bible lands; the same biblemap.json is in the Android app.
let data = null;
const NS = 'http://www.w3.org/2000/svg';
const load = () => (data ||= fetch('/app/biblemap.json?v=117').then((r) => r.json()));

export function openBibleMaps(A, go) {
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const w = document.createElement('div'); w.className = 'bm';
  w.innerHTML = `<h3>${A.esc(L('Bible maps', 'ကျမ်းစာ မြေပုံ', 'Lai Siangtho map'))}</h3>
    <div class="bm-chips"></div>
    <div class="bm-mode" role="group"><button data-k="then" class="on">${A.esc(L('Bible times', 'ကျမ်းစာ ခေတ်', 'Lai Siangtho hun'))}</button><button data-k="now">${A.esc(L('Today’s countries', 'ယနေ့ နိုင်ငံများ', 'Tu hun gamte'))}</button></div>
    <div class="bm-map"><p class="muted shimmer">${A.esc(L('Loading the map…', 'မြေပုံ ဖွင့်နေ…', 'Map hong lai…'))}</p></div>
    <div class="bm-ctl"><button class="bm-prev" aria-label="Back">‹</button><button class="btn dark bm-play"></button><button class="bm-next" aria-label="Next">›</button></div>
    <div class="bm-cap"></div><p class="muted bm-credit"></p>`;
  A.openSheet(w, 'tall');
  load().then((d) => {
    let j = d.journeys[0], at = 0, playing = false, timer = 0, svg = null, segs = [], dots = [], now = false;
    const chips = w.querySelector('.bm-chips'), box = w.querySelector('.bm-map'), cap = w.querySelector('.bm-cap'), play = w.querySelector('.bm-play');
    w.querySelector('.bm-credit').textContent = d.credit;
    const name = (x) => L(x.en, x.my, x.zom);
    d.journeys.forEach((x) => {
      const b = document.createElement('button'); b.textContent = name(x); b.style.setProperty('--c', x.color);
      b.onclick = () => { j = x; draw(); }; chips.append(b);
    });
    const setPlay = () => { play.textContent = playing ? L('Pause', 'ရပ်', 'Khawl') : at >= j.stops.length - 1 ? L('Play again', 'ပြန်ဖွင့်', 'Kik sim') : L('Play', 'ဖွင့်', 'Sim'); };
    function draw() {
      clearTimeout(timer); playing = false; at = 0;
      chips.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', d.journeys[i] === j));
      const lons = j.stops.map((s) => s.lon), lats = j.stops.map((s) => s.lat);
      const pad = (a, b) => Math.max(0.6, (b - a) * 0.18);
      let x0 = Math.min(...lons), x1 = Math.max(...lons), y0 = Math.min(...lats), y1 = Math.max(...lats);
      const px = pad(x0, x1), py = pad(y0, y1); x0 -= px; x1 += px; y0 -= py; y1 += py;
      const k = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
      // Keep a pleasant shape (about 4:3).
      let W = (x1 - x0) * k, H = y1 - y0;
      if (W / H < 1.25) { const add = (H * 1.25 - W) / k / 2; x0 -= add; x1 += add; W = (x1 - x0) * k; }
      else if (W / H > 1.6) { const add = (W / 1.6 - H) / 2; y0 -= add; y1 += add; H = y1 - y0; }
      const P = (lon, lat) => [((lon - x0) * k * 100).toFixed(1), ((y1 - lat) * 100).toFixed(1)];
      const pts = (s) => s.split(' ').map((p) => { const [a, b] = p.split(','); return P(+a, +b).join(','); }).join(' ');
      const unit = Math.max(W, H);
      svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${(W * 100).toFixed(1)} ${(H * 100).toFixed(1)}`); svg.classList.add('bm-svg');
      const add = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, v); svg.append(e); return e; };
      add('rect', { x: 0, y: 0, width: W * 100, height: H * 100, class: 'bm-sea' });
      d.land.forEach((r) => add('polygon', { points: pts(r), class: 'bm-land', 'stroke-width': unit * 0.25 }));
      d.lakes.forEach((r) => add('polygon', { points: pts(r), class: 'bm-sea' }));
      d.rivers.forEach((r) => add('polyline', { points: pts(r.line), class: 'bm-river', 'stroke-width': unit * 0.35 }));
      // Then and now: today's borders and country names over the same land.
      if (now && d.now) {
        d.now.borders.forEach((r) => add('polyline', { points: pts(r), class: 'bm-border', 'stroke-width': unit * 0.3, 'stroke-dasharray': `${unit * 1.2} ${unit * 0.8}` }));
        (j.now || []).forEach((c) => {
          if (c.lon < x0 || c.lon > x1 || c.lat < y0 || c.lat > y1) return;
          const [x, y] = P(c.lon, c.lat);
          const t = add('text', { x, y, 'font-size': unit * 3.6, 'text-anchor': 'middle', class: 'bm-country' }); t.textContent = A.lang() === 'my' ? c.my : c.en;
        });
      }
      segs = []; dots = [];
      for (let i = 1; i < j.stops.length; i++) {
        const a = P(j.stops[i - 1].lon, j.stops[i - 1].lat), b = P(j.stops[i].lon, j.stops[i].lat);
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        segs.push(add('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: j.color, 'stroke-width': unit * 1.1, 'stroke-linecap': 'round', 'stroke-dasharray': len, 'stroke-dashoffset': len, class: 'bm-seg' }));
      }
      const seen = new Set();
      j.stops.forEach((s, i) => {
        const [x, y] = P(s.lon, s.lat);
        const g = add('g', { class: 'bm-stop', 'data-i': i });
        const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', unit * 1.4); c.setAttribute('fill', j.color); g.append(c);
        if (!seen.has(s.name)) {
          seen.add(s.name);
          const t = document.createElementNS(NS, 'text'); t.setAttribute('x', +x + unit * 2.2); t.setAttribute('y', +y + unit * 1.2); t.setAttribute('font-size', unit * 4.2); t.textContent = s.name; g.append(t);
        }
        g.onclick = () => { stop(); show(i); };
        dots.push(g);
      });
      box.innerHTML = ''; box.append(svg);
      show(0); setPlay();
    }
    function show(i) {
      at = i;
      segs.forEach((s, k) => { s.style.transition = 'none'; s.setAttribute('stroke-dashoffset', k < i ? 0 : s.getAttribute('stroke-dasharray')); });
      dots.forEach((g, k) => g.classList.toggle('on', k === i));
      dots.forEach((g, k) => g.classList.toggle('past', k <= i));
      const s = j.stops[i];
      cap.innerHTML = `<div class="bm-when">${A.esc(L(j.en, j.my, j.zom))} · ${A.esc(j.when)} · ${i + 1}/${j.stops.length}</div>
        <b>${A.esc(s.name)}</b><p>${A.esc(s.text)}</p>${j.note ? `<p class="muted">${A.esc(j.note)}</p>` : ''}
        <button class="btn glass sm bm-read">${A.esc(L('Read', 'ဖတ်', 'Sim'))} ${A.esc(`${s.book} ${s.ch}:${s.v}`)}</button>`;
      cap.querySelector('.bm-read').onclick = () => { stop(); A.closeSheet(); go(s.book, s.ch); };
      // Tap a place: everything else that happened here, from the other journeys.
      const also = [];
      d.journeys.forEach((x) => x.stops.forEach((t, k) => { if (t.name === s.name && !(x === j && k === i)) also.push([x, k, t]); }));
      if (also.length) {
        const box2 = document.createElement('div'); box2.className = 'bm-also';
        box2.innerHTML = `<div class="bm-when">${A.esc(L('Also here', 'ဒီနေရာမှာ နောက်ထပ်', 'Hih mun ah zong'))}</div>`;
        also.forEach(([x, k, t]) => {
          const b = document.createElement('button'); b.style.setProperty('--c', x.color);
          b.innerHTML = `<b>${A.esc(name(x))}</b> · ${A.esc(t.text)} <span class="muted">${A.esc(`${t.book} ${t.ch}:${t.v}`)}</span>`;
          b.onclick = () => { j = x; draw(); show(k); };
          box2.append(b);
        });
        cap.append(box2);
      }
      setPlay();
    }
    function step() {
      if (!playing) return;
      if (at >= j.stops.length - 1) { playing = false; setPlay(); return; }
      const seg = segs[at];
      seg.style.transition = 'stroke-dashoffset 1.1s ease-in-out';
      requestAnimationFrame(() => seg.setAttribute('stroke-dashoffset', 0));
      timer = setTimeout(() => { show(at + 1); timer = setTimeout(step, 1300); }, 1150);
    }
    function stop() { playing = false; clearTimeout(timer); setPlay(); }
    play.onclick = () => { if (playing) { stop(); return; } if (at >= j.stops.length - 1) show(0); playing = true; setPlay(); step(); };
    w.querySelectorAll('.bm-mode button').forEach((b) => { b.onclick = () => {
      now = b.dataset.k === 'now'; w.querySelectorAll('.bm-mode button').forEach((x) => x.classList.toggle('on', x === b));
      const keep = at; draw(); show(keep);
    }; });
    w.querySelector('.bm-prev').onclick = () => { stop(); if (at > 0) show(at - 1); };
    w.querySelector('.bm-next').onclick = () => { stop(); if (at < j.stops.length - 1) show(at + 1); };
    draw();
  }).catch(() => { w.querySelector('.bm-map').innerHTML = `<div class="err-box">${A.esc(L('Could not load the map.', 'မြေပုံ မဖွင့်နိုင်ပါ။', 'Map hong thei lo.'))}</div>`; });
}
