/* ════════════════════════════════════════════════════════════════════════════
   DISCOVER RAIN (Eric 12-08: "add that raindrop effect to the discover mode,
   in the marketing tab as a discover rain setting below the artist stuff …
   using the blurred album bg we have already").

   In the Marketing menu, under the page themes:
     Discover rain   on/off                          sdweb:rain
     Flow            drizzle → downpour (0.5 = Burial) sdweb:rainFlow
     Car             wind-laid streaks + lights going by  sdweb:rainCar
     Thunderstorm    lightning, heavier rain, darker      sdweb:rainStorm
     People          blurred figures walking past         sdweb:rainPeople

   On #/discover a canvas goes inside .sw-bg (behind the columns) and
   raindrop-fx (vendor/raindrop-fx.js, MIT, the Burial theme's lib) runs on it
   with the Burial theme's options. Its BACKGROUND is ours, half-res:
     still  = a repaint of .sw-bg (base gradient, accent glow, the cover
              saturated + lightly blurred) — redrawn only when the album changes
     scene  = what's beyond the glass, drawn over `still` every other frame
              while Car / Thunderstorm / People is on: passing lights, people,
              lightning — then handed to the fx (setBackground), which blurs it
              for the view through the fog, while the drops refract it sharper.
   Without Car the rain falls about straight, with a little more wander than
   Burial's (xShifting 0–.22). With Car every drop is leaned the same way by
   overriding each raindrop's `shifting` every frame (the lib only ever gives a
   random ±). Lightning also lights the fog itself (mistColor is read live).
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  const SD = window.SD;
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let want = ls('sdweb:rain', '0') === '1';
  let flow = (() => { const f = parseFloat(ls('sdweb:rainFlow', '0.5')); return f >= 0 && f <= 1 ? f : 0.5; })();
  const opts = { car: ls('sdweb:rainCar', '0') === '1', storm: ls('sdweb:rainStorm', '0') === '1', people: ls('sdweb:rainPeople', '0') === '1' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sceneOn = () => opts.car || opts.storm || opts.people;

  // FLOW: ×1 (Burial) at 0.5, ×0.25 at 0, ×3.5 at 1; a storm adds half again
  const rate = () => (flow <= 0.5 ? 0.25 + 1.5 * flow : 1 + (flow - 0.5) * 5) * (opts.storm ? 1.5 : 1);
  function rainOpts() {
    const k = rate(), c = opts.car ? 1 : 0;
    return {
      spawnInterval: [0.08 / k, 0.22 / k],
      dropletsPerSeconds: Math.round(380 * k),
      spawnLimit: Math.round(900 * Math.max(0.5, Math.min(2.6, k))),
      gravity: 2400 + 3600 * c,                // CAR: streaks, not beads
      slipRate: 0.5 + 0.4 * c,
      evaporate: 14 + 22 * c,
      trailDropDensity: 0.2 + 0.35 * c,
      motionInterval: c ? [0.04, 0.1] : [0.08, 0.35],
      xShifting: opts.storm ? [0, 0.32] : [0, 0.22],   // no car: about straight, a bit more wander than Burial's [0, .1]
      mistTime: c ? 6 : 12,
    };
  }

  /* ── the menu ─────────────────────────────────────────────────────────────── */
  const menu = document.querySelector('.mkb-menu');
  let showUI = () => {};
  if (menu) {
    const sub = (id, name, note) => `<button type="button" class="mkb-tog mkb-sub" data-rx="${id}"><span class="mkb-t"><b>${name}</b><span>${note}</span></span><span class="mkb-sw-t" aria-hidden="true"></span></button>`;
    menu.insertAdjacentHTML('beforeend', `
      <div class="mkb-sep"></div>
      <div class="mkb-h">Discover</div>
      <button type="button" class="mkb-tog" data-rain>
        <span class="mkb-sw"><i class="mkb-drop"></i></span>
        <span class="mkb-t"><b>Discover rain</b><span>Raindrops on the album glass</span></span>
        <span class="mkb-sw-t" aria-hidden="true"></span>
      </button>
      <div class="mkb-rx">
        <label class="mkb-flow"><span>Flow</span>
          <input type="range" min="0" max="100" step="1" value="${Math.round(flow * 100)}" aria-label="Rain flow rate"><b></b></label>
        ${sub('car', 'Car', 'Driving — rain blown sideways, lights going by')}
        ${sub('storm', 'Thunderstorm', 'Lightning, heavier rain')}
        ${sub('people', 'People walking by', 'Blurred figures behind the glass')}
      </div>`);
    const rx = menu.querySelector('.mkb-rx'), fin = rx.querySelector('input'), fout = rx.querySelector('.mkb-flow b');
    const main = menu.querySelector('[data-rain]');
    const word = () => flow < .15 ? 'Drizzle' : flow < .4 ? 'Light' : flow < .6 ? 'Steady' : flow < .82 ? 'Heavy' : 'Downpour';
    showUI = () => {
      main.classList.toggle('on', want); main.setAttribute('aria-pressed', want);
      rx.classList.toggle('off', !want);
      fout.textContent = word(); rx.querySelector('.mkb-flow').style.setProperty('--fv', (flow * 100) + '%');
      rx.querySelectorAll('[data-rx]').forEach(b => { const v = opts[b.dataset.rx]; b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); });
    };
    showUI();
    fin.addEventListener('input', () => { flow = fin.value / 100; lset('sdweb:rainFlow', String(flow)); showUI(); retune(); });
    main.addEventListener('click', e => {
      e.stopPropagation();   // keep the menu open: these are switches, not pages
      want = !want; lset('sdweb:rain', want ? '1' : '0'); showUI();
      if (want && document.body.dataset.page !== 'discover') { location.hash = '#/discover'; return; }
      sync();
    });
    rx.addEventListener('click', e => {
      const b = e.target.closest('[data-rx]'); if (!b) return;
      e.stopPropagation();
      const k = b.dataset.rx; opts[k] = !opts[k];
      lset('sdweb:rain' + k[0].toUpperCase() + k.slice(1), opts[k] ? '1' : '0');
      if (!want) { want = true; lset('sdweb:rain', '1'); }   // a scene switch turns the rain on too
      showUI();
      if (document.body.dataset.page !== 'discover') { location.hash = '#/discover'; return; }
      if (!fx) sync(); else retune();
    });
  }

  /* ── state ────────────────────────────────────────────────────────────────── */
  let fx = null, glass = null, bgc = null, bgx = null, sw = null, mo = null, still = null;
  let cover = null, coverUrl = '', prev = null;   // prev = snapshot of the last backdrop, for the crossfade
  let fade = 1, fadeRaf = 0, pushing = false, queued = false, building = false, sceneRaf = 0;
  let lights = [], people = [], nextWalker = 0, bolt = null, nextBolt = 0, flash = 0;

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
    const lg = c.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, v.base); lg.addColorStop(1, '#000'); c.fillStyle = lg; c.fillRect(0, 0, W, H);
    c.fillStyle = v.base; c.globalAlpha = .5; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
    const R = Math.max(W, H) * .6;
    const rg = c.createRadialGradient(W * .5, H * .42, 0, W * .5, H * .42, R);
    rg.addColorStop(0, v.acc); rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = .45; c.fillStyle = rg; c.fillRect(0, 0, W, H);
    if (cover && cover.complete && cover.naturalWidth) {
      const s = Math.max(W / cover.naturalWidth, H / cover.naturalHeight) * 1.08, w = cover.naturalWidth * s, h = cover.naturalHeight * s;
      c.globalAlpha = .42; c.filter = `blur(${Math.round(W / 220)}px) saturate(1.4)`;
      c.drawImage(cover, (W - w) / 2, (H - h) / 2, w, h);
      c.filter = 'none';
    }
    c.restore();
    if (prev && fade < 1) { c.save(); c.globalAlpha = 1 - fade; c.drawImage(prev, 0, 0); c.restore(); }
    compose();
  }

  /* ── the scene beyond the glass ───────────────────────────────────────────── */
  const LCOL = ['rgba(243,154,61,1)', 'rgba(255,196,120,1)', 'rgba(235,240,255,1)', 'rgba(230,40,40,1)'];
  function newLight(x) {
    const k = Math.random();
    return { x: x != null ? x : -0.2 - Math.random() * 0.4, y: 0.25 + Math.random() * 0.55, r: 0.06 + Math.random() * 0.16,
      c: LCOL[k < .5 ? 0 : k < .7 ? 1 : k < .88 ? 2 : 3], a: 0.25 + Math.random() * 0.35, v: 0.18 + Math.random() * 0.5, ph: Math.random() * 6 };
  }
  // a passer-by: hood (hands in pockets), umbrella, or long coat; near ones are bigger, faster, darker
  function newWalker() {
    const near = Math.random(), dir = Math.random() < .5 ? 1 : -1;
    return { dir, x: dir > 0 ? -0.15 : 1.15, h: 0.3 + near * 0.32, near, ph: Math.random() * 6,
      kind: Math.random() < .4 ? 'umbrella' : Math.random() < .55 ? 'hood' : 'coat', ground: 0.97 + near * 0.08 };
  }
  // a walking figure as one dark silhouette — the fx's blur turns it into a soft outline
  function figure(c, x, gy, h, ph, dir, kind) {
    const bob = -Math.abs(Math.sin(ph)) * 0.014 * h, hipY = gy - 0.5 * h + bob, sh = gy - 0.82 * h + bob;
    c.lineCap = 'round'; c.lineJoin = 'round';
    // legs: thigh swings ±0.4 rad, the knee folds as the leg comes through
    const leg = p => {
      const s = Math.sin(p), th = s * 0.42, bend = Math.max(0, Math.cos(p)) * 0.5;
      const kx = x + dir * Math.sin(th) * 0.25 * h, ky = hipY + Math.cos(th) * 0.25 * h;
      const fx_ = kx + dir * Math.sin(th - bend) * 0.25 * h, fy = ky + Math.cos(th - bend) * 0.25 * h;
      c.lineWidth = 0.075 * h; c.beginPath(); c.moveTo(x, hipY); c.lineTo(kx, ky); c.lineTo(fx_, fy); c.stroke();
    };
    leg(ph); leg(ph + Math.PI);
    // body: shoulders → hips (a coat flares past the knees)
    const hem = kind === 'coat' ? gy - 0.26 * h : hipY + 0.04 * h, hw = kind === 'coat' ? 0.13 : 0.09;
    c.beginPath();   // rounded shoulders, a slight waist
    c.moveTo(x - 0.105 * h, sh + 0.05 * h);
    c.quadraticCurveTo(x - 0.1 * h, sh - 0.01 * h, x - 0.04 * h, sh - 0.015 * h);
    c.lineTo(x + 0.04 * h, sh - 0.015 * h);
    c.quadraticCurveTo(x + 0.1 * h, sh - 0.01 * h, x + 0.105 * h, sh + 0.05 * h);
    c.quadraticCurveTo(x + 0.08 * h, (sh + hem) / 2, x + hw * h, hem);
    c.lineTo(x - hw * h, hem);
    c.quadraticCurveTo(x - 0.08 * h, (sh + hem) / 2, x - 0.105 * h, sh + 0.05 * h);
    c.closePath(); c.fill();
    c.fillRect(x - 0.03 * h, sh - 0.06 * h, 0.06 * h, 0.06 * h);   // neck
    // arms
    c.lineWidth = 0.055 * h;
    if (kind === 'hood') {   // hands in pockets: short, close, barely moving
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 0.09 * h, sh + 0.02 * h); c.lineTo(x + s * 0.1 * h + dir * 0.02 * h, sh + 0.26 * h); c.stroke(); }
    } else {
      const sw_ = Math.sin(ph) * 0.35;
      c.beginPath(); c.moveTo(x, sh + 0.02 * h); c.lineTo(x - dir * Math.sin(sw_) * 0.3 * h, sh + Math.cos(sw_) * 0.3 * h); c.stroke();
      if (kind !== 'umbrella') { c.beginPath(); c.moveTo(x, sh + 0.02 * h); c.lineTo(x + dir * Math.sin(sw_) * 0.3 * h, sh + Math.cos(sw_) * 0.3 * h); c.stroke(); }
    }
    // head (a hood is bigger and runs into the shoulders)
    c.beginPath();
    if (kind === 'hood') c.ellipse(x + dir * 0.012 * h, sh - 0.075 * h, 0.08 * h, 0.095 * h, dir * 0.12, 0, Math.PI * 2);
    else c.ellipse(x + dir * 0.012 * h, sh - 0.09 * h, 0.058 * h, 0.068 * h, 0, 0, Math.PI * 2);
    c.fill();
    if (kind === 'umbrella') {   // the arm up to the handle, the shaft, a scalloped canopy
      const hx = x + dir * 0.06 * h, hy = sh - 0.02 * h, top = sh - 0.34 * h, w = 0.34 * h;
      c.lineWidth = 0.05 * h; c.beginPath(); c.moveTo(x, sh + 0.03 * h); c.lineTo(hx, hy); c.stroke();
      c.lineWidth = 0.018 * h; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, top); c.stroke();
      c.beginPath(); c.moveTo(hx - w, top + 0.13 * h);
      c.quadraticCurveTo(hx - w * 0.9, top - 0.04 * h, hx, top - 0.06 * h);
      c.quadraticCurveTo(hx + w * 0.9, top - 0.04 * h, hx + w, top + 0.13 * h);
      for (let i = 3; i >= 0; i--) { const a = hx - w + (i + 0.5) * (w / 2), b = hx - w + i * (w / 2); c.quadraticCurveTo(a, top + 0.07 * h, b, top + 0.13 * h); }
      c.closePath(); c.fill();
    }
  }
  // a jagged bolt from the top, with a couple of forks
  function newBolt(W, H) {
    const seg = (x, y, len, ang, depth, out) => {
      const pts = [[x, y]]; let a = ang;
      for (let i = 0; i < len; i++) { a += (Math.random() - 0.5) * 0.9; x += Math.sin(a) * H * 0.045; y += Math.cos(a) * H * 0.045; pts.push([x, y]);
        if (depth < 2 && Math.random() < 0.12) seg(x, y, Math.round(len * 0.4), a + (Math.random() < .5 ? -0.7 : 0.7), depth + 1, out); }
      out.push({ pts, w: depth ? 1.2 : 2.6 });
      return out;
    };
    const x = W * (0.12 + Math.random() * 0.76);
    return { paths: seg(x, -5, 14 + Math.round(Math.random() * 6), (Math.random() - 0.5) * 0.4, 0, []), x: x / W, t0: performance.now() };
  }
  // flash envelope: a double (sometimes triple) flicker, then the afterglow
  function flashAt(t) {
    if (!bolt) return 0;
    const s = (t - bolt.t0) / 1000, bump = (c, w, a) => a * Math.exp(-((s - c) * (s - c)) / (w * w));
    return Math.min(1, bump(0.02, 0.04, 1) + bump(0.16, 0.05, 0.75) + (bolt.triple ? bump(0.34, 0.05, 0.6) : 0) + (s > 0 ? 0.25 * Math.exp(-s * 3) : 0));
  }

  function compose(t) {
    const c = bgx, W = bgc.width, H = bgc.height;
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.drawImage(still, 0, 0);
    if (!sceneOn()) return;
    if (opts.storm) { c.fillStyle = 'rgba(4,6,12,.32)'; c.fillRect(0, 0, W, H); }   // a darker sky
    // lights going by (car)
    if (opts.car && lights.length) {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const L of lights) {
        c.save(); c.translate(L.x * W, L.y * H); c.scale(3.2, 1);
        const r = L.r * H, g = c.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(0, L.c); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = L.a * (0.85 + 0.15 * Math.sin(L.ph)); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
      }
      c.restore();
    }
    // lightning: the sky lights up, the bolt (blurred to a glow by the fx), and everything else goes to silhouette
    if (opts.storm && flash > 0.01) {
      c.save(); c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(bolt.x * W, 0, 0, bolt.x * W, 0, H * 1.2);
      g.addColorStop(0, `rgba(200,212,255,${0.85 * flash})`); g.addColorStop(1, `rgba(120,135,190,${0.25 * flash})`);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.strokeStyle = `rgba(245,248,255,${Math.min(1, flash * 1.4)})`; c.shadowColor = 'rgba(190,205,255,1)'; c.shadowBlur = 12;
      c.lineJoin = 'round';
      for (const p of bolt.paths) { c.lineWidth = p.w; c.beginPath(); p.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
      c.restore();
    }
    // people, in front of it all
    if (opts.people && people.length) {
      for (const p of people) {
        const x = p.x * W, gy = p.ground * H, h = p.h * H;
        // a little backlight from the street so a dark figure still reads on a dark album
        c.save(); c.globalCompositeOperation = 'lighter';
        const hl = c.createRadialGradient(x, gy - h * 0.6, 0, x, gy - h * 0.6, h * 0.75);
        hl.addColorStop(0, 'rgba(243,154,61,.16)'); hl.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = hl; c.fillRect(x - h, gy - h * 1.4, h * 2, h * 1.6); c.restore();
        const ink = `rgba(3,3,5,${(0.6 + 0.3 * p.near).toFixed(2)})`;
        c.fillStyle = ink; c.strokeStyle = ink;
        figure(c, x, gy, h, p.ph, p.dir, p.kind);
      }
    }
  }

  function step(t) {
    sceneRaf = 0;
    if (!fx) return;
    const dt = Math.min(0.05, (t - (step.last || t)) / 1000); step.last = t;
    // CAR: every drop leaned the same way (raindrop-fx re-rolls a random ±shifting now and then; keep overriding it)
    const drops = fx.simulator && fx.simulator.raindrops;
    if (opts.car && drops) for (const r of drops) { if (r._w == null) r._w = 0.7 + Math.random() * 0.6; r.shifting = 1.7 * r._w; }
    if (opts.car) {
      while (lights.length < 9) lights.push(newLight(Math.random() * 1.2 - 0.2));
      for (const L of lights) { L.x += L.v * (0.3 + L.r * 4) * dt; L.ph += dt * 9; }
      for (let i = 0; i < lights.length; i++) if (lights[i].x > 1.3) lights[i] = newLight();
    } else lights = [];
    if (opts.people) {
      if (t > nextWalker && people.length < 3) { people.push(newWalker()); nextWalker = t + (5 + Math.random() * 9) * 1000; }
      const Wpx = bgc.width, Hpx = bgc.height;
      for (const p of people) {
        const walk = p.h * Hpx * 0.55 / Wpx;   // about half a body height a second, in screen widths
        p.x += (p.dir * walk + (opts.car ? 0.25 + p.near * 0.4 : 0)) * dt;   // from a moving car they slide past the window
        p.ph += dt * 5.2;   // ~1.6 strides a second
      }
      people = people.filter(p => p.x > -0.3 && p.x < 1.3);
    } else people = [];
    if (opts.storm) {
      if (!nextBolt) nextBolt = t + 2500 + Math.random() * 4000;
      if (t > nextBolt) { bolt = newBolt(bgc.width, bgc.height); bolt.triple = Math.random() < .35; nextBolt = t + 5000 + Math.random() * 9000; }
      flash = flashAt(t);
      if (bolt && t - bolt.t0 > 1500) bolt = null;
    } else { bolt = null; flash = 0; nextBolt = 0; }
    // the fog takes the flash too (it's in front of everything)
    fx.options.mistColor = mistOf(flash);
    if ((step.n = (step.n || 0) + 1) % 2 === 0 || flash > 0.05) { compose(t); push(); }
    if (sceneOn()) sceneRaf = requestAnimationFrame(step);
    else { compose(); push(); fx.options.mistColor = mistOf(0); }
  }
  function sceneLoop() { if (!sceneRaf && fx && sceneOn()) { step.last = 0; sceneRaf = requestAnimationFrame(step); } }
  function retune() {
    if (!fx) return;
    Object.assign(fx.options, rainOpts());
    fx.options.mistColor = mistOf(0);
    if (!opts.car && fx.simulator) for (const r of fx.simulator.raindrops) r.shifting = 0;   // straighten up when the car stops
    if (sceneOn()) sceneLoop(); else { compose(); push(); }
  }

  // the fog: Burial's near-black [.035,.04,.05,.92] made from the album's base; a little thinner when there's
  // a scene to see through it; lightning washes it blue-white
  function mistOf(f) {
    const cx = mistOf.cx || (mistOf.cx = document.createElement('canvas').getContext('2d'));
    cx.fillStyle = '#16161c'; cx.fillStyle = sw ? vars().base : '#16161c';   // canvas normalises hsl()/rgb() → #rrggbb
    const m = /#([0-9a-f]{6})/i.exec(cx.fillStyle), n = m ? parseInt(m[1], 16) : 0x16161c;
    const ch = s => Math.min(1, ((n >> s) & 255) / 255 * 0.45 + 0.02);
    const L = [0.62, 0.66, 0.8], k = Math.min(1, (f || 0) * 0.85);
    return [ch(16) + (L[0] - ch(16)) * k, ch(8) + (L[1] - ch(8)) * k, ch(0) + (L[2] - ch(0)) * k, sceneOn() ? 0.84 : 0.9];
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
    if (fx) fx.options.mistColor = mistOf(flash);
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
    glass = document.createElement('canvas'); glass.className = 'sw-rain';
    bg.appendChild(glass);
    bgc = document.createElement('canvas'); bgx = bgc.getContext('2d');
    size();
    cover = null; coverUrl = ''; fade = 1; paint();
    try {
      fx = new window.RaindropFX({
        canvas: glass, background: bgc,
        // the Burial theme's glass (themes.js BURIAL); flow + Car + Thunderstorm on top
        mist: true, mistColor: mistOf(0), mistBlurStep: 4, backgroundBlurSteps: 3,
        spawnSize: [26, 70], dropletSize: [10, 26],
        ...rainOpts(),
      });
      fx.start(); sceneLoop();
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
    lights = []; people = []; bolt = null; flash = 0; nextBolt = 0; nextWalker = 0;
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
