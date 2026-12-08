/* ════════════════════════════════════════════════════════════════════════════
   THE SHOP + THE LOGO CLOCK (Eric 12-07: "use the logo in the nav bar, the
   centre one, as a link to the shop … we'd use it to show countdowns and the
   dot can turn into a clock hand that slowly counts down").

   SD.logoSvg(cls) — the belt-drive mark inline (same geometry as
   images/spindeck-mark-white.svg) with its centre dot able to grow into a
   hand. Every .lg on the page is driven by ONE rAF loop:
     · the dot stretches into a hand (once, on first paint),
     · the hand sweeps COUNTER-clockwise toward 12 like a seconds hand counting
       down — one turn a minute, pointing at the seconds left,
   so the mark reads as a clock ticking down to the next drop.
   DROP_AT is a placeholder: no shop exists yet. Change it, or set it to 0 to
   turn the clock off (the dot stays a dot).
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  const SD = window.SD, esc = SD.esc;

  /* ← PLACEHOLDER drop time. For the mock (Eric 12-07: "start 24:00:00") the
     drop is 24 hours after your first visit, kept in localStorage so it keeps
     counting down across reloads, and restarted once it runs out. For a real
     drop, replace with a fixed time: new Date('2027-01-15T18:00:00').getTime(). */
  /* 12-07: the countdown is OFF for now ("take the countdown down") — the hand stays a dot, the nav
     reads "Shop", the shop page has no clock. Flip COUNTDOWN to true to bring the 24h demo back. */
  const COUNTDOWN = false;
  const DROP_AT = !COUNTDOWN ? 0 : (function () {
    let t = +(localStorage.getItem('sdweb:dropAt') || 0);
    if (!t || t <= Date.now()) { t = Date.now() + 24 * 3600e3; try { localStorage.setItem('sdweb:dropAt', t); } catch (e) {} }
    return t;
  })();
  const DROP_NAME = 'The first Spindeck drop';
  const CX = 480.68, CY = 479.79, HAND = 300;                   // record centre, hand length (svg units)

  SD.logoSvg = function (cls) {
    return `<svg class="lg ${cls || ''}" viewBox="-20 -20 1140 1005" aria-hidden="true">
      <path d="M478.336 963.436L482.065 963.441C482.065 963.441 912.289 963.507 982.013 963.507C1051.74 963.507 1126.74 888.278 1088.6 776.094C1050.46 663.91 951.832 354.175 951.832 354.175C889.26 159.306 702.337 0.749782 480.668 0.749763C215.616 0.749801 0.750065 216.256 0.74992 482.097C0.749897 747.157 214.356 962.176 478.336 963.436Z"/>
      <path class="lg-fill" fill-rule="evenodd" d="M478.336 963.436L482.065 963.441C482.065 963.441 912.289 963.507 982.013 963.507C1051.74 963.507 1126.74 888.278 1088.6 776.094C1050.46 663.91 951.832 354.175 951.832 354.175C889.26 159.306 702.337 0.749782 480.668 0.749763C215.616 0.749801 0.750065 216.256 0.74992 482.097C0.749897 747.157 214.356 962.176 478.336 963.436Z M70.93 479.79a409.75 409.75 0 1 0 819.5 0a409.75 409.75 0 1 0 -819.5 0Z M881.17 833.22a88 88 0 1 0 176 0a88 88 0 1 0 -176 0Z"/>
      <circle cx="${CX}" cy="${CY}" r="409.75"/>
      <g class="lg-hand"><line x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY}"/></g>
      <circle class="lg-dot" cx="${CX}" cy="${CY}" r="58"/>
      <circle cx="969.17" cy="833.22" r="88"/>
    </svg>`;
  };

  const left = () => Math.max(0, DROP_AT - Date.now());
  SD.dropLeft = left;
  const pad = n => String(n).padStart(2, '0');
  SD.fmtCountdown = function (ms) {
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    return { d, h: pad(h), m: pad(m), s: pad(s % 60) };
  };

  // the nav's logo becomes the clock (index.html leaves #tbLogo empty for it)
  const slot = document.getElementById('tbLogo');
  if (slot) slot.outerHTML = SD.logoSvg('tb-icon') + '<span class="tb-cd"><span class="tb-cd-t"></span><span class="tb-cd-w">Shop</span></span>';

  // one loop for every logo clock on the page
  let grownAt = 0;
  function tick(now) {
    if (!grownAt) grownAt = now;
    const on = DROP_AT && left() > 0;
    const grow = on ? Math.min(1, (now - grownAt) / 900) : 0;
    const ease = 1 - Math.pow(1 - grow, 3);
    const ms = left();
    const deg = -((ms % 60000) / 60000) * 360;       // seconds left in this minute → angle (toward 12 as it runs out)
    document.querySelectorAll('svg.lg').forEach(svg => {
      const line = svg.querySelector('.lg-hand line');
      if (!line) return;
      line.setAttribute('y2', (CY - HAND * ease).toFixed(1));
      svg.querySelector('.lg-hand').setAttribute('transform', `rotate(${deg.toFixed(2)} ${CX} ${CY})`);
    });
    // the shop page's numbers
    const cd = document.querySelector('.shop-cd');
    if (cd) {
      const t = SD.fmtCountdown(ms);
      cd.querySelector('[data-u="d"]').textContent = t.d;
      cd.querySelector('[data-u="h"]').textContent = t.h;
      cd.querySelector('[data-u="m"]').textContent = t.m;
      cd.querySelector('[data-u="s"]').textContent = t.s;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  /* Under the nav logo: the countdown (d · h:m:s); hovering the logo swaps it
     for the word "Shop". No countdown → nothing until you hover, then "Shop". */
  function navCd() {
    const a = document.querySelector('.tb-brand'), t = a && a.querySelector('.tb-cd-t');
    if (!t) return;
    const ms = left(), on = DROP_AT && ms > 0;
    a.classList.toggle('has-cd', !!on);
    if (on) { const H = Math.floor(ms / 3600000), M = Math.floor(ms / 60000) % 60, S = Math.floor(ms / 1000) % 60; t.textContent = [H, M, S].map(pad).join(' · '); }   // HH · MM · SS, middle dots (12-07)
  }
  navCd();
  setInterval(navCd, 250);   // 250ms so the seconds never skip

  /* ── #/shop ─────────────────────────────────────────────────────────────── */
  SD.pages = SD.pages || {};
  SD.pages.shop = function (view) {
    if (!(DROP_AT && left() > 0)) {   // no countdown: a plain shop page
      view.innerHTML = `
      <div class="shop">
        <div class="shop-clock">${SD.logoSvg('lg--big')}</div>
        <div class="shop-txt">
          <span class="shop-kick">Shop</span>
          <h1>Spindeck merch</h1>
          <p>Records, shirts and slipmats are on the way. Nothing's for sale yet — this is a placeholder for the shop.</p>
        </div>
      </div>`;
      return;
    }
    const when = new Date(DROP_AT).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    view.innerHTML = `
      <div class="shop">
        <div class="shop-clock">${SD.logoSvg('lg--big')}</div>
        <div class="shop-txt">
          <span class="shop-kick">Shop · next drop</span>
          <h1>${esc(DROP_NAME)}</h1>
          <div class="shop-cd">
            <span><b data-u="d">–</b><i>days</i></span><span><b data-u="h">–</b><i>hours</i></span>
            <span><b data-u="m">–</b><i>min</i></span><span><b data-u="s">–</b><i>sec</i></span>
          </div>
          <p>Drops ${esc(when)}. Nothing's for sale yet — this is a preview of how countdowns will look.</p>
        </div>
      </div>`;
  };
})();
