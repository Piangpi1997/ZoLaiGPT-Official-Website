// Picture viewer and editor — the same as the Android app's ImageViewer (feature/chat/ImageViewer.kt):
// tap a picture to see it full screen; Share, Copy, Save; Edit shows Draw, the AI edits and Rotate.
// AI edits are sent at once; a drawn-on or rotated picture waits in the composer for your words.

const TOOLS = [
  ['Remove background', 'နောက်ခံ ဖယ်', 'Nungzang phiat', 'Remove the background completely and leave only the main subject on a plain white background.'],
  ['Remove object', 'အရာဝတ္ထု ဖယ်', 'Thil phiat', 'Remove the main distracting object or the parts marked in red, and fill the area naturally so it looks untouched.'],
  ['Upscale', 'ပိုကြည်အောင်', 'Ciang zaw', 'Make this picture sharper and more detailed at higher resolution, keeping it exactly the same otherwise.'],
  ['Expand 16:9', '16:9 ချဲ့', '16:9 zaap', 'Extend this picture outward to a wide 16:9 frame, continuing the scene naturally on both sides.'],
  ['Cartoon', 'ကာတွန်း', 'Cartoon', 'Redraw this picture as a clean, colourful cartoon illustration.'],
  ['Oil painting', 'ဆီဆေးပန်းချီ', 'Oil painting', 'Redraw this picture as a classic oil painting with visible brush strokes.'],
  ['Black & white', 'အဖြူအမည်း', 'A vom a ngo', 'Turn this picture into a rich black and white photograph with good contrast.'],
];
const PENS = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#ffffff', '#111111'];
const ICON = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  close: ICON('<path d="M6 6l12 12M18 6L6 18"/>'),
  share: ICON('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>'),
  copy: ICON('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  save: ICON('<path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/>'),
  edit: ICON('<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="M14 7l3 3M19 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>'),
  draw: ICON('<path d="M3 21c3 0 4-2 6-4l9-9a2.1 2.1 0 0 0-3-3l-9 9c-2 2-3 3-3 7z"/>'),
  rotate: ICON('<path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 3.5v5h-5"/>'),
  undo: ICON('<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  done: ICON('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
};

/** Loads [src] into a canvas-friendly image (data: and our own links work; others may not allow it). */
async function loadImage(src) {
  const blob = await (await fetch(src)).blob();
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = url; await img.decode();
    return { img, blob };
  } finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
}
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const toBlob = (cv, type = 'image/png', q) => new Promise((r) => cv.toBlob(r, type, q));

/** Shares, copies or saves a picture; also from the row of buttons under an answer. */
export async function pictureTo(what, src, { L, toast }) {
  try {
    const { img: im, blob } = await loadImage(src);
    if (what === 'save') {
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'zolai-gpt.' + (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg') });
      link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    } else if (what === 'share') {
      const file = new File([blob], 'zolai-gpt.' + (blob.type.split('/')[1] || 'png'), { type: blob.type || 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { await navigator.clipboard.writeText(src.startsWith('data:') ? '' : src); toast(L('Link copied', 'Link copy ပြီး', 'Link copy zo')); }
    } else if (what === 'copy') {
      const cv = canvasOf(im.naturalWidth, im.naturalHeight); cv.getContext('2d').drawImage(im, 0, 0);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': await toBlob(cv) })]);
      toast(L('Copied', 'Copy ပြီးပါပြီ', 'Copy zo hi'));
    }
  } catch (err) { if (err?.name !== 'AbortError') toast(L('That did not work on this browser.', 'ဒီ browser မှာ မရပါ။', 'Hih browser ah a kizang kei hi.')); }
}

/**
 * Opens [src] full screen. [opts]: { L(en,my,zom), toast(text), edit(dataUrl, prompt|null) }.
 */
export function openImageViewer(src, opts) {
  const { L, toast } = opts;
  const root = document.createElement('div'); root.className = 'iv';
  root.innerHTML = `
    <button class="iv-x" aria-label="Close">${I.close}</button>
    <div class="iv-stage"><img alt=""></div>
    <div class="iv-tools" hidden></div>
    <div class="iv-bar">
      <button data-a="share">${I.share}<span>${L('Share', 'မျှဝေ', 'Share')}</span></button>
      <button data-a="copy">${I.copy}<span>${L('Copy', 'Copy', 'Copy')}</span></button>
      <button data-a="save">${I.save}<span>${L('Save', 'သိမ်း', 'Khol')}</span></button>
      ${opts.edit ? `<button data-a="edit">${I.edit}<span>${L('Edit', 'ပြင်', 'Khel')}</span></button>` : ''}
    </div>`;
  document.body.append(root);
  requestAnimationFrame(() => root.classList.add('on'));
  const img = root.querySelector('.iv-stage img'); img.src = src;
  const tools = root.querySelector('.iv-tools');
  const close = () => { root.classList.remove('on'); setTimeout(() => root.remove(), 180); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  root.querySelector('.iv-x').onclick = close;
  root.querySelector('.iv-stage').onclick = (e) => { if (e.target === e.currentTarget) close(); };

  const pill = (icon, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = (icon || '') + `<span>${label}</span>`; b.onclick = fn; return b; };
  const dataUrlOf = async () => { const { img: im } = await loadImage(src); const cv = canvasOf(im.naturalWidth, im.naturalHeight); cv.getContext('2d').drawImage(im, 0, 0); return cv.toDataURL('image/jpeg', 0.92); };
  const failed = () => toast(L('This picture cannot be edited here. Save it and attach it instead.', 'ဒီပုံကို ဒီမှာ ပြင်လို့ မရပါ။ သိမ်းပြီး ပြန်တွဲပါ။', 'Hih lim hih mun ah khel theih lo hi.'));
  const editWith = async (prompt) => { try { const d = await dataUrlOf(); close(); opts.edit(d, prompt); } catch { failed(); } };

  if (opts.edit) {
    tools.append(pill(I.draw, L('Draw', 'ရေးဆွဲ', 'Suai'), async () => {
      try { const { img: im } = await loadImage(src); draw(im); } catch { failed(); }
    }));
    for (const [en, my, zom, prompt] of TOOLS) tools.append(pill(null, L(en, my, zom), () => editWith(prompt)));
    tools.append(pill(I.rotate, L('Rotate', 'လှည့်', 'Heimang'), async () => {
      try {
        const { img: im } = await loadImage(src);
        const cv = canvasOf(im.naturalHeight, im.naturalWidth), g = cv.getContext('2d');
        g.translate(cv.width, 0); g.rotate(Math.PI / 2); g.drawImage(im, 0, 0);
        close(); opts.edit(cv.toDataURL('image/jpeg', 0.92), null);
      } catch { failed(); }
    }));
  }

  root.querySelector('.iv-bar').onclick = async (e) => {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'edit') { tools.hidden = !tools.hidden; return; }
    pictureTo(a, src, opts);
  };

  // Draw on the picture: pick a colour, draw with a finger, Undo, Done.
  function draw(im) {
    const box = document.createElement('div'); box.className = 'iv-draw';
    const max = 1600, k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = canvasOf(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)), g = cv.getContext('2d');
    let pen = PENS[0], strokes = [], cur = null;
    const paint = () => {
      g.drawImage(im, 0, 0, cv.width, cv.height);
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const s of strokes.concat(cur ? [cur] : [])) {
        g.strokeStyle = s.c; g.lineWidth = s.w; g.beginPath();
        s.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      }
    };
    const pens = PENS.map((c, i) => `<button class="iv-pen${i ? '' : ' on'}" data-c="${c}" style="background:${c}" aria-label="Colour"></button>`).join('');
    box.innerHTML = `<div class="iv-pens">${pens}</div><div class="iv-canvas"></div>
      <div class="iv-bar"><button data-d="cancel">${I.close}<span>${L('Cancel', 'မလုပ်တော့', 'Nawl')}</span></button><button data-d="undo">${I.undo}<span>${L('Undo', 'နောက်ပြန်', 'Kik')}</span></button><button data-d="done">${I.done}<span>${L('Done', 'ပြီးပြီ', 'Zo')}</span></button></div>`;
    box.querySelector('.iv-canvas').append(cv); root.append(box); paint();
    const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); cur = { c: pen, w: Math.max(4, cv.width / 120), p: [at(e)] }; paint(); };
    cv.onpointermove = (e) => { if (cur) { cur.p.push(at(e)); paint(); } };
    cv.onpointerup = cv.onpointercancel = () => { if (cur) { strokes.push(cur); cur = null; paint(); } };
    box.querySelector('.iv-pens').onclick = (e) => { const b = e.target.closest('.iv-pen'); if (!b) return; pen = b.dataset.c; box.querySelectorAll('.iv-pen').forEach((x) => x.classList.toggle('on', x === b)); };
    box.querySelector('.iv-bar').onclick = (e) => {
      const d = e.target.closest('button')?.dataset.d;
      if (d === 'cancel') box.remove();
      if (d === 'undo') { strokes.pop(); paint(); }
      if (d === 'done') { const url = cv.toDataURL('image/jpeg', 0.92); close(); opts.edit(url, null); }
    };
  }
}
