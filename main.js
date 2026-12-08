/* ============================================================
   Spindeck marketing proto
   CD dot-ring field + view routing + fake login
   ============================================================ */

/* ---------- 0. SD_DOTS — rounded-square dot-matrix asset generator ----------
   THE brand pixel: a grid of rounded squares (same geometry as the parked §1
   ring — dot = 56% of the cell, corner radius = 14% of the dot — and the same
   family as the live-pill dot-face / dither speckle). Turn a text pattern into
   an SVG of those dots:

     SD_DOTS.svg([
       '.x.',
       'xxx',      // 'x' (or '#') = dot · '.' / ' ' = empty
       '.x.',
     ], { cls:'my-icon' })

   → '<svg viewBox="0 0 24 24" class="my-icon">…rects…</svg>'. Dots fill with
   currentColor by default, so CSS `color` tints the asset like any glyph.
   Design new patterns in dot-lab.html (standalone playground — live preview +
   copy-SVG), then paste the pattern here. Used by §2d-notes for the bento
   callout arrows. */
window.SD_DOTS = (function(){
  const DEF = {
    cell:       8,              // grid cell in viewBox units (display size is CSS's job)
    dotFrac:    0.56,           // dot size as a fraction of the cell   (ring cfg)
    cornerFrac: 0.14,           // corner radius as a fraction of the dot (ring cfg)
    spacing:    1,              // pitch multiplier — >1 adds air between dots (dot size unchanged)
    links:      null,           // [[x1,y1,x2,y2],…] — adjacent dots joined by a gooey bridge (see below)
    color:      'currentColor',
    cls:        '',
  };

  const parse = pattern => pattern.map(row => [...row].map(ch => ch === 'x' || ch === '#'));

  // Surface-tension bridge between two dot centres: a quad strip whose sides bow
  // INWARD to a pinched waist (the metaball/goo neck), drawn under the dots in
  // the same fill so the union reads as two dots melting together. Which pairs
  // get one is the designer's call — pass them per-asset via opts.links
  // (orthogonal or diagonal neighbours; pick them visually in dot-lab.html).
  function bridge(x1, y1, x2, y2, pitch, d, color){
    const cx1 = (x1 + 0.5) * pitch, cy1 = (y1 + 0.5) * pitch;
    const cx2 = (x2 + 0.5) * pitch, cy2 = (y2 + 0.5) * pitch;
    const len = Math.hypot(cx2 - cx1, cy2 - cy1) || 1;
    const nx  = -(cy2 - cy1) / len, ny = (cx2 - cx1) / len;   // unit normal to the axis
    // hourglass tunables: w0 = half-width where the neck meets each dot; wc =
    // the cubic control half-width (waist lands ≈ (2·w0 + 6·wc)/8 ≈ 0.14·d) —
    // narrow attach + deep pinch reads liquid rather than chunky
    const w0  = d * 0.36;
    const wc  = d * 0.07;
    const ax1 = cx1 + (cx2 - cx1) * 0.35, ay1 = cy1 + (cy2 - cy1) * 0.35;   // control anchors
    const ax2 = cx1 + (cx2 - cx1) * 0.65, ay2 = cy1 + (cy2 - cy1) * 0.65;   // along the axis
    const p   = (x, y) => x.toFixed(2) + ' ' + y.toFixed(2);
    return `<path d="M${p(cx1 + nx*w0, cy1 + ny*w0)}`
         + ` C${p(ax1 + nx*wc, ay1 + ny*wc)} ${p(ax2 + nx*wc, ay2 + ny*wc)} ${p(cx2 + nx*w0, cy2 + ny*w0)}`
         + ` L${p(cx2 - nx*w0, cy2 - ny*w0)}`
         + ` C${p(ax2 - nx*wc, ay2 - ny*wc)} ${p(ax1 - nx*wc, ay1 - ny*wc)} ${p(cx1 - nx*w0, cy1 - ny*w0)} Z"`
         + ` fill="${color}"/>`;
  }

  function svg(pattern, opts = {}){
    const o     = { ...DEF, ...opts };
    const grid  = parse(pattern);
    const rows  = grid.length;
    const cols  = Math.max(...grid.map(r => r.length));
    const pitch = o.cell * o.spacing;
    const d     = o.cell * o.dotFrac;
    const rx    = +(d * o.cornerFrac).toFixed(2);
    const off   = (pitch - d) / 2;

    let body = '';
    (o.links || []).forEach(([x1, y1, x2, y2]) => body += bridge(x1, y1, x2, y2, pitch, d, o.color));
    grid.forEach((row, gy) => row.forEach((on, gx) => {
      if(!on) return;
      body += `<rect x="${(gx * pitch + off).toFixed(2)}" y="${(gy * pitch + off).toFixed(2)}"`
            + ` width="${d.toFixed(2)}" height="${d.toFixed(2)}" rx="${rx}" fill="${o.color}"/>`;
    }));

    return `<svg${o.cls ? ` class="${o.cls}"` : ''} viewBox="0 0 ${cols * pitch} ${rows * pitch}"`
         + ` xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  }

  return { svg, DEF };
})();

/* ---------- 1. CD ring of rounded-square dots ---------- */
(function ring(){
  const RING_ENABLED = false;   // parked — reused elsewhere later, keeps the CD-ring code
  const host   = document.getElementById('field');
  if(!RING_ENABLED || !host){ if(host) host.style.display = 'none'; return; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = innerWidth, H = innerHeight;

  const cfg = {
    rings:        13,     // radial grid resolution (cells from center to rim)
    outerFactor:  0.30,   // outer radius = 0.30 · viewport height  → 60% diameter
    innerFactor:  0.115,  // center hole (CD spindle)
    centerYFactor:0.5,    // vertical center of the disc
    dotFrac:      0.56,   // dot size as a fraction of the grid cell
    dotShrink:    2,      // px shaved off every dot for a bit more air
    cornerFrac:   0.14,   // border-radius as a fraction of dot size (rounded square)
    innerRing:    true,   // a single concentric ring of dots inside the hole
    innerRingFactor: 0.065, // its radius = 0.065 · viewport height
    spin:  reduce ? 0 : 0.0011,   // radians / frame — slow CD rotation
    spring: 0.06,         // pull back toward home slot
    damp:   0.80,         // velocity damping
    repelR: 150,          // cursor influence radius
    repelForce: 5.0,
  };

  let cx, cy, outerR, innerR, S, dotSize;
  const dots = [];

  function buildSlots(){
    cx = W / 2;
    cy = H * cfg.centerYFactor;
    outerR = H * cfg.outerFactor;
    innerR = H * cfg.innerFactor;
    S = outerR / cfg.rings;
    dotSize = Math.max(6, S * cfg.dotFrac - cfg.dotShrink);

    // 1st pass — every grid cell inside the CD annulus
    const R = cfg.rings;
    const key = (x, y) => x + '_' + y;
    const inSet = new Set();
    const coords = [];
    for(let gy = -R; gy <= R; gy++){
      for(let gx = -R; gx <= R; gx++){
        const px = gx * S, py = gy * S;
        const d = Math.hypot(px, py);
        if(d <= outerR && d >= innerR){
          inSet.add(key(gx, gy));
          coords.push({ gx, gy, px, py, d });
        }
      }
    }

    // 2nd pass — drop lone/spiky dots (fewer than 2 orthogonal neighbours)
    // so the rim smooths into a round edge instead of poking out
    const slots = [];
    for(const c of coords){
      let n = 0;
      if(inSet.has(key(c.gx + 1, c.gy))) n++;
      if(inSet.has(key(c.gx - 1, c.gy))) n++;
      if(inSet.has(key(c.gx, c.gy + 1))) n++;
      if(inSet.has(key(c.gx, c.gy - 1))) n++;
      if(n >= 2) slots.push({ baseR: c.d, baseA: Math.atan2(c.py, c.px) });
    }

    // inner accent ring — one dot-thick circle inside the CD hole
    if(cfg.innerRing){
      const rr = H * cfg.innerRingFactor;
      const N  = Math.max(6, Math.round((2 * Math.PI * rr) / S));
      for(let i = 0; i < N; i++){
        slots.push({ baseR: rr, baseA: (i / N) * Math.PI * 2 });
      }
    }
    return slots;
  }

  function build(){
    const slots = buildSlots();
    host.innerHTML = '';
    dots.length = 0;
    for(const s of slots){
      const el = document.createElement('div');
      el.className = 'mb';
      el.style.width = el.style.height = dotSize + 'px';
      el.style.borderRadius = (dotSize * cfg.cornerFrac) + 'px';
      host.appendChild(el);
      dots.push({
        el, baseR: s.baseR, baseA: s.baseA,
        // start scattered so the dots assemble into the ring on load
        x: Math.random() * W, y: Math.random() * H,
        vx: 0, vy: 0
      });
    }
  }

  const place = (el, x, y) =>
    el.style.transform = `translate(${x - dotSize/2}px, ${y - dotSize/2}px)`;

  const cur = { x: -9999, y: -9999, on: false };
  addEventListener('pointermove', e => { cur.x = e.clientX; cur.y = e.clientY; cur.on = true; }, { passive:true });
  addEventListener('pointerleave', () => cur.on = false);

  let spin = 0;

  function frame(){
    spin += cfg.spin;
    for(const d of dots){
      const a  = d.baseA + spin;                 // rigid rotation = spinning CD
      const hx = cx + Math.cos(a) * d.baseR;
      const hy = cy + Math.sin(a) * d.baseR;

      d.vx += (hx - d.x) * cfg.spring;
      d.vy += (hy - d.y) * cfg.spring;

      if(cur.on){                                // cursor pushes dots aside, spring reforms
        const dx = d.x - cur.x, dy = d.y - cur.y, dist = Math.hypot(dx, dy);
        if(dist < cfg.repelR && dist > 0.01){
          const f = (1 - dist / cfg.repelR) * cfg.repelForce;
          d.vx += (dx / dist) * f;
          d.vy += (dy / dist) * f;
        }
      }

      d.vx *= cfg.damp; d.vy *= cfg.damp;
      d.x  += d.vx;     d.y  += d.vy;
      place(d.el, d.x, d.y);
    }
    requestAnimationFrame(frame);
  }

  function settle(){                             // snap to home (reduced motion)
    for(const d of dots){
      d.x = cx + Math.cos(d.baseA) * d.baseR;
      d.y = cy + Math.sin(d.baseA) * d.baseR;
      place(d.el, d.x, d.y);
    }
  }

  build();
  if(reduce) settle();
  else requestAnimationFrame(frame);

  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      W = innerWidth; H = innerHeight;
      build();
      if(reduce) settle();
    }, 200);
  });
})();

/* ---------- 1b. belt-drive machine (anime.js + synced spin) ---------- */
(function machine(){
  const svg       = document.querySelector('.hero-logo .logo-outline');
  if(!svg) return;
  if(svg.classList.contains('logo-outline--ghost')) return;   // replaced by the particle logo (§1d)
  const draws     = svg.querySelectorAll('.draw');
  const belt      = svg.querySelector('#belt');
  const beltGlow  = svg.querySelector('#belt-glow');
  const motorFill = svg.querySelector('.motor-fill');
  const motorSpin = svg.querySelector('.motor-spin');
  const canvas    = document.querySelector('.hero-logo .dither');

  const DISC  = { cx: 480.684, cy: 479.792, r: 410 };
  const MOTOR = { cx: 969.17,  cy: 833.22,  r: 79.7 };

  // belt geometry → traveling glow segment
  const beltLen = belt.getTotalLength();
  const glowSeg = beltLen * 0.18;
  beltGlow.style.strokeDasharray  = glowSeg + ' ' + (beltLen - glowSeg);
  beltGlow.style.strokeDashoffset = '0';

  // one belt speed drives it all (surface speed v = ω·r): motor is smaller, so it spins faster
  const revSec  = 10;                   // CD: one turn every 10s
  const wCD     = 2 * Math.PI / revSec; // rad/s
  const beltV   = wCD * DISC.r;         // belt linear speed
  const wMotor  = beltV / MOTOR.r;      // motor angular speed (in sync via the belt)

  let runStart = 0;
  function run(now){
    const t   = (now - runStart) / 1000;
    const aCD = t * wCD * 180 / Math.PI;
    const aM  = t * wMotor * 180 / Math.PI;
    if(canvas)    canvas.style.transform = 'rotate(' + aCD + 'deg)';          // CD spins (dither texture)
    if(motorSpin) motorSpin.setAttribute('transform', 'rotate(' + aM + ' ' + MOTOR.cx + ' ' + MOTOR.cy + ')');
    if(beltGlow)  beltGlow.style.strokeDashoffset = String((t * beltV) % beltLen);  // glow rides the belt (seamless loop)
    requestAnimationFrame(run);
  }
  function start(){
    beltGlow.style.opacity = '1';
    runStart = performance.now();
    requestAnimationFrame(run);
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce || typeof anime === 'undefined'){
    draws.forEach(p => { p.style.strokeDasharray = 'none'; p.style.strokeDashoffset = '0'; });
    if(motorFill) motorFill.style.transform = 'scale(1)';
    if(motorSpin) motorSpin.style.opacity = '1';
    return;   // fully assembled, no motion
  }

  // intro: draw the outline on → fill the motor in → then run the machine
  const tl = anime.timeline({ easing: 'easeInOutSine' });
  tl.add({
    targets: draws,
    strokeDashoffset: [anime.setDashoffset, 0],
    duration: 1500,
    delay: (el, i) => 600 + i * 380,   // record, then motor ring, then belt last
  });
  tl.add({ targets: motorFill, scale: [0, 1], duration: 620, easing: 'easeOutBack' }, '-=350');
  tl.add({ targets: motorSpin, opacity: [0, 1], duration: 400 }, '-=380');
  tl.finished.then(start);
})();

/* ---------- 1c. dither shader inside the CD (raw WebGL) ---------- */
(function dither(){
  const wrap   = document.querySelector('.hero-logo');
  const canvas = document.querySelector('.hero-logo .dither');
  const hole   = document.querySelector('.hero-logo .disc-hole');
  const svg    = document.querySelector('.hero-logo .logo-outline');
  if(!wrap || !canvas || !svg) return;

  const gl = canvas.getContext('webgl', { alpha:true, premultipliedAlpha:false, antialias:false });
  if(!gl){ canvas.style.display = 'none'; return; }

  // record disc + hole, in the SVG's viewBox units
  const VB   = { w: 1100, h: 965 };
  const DISC = { cx: 480.684, cy: 479.792, r: 410, hole: 52 };

  // tweakables
  const cfg = {
    dot:  [0.914, 0.886, 0.839],  // warm-white speckle (matches --ink); try gold [0.91,0.66,0.24]
    scale: 5.0,     // noise zoom — higher = finer waves
    cov:   0.98,    // coverage / density of lit dots
    alpha: 0.85,    // opacity of the dots
    speed: 0.35,    // flow speed
  };

  const VS = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
  const FS = [
    'precision highp float;',
    'uniform vec2 u_res; uniform float u_time;',
    'uniform vec3 u_dot; uniform float u_scale; uniform float u_cov; uniform float u_alpha; uniform float u_reveal;',
    'float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }',
    'float noise(vec2 p){ vec2 i=floor(p),f=fract(p);',
    '  float a=hash(i),b=hash(i+vec2(1.,0.)),c=hash(i+vec2(0.,1.)),d=hash(i+vec2(1.,1.));',
    '  vec2 u=f*f*(3.-2.*f); return mix(mix(a,b,u.x),mix(c,d,u.x),u.y); }',
    'float fbm(vec2 p){ float s=0.,a=0.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.02+vec2(1.7,9.2); a*=0.5; } return s; }',
    'float bayer2(vec2 a){ a=floor(a); return fract(a.x*0.5 + a.y*a.y*0.75); }',
    'void main(){',
    '  vec2 frag = gl_FragCoord.xy;',
    '  vec2 p = (frag/u_res.y)*u_scale;',
    '  float t = u_time*0.35;',
    '  float w = fbm(p + vec2(t*0.8, t*0.5));',              // domain warp → fluid waves
    '  float n = fbm(p + 1.5*w + vec2(-t*0.6, t*0.9));',
    '  float b8 = (bayer2(0.25*frag)*0.25 + bayer2(0.5*frag))*0.25 + bayer2(frag);', // 8x8 ordered dither
    '  float dith = b8 / 1.3125;',
    '  float v = step(dith, n*u_cov);',
    '  vec2 cell = floor(frag/3.0);',                          // chunky particle cells
    '  float birth = hash(cell + 11.7);',                      // each pops in at its own time
    '  float appear = smoothstep(birth, birth+0.14, u_reveal);',
    '  gl_FragColor = vec4(u_dot, v*u_alpha*appear);',
    '}'
  ].join('\n');

  function sh(type, src){
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog); gl.useProgram(prog);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const aLoc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(aLoc);
  gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);

  const U = n => gl.getUniformLocation(prog, n);
  const uRes = U('u_res'), uTime = U('u_time'), uDot = U('u_dot'),
        uScale = U('u_scale'), uCov = U('u_cov'), uAlpha = U('u_alpha'), uReveal = U('u_reveal');

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  function layout(){
    const s = svg.getBoundingClientRect();
    const wr = wrap.getBoundingClientRect();
    const scale = s.width / VB.w;
    const cx = s.left + DISC.cx * scale;
    const cy = s.top  + DISC.cy * scale;
    const r  = DISC.r * scale;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.style.left   = (cx - r - wr.left) + 'px';
    canvas.style.top    = (cy - r - wr.top)  + 'px';
    canvas.style.width  = canvas.style.height = (r * 2) + 'px';
    canvas.width  = Math.max(1, Math.round(r * 2 * dpr));
    canvas.height = Math.max(1, Math.round(r * 2 * dpr));

    if(hole){
      const hr = DISC.hole * scale;
      hole.style.left = (cx - hr - wr.left) + 'px';
      hole.style.top  = (cy - hr - wr.top)  + 'px';
      hole.style.width = hole.style.height = (hr * 2) + 'px';
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  const REVEAL_DELAY = 150, REVEAL_DUR = 1700;   // particle materialize-in window
  const easeOutCubic = x => 1 - Math.pow(1 - x, 3);

  function frame(now){
    const el = (now - t0) / 1000;
    let rev = reduce ? 1 : (now - t0 - REVEAL_DELAY) / REVEAL_DUR;
    rev = easeOutCubic(Math.max(0, Math.min(1, rev)));

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, reduce ? 0 : el * cfg.speed);
    gl.uniform3fv(uDot, cfg.dot);
    gl.uniform1f(uScale, cfg.scale);
    gl.uniform1f(uCov, cfg.cov);
    gl.uniform1f(uAlpha, cfg.alpha);
    gl.uniform1f(uReveal, rev);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // keep animating while flowing, or until the materialize-in finishes
    if(!reduce || rev < 1) requestAnimationFrame(frame);
  }

  layout();
  requestAnimationFrame(frame);

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { layout(); if(reduce) requestAnimationFrame(frame); }, 150); });
  addEventListener('load', () => { layout(); if(reduce) requestAnimationFrame(frame); });
})();

/* ---------- 1d. particle logo (gooey dots assemble into the belt-drive logo) ----------
   Replaces the SVG machine on home. Dot HOME positions are the logo geometry:
   the belt path is sampled (from the ghost SVG), the CD disc + spindle + motor
   pulley are generated as rings, with 3 motor bolt-holes. Same metaball look as
   the parked §1 ring: gooey #goo merge, scatter-in assemble, cursor repel + spring.
   Belt-drive motion: one belt speed drives everything (v = ω·r) — a glow rides the
   belt slowly while a bright arc spins each wheel, the small motor faster than the
   CD. Tunables in `cfg`: dotFactor (bead size), beltPeriod (belt speed), ringWin. */
(function logoParticles(){
  // Retired: the belt-drive VISUALIZER (§4) is now the resting home logo, idle when
  // no audio and reactive on CD-tap — it serves the same purpose as this particle
  // machine. Flip PARTICLE_LOGO_ENABLED back to true to restore the gooey-dot logo.
  const PARTICLE_LOGO_ENABLED = false;
  const host = document.getElementById('logoField');
  const svg  = document.querySelector('.hero-logo .logo-outline');
  const belt = svg && svg.querySelector('#belt');
  if(!PARTICLE_LOGO_ENABLED){ if(host) host.style.display = 'none'; return; }
  if(!host || !svg || !belt) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // logo geometry, in the SVG's 1100×965 viewBox units (matches the machine module)
  const VBW = 1100, VBH = 965;
  const DISC  = { cx: 480.684, cy: 479.792, r: 410, hole: 52 };
  const MOTOR = { cx: 969.17,  cy: 833.22,  r: 79.7 };
  const BOLTS = [[969.17,877.22],[931.06,811.22],[1007.28,811.22]];

  const cfg = {
    fit:      0.9,    // fraction of the host the logo fills
    spacePx:  16,     // target gap between dots along a contour
    dotFactor:0.6,    // dot size relative to spacing — smaller beads
    spring:   0.055,
    damp:     0.80,
    repelR:   150,
    repelForce: 5.2,
    wobble:   0.10,   // idle bob, as a fraction of spacing
    beltPeriod: 17,   // seconds for the glow to travel the whole belt (drives wheel speed too)
    beltWin:  0.11,   // lit window on the belt, as a fraction of its length
    ringWin:  0.75,   // lit arc on the CD / motor rings (radians)
    cdBoost:  1.9,    // CD spins faster than the pure belt ratio would give
    litScale: 0.7,    // extra size at a glow peak
  };

  let scale = 1, ox = 0, oy = 0, dotSize = 8, beltLen = 1;
  let dots = [];              // {el,kind,ang,bi,bn,sz,hx,hy,x,y,vx,vy,ph}
  const rnd = () => Math.random();

  // one belt drives all three: linear belt speed → each wheel's angular speed
  // (ω = v / r), so the small motor visibly spins faster than the CD.
  function ringPts(cx, cy, r, kind, out, minN){
    const circ = 2 * Math.PI * r * scale;
    const n = Math.max(minN || 12, Math.round(circ / cfg.spacePx));
    for(let k = 0; k < n; k++){
      const a = (k / n) * Math.PI * 2;
      out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, kind, ang: a });
    }
  }

  function buildHomes(){
    // fit the viewBox into the host, centered — leaving room up top for the fixed nav
    const hRect = host.getBoundingClientRect();
    const navClear = Math.min(hRect.height * 0.12, 84);
    const availH = hRect.height - navClear;
    scale = Math.min(hRect.width / VBW, availH / VBH) * cfg.fit;
    ox = (hRect.width - VBW * scale) / 2;
    oy = navClear + (availH - VBH * scale) / 2;
    dotSize = Math.max(4, cfg.spacePx * cfg.dotFactor);

    const homes = [];   // non-belt shapes (rings carry a base angle for the spin bulge)
    ringPts(DISC.cx, DISC.cy, DISC.r, 'cd', homes);              // CD rim (spins at ωCD)
    ringPts(DISC.cx, DISC.cy, DISC.hole, 'spindle', homes, 8);   // spindle hole
    ringPts(MOTOR.cx, MOTOR.cy, MOTOR.r, 'motor', homes);        // motor pulley (spins at ωMotor)
    for(const [bx, by] of BOLTS) homes.push({ x: bx, y: by, kind: 'bolt' });

    // belt — sampled along the path, kept ordered so the glow can ride it
    const beltHomes = [];
    beltLen = belt.getTotalLength();
    const nB = Math.max(24, Math.round((beltLen * scale) / cfg.spacePx));
    for(let k = 0; k < nB; k++){
      const p = belt.getPointAtLength((k / nB) * beltLen);
      beltHomes.push({ x: p.x, y: p.y, kind: 'belt', bi: k, bn: nB });
    }
    return { homes, beltHomes };
  }

  function build(){
    const { homes, beltHomes } = buildHomes();
    host.innerHTML = '';
    dots = [];
    const hRect = host.getBoundingClientRect();

    const make = (h) => {
      const el = document.createElement('div');
      el.className = 'mb';
      const sz = h.kind === 'bolt' ? dotSize * 0.85 : dotSize;
      el.style.width = el.style.height = sz + 'px';
      el.style.borderRadius = (sz * (h.kind === 'belt' ? 0.5 : 0.2)) + 'px';
      host.appendChild(el);
      dots.push({
        el, kind: h.kind, ang: h.ang, bi: h.bi, bn: h.bn, sz,
        hx: ox + h.x * scale, hy: oy + h.y * scale,
        x: rnd() * hRect.width, y: rnd() * hRect.height,   // scattered start → assembles in
        vx: 0, vy: 0, ph: rnd() * Math.PI * 2,
      });
    };

    homes.forEach(make);
    beltHomes.forEach(make);
  }

  const place = (el, x, y, sz, s) =>
    el.style.transform = 'translate(' + (x - sz / 2) + 'px,' + (y - sz / 2) + 'px)' + (s ? ' scale(' + s + ')' : '');

  // cursor in host-local coords
  const cur = { x: -9999, y: -9999, on: false };
  let hostBox = null;
  const refreshBox = () => { hostBox = host.getBoundingClientRect(); };
  addEventListener('pointermove', e => {
    if(!hostBox) refreshBox();
    cur.x = e.clientX - hostBox.left; cur.y = e.clientY - hostBox.top; cur.on = true;
  }, { passive:true });
  addEventListener('pointerleave', () => cur.on = false);

  const angDist = (a, b) => { let d = Math.abs((a - b) % (Math.PI * 2)); if(d > Math.PI) d = 2 * Math.PI - d; return d; };

  const t0 = performance.now();
  function frame(now){
    const t = (now - t0) / 1000;
    const wob = cfg.spacePx * cfg.wobble;
    // one belt speed drives it all (v = ω·r): a glow rides the belt, and a bright
    // arc rides each wheel at its own angular speed — motor faster (smaller r).
    const beltV  = beltLen / cfg.beltPeriod;         // viewBox units / sec
    const beltHead = (t / cfg.beltPeriod) % 1;       // 0..1 along the belt
    const cdHead   = -(beltV / DISC.r)  * cfg.cdBoost * t;   // CD angle — CCW, boosted
    const moHead   = -(beltV / MOTOR.r) * t;         // motor angle — CCW, spins faster

    for(const d of dots){
      let hx = d.hx, hy = d.hy, s = 1;
      hx += Math.sin(t * 1.4 + d.ph) * wob;          // idle wobble — alive without the cursor
      hy += Math.cos(t * 1.2 + d.ph) * wob;

      if(d.kind === 'belt'){
        let dist = Math.abs((d.bi / d.bn) - beltHead);
        dist = Math.min(dist, 1 - dist);             // wrap
        if(dist < cfg.beltWin) s = 1 + (1 - dist / cfg.beltWin) * cfg.litScale;
      } else if(d.kind === 'cd' || d.kind === 'spindle'){
        const dd = angDist(d.ang, cdHead);           // spindle turns with the record
        if(dd < cfg.ringWin) s = 1 + (1 - dd / cfg.ringWin) * cfg.litScale;
      } else if(d.kind === 'motor'){
        const dd = angDist(d.ang, moHead);
        if(dd < cfg.ringWin) s = 1 + (1 - dd / cfg.ringWin) * cfg.litScale;
      }

      d.vx += (hx - d.x) * cfg.spring;
      d.vy += (hy - d.y) * cfg.spring;
      if(cur.on){
        const dx = d.x - cur.x, dy = d.y - cur.y, dd = Math.hypot(dx, dy);
        if(dd < cfg.repelR && dd > 0.01){
          const f = (1 - dd / cfg.repelR) * cfg.repelForce;
          d.vx += (dx / dd) * f; d.vy += (dy / dd) * f;
        }
      }
      d.vx *= cfg.damp; d.vy *= cfg.damp;
      d.x += d.vx; d.y += d.vy;
      place(d.el, d.x, d.y, d.sz, s);
    }
    requestAnimationFrame(frame);
  }

  function settle(){ for(const d of dots){ d.x = d.hx; d.y = d.hy; place(d.el, d.x, d.y, d.sz, 1); } }

  build();
  refreshBox();
  if(reduce) settle();
  else requestAnimationFrame(frame);

  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { build(); refreshBox(); if(reduce) settle(); }, 200);
  });
})();

/* ---------- 2. view routing (no scroll, swap views) ---------- */
(function router(){
  const views    = document.querySelectorAll('.view');
  const navLinks = document.querySelectorAll('.nav-link');

  function show(name){
    views.forEach(v => v.classList.toggle('is-active', v.dataset.view === name));
    navLinks.forEach(l => l.classList.toggle('is-active', l.dataset.view === name));
  }

  document.querySelectorAll('[data-view]').forEach(el => {
    if(el.classList.contains('view')) return;    // skip the sections themselves
    el.addEventListener('click', e => {
      e.preventDefault();
      show(el.dataset.view);
    });
  });
})();

/* ---------- 2b. onboarding timeline ---------- */
(function onboard(){
  const track = document.querySelector('.ob-track');
  if(!track) return;
  const steps  = Array.from(track.children);
  const ticks  = Array.from(document.querySelectorAll('.ob-tick'));
  const prev  = document.querySelector('.ob-arrow--prev');
  const next  = document.querySelector('.ob-arrow--next');
  const n = steps.length;
  let i = 0;

  function go(k){
    i = Math.max(0, Math.min(n - 1, k));
    track.style.transform = 'translateX(' + (-i * 100) + '%)';   // smooth via CSS transition
    ticks.forEach((t, j) => t.classList.toggle('is-active', j === i));
    if(prev) prev.disabled = (i === 0);
    if(next) next.disabled = (i === n - 1);
  }

  if(prev) prev.addEventListener('click', () => go(i - 1));
  if(next) next.addEventListener('click', () => go(i + 1));
  ticks.forEach((t, j) => t.addEventListener('click', () => go(j)));

  // arrow keys, but only while Home is the active view
  addEventListener('keydown', e => {
    if(!document.querySelector('.view--home.is-active')) return;
    if(e.key === 'ArrowLeft')  go(i - 1);
    if(e.key === 'ArrowRight') go(i + 1);
  });

  go(0);
})();

/* ---------- 2d. live bento — the REAL app home, mounted in-page ----------
   Instead of a static snapshot, we render the actual c-sharp home screen and
   drive it with the actual app engine (vendor/sd-*.js). populateHomeData wires
   up EVERYTHING exactly as the app: procedural colour from the cover, typewriter
   artist/album/quote swaps, spinning CD, For-You cycling, album swipe, the
   live-pill dot-face (greet → smile → wink), rails / friend feed / now-bar,
   the pinned bottom nav, and tap-the-hero → fullscreen review. Base/no-affiliation
   content comes from vendor/sd-data.js. See CLAUDE.md "Live bento". */
(function liveBento(){
  const slot = document.getElementById('sdLiveBento');
  if(!slot) return;
  if(typeof SCREENS === 'undefined' || typeof populateHomeData !== 'function'){
    console.warn('[spindeck] app engine not loaded — bento cannot mount');
    return;
  }

  // Pull the real home markup (Float·Dark v3.0) straight from the app's SCREENS,
  // so it always matches source. It already contains the .app-screen.s-home-v3 shell.
  const home = SCREENS.find(s => s.id === 'home');
  const variant = home && (home.variants.find(v => v.version === 'v3.0') || home.variants[0]);
  if(!variant){ console.warn('[spindeck] home screen not found'); return; }

  slot.innerHTML = variant.html;
  const el = slot.querySelector('.s-home-v3');
  if(!el){ console.warn('[spindeck] .s-home-v3 not found after mount'); return; }

  // Dark-theme fillets need the PNG masks stripped once (async); harmless if it
  // no-ops (e.g. tainted canvas under file://). Then populate on the next frame,
  // exactly like the app's renderViewer() rAF.
  if(typeof initFillets === 'function') initFillets();
  requestAnimationFrame(() => {
    populateHomeData(el);
    if(typeof applyFilletMasks === 'function') applyFilletMasks();
  });

  // In the fullscreen review overlay, clicking the scrim (outside the panel)
  // closes it — same as the Back pill. `slot` is the scrim; the panel is its
  // child, so a click whose target is the slot itself is a scrim click.
  slot.addEventListener('click', (e) => {
    if(e.target === slot && slot.querySelector('.s-home-v3--review')){
      if(typeof goBack === 'function') goBack(); else exitReview(el);
    }
  });
})();

/* ---------- 2d-notes. bento how-to annotations (compact state) ----------
   Three hand-drawn arrow callouts that teach the compact bento's three taps:
   the info box (→ open a review), For You (→ next album), and the CD/preview
   disc (→ play a 30s preview). They're appended INSIDE .sd-live-bento so they
   share its % coordinate space (the same box the .v3-* cells are positioned in)
   and they auto-MIRROR when the orientation flips (left/right hand) — all the
   positioning lives in style.css under .sd-note* + the :has(.s-home-v3--left)
   overrides. They fade out in the fullscreen review (also CSS).

   To tweak: edit the copy below, or nudge the --nx/--ny/--rot/--arot vars in
   style.css. To re-point an arrow at a different control, move its note's vars. */
(function bentoNotes(){
  const bento = document.getElementById('sdLiveBento');
  if(!bento) return;

  // The "arrow" asset in the brand dot language (§0 SD_DOTS — rounded-square
  // dots, like the live-pill face), designed in dot-lab.html and saved there
  // under the same name. Shape: a straight horizontal TAIL running in from the
  // right, a sharp 45° ELBOW, a melted diagonal shaft (the `links` bridge the
  // stair-step into one continuous stroke), and a solid triangular HEAD at the
  // bottom-left. Base orientation therefore points SOUTH-WEST with its tail
  // horizontal along the top.
  //
  // Placement rule (style.css): --arot is only ever 0/90/180/270 and --aflip
  // only ±1. The asset is a dot MATRIX — off-axis angles smear the dots off
  // the pixel grid and read as mush, so the callouts turn in right angles and
  // let the arrow's own 45° elbow do the diagonal work. The four useful combos:
  //   arot   0 / aflip  1 → tail top-right,    head points ↙
  //   arot   0 / aflip -1 → tail top-left,     head points ↘
  //   arot 180 / aflip  1 → tail bottom-left,  head points ↗
  //   arot 180 / aflip -1 → tail bottom-right, head points ↖
  const ARROW = SD_DOTS.svg([
    '......xxxxxx',
    '.....x......',
    '....x.......',
    '...x........',
    'x.x.........',
    'xx..........',
    'xxx.........',
  ], {
    spacing: 1.4,
    links: [[6,0,5,1],[5,1,4,2],[4,2,3,3],[3,3,2,4],[2,4,1,5]],
    cls: 'sd-note-arrow',
  });

  const notes = [
    { key:'info',   text:'Tap to read &amp; write reviews' },   // → .v3-blue  (info box, opens review)
    { key:'foryou', text:'Up next &mdash; tap to shuffle' },    // → .v3-for-single (next album)
    { key:'toggle', text:'Tap the disc for a 30s preview' },    // → .v3-cd (play/pause toggle)
  ];

  const layer = document.createElement('div');
  layer.className = 'sd-bento-notes';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = notes.map(n =>
    `<div class="sd-note sd-note--${n.key}"><span class="sd-note-txt">${n.text}</span>${ARROW}</div>`
  ).join('');
  bento.appendChild(layer);

  // The bento's orientation (s-home-v3--left) and review (s-home-v3--review)
  // states drive where the notes sit and whether they + the caption fade out.
  // We DON'T use CSS :has() for it — Chrome doesn't reliably re-evaluate an
  // ancestor :has() when the app toggles those deep classes (the caption/notes
  // fade silently no-ops). Instead mirror both onto plain classes on .view--home
  // and key the rules off those. A MutationObserver keeps them in sync.
  const screen = bento.querySelector('.s-home-v3');
  const view   = bento.closest('.view--home');
  if(screen && view){
    const sync = () => {
      view.classList.toggle('is-lefthand',  screen.classList.contains('s-home-v3--left'));
      view.classList.toggle('is-reviewing', screen.classList.contains('s-home-v3--review'));
    };
    new MutationObserver(sync).observe(screen, { attributes:true, attributeFilter:['class'] });
    sync();
  }
})();

/* ---------- 2c. download buttons (coming-soon toast) ---------- */
(function downloads(){
  const btns = document.querySelectorAll('.js-dl');

  const msg = {
    'App Store': 'The iOS app is coming soon to the App Store — join the preview.',
    'Windows':   'The Windows build is coming soon — join the preview.',
    'Mac':       'The Mac build is coming soon — join the preview.',
  };

  let el, timer;
  function toast(text){
    if(!el){ el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role','status'); document.body.appendChild(el); }
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('show'), 2800);
  }
  window.__sdToast = toast;   // shared so the queue (§4/§4b) + review form (§4c) can toast

  if(!btns.length) return;    // no download buttons on this page — toast is still exposed above
  btns.forEach(b => b.addEventListener('click', () => toast(msg[b.dataset.dl] || 'Coming soon — join the preview.')));
})();

/* ---------- 3. fake login modal ---------- */
(function login(){
  const modal    = document.getElementById('modal');
  const closeBtn = document.getElementById('modalClose');
  const form     = document.getElementById('loginForm');
  const foot     = document.getElementById('modalFoot');
  const original = foot.innerHTML;

  const open  = () => { modal.hidden = false; };
  const close = () => { modal.hidden = true; foot.innerHTML = original; foot.classList.remove('err'); };

  // every "Log in" / "Get started" trigger opens the same modal
  document.querySelectorAll('.js-login').forEach(b => b.addEventListener('click', open));
  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', e => { if(e.target === modal) close(); });
  addEventListener('keydown', e => { if(e.key === 'Escape' && !modal.hidden) close(); });

  // backend isn't wired yet — say so instead of faking a login
  form.addEventListener('submit', e => {
    e.preventDefault();
    foot.classList.add('err');
    foot.textContent = 'Accounts aren’t live yet — this is an early preview.';
  });
})();

/* ---------- 4. Audio visualizer — beat bars + belt-drive ConvexHull ----------
   REPLACES the particle logo on the right of the hero WHILE a preview plays.
   Two parts (Eric's split): (A) beat-driven spectrum bars, and (B) the c2.js
   ConvexHull effect adapted to the Spindeck logo — agents seeded on a big CD
   wheel + a small motor wheel, whose live convex hull IS the timing belt.

   Reactivity is ported from Eric's music.js: A-weighted subband energies +
   spectral-flux onset detection (kick/snare/hat), published on window.__AUDIO_BUS.
   Audio = the real 30s iTunes preview (CORS-open host → real analyser data).
   Trigger: tap the CD in the bento. Rendered on a 2D canvas. */
(function visualizer(){
  const logo = document.querySelector('.hero-col--machine .hero-logo');
  if(!logo || typeof window.fetchPreviewUrl !== 'function') return;

  const canvas = document.createElement('canvas');
  canvas.className = 'viz-canvas';
  document.body.appendChild(canvas);          // fullscreen bg layer (fixed, behind content)
  const g = canvas.getContext('2d');
  if(!g){ canvas.remove(); return; }

  // ── tunables (from music.js) ──
  const VIZ_SENS = 1.12, SMOOTHING = 0.75;
  const DRUM_THR = { kick:0.040, snare:0.050, hat:0.030 };
  const DRUM_COOLDOWN_MS = 60, DRUM_HIT_BOOST = 0.90, DRUM_DECAY = 0.02;

  let accent=[232,168,60];        // brand gold default (r,g,b)
  const INK=[232,226,214];        // warm off-white
  let audio=null, actx=null, analyser=null, dataFreq=null, dataTime=null, playing=false, raf=0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let _accentTick=0;              // throttle the accent re-read while idling
  // Eric's vendored music.js player owns the canonical 24-band bars (bottom-left),
  // so the hero shows JUST the belt-drive logo now — its old oversized bars are off.
  const HERO_BARS_ENABLED = false;

  // ── hero-fx registry + joystick state ─────────────────────────────────────
  // The belt-drive machine is the first registered "look". The controller dock
  // (§5) reads window.__HERO_FX.modes to build its dots and drives the joystick
  // via window.__JOY. Adding a whole new effect later = push another renderer
  // and expose its modes here. For now the gear ships three looks.
  const ZERO_JOY = { x:0, y:0, mag:0, dir:'center', active:false };
  const MODES = ['gear','record','orbit'];
  let mode = 0;
  let beltDash = 0;
  window.__HERO_FX = {
    modes: [
      { key:'gear',   label:'Gear'   },
      { key:'record', label:'Record' },
      { key:'orbit',  label:'Orbit'  },
    ],
    getMode: () => mode,
    setMode: (i) => { mode = ((i % MODES.length) + MODES.length) % MODES.length; },
    next: () => { mode = (mode + 1) % MODES.length; return mode; },
  };

  // features / drums (ported)
  const features = { bands:{}, rms:0, kick:0, snare:0, hat:0 };
  const _prevSub = { kick:null, snare:null, hat:null };
  const _cool = { kick:0, snare:0, hat:0 };
  const imp = { kick:0, snare:0, hat:0 }, _prev = { kick:0, snare:0, hat:0 };

  function ensureAudio(){
    if(audio) return;
    audio = new Audio();
    audio.crossOrigin='anonymous'; audio.loop=true; audio.volume=0.6; audio.preload='auto';
    audio.addEventListener('ended', stop);
  }
  function ensureCtx(){
    if(actx) return;
    actx = new (window.AudioContext||window.webkitAudioContext)();
    analyser = actx.createAnalyser();
    analyser.fftSize=2048; analyser.smoothingTimeConstant=SMOOTHING;
    actx.createMediaElementSource(audio).connect(analyser);
    analyser.connect(actx.destination);
    dataFreq = new Uint8Array(analyser.frequencyBinCount);   // 1024
    dataTime = new Uint8Array(analyser.fftSize);             // 2048
  }

  // ── ported analysis helpers (music.js) ──
  const hzToIndex = hz => {
    const sr = actx?.sampleRate || 44100, binHz = sr / analyser.fftSize;
    let i = Math.round(hz / binHz); const max = analyser.frequencyBinCount - 1;
    if(!isFinite(i)) i = 0; return Math.max(0, Math.min(max, i));
  };
  const aWeighting = hz => {
    if(hz<=0) return 0; const f2=hz*hz;
    const num=(12194**2)*f2*f2;
    const den=(f2+20.6**2)*Math.sqrt((f2+107.7**2)*(f2+737.9**2))*(f2+12194**2);
    return num/den;
  };
  function subband(loHz, hiHz){
    const i0=hzToIndex(loHz), i1=hzToIndex(hiHz);
    const sr=actx?.sampleRate||44100, binHz=sr/analyser.fftSize;
    let ws=0, wsum=0;
    for(let i=i0;i<=i1;i++){ const hz=i*binHz; const tilt=0.85+Math.min(1.25,Math.pow(hz/3500,0.28));
      const w=aWeighting(hz)*tilt; ws+=(dataFreq[i]/255)*w; wsum+=w; }
    let v=wsum?(ws/wsum):0; v=Math.pow(v,0.75)*0.9; return v*VIZ_SENS;
  }
  function updateFeatures(){
    analyser.getByteFrequencyData(dataFreq);
    analyser.getByteTimeDomainData(dataTime);
    features.bands.bass   = subband(20,120);
    features.bands.mid    = subband(300,1200);
    features.bands.treble = subband(4000,12000);
    let sum=0; for(let i=0;i<dataTime.length;i++){ const v=(dataTime[i]-128)/128; sum+=v*v; }
    features.rms = Math.sqrt(sum/dataTime.length);
    const bands={ kick:[40,120], snare:[180,2500], hat:[5000,12000] };
    for(const k of ['kick','snare','hat']){
      const [lo,hi]=bands[k]; const i0=hzToIndex(lo), i1=hzToIndex(hi);
      if(!_prevSub[k]) _prevSub[k]=new Float32Array(i1-i0+1);
      let flux=0,n=0;
      for(let i=i0,j=0;i<=i1;i++,j++){ const cur=dataFreq[i]/255, prev=_prevSub[k][j]||0;
        const d=cur-prev; if(d>0) flux+=d; _prevSub[k][j]=cur; n++; }
      flux=n?flux/n:0;
      const hit=flux>DRUM_THR[k] && _cool[k]<=0;
      if(hit){ features[k]=Math.min(1,features[k]+DRUM_HIT_BOOST); _cool[k]=DRUM_COOLDOWN_MS; }
      else  { features[k]=Math.max(0,features[k]-DRUM_DECAY); _cool[k]=Math.max(0,_cool[k]-16); }
    }
    // punchy edge impulses (like videothreshold._updateDrums)
    if(features.kick >0.6 && _prev.kick <=0.6) imp.kick=1;
    if(features.snare>0.55&& _prev.snare<=0.55) imp.snare=1;
    if(features.hat  >0.50&& _prev.hat  <=0.50) imp.hat=1;
    imp.kick*=0.90; imp.snare*=0.90; imp.hat*=0.92;
    _prev.kick=features.kick; _prev.snare=features.snare; _prev.hat=features.hat;
  }
  function publishBus(){
    const c=v=>Math.max(0,Math.min(1,v||0));
    const bus = window.__AUDIO_BUS || (window.__AUDIO_BUS={ bands:{} });
    bus.rms=c(features.rms); bus.playing=playing;
    bus.bands.bass=c(features.bands.bass); bus.bands.mid=c(features.bands.mid); bus.bands.treble=c(features.bands.treble);
    bus.kick=c(features.kick); bus.snare=c(features.snare); bus.hat=c(features.hat);
  }

  // ── belt-drive agents (two wheels; their convex hull = the belt) ──
  const CD = { fx:0.37, fy:0.42, fr:0.30, n:18, dir:1 };   // big wheel (fractions of the fit box)
  const MOT= { fx:0.70, fy:0.70, fr:0.115, n:8,  dir:1 };  // small motor wheel
  // Motor's rest position relative to the CD, in fractions of the fit box S. REST_DY
  // is exactly (CD.fr - MOT.fr) so the motor's bottom lands on the CD's — the two
  // wheels share a flat baseline at rest. REST_DX is large enough that the wheels'
  // rims clear each other (centre distance > CD.fr + MOT.fr) so they read as two
  // separate pulleys bridged by the belt, like the logo. Joystick perturbs both.
  const MOT_REST_DX  = 0.43;                     // horizontal gap (to the right) — keeps the circles apart
  const MOT_REST_DY  = CD.fr - MOT.fr;           // flush the baselines
  const MOT_REST_ANG = Math.atan2(MOT_REST_DY, MOT_REST_DX);
  const MOT_REST_R   = Math.hypot(MOT_REST_DX, MOT_REST_DY);

  // ── Living-machine physics (Stage 1) ─────────────────────────────────────
  // Bodies = the CD (anchored to the logo spot) + the motor (springs to its
  // joystick-driven home) + ephemeral "babies" the motor flings on the beat. The
  // belt is the convex hull of ALL of them, so it adapts as they move/spawn/fade.
  // Beats fling the movers so they physically collide; every hit flashes accent.
  const bodies=[]; let cdBody=null, motBody=null, beatCd=0, _simPrevBass=0, _playClock=0;
  window.__sdDbg = () => bodies.map(b=>({k:b.kind, r:Math.round(b.r), life:+(b.life||0).toFixed(2)}));
  const expDecay=(k,dt)=>Math.exp(-k*dt);
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];

  // Compact Bowyer–Watson Delaunay (ported from c2.js's Delaunay) — triangulate the
  // body centres into a live mesh that reshapes as the circles move/spawn/collide.
  function mkTri(a,b,c){
    const ax=a.x,ay=a.y,bx=b.x,by=b.y,cx=c.x,cy=c.y;
    const d=2*(ax*(by-cy)+bx*(cy-ay)+cx*(ay-by)) || 1e-9;
    const ux=((ax*ax+ay*ay)*(by-cy)+(bx*bx+by*by)*(cy-ay)+(cx*cx+cy*cy)*(ay-by))/d;
    const uy=((ax*ax+ay*ay)*(cx-bx)+(bx*bx+by*by)*(ax-cx)+(cx*cx+cy*cy)*(bx-ax))/d;
    return { a,b,c, ux,uy, r2:(ax-ux)*(ax-ux)+(ay-uy)*(ay-uy) };
  }
  function delaunay(pts){
    if(pts.length<3) return [];
    let mnx=1e9,mny=1e9,mxx=-1e9,mxy=-1e9;
    for(const p of pts){ mnx=Math.min(mnx,p.x); mny=Math.min(mny,p.y); mxx=Math.max(mxx,p.x); mxy=Math.max(mxy,p.y); }
    const cx=(mnx+mxx)/2, cy=(mny+mxy)/2, D=Math.max(mxx-mnx,mxy-mny)*50+2000;
    const s0={x:cx-D,y:cy-D}, s1={x:cx+D,y:cy-D}, s2={x:cx,y:cy+D};
    let tris=[mkTri(s0,s1,s2)];
    for(const p of pts){
      const edges=[];
      for(let i=tris.length-1;i>=0;i--){ const t=tris[i];
        if((p.x-t.ux)*(p.x-t.ux)+(p.y-t.uy)*(p.y-t.uy) <= t.r2){ edges.push([t.a,t.b],[t.b,t.c],[t.c,t.a]); tris.splice(i,1); } }
      for(let i=0;i<edges.length;i++) for(let j=i+1;j<edges.length;j++){
        const e=edges[i],f=edges[j];
        if((e[0]===f[0]&&e[1]===f[1])||(e[0]===f[1]&&e[1]===f[0])){ e._rm=f._rm=true; } }
      for(const e of edges) if(!e._rm) tris.push(mkTri(p,e[0],e[1]));
    }
    return tris.filter(t=>![t.a,t.b,t.c].some(v=>v===s0||v===s1||v===s2));
  }
  function ensureBodies(cd, mot){
    if(cdBody) return;
    cdBody ={ x:cd.cx,  y:cd.cy,  vx:0,vy:0, r0:cd.r,  r:cd.r,  kind:'cd',  anchor:true,  life:1, flash:0 };
    motBody={ x:mot.cx, y:mot.cy, vx:0,vy:0, r0:mot.r, r:mot.r, kind:'mot', anchor:false, life:1, flash:0 };
    bodies.push(cdBody, motBody);
  }
  function spawnBaby(S, energy){
    if(bodies.length>=11) return;                          // cap the swarm
    const a=Math.random()*Math.PI*2, sp=S*(0.07+0.26*energy);
    const r=motBody.r0*(0.30+0.30*Math.random());
    bodies.push({ x:motBody.x+Math.cos(a)*motBody.r, y:motBody.y+Math.sin(a)*motBody.r,
                  vx:Math.cos(a)*sp+motBody.vx*0.4, vy:Math.sin(a)*sp+motBody.vy*0.4,
                  r0:r, r, kind:'baby', anchor:false, life:1, flash:0 });
  }
  function simStep(dt, cd, mot, S, kick, bass, energy, now){
    ensureBodies(cd, mot);
    cdBody.r0=cd.r; cdBody.x=cd.cx; cdBody.y=cd.cy;         // CD locked to the logo spot
    motBody.r0=mot.r;                                       // motor springs to its (joystick) home
    motBody.vx += (mot.cx-motBody.x)*30*dt;
    motBody.vy += (mot.cy-motBody.y)*30*dt;
    for(const b of bodies){ if(b.kind!=='perm') continue;  // permanent circles orbit the CD (only while playing)
      b.r0=b._rF*S;
      const ha=b._orbA + b._orbSp*_playClock;
      const hx=cdBody.x+Math.cos(ha)*b._orbR*S, hy=cdBody.y+Math.sin(ha)*b._orbR*S;
      b.vx += (hx-b.x)*24*dt; b.vy += (hy-b.y)*24*dt;
    }
    // beat = a kick onset OR a bass transient (robust across tracks — soft songs
    // give no kick onset but plenty of bass energy)
    const bassBeat = bass>0.5 && bass > _simPrevBass+0.10; _simPrevBass=bass;
    const puls = Math.max(kick, bass*0.6);                  // drives the swarm's beat pulse
    if((kick>0.82 || bassBeat) && (now-beatCd)>110){
      beatCd=now;
      spawnBaby(S, energy); if(energy>0.62) spawnBaby(S, energy);
      for(const b of bodies){ if(b.anchor) continue;
        const dx=b.x-cdBody.x, dy=b.y-cdBody.y, d=Math.hypot(dx,dy)||1, imp=S*(0.06+0.34*energy);
        b.vx += (dx/d)*imp + (Math.random()-0.5)*imp*0.6;
        b.vy += (dy/d)*imp + (Math.random()-0.5)*imp*0.6;
      }
    }
    const dmp=expDecay(3.4,dt);
    for(const b of bodies){
      if(!b.anchor){ b.vx*=dmp; b.vy*=dmp; b.x+=b.vx*dt; b.y+=b.vy*dt; }
      b.flash*=expDecay(6,dt);
      if(b.kind==='baby') b.life-=dt/1.5;
    }
    for(const b of bodies){ if(b.anchor) continue;          // keep the swarm on-canvas
      const m=b.r+2;
      if(b.x<m){ b.x=m; b.vx=Math.abs(b.vx)*0.6; } else if(b.x>W-m){ b.x=W-m; b.vx=-Math.abs(b.vx)*0.6; }
      if(b.y<m){ b.y=m; b.vy=Math.abs(b.vy)*0.6; } else if(b.y>H-m){ b.y=H-m; b.vy=-Math.abs(b.vy)*0.6; }
    }
    for(const b of bodies){                                 // render radius: beat pulse; babies shrink as they fade
      const lifeK=b.kind==='baby'?Math.max(0,b.life):1;
      b.r = b.r0 * (1 + 0.20*puls*(b.anchor?1:0.6)) * (b.kind==='baby' ? (0.4+0.6*lifeK) : 1);
    }
    for(let i=0;i<bodies.length;i++) for(let jx=i+1;jx<bodies.length;jx++){   // collisions → flashes
      const a=bodies[i], b=bodies[jx], dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy), rs=a.r+b.r;
      if(d>0 && d<rs){
        const nx=dx/d, ny=dy/d, ov=rs-d;
        const ima=a.anchor?0:1/(a.r*a.r), imb=b.anchor?0:1/(b.r*b.r), ims=(ima+imb)||1;
        a.x-=nx*ov*(ima/ims); a.y-=ny*ov*(ima/ims); b.x+=nx*ov*(imb/ims); b.y+=ny*ov*(imb/ims);
        const vn=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
        if(vn<0){ const J=-1.88*vn/ims;
          if(!a.anchor){ a.vx-=J*ima*nx; a.vy-=J*ima*ny; }
          if(!b.anchor){ b.vx+=J*imb*nx; b.vy+=J*imb*ny; }
          if(vn < -S*0.06){ a.flash=Math.min(1,a.flash+0.7); b.flash=Math.min(1,b.flash+0.7); }
        }
      }
    }
    for(let i=bodies.length-1;i>=0;i--){ if(bodies[i].kind==='baby' && bodies[i].life<=0) bodies.splice(i,1); }
  }
  // belt = convex hull of every body sampled at (r + gap) → adapts to the swarm
  function beltHull(gap){
    const pts=[];
    for(const b of bodies){ const rr=b.r+gap, N=Math.max(12, Math.round(rr*0.5));
      for(let i=0;i<N;i++){ const a=(i/N)*6.2831853; pts.push({x:b.x+Math.cos(a)*rr, y:b.y+Math.sin(a)*rr}); } }
    return hull(pts);
  }
  // Smoothed belt: resample the hull as a radial profile from the CD centre, then
  // EASE it toward that target each frame → no jitter when bodies pop / babies fade.
  const BELT_N=120; let beltR=null, beltInit=false;
  function updateBelt(hullPts, cx, cy, ease){
    if(!beltR) beltR=new Float32Array(BELT_N);
    for(let i=0;i<BELT_N;i++){
      const ang=(i/BELT_N)*6.2831853, dx=Math.cos(ang), dy=Math.sin(ang);
      let tHit=0;                                   // ray from centre exits the convex hull once
      for(let k=0;k<hullPts.length;k++){ const p1=hullPts[k], p2=hullPts[(k+1)%hullPts.length];
        const ex=p2.x-p1.x, ey=p2.y-p1.y, den=dx*ey-dy*ex;
        if(den<1e-9 && den>-1e-9) continue;
        const t=((p1.x-cx)*ey-(p1.y-cy)*ex)/den, s=((p1.x-cx)*dy-(p1.y-cy)*dx)/den;
        if(t>tHit && s>=-0.001 && s<=1.001) tHit=t;
      }
      beltR[i] = beltInit ? beltR[i]+(tHit-beltR[i])*ease : tHit;
    }
    beltInit=true;
  }

  // ── BELT BUBBLE SYSTEM ──────────────────────────────────────────────────────
  // A comical "water-in-hose" bulge rides the timing belt (replaces the old teeth
  // ticks). As it travels it BIRTHS small FILLED seed circles, which fly into the
  // outline "egg" rings and impregnate them — a flash + expanding halo burst — after
  // which both the seed and the egg vanish. Eggs float inside the belt loop; the
  // bubble always rides the belt, but only births seeds/eggs while audio plays.
  let bubbleDist=0, bubbleBlobR=0, bubbleX=0, bubbleY=0, _eggT=0, _seedT=0;
  const eggs=[], seeds=[], bursts=[];
  const _bpx=new Float32Array(BELT_N), _bpy=new Float32Array(BELT_N), _bseg=new Float32Array(BELT_N);
  function spawnEgg(cx,cy,S){
    if(eggs.length>=4) return;
    const a=Math.random()*Math.PI*2, rad=S*(0.12+0.26*Math.random()), r=S*(0.05+0.05*Math.random());
    eggs.push({ x:cx+Math.cos(a)*rad, y:cy+Math.sin(a)*rad,
                vx:(Math.random()-0.5)*S*0.15, vy:(Math.random()-0.5)*S*0.15,
                r, r0:r, claimed:false, impreg:0, flash:0 });
  }
  function bubblePoint(){ return { x:bubbleX, y:bubbleY }; }
  function updateBubble(dt, cx, cy, S, drive, energy, gap, active){
    if(!beltInit) return;
    // radius fits WITHIN the belt-to-wheel channel (≤ half the gap) so it never bulges
    // the belt — a real timing belt can't swell, so the bubble travels inside it
    if(!(bubbleBlobR>0)) bubbleBlobR = Math.max(3, gap*0.45);   // guard startup transient (dt/order) before easing
    bubbleBlobR += (Math.max(3, gap*0.45) - bubbleBlobR)*Math.min(1,dt*8);
    // sample the belt as a polyline and walk it by ARC-LENGTH: the bubble then hugs
    // the belt exactly (perpendicular inset, even on the straight runs) and moves at a
    // constant, slow linear speed rather than racing where the sample points bunch up.
    const TWO=6.2831853; let L=0;
    for(let i=0;i<BELT_N;i++){ const a=(i/BELT_N)*TWO; _bpx[i]=cx+Math.cos(a)*beltR[i]; _bpy[i]=cy+Math.sin(a)*beltR[i]; }
    for(let i=0;i<BELT_N;i++){ const j=(i+1)%BELT_N, dx=_bpx[j]-_bpx[i], dy=_bpy[j]-_bpy[i]; _bseg[i]=Math.hypot(dx,dy); L+=_bseg[i]; }
    const period = 16/(0.9+0.5*energy);                 // seconds per lap — slow (mild speed-up with energy)
    bubbleDist = (bubbleDist + dt*(L/period)) % L;
    let d=bubbleDist, k=0; while(k<BELT_N-1 && d>_bseg[k]){ d-=_bseg[k]; k++; }
    const j=(k+1)%BELT_N, tt=_bseg[k]>0?d/_bseg[k]:0;
    bubbleX = _bpx[k]+(_bpx[j]-_bpx[k])*tt;             // centre sits RIGHT ON the belt line
    bubbleY = _bpy[k]+(_bpy[j]-_bpy[k])*tt;
    if(active){
      _eggT-=dt; if(_eggT<=0){ _eggT=1.1+Math.random()*0.8; spawnEgg(cx,cy,S); }
      _seedT-=dt; if(_seedT<=0){ _seedT=0.55+Math.random()*0.5;
        const free=eggs.find(e=>!e.claimed && e.impreg===0);
        if(free){ free.claimed=true; const bp=bubblePoint(cx,cy);
          seeds.push({ x:bp.x, y:bp.y, vx:0,vy:0, r:bubbleBlobR, target:free }); }
      }
    }
    for(let i=seeds.length-1;i>=0;i--){ const s=seeds[i], e=s.target;   // seeds fly to their egg
      if(!e || e.impreg>0 || eggs.indexOf(e)<0){ seeds.splice(i,1); continue; }
      const dx=e.x-s.x, dy=e.y-s.y, d=Math.hypot(dx,dy)||1;
      s.vx+=(dx/d)*S*7*dt; s.vy+=(dy/d)*S*7*dt;
      s.vx*=Math.exp(-2.2*dt); s.vy*=Math.exp(-2.2*dt);
      s.x+=s.vx*dt; s.y+=s.vy*dt;
      if(d<e.r*0.55){ e.impreg=1e-4; e.flash=1;                         // impregnate → burst, seed consumed
        bursts.push({ x:e.x, y:e.y, r:e.r*0.7, maxR:e.r*2.8, life:1 }); seeds.splice(i,1); }
    }
    const dmp=Math.exp(-3*dt);
    for(let i=eggs.length-1;i>=0;i--){ const e=eggs[i];                 // eggs drift + run the effect
      e.x+=e.vx*dt; e.y+=e.vy*dt; e.vx*=dmp; e.vy*=dmp; e.flash*=Math.exp(-5*dt);
      const m=e.r+2;                                                    // keep on-canvas
      if(e.x<m){e.x=m;e.vx=Math.abs(e.vx);} else if(e.x>W-m){e.x=W-m;e.vx=-Math.abs(e.vx);}
      if(e.y<m){e.y=m;e.vy=Math.abs(e.vy);} else if(e.y>H-m){e.y=H-m;e.vy=-Math.abs(e.vy);}
      if(e.impreg>0){ e.impreg+=dt/0.6; if(e.impreg>=1) eggs.splice(i,1); }  // both vanish when done
    }
    for(let i=bursts.length-1;i>=0;i--){ const b=bursts[i];             // halo expands + fades
      b.r+=(b.maxR-b.r)*Math.min(1,dt*6); b.life-=dt/0.5; if(b.life<=0) bursts.splice(i,1);
    }
  }
  function drawBubble(cx,cy,hit){
    for(const b of bursts){                                             // impregnation halo (behind)
      g.beginPath(); g.arc(b.x,b.y,b.r,0,Math.PI*2);
      g.strokeStyle=rgba(accent,0.55*b.life); g.lineWidth=2.6*b.life; g.stroke();
    }
    for(const e of eggs){                                               // eggs = non-filled outline rings
      const p=e.impreg>0?Math.min(1,e.impreg):0, wob=1+0.28*Math.sin(p*Math.PI*3)*(1-p);
      const col=e.flash>0.02?mix(accent,INK,Math.min(1,e.flash)):accent;
      if(p>0){ g.beginPath(); g.arc(e.x,e.y,e.r*wob*p,0,Math.PI*2);     // fill grows in as it's impregnated
        g.fillStyle=rgba(mix(accent,INK,0.35),0.55*(1-p)); g.fill(); }
      g.beginPath(); g.arc(e.x,e.y,e.r*wob,0,Math.PI*2);
      g.shadowColor=rgba(accent,0.4+0.5*e.flash); g.shadowBlur=6+22*e.flash;
      g.strokeStyle=rgba(col,0.88); g.lineWidth=1.8+2.4*e.flash; g.stroke(); g.shadowBlur=0;
    }
    for(const s of seeds){                                              // seeds = small FILLED circles
      g.beginPath(); g.arc(s.x,s.y,s.r,0,Math.PI*2);
      g.shadowColor=rgba(accent,0.6); g.shadowBlur=10;
      g.fillStyle=rgba(accent,0.95); g.fill(); g.shadowBlur=0;
    }
    if(beltInit){                                                       // the bulge blob riding the belt
      const bp=bubblePoint(cx,cy);
      g.beginPath(); g.arc(bp.x,bp.y,Math.max(0.5,bubbleBlobR),0,Math.PI*2);
      g.shadowColor=rgba(accent,0.6); g.shadowBlur=16+20*hit;
      g.fillStyle=rgba(accent,0.9); g.fill(); g.shadowBlur=0;
    }
  }

  // Per-song "permanent" circles: some tracks get 0–2 extra circles that orbit the
  // CD and stay for the whole song (vs babies which fade). Count/params are hashed
  // from the title so a given song always looks the same.
  function hashStr(s){ let h=2166136261>>>0; for(let i=0;i<(s||'').length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
  function setPermCircles(title){
    for(let i=bodies.length-1;i>=0;i--){ if(bodies[i].kind==='perm') bodies.splice(i,1); }   // clear old
    const h=hashStr(title), n=h%3;                 // 0,1,2 → some songs have none
    const cx=cdBody?cdBody.x:W/2, cy=cdBody?cdBody.y:H/2;
    for(let k=0;k<n;k++){ const s=(h>>>(k*7));
      bodies.push({ kind:'perm', anchor:false, life:1, flash:0,
        _orbA:((s%360)*Math.PI/180), _orbR:0.40+0.14*((s>>>9)%100)/100,
        _orbSp:(0.12+0.28*((s>>>3)%100)/100)*((s&1)?1:-1), _rF:0.045+0.05*((s>>>5)%100)/100,
        x:cx, y:cy, vx:0, vy:0, r0:14, r:14 });
    }
  }
  window.__sdSetPerm = setPermCircles;             // §4b/wireTitle calls this on track change

  let agents=[];
  function seedAgents(){
    agents=[];
    const mk=(wheel,count)=>{ for(let i=0;i<count;i++) agents.push({ w:wheel, a:(i/count)*Math.PI*2, ph:Math.random()*Math.PI*2 }); };
    mk(CD, CD.n); mk(MOT, MOT.n);
  }
  seedAgents();

  // convex hull (Andrew monotone chain)
  function hull(pts){
    if(pts.length<3) return pts.slice();
    const P=pts.slice().sort((a,b)=> a.x-b.x || a.y-b.y);
    const cross=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x);
    const lo=[]; for(const p of P){ while(lo.length>=2 && cross(lo[lo.length-2],lo[lo.length-1],p)<=0) lo.pop(); lo.push(p); }
    const up=[]; for(let i=P.length-1;i>=0;i--){ const p=P[i]; while(up.length>=2 && cross(up[up.length-2],up[up.length-1],p)<=0) up.pop(); up.push(p); }
    lo.pop(); up.pop(); return lo.concat(up);
  }

  // Rounded timing belt = the external-tangent envelope of two circles (radius r1
  // around c1, r2 around c2): two straight tangents joined by the wheels' FAR arcs.
  // Returns a smooth closed point list. Big wheel wraps >180°, small wheel <180°.
  function beltPts(c1, r1, c2, r2){
    const dx=c2.cx-c1.cx, dy=c2.cy-c1.cy, d=Math.hypot(dx,dy)||1, phi=Math.atan2(dy,dx);
    let ratio=(r1-r2)/d; ratio=Math.max(-1,Math.min(1,ratio));
    const a=Math.acos(ratio);                       // tangent offset angle
    const out=[];
    const N1=72;                                     // big wheel far arc: phi+a → phi+2π−a
    for(let i=0;i<=N1;i++){ const t=(phi+a)+(i/N1)*(2*Math.PI-2*a);
      out.push({x:c1.cx+Math.cos(t)*r1, y:c1.cy+Math.sin(t)*r1}); }
    const N2=44;                                     // small wheel far arc: phi−a → phi+a
    for(let i=0;i<=N2;i++){ const t=(phi-a)+(i/N2)*(2*a);
      out.push({x:c2.cx+Math.cos(t)*r2, y:c2.cy+Math.sin(t)*r2}); }
    return out;
  }

  // Draw one wheel of the machine: rim + optional gear teeth, record grooves,
  // and rotating spokes. `o.spin` is the wheel's current rotation (radians).
  function drawWheel(c, o){
    const R = c.r*(1+o.expand);
    // rim guide
    g.beginPath(); g.arc(c.cx,c.cy,R,0,Math.PI*2);
    g.strokeStyle=rgba(accent,0.16+0.14*o.energy); g.lineWidth=1; g.stroke();
    // gear teeth around the rim (short radial ticks that ride the spin)
    if(o.teeth){
      const n = o.big?40:16, th=R*0.05;
      g.beginPath();
      for(let i=0;i<n;i++){
        const a = o.spin*0.5 + (i/n)*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a);
        g.moveTo(c.cx+ca*R, c.cy+sa*R);
        g.lineTo(c.cx+ca*(R+th), c.cy+sa*(R+th));
      }
      g.strokeStyle=rgba(accent,0.5+0.35*o.energy); g.lineWidth=o.big?1.3:1.1; g.stroke();
    }
    // concentric record grooves
    if(o.grooves){
      for(let k=1;k<=5;k++){ const rr=R*(0.30+0.13*k);
        g.beginPath(); g.arc(c.cx,c.cy,rr,0,Math.PI*2);
        g.strokeStyle=rgba(INK,0.05+0.02*o.energy); g.lineWidth=1; g.stroke();
      }
    }
    // rotating spokes
    if(o.spokes){
      g.save(); g.translate(c.cx,c.cy); g.rotate(o.spin*0.5);
      g.strokeStyle=rgba(accent,0.2+0.22*o.energy); g.lineWidth=1.2;
      for(let i=0;i<o.spokes;i++){ const a=(i/o.spokes)*Math.PI*2;
        g.beginPath();
        g.moveTo(Math.cos(a)*R*0.14, Math.sin(a)*R*0.14);
        g.lineTo(Math.cos(a)*R*0.9,  Math.sin(a)*R*0.9);
        g.stroke();
      }
      g.restore();
    }
  }

  let W=0,H=0,DPR=1;
  function resize(){
    DPR=Math.min(window.devicePixelRatio||1,2);
    W=window.innerWidth; H=window.innerHeight;   // fullscreen background
    canvas.width=Math.max(2,Math.round(W*DPR)); canvas.height=Math.max(2,Math.round(H*DPR));
  }
  function parseAccent(c){
    if(!c) return null;
    let m=c.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if(m) return [parseInt(m[1],16),parseInt(m[2],16),parseInt(m[3],16)];
    m=c.match(/(\d+)\D+(\d+)\D+(\d+)/); if(m) return [+m[1],+m[2],+m[3]];
    return null;
  }
  function readAccent(){
    // While a preview is playing, hold the colour of the album that song belongs
    // to (window.__sdPlayAccent, set per playing track by wireTitle below) instead
    // of drifting with the home bento's For-You cycle. Fall back to the live bento
    // cover colour whenever audio is idle.
    const bus = window.__AUDIO_BUS;
    if(window.__sdPlayAccent && bus && bus.playing){ accent = window.__sdPlayAccent; return; }
    const scr=document.querySelector('.sd-live-bento .s-home-v3');
    const c = scr ? getComputedStyle(scr).getPropertyValue('--v3-accent').trim() : '';
    const rgb = parseAccent(c); if(rgb) accent = rgb;
  }
  // title → album accent map + a late-bound titlechange subscription. music.js only
  // tells us the *title* of the now-playing track, so we key album colours by title
  // and update the lock every time the player advances (incl. auto-advance / queue).
  window.__sdTitleAccent = window.__sdTitleAccent || {};
  window.__sdTitleImage  = window.__sdTitleImage  || {};   // title → album cover URL (for the sketch)
  function screenAlbum(){
    const scr = document.querySelector('.sd-live-bento .s-home-v3--review')
             || document.querySelector('.sd-live-bento .s-home-v3');
    return { scr, album:(scr && scr._album) || window.activeAlbum || window.featuredAlbum };
  }
  function accentFromScreen(){
    const { scr } = screenAlbum();
    const c = scr ? getComputedStyle(scr).getPropertyValue('--v3-accent').trim() : '';
    return parseAccent(c);
  }
  // Tag every track of the album currently on screen with that album's accent AND
  // cover URL, so when any of them plays the logo/sketch reflect the RIGHT album.
  // Called from the CD-tap (below) and the review tracklist (§4b). Returns the rgb.
  window.__sdMapAlbumAccent = function(tracks){
    const rgb = accentFromScreen(); if(!rgb || !tracks) return rgb;
    const img = screenAlbum().album && screenAlbum().album.image;
    tracks.forEach(t => { if(t && t.title){ window.__sdTitleAccent[t.title]=rgb; if(img) window.__sdTitleImage[t.title]=img; } });
    return rgb;
  };
  let _titleWired=false;
  function wireTitle(){
    if(_titleWired) return; const a=window.__MUSIC_API; if(!a || !a.on) return;
    _titleWired=true;
    a.on('titlechange', p => {
      const t = p && p.title;
      // null when the title isn't an album track we mapped (radio / uploads) →
      // readAccent falls back to the live bento colour.
      window.__sdPlayAccent = (t && window.__sdTitleAccent[t]) || null;
      window.__sdPlayImage  = (t && window.__sdTitleImage[t])  || null;   // playing album's cover → sketch
      setPermCircles(t);                             // some songs get permanent orbiting circles
    });
  }
  const rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;

  let rot=0, lastT=0;
  function frame(now){
    const dt=Math.min(0.05,(now-lastT)/1000||0.016); lastT=now;
    if(window.__AUDIO_BUS && window.__AUDIO_BUS.playing) _playClock += dt;   // motion clock — advances only while a preview plays
    if(playing && analyser){ updateFeatures(); publishBus(); }
    else {
      const bus = window.__AUDIO_BUS;
      if(bus && bus.playing){
        // React to Eric's vendored music player / radio — it owns the audio graph
        // and publishes the bus; the belt-drive logo just consumes it.
        features.bands.bass   = bus.bands.bass  ||0;
        features.bands.mid    = bus.bands.mid   ||0;
        features.bands.treble = bus.bands.treble||0;
        features.rms  = bus.rms ||0;
        features.kick = bus.kick||0; features.snare = bus.snare||0; features.hat = bus.hat||0;
        // punchy impulses from rising edges (same thresholds as updateFeatures)
        if(features.kick >0.6 && _prev.kick <=0.6) imp.kick=1;
        if(features.snare>0.55&& _prev.snare<=0.55) imp.snare=1;
        if(features.hat  >0.50&& _prev.hat  <=0.50) imp.hat=1;
        imp.kick*=0.90; imp.snare*=0.90; imp.hat*=0.92;
        _prev.kick=features.kick; _prev.snare=features.snare; _prev.hat=features.hat;
      } else {
        // true idle: no audio anywhere — ease the belt to rest
        for(const k of ['kick','snare','hat']) features[k]=Math.max(0,features[k]-DRUM_DECAY);
        imp.kick*=0.90; imp.snare*=0.90; imp.hat*=0.92;
        features.bands.bass=features.bands.mid=features.bands.treble=0; features.rms=0;
      }
    }
    wireTitle();                                 // late-bind the player's titlechange (once)
    if((_accentTick++ % 20)===0) readAccent();   // pick up the bento's cover colour as it cycles
    const bass=features.bands.bass||0, treb=features.bands.treble||0, rms=features.rms||0;

    // ── joystick + active look ──
    const j = window.__JOY || ZERO_JOY;
    const modeKey = MODES[mode] || 'gear';

    // fit box: square, positioned on the RIGHT of the fullscreen canvas (content
    // lives on the left), with room for the swarm + belt to breathe.
    // Machine lives in the free space to the RIGHT of the fixed ~544px content column,
    // so it never overlaps the songs/art (matters on narrower windows). §6 sketch uses
    // the same box so the two stay aligned.
    const CR=560, availW=Math.max(260, W-CR);
    const S=Math.min(availW, H)*0.62;
    const ox=(CR+availW/2) - S/2, oy=(H-S)/2;

    // big CD wheel — fixed anchor
    const cd = { cx:ox+CD.fx*S, cy:oy+CD.fy*S, r:CD.fr*S };
    // motor wheel — ORBITS the big wheel; the joystick drags it around (x) and
    // in/out (y), so the belt re-wraps live as you steer.
    const motAng  = MOT_REST_ANG + j.x*1.05 + _playClock*0.19;   // motor orbits ONLY while playing
    const orbitR  = MOT_REST_R*S * (1 + 0.16*j.y);
    const mot = { cx:cd.cx+Math.cos(motAng)*orbitR, cy:cd.cy+Math.sin(motAng)*orbitR, r:MOT.fr*S };
    const centerOf = wh => wh===CD ? cd : mot;

    // belt runs: CD sets the pace, motor spins faster (v = ω·r); joystick drives too
    const drive = 0.35 + 1.6*rms + 0.9*bass + 0.9*j.mag;
    rot += dt*drive;
    const rotMot = rot * (CD.fr/MOT.fr);

    // grow/shrink is BEAT-only now (no idle breathing — reserved for the beat)
    const hit = Math.max(imp.kick, bass*0.6);              // bass-aware "beat" for the visuals
    const expand = 0.10*bass + 0.14*imp.kick;
    const energy = Math.min(1, rms + 0.5*bass + imp.kick*0.6 + j.mag*0.4);

    // run the physics: CD anchored, motor springs home, babies fling on the beat
    simStep(dt, cd, mot, S, imp.kick, bass, energy, now);

    g.setTransform(DPR,0,0,DPR,0,0);
    g.clearRect(0,0,W,H);
    g.lineJoin='round'; g.lineCap='round';

    // ── belt = SMOOTHED convex hull of ALL bodies (radial profile eased each frame
    //    so it glides instead of jittering), held off them by a gap ──
    const beltGap = S*0.05 * (1 + 0.6*expand);
    updateBelt(beltHull(beltGap), cdBody.x, cdBody.y, 1-Math.exp(-10*dt));
    updateBubble(dt, cdBody.x, cdBody.y, S, drive, energy, beltGap,
                 playing || (window.__AUDIO_BUS && window.__AUDIO_BUS.playing));
    if(beltInit){
      const cx=cdBody.x, cy=cdBody.y, TWO=6.2831853;
      // RIGID belt outline — a real timing belt does not bulge, so the bubble rides
      // inside the belt channel (see bubblePoint) instead of deforming it
      g.beginPath();
      for(let i=0;i<=BELT_N;i++){ const ii=i%BELT_N, a=(ii/BELT_N)*TWO;
        const x=cx+Math.cos(a)*beltR[ii], y=cy+Math.sin(a)*beltR[ii];
        i===0?g.moveTo(x,y):g.lineTo(x,y); }
      g.closePath();
      g.fillStyle=rgba(accent, 0.04+0.06*hit); g.fill();
      g.shadowColor=rgba(accent, 0.55); g.shadowBlur=8+30*hit;
      g.strokeStyle=rgba(accent, 0.9); g.lineWidth=2.0+2.4*hit; g.stroke();
      g.shadowBlur=0;
    }

    // ── Delaunay mesh over the circle centres (c2.js) — a triangulated web that
    //    reshapes live as the bodies move; filled faintly for the overlap-accent look.
    //    Comes alive with the beat; barely there at rest. ──
    if(bodies.length>=3){
      const tris=delaunay(bodies.map(b=>({x:b.x,y:b.y})));
      const meshA = 0.10 + 0.55*energy, fillA = 0.02 + 0.05*hit;
      g.globalCompositeOperation='lighter'; g.lineJoin='round';
      for(const t of tris){
        g.beginPath(); g.moveTo(t.a.x,t.a.y); g.lineTo(t.b.x,t.b.y); g.lineTo(t.c.x,t.c.y); g.closePath();
        g.fillStyle=rgba(accent, fillA); g.fill();
        g.strokeStyle=rgba(accent, meshA); g.lineWidth=1+1.2*hit; g.stroke();
      }
      g.globalCompositeOperation='source-over';
    }

    // ── overlap accent: additive accent disks → where circles cross, accent blooms ──
    g.globalCompositeOperation='lighter';
    for(const b of bodies){
      const lifeK=b.kind==='baby'?Math.max(0,b.life):1;
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI*2);
      g.fillStyle=rgba(accent, (0.045+0.06*hit)*lifeK); g.fill();
    }
    g.globalCompositeOperation='source-over';

    // ── rings: plain circles; a fresh collision whitens + haloes them (flash) ──
    for(const b of bodies){
      const lifeK=b.kind==='baby'?Math.max(0,b.life):1;
      const col = b.flash>0.02 ? mix(accent, INK, Math.min(1,b.flash)) : accent;
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI*2);
      g.shadowColor=rgba(accent, 0.4+0.5*b.flash); g.shadowBlur=6+16*hit+24*b.flash;
      g.strokeStyle=rgba(col, 0.9*lifeK); g.lineWidth=(b.anchor?2.2:1.6)+1.6*hit+2.4*b.flash;
      g.stroke(); g.shadowBlur=0;
    }

    // ── belt bubble: eggs (outline targets), seeds (filled), impregnation bursts,
    //    and the bulge blob riding the belt ──
    drawBubble(cdBody.x, cdBody.y, hit);

    // CD spindle hole (a hole, not an inner line — keeps the record identity)
    g.beginPath(); g.arc(cdBody.x, cdBody.y, Math.max(3, cdBody.r*0.075), 0, Math.PI*2);
    g.fillStyle=rgba(INK,0.55); g.fill();

    // faint reticle echoing where the joystick points, while steering
    if(j.active){
      g.beginPath(); g.arc(cdBody.x+j.x*cdBody.r*0.55, cdBody.y+j.y*cdBody.r*0.55, 4, 0, Math.PI*2);
      g.strokeStyle=rgba(accent,0.7); g.lineWidth=1; g.stroke();
    }

    // loop while playing / audio is on / steering / a swarm is still settling, else per motion pref
    const busOn = window.__AUDIO_BUS && window.__AUDIO_BUS.playing;
    if(playing || busOn || j.active || j.mag>0.02 || bodies.length>2 || !reduce) raf=requestAnimationFrame(frame);
  }

  // beat bars — A-weighted log bands, kick-boosted, low strip along the bottom
  const NBARS=40; let barSmooth=new Float32Array(NBARS);
  function drawBars(){
    const sr=actx?.sampleRate||44100, binHz=sr/analyser.fftSize;
    const lo=40, hi=12000;
    const stripH=Math.min(H*0.34, 150), y0=H, bw=W/NBARS;
    for(let i=0;i<NBARS;i++){
      const f0=lo*Math.pow(hi/lo, i/NBARS), f1=lo*Math.pow(hi/lo,(i+1)/NBARS);
      let i0=Math.round(f0/binHz), i1=Math.max(i0+1,Math.round(f1/binHz)); let m=0,c=0;
      for(let b=i0;b<=i1 && b<dataFreq.length;b++){ m+=dataFreq[b]; c++; }
      let v=(c?m/c:0)/255; v=Math.pow(v,1.4)*(1+1.1*imp.kick);
      barSmooth[i] += (v-barSmooth[i]) * 0.4;
      const bh=Math.min(stripH, barSmooth[i]*stripH);
      const x=i*bw;
      const grad=g.createLinearGradient(0,y0,0,y0-bh);
      grad.addColorStop(0, rgba(accent,0.15)); grad.addColorStop(1, rgba(accent,0.75));
      g.fillStyle=grad; g.fillRect(x+bw*0.18, y0-bh, bw*0.64, bh);
    }
  }

  async function play(album){
    if(!album) return;
    ensureAudio();
    try{ ensureCtx(); if(actx.state==='suspended') actx.resume(); }catch(e){ return; }
    try{ if(typeof silentClipUrl==='function'){ audio.src=silentClipUrl(); const p0=audio.play(); if(p0&&p0.catch) p0.catch(()=>{}); } }catch(e){}
    let url=null; try{ url=await window.fetchPreviewUrl(album); }catch(e){}
    if(!url){ console.warn('[viz] no preview for', album && album.album); stop(); return; }
    audio.src=url;
    try{ await audio.play(); }catch(e){ console.warn('[viz] play blocked', e); stop(); return; }
    playing=true; readAccent(); resize(); logo.classList.add('is-playing');
    lastT=performance.now(); cancelAnimationFrame(raf); raf=requestAnimationFrame(frame);
  }
  function stop(){
    playing=false; if(audio){ try{ audio.pause(); }catch(e){} }
    logo.classList.remove('is-playing');
    if(window.__AUDIO_BUS) window.__AUDIO_BUS.playing=false;
    // don't kill the loop — drop back to the idle belt-drive logo
    lastT=performance.now(); cancelAnimationFrame(raf); raf=requestAnimationFrame(frame);
  }
  function toggle(album){ playing ? stop() : play(album); }

  window.addEventListener('resize', resize);

  // Mount: the belt-drive machine is the resting home logo — start it idling now.
  readAccent(); resize();
  lastT=performance.now(); raf=requestAnimationFrame(frame);

  // Cache-first: the resolver (tools/resolve-previews.js) pre-baked every rotation
  // album's full tracklist into window.__PREVIEW_CATALOG (vendor/previews.js), so a
  // CD tap makes ZERO third-party calls — the scalable "resolve once, serve to
  // everyone" pattern (a static file now; a Supabase read later). Returns null for
  // uncached albums so the live lookup below can still handle them.
  function catalogTracks(album){
    const cat = window.__PREVIEW_CATALOG;
    if(!cat || !album) return null;
    const norm = s => (s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
    const entry = cat[norm(album.artist)+'|'+norm(album.album)];
    if(!(entry && entry.tracks && entry.tracks.length)) return null;
    // iTunes preview URLs never expire; Deezer ones carry an `hdnea=exp=<unix>`
    // token that rotates. Drop any already-expired track so we never queue a dead
    // URL (silent playback) — if that empties the entry, return null so the caller
    // falls back to a live lookup (fetchAlbumPreviews) instead.
    const now = Date.now()/1000;
    const live = entry.tracks.filter(t => {
      if(!t.previewUrl) return false;                 // no preview → drop (no dead play button)
      const m = /[?&]exp=(\d+)/.exec(t.previewUrl||'');
      return !m || (+m[1] > now + 30);
    });
    return live.length ? live.map(t => ({ title:t.title, src:t.previewUrl, artist: album.artist })) : null;
  }

  // Live fallback for uncached albums. DEEZER FIRST (broad catalogue, cleaner
  // matching), then iTunes. Both require a CONFIDENT artist+album match — if none
  // is found we return [] (the review keeps its placeholder rows) instead of
  // grabbing a wrong album's tracklist. `_norm` strips punctuation/case so
  // "10,000 gecs" == "10000 gecs" etc.
  const _norm = s => (s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const _looseMatch = (aTitle, aArtist, wantAlbum, wantArtist) => {
    const t=_norm(aTitle), r=_norm(aArtist), na=_norm(wantAlbum), nr=_norm(wantArtist);
    const albumOk = t && na && (t===na || t.includes(na) || na.includes(t));
    const artistOk = r && nr && (r===nr || r.includes(nr) || nr.includes(r));
    return albumOk && artistOk;
  };
  async function fetchFromDeezer(album){
    try{
      const strict = encodeURIComponent(`artist:"${album.artist}" album:"${album.album}"`);
      let res = await window.jsonp(`https://api.deezer.com/search/album?q=${strict}&limit=6&output=jsonp`);
      let list = (res && res.data) || [];
      if(!list.length){                                    // strict field-search empty → loose
        res = await window.jsonp(`https://api.deezer.com/search/album?q=${encodeURIComponent(album.artist+' '+album.album)}&limit=10&output=jsonp`);
        list = (res && res.data) || [];
      }
      const na=_norm(album.album), nr=_norm(album.artist);
      const artistOk = a => { const r=_norm(a.artist && a.artist.name); return r && nr && (r.includes(nr)||nr.includes(r)); };
      const pick = list.find(a => _norm(a.title)===na && artistOk(a))     // prefer EXACT album title
                || list.find(a => _looseMatch(a.title, a.artist && a.artist.name, album.album, album.artist));
      if(!pick || !pick.id) return [];                     // no confident match → give up (no wrong songs)
      const td = await window.jsonp(`https://api.deezer.com/album/${pick.id}/tracks?limit=100&output=jsonp`);
      return ((td && td.data) || [])
        .filter(t => t.preview)
        .map(t => ({ title: t.title || 'track', src: t.preview, artist: (t.artist && t.artist.name) || album.artist, deezerId: t.id }));
    }catch(e){ return []; }
  }
  async function fetchFromITunes(album){
    try{
      const term = encodeURIComponent((album.artist||'') + ' ' + (album.album||''));
      const ad = await window.jsonp(`https://itunes.apple.com/search?term=${term}&entity=album&limit=8`);
      const results = (ad && ad.results) || [];
      const na=_norm(album.album), nr=_norm(album.artist);
      const pick = results.find(a => _norm(a.collectionName)===na && _norm(a.artistName).includes(nr))  // prefer exact
                || results.find(a => _looseMatch(a.collectionName, a.artistName, album.album, album.artist));
      if(!pick || !pick.collectionId) return [];           // require a confident match (no results[0] fallback)
      const sd = await window.jsonp(`https://itunes.apple.com/lookup?id=${pick.collectionId}&entity=song&limit=100`);
      return ((sd && sd.results) || [])
        .filter(s => s.wrapperType==='track' && s.previewUrl)
        .sort((a,b)=> (a.trackNumber||0)-(b.trackNumber||0))
        .map(s => ({ title: s.trackName || 'track', src: s.previewUrl, artist: s.artistName || album.artist }));
    }catch(e){ return []; }
  }
  async function fetchAlbumPreviews(album){
    if(typeof window.jsonp !== 'function' || !album) return [];
    const dz = await fetchFromDeezer(album);
    if(dz.length) return dz;
    return await fetchFromITunes(album);
  }

  // Shared with §4b (the review tracklist play buttons): both the CD tap and a
  // per-song play button feed the same single player, so we track which album is
  // currently queued on a window global instead of a private closure var. That
  // way tapping the CD after playing a song from the list (or vice-versa) knows
  // the queue is already loaded and just toggles / jumps instead of reloading.
  window.__sdQueuedAlbumKey = window.__sdQueuedAlbumKey || null;
  const albumKey = a => a && (a.id || a.album);
  // Expose the preview resolvers so §4b can build the review tracklist from the
  // exact same source the CD queue uses (real titles map 1:1 to queue indices).
  window.__sdCatalogTracks = catalogTracks;
  window.__sdFetchAlbumPreviews = fetchAlbumPreviews;

  // Trigger: tap the CD in the bento → APPEND the whole album's song previews (in
  // order) to the BOTTOM of the shared player's queue, so tapping CD after CD
  // stacks albums into one preview list (dedupe by src, capped at 20 by the
  // player). The playlist panel lists every song so you can play any one on its
  // own. Single audio element = the transport's pause button controls it all.
  // Capture phase because the app's onCdTap calls stopPropagation. Tapping a CD
  // whose album is already fully queued adds nothing → toggle play/pause instead.
  document.addEventListener('click', async (e)=>{
    const cd = e.target.closest && e.target.closest('.sd-live-bento .v3-cd');
    if(!cd) return;
    const api = window.__MUSIC_API;
    const album = (window.currentBentoAlbum && window.currentBentoAlbum()) || window.activeAlbum;
    if(!album || !api) return;
    const key = albumKey(album);
    const songs = catalogTracks(album) || await fetchAlbumPreviews(album);
    if(!songs.length){ console.warn('[viz] no previews for', album && album.album); return; }
    window.__sdMapAlbumAccent(songs);            // tag these titles with this album's colour
    let added = 0;
    if(api.appendQueue)      added = await api.appendQueue(songs, true);
    else if(api.setQueue){   await api.setQueue(songs, true); added = songs.length; }
    else if(api.playURL)     api.playURL(songs[0].src, songs[0].title);
    const full = (api.getPlaylist ? api.getPlaylist().length : 0) >= 20;
    if(added === 0){
      // Nothing appended: either the queue is full, or this album is already all
      // there → in that case treat the tap as a transport play/pause toggle.
      if(full) window.__sdToast && window.__sdToast('Queue full — 20 songs max');
      else if(api.toggle) api.toggle();
    } else if(full && added < songs.length){
      window.__sdToast && window.__sdToast('Queue full — 20 songs max');  // rest of album dropped
    }
    window.__sdQueuedAlbumKey = key;
  }, true);
})();

/* ---------- 4b. Review tracklist — per-song play buttons ----------
   In the fullscreen review state the left tracklist was placeholder rows
   (seeded fake titles, whole row = "log this song") with no way to hear a
   track. This module upgrades that list, for any album we have real previews
   for, into a playable tracklist:
     • Rebuilds each .v3-song-row from the SAME catalog the CD queue uses
       (window.__sdCatalogTracks), so the visible title matches the audio and
       row index i === queue index i.
     • Adds a play/pause control at the head of each row. Clicking it routes
       through the one vendored player (__MUSIC_API): if this album is already
       the loaded queue we just setTrackIndex(i) (or toggle if it's the active
       row); otherwise we load the album queue once, then jump to i. Single
       audio authority preserved — the transport pause still governs it all.
     • The rest of the row keeps its original behaviour (openSongLog / rate).
   The engine (vendor/sd-app.js) stays verbatim; we decorate its output via a
   MutationObserver instead of editing populateSongList. Albums with no cached
   previews fall through untouched (the placeholder rows remain). */
(function reviewSongPlay(){
  const bento = document.querySelector('.sd-live-bento');
  if(!bento) return;

  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.2v14H7zM13.8 5H17v14h-3.2z"/></svg>';

  // Per-review-screen state: the catalog tracks we rendered + the album key they
  // belong to. Keyed off the .v3-rev-songs-scroll element via a WeakMap so each
  // screen (there can be a couple of home shells) tracks independently.
  const state = new WeakMap();
  let apiWired = false;

  function api(){ return window.__MUSIC_API; }

  // Late-bind the player events once (music.js loads as a module AFTER main.js).
  // 'titlechange' fires on every track change (incl. auto-advance on 'ended') and
  // carries the new title — the only signal we get for "which song is current",
  // since there's no index event. 'state' fires on play/pause. One subscription
  // keeps currentTitle and the row paint in lockstep (no cross-listener race).
  let currentTitle = '';
  function wireApi(){
    if(apiWired) return; const a = api(); if(!a || !a.on) return;
    apiWired = true;
    a.on('titlechange', p => { currentTitle = (p && p.title) || ''; paintRows(); });
    a.on('state', paintRows);
    a.on('playlistchange', paintRows);
  }

  function isPlaying(){
    const b = window.__AUDIO_BUS; return !!(b && b.playing);
  }

  function paintRows(){
    bento.querySelectorAll('.v3-rev-songs-scroll[data-sdwired] .v3-song-row').forEach(row=>{
      // Active = this row's song is the one currently loaded in the player. Match
      // by title: the review only ever lists THIS album's real titles, so a title
      // hit means this album's song is playing (whether it got there via a single
      // "add" or the CD's whole-album queue).
      const active = row.dataset.title && row.dataset.title === currentTitle;
      const playing = active && isPlaying();
      row.classList.toggle('sd-song--active', !!active);
      const btn = row.querySelector('.sd-song-play');
      if(btn){
        btn.classList.toggle('is-playing', !!playing);
        btn.innerHTML = playing ? PAUSE : PLAY;
        btn.setAttribute('aria-label', (playing?'Pause ':'Play ') + (row.dataset.title||'track'));
      }
    });
  }

  // Miniature rating-distribution bar graph for one song row — a thin, small echo of
  // the album histogram at the top of the review. There is no real per-song review data,
  // so we synthesize a stable bell curve seeded by the song title and peaked at that
  // row's own rating (mirrors the engine's ratingSpreadFor). Inserted between the song
  // length (.v3-song-dur) and the rating number (.v3-song-rate).
  function sdSongHist(row){
    if(row.querySelector('.sd-song-hist')) return;
    const rateEl = row.querySelector('.v3-song-rate');
    const durEl  = row.querySelector('.v3-song-dur');
    if(!rateEl) return;
    const rating = parseFloat(rateEl.textContent) || 4;
    const seedStr = (row.querySelector('.v3-song-title')||{}).textContent || String(rating);
    let s = 0; for(let k=0;k<seedStr.length;k++) s = (s*31 + seedStr.charCodeAt(k)) >>> 0;
    const rnd = () => { s = (s*1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const peak = Math.min(10, Math.max(1, Math.round(rating*2)));
    const w = [];
    for(let i=1;i<=10;i++){
      const d = i - peak; let v = Math.exp(-(d*d)/5.5) * (0.6 + rnd()*0.75);
      if(i<=2) v *= 0.35 + rnd()*0.3;
      w.push(v);
    }
    const max = Math.max(...w) || 1;
    const hist = document.createElement('span');
    hist.className = 'sd-song-hist'; hist.setAttribute('aria-hidden','true');
    hist.innerHTML = w.map(v => `<span style="height:${Math.round(Math.max(0.06, v/max)*100)}%"></span>`).join('');
    row.insertBefore(hist, rateEl);                    // sits between .v3-song-dur and .v3-song-rate
    if(durEl) row.insertBefore(durEl, hist);           // ensure order: … length · histogram · rating
  }

  // Rebuild one song-list <div.v3-rev-songs-scroll> from real catalog tracks.
  async function decorate(scroll){
    if(scroll.dataset.sdwired) return;                 // already done / in-flight this render
    scroll.dataset.sdwired = '1';                      // claim early (the fallback fetch is async)
    const screen = scroll.closest('.app-screen, .s-home-v3');
    const album = (screen && screen._album) || window.featuredAlbum;
    if(!album) return;
    let tracks = (window.__sdCatalogTracks && window.__sdCatalogTracks(album)) || null;
    if(!tracks || !tracks.length){                     // uncached (most of the 146) → live iTunes lookup
      try{ tracks = window.__sdFetchAlbumPreviews ? await window.__sdFetchAlbumPreviews(album) : []; }catch(e){ tracks=[]; }
    }
    if(!scroll.isConnected) return;                    // review closed/re-rendered during the await
    if(!tracks || !tracks.length) return;              // truly nothing → leave placeholder rows

    window.__sdMapAlbumAccent && window.__sdMapAlbumAccent(tracks);  // lock colour to reviewed album
    const key = album.id || album.album;
    busy = true;
    // DECORATE the engine's existing rows in place — do NOT rebuild them (that dropped
    // the song length + review rating). Per row: update the title to the real preview
    // title, tag data-i/data-title, and PREPEND a play control. Keep .v3-song-dur /
    // .v3-song-rate exactly as the engine rendered them.
    [...scroll.querySelectorAll('.v3-song-row')].forEach((row, i) => {
      row.onclick = null; row.removeAttribute('onclick'); row.style.cursor='default';   // clicking a song does nothing (no giant-vinyl log sheet)
      sdSongHist(row);                                 // tiny rating-spread bar graph between length + rating
      const t = tracks[i];
      if(!t || !t.src) return;                         // no preview for this row → leave it plain (no play button)
      row.classList.add('sd-song');
      row.dataset.i = String(i);
      row.dataset.title = t.title;
      const titleEl = row.querySelector('.v3-song-title');
      if(titleEl) titleEl.textContent = t.title;       // real preview title (was a placeholder)
      if(!row.querySelector('.sd-song-play')){
        const btn = document.createElement('span');
        btn.className = 'sd-song-play'; btn.setAttribute('role','button'); btn.tabIndex = 0;
        btn.setAttribute('aria-label', 'Play ' + t.title); btn.innerHTML = PLAY;
        btn.addEventListener('click',   e => { e.stopPropagation(); window.__sdPlaySong(btn); });
        btn.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); e.stopPropagation(); window.__sdPlaySong(btn); } });
        row.insertBefore(btn, row.firstChild);
      }
    });
    state.set(scroll, { key, tracks });
    busy = false;
    wireApi();      // hook player events now so an already-playing track lights up
    paintRows();
  }

  function _esc(s){ return String(s==null?'':s).replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }
  function _attr(s){ return _esc(s).replace(/"/g,'&quot;'); }

  // Per-song "add": clicking one song adds ONLY that song to the preview queue
  // and plays it — it does NOT load the rest of the album (that's the CD's job,
  // §4). Clicking the song that's already playing toggles pause/resume.
  window.__sdPlaySong = async function(btn){
    const row = btn.closest('.v3-song-row');
    const scroll = btn.closest('.v3-rev-songs-scroll');
    const st = scroll && state.get(scroll);
    const a = api();
    if(!row || !st || !a) return;
    wireApi();
    const i = +row.dataset.i || 0;
    const track = st.tracks[i];
    if(!track) return;

    // Same song already loaded → pause/resume instead of re-adding.
    if(track.title === currentTitle){ a.toggle && a.toggle(); setTimeout(paintRows, 60); return; }

    // Hand-adding a song means the queue is no longer a pristine whole album, so
    // drop the CD's album key — a later CD tap should rebuild the full album.
    window.__sdQueuedAlbumKey = null;
    // Add the song to the preview playlist rather than hijacking playback: only
    // auto-start it when nothing is queued yet (so the very first click is audible).
    // If something's already playing, this just stacks behind it — build a playlist
    // of previews; it plays when the queue reaches it.
    if(a.addTrack){
      const pl = a.getPlaylist ? a.getPlaylist() : [];
      if(!pl.some(t => t.src === track.src) && pl.length >= 20){
        window.__sdToast && window.__sdToast('Queue full — 20 songs max');
        return;
      }
      const startNow = !pl.length;
      await a.addTrack({ id:'song_'+st.key+'_'+i, title:track.title, src:track.src, artist:track.artist }, startNow);
    }
    else if(a.playURL) a.playURL(track.src, track.title);   // fallback for older player
    // currentTitle updates via the titlechange subscription; repaint shortly after.
    setTimeout(paintRows, 80);
  };

  // Watch the bento for review renders. populateSongList writes a fresh
  // .v3-rev-songs-scroll each time review opens (no marker), so we catch every
  // (re)render; `busy` guards our own innerHTML writes from re-triggering us.
  let busy = false;
  const mo = new MutationObserver(()=>{
    if(busy) return;
    bento.querySelectorAll('.s-home-v3--review .v3-rev-songs-scroll:not([data-sdwired])')
         .forEach(decorate);
  });
  mo.observe(bento, { childList:true, subtree:true });
  // In case review is already open at boot.
  bento.querySelectorAll('.s-home-v3--review .v3-rev-songs-scroll:not([data-sdwired])').forEach(decorate);
})();

/* ---------- 4c. Accountless review form (slide-out, right of the bento) --------
   The homepage fullscreen review's "Review, rate, log" CTA opens a slide-out form
   to the RIGHT of the bento instead of the app's log sheet — so people can leave a
   review WITHOUT an account (to test the service). It collects: an optional name,
   an album vinyl-rating (half steps), an optional written review, and per-song
   vinyl ratings (no per-song text). Submit is disabled until at least one vinyl
   rating exists (album OR any song) — a text review alone won't enable it. The CTA
   goes into an active (gold) state while the form is open; the vinyls + submit take
   the album's accent colour (the subtle accent shift). Engine stays verbatim — this
   is main.js decoration; styles live in style.css. No backend yet: submit toasts +
   logs + stashes to localStorage. "Friends listened to this" is hidden via CSS. */
(function reviewForm(){
  const bento = document.querySelector('.sd-live-bento');
  if(!bento) return;

  // ── vinyl half-step rater (0 / .5 / 1 … 5) ──
  function makeRater(onChange){
    const el = document.createElement('div');
    el.className = 'sd-vr';
    for(let i=0;i<5;i++){ const s=document.createElement('span'); s.className='sd-vr-slot'; el.appendChild(s); }
    let value = 0;
    function paint(v){
      [...el.children].forEach((s,idx)=>{
        const n=idx+1;
        s.className = 'sd-vr-slot ' + (v>=n ? 'is-full' : v>=n-0.5 ? 'is-half' : 'is-empty');
      });
    }
    function valAt(e){
      const r=el.getBoundingClientRect(), slotW=r.width/5;
      let idx=Math.floor((e.clientX-r.left)/slotW); idx=Math.max(0,Math.min(4,idx));
      const within=((e.clientX-r.left)-idx*slotW)/slotW;
      // half fills the first 65% of a vinyl, full only past 65% — nicer to land a half
      return idx + (within<0.65 ? 0.5 : 1);
    }
    el.addEventListener('click', e=>{ const v=valAt(e); value=(v===value?0:v); paint(value); onChange&&onChange(); });
    el.addEventListener('mousemove', e=> paint(valAt(e)));
    el.addEventListener('mouseleave', ()=> paint(value));
    paint(0);
    return { el, get:()=>value, set(v){ value=v; paint(v); } };
  }

  let panel=null, nameInput, textArea, songsWrap, submitBtn, titleEl, albumRater;
  let songRaters=[], curAlbum=null, curCta=null;

  // parse "#rrggbb" or "r,g,b" → [r,g,b] (the album's --v3-accent)
  function parseAccent(c){
    if(!c) return null;
    let m=c.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if(m) return [parseInt(m[1],16),parseInt(m[2],16),parseInt(m[3],16)];
    m=c.match(/(\d+)\D+(\d+)\D+(\d+)/); if(m) return [+m[1],+m[2],+m[3]];
    return null;
  }

  function build(){
    panel = document.createElement('div');
    panel.className = 'sd-review-form';
    panel.innerHTML =
      '<div class="sd-rf-head"><div class="sd-rf-title">Leave a review</div>'+
        '<button class="sd-rf-close" type="button" aria-label="Close review">×</button></div>'+
      '<div class="sd-rf-top">'+
        '<label class="sd-rf-field"><span class="sd-rf-lbl">Name</span>'+
          '<input class="sd-rf-name" type="text" maxlength="40" placeholder="Optional"></label>'+
        '<div class="sd-rf-field sd-rf-field--album"><span class="sd-rf-lbl">Album rating</span>'+
          '<div class="sd-rf-album-rate"></div></div>'+
        '<label class="sd-rf-field"><span class="sd-rf-lbl">Your review</span>'+
          '<textarea class="sd-rf-text" rows="3" maxlength="600" placeholder="Optional"></textarea></label>'+
      '</div>'+
      '<div class="sd-rf-songs-sec"><span class="sd-rf-lbl">Rate songs</span>'+
        '<div class="sd-rf-songs"></div></div>'+
      '<div class="sd-rf-foot">'+
        '<button class="sd-rf-submit" type="button" disabled>Submit review</button>'+
      '</div>';
    document.body.appendChild(panel);
    nameInput = panel.querySelector('.sd-rf-name');
    textArea  = panel.querySelector('.sd-rf-text');
    songsWrap = panel.querySelector('.sd-rf-songs');
    submitBtn = panel.querySelector('.sd-rf-submit');
    titleEl   = panel.querySelector('.sd-rf-title');
    albumRater = makeRater(refreshValidity);
    panel.querySelector('.sd-rf-album-rate').appendChild(albumRater.el);
    panel.querySelector('.sd-rf-close').addEventListener('click', close);
    submitBtn.addEventListener('click', submit);
    window.addEventListener('resize', position);
  }

  let songsToken = 0;   // bumped per buildSongs() call — guards async album swaps

  // Lay down one half-vinyl rater per track, then re-apply this album's saved
  // song-draft ratings (rows may have arrived async, after retarget's own restore).
  function renderSongRaters(album, tracks){
    songsWrap.innerHTML=''; songRaters=[];
    tracks.forEach(t=>{
      const row=document.createElement('div'); row.className='sd-rf-song';
      const name=document.createElement('div'); name.className='sd-rf-song-name'; name.textContent=t.title;
      const r=makeRater(refreshValidity);
      row.appendChild(name); row.appendChild(r.el);
      songsWrap.appendChild(row);
      songRaters.push({ title:t.title, rater:r });
    });
    const d = drafts.get(dkey(album));
    if(d) songRaters.forEach(s=>{ if(d.songs[s.title]!=null) s.rater.set(d.songs[s.title]); });
    refreshValidity();
  }

  function buildSongs(album){
    songsWrap.innerHTML=''; songRaters=[];
    const token = ++songsToken;
    // Cached catalogue first (zero network) …
    const cached = (window.__sdCatalogTracks && window.__sdCatalogTracks(album)) || [];
    if(cached.length){ renderSongRaters(album, cached); return; }
    // … else the SAME live Deezer→iTunes lookup §4b uses for the left tracklist,
    // so uncached albums get real song raters instead of "No song list yet".
    songsWrap.innerHTML='<div class="sd-rf-nosongs">Loading songs…</div>';
    Promise.resolve(window.__sdFetchAlbumPreviews ? window.__sdFetchAlbumPreviews(album) : [])
      .then(tracks=>{
        if(token!==songsToken) return;   // album changed mid-fetch — drop stale result
        if(!tracks || !tracks.length){ songsWrap.innerHTML='<div class="sd-rf-nosongs">No song list for this album yet.</div>'; return; }
        renderSongRaters(album, tracks);
      })
      .catch(()=>{ if(token===songsToken) songsWrap.innerHTML='<div class="sd-rf-nosongs">No song list for this album yet.</div>'; });
  }

  function anyRating(){ return (albumRater.get()>0) || songRaters.some(s=>s.rater.get()>0); }
  function refreshValidity(){ submitBtn.disabled = !anyRating(); }

  function position(){
    if(!panel || !panel.classList.contains('is-open')) return;
    const r=bento.getBoundingClientRect(), gap=16;
    let w=Math.min(r.width, 460);
    let left=r.right+gap;
    if(left + w > window.innerWidth - 12) w = Math.max(280, window.innerWidth - 12 - left);
    panel.style.left=left+'px';
    panel.style.top=r.top+'px';
    panel.style.width=w+'px';
    // Fixed height = the bento's fullscreen-review height (the songs list scrolls
    // inside; few songs → empty space, many → scroll). Clamp to the viewport.
    const maxH = window.innerHeight - r.top - 12;
    panel.style.height = Math.min(r.height, maxH) + 'px';
  }

  // Per-album session drafts (in-memory only → kept while you browse albums, lost on
  // page reload). Keyed by album so swiping away and back restores what you'd entered.
  const drafts = new Map();
  const dkey = a => a ? (a.id || a.album) : null;
  let pollId = 0;

  function applyAccent(screen){
    const acc = parseAccent(screen ? getComputedStyle(screen).getPropertyValue('--v3-accent').trim() : '');
    if(acc) panel.style.setProperty('--vr-fill', 'rgb('+acc[0]+','+acc[1]+','+acc[2]+')');
    else panel.style.removeProperty('--vr-fill');
  }

  // Snapshot the current form into the draft map (so returning to this album restores it).
  function captureDraft(){
    if(!curAlbum) return;
    drafts.set(dkey(curAlbum), {
      name: nameInput.value, albumRating: albumRater.get(), text: textArea.value,
      songs: Object.fromEntries(songRaters.map(s=>[s.title, s.rater.get()]))
    });
  }

  // Point the form at `album`: rebuild the song list, restore its saved draft (else
  // blank), recolour to the album's accent, update the title.
  function retarget(album, screen){
    curAlbum = album;
    buildSongs(album);
    const d = drafts.get(dkey(album));
    nameInput.value = d ? d.name : '';
    textArea.value  = d ? d.text : '';
    albumRater.set(d ? d.albumRating : 0);
    // song ratings are restored by renderSongRaters (handles the async lookup path)
    applyAccent(screen);
    titleEl.textContent = album ? ('Review · ' + album.album) : 'Leave a review';
    refreshValidity();
  }

  // While open, follow whichever album the bento shows — a swipe / "next" re-points
  // setMainAlbum's screenEl._album, so we poll it and, on a change, stash the old
  // album's draft and load the new one.
  function curScreen(){ return bento.querySelector('.s-home-v3--review') || bento.querySelector('.s-home-v3'); }
  function pollAlbum(){
    const screen = curScreen();
    const now = screen && screen._album;
    if(now && dkey(now)!==dkey(curAlbum)){ captureDraft(); retarget(now, screen); position(); }
  }

  function open(cta){
    if(!panel) build();
    const screen = cta.closest('.app-screen, .s-home-v3') || curScreen();
    curCta = cta;
    retarget((screen && screen._album) || window.activeAlbum || window.featuredAlbum, screen);
    cta.classList.add('is-active');
    panel.classList.add('is-open');
    position();
    clearInterval(pollId); pollId = setInterval(pollAlbum, 300);
  }
  function close(){
    captureDraft();                       // keep this album's draft for the session
    clearInterval(pollId); pollId = 0;
    if(panel) panel.classList.remove('is-open');
    if(curCta) curCta.classList.remove('is-active');
    curCta = null;
  }
  function toggle(cta){
    if(panel && panel.classList.contains('is-open') && curCta===cta) close();
    else open(cta);
  }

  function submit(){
    if(!anyRating()) return;
    const payload = {
      album:  curAlbum ? curAlbum.album  : null,
      artist: curAlbum ? curAlbum.artist : null,
      name:   nameInput.value.trim() || 'Anonymous',
      albumRating: albumRater.get() || null,
      text:   textArea.value.trim() || null,
      songs:  songRaters.filter(s=>s.rater.get()>0).map(s=>({ title:s.title, rating:s.rater.get() })),
      at: new Date().toISOString()
    };
    console.log('[review] submitted', payload);
    try{ const k='sd_reviews'; const arr=JSON.parse(localStorage.getItem(k)||'[]'); arr.push(payload); localStorage.setItem(k, JSON.stringify(arr)); }catch(e){}
    drafts.delete(dkey(curAlbum));         // submitted → clear its session draft
    window.__sdToast && window.__sdToast('Review saved — thanks!');
    clearInterval(pollId); pollId = 0;     // close WITHOUT re-capturing the cleared draft
    if(panel) panel.classList.remove('is-open');
    if(curCta) curCta.classList.remove('is-active');
    curCta = null;
  }

  // Intercept the engine's review CTA (its inline onclick=openLogSheet). Capture
  // phase + stopImmediatePropagation so the app's log sheet never opens; we open
  // our slide-out form instead.
  document.addEventListener('click', e=>{
    const cta = e.target.closest && e.target.closest('.sd-live-bento .v3-rev-cta');
    if(!cta) return;
    e.preventDefault(); e.stopImmediatePropagation();
    toggle(cta);
  }, true);

  // Close + keep aligned as the review state changes; drop the form when review exits.
  const mo=new MutationObserver(()=>{
    if(!panel || !panel.classList.contains('is-open')) return;
    if(!bento.querySelector('.s-home-v3--review')) close();
    else position();
  });
  mo.observe(bento, { attributes:true, childList:true, subtree:true, attributeFilter:['class'] });
})();

/* ---------- 5. Hero-fx controller dock — joystick + mode dots ----------
   The little "ARGOS-style" controller (ported from Eric's portfolio) that steers
   the hero visual and switches between its looks. Two publishers, cleanly
   decoupled from the effect:
     • window.__JOY  = { x, y, mag, dir, active }  — updated live while dragging.
     • window.__HERO_FX.setMode(i)                 — called when a dot is tapped.
   It reads window.__HERO_FX.modes to build its dots, so the day a second effect
   is added, its looks appear here automatically. Styled to the Spindeck palette
   (gold accent, Space Mono labels). Placed on the right edge, by the machine. */
(function heroFxDock(){
  const fx = window.__HERO_FX;
  if(!fx || !document.querySelector('.hero-col--machine .hero-logo')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const GOLD='#e8a83c', INK='#e8e2d6';
  const css = document.createElement('style');
  css.textContent = `
    #hero-fx-dock{ position:fixed; right:24px; top:50%; transform:translateY(-50%); z-index:950;
      display:flex; flex-direction:column; align-items:center; gap:12px;
      user-select:none; -webkit-user-select:none; touch-action:none; }
    #hero-fx-dock .fx-label{ font-family:'Space Mono',ui-monospace,monospace;
      font-size:10px; letter-spacing:.14em; text-transform:uppercase;
      color:rgba(232,226,214,.5); }
    #hero-fx-dock .fx-label b{ color:${GOLD}; font-weight:400; }
    #fx-joy{ position:relative; width:118px; height:118px; border-radius:16px;
      background:rgba(26,26,34,.55); border:1px solid rgba(232,168,60,.22);
      backdrop-filter:blur(7px); -webkit-backdrop-filter:blur(7px);
      box-shadow:0 2px 14px rgba(0,0,0,.28); overflow:hidden; cursor:grab;
      touch-action:none; }
    #fx-joy .fx-cross{ position:absolute; background:rgba(232,226,214,.12); pointer-events:none; }
    #fx-joy .fx-cross.h{ left:8px; right:8px; top:50%; height:1px; transform:translateY(-.5px); }
    #fx-joy .fx-cross.v{ top:8px; bottom:8px; left:50%; width:1px; transform:translateX(-.5px); }
    #fx-joy .fx-ring{ position:absolute; inset:16px; border-radius:50%;
      border:1px dashed rgba(232,168,60,.18); pointer-events:none; }
    #fx-joy .fx-knob{ position:absolute; left:50%; top:50%; width:26px; height:26px;
      margin:-13px 0 0 -13px; border-radius:50%;
      background:radial-gradient(circle at 35% 30%, #fff, ${INK} 70%);
      border:1px solid rgba(232,168,60,.5);
      box-shadow:0 2px 8px rgba(0,0,0,.35), 0 0 10px rgba(232,168,60,.25);
      transition:transform 180ms ease; will-change:transform; }
    #fx-dots{ display:flex; gap:11px; align-items:center; padding:8px 12px;
      background:rgba(26,26,34,.55); border:1px solid rgba(232,168,60,.22);
      border-radius:999px; backdrop-filter:blur(7px); -webkit-backdrop-filter:blur(7px); }
    #fx-dots button{ width:13px; height:13px; padding:0; border-radius:50%;
      background:transparent; border:1px solid rgba(232,226,214,.55); cursor:pointer;
      transition:transform .16s ease, background .16s ease, border-color .16s ease; }
    #fx-dots button:hover{ border-color:${GOLD}; }
    #fx-dots button.is-active{ background:${GOLD}; border-color:${GOLD}; transform:scale(1.28);
      box-shadow:0 0 10px rgba(232,168,60,.5); }
    @media (max-width:900px){ #hero-fx-dock{ display:none; } }
  `;
  document.head.appendChild(css);

  const dock = document.createElement('div'); dock.id='hero-fx-dock';
  const label = document.createElement('div'); label.className='fx-label';
  const joyEl = document.createElement('div'); joyEl.id='fx-joy';
  joyEl.innerHTML = `<div class="fx-cross h"></div><div class="fx-cross v"></div>
    <div class="fx-ring"></div><div class="fx-knob"></div>`;
  const knob = joyEl.querySelector('.fx-knob');
  const dots = document.createElement('div'); dots.id='fx-dots';
  dock.append(label, joyEl, dots);
  document.body.appendChild(dock);

  // ── mode dots, built from the registry ──
  const btns = fx.modes.map((m,i)=>{
    const b=document.createElement('button');
    b.title=m.label; b.setAttribute('aria-label',m.label);
    b.addEventListener('click',()=>select(i));
    dots.appendChild(b); return b;
  });
  function select(i){
    fx.setMode(i);
    const cur=fx.getMode();
    btns.forEach((b,k)=>b.classList.toggle('is-active', k===cur));
    label.innerHTML = `<b>${fx.modes[cur].label}</b>`;
  }
  select(fx.getMode());

  // ── joystick (emits normalized axes, snaps back) ──
  const KNOB=13; // radius incl. border allowance
  let dragging=false;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function publish(nx,ny,active){
    const mag=clamp(Math.hypot(nx,ny),0,1);
    let dir='center'; const dead=0.2;
    if(mag>=dead){ dir = Math.abs(nx)>Math.abs(ny) ? (nx>0?'right':'left') : (ny>0?'down':'up'); }
    window.__JOY = { x:nx, y:ny, mag, dir, active };
    // nudge the idle loop awake under reduced-motion so steering still reads
    if(reduce && active){ window.dispatchEvent(new Event('resize')); }
  }
  function fromPointer(clientX,clientY){
    const r=joyEl.getBoundingClientRect();
    const cx=r.left+r.width/2, cy=r.top+r.height/2;
    const maxX=r.width/2-KNOB, maxY=r.height/2-KNOB;
    const dx=clamp(clientX-cx,-maxX,maxX), dy=clamp(clientY-cy,-maxY,maxY);
    knob.style.transition='none';
    knob.style.transform=`translate(${dx}px, ${dy}px)`;
    publish(clamp(dx/maxX,-1,1), clamp(dy/maxY,-1,1), true);
  }
  function center(){
    knob.style.transition='transform 180ms ease';
    knob.style.transform='translate(0,0)';
    publish(0,0,false);
  }
  function down(e){ e.preventDefault(); dragging=true; joyEl.style.cursor='grabbing';
    const t=e.touches&&e.touches[0]; fromPointer(t?t.clientX:e.clientX, t?t.clientY:e.clientY);
    window.addEventListener('pointermove',move,{passive:false});
    window.addEventListener('pointerup',up,{passive:true,once:true});
    window.addEventListener('pointercancel',up,{passive:true,once:true});
    window.addEventListener('touchmove',move,{passive:false});
    window.addEventListener('touchend',up,{passive:true,once:true});
  }
  function move(e){ if(!dragging) return; e.preventDefault();
    const t=e.touches&&e.touches[0]; fromPointer(t?t.clientX:e.clientX, t?t.clientY:e.clientY); }
  function up(){ dragging=false; joyEl.style.cursor='grab'; center();
    window.removeEventListener('pointermove',move); window.removeEventListener('touchmove',move); }
  joyEl.addEventListener('pointerdown',down,{passive:false});
  joyEl.addEventListener('touchstart',down,{passive:false});

  // Only show the controller on Home (it steers the hero machine, which only
  // lives there). The router toggles `.is-active` on the view sections.
  const homeView = document.querySelector('.view[data-view="home"]');
  const syncVis = () => { dock.style.display = (!homeView || homeView.classList.contains('is-active')) ? 'flex' : 'none'; };
  if(homeView){ new MutationObserver(syncVis).observe(homeView, { attributes:true, attributeFilter:['class'] }); }
  syncVis();
})();

/* ---------- 6. Album-art sketch layer — edge-traced, audio-reactive ----------
   Ported in spirit from Eric's portfolio `videobezier.js` (glowing vector outline
   of a video silhouette), but the INPUT is the album cover: Sobel edge-detect the
   art → cache edge samples (position + edge direction + strength) → each frame
   lay down short glowing strokes ALONG the edges, so the cover "sketches" itself
   in vector lines. Reactive: more/brighter/longer strokes with energy; a fading
   trail (destination-out) keeps it alive & hand-drawn. Sits on its own canvas
   BEHIND the belt machine (z-index 3 vs 5). Re-detects when the album changes. */
(function sketchLayer(){
  const logo = document.querySelector('.hero-col--machine .hero-logo');
  if(!logo) return;
  const cv = document.createElement('canvas');
  cv.className = 'viz-sketch';
  document.body.appendChild(cv);                  // fullscreen bg layer (behind the machine)
  const g = cv.getContext('2d');
  if(!g){ cv.remove(); return; }
  const off = document.createElement('canvas');
  const og = off.getContext('2d', { willReadFrequently:true });

  const N = 128;
  let W=0,H=0,DPR=1, curSrc='', accent=[232,168,60], _clearPending=false, _fadeFrames=0;
  let DK=null, TX=null, TY=null, FA=null, toneReady=false;   // darkness field + stroke tangent + border fade
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const THRESH = 0.30;   // darkness threshold: lighter than this stays blank ("the threshold")
  const rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;

  function resize(){
    DPR=Math.min(window.devicePixelRatio||1, 2);
    W=window.innerWidth; H=window.innerHeight;   // fullscreen, matches the machine layer
    cv.width=Math.max(2,Math.round(W*DPR)); cv.height=Math.max(2,Math.round(H*DPR));
    cv.style.width=W+'px'; cv.style.height=H+'px';
  }

  // Sample the cover into a DARKNESS field (+ a stroke tangent that follows the
  // cover's form, perpendicular to the local gradient, and a soft border fade).
  // The album is then drawn by TONE — not outline: dark areas get more/denser accent
  // strokes and build up slowly, so the image emerges by value. A darkness threshold
  // keeps light areas clear ("the threshold").
  function buildTone(url){
    if(!url || url===curSrc) return;
    curSrc=url;
    const img=new Image(); img.crossOrigin='anonymous';
    img.onload=()=>{
      const N2=N*N; off.width=N; off.height=N;
      try{ og.drawImage(img,0,0,N,N); }catch(e){ return; }
      let d; try{ d=og.getImageData(0,0,N,N).data; }catch(e){ return; }   // tainted → bail
      const lum=new Float32Array(N2);
      for(let i=0;i<N2;i++) lum[i]=(d[i*4]*0.299+d[i*4+1]*0.587+d[i*4+2]*0.114)/255;
      // gentle 3×3 blur to denoise before reading tone/gradient
      const bl=new Float32Array(N2), GK=[1,2,1,2,4,2,1,2,1];
      for(let y=1;y<N-1;y++) for(let x=1;x<N-1;x++){ const i=y*N+x; let s=0,k=0;
        for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) s+=lum[i+dy*N+dx]*GK[k++];
        bl[i]=s/16;
      }
      const dk=new Float32Array(N2), tx=new Float32Array(N2), ty=new Float32Array(N2), fa=new Float32Array(N2);
      for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const i=y*N+x;
        dk[i]=1-bl[i];                                 // darkness value 0(light)…1(dark)
        let gx=0,gy=0;
        if(x>0&&x<N-1&&y>0&&y<N-1){
          gx=(bl[i-1-N]+2*bl[i-1]+bl[i-1+N])-(bl[i+1-N]+2*bl[i+1]+bl[i+1+N]);
          gy=(bl[i-N-1]+2*bl[i-N]+bl[i-N+1])-(bl[i+N-1]+2*bl[i+N]+bl[i+N+1]);
        }
        const mag=Math.hypot(gx,gy);
        if(mag>0.04){ tx[i]=-gy/mag; ty[i]=gx/mag; }   // stroke along the form (⊥ gradient)
        else { tx[i]=0.7071; ty[i]=0.7071; }           // flat area → diagonal hatch
        const dd=Math.max(Math.abs(x/N-0.5), Math.abs(y/N-0.5))*2;   // 0 centre → 1 border
        let f=1; if(dd>0.58){ const u=Math.min(1,(dd-0.58)/0.42); f=1-u*u*(3-2*u); }
        fa[i]=f;
      }
      DK=dk; TX=tx; TY=ty; FA=fa; toneReady=true;
      _clearPending=true;                              // new album → fade out old marks, start fresh
    };
    img.onerror=()=>{ curSrc=''; };
    img.src=url;
  }
  function pickAlbum(){
    // while a song plays, lock to THAT album's cover (even as you browse other
    // albums in the bento); when idle, follow the bento's displayed album.
    const bus = window.__AUDIO_BUS || {};
    let url = (bus.playing && window.__sdPlayImage) ? window.__sdPlayImage : null;
    if(!url){ const a=(window.currentBentoAlbum && window.currentBentoAlbum()) || window.featuredAlbum; url = a && a.image; }
    if(url) buildTone(url);
  }
  function readAccent(){
    const pa=window.__sdPlayAccent; if(pa){ accent=pa; return; }
    const scr=document.querySelector('.sd-live-bento .s-home-v3');
    const c=scr?getComputedStyle(scr).getPropertyValue('--v3-accent').trim():'';
    let m=c.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if(m){ accent=[parseInt(m[1],16),parseInt(m[2],16),parseInt(m[3],16)]; return; }
    m=c.match(/(\d+)\D+(\d+)\D+(\d+)/); if(m) accent=[+m[1],+m[2],+m[3]];
  }

  let raf=0,_t=0;
  function frame(){
    _t++;
    if((_t%30)===0){ pickAlbum(); }
    if((_t%12)===0) readAccent();
    const bus=window.__AUDIO_BUS||{}, playing=!!bus.playing;
    const energy=Math.min(1,(bus.rms||0)+0.6*((bus.bands&&bus.bands.bass)||0));

    g.setTransform(DPR,0,0,DPR,0,0);
    // Album change → FADE the old marks out over ~30 frames (instead of a hard wipe),
    // then the new album's beziers build up.
    if(_clearPending){ _fadeFrames=30; _clearPending=false; }
    if(_fadeFrames>0){
      g.globalCompositeOperation='destination-out';
      g.fillStyle='rgba(0,0,0,0.16)'; g.fillRect(0,0,W,H);
      if(--_fadeFrames<=0) g.clearRect(0,0,W,H);      // clean slate once faded
      raf=requestAnimationFrame(frame); return;        // hold off drawing new strokes while fading
    }
    g.globalCompositeOperation='source-over';
    // marks ACCUMULATE (no fade) — the tone strokes slowly build the cover up in the album colour.

    // Only DRAW while a preview is playing (no idle sketching); accumulated marks
    // from a previous play stay until the album changes.
    if(toneReady && playing){
      // align the sketch to the machine's RIGHT-positioned fit box (same formula as §4)
      const CR=560, availW=Math.max(260, W-CR);      // right-of-content box (matches §4 machine)
      const S=Math.min(availW, H)*0.62, mx=CR+availW/2, my=H*0.5, size=S*1.18, ox=mx-size/2, oy=my-size/2;
      // SLOW TONAL BUILD: a small number of short accent strokes per frame, placed by
      // rejection-sampling the darkness field — darker regions get more, longer, denser
      // strokes, so the album fills in by value. Far fewer marks/frame than the old
      // bezier tracer, so it draws in slowly.
      g.lineCap='round'; g.lineJoin='round';
      const dabs = 4 + Math.round(14*energy);          // strokes this frame (was 18–72 bezier chains)
      let placed=0, tries=0, cap=dabs*10;
      while(placed<dabs && tries++<cap){
        const ix=(Math.random()*N)|0, iy=(Math.random()*N)|0, i=iy*N+ix;
        const dv=DK[i]; if(dv<THRESH) continue;                       // threshold: light areas stay blank
        if(Math.random() > (dv-THRESH)/(1-THRESH)) continue;          // density ∝ darkness above threshold
        const f=FA[i]; if(f<0.05) continue;
        placed++;
        const cxp=ox+(ix/N)*size, cyp=oy+(iy/N)*size;
        const ang=Math.atan2(TY[i],TX[i]) + (Math.random()-0.5)*0.5; // follow form + slight jitter
        const len=size*(0.006+0.022*dv);                             // darker → longer stroke
        const hx=Math.cos(ang)*len*0.5, hy=Math.sin(ang)*len*0.5;
        g.strokeStyle=rgba(accent,(0.035+0.10*dv)*f);                // low alpha → accumulates slowly
        g.lineWidth=0.7+0.9*dv;
        g.beginPath(); g.moveTo(cxp-hx,cyp-hy); g.lineTo(cxp+hx,cyp+hy); g.stroke();
      }
    }
    // keep sketching while audio is on; when idle, a faint pass is enough (respect reduce-motion)
    if(playing || !reduce) raf=requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize(); readAccent(); pickAlbum();
  raf=requestAnimationFrame(frame);
})();
