/* ════════════════════════════════════════════════════════════════════════════
   MARKETING THEMES (Eric 12-07: "a marketing button in the upper left with
   options to change the page theme to a marketing one — the layout doesn't
   change, just colours, and we add images to the sides").

   A theme = a set of CSS variables (body[data-theme="<id>"] in desk.css) +
   side art mounted in #mkt (fixed, behind the page, pointer-events off except
   its card). The Marketing button (top-left of the top bar) picks one; the
   choice is kept in localStorage (sdweb:theme).

   MOCKUP ONLY: "Paper Wings" is a made-up album for a real band, to show what
   an artist takeover could look like. The card says so. The band's photo
   comes from Deezer (the same API the site already uses); the wings and the
   paper bits are drawn here as SVG; the |-/ mark is set as type, a stand-in
   for the real logo.
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  // 12-09: the centre column the side art leaves clear — read from desk.css --mk-col (1120px; 1320px on 4K)
  const mkcol = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mk-col')) || 1220;
  const SD = window.SD, esc = SD.esc;

  let saved = '';   // the chosen theme (shown on the homepage only)
  const THEMES = [
    { id: '', name: 'Spindeck', sub: 'The default look' },
    { id: 'top', name: 'Twenty One Pilots', sub: 'Paper Wings · mock release', sw: ['#d7263d', '#efe6d4', '#14110f'] },
    { id: 'marias', name: 'The Marías', sub: 'Still water · mock', sw: ['#b5525c', '#ecd9d2', '#120a0c'] },
    { id: 'nina', name: 'Nina Jirachi', sub: 'Heartware · mock', sw: ['#6ef6ff', '#ff3df2', '#05060c'] },
    { id: 'aero', name: 'Aerosmith', sub: 'Night Train to Boston · mock', sw: ['#e2a634', '#d4572a', '#120d0a'] },
    { id: 'burial', name: 'Burial', sub: 'Sodium · mock EP', sw: ['#f39a3d', '#c4ccd1', '#080a0c'] },
    { id: 'slay', name: 'Slayyyter', sub: 'MIDWE$T PRINCE$$ · mock', sw: ['#ff4f6d', '#f1e6d6', '#100c0b'] },
    { id: 'rari', name: 'Sickboyrari', sub: 'Night count · mock', sw: ['#dfe6e1', '#6f7a74', '#050706'] },
  ];

  /* ── THE WINGS (round 6, Eric 12-07: back to the paper style, but "the
     feathers curved right"). Built the way feather/wing modelling papers and
     tools describe it (rachis + two vane outlines; feathers hung in tracts
     off a wing skeleton):
       FEATHER = a curved RACHIS (quadratic Bézier, base → tip, bent by `bend`)
       with two VANES whose width follows a profile along it: zero at the quill,
       swelling to full, rounding off at the tip; the leading vane narrower
       than the trailing one (`asym`) like a real flight feather. A centre line
       and a few barb notches give each one definition.
       WING = a skeleton (shoulder → elbow → wrist → hand tip) arching UP from
       the screen edge like the reference painting, with tracts hung off it,
       drawn back to front: primaries (long, from the hand, hanging down),
       secondaries (along the forearm), tertials (by the elbow), then the
       primary / greater / median coverts over their bases, lesser coverts
       scalloped along the leading edge (crimson), and the alula at the wrist.
     Every feather is a <g class="fth"> in its own frame (base 0,0, pointing
     +x) placed by translate+rotate, so the scroll flight can move it. */
  const qb = (p0, p1, p2, t) => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]];
  function featherPath(L, w, bend, asym) {
    const P0 = [0, 0], P1 = [L * 0.5, bend * L], P2 = [L, 0], N = 18, lead = [], trail = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = qb(P0, P1, P2, t), d = [2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]), 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1])];
      const dl = Math.hypot(d[0], d[1]) || 1, nx = -d[1] / dl, ny = d[0] / dl;
      const u = Math.max(0, (t - 0.07) / 0.93);                                      // the bare quill first
      const prof = u <= 0 ? 0 : Math.pow(u, 0.42) * Math.pow(Math.max(0, 1 - Math.pow(u, 3.2)), 0.62);   // swell, then taper to a soft point
      const wl = w * (1 - asym) * prof, wt = w * asym * prof;
      lead.push([p[0] + nx * wl, p[1] + ny * wl]);
      trail.push([p[0] - nx * wt, p[1] - ny * wt]);
    }
    const pts = lead.concat(trail.reverse());
    // smooth closed outline (Catmull-Rom → cubic Béziers)
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[(i - 1 + pts.length) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    const mid = qb(P0, P1, P2, 0.5);
    const rach = `M${(L * 0.04).toFixed(1)} 0Q${P1[0].toFixed(1)} ${P1[1].toFixed(1)} ${(L * 0.9).toFixed(1)} ${(qb(P0, P1, P2, 0.9)[1]).toFixed(1)}`;
    // two or three barb notches on the trailing vane: short strokes angled toward the tip
    let barbs = '';
    [0.42, 0.62, 0.8].slice(0, L > 160 ? 3 : 1).forEach(t => {
      const p = qb(P0, P1, P2, t), k = Math.max(0, (t - 0.07) / 0.93), wt = w * asym * Math.pow(k, 0.42) * Math.pow(1 - Math.pow(k, 3.2), 0.62);
      barbs += `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${(p[0] + wt * 0.5).toFixed(1)} ${(p[1] - wt * 0.95).toFixed(1)}`;
    });
    return { d: d + 'Z', rach, barbs, mid };
  }
  // the skeleton, in wing units (root = shoulder at the screen edge, x inward, y down)
  /* the skeleton, in wing units (root = shoulder at the screen edge, x inward,
     y down). Round 7 (Eric 12-07: "the top part is too rigid, like a scythe —
     round it out"): the arm is a CURVE now, not two straight bones — a
     quadratic arc shoulder → wrist bulging up and out, and the hand rolls over
     the top in a second arc — so the leading edge is a soft dome. */
  const BONE = { S: [8, -40], C: [34, -470], W: [250, -520], HC: [340, -560], H: [384, -440] };
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const arm = t => qb(BONE.S, BONE.C, BONE.W, t);       // shoulder → wrist
  const hand = t => qb(BONE.W, BONE.HC, BONE.H, t);     // wrist → tip, rolling over the top
  // the arm's outward normal at t (pointing up/out, away from the feathers)
  const armN = t => { const a = arm(Math.max(0, t - 0.01)), b = arm(Math.min(1, t + 0.01)); const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
  const off = (p, n, d) => [p[0] - n[0] * d, p[1] - n[1] * d];   // d px in from the edge
  function tracts() {
    // a touch of unevenness (seeded) so the tips stagger like real feathers instead of a comb
    let n = 0;
    const F = [], add = (cls, p, ang, L, w, bend, asym) => { n++; const j = Math.sin(n * 2.7) * 0.5 + Math.sin(n * 1.3) * 0.5; F.push({ cls, x: p[0], y: p[1], a: ang + j * (cls === 'p' ? 0.8 : 2.2), L: L * (1 + j * 0.05), w, bend, asym }); };
    // UNDERCARRIAGE (round 7: "lacking — more feathers"), drawn first so it sits behind:
    // a soft under-layer of down along the inner arm, filling between the shoulder and the flight feathers
    for (let i = 0; i < 14; i++) { const t = 0.03 + 0.6 * i / 13; add('d', off(arm(t), armN(t), 40), 106 - 6 * (i / 13), 420 + 160 * (i / 13), 60, 0.1, 0.5); }
    // an inner row of secondaries behind the main row, a little longer and further back: a fuller, ragged hem
    for (let i = 0; i < 14; i++) { const t = 0.42 + 0.58 * i / 13; add('s2', off(arm(t), armN(t), 26), 108 - 8 * (i / 13), 470 + 150 * (i / 13), 54, 0.08, 0.6); }
    // primaries: 10 off the hand, longest toward the tip, hanging down and curving back toward the body
    for (let i = 0; i < 13; i++) { const t = i / 12; add('p', hand(t), 99 - 10 * t, 660 + 200 * Math.sin(Math.PI * (0.2 + 0.55 * t)), 58, -(0.07 + 0.08 * t), 0.7); }   // 13, wider: no gaps between them
    // secondaries: 14 along the forearm
    for (let i = 0; i < 14; i++) { const t = 0.4 + 0.6 * i / 13; add('s', off(arm(t), armN(t), 12), 104 - 8 * (i / 13), 410 + 160 * (i / 13), 52, 0.05, 0.6); }
    // tertials: 6 by the elbow, swept back toward the body
    for (let i = 0; i < 7; i++) { const t = 0.12 + 0.3 * i / 6; add('t', off(arm(t), armN(t), 16), 110 - 6 * (i / 6), 420 + 110 * (i / 6), 56, 0.08, 0.55); }
    // primary coverts: over the primaries' bases
    for (let i = 0; i < 9; i++) { const t = -0.02 + 0.98 * i / 8; add('pc', hand(t), 94 - 16 * (i / 8), 210 + 40 * (i / 8), 40, -0.05, 0.62); }
    // greater coverts: over the secondaries' bases
    for (let i = 0; i < 16; i++) { const t = 0.16 + 0.86 * i / 15; add('gc', off(arm(Math.min(1, t)), armN(Math.min(1, t)), 6), 104 - 10 * (i / 15), 160 + 30 * (i / 15), 40, 0.04, 0.58); }
    // median coverts: a shorter row higher up, following the curve
    for (let i = 0; i < 18; i++) { const t = 0.06 + 0.94 * i / 17; add('mc', off(arm(t), armN(t), 2), 100 - 12 * (i / 17), 92 + 22 * (i / 17), 32, 0.03, 0.55); }
    // lesser coverts: small crimson scallops along the rounded leading edge, carrying on over the hand
    for (let i = 0; i < 26; i++) { const t = i / 25; const p = t < 0.8 ? arm(t / 0.8) : hand((t - 0.8) / 0.2 * 0.35); add('lc', p, 94 - 14 * t, 38 + 10 * Math.sin(Math.PI * t), 22, 0.02, 0.5); }
    // alula: a little tuft lying over the wrist
    for (let i = 0; i < 3; i++) add('al', arm(0.9 + 0.04 * i), 62 - 6 * i, 110 - 18 * i, 26, 0.05, 0.62);
    return F;
  }
  const WING_F = tracts();
  function wingSvg(side) {
    let g = '';
    WING_F.forEach((f, k) => {
      const P = featherPath(f.L, f.w, f.bend, f.asym);
      g += `<g class="fth" data-k="${k}" transform="translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${f.a.toFixed(1)})"><g class="fb" style="--d:${(k * 0.012).toFixed(3)}s">` +
        `<path class="fv fv-${f.cls}" d="${P.d}"/><path class="fr" d="${P.rach}"/><path class="fbb" d="${P.barbs}"/></g></g>`;
    });
    return `<div class="mk-wingbox mk-wingbox--${side}"><svg class="mk-wing mk-wing--${side}" viewBox="-20 -560 600 1120" aria-hidden="true"><g class="mk-wing-g">${g}</g></svg></div>`;
  }

  /* ── FEATHERS → DRUMS + MIC (Eric: "scrolling makes the feathers go off and
     fly off, perhaps forming a drum set and a mic"). Pictures are outlines in
     the wing's own coordinates (root at 0,0, x pointing inward); each feather
     is given a spot on the outline, shrinks to a dash and lies along it. The
     LEFT wing becomes a drum kit, the RIGHT (mirrored) one a microphone. */
  const ell = (cx, cy, rx, ry, a0 = 0, a1 = Math.PI * 2, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
  const ln = (x1, y1, x2, y2) => [[x1, y1], [x2, y2]];
  const SHAPES = {
    drums: [
      ell(300, 200, 120, 120),                                         // bass drum
      ell(300, 200, 34, 34),                                           //   its logo patch
      ell(110, 40, 70, 18), ln(40, 40, 40, 96), ln(180, 40, 180, 96), ell(110, 96, 70, 18, 0, Math.PI, 20),   // snare
      ell(300, 6, 58, 15), ln(242, 6, 242, 54), ln(358, 6, 358, 54), ell(300, 54, 58, 15, 0, Math.PI, 20),    // rack tom
      ell(470, -96, 88, 12), ln(470, -96, 470, 330),                   // ride cymbal + stand
      ell(70, -86, 58, 9), ell(70, -72, 58, 9, 0, Math.PI, 20), ln(70, -72, 70, 330),   // hi-hat + stand
    ],
    mic: [
      ell(300, -210, 96, 96),                                          // the head
      ln(212, -250, 388, -250), ln(206, -210, 394, -210), ln(212, -170, 388, -170),   // grille
      ln(262, -116, 278, 210), ln(338, -116, 322, 210), ell(300, 210, 22, 9, 0, Math.PI, 14),   // handle
      Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [300 + (-150 * t * t) + 40 * t, 219 + 230 * t]; }),  // cable
      ell(300, -210, 150, 150, -0.5, 0.5, 12), ell(300, -210, 190, 190, -0.4, 0.4, 12),   // sound waves
    ],
  };
  function sample(paths, N) {
    const segs = [];
    paths.forEach(p => { for (let i = 1; i < p.length; i++) { const [x1, y1] = p[i - 1], [x2, y2] = p[i]; segs.push({ x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1) }); } });
    const total = segs.reduce((s, x) => s + x.len, 0), out = [];
    let si = 0, acc = 0;
    for (let k = 0; k < N; k++) {
      const d = (k + 0.5) / N * total;
      while (si < segs.length - 1 && acc + segs[si].len < d) { acc += segs[si].len; si++; }
      const g = segs[si], f = g.len ? (d - acc) / g.len : 0;
      out.push({ x: g.x1 + (g.x2 - g.x1) * f, y: g.y1 + (g.y2 - g.y1) * f, a: Math.atan2(g.y2 - g.y1, g.x2 - g.x1) * 180 / Math.PI, gap: total / N });
    }
    return out;
  }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let shownPGet = () => 0, FL = [];
  // give every feather (both wings) a landing spot on its picture
  function layoutWings() {
    FL = [];
    [['l', 'drums'], ['r', 'mic']].forEach(([side, shape]) => {
      const els = [...host.querySelectorAll(`.mk-wing--${side} .fth`)];
      if (!els.length) return;
      const r = SD.rand('fly-' + side), T = sample(SHAPES[shape], els.length);
      const order = els.map((_, i) => i).sort(() => r() - 0.5);
      els.forEach((el, i) => {
        const f = WING_F[+el.dataset.k], g = T[order[i]];
        let ta = g.a; while (ta - f.a > 180) ta -= 360; while (f.a - ta > 180) ta += 360;
        // lower tips let go first, like feathers shaken loose
        const tipY = f.y + Math.sin(f.a * Math.PI / 180) * f.L;
        FL.push({ el, f, tx: g.x, ty: g.y, ta, ts: Math.min(0.9, g.gap * 1.2 / f.L), k: 0.6 * (1 - (tipY + 560) / 1120) + 0.4 * r(),
          spin: (r() - 0.5) * 240, lift: 80 + r() * 160, sway: (r() - 0.5) * 70 });
      });
    });
  }
  /* IDLE (12-07: "an idle animation for the wings"): while nothing's scrolling the wings breathe — the
     whole wing lifts and settles about the shoulder on two slow overlapping waves — and a ripple runs
     out along the feathers (each one turns a degree or two a beat after its neighbour), strongest in
     the long flight feathers. It fades out as a feather flies off on the scroll. */
  const IDLE_AMP = { p: 1.8, s: 1.4, s2: 1.4, t: 1.1, d: 1.0, pc: 0.8, gc: 0.7, mc: 0.6, lc: 0.4, al: 1.2 };
  function drawWings(sp, now) {
    if (sp == null) sp = shownPGet();
    const T = (now == null ? performance.now() : now) / 1000;
    const base = Math.max(0, Math.min(1, (sp - 0.02) / 0.78));
    const breathe = Math.sin(T * 0.9) * 2.2 + Math.sin(T * 0.37 + 1) * 1.1;   // degrees, about the shoulder
    host.querySelectorAll('.mk-wing-g').forEach(g => g.setAttribute('transform', `rotate(${(breathe * (1 - base)).toFixed(2)}) scale(${(1 + 0.012 * Math.sin(T * 0.9 + 0.6)).toFixed(4)})`));
    FL.forEach((p, i) => {
      const t = ease(Math.max(0, Math.min(1, base * 1.7 - p.k * 0.7))), arc = Math.sin(Math.PI * t), f = p.f;
      const x = f.x + (p.tx - f.x) * t + Math.sin(t * Math.PI * 3 + p.k * 9) * p.sway * arc;
      const y = f.y + (p.ty - f.y) * t + arc * p.lift;
      const ripple = Math.sin(T * 1.6 - (+p.el.dataset.k) * 0.16) * (IDLE_AMP[f.cls] || 1) * (1 - t);
      const ang = f.a + ripple + (p.ta - f.a) * t + arc * p.spin * 0.5, sc = 1 + (p.ts - 1) * t;
      p.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(${sc.toFixed(3)}) translate(${(-f.L / 2 * t).toFixed(1)} 0)`);
    });
  }

  let idleRaf = 0;
  function idleWings() {
    cancelAnimationFrame(idleRaf);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tick = now => { if (document.documentElement.dataset.theme !== 'top' || !FL.length) { idleRaf = 0; return; } drawWings(null, now); idleRaf = requestAnimationFrame(tick); };
    idleRaf = requestAnimationFrame(tick);
  }

  // paper bits drifting out of the edges: little triangles and slashes
  function bits(side, n) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const r = SD.rand('mk-bit-' + side + i);
      const x = 4 + r() * 26, y = 6 + r() * 88, sz = 8 + r() * 18, rot = r() * 360, dl = r() * 6, kind = r() < 0.6 ? 'tri' : 'bar';
      s += `<i class="mk-bit mk-bit--${kind}${r() < 0.3 ? ' is-red' : ''}" style="${side}:${x.toFixed(1)}vw;top:${y.toFixed(1)}vh;--s:${sz.toFixed(0)}px;--r:${rot.toFixed(0)}deg;--dl:${dl.toFixed(2)}s"></i>`;
    }
    return s;
  }

  /* torn-paper edge: a clip-path polygon with a jagged rim, seeded so it never moves */
  function torn(seed, jag) {
    const r = SD.rand('torn-' + seed), pts = [], J = jag || 2.2, N = 14;
    for (let i = 0; i <= N; i++) pts.push([i / N * 100, r() * J]);                 // top
    for (let i = 1; i <= N; i++) pts.push([100 - r() * J, i / N * 100]);           // right
    for (let i = N - 1; i >= 0; i--) pts.push([i / N * 100, 100 - r() * J]);       // bottom
    for (let i = N - 1; i >= 1; i--) pts.push([r() * J, i / N * 100]);             // left
    return 'polygon(' + pts.map(p => p[0].toFixed(1) + '% ' + p[1].toFixed(1) + '%').join(',') + ')';
  }

  /* Round 2 (Eric 12-07: "integrate the release info with the bg with cool
     graphic design"). No card: the release IS the side art. LEFT: a torn,
     duotone (crimson → bone) halftone band photo, tilted, the |-/ mark cut
     over it, PAPER / WINGS stacked huge in outline type running off the
     edge, the date in big mono digits, a Pre-save tab. RIGHT: the other wing,
     a crimson torn strip with a vertical ticker, and the real discography as
     tilted paper prints ("the story so far"). All behind the page (z -1)
     except the Pre-save tab. */
  const ART = {
    // SLAYYYTER round 5 (12-18, Eric: "take out the 3D scene … the whole thing text based"): THE FAN WALL.
    // Left: her circle-$ logo top-left, the album (20px) and its date under it. Right: a box to leave a
    // message. Everything else in both side areas is rows of 7px marquees of the fans' messages (SLAY below).
    rari() {
      // 12-18: Sickboyrari. His three real marks (Eric's files -> images/mk/rari-*.png, cut to white ink): the stacked
      // name, the hand, and his label's mark. The sides are two dead security monitors; "Enter experience" opens
      // exp/rari (the night-count camera walk) over the whole page.
      return `<section class="mk-zone mk-zone--l rr-l" aria-label="Sickboyrari">
          <iframe class="rr-feed" data-src="exp/rari/index.html?feed=1" title="" tabindex="-1" aria-hidden="true"></iframe><div class="rr-scan" aria-hidden="true"></div>
          <div class="rr-head"><img class="rr-text" src="images/mk/rari-text.png" alt="Sickboyrari">
            <h2 class="rr-album" id="rrAlbum"></h2><p class="rr-date" id="rrDate"></p></div>
          <button class="rr-enter" id="rrEnter" type="button"><i></i>Enter experience</button>
        </section>
        <section class="mk-zone mk-zone--r rr-r" aria-label="Sickboyrari">
          <iframe class="rr-feed" data-src="exp/rari/index.html?feed=2" title="" tabindex="-1" aria-hidden="true"></iframe><div class="rr-scan" aria-hidden="true"></div>
          <img class="rr-hand" src="images/mk/rari-hand.png" alt="">
          <img class="rr-label" src="images/mk/rari-label.png" alt="Goth Money Records">
        </section>`;
    },
    slay() {
      // 12-18 round 2: the letters ARE the screen — a close-up of her face (the "Hollywood Starlet" GIF from her own
      // GIPHY channel, I Love Hollywood! video) plays behind each wall and only shows through the text (desk.css: white
      // text on black, multiplied over the video). Hot-linked from GIPHY: fine for the mock-up, swap for footage
      // from her team before anything public.
      return `<section class="mk-zone mk-zone--l sy-l" aria-label="Slayyyter">
          <div class="sy-wall"><div class="sy-rows" aria-hidden="true"></div></div>
          <button class="sy-enter" id="syEnter" type="button">Enter experience</button>
          <div class="sy-head"><img class="sy-logo" src="images/mk/slayyyter-logo-cut.png" alt="Slayyyter"><h2 class="sy-album" id="syAlbum">WOR$T GIRL IN AMERICA</h2><p class="sy-date" id="syDate">03.27.26</p><button class="sy-leave" id="syLeave" type="button">Leave experience</button></div>
        </section>
        <section class="mk-zone mk-zone--r sy-r" aria-label="The fan wall">
          <div class="sy-wall"><div class="sy-rows" aria-hidden="true"></div></div>
          <form class="sy-form" id="syForm"><label for="syMsg">Leave a message on the wall</label>
            <div class="sy-in"><input id="syMsg" type="text" maxlength="90" autocomplete="off" placeholder="say something to her"><button type="submit">Post</button></div>
            <p class="sy-count" id="syCount"></p></form>
        </section>`;
    },
    // THE MARÍAS (Eric 12-07: "moody, not edgy … use the bottom of the screen as
    // if there's a body of water there, but you can only tell by the ripples
    // when a drop falls into it — isometric, ~20° perspective"). Just the
    // water for now: one canvas along the bottom (water.js below).
    burial() {
      const tracks = ['sodium', 'halogen', 'underpass hymn', 'nowhere light', 'static', 'antiday'];   // abstract, not literal (12-07: "the night bus is cheesy")
      return `<canvas class="bu-glass" aria-hidden="true"></canvas>
        <section class="mk-zone mk-zone--l bu-l" aria-label="Mock release: Burial, Sodium EP">
          <div class="bu-stack">   <!-- anchored to the bottom of the side (12-07) -->
            <img class="bu-mark" src="images/mk/burial-mark.png" alt="">   <!-- his brushstroke mark (Eric's download, demo use) -->
            <span class="bu-word">BURIAL</span>
            <h2 class="bu-title">sodium</h2>
            <span class="bu-sub">EP · <b>01.13.27</b></span>
            <ol class="bu-tracks">${tracks.map((t, i) => `<li><i>${String(i + 1).padStart(2, '0')}</i>${t}</li>`).join('')}</ol>
            <button type="button" class="bu-btn" data-mk="presave-bu">PRE-SAVE</button>
          </div>
          <span class="bu-mock">MOCKUP · FICTIONAL RELEASE</span>
        </section>
        <section class="mk-zone mk-zone--r bu-r" aria-label="Listen">
          <button type="button" class="bu-enter" id="buEnter">Enter experience</button>
          <button type="button" class="bu-listen" aria-label="Listen"><span>LISTEN</span><i>…</i></button>
          <span class="bu-hint">rain + crackle, under his real preview</span>
        </section>`;
    },
    aero() {
      // round 3: the sides are two full-height paper sheets (cloth sim, CLOTH below) with the real logo
      // and stencil titles printed on them; promo art behind; the lanyard + pass hang over the right one
      return `<div class="ae-wall ae-wall--l">
          <div class="ae-art ae-art--l"><img alt=""><div class="ae-art-t"><img class="ae-art-logo" src="images/mk/aero-logo.png" alt=""><span>NIGHT</span><span>TRAIN</span><span class="sm">TO BOSTON</span><em>THE LIVE ALBUM · 10.31.27</em></div></div>
          <canvas class="ae-cloth"></canvas>
        </div>
        <div class="ae-wall ae-wall--r">
          <div class="ae-art ae-art--r"><img alt=""><div class="ae-art-t"><span class="sm">ONE NIGHT ONLY</span><span class="xl">10.31</span><em>THE NIGHT TRAIN TOUR '27</em></div></div>
          <canvas class="ae-cloth"></canvas>
        </div>
        <button type="button" class="ae-presave" data-mk="presave-ae">PRE-SAVE</button>
        <section class="mk-zone mk-zone--r ae-r" aria-label="An all-access pass">
          <canvas class="ae-rope"></canvas>
          <div class="ae-pass" role="img" aria-label="All access pass">
            <i class="ae-slot"></i>
            <div class="ae-pass-top"><span>AEROSMITH</span><b>NIGHT TRAIN TOUR '27</b></div>
            <div class="ae-pass-aa">ALL ACCESS</div>
            <div class="ae-pass-mid">
              <div class="ae-pass-photo"><img alt=""></div>
              <dl><dt>NAME</dt><dd>SPINDECK GUEST</dd><dt>ROLE</dt><dd>CREW · STAGE</dd><dt>ID No.</dt><dd>0042-1031-77</dd></dl>
            </div>
            <div class="ae-barcode"></div>
            <div class="ae-pass-foot"><span>VALID 10.31.27</span><span>VOID IF DETACHED</span></div>
            <i class="ae-holo"></i><i class="ae-glare"></i>
          </div>
        </section>`;
    },
    nina() {
      return `<div class="nj-floor" aria-hidden="true"><i class="nj-floor-l"></i><i class="nj-floor-r"></i></div><canvas class="nj-tree" aria-hidden="true"></canvas>
        <section class="mk-zone mk-zone--l nj-l" aria-label="Mock release: Nina Jirachi, HEARTWARE">
          <div class="nj-win">
            <div class="nj-bar-t"><span>nina.exe</span><i></i><i></i><i></i></div>
            <canvas class="nj-canvas"></canvas><i class="nj-scan"></i>
            <div class="nj-statusbar"><div class="nj-status"><b>connecting…</b><span>0%</span></div><div class="nj-bar"><i></i></div></div>
          </div>
          <h2 class="nj-title" data-t="HEARTWARE">HEARTWARE</h2>
          <div class="nj-meta"><span>nina jirachi</span><span>new album</span><b>09.09.27</b></div>
          <button type="button" class="nj-presave" data-mk="presave-nj"><span>♥</span> pre-save</button>
          <span class="nj-mock">mockup · fictional release</span>
          <div class="nj-game"><div class="nj-bar-t"><span>heartware.rhythm</span><i></i><i></i><i></i></div><canvas></canvas></div>
        </section>
        <section class="mk-zone mk-zone--r nj-r" aria-hidden="true">
          <canvas class="nj-heart"></canvas>
          <div class="nj-term"><div class="nj-bar-t"><span>terminal</span><i></i><i></i><i></i></div><div class="nj-term-body"><pre class="nj-term-txt"></pre><i class="nj-caret"></i></div></div>
        </section>`;
    },
    marias() {
      /* Round 3 (Eric 12-07: "add text and stuff and scroll, like Twenty One
         Pilots but in the style of The Marías; photos sparingly"). Cinema, not
         collage: LEFT = a letterboxed film still (the one photo: Deezer, wine
         duotone, grain, a slow push-in on scroll) with a subtitle under it,
         the title "agua lenta" huge and thin, pulling in and out of focus as
         you scroll, the date, a Pre-save; RIGHT = the tracklist rolling up
         like end credits as you scroll. MOCK: a made-up album, labelled. */
      const tracks = ['agua lenta', 'luna en el lago', 'hair like rivers', 'slow boat', 'nenúfar', 'under the willow', 'rosa, rosa', 'te espero en la orilla', 'drift'];
      return `<canvas class="mr-water" aria-hidden="true"></canvas><canvas class="mr-plants" aria-hidden="true"></canvas><canvas class="mr-rain" aria-hidden="true"></canvas>
        <svg class="mk-defs" aria-hidden="true"><filter id="mrDuo" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 1 0"/>
          <feComponentTransfer><feFuncR type="table" tableValues="0.07 0.71 0.93"/><feFuncG type="table" tableValues="0.04 0.30 0.85"/><feFuncB type="table" tableValues="0.05 0.35 0.82"/></feComponentTransfer>
        </filter></svg>
        <section class="mk-zone mk-zone--l mr-l" aria-label="Mock release: The Marías, agua lenta">
          <span class="mr-band">the marías</span>
          <figure class="mr-still"><div class="mr-still-in"><img alt="" id="mrPhoto"></div><i class="mr-grain"></i>
            <figcaption><span>— no me dejes en el agua —</span><em>(don't leave me in the water)</em></figcaption></figure>
          <h2 class="mr-title" aria-label="agua lenta">${'agua lenta'.split('').map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h2>
          <div class="mr-sub">the new album · <b>05 · 22 · 27</b></div>
          <button type="button" class="mr-presave" data-mk="presave-mr">pre-save</button>
          <span class="mr-mock">mockup · fictional release</span>
        </section>
        <section class="mk-zone mk-zone--r mr-r" aria-hidden="true">
          <div class="mr-credits">
            <span class="mr-c-h">agua lenta</span>
            <span class="mr-c-k">a record by</span><span class="mr-c-v">the marías</span>
            <span class="mr-c-k">side a</span>
            ${tracks.slice(0, 5).map((t, i) => `<span class="mr-c-t"><i>${String(i + 1).padStart(2, '0')}</i>${t}</span>`).join('')}
            <span class="mr-c-k">side b</span>
            ${tracks.slice(5).map((t, i) => `<span class="mr-c-t"><i>${String(i + 6).padStart(2, '0')}</i>${t}</span>`).join('')}
            <span class="mr-c-k">recorded</span><span class="mr-c-v">somewhere by the water</span>
            <span class="mr-c-k">out</span><span class="mr-c-v">05 · 22 · 27</span>
            <span class="mr-c-end">fin</span>
          </div>
        </section>`;
    },
    top() {
      return `
        <svg class="mk-defs" aria-hidden="true"><filter id="mkDuo" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 1 0"/>
          <feComponentTransfer><feFuncR type="table" tableValues="0.075 0.84 0.94"/><feFuncG type="table" tableValues="0.063 0.15 0.90"/><feFuncB type="table" tableValues="0.055 0.24 0.83"/></feComponentTransfer>
        </filter></svg>
        ${wingSvg('l')}${wingSvg('r')}
        <div class="mk-bits">${bits('left', 7)}${bits('right', 7)}</div>

        <section class="mk-zone mk-zone--l" aria-label="Mock release: twenty one pilots, Paper Wings">
          <div class="mk-big" aria-hidden="true"><span>PAPER</span><span>WINGS</span></div>
          <figure class="mk-photo" style="clip-path:${torn('photo', 2.6)}"><img alt="" id="mkPhoto"><i class="mk-dots"></i></figure>
          <div class="mk-mark" aria-hidden="true">|-/</div>
          <div class="mk-lockup mk-tape" style="clip-path:${torn('tape1', 5)}">
            <span class="mk-band">twenty one pilots</span>
            <span class="mk-new">the new album</span>
          </div>
          <div class="mk-date mk-tape mk-tape--ink" style="clip-path:${torn('tape2', 5)}" aria-label="Out March 13, 2027"><b>03</b><i>·</i><b>13</b><i>·</i><b>27</b></div>
          <span class="mk-mock mk-tape mk-tape--bone" style="clip-path:${torn('tape3', 6)}">mockup · fictional release</span>
        </section>
        <button type="button" class="mk-presave" data-mk="presave">Pre-save <em>Paper Wings</em></button>

        <section class="mk-zone mk-zone--r" aria-hidden="true">
          <div class="mk-strip" style="clip-path:${torn('strip', 6)}"><div class="mk-ticker"><span>${'out 03 · 13 · 27 — pre-save on spindeck — '.repeat(6)}</span></div></div>
          <div class="mk-story"><span class="mk-story-h">the story so far</span><div class="mk-prints"></div></div>
        </section>`;
    },
  };

  /* ── THE POND (The Marías) ──────────────────────────────────────────────────
     Round 1 was just the invisible water (rings when a drop lands). Round 2
     (Eric 12-07: "too subtle — add things that show it's a pond: cattails,
     a small boat going across with a girl in it whose long hair drapes over the
     boat into the water and trails behind her on the surface, foliage around,
     and a tree on the left on the far side of the lake").
     One canvas along the bottom 62% of the screen, behind the page. The water
     starts at the FAR BANK (WT, 40% down the canvas) and runs to the bottom,
     seen at ~20°: everything on it is squashed by TILT and scaled by depth
     (`dp(y)`: small and faint at the far bank, full size at the front).
       · BACK layer (pre-drawn on resize): mist, the far bank, far cattails,
         the weeping willow on the left, lily pads (one or two in flower).
       · the willow's REFLECTION, redrawn each frame in strips that shimmer.
       · the BOAT drifting left → right (~80s a crossing), the girl, her hair
         over the stern and trailing on the water, a wake of soft rings, its
         reflection.
       · RINGS: drops every 1.4–4s, the boat's wake, the cursor.
       · FRONT layer (pre-drawn): big cattails, reeds and grass in the bottom
         corners, in front of everything.
     Round 3 (Eric 12-07): the land is NOT a different colour — the pond is a
     big ROUND (elliptical, 2.5D) surface whose edge you only read from the
     ripples: slow lapping rings run along the shore, and every ring is
     clipped to the pond. The girl is larger; the boat now circles the pond
     (small and far at the back, big at the front, flipping to face where
     it's going, hair always trailing behind). The canvas fades out over the
     reviews column (CSS mask) — nothing sits behind the reviews.
     Moody palette: plum-black silhouettes, a dusty-rose rim light, cream.
     The loop runs while the theme is on; off with reduced motion.
     12-09: the BOAT + girl and the WILLOW are gone; the cattails / grass are replaced by 2.5D PLANT clumps
     (below) — after a WebGL grass meadow and a flat 2D shore were both tried and dropped, Eric: "keep the
     warm ring format, just replace the plants and place them in a more 2.5D manner". */
  const WATER = (function () {
    const TILT = Math.sin(20 * Math.PI / 180);
    const C = { sil: '#0d0609', sil2: '#170b10', far: '#251219', farHaze: '#2e161e', rim: 'rgba(214,120,128,', cream: 'rgba(236,217,210,', pad: '#1b1015', hair: '#2a0d15' };
    let PX = 0, PY = 0, RX = 0, RY = 0;   // the pond: an ellipse, centre (PX, PY), radii RX, RY = RX·TILT
    let cv = null, cx = null, W = 0, H = 0, WT = 0, dpr = 1, rings = [], drops = [], timer = 0, raf = 0, lastCur = 0, on = false, t0 = 0, lastWake = 0;
    let back = null, front = null, refl = null;
    /* WEATHER (Eric 12-07: "scrolling changes the weather from light drops to
       rain to thunder"). `wTarget` = scroll progress (set from the scroll loop),
       `wx` eases toward it. rain = 0→1 over 25–65% of the page; storm = 0→1 over
       70–92%. Rain falls on a second, full-height canvas (.mr-rain, also masked
       off the reviews): streaks slanting more as the wind picks up, each one
       that lands in the pond leaving a small ring; the storm darkens the scene
       and throws lightning (a jagged bolt over one side + a flicker of light). */
    let wTarget = 0, wx = 0, rcv = null, rcx = null, RW = 0, RHt = 0, streaks = [], spawnAcc = 0, flash = 0, flash2 = 0, bolt = null, nextBolt = 0;
    const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
    function makeBolt() {
      const left = Math.random() < 0.5, x0 = W * (left ? 0.06 + Math.random() * 0.18 : 0.76 + Math.random() * 0.18), yEnd = (innerHeight - H) + WT;
      const pts = [[x0, -10]]; let x = x0, y = -10;
      while (y < yEnd) { y += 18 + Math.random() * 34; x += (Math.random() - 0.5) * 46; pts.push([x, Math.min(y, yEnd)]); }
      const forks = [];
      for (let i = 2; i < pts.length - 2; i += 3) if (Math.random() < 0.5) { const f = [pts[i]]; let fx = pts[i][0], fy = pts[i][1]; for (let k = 0; k < 4; k++) { fy += 16 + Math.random() * 22; fx += (Math.random() - 0.5) * 50 + (left ? 10 : -10); f.push([fx, fy]); } forks.push(f); }
      return { pts, forks };
    }
    const rnd = s => SD.rand('pond-' + s);
    const dp = y => 0.3 + 0.7 * Math.max(0, Math.min(1, (y - WT) / (H - WT)));   // depth: 0.3 far → 1 near
    const inPond = (x, y, m = 1) => ((x - PX) / (RX * m)) ** 2 + ((y - PY) / (RY * m)) ** 2 < 1;
    const edge = th => [PX + RX * Math.cos(th), PY + RY * Math.sin(th)];   // th in (π, 2π) = the far shore
    const clipPond = g => { g.beginPath(); g.ellipse(PX, PY, RX, RY, 0, 0, Math.PI * 2); g.clip(); };
    const off = (w, h) => { const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; };

    /* PLANTS, 2.5D (12-09 — Eric: "keep the warm ring format, just replace the plants and place them in a more 2.5D
       manner", and earlier "get rid of the boat with the girl"): clumps of REEDS (a few with small seed heads),
       RUSHES and GRASS set round the pond's edge — the far bank, the sides, and up close in the bottom corners.
       Each clump is scaled by its depth (dp: small and hazy at the back → big and dark in front), drawn back to
       front so the near ones overlap the far ones, swaying on its own; the far-bank clumps throw a faint,
       wobbling reflection into the water; the near corners slide a touch with the cursor (parallax). */
    let plants = [], parX = 0;
    /* HYDRA ON THE WATER (12-09 — Eric: "can we use stuff from this library instead, it's way cooler", hy5live: Hydra +
       p5). hydra-synth (vendor/hydra-synth.js, v1.4.0, AGPL-3.0 — hy5's engine; p5 isn't needed, our own canvas is
       the source) runs on .mr-water: the pond's WATER (lapping shore, drops, ripples — drawn to an offscreen canvas,
       `pond`) is its source s0, wobbled by noise and fed back on itself so every ring leaves warm, drifting echoes.
       .mr-water is screen-blended (black = see-through); the lily pads, plants and reflections stay crisp on
       .mr-plants above it. No autoLoop — `frame` ticks it, so it stops with the theme. Can't load → all on .mr-plants. */
    let hyd = null, pond = null, pcv = null, pcx = null;
    function loadHydra() {
      if (window.Hydra) return Promise.resolve();
      return loadHydra.p || (loadHydra.p = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/hydra-synth.js?v=1'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); }));
    }
    function hydraUp() {
      loadHydra().then(() => {
        if (!on || !cv || hyd) return;
        pond = document.createElement('canvas'); pond.width = W; pond.height = H;
        cv.width = W; cv.height = H;
        hyd = new window.Hydra({ canvas: cv, width: W, height: H, makeGlobal: false, detectAudio: false, autoLoop: false, enableStreamCapture: false });
        const h = hyd.synth;
        h.s0.init({ src: pond, dynamic: true });
        h.src(h.o0)                                     // last frame, decaying warm IN PLACE: the echoes (no wobble, no drift — 12-09)
          .color(0.93, 0.87, 0.9)
          .add(h.src(h.s0).modulate(h.noise(1.5, 0.01), 0.002), 1)   // + this frame's water, barely stirred
          .out(h.o0);
        h.src(h.o0).luma(0.02, 0.06).out(h.o1);           // shown: dark → transparent, so only the light sits on the page
        h.render(h.o1);
        cx = pond.getContext('2d');
      }).catch(e => { console.warn('hydra', e); hyd = null; cx = pcx; });
    }
    function layoutPlants() {
      const r = rnd('plants'); plants = [];
      // round the far bank and the sides: angle along the ellipse's back half (π … 2π), clumped
      for (let i = 0; i < 26; i++) {
        const th = Math.PI * (1.02 + r() * 0.96), [x, y] = edge(th), d = dp(y);
        plants.push({ x: x + (r() - 0.5) * 30 * d, y: y + 2 + r() * 6 * d, d: d * (0.9 + r() * 0.25), kind: r() < 0.45 ? 'reed' : r() < 0.6 ? 'rush' : 'grass', seed: i, refl: true });
      }
      // the sides, nearer, where the shore runs off the bottom
      for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) {
        const x = PX + sd * RX * (0.86 + r() * 0.2), y = WT + (H - WT) * (0.45 + r() * 0.45);
        plants.push({ x, y, d: dp(y) * 1.1, kind: r() < 0.5 ? 'reed' : 'rush', seed: 100 + i + (sd > 0 ? 50 : 0), refl: false });
      }
      // up close in the bottom corners: big, dark, overlapping
      for (const [x0, sd] of [[W * 0.06, 1], [W * 0.94, -1]]) for (let i = 0; i < 4; i++)
        plants.push({ x: x0 + sd * (r() - 0.3) * W * 0.07, y: H + 6, d: 1.9 + r() * 0.8, kind: i % 2 ? 'grass' : 'reed', seed: 200 + i + (sd > 0 ? 0 : 20), refl: false, near: true });
      plants.sort((a, b) => a.d - b.d);   // back to front
      plants.forEach(p => { const q = rnd('pl' + p.seed); p.blades = []; const n = p.kind === 'grass' ? 12 : p.kind === 'rush' ? 9 : 7;
        for (let k = 0; k < n; k++) p.blades.push({ dx: (q() - 0.5) * 22, h: (p.kind === 'grass' ? 22 : p.kind === 'rush' ? 40 : 58) * (0.55 + q() * 0.6), lean: (q() - 0.5) * (p.kind === 'grass' ? 0.9 : 0.45), ph: q() * 6, head: p.kind === 'reed' && q() < 0.35, lit: q() < 0.3 }); });
    }
    // one clump at (x, y), scale s; mirror = draw it upside down (its reflection)
    function drawPlant(g, p, t, wind, mirror) {
      const s = p.d * 1.15, x = p.x + (p.near ? parX * p.d : 0), y = p.y, far = Math.max(0, Math.min(1, 1 - (p.d - 0.3) / 0.9));
      const dark = p.near ? C.sil : `rgba(${Math.round(13 + far * 24)},${Math.round(6 + far * 12)},${Math.round(9 + far * 16)},${(0.95 - far * 0.25).toFixed(2)})`;
      g.lineCap = 'round';
      for (const b of p.blades) {
        const h = b.h * s, sw = (Math.sin(t * 1.1 + b.ph) * 0.06 + Math.sin(t * 0.37 + p.seed) * 0.04) * (1 + wind * 1.5) + b.lean;
        const bx = x + b.dx * s, ty = mirror ? y + h * 0.55 : y - h, tx = bx + sw * h, cy = mirror ? y + h * 0.33 : y - h * 0.6;
        g.strokeStyle = dark; g.lineWidth = (p.kind === 'grass' ? 1.1 : 1.6) * Math.max(0.6, s);
        g.beginPath(); g.moveTo(bx, y); g.quadraticCurveTo(bx + sw * h * 0.3, cy, tx, ty); g.stroke();
        if (b.lit && !mirror) { g.strokeStyle = C.rim + (0.22 + 0.25 * (1 - far)).toFixed(2) + ')'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(bx + 1.2, y - h * 0.15); g.quadraticCurveTo(bx + sw * h * 0.3 + 1.2, cy, tx + 1, ty); g.stroke(); }
        if (b.head && !mirror) {   // a small seed head near the top of a reed
          const hx = bx + sw * h * 0.82, hy = y - h * 0.85;
          g.strokeStyle = '#2a1418'; g.lineWidth = 4.5 * Math.max(0.5, s); g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + sw * h * 0.1, hy - h * 0.13); g.stroke();
        }
      }
    }

    function lilyPad(g, x, y, s, flower, seed) {
      const r = rnd('lp' + seed), rx = (16 + r() * 22) * s, ry = rx * TILT, notch = r() * Math.PI * 2;
      g.fillStyle = C.pad; g.beginPath(); g.ellipse(x, y, rx, ry, 0, notch + 0.35, notch + Math.PI * 2 - 0.05); g.lineTo(x, y); g.closePath(); g.fill();
      g.strokeStyle = C.cream + '0.10)'; g.lineWidth = 1; g.stroke();
      if (flower) {
        g.fillStyle = 'rgba(214,150,160,.75)';
        for (let p = 0; p < 5; p++) { const a = -Math.PI / 2 + (p - 2) * 0.45; g.beginPath(); g.ellipse(x + Math.cos(a) * 4 * s, y - 3 * s + Math.sin(a) * 2 * s, 2.6 * s, 6 * s, a + Math.PI / 2, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = 'rgba(236,217,210,.8)'; g.beginPath(); g.arc(x, y - 3 * s, 1.6 * s, 0, Math.PI * 2); g.fill();
      }
    }

    function build() {
      // BACK — no bank, no fill: the land is the page itself; just the lily pads, pre-drawn
      let g; [back, g] = off(W, H);
      const R = rnd('pads');
      for (let i = 0, n = 0; i < 80 && n < 14; i++) {
        const x = W * (R() < 0.5 ? 0.04 + R() * 0.28 : 0.68 + R() * 0.28), y = WT + (H - WT) * (0.08 + R() * 0.85);
        if (!inPond(x, y, 0.92)) continue;
        lilyPad(g, x, y, dp(y), R() < 0.2, n++);
      }
      layoutPlants();
    }

    function ring(x, y, strength, n = 3) {
      const d = dp(y);
      if (rings.length > 300) return;   // a heavy storm makes a lot of rings: cap them
      // 12-09: the drop rings go much FURTHER (×2) and live longer (×1.8), opening at a steady pace like the big centre rings
      for (let k = 0; k < n; k++) rings.push({ x, y, d, max: (260 + Math.random() * 120) * d * strength * (1 - k * 0.22), age: -k * 30, life: 360 - k * 40, a: (0.85 - k * 0.2) * Math.min(1, strength + 0.2) });
    }
    function drop() {
      if (!on) return;
      let x, y, n = 0;
      do { y = WT + (H - WT) * (0.06 + Math.random() * 0.9); x = W * (0.03 + Math.random() * 0.94); } while (!inPond(x, y, 0.95) && ++n < 40);
      const d = dp(y);
      drops.push({ x, y, t: 0, fall: 34 + 20 * d, len: 26 * d + 10, d });
      timer = setTimeout(drop, 500 + Math.random() * 1100);   // 12-09: rain falls onto the pond (no more hover rings)
    }

    function frame(now) {
      raf = 0; if (!on || !cx) return;
      const t = (now - t0) / 1000;
      pcx.setTransform(dpr, 0, 0, dpr, 0, 0); pcx.clearRect(0, 0, W, H);
      if (cx !== pcx) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, H); }
      pcx.drawImage(back, 0, 0, W, H);
      wx += (wTarget - wx) * 0.04;
      const rain = smooth(0.25, 0.65, wx), storm = smooth(0.7, 0.92, wx), wind = rain * 0.5 + storm * 0.6;
      if (storm > 0) { pcx.fillStyle = `rgba(6,3,5,${(0.35 * storm).toFixed(3)})`; pcx.fillRect(0, 0, W, H); }
      cx.save(); clipPond(cx);
      // the shore rings (12-09: "constant, smoother, slower, emanating outwards — not just to the sides"): whole rings
      // opening out from the middle of the pond to its edge, evenly spaced, at one slow steady pace; each fades in as
      // it leaves the middle and out as it reaches the shore (no pulsing)
      const RN = 5;
      for (let i = 0; i < RN; i++) {
        const k = (t * 0.022 + i / RN) % 1, m = 0.06 + 0.94 * k, a = Math.pow(Math.sin(Math.PI * k), 1.6) * 0.2;
        cx.strokeStyle = C.cream + a.toFixed(3) + ')'; cx.lineWidth = 1.1;
        cx.beginPath(); cx.ellipse(PX, PY, RX * m, RY * m, 0, 0, Math.PI * 2); cx.stroke();
        cx.strokeStyle = C.rim + (a * 0.6).toFixed(3) + ')';
        cx.beginPath(); cx.ellipse(PX, PY + 2, RX * m * 0.995, RY * m * 0.99, 0, 0, Math.PI * 2); cx.stroke();
      }
      // the far-bank plants' REFLECTIONS: faint, upside down, wobbling
      pcx.save(); clipPond(pcx); pcx.globalAlpha = 0.16;
      for (const p of plants) if (p.refl) { pcx.save(); pcx.translate(Math.sin(t * 1.3 + p.seed) * 1.5, 0); drawPlant(pcx, p, t, wind, true); pcx.restore(); }
      pcx.restore();
      // drops
      drops = drops.filter(p => {
        p.t++;
        const f = p.t / p.fall, top = p.y - (1 - f * f) * (innerHeight * 0.3) * p.d;
        const gr = cx.createLinearGradient(p.x, top - p.len, p.x, top);
        gr.addColorStop(0, C.cream + '0)'); gr.addColorStop(1, C.cream + (0.8 * p.d) + ')');
        cx.strokeStyle = gr; cx.lineWidth = 1.5 * p.d + 0.5; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(p.x, top - p.len); cx.lineTo(p.x, top); cx.stroke();
        if (f >= 1) { ring(p.x, p.y, 1); return false; }
        return true;
      });
      // rings
      rings = rings.filter(r => {
        r.age++; if (r.age < 0) return true;
        const k = r.age / r.life; if (k >= 1) return false;
        const rad = 2 + r.max * (0.25 * (1 - Math.pow(1 - k, 2)) + 0.75 * k);   // a steady spread (a touch quicker at first)
        const a = r.a * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * k)), 1.6) * (0.4 + 0.6 * r.d);   // fades out slowly and smoothly, like the centre rings
        cx.strokeStyle = C.cream + a.toFixed(3) + ')'; cx.lineWidth = (1.8 - k) * r.d + 0.4;
        cx.beginPath(); cx.ellipse(r.x, r.y, rad, rad * TILT, 0, 0, Math.PI * 2); cx.stroke();
        cx.strokeStyle = C.rim + (a * 0.7).toFixed(3) + ')'; cx.lineWidth = 1;
        cx.beginPath(); cx.ellipse(r.x, r.y + 1.5, rad * 0.93, rad * 0.93 * TILT, 0, 0, Math.PI * 2); cx.stroke();
        return true;
      });
      cx.restore();   // end of the pond clip
      for (const p of plants) drawPlant(pcx, p, t, wind, false);   // back to front: the near corners overlap the far bank
      if (flash > 0.01) {   // lightning lights the pond (and the water Hydra reads)
        pcx.fillStyle = `rgba(236,222,232,${(flash * 0.28).toFixed(3)})`; pcx.fillRect(0, 0, W, H);
        if (cx !== pcx) { cx.fillStyle = `rgba(236,222,232,${(flash * 0.35).toFixed(3)})`; cx.fillRect(0, 0, W, H); }
      }
      if (hyd) { try { hyd.tick(Math.min(50, now - (frame.last || now))); } catch (e) {} }   // Hydra: the water's wobble + echoes
      frame.last = now;
      weather(now, rain, storm);
      raf = requestAnimationFrame(frame);
    }
    function weather(now, rain, storm) {
      if (!rcx) return;
      rcx.setTransform(dpr, 0, 0, dpr, 0, 0); rcx.clearRect(0, 0, RW, RHt);
      const wind = 0.08 + rain * 0.12 + storm * 0.28, top = RHt - H;   // dx per dy; where the pond canvas starts
      // spawn streaks
      spawnAcc += rain * 6 + storm * 7;
      while (spawnAcc >= 1) {
        spawnAcc--;
        const x = Math.random() * (RW + 200) - 100;
        let tx, ty, n = 0; do { ty = WT + (H - WT) * Math.random(); tx = x + wind * (top + ty); } while (!inPond(tx, ty) && ++n < 3);
        const lands = inPond(tx, ty);
        streaks.push({ x, y: -30 - Math.random() * 200, v: 16 + rain * 8 + storm * 8 + Math.random() * 6, len: 12 + rain * 16 + storm * 14, end: lands ? top + ty : RHt + 40, py: ty, lands });
      }
      if (streaks.length) {
        rcx.strokeStyle = `rgba(236,217,210,${(0.16 + 0.12 * rain + 0.1 * storm).toFixed(3)})`; rcx.lineWidth = 1; rcx.lineCap = 'round';
        rcx.beginPath();
        streaks = streaks.filter(p => {
          p.y += p.v;
          const x = p.x + wind * p.y;
          rcx.moveTo(x, p.y); rcx.lineTo(x - wind * p.len, p.y - p.len);
          if (p.y >= p.end) { if (p.lands) ring(x, p.py, 0.22 + storm * 0.15, 1); return false; }
          return true;
        });
        rcx.stroke();
      }
      // lightning
      if (storm > 0.05 && now > nextBolt) {
        bolt = makeBolt(); flash = 1; flash2 = now + 110 + Math.random() * 90;
        nextBolt = now + (2600 + Math.random() * 5200) * (1.4 - storm * 0.6);
      }
      if (flash2 && now > flash2) { flash = Math.max(flash, 0.8); flash2 = 0; }   // the second flicker
      if (flash > 0.01) {
        rcx.fillStyle = `rgba(236,222,232,${(flash * 0.16 * storm).toFixed(3)})`; rcx.fillRect(0, 0, RW, RHt - H);
        if (bolt) {
          rcx.save(); rcx.shadowColor = 'rgba(236,210,230,.9)'; rcx.shadowBlur = 18;
          rcx.strokeStyle = `rgba(250,240,246,${flash.toFixed(3)})`; rcx.lineWidth = 2.2; rcx.lineJoin = 'round';
          const line = pts => { rcx.beginPath(); pts.forEach(([x, y], i) => i ? rcx.lineTo(x, y) : rcx.moveTo(x, y)); rcx.stroke(); };
          line(bolt.pts); rcx.lineWidth = 1.1; bolt.forks.forEach(line);
          rcx.restore();
        }
        flash *= 0.88;
      } else bolt = null;
    }
    function size() {
      if (!cv) return;
      dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = Math.round(innerHeight * 0.62); WT = Math.round(H * 0.4);
      RX = W * 0.47; RY = RX * TILT; PX = W / 2; PY = WT + RY;   // its far edge at WT; the near edge runs off the bottom
      pcv.width = W * dpr; pcv.height = H * dpr; build();
      if (hyd) { pond.width = W; pond.height = H; hyd.setResolution(W, H); }
      if (rcv) { RW = innerWidth; RHt = innerHeight; rcv.width = RW * dpr; rcv.height = RHt * dpr; }
    }
    return {
      start() {
        if (reduceMotion()) return;
        cv = host.querySelector('.mr-water'); pcv = host.querySelector('.mr-plants'); if (!cv || !pcv) return;
        pcx = pcv.getContext('2d');
        rcv = host.querySelector('.mr-rain'); rcx = rcv ? rcv.getContext('2d') : null; streaks = []; flash = 0; bolt = null; nextBolt = performance.now() + 1500;
        cx = pcx; on = true; rings = []; drops = []; size(); t0 = performance.now();   // the water draws with the plants until Hydra is up
        hydraUp();
        clearTimeout(timer); timer = setTimeout(drop, 900);
        cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      },
      stop() { on = false; clearTimeout(timer); cancelAnimationFrame(raf); raf = 0; rings = []; drops = []; streaks = []; if (hyd) { try { hyd.regl.destroy(); } catch (e) {} } hyd = null; pond = null; cv = cx = pcv = pcx = rcv = rcx = null; },
      weather(p) { wTarget = p; },
      resize: size,
      cursor() {},   // 12-09: no hover on the pond — the rain makes the rings
    };
  })();
  function reduceMotion() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  /* ── NINA JIRACHI · "HEARTWARE" (MOCK) ───────────────────────────────────────
     Eric 12-07: "she's cyber and new — take the reins on the creative
     direction, be creative with the interaction and visuals". Direction: a
     Y2K desktop that's falling in love. Electric cyan + hot pink on near-black.
       LEFT  · a "nina.exe" window: her photo (the one photo — Deezer) as a
               4-tone ordered-dither pixel image. HOVER DECODES IT: wherever
               the cursor passes, the real photo shows through, and the status
               bar counts the signal up to 100% ("signal locked ♥").
             · the album title in chrome type that RGB-splits when you scroll
               fast, the date, a Y2K Pre-save button.
       RIGHT · a wireframe 3D HEART turning slowly; it leans toward the cursor
               and spins faster with the scroll.
             · a terminal under it that TYPES ITSELF AS YOU SCROLL: the release
               and the tracklist come out line by line.
       BACK  · a neon perspective grid floor on both sides that slides as you
               scroll; a pixel-glitter cursor trail on the sides.
     All in the side zones; nothing behind the reviews. */
  /* ── THE RHYTHM GAME (Nina; round 3 — Eric 12-07: "long presses and
     upgrades, like Guitar Hero, bonus points when you activate").
     Music: her real top track's 30s Deezer preview (not YouTube: ripping it
     isn't allowed and an embed can't be analysed). The CHART IS BUILT FROM THE
     SONG: decodeAudioData → low-passed + full-band energy novelty → adaptive
     peak-pick (≥0.4s apart) → notes in lanes that never repeat; fallback 120
     bpm over <audio> if it can't be decoded.
       · HOLD notes: where the song leaves a gap ≥0.9s, some notes become holds;
         keep the key down to the end — points tick while you hold, +bonus at
         the end; let go early and the tail breaks (combo kept).
       · HEART POWER (star power): every 3rd phrase of 6 notes glows pink —
         hit the whole phrase to charge the meter +25%; at ≥50% press SPACE
         (or tap the meter) to activate: ×2 on top of the combo multiplier,
         draining 12.5%/s; the lanes flood pink.
       · MULTIPLIER: ×1 → ×2 (10 combo) → ×3 (20) → ×4 (30); ×8 max in power.
       · POWER-UPS: about every 22nd note is a diamond: SHIELD (the next 2
         misses don't break the combo), WIDE (timing windows +60% for 8s),
         FRENZY (+150 per hit for 8s).
     Lanes ← ↓ ↑ → (arrow keys or A S W D, or tap). Windows PERFECT ≤75ms,
     GREAT ≤140, GOOD ≤220. */
  const GAME = (function () {
    let cv = null, g = null, W = 0, H = 0, dpr = 1, state = 'idle', notes = [], chart = null, track = null, actx = null, buf = null, src = null, el = null, t0 = 0;
    let score = 0, combo = 0, maxCombo = 0, J, fx = [], down = [0, 0, 0, 0], held = [false, false, false, false], raf = 0, on = false;
    let power = 0, powerOn = false, powers = 0, shield = 0, wideUntil = 0, frenzyUntil = 0, holdsDone = 0, lastTs = 0, phraseHits = {};
    const TRAVEL = 1.75, KEYS = ['arrowleft', 'arrowup', 'arrowdown', 'arrowright'], ALT = ['a', 'w', 's', 'd'], GLYPH = ['←', '↑', '↓', '→'];   // up and down swapped (12-07)
    const LC = ['#ff3df2', '#2ee9ff', '#2434ff', '#9b5cff'], PU = { S: 'SHIELD', W: 'WIDE', F: 'FRENZY' };
    function onsets(b) {
      const sr = b.sampleRate, d = b.getChannelData(0), hop = 512, n = Math.floor(d.length / hop), lo = new Float32Array(n), all = new Float32Array(n);
      const a = 1 - Math.exp(-2 * Math.PI * 160 / sr); let y = 0;
      for (let i = 0; i < n; i++) { let sl = 0, sa = 0; for (let k = 0; k < hop; k++) { const x = d[i * hop + k]; y += a * (x - y); sl += y * y; sa += x * x; } lo[i] = Math.sqrt(sl / hop); all[i] = Math.sqrt(sa / hop); }
      const nov = new Float32Array(n);
      for (let i = 1; i < n; i++) nov[i] = Math.max(0, lo[i] - lo[i - 1]) * 2 + Math.max(0, all[i] - all[i - 1]);
      const out = [], W8 = 22; let last = -1;
      for (let i = W8; i < n - W8; i++) {
        let m = 0; for (let k = i - W8; k <= i + W8; k++) m += nov[k]; m /= (2 * W8 + 1);
        const t = i * hop / sr;
        if (nov[i] > m * 1.9 + 0.005 && nov[i] >= nov[i - 1] && nov[i] >= nov[i + 1] && t - last > 0.4) { out.push(t); last = t; }
      }
      return out;
    }
    function lanes(times) {
      let prev = -1; const r = SD.rand('njlanes');
      const ts = times.filter(t => t > 1.0 && t < 29.3);
      return ts.map((t, i) => {
        let l; do { l = Math.floor(r() * 4); } while (l === prev); prev = l;
        const gap = (ts[i + 1] || 30) - t, n = { t, l, hit: 0, d: 0, star: 0, pu: null, ph: Math.floor(i / 6) };
        if (gap >= 0.75 && r() < 0.7) n.d = Math.min(1.6, gap - 0.3);               // a hold
        if (n.ph % 3 === 2 && t > 3) n.star = 1;                                    // a Heart Power phrase
        if (!n.d && !n.star && i % 22 === 11) n.pu = 'SWF'[Math.floor(r() * 3)];    // a power-up
        return n;
      });
    }
    /* BEAT-GRID CHART (round 4, Eric 12-07: "the game isn't really to the
       music — is there some procedural thing for this?"). Yes: the standard
       beat-tracking recipe (Scheirer / Ellis; what aubio, essentia.js and
       web-audio-beat-detector do, written out here):
         1. an onset-strength envelope (low band + high band energy rises)
         2. TEMPO = the lag where that envelope best repeats (autocorrelation
            over 70–180 bpm, gently favouring ~120)
         3. PHASE = the offset that lands the most strength on the grid
         4. notes go ON THE BEATS where the music is actually hitting, plus
            half-beats only where it hits hard; kick-heavy hits go to the left
            lanes, bright hits (snares, hats) to the right; a beat that's
            followed by quiet beats but still sounding becomes a hold. */
    function beatChart(b) {
      const sr = b.sampleRate, d = b.getChannelData(0), hop = 512, n = Math.floor(d.length / hop), fps = sr / hop;
      const lo = new Float32Array(n), hi = new Float32Array(n), rms = new Float32Array(n);
      const a = 1 - Math.exp(-2 * Math.PI * 150 / sr); let y = 0;
      for (let i = 0; i < n; i++) { let sl = 0, sh = 0, sa = 0; for (let k = 0; k < hop; k++) { const x = d[i * hop + k]; y += a * (x - y); sl += y * y; sh += (x - y) * (x - y); sa += x * x; } lo[i] = Math.sqrt(sl / hop); hi[i] = Math.sqrt(sh / hop); rms[i] = Math.sqrt(sa / hop); }
      const nLo = new Float32Array(n), nHi = new Float32Array(n), nov = new Float32Array(n);
      for (let i = 1; i < n; i++) { nLo[i] = Math.max(0, lo[i] - lo[i - 1]); nHi[i] = Math.max(0, hi[i] - hi[i - 1]); nov[i] = nLo[i] * 1.5 + nHi[i]; }
      // tempo by autocorrelation
      let bestL = 0, bestV = -1;
      const Lmin = Math.floor(fps * 60 / 180), Lmax = Math.ceil(fps * 60 / 70);
      const ac = L => { let s = 0; for (let i = 0; i + L < n; i++) s += nov[i] * nov[i + L]; return s; };
      for (let L = Lmin; L <= Lmax; L++) { const bpm = 60 * fps / L, w = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 120) / 1.0, 2)), v = ac(L) * w; if (v > bestV) { bestV = v; bestL = L; } }
      const v0 = ac(bestL - 1), v1 = ac(bestL), v2 = ac(bestL + 1), den = v0 - 2 * v1 + v2;
      const P = bestL + (den ? 0.5 * (v0 - v2) / den : 0);                       // beat period in frames (sub-frame)
      // phase
      const at = f => { const i = Math.round(f); let m = 0; for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k < n) m = Math.max(m, nov[k]); return m; };
      let bestPh = 0, bestS = -1;
      for (let ph = 0; ph < P; ph += 0.5) { let s = 0; for (let f = ph; f < n; f += P) s += at(f); if (s > bestS) { bestS = s; bestPh = ph; } }
      // strength scale: the 90th percentile of the envelope
      const sorted = Array.from(nov).sort((x, y) => x - y), p90 = sorted[Math.floor(sorted.length * 0.9)] || 1, rmsMed = Array.from(rms).sort((x, y) => x - y)[Math.floor(n / 2)];
      const S = f => at(f) / p90;
      // snap a grid point to the strongest hit within ±4 frames (~45ms): tempo error doesn't drift
      const snap = f => { const i = Math.round(f); let bi = i, bv = -1; for (let k = i - 4; k <= i + 4; k++) if (k >= 0 && k < n && nov[k] > bv) { bv = nov[k]; bi = k; } return bv > p90 * 0.25 ? bi : f; };
      const out = [];
      for (let f0 = bestPh; f0 < n; f0 += P) {
        const f = snap(f0), t = f / fps;
        if (t < 1.0 || t > 29.3) continue;
        if (S(f) > 0.3) out.push({ f, t, lowish: at(f) && nLo[Math.round(f)] * 1.5 >= nHi[Math.round(f)] });
        const h = snap(f0 + P / 2), th = h / fps;
        if (th < 29.3 && S(h) > 0.95) out.push({ f: h, t: th, lowish: nLo[Math.round(h)] * 1.5 >= nHi[Math.round(h)] });
      }
      out.sort((x, y) => x.t - y.t);
      // lanes + holds + stars + power-ups
      const r = SD.rand('njbeat'); let prev = -1;
      const beatSec = P / fps;
      return out.map((o, i) => {
        const pair = o.lowish ? [0, 1] : [2, 3];
        let l = pair[r() < 0.5 ? 0 : 1]; if (l === prev) l = pair[0] === l ? pair[1] : pair[0]; prev = l;
        const next = out[i + 1], gap = (next ? next.t : 30) - o.t;
        const n2 = { t: o.t, l, hit: 0, d: 0, star: 0, pu: null, ph: Math.floor(i / 6) };
        // a hold where the next hit is ≥1.5 beats away but the sound carries on
        if (gap >= beatSec * 1.5) { let sus = 0, c = 0; for (let f = o.f + 2; f < o.f + P * 1.2 && f < n; f++) { sus += rms[Math.round(f)]; c++; } if (c && sus / c > rmsMed * 0.9) n2.d = Math.min(1.8, gap - beatSec * 0.5); }
        if (n2.ph % 3 === 2 && o.t > 3) n2.star = 1;
        if (!n2.d && !n2.star && i % 22 === 11) n2.pu = 'SWF'[Math.floor(r() * 3)];
        return n2;
      });
    }
    async function prepare() {
      const r = await SD.dz('search/artist?limit=1&q=' + encodeURIComponent('nina jirachi'));
      const a = r && r.data && r.data[0]; if (!a) return;
      const top = await SD.dz('artist/' + a.id + '/top?limit=10');
      const tr = ((top && top.data) || []).find(x => x.preview); if (!tr) return;
      track = { title: tr.title_short || tr.title, preview: tr.preview };
      try {
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
        const ab = await (await fetch(track.preview)).arrayBuffer();
        buf = await actx.decodeAudioData(ab);
        chart = beatChart(buf);
        if (chart.length < 12) chart = lanes(onsets(buf));   // a song with no clear beat: fall back to raw onsets
      } catch (e) {
        buf = null; const ts = []; for (let t = 1.5; t < 29; t += 0.5) ts.push(t);
        chart = lanes(ts);
      }
      paint(performance.now());
    }
    const now = () => buf && actx ? actx.currentTime - t0 - (actx.outputLatency || actx.baseLatency || 0) : (el ? el.currentTime : 0);   // judge against what you HEAR (minus output latency)
    const mult = () => (combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1) * (powerOn ? 2 : 1);
    function start() {
      if (!chart) return;
      if (SD.player && SD.player.playing) SD.player.pause();
      notes = chart.map(n => ({ ...n, hit: 0, holding: false, broken: false, done: false }));
      score = combo = maxCombo = 0; J = { p: 0, g: 0, o: 0, m: 0 }; fx = []; power = 0; powerOn = false; powers = 0; shield = 0; wideUntil = frenzyUntil = 0; holdsDone = 0; phraseHits = {};
      if (buf) { actx.resume(); src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination); t0 = actx.currentTime + 1.6; src.start(t0); src.onended = () => { if (state === 'play') finish(); }; }
      else { el = new Audio(track.preview); el.play(); el.onended = () => { if (state === 'play') finish(); }; }
      state = 'play'; lastTs = performance.now(); loop();
    }
    function finish() { state = 'done'; powerOn = false; try { src && src.stop(); } catch (e) {} if (el) el.pause(); paint(performance.now()); }
    function pop(l, text, col) { fx.push({ l, text, col, t: performance.now() }); }
    function activate() {
      if (state !== 'play' || powerOn || power < 0.5) return;
      powerOn = true; powers++; pop(-1, 'HEART POWER ×2', '#ff3df2');
    }
    function press(l) {
      if (state !== 'play') return;
      down[l] = performance.now(); held[l] = true;
      const T = now(), wide = T < wideUntil ? 1.6 : 1;
      let best = null, bd = 0.22 * wide;
      notes.forEach(n => { if (!n.hit && n.l === l && Math.abs(n.t - T) < bd) { bd = Math.abs(n.t - T); best = n; } });
      if (!best) return;
      const k = bd <= 0.075 * wide ? 'p' : bd <= 0.14 * wide ? 'g' : 'o';
      best.hit = 1; J[k]++; combo++; maxCombo = Math.max(maxCombo, combo);
      score += (({ p: 300, g: 200, o: 100 })[k] + (T < frenzyUntil ? 150 : 0)) * mult();
      pop(l, ({ p: 'PERFECT', g: 'GREAT', o: 'GOOD' })[k], k === 'p' ? '#ff3df2' : '#2434ff');
      if (best.d) best.holding = true;
      if (best.pu) {
        if (best.pu === 'S') shield = 2; if (best.pu === 'W') wideUntil = T + 8; if (best.pu === 'F') frenzyUntil = T + 8;
        pop(l, PU[best.pu] + '!', '#e0a100');
      }
      if (best.star) {
        const ph = best.ph, all = notes.filter(n => n.ph === ph && n.star);
        if (all.every(n => n.hit === 1)) { power = Math.min(1, power + 0.25); pop(-1, 'HEART POWER +25%', '#ff3df2'); }
      }
    }
    function release(l) { held[l] = false; }
    function update(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
      const T = now();
      if (powerOn) { power -= 0.125 * dt; if (power <= 0) { power = 0; powerOn = false; } }
      notes.forEach(n => {
        // missed heads
        if (!n.hit && T - n.t > 0.22 * (T < wideUntil ? 1.6 : 1)) {
          n.hit = -1; J.m++;
          if (shield > 0) { shield--; pop(n.l, 'SHIELDED', '#e0a100'); } else { combo = 0; pop(n.l, 'MISS', '#7a7f99'); }
        }
        // holds in progress
        if (n.holding && !n.done) {
          if (!held[n.l] && T < n.t + n.d - 0.12) { n.holding = false; n.broken = true; pop(n.l, 'DROPPED', '#7a7f99'); }
          else if (T >= n.t + n.d) { n.done = true; n.holding = false; holdsDone++; score += 150 * mult(); pop(n.l, 'HOLD +' + 150 * mult(), '#2ee9ff'); }
          else score += 120 * dt * mult();
        }
      });
    }
    function rr(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
    function paint(ts) {
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const lw = W / 4, top = 34, hitY = H - 54, T = state === 'play' ? now() : 0, yOf = t => hitY - (t - T) / TRAVEL * (hitY - top);
      // lanes (pink flood while Heart Power is on)
      for (let i = 0; i < 4; i++) {
        const lit = Math.max(0, 1 - (ts - down[i]) / 160) + (held[i] ? 0.3 : 0);
        const gr = g.createLinearGradient(0, top, 0, H);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, powerOn ? `rgba(255,61,242,${(0.22 + 0.25 * lit).toFixed(3)})` : `rgba(46,233,255,${(0.08 + 0.25 * lit).toFixed(3)})`);
        g.fillStyle = gr; g.fillRect(i * lw + 1, top, lw - 2, H - top);
        g.fillStyle = 'rgba(12,18,51,.08)'; g.fillRect(i * lw, top, 1, H - top);
      }
      // hit line
      if (powerOn) { const hg = g.createLinearGradient(0, 0, W, 0); ['#ff3df2', '#2ee9ff', '#2434ff', '#ff3df2'].forEach((c, k) => hg.addColorStop(((k / 3) + ts / 2000) % 1, c)); g.fillStyle = hg; }
      else g.fillStyle = '#ff3df2';
      g.shadowColor = '#ff3df2'; g.shadowBlur = powerOn ? 20 : 12; g.fillRect(0, hitY - 1.5, W, 3); g.shadowBlur = 0;
      g.textAlign = 'center';
      GLYPH.forEach((k, i) => { g.fillStyle = held[i] ? '#e0249f' : 'rgba(12,18,51,.5)'; g.font = '600 16px "DM Mono", ui-monospace, monospace'; g.fillText(k, i * lw + lw / 2, H - 18); });
      if (state === 'play') {
        // notes (tails first, then heads)
        notes.forEach(n => {
          if (!n.d || n.done || n.hit === -1) return;
          const y1 = Math.min(hitY, yOf(n.t)), y2 = Math.max(top, yOf(n.t + n.d)); if (y1 < top) return;
          const x = n.l * lw + lw * 0.32, w = lw * 0.36;
          g.fillStyle = n.broken ? 'rgba(122,127,153,.35)' : n.holding ? LC[n.l] : LC[n.l] + '88';
          if (n.holding) { g.shadowColor = LC[n.l]; g.shadowBlur = 14; }
          rr(x, y2, w, Math.max(0, (n.holding ? hitY : y1) - y2), w / 2); g.fill(); g.shadowBlur = 0;
        });
        notes.forEach(n => {
          if (n.hit) return;
          const y = yOf(n.t); if (y < top - 10 || y > H) return;
          const x = n.l * lw + 6, w = lw - 12, cxl = n.l * lw + lw / 2;
          if (n.pu) {   // a diamond power-up
            g.fillStyle = '#ffd34d'; g.shadowColor = '#ffb800'; g.shadowBlur = 12;
            g.beginPath(); g.moveTo(cxl, y - 11); g.lineTo(cxl + 11, y); g.lineTo(cxl, y + 11); g.lineTo(cxl - 11, y); g.closePath(); g.fill(); g.shadowBlur = 0;
            g.fillStyle = '#0c1233'; g.font = '700 10px "DM Mono", ui-monospace, monospace'; g.fillText(n.pu, cxl, y + 3.5);
            return;
          }
          g.fillStyle = n.star ? '#ffffff' : LC[n.l]; g.shadowColor = n.star ? '#ff3df2' : LC[n.l]; g.shadowBlur = n.star ? 16 : 10;
          rr(x, y - 7, w, 14, 7); g.fill(); g.shadowBlur = 0;
          if (n.star) { g.strokeStyle = '#ff3df2'; g.lineWidth = 2; rr(x, y - 7, w, 14, 7); g.stroke(); g.fillStyle = '#ff3df2'; g.font = '700 10px "DM Mono", ui-monospace, monospace'; g.fillText('♥', cxl, y + 3.5); }
        });
        // pops
        fx = fx.filter(f => ts - f.t < 650);
        fx.forEach(f => { const a = 1 - (ts - f.t) / 650; g.globalAlpha = a; g.fillStyle = f.col; g.font = f.l < 0 ? '700 13px "DM Mono", ui-monospace, monospace' : '600 10.5px "DM Mono", ui-monospace, monospace'; g.fillText(f.text, f.l < 0 ? W / 2 : f.l * lw + lw / 2, (f.l < 0 ? H * 0.5 : hitY - 18) - (1 - a) * 16); g.globalAlpha = 1; });
        // combo
        if (combo > 2) { g.fillStyle = 'rgba(12,18,51,.85)'; g.font = '600 32px "DM Mono", ui-monospace, monospace'; g.fillText(combo, W / 2, H * 0.36); g.font = '500 10px "DM Mono", ui-monospace, monospace'; g.fillStyle = 'rgba(12,18,51,.5)'; g.fillText('COMBO', W / 2, H * 0.36 + 15); }
        // HUD: progress, score, multiplier, power meter, boons
        g.fillStyle = 'rgba(12,18,51,.1)'; g.fillRect(0, 0, W, 3); g.fillStyle = '#2ee9ff'; g.fillRect(0, 0, W * Math.max(0, Math.min(1, T / 30)), 3);
        g.textAlign = 'left'; g.fillStyle = 'rgba(12,18,51,.85)'; g.font = '600 13px "DM Mono", ui-monospace, monospace'; g.fillText(String(Math.round(score)).padStart(7, '0'), 8, 21);
        const m = mult(); g.textAlign = 'right'; g.fillStyle = powerOn ? '#ff3df2' : '#2434ff'; g.font = '700 14px "DM Mono", ui-monospace, monospace'; g.fillText('×' + m, W - 8, 21);
        // the Heart Power meter (tap it, or SPACE)
        const mx = W / 2 - 46, mw = 92; g.fillStyle = 'rgba(12,18,51,.1)'; rr(mx, 12, mw, 8, 4); g.fill();
        g.fillStyle = powerOn ? '#ff3df2' : power >= 0.5 ? '#e0249f' : '#f39ad6'; rr(mx, 12, mw * power, 8, 4); g.fill();
        g.fillStyle = 'rgba(12,18,51,.5)'; g.fillRect(mx + mw / 2, 10, 1, 12);
        if (power >= 0.5 && !powerOn && (ts / 300 | 0) % 2) { g.textAlign = 'center'; g.fillStyle = '#e0249f'; g.font = '600 9px "DM Mono", ui-monospace, monospace'; g.fillText('SPACE ♥', W / 2, 31); }
        const boons = [shield ? 'SHIELD×' + shield : '', T < wideUntil ? 'WIDE' : '', T < frenzyUntil ? 'FRENZY' : ''].filter(Boolean).join(' · ');
        if (boons) { g.textAlign = 'left'; g.fillStyle = '#c08a00'; g.font = '600 9px "DM Mono", ui-monospace, monospace'; g.fillText(boons, 8, 31); }
      } else {
        g.textAlign = 'center'; g.fillStyle = 'rgba(12,18,51,.85)';
        if (state === 'done') {
          const tot = J.p + J.g + J.o + J.m || 1, acc = Math.round((J.p + J.g * 0.7 + J.o * 0.4) / tot * 100);
          g.font = '600 30px "DM Mono", ui-monospace, monospace'; g.fillText(String(Math.round(score)), W / 2, H * 0.28);
          g.font = '500 11px "DM Mono", ui-monospace, monospace'; g.fillStyle = 'rgba(12,18,51,.6)';
          g.fillText(`${acc}% · max combo ${maxCombo}`, W / 2, H * 0.28 + 22);
          g.fillText(`perfect ${J.p}  great ${J.g}  good ${J.o}  miss ${J.m}`, W / 2, H * 0.28 + 40);
          g.fillText(`holds ${holdsDone} · heart power ×${powers}`, W / 2, H * 0.28 + 58);
          g.fillStyle = '#e0249f'; g.fillText('tap to play again', W / 2, H * 0.28 + 84);
        } else {
          g.font = '600 15px "DM Mono", ui-monospace, monospace'; g.fillText(chart ? 'tap to play' : 'loading the song…', W / 2, H * 0.26);
          g.font = '500 10.5px "DM Mono", ui-monospace, monospace'; g.fillStyle = 'rgba(12,18,51,.6)';
          if (track) g.fillText('♪ ' + track.title, W / 2, H * 0.26 + 20);
          ['← ↑ ↓ →  or  A W S D', 'hold the long notes', '♥ notes charge HEART POWER', 'SPACE to activate · ×2', '◆ power-ups: shield / wide / frenzy'].forEach((l, i) => g.fillText(l, W / 2, H * 0.26 + 46 + i * 16));
        }
      }
      g.textAlign = 'left';
    }
    function loop(ts) { raf = 0; if (!on) return; ts = ts || performance.now(); if (state === 'play') update(ts); paint(ts); if (state === 'play') raf = requestAnimationFrame(loop); }
    function size() {
      if (!cv) return; dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; paint(performance.now());
    }
    const laneOf = e => { const key = e.key.toLowerCase(); let l = KEYS.indexOf(key); if (l < 0) l = ALT.indexOf(key); return l; };
    addEventListener('keydown', e => {
      if (!on || state !== 'play' || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); activate(); return; }
      const l = laneOf(e); if (l < 0) return;
      e.preventDefault(); if (!e.repeat) press(l);
    });
    addEventListener('keyup', e => { if (!on) return; const l = laneOf(e); if (l >= 0) release(l); });
    return {
      mount(c) {
        cv = c; g = cv.getContext('2d'); on = true; state = 'idle'; size();
        const lane = e => { const r = cv.getBoundingClientRect(); return { l: Math.max(0, Math.min(3, Math.floor((e.clientX - r.left) / (r.width / 4)))), y: e.clientY - r.top, x: e.clientX - r.left, w: r.width }; };
        cv.addEventListener('pointerdown', e => {
          if (state !== 'play') { if (chart) start(); return; }
          const p = lane(e);
          if (p.y < 26 && Math.abs(p.x - p.w / 2) < 50) { activate(); return; }   // tap the meter
          cv.setPointerCapture(e.pointerId); cv._lane = p.l; press(p.l);
        });
        const up = () => { if (cv && cv._lane != null) { release(cv._lane); cv._lane = null; } };
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
        prepare();
      },
      stop() { on = false; cancelAnimationFrame(raf); try { src && src.stop(); } catch (e) {} if (el) el.pause(); el = null; state = 'idle'; cv = g = null; },
      resize: size,
    };
  })();
  addEventListener('resize', () => GAME.resize());

  /* ── AEROSMITH · "NIGHT TRAIN TO BOSTON" (MOCK) — round 2 ───────────────────
     Eric 12-07: "the all-access is cool — make it a real ID with a realistic
     cord; lose the cheesy lights; the logo on the left, then a paper-like
     background you can press-and-hold to RIP, realistically, with promo art
     for the new album behind it; drop the turntable and use the paper on the
     right too; rock-band stencil type for titles".
       · LOGO      an original winged emblem around a stencil wordmark (the
                   band's real logo is their trademark — swap the file in later)
       · PAPER     a wall of paper on each side (`PAPER(el)`): fibre texture,
                   speckle, creases. Hold + drag tears a strip along the drag:
                   the hole gets a ragged, white, fibrous edge with a shadow, and
                   each torn piece is cut out of the texture and FALLS — turning,
                   curling (scaleX), fading. Tear most of it and the rest drops.
                   Behind it: promo art (the Deezer band photo, duotone, with
                   stencil titles).
       · LANYARD   a VERLET ROPE (16 points, fixed length, gravity, damping) from
                   the top of the right side, drawn as a woven printed strap with
                   a metal swivel clip; the pass hangs on the end and follows the
                   last segment. The scroll swings it; grab the pass to drag. */
  /* ── THE PAPER WALLS (Aerosmith, round 3 — Eric 12-07: "realistic paper
     texture from online; not slips but covering the whole thing minus the
     middle; a CLOTH SIM effect"). Each side is one sheet of real paper (the
     CC0 scan ambientCG Paper003, tinted to aged poster cream →
     images/mk/aero-paper.jpg) pasted over the whole side zone, top to bottom.
     The sheet is a TEARABLE CLOTH: a grid of verlet points (every 18px) joined
     by links, pinned all round its edge like paste on a wall. Press and hold
     to grab the paper under the cursor and pull: it stretches and folds, and a
     link pulled past 2.4× its length SNAPS — so it rips along the stress,
     flaps sag and swing under gravity and loose pieces drop away, showing the
     promo art behind. The logo and the stencil titles are printed INTO the
     paper's texture (multiply), so they tear with it. WebGL: one textured mesh
     per side (+ a soft shadow pass), triangles dropped as their links break. */
  function CLOTH(wrap, seed, print) {
    const cv = wrap.querySelector('canvas.ae-cloth');
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
    if (!gl) return { size() {}, stop() {} };
    const VS = 'attribute vec2 p;attribute vec2 uv;attribute float s;uniform vec2 res;uniform vec2 off;varying vec2 v;varying float sh;void main(){vec2 q=(p+off)/res*2.0-1.0;gl_Position=vec4(q.x,-q.y,0,1);v=uv;sh=s;}';
    const FS = 'precision mediump float;uniform sampler2D t;uniform float shadow;varying vec2 v;varying float sh;void main(){vec4 c=texture2D(t,v);if(shadow>0.5){gl_FragColor=vec4(0.0,0.0,0.0,0.32);}else{gl_FragColor=vec4(c.rgb*sh,1.0);}}';
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const loc = { p: gl.getAttribLocation(pr, 'p'), uv: gl.getAttribLocation(pr, 'uv'), s: gl.getAttribLocation(pr, 's'), res: gl.getUniformLocation(pr, 'res'), off: gl.getUniformLocation(pr, 'off'), shadow: gl.getUniformLocation(pr, 'shadow') };
    const bP = gl.createBuffer(), bU = gl.createBuffer(), bS = gl.createBuffer(), bI = gl.createBuffer(), tex = gl.createTexture();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let W = 0, H = 0, C = 0, Rw = 0, P, PP, REST, pin, glue, link, LR, nIdx = 0, dirty = true, raf = 0, alive = true, grab = null, mouse = null, idle = 0;
    const SP = 18, GR = 14, TEAR = 1.6;   // paper barely stretches before it gives (1.35×; tested: a 200px pull rips a chunk free)
    const idx = (i, j) => j * C + i;
    function build() {
      W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
      const dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; gl.viewport(0, 0, cv.width, cv.height);
      C = Math.ceil(W / SP) + 1; Rw = Math.ceil(H / SP) + 1; const n = C * Rw;
      P = new Float32Array(n * 2); PP = new Float32Array(n * 2); REST = new Float32Array(n * 2); pin = new Uint8Array(n);
      glue = new Uint8Array(n).fill(1);   // PASTE: every point is stuck flat to the wall until it's peeled (grabbed, stretched next to, or torn)
      const UV = new Float32Array(n * 2);
      for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
        const k = idx(i, j), x = Math.min(W, i * SP), y = Math.min(H, j * SP);
        P[k * 2] = PP[k * 2] = REST[k * 2] = x; P[k * 2 + 1] = PP[k * 2 + 1] = REST[k * 2 + 1] = y;
        UV[k * 2] = x / W; UV[k * 2 + 1] = y / H;
        pin[k] = (i === 0 || j === 0 || i === C - 1 || j === Rw - 1) ? 1 : 0;   // pasted all round the edge
      }
      // links: right and down neighbours
      const L = []; for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) { if (i < C - 1) L.push(idx(i, j), idx(i + 1, j)); if (j < Rw - 1) L.push(idx(i, j), idx(i, j + 1)); }
      link = new Int32Array(L); LR = new Float32Array(L.length / 2); const ok = new Uint8Array(L.length / 2).fill(1); link.ok = ok;
      for (let m = 0; m < LR.length; m++) { const a = link[m * 2], b = link[m * 2 + 1]; LR[m] = Math.hypot(REST[b * 2] - REST[a * 2], REST[b * 2 + 1] - REST[a * 2 + 1]); }
      // which link joins (a, b)? (for triangle survival)
      const map = new Map(); for (let m = 0; m < LR.length; m++) map.set(link[m * 2] + ',' + link[m * 2 + 1], m); link.map = map;
      gl.bindBuffer(gl.ARRAY_BUFFER, bU); gl.bufferData(gl.ARRAY_BUFFER, UV, gl.STATIC_DRAW);
      dirty = true; paintTexture(); frame();
    }
    async function paintTexture() {
      const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
      c.width = Math.min(2048, Math.round(W * dpr)); c.height = Math.min(4096, Math.round(H * dpr)); const g = c.getContext('2d'); g.scale(c.width / W, c.height / H);
      const img = await AERO_IMG('images/mk/aero-paper.jpg');
      const T = 640; for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) g.drawImage(img, x, y, T, T);   // the scan, tiled
      try { await document.fonts.load('40px "Saira Stencil One"'); } catch (e) {}
      g.globalCompositeOperation = 'multiply'; await print(g, W, H); g.globalCompositeOperation = 'source-over';
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      wrap.classList.add('is-ready'); frame();
    }
    const L2 = (a, b) => link.map.get(a + ',' + b);
    function indices() {
      const I = [];
      for (let j = 0; j < Rw - 1; j++) for (let i = 0; i < C - 1; i++) {
        const a = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1);
        if (link.ok[L2(a, b)] && link.ok[L2(a, c)]) I.push(a, b, c);
        if (link.ok[L2(b, d)] && link.ok[L2(c, d)]) I.push(b, d, c);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.DYNAMIC_DRAW); nIdx = I.length; dirty = false;
    }
    function sim() {
      const n = P.length / 2; let energy = 0;
      for (let k = 0; k < n; k++) {
        if (pin[k] || glue[k]) continue;
        const x = P[k * 2], y = P[k * 2 + 1], vx = (x - PP[k * 2]) * 0.97, vy = (y - PP[k * 2 + 1]) * 0.97;
        PP[k * 2] = x; PP[k * 2 + 1] = y;
        if (y > H + 400) continue;                                    // long gone: stop working on it
        P[k * 2] = x + vx; P[k * 2 + 1] = y + vy + 0.32;               // gravity
        energy += vx * vx + vy * vy;
      }
      if (grab && mouse) grab.forEach(([k, ox, oy]) => { P[k * 2] += (mouse[0] + ox - P[k * 2]) * 0.5; P[k * 2 + 1] += (mouse[1] + oy - P[k * 2 + 1]) * 0.5; });
      for (let it = 0; it < 5; it++) {
        for (let m = 0; m < LR.length; m++) {
          if (!link.ok[m]) continue;
          const a = link[m * 2], b = link[m * 2 + 1], dx = P[b * 2] - P[a * 2], dy = P[b * 2 + 1] - P[a * 2 + 1], d = Math.hypot(dx, dy) || 0.0001;
          if (d > LR[m] * TEAR) { link.ok[m] = 0; dirty = true; glue[a] = glue[b] = 0; continue; }   // SNAP — and both ends come loose
          if (d > LR[m] * 1.03) { glue[a] = glue[b] = 0; }                                       // the peel spreads to anything being pulled on
          const f = (d - LR[m]) / d * 0.5, pa = pin[a] || glue[a], pb = pin[b] || glue[b];
          if (pa && pb) continue;
          const wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
          P[a * 2] += dx * f * 2 * wa; P[a * 2 + 1] += dy * f * 2 * wa; P[b * 2] -= dx * f * 2 * wb; P[b * 2 + 1] -= dy * f * 2 * wb;
        }
      }
      return energy;
    }
    function draw() {
      if (dirty) indices();
      // per-point shade: paper lifted off the wall darkens a little (and its folds catch less light)
      const n = P.length / 2, S = new Float32Array(n);
      for (let k = 0; k < n; k++) { const d = Math.hypot(P[k * 2] - REST[k * 2], P[k * 2 + 1] - REST[k * 2 + 1]); S[k] = 1 - Math.min(0.38, d / 260); }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, W, H);
      gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bU); gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bS); gl.bufferData(gl.ARRAY_BUFFER, S, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.s); gl.vertexAttribPointer(loc.s, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI);
      gl.uniform1f(loc.shadow, 1); gl.uniform2f(loc.off, 3, 6); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);   // the shadow it casts
      gl.uniform1f(loc.shadow, 0); gl.uniform2f(loc.off, 0, 0); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
    }
    function frame() { if (!raf && alive) raf = requestAnimationFrame(step); }
    function step() {
      raf = 0; if (!alive || !P) return;
      const e = sim(); draw();
      idle = (e < 0.02 && !grab) ? idle + 1 : 0;
      if (idle < 30) frame();                                          // sleeps once everything's still
    }
    const at = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    /* RIPPING (round 4: pulling points only plucked coin-sized holes). Press
       and drag = the paper RIPS ALONG YOUR PATH: every link the cursor's path
       crosses snaps (the path wobbles a little, like a real tear), and the paper
       either side of the rip comes unstuck from the wall, so the flaps peel
       and droop under gravity; a piece cut free all round falls away. */
    const R = SD.rand('rip' + seed);
    const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
    let last = null;
    function rip(a, b) {
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); let p = a;
      for (let s2 = 1; s2 <= n; s2++) {   // the path in short wobbly steps
        const t = s2 / n, q = [a[0] + (b[0] - a[0]) * t + (R() - 0.5) * 5, a[1] + (b[1] - a[1]) * t + (R() - 0.5) * 5];
        const x0 = Math.min(p[0], q[0]) - SP, x1 = Math.max(p[0], q[0]) + SP, y0 = Math.min(p[1], q[1]) - SP, y1 = Math.max(p[1], q[1]) + SP;
        for (let m = 0; m < LR.length; m++) {
          if (!link.ok[m]) continue;
          const u = link[m * 2], v = link[m * 2 + 1], ux = P[u * 2], uy = P[u * 2 + 1], vx = P[v * 2], vy = P[v * 2 + 1];
          if (Math.max(ux, vx) < x0 || Math.min(ux, vx) > x1 || Math.max(uy, vy) < y0 || Math.min(uy, vy) > y1) continue;
          if (cross(p[0], p[1], q[0], q[1], ux, uy, vx, vy)) { link.ok[m] = 0; dirty = true; }
        }
        // the flaps either side lift off the wall
        for (let k = 0; k < P.length / 2; k++) { if (pin[k] || !glue[k]) continue; const dx = P[k * 2] - q[0], dy = P[k * 2 + 1] - q[1]; if (dx * dx + dy * dy < 34 * 34) { glue[k] = 0; PP[k * 2] -= (R() - 0.5) * 1.5; PP[k * 2 + 1] -= 0.6 + R(); } }
        p = q;
      }
      idle = 0; frame();
    }
    cv.addEventListener('pointerdown', ev => { last = at(ev); cv.setPointerCapture(ev.pointerId); ev.preventDefault(); });
    cv.addEventListener('pointermove', ev => { if (!last) return; const m = at(ev); if (Math.hypot(m[0] - last[0], m[1] - last[1]) < 4) return; rip(last, m); last = m; });
    const up = () => { last = null; grab = null; mouse = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    build();
    return { size: build, stop() { alive = false; cancelAnimationFrame(raf); }, kick(v) { if (!P) return; for (let k = 0; k < P.length / 2; k++) if (!pin[k] && !glue[k]) PP[k * 2 + 1] -= v * 0.6; idle = 0; frame(); } };
  }
  const AERO_IMGS = {};
  function AERO_IMG(src) { return AERO_IMGS[src] || (AERO_IMGS[src] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; })); }
  // what each sheet has printed on it
  async function printLeft(g, W, H) {
    const logo = await AERO_IMG('images/mk/aero-logo-ink.png');
    if (logo) { const w = Math.min(W * 0.86, 360), h = w * logo.height / logo.width; g.drawImage(logo, (W - w) / 2, 70, w, h); }
    g.fillStyle = '#1a120d'; g.textAlign = 'center';
    const y0 = 70 + Math.min(W * 0.86, 360) * 279 / 647 + 46;
    g.font = `400 ${Math.round(Math.min(W * 0.17, 74))}px "Saira Stencil One", sans-serif`;
    ['NIGHT', 'TRAIN'].forEach((t, i) => g.fillText(t, W / 2, y0 + i * Math.min(W * 0.16, 70)));
    g.font = `400 ${Math.round(Math.min(W * 0.075, 30))}px "Saira Stencil One", sans-serif`; g.fillText('TO BOSTON', W / 2, y0 + Math.min(W * 0.16, 70) * 1.62);
    g.fillStyle = '#8a3a16'; g.font = '600 13px "DM Mono", monospace'; g.fillText('THE LIVE ALBUM  ·  10.31.27', W / 2, y0 + Math.min(W * 0.16, 70) * 1.62 + 30);
    g.fillStyle = 'rgba(26,18,13,.62)'; g.font = '600 12px "DM Mono", monospace'; g.fillText('PRESS & DRAG TO TEAR IT DOWN', W / 2, H * 0.56);   // up near the middle (12-07); the pre-save button sits just under it
    g.fillStyle = 'rgba(26,18,13,.45)'; g.font = '600 10px "DM Mono", monospace'; g.fillText('MOCKUP · FICTIONAL RELEASE', W / 2, H - 40);
  }
  async function printRight(g, W, H) {
    g.fillStyle = '#1a120d'; g.textAlign = 'center';
    g.font = `400 ${Math.round(Math.min(W * 0.06, 24))}px "Saira Stencil One", sans-serif`; g.fillText('ONE NIGHT ONLY', W / 2, H - 230);
    g.font = `400 ${Math.round(Math.min(W * 0.3, 140))}px "Saira Stencil One", sans-serif`; g.fillText('10.31', W / 2, H - 110);
    g.fillStyle = '#8a3a16'; g.font = '600 13px "DM Mono", monospace'; g.fillText("THE NIGHT TRAIN TOUR '27", W / 2, H - 80);
  }
  /* ── BURIAL · "SODIUM" (MOCK EP) ──────────────────────────────────────────────
     Eric 12-07: "my favourite artist, really niche — not traditional pop
     animations; research his aesthetic and take the art direction".
     From the research: rain-soaked South London streets, late-night drives,
     the city's "grey menace", "a ghost touched your heart"; Untrue's cover is
     his own pencil drawing of a lone hooded figure; Antidawn's "wintertime
     city"; all-caps Agency FB. Direction: 3AM, THE NIGHT BUS HOME.
       · each side is a BUS WINDOW in the rain (one WebGL shader, masked off
         the reviews): blurred sodium-orange street lights (and the odd red /
         white one) drift past behind the glass at three depths; raindrops
         slide down it, leaving trails, and REFRACT the lights; the glass is
         FOGGED — your cursor wipes it clear like a finger, and the fog creeps
         back. On load "BURIAL" and "SODIUM" are already finger-written in the
         condensation, slowly misting over.
       · SCROLL is the ride home: the bus speeds up with the scroll, and down
         the page the night turns to a grey ANTIDAWN — the lights go out.
       · type: condensed caps (Barlow Condensed, after Agency FB), quiet, grey.
       · LISTEN: his real top track's Deezer preview, with procedurally
         generated rain + vinyl crackle under it (nothing plays until pressed).
     MOCK: "SODIUM" is a made-up EP, labelled. */
  const BURIAL = (function () {
    let on = false, raf = 0, cv = null, gl = null, pr = null, U = {}, tex = null, mk = null, mg = null, S = 0, sp = 0, sv = 0, dawn = 0, t0 = 0, last = 0, V = 0;
    const RIP = new Float32Array(16); let ripI = 0, nextRip = 4;   // 4 ripples: x, y, start, strength
    /* RAIN (round 4, Eric: "the droplets should merge, and gravity takes them down like real"). A small
       simulation on the side glass. Rain lands as small drops that STICK. A drop past ~4.5px is heavy
       enough to RUN: gravity accelerates it (heavier = faster), the glass grabs it now and then (stick-
       slip), and it wanders a little. A running drop that touches another SWALLOWS it (areas add: r =
       √(r1² + r2²)) and grows, so it runs faster — water snowballing down a window. Runners shed tiny
       beads behind them and wipe a clear streak through the fog. Each frame every drop is drawn as a
       soft bump, additively, into the water map the shader reads. */
    const SC = 0.5;                                   // water map at half resolution
    let wm = null, wg = null, sprite = null, drops = [], wtex = null, spawnAcc = 0;
    function makeSprite() {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.62)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
    }
    const sideOK = x => { const s2 = (innerWidth - mkcol()) / 2; return x < s2 || x > innerWidth - s2; };
    function addDrop(x, y, r, merge) {
      if (merge) for (const o of drops) {                                     // rain landing ON a drop joins it — that's how drops get heavy enough to run
        if (Math.abs(o.x - x) < o.r + r && Math.abs(o.y - y) < o.r + r && Math.hypot(o.x - x, o.y - y) < (o.r + r) * 0.9) { o.r = Math.min(16, Math.sqrt(o.r * o.r + r * r)); o.life += 10; return; }
      }
      if (drops.length < 700) drops.push({ x, y, r, vy: 0, run: false, stick: 0, w: Math.random() * 6.3, shed: 0, life: 30 + Math.random() * 60 });
    }
    function rain(dt) {
      const s2 = (innerWidth - mkcol()) / 2; if (s2 < 60) return;
      spawnAcc += dt * 70;                                                    // drops landing per second
      while (spawnAcc >= 1) {
        spawnAcc--;
        const x = Math.random() < .5 ? Math.random() * s2 : innerWidth - Math.random() * s2, y = Math.random() * innerHeight;
        addDrop(x, y, Math.random() < .08 ? 3 + Math.random() * 3.5 : 0.8 + Math.random() * 2.2, true);
      }
      // a coarse grid so drops only test their neighbours
      const G = 28, grid = new Map(); drops.forEach((d, i) => { const k = (d.x / G | 0) + ',' + (d.y / G | 0); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
      const dead = new Uint8Array(drops.length);
      drops.forEach((d, i) => {
        if (dead[i]) return;
        if (!d.run && d.r > 4.5 && Math.random() < dt * 1.5) d.run = true;   // heavy enough: it lets go
        if (d.run) {
          if (d.stick > 0) d.stick -= dt;
          else {
            d.vy += dt * (220 + d.r * 40);                                    // gravity; heavier falls harder
            d.vy = Math.min(d.vy, 60 + d.r * 34);
            if (Math.random() < dt * (1.4 - Math.min(1.2, d.r / 10))) { d.stick = 0.05 + Math.random() * 0.35; d.vy *= 0.15; }   // the glass grabs it
          }
          const dy = d.vy * dt; d.y += dy; d.x += Math.sin(d.y * 0.035 + d.w) * dy * 0.12;
          // shed a bead now and then, and wipe a clear streak through the fog
          d.shed += dy; if (d.shed > 10 + Math.random() * 14 && d.r > 3.2) { d.shed = 0; addDrop(d.x + (Math.random() - .5) * d.r * .4, d.y - d.r * 1.3, d.r * (.22 + Math.random() * .12)); d.r = Math.sqrt(Math.max(1, d.r * d.r - (d.r * .2) ** 2)); }
          if (mg) { mg.fillStyle = 'rgba(255,255,255,.55)'; mg.beginPath(); mg.arc(d.x / 4, d.y / 4, Math.max(.6, d.r / 4 * .7), 0, Math.PI * 2); mg.fill(); }
          // merge: swallow whatever it touches
          const cx = d.x / G | 0, cy = d.y / G | 0;
          for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
            const c = grid.get(gx + ',' + gy); if (!c) continue;
            for (const j of c) {
              if (j === i || dead[j]) continue; const o = drops[j];
              const dd = Math.hypot(o.x - d.x, o.y - d.y);
              if (dd < (d.r + o.r) * 0.85) { dead[j] = 1; d.r = Math.min(16, Math.sqrt(d.r * d.r + o.r * o.r)); d.x += (o.x - d.x) * (o.r * o.r) / (d.r * d.r) * 0.5; }
            }
          }
        } else {
          d.life -= dt * (d.r < 1.6 ? 4 : 1);                                // still drops slowly evaporate
          if (d.life < 0) { d.r -= dt * 0.6; if (d.r < 0.7) dead[i] = 1; }
        }
        if (d.y > innerHeight + 30 || !sideOK(d.x)) dead[i] = 1;
      });
      drops = drops.filter((d, i) => !dead[i]);
    }
    function paintWater() {
      if (!wg) return;
      wg.setTransform(1, 0, 0, 1, 0, 0); wg.globalCompositeOperation = 'source-over'; wg.fillStyle = '#000'; wg.fillRect(0, 0, wm.width, wm.height);
      wg.globalCompositeOperation = 'lighter';                               // bumps ADD: touching drops fuse
      drops.forEach(d => {
        const r = d.r * SC * 1.5, st = d.run ? 1 + Math.min(.9, d.vy / 260) : 1;   // runners stretch into a teardrop
        wg.drawImage(sprite, d.x * SC - r, d.y * SC - r * st * 1.15, r * 2, r * 2 * st);
      });
    }
    function ripple(x, y, k) { const o = (ripI++ % 4) * 4; RIP[o] = x * BG; RIP[o + 1] = y * BG; /* the view renders at BG scale */ RIP[o + 2] = (performance.now() - t0) / 1000; RIP[o + 3] = k; }
    let actx = null, audio = null, nodes = [], playing = false, track = null;
    const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}';
    const FS = `precision highp float;
uniform vec2 R;uniform float T;uniform float S;uniform float D;uniform float V;uniform sampler2D M;uniform sampler2D WM;uniform vec2 WT;uniform vec4 RP[4];uniform vec4 WK;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 lights(vec2 p,float blur){
  vec3 c=vec3(0.);
  for(int L=0;L<3;L++){
    float fl=float(L),sc=110.+fl*80.;
    vec2 q=p;q.x+=S*(0.25+fl*0.42);q.y+=fl*53.;
    vec2 base=floor(q/sc);
    float band=smoothstep(.15,.5,p.y/R.y)*smoothstep(1.02,.62,p.y/R.y);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 id=base+vec2(float(i),float(j)),f=q/sc-id-.5;
      float r=h(id+fl*7.13);
      if(r>.45){
        vec2 o=vec2(h(id+3.1)-.5,h(id+9.7)-.5)*.55;
        vec2 dd=(f-o)*sc;dd.x/=1.+V*5.;
        float d=length(dd);
        float rad=(5.+r*13.)*(1.+fl*.55)*(1.+blur*2.6);
        float a=smoothstep(rad,rad*mix(.55,.05,blur),d);
        vec3 col=r>.93?vec3(.78,.84,1.):(r>.885?vec3(1.,.22,.18):vec3(1.,.56,.19));
        float flick=.85+.15*sin(T*(3.+r*9.)+r*40.);
        c+=col*a*(.28+.6*h(id+5.))*flick*(1.-fl*.22)*band;
      }
    }
  }
  // CARS (12-07: "lights moving like cars"): two lanes — warm headlight pairs one way, red tail lights the other,
  // each light a soft disc with a horizontal glare, swept along with the traffic
  for(int ln=0;ln<2;ln++){
    float fl=float(ln),dir=ln==0?1.:-1.,v=(R.x*.11+fl*R.x*.05)*dir,spc=R.x*.32;
    float y=R.y*(.62+fl*.075);
    float xs=p.x+T*v,k=floor(xs/spc);
    for(int j=-1;j<=1;j++){
      float id=k+float(j),r=h(vec2(id,fl*13.+2.));
      if(r<.3)continue;
      float cx=(id+.5+(r-.5)*.5)*spc-T*v,gap=R.y*(.012+fl*.004);
      vec3 lc=ln==0?vec3(1.,.9,.72):vec3(1.,.14,.1);
      for(int s=0;s<2;s++){
        vec2 d=vec2(p.x-(cx+(float(s)*2.-1.)*gap),p.y-y);
        float rad=R.y*(.007+fl*.002)*(1.+blur*2.2);
        float a=smoothstep(rad,rad*mix(.4,.05,blur),length(d))+smoothstep(rad*7.,0.,abs(d.x))*smoothstep(rad*.7,0.,abs(d.y))*.35;
        c+=lc*a*(ln==0?1.1:.9);
      }
    }
  }
  return c;
}
// A PASSER-BY (12-07: "once in a while a person moves across"): a hooded silhouette walking, in the
// coordinates of WK = (x, ground y, height, stride phase); 0 when nobody's there
float walker(vec2 p){
  if(WK.z<1.)return 0.;
  vec2 q=(p-WK.xy)/WK.z;                    // feet at y=0, head near y=-1
  float ph=WK.w;
  float head=length((q-vec2(.02,-.9))/vec2(.085,.1))-1.;
  float body=length((q-vec2(0.,-.62))/vec2(.12,.2))-1.;
  float hood=length((q-vec2(-.01,-.84))/vec2(.11,.12))-1.;
  float sw=sin(ph)*.13;
  vec2 hp=vec2(0.,-.45);
  vec2 f1=vec2(sw,0.),f2=vec2(-sw,0.);
  float l1=abs(dot(q-hp,normalize(vec2(f1.y-hp.y,-(f1.x-hp.x)))))/.035-1.;
  float l2=abs(dot(q-hp,normalize(vec2(f2.y-hp.y,-(f2.x-hp.x)))))/.035-1.;
  float inLegs=step(-.45,q.y)*step(q.y,0.);
  float leg=min(l1,l2);
  float sh=min(min(head,body),hood);
  float a=max(smoothstep(.15,-.15,sh),smoothstep(.3,-.3,leg)*inLegs);
  return a;
}
/* RAIN ON GLASS (round 4): the drops are SIMULATED in JS (gravity, sticking, merging — see RAIN below)
   and painted additively into a WATER MAP (WM): each drop a soft bump, so drops that touch SUM and,
   through the threshold below, fuse into one blob like real water. Height → lens normals here. */
float wh(vec2 p){return texture2D(WM,p/R).r;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
  vec2 e=WT;                                                          // one water-map texel, in px
  float hc=wh(p),hx=wh(p+vec2(e.x,0.))-wh(p-vec2(e.x,0.)),hy=wh(p+vec2(0.,e.y))-wh(p-vec2(0.,e.y));
  float m=smoothstep(.3,.55,hc);                                     // the water's edge: touching drops fuse
  vec2 n=vec2(hx,hy)/(2.*max(e.x,1.))*smoothstep(.22,.5,hc)*2.2;      // the lens normal
  float trail=0.;
  // ripples: rings rolling out across the glass (an animated normal, like a normal map in a game engine)
  vec2 nr=vec2(0.);float sheen=0.;
  for(int i=0;i<4;i++){
    vec4 q=RP[i];float age=T-q.z;
    if(age>0.&&age<4.5&&q.w>0.){
      vec2 dv=p-q.xy;float r=length(dv),front=age*170.;
      float z=(r-front)/(38.+age*14.);float w=exp(-z*z)*exp(-age*.85)*q.w;   // z*z, not pow(): pow() of a negative is undefined in GLSL
      float ph=(r-front)*.12;
      nr+=dv/max(r,1.)*cos(ph)*w;sheen+=max(0.,sin(ph))*w;
    }
  }
  float wiped=texture2D(M,vec2(p.x/R.x,p.y/R.y)).r;
  float fog=clamp(1.-wiped-trail*.85-m,0.,1.);
  vec2 bp=p+n*55.+nr*16.;                                            // refraction (drops show it upside down)
  float blur=mix(.12,1.,fog)*(1.-m*.88);                             // sharp through a drop, soft through fog
  vec3 sky=mix(vec3(.018,.022,.03),vec3(.33,.36,.4),D);
  vec3 col=sky+vec3(.14,.07,.02)*smoothstep(.4,1.,p.y/R.y)*(1.-D);
  col+=lights(bp,blur)*(1.-D)*1.6;                                   // stronger (12-07): more for the rain to bend
  col=mix(col,vec3(.006,.007,.009),walker(bp)*.92*(1.-D*.5));         // the passer-by, a silhouette against the light
  col=mix(col,mix(vec3(.11,.12,.14),vec3(.5,.53,.57),D),fog*.42);
  float g=length(n);
  col*=1.-clamp(g*.9,0.,.45)*m;                                      // the dark meniscus at a drop's edge
  col+=vec3(.95,.97,1.)*pow(clamp(-n.y*1.4+n.x*.5,0.,1.),2.)*m*.9;   // its highlight
  col+=vec3(.85,.9,1.)*sheen*.12;
  vec2 gp=p/180.;vec2 gi2=floor(gp),gf2=fract(gp);gf2=gf2*gf2*(3.-2.*gf2);
  float gn=mix(mix(h(gi2),h(gi2+vec2(1.,0.)),gf2.x),mix(h(gi2+vec2(0.,1.)),h(gi2+vec2(1.,1.)),gf2.x),gf2.y);
  col*=.78+.3*gn;
  col=mix(col,vec3(dot(col,vec3(.3,.59,.11))),.28);
  float gr=h(p+fract(T*7.))-.5;col+=gr*.075;
  vec2 v=p/R-.5;col*=1.-dot(v,v)*.55;
  gl_FragColor=vec4(col,1.);
}`;
    function build() {
      // round 5: this shader now draws only the VIEW (lights, grime, grain, antidawn, ripples) into a hidden
      // canvas; the rain + mist on the glass are raindrop-fx (MIT, SardineFish), which takes it as its background
      cv = document.createElement('canvas');
      gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) return false;
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
      pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      ['R', 'T', 'S', 'D', 'V', 'M'].forEach(k => U[k] = gl.getUniformLocation(pr, k)); U.RP = gl.getUniformLocation(pr, 'RP'); U.WK = gl.getUniformLocation(pr, 'WK');
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(U.M, 0);
      U.WM = gl.getUniformLocation(pr, 'WM'); U.WT = gl.getUniformLocation(pr, 'WT'); gl.uniform1i(U.WM, 1);
      wtex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, wtex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
      sprite = makeSprite();
      size(); return true;
    }
    let fx = null, pushing = false, frameN = 0;
    let walk = null, nextWalk = 6;   // { side, x0, x1, start, dur }
    const BG = 0.5;   // the view is soft anyway: half resolution
    function size() {
      if (!cv) return;
      cv.width = Math.round(innerWidth * BG); cv.height = Math.round(innerHeight * BG); gl.viewport(0, 0, cv.width, cv.height);
      // no drops / no fog in OUR pass any more: a black water map and an all-clear mask
      wm = document.createElement('canvas'); wm.width = 4; wm.height = 4; wg = wm.getContext('2d'); wg.fillStyle = '#000'; wg.fillRect(0, 0, 4, 4); drops = [];
      mk = document.createElement('canvas'); mk.width = 4; mk.height = 4; mg = mk.getContext('2d'); mg.fillStyle = '#fff'; mg.fillRect(0, 0, 4, 4);
      if (fx && fx._up) { const g2 = host.querySelector('.bu-glass'); if (g2) { g2.width = innerWidth; g2.height = innerHeight; fx.resize(innerWidth, innerHeight); } }
    }
    function wipe(e) {
      if (!mg || !on) return;
      const side = (innerWidth - mkcol()) / 2; if (!(e.clientX < side || e.clientX > innerWidth - side)) return;
      const x = e.clientX / 4, y = e.clientY / 4, r = 11, g = mg.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); mg.fillStyle = g; mg.beginPath(); mg.arc(x, y, r, 0, Math.PI * 2); mg.fill();
    }
    function loop(now) {
      raf = 0; if (!on || exp) return;   // the page's own rain rests while you are in the room
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      S += dt * (6 + Math.abs(sv) * 260);                               // a slow drift; the scroll smears it (V)
      V += (Math.abs(sv) - V) * 0.08;
      dawn += ((Math.max(0, (sp - 0.5) / 0.45)) - dawn) * 0.03;         // down the page the night greys into antidawn
      // (round 5: the rain + mist are raindrop-fx's now)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, wtex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wm);
      gl.uniform2f(U.WT, 1 / SC, 1 / SC);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mk);
      const T = (now - t0) / 1000;
      if (T > nextRip) {   // once in a while, a ripple somewhere on one side
        const side = (innerWidth - mkcol()) / 2;
        if (side > 80) ripple(Math.random() < .5 ? Math.random() * side : innerWidth - Math.random() * side, innerHeight * (.15 + Math.random() * .7), .8 + Math.random() * .5);
        nextRip = T + 7 + Math.random() * 8;
      }
      gl.uniform4fv(U.RP, RIP);
      // once in a while a hooded figure crosses one side, slowly, left to right or back
      if (!walk && T > nextWalk) {
        const side = (innerWidth - mkcol()) / 2;
        if (side > 120) { const left = Math.random() < .5, dirR = Math.random() < .5, a0 = left ? 0 : innerWidth - side, a1 = left ? side : innerWidth; walk = { x0: dirR ? a0 - 40 : a1 + 40, x1: dirR ? a1 + 40 : a0 - 40, start: T, dur: 9 + Math.random() * 5 }; }
        nextWalk = T + 16 + Math.random() * 14;
      }
      if (walk) {
        const k = (T - walk.start) / walk.dur;
        if (k >= 1) { walk = null; gl.uniform4f(U.WK, 0, 0, 0, 0); }
        else { const x = walk.x0 + (walk.x1 - walk.x0) * k, H2 = innerHeight * .2; gl.uniform4f(U.WK, x * BG, innerHeight * .78 * BG, H2 * BG, (T - walk.start) * 5.2); }
      } else gl.uniform4f(U.WK, 0, 0, 0, 0);
      gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, T); gl.uniform1f(U.S, S); gl.uniform1f(U.D, Math.min(1, dawn)); gl.uniform1f(U.V, Math.min(1, V));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // hand the view to raindrop-fx as its background ~20×/s (each hand-off re-blurs it, so not every frame)
      if (fx && fx._up && !pushing && ++frameN % 3 === 0) { pushing = true; fx.setBackground(cv).then(() => { pushing = false; }, () => { pushing = false; }); }
      raf = requestAnimationFrame(loop);
    }
    // ENTER EXPERIENCE: the room in the jungle (exp/burial3d), full page in a frame, the nav floating over it
    let exp = false;
    function enter() {
      if (exp || !document.querySelector('#view .dk-host')) return;
      if (playing) listen();                                                  // the theme's own Listen stops: the room has its own sound
      exp = true; scrollTo(0, 0); document.documentElement.classList.add('bu-exp');
      if (fx) { const f = fx; f._load.then(() => { if (exp && fx === f) f.stop(); }); }
      const box = document.createElement('div'); box.id = 'buExp'; box.className = 'bu-exp-box';
      box.innerHTML = '<iframe title="Burial: the room" src="exp/burial3d/index.html" allow="autoplay; fullscreen"></iframe><button type="button" class="bu-leave">Leave experience</button>';
      box.lastChild.addEventListener('click', leave); box.firstChild.addEventListener('load', () => { try { box.firstChild.contentWindow.focus(); } catch (e) {} });
      document.body.appendChild(box); requestAnimationFrame(() => box.classList.add('in'));
    }
    function leave() {
      if (!exp) return; exp = false; document.documentElement.classList.remove('bu-exp');
      const box = document.getElementById('buExp'); if (box) box.remove();
      if (!on) return;
      if (fx) { const f = fx; f._load = f._load.then(() => { if (on && !exp && fx === f) return f.start(); }).catch(() => {}); }
      if (gl && !raf) { last = 0; raf = requestAnimationFrame(loop); }
    }
    // LISTEN: the real preview + generated rain and crackle underneath
    function noise(ctx, secs, fill) { const b = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fill(i); return b; }
    function listen() {
      const btn = host.querySelector('.bu-listen');
      if (playing) { audio && audio.pause(); nodes.forEach(n => { try { n.stop(); } catch (e) {} }); nodes = []; playing = false; btn && btn.classList.remove('on'); return; }
      if (SD.player && SD.player.playing) SD.player.pause();
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume();
      // rain: band-passed noise that swells and recedes
      const rain = actx.createBufferSource(); rain.buffer = noise(actx, 3, () => Math.random() * 2 - 1); rain.loop = true;
      const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.35;
      const rg = actx.createGain(); rg.gain.value = 0.045; rain.connect(bp).connect(rg).connect(actx.destination); rain.start();
      // crackle: sparse clicks of random size through a high-pass, like a worn record
      const cr = actx.createBufferSource(); cr.buffer = noise(actx, 4, () => Math.random() < 0.0009 ? (Math.random() * 2 - 1) * (0.4 + Math.random() * 0.6) : (Math.random() < 0.02 ? (Math.random() - 0.5) * 0.05 : 0)); cr.loop = true;
      const hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
      const cg = actx.createGain(); cg.gain.value = 0.35; cr.connect(hp).connect(cg).connect(actx.destination); cr.start();
      nodes = [rain, cr];
      if (track) { audio = audio || new Audio(track.preview); audio.volume = 0.75; audio.currentTime = 0; audio.play(); audio.onended = () => { if (playing) listen(); }; }
      playing = true; btn && btn.classList.add('on');
    }
    return {
      start() {
        on = true; S = 0; dawn = 0; t0 = performance.now(); last = 0;
        const en = host.querySelector('.bu-enter'); if (en) en.addEventListener('click', enter); addEventListener('hashchange', leave);
        if (reduceMotion() || !build()) return;
        const glass = host.querySelector('.bu-glass');
        const go = () => {
          if (!on || !window.RaindropFX || !glass) return;
          glass.width = innerWidth; glass.height = innerHeight;
          gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, 0); gl.uniform1f(U.S, 0); gl.uniform1f(U.D, 0); gl.uniform1f(U.V, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          try {
            fx = new window.RaindropFX({
              canvas: glass, background: cv,
              mist: true, mistColor: [0.035, 0.04, 0.05, 0.92], mistTime: 12, mistBlurStep: 4, backgroundBlurSteps: 3,
              spawnSize: [26, 70], spawnInterval: [0.08, 0.22], spawnLimit: 900, dropletsPerSeconds: 380, dropletSize: [10, 26],
              gravity: 2400, slipRate: 0.5, evaporate: 14,
            });
            // 12-22: it loads its pictures first; resizing or destroying it before that throws
            const f = fx; f._load = Promise.resolve(f.start()).then(() => { f._up = true; if (on && fx === f && (glass.width !== innerWidth || glass.height !== innerHeight)) size(); }, () => {});
          } catch (er) { console.warn('raindrop-fx', er); fx = null; }
        };
        if (window.RaindropFX) go();
        else { const sc = document.createElement('script'); sc.src = 'vendor/raindrop-fx.js?v=1'; sc.onload = go; document.head.appendChild(sc); }
        (document.fonts ? document.fonts.load('500 40px "Barlow Condensed"') : Promise.resolve()).then(() => { if (on) size(); });
        raf = requestAnimationFrame(loop);
        const b = host.querySelector('.bu-listen'); if (b) b.addEventListener('click', listen);
        SD.dz('search/artist?limit=1&q=burial').then(r => {
          const a = r && r.data && r.data.find(x => /^burial$/i.test(x.name)) || (r && r.data && r.data[0]); if (!a) return;
          return SD.dz('artist/' + a.id + '/top?limit=10').then(tp => { const tr = ((tp && tp.data) || []).find(x => x.preview); if (tr) { track = { title: tr.title_short || tr.title, preview: tr.preview }; const l = host.querySelector('.bu-listen i'); if (l) l.textContent = tr.title_short || tr.title; } });
        });
      },
      stop() { on = false; leave(); removeEventListener('hashchange', leave); cancelAnimationFrame(raf); raf = 0; if (playing) listen(); audio = null; if (fx) { const f = fx; fx = null; f._load.then(() => { try { f.destroy(); } catch (e) {} }); } cv = gl = mk = mg = null; },
      scroll(p, v) { sp = p; sv = v; },
      move: wipe,
      tap(e) { if (!on || !gl) return; const side = (innerWidth - mkcol()) / 2; if (e.clientX < side || e.clientX > innerWidth - side) ripple(e.clientX, e.clientY, 1.3); },
      resize() { if (on && gl) size(); },
    };
  })();
  addEventListener('resize', () => BURIAL.resize());
  addEventListener('pointerdown', e => BURIAL.tap(e));   // click the glass on either side: a ripple from there

  const AERO = (function () {
    let on = false, raf = 0, sp = 0, sv = 0, papers = [];
    // the lanyard: a verlet rope
    let rope = [], rc = null, rg = null, pass = null, dragging = false, dragPt = null, anchor = [0, 0];
    const N = 24, SEG = 11;   // from the very top of the screen (12-07)
    function layoutRope() {
      const z = host.querySelector('.ae-r'); if (!z || !rc) return;
      const r = z.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      rc.width = r.width * dpr; rc.height = r.height * dpr; rg = rc.getContext('2d'); rg.setTransform(dpr, 0, 0, dpr, 0, 0);
      anchor = [r.width * 0.5, -r.top - 8];   // above the top edge of the screen, whatever the zone's offset
      rope = Array.from({ length: N }, (_, i) => ({ x: anchor[0] + i * 1.5, y: anchor[1] + i * SEG, px: anchor[0] + i * 1.5 - (i ? 6 : 0), py: anchor[1] + i * SEG }));
    }
    function stepRope() {
      const z = host.querySelector('.ae-r'), W = z ? z.clientWidth : 300;
      rope.forEach((p, i) => {
        if (i === 0) { p.x = anchor[0]; p.y = anchor[1]; return; }
        const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985;
        p.px = p.x; p.py = p.y;
        p.x += vx + sv * 0.9 * (i / N); p.y += vy + 0.55;                       // gravity + the scroll's shove
      });
      if (dragging && dragPt) { const e = rope[N - 1]; e.x = dragPt[0]; e.y = dragPt[1]; }
      for (let k = 0; k < 14; k++) {                                            // keep every link its length
        for (let i = 1; i < N; i++) {
          const a = rope[i - 1], b = rope[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, diff = (d - SEG) / d;
          if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
          else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
        }
        rope[0].x = anchor[0]; rope[0].y = anchor[1];
        if (dragging && dragPt) { rope[N - 1].x = dragPt[0]; rope[N - 1].y = dragPt[1]; }
      }
      rope.forEach(p => { p.x = Math.max(10, Math.min(W - 10, p.x)); });
    }
    function drawRope() {
      if (!rg) return;
      const z = host.querySelector('.ae-r'); rg.clearRect(0, 0, z.clientWidth, z.clientHeight);
      // the strap: a woven ribbon, rust with mustard edges and the name printed along it
      for (let i = 1; i < N; i++) {
        const a = rope[i - 1], b = rope[i], ang = Math.atan2(b.y - a.y, b.x - a.x), len = Math.hypot(b.x - a.x, b.y - a.y) + 1.2;
        rg.save(); rg.translate(a.x, a.y); rg.rotate(ang);
        const tw = Math.abs(Math.sin(i * 0.5 + ang)) * 0.35 + 0.65;            // a little twist
        rg.fillStyle = '#b8441c'; rg.fillRect(0, -9 * tw, len, 18 * tw);
        rg.fillStyle = '#e2a634'; rg.fillRect(0, -9 * tw, len, 2 * tw); rg.fillRect(0, 7 * tw, len, 2 * tw);
        rg.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < len; k += 3) rg.fillRect(k, -7 * tw, 1, 14 * tw);   // weave
        if (i % 3 === 1) { rg.fillStyle = 'rgba(255,240,215,.85)'; rg.font = `700 ${(7 * tw).toFixed(1)}px "Saira Stencil One", "DM Sans", sans-serif`; rg.fillText('AERO', 1, 2.5 * tw); }
        rg.restore();
      }
      // the swivel clip at the end
      const e = rope[N - 1], f = rope[N - 2], ang = Math.atan2(e.y - f.y, e.x - f.x);
      rg.save(); rg.translate(e.x, e.y); rg.rotate(ang - Math.PI / 2);
      const mg = rg.createLinearGradient(-8, 0, 8, 0); mg.addColorStop(0, '#7d7d7d'); mg.addColorStop(0.5, '#f2f2f2'); mg.addColorStop(1, '#6b6b6b');
      rg.fillStyle = mg; rg.fillRect(-7, -2, 14, 8);                            // the crimp
      rg.beginPath(); rg.arc(0, 12, 5, 0, Math.PI * 2); rg.fillStyle = mg; rg.fill();   // the swivel
      rg.strokeStyle = mg; rg.lineWidth = 2.6; rg.beginPath(); rg.moveTo(0, 16); rg.lineTo(0, 22); rg.arc(-2, 26, 4, -Math.PI / 2, Math.PI * 1.1); rg.stroke();   // the hook
      rg.restore();
      // the pass hangs from the hook, along the last link
      if (pass) { const hx = e.x + Math.cos(ang) * 28, hy = e.y + Math.sin(ang) * 28; pass.style.transform = `translate(${(hx - pass.offsetWidth / 2).toFixed(1)}px, ${hy.toFixed(1)}px) rotate(${((ang - Math.PI / 2) * 57.3).toFixed(2)}deg)`; }
    }
    function loop() { raf = 0; if (!on) return; stepRope(); drawRope(); raf = requestAnimationFrame(loop); }
    return {
      start() {
        on = true;
        rc = host.querySelector('.ae-rope'); pass = host.querySelector('.ae-pass'); layoutRope();
        papers = [...host.querySelectorAll('.ae-wall')].map((w, i) => CLOTH(w, i, i ? printRight : printLeft));
        if (pass) {
          pass.style.transformOrigin = '50% 0';
          pass.addEventListener('pointerdown', e => { dragging = true; pass.setPointerCapture(e.pointerId); e.preventDefault(); });
          pass.addEventListener('pointermove', e => { if (!dragging) return; const r = host.querySelector('.ae-r').getBoundingClientRect(); dragPt = [e.clientX - r.left, e.clientY - r.top - 30]; });
          const up = () => { dragging = false; dragPt = null; }; pass.addEventListener('pointerup', up); pass.addEventListener('pointercancel', up);
        }
        // the promo art + the pass photo: the Deezer band picture
        SD.dz('search/artist?limit=1&q=aerosmith').then(r => {
          const a = r && r.data && r.data[0]; if (!a || !on) return;
          host.querySelectorAll('.ae-art > img, .ae-pass-photo img').forEach(im => { im.src = a.picture_xl || a.picture_big; im.onload = () => im.classList.add('ok'); });
        });
        const bars = host.querySelector('.ae-barcode');
        if (bars) { const r = SD.rand('barcode'); bars.innerHTML = Array.from({ length: 46 }, () => `<i style="width:${(1 + Math.floor(r() * 3))}px;margin-right:${(1 + Math.floor(r() * 2))}px"></i>`).join(''); }
        if (!reduceMotion()) raf = requestAnimationFrame(loop); else { stepRope(); drawRope(); }
      },
      stop() { on = false; cancelAnimationFrame(raf); raf = 0; papers.forEach(p => p.stop()); papers = []; rc = rg = pass = null; },
      scroll(p, v) { sp = p; sv = v; if (Math.abs(v) > 0.25) papers.forEach(q => q.kick && q.kick(v)); },
      resize() { if (!on) return; layoutRope(); papers.forEach(p => p.size()); },
    };
  })();
  addEventListener('resize', () => AERO.resize());

  const NINA = (function () {
    let on = false, raf = 0, img = null, win = null, wcx = null, low = null, mask = null, mcx = null, grid = null, done = 0, cells = 0, locked = false;
    let hcv = null, hcx = null, term = null, typed = 0, t0 = 0, sp = 0, sv = 0, spin = 0, mx = 0, my = 0, shown = -1;
    const GX = 20, GY = 25;
    const LINES = [
      'C:\\> run heartware.exe',
      'connecting to nina_jirachi ...... ok',
      'new album detected: HEARTWARE',
      'release 09.09.27  //  pre-save open',
      '',
      '--- tracklist ---',
      '01  heartware.wav',
      '02  i.d.k.u.',
      '03  rabbit in a machine',
      '04  y2luv',
      '05  softlock',
      '06  ghost in the cache',
      '07  please don\'t delete me',
      '08  ctrl+heart',
      '09  new signal',
      '',
      '--- end of transmission ♥',
    ];
    const TEXT = LINES.join('\n'), INTRO = LINES.slice(0, 3).join('\n').length;
    // 4-tone palette for the dither: night, electric blue, cyan, pink-white
    const PAL = [[5, 6, 14], [36, 52, 255], [110, 246, 255], [255, 214, 246]];
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const PX = 3;   // dither pixel size (css px)

    function cover(g, im, w, h) {   // draw an image (or canvas) cover-fit into w × h
      const nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height;
      const r = Math.max(w / nw, h / nh), dw = nw * r, dh = nh * r;
      g.drawImage(im, (w - dw) / 2, (h - dh) / 2.6, dw, dh);
    }
    /* the decode picture is a COLLAGE (round 2: "mishmash more images of her"):
       her photo as the base, then her other pictures + covers cut into tiles and
       slices laid over it at odd offsets, a few glitch strips shifted sideways. */
    let pics = [], col = null;
    function collage(cw, ch) {
      const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
      c.width = cw * dpr; c.height = ch * dpr; const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const r = SD.rand('njcol' + pics.length);
      cover(g, pics[0], cw, ch);
      pics.slice(1).forEach((im, i) => {
        const w = cw * (0.38 + r() * 0.3), h = w * (0.6 + r() * 0.6), x = r() * (cw - w * 0.6) - w * 0.2, y = r() * (ch - h * 0.6) - h * 0.2;
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); cover(g, im, w, h); g.restore();
        g.strokeStyle = i % 2 ? 'rgba(255,61,242,.9)' : 'rgba(110,246,255,.9)'; g.lineWidth = 1.5; g.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
      });
      // glitch strips: horizontal slices copied and shifted
      for (let k = 0; k < 7; k++) {
        const y = r() * ch, h = 3 + r() * 14, dx = (r() - 0.5) * 40;
        g.drawImage(c, 0, y * dpr, c.width, h * dpr, dx, y, cw, h);
      }
      return c;
    }
    function buildDither() {
      const cw = win.clientWidth, ch = win.clientHeight; if (!cw || !ch || !pics.length) return;
      col = document.createElement('canvas'); { const d2 = Math.min(2, devicePixelRatio || 1); col.width = cw * d2; col.height = ch * d2; const cg = col.getContext('2d'); cg.setTransform(d2, 0, 0, d2, 0, 0); cover(cg, pics[0], cw, ch); }   // round 3: the plain photo (collage() kept, unused)
      const dpr = Math.min(2, devicePixelRatio || 1);
      win.width = cw * dpr; win.height = ch * dpr; wcx = win.getContext('2d'); wcx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const lw = Math.ceil(cw / PX), lh = Math.ceil(ch / PX);
      low = document.createElement('canvas'); low.width = lw; low.height = lh;
      const lg = low.getContext('2d'); lg.drawImage(col, 0, 0, lw, lh);
      try {
        const d = lg.getImageData(0, 0, lw, lh), p = d.data;
        for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
          const i = (y * lw + x) * 4, L = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255;
          const v = Math.min(2.999, Math.pow(L, 0.9) * 3), base = Math.floor(v), frac = v - base;
          const c = PAL[base + (frac > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? 1 : 0)];
          p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255;
        }
        lg.putImageData(d, 0, 0);
      } catch (e) { /* cross-origin (file://): keep the low-res pixels, undithered */ }
      mask = document.createElement('canvas'); mask.width = cw * dpr; mask.height = ch * dpr; mcx = mask.getContext('2d'); mcx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!locked) { grid = new Uint8Array(GX * GY); done = 0; } cells = GX * GY;   // a resize after the unlock must not re-lock it
      paintWin();
    }
    /* round 3: decoded → the window switches off like an old CRT, the page goes
       light, HEARTWARE and the rest float up, and the rhythm game appears. */
    function unlock() {
      const w = host.querySelector('.nj-win'); if (w) w.classList.add('is-gone');
      setTimeout(() => {
        if (!on) return;
        light = true; document.documentElement.classList.add('nj-light'); host.classList.add('nj-unlocked');
        const gc = host.querySelector('.nj-game canvas'); if (gc) setTimeout(() => GAME.mount(gc), 700);
      }, 650);
    }
    function paintWin() {
      if (!wcx || !low) return;
      const cw = win.clientWidth, ch = win.clientHeight;
      wcx.imageSmoothingEnabled = false;
      wcx.clearRect(0, 0, cw, ch);
      wcx.drawImage(low, 0, 0, cw, ch);
      // the decoded parts: the real photo through the mask
      const tmp = paintWin.tmp || (paintWin.tmp = document.createElement('canvas'));
      tmp.width = mask.width; tmp.height = mask.height;
      const tg = tmp.getContext('2d'); const dpr = mask.width / cw; tg.setTransform(dpr, 0, 0, dpr, 0, 0);
      tg.imageSmoothingEnabled = true; tg.drawImage(col, 0, 0, cw, ch);
      tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, 0, 0);
      wcx.setTransform(1, 0, 0, 1, 0, 0); wcx.drawImage(tmp, 0, 0); wcx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pct = Math.min(100, Math.round(done / cells * 100 / 0.9));
      const st = host.querySelector('.nj-status');
      if (st) st.innerHTML = locked ? '<b>signal locked ♥ — now scroll</b><span>100%</span>' : `<b>${pct ? 'decoding signal' : 'hover to decode'}</b><span>${pct}%</span>`;
      const bar = host.querySelector('.nj-bar i'); if (bar) bar.style.width = (locked ? 100 : pct) + '%';
    }
    function decode(e) {
      if (!mcx || locked) return;
      const r = win.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (x < -20 || y < -20 || x > r.width + 20 || y > r.height + 20) return;
      const R = 34, g = mcx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.65, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      mcx.fillStyle = g; mcx.beginPath(); mcx.arc(x, y, R, 0, Math.PI * 2); mcx.fill();
      for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
        const cx = (gx + 0.5) * r.width / GX, cy = (gy + 0.5) * r.height / GY;
        if (!grid[gy * GX + gx] && Math.hypot(cx - x, cy - y) < R * 0.8) { grid[gy * GX + gx] = 1; done++; }
      }
      if (done / cells >= 0.9) { locked = true; unlock(); mcx.fillStyle = '#000'; mcx.fillRect(0, 0, r.width, r.height); host.querySelector('.nj-win') && host.querySelector('.nj-win').classList.add('is-locked'); }
      paintWin();
    }

    // the wireframe heart: heart-curve rings stacked in depth + lines joining them
    const heart = t => [16 * Math.pow(Math.sin(t), 3) / 17, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17];
    const RINGS = 9, SEG = 48, LON = 16;
    const MODEL = [];
    for (let i = 0; i < RINGS; i++) {
      const z = -1 + 2 * i / (RINGS - 1), k = Math.pow(Math.max(0, 1 - z * z), 0.55);
      MODEL.push(Array.from({ length: SEG }, (_, j) => { const [x, y] = heart(j / SEG * Math.PI * 2); return [x * k, y * k + 0.08, z * 0.42]; }));
    }
    function drawHeart(now) {
      if (!hcx) return;
      const w = hcv.clientWidth, h = hcv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (hcv.width !== Math.round(w * dpr)) { hcv.width = w * dpr; hcv.height = h * dpr; }
      hcx.setTransform(dpr, 0, 0, dpr, 0, 0); hcx.clearRect(0, 0, w, h);
      spin += 0.008 + Math.abs(sv) * 0.06;
      const ay = spin + mx * 0.6, ax = 0.25 + my * 0.5, ca = Math.cos(ay), sa = Math.sin(ay), cb = Math.cos(ax), sb = Math.sin(ax);
      const S = Math.min(w, h) * 0.42, beat = 1 + 0.035 * Math.pow(Math.max(0, Math.sin(now / 1000 * 2.4 * Math.PI)), 12);   // a heartbeat
      const P = ([x, y, z]) => { const X = x * ca + z * sa, Z0 = -x * sa + z * ca, Y = y * cb - Z0 * sb, Z = y * sb + Z0 * cb, f = 3 / (3 + Z); return [w / 2 + X * S * f * beat, h / 2 + Y * S * f * beat, Z]; };
      const proj = MODEL.map(r => r.map(P));
      const split = Math.max(-1, Math.min(1, sv)) * 5;
      [[split, 'rgba(255,61,242,'], [-split, 'rgba(46,233,255,'], [0, light ? 'rgba(36,52,255,' : 'rgba(210,252,255,']].forEach(([dx, col], pass) => {
        if (pass < 2 && Math.abs(split) < 0.3) return;
        hcx.lineWidth = pass === 2 ? 1.2 : 1;
        // rings
        proj.forEach(r => { for (let j = 0; j < SEG; j++) { const a = r[j], b = r[(j + 1) % SEG], z = (a[2] + b[2]) / 2; hcx.strokeStyle = col + (0.25 + 0.55 * (1 - (z + 1.2) / 2.4)).toFixed(3) + ')'; hcx.beginPath(); hcx.moveTo(a[0] + dx, a[1]); hcx.lineTo(b[0] + dx, b[1]); hcx.stroke(); } });
        // longitude lines
        for (let l = 0; l < LON; l++) { const j = Math.round(l * SEG / LON); hcx.strokeStyle = col + '0.28)'; hcx.beginPath(); proj.forEach((r, i) => i ? hcx.lineTo(r[j][0] + dx, r[j][1]) : hcx.moveTo(r[j][0] + dx, r[j][1])); hcx.stroke(); }
      });
    }
    function typeTerm(now) {
      if (!term) return;
      const byTime = Math.min(INTRO, Math.floor((now - t0) / 28));
      const byScroll = INTRO + Math.floor((TEXT.length - INTRO) * Math.min(1, sp / 0.75));
      const n = Math.max(byTime, (now - t0) > INTRO * 28 ? byScroll : 0);
      if (n !== shown) { shown = n; term.textContent = TEXT.slice(0, n); }
    }
    /* ── MYCELIUM + MUSHROOMS (round 2, Eric 12-07: the code tree was "a bit
       basic … I want it coming out from the sides, fractal maths, natural
       shapes, look real — maybe mushrooms"; and it should only appear AFTER
       the photo is decoded to 100%).
       Growth is SPACE COLONIZATION (Runions et al. 2007, the algorithm behind
       most natural-looking generative roots/veins): ~520 attractor points are
       scattered over each side; roots start on the screen's outer edge; every
       step each attractor pulls its nearest node (within INFL px) and each
       pulled node grows one STEP toward the average pull; attractors within
       KILL px are consumed. The result branches and thins like real hyphae.
       Thickness follows the pipe model (a parent ≈ the root-sum-square of its
       children), so trunks swell and tips are hair-fine. Mushrooms fruit at
       well-spaced far tips, stem along the hypha, a cap with gills, glowing.
       After the lock, the life cycle is the scroll (`gp`, eased; reverses):
         0.00–0.38  the mycelium creeps in from the edge
         0.30–0.52  mushrooms push out and open their caps
         0.50–0.70  they glow hardest and drop spores that drift
         0.70–0.86  decay: caps darken and droop, the threads grey and dim
         0.86–1.00  a second flush: colour back, small new caps
       Before the lock nothing grows; at the lock it bursts to a first stage
       on its own (so there's a reward) and scroll takes over. */
    let tcv = null, tcx = null, myc = [], gp = 0, lockedAt = 0, spores = [], light = false;
    const INFL = 74, KILL = 8, STEP = 5;
    function colonize(side, isLeft, seed) {
      const H = innerHeight, r = SD.rand('myc' + seed), top = 70, bot = H - 20;
      const ex = x => isLeft ? x : innerWidth - x;   // distance-from-edge → screen x
      // attractors: denser near the edge, thinning toward the reviews
      const att = [];
      for (let i = 0; i < 950; i++) { const d = Math.pow(r(), 1.2) * side * 0.96; att.push({ x: ex(d), y: top + r() * (bot - top), live: true }); }
      // roots on the outer edge
      const nodes = [];
      [0.16, 0.45, 0.78].forEach(f => nodes.push({ x: ex(0), y: top + (bot - top) * (f + (r() - 0.5) * 0.06), p: -1, it: 0, kids: 0 }));
      const CS = INFL, key = (x, y) => (Math.floor(x / CS)) + ',' + (Math.floor(y / CS));
      const grid = new Map(), put = (n, i) => { const k = key(n.x, n.y); (grid.get(k) || grid.set(k, []).get(k)).push(i); };
      nodes.forEach(put);
      for (let it = 1; it < 320 && nodes.length < 3400; it++) {
        const pull = new Map();
        for (const a of att) {
          if (!a.live) continue;
          const gx = Math.floor(a.x / CS), gy = Math.floor(a.y / CS);
          let best = -1, bd = INFL * INFL;
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            const c = grid.get((gx + dx) + ',' + (gy + dy)); if (!c) continue;
            for (const i of c) { const n = nodes[i], d = (n.x - a.x) ** 2 + (n.y - a.y) ** 2; if (d < bd) { bd = d; best = i; } }
          }
          if (best < 0) continue;
          if (bd < KILL * KILL) { a.live = false; continue; }
          const n = nodes[best], d = Math.sqrt(bd), v = pull.get(best) || [0, 0, 0];
          v[0] += (a.x - n.x) / d; v[1] += (a.y - n.y) / d; v[2]++; pull.set(best, v);
        }
        if (!pull.size) break;
        for (const [i, v] of pull) {
          const n = nodes[i], l = Math.hypot(v[0], v[1]) || 1;
          const jx = (r() - 0.5) * 0.7, jy = (r() - 0.5) * 0.7;               // wander: hyphae aren't straight
          const nx = n.x + (v[0] / l + jx) * STEP, ny = n.y + (v[1] / l + jy) * STEP;
          const m = { x: nx, y: ny, p: i, it, kids: 0 };
          n.kids++; nodes.push(m); put(m, nodes.length - 1);
        }
      }
      // prune the comb: spurs only 1–3 steps long that stick off a branch (a space-colonization artifact)
      const kids = nodes.map(() => []); nodes.forEach((n, i) => { if (n.p >= 0) kids[n.p].push(i); });
      const dead = new Uint8Array(nodes.length);
      nodes.forEach((n, i) => {
        if (kids[i].length) return;
        let len = 0, j = i; while (j >= 0 && kids[nodes[j].p] && kids[nodes[j].p].length === 1 && len < 4) { len++; j = nodes[j].p; }
        if (len < 3 && nodes[j] && nodes[j].p >= 0 && kids[nodes[j].p] && kids[nodes[j].p].length > 1) { let k = i; for (let q = 0; q <= len && k >= 0; q++) { dead[k] = 1; k = nodes[k].p; if (k === nodes[j].p) break; } }
      });
      { const keep = [], map = new Int32Array(nodes.length).fill(-1);
        nodes.forEach((n, i) => { if (!dead[i]) { map[i] = keep.length; keep.push(n); } });
        keep.forEach(n => { n.p = n.p >= 0 ? map[n.p] : -1; n.kids = 0; }); keep.forEach(n => { if (n.p >= 0) keep[n.p].kids++; });
        nodes.length = 0; nodes.push(...keep); }
      // pipe model thickness, tips → root
      const th = new Float32Array(nodes.length).fill(0);
      for (let i = nodes.length - 1; i >= 0; i--) { if (!th[i]) th[i] = 0.55; const p = nodes[i].p; if (p >= 0) th[p] = Math.sqrt(th[p] * th[p] + th[i] * th[i]); }
      const maxIt = nodes.reduce((m, n) => Math.max(m, n.it), 1);
      nodes.forEach((n, i) => { n.w = Math.min(7, th[i]); n.b = n.it / maxIt; });
      // mushrooms on well-spaced far tips
      const tips = nodes.map((n, i) => [n, i]).filter(([n]) => !n.kids && n.p >= 0).sort(() => r() - 0.5);
      const shrooms = [];
      for (const [n] of tips) {
        if (shrooms.length >= 9) break;
        const d = isLeft ? n.x : innerWidth - n.x; if (d < side * 0.25) continue;
        if (shrooms.some(s => Math.hypot(s.x - n.x, s.y - n.y) < 85)) continue;
        const par = nodes[n.p];
        shrooms.push({ x: n.x, y: n.y, ang: Math.atan2(n.y - par.y, n.x - par.x), size: 16 + r() * 22, b: 0.3 + r() * 0.14, hue: r() < 0.5 ? 0 : 1, lean: (r() - 0.5) * 0.5, seed: r() * 10, second: r() < 0.6 });
      }
      return { nodes, shrooms };
    }
    function buildTrees() {
      if (!tcv) return;
      const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
      tcv.width = W * dpr; tcv.height = H * dpr; tcx = tcv.getContext('2d');
      const side = (W - mkcol()) / 2; myc = [];
      if (side < 160) return;
      myc.push(colonize(side, true, 'L'), colonize(side, false, 'R'));
    }
    const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    function mushroom(g, m, grow, open, decay, glow, now) {
      const s = m.size * grow; if (s < 1) return;
      g.save(); g.translate(m.x, m.y); g.rotate(m.ang + m.lean * (1 + decay));
      // stem along the hypha
      const L = s * 1.6, capR = s * (0.45 + 0.55 * open), droop = decay * 0.5;
      const stemC = mixc([233, 246, 255], [90, 84, 104], decay);
      g.strokeStyle = `rgb(${stemC})`; g.lineWidth = Math.max(1.5, s * 0.22); g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, Math.sin(m.seed) * s * 0.25, L, 0); g.stroke();
      // cap: perpendicular to the stem, a dome with a wavy rim; gills underneath
      g.translate(L, 0); g.rotate(droop);
      const capC = m.hue ? mixc([255, 61, 242], [70, 40, 72], decay) : mixc([110, 246, 255], [60, 70, 90], decay);
      const gr = g.createRadialGradient(capR * 0.4, 0, 0, capR * 0.2, 0, capR * 1.2);
      gr.addColorStop(0, `rgba(255,255,255,${(0.9 * glow).toFixed(3)})`); gr.addColorStop(0.35, `rgb(${capC})`); gr.addColorStop(1, `rgba(${capC},0.85)`);
      g.fillStyle = gr; g.beginPath();
      g.moveTo(0, -capR);
      g.bezierCurveTo(capR * 1.05, -capR * 0.9, capR * 1.05, capR * 0.9, 0, capR);
      for (let k = 0; k <= 8; k++) { const t = k / 8, y = capR - t * 2 * capR; g.lineTo(-Math.sin(t * Math.PI * 8 + m.seed) * capR * 0.06 - capR * 0.08, y); }   // the frilly rim
      g.closePath(); g.fill();
      // gills
      g.strokeStyle = `rgba(5,6,14,${(0.45 * open).toFixed(3)})`; g.lineWidth = 0.8;
      for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(-capR * 0.08, k * capR * 0.2); g.lineTo(capR * 0.35, k * capR * 0.12); g.stroke(); }
      // spots
      g.fillStyle = `rgba(255,255,255,${(0.7 * (1 - decay)).toFixed(3)})`;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(capR * (0.45 + 0.2 * Math.sin(m.seed + k)), capR * (k - 1.5) * 0.4, capR * 0.07, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
    function drawTrees(now) {
      if (!tcx) return;
      const dpr = tcv.width / innerWidth;
      tcx.setTransform(dpr, 0, 0, dpr, 0, 0); tcx.clearRect(0, 0, innerWidth, innerHeight);
      if (!myc.length) return;
      const p = gp;
      const grow = cl(p / 0.38), decay = cl((p - 0.7) / 0.16) * (1 - cl((p - 0.86) / 0.1)), second = cl((p - 0.86) / 0.14);
      const glow = cl((p - 0.42) / 0.12) * (1 - decay) * (0.75 + 0.25 * Math.sin(now / 700));
      const threadC = light ? mixc([36, 52, 255], [120, 120, 150], decay) : mixc([200, 250, 255], [80, 76, 96], decay);
      myc.forEach(M => {
        // threads: batched by width so it's a handful of strokes, not thousands
        const B = [0.6, 1.2, 2.2, 3.5, 5.5, 99];
        B.forEach((maxW, bi) => {
          const minW = bi ? B[bi - 1] : 0;
          tcx.beginPath();
          for (const n of M.nodes) {
            if (n.p < 0 || n.w <= minW || n.w > maxW || n.b > grow) continue;
            const q = M.nodes[n.p]; tcx.moveTo(q.x, q.y); tcx.lineTo(n.x, n.y);
          }
          tcx.lineWidth = Math.min(maxW, 7) * (1 - decay * 0.25); tcx.lineCap = 'round'; tcx.lineJoin = 'round';
          tcx.strokeStyle = `rgba(${threadC},${(0.35 + 0.1 * bi + 0.15 * glow - decay * 0.2).toFixed(3)})`;
          tcx.stroke();
        });
        // growing tips glow
        if (grow < 1) { tcx.fillStyle = 'rgba(255,61,242,.85)'; for (const n of M.nodes) if (Math.abs(n.b - grow) < 0.012) tcx.fillRect(n.x - 1.5, n.y - 1.5, 3, 3); }
        // mushrooms
        M.shrooms.forEach(m => {
          const g1 = cl((p - m.b) / 0.1), open = cl((p - m.b - 0.06) / 0.1);
          if (g1 > 0 && p < 0.9) mushroom(tcx, m, g1, open, decay, glow, now);
          if (m.second && second > 0) mushroom(tcx, { ...m, size: m.size * 0.55, seed: m.seed + 3, hue: 1 - m.hue, lean: -m.lean }, cl(second * 1.4), cl(second * 1.4 - 0.3), 0, 0.6, now);
          // spores while they're at their brightest
          if (glow > 0.3 && Math.random() < 0.05 * glow && spores.length < 160) spores.push({ x: m.x + Math.cos(m.ang) * m.size * 1.7, y: m.y + Math.sin(m.ang) * m.size * 1.7, vx: (Math.random() - 0.5) * 0.4, vy: -0.2 - Math.random() * 0.4, life: 120 + Math.random() * 80, c: m.hue ? '#ff9cf0' : '#bff9ff' });
        });
      });
      spores = spores.filter(s => { s.x += s.vx + Math.sin((s.life + s.x) * 0.05) * 0.25; s.y += s.vy; s.life--; tcx.globalAlpha = Math.min(1, s.life / 60) * 0.8; tcx.fillStyle = s.c; tcx.fillRect(s.x, s.y, 2, 2); return s.life > 0; });
      tcx.globalAlpha = 1;
    }
    function loop(now) {
      raf = 0; if (!on) return;
      // round 3: grows ON LOAD (a first burst by itself, then the scroll); once decoded it pulls back to the edges
      if (!locked) { const burst = 0.24 * cl((now - t0) / 2600); gp += (Math.max(burst, sp) - gp) * 0.06; }
      else gp += (0.1 - gp) * 0.025;
      drawTrees(now); drawHeart(now); typeTerm(now); raf = requestAnimationFrame(loop);
    }

    return {
      start() {
        on = true; t0 = performance.now(); shown = -1; spin = 0;
        tcv = host.querySelector('.nj-tree'); gp = 0; lockedAt = 0; spores = []; buildTrees();
        win = host.querySelector('.nj-canvas'); hcv = host.querySelector('.nj-heart'); term = host.querySelector('.nj-term-txt');
        hcx = hcv ? hcv.getContext('2d') : null;
        const load = src => new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => { const p = new Image(); p.onload = () => res(p); p.onerror = () => res(null); p.src = src; }; im.src = src; });
        SD.dz('search/artist?limit=1&q=' + encodeURIComponent('nina jirachi')).then(r => {
          const a = r && r.data && r.data[0]; if (!a || !on) return;
          // round 3: just the one photo of her ("the multiple is crazy")
          load(a.picture_xl || a.picture_big).then(im => { if (!on || !im) return; pics = [im]; img = im; buildDither(); });
        });
        if (!reduceMotion()) raf = requestAnimationFrame(loop); else { drawHeart(0); if (term) term.textContent = TEXT; }
      },
      stop() { on = false; cancelAnimationFrame(raf); raf = 0; img = win = wcx = low = mask = mcx = hcv = hcx = term = tcv = tcx = null; myc = []; spores = []; light = false; locked = false; document.documentElement.classList.remove('nj-light'); GAME.stop(); },
      scroll(p, v) { sp = p; sv = v; },
      move(e) {
        if (!on) return;
        mx = (e.clientX / innerWidth - 0.5) * 2; my = (e.clientY / innerHeight - 0.5) * 2;
        decode(e);
      },
      resize() { if (on) buildTrees(); if (on && img) buildDither(); },
    };
  })();
  addEventListener('resize', () => NINA.resize());


  addEventListener('resize', () => WATER.resize());

  // Round 5 (12-18): the fan wall. Both side areas are stacked 9px rows; each row is one line of messages
  // that scrolls sideways forever (the text is laid out twice and slid by half its width, so the loop has
  // no seam). Rows alternate direction and drift at slightly different speeds. A message you post is saved
  // on this device (sdweb:slaywall) and joins the rows at once. ⚠ PROTOTYPE: nothing is sent
  // anywhere — a public archive needs a server and moderation. The seed lines are invented.
  // (web/slay-chain.js and web/slay-glass.js are kept on disk but no longer loaded.)
  const SLAY = (() => {
    const SEED = ['i have not known peace since track 3', 'midwest princess forever', 'play it at my funeral and my wedding', 'she ate and left no crumbs',
      'best night of my life was a slayyyter show', 'this album fixed my credit score', 'crying in the club (complimentary)', 'need the vinyl like i need air',
      'the bridge on track 5 changed my brain chemistry', 'i drove four hours and would do it again', 'pop music is so back', 'mother is mothering',
      'saw her in a basement in 2019, look at her now', 'my roommate knows every word against her will', 'put this on and the dishes did themselves', 'no skips, checked twice',
      'someone tell my boss i am not coming in', 'the dollar sign is a lifestyle', 'she said what she said', 'glitter in my car for six months and counting',
      'i learned the choreography in a parking lot', 'tour when', 'come to brazil', 'come to ohio', 'come to manila', 'this is the one', 'album of the year, do not argue',
      'i have listened 41 times today', 'my gym playlist is just this now', 'the synths!!!', 'whoever mixed the low end, thank you', 'screamed so loud i lost my voice',
      'front row, worth the 9 hour line', 'she waved at me, i think', 'this got me through finals', 'this got me through a breakup', 'this got me through the dmv',
      'red lipstick, bad decisions', 'turn it up', 'again', 'again again', 'the outro, are you kidding', 'she really is that girl', 'letting this one ruin my life',
      'my mom likes it too, sorry', 'summer starts when this plays', 'wrote this from the pit', 'i would follow her into battle'];
    const KEY = 'sdweb:slaywall';
    let mine = [], timer = 0, on = false;
    const load = () => { try { mine = JSON.parse(localStorage.getItem(KEY) || '[]').filter(m => m && typeof m.t === 'string').slice(0, 200); } catch (e) { mine = []; } };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mine.slice(0, 200))); } catch (e) {} };
    // a small seeded generator, so the wall is the same lines every visit and only the new messages change it
    const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    // What the lines must flow AROUND, in a wall's own coordinates. Not boxes: the real SHAPES. Every letter of the
    // title, the date, "Enter experience" and the message label is drawn into a hidden canvas exactly where it sits
    // on the page, the logo is drawn from its own cut-out, and the input row is filled in (you type there). Each 9px
    // row then reads that picture to find where it is free, so the lines follow each letter and each form.
    function obstacles(wall, W, H) {
      const zone = wall.parentNode, w0 = wall.getBoundingClientRect();
      const cv = document.createElement('canvas'); cv.width = Math.max(1, W); cv.height = Math.max(1, H);
      const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
      zone.querySelectorAll('.sy-album, .sy-date, .sy-enter, .sy-form label, .sy-count').forEach(el => {
        const cs = getComputedStyle(el), up = cs.textTransform === 'uppercase';
        g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const asc = g.measureText('H').fontBoundingBoxAscent, rg = document.createRange();
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = tw.nextNode(); n; n = tw.nextNode()) for (let i = 0; i < n.data.length; i++) {
          const ch = n.data[i]; if (!ch.trim()) continue;
          rg.setStart(n, i); rg.setEnd(n, i + 1); const q = rg.getClientRects()[0]; if (!q) continue;
          g.fillText(up ? ch.toUpperCase() : ch, q.left - w0.left, q.top - w0.top + asc);
        }
      });
      zone.querySelectorAll('.sy-in').forEach(el => { const q = el.getBoundingClientRect(); g.fillRect(q.left - w0.left, q.top - w0.top, q.width, q.height); });
      zone.querySelectorAll('.sy-logo').forEach(el => {
        const q = el.getBoundingClientRect();
        if (el.complete && el.naturalWidth) g.drawImage(el, q.left - w0.left, q.top - w0.top, q.width, q.height);
        else el.addEventListener('load', () => { if (on) build(); }, { once: true });
      });
      let a = null; try { a = g.getImageData(0, 0, cv.width, cv.height).data; } catch (e) {}   // a page opened as a file can't read the logo back
      return { a, W: cv.width, H: cv.height };
    }
    // the stretches of one 9px row that are free: every column where no letter or shape crosses the row (+ a small gap)
    function freeSpans(y, W, ob) {
      if (!ob.a) return [[0, W]];
      const GX = 5, GY = 2, MIN = 12, y0 = Math.max(0, y - GY), y1 = Math.min(ob.H, y + 9 + GY), out = [];
      let x = 0, start = -1, last = -1;   // start/last: the first and last filled column of the shape being passed
      const flush = () => { if (start < 0) return; if (start - GX - x >= MIN) out.push([x, start - GX]); x = last + 1 + GX; start = -1; };
      for (let c = 0; c < ob.W; c++) {
        let hit = false; for (let r = y0; r < y1 && !hit; r++) hit = ob.a[(r * ob.W + c) * 4 + 3] > 60;
        if (hit) { if (start >= 0 && c - last > 2 * GX + MIN) flush(); if (start < 0) start = c; last = c; }
      }
      flush();
      if (W - x >= MIN) out.push([x, W]);
      return out;
    }
    function build() {
      const boxes = document.querySelectorAll('#mkt .sy-rows'); if (!boxes.length) return;
      const fresh = mine.slice(0, 6);
      boxes.forEach((box, side) => {
        const r = rng(7 + side * 101), W = box.clientWidth, rows = Math.max(0, Math.floor(box.clientHeight / 9)), need = Math.ceil(W / 3.4) + 40;   // characters to overfill one row
        const en = box.parentNode.parentNode.querySelector('.sy-enter'); if (en) en.style.top = Math.round((box.clientHeight / 2 - 13.5) / 9) * 9 + 'px';   // three rows tall, sitting exactly on three rows
        const ob = obstacles(box.parentNode, W, box.clientHeight);
        let html = '';
        for (let k = 0; k < rows; k++) {
          let seq = '', len = 0, first = true;
          while (len < need) {
            // every third row opens with one of your own recent messages, so a post shows up straight away
            const own = first && fresh.length && k % 3 === side % 3 ? fresh[(k / 3 | 0) % fresh.length] : (mine.length && r() < 0.04 ? mine[Math.floor(r() * mine.length)] : null);
            const t = own ? own.t : SEED[Math.floor(r() * SEED.length)];
            seq += (own ? '<b>' + esc(t) + '</b>' : esc(t)) + '<u>$</u>'; len += t.length + 3; first = false;
          }
          const o = (0.6 + r() * 0.4).toFixed(2), v = (9 + r() * 16).toFixed(1), rev = k % 2 ? ' rev' : '';
          // one moving line per free stretch: a row that meets the title or the logo splits and carries on past it
          html += `<div class="sy-row${rev}" style="--o:${o};--v:${v}">` + freeSpans(k * 9, W, ob).map(([a, b]) => `<span class="sy-seg" style="left:${a.toFixed(1)}px;width:${(b - a).toFixed(1)}px"><span class="sy-track"><i>${seq}</i><i>${seq}</i></span></span>`).join('') + '</div>';
        }
        box.innerHTML = html;
        // speed is in px per second, so long and short lines drift at the same pace
        box.querySelectorAll('.sy-track').forEach(t => { const w = t.scrollWidth / 2, v = +t.closest('.sy-row').style.getPropertyValue('--v'); t.style.animationDuration = (w / v).toFixed(1) + 's'; t.style.animationDelay = (-r() * w / v).toFixed(1) + 's'; });
      });
      const c = document.getElementById('syCount'); if (c) { const n = SEED.length + mine.length, txt = n + ' messages on the wall' + (mine.length ? ' · ' + mine.length + ' from you' : ''); if (c.textContent !== txt) { c.textContent = txt; return build(); } }   // the count's own width changed: wrap again
    }
    const onResize = () => { clearTimeout(timer); timer = setTimeout(() => { build(); placeExp(); }, 180); };
    // ENTER EXPERIENCE: the home page turns into the room. The nav and the deck's CD stay (the CD takes her album's
    // cover), the deck's boxes, the search and the reviews fade out, and the walkable 3D room (exp/slay3d, the
    // walk3d-lab scene with the jukebox, loaded only now, in a frame) fades in where the reviews were.
    let exp = false, cover = '', cdWas = null;
    const cdImg = () => document.querySelector('#view .dk-cd .cd img');
    // in the room the deck's CD sits under "Leave experience" (desk.css pins it there) and a click opens the room's jukebox
    function placeExp() {
      const lv = document.getElementById('syLeave'), q = lv && lv.getBoundingClientRect(); if (!q || !q.height) return;
      document.documentElement.style.setProperty('--sy-cd-top', Math.round(q.bottom + 18) + 'px'); document.documentElement.style.setProperty('--sy-cd-left', Math.round(q.left) + 'px');
    }
    function cdClick(e) {
      if (!exp || !e.target.closest || !e.target.closest('#view .dk-cd')) return; e.preventDefault(); e.stopPropagation();
      const f = document.querySelector('#syExp iframe'), w = f && f.contentWindow; try { if (w && w.__jb) { w.__jb.isOpen() ? w.__jb.close() : w.__jb.open(); w.focus(); } } catch (err) {}
    }
    function paintCd() { const im = cdImg(); if (!exp || !im || !cover || im.src === cover) return; if (cdWas === null) cdWas = im.getAttribute('src'); im.src = cover; }
    // WARM-UP: the moment the pointer comes near the button (or the page has sat idle a few seconds) the room's files
    // start downloading quietly into the browser's cache, so pressing Enter does not wait on the network.
    const ROOM_FILES = ["baked/manifest.json", "baked/lightmap.png", "baked/lightdir.png", "baked/probes.bin", "tex/0_albedo.webp", "tex/0_nr.webp", "tex/1_albedo.webp", "tex/1_nr.webp", "tex/2_albedo.webp", "tex/2_nr.webp", "tex/3_albedo.webp", "tex/3_nr.webp", "tex/4_albedo.webp", "tex/4_nr.webp", "tex/5_albedo.webp", "tex/5_nr.webp", "tex/6_albedo.webp", "tex/6_nr.webp", "tex/7_albedo.webp", "tex/7_nr.webp", "tex/8_albedo.webp", "tex/8_nr.webp", "tex/slayyyter-logo.png", "splat/meta.json", "splat/means_l.webp", "splat/means_u.webp", "splat/quats.webp", "splat/scales.webp", "splat/sh0.webp"];
    let warmed = false;
    function warm() {
      if (warmed || (navigator.connection && navigator.connection.saveData)) return; warmed = true;
      ROOM_FILES.forEach((f, i) => setTimeout(() => { fetch('exp/slay3d/' + f, { priority: 'low' }).catch(() => {}); }, i * 60));
      fetch('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', { priority: 'low' }).catch(() => {});
    }
    function enter() {
      if (exp || !document.querySelector('#view .dk-host')) return;
      exp = true; scrollTo(0, 0); document.documentElement.classList.add('sy-exp');
      paintCd();
      const box = document.createElement('div'); box.id = 'syExp'; box.className = 'sy-exp-box';
      box.innerHTML = '<iframe title="Slayyyter: the room" src="exp/slay3d/index.html?embed=1" allow="autoplay; fullscreen"></iframe>';
      document.body.appendChild(box); requestAnimationFrame(() => { box.classList.add('in'); placeExp(); }); setTimeout(placeExp, 400);
    }
    const onRoomMsg = e => { if (e.origin === location.origin && e.data && e.data.type === 'slay3d-exit') leave(); };   // the room's exit door was pushed
    function leave() {
      if (!exp) return; exp = false; document.documentElement.classList.remove('sy-exp');
      const im = cdImg(); if (im && cdWas !== null) im.src = cdWas; cdWas = null;
      const box = document.getElementById('syExp'); if (box) box.remove();   // removing the frame stops the room and its music
      if (on) build();
      if (on && SD.visit && SD.visit.enter && SD.visit.id === 'slay') location.hash = '#/experiences';   // came in from the catalogue
    }
    function post(e) {
      e.preventDefault();
      const inp = document.getElementById('syMsg'); if (!inp) return;
      const t = inp.value.replace(/\s+/g, ' ').trim().slice(0, 90); if (!t) return;
      mine.unshift({ t, at: Date.now() }); save(); inp.value = ''; build();
      if (window.SD && SD.toast) SD.toast('On the wall');
    }
    return {
      start() {
        if (on) return; on = true; load(); build(); addEventListener('resize', onResize);
        const en = document.getElementById('syEnter'); if (en) en.addEventListener('click', enter); en.addEventListener('pointerenter', warm);
        const zl = document.querySelector('#mkt .sy-l'); if (zl) zl.addEventListener('pointermove', warm, { once: true });
        setTimeout(() => { if (on) warm(); }, 4000);
        const lv = document.getElementById('syLeave'); if (lv) lv.addEventListener('click', leave);
        addEventListener('hashchange', leave); addEventListener('message', onRoomMsg); document.addEventListener('click', cdClick, true);
        const f = document.getElementById('syForm'); if (f) f.addEventListener('submit', post);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (on) build(); });
        // the album and its date are her real latest album, from Deezer (the markup carries a fallback)
        SD.dz('artist/50452132/albums?limit=50').then(al => {
          const list = ((al && al.data) || []).filter(x => x.record_type === 'album').sort((x, y) => (y.release_date || '').localeCompare(x.release_date || ''));
          const a = list[0], ti = document.getElementById('syAlbum'), da = document.getElementById('syDate'); if (!a || !ti || !da) return;
          const d = (a.release_date || '').split('-'); ti.textContent = a.title; cover = a.cover_xl || a.cover_big || ''; paintCd(); if (d.length === 3) da.textContent = d[1] + '.' + d[2] + '.' + d[0].slice(2);
          if (on) build();
        }).catch(() => {});
      },
      stop() { leave(); on = false; removeEventListener('resize', onResize); removeEventListener('hashchange', leave); removeEventListener('message', onRoomMsg); document.removeEventListener('click', cdClick, true); clearTimeout(timer); },
    };
  })();

  /* ── Sickboyrari: two dead monitors and the way into the night count (exp/rari) ── */
  const RARI = (() => {
    let on = false, exp = false, tick = 0;
    function enter() {
      if (exp) return; exp = true; scrollTo(0, 0); document.documentElement.classList.add('rr-exp');
      const box = document.createElement('div'); box.id = 'rrExp'; box.className = 'rr-exp-box';
      box.innerHTML = '<iframe title="Sickboyrari: night count" src="exp/rari/index.html?embed=1" allow="autoplay"></iframe>';
      document.body.appendChild(box); requestAnimationFrame(() => box.classList.add('in'));
      const f = box.firstChild; f.addEventListener('load', () => { try { f.contentWindow.focus(); } catch (e) {} });
    }
    function leave() { if (!exp) return; exp = false; document.documentElement.classList.remove('rr-exp'); const box = document.getElementById('rrExp'); if (box) box.remove();
      if (on && SD.visit && SD.visit.enter && SD.visit.id === 'rari') location.hash = '#/experiences'; }
    const onMsg = e => { if (e.origin === location.origin && e.data && e.data.type === 'rari-exit') leave(); };
    return {
      start() {
        if (on) return; on = true;
        // the two side monitors are the experience itself in feed-only mode (no controls, the view changes by itself), started a moment after the page
        tick = setTimeout(() => document.querySelectorAll('#mkt .rr-feed').forEach(f => { if (!f.src) f.src = f.dataset.src; }), 600);
        const en = document.getElementById('rrEnter'); if (en) en.addEventListener('click', enter);
        addEventListener('hashchange', leave); addEventListener('message', onMsg);
        // his real latest release, from Deezer; nothing is shown until it answers (no made-up title)
        SD.dz('search/artist?limit=5&q=' + encodeURIComponent('sickboyrari')).then(r => {
          const a = ((r && r.data) || []).find(x => /sickboyrari/i.test(x.name)); if (!a) return;
          return SD.dz('artist/' + a.id + '/albums?limit=50').then(al => {
            const list = ((al && al.data) || []).sort((x, y) => (y.release_date || '').localeCompare(x.release_date || ''));
            const b = list.find(x => x.record_type === 'album') || list[0], ti = document.getElementById('rrAlbum'), da = document.getElementById('rrDate'); if (!b || !ti || !da) return;
            ti.textContent = b.title; const d = (b.release_date || '').split('-'); if (d.length === 3) da.textContent = d[1] + '.' + d[2] + '.' + d[0].slice(2);
          });
        }).catch(() => {});
      },
      stop() { leave(); on = false; clearTimeout(tick); removeEventListener('hashchange', leave); removeEventListener('message', onMsg); },
    };
  })();

  /* ── mount ─────────────────────────────────────────────────────────────── */
  const host = document.createElement('div');
  host.id = 'mkt';
  document.body.insertBefore(host, document.body.firstChild);

  function apply(id) {
    const t = THEMES.find(x => x.id === id) ? id : '';
    if (document.documentElement.dataset.theme === t && (t === '' || host.firstChild)) return;   // already showing it
    document.documentElement.dataset.theme = t;   // on <html>, so the page background itself can change
    host.innerHTML = t && ART[t] ? ART[t]() : '';
    host.className = t ? 'mk-on' : '';
    if (t === 'top') { layoutWings(); drawWings(); idleWings(); }
    WATER[t === 'marias' ? 'start' : 'stop']();
    NINA[t === 'nina' ? 'start' : 'stop']();
    AERO[t === 'aero' ? 'start' : 'stop']();
    BURIAL[t === 'burial' ? 'start' : 'stop']();
    SLAY.stop();
    RARI.stop();
    if (t === 'rari') requestAnimationFrame(() => { RARI.start(); host.classList.add('mk-in'); if (typeof kick === 'function') kick(); });
    if (t === 'slay') {
      requestAnimationFrame(() => { SLAY.start(); host.classList.add('mk-in'); if (typeof kick === 'function') kick(); });
    }
    if (t === 'burial') requestAnimationFrame(() => { host.classList.add('mk-in'); if (typeof kick === 'function') kick(); });
    if (t === 'aero') requestAnimationFrame(() => { host.classList.add('mk-in'); if (typeof kick === 'function') kick(); });
    if (t === 'nina') requestAnimationFrame(() => { host.classList.add('mk-in'); if (typeof kick === 'function') kick(); });
    if (t === 'marias') {
      requestAnimationFrame(() => { host.classList.add('mk-in'); if (typeof kick === 'function') kick(); });
      SD.dz('search/artist?limit=1&q=' + encodeURIComponent('the marias')).then(r => {
        const a = r && r.data && r.data[0], img = document.getElementById('mrPhoto');
        if (a && img) { img.src = a.picture_xl || a.picture_big; img.onload = () => img.classList.add('ok'); }
      });
    }
    document.querySelectorAll('.mkb-opt').forEach(o => o.classList.toggle('on', o.dataset.theme === saved));
    if (t === 'top') {
      requestAnimationFrame(() => { host.classList.add('mk-in'); if (typeof kick === 'function') kick(); });
      SD.dz('search/artist?limit=1&q=' + encodeURIComponent('twenty one pilots')).then(r => {
        const a = r && r.data && r.data[0], img = document.getElementById('mkPhoto');
        if (a && img) { img.src = a.picture_xl || a.picture_big; img.onload = () => img.classList.add('ok'); }
        if (!a) return;
        // the real discography as tilted paper prints, newest first
        SD.dz('artist/' + a.id + '/albums?limit=40').then(al => {
          const box = document.querySelector('.mk-prints'); if (!box) return;
          const seen = new Set();
          const list = ((al && al.data) || []).filter(x => x.record_type === 'album' && !seen.has(x.title.toLowerCase()) && seen.add(x.title.toLowerCase()))
            .sort((x, y) => (y.release_date || '').localeCompare(x.release_date || '')).slice(0, 4);
          box.innerHTML = list.map((x, i) => `<figure class="mk-print" style="--t:${[-5, 4, -2, 6][i]}deg;--dl:${(0.5 + i * 0.12).toFixed(2)}s;clip-path:${torn('print' + i, 1.6)}"><img src="${esc(x.cover_big || x.cover_medium)}" alt=""><figcaption>${esc(x.title)} · ${esc((x.release_date || '').slice(0, 4))}</figcaption></figure>`).join('');
        });
      });
    }
  }

  /* ── the Marketing button, top-left of the top bar ─────────────────────── */
  const tb = document.querySelector('.tb');
  const wrap = document.createElement('div');
  wrap.className = 'mkb';
  wrap.innerHTML = `
    <button type="button" class="mkb-btn" aria-haspopup="true" aria-expanded="false">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/></svg>
      <span>Marketing</span>
    </button>
    <div class="mkb-menu" hidden>
      <div class="mkb-h">Page theme</div>
      ${THEMES.map(t => `<button type="button" class="mkb-opt" data-theme="${t.id}">
        <span class="mkb-sw">${(t.sw || ['#e8a83c', '#e8e2d6', '#111116']).map(c => `<i style="background:${c}"></i>`).join('')}</span>
        <span class="mkb-t"><b>${esc(t.name)}</b><span>${esc(t.sub)}</span></span></button>`).join('')}
    </div>`;
  tb.insertBefore(wrap, tb.firstChild);
  const btn = wrap.querySelector('.mkb-btn'), menu = wrap.querySelector('.mkb-menu');
  const open = v => { menu.hidden = !v; btn.setAttribute('aria-expanded', v); };
  btn.addEventListener('click', e => { e.stopPropagation(); open(menu.hidden); });
  /* HOME ONLY (Eric 12-07: "all this promo stuff is only on the homepage — open a review or any other
     page and it goes away"). The chosen theme is remembered (sdweb:theme) but only SHOWN on #/;
     everywhere else the page is the plain site. Picking one from another page takes you home to see it. */
  const isHome = () => (document.body.dataset.page || 'home') === 'home';
  // keep the side art above the footer: lift #mkt by how much of the footer is on screen
  function lift() { const ft = document.querySelector('.ft'); const v = ft ? Math.max(0, innerHeight - ft.getBoundingClientRect().top) : 0; host.style.setProperty('--ftlift', v.toFixed(1) + 'px'); }
  addEventListener('scroll', lift, { passive: true }); addEventListener('resize', lift); addEventListener('hashchange', () => setTimeout(lift, 50));
  // SD.visit (12-22): trying one out from #/experiences — shown for that visit only, `saved` stays as it was
  let entered = null, told = null;
  function goIn(v, n) {   // the theme's own Enter button, once the theme has mounted
    if (SD.visit !== v || entered === v) return;
    const b = document.getElementById(v.id === 'slay' ? 'syEnter' : 'rrEnter');
    if (b && document.querySelector('#view .dk-host')) b.click();
    if (document.getElementById('syExp') || document.getElementById('rrExp')) { entered = v; return; }
    if (n < 40) setTimeout(() => goIn(v, n + 1), 80);
  }
  function sync() { const v = SD.visit; apply(isHome() ? (v ? v.id : saved) : ''); if (v && v.enter) requestAnimationFrame(() => goIn(v, 0));
    if (v && !v.enter && told !== v && innerWidth <= 1660) { told = v; SD.toast('Make the window wider to see the full takeover'); }   // the side art needs the room (desk.css)
    document.querySelectorAll('.mkb-opt').forEach(o => o.classList.toggle('on', o.dataset.theme === saved)); }
  addEventListener('hashchange', () => setTimeout(sync, 0));   // after the router has set body[data-page]
  menu.addEventListener('click', e => {
    const o = e.target.closest('.mkb-opt'); if (!o) return;
    saved = o.dataset.theme; try { localStorage.setItem('sdweb:theme', saved); } catch (er) {}
    open(false);
    if (SD.visit || (!isHome() && saved)) location.hash = '#/'; else sync();
  });
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  host.addEventListener('click', e => { if (e.target.closest('[data-mk="presave-bu"]')) SD.toast('Mockup — there is no Sodium EP'); });
  host.addEventListener('click', e => { if (e.target.closest('[data-mk="presave-sl"]')) SD.toast('Mockup — this is not a real release'); });
  host.addEventListener('click', e => { if (e.target.closest('[data-mk="presave-ae"]')) SD.toast('Mockup — there is no Night Train to Boston album'); });
  host.addEventListener('click', e => { if (e.target.closest('[data-mk="presave-nj"]')) SD.toast('Mockup — there is no HEARTWARE album'); });
  host.addEventListener('click', e => { if (e.target.closest('[data-mk="presave-mr"]')) SD.toast('Mockup — there is no agua lenta album'); });
  host.addEventListener('click', e => { if (e.target.closest('[data-mk="presave"]')) SD.toast('Mockup — there is no Paper Wings album'); });

  /* ── MOTION (Eric 12-07: "when you scroll it dynamically changes and
     animates … and an effect with your cursor, very lightweight but cool").
     No library: scroll writes three CSS vars on #mkt each frame —
       --sp  scroll progress 0..1 (wings open wider, type and photo drift),
       --sy  scroll px (parallax),
       --sv  scroll velocity, eased (things lean into a fast scroll, settle after)
     — and the cursor sheds little paper flakes (bone / crimson triangles) on a
     canvas that flutter down and fade. Nothing runs while nothing moves, max 60
     flakes, off with reduced motion and when no theme is on. */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.scrollingElement || document.documentElement;
  let vel = 0, lastY = root.scrollTop, raf = 0, shownP = 0;
  shownPGet = () => shownP;
  const cv = document.createElement('canvas');
  cv.className = 'mk-flakes';
  document.body.appendChild(cv);
  const cx = cv.getContext('2d');
  let flakes = [], lastM = null, dpr = 1;
  function size() { dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
  size(); addEventListener('resize', size);
  const themed = () => !!document.documentElement.dataset.theme && !reduce;
  const paperTheme = () => document.documentElement.dataset.theme === 'top' && !reduce;   // cursor flakes: Twenty One Pilots only

  function frame() {
    raf = 0;
    if (!themed()) { cx.clearRect(0, 0, cv.width, cv.height); flakes = []; return; }
    // scroll → vars
    const y = root.scrollTop, max = Math.max(1, root.scrollHeight - innerHeight);
    vel += ((y - lastY) - vel) * 0.18; lastY = y;
    host.style.setProperty('--sp', (y / max).toFixed(4));
    shownP += (y / max - shownP) * 0.12;                 // ease toward the real scroll
    WATER.weather(y / max);                              // The Marías: the weather follows the scroll
    NINA.scroll(y / max, Math.max(-1, Math.min(1, vel / 40)));
    AERO.scroll(y / max, Math.max(-1, Math.min(1, vel / 40)));
    BURIAL.scroll(y / max, Math.max(-1, Math.min(1, vel / 40)));   // Nina: the heart's spin, the terminal's typing
    drawWings(shownP);
    host.style.setProperty('--sy', y.toFixed(1));
    host.style.setProperty('--sv', Math.max(-1, Math.min(1, vel / 40)).toFixed(3));
    // flakes
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, innerWidth, innerHeight);
    const SW = Math.max(0, (innerWidth - mkcol()) / 2);
    cx.save(); cx.beginPath(); cx.rect(0, 0, SW, innerHeight); cx.rect(innerWidth - SW, 0, SW, innerHeight); cx.clip();   // flakes stay in the side zones
    flakes = flakes.filter(f => f.life > 0);
    flakes.forEach(f => {
      if (f.spark) {   // Aerosmith: amber sparks that fall and fade
        f.vy += 0.09; f.x += f.vx; f.y += f.vy; f.life -= 2.2; f.t++;
        cx.globalAlpha = Math.max(0, Math.min(1, f.life / 40)); cx.fillStyle = f.t % 6 < 3 ? '#ffd98a' : '#e2a634';
        cx.fillRect(f.x, f.y, 2, 2); cx.globalAlpha = 1;
        return;
      }
      if (f.pix) {   // Nina: square pixels that drift up and blink out
        f.x += f.vx * 0.5; f.y += -0.35 - f.t * 0.002; f.t++; f.life -= 1.6;
        cx.globalAlpha = Math.min(1, f.life / 30) * (f.t % 8 < 6 ? 1 : 0.35); cx.fillStyle = f.c;
        const q = Math.round(f.s * 0.8); cx.fillRect(Math.round(f.x), Math.round(f.y), q, q); cx.globalAlpha = 1;
        return;
      }
      f.vy += 0.035; f.vx *= 0.985; f.vy *= 0.985;
      f.x += f.vx + Math.sin(f.t * 0.09) * 0.6; f.y += f.vy - vel * 0.04; f.t++; f.rot += f.vr; f.life -= 1;
      const a = Math.min(1, f.life / 40);
      cx.save(); cx.translate(f.x, f.y); cx.rotate(f.rot); cx.scale(1, Math.cos(f.t * 0.12));   // the flip of falling paper
      cx.globalAlpha = a * 0.9; cx.fillStyle = f.red ? '#d7263d' : '#efe6d4';
      cx.beginPath(); cx.moveTo(0, -f.s); cx.lineTo(f.s * 0.9, f.s * 0.7); cx.lineTo(-f.s * 0.9, f.s * 0.7); cx.closePath(); cx.fill();
      cx.restore();
    });
    cx.restore();
    if (flakes.length || Math.abs(vel) > 0.05 || Math.abs(y / max - shownP) > 0.0005) raf = requestAnimationFrame(frame);
    else host.style.setProperty('--sv', '0');
  }
  const kick = () => { if (!raf && themed()) raf = requestAnimationFrame(frame); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch') { WATER.cursor(e); NINA.move(e); BURIAL.move(e); }
    const pixTheme = (document.documentElement.dataset.theme === 'nina' || document.documentElement.dataset.theme === 'aero') && !reduce;   // Nina: a pixel-glitter trail · Aerosmith: amber sparks
    if ((!paperTheme() && !pixTheme) || e.pointerType === 'touch') return;
    if (lastM) {
      const d = Math.hypot(e.clientX - lastM.x, e.clientY - lastM.y);
      const side = Math.max(0, (innerWidth - mkcol()) / 2);
      const onSide = e.clientX < side || e.clientX > innerWidth - side;   // never over the reviews (Eric 12-07)
      if (d > 14 && onSide && flakes.length < 60) {                          // one flake per ~14px of travel
        const r = Math.random;
        flakes.push({ x: e.clientX, y: e.clientY, vx: (e.clientX - lastM.x) * 0.06 + (r() - .5) * 1.2, vy: (e.clientY - lastM.y) * 0.06 - 0.6 - r(),
          s: 3 + r() * 4, rot: r() * 6.3, vr: (r() - .5) * 0.12, t: r() * 50, life: 70 + r() * 50, red: r() < 0.35, pix: pixTheme && document.documentElement.dataset.theme === 'nina', spark: document.documentElement.dataset.theme === 'aero', c: ['#6ef6ff', '#ff3df2', '#ffffff', '#2434ff'][Math.floor(r() * 4)] });
        lastM = { x: e.clientX, y: e.clientY };
        kick();
      }
    } else lastM = { x: e.clientX, y: e.clientY };
  }, { passive: true });

  try { saved = localStorage.getItem('sdweb:theme') || ''; } catch (e) {}
  sync();
  setTimeout(lift, 50);
})();
