// Reading while an answer is written: the question goes to the top and the answer grows under it. The page does not run away
// from the first line; who wants to see the newest words taps ↓ (or pulls down to the end). Same as Android (feature/chat/ChatList.kt).
// Profile > "While an answer is written" brings the old way back: the page follows the end.
export function initFollow(scroll, msgs, A) {
  /** The question at the top: { room: height kept free under it, follow: the end is followed, touched: moved by hand }. */
  let turn = null, seen = 0;
  const end = () => scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight;
  const answer = () => msgs.lastElementChild;
  const down = document.createElement('button');
  down.type = 'button'; down.className = 'to-end'; down.hidden = true;
  down.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg><i></i>';
  A.composer.prepend(down);
  down.onclick = () => { if (turn) turn.follow = turn.touched = true; scroll.scrollTo({ top: scroll.scrollHeight, behavior: A.writing() ? 'auto' : 'smooth' }); };

  /** Keeps as much room under the answer as the question needs to stand at the top. → the place to scroll to */
  function makeRoom() {
    const a = answer(), q = a?.previousElementSibling; if (!q) return null;
    a.style.minHeight = '';
    const from = scroll.getBoundingClientRect().top - scroll.scrollTop, y = (n) => n.getBoundingClientRect().top - from;
    // It stands where the first message of a chat stands (under the pet). Of a long question only the end stays on the screen.
    const keep = Math.min(q.offsetHeight, scroll.clientHeight * .3), to = Math.max(0, y(q) + q.offsetHeight - keep - y(msgs.firstElementChild));
    turn.room = Math.max(0, Math.ceil(to + scroll.clientHeight - y(a) - parseFloat(getComputedStyle(scroll).paddingBottom)));
    a.style.minHeight = turn.room + 'px';
    return to;
  }
  function look() {
    const far = end() > 90; if (down.hidden === far) down.hidden = !far;
    down.classList.toggle('new', A.writing());
  }
  scroll.addEventListener('scroll', () => {
    if (turn?.touched) turn.follow = end() < 6 && answer()?.offsetHeight > turn.room + 2;
    requestAnimationFrame(look);
  }, { passive: true });
  for (const kind of ['wheel', 'touchmove', 'keydown']) scroll.addEventListener(kind, () => { if (turn) turn.touched = true; }, { passive: true });
  // The keyboard goes away after sending, or the phone is turned: the question stays where it was.
  new ResizeObserver(() => {
    if (scroll.clientHeight === seen) return; seen = scroll.clientHeight;
    if (turn && !turn.touched) { const to = makeRoom(); if (to != null) scroll.scrollTop = to; }
    look();
  }).observe(scroll);

  return {
    /** A new question and its answer are the last two messages. */
    start() {
      msgs.querySelectorAll('.msg.bot[style]').forEach((x) => { x.style.minHeight = ''; });
      if (!A.on()) { turn = null; scroll.scrollTop = scroll.scrollHeight; return; }
      turn = { room: 0, follow: false, touched: false };
      const to = makeRoom(); if (to == null) { turn = null; scroll.scrollTop = scroll.scrollHeight; return; }
      scroll.scrollTo({ top: to, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    },
    /** The last message was drawn again. */
    grown() {
      const a = answer(); if (turn && a) a.style.minHeight = turn.room + 'px';
      if (turn ? turn.follow : end() < 200) scroll.scrollTop = scroll.scrollHeight;
      look();
    },
    /** Another chat, or everything was drawn again. */
    reset() { turn = null; scroll.scrollTop = scroll.scrollHeight; look(); },
  };
}
