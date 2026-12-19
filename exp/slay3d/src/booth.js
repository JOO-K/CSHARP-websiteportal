// The photo corner in the alley: a roll of pale paper hung between two stands, a DSLR on a tripod pointed at it.
// Walk up to the camera (E) and it makes you a dating profile like the ones taped up around the room: your webcam
// picture from the chest up, your first name, age, job and interests set over it. play.js then lets you stick the
// print anywhere, the way a note goes up, and keeps it (see PROFILES there).
// The picture never leaves the page until you press Print. Nothing here asks for the camera before you press the button.
let T, cam, propMat, hooks = null, open_ = false, stream = null, shot = null, raf = 0, count = 0, countT = 0, flash = 0, noCam = false;
const SPOT = { x: 4.25, z: 4.75 };                       // the tripod (world.js has a stand-in box there and one for the paper)
const BACK = { x: 4.25, z: 7.15, w: 2.4, top: 2.5 };     // the paper: centre, where it hangs, width, height of the roll
const PW = 480, PH = 600;                                // the picture, same shape as the tapes' stills
const FONT = "Marcellus, 'Friz Quadrata', 'Times New Roman', serif";   // a flared roman close to the tapes' caption face (Eric asked to match it)
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------------------------------------- the set
function build(scene) {
  const g = new T.Group(); scene.add(g);
  const black = propMat({ tint: [0.03, 0.03, 0.035], rough: 0.45 }), steel = propMat({ tint: [0.55, 0.55, 0.57], rough: 0.3 }), paper = propMat({ tint: [0.86, 0.93, 0.91], rough: 0.95 });
  // fresh paper off the roll: none of the blotches and specks every other prop gets, and a little of the lamp's light on it (the lamp is only a glowing panel)
  const fresh = m => { const a = 'float blot = fbm(vL * 7. + 3.), speck = smoothstep(.62, .75, fbm(vL * 23.));', b = 'gl_FragColor = vec4(col, 1.);', f = m.fragmentShader;
    if (f.includes(a) && f.includes(b)) m.fragmentShader = f.replace(a, 'float blot = .93, speck = 0.;').replace(b, 'gl_FragColor = vec4(col + alb * vec3(.34, .32, .29), 1.);'); return m; };
  fresh(paper);
  const tube = (a, b, r, mat, seg = 10) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), m = new T.Mesh(new T.CylinderGeometry(r, r, A.distanceTo(B), seg), mat); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); g.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, ry = 0, parent = g) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };
  // a light stand: a pole on three legs, with a brace to each leg
  const stand = (x, z, h, turn = 0) => {
    tube([x, 0.34, z], [x, h, z], 0.014, steel); tube([x, 0.05, z], [x, 0.36, z], 0.02, black);
    for (let k = 0; k < 3; k++) { const a = turn + k * 2.094, fx = x + Math.cos(a) * 0.42, fz = z + Math.sin(a) * 0.42; tube([x, 0.36, z], [fx, 0.012, fz], 0.011, black, 6); tube([x, 0.08, z], [x + Math.cos(a) * 0.2, 0.2, z + Math.sin(a) * 0.2], 0.007, black, 6); }
  };
  // ---- the backdrop: two stands, a crossbar, the roll, and the paper coming down and sweeping out over the ground
  const { x: bx, z: bz, w, top } = BACK, x0 = bx - w / 2, x1 = bx + w / 2;
  stand(x0 - 0.1, bz, top + 0.1, 0.5); stand(x1 + 0.1, bz, top + 0.1, 2.6);
  tube([x0 - 0.16, top + 0.06, bz], [x1 + 0.16, top + 0.06, bz], 0.014, steel);
  tube([x0 - 0.03, top, bz], [x1 + 0.03, top, bz], 0.055, paper, 16); tube([x0 - 0.06, top, bz], [x1 + 0.06, top, bz], 0.03, propMat({ tint: [0.4, 0.3, 0.2], rough: 0.9 }), 10);   // the roll on its cardboard core
  { // the sheet in profile: straight down behind the roll, a soft curve at the bottom, then flat toward the camera
    const R = 0.38, end = 5.72, pr = [[bz - 0.05, top - 0.02], [bz - 0.05, R + 0.006]];
    for (let k = 1; k <= 8; k++) { const a = k / 8 * Math.PI / 2; pr.push([bz - 0.05 - R + R * Math.cos(a), 0.006 + R - R * Math.sin(a)]); }
    pr.push([end, 0.006]);
    const NX = 6, pos = [], ix = [];
    pr.forEach(([z, y], j) => { for (let i = 0; i <= NX; i++) { const u = i / NX, flat = j === pr.length - 1 ? 1 : 0; pos.push(x0 + u * w, y + flat * Math.sin(u * 9) * 0.004, z + flat * Math.sin(u * 5 + 1) * 0.03); } });
    for (let j = 0; j < pr.length - 1; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; ix.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    const m = new T.Mesh(geo, paper); m.material.side = T.DoubleSide; g.add(m);
    // printed on the hanging part, above head height: HER wordmark (tex/slayyyter-wordmark.png = Eric's file 'Slayyyter_social_share_image',
    // cropped to the lettering, its own cyan kept; drawn 'multiply' so its white ground vanishes into the paper), and LO$T IN TRAN$LATION under it.
    { const PX = 500, y0 = R + 0.04, y1 = top - 0.04, cv = document.createElement('canvas'); cv.width = Math.round(w * PX); cv.height = Math.round((y1 - y0) * PX);
      const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      const mark = new Image();
      const ink = () => { const c = cv.getContext('2d'), cx = cv.width / 2, at = y => (y1 - y) * PX;
        c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.textAlign = 'center'; c.textBaseline = 'middle';
        if (mark.complete && mark.naturalWidth) { const mw = 1.84 * PX, mh = mw * mark.naturalHeight / mark.naturalWidth; c.globalCompositeOperation = 'multiply'; c.drawImage(mark, cx - mw / 2, at(2.18) - mh / 2, mw, mh); c.globalCompositeOperation = 'source-over'; }
        c.fillStyle = '#17130f'; c.font = "500 46px 'DM Sans', system-ui, sans-serif"; try { c.letterSpacing = '15px'; } catch (e) {} c.fillText('LO$T IN TRAN$LATION', cx + 7, at(1.91), cv.width - 160);
        c.fillText('$$$OUL CHIRALITY', cx + 7, at(1.80), cv.width - 160);                                    // both lines in DM Sans (Eric 12-18)
        tex.needsUpdate = true; };
      ink(); mark.onload = ink; mark.src = new URL('../tex/slayyyter-wordmark.png', import.meta.url).href;
      if (document.fonts && document.fonts.load) { document.fonts.load("500 46px 'DM Sans'").then(ink).catch(() => {}); document.fonts.ready.then(ink).catch(() => {}); }
      const pm = new T.Mesh(new T.PlaneGeometry(w - 0.02, y1 - y0), fresh(propMat({ tint: [0.86, 0.93, 0.91], rough: 0.95, map: tex })));
      pm.position.set(bx, (y0 + y1) / 2, bz - 0.05 - 0.004); pm.rotation.y = Math.PI; g.add(pm); }
    // gaffer tape holding the front edge down, and a cross where you stand
    const tape = propMat({ tint: [0.02, 0.02, 0.02], rough: 0.7 });
    for (const x of [x0 + 0.1, x1 - 0.1]) box(0.3, 0.002, 0.05, tape, x, 0.011, end + 0.005, x < bx ? 0.5 : -0.5);
    for (const r of [0.785, -0.785]) box(0.26, 0.002, 0.04, propMat({ tint: [0.7, 0.06, 0.08], rough: 0.7 }), bx, 0.011, 6.3, r);
  }
  // ---- a soft light on a stand, to one side
  { const lx = 5.75, lz = 5.35; stand(lx, lz, 1.56, 1.2);                                  // the pole stops under the lamp, which hangs off a knuckle on top of it
    const head = new T.Group(); head.position.set(lx, 1.95, lz); head.lookAt(bx, 1.45, 6.4); g.add(head);
    box(0.06, 0.09, 0.06, black, lx, 1.585, lz); tube([lx, 1.6, lz], [lx, 1.95, lz], 0.012, black); box(0.05, 0.05, 0.1, black, 0, 0, 0.03, 0, head);      // knuckle, the arm up the back, the mount
    box(0.52, 0.7, 0.16, black, 0, 0, 0.16, 0, head);
    const face = new T.Mesh(new T.PlaneGeometry(0.48, 0.66), propMat({ emi: [3.0, 2.85, 2.6] })); face.position.z = 0.242; head.add(face); }
  // ---- the camera: a full-frame DSLR with a standard zoom, on a ball head and a three-section tripod, looking at the paper
  { const { x, z } = SPOT, hub = 1.2, top = 1.4;
    const rubber = propMat({ tint: [0.022, 0.022, 0.024], rough: 0.85 }), body = propMat({ tint: [0.035, 0.035, 0.038], rough: 0.42 }), gloss = propMat({ tint: [0.02, 0.02, 0.022], rough: 0.16 }), alu = propMat({ tint: [0.62, 0.62, 0.64], rough: 0.25 });
    const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
    // the tripod: one leg forward, two back; each leg in three sections with twist locks and a rubber foot
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + k * 2.094, dx = Math.cos(a), dz = Math.sin(a), P = t => [x + dx * (0.04 + 0.46 * t), hub - (hub - 0.02) * t, z + dz * (0.04 + 0.46 * t)];
      tube(P(0), P(0.4), 0.016, body, 12); tube(P(0.4), P(0.72), 0.013, body, 12); tube(P(0.72), P(0.985), 0.01, alu, 10);
      tube(P(0.36), P(0.42), 0.02, rubber, 14); tube(P(0.68), P(0.735), 0.017, rubber, 14); tube(P(0.975), P(1.0), 0.015, rubber, 10);
      tube(P(0.02), P(0.1), 0.019, rubber, 12);                                                             // foam grip under the shoulder
    }
    tube([x, hub - 0.06, z], [x, hub + 0.04, z], 0.05, body, 20); tube([x, hub - 0.3, z], [x, top - 0.05, z], 0.015, alu, 14); tube([x, hub + 0.04, z], [x, hub + 0.075, z], 0.024, rubber, 16);   // shoulder casting, centre column, its lock
    tube([x, hub - 0.31, z], [x, hub - 0.3, z], 0.006, alu, 8); tube([x, hub - 0.345, z], [x, hub - 0.31, z], 0.012, alu, 8);                                                                   // the hook under the column
    // the ball head: base, ball, clamp, two knobs
    tube([x, top - 0.05, z], [x, top - 0.012, z], 0.028, body, 20); const ballM = new T.Mesh(new T.SphereGeometry(0.021, 18, 12), gloss); ballM.position.set(x, top, z); g.add(ballM);
    tube([x + 0.026, top - 0.03, z], [x + 0.058, top - 0.03, z], 0.011, rubber, 12); tube([x - 0.026, top - 0.036, z - 0.01], [x - 0.046, top - 0.036, z - 0.01], 0.007, rubber, 10);
    tube([x, top + 0.014, z], [x, top + 0.024, z], 0.009, body, 10); box(0.05, 0.012, 0.062, body, x, top + 0.03, z); box(0.04, 0.008, 0.07, alu, x, top + 0.04, z);                    // stem, clamp, the camera's plate
    const c = new T.Group(); c.position.set(x, top + 0.044, z); g.add(c);                                   // the camera: +z is where the lens looks, y 0 its base plate
    const add = (geo, mat, px, py, pz) => { const m = new T.Mesh(geo, mat); m.position.set(px, py, pz); c.add(m); return m; };
    const rounded = (pts, r) => { const s = new T.Shape(), n = pts.length; pts.forEach(([px, py], i) => { const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n], la = Math.hypot(ax - px, ay - py), lb = Math.hypot(bx - px, by - py), ra = Math.min(r, la / 2), rb = Math.min(r, lb / 2), sx = px + (ax - px) / la * ra, sy = py + (ay - py) / la * ra; if (i) s.lineTo(sx, sy); else s.moveTo(sx, sy); s.quadraticCurveTo(px, py, px + (bx - px) / lb * rb, py + (by - py) / lb * rb); }); s.closePath(); return s; };
    const slab = (pts, r, depth, bevel) => new T.ExtrudeGeometry(rounded(pts, r), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 6 });
    // the body, drawn from above (x, z) and raised: a deep grip on the photographer's right
    { const geo = slab([[0.073, 0.035], [0.073, -0.035], [-0.03, -0.035], [-0.036, -0.066], [-0.073, -0.062], [-0.076, 0.035]], 0.012, 0.098, 0.005); geo.rotateX(-Math.PI / 2); add(geo, body, 0, 0, 0); }
    { const geo = slab([[-0.032, -0.036], [-0.037, -0.0665], [-0.0735, -0.0625], [-0.0765, 0.02], [-0.07, 0.02], [-0.068, -0.03]], 0.004, 0.078, 0.002); geo.rotateX(-Math.PI / 2); add(geo, rubber, 0, 0.008, 0); }   // the grip's rubber
    // the prism housing, drawn from the front and given depth; the flash lip over the mount
    { const geo = slab([[-0.036, 0.09], [0.036, 0.09], [0.024, 0.131], [-0.024, 0.131]], 0.008, 0.07, 0.004); add(geo, body, 0, 0, -0.034); }
    add(new T.BoxGeometry(0.046, 0.026, 0.02), body, 0, 0.108, 0.04);
    add(new T.BoxGeometry(0.022, 0.004, 0.02), alu, 0, 0.133, -0.006); add(new T.BoxGeometry(0.018, 0.0025, 0.016), gloss, 0, 0.1352, -0.006);                        // hot shoe
    add(new T.BoxGeometry(0.034, 0.024, 0.012), rubber, 0, 0.112, -0.04); add(new T.PlaneGeometry(0.02, 0.012), gloss, 0, 0.112, -0.0462).rotation.y = Math.PI;       // eyecup and its glass
    // top plate: mode dial, shutter button on the grip, a dial behind it, the top screen
    const knurl = tex(256, 16, (q, w, h) => { q.fillStyle = '#111'; q.fillRect(0, 0, w, h); q.fillStyle = '#3a3a3c'; for (let i = 0; i < w; i += 6) q.fillRect(i, 0, 2.5, h); });
    const ridged = propMat({ tint: [0.03, 0.03, 0.032], rough: 0.6, map: knurl });
    const cylM = (r, h, mats, px, py, pz, seg = 28) => add(new T.CylinderGeometry(r, r, h, seg), mats, px, py, pz);
    cylM(0.015, 0.011, [ridged, body, body], 0.05, 0.1035, -0.004); cylM(0.0115, 0.002, alu, 0.05, 0.1095, -0.004, 20);
    const sh = cylM(0.0075, 0.005, alu, -0.054, 0.1, -0.05, 18); sh.rotation.x = -0.35; cylM(0.011, 0.003, gloss, -0.054, 0.0985, -0.05, 20).rotation.x = -0.35;
    cylM(0.009, 0.008, [ridged, body, body], -0.05, 0.099, -0.012, 20);
    { const lcd = tex(128, 64, (q, w, h) => { q.fillStyle = '#9fb0a2'; q.fillRect(0, 0, w, h); q.fillStyle = '#1a2420'; q.font = "600 26px 'DM Sans', sans-serif"; q.fillText('1/125', 6, 28); q.font = "600 20px 'DM Sans', sans-serif"; q.fillText('F4.0', 6, 54); q.fillText('400', 78, 54); q.fillRect(80, 12, 38, 12); });
      const m = add(new T.PlaneGeometry(0.032, 0.016), propMat({ tint: [1, 1, 1], rough: 0.2, map: lcd }), -0.045, 0.0995, 0.012); m.rotation.set(-Math.PI / 2, 0, Math.PI); }
    // the back: the screen showing what the lens sees, buttons, the thumb wheel
    { const live = tex(384, 256, (q, w, h) => {
        const bg = q.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#dcebe8'); bg.addColorStop(0.72, '#cfe0dc'); bg.addColorStop(1, '#b9cbc7'); q.fillStyle = bg; q.fillRect(0, 0, w, h);
        q.fillStyle = '#7b3a36'; q.fillRect(0, 0, 26, h * 0.8); q.fillRect(w - 26, 0, 26, h * 0.8); q.fillStyle = '#4a4a4c'; q.fillRect(0, h * 0.8, 26, h); q.fillRect(w - 26, h * 0.8, 26, h);   // brick and ground either side of the paper
        q.strokeStyle = '#c8232b'; q.lineWidth = 5; q.beginPath(); q.moveTo(w / 2 - 12, h * 0.86 - 5); q.lineTo(w / 2 + 12, h * 0.86 + 5); q.moveTo(w / 2 + 12, h * 0.86 - 5); q.lineTo(w / 2 - 12, h * 0.86 + 5); q.stroke();
        q.strokeStyle = '#fff'; q.lineWidth = 2; q.strokeRect(w / 2 - 34, h * 0.36 - 34, 68, 68); q.fillStyle = 'rgba(0,0,0,.55)'; q.fillRect(0, h - 30, w, 30); q.fillStyle = '#fff'; q.font = "600 18px 'DM Sans', sans-serif"; q.fillText('1/125   F4.0   ISO 400', 12, h - 9);
        q.fillStyle = '#e0182d'; q.beginPath(); q.arc(w - 22, 20, 7, 0, 7); q.fill(); });
      add(new T.BoxGeometry(0.084, 0.058, 0.003), gloss, 0.012, 0.046, -0.0358); const m = add(new T.PlaneGeometry(0.076, 0.0507), propMat({ emi: [0.6, 0.6, 0.6], map: live }), 0.012, 0.046, -0.0375); m.rotation.y = Math.PI;
      for (const [bx, by, r] of [[-0.047, 0.074, 0.0042], [-0.06, 0.074, 0.0042], [-0.062, 0.022, 0.0036], [-0.05, 0.016, 0.0036], [0.064, 0.082, 0.0036], [0.064, 0.07, 0.0036], [0.064, 0.058, 0.0036]]) { const b = cylM(r, 0.003, gloss, bx, by, -0.036, 14); b.rotation.x = Math.PI / 2; }
      const wh = cylM(0.0125, 0.004, [ridged, gloss, gloss], -0.053, 0.046, -0.0365, 24); wh.rotation.x = Math.PI / 2; cylM(0.0055, 0.005, alu, -0.053, 0.046, -0.0368, 14).rotation.x = Math.PI / 2; }
    // the front: maker's name on the prism, the mount, the release button, a red line on the grip
    { const name = tex(256, 64, (q, w, h) => { q.clearRect(0, 0, w, h); q.fillStyle = '#e9e9e6'; q.font = "600 44px 'DM Sans', sans-serif"; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('KORVO', w / 2, h / 2 + 2, w - 12); });
      add(new T.PlaneGeometry(0.036, 0.009), propMat({ tint: [0.035, 0.035, 0.038], rough: 0.42, map: name }), 0, 0.111, 0.0505);
      cylM(0.0065, 0.004, gloss, 0.05, 0.036, 0.036, 16).rotation.x = Math.PI / 2; add(new T.BoxGeometry(0.003, 0.012, 0.002), propMat({ tint: [0.7, 0.05, 0.06], rough: 0.4 }), -0.05, 0.088, 0.0655); }
    // the lens, turned on a lathe: mount, barrel, zoom ring, red line, focus ring, front; then the glass and the hood
    { const AX = 0.05, prof = [[0.0, 0], [0.033, 0], [0.033, 0.004], [0.036, 0.006], [0.036, 0.028], [0.0385, 0.03], [0.0385, 0.07], [0.0372, 0.072], [0.0372, 0.0745], [0.038, 0.076], [0.038, 0.1], [0.0365, 0.102], [0.0395, 0.106], [0.0395, 0.122], [0.036, 0.122], [0.034, 0.112], [0.0, 0.112]].map(([r, l]) => new T.Vector2(r, l));
      const geo = new T.LatheGeometry(prof, 48); geo.rotateX(Math.PI / 2); add(geo, body, 0, AX, 0.036);
      const ring = (r, a, b, mat, seg = 48) => { const m = add(new T.CylinderGeometry(r, r, b - a, seg, 1, true), mat, 0, AX, 0.036 + (a + b) / 2); m.rotation.x = Math.PI / 2; return m; };
      const grip = tex(512, 16, (q, w, h) => { q.fillStyle = '#0c0c0d'; q.fillRect(0, 0, w, h); q.fillStyle = '#303032'; for (let i = 0; i < w; i += 8) q.fillRect(i, 0, 3.5, h); });
      const ribs = propMat({ tint: [0.03, 0.03, 0.032], rough: 0.8, map: grip });
      ring(0.0392, 0.034, 0.066, ribs); ring(0.0387, 0.08, 0.097, ribs); ring(0.0376, 0.0722, 0.0743, propMat({ tint: [0.72, 0.05, 0.06], rough: 0.35 })); ring(0.0338, 0.0, 0.0045, alu);
      const marks = tex(512, 32, (q, w, h) => { q.fillStyle = '#0c0c0d'; q.fillRect(0, 0, w, h); q.fillStyle = '#e6e6e2'; q.font = "600 20px 'DM Sans', sans-serif"; q.textAlign = 'center'; ['24', '35', '50', '70', '24-70 mm  1:2.8'].forEach((t, i) => q.fillText(t, [150, 196, 242, 288, 400][i], 23)); });
      ring(0.0364, 0.009, 0.026, propMat({ tint: [0.035, 0.035, 0.038], rough: 0.42, map: marks }));
      // the glass: a dark dish with a coloured coating, a bright ring where the sky catches it, the name ring round it
      const glass = tex(256, 256, (q, w, h) => { q.fillStyle = '#070709'; q.fillRect(0, 0, w, h); const gr = q.createRadialGradient(w * 0.42, h * 0.4, 6, w / 2, h / 2, w * 0.46); gr.addColorStop(0, '#0d1030'); gr.addColorStop(0.45, '#1b1140'); gr.addColorStop(0.7, '#0a2a2c'); gr.addColorStop(0.86, '#06070a'); gr.addColorStop(1, '#141416'); q.fillStyle = gr; q.beginPath(); q.arc(w / 2, h / 2, w * 0.47, 0, 7); q.fill();
        q.strokeStyle = 'rgba(190,210,255,.5)'; q.lineWidth = 5; q.beginPath(); q.arc(w / 2, h / 2, w * 0.33, 3.5, 4.6); q.stroke(); q.strokeStyle = 'rgba(255,170,220,.28)'; q.lineWidth = 3; q.beginPath(); q.arc(w / 2, h / 2, w * 0.22, 0.5, 1.5); q.stroke();
        q.fillStyle = 'rgba(255,255,255,.75)'; q.beginPath(); q.ellipse(w * 0.36, h * 0.33, 13, 8, -0.6, 0, 7); q.fill(); q.strokeStyle = '#2a2a2c'; q.lineWidth = 4; for (const r of [0.47, 0.41]) { q.beginPath(); q.arc(w / 2, h / 2, w * r, 0, 7); q.stroke(); } });
      add(new T.CircleGeometry(0.034, 40), propMat({ tint: [0.02, 0.02, 0.03], rough: 0.04, map: glass }), 0, AX, 0.036 + 0.1125);
      const hood = add(new T.CylinderGeometry(0.047, 0.0405, 0.04, 48, 1, true), body, 0, AX, 0.036 + 0.14); hood.rotation.x = Math.PI / 2; hood.material = propMat({ tint: [0.03, 0.03, 0.033], rough: 0.5 }); hood.material.side = T.DoubleSide; }
    // the strap: from a lug at each shoulder, hanging in a loop behind
    { const strap = propMat({ tint: [0.03, 0.03, 0.035], rough: 0.9 }), pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, u = t * 2 - 1; pts.push([u * 0.079, 0.094 - (1 - u * u) * 0.3 - Math.abs(u) * 0.0, -0.01 - (1 - u * u) * 0.06]); }
      for (let i = 0; i < 14; i++) { const A = new T.Vector3(...pts[i]), B = new T.Vector3(...pts[i + 1]), m = new T.Mesh(new T.BoxGeometry(0.022, A.distanceTo(B) + 0.004, 0.0025), strap); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); c.add(m); }
      for (const sx of [-1, 1]) add(new T.BoxGeometry(0.006, 0.01, 0.012), alu, sx * 0.077, 0.094, -0.01); }
  }
}

// ---------------------------------------------------------------------------------------------- the picture
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
function wrap(g, text, width, max) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > width && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  if (out.length > max) { out.length = max; let l = out[max - 1]; while (l.length > 1 && g.measureText(l + '…').width > width) l = l.slice(0, -1); out[max - 1] = l + '…'; }
  return out;
}
// the head and shoulders you should fill: also what gets printed when there is no camera
function figure(g, fill) {
  g.beginPath(); g.ellipse(PW / 2, 232, 98, 128, 0, 0, Math.PI * 2);
  g.moveTo(8, PH + 4); g.bezierCurveTo(14, 470, 70, 430, 168, 408); g.bezierCurveTo(196, 400, 200, 384, 198, 350);
  g.moveTo(PW - 198, 350); g.bezierCurveTo(PW - 200, 384, PW - 196, 400, PW - 168, 408); g.bezierCurveTo(PW - 70, 430, PW - 14, 470, PW - 8, PH + 4);
  if (fill) { g.fillStyle = fill; g.beginPath(); g.ellipse(PW / 2, 232, 98, 128, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(8, PH + 4); g.bezierCurveTo(14, 470, 70, 430, 168, 408); g.bezierCurveTo(196, 400, 200, 384, 198, 350); g.lineTo(PW - 198, 350); g.bezierCurveTo(PW - 200, 384, PW - 196, 400, PW - 168, 408); g.bezierCurveTo(PW - 70, 430, PW - 14, 470, PW - 8, PH + 4); g.closePath(); g.fill(); }
}
// Draws the whole print into g (PW x PH): the photo treated like a frame off a video tape, then the caption.
function compose(g, src, f, o = {}) {
  g.save(); g.fillStyle = '#dfeeec'; g.fillRect(0, 0, PW, PH);
  const sw = src ? (src.videoWidth || src.width) : 0, sh = src ? (src.videoHeight || src.height) : 0;
  if (sw && sh) {
    const k = Math.max(PW / sw, PH / sh), w = sw * k, h = sh * k;
    try { g.filter = 'saturate(.78) contrast(1.06) brightness(1.1) blur(.7px)'; } catch (e) {}
    if (o.mirror) { g.translate(PW, 0); g.scale(-1, 1); }
    g.drawImage(src, (PW - w) / 2, (PH - h) / 2, w, h); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none';
    g.fillStyle = 'rgba(205,238,236,.13)'; g.fillRect(0, 0, PW, PH);                                         // the tapes' pale, cold cast
  } else { const bg = g.createLinearGradient(0, 0, 0, PH); bg.addColorStop(0, '#e6f3f1'); bg.addColorStop(1, '#cfe2df'); g.fillStyle = bg; g.fillRect(0, 0, PW, PH); if (!o.live) { figure(g, '#9fb3b1'); } }
  for (let y = 0; y < PH; y += 2) { g.fillStyle = 'rgba(0,0,0,.035)'; g.fillRect(0, y, PW, 1); }               // video lines
  g.fillStyle = 'rgba(10,10,12,.9)'; g.fillRect(0, 0, PW, 4); g.fillRect(PW - 9, 0, 9, 9);                    // head-switch edge at the top
  if (o.guide) {                                                                                               // where your head and shoulders go
    g.lineWidth = 3; g.setLineDash([12, 9]); g.strokeStyle = 'rgba(0,0,0,.45)'; g.translate(1.5, 1.5); figure(g); g.stroke(); g.translate(-1.5, -1.5); g.strokeStyle = 'rgba(255,255,255,.95)'; figure(g); g.stroke(); g.setLineDash([]);
  }
  // the caption, bottom left: name, age, job, interests
  const size = 29, lh = 39, x = 32; g.font = `${size}px ${FONT}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineJoin = 'round';
  const lines = []; if (f.name) lines.push(f.name.toUpperCase()); if (f.age) lines.push('Age: ' + f.age); if (f.job) lines.push(f.job);
  if (f.likes) lines.push(...wrap(g, 'Interests: ' + f.likes, PW - x - 22, 2));
  lines.forEach((l, i) => {
    const y = PH - 46 - (lines.length - 1 - i) * lh;
    g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 5; g.strokeText(l, x + 2, y + 2.5, PW - x - 14);           // the hard shadow
    g.strokeStyle = '#0c0c0e'; g.lineWidth = 4.5; g.strokeText(l, x, y, PW - x - 14);
    g.fillStyle = '#f7f7f2'; g.fillText(l, x, y, PW - x - 14); g.strokeStyle = '#f7f7f2'; g.lineWidth = 0.9; g.strokeText(l, x, y, PW - x - 14);   // a little weight
  });
  g.restore();
}

// ---------------------------------------------------------------------------------------------- the page over the room
function ui() {
  const css = document.createElement('style'); css.textContent = `
    #bt { position: fixed; inset: 0; z-index: 7; display: none; place-items: center; background: #000c; font-family: 'DM Sans', system-ui, sans-serif; color: #efe9df; overflow: auto; }
    #bt.on { display: grid; }
    .bt-card { display: flex; gap: 28px; align-items: stretch; padding: 24px; box-sizing: border-box; max-width: 100vw; }
    .bt-shot { position: relative; width: min(384px, 46vw, 64vh); aspect-ratio: 4 / 5; flex: none; background: #111; box-shadow: 0 18px 50px #000b; }
    .bt-shot canvas { width: 100%; height: 100%; display: block; }
    .bt-n { position: absolute; inset: 0; display: grid; place-items: center; font: 600 120px/1 'DM Sans', sans-serif; color: #fff; text-shadow: 0 4px 30px #000; pointer-events: none; }
    .bt-fl { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
    .bt-side { width: 280px; display: flex; flex-direction: column; gap: 12px; }
    .bt-side h2 { margin: 0; font: 600 22px/1.15 'DM Sans', sans-serif; letter-spacing: -.01em; }
    .bt-side p { margin: 0; font-size: 13px; line-height: 1.45; color: #b9b0a3; }
    .bt-f { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: #b9b0a3; }
    .bt-f input { font: 500 15px 'DM Sans', sans-serif; color: #efe9df; background: #ffffff12; border: 1px solid #ffffff22; border-radius: 9px; padding: 10px 12px; outline: 0; }
    .bt-f input:focus { border-color: #ff8fc4; }
    .bt-two { display: grid; grid-template-columns: 1fr 86px; gap: 10px; }
    .bt-b { font: 600 14px 'DM Sans', sans-serif; border: 0; border-radius: 999px; padding: 12px 18px; cursor: pointer; background: #ffffff1c; color: #efe9df; }
    .bt-b.go { background: #efe9df; color: #14110d; } .bt-b:disabled { opacity: .4; cursor: default; }
    .bt-row { display: flex; gap: 8px; flex-wrap: wrap; } .bt-row .bt-b { flex: 1; white-space: nowrap; }
    .bt-x { font: 500 13px 'DM Sans', sans-serif; border: 0; background: none; color: #d9d2c6; cursor: pointer; text-decoration: underline; align-self: flex-start; padding: 0; }
    #bt-msg { min-height: 18px; color: #ff8fc4; }
    .bt-end { margin-top: auto; display: flex; flex-direction: column; gap: 10px; }
    @media (max-width: 720px) { .bt-card { flex-direction: column; align-items: center; } .bt-side { width: min(384px, 86vw); } .bt-shot { width: min(300px, 70vw); } }`;
  document.head.appendChild(css);
  const w = document.createElement('div'); w.id = 'bt';
  w.innerHTML = `<form class="bt-card" autocomplete="off">
    <div class="bt-shot"><canvas id="bt-cv" width="${PW}" height="${PH}"></canvas><div class="bt-n" id="bt-n"></div><div class="bt-fl" id="bt-fl"></div></div>
    <div class="bt-side">
      <h2>Make a dating profile</h2>
      <p id="bt-how">Turn on your webcam and fit your head and shoulders inside the outline.</p>
      <div class="bt-row"><button type="button" class="bt-b" id="bt-cam">Use my webcam</button><button type="button" class="bt-b" id="bt-snap" hidden>Take the photo</button></div>
      <label class="bt-f">First name<input id="bt-name" maxlength="14" required></label>
      <div class="bt-two"><label class="bt-f">Occupation<input id="bt-job" maxlength="26"></label><label class="bt-f">Age<input id="bt-age" inputmode="numeric" maxlength="3"></label></div>
      <label class="bt-f">Interests<input id="bt-likes" maxlength="60"></label>
      <p id="bt-msg"></p>
      <div class="bt-end"><p>Your print goes up in the room where every visitor can see it.</p>
        <button class="bt-b go" type="submit" id="bt-go">Print it and stick it up</button><button type="button" class="bt-x" id="bt-x">Never mind</button></div>
    </div></form>`;
  document.body.appendChild(w);
  $('bt-cam').addEventListener('click', camOn); $('bt-snap').addEventListener('click', snap); $('bt-x').addEventListener('click', close);
  $('bt-age').addEventListener('input', e => { const v = e.target.value.replace(/\D/g, '').slice(0, 3); e.target.value = v && +v > 160 ? '160' : v; });   // oldest allowed: 160
  w.querySelector('form').addEventListener('submit', e => { e.preventDefault(); print(); });
  w.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
  w.addEventListener('keyup', e => e.stopPropagation());
}
const fields = () => ({ name: clean($('bt-name').value, 14), age: clean($('bt-age').value, 3), job: clean($('bt-job').value, 26), likes: clean($('bt-likes').value, 60) });
const say = t => { $('bt-msg').textContent = t || ''; };
let video = null;
async function camOn() {
  say(''); shot = null; noCam = false;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { noCam = true; say('This browser has no camera to offer. You can still print one without a photo.'); return; }
  try {
    // a small picture is all the print needs (it is 384 x 480), and cameras start a small mode sooner than a big one
    $('bt-cam').disabled = true; $('bt-cam').textContent = 'Starting your camera…';
    if (!stream) stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' }, audio: false });
    if (!open_) { camOff(); $('bt-cam').disabled = false; $('bt-cam').textContent = 'Use my webcam'; return; }                                                              // closed while the browser was asking
    if (!video) { video = document.createElement('video'); video.muted = true; video.playsInline = true; }
    video.srcObject = stream; await video.play();
    try { localStorage.setItem('sdweb:slaycam', '1'); } catch (e) {}                                 // next time the camera starts as the form opens
    $('bt-cam').hidden = true; $('bt-snap').hidden = false; $('bt-snap').textContent = 'Take the photo'; $('bt-how').textContent = 'Fit your head and shoulders inside the outline, then take the photo.';
  } catch (e) { noCam = true; camOff(); try { localStorage.removeItem('sdweb:slaycam'); } catch (x) {} say('The camera is blocked or missing. You can still print one without a photo.'); }
  $('bt-cam').disabled = false; $('bt-cam').textContent = 'Use my webcam';
}
// Someone who has already said yes to the camera should not have to press the button again: it starts with the form.
async function camAuto() {
  let ok = false;
  try { ok = (await navigator.permissions.query({ name: 'camera' })).state === 'granted'; } catch (e) { try { ok = localStorage.getItem('sdweb:slaycam') === '1'; } catch (x) {} }
  if (ok && open_ && !stream) camOn();
}
function camOff() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } if (video) video.srcObject = null; }
function snap() {
  if (shot) { shot = null; if (!stream) camOn(); $('bt-snap').textContent = 'Take the photo'; return; }      // take it again
  if (!stream || count) return; count = 3; countT = performance.now();
}
function capture() {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d'), sw = video.videoWidth, sh = video.videoHeight; if (!sw) return;
  const k = Math.max(PW / sw, PH / sh); g.translate(PW, 0); g.scale(-1, 1); g.drawImage(video, (PW - sw * k) / 2, (PH - sh * k) / 2, sw * k, sh * k);     // as you saw yourself
  shot = c; flash = 1; camOff(); $('bt-snap').textContent = 'Take it again'; $('bt-how').textContent = 'That is the one on your print. Fill in the rest.';
}
function tick() {
  if (!open_) return; raf = requestAnimationFrame(tick);
  const now = performance.now(), live = !!(stream && video && video.videoWidth && !shot);
  if (count) { const left = 3 - Math.floor((now - countT) / 800); if (left <= 0) { count = 0; if (live) capture(); } else count = left; }
  compose($('bt-cv').getContext('2d'), shot || (live ? video : null), fields(), { mirror: live, guide: !shot && !noCam, live: !shot && !noCam });
  $('bt-n').textContent = count || ''; if (flash > 0) flash = Math.max(0, flash - 0.06); $('bt-fl').style.opacity = flash;
}
async function print() {
  const f = fields(); if (!f.name) { say('Your first name goes on it.'); $('bt-name').focus(); return; }
  if (f.age && +f.age < 18) { say('Profiles are for people 18 and over.'); $('bt-age').focus(); return; }
  if (!shot && !noCam) { say(stream ? 'Take the photo first.' : 'Turn on your webcam first, or carry on without it.'); noCam = !stream; return; }
  try { if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load(`29px ${FONT.split(',')[0]}`), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}   // the caption face must be in before the print is made
  const big = document.createElement('canvas'); big.width = PW; big.height = PH; compose(big.getContext('2d'), shot, f);
  const out = document.createElement('canvas'); out.width = PW * 0.8; out.height = PH * 0.8; const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, out.width, out.height);
  let img = out.toDataURL('image/jpeg', 0.66); if (img.length > 86000) img = out.toDataURL('image/jpeg', 0.45);
  close(); hooks.onDone && hooks.onDone({ img, name: f.name, age: f.age, job: f.job, likes: f.likes, canvas: out });
}

export function init(o) { ({ THREE: T, camera: cam, propMat } = o); hooks = o; build(o.scene); ui(); }
// close to the camera, or standing on the paper in front of it
export function near() { const p = cam.position; return (p.x - SPOT.x) ** 2 + (p.z - SPOT.z) ** 2 < 1.5 * 1.5 || (Math.abs(p.x - BACK.x) < BACK.w / 2 && p.z > 5.6 && p.z < 7.1); }
export const isOpen = () => open_;
export function open() {
  if (open_) return; open_ = true; shot = null; count = 0; flash = 0; noCam = false; hooks.onOpen && hooks.onOpen();
  $('bt').classList.add('on'); $('bt').querySelector('form').reset(); $('bt-cam').hidden = false; $('bt-snap').hidden = true; say(''); $('bt-how').textContent = 'Turn on your webcam and fit your head and shoulders inside the outline.';
  if (document.fonts && document.fonts.load) document.fonts.load(`29px ${FONT.split(',')[0]}`).catch(() => {});
  setTimeout(() => $('bt-name').focus(), 30); raf = requestAnimationFrame(tick); camAuto();
}
export function close() { if (!open_) return; open_ = false; cancelAnimationFrame(raf); camOff(); $('bt').classList.remove('on'); }
// the picture alone, for anything that wants to draw one (tests)
export const draw = compose;
