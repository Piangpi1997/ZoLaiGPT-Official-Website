// The share card: a Bible verse or "my pet" as a picture (1080 x 1350) for Facebook, with the pet drawn by engine 3.
// The SAME file is used by Android (app/src/main/assets/pet/pet-card.js, loaded by card.html) and by the web app
// (card.js). Change both copies together. Everything happens on this device: no server and no AI credits.
(function (root) {
  'use strict';
  var W = 1080, H = 1350, M = 84;
  // Each pet's own paper: the page, the words, and the reference.
  var PAPER = {
    koko: ['#FFE4C7', '#3A1D00', '#B04C00'], zozo: ['#E7DCFF', '#24104F', '#5B2BC4'], mintu: ['#CDF1E7', '#05372C', '#08735C'],
    sunny: ['#FFEEB8', '#3A2A00', '#8A6000'], rosy: ['#FFDCE8', '#4A0A26', '#B8255F'], lavi: ['#EDE3FF', '#2D1A52', '#6B45B8'],
    bubu: ['#D5E8FF', '#0A2A4F', '#1C5FAF'], pumpum: ['#FFDCD0', '#4A1205', '#B83A1C'], puffy: ['#DDE5F1', '#1B2738', '#3D5678'],
    // The colours you can give your pet (zolai-pet3.js, COLORS).
    black: ['#E4E1EA', '#1B1822', '#4A4458'], brown: ['#F3DFC9', '#3B1E08', '#8A4A16'], red: ['#FFDCD6', '#4A0F08', '#B92C1C'], orange: ['#FFE4C7', '#3A1D00', '#B04C00'],
    amber: ['#FFE9BF', '#3A2300', '#985A00'], gold: ['#FFEEB8', '#3A2A00', '#8A6000'], green: ['#D0F3DB', '#07341A', '#0F7034'], teal: ['#CDF1EC', '#043735', '#08706A'],
    blue: ['#D5E8FF', '#0A2A4F', '#1C5FAF'], violet: ['#E9DAFF', '#2C0F52', '#7426C4'], rose: ['#FFDBEC', '#4A0A2E', '#B81F72'], graphite: ['#E3E5EA', '#22242B', '#555862'],
  };
  // The woven stripe, the same shares as at the top of every sheet.
  var WOVEN = [[.34, '#C4302B'], [.04, '#17141F'], [.02, '#FFFFFF'], [.08, '#1E7D52'], [.02, '#FFFFFF'], [.04, '#17141F'], [.06, '#D9971C'], [.04, '#17141F'], [.36, '#C4302B']];
  // The moment of each pose that looks best standing still.
  var AT = { bible: 1, pray: 1.3, sing: 1.2, love: 1.2, happy: 1.05, hello: 1.1, dance: .9, cool: 1.4, jump: .42, laugh: 1.1, proud: 1.3, sleep: 1.6, wake: 3.6, eat: 1.2, clap: 1, read: 1, sit: 1.4, complete: 1.4, shy: 1.2 };
  /** The poses to offer, the best one first. 'none' is a verse without the pet, in larger letters. */
  var POSES = {
    verse: ['bible', 'pray', 'love', 'sing', 'happy', 'hello', 'clap', 'sleep', 'none'],
    pet: ['hello', 'happy', 'love', 'dance', 'cool', 'sing', 'laugh', 'jump', 'eat', 'sleep', 'bible'],
  };

  // ---- Words ----
  var DENSE = /[\u0E00-\u0EFF\u1000-\u109F\u1780-\u17FF\u3040-\u30FF\u3400-\u9FFF\uAA60-\uAA7F\uAC00-\uD7AF]/; // written without spaces between words
  var MYANMAR = /[\u1000-\u109F\uAA60-\uAA7F]/, RTL = /[\u0590-\u08FF]/;
  var MARK = /[\u0300-\u036F\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0EB1\u0EB4-\u0EBC\u0EC8-\u0ECD\u17B4-\u17D3\u3099\u309A\uDC00-\uDFFF]/; // sits on the letter before it
  var CLOSE = /^[\s\u104A\u104B\u0E2F\u3001\u3002\uFF0C\uFF01\uFF1F.,;:!?)\]”’»…]+$/, OPEN = /[(\[“‘«]$/;
  // Small Burmese words that belong to the word before them; they never start a line either.
  var TAIL = /^(သည်|သော|သူ|ကို|၏|၌|တွင်|မှ|က|နှင့်|နဲ့|တို့|များ|အား|လျှင်|ခြင်း|ငှာ|ပါ|စေ|တော်|မူ|၍|လည်း|သို့|လျက်|ဖြင့်|ကား|မည်|ဘဲ|ရန်|တည်း|တယ်|ပြီ|ပြီး|နော်|လား|ရဲ့|မှာ|တဲ့|ခဲ့|ကြ|ရ|ရာ|အတွက်|အောင်|လော|နိုင်|ဖြစ်|ရှိ|မျှ|သာ|ပင်|တကား)+[\u104A\u104B]?$/;
  var SYLLABLE = /^[\u1000-\u102A\u103F\u104C-\u104F](?!\u1037?[\u1039\u103A])/; // a Burmese syllable starts here
  /** For browsers that cannot find the words themselves: Burmese by syllable, other scripts by letter with its marks. */
  function pieces(word) {
    var out = [], cur = '', my = MYANMAR.test(word);
    for (var i = 0; i < word.length; i++) {
      if (cur && word[i - 1] !== '\u1039' && (my ? SYLLABLE.test(word.slice(i, i + 3)) : !MARK.test(word[i]))) { out.push(cur); cur = ''; }
      cur += word[i];
    }
    return cur ? out.concat(cur) : out;
  }
  /** The pieces a line may be broken between: { t: text, sp: a space comes before it }. */
  function atoms(text) {
    var out = [];
    text.split(/\s+/).filter(Boolean).forEach(function (word) {
      var bits = [word];
      if (DENSE.test(word)) {
        try { bits = Array.from(new Intl.Segmenter('my', { granularity: 'word' }).segment(word), function (s) { return s.segment; }); }
        catch (e) { bits = pieces(word); }
        // A full stop never starts a line and an opening quote never ends one.
        bits = bits.reduce(function (l, b) { if (l.length && (CLOSE.test(b) || TAIL.test(b) || OPEN.test(l[l.length - 1]))) l[l.length - 1] += b; else l.push(b); return l; }, []);
      }
      bits.forEach(function (b, i) { out.push({ t: b, sp: i === 0 }); });
    });
    return out;
  }
  /** Fills lines up to [width]. Inside Burmese it breaks at a space when that leaves a good line, otherwise between words. */
  function fill(g, list, width) {
    var lines = [], cur = [], str = function (l) { return l.map(function (a, i) { return (a.sp && i ? ' ' : '') + a.t; }).join(''); };
    list.forEach(function (a) {
      if (cur.length && g.measureText(str(cur.concat(a))).width > width) {
        var k = cur.length; if (!a.sp) { for (var i = cur.length - 1; i > 0; i--) if (cur[i].sp) { if (g.measureText(str(cur.slice(0, i))).width > width * .62) k = i; break; } }
        lines.push(str(cur.slice(0, k))); cur = cur.slice(k);
      }
      cur.push(a);
    });
    if (cur.length) lines.push(str(cur));
    return lines;
  }
  /** The largest letters with which [text] fits; then lines of about the same length. */
  function set(g, text, o) {
    var list = atoms(text), my = MYANMAR.test(text), lead = my ? 1.72 : 1.3, size = my ? o.max * .84 : o.max, lines, w;
    for (; ; size -= 2) {
      g.font = o.weight + ' ' + size + 'px ' + o.font; lines = fill(g, list, o.width);
      if (size <= o.min || (lines.length * size * lead <= o.height && lines.every(function (l) { return g.measureText(l).width <= o.width; }))) break;
    }
    // One short word alone on the last line looks lost: slightly smaller letters bring it up.
    var lost = function (l) { var m = l.map(function (x) { return g.measureText(x).width; }); return l.length > 2 && m[m.length - 1] < .3 * Math.max.apply(null, m); };
    for (var q = size - 2, less; lost(lines) && q >= Math.max(o.min, size * .88); q -= 2) { g.font = o.weight + ' ' + q + 'px ' + o.font; less = fill(g, list, o.width); if (!lost(less)) { lines = less; size = q; break; } }
    g.font = o.weight + ' ' + size + 'px ' + o.font;
    var most = Math.max(1, Math.floor(o.height / (size * lead)));
    if (lines.length > most) { lines = lines.slice(0, most); lines[most - 1] = lines[most - 1].replace(/.{2}$/, '') + '…'; }
    else for (w = o.width - 12; w > o.width * .55; w -= 12) { var l = fill(g, list, w); if (l.length > lines.length || l.some(function (x) { return g.measureText(x).width > w; })) break; lines = l; }
    return { lines: lines, size: size, lead: size * lead, height: lines.length * size * lead, my: my, width: Math.max.apply(null, lines.map(function (l) { return g.measureText(l).width; })) };
  }
  function write(g, s, x, y) { s.lines.forEach(function (l, i) { g.fillText(l, x, y + s.lead * (i + .5) + s.size * (s.my ? .2 : .35)); }); }

  // ---- Shapes ----
  function round(g, x, y, w, h, r) { r = typeof r === 'number' ? [r, r, r, r] : r; g.beginPath(); g.moveTo(x + r[0], y); g.arcTo(x + w, y, x + w, y + h, r[1]); g.arcTo(x + w, y + h, x, y + h, r[2]); g.arcTo(x, y + h, x, y, r[3]); g.arcTo(x, y, x + w, y, r[0]); g.closePath(); }
  /** The woven stripe in a shape that is already the path. */
  function weave(g, x, y, w, h, dark) {
    g.save(); g.clip(); var tall = h > w, len = tall ? h : w, p = 0;
    WOVEN.forEach(function (s) { g.fillStyle = dark && s[1] === '#17141F' ? '#4A4060' : s[1]; if (tall) g.fillRect(x, y + p, w, s[0] * len + 1); else g.fillRect(x + p, y, s[0] * len + 1, h); p += s[0] * len; });
    g.restore();
  }

  function create(o) {
    var canvas = o.canvas, g = canvas.getContext('2d'), pet = null, box = null, char = '', busy = null, no3d = false, cuts = {};
    canvas.width = W; canvas.height = H;

    function name(d) { return d.pet + d.act + JSON.stringify(d.wear || {}); }
    /** The pet in a pose, with what it wears, cut out: { img, x, y, w, h } (the part of the picture that is drawn on). */
    function cut(d) {
      var id = d.pet, act = d.act, wear = d.wear || {}, key = name(d); if (cuts[key]) return Promise.resolve(cuts[key]);
      return (no3d ? Promise.reject() : Promise.resolve(o.engine())).then(function (Z) {
        if (!pet) {
          box = document.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:-3000px;top:0;width:1500px;height:1500px;pointer-events:none;opacity:0'; document.body.append(box);
          pet = Z.mount(box, { char: id, wear: wear, frame: 'close', dpr: 1, bare: true, back: 1.7, quality: 'high', onLost: function () { pet = null; no3d = true; } }); pet.pause(); char = id;
        }
        if (char !== id) { pet.setChar(id, wear); char = id; } else pet.setWear(wear);
        pet.still(act, AT[act] || 1.2);
        var c = document.createElement('canvas'); c.width = pet.canvas.width; c.height = pet.canvas.height; c.getContext('2d').drawImage(pet.canvas, 0, 0);
        var b = bounds(c); if (!b) throw new Error('nothing drawn');
        return (cuts[key] = b);
      }).catch(function () {
        // No 3D on this device: the picture of the same pet (without its things).
        no3d = true;
        return new Promise(function (ok, bad) { var i = new Image(); i.onload = function () { var c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); var b = bounds(c); if (b) ok(cuts[key] = b); else bad(); }; i.onerror = bad; i.src = o.picture(id, act); });
      });
    }
    function bounds(c) {
      var s = 4, w = Math.floor(c.width / s), h = Math.floor(c.height / s), t = document.createElement('canvas'); t.width = w; t.height = h; var q = t.getContext('2d', { willReadFrequently: true }); q.drawImage(c, 0, 0, w, h);
      var d = q.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1; for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 14) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      // Only the part with the pet is kept: a few poses would otherwise fill a small phone's memory.
      var px = Math.max(0, x0 - 1) * s, py = Math.max(0, y0 - 1) * s, k = document.createElement('canvas'); k.width = Math.min(c.width - px, (x1 - x0 + 3) * s); k.height = Math.min(c.height - py, (y1 - y0 + 3) * s); k.getContext('2d').drawImage(c, -px, -py); c.width = c.height = 0;
      return { img: k, x: 0, y: 0, w: k.width, h: k.height };
    }
    /** Stands the pet in a frame, feet on the floor, with a soft shadow under it. */
    function stand(b, cx, floor, w, h, ink, dark) {
      var k = Math.min(w / b.w, h / b.h), bw = b.w * k, bh = b.h * k;
      g.save(); g.translate(cx, floor - 8); g.scale(1, .13); var r = bw * .42, s = g.createRadialGradient(0, 0, 0, 0, 0, r); if (dark) ink = '#000000'; s.addColorStop(0, ink + (dark ? 'B3' : '4D')); s.addColorStop(.55, ink + (dark ? '66' : '26')); s.addColorStop(1, ink + '00'); g.fillStyle = s; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
      g.imageSmoothingQuality = 'high'; g.drawImage(b.img, b.x, b.y, b.w, b.h, cx - bw / 2, floor - bh, bw, bh);
      return floor - bh;
    }

    /** d: { kind: 'verse' | 'pet', pet, act, look: 'pet' | 'white' | 'dark', text, ref, ver, name, badge } */
    function paint(d, b) {
      var p = PAPER[(d.wear || {}).color] || PAPER[d.pet] || PAPER.koko, dark = d.look === 'dark', white = d.look === 'white';
      var page = dark ? '#17131F' : white ? '#FFFFFF' : p[0], ink = dark ? '#F6F2FF' : white ? '#17141F' : p[1], mark = dark ? p[0] : p[2], fam = o.font || 'GSF,MM,sans-serif';
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = page; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      if (d.kind === 'pet') pets(d, b, ink, mark, fam, dark, white); else verse(d, b, ink, mark, fam, dark);
    }
    function verse(d, b, ink, mark, fam, dark) {
      var text = String(d.text || '').replace(/\s+/g, ' ').trim(), rtl = RTL.test(text), tx = M + 84, tw = W - tx - M;
      // A long passage gets more of the page and the pet less, but never too little.
      var alone = d.act === 'none', petH = 640, s; g.direction = rtl ? 'rtl' : 'ltr';
      if (alone) s = set(g, text, { width: tw, height: 900, max: 128, min: 30, weight: 540, font: fam });
      else for (; ; petH -= 40) { s = set(g, text, { width: tw, height: H - 150 - petH - 170, max: 128, min: petH > 400 ? 40 : 28, weight: 540, font: fam }); if (petH <= 400 || s.size > (petH > 480 ? 62 : 44)) break; }
      var top = alone ? Math.max(140, (H - s.height) / 2 - 110) : 140, end = top + s.height + 74;
      // The ribbon in the Bible: the woven stripe, from the top of the page to the reference, with a cut end.
      var rx = rtl ? W - M - 38 : M; g.beginPath(); g.moveTo(rx, 0); g.lineTo(rx + 38, 0); g.lineTo(rx + 38, end + 26); g.lineTo(rx + 19, end); g.lineTo(rx, end + 26); g.closePath(); weave(g, rx, 0, 38, end + 26, dark);
      g.fillStyle = ink; g.textAlign = rtl ? 'right' : 'left'; g.font = '540 ' + s.size + 'px ' + fam; write(g, s, rtl ? W - tx : tx, top);
      g.fillStyle = mark; g.font = '680 40px ' + fam; g.fillText(d.ref || '', rtl ? W - tx : tx, end);
      if (d.ver) { var rw = g.measureText(d.ref || '').width + 18; g.globalAlpha = .7; g.fillStyle = ink; g.font = '480 30px ' + fam; g.fillText(d.ver, rtl ? W - tx - rw : tx + rw, end); g.globalAlpha = 1; }
      g.direction = 'ltr';
      if (b) stand(b, rtl ? 330 : W - 330, H - 74, 580, Math.min(petH + 40, H - 74 - end - 30), ink, dark);
      g.textAlign = rtl ? 'right' : 'left'; g.fillStyle = ink; g.font = '650 38px ' + fam; g.fillText('Zolai GPT', rtl ? W - M : M, H - 126);
      g.globalAlpha = .72; g.font = '450 29px ' + fam; g.fillText('zolaigptofficial.com', rtl ? W - M : M, H - 84); g.globalAlpha = 1;
    }
    function pets(d, b, ink, mark, fam, dark, white) {
      round(g, 150, -20, W - 300, 48, [0, 0, 16, 16]); weave(g, 150, 0, W - 300, 28, dark);
      var y = 96, text = String(d.text || '').trim();
      if (text) {
        var s = set(g, text, { width: 800, height: 230, max: 68, min: 34, weight: 600, font: fam }), bw = s.width + 112, bh = s.height + (s.my ? 36 : 56), bx = (W - bw) / 2;
        round(g, bx, y, bw, bh, [56, 56, 56, 14]); g.fillStyle = dark ? '#2B2539' : white ? '#EFEBFA' : '#FFFFFF'; g.fill();
        g.fillStyle = ink; g.font = '600 ' + s.size + 'px ' + fam; g.textAlign = 'center'; write(g, s, W / 2, y + (bh - s.height) / 2); g.textAlign = 'left'; y += bh;
      }
      if (b) stand(b, W / 2, 1044, 860, 1044 - y - 34, ink, dark);
      // The name, with the level and the streak.
      var name = String(d.name || ''), size = 118, badge = d.badge || ''; g.font = '720 ' + size + 'px ' + fam; while (size > 56 && g.measureText(name).width > (badge ? 610 : 900)) g.font = '720 ' + (size -= 4) + 'px ' + fam;
      var nw = g.measureText(name).width; g.font = '680 40px ' + fam; var pw = badge ? g.measureText(badge).width + 56 : 0, x = (W - nw - (badge ? pw + 28 : 0)) / 2;
      if (badge) { var gold = g.createLinearGradient(x + nw + 28, 0, x + nw + 28 + pw, 0); gold.addColorStop(0, '#FFD873'); gold.addColorStop(1, '#FFF1C9'); round(g, x + nw + 28, 1100, pw, 70, 35); g.fillStyle = gold; g.fill(); g.fillStyle = '#4A3000'; g.fillText(badge, x + nw + 56, 1149); }
      g.fillStyle = ink; g.font = '720 ' + size + 'px ' + fam; g.fillText(name, x, 1135 + size * .36);
      var a = 'Zolai GPT', c = 'zolaigptofficial.com', aw, cw; g.font = '650 32px ' + fam; aw = g.measureText(a).width; g.font = '450 30px ' + fam; cw = g.measureText(c).width; x = (W - aw - cw - 18) / 2;
      g.globalAlpha = .72; g.fillText(c, x + aw + 18, H - 58); g.globalAlpha = 1; g.font = '650 32px ' + fam; g.fillText(a, x, H - 58);
    }

    var last = null, turn = 0, painted = false;
    /** The words are on the screen before the work on the first pet starts: on a slow phone that holds everything up for seconds. */
    function seen() { return new Promise(function (ok) { var t = setTimeout(ok, 250); requestAnimationFrame(function () { setTimeout(function () { clearTimeout(t); ok(); }, 30); }); }); }
    return {
      /** Draws the card: the first time the words at once and the pet as soon as it is ready. The promise is true when all of it shows. */
      draw: function (d) {
        last = d; var me = ++turn, f = document.fonts, want = (d.text || '') + (d.name || '') + (d.ref || '') + 'Zolai';
        var fonts = f ? Promise.all([540, 680].map(function (w) { return f.load(w + ' 40px GSF', want); }).concat(MYANMAR.test(want) ? f.load('540 40px MM', want) : [])).catch(function () { }) : Promise.resolve();
        return fonts.then(function () {
          if (me !== turn) return false; var b = cuts[name(d)], done = b || d.act === 'none', first = !painted; if (done || first) paint(d, b); painted = true;
          return done ? true : (first ? seen() : Promise.resolve()).then(function () { return me === turn ? cut(d) : null; }).then(function (c) { if (me !== turn) return false; paint(d, c); return true; }, function () { if (me !== turn) return false; paint(d, null); return true; });
        });
      },
      /** The finished picture. */
      blob: function () { return new Promise(function (ok) { canvas.toBlob(ok, 'image/jpeg', .93); }); },
      data: function () { return canvas.toDataURL('image/jpeg', .93); },
      get card() { return last; },
      destroy: function () { turn++; try { pet && pet.destroy(); } catch (e) { /* gone */ } box && box.remove(); pet = box = null; cuts = {}; },
    };
  }

  root.ZolaiPetCard = { create: create, poses: POSES, paper: PAPER, W: W, H: H, _atoms: atoms, _pieces: pieces };
})(typeof window !== 'undefined' ? window : globalThis);
