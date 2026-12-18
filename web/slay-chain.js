/* ════════════════════════════════════════════════════════════════════════════
   SLAYYYTER — A CHAIN OF HER LOGOS (12-16, Eric: "a chain made of the logo — the logos ARE the links — with
   that same ice aesthetic as earlier, maybe keep the HDR"; before that "a real physics sim" and "lightweight
   is the goal"). MOCK / demo only.

   · SCENE: the HDR road again (Poly Haven "Rural Asphalt Road", CC0, hot-linked; GroundedSkybox so the
     ground is real), the sun read off the HDR for a shadow on the road, the camera against the sun so the
     glass is backlit; framed in the LEFT side zone (setViewOffset), VIEW units tall at the chain.
   · LINKS: every link is her logo (images/mk/slayyyter-logo.png traced, or .svg) as red ICE-glass (transmission,
     IOR 1.31, red attenuation), ONE InstancedMesh; each stands along its stretch of chain and every other one
     is turned 90°, so they read as interlocked rings.
   · PHYSICS: a verlet rope from above the top edge down to just over the road (Jakobsen constraints, 24
     passes, two half-steps a frame, damping, a breath of breeze); the bottom link is a little heavier.
   · YOU: the cursor brushes links aside (one nudge per move); press near a link and drag to pull it, let go
     to fling it (not on the page's controls). The camera drifts a touch with the cursor.
   · COST: 30fps cap, pixel ratio 1, 1024 shadow map, nothing drawn while it's settled and the camera still.
   window.SLAYCHAIN = { start(canvas), stop(), info() }.
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const LOGO = ['images/mk/slayyyter-logo.svg', 'images/mk/slayyyter-logo.png'];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HDR = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/rural_asphalt_road_2k.hdr';
  // 12-16 round 6 (Eric: "larger links, the size the logo was before; drooping from the ceiling and hitting the floor;
  // link them by the outer rings, not through the dollar sign"): links ~1 unit across (≈ the still logo's size on
  // screen), pitch 0.84 of a diameter so neighbours overlap only by their ring bands, and the chain is longer than
  // the drop, so the rest of it lies on the road (floor collision + friction).
  const LOGO_D = 1.0, LINK = 0.84, VIEW = 5, CY = 1.9, FLOOR = LOGO_D / 2, SLACK = 3.2;
  let LINKS = 15;                                        // rope points (= links + 1), set from the view in build()
  let on = false, raf = 0, R = null, scene = null, cam = null, cv = null, chainMesh = null, pendant = null, mods = null, group = null, camAz = 0, T3 = null;
  let P = [], Q = [], W = [], twist = 0, twistV = 0, still = 0, lastT = 0, grab = -1;
  const ptr = { x: 0, y: 0, wx: 0, wy: 0, vx: 0, vy: 0, inside: false, t: 0 };

  function libs() {
    mods = mods || Promise.all([import('three'), import('three/addons/loaders/SVGLoader.js'), import('three/addons/loaders/HDRLoader.js'), import('three/addons/objects/GroundedSkybox.js')]);
    return mods;
  }

  /* ── the logo outline (same tracer as before: a PNG on white or with alpha, or an SVG) ── */
  function traceImage(THREE, img) {
    const S = 420, k = S / Math.max(img.width, img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
    const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
    const x = c.getContext('2d'); x.drawImage(img, 1, 1, w, h);
    const px = x.getImageData(0, 0, w + 2, h + 2).data;
    const c0 = (1 * (w + 2) + 1) * 4, bg = [px[c0], px[c0 + 1], px[c0 + 2]], opaqueBg = px[c0 + 3] > 200;
    const W2 = w + 2, H2 = h + 2, A = (i, j) => {
      if (i < 1 || j < 1 || i >= W2 - 1 || j >= H2 - 1) return 0;
      const o = (j * W2 + i) * 4; if (px[o + 3] <= 127) return 0;
      if (!opaqueBg) return 1;
      return Math.abs(px[o] - bg[0]) + Math.abs(px[o + 1] - bg[1]) + Math.abs(px[o + 2] - bg[2]) > 120 ? 1 : 0;
    };
    const segs = new Map(), key = (a, b) => a + ',' + b, add = (p, q) => segs.set(key(p[0], p[1]), q);
    for (let j = 0; j < H2 - 1; j++) for (let i = 0; i < W2 - 1; i++) {
      const code = A(i, j) * 8 + A(i + 1, j) * 4 + A(i + 1, j + 1) * 2 + A(i, j + 1);
      const T = [i + .5, j], Rt = [i + 1, j + .5], B = [i + .5, j + 1], L = [i, j + .5];
      switch (code) {
        case 1: add(L, B); break; case 2: add(B, Rt); break; case 3: add(L, Rt); break; case 4: add(Rt, T); break;
        case 5: add(L, T); add(Rt, B); break; case 6: add(B, T); break; case 7: add(L, T); break; case 8: add(T, L); break;
        case 9: add(T, B); break; case 10: add(T, Rt); add(B, L); break; case 11: add(T, Rt); break; case 12: add(Rt, L); break;
        case 13: add(Rt, B); break; case 14: add(B, L); break; default: break;
      }
    }
    const rdp = (Pt, eps) => {
      if (Pt.length < 3) return Pt;
      const a = Pt[0], b = Pt[Pt.length - 1]; let mx = 0, at = 0;
      for (let i = 1; i < Pt.length - 1; i++) { const d = Math.abs((b[1] - a[1]) * Pt[i][0] - (b[0] - a[0]) * Pt[i][1] + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1); if (d > mx) { mx = d; at = i; } }
      return mx > eps ? rdp(Pt.slice(0, at + 1), eps).slice(0, -1).concat(rdp(Pt.slice(at), eps)) : [a, b];
    };
    const loops = [];
    while (segs.size) {
      const [k0, first] = segs.entries().next().value; segs.delete(k0);
      const start = k0.split(',').map(Number), pts = [start]; let cur = first, guard = 0;
      while (guard++ < 200000) { pts.push(cur); const kk = key(cur[0], cur[1]); const nx = segs.get(kk); if (!nx) break; segs.delete(kk); cur = nx; if (cur[0] === start[0] && cur[1] === start[1]) break; }
      if (pts.length > 8) loops.push(rdp(pts, 0.7));
    }
    const inside = (pt, poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) r = !r; } return r; };
    const area = p => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
    const info = loops.map(p => ({ p, a: Math.abs(area(p)), depth: 0, parent: null }));
    info.forEach(o => info.forEach(q => { if (q !== o && q.a > o.a && inside(o.p[0], q.p)) { o.depth++; if (!o.parent || q.a < o.parent.a) o.parent = q; } }));
    const toV = p => p.map(q => new THREE.Vector2(q[0], -q[1])), shapes = new Map();
    info.filter(o => o.depth % 2 === 0).forEach(o => shapes.set(o, new THREE.Shape(toV(o.p))));
    info.filter(o => o.depth % 2 === 1).forEach(o => { const s = shapes.get(o.parent); if (s) s.holes.push(new THREE.Path(toV(o.p))); });
    return [...shapes.values()];
  }
  async function loadLogo(THREE, SVGLoader) {
    const flipY = s => { const f = pts => pts.map(p => new THREE.Vector2(p.x, -p.y)); const n = new THREE.Shape(f(s.getPoints(24))); s.holes.forEach(h => n.holes.push(new THREE.Path(f(h.getPoints(24))))); return n; };
    for (const url of LOGO) {
      try {
        const r = await fetch(url + '?v=1'); if (!r.ok) continue;
        if (url.endsWith('.svg')) return new SVGLoader().parse(await r.text()).paths.flatMap(p => SVGLoader.createShapes(p)).map(flipY);
        const img = new Image(); img.src = URL.createObjectURL(await r.blob()); await img.decode(); return traceImage(THREE, img);
      } catch (e) { /* next */ }
    }
    return null;
  }

  /* ── framing: the chain's centre in the middle of the LEFT side zone; VIEW units top to bottom at the chain ── */
  const mouse = { x: 0, y: 0, ex: 0, ey: 0 };
  function frameCam() {
    const W = innerWidth, H = innerHeight;
    const col = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mk-col')) || 1220;
    const zx = Math.max(240, (W - col) / 2) / 2;
    cam.aspect = W / H; cam.setViewOffset(W, H, W / 2 - zx, 0, W, H); cam.updateProjectionMatrix();
    const d = (VIEW / 2) / Math.tan(cam.fov * Math.PI / 360), a = camAz, el = 0.1;   // fixed (12-16: the cursor drift re-rendered the scene on every mouse move anywhere — lag)
    cam.position.set(Math.sin(a) * d * Math.cos(el), CY + Math.sin(el) * d, Math.cos(a) * d * Math.cos(el));
    cam.lookAt(0, CY, 0); cam.updateMatrixWorld();
  }
  // screen ↔ the chain's own plane (its local x / y; it faces the camera)
  function toWorld(sx, sy) {
    if (!T3) return [0, 0];
    const ndc = new T3.Vector2(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1), rc = new T3.Raycaster();
    rc.setFromCamera(ndc, cam);
    const n = new T3.Vector3(0, 0, 1).applyQuaternion(group.quaternion), pl = new T3.Plane(n, 0), hit = new T3.Vector3();
    if (!rc.ray.intersectPlane(pl, hit)) return [ptr.wx, ptr.wy];
    group.worldToLocal(hit); return [hit.x, hit.y];
  }
  function toScreen(x, y) {
    const v = group.localToWorld(new T3.Vector3(x, y, 0)).project(cam);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  }

  function sunFromHdr(THREE, tex) {
    const { data, width, height } = tex.image; let best = -1, bi = 0;
    const toF = THREE.DataUtils.fromHalfFloat, half = data instanceof Uint16Array;
    for (let i = 0; i < width * height; i += 3) { const r = half ? toF(data[i * 4]) : data[i * 4], g = half ? toF(data[i * 4 + 1]) : data[i * 4 + 1], b = half ? toF(data[i * 4 + 2]) : data[i * 4 + 2]; const l = r * .2126 + g * .7152 + b * .0722; if (l > best) { best = l; bi = i; } }
    const u = (bi % width) / width, v = Math.floor(bi / width) / height, phi = u * Math.PI * 2, th = v * Math.PI;
    return new THREE.Vector3(-Math.sin(th) * Math.cos(phi), Math.cos(th), -Math.sin(th) * Math.sin(phi)).normalize();
  }
  async function build() {
    const [THREE, { SVGLoader }, { HDRLoader }, { GroundedSkybox }] = await libs();
    if (!on) return; T3 = THREE;
    const hdrP = new HDRLoader().loadAsync(HDR); hdrP.catch(() => {});
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(0.75); R.setSize(innerWidth, innerHeight, false);   // 0.75×: the HDR backdrop is soft anyway
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.95; R.outputColorSpace = THREE.SRGBColorSpace;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    R.transmissionResolutionScale = 0.5;   // the glass's refraction pass re-renders the scene: at half size (GPU cost — measured the page dropping to ~30fps at full)
    R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true;   // shadows re-rendered only when the chain moves (draw())
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 500);
    const [hdr, shapes] = await Promise.all([hdrP, loadLogo(THREE, SVGLoader)]);
    if (!on) return;
    hdr.mapping = THREE.EquirectangularReflectionMapping; scene.environment = hdr;
    const sky = new GroundedSkybox(hdr, 2.2, 90); sky.position.y = 2.2 - 0.01; scene.add(sky);
    const sd = sunFromHdr(THREE, hdr);
    camAz = Math.atan2(sd.x, sd.z) + Math.PI - 0.55;   // against the sun, a little to its side: backlit glass
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.copy(sd).multiplyScalar(20); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6, bottom: -4, near: 1, far: 60 }); sun.shadow.radius = 4; sun.shadow.bias = -0.0005;
    scene.add(sun);
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.36 })); catcher.rotation.x = -Math.PI / 2; catcher.receiveShadow = true; scene.add(catcher);
    group = new THREE.Group(); group.rotation.y = camAz; scene.add(group);
    // every link is her logo in red ice-glass, ONE instanced mesh
    if (shapes && shapes.length) {
      const all = shapes.flatMap(sh => sh.getPoints(28));
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; all.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
      const s2 = LOGO_D / Math.max(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, tf = p => new THREE.Vector2((p.x - cx) * s2, (p.y - cy) * s2);   // centred on the ring
      const sc = shapes.map(sh => { const m = new THREE.Shape(sh.getPoints(28).map(tf)); sh.holes.forEach(h => m.holes.push(new THREE.Path(h.getPoints(28).map(tf)))); return m; });
      const geo = new THREE.ExtrudeGeometry(sc, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.009, bevelSegments: 3, curveSegments: 8 });
      geo.translate(0, 0, -0.025);
      // 12-16 ("bit laggy"): NO transmission — that re-renders the whole scene a second time every frame. Tinted,
      // slightly see-through red glass with clearcoat reflections of the HDR instead.
      const ice = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#d0182c'), roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.74,
        clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, specularIntensity: 1, ior: 1.45, sheen: 0 });
      // how many links reach from above the top edge to just over the road
      const top = CY + VIEW / 2 + LOGO_D * 0.6;
      LINKS = Math.max(6, Math.round((top - FLOOR + SLACK) / LINK)) + 1;   // reaches the road and some to spare
      chainMesh = new THREE.InstancedMesh(geo, ice, LINKS - 1); chainMesh.castShadow = true; chainMesh.frustumCulled = false; group.add(chainMesh);
      P = []; Q = []; W = [];
      // hang straight down to the road, then the rest lies along it (it settles itself from there)
      for (let i = 0, y = top, x = 0, z = 0; i < LINKS; i++) {
        const p = [x, y, z]; P.push(p); Q.push(p.slice()); W.push(i === 0 ? 0 : 1);
        if (y - LINK >= FLOOR) y -= LINK; else { y = FLOOR; z += LINK * 0.9; x -= LINK * 0.35; }   // the slack runs toward you along the road (and a little left), staying in its side zone
      }
    }
    lastT = performance.now(); still = 0;
    frameCam();
    if (chainMesh) draw(THREE); else R.render(scene, cam);
    cv.classList.add('ready');
    loop();
  }

  /* ── physics ── */
  function step(dt) {
    const g = -9.8 * dt * dt, damp = 0.984, t = performance.now() / 1000;
    const breeze = 0;   // none: a breeze kept it moving (and drawing) forever
    for (let i = 1; i < LINKS; i++) {
      const p = P[i], q = Q[i];
      if (i === grab) { q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; continue; }
      const vx = (p[0] - q[0]) * damp, vy = (p[1] - q[1]) * damp, vz = (p[2] - q[2]) * damp;
      q[0] = p[0]; q[1] = p[1]; q[2] = p[2];
      p[0] += vx + breeze * (i / LINKS); p[1] += vy + g; p[2] += vz;
    }
    // the cursor brushes past: points near it move with it
    if (ptr.inside && grab < 0 && (ptr.vx || ptr.vy)) {
      for (let i = 1; i < LINKS; i++) {
        const dx = P[i][0] - ptr.wx, dy = P[i][1] - ptr.wy, d2 = dx * dx + dy * dy;
        if (d2 < 0.36) { const f = (1 - Math.sqrt(d2) / 0.6) * 0.6; P[i][0] += ptr.vx * f; P[i][1] += ptr.vy * f * 0.4; P[i][2] += (Math.random() - 0.5) * 0.004; }
      }
      ptr.vx = ptr.vy = 0;   // one nudge per cursor move (a stopped cursor must not keep pushing)
    }
    if (grab > 0) { P[grab][0] = ptr.wx; P[grab][1] = ptr.wy; P[grab][2] = 0; }
    for (let it = 0; it < 24; it++) {
      for (let i = 1; i < LINKS; i++) if (P[i][1] < FLOOR) { P[i][1] = FLOOR; const q = Q[i]; q[0] += (P[i][0] - q[0]) * 0.35; q[2] += (P[i][2] - q[2]) * 0.35; }   // the road: links rest on it, friction slows them
      for (let i = 0; i < LINKS - 1; i++) {
        const a = P[i], b = P[i + 1], wa = i === grab ? 0 : W[i], wb = i + 1 === grab ? 0 : W[i + 1], ws = wa + wb; if (!ws) continue;
        const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, k = (d - LINK) / d / ws;
        a[0] += dx * k * wa; a[1] += dy * k * wa; a[2] += dz * k * wa;
        b[0] -= dx * k * wb; b[1] -= dy * k * wb; b[2] -= dz * k * wb;
      }
    }
    // the pendant's twist: kicked by sideways speed, springs back, keeps a little momentum
    const e = LINKS - 1, sv = (P[e][0] - Q[e][0]) / Math.max(dt, 1e-3);
    twistV += (-twist * 14 - twistV * 3.2 + sv * 0.7) * dt; twist += twistV * dt; twist = Math.max(-1.1, Math.min(1.1, twist));   // turns a little, settles facing you
    // how much is still moving (to stop drawing when it's all settled)
    let mv = 0; for (let i = 1; i < LINKS; i++) mv = Math.max(mv, Math.abs(P[i][0] - Q[i][0]) + Math.abs(P[i][1] - Q[i][1]));
    return mv + Math.abs(twistV) * dt;
  }
  const M = {};
  function draw(THREE) {
    THREE = THREE || M.T; M.T = THREE;
    if (!M.m) { M.m = new THREE.Matrix4(); M.q = new THREE.Quaternion(); M.q2 = new THREE.Quaternion(); M.d = new THREE.Vector3(); M.up = new THREE.Vector3(0, 1, 0); M.p = new THREE.Vector3(); M.s = new THREE.Vector3(1, 1, 1); }
    frameCam();
    for (let i = 0; i < LINKS - 1; i++) {
      const a = P[i], b = P[i + 1];
      M.d.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize();   // each logo stands along its stretch of chain
      M.q.setFromUnitVectors(M.up, M.d);
      M.q2.setFromAxisAngle(M.d, (i % 2) * Math.PI / 2 + (i === LINKS - 2 ? twist : 0)); M.q.premultiply(M.q2);   // every other one turned 90°: interlocked
      M.p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      chainMesh.setMatrixAt(i, M.m.compose(M.p, M.q, M.s));
    }
    chainMesh.instanceMatrix.needsUpdate = true;
    R.shadowMap.needsUpdate = true;
    R.render(scene, cam);
  }
  function loop(now) {
    raf = 0; if (!on || !R) return;
    now = now || performance.now();
    if (now - lastT >= 1000 / 31) {
      const dt = Math.min(1 / 30, (now - lastT) / 1000); lastT = now;
      // two half steps per frame: stable at 30fps
      const mv = Math.max(step(dt / 2), step(dt / 2));
      still = mv < 0.0008 && grab < 0 && now - ptr.t > 400 ? still + 1 : 0;
      if (chainMesh && still < 20) draw();   // drawn only while the chain moves
    }
    if (!RM) raf = requestAnimationFrame(loop);
  }

  /* ── the cursor ── */
  const busyEl = t => t && t.closest && t.closest('a, button, input, textarea, select, label, [role="button"], .tb, .pm, .layer, .mkb, .sl-cap');
  let zoneW = 0;   // the left side zone's width: the cursor only touches the chain in there
  const move = e => {
    if (!group) return;
    if (!zoneW) { const col = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mk-col')) || 1220; zoneW = Math.max(240, (innerWidth - col) / 2) + 40; }
    if (e.clientX > zoneW && grab < 0) { ptr.inside = false; return; }   // over the page: leave the chain (and the GPU) alone
    const [x, y] = toWorld(e.clientX, e.clientY);
    ptr.vx = x - ptr.wx; ptr.vy = y - ptr.wy; ptr.wx = x; ptr.wy = y; ptr.inside = true; ptr.t = performance.now();
    if (Math.abs(ptr.vx) > 0.5 || Math.abs(ptr.vy) > 0.5) ptr.vx = ptr.vy = 0;   // a jump in, not a sweep
    still = 0;
  };
  const down = e => {
    if (!cam || !group || !chainMesh || e.button !== 0 || busyEl(e.target)) return;
    let best = -1, bd = 70 * 70;
    for (let i = 1; i < LINKS; i++) { const [sx, sy] = toScreen(P[i][0], P[i][1]); const d = (sx - e.clientX) ** 2 + (sy - e.clientY) ** 2; if (d < bd) { bd = d; best = i; } }
    if (best < 0) return;
    grab = best; document.documentElement.classList.add('sl-grabbing'); e.preventDefault(); move(e);
  };
  const up = () => { if (grab >= 0) { grab = -1; document.documentElement.classList.remove('sl-grabbing'); } };
  const leave = () => { ptr.inside = false; up(); };
  const resize = () => { zoneW = 0; if (R) { R.setSize(innerWidth, innerHeight, false); frameCam(); still = 0; if (chainMesh) draw(); } };

  window.SLAYCHAIN = {
    start(canvas) {
      if (on) return; on = true; cv = canvas;
      addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', down); addEventListener('pointerup', up); document.addEventListener('pointerleave', leave); addEventListener('resize', resize);
      build().catch(e => console.warn('[slay chain]', e));
    },
    stop() {
      on = false; cancelAnimationFrame(raf); raf = 0; up();
      removeEventListener('pointermove', move); removeEventListener('pointerdown', down); removeEventListener('pointerup', up); document.removeEventListener('pointerleave', leave); removeEventListener('resize', resize);
      if (scene) scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose && m.dispose()); });
      if (scene && scene.environment) scene.environment.dispose();
      if (R) { R.dispose(); try { R.forceContextLoss(); } catch (e) {} }
      R = scene = cam = chainMesh = pendant = group = T3 = null; cv = null; P = []; Q = []; W = [];
    },
    info() { return { links: LINKS, still, grab }; },   // dev
  };
})();
