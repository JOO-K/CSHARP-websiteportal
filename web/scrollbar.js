/* ════════════════════════════════════════════════════════════════════════════
   THE VINYL SCROLLBAR (Eric 12-07: "no scroll bar … integrated into the side of
   the website so the other stuff doesn't move when you scroll … use our vinyl
   cd as the scroll bar and it fills with opacity as you get closer to the
   bottom"). Native scrollbars are hidden everywhere (desk.css), so nothing
   shifts when a page gets long. This draws one vinyl on the right edge that
   rides down as the page scrolls and fills gold left to right (like a rating
   disc), full at the bottom. Drag it, or click the track, to scroll. Hidden when the page doesn't
   scroll (Discover).
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  const bar = document.createElement('div');
  bar.className = 'vs';
  bar.innerHTML = '<div class="vs-track"></div><div class="vs-disc" role="scrollbar" aria-orientation="vertical" aria-label="Scroll"></div>';
  document.body.appendChild(bar);
  const disc = bar.querySelector('.vs-disc');
  const root = document.scrollingElement || document.documentElement;
  let idle;
  const FILL_EASE = 2.2;

  function geo() {
    const r = bar.getBoundingClientRect();
    return { top: r.top, room: Math.max(1, r.height - disc.offsetHeight) };
  }
  function paint() {
    const max = root.scrollHeight - innerHeight;
    const on = max > 4 && getComputedStyle(document.body).overflowY !== 'hidden';
    bar.classList.toggle('on', on);
    if (!on) return;
    const p = Math.min(1, Math.max(0, root.scrollTop / max));
    const g = geo();
    disc.style.transform = `translateY(${(p * g.room).toFixed(1)}px)`;
    // fills left → right, like a rating disc. Eased out (Eric 12-07: "fill faster
    // initially and drops off later, smoothly"): quick at the top, slowing toward
    // the bottom; still exactly full at the end. FILL_EASE 1 = linear.
    const f = 1 - Math.pow(1 - p, FILL_EASE);
    disc.style.setProperty('--p', (f * 100).toFixed(1) + '%');
    disc.setAttribute('aria-valuenow', Math.round(p * 100));
  }
  function wake() {
    bar.classList.add('busy');
    clearTimeout(idle);
    idle = setTimeout(() => bar.classList.remove('busy'), 900);
  }
  addEventListener('scroll', () => { paint(); wake(); }, { passive: true });
  addEventListener('resize', paint);
  addEventListener('hashchange', () => setTimeout(paint, 60));
  new ResizeObserver(paint).observe(document.body);

  // drag the disc / click the track
  function scrollToY(y, off) {
    const g = geo(), max = root.scrollHeight - innerHeight;
    const p = Math.min(1, Math.max(0, (y - g.top - off) / g.room));
    root.scrollTop = p * max;
  }
  disc.addEventListener('pointerdown', e => {
    e.preventDefault();
    const off = e.clientY - disc.getBoundingClientRect().top;
    disc.setPointerCapture(e.pointerId);
    bar.classList.add('drag');
    const mv = ev => scrollToY(ev.clientY, off);
    const up = () => { bar.classList.remove('drag'); disc.removeEventListener('pointermove', mv); disc.removeEventListener('pointerup', up); disc.removeEventListener('pointercancel', up); };
    disc.addEventListener('pointermove', mv);
    disc.addEventListener('pointerup', up);
    disc.addEventListener('pointercancel', up);
  });
  bar.querySelector('.vs-track').addEventListener('pointerdown', e => {
    scrollToY(e.clientY, disc.offsetHeight / 2);
  });
  paint();
})();
