// What every tool gets from the app itself, so all 38 feel the same:
// writing boxes that grow and keep a draft on this device, and the pet in the header
// that starts working when the tool does. No server, no credits.
import { petPicture, petChoice } from './pet.js?v=122';

const KEEP = new Set(['video', 'music', 'podcast', 'canvas']); // tools whose unsent words are kept on this device
const draftKey = (tool, el, i) => `zgapp-draft-${tool}-${(el.className || 'box').split(' ')[0]}-${i}`;
const read = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const write = (k, v) => { try { v ? localStorage.setItem(k, v.slice(0, 60000)) : localStorage.removeItem(k); } catch { /* full or private */ } };

function grow(ta) {
  if (ta.classList.contains('cv-doc') || !ta.offsetParent) return;
  ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(ta.scrollHeight + 3, ta.dataset.min | 0), Math.round(innerHeight * .5)) + 'px';
}
/** A long introduction shows two lines; a tap opens the rest. */
function lead(body) {
  const p = body.querySelector(':scope > p.muted, .page > p.muted, .page > .page > p.muted');
  if (!p || p.classList.contains('lead') || p.closest('.sheet') || p.textContent.length < 90 || p.matches('.shimmer')) return;
  p.classList.add('lead'); p.setAttribute('role', 'button'); p.tabIndex = 0; p.setAttribute('aria-expanded', 'false');
  const flip = () => p.setAttribute('aria-expanded', String(p.classList.toggle('open')));
  p.addEventListener('click', flip); p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
}
let watching = null;
/** Called when a tool has drawn itself. */
export function dress(body, tool) {
  watching?.disconnect(); lead(body);
  watching = new MutationObserver(() => lead(body)); watching.observe(body, { childList: true, subtree: true });
  const boxes = [...body.querySelectorAll('textarea')];
  boxes.forEach((ta, i) => {
    ta.dataset.min = ta.offsetHeight || 0;
    const key = tool && KEEP.has(tool.id) ? draftKey(tool.id, ta, i) : '';
    if (key) {
      if (!ta.value && read(key)) { ta.value = read(key); ta.dispatchEvent(new Event('input', { bubbles: true })); }
      let t = 0; ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => write(key, ta.value), 400); });
    }
    ta.addEventListener('input', () => grow(ta)); grow(ta);
  });
}

// ---- the pet works while the tool works ----
const WORK = /^\/(studio|image|research|agent|chat|review|khang|pdf|knowledge|dict|sermon|class|transcribe|tts)\b/;
let busy = 0;
function show(state) {
  const pet = document.getElementById('viewPet'), v = document.getElementById('view'); if (!pet || !v) return;
  v.classList.toggle('working', state === 'busy'); pet.classList.toggle('done', state === 'done');
  const img = pet.querySelector('img'), rest = v.dataset.act || 'face';
  if (img) img.src = petPicture(petChoice(), state === 'done' ? 'jump' : state === 'busy' ? { studio: 'code' }[rest] || (rest === 'idle' || rest === 'face' ? 'code' : rest) : rest);
}
/** Wraps a request to the server so the pet knows when it runs. */
export function track(path, method, promise) {
  if (!/post/i.test(method || '') || !WORK.test(path)) return promise;
  busy++; show('busy');
  const end = (ok) => { if (--busy > 0) return; busy = 0; show(ok ? 'done' : 'rest'); if (ok) setTimeout(() => { if (!busy) show('rest'); }, 2600); };
  promise.then(async (r) => {
    // A streamed answer is done when its stream is: watch a copy of it.
    if (!r.ok || !/event-stream/.test(r.headers.get('content-type') || '')) return end(r.ok);
    try { const rd = r.clone().body.getReader(); while (!(await rd.read()).done) { /* until the end */ } end(true); } catch { end(false); }
  }, () => end(false));
  return promise;
}
/** Screens slide into each other where the browser can (view transitions). */
export function morph(change) {
  if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return; }
  try { document.startViewTransition(change).finished.catch(() => {}); } catch { change(); }
}
