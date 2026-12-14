// Gospel harmony: the same events side by side in Matthew, Mark, Luke and John.
// Each badge opens that chapter in the reader.
const G = ['MAT', 'MRK', 'LUK', 'JHN'];
const S = [
  ['Birth and beginnings', 'မွေးဖွားခြင်းနှင့် အစ', 'Suahna le a kipatna', '#E3A008', [
    ['Jesus is born', 'ယေရှု ဖွားမြင်', { MAT: '1:18–25', LUK: '2:1–7' }],
    ['Shepherds visit', 'သိုးထိန်းများ လာရောက်', { LUK: '2:8–20' }],
    ['Wise men from the east', 'အရှေ့ပညာရှိများ', { MAT: '2:1–12' }],
    ['John the Baptist preaches', 'ဗတ္တိဇံဆရာ ယောဟန် ဟောပြော', { MAT: '3:1–12', MRK: '1:1–8', LUK: '3:1–18', JHN: '1:19–28' }],
    ['Jesus is baptized', 'ယေရှု ဗတ္တိဇံ ခံယူ', { MAT: '3:13–17', MRK: '1:9–11', LUK: '3:21–22' }],
    ['Temptation in the wilderness', 'တောကန္တာရတွင် စုံစမ်းခြင်း', { MAT: '4:1–11', MRK: '1:12–13', LUK: '4:1–13' }],
  ]],
  ['Ministry', 'အမှုတော်', 'Nasepna', '#1A73E8', [
    ['Water into wine at Cana', 'ကာနမြို့ ရေကို စပျစ်ရည်ဖြစ်စေ', { JHN: '2:1–11' }],
    ['Nicodemus comes at night', 'နိကောဒင် ညအချိန် လာ', { JHN: '3:1–21' }],
    ['The woman at the well', 'ရေတွင်းနားက အမျိုးသမီး', { JHN: '4:1–42' }],
    ['First disciples called', 'ပထမ တပည့်တော်များ ခေါ်ခြင်း', { MAT: '4:18–22', MRK: '1:16–20', LUK: '5:1–11' }],
    ['Sermon on the Mount / on the plain', 'တောင်ပေါ် / လွင်ပြင် ဒေသနာ', { MAT: '5:1–7:29', LUK: '6:17–49' }, ["Luke gives a shorter sermon \"on a level place\".", "လုကာက \"လွင်ပြင်\" မှာ ဟောတဲ့ ပိုတိုတဲ့ ဒေသနာ ပေးထားပါတယ်။"]],
    ['Calming the storm', 'မုန်တိုင်းကို ငြိမ်စေ', { MAT: '8:23–27', MRK: '4:35–41', LUK: '8:22–25' }],
    ['Feeding the 5,000', 'လူ ၅,၀၀၀ ကို ကျွေးမွေး', { MAT: '14:13–21', MRK: '6:30–44', LUK: '9:10–17', JHN: '6:1–14' }, ['The only miracle (besides the resurrection) told in all four.', 'ရှင်ပြန်ထမြောက်ခြင်းမှလွဲ၍ ခရစ်ဝင် လေးစောင်လုံးမှာ ပါတဲ့ တစ်ခုတည်းသော အံ့ဖွယ်အမှု။']],
    ['Walking on the water', 'ရေပေါ် လျှောက်', { MAT: '14:22–33', MRK: '6:45–52', JHN: '6:15–21' }],
    ['Peter: "You are the Christ"', 'ပေတရု: "ကိုယ်တော်သည် ခရစ်တော်"', { MAT: '16:13–20', MRK: '8:27–30', LUK: '9:18–21' }],
    ['The transfiguration', 'အသွင်ပြောင်းခြင်း', { MAT: '17:1–8', MRK: '9:2–8', LUK: '9:28–36' }],
    ['The good Samaritan', 'ကောင်းသော ရှမာရိလူ', { LUK: '10:25–37' }],
    ['The lost son', 'လမ်းလွဲသော သား', { LUK: '15:11–32' }],
    ['Lazarus raised', 'လာဇရု ရှင်ပြန်', { JHN: '11:1–44' }],
  ]],
  ['The last week', 'နောက်ဆုံး ရက်သတ္တပတ်', 'A nunung kal', '#D93025', [
    ['Entry into Jerusalem', 'ယေရုရှလင်သို့ ဝင်တော်မူ', { MAT: '21:1–11', MRK: '11:1–11', LUK: '19:28–44', JHN: '12:12–19' }],
    ['Clearing the temple', 'ဗိမာန်တော်ကို သန့်ရှင်းစေ', { MAT: '21:12–17', MRK: '11:15–19', LUK: '19:45–48', JHN: '2:13–22' }, ['John tells it near the start of Jesus\' work; the others in the last week.', 'ယောဟန်က အမှုတော် အစပိုင်းမှာ ရေးပြီး ကျန်သုံးစောင်က နောက်ဆုံးရက်သတ္တပတ်မှာ ရေးထားပါတယ်။']],
    ['The Last Supper', 'နောက်ဆုံး ညစာ', { MAT: '26:17–30', MRK: '14:12–26', LUK: '22:7–23', JHN: '13:1–30' }],
    ['Prayer in Gethsemane', 'ဂေသရှေမန် ဆုတောင်း', { MAT: '26:36–46', MRK: '14:32–42', LUK: '22:39–46' }],
    ['Jesus is arrested', 'ယေရှု အဖမ်းခံ', { MAT: '26:47–56', MRK: '14:43–52', LUK: '22:47–53', JHN: '18:1–11' }],
    ['Peter denies Jesus', 'ပေတရု ငြင်းဆို', { MAT: '26:69–75', MRK: '14:66–72', LUK: '22:54–62', JHN: '18:15–27' }],
    ['The cross', 'လက်ဝါးကပ်တိုင်', { MAT: '27:32–56', MRK: '15:21–41', LUK: '23:26–49', JHN: '19:17–37' }],
    ['Burial', 'သင်္ဂြိုဟ်ခြင်း', { MAT: '27:57–61', MRK: '15:42–47', LUK: '23:50–56', JHN: '19:38–42' }],
  ]],
  ['Risen', 'ရှင်ပြန်ထမြောက်', 'Thawhkikna', '#0F9D58', [
    ['The empty tomb', 'ဗလာ ဖြစ်နေသော သင်္ချိုင်း', { MAT: '28:1–10', MRK: '16:1–8', LUK: '24:1–12', JHN: '20:1–10' }],
    ['On the road to Emmaus', 'ဧမောက်လမ်းပေါ်တွင်', { LUK: '24:13–35' }],
    ['The Great Commission', 'မဟာ တာဝန်ပေးခြင်း', { MAT: '28:16–20' }],
    ['Jesus goes up to heaven', 'ကောင်းကင်သို့ တက်ကြွ', { LUK: '24:50–53' }, ['Told again in Acts 1:9–11.', 'တမန်တော် ၁:၉–၁၁ မှာလည်း ပါပါတယ်။']],
  ]],
];

/** Opens the harmony sheet. `go(book, chapter)` opens the reader there. */
export function openHarmony(A, go) {
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const names = { MAT: L('Matthew', 'မဿဲ', 'Matthai'), MRK: L('Mark', 'မာကု', 'Marka'), LUK: L('Luke', 'လုကာ', 'Luka'), JHN: L('John', 'ယောဟန်', 'Johan') };
  const w = document.createElement('div'); w.className = 'hm';
  w.innerHTML = `<h3>${A.esc(L('Gospel harmony', 'ခရစ်ဝင် လေးစောင် နှိုင်းယှဉ်', 'Lungdam thu li kizui'))}</h3>
    <p class="muted tl-note">${A.esc(L('The same events in each Gospel, in a usual order. Tap a reference to read it.', 'ခရစ်ဝင်တစ်စောင်ချင်းမှာ တူညီတဲ့ အဖြစ်အပျက်တွေ။ ဖတ်ရန် ကျမ်းညွှန်းကို နှိပ်ပါ။', 'Lungdam thu khempeuh ah thu kibang. Sim nadingin nuai in.'))}</p>
    <div class="tl-eras"></div><div class="hm-list"></div>`;
  const chips = w.querySelector('.tl-eras'), list = w.querySelector('.hm-list');
  S.forEach(([en, my, zom, color, events], i) => {
    const chip = document.createElement('button'); chip.textContent = L(en, my, zom); chip.style.setProperty('--c', color);
    chip.onclick = () => w.querySelector(`#hm-s-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    chips.append(chip);
    const head = document.createElement('div'); head.className = 'tl-era'; head.id = `hm-s-${i}`; head.style.setProperty('--c', color);
    head.textContent = L(en, my, zom); list.append(head);
    for (const [t1, t2, refs, note] of events) {
      const row = document.createElement('div'); row.className = 'hm-ev'; row.style.setProperty('--c', color);
      const n = Object.keys(refs).length;
      row.innerHTML = `<div class="hm-t"><b>${A.esc(L(t1, t2, t1))}</b><small>${A.esc(L(`${n} of 4 Gospels`, `ခရစ်ဝင် ၄ စောင်တွင် ${n} စောင်`, `Lungdam thu 4 sungah ${n}`))}</small>${note ? `<em>${A.esc(L(note[0], note[1], note[0]))}</em>` : ''}</div>`;
      const cells = document.createElement('div'); cells.className = 'hm-refs';
      for (const g of G) {
        const r = refs[g];
        if (!r) { const s = document.createElement('span'); s.className = 'hm-none'; s.textContent = '—'; cells.append(s); continue; }
        const b = document.createElement('button'); b.className = 'hm-ref';
        b.innerHTML = `<i>${A.esc(names[g])}</i>${A.esc(r)}`; b.title = `${names[g]} ${r}`;
        b.onclick = () => { A.closeSheet(); go(g, parseInt(r, 10)); };
        cells.append(b);
      }
      row.append(cells); list.append(row);
    }
  });
  A.openSheet(w, 'hm-sheet');
}
