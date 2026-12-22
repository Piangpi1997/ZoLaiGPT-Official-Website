// Bible people: short profiles of main figures, each with a mini-timeline,
// plus the family line from Abraham to Jesus (Matthew 1). Same data as Android (people.json).
let data;
const load = () => (data ||= fetch('/app/people.json?v=125').then((r) => r.json()));
const COLORS = ['#8E7CFF', '#E3A008', '#1A73E8', '#0F9D58', '#D93025', '#12B5CB', '#C5221F', '#7B1FA2'];

/** Opens the Bible people sheet. `go(book, chapter)` opens the reader there. */
export async function openPeople(A, go) {
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const T = (o) => (A.lang() === 'my' ? o.my : o.en);
  const w = document.createElement('div'); w.className = 'pp';
  A.openSheet(w, 'pp-sheet');
  let d;
  try { d = await load(); } catch { data = null; w.innerHTML = `<p class="muted">${A.esc(L('Could not load. Check your connection.', 'ဖွင့်မရပါ။ အင်တာနက် စစ်ပါ။', 'Hong thei lo.'))}</p>`; return; }
  const name = (p) => L(p.en, p.my, p.zom);
  const color = (i) => COLORS[i % COLORS.length];
  const read = (b, c) => { A.closeSheet(); go(b, c); };

  function list(q = '') {
    const s = q.trim().toLowerCase();
    const shown = d.people.map((p, i) => [p, i]).filter(([p]) => !s || [p.en, p.my, p.zom, p.role.en, p.role.my].some((x) => x.toLowerCase().includes(s)));
    w.innerHTML = `<h3>${A.esc(L('Bible people', 'ကျမ်းစာ လူပုဂ္ဂိုလ်များ', 'Lai Siangtho mite'))}</h3>
      <input class="pp-q" type="search" placeholder="${A.esc(L('Search a name', 'နာမည် ရှာရန်', 'Min zong'))}" value="${A.esc(q)}">
      <div class="pp-grid">${shown.map(([p, i]) => `<button class="pp-card" data-id="${p.id}" style="--c:${color(i)}"><i>${A.esc(name(p)[0])}</i><span><b>${A.esc(name(p))}</b><small>${A.esc(T(p.role))}</small></span></button>`).join('') || `<p class="muted">${A.esc(L('No one found.', 'မတွေ့ပါ။', 'Mu lo.'))}</p>`}</div>
      <div class="tl-era" style="--c:var(--accent,#1A73E8)">${A.esc(L('Family line of Jesus', 'ယေရှု၏ မျိုးရိုးစဉ်', 'Jesuh suanlam'))}</div>
      <p class="muted tl-note">${A.esc(L('Matthew 1, main names only. Tap a highlighted name for their profile.', 'မဿဲ ၁၊ အဓိက နာမည်များသာ။ အရောင်ပါ နာမည်ကို နှိပ်ရင် အကြောင်း ပြမယ်။', 'Matthai 1, min thupi te bek.'))}</p>
      <div class="pp-line">${d.line.map((n) => n.id ? `<button data-id="${n.id}">${A.esc(T(n))}</button>` : `<span>${A.esc(T(n))}</span>`).join('<em>↓</em>')}</div>
      <button class="pp-read" data-b="MAT" data-c="1">${A.esc(L('Read Matthew 1', 'မဿဲ ၁ ဖတ်ရန်', 'Matthai 1 sim'))}</button>`;
    const inp = w.querySelector('.pp-q');
    inp.oninput = () => { const v = inp.value, pos = inp.selectionStart; list(v); const n = w.querySelector('.pp-q'); n.focus(); n.setSelectionRange(pos, pos); };
  }

  function profile(id) {
    const i = d.people.findIndex((p) => p.id === id); const p = d.people[i]; if (!p) return;
    w.innerHTML = `<button class="pp-back">‹ ${A.esc(L('All people', 'လူအားလုံး', 'Mi khempeuh'))}</button>
      <div class="pp-head" style="--c:${color(i)}"><i>${A.esc(name(p)[0])}</i><div><h3>${A.esc(name(p))}</h3><small>${A.esc(T(p.role))} · ${A.esc(p.date)}</small></div></div>
      <p class="pp-about">${A.esc(T(p.about))}</p>
      <div class="tl-list">${p.events.map((e) => `<button class="tl-ev" style="--c:${color(i)}" data-b="${e.b}" data-c="${e.c}"><i></i><span><b>${A.esc(T(e))}</b><small>${A.esc(e.b + ' ' + e.c)}</small></span></button>`).join('')}</div>
      <p class="muted tl-note">${A.esc(L('Dates marked "about" are estimates.', '"about" ပါတဲ့ ရက်စွဲတွေက ခန့်မှန်းချက်ပါ။', '"about" kici te tuat-tawm ahi.'))}</p>`;
    const sh = w.closest('.sheet'); if (sh) sh.scrollTop = 0;
  }

  w.onclick = (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.classList.contains('pp-back')) return list();
    if (t.dataset.id) return profile(t.dataset.id);
    if (t.dataset.b) return read(t.dataset.b, +t.dataset.c);
  };
  list();
}
