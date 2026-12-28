/*
 * What the assistant does with the phone (map, message, call, song, calendar, alarm), in a browser.
 * The Android app opens the other app by itself. A page may not, so the same thing waits under the answer as a button.
 */
const L = (lang, en, my) => lang === 'my' ? my : en;
const str = (v) => typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
const two = (n) => String(n).padStart(2, '0');
const whole = (v, max) => { const n = Math.floor(Number(v)); return v !== null && v !== '' && n >= 0 && n <= max ? n : null; };
const local = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** The next time it is [hour]:[minute] (on one of [days], 1 = Sunday). */
export function nextAt(hour, minute, days = [], now = new Date()) {
  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, minute);
    if (d > now && (!days.length || days.includes(d.getDay() + 1))) return d;
  }
  return null;
}

/** { draft } (a card to approve) or { link } (a button) for one action; null when there is nothing to show. */
export function phoneAction(name, args, lang, now = new Date()) {
  const a = args || {}, q = encodeURIComponent, link = (icon, title, sub, more) => ({ link: { icon, title, sub, ...more } });
  if (name === 'add_calendar_event') return str(a.title) && /^\d{4}-\d{2}-\d{2}/.test(str(a.start)) ? { draft: { kind: 'event', title: str(a.title), start: str(a.start), end: str(a.end), location: str(a.location) } } : null;
  if (name === 'add_task') return str(a.title) ? { draft: { kind: 'event', title: str(a.title), start: (/^\d{4}-\d{2}-\d{2}/.exec(str(a.due)) || [local(now).slice(0, 10)])[0], details: str(a.notes) } } : null;
  if (name === 'send_email') return str(a.body) || str(a.subject) ? { draft: { kind: 'email', to: str(a.to), subject: str(a.subject), body: str(a.body) } } : null;
  if (name === 'set_alarm') {
    const hour = whole(a.hour, 23), minute = whole(a.minute ?? 0, 59) ?? 0; if (hour === null) return null;
    const days = [...new Set((Array.isArray(a.days) ? a.days : []).map(Number).filter((d) => d >= 1 && d <= 7))];
    return { draft: { kind: 'alarm', title: str(a.label) || L(lang, 'Alarm', 'နှိုးစက်'), start: local(nextAt(hour, minute, days, now)), recur: days.length ? 'RRULE:FREQ=WEEKLY;BYDAY=' + days.map((d) => DAYS[d - 1]).join(',') : undefined } };
  }
  if (name === 'set_timer') {
    const s = whole(a.seconds, 86_400);
    return s ? link('⏳', str(a.label) || L(lang, 'Timer', 'Timer'), clock(s) + ' · ' + L(lang, 'tap to start, keep this page open', 'နှိပ်ပြီး စပါ၊ ဒီစာမျက်နှာကို ဖွင့်ထားပါ'), { timer: s }) : null;
  }
  if (name === 'open_maps') {
    const place = str(a.query), mode = /^(driving|walking|transit|bicycling)$/.test(a.mode) ? '&travelmode=' + a.mode : ''; if (!place) return null;
    return link('🧭', place, a.directions === true ? L(lang, 'Directions in Google Maps', 'Google Maps မှာ လမ်းကြောင်း ကြည့်ရန်') : L(lang, 'Open in Google Maps', 'Google Maps မှာ ဖွင့်ရန်'),
      { url: a.directions === true ? `https://www.google.com/maps/dir/?api=1&destination=${q(place)}${mode}` : `https://www.google.com/maps/search/?api=1&query=${q(place)}` });
  }
  if (name === 'play_media') {
    const s = str(a.query); if (!s) return null;
    const [app, url] = a.app === 'spotify' ? ['Spotify', 'https://open.spotify.com/search/'] : a.app === 'youtube_music' ? ['YouTube Music', 'https://music.youtube.com/search?q='] : ['YouTube', 'https://www.youtube.com/results?search_query='];
    return link('🎵', s, L(lang, `Open in ${app}`, `${app} မှာ ဖွင့်ရန်`), { url: url + q(s) });
  }
  if (name === 'call_phone') {
    const n = str(a.number).replace(/[^\d+*#]/g, '');
    return n ? link('📱', str(a.name) || n, L(lang, `Call ${n}`, `${n} ကို ဖုန်းခေါ်ရန်`), { url: 'tel:' + n.replace(/#/g, '%23') }) : null;
  }
  if (name === 'send_message') {
    const text = str(a.text), to = str(a.to).replace(/[^\d+]/g, ''); if (!text) return null;
    const go = (app, url) => link('💬', text.length > 80 ? text.slice(0, 79) + '…' : text, L(lang, `Open in ${app}, then press send`, `${app} မှာ ဖွင့်ပြီး ပို့ရန် နှိပ်ပါ`), url ? { url } : { share: text });
    if (a.app === 'whatsapp') return go('WhatsApp', `https://wa.me/${to.replace('+', '')}?text=${q(text)}`);
    if (a.app === 'telegram') return go('Telegram', `https://t.me/share/url?url=&text=${q(text)}`);
    if (a.app === 'viber') return go('Viber', `viber://forward?text=${q(text)}`);
    if (a.app === 'messenger') return go('Messenger', '');
    return go('SMS', `sms:${to}?&body=${q(text)}`);
  }
  return null;
}

export const clock = (s) => (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + two(Math.floor(s / 60) % 60) + ':' + two(s % 60);

/** Runs a timer in [node] (its text counts down); a second tap stops it. */
const running = new WeakMap();
export function runTimer(node, seconds, idle, over) {
  if (running.has(node)) { clearInterval(running.get(node)); running.delete(node); node.textContent = idle; return; }
  const end = Date.now() + seconds * 1000;
  let sound = null; try { sound = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* a silent browser */ }
  const tick = () => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); node.textContent = clock(left); if (left) return;
    clearInterval(running.get(node)); running.delete(node); node.textContent = over;
    navigator.vibrate?.([400, 200, 400, 200, 400]);
    if (sound) for (let i = 0; i < 6; i++) { const o = sound.createOscillator(), g = sound.createGain(), at = sound.currentTime + i * 0.6; o.frequency.value = 880; g.gain.setValueAtTime(0.25, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.45); o.connect(g).connect(sound.destination); o.start(at); o.stop(at + 0.5); }
  };
  running.set(node, setInterval(tick, 250)); tick();
}

/** Said to the assistant with a question about an alarm or a timer, so that it does not claim that one is set. */
export const alarmNote = (text) => /alarm|timer|wake me|remind|နှိုး|တိုင်မာ|သတိပေး/i.test(text || '')
  ? 'I am in a web browser, not the phone app. After set_alarm or set_timer nothing is set yet: a button appears under your answer. Say in one short sentence that I must tap it. Never say that the alarm or timer is set.' : null;
