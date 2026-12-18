/* ════════════════════════════════════════════════════════════════════════════
   SLAYYYTER — GLASS LOGO MELTING IN A MIDWEST HDR (12-16, Eric: "realistic and simpler — three.js realism
   … a glass version of their logo, keep the circle around the logo, use THEIR logo … the glass melts slowly
   in the hot sun as it sits in a real midwest HDR scene"). MOCK / demo only.

   · The scene is a real HDR photo: Poly Haven "Rural Asphalt Road" (CC0, Alexander Scholten), 2k .hdr loaded
     at runtime from Poly Haven's CDN (CORS open). It lights everything (PMREM environment) and is projected
     onto the ground with three's GroundedSkybox, so the logo SITS on the road. The SUN direction is read off
     the HDR (its brightest texel) and a directional light there casts a real shadow onto a ShadowMaterial.
   · The LOGO is Slayyyter's own artwork, from a file Eric supplies: images/mk/slayyyter-logo.svg (best) or
     .png (traced: alpha → marching squares → simplified loops → shapes with holes). Extruded thick with a
     bevel, tessellated so it can deform, MeshPhysicalMaterial glass (transmission, IOR 1.5, a faint pink
     attenuation). No file → the scene shows without a logo (never a stand-in).
   · MELT = AN ICE SIM (12-16, Eric: "it's just compressing — I want an ice sim"): see makeIce — an eroding
     signed distance field re-meshed by MarchingCubes, drips, a spreading meltwater puddle; it melts in ~40s,
     holds, freezes back and goes again.
   · The camera frames the logo in the LEFT side zone (setViewOffset) and drifts a little with the cursor.
   needs the import map in index.html (three + three/addons/).
   window.SLAYGLASS = { start(canvas), stop() }.
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const HDR = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/rural_asphalt_road_2k.hdr';
  const LOGO = ['images/mk/slayyyter-logo.svg', 'images/mk/slayyyter-logo.png'];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let camAz = 0, on = false, raf = 0, R = null, scene = null, cam = null, mats = [], logo = null, t0 = 0, cv = null, mods = null;
  const mouse = { x: 0, y: 0, ex: 0, ey: 0 };

  const MELT = false;    // 12-16 Eric: the melt / drips / puddle are OFF for now (makeIce kept; set true to bring it back)
  const FLUID = false;   // 12-16 Eric: "holy shit this is laggy, stop it" — the WebGPU particle meltwater is OFF (set true to bring it back)
  let gpu = null;   // { WEBGPU, TSL, PF } when WebGPU + threejs-particle-fluids load
  function libs() {
    mods = mods || Promise.all([
      import('three'), import('three/addons/loaders/HDRLoader.js'), import('three/addons/loaders/SVGLoader.js'),
      import('three/addons/objects/GroundedSkybox.js'), import('three/addons/objects/MarchingCubes.js'),
      FLUID && navigator.gpu ? Promise.all([import('three/webgpu'), import('three/tsl'), import('threejs-particle-fluids')]).catch(e => { console.warn('[slay] no fluid', e); return null; }) : null,
    ]);
    return mods;
  }

  /* ── PNG → shapes: alpha grid, marching squares, simplify, nest holes ── */
  function traceImage(THREE, img) {
    const S = 420, k = S / Math.max(img.width, img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
    const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
    const x = c.getContext('2d'); x.drawImage(img, 1, 1, w, h);
    const px = x.getImageData(0, 0, w + 2, h + 2).data;
    // ink = opaque AND unlike the background (a logo on solid white — Eric's slayyyter circle.png — has no alpha)
    const c0 = (1 * (w + 2) + 1) * 4, bg = [px[c0], px[c0 + 1], px[c0 + 2]], opaqueBg = px[c0 + 3] > 200;
    const W = w + 2, H = h + 2, A = (i, j) => {
      if (i < 1 || j < 1 || i >= W - 1 || j >= H - 1) return 0;
      const o = (j * W + i) * 4; if (px[o + 3] <= 127) return 0;
      if (!opaqueBg) return 1;
      return Math.abs(px[o] - bg[0]) + Math.abs(px[o + 1] - bg[1]) + Math.abs(px[o + 2] - bg[2]) > 120 ? 1 : 0;
    };
    // marching squares → segments between edge midpoints, keyed for linking
    const segs = new Map(), key = (a, b) => a + ',' + b;
    const add = (p, q) => { segs.set(key(p[0], p[1]), q); };
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const tl = A(i, j), tr = A(i + 1, j), br = A(i + 1, j + 1), bl = A(i, j + 1);
      const code = tl * 8 + tr * 4 + br * 2 + bl;
      const T = [i + .5, j], Rt = [i + 1, j + .5], B = [i + .5, j + 1], L = [i, j + .5];
      // oriented so the filled side is on the left; saddles split
      switch (code) {
        case 1: add(L, B); break; case 2: add(B, Rt); break; case 3: add(L, Rt); break; case 4: add(Rt, T); break;
        case 5: add(L, T); add(Rt, B); break; case 6: add(B, T); break; case 7: add(L, T); break; case 8: add(T, L); break;
        case 9: add(T, B); break; case 10: add(T, Rt); add(B, L); break; case 11: add(T, Rt); break; case 12: add(Rt, L); break;
        case 13: add(Rt, B); break; case 14: add(B, L); break; default: break;
      }
    }
    const loops = [];
    while (segs.size) {
      const [k0, first] = segs.entries().next().value; segs.delete(k0);
      const start = k0.split(',').map(Number), pts = [start]; let cur = first, guard = 0;
      while (guard++ < 200000) { pts.push(cur); const kk = key(cur[0], cur[1]); const nx = segs.get(kk); if (!nx) break; segs.delete(kk); cur = nx; if (cur[0] === start[0] && cur[1] === start[1]) break; }
      if (pts.length > 8) loops.push(rdp(pts, 0.7));
    }
    function rdp(P, eps) {
      if (P.length < 3) return P;
      const [a, b] = [P[0], P[P.length - 1]]; let mx = 0, at = 0;
      for (let i = 1; i < P.length - 1; i++) { const d = Math.abs((b[1] - a[1]) * P[i][0] - (b[0] - a[0]) * P[i][1] + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1); if (d > mx) { mx = d; at = i; } }
      return mx > eps ? rdp(P.slice(0, at + 1), eps).slice(0, -1).concat(rdp(P.slice(at), eps)) : [a, b];
    }
    const inside = (pt, poly) => { let c2 = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c2 = !c2; } return c2; };
    const area = p => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
    const info = loops.map(p => ({ p, a: Math.abs(area(p)), depth: 0, parent: null }));
    info.forEach(o => { info.forEach(q => { if (q !== o && q.a > o.a && inside(o.p[0], q.p)) { o.depth++; if (!o.parent || q.a < o.parent.a) o.parent = q; } }); });
    const toV = p => p.map(q => new THREE.Vector2(q[0], -q[1]));
    const shapes = new Map();
    info.filter(o => o.depth % 2 === 0).forEach(o => { const s = new THREE.Shape(toV(o.p)); shapes.set(o, s); });
    info.filter(o => o.depth % 2 === 1).forEach(o => { const s = shapes.get(o.parent); if (s) s.holes.push(new THREE.Path(toV(o.p))); });
    return [...shapes.values()];
  }

  async function loadLogo(THREE, SVGLoader) {
    if (window.SLAY_LOGO_SVG) return new SVGLoader().parse(window.SLAY_LOGO_SVG).paths.flatMap(p => SVGLoader.createShapes(p)).map(s => flipY(THREE, s));   // (dev testing only)
    for (const url of LOGO) {
      try {
        const r = await fetch(url + '?v=1'); if (!r.ok) continue;
        if (url.endsWith('.svg')) { const d = new SVGLoader().parse(await r.text()); return d.paths.flatMap(p => SVGLoader.createShapes(p)).map(s => { s.getPoints(); return s; }).map(s => flipY(THREE, s)); }
        const img = new Image(); img.src = URL.createObjectURL(await r.blob()); await img.decode(); return traceImage(THREE, img);
      } catch (e) { /* try the next */ }
    }
    return null;
  }
  function flipY(THREE, s) {   // SVG y runs down
    const f = pts => pts.map(p => new THREE.Vector2(p.x, -p.y));
    const n = new THREE.Shape(f(s.getPoints(24))); s.holes.forEach(h => n.holes.push(new THREE.Path(f(h.getPoints(24))))); return n;
  }

  function sunFromHdr(THREE, tex) {
    const { data, width, height } = tex.image; let best = -1, bi = 0;
    const toF = THREE.DataUtils.fromHalfFloat, half = data instanceof Uint16Array;
    for (let i = 0; i < width * height; i += 3) {   // every third texel is plenty
      const r = half ? toF(data[i * 4]) : data[i * 4], g = half ? toF(data[i * 4 + 1]) : data[i * 4 + 1], b = half ? toF(data[i * 4 + 2]) : data[i * 4 + 2];
      const l = r * .2126 + g * .7152 + b * .0722; if (l > best) { best = l; bi = i; }
    }
    const u = (bi % width) / width, v = Math.floor(bi / width) / height;
    const phi = u * Math.PI * 2, th = v * Math.PI;   // three's equirect mapping
    return new THREE.Vector3(-Math.sin(th) * Math.cos(phi), Math.cos(th), -Math.sin(th) * Math.sin(phi)).normalize();
  }

  /* ── THE ICE SIM (12-16, Eric: "it's just compressing — I want an ice sim if possible") ──────────────────
     The logo is a SIGNED DISTANCE FIELD: its 2D outline is rasterised and distance-transformed (Felzenszwalb
     EDT, inside and out), then extruded into 3D with rounded edges. MELTING ERODES that field — faster near
     the top (the sun) and unevenly (a fixed 3D noise = pitting), less through the depth than round the
     outline — and three's MarchingCubes re-polygonises it a few times a second, so strokes thin out,
     break and vanish and edges round off like ice, instead of the mesh squashing. DRIPS bead on the
     undersides (found by walking the field down a column), hang, fall to the road and feed the PUDDLE: a
     wet, mirror-smooth patch on the asphalt (alpha map redrawn on a canvas) that spreads with the melted
     volume. When it's gone it holds, then freezes back (the melt runs backwards) and goes again. */
  let ice = null, water = null, busy = false;
  const PROF = { fill: 0, mc: 0, puddle: 0, render: 0 };   // dev: worst ms seen
  const prof = (k, t) => { PROF[k] = Math.max(PROF[k], performance.now() - t); };
  function makeIce(THREE, MarchingCubes, shapes, xMax, xMin) {
    const HGT = 1.88, D = 0.19, ROUND = 0.03;                 // logo height, half depth, edge round (world units)
    const N = 44, S = 1.3;   // coarse on purpose: re-meshing runs on the main thread                                    // grid resolution, the cube's half size
    // the outline → a distance field (2D), in world units
    const PX = 200, M = 0.4, W2 = Math.ceil((xMax - xMin + 2 * M) * PX), H2 = Math.ceil((HGT + 2 * M) * PX);
    const cvs = document.createElement('canvas'); cvs.width = W2; cvs.height = H2;
    const cx2 = cvs.getContext('2d'); cx2.fillStyle = '#fff'; cx2.beginPath();
    const toPx = p => [(p.x - xMin + M) * PX, H2 - (p.y + M) * PX];
    shapes.forEach(sh => { [sh.getPoints(32), ...sh.holes.map(h => h.getPoints(32))].forEach(pts => { pts.forEach((p, i) => { const [a, b] = toPx(p); i ? cx2.lineTo(a, b) : cx2.moveTo(a, b); }); cx2.closePath(); }); });
    cx2.fill('evenodd');
    const img = cx2.getImageData(0, 0, W2, H2).data, INF = 1e20;
    const fin = new Float64Array(W2 * H2), fout = new Float64Array(W2 * H2);
    for (let i = 0; i < W2 * H2; i++) { const inside = img[i * 4] > 127; fin[i] = inside ? INF : 0; fout[i] = inside ? 0 : INF; }
    edt(fin, W2, H2); edt(fout, W2, H2);
    const sd2 = new Float32Array(W2 * H2);
    for (let i = 0; i < W2 * H2; i++) sd2[i] = (Math.sqrt(fout[i]) - Math.sqrt(fin[i])) / PX;   // <0 inside
    const d2 = (x, y) => {
      const u = (x - xMin + M) * PX, v = H2 - (y + M) * PX;
      if (u < 0 || v < 0 || u >= W2 - 1 || v >= H2 - 1) return 1;
      const i = u | 0, j = v | 0, fu = u - i, fv = v - j, o = j * W2 + i;
      return (sd2[o] * (1 - fu) + sd2[o + 1] * fu) * (1 - fv) + (sd2[o + W2] * (1 - fu) + sd2[o + W2 + 1] * fu) * fv;
    };
    // a fixed 3D noise per voxel: pits, so it doesn't erode evenly
    const R = SD.rand('slay-ice'), NZ = new Float32Array(N * N * N);
    const lat = Array.from({ length: 9 * 9 * 9 }, () => R());
    const vn = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k;
      const L = (a, b, c) => lat[(((a % 9) + 9) % 9) + (((b % 9) + 9) % 9) * 9 + (((c % 9) + 9) % 9) * 81];
      const s = t => t * t * (3 - 2 * t), ux = s(fx), uy = s(fy), uz = s(fz), m = (a, b, t) => a + (b - a) * t;
      return m(m(m(L(i, j, k), L(i + 1, j, k), ux), m(L(i, j + 1, k), L(i + 1, j + 1, k), ux), uy), m(m(L(i, j, k + 1), L(i + 1, j, k + 1), ux), m(L(i, j + 1, k + 1), L(i + 1, j + 1, k + 1), ux), uy), uz); };
    const X = i => (i - N / 2) / (N / 2) * S;                  // grid index → logo coords
    const Y = j => (j - N / 2) / (N / 2) * S + S - 0.04;
    for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++)
      NZ[i + N * j + N * N * k] = vn(X(i) * 2.6 + 3.3, Y(j) * 2.6, X(k) * 2.6) * 0.6 + vn(X(i) * 7, Y(j) * 7, X(k) * 7 + 5) * 0.4;
    const sdf = (x, y, z, e, d2v) => {
      const a = d2v + e, b = Math.abs(z) - (D - e * 0.4);
      return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - ROUND;
    };
    const rateAt = (y, n) => (0.5 + 0.8 * Math.min(1, Math.max(0, y / HGT))) * (0.62 + 0.76 * n);   // the top melts first, pitted
    // the ice + water materials
    const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 0.4, ior: 1.31, roughness: 0.06, metalness: 0,
      attenuationColor: new THREE.Color('#ff2a3a'), attenuationDistance: 1.1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.25, specularIntensity: 1 });
    const mc = new MarchingCubes(N, iceMat, false, false, 30000);   // sized to the mesh: the WHOLE buffer is re-uploaded otherwise (was 160k = ~11 MB a rebuild → 50–140 ms stalls)
    mc.isolation = 0; mc.scale.setScalar(S); mc.position.y = S - 0.04; mc.castShadow = true;
    const group = new THREE.Group(); group.add(mc);
    let melt = -1;
    /* The field is rebuilt IN SLICES (12-16, Eric: "why is it so laggy" — measured: one rebuild blocked
       the page for up to ~80 ms). Each frame fills a few z-slices of a back buffer within a ~4 ms budget;
       when the last slice is done it is copied into MarchingCubes and polygonised (~5–10 ms). The
       per-voxel erosion rate (height × pitting noise) is fixed, so it is precomputed once. */
    const RATE = new Float32Array(N * N * N);
    for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) RATE[i + N * j + N * N * k] = rateAt(Y(j), NZ[i + N * j + N * N * k]);
    const back = new Float32Array(N * N * N), col = new Float32Array(N * N), XS = new Float32Array(N), YS = new Float32Array(N);
    for (let i = 0; i < N; i++) { XS[i] = X(i); YS[i] = Y(i); }
    let job = null;   // { m, k } while a rebuild is under way
    function begin(m) {
      const sag = m * 0.1;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) col[i + N * j] = d2(XS[i], YS[j] * (1 + sag));
      back.fill(-10);
      job = { m, k: 1 };
    }
    function work(budget) {   // → true when the rebuild finished this call
      if (!job) return false;
      const t0w = performance.now(), m = job.m, em = m * 0.1;
      while (job.k < N - 1) {
        const k = job.k++, z = Math.abs(XS[k]), zo = N * N * k;
        for (let j = 1; j < N - 1; j++) {
          const y = YS[j]; if (y < 0) continue;
          const jo = N * j;
          for (let i = 1; i < N - 1; i++) {
            const c = col[i + jo]; if (c > 0.35) continue;
            const q = i + jo + zo, e = em * RATE[q];
            const A = c + e, Bz = z - (D - e * 0.4);
            const inner = A > Bz ? A : Bz;
            const ax = A > 0 ? A : 0, bx = Bz > 0 ? Bz : 0;
            back[q] = -((inner < 0 ? inner : 0) + Math.sqrt(ax * ax + bx * bx) - ROUND) * 30;
          }
        }
        if (performance.now() - t0w > budget) return false;
      }
      const tB = performance.now();
      mc.reset(); mc.field.set(back); mc.update(); prof('mc', tB);
      const used = mc.count * 3;
      ['position', 'normal'].forEach(nm => { const at = mc.geometry.getAttribute(nm); if (at.clearUpdateRanges) { at.clearUpdateRanges(); at.addUpdateRange(0, Math.max(3, used)); } });
      job = null; return true;
    }
    function fill(m) { begin(m); while (!work(1e9)); }   // the very first one, in one go

    // the puddle: a wet mirror patch on the road, its alpha drawn on a canvas
    const PC = document.createElement('canvas'); PC.width = PC.height = 256;
    const pg = PC.getContext('2d'), ptex = new THREE.CanvasTexture(PC);
    const PSZ = 5;
    const pud = new THREE.Mesh(new THREE.PlaneGeometry(PSZ, PSZ), new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#14070a'), roughness: 0.08, metalness: 0,
      clearcoat: 0.6, clearcoatRoughness: 0.05, envMapIntensity: 0.55, specularIntensity: 0.6, transparent: true, alphaMap: ptex, depthWrite: false }));
    pud.rotation.x = -Math.PI / 2; pud.position.y = 0.004; pud.renderOrder = 1; group.add(pud);
    const foot = []; for (let x = xMin; x <= xMax; x += 0.05) if (d2(x, 0.02) < 0) foot.push(x);   // where the logo meets the road
    const splats = [];
    function puddle(m) {
      const tP = performance.now(); try { puddle0(m); } finally { prof('puddle', tP); }
    }
    function puddle0(m) {   // solid blobs (no getImageData / threshold — that readback cost ~18 ms)
      pg.clearRect(0, 0, 256, 256); pg.fillStyle = 'rgba(255,255,255,.66)';
      const px = v => (v / PSZ + 0.5) * 256, r0 = (0.05 + m * 0.75) * 256 / PSZ;
      const dot = (x, z, r) => { pg.beginPath(); pg.ellipse(px(x), px(z), r, r * 0.8, 0, 0, 6.29); pg.fill(); };
      pg.beginPath();
      if (m > 0.02) foot.forEach((x, i) => { const r = r0 * (0.8 + 0.4 * Math.abs(Math.sin(i * 2.3))); pg.moveTo(px(x) + r, px(Math.sin(i * 1.7) * 0.05 * m)); pg.ellipse(px(x), px(Math.sin(i * 1.7) * 0.05 * m), r, r * 0.8, 0, 0, 6.29); });
      splats.forEach(sp => { const r = sp.r * 256 / PSZ; pg.moveTo(px(sp.x) + r, px(sp.z)); pg.ellipse(px(sp.x), px(sp.z), r, r * 0.8, 0, 0, 6.29); });
      pg.fill();   // one path, filled once: overlaps don't double up
      ptex.needsUpdate = true;
    }
    // drips: bead on an underside, hang, fall, splash into the puddle
    const DROPS = 28, dg = new THREE.SphereGeometry(1, 12, 10);
    const dropMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 0.05, ior: 1.33, roughness: 0.02, attenuationColor: new THREE.Color('#ff4a55'), attenuationDistance: 0.3 });
    const dm = new THREE.InstancedMesh(dg, dropMat, DROPS); dm.count = 0; group.add(dm);
    const drops = [], mtx = new THREE.Matrix4();
    function underside(m) {   // a random column; walk down the field for a point where ice sits over air
      for (let tries = 0; tries < 12; tries++) {
        const x = xMin + Math.random() * (xMax - xMin), z = (Math.random() - 0.5) * D * 1.2;
        let wasIn = false;
        for (let y = HGT; y > 0.08; y -= 0.025) {
          const n = 0.5, inside = sdf(x, y, z, m * 0.1 * rateAt(y, n), d2(x, y)) < 0;
          if (wasIn && !inside) return { x, y: y + 0.01, z };
          wasIn = inside;
        }
      }
      return null;
    }
    let spawnAcc = 0;
    function drips(m, dm2, dt) {
      spawnAcc += Math.max(0, dm2) * 260 + (m > 0.03 && m < 0.98 ? dt * 0.6 : 0);
      while (spawnAcc > 1 && drops.length < DROPS) { spawnAcc -= 1; const p = underside(m); if (p) drops.push({ ...p, r: 0.004, grow: 0.5 + Math.random() * 1.1, vy: 0, falling: false }); }
      spawnAcc = Math.min(spawnAcc, 3);
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        if (!d.falling) { d.r = Math.min(0.03, d.r + dt * 0.026 / d.grow); d.y -= dt * 0.012; d.grow -= dt; if (d.grow <= 0) d.falling = true; }
        else { d.vy -= 9.8 * dt * 0.55; d.y += d.vy * dt; if (d.y <= d.r) { splats.push({ x: d.x + (Math.random() - 0.5) * 0.06, z: d.z + (Math.random() - 0.5) * 0.12, r: 0.06 + Math.random() * 0.07, a: 1 }); if (splats.length > 60) splats.shift(); drops.splice(i, 1); } }
      }
      dm.count = drops.length;
      drops.forEach((d, i) => { const st = d.falling ? 1.25 : 1; mtx.makeScale(d.r, d.r * st, d.r).setPosition(d.x, d.y - (d.falling ? 0 : d.r * 0.6), d.z); dm.setMatrixAt(i, mtx); });
      dm.instanceMatrix.needsUpdate = true;
    }
    let last = 0, acc = 0, wet = false;
    return {
      group, foot, underside, D, HGT,
      useWater() { wet = true; pud.visible = false; dm.visible = false; },
      // m: how melted (0..1); refreezing runs m backwards
      update(m, dt, now) {
        acc += dt;
        if (melt < 0) { melt = m; fill(m); }
        else if (!job && Math.abs(m - melt) > 0.004 && acc > 0.2) { const dm2 = m - melt; melt = m; acc = 0; begin(m); if (!wet) drips(m, dm2, 0); if (m < 0.01) { splats.length = 0; drops.length = 0; } }
        if (job) { const tF = performance.now(); work(4); prof('fill', tF); }
        if (wet) return;
        drips(m, 0, dt);
        if (now - last > 250) { last = now; puddle(m); }
      },
    };
  }
  /* ── MELTWATER = threejs-particle-fluids (12-16, Eric: "can we use this library", github.com/dgreenheck/
     threejs-particle-fluids, MIT; WebGPU only, three r184). A low-level PBF FluidSystem of CAP particles,
     parked pinned far below until released: each frame a compute kernel releases a few at the melting
     FOOT of the ice and at DRIP points under it (in proportion to how fast it's melting), they fall,
     run and pool on the road (a floor + four far walls), and FluidSurfaceRenderer draws them as a
     refracting red-tinted liquid. On refreeze every particle is parked again. ── */
  function makeWater(THREE, G, R, scene, cam, ice) {
    const { Fn, If, instanceIndex, instancedArray, int, uniform, vec4 } = G.TSL;
    const { ParticleSystem, FluidSystem, SimLoop, PrimitiveSet, FluidSurfaceRenderer } = G.PF;
    const CAP = 3000, RAD = 0.021, SP = RAD * 2;   // light on purpose (Eric 12-16: "be as GPU / CPU conscious as possible")
    const parkAt = k => [(k % 120) * 0.25 - 15, -40, Math.floor(k / 120) * 0.25 - 7.5];
    const ps = new ParticleSystem(R, CAP, RAD);
    ps.uploadParticles(Array.from({ length: CAP }, (_, k) => ({ position: parkAt(k) })));
    const fluid = new FluidSystem(ps, { viscosity: 0.02, surfaceTension: 0.14, vorticity: 0.01 });
    ps.setInvMass(fluid.range, 0);
    const fr = { muS: 0.35, muK: 0.25 }, walls = new PrimitiveSet(ps), V = (x, y, z) => new THREE.Vector3(x, y, z);
    walls.addPlane(V(0, 1, 0), V(0, 0, 0), fr);
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, z]) => walls.addPlane(V(x, 0, z), V(-x * 1.6, 0, -z * 1.6), fr));
    const loop = new SimLoop(ps, { substeps: 2, iterations: 2, gravity: V(0, -9.8, 0), colliders: [walls], materials: [fluid] });
    const surface = new FluidSurfaceRenderer(fluid, { renderer: R, scene, camera: cam, colliders: [walls], motionStretch: 0.02,
      bounds: new THREE.Box3(V(-1.65, -0.03, -1.65), V(1.65, 2.1, 1.65)), voxelBudget: 90000,
      appearance: { color: 0xff4a5a, attenuationDistance: 0.4, roughness: 0.02, ior: 1.33 } });
    scene.add(surface.mesh);
    // release kernel: slots [start, start + count) take the positions written into eBuf
    const B = 48, ebuf = instancedArray(new Float32Array(B * 4), 'vec4');
    const eStart = uniform(0, 'float'), eCount = uniform(0, 'float');
    const emit = Fn(() => {
      const i = instanceIndex, slot = int(i).sub(eStart.toInt()).toVar();
      If(slot.greaterThanEqual(0).and(slot.lessThan(eCount.toInt())), () => {
        const p = vec4(ebuf.element(slot).xyz, 0);
        ps.positions.element(i).assign(p); ps.predictedPositions.element(i).assign(p);
        ps.velocities.element(i).assign(vec4(0, -0.08, 0, 0));
        ps.invMass.element(i).assign(1 / fluid.mass);
        fluid.density.element(i).assign(fluid.restDensity);
      });
    })().compute(CAP);
    const park = Fn(() => {
      const i = instanceIndex, f = i.toFloat();
      const p = vec4(f.mod(120).mul(0.25).sub(15), -40, f.div(120).floor().mul(0.25).sub(7.5), 0);
      ps.positions.element(i).assign(p); ps.predictedPositions.element(i).assign(p);
      ps.velocities.element(i).assign(vec4(0, 0, 0, 0)); ps.invMass.element(i).assign(0);
    })().compute(CAP);
    let cursor = 0, owe = 0, lastM = 0, parked = true;
    const v3 = new THREE.Vector3();
    const pick = m => {   // a release point in the ice's frame: mostly the melting foot, sometimes a drip
      if (Math.random() < 0.35) { const u = ice.underside(m); if (u) return v3.set(u.x, u.y - 0.02, u.z); }
      const x = ice.foot[(Math.random() * ice.foot.length) | 0] || 0;
      return v3.set(x + (Math.random() - 0.5) * 0.06, 0.04 + Math.random() * 0.22 * (1 - m * 0.6), (Math.random() < 0.5 ? -1 : 1) * (ice.D + 0.02 + Math.random() * 0.03));
    };
    return {
      async step(m, dt) {
        if (m < 0.005 && !parked) { await R.computeAsync(park); cursor = 0; owe = 0; parked = true; }
        // particles owed in proportion to the melt since the last frame (≈ all of CAP over a full melt)
        owe += Math.max(0, m - lastM) * CAP * 0.95; lastM = m;
        let n = Math.min(B, Math.floor(owe));
        if (n > 0) {
          parked = false; owe -= n;
          if (cursor + n > CAP) cursor = 0;
          const arr = ebuf.value.array, used = [];
          ice.group.updateMatrixWorld();
          for (let k = 0; k < n; k++) {
            let p, tries = 0;
            do { p = pick(m).clone().applyMatrix4(ice.group.matrixWorld); } while (tries++ < 6 && used.some(q => q.distanceToSquared(p) < SP * SP));
            used.push(p); arr[k * 4] = p.x; arr[k * 4 + 1] = p.y; arr[k * 4 + 2] = p.z; arr[k * 4 + 3] = 0;
          }
          ebuf.value.needsUpdate = true;
          eStart.value = cursor; eCount.value = n; cursor += n;
          await R.computeAsync(emit);
        }
        await loop.step(Math.min(1 / 30, Math.max(1 / 240, dt)));
        await surface.update();
      },
      dispose() { try { surface.dispose(); loop.dispose(); ps.dispose(); } catch (e) {} },
    };
  }

  // Felzenszwalb & Huttenlocher's exact squared Euclidean distance transform, in place (0 = feature)
  function edt(g, w, h) {
    const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    const pass = (len, get, set) => {
      for (let q = 0; q < len; q++) f[q] = get(q);
      let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
      for (let q = 1; q < len; q++) {
        let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
      }
      k = 0;
      for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
      for (let q = 0; q < len; q++) set(q, d[q]);
    };
    for (let x = 0; x < w; x++) pass(h, y => g[y * w + x], (y, val) => { g[y * w + x] = val; });
    for (let y = 0; y < h; y++) pass(w, x => g[y * w + x], (x, val) => { g[y * w + x] = val; });
  }

  async function build() {
    const [THREE, { HDRLoader }, { SVGLoader }, { GroundedSkybox }, { MarchingCubes }, fl] = await libs();
    if (!on) return;
    const hdrP = new HDRLoader().loadAsync(HDR);   // download the HDR while the GPU sets up
    hdrP.catch(() => {});
    if (fl) {
      try { R = await fl[2].createParticleRenderer({ canvas: cv, antialias: true }); gpu = { WEBGPU: fl[0], TSL: fl[1], PF: fl[2] }; }
      catch (e) { console.warn('[slay] WebGPU renderer failed, WebGL instead', e); R = null; gpu = null; }
    }
    if (!on) return;
    if (!R) R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(1); R.setSize(innerWidth, innerHeight, false);
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.95; R.outputColorSpace = THREE.SRGBColorSpace;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 500);
    const hdr = await hdrP;
    if (!on) return;
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = hdr;
    const sky = new GroundedSkybox(hdr, 2.2, 90); sky.position.y = 2.2 - 0.01; scene.add(sky);
    // the sun from the HDR: a light there for the shadow
    const sd = sunFromHdr(THREE, hdr);
    // stand roughly opposite the sun, a little to its side: the glass is backlit, its edges catch the light
    camAz = Math.atan2(sd.x, sd.z) + Math.PI - 0.55;
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.copy(sd).multiplyScalar(20); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 50 }); sun.shadow.radius = 4; sun.shadow.bias = -0.0005;
    scene.add(sun);
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.38 })); catcher.rotation.x = -Math.PI / 2; catcher.receiveShadow = true; scene.add(catcher);
    // the logo
    const shapes = await loadLogo(THREE, SVGLoader);
    if (!on) return;
    if (shapes && shapes.length) {
      // scale the outline so the logo stands 2 units tall, centred on x, its foot at y 0
      const all = shapes.flatMap(sh => sh.getPoints(28));
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; all.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
      const s = 1.88 / (y1 - y0), cx = (x0 + x1) / 2, tf = p => new THREE.Vector2((p.x - cx) * s, (p.y - y0) * s);
      const sc = shapes.map(sh => { const m = new THREE.Shape(sh.getPoints(28).map(tf)); sh.holes.forEach(h => m.holes.push(new THREE.Path(h.getPoints(28).map(tf)))); return m; });
      if (!MELT) {   // 12-16 Eric: "keep the ice but take the sim away for now" — the logo as still glass, crisp bevels
        const geo = new THREE.ExtrudeGeometry(sc, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.035, bevelSegments: 6, curveSegments: 10 });
        geo.translate(0, 0.06, -0.15);
        const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 0.4, ior: 1.31, roughness: 0.04, metalness: 0,
          attenuationColor: new THREE.Color('#ff2a3a'), attenuationDistance: 1.1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.25, specularIntensity: 1 });
        logo = new THREE.Mesh(geo, glass); logo.castShadow = true; logo.rotation.y = camAz;
        scene.add(logo);
      } else {
      ice = makeIce(THREE, MarchingCubes, sc, x1 * s - cx * s, (x0 - cx) * s);
      ice.group.rotation.y = camAz;
      scene.add(ice.group);
      }
      if (gpu) {
        try { water = makeWater(THREE, gpu, R, scene, cam, ice); ice.useWater(); }
        catch (e) { console.warn('[slay] fluid setup failed, canvas puddle instead', e); water = null; }
      }
    }
    t0 = performance.now();   // the melt starts when it can be seen (12-16: it used to start while still loading)
    frame();
    cv.classList.add('ready');
  }

  // frame the logo inside the LEFT side zone: the view is offset so world x 0 lands mid-zone
  function framing() {
    const W = innerWidth, H = innerHeight;
    const col = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mk-col')) || 1220;
    const zone = Math.max(240, (W - col) / 2), zx = zone / 2;
    const want = Math.min(zone * 0.78, H * 0.42);                       // the logo's height on screen, px
    const d = (2 / (2 * Math.tan(cam.fov * Math.PI / 360))) * H / want; // camera distance for that
    cam.aspect = W / H; cam.setViewOffset(W, H, W / 2 - zx, -H * 0.06, W, H); cam.updateProjectionMatrix();
    return d;
  }
  const stats = { ms: 0, frames: 0 };
  let lastDraw = 0;
  function frame(now) {
    raf = 0; if (!on || !R) return;
    const tNow = now || performance.now();
    if (tNow - lastDraw < 1000 / 31) { if (!RM) raf = requestAnimationFrame(frame); return; }   // 30fps is plenty for a slow melt
    lastDraw = tNow;
    const time = ((now || performance.now()) - t0) / 1000;
    // the melt cycle: 2s still, ~40s melting, 5s gone, 3s freezing back (the melt runs backwards), again
    const CYC = 50, ct = time % CYC;
    const m = ct < 2 ? 0 : ct < 42 ? Math.pow((ct - 2) / 40, 0.9) : ct < 47 ? 1 : 1 - Math.pow((ct - 47) / 3, 0.6);
    const nowMs = now || performance.now(), dt = Math.min(0.05, nowMs / 1000 - (frame.last || nowMs / 1000));
    frame.last = nowMs / 1000;
    if (ice) ice.update(m, dt, nowMs);
    mouse.ex += (mouse.x - mouse.ex) * 0.04; mouse.ey += (mouse.y - mouse.ey) * 0.04;
    const d = framing(), a = camAz + mouse.ex * 0.18, el = 0.16 + mouse.ey * 0.05;
    cam.position.set(Math.sin(a) * d * Math.cos(el), 1.0 + Math.sin(el) * d, Math.cos(a) * d * Math.cos(el));
    cam.lookAt(0, 0.95, 0);
    const t1 = performance.now(), note = () => { stats.ms = stats.ms * 0.9 + (performance.now() - t1) * 0.1; stats.frames++; };
    if (water) {
      if (!busy) { busy = true; water.step(m, dt).then(() => { if (R) R.render(scene, cam); note(); }).catch(e => { console.warn('[slay] fluid step', e); water = null; }).finally(() => { busy = false; }); }
    } else { const tR = performance.now(); R.render(scene, cam); prof('render', tR); note(); }
    if (!RM) raf = requestAnimationFrame(frame);
  }
  const move = e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; };
  const resize = () => { if (R) { R.setSize(innerWidth, innerHeight, false); if (RM) frame(); } };

  window.SLAYGLASS = {
    skip(sec) { t0 -= sec * 1000; },   // dev: jump the melt forward
    at(sec) { t0 = performance.now() - sec * 1000; },   // dev: show the cycle at this second
    info() { return { prof: Object.fromEntries(Object.entries(PROF).map(([k, v]) => [k, +v.toFixed(1)])), webgpu: !!gpu, water: !!water, ice: !!ice, msPerFrame: +stats.ms.toFixed(1), frames: stats.frames }; },   // dev
    start(canvas) {
      if (on) return; on = true; cv = canvas; t0 = performance.now();
      addEventListener('pointermove', move, { passive: true }); addEventListener('resize', resize);
      build().catch(e => console.warn('[slay glass]', e));
    },
    stop() {
      on = false; cancelAnimationFrame(raf); raf = 0;
      removeEventListener('pointermove', move); removeEventListener('resize', resize);
      if (scene) scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose && m.dispose()); });
      if (scene && scene.environment) scene.environment.dispose();
      if (R) { R.dispose(); try { R.forceContextLoss(); } catch (e) {} }
      if (water) water.dispose();
      R = scene = cam = logo = ice = water = null; mats = []; cv = null; gpu = null; busy = false;
    },
  };
})();
