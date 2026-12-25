// The pet's ears: turns what you type (English, Burmese, Zomi) into things the pet does.
// sure: true when the text is nothing but an order, so it does not need the AI at all.
// Runs on the device only: no server, no AI credits. The SAME file is meant for web and Android.
//
//   ZolaiPetBrain.read('ခုန်ပြီး ၅ စက္ကန့် အိပ်') → { command: true, steps: [{ act: 'jump' }, { act: 'sleep', secs: 5 }] }
//   ZolaiPetBrain.read('write a Python calculator') → { command: false, steps: [{ act: 'code' }], work: true }
(function (root) {
  'use strict';
  // Things you can tell the pet to do. Longer phrases come first, so "ကခုန်" (dance) is not read as "ခုန်" (jump).
  // Zomi words are the ones used in the app or in the Tedim Bible (laam, diang, khut beng, kap, tai, la sa, ihmu, thungen).
  var DO = [
    ['stop', /\bstop( it)?\b|\benough\b|ရပ်(လိုက်|တော့|ပါ)?|တော်ပြီ|တော်တော့|\bkhawl in\b/],
    ['highfive', /high ?five|give me five|\bcome (here|close(r)?)\b|လက်ဝါး(ချင်း)?\s*ရိုက်|ဟိုင်း?ဖိုက်|အနား(နား)?(ကို)?\s*(လာ|တိုး)/], // it has no hands: it jumps up to you
    ['clap', /\bclap(ping)?\b|applau\w*|\bcheer( for me)?\b(?! (me|us|him|her|them|up)\b)|လက်ခုပ်(\s*တီး)?|အားပေး\s*ပြ|khut beng/], // "cheer me up" and "အားပေးပါ" are for the AI
    ['dance', /\bdanc\w+|ကခုန်|ကပြ(?!ီ)|အက\s*ပြ|က\s*လိုက်|ကကွက်|\blaam( in)?\b/],
    ['play', /play (with )?(a )?ball|\bplay with me\b|let'?s play|ကစား|ဘောလုံး|\bkimawl\b/],
    ['jump', /\bjump\w*|\bhop\b|\bleap\b|ခုန်(ပြ(?!ီ)|လိုက်|ပါ)?|\bdiang in\b/],
    ['spin', /\bspin\w*|turn around|\btwirl\b|ချာချာ\s*လည်|လှည့်(ပြ(?!ီ)|လိုက်|ပါ)?|ပတ်ချာ/],
    ['run', /\brun\b(?! (the|this|code|a |my))|\brunning\b|ပြေး|\btai in\b/],
    ['pray', /\bpray\w*|\bamen\b|ဆုတောင်း|အာမင်|\bthu ?ngen\b|\bthuum in\b/],
    ['bow', /\bbow\b|take a bow|ဦးညွှတ်|ဦးညွတ်|ဦးချ|အရိုအသေ/],
    ['wake', /\bwake( up)?\b|အိပ်ရာ\s*(က\s*)?ထ|နိုး(လိုက်|တော့|ပါ|ထ)?/],
    ['photo', /take (a |my )?(photo|selfie)|\bselfie\b|say cheese|ဓာတ်ပုံ\s*ရိုက်(ပြ|လိုက်|ပါ)?|ဆယ်လ်ဖီ/],
    ['cool', /\bsunglasses\b|(be|look|act) cool|နေကာမျက်မှန်|မိုက်(ပြ|လိုက်|တယ်)/],
    ['complete', /\bcelebrate\b|mission complete|အောင်ပွဲ(\s*ခံ)?/],
    ['yawn', /\byawn\w*|သမ်း|သန်းဝေ/],
    ['sleep', /go to sleep|\bsleep\w*|\bnap\b|good ?night|lie down|အိပ်|အနားယူ|\bihmu( in)?\b/],
    ['stretch', /\bstretch\w*|အကြော\s*ဆန့်|ဆန့်(ပြ|လိုက်)|လေ့ကျင့်ခန်း/],
    ['sit', /\bsit( down)?\b|ထိုင်/],
    ['sing', /\bsing\b|\bsinging\b|သီချင်း\s*ဆို|ဆိုပြ|\bla sa( in)?\b/],
    ['eat', /\beat\b|\bhungry\b|\bcookies?\b|\bsnack\b|have (some )?food|စား(ပါ|လိုက်|တော့|မယ်|ချင်)|ဗိုက်ဆာ|မုန့်|\ban ne\b/],
    ['tickle', /\btickle\w*|ကလိထိုး|ကလိ/],
    ['pat', /\bgood (boy|girl|pet|cat|dog)\b|ခေါင်း(လေး)?\s*(ကို\s*)?ပွတ်|တော်လိုက်တာ|လိမ္မာ/],
    ['nod', /\bnod\b|ခေါင်း\s*ညိတ်/],
    ['no', /shake your head|say no|ခေါင်း\s*(ခါ|ယမ်း)/],
    ['peek', /peek-?a-?boo|\bhide\b|ပုန်း|တူတူရေ/],
    ['shy', /\bshy\b|\bblush\w*|ရှက်/],
    ['groom', /wash your face|clean yourself|\bgroom\w*|မျက်နှာ\s*သစ်|သန့်ရှင်းရေး|ရေချိုး/],
    ['sniff', /\bsniff\w*|\bsmell\b|အနံ့(\s*ခံ)?/],
    ['proud', /show off|\bproud\b|\bpose\b|ဂုဏ်ယူ|ကြွားပြ|ဟန်ရေးပြ/],
    ['angry', /\b(be |get |look )?angry\b|\bmad at\b|စိတ်ဆိုး|ဒေါသ|\bheh in\b/],
    ['cry', /\bcry\w*|\bsad\b|\bupset\b|\blonely\b|ငို|ဝမ်းနည်း|စိတ်ညစ်|အထီးကျန်|\bkap in\b|\blungkham\b/],
    ['laugh', /\blaugh\w*|\bhaha+\b|\blol\b|ရယ်|ဟား\s*ဟား|\bnui in\b/],
    ['surprised', /\bsurpris\w*|\bwow\b|\bomg\b|အံ့သြ|အံ့ဩ|အံ့အား|\bလန့်/],
    ['love', /\bhug\b|\blove you\b|\bi love\b|ချစ်တယ်|ချစ်(လိုက်|ပြ)|ဖက်(ပါ|လိုက်|ထား)|ပွေ့|\bkong it hi\b|\bkong it\b/],
    ['happy', /\bhappy\b|\byay\b|hooray|congrat\w*|\bi (won|passed)\b|ပျော်|ဝမ်းသာ|အောင်ပြီ|အောင်မြင်|\blungdam\b/],
    ['hello', /^\s*(hi|hey|hello)\b|\bwave\b|say (hi|hello)|မင်္ဂလာ|ဟယ်လို|နှုတ်ဆက်|လက်ပြ|လက်\s*ဝှေ့|\bna ?dam\b|\bhopih in\b/],
    ['listen', /\blisten\b|နားထောင်/],
    ['think', /\bthink about it\b|စဉ်းစား(ပြ|လိုက်)|စဥ်းစား(ပြ|လိုက်)/],
  ];
  // Jobs for the AI: the pet acts them out until the answer is ready (same subjects as before).
  var JOB = [
    ['translate', /translat\w*|meaning of|ဘာသာပြန်|အဓိပ္ပာယ်|in (zomi|burmese|english)\b|\blet in\b|teikhia/],
    ['code', /\bcod(e|ing)\b|python|kotlin|\bjava\b|javascript|script|html|\bcss\b|program|\bbugs?\b|\bfunction\b|\bapps?\b|\bapi\b|website|ကုဒ်|ပရိုဂရမ်|ဝဘ်ဆိုက်/],
    ['bible', /bible|\bverse\b|scripture|gospel|psalm|\bjohn\b|\bjesus\b|\bgod\b|ကျမ်း|ယောဟန်|ဘုရား|ယေရှု|lai ?siangtho|\bpasian\b|\bzeisu\b/],
    ['draw', /\bdraw\w*|\bpaint\w*|picture|\bimage\b|sketch|\blogo\b|\bdesign\b|poster|ပုံ\s*ဆွဲ|ပုံ\s*ဖန်တီး|ပန်းချီ|ပုံလေး|lim (bawl|suai)/],
    ['search', /search|\bfind\b|\bnews\b|latest|google|look up|weather|\bprice\b|ရှာ|သတင်း|ရာသီဥတု|ဈေး|\bzong in\b|thuthak/],
    ['read', /\bread\b|\bbook\b|\bpdf\b|\bdocument\b|summar\w*|ဖတ်|စာအုပ်|အကျဉ်းချုပ်|\bsim in\b/],
    ['sing', /\bsongs?\b|\bmusic\b|\bhymn\b|\blyrics\b|သီချင်း|ဂီတ|ဓမ္မတေး/],
    ['write', /\bwrite\b|letter|essay|\bpoem\b|\bstory\b|e-?mail|caption|ရေး|ကဗျာ|ပေးစာ|ဆောင်းပါး|ဇာတ်လမ်း|\bgelh in\b/],
  ];
  var DIGITS = { '၀': 0, '၁': 1, '၂': 2, '၃': 3, '၄': 4, '၅': 5, '၆': 6, '၇': 7, '၈': 8, '၉': 9 };
  var WORDS = [['တစ်', 1], ['တခါ', 1], ['နှစ်', 2], ['သုံး', 3], ['လေး', 4], ['ငါး', 5], ['ခြောက်', 6], ['ခုနစ်', 7], ['ရှစ်', 8], ['ကိုး', 9], ['ဆယ်', 10], ['one', 1], ['two', 2], ['twice', 2], ['three', 3], ['four', 4], ['five', 5], ['ten', 10]];
  // How long one round of an action takes, for "3 times".
  var ROUND = { jump: 0.69, spin: 1.21, clap: 0.87, nod: 0.67, no: 0.72, bow: 2.6, dance: 1.9, laugh: 1.2, highfive: 1.25, hello: 0.96, run: 0.8, peek: 2.2 };
  // Words that make a sentence a real question or job for the AI, even with "jump" in it.
  var ASK = /\b(how|why|what|when|where|who|which|explain|tell me about|can you explain|difference)\b|ဘာကြောင့်|ဘယ်လို|ဘာလဲ|ဘယ်မှာ|ဘယ်တော့|ရှင်းပြ|အကြောင်း|\bbang(hang|ci)\b|\?|လား/;

  function plain(t) { return String(t || '').toLowerCase().replace(/[၀-၉]/g, function (d) { return DIGITS[d]; }).replace(/[\u200b-\u200d]/g, '').replace(/\b([a-z]+(?: [a-z]+)?) kei in\b/g, '$1 in kei in'); }
  function num(s) {
    var m = /(\d+)/.exec(s); if (m) return +m[1];
    for (var i = 0; i < WORDS.length; i++) if (s.indexOf(WORDS[i][0]) >= 0) return WORDS[i][1];
    return 0;
  }
  function rank(a) { for (var i = 0; i < JOB.length; i++) if (JOB[i][0] === a) return i; return 99; }
  function find(rules, t) {
    var hits = [], used = [];
    for (var i = 0; i < rules.length; i++) {
      var re = new RegExp(rules[i][1].source, 'g'), m;
      while ((m = re.exec(t))) {
        if (!m[0]) { re.lastIndex++; continue; }
        var a = m.index, b = a + m[0].length;
        if (!used.some(function (u) { return a < u[1] && b > u[0]; })) { used.push([a, b]); hits.push({ act: rules[i][0], a: a, b: b }); }
      }
    }
    return hits.sort(function (x, y) { return x.a - y.a; });
  }
  /** "don't jump", "မခုန်နဲ့", "diang kei in": the pet must NOT do it. */
  function negated(t, h, nextA) {
    var before = t.slice(Math.max(0, h.a - 12), h.a), after = t.slice(h.b, Math.min(nextA, h.b + 14));
    return /(don'?t|do not|never|stop|no more)\s*(be |get )?$/.test(before) || /မ\s*$/.test(before) && /(နဲ့|နဲ|နှင့်|ပါနဲ့|တော့)/.test(after) || /^\s*(မ(နေ|လုပ်)(ပါ)?နဲ့)/.test(after) || /^\s*(နေ\s*)?kei in/.test(after);
  }

  // What may stand around an order without making it a message for the AI ("ခုန်ပြီး ကပြပါဦး", "please jump 3 times now").
  var FILL = /\d+|seconds?|secs?|minutes?|mins?|times?|twice|စက္ကန့်|မိနစ်|ခေါက်|ကြိမ်|ခါ|ပြီးတော့|ပြီးရင်|ပြီး|နောက်|တစ်|နှစ်|သုံး|လေး|ငါး|ခြောက်|ဆယ်|လုပ်|ပေး|ပြ(?!ီ)|လိုက်|ပါဦး|ပါ|ဦး|တော့|စမ်း|နော်|ကွာ|နေ|မ|နဲ့|နဲ|ရအောင်|ကြ|မယ်|ကို|အတူ|\b(kei in|in|leh|le|vei|a|an|the|to|for|me|us|my|your|please|now|then|and|again|more|just|can|you|could|don'?t|do|not|never|no|keep|forever|fast|slowly|pet|okay|ok|like|go|some|with|it|up|around|there|here|one|two|three|four|five|ten)\b/g;
  /** True when the text is only an order ("jump", "Koko, dance"), so it need not go to the AI. */
  function onlyOrder(t, hits, names) {
    var out = '', at = 0;
    hits.forEach(function (h) { out += t.slice(at, h.a) + ' '; at = h.b; });
    out += t.slice(at);
    (names || []).forEach(function (n) { if (n) out = out.split(String(n).toLowerCase()).join(' '); });
    return !out.replace(FILL, ' ').replace(/[\s၊။,.!~…'"-]+/g, '');
  }

  /** What the text means for the pet. names: what the pet is called ("Koko, dance"). */
  function read(text, names) {
    var t = plain(text), out = { command: false, work: false, stop: false, steps: [] };
    if (!t.trim()) return out;
    var called = (names || []).some(function (n) { return n && t.indexOf(String(n).toLowerCase()) >= 0; }) || /\bpet\b/.test(t);
    // "Koko, hi" is read as "hi".
    if (called) { (names || []).forEach(function (n) { if (n) t = t.split(String(n).toLowerCase()).join(' '); }); t = t.replace(/^[\s,၊]+/, ''); }
    var hits = find(DO, t), jobs = find(JOB, t).sort(function (x, y) { return rank(x.act) - rank(y.act); }), short = t.trim().length <= 60;
    var asks = ASK.test(t);
    // A question or a longer job goes to the AI; a short order, or one with the pet's name, is for the pet.
    var forPet = hits.length && (called ? !(asks && jobs.length) : short && !asks && !jobs.some(function (j) { return ['sing', 'read', 'bible'].indexOf(j.act) < 0; }));
    if (forPet) {
      out.command = true;
      hits.forEach(function (h, i) {
        var end = i + 1 < hits.length ? hits[i + 1].a : t.length, start = i ? hits[i - 1].b : 0;
        if (h.act === 'stop') { out.stop = true; return; }
        if (negated(t, h, end)) { out.stop = true; return; }
        // Burmese puts the number before the verb ("၅ စက္ကန့် အိပ်"), English after it ("sleep 5 seconds").
        var pre = t.slice(start, h.a), post = t.slice(h.b, end), MY = /စက္ကန့်|မိနစ်|ခေါက်|ကြိမ်|ခါ/, first = i === 0, lastOne = i === hits.length - 1;
        var near = (MY.test(pre) || first ? pre : '') + ' ' + (!MY.test(post) || lastOne ? post : ''), step = { act: h.act }, m;
        if ((m = /([^\s]*\s*)(seconds?|secs?|စက္ကန့်)/.exec(near)) && num(m[1])) step.secs = Math.min(60, num(m[1]));
        else if ((m = /([^\s]*\s*)(minutes?|mins?|မိနစ်)/.exec(near)) && num(m[1])) step.secs = Math.min(300, num(m[1]) * 60);
        else if ((m = /([^\s]*\s*)(times?\b|ခေါက်|ကြိမ်|ခါ|\bvei\b)/.exec(near)) && num(m[1])) { step.times = Math.min(20, num(m[1])); step.secs = +(step.times * (ROUND[h.act] || 1.5)).toFixed(2); }
        else if (/\btwice\b/.test(near)) { step.times = 2; step.secs = 2 * (ROUND[h.act] || 1.5); }
        else if (/forever|keep |don'?t stop|အမြဲ|မရပ်|ဆက်တိုက်/.test(near)) step.secs = 0;
        var prev = out.steps[out.steps.length - 1];
        if (prev && prev.act === step.act) { if (step.secs !== undefined) prev.secs = step.secs; if (step.times) prev.times = step.times; } else out.steps.push(step);
      });
      if (out.steps.length) out.stop = false; else if (!out.stop) out.command = false;
      // Greetings and "good night" are for the AI too, unless the pet is called by name or asked to show it.
      var social = hits.every(function (h) { return h.act === 'hello' || h.act === 'sleep'; }) && /^\s*(hi|hey|hello|good ?night|မင်္ဂလာ|ဟယ်လို|na ?dam)/.test(t);
      out.sure = out.command && (called || !social) && onlyOrder(t, hits, names);
      return out;
    }
    if (jobs.length) { out.work = true; out.steps = [{ act: jobs[0].act }]; return out; }
    // No order and no job: feel with the user.
    var mood = !asks && hits.filter(function (h) { return ['cry', 'happy', 'love', 'laugh', 'surprised', 'angry', 'pray', 'hello'].indexOf(h.act) >= 0; })[0];
    if (mood) { out.steps = [{ act: mood.act === 'angry' ? 'surprised' : mood.act }]; return out; }
    out.work = true; out.steps = [{ act: 'think' }];
    return out;
  }

  /** Sends the result to the 3D pet. */
  function run(pet, r) {
    if (!pet || !r) return;
    if (r.command) { if (r.steps.length) pet.sequence(r.steps); else if (r.stop) pet.stop(); return; }
    if (!r.steps.length) return;
    if (r.work) pet.work(r.steps[0].act); else pet.play(r.steps[0].act);
  }
  var api = { read: read, run: run, actions: DO.map(function (d) { return d[0]; }), version: 1 };
  root.ZolaiPetBrain = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
