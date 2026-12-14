// Bible timeline, B.C. to A.D.: main events in order, each opening its chapter in the reader.
// Dates before about 1000 B.C. are debated; those are marked "about" and kept as rough guides.
const ERAS = [
  ['Beginnings', 'အစ', 'A kipatna', '#8E7CFF', [
    ['Creation', 'ဖန်ဆင်းခြင်း', 'Piansakna', '', 'GEN', 1],
    ['The flood and Noah', 'ရေလွှမ်းမိုးခြင်း၊ နောဧ', 'Tuiciin le Noah', '', 'GEN', 6],
    ['Tower of Babel', 'ဗာဗုလုန် မျှော်စင်', 'Babel insang', '', 'GEN', 11],
  ]],
  ['The fathers', 'ဘိုးဘေးများ', 'Pute', '#E3A008', [
    ['God calls Abraham', 'အာဗြဟံကို ခေါ်တော်မူ', 'Abraham sapna', 'about 2000 B.C.', 'GEN', 12],
    ['Isaac is born', 'ဣဇာက် မွေးဖွား', 'Isaak suahna', 'about 1900 B.C.', 'GEN', 21],
    ['Jacob becomes Israel', 'ယာကုပ် → ဣသရေလ', 'Jakob, Israel suak', 'about 1850 B.C.', 'GEN', 32],
    ['Joseph in Egypt', 'အီဂျစ်ပြည်ရှိ ယောသပ်', 'Joseph Aigupta ah', 'about 1700 B.C.', 'GEN', 41],
  ]],
  ['Exodus and the law', 'ထွက်မြောက်ခြင်းနှင့် ပညတ်', 'Paikhiatna le thukham', '#1A73E8', [
    ['Moses and the burning bush', 'မောရှေနှင့် မီးလောင်သော ချုံပုတ်', 'Moses le meikuang', 'about 1446 or 1260 B.C.', 'EXO', 3],
    ['Out of Egypt, the Red Sea', 'အီဂျစ်မှ ထွက်၊ ပင်လယ်နီ', 'Aigupta pan paikhiat', 'about 1446 or 1260 B.C.', 'EXO', 14],
    ['Ten Commandments at Sinai', 'ပညတ်တော် ဆယ်ပါး', 'Thukham sawm', '', 'EXO', 20],
    ['Joshua enters Canaan', 'ယောရှု ခါနာန်ပြည် ဝင်', 'Joshua Kanaan ah lut', 'about 1400 or 1220 B.C.', 'JOS', 6],
  ]],
  ['Judges and kings', 'တရားသူကြီးနှင့် ဘုရင်များ', 'Thukhente le kumpite', '#0F9D58', [
    ['Gideon, Samson, Ruth', 'ဂိဒေါင်၊ ရှံဆုန်၊ ရုသ', 'Gideon, Samson, Ruth', 'about 1200–1050 B.C.', 'JDG', 6],
    ['Saul, first king', 'ရှောလု ဘုရင်', 'Saul kumpi', 'about 1050 B.C.', '1SA', 10],
    ['David, king of Israel', 'ဒါဝိဒ် ဘုရင်', 'David kumpi', 'about 1010 B.C.', '2SA', 5],
    ['Solomon builds the temple', 'ရှောလမုန် ဗိမာန်တော် ဆောက်', 'Solomon in biakinn a lam', 'about 960 B.C.', '1KI', 6],
    ['The kingdom splits', 'နိုင်ငံ နှစ်ခွဲ', 'Gam nih ah kikhen', 'about 930 B.C.', '1KI', 12],
  ]],
  ['Prophets and exile', 'ပရောဖက်များနှင့် သိမ်းသွားခြင်း', 'Kamsangte le salna', '#D93025', [
    ['Elijah on Mount Carmel', 'ကရမေလတောင်ပေါ်ရှိ ဧလိယ', 'Elijah Karmel mual tungah', 'about 860 B.C.', '1KI', 18],
    ['Isaiah\'s calling', 'ဟေရှာယ ခေါ်ခြင်းခံ', 'Isaiah sapna', 'about 740 B.C.', 'ISA', 6],
    ['Israel falls to Assyria', 'ဣသရေလ အာရှုရိ လက်သို့', 'Israel Assyria khut ah', '722 B.C.', '2KI', 17],
    ['Jerusalem falls to Babylon', 'ယေရုရှလင် ဗာဗုလုန် လက်သို့', 'Jerusalem Babulon khut ah', '586 B.C.', '2KI', 25],
    ['Daniel in Babylon', 'ဗာဗုလုန်ရှိ ဒံယေလ', 'Daniel Babulon ah', 'about 600–530 B.C.', 'DAN', 6],
  ]],
  ['Return', 'ပြန်လာခြင်း', 'Ciahkikna', '#12B5CB', [
    ['Return under Cyrus', 'ကုရု လက်ထက် ပြန်လာ', 'Kores hun in ciahkik', '538 B.C.', 'EZR', 1],
    ['Esther, queen of Persia', 'ဧသတာ မိဖုရား', 'Esther kumpinu', 'about 480 B.C.', 'EST', 4],
    ['Nehemiah rebuilds the walls', 'နေဟမိ မြို့ရိုး ပြန်ဆောက်', 'Nehemiah in kulh a lam', '445 B.C.', 'NEH', 2],
    ['Malachi, last Old Testament prophet', 'မာလခိ', 'Malakhi', 'about 430 B.C.', 'MAL', 3],
  ]],
  ['Jesus', 'ယေရှု', 'Jesuh', '#C5221F', [
    ['Jesus is born in Bethlehem', 'ယေရှု ဗက်လင်မြို့တွင် ဖွားမြင်', 'Jesuh Bethlehem ah suak', 'about 6–4 B.C.', 'LUK', 2],
    ['Baptism and temptation', 'ဗတ္တိဇံနှင့် စုံစမ်းခြင်း', 'Tuiphumna le zawhthawhna', 'about A.D. 27', 'MAT', 3],
    ['Sermon on the Mount', 'တောင်ပေါ်ဒေသနာ', 'Mual tunga thuhilhna', '', 'MAT', 5],
    ['The Last Supper', 'နောက်ဆုံး ညစာ', 'A nunung nitak an', 'about A.D. 30 or 33', 'LUK', 22],
    ['The cross', 'လက်ဝါးကပ်တိုင်', 'Singlamteh', 'about A.D. 30 or 33', 'JHN', 19],
    ['Jesus rises from the dead', 'ရှင်ပြန်ထမြောက်ခြင်း', 'Thawhkikna', 'about A.D. 30 or 33', 'JHN', 20],
  ]],
  ['The church', 'အသင်းတော်', 'Pawlpi', '#7B1FA2', [
    ['Pentecost', 'ပင်တေကုတ္တေ', 'Pentekos', 'about A.D. 30 or 33', 'ACT', 2],
    ['Paul meets Jesus', 'ပေါလု ယေရှုနှင့် တွေ့', 'Paul in Jesuh a mu', 'about A.D. 34', 'ACT', 9],
    ['Paul\'s journeys and letters', 'ပေါလု ခရီးစဉ်နှင့် စာများ', 'Paul khualzinna le laikhak', 'about A.D. 46–60', 'ACT', 13],
    ['Revelation given to John', 'ယောဟန် ဗျာဒိတ်', 'Johan kiphawkna', 'about A.D. 95', 'REV', 1],
  ]],
];

// What the empires around were doing in each era (roadmap K1, parallel lanes).
const WORLD = [
  ["Early cities rise in Mesopotamia (Sumer) and Egypt.", "မက်ဆိုပိုတေးမီးယား (ဆူမာ) နဲ့ အီဂျစ်မှာ အစောဆုံး မြို့တွေ ပေါ်လာ။"],
  ["Egypt's Middle Kingdom; Babylon under Hammurabi (about 1750 B.C.).", "အီဂျစ် အလယ်ခေတ် နိုင်ငံ၊ ဟမ်မူရာဘီ လက်ထက် ဗာဗုလုန် (ဘီစီ ၁၇၅၀ ခန့်)။"],
  ["Egypt's New Kingdom (pharaohs such as Thutmose III or Ramesses II); the Hittites rule Anatolia.", "အီဂျစ် ခေတ်သစ် နိုင်ငံ (ဖာရော ဒုသမို ၃ သို့မဟုတ် ရာမသက် ၂)၊ ဟိတ္တိလူမျိုး အာနာတိုလီးယားကို အုပ်စိုး။"],
  ["Egypt grows weak; Phoenician cities (Tyre, Sidon) trade across the sea; Assyria begins to rise.", "အီဂျစ် အားနည်းလာ၊ ဖိနိသိမြို့ (တုရု၊ ဇိဒုန်) တွေ ပင်လယ်ကုန်သွယ်၊ အာရှုရိ စတင် ကြီးထွားလာ။"],
  ["Assyria rules the region, then Babylon under Nebuchadnezzar; Rome is founded (753 B.C., traditional date).", "အာရှုရိ အုပ်စိုး၊ နောက် နေဗုခဒ်နေဇာ လက်ထက် ဗာဗုလုန်၊ ရောမမြို့ တည် (ဘီစီ ၇၅၃၊ အစဉ်အလာ ရက်စွဲ)။"],
  ["Persia (Cyrus, Darius, Xerxes); Greece's classical age. After Malachi: Alexander the Great (333 B.C.), the Maccabees (164 B.C.), Rome takes Judea (63 B.C.).", "ပါရှား (ကုရု၊ ဒါရိ၊ ဇေရဇိ)၊ ဂရိ ဂန္ထဝင်ခေတ်။ မာလခိ နောက်ပိုင်း: မဟာ အလက်ဇန္ဒား (ဘီစီ ၃၃၃)၊ မက္ကဘီ (ဘီစီ ၁၆၄)၊ ရောမ ယုဒပြည်ကို သိမ်း (ဘီစီ ၆၃)။"],
  ["Rome rules: Emperor Augustus, then Tiberius; Herod the Great and his sons rule under Rome.", "ရောမ အုပ်စိုး: ဧကရာဇ် ဩဂုတ္တု၊ နောက် တိဗေရိ၊ မဟာ ဟေရုဒ်နဲ့ သားတွေက ရောမအောက်မှာ အုပ်ချုပ်။"],
  ["Rome under Claudius and Nero; Rome destroys the temple in Jerusalem (A.D. 70).", "ကလောဒိနဲ့ နီရို လက်ထက် ရောမ၊ ရောမက ယေရုရှလင် ဗိမာန်တော်ကို ဖျက်ဆီး (အေဒီ ၇၀)။"],
];

/** Opens the timeline sheet. `A` is the app helper object; `go(book, chapter)` opens the reader there. */
export function openTimeline(A, go) {
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const w = document.createElement('div'); w.className = 'tl';
  w.innerHTML = `<h3>${A.esc(L('Bible timeline', 'ကျမ်းစာ အချိန်ဇယား', 'Lai Siangtho hunbawl'))}</h3>
    <p class="muted tl-note">${A.esc(L('B.C. to A.D. Dates marked "about" are estimates; scholars give different dates. Tap an event to read it.', 'ဘီစီမှ အေဒီ။ "about" ပါတာတွေက ခန့်မှန်းချက်ပါ (ပညာရှင်တွေ ကွဲပြားပါတယ်)။ ဖတ်ရန် နှိပ်ပါ။', 'B.C. pan A.D. "about" kici te tuat-tawm ahi. Sim nadingin nuai in.'))}</p>
    <div class="tl-eras"></div><div class="tl-list"></div>`;
  const chips = w.querySelector('.tl-eras'), list = w.querySelector('.tl-list');
  ERAS.forEach(([en, my, zom, color, events], i) => {
    const chip = document.createElement('button'); chip.textContent = L(en, my, zom); chip.style.setProperty('--c', color);
    chip.onclick = () => w.querySelector(`#tl-era-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    chips.append(chip);
    const head = document.createElement('div'); head.className = 'tl-era'; head.id = `tl-era-${i}`; head.style.setProperty('--c', color);
    head.textContent = L(en, my, zom); list.append(head);
    if (WORLD[i]) {
      const wd = document.createElement('div'); wd.className = 'tl-world';
      wd.innerHTML = `<span>${A.esc(L('Around the world', 'ကမ္ဘာ့အခြေအနေ', 'Leitung ah'))}</span>${A.esc(L(WORLD[i][0], WORLD[i][1], WORLD[i][0]))}`;
      list.append(wd);
    }
    for (const [e1, e2, e3, date, book, ch] of events) {
      const b = document.createElement('button'); b.className = 'tl-ev'; b.style.setProperty('--c', color);
      b.innerHTML = `<i></i><span><b>${A.esc(L(e1, e2, e3))}</b><small>${A.esc([date, book + ' ' + ch].filter(Boolean).join(' · '))}</small></span>`;
      b.onclick = () => { A.closeSheet(); go(book, ch); };
      list.append(b);
    }
  });
  A.openSheet(w, 'tl-sheet');
}
