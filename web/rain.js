/* ════════════════════════════════════════════════════════════════════════════
   DISCOVER RAIN (Eric 12-08: "add that raindrop effect to the discover mode,
   in the marketing tab as a discover rain setting below the artist stuff …
   using the blurred album bg we have already").

   In the Marketing menu, under the page themes:
     Discover rain   on/off                          sdweb:rain
     Flow            drizzle → downpour (0.5 = Burial) sdweb:rainFlow
     Night city      a blurred street at night replaces the album  sdweb:rainCity

   On #/discover a canvas goes inside .sw-bg (behind the columns) and
   raindrop-fx (vendor/raindrop-fx.js, MIT, the Burial theme's lib) runs on it
   with the Burial theme's options. Its BACKGROUND is ours, half-res:
     still  = a repaint of .sw-bg (base gradient, accent glow, the cover
              saturated + lightly blurred) — redrawn only when the album changes
     scene  = what's beyond the glass, drawn over `still` every other frame
              while Night city is on: the city's traffic, signal and its
              moments — then handed to the fx (setBackground), which
              blurs it for the view through the fog, while the drops refract it.
   NIGHT CITY (12-09, replaced Car + People walking by): `still` is no longer
   the album but `drawCity()` — a Burial-ish 3AM street (sodium haze, block
   silhouettes with lit windows, street lamps, wet road reflections, a neon
   sign), and the fog goes Burial's near-black. The fog starts FULL (12-09:
   raindrop-fx builds its mist up from nothing over mistTime; `fogNow()` runs it
   at 0.05s for a moment on mount / when Night city turns on, so it never
   visibly blurs in). Rain falls about straight
   (xShifting 0–.22) on Burial's physics. MOMENTS (12-09): every 14–34s
   something passes close — a night bus (lit cabin, passengers, LED sign) or
   a person seen from the chest up, heavily blurred, as from a café window.
   Thunderstorm was removed 12-09.
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  const SD = window.SD;
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let want = ls('sdweb:rain', '0') === '1';
  let flow = (() => { const f = parseFloat(ls('sdweb:rainFlow', '0.5')); return f >= 0 && f <= 1 ? f : 0.5; })();
  // ONE scene behind the glass, or '' for the album (12-09: sdweb:rainScene; the old Night city switch carries over)
  let scene = ls('sdweb:rainScene', null);
  if (scene == null) scene = ls('sdweb:rainCity', '0') === '1' ? 'city' : '';
  const opts = { get city() { return scene === 'city'; }, get nature() { return !!SCENES[scene]; } };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sceneOn = () => opts.city || opts.nature;   // nature = any painted scene (SCENES)

  // FLOW: ×1 (Burial) at 0.5, ×0.25 at 0, ×3.5 at 1
  const rate = () => (flow <= 0.5 ? 0.25 + 1.5 * flow : 1 + (flow - 0.5) * 5);
  function rainOpts() {
    const k = rate();
    // Burial's physics, untouched (a 12-09 'car' streak tune drew every drop as its own brush mark)
    return {
      spawnInterval: [0.08 / k, 0.22 / k],
      dropletsPerSeconds: Math.round(380 * k),
      spawnLimit: Math.round(900 * Math.max(0.5, Math.min(2.6, k))),
      gravity: 2400, slipRate: 0.5, evaporate: 14, trailDropDensity: 0.2, motionInterval: [0.1, 0.4],   // the lib's defaults, set so a live retune resets them
      xShifting: [0, 0.22],   // about straight, a bit more wander than Burial's [0, .1]
      mistTime: 12,
      backgroundBlurSteps: SCENES[scene] && SCENES[scene].blur != null ? SCENES[scene].blur : scene === 'city' ? 3 : 5,   // Forest: less, so the photo reads; the album: more
    };
  }

  /* ── SCENES BEHIND THE GLASS (12-09). City = drawCity (above). Painted scenes live in SCENES: flat layers,
     each moving at its own pace so the blur still reads as depth, kept dark (film tones — the first daytime
     pass was far too bright under white text). Round 2 tried six (meadow / forest / lake / coast / city / rail
     from Eric's references in ~/Downloads/rainreference); none felt like City, so round 3 keeps ONE nature
     scene, Forest, built on his chosen photo. Redrawn every other frame; `mist` = its fog; the layout is
     seeded per scene (`lay`) and re-laid only on resize. */
  const SCN = {};
  const lay = (key, W, H, make) => { const L = SCN[key]; if (L && L.W === W && L.H === H) return L; return (SCN[key] = Object.assign(make(SD.rand('scene-' + key), W, H), { W, H })); };
  const fillPts = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
  function ridgeLine(r, W, H, base, amp, n) {
    const pts = []; let y = base, v = 0;
    for (let i = 0; i <= n; i++) { v = v * 0.6 + (r() - 0.5) * amp; y = Math.max(base - amp * 2.2, Math.min(base + amp * 0.4, y + v)); pts.push([W * i / n, H * y]); }
    return pts;
  }
  const blob = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  // Forest's base photo: loaded on first use, then the backdrop repaints (same-origin, so the canvas stays readable)
  function forestImg() {
    if (!forestImg.im) {
      const im = forestImg.im = new Image();
      im.onload = () => { if (sw && bgc && scene === 'forest') { paint(); push(); } };
      im.src = 'images/rain/forest.jpg';
    }
    return forestImg.im;
  }
  /* FOREST LIFE (12-09 round 5: "alter the image with some stretching to make it look like it's moving … bugs that
     fly across with realistic movement, and birds"). Kept in the layout object, ticked inside draw (dt off t).
     BUGS steer by their own wobble (two sines on the heading per bug, a speed that pulses) so they loiter, curl
     and dart like gnats; in the sunlit middle they glow as backlit specks, in shade they're dark; now and then
     one flies right past the glass, big and blurred. BIRDS: a small flock crosses the top every 15–35s, each
     flapping in bursts and gliding between them. */
  function forestLife(M, W, H, t) {
    const dt = Math.min(0.1, M.last ? (t - M.last) / 1000 : 0); M.last = t;
    if (!M.bugs) { M.bugs = []; M.birds = null; M.nextBird = t + 6000 + Math.random() * 8000; M.nextNear = t + 12000 + Math.random() * 20000; }
    const bug = near => {
      const dir = Math.random() < .5 ? 1 : -1;
      return { dir, near, x: dir > 0 ? -12 : W + 12, y: H * (near ? 0.35 + Math.random() * 0.4 : 0.28 + Math.random() * 0.55),
        sp: near ? W * (0.55 + Math.random() * 0.3) : W * (0.035 + Math.random() * 0.07), f1: 0.5 + Math.random() * 1.3, f2: 1.6 + Math.random() * 2.6,
        p1: Math.random() * 6, p2: Math.random() * 6, loiter: near ? 0.15 : 0.8 + Math.random() * 1.6, sz: near ? W * (0.008 + Math.random() * 0.006) : 0.7 + Math.random() * 1.1, life: 0 };
    };
    if (M.bugs.filter(b => !b.near).length < 4 && Math.random() < dt * 0.5) M.bugs.push(bug(false));
    if (t > M.nextNear) { M.bugs.push(bug(true)); M.nextNear = t + 18000 + Math.random() * 30000; }
    for (const b of M.bugs) {
      b.life += dt;
      const h = (b.dir > 0 ? 0 : Math.PI) + b.loiter * (Math.sin(b.life * b.f1 + b.p1) * 0.75 + Math.sin(b.life * b.f2 + b.p2) * 0.45);
      const v = b.sp * (0.55 + 0.45 * Math.sin(b.life * b.f2 * 1.3 + b.p1));
      b.x += Math.cos(h) * v * dt; b.y += Math.sin(h) * v * 0.6 * dt + Math.sin(b.life * 9 + b.p2) * 0.15;
    }
    M.bugs = M.bugs.filter(b => b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20 && b.life < 40);
    if (!M.birds && t > M.nextBird) {
      const dir = Math.random() < .5 ? 1 : -1, n = 3 + Math.floor(Math.random() * 5), flock = [];
      for (let i = 0; i < n; i++) flock.push({ dx: -dir * i * W * 0.03 + (Math.random() - 0.5) * W * 0.02, dy: (Math.random() - 0.5) * H * 0.04 + Math.abs(i - n / 2) * H * 0.01, ph: Math.random() * 6, sz: 0.8 + Math.random() * 0.5 });
      M.birds = { dir, flock, x: dir > 0 ? -W * 0.15 : W * 1.15, y: H * (0.06 + Math.random() * 0.2), v: W * (0.08 + Math.random() * 0.05) * dir, life: 0 };
    }
    if (M.birds) {
      const B = M.birds; B.life += dt; B.x += B.v * dt;
      if (B.dir > 0 ? B.x > W * 1.4 : B.x < -W * 0.4) { M.birds = null; M.nextBird = t + 15000 + Math.random() * 20000; }
    }
  }
  function drawForestLife(c, M, W, H) {
    const sunny = (x, y) => x > W * 0.36 && x < W * 0.76 && y > H * 0.22 && y < H * 0.72;
    for (const b of M.bugs) {
      if (b.near) {   // right past the glass: big, dark, out of focus
        c.save(); c.filter = `blur(${Math.round(b.sz * 0.6)}px)`; c.fillStyle = 'rgba(10,12,8,.75)';
        c.beginPath(); c.ellipse(b.x, b.y, b.sz, b.sz * 0.7, 0, 0, Math.PI * 2); c.fill(); c.restore();
        continue;
      }
      const lit = sunny(b.x, b.y), wing = 0.6 + 0.4 * Math.sin(b.life * 60 + b.p1);
      if (lit) {   // backlit in the sun: a bright speck with a soft halo
        c.save(); c.globalCompositeOperation = 'lighter';
        glow(c, b.x, b.y, b.sz * 5, [255, 240, 200], 0.25 * wing);
        c.fillStyle = 'rgba(255,248,225,.9)'; c.beginPath(); c.arc(b.x, b.y, b.sz, 0, Math.PI * 2); c.fill(); c.restore();
      } else {
        c.fillStyle = 'rgba(14,16,10,.85)'; c.beginPath(); c.arc(b.x, b.y, b.sz, 0, Math.PI * 2); c.fill();
        c.fillStyle = `rgba(200,210,190,${0.12 * wing})`; c.beginPath(); c.ellipse(b.x, b.y - b.sz, b.sz * 2, b.sz * 0.8, 0, 0, Math.PI * 2); c.fill();
      }
    }
    const B = M.birds;
    if (B) {
      c.strokeStyle = 'rgba(16,20,16,.85)'; c.lineCap = 'round'; c.lineJoin = 'round';
      for (const b of B.flock) {
        const x = B.x + b.dx, y = B.y + b.dy + Math.sin(B.life * 1.4 + b.ph) * H * 0.006, w = W * 0.011 * b.sz;
        const gliding = Math.sin(B.life * 0.9 + b.ph) > 0.35, fl = gliding ? -0.15 : Math.sin(B.life * 13 + b.ph);   // bursts of flapping, then a glide
        c.lineWidth = 1.2 * b.sz;
        c.beginPath(); c.moveTo(x - w, y - fl * w * 0.55); c.quadraticCurveTo(x - w * 0.45, y - w * 0.2 - fl * w * 0.2, x, y); c.quadraticCurveTo(x + w * 0.45, y - w * 0.2 - fl * w * 0.2, x + w, y - fl * w * 0.55); c.stroke();
      }
    }
  }
  // Forest's swaying spots, in the photo's coords: [u, v, radius u, radius v, amplitude (× fitted width), speed]
  const FOREST_SWAY = [
    [0.22, 0.14, 0.08, 0.13, 0.006, 0.55], [0.42, 0.1, 0.06, 0.1, 0.005, 0.7], [0.66, 0.13, 0.09, 0.12, 0.006, 0.5],
    [0.93, 0.3, 0.07, 0.2, 0.005, 0.62], [0.47, 0.44, 0.08, 0.13, 0.005, 0.8], [0.6, 0.4, 0.06, 0.12, 0.005, 0.95],
    [0.71, 0.53, 0.06, 0.12, 0.004, 0.75], [0.24, 0.36, 0.08, 0.09, 0.004, 0.66], [0.2, 0.62, 0.09, 0.09, 0.003, 0.85],
    [0.55, 0.76, 0.13, 0.06, 0.0025, 1.1], [0.86, 0.8, 0.09, 0.06, 0.0025, 0.9],
  ];
  const SCENES = {
    /* FOREST (12-09 round 4 — Eric: "almost too vague and blurred, use that image and build over it"): the BASE
       is his reference photo itself (images/rain/forest.jpg, a forest clearing on film — someone else's photo,
       fine for the mock, swap before anything public), cover-fitted. On top, placed in the photo's own coords
       (u, v → the fitted rect): the sunlit young trees' leaves FLICKER, slow LIGHT SHAFTS fall from the sky
       gap, TALL GRASS by the glass sways across the bottom (a gust rolls through, a few blades catch the light),
       and every 6–14s a LIGHT REFRACTION (a glint on a sunlit leaf, or a soft flare sliding down from the gap).
       Less blur and thinner fog than City (`blur`, `mist`) so the photo still reads through the glass. */
    forest: {
      name: 'Forest', mist: [0.06, 0.1, 0.06, 0.78], blur: 1,
      draw(c, W, H, t) {
        const img = forestImg();
        const M = lay('forest', W, H, r => {
          const lit = []; for (let i = 0; i < 34; i++) lit.push({ u: 0.4 + r() * 0.34, v: 0.26 + r() * 0.34, rr: 0.012 + r() * 0.03, ph: r() * 6 });
          const blades = []; for (let i = 0; i < 170; i++) { const d = r(); blades.push({ x: r() * 1.1 - 0.05, h: 0.07 + d * 0.24, d, ph: r() * 6, lit: r() < 0.18, lean: (r() - 0.5) * 0.4 }); }
          blades.sort((a, b) => a.d - b.d);
          return { lit, blades };
        });
        const s = (t || 0) / 1000;
        // the photo, cover-fitted (dark green until it has loaded)
        // round 6 (Eric: "the stretching needs to be localized, it's all swaying together"): the photo is drawn
        // STILL (trunks, sky and ground don't move); on top, soft-edged copies of particular spots — canopy
        // clumps, the sunlit young trees, the bushes left, the foliage right, the ferns — each sway on their own
        // rhythm, and the grass's gust only moves the ones it's passing. Patch canvases (the photo spot with a
        // feathered elliptical mask) are cut once per size; centres kept off the three trunks.
        let fx0 = 0, fy0 = 0, fw = W, fh = H;
        const gx = ((s * 0.08) % 1.8) - 0.4;
        if (img.complete && img.naturalWidth) {
          const iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(W / iw, H / ih) * 1.04;
          fw = iw * k; fh = ih * k; fx0 = (W - fw) / 2; fy0 = (H - fh) / 2;
          c.drawImage(img, fx0, fy0, fw, fh);
          if (!M.patches) M.patches = FOREST_SWAY.map(([u, v, ru, rv, amp, f]) => {
            const pw = Math.max(2, Math.round(ru * 2 * fw)), ph = Math.max(2, Math.round(rv * 2 * fh)), cv = document.createElement('canvas');
            cv.width = pw; cv.height = ph;
            const x = cv.getContext('2d');
            x.drawImage(img, (u - ru) * iw, (v - rv) * ih, ru * 2 * iw, rv * 2 * ih, 0, 0, pw, ph);
            x.globalCompositeOperation = 'destination-in';
            x.translate(pw / 2, ph / 2); x.scale(pw / 2, ph / 2);
            const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            x.fillStyle = g; x.fillRect(-1, -1, 2, 2);
            return { cv, u, v, amp, f, ph: (u * 13.1 + v * 7.7) % 6.28 };
          });
          for (const P of M.patches) {
            const g = Math.exp(-((gx - P.u) ** 2) / 0.02);   // the gust, only where it is
            const sway = Math.sin(s * P.f + P.ph) * 0.7 + Math.sin(s * P.f * 2.3 + P.ph * 1.7) * 0.3 + g * 1.4 * Math.sin(s * 2.4 + P.ph);
            const dx = sway * P.amp * fw, dy = Math.abs(sway) * P.amp * fh * 0.25;
            c.drawImage(P.cv, fx0 + P.u * fw - P.cv.width / 2 + dx, fy0 + P.v * fh - P.cv.height / 2 + dy);
          }
        } else { c.fillStyle = '#1f3220'; c.fillRect(0, 0, W, H); }
        const P = (u, v) => [fx0 + u * fw, fy0 + v * fh];
        c.save(); c.globalCompositeOperation = 'lighter';
        for (const L of M.lit) { const [x, y] = P(L.u, L.v); glow(c, x, y, L.rr * fw * 1.6, [170, 215, 100], 0.16 * (0.5 + 0.5 * Math.sin(s * 1.7 + L.ph))); }
        const [gx0, gy0] = P(0.49, 0.1);
        for (let k = 0; k < 3; k++) {   // light shafts from the sky gap, breathing
          const a = 0.035 + 0.03 * Math.sin(s * 0.3 + k * 2.1), x0 = gx0 + k * fw * 0.02, spread = fw * (0.06 + k * 0.07), y1 = fy0 + fh * 0.82;
          const g = c.createLinearGradient(0, gy0, 0, y1); g.addColorStop(0, `rgba(245,248,215,${a})`); g.addColorStop(1, 'rgba(245,248,215,0)');
          c.fillStyle = g; fillPts(c, [[x0, gy0], [x0 + fw * 0.015, gy0], [x0 + spread, y1], [x0 + spread - fw * 0.07, y1]]);
        }
        c.restore();
        // bugs and birds (behind the grass, in front of the trees)
        if (t) { forestLife(M, W, H, t); drawForestLife(c, M, W, H); }   // live frames only (the still repaint passes t = 0)
        // TALL GRASS by the glass: a slow sway plus a gust travelling across; nearer blades swing more
        const wind = x => Math.sin(s * 0.7 + x * 2.6) * 0.5 + Math.sin(s * 1.7 + x * 6) * 0.18 + Math.exp(-((x - gx) ** 2) / 0.03) * 1.5;
        c.lineCap = 'round';
        for (const B of M.blades) {
          const x = B.x * W, h = B.h * H, sw = (wind(B.x) * (0.03 + B.d * 0.09) + Math.sin(s * 2.1 + B.ph) * 0.012 + B.lean * 0.1) * h;
          c.strokeStyle = B.lit ? `rgba(${160 + B.d * 40 | 0},${200 + B.d * 25 | 0},120,.75)` : `rgba(${16 + B.d * 16 | 0},${34 + B.d * 22 | 0},${16 + B.d * 8 | 0},.92)`;
          c.lineWidth = 1 + B.d * 3.4;
          c.beginPath(); c.moveTo(x, H + 2); c.quadraticCurveTo(x + sw * 0.3, H - h * 0.55, x + sw, H - h); c.stroke();
        }
        // LIGHT REFRACTIONS
        if (moment && moment.kind === 'glint') {
          const q = moment.age / moment.dur, a = Math.sin(Math.PI * Math.min(1, q));
          c.save(); c.globalCompositeOperation = 'lighter';
          if (moment.flare) {
            const [x, y] = P(0.49 + (moment.x - 0.5) * q * 0.6, 0.1 + q * 0.5);
            glow(c, x, y, fw * 0.16, [255, 245, 215], 0.32 * a, 1.2);
            glow(c, gx0 - (x - gx0) * 0.6, gy0 + (y - gy0) * 0.25, fw * 0.05, [210, 230, 255], 0.22 * a);   // its ghost
          } else {
            const [x, y] = P(moment.x, moment.y);
            glow(c, x, y, fw * 0.05, [255, 250, 225], 0.55 * a); glow(c, x, y, fw * 0.008, [255, 255, 250], a);
            c.strokeStyle = `rgba(255,252,235,${0.5 * a})`; c.lineWidth = 1.2;
            c.beginPath(); c.moveTo(x - fw * 0.04 * a, y); c.lineTo(x + fw * 0.04 * a, y); c.moveTo(x, y - fw * 0.025 * a); c.lineTo(x, y + fw * 0.025 * a); c.stroke();
          }
          c.restore();
        }
        c.fillStyle = 'rgba(4,10,4,.22)'; c.fillRect(0, 0, W, H);   // a film-dark wash, so the white text holds
      },
      // the passing moment here is light: every 6–14s a glint on a sunlit leaf (2 in 3) or a flare from the gap
      moment() {
        const flare = Math.random() < 0.34;
        return { kind: 'glint', flare, x: flare ? Math.random() : 0.42 + Math.random() * 0.3, y: 0.28 + Math.random() * 0.3, age: 0, dur: flare ? 2.6 : 1.1 };
      },
    },
  };
  const SCENE_ORDER = [['scene', 'Scene', ['city', 'forest']]];
  if (scene && scene !== 'city' && !SCENES[scene]) scene = '';   // a scene from an earlier round that's gone now

  /* ── the menu ─────────────────────────────────────────────────────────────── */
  const menu = document.querySelector('.mkb-menu');
  let showUI = () => {};
  if (menu) {
    // 12-09 round 2: compact — no descriptions; Flow is a droplet and its readout 1–5 droplets (3 = steady);
    // the scenes are CHECKBOXES under Day / Sunset / Night (one at a time — ticking one clears the rest)
    const DROP = '<svg class="mkb-dr" viewBox="0 0 12 16" aria-hidden="true"><path d="M6 1C6 1 1 7.2 1 10.2a5 5 0 0 0 10 0C11 7.2 6 1 6 1Z"/></svg>';
    const ck = id => `<label class="mkb-ck"><input type="checkbox" data-scene="${id}"><i aria-hidden="true"></i><span>${id === 'city' ? 'City' : SCENES[id].name}</span></label>`;
    menu.insertAdjacentHTML('beforeend', `
      <div class="mkb-sep"></div>
      <div class="mkb-h">Discover</div>
      <button type="button" class="mkb-tog" data-rain>
        <span class="mkb-sw"><i class="mkb-drop"></i></span>
        <span class="mkb-t"><b>Discover rain</b></span>
        <span class="mkb-sw-t" aria-hidden="true"></span>
      </button>
      <div class="mkb-rx">
        <label class="mkb-flow"><span class="mkb-fl" title="Flow">${DROP}</span>
          <input type="range" min="0" max="100" step="1" value="${Math.round(flow * 100)}" aria-label="Rain flow"><b class="mkb-drops" aria-live="polite"></b></label>
        <div class="mkb-scenes">${SCENE_ORDER.map(([, label, ids]) => `<div class="mkb-tod"><span class="mkb-tod-h">${label}</span>${ids.map(ck).join('')}</div>`).join('')}</div>
      </div>`);
    const rx = menu.querySelector('.mkb-rx'), fin = rx.querySelector('input[type=range]'), fout = rx.querySelector('.mkb-drops');
    const main = menu.querySelector('[data-rain]');
    const drops = () => flow < .15 ? 1 : flow < .4 ? 2 : flow < .6 ? 3 : flow < .82 ? 4 : 5;
    const WORD = ['', 'Drizzle', 'Light', 'Steady', 'Heavy', 'Downpour'];
    showUI = () => {
      main.classList.toggle('on', want); main.setAttribute('aria-pressed', want);
      rx.classList.toggle('off', !want);
      const n = drops(); fout.innerHTML = DROP.repeat(n); fout.title = WORD[n]; fout.setAttribute('aria-label', WORD[n]);
      rx.querySelector('.mkb-flow').style.setProperty('--fv', (flow * 100) + '%');
      rx.querySelectorAll('[data-scene]').forEach(b => { b.checked = b.dataset.scene === scene; });
    };
    showUI();
    fin.addEventListener('input', () => { flow = fin.value / 100; lset('sdweb:rainFlow', String(flow)); showUI(); retune(); });
    main.addEventListener('click', e => {
      e.stopPropagation();   // keep the menu open: these are switches, not pages
      want = !want; lset('sdweb:rain', want ? '1' : '0'); showUI();
      if (want && document.body.dataset.page !== 'discover') { location.hash = '#/discover'; return; }
      sync();
    });
    rx.addEventListener('click', e => { if (e.target.closest('.mkb-ck, .mkb-flow')) e.stopPropagation(); });
    rx.addEventListener('change', e => {
      const b = e.target.closest('[data-scene]'); if (!b) return;
      scene = b.checked ? b.dataset.scene : '';
      lset('sdweb:rainScene', scene); moment = null; nextMoment = 0;
      if (!want) { want = true; lset('sdweb:rain', '1'); }   // a scene turns the rain on too
      showUI();
      if (document.body.dataset.page !== 'discover') { location.hash = '#/discover'; return; }
      if (!fx) sync(); else { cars = []; folk = []; step.seeded = 0; if (scene) { fadeIn(true); fogNow(); } retune(); }
    });
  }

  /* ── state ────────────────────────────────────────────────────────────────── */
  let fx = null, glass = null, bgc = null, bgx = null, sw = null, mo = null, still = null;
  let cover = null, coverUrl = '', prev = null;   // prev = snapshot of the last backdrop, for the crossfade
  let fade = 1, fadeRaf = 0, pushing = false, queued = false, building = false, sceneRaf = 0;
  let cars = [], folk = [], cityMap = null, natureMap = null, moment = null, nextMoment = 0;

  function loadLib() {
    if (window.RaindropFX) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/raindrop-fx.js?v=1'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function vars() {
    const cs = getComputedStyle(sw);
    return { acc: cs.getPropertyValue('--acc').trim() || '#6b6b78', base: cs.getPropertyValue('--base').trim() || '#16161c' };
  }

  // the still album view (only when the album changes)
  function paint() {
    if (!still || still.width !== bgc.width || still.height !== bgc.height) { still = document.createElement('canvas'); still.width = bgc.width; still.height = bgc.height; }
    const W = bgc.width, H = bgc.height, c = still.getContext('2d'), v = vars();
    c.save();
    c.globalAlpha = 1; c.filter = 'none';
    if (SCENES[scene]) SCENES[scene].draw(c, W, H, 0); else if (opts.city) drawCity(c, W, H); else {
    const lg = c.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, v.base); lg.addColorStop(1, '#000'); c.fillStyle = lg; c.fillRect(0, 0, W, H);
    c.fillStyle = v.base; c.globalAlpha = .5; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
    const R = Math.max(W, H) * .6;
    const rg = c.createRadialGradient(W * .5, H * .42, 0, W * .5, H * .42, R);
    rg.addColorStop(0, v.acc); rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = .45; c.fillStyle = rg; c.fillRect(0, 0, W, H);
    if (cover && cover.complete && cover.naturalWidth) {
      const s = Math.max(W / cover.naturalWidth, H / cover.naturalHeight) * 1.08, w = cover.naturalWidth * s, h = cover.naturalHeight * s;
      c.globalAlpha = .42; c.filter = `blur(${Math.round(W / 28)}px) saturate(1.4)`;   // 12-09: the album far softer (was W/220)
      c.drawImage(cover, (W - w) / 2, (H - h) / 2, w, h);
      c.filter = 'none';
    }
    }
    c.restore();
    if (prev && fade < 1) { c.save(); c.globalAlpha = 1 - fade; c.drawImage(prev, 0, 0); c.restore(); }
    compose();
  }

  /* ── NIGHT CITY: the street beyond the glass ──────────────────────────────── */
  // Everything is drawn at the backdrop's half-res and the fx blurs it again for the view through
  // the fog, so shapes only have to hold up as light and dark — the drops refract them sharper.
  const SODIUM = [243, 154, 61];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function glow(c, x, y, r, col, a, sx) {
    c.save(); c.translate(x, y); if (sx) c.scale(sx, 1);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.25, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
  }
  // a wet road shows every light again as a long vertical smear under it
  function smear(c, x, y0, y1, w, col, a) {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - w / 2, y0, w, y1 - y0);
  }
  // the layout is seeded, so the street is the same street every time (re-laid only on resize)
  function cityLayout(W, H) {
    const r = SD.rand(20261209), HZ = H * 0.66, blocks = [], lamps = [];
    for (const [d, n] of [[0, 14], [1, 9]]) {   // 0 = far row, 1 = near row
      let x = -W * 0.05;
      while (x < W * 1.05) {
        const w = W * (d ? 0.08 + r() * 0.12 : 0.04 + r() * 0.07), h = H * (d ? 0.32 + r() * 0.42 : 0.14 + r() * 0.3);
        const win = [], cw = d ? 9 : 6, ch = d ? 12 : 8, lit = 0.12 + r() * 0.3, warm = r() < 0.75;
        for (let yy = HZ - h + ch; yy < HZ - ch * 1.5; yy += ch)
          for (let xx = x + cw * 0.6; xx < x + w - cw; xx += cw) if (r() < lit) win.push([xx, yy, r() < 0.85 === warm]);
        blocks.push({ d, x, w, h, win, sign: d === 0 && r() < 0.12 });
        x += w + (d ? W * (0.03 + r() * 0.1) : W * r() * 0.012);
      }
    }
    for (let i = 0; i < 7; i++) lamps.push({ x: W * (i + 0.2 + r() * 0.6) / 7, y: HZ - H * (0.1 + r() * 0.08), r: H * (0.035 + r() * 0.03), a: 0.6 + r() * 0.35 });
    return { W, H, HZ, blocks, lamps, neon: { x: W * (0.15 + r() * 0.2), y: HZ - H * (0.26 + r() * 0.1) }, signal: { x: W * (0.72 + r() * 0.12), y: HZ - H * 0.13 } };
  }
  function drawCity(c, W, H) {
    if (!cityMap || cityMap.W !== W || cityMap.H !== H) cityMap = cityLayout(W, H);
    const M = cityMap, HZ = M.HZ;
    // sky: near-black up top, sodium haze sitting on the rooftops; the road below, wet and dark
    const sk = c.createLinearGradient(0, 0, 0, H);
    sk.addColorStop(0, '#040509'); sk.addColorStop(0.42, '#0b0c12'); sk.addColorStop(0.64, '#2a1b10');
    sk.addColorStop(0.67, '#120d0a'); sk.addColorStop(1, '#050505');
    c.fillStyle = sk; c.fillRect(0, 0, W, H);
    glow(c, W * 0.5, HZ, W * 0.6, SODIUM, 0.16, 1.6);
    // the blocks: far row (hazier), then the near row darker in front
    for (const b of M.blocks) {
      c.fillStyle = b.d ? '#030304' : '#0a0a0e';
      c.fillRect(b.x, HZ - b.h, b.w, b.h);
      for (const [x, y, warm] of b.win) {
        c.fillStyle = warm ? `rgba(255,186,110,${b.d ? 0.7 : 0.45})` : `rgba(170,200,255,${b.d ? 0.5 : 0.32})`;
        c.fillRect(x, y, b.d ? 4 : 2.5, b.d ? 6 : 3.5);
      }
    }
    // a neon sign on the far row, and its reflection
    c.save(); c.globalCompositeOperation = 'lighter';
    const N = M.neon, NC = [255, 60, 120];
    c.fillStyle = rgba(NC, 0.85); c.fillRect(N.x, N.y, W * 0.05, H * 0.018);
    glow(c, N.x + W * 0.025, N.y, W * 0.07, NC, 0.35, 1.8);
    smear(c, N.x + W * 0.025, HZ + 2, H, W * 0.035, NC, 0.12);
    // sodium street lamps: a hot core, a wide haze, a long streak down the wet road
    for (const L of M.lamps) {
      glow(c, L.x, L.y, L.r * 3.2, SODIUM, 0.32 * L.a);
      glow(c, L.x, L.y, L.r * 0.7, [255, 214, 160], 0.95 * L.a);
      smear(c, L.x, HZ + 2, H, L.r * 0.9, SODIUM, 0.28 * L.a);
    }
    c.restore();
    // the kerb line, picked out by the light
    c.fillStyle = 'rgba(243,154,61,.08)'; c.fillRect(0, HZ, W, 2);
  }
  // traffic: two lanes, warm headlights coming left, red tails going right (Burial's rule)
  function newCar(W, H, lane, x) {
    const near = Math.random();
    return { lane, near, x: x != null ? x : (lane ? -0.1 : 1.1), v: (0.035 + near * 0.05) * (lane ? 1 : -1) };
  }


  // MOMENTS: now and then something passes close to the glass — a night bus, or someone walking by
  // seen from the chest up (you're sitting in a café window), drawn heavily blurred on top of the street.
  function newMoment(W, H) {
    const dir = Math.random() < .5 ? 1 : -1;
    if (Math.random() < .35) {   // a METRO BUS (12-09 round 2): long, lit inside, passengers seated + standing
      // round 3 (Eric: "further back, way more blurred, like the cars"): out in the traffic lanes, a third the size, slower
      const len = W * (0.24 + Math.random() * 0.04), h = H * (0.105 + Math.random() * 0.015), n = 11, pax = [];
      for (let i = 0; i < n; i++) { const k = Math.random(); pax.push(k < .3 ? null : { stand: k > .72, off: 0.25 + Math.random() * 0.5, sz: 0.85 + Math.random() * 0.3 }); }
      return { kind: 'bus', dir, len, h, pax, route: 10 + Math.floor(Math.random() * 790), x: dir > 0 ? -len - W * 0.05 : W * 1.05, v: W * (0.06 + Math.random() * 0.03) * dir };
    }
    const kinds = ['hood', 'head', 'umbrella', 'hat'], hh = H * (0.42 + Math.random() * 0.18);   // hh = head-to-frame-bottom
    return { kind: 'walker', look: kinds[Math.floor(Math.random() * kinds.length)], dir, hh, ph: Math.random() * 6,
      pair: Math.random() < .3 ? { look: kinds[Math.floor(Math.random() * kinds.length)], gap: hh * (0.42 + Math.random() * 0.2), hh: hh * (0.88 + Math.random() * 0.12) } : null,
      x: dir > 0 ? -hh * 0.6 : W + hh * 0.6, v: hh * (0.32 + Math.random() * 0.14) * dir };
  }
  // the bus at night, far off through the rain (round 4 — Eric: "way more blurred; at night you can only really see
  // the lights"): no body at all, only LIGHT — a band of warm cabin windows (dimmer where someone blocks a pane,
  // brighter at the two doors), the amber route sign, a headlight, a tail light and their smear on the wet road
  function drawBus(c, W, H, b) {
    const HZ = cityMap.HZ, y1 = HZ + H * 0.075, y0 = y1 - b.h, x0 = b.x, x1 = b.x + b.len, L = b.len, h = b.h;
    const front = b.dir > 0 ? x1 : x0;
    const X = u => b.dir > 0 ? x0 + u * L : x1 - u * L;   // u = 0 at the back, 1 at the front
    const gy0 = y0 + h * 0.15, gh = h * 0.45, n = b.pax.length;
    c.save(); c.globalCompositeOperation = 'lighter'; c.filter = `blur(${Math.max(8, Math.round(W / 45))}px)`;
    for (let i = 0; i < n; i++) {   // the panes, back to front
      const ua = 0.05 + i / n * 0.8, ub = ua + 0.8 / n * 0.86, p = b.pax[i];
      const a = p ? (p.stand ? 0.16 : 0.22) : 0.3;
      c.fillStyle = `rgba(255,222,165,${a})`;
      c.fillRect(Math.min(X(ua), X(ub)), gy0, Math.abs(X(ub) - X(ua)), gh);
    }
    for (const u of [0.48, 0.8]) { c.fillStyle = 'rgba(255,232,190,.32)'; c.fillRect(Math.min(X(u), X(u + 0.05)), gy0, L * 0.05, h * 0.72); }   // doors
    c.fillStyle = 'rgba(210,225,220,.22)'; c.fillRect(Math.min(X(0.88), X(0.99)), y0 + h * 0.1, L * 0.11, h * 0.5);   // windscreen
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(c, (x0 + x1) / 2, gy0 + gh * 0.5, L * 0.6, [255, 215, 160], 0.1, 1.2);        // the cabin's glow in the rain
    glow(c, X(0.94), y0 + h * 0.06, h * 0.35, [255, 160, 40], 0.55, 3);               // LED route sign
    glow(c, front, y0 + h * 0.82, h * 0.6, [255, 236, 200], 0.6, 1.8);                // headlight
    glow(c, front, y0 + h * 0.82, h * 0.12, [255, 246, 225], 0.9);
    glow(c, b.dir > 0 ? x0 : x1, y0 + h * 0.82, h * 0.4, [235, 30, 30], 0.55, 1.5);   // tail
    smear(c, front, y1, H, h * 0.25, [255, 236, 200], 0.16);
    smear(c, (x0 + x1) / 2, y1, H, L * 0.5, [255, 215, 160], 0.06);                    // the cabin on the wet road
    c.restore();
  }
  // the far pavement: small figures walking past the lit shopfronts all the time (12-09: "more people")
  function newFolk(W, edge) {
    const dir = Math.random() < .5 ? 1 : -1;
    return { dir, x: edge ? (dir > 0 ? -0.03 : 1.03) : Math.random(), v: (0.012 + Math.random() * 0.014) * dir, h: 0.05 + Math.random() * 0.035, ph: Math.random() * 6, umb: Math.random() < .3, dy: Math.random() * 0.03 };
  }
  function drawFolk(c, W, H, f) {
    const HZ = cityMap.HZ, g = HZ + f.dy * H, h = f.h * H, x = f.x * W, sw = Math.sin(f.ph) * h * 0.12;
    c.fillStyle = c.strokeStyle = 'rgba(5,5,7,.92)';
    c.beginPath(); c.arc(x, g - h * 0.9, h * 0.085, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(x - h * 0.13, g - h * 0.78); c.lineTo(x + h * 0.13, g - h * 0.78); c.lineTo(x + h * 0.09, g - h * 0.42); c.lineTo(x - h * 0.09, g - h * 0.42); c.closePath(); c.fill();
    c.lineWidth = h * 0.07; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - h * 0.03, g - h * 0.44); c.lineTo(x - h * 0.03 + sw, g); c.moveTo(x + h * 0.03, g - h * 0.44); c.lineTo(x + h * 0.03 - sw, g); c.stroke();
    if (f.umb) { c.beginPath(); c.moveTo(x - h * 0.3, g - h * 0.95); c.quadraticCurveTo(x, g - h * 1.35, x + h * 0.3, g - h * 0.95); c.closePath(); c.fill(); }
  }
  function drawWalker(c, W, H, w) {
    const hh = w.hh, x = w.x, bob = Math.abs(Math.sin(w.ph)) * hh * 0.018, top = H - hh + bob;   // the head's crown
    const hr = hh * 0.12, sh = top + hr * 2.1, sw_ = hh * 0.36;
    c.save(); c.filter = `blur(${Math.max(4, Math.round(hh / 22))}px)`;
    c.fillStyle = 'rgba(5,5,7,.93)';
    // shoulders and torso, running off the bottom of the frame (no legs from a café window)
    c.beginPath(); c.moveTo(x - sw_ * 0.62, H + 10);
    c.quadraticCurveTo(x - sw_ * 0.6, sh + hr * 0.3, x - sw_ * 0.18, sh - hr * 0.1);
    c.lineTo(x + sw_ * 0.18, sh - hr * 0.1);
    c.quadraticCurveTo(x + sw_ * 0.6, sh + hr * 0.3, x + sw_ * 0.62, H + 10);
    c.closePath(); c.fill();
    // head (a hood is bigger and runs into the shoulders)
    c.beginPath();
    if (w.look === 'hood') c.ellipse(x + w.dir * hr * 0.15, top + hr * 1.05, hr * 1.3, hr * 1.35, 0, 0, Math.PI * 2);
    else c.ellipse(x + w.dir * hr * 0.15, top + hr, hr * 0.88, hr * 1.05, 0, 0, Math.PI * 2);
    c.fill();
    if (w.look === 'hat') c.fillRect(x - hr * 1.4, top + hr * 0.15, hr * 2.8, hr * 0.3);
    if (w.look === 'umbrella') {   // a dark canopy over the head, its shaft down to a raised hand
      const ux = x + w.dir * hr * 0.5, uy = top - hr * 0.8, ur = hh * 0.42;
      c.beginPath(); c.moveTo(ux - ur, uy + hr * 1.4); c.quadraticCurveTo(ux, uy - hr * 2.6, ux + ur, uy + hr * 1.4); c.closePath(); c.fill();
      c.fillRect(ux - hr * 0.08, uy, hr * 0.16, sh - uy + hr);
    }
    c.restore();
    // the street light catches one edge of them
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(c, x - w.dir * sw_ * 0.5, sh + hr, hh * 0.35, SODIUM, 0.08, 0.6);
    c.restore();
  }

    function compose(t) {
    const c = bgx, W = bgc.width, H = bgc.height;
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.drawImage(still, 0, 0);
    if (!sceneOn()) return;
    if (SCENES[scene]) { SCENES[scene].draw(c, W, H, t); return; }
    if (opts.city && cityMap) {
      const M = cityMap, HZ = M.HZ;
      c.save(); c.filter = 'blur(1px)'; for (const f of folk) drawFolk(c, W, H, f); c.restore();
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const k of cars) {
        const x = k.x * W, y = HZ + H * (k.lane ? 0.085 : 0.05) + k.near * H * 0.03, s = H * (0.012 + k.near * 0.014);
        const col = k.lane ? [235, 30, 30] : [255, 236, 200], gap = s * 4.5;
        for (const dx of [-gap / 2, gap / 2]) {
          glow(c, x + dx, y, s * 5, col, k.lane ? 0.45 : 0.55, 2.4);   // the horizontal glare
          glow(c, x + dx, y, s * 1.2, col, 0.9);
          smear(c, x + dx, y + s, H, s * 1.6, col, k.lane ? 0.16 : 0.2);
        }
      }
      // the signal at the corner: green ~6s, amber 1.5s, red ~6s
      const S = M.signal, ph = ((t || 0) / 1000) % 13.5;
      const sc = ph < 6 ? [60, 230, 140] : ph < 7.5 ? [255, 170, 40] : [240, 40, 40];
      glow(c, S.x, S.y, H * 0.06, sc, 0.55); glow(c, S.x, S.y, H * 0.012, sc, 1);
      smear(c, S.x, HZ + 2, H, H * 0.02, sc, 0.22);
      c.restore();
    }
    if (opts.city && moment && moment.kind !== 'glint') {
      if (moment.kind === 'bus') drawBus(c, W, H, moment);
      else {
        const P = moment.pair;
        if (P) drawWalker(c, W, H, Object.assign({}, moment, { x: moment.x - moment.dir * P.gap, hh: P.hh, look: P.look, ph: moment.ph + 1.4 }));
        drawWalker(c, W, H, moment);
      }
    }
  }

  function step(t) {
    sceneRaf = 0;
    if (!fx) return;
    const dt = Math.min(0.05, (t - (step.last || t)) / 1000); step.last = t;
    if (opts.city && bgc) {
      // 12-09 (Eric: "starting empty is jarring"): the street is already going — 2–3 cars a lane spread
      // across the view, a passer-by / bus within a few seconds
      if (!cars.length && !step.seeded) { step.seeded = 1; for (const lane of [0, 1]) for (let i = 0, n = 2 + (Math.random() < .5); i < n; i++) cars.push(newCar(bgc.width, bgc.height, lane, (i + 0.2 + Math.random() * 0.6) / n)); if (!nextMoment) nextMoment = t + 1500 + Math.random() * 2500; }
      for (const lane of [0, 1]) if (cars.filter(k => k.lane === lane).length < 3 && Math.random() < dt * 0.6) cars.push(newCar(bgc.width, bgc.height, lane));
      for (const k of cars) k.x += k.v * dt;
      cars = cars.filter(k => k.x > -0.2 && k.x < 1.2);
      if (!folk.length) for (let i = 0; i < 6; i++) folk.push(newFolk(bgc.width, false));
      if (folk.length < 7 && Math.random() < dt * 0.35) folk.push(newFolk(bgc.width, true));
      for (const f of folk) { f.x += f.v * dt; f.ph += dt * 6; }
      folk = folk.filter(f => f.x > -0.05 && f.x < 1.05);
    } else { cars = []; folk = []; step.seeded = 0; }
    if ((opts.city || opts.nature) && bgc) {
      if (!nextMoment) nextMoment = t + 6000 + Math.random() * 8000;
      if (!moment && t > nextMoment) {
        moment = opts.nature ? (SCENES[scene].moment ? SCENES[scene].moment() : null) : newMoment(bgc.width, bgc.height);
        if (!moment) nextMoment = t + 15000;   // this scene has no passing moment
      }
      if (moment) {
        if (moment.kind === 'glint') moment.age += dt; else { moment.x += moment.v * dt; if (moment.ph != null) moment.ph += dt * 3.4; }
        const W = bgc.width, gone = moment.kind === 'glint' ? moment.age > moment.dur : moment.kind === 'bus' ? (moment.dir > 0 ? moment.x > W * 1.1 : moment.x + moment.len < -W * 0.1)
          : (moment.dir > 0 ? moment.x > W + moment.hh + (moment.pair ? moment.pair.gap : 0) : moment.x < -moment.hh - (moment.pair ? moment.pair.gap : 0));
        if (gone) { nextMoment = t + (moment.kind === 'glint' ? 6000 + Math.random() * 8000 : 7000 + Math.random() * 11000); moment = null; }   // city: someone or a bus every 7–18s
      }
    } else { moment = null; nextMoment = 0; }
    if ((step.n = (step.n || 0) + 1) % 2 === 0) { compose(t); push(); }
    if (sceneOn()) sceneRaf = requestAnimationFrame(step);
    else { compose(); push(); fx.options.mistColor = mistOf(0); }
  }
  // FULL FOG AT ONCE: raindrop-fx builds its mist up from nothing over mistTime (12s), so the view used to start
  // sharp and slowly blur in. Run the mist at 0.05s for half a second, then back to normal.
  function fogNow() {
    if (!fx) return;
    // + a BURST of rain: with the fog full, the scene only shows through drops, and an empty glass took a while
    // to fill (Eric: "Night city takes a bit") — pour for ~1s, then back to the Flow setting
    // 12-09 (Eric: "sudden downpour even at the lowest setting"): the burst follows Flow now — the big
    // drops spawn at the Flow rate (no pour), only the tiny beading droplets burst, scaled by Flow too
    const o = rainOpts();
    Object.assign(fx.options, { mistTime: 0.05, spawnInterval: o.spawnInterval, dropletsPerSeconds: Math.round(2600 * Math.min(1, rate())) });
    clearTimeout(fogNow.t);
    fogNow.t = setTimeout(() => { if (fx) Object.assign(fx.options, rainOpts()); }, 1000);
  }
  // 12-09 (Eric: "fade into the scene when we toggle it on"): the rain canvas fades up over ~1.1s once the
  // first frames are on it (fog full, street busy); switching scene dips it and fades the new one up
  function fadeIn(dip) {
    if (!glass) return;
    const g = glass;
    if (dip) { g.style.transition = 'none'; g.classList.remove('is-in'); void g.offsetWidth; g.style.transition = ''; }
    setTimeout(() => requestAnimationFrame(() => g.classList.add('is-in')), dip ? 120 : 260);
  }
  function sceneLoop() { if (!sceneRaf && fx && sceneOn()) { step.last = 0; sceneRaf = requestAnimationFrame(step); } }
  function retune() {
    if (!fx) return;
    Object.assign(fx.options, rainOpts());
    fx.options.mistColor = mistOf(0);
    if (sw && bgc) paint();   // the album ↔ the night city
    if (sceneOn()) sceneLoop(); else push();
  }

  // the fog: Burial's near-black [.035,.04,.05,.92] made from the album's base (the city: Burial's own)
  function mistOf(f) {
    if (SCENES[scene]) return SCENES[scene].mist.slice();   // each scene's own fog: its tint, darkened
    const cx = mistOf.cx || (mistOf.cx = document.createElement('canvas').getContext('2d'));
    cx.fillStyle = '#16161c'; cx.fillStyle = opts.city ? '#08090b' : sw ? vars().base : '#16161c';   // the city: Burial's near-black fog   // canvas normalises hsl()/rgb() → #rrggbb
    const m = /#([0-9a-f]{6})/i.exec(cx.fillStyle), n = m ? parseInt(m[1], 16) : 0x16161c;
    const ch = s => Math.min(1, ((n >> s) & 255) / 255 * 0.45 + 0.02);
    const L = [0.62, 0.66, 0.8], k = Math.min(1, (f || 0) * 0.85);
    return [ch(16) + (L[0] - ch(16)) * k, ch(8) + (L[1] - ch(8)) * k, ch(0) + (L[2] - ch(0)) * k, 0.92]   // Burial's thick fog always: the wiped trails read dark and clear;
  }
  function push() {
    if (!fx) return;
    if (pushing) { queued = true; return; }
    pushing = true;
    fx.setBackground(bgc).catch(() => {}).then(() => { pushing = false; if (queued) { queued = false; push(); } });
  }

  // album changed: snapshot what's showing, load the new cover, crossfade over ~0.6 s
  function refresh() {
    if (!sw || !bgc) return;
    const img = sw.querySelector('.sw-bgimg');
    const m = img && /url\("?(.*?)"?\)/.exec(img.style.backgroundImage || '');
    const url = m ? m[1].replace(/%22/g, '"') : '';
    if (fx) fx.options.mistColor = mistOf(0);
    if (url === coverUrl && cover) { paint(); push(); return; }
    coverUrl = url;
    prev = document.createElement('canvas'); prev.width = bgc.width; prev.height = bgc.height; prev.getContext('2d').drawImage(still || bgc, 0, 0);
    const im = new Image(); im.crossOrigin = 'anonymous';   // Deezer's CDN sends ACAO:* — needed so WebGL can read it
    im.onload = () => { if (coverUrl !== url) return; cover = im; startFade(); };
    im.onerror = () => { if (coverUrl !== url) return; cover = null; startFade(); };
    if (url) im.src = url; else im.onerror();
  }
  function startFade() {
    fade = 0; cancelAnimationFrame(fadeRaf);
    const t0 = performance.now();
    const f = t => {
      fade = Math.min(1, (t - t0) / 600);
      paint(); push();
      if (fade < 1 && fx) fadeRaf = requestAnimationFrame(f); else prev = null;
    };
    fadeRaf = requestAnimationFrame(f);
  }

  function size() {
    if (!glass) return;
    const r = sw.querySelector('.sw-bg').getBoundingClientRect();
    const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
    glass.width = W; glass.height = H;
    bgc.width = Math.round(W / 2); bgc.height = Math.round(H / 2);   // half-res backdrop: it's blurred anyway
  }

  async function mount(el) {
    if (building) return; building = true;
    try { await loadLib(); } catch (e) { building = false; return; }
    building = false;
    if (!want || document.body.dataset.page !== 'discover' || !el.isConnected || !window.RaindropFX) return;
    unmount();
    sw = el;
    const bg = sw.querySelector('.sw-bg');
    glass = document.createElement('canvas'); glass.className = 'sw-rain';   // starts at opacity 0 (.sw-rain), fadeIn() brings it up
    bg.appendChild(glass);
    bgc = document.createElement('canvas'); bgx = bgc.getContext('2d');
    size();
    cover = null; coverUrl = ''; fade = 1; paint();
    try {
      fx = new window.RaindropFX({
        canvas: glass, background: bgc,
        // the Burial theme's glass (themes.js BURIAL); flow + Night city on top
        mist: true, mistColor: mistOf(0), mistBlurStep: 4, backgroundBlurSteps: 3,
        spawnSize: [26, 70], dropletSize: [10, 26],
        ...rainOpts(),
      });
      fx.start(); fogNow(); sceneLoop(); fadeIn();
    } catch (er) { console.warn('raindrop-fx', er); fx = null; glass.remove(); glass = null; return; }
    sw.classList.add('has-rain');
    refresh();
    // the album changes by rewriting .sw-bgimg's background and .sw's --acc/--base
    let t = 0; const later = () => { clearTimeout(t); t = setTimeout(refresh, 60); };
    mo = new MutationObserver(later);
    mo.observe(sw, { attributes: true, attributeFilter: ['style'] });
    mo.observe(sw.querySelector('.sw-bgimg'), { attributes: true, attributeFilter: ['style'] });
  }

  function unmount() {
    cancelAnimationFrame(fadeRaf); cancelAnimationFrame(sceneRaf); sceneRaf = 0;
    cars = []; folk = []; cityMap = null; natureMap = null; moment = null; nextMoment = 0; step.seeded = 0;
    if (mo) { mo.disconnect(); mo = null; }
    if (fx) { try { fx.destroy(); } catch (e) {} fx = null; }
    if (glass) glass.remove();
    if (sw) sw.classList.remove('has-rain');
    glass = bgc = bgx = sw = cover = prev = still = null; coverUrl = ''; pushing = queued = false;
  }

  // the Discover page draws itself after the route change — wait (briefly) for its .sw
  let tries = 0, pollRaf = 0;
  function sync() {
    cancelAnimationFrame(pollRaf);
    const onDiscover = document.body.dataset.page === 'discover';
    if (!want || !onDiscover || reduce) { unmount(); return; }
    tries = 0;
    const look = () => {
      const el = document.querySelector('.sw');
      if (el && el.querySelector('.sw-bg')) { if (el !== sw || !el.contains(glass)) mount(el); return; }
      if (++tries < 180) pollRaf = requestAnimationFrame(look);
    };
    look();
  }
  addEventListener('hashchange', () => setTimeout(sync, 0));
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (sw) { const el = sw; unmount(); mount(el); } }, 250); });
  sync();
})();
