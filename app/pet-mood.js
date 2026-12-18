// Pet 2.0 mood layer (roadmap P2.3, P2.5, P2.8).
// The SAME file is used by Android (app/src/main/assets/pet/pet-mood.js, loaded by pet.html)
// and by the web app (/app/pet-mood.js, loaded by pet.js). Change both copies together.
//
// It decides how the pet feels (8 moods) from what happens in the chat, and tells the 3D engine
// (zolai-pet.js) which action to play. It also keeps a small on-device memory of what you ask
// about most (the pet's "hobby"); nothing is sent anywhere.
(function (root) {
  'use strict';

  var MOODS = ['idle', 'listening', 'thinking', 'speaking', 'happy', 'sleepy', 'proud', 'sad'];
  // Actions that keep going until the answer is done.
  var WORK = ['think', 'code', 'bible', 'draw', 'write', 'search'];
  // Actions that play out by themselves (same as before Pet 2.0).
  var SHORT = { sleepy: 9000, jump: 7000, sing: 7000, translate: 7000 };
  // Actions the pet can take up as a hobby when you ask for them often.
  var HOBBY = ['code', 'bible', 'draw', 'write', 'search', 'translate', 'sing'];
  var T = {
    hello: 3500, wake: 2500, listen: 6000, happy: 4000, proud: 5000, sad: 6500, cry: 3200,
    hobby: 60000, hobbyPlay: 5000, sleep: 120000, poke: 2500,
  };
  var LIKES_KEY = 'zgapp-pet-likes';
  var HOBBY_MIN = 3;

  function moodOfShort(a) { return a === 'sleepy' ? 'sleepy' : a === 'translate' ? 'thinking' : 'happy'; }

  /**
   * The state machine itself, without timers or the engine (so it can be tested).
   * state: { mood, action, working }. Returns the next state plus what to do:
   *   play: action to play (or null), work: play it as work, finish: end the work animation,
   *   hold: ms until the pet settles back to idle (0 = stay), finishIn: ms until finish (for cry).
   */
  function step(s, ev) {
    var out = { mood: s.mood, action: s.action, working: s.working, play: null, work: false, finish: false, hold: 0, finishIn: 0 };
    function go(mood, action, hold, work) { out.mood = mood; out.action = action; out.play = action; out.hold = hold || 0; out.work = !!work; out.working = !!work; }
    switch (ev.type) {
      case 'typing':
        if (s.working) return out;
        if (s.mood === 'sleepy') { go('listening', 'hello', T.wake); return out; }
        if (s.action === 'listen') { out.hold = T.listen; return out; }
        go('listening', 'listen', T.listen); return out;
      case 'ask': {
        var a = ev.action || 'think';
        if (a === 'hello') { go('happy', 'hello', T.hello); return out; }
        if (SHORT[a]) { go(moodOfShort(a), a, SHORT[a]); return out; }
        if (WORK.indexOf(a) < 0) a = 'think';
        go('thinking', a, 0, true); return out;
      }
      case 'speak':
        // A plain question: the pet answers when the text starts coming. Coding, painting, ... keep going.
        if (s.working && s.action === 'think') { go('speaking', 'talk', 0, true); }
        return out;
      case 'done':
        if (ev.failed) { go('sad', 'cry', T.sad, true); out.finishIn = T.cry; out.working = false; return out; }
        if (!s.working) return out;
        out.mood = 'happy'; out.action = 'done'; out.working = false; out.finish = true; out.hold = T.happy; return out;
      case 'cheer':
        if (s.working) return out;
        go('proud', 'jump', T.proud); return out;
      case 'poke':
        // A tap on the pet: a happy little reaction (the engine also squashes and bounces).
        if (s.working || s.mood === 'proud') return out;
        go('happy', 'happy', T.poke); return out;
      case 'hobby':
        if (s.working || s.action !== 'idle' || !ev.action) return out;
        go('idle', ev.action, T.hobbyPlay); return out;
      case 'sleep':
        if (s.working || s.action !== 'idle') return out;
        go('sleepy', 'sleepy'); return out;
      case 'settle':
        if (s.working) return out;
        go('idle', 'idle'); return out;
      default:
        return out;
    }
  }

  /** On-device memory of what you ask about (P2.5). store: { getItem, setItem } (e.g. localStorage) or null. */
  function memory(store) {
    var likes = {};
    try { likes = JSON.parse((store && store.getItem(LIKES_KEY)) || '{}') || {}; } catch (e) { likes = {}; }
    return {
      note: function (action) {
        if (HOBBY.indexOf(action) < 0) return;
        likes[action] = Math.min(9999, (likes[action] || 0) + 1);
        try { store && store.setItem(LIKES_KEY, JSON.stringify(likes)); } catch (e) {}
      },
      /** The action asked for most (at least HOBBY_MIN times), or ''. */
      favourite: function () {
        var best = '', n = HOBBY_MIN - 1;
        for (var k in likes) if (HOBBY.indexOf(k) >= 0 && likes[k] > n) { best = k; n = likes[k]; }
        return best;
      },
      likes: function () { var c = {}; for (var k in likes) c[k] = likes[k]; return c; },
      forget: function () { likes = {}; try { store && store.removeItem && store.removeItem(LIKES_KEY); } catch (e) {} },
    };
  }

  /** True when the device asks for less motion: then the pet shows its still picture (P2.8). */
  function reducedMotion() {
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  /**
   * The controller used by pet.html and pet.js.
   * opts: { pet (engine handle or null), onMood(mood, action), store, timers: { set, clear } }
   */
  function create(opts) {
    opts = opts || {};
    var pet = opts.pet || null;
    var timers = opts.timers || { set: function (f, ms) { return setTimeout(f, ms); }, clear: function (t) { clearTimeout(t); } };
    var mem = memory(opts.store || null);
    var s = { mood: 'happy', action: 'hello', working: false };
    var holdT = 0, finishT = 0, sleepT = 0, hobbyT = 0;

    function tell() { try { opts.onMood && opts.onMood(s.mood, s.action); } catch (e) {} }
    function apply(r) {
      s = { mood: r.mood, action: r.action, working: r.working };
      if (r.play && pet) { try { pet.play(r.play, r.work ? { work: true } : undefined); } catch (e) {} }
      if (r.finish && pet) { try { pet.finish(); } catch (e) {} }
      timers.clear(finishT);
      if (r.finishIn) finishT = timers.set(function () { if (pet) try { pet.finish(); } catch (e) {} }, r.finishIn);
      if (r.play || r.finish || r.hold) { timers.clear(holdT); if (r.hold) holdT = timers.set(function () { send({ type: 'settle' }); }, r.hold); }
      if (r.play || r.finish) tell();
    }
    function send(ev) { var r = step(s, ev); apply(r); if (ev.type === 'typing' || ev.type === 'ask' || ev.type === 'done') awake(); return s; }
    // Quiet for a minute: the pet does its hobby once. Two minutes: it gets sleepy.
    function awake() {
      timers.clear(sleepT); timers.clear(hobbyT);
      sleepT = timers.set(function () { send({ type: 'sleep' }); }, T.sleep);
      hobbyT = timers.set(function () { var f = mem.favourite(); if (f) apply(step(s, { type: 'hobby', action: f })); }, T.hobby);
    }

    var api = {
      /** A message was sent. action: what the engine (or the mode) says it is about. */
      ask: function (text, mode, classify) {
        mode = mode || {};
        var a = mode.image ? 'draw' : mode.research ? 'search' : mode.agent ? 'code' : (classify ? classify(String(text || '')) : 'think');
        mem.note(a);
        return send({ type: 'ask', action: a });
      },
      /** The answer started to stream in. */
      speak: function () { return send({ type: 'speak' }); },
      /** The answer finished (failed = an error). */
      done: function (failed) { return send({ type: 'done', failed: !!failed }); },
      /** The user is typing. */
      typing: function () { return send({ type: 'typing' }); },
      /** A level up, a streak or a finished practice. */
      cheer: function () { return send({ type: 'cheer' }); },
      /** The user tapped the pet; x, y (optional, -1..1): where on the pet's window. */
      poke: function (x, y) { if (pet && pet.poke) try { pet.poke(x, y); } catch (e) {} var r = send({ type: 'poke' }); awake(); return r; },
      /** Settle back to idle after the greeting (or after ms). */
      settle: function (ms) { timers.clear(holdT); holdT = timers.set(function () { send({ type: 'settle' }); }, ms || 0); },
      /** The 3D engine finished loading (web loads it later): play what the pet is doing now. */
      attach: function (p) { pet = p || null; if (pet) try { pet.play(s.action === 'done' ? 'happy' : s.action, s.working ? { work: true } : undefined); } catch (e) {} },
      get state() { return { mood: s.mood, action: s.action, working: s.working }; },
      memory: mem,
    };
    tell(); awake();
    return api;
  }

  var ZolaiPetMood = { MOODS: MOODS, TIMES: T, step: step, memory: memory, create: create, reducedMotion: reducedMotion, version: 1 };
  root.ZolaiPetMood = ZolaiPetMood;
  if (typeof module === 'object' && module.exports) module.exports = ZolaiPetMood;
})(typeof window !== 'undefined' ? window : globalThis);
