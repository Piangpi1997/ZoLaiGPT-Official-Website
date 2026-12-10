// Coding class: short lessons taught in the chat by a patient teacher, in English, Burmese or Zomi.
// Each lesson starts a chat with a teaching Gem; progress is kept on this device.
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const COURSES = [
  { id: 'py', name: 'Python', color: ['#3776AB', '#FFD43B'], lessons: [
    'Your first program: print and comments', 'Variables and numbers', 'Text (strings) and input', 'If, elif and else',
    'Loops: for and while', 'Lists', 'Dictionaries', 'Functions', 'Errors and try/except', 'Mini project: a budget calculator'] },
  { id: 'web', name: 'Web: HTML, CSS, JavaScript', color: ['#E44D26', '#F7DF1E'], lessons: [
    'What a web page is: HTML tags', 'Headings, text, links and images', 'CSS: colours, fonts and spacing', 'Layout with Flexbox',
    'JavaScript: variables and events', 'Change the page with the DOM', 'Forms and buttons', 'Mini project: a church event page'] },
  { id: 'kt', name: 'Android with Kotlin', color: ['#7F52FF', '#3DDC84'], lessons: [
    'Kotlin basics: val, var and types', 'Functions and null safety', 'Classes and data classes', 'Jetpack Compose: your first screen',
    'State: a counter button', 'Lists on screen (LazyColumn)', 'Mini project: a Bible verse app'] },
  { id: 'sql', name: 'Data and SQL', color: ['#00758F', '#F29111'], lessons: [
    'Tables, rows and columns', 'SELECT and WHERE', 'ORDER BY, LIMIT and COUNT', 'GROUP BY', 'JOIN two tables', 'Mini project: a members list report'] },
];

export function openCodingClass(A) {
  const L = (en, my, zom) => ({ en, my, zom })[A.lang()] || en;
  const lang = { en: 'English', my: 'Burmese (Myanmar)', zom: 'Zomi (Tedim)' }[A.lang()] || 'English';
  A.openView(L('Coding class', 'Coding သင်တန်း', 'Coding sinna'), (body) => {
    const done = new Set(get('zgapp-code-done', []));
    body.innerHTML = `<div class="page cls"><p class="muted cls-note">${A.esc(L('Short lessons with a patient teacher. Each one explains, shows an example, then gives you a small exercise and checks your answer.', 'ဆရာက ရှင်းပြ၊ ဥပမာပြ၊ လေ့ကျင့်ခန်း ပေးပြီး အဖြေကို စစ်ပေးတဲ့ သင်ခန်းစာ တိုလေးတွေ။', 'Sia in a gen, entekna a lak, sinna a pia in na dawnna a en sak hi.'))}</p></div>`;
    const page = body.querySelector('.cls');
    for (const c of COURSES) {
      const n = c.lessons.filter((_, i) => done.has(`${c.id}.${i}`)).length;
      const sec = document.createElement('section'); sec.className = 'cls-c';
      sec.style.setProperty('--c1', c.color[0]); sec.style.setProperty('--c2', c.color[1]);
      sec.innerHTML = `<div class="cls-h"><b>${A.esc(c.name)}</b><small>${n}/${c.lessons.length}</small></div><div class="cls-bar"><i style="width:${Math.round((n / c.lessons.length) * 100)}%"></i></div>`;
      c.lessons.forEach((title, i) => {
        const id = `${c.id}.${i}`;
        const b = document.createElement('button'); b.className = 'cls-l' + (done.has(id) ? ' done' : '');
        b.innerHTML = `<span class="cls-n">${done.has(id) ? '✓' : i + 1}</span><span>${A.esc(title)}</span>`;
        b.onclick = () => {
          put('zgapp-code-done', [...new Set([...get('zgapp-code-done', []), id])]);
          A.closeView();
          A.startLesson({
            name: `${c.name} · ${i + 1}`, emoji: '👩‍🏫', color: 4285887999,
            instructions: [
              `You are a patient coding teacher. Teach in ${lang}; keep code, keywords and error messages in English.`,
              `Course: ${c.name}. Lesson ${i + 1} of ${c.lessons.length}: "${title}". Earlier lessons: ${c.lessons.slice(0, i).join('; ') || 'none'}.`,
              'Teach one small step at a time: a short explanation with an everyday example, then a tiny code example with a one-line comment per line,',
              'then ONE small exercise. Wait for the learner\'s answer. Check it kindly: say what is right, fix what is wrong, and show the corrected code.',
              'Use simple words. If the learner is stuck, give a hint before the answer. At the end of the lesson, give a 3-question quiz and then say the next lesson\'s title.',
            ].join(' '),
          }, L(`Start lesson ${i + 1}: ${title}`, `သင်ခန်းစာ ${i + 1} စမယ်: ${title}`, `Sinna ${i + 1} kipan: ${title}`));
        };
        sec.append(b);
      });
      page.append(sec);
    }
  });
}
