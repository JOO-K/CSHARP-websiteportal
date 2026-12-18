// The alley's round and loose things, and everything sprayed, pasted or spilled on its surfaces.
// The boxes (windows, fire escape, meters, crates...) are in world.js; this file adds what boxes cannot do:
// trash cans, bin bags, pipes, a bike, litter, the pictures behind the window glass, and the graffiti / stain quads.
// Everything is merged into one mesh per material, so the whole lot costs about twenty draw calls.
import { ALLEY_WINDOWS, ALLEY_CANS } from './world.js';
import { drawAlleyInk, ALLEY_INK, ALLEY_INK_SIZE, ALLEY_PANES } from './decals.js';

export function buildAlley({ THREE, prop, propMat }) {
  const GY = -0.03;                                       // the alley's ground level
  const groups = new Map();
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
  const push = (key, geo) => { let a = groups.get(key); if (!a) groups.set(key, a = []); a.push(geo); };
  const putM = (key, geo, m) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); push(key, g); };
  const put = (key, geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => putM(key, geo, M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)));
  const cylG = (r0, r1, h, seg = 16, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open);
  const along = (a, b) => { D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = D.length(); M4.compose(P.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q.setFromUnitVectors(UP, D.normalize()), ONE); return len; };
  const tube = (key, a, b, r, seg = 8) => { const len = along(a, b); putM(key, cylG(r, r, len, seg), M4); };          // a round tube from a to b
  const bar = (key, a, b, w, t) => { const len = along(a, b); putM(key, new THREE.BoxGeometry(w, len, t), M4); };      // a flat bar from a to b
  const sph = new THREE.SphereGeometry(1, 14, 10), unitBox = new THREE.BoxGeometry(1, 1, 1);
  const ball = (key, p, r) => put(key, sph, p[0], p[1], p[2], 0, 0, 0, r, r, r);
  const cube = (key, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => put(key, unitBox, x, y, z, rx, ry, rz, sx, sy, sz);
  let seed = 90210; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  const MAT = {
    galv: propMat({ tint: [0.3, 0.31, 0.33], rough: 0.46 }), pipe: propMat({ tint: [0.17, 0.17, 0.18], rough: 0.55 }), rust: propMat({ tint: [0.24, 0.1, 0.05], rough: 0.85 }),
    iron: propMat({ tint: [0.022, 0.02, 0.02], rough: 0.7 }), bag: propMat({ tint: [0.016, 0.016, 0.019], rough: 0.5 }), bagGrey: propMat({ tint: [0.34, 0.35, 0.37], rough: 0.4 }),
    orange: propMat({ tint: [0.85, 0.2, 0.03], rough: 0.55 }), white: propMat({ tint: [0.75, 0.74, 0.7], rough: 0.5 }), yellow: propMat({ tint: [0.75, 0.52, 0.04], rough: 0.5 }),
    green: propMat({ tint: [0.03, 0.16, 0.06], rough: 0.12 }), brown: propMat({ tint: [0.14, 0.06, 0.015], rough: 0.12 }), red: propMat({ tint: [0.6, 0.05, 0.04], rough: 0.3 }),
    blue: propMat({ tint: [0.05, 0.12, 0.42], rough: 0.3 }), silver: propMat({ tint: [0.6, 0.6, 0.62], rough: 0.25 }), rubber: propMat({ tint: [0.02, 0.02, 0.02], rough: 0.9 }),
    bike: propMat({ tint: [0.04, 0.26, 0.3], rough: 0.3 }), dome: propMat({ tint: [0.5, 0.55, 0.55], rough: 0.08 }), card: propMat({ tint: [0.42, 0.29, 0.16], rough: 0.9 }),
    wood: propMat({ tint: [0.4, 0.28, 0.15], rough: 0.8 }), pigeon: propMat({ tint: [0.2, 0.21, 0.24], rough: 0.7 }), lamp: propMat({ emi: [1.7, 1.2, 0.55] }),
  };

  // ------------------------------------------------------------------ trash cans (ribbed, galvanised), lids, bin bags
  const canBody = (() => {
    const g = new THREE.CylinderGeometry(0.27, 0.235, 0.7, 48, 5, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + 0.022 * Math.cos(Math.atan2(z, x) * 24); p.setX(i, x * k); p.setZ(i, z * k); }
    g.computeVertexNormals(); return g;
  })();
  const ring = (R, r, seg = 40) => new THREE.TorusGeometry(R, r, 6, seg);
  const lid = (x, y, z, rx = 0, ry = 0, rz = 0) => {
    M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), ONE); const base = M4.clone(), at = (geo, dy, erx = 0) => putM('galv', geo, new THREE.Matrix4().makeRotationX(erx).setPosition(0, dy, 0).premultiply(base));
    at(cylG(0.288, 0.288, 0.035, 40), 0.0175); at(cylG(0.05, 0.285, 0.06, 40), 0.065); at(ring(0.04, 0.008, 14), 0.105);
  };
  const can = (x, z, withLid, k) => {
    put('galv', canBody, x, 0.35, z, 0, k, 0); put('galv', cylG(0.236, 0.236, 0.02, 32), x, 0.01, z);
    put('galv', ring(0.272, 0.013), x, 0.7, z, Math.PI / 2); put('galv', ring(0.262, 0.009), x, 0.52, z, Math.PI / 2); put('galv', ring(0.249, 0.009), x, 0.2, z, Math.PI / 2);
    for (const s of [-1, 1]) put('galv', ring(0.045, 0.007, 12), x + Math.cos(k) * 0.283 * s, 0.5, z + Math.sin(k) * 0.283 * s, 0, -k, 0);
    if (withLid) lid(x, 0.7, z, 0.04 * Math.sin(k * 7), k, 0.05);
  };
  const bagGeo = s => {
    const g = new THREE.SphereGeometry(1, 26, 16), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + 0.1 * Math.sin(x * 5.1 + s) * Math.sin(z * 4.3 + s * 1.7) + 0.06 * Math.sin(y * 9 + x * 7 + s * 3);
      x *= k; y *= k; z *= k; if (y < -0.62) y = -0.62;
      
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); return g;
  };
  const bags = [bagGeo(1), bagGeo(4.2), bagGeo(7.7)];
  const bag = (x, z, k = 1, y = 0, key = 'bag') => { const i = Math.floor(rnd() * 3), sx = (0.3 + rnd() * 0.06) * k, sy = (0.3 + rnd() * 0.08) * k; put(key, bags[i], x, GY + y + 0.62 * sy, z, (rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3, sx, sy, (0.27 + rnd() * 0.06) * k); put(key, sph, x + (rnd() - 0.5) * 0.06, GY + y + 1.6 * sy, z + (rnd() - 0.5) * 0.06, 0.4, rnd() * 6, 0.3, 0.07 * k, 0.045 * k, 0.03 * k); };   // the bag, and its knot

  ALLEY_CANS.forEach(([x, z], i) => can(x, z, i !== 1, 0.7 + i * 1.9));
  { const [x, z] = ALLEY_CANS[1]; put('bag', bags[0], x, 0.7, z, 0, 1, 0, 0.23, 0.2, 0.23); lid(x - 0.44, 0.27, z + 0.2, 0, -0.4, -1.15); }      // an over-full can, its lid leaning against it
  for (const [x, z, k, y] of [[-6.5, 7.08, 1.05], [-5.95, 7.15, 0.95], [-6.2, 6.85, 0.85], [-5.6, 6.9, 0.9], [-6.2, 7.1, 0.8, 0.42],
    [13.75, 6.95, 1], [14.3, 6.92, 0.95], [14.55, 7.02, 0.8], [14.0, 6.98, 0.75, 0.4],
    [-15.35, 4.5, 1.05], [-14.95, 4.75, 0.9], [-15.3, 6.9, 1], [-15.2, 6.55, 0.85], [-15.35, 7.2, 0.9]]) bag(x, z, k, y || 0);
  bag(-15.3, 4.9, 0.8, 0, 'bagGrey'); bag(14.75, 6.75, 0.7, 0, 'bagGrey'); bag(-5.35, 7.25, 0.7, 0, 'bagGrey');

  // ------------------------------------------------------------------ traffic cones, mop bucket
  const cone = (x, z, down = 0, ry = 0) => {
    M4.compose(P.set(x, GY + (down ? 0.14 : 0), z), Q.setFromEuler(E.set(0, ry, down ? Math.PI / 2 - 0.22 : 0)), ONE); const base = M4.clone(), at = (key, geo, dy) => putM(key, geo, new THREE.Matrix4().setPosition(0, dy, 0).premultiply(base));
    at('orange', new THREE.BoxGeometry(0.32, 0.03, 0.32), 0.015); at('orange', cylG(0.022, 0.13, 0.5, 20), 0.28); at('white', cylG(0.056, 0.079, 0.1, 20), 0.31);
  };
  cone(-6.25, 6.3); cone(-7.75, 6.2, 0, 0.6); cone(9.95, 6.12, 1, 0.5);
  put('yellow', cylG(0.17, 0.14, 0.3, 20), -7.12, GY + 0.15, 6.95); put('pipe', cylG(0.155, 0.155, 0.01, 20), -7.12, GY + 0.3, 6.95); cube('yellow', -7.12, GY + 0.33, 7.06, 0.24, 0.1, 0.1);
  tube('wood', [-7.08, GY + 0.3, 6.93], [-6.93, 1.5, 7.46], 0.012); put('bagGrey', bags[1], -7.09, GY + 0.33, 6.93, 0, 0, 0, 0.1, 0.07, 0.1);

  // ------------------------------------------------------------------ pipes, meters, lamps
  const run = (key, pts, r, seg = 10) => { for (let i = 0; i < pts.length - 1; i++) tube(key, pts[i], pts[i + 1], r, seg); for (let i = 1; i < pts.length - 1; i++) ball(key, pts[i], r * 1.12); };
  run('pipe', [[-15.9, 3.62, 7.35], [-6.75, 3.62, 7.35], [-6.75, GY, 7.35]], 0.05, 12);                    // fat waste pipe along the brick wall
  for (let x = -15; x < -7; x += 2.05) cube('galv', x, 3.62, 7.425, 0.035, 0.14, 0.15);
  for (const y of [0.6, 2.2]) cube('galv', -6.75, y, 7.425, 0.14, 0.035, 0.15);
  run('rust', [[-14.0, 3.8, 7.44], [-9.0, 3.8, 7.44], [-9.0, 2.75, 7.44], [-9.0, 2.75, 7.52]], 0.024);
  run('pipe', [[11.57, GY, 3.98], [11.57, 7.6, 3.98]], 0.055, 12);                                          // soil stack on our own wall
  for (const y of [0.9, 2.7, 4.5, 6.3]) put('galv', ring(0.06, 0.012, 16), 11.57, y, 3.98, Math.PI / 2);
  run('yellow', [[11.64, GY, 4.1], [11.64, 1.02, 4.1], [11.8, 1.02, 4.1], [11.8, 0.88, 4.1]], 0.018);       // gas: riser, regulator, meter, back into the wall
  run('yellow', [[11.94, 0.88, 4.1], [11.94, 1.02, 4.1], [11.94, 1.02, 3.9]], 0.018);
  put('galv', cylG(0.07, 0.07, 0.05, 20), 11.64, 0.62, 4.1, Math.PI / 2); put('galv', cylG(0.03, 0.03, 0.09, 12), 11.64, 0.62, 4.1);
  put('white', cylG(0.045, 0.045, 0.012, 16), 11.87, 0.74, 4.204, Math.PI / 2);
  for (const x of [11.6, 12.15]) { put('yellow', cylG(0.055, 0.055, 0.9, 16), x, GY + 0.45, 4.45); ball('yellow', [x, GY + 0.9, 4.45], 0.055); put('iron', cylG(0.057, 0.057, 0.1, 16), x, GY + 0.62, 4.45); }
  for (const x of [12.55, 13.03, 13.51]) { put('galv', cylG(0.105, 0.105, 0.02, 24), x + 0.18, 1.42, 4.07, Math.PI / 2); put('dome', cylG(0.085, 0.095, 0.06, 24), x + 0.18, 1.42, 4.105, Math.PI / 2); put('white', cylG(0.06, 0.06, 0.004, 20), x + 0.18, 1.42, 4.137, Math.PI / 2); }
  for (const [x, y, z, s] of [[-8.05, 2.4, 7.4, -1], [-10.65, 2.43, 3.99, 1]]) {                              // caged bulkhead lamps over the two back doors
    put('lamp', sph, x, y, z, 0, 0, 0, 0.075, 0.055, 0.06); put('iron', ring(0.08, 0.006, 16), x, y, z + s * 0.01, Math.PI / 2); put('iron', ring(0.062, 0.006, 16), x, y, z + s * 0.02, 0, Math.PI / 2); put('iron', ring(0.078, 0.006, 16), x, y, z + s * 0.03);
  }

  // ------------------------------------------------------------------ fire escape: the parts that are not axis-aligned
  for (const z of [6.615, 7.035]) { bar('iron', [-5.27, 4.19, z], [-3.08, 6.82, z], 0.13, 0.012); tube('iron', [-5.27, 5.12, z], [-3.08, 7.75, z], 0.014); tube('iron', [-5.27, 4.2, z], [-5.27, 5.12, z], 0.014); tube('iron', [-4.17, 5.5, z], [-4.17, 6.44, z], 0.012); }
  for (const yp of [4.15, 6.75]) for (const x of [-5.67, -4.15, -2.63]) bar('iron', [x, yp, 6.62], [x, yp - 0.85, 7.47], 0.03, 0.03);
  // window air-con units: a diagonal strut under each
  for (const W of ALLEY_WINDOWS) if (W.ac) { const N = W.s === 'N', z0 = N ? 3.9 : 7.5, d = N ? 1 : -1; for (const dx of [-0.24, 0.24]) bar('iron', [W.x + dx, W.y + 0.02, z0 + d * 0.42], [W.x + dx, W.y - 0.42, z0 + d * 0.02], 0.02, 0.02); }

  // ------------------------------------------------------------------ a bike locked to the waste pipe, leaning on the brick wall
  { const x0 = -11.75, zb = 7.05, lean = 0.17, cs = Math.cos(lean), sn = Math.sin(lean), w = (u, v, dz = 0) => [x0 + u, GY + v * cs, zb + v * sn + dz];
    const R = [0, 0.34], Fp = [1.02, 0.34], BB = [0.42, 0.3], ST = [0.33, 0.8], HT = [0.88, 0.84], HB = [0.9, 0.72];
    for (const c of [R, Fp]) {
      const p = w(...c); put('rubber', new THREE.TorusGeometry(0.32, 0.02, 8, 32), p[0], p[1], p[2], lean); put('silver', new THREE.TorusGeometry(0.297, 0.008, 6, 32), p[0], p[1], p[2], lean);
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832; tube('silver', p, w(c[0] + Math.cos(a) * 0.295, c[1] + Math.sin(a) * 0.295), 0.0025, 4); }
      tube('silver', w(c[0], c[1], -0.04), w(c[0], c[1], 0.04), 0.012, 8);
    }
    const T = (a, b, r = 0.014) => tube('bike', w(...a), w(...b), r, 8);
    T(BB, ST); T(ST, HT); T(BB, HB, 0.016); T(HB, [0.87, 0.9], 0.017); T(R, BB, 0.009); T(R, ST, 0.008); T(HB, Fp, 0.011);
    tube('silver', w(...ST), w(0.31, 0.92), 0.01); tube('silver', w(0.87, 0.9), w(0.87, 0.97), 0.01); tube('silver', w(0.87, 0.97, -0.23), w(0.87, 0.97, 0.23), 0.01);
    for (const s of [-1, 1]) tube('rubber', w(0.87, 0.97, s * 0.23), w(0.87, 0.97, s * 0.14), 0.014);
    { const p = w(0.29, 0.94); cube('rubber', p[0], p[1], p[2], 0.24, 0.04, 0.12, 0, lean); }
    tube('silver', w(BB[0], BB[1], -0.05), w(BB[0], BB[1], 0.05), 0.012); { const p = w(BB[0], BB[1], -0.045); put('silver', cylG(0.085, 0.085, 0.004, 24), p[0], p[1], p[2], Math.PI / 2 + lean); }
    tube('iron', w(BB[0], BB[1], -0.05), w(BB[0] + 0.12, BB[1] - 0.12, -0.05), 0.007); tube('iron', w(BB[0], BB[1], 0.05), w(BB[0] - 0.12, BB[1] + 0.12, 0.05), 0.007);
    { const p = w(BB[0] + 0.12, BB[1] - 0.12, -0.08), q = w(BB[0] - 0.12, BB[1] + 0.12, 0.08); cube('rubber', p[0], p[1], p[2], 0.09, 0.02, 0.06); cube('rubber', q[0], q[1], q[2], 0.09, 0.02, 0.06); }
    { const p = w(0.6, 0.62); put('orange', new THREE.TorusGeometry(0.11, 0.012, 6, 20), p[0], p[1], p[2] + 0.04, 0.5, 1.3); }       // a lock looped through the frame
  }

  // ------------------------------------------------------------------ litter: bottles, cans, cups, a pizza box, an ashtray tin
  const bottle = new THREE.LatheGeometry([[0, 0], [0.03, 0], [0.032, 0.11], [0.012, 0.16], [0.013, 0.22], [0, 0.22]].map(p => new THREE.Vector2(p[0], p[1])), 12);
  const tin = cylG(0.033, 0.033, 0.12, 12), cup = cylG(0.042, 0.03, 0.1, 12);
  const farBusy = [[-13.6, -12.3], [-12.1, -8.8], [-8.8, -4.7], [-3.4, -1.4], [5.0, 17.2]], nearBusy = [[-15.8, -14.7], [-11.4, -6.1], [5.6, 7.7], [11.4, 12.3], [14.1, 16.4]], hit = (list, x) => list.some(([a, b]) => x > a && x < b);
  for (let i = 0; i < 64; i++) {
    const x = -15.4 + rnd() * 32.6, where = rnd(), kind = rnd(), ry = rnd() * 6.28;
    let z = where < 0.42 ? (hit(farBusy, x) ? 6.0 + rnd() * 0.3 : 7.42 - rnd() * 0.5) : where < 0.84 ? (hit(nearBusy, x) ? 4.62 + rnd() * 0.3 : Math.abs(x) < 5.4 ? 3.68 + rnd() * 0.5 : 3.98 + rnd() * 0.5) : 4.7 + rnd() * 1.6;
    if ((x > -1.4 && x < 1.4 && z > 6.1) || Math.hypot(x - 2.4, z - 5.4) < 0.9 || (Math.abs(x + 7) < 0.5 && Math.abs(z - 5.6) < 0.5)) continue;
    if (kind < 0.24) put(rnd() < 0.5 ? 'green' : 'brown', bottle, x, GY, z, 0, ry, 0);
    else if (kind < 0.5) put(rnd() < 0.5 ? 'green' : 'brown', bottle, x, GY + 0.032, z, 0, ry, Math.PI / 2);
    else if (kind < 0.8) put(['red', 'silver', 'blue', 'green'][Math.floor(rnd() * 4)], tin, x, GY + 0.03, z, 0, ry, Math.PI / 2, 1, 1, rnd() < 0.5 ? 0.45 : 1);
    else put('white', cup, x, GY + 0.036, z, 0, ry, Math.PI / 2);
  }
  put('red', cylG(0.05, 0.05, 0.12, 16), -9.8, 0.33, 4.1); put('white', cup, -9.72, 0.32, 3.99); put('green', bottle, -9.55, GY, 4.02);     // the smoke-break crate
  cube('card', 7.25, 1.32, 6.85, 0.34, 0.04, 0.34, 0.4); cube('card', -14.3, GY + 0.02, 6.4, 0.34, 0.04, 0.34, 1.1); put('brown', bottle, 7.9, 1.3, 6.75); put('green', bottle, -3.05, 0.78, 7.05);
  put('brown', bottle, 4.72, 3.18, 7.33); put('red', tin, 12.6, 0.94, 6.95, 0, 0, 0);
  // pigeons on the yard wall and the fire escape
  for (const [x, y, z, ry] of [[7.1, 4.12, 7.6, 0.3], [7.42, 4.12, 7.66, 2.4], [9.3, 4.12, 7.58, 1.2], [-4.4, 5.22, 6.565, 1.6], [14.9, 4.12, 7.62, 4]]) {
    put('pigeon', sph, x, y + 0.075, z, 0.25, ry, 0, 0.055, 0.06, 0.1); put('pigeon', sph, x + Math.sin(ry) * 0.075, y + 0.15, z + Math.cos(ry) * 0.075, 0, 0, 0, 0.032, 0.034, 0.034); put('rubber', sph, x - Math.sin(ry) * 0.11, y + 0.065, z - Math.cos(ry) * 0.11, 0.3, ry, 0, 0.03, 0.012, 0.06);
  }

  // one mesh per material
  for (const [key, list] of groups) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
    for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    prop(G, MAT[key], 0, 0, 0);
  }

  // ------------------------------------------------------------------ flat quads: window panes, graffiti, signs of life
  const quads = () => ({ pos: [], nor: [], uv: [] });
  const quad = (q, c, r, u, w, h, uv4) => {
    const n = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]], [u0, v0, u1, v1] = uv4;
    for (const [a, b, s, t] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, -1, u0, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { q.pos.push(c[0] + r[0] * a * w / 2 + u[0] * b * h / 2, c[1] + r[1] * a * w / 2 + u[1] * b * h / 2, c[2] + r[2] * a * w / 2 + u[2] * b * h / 2); q.nor.push(...n); q.uv.push(s, t); }
  };
  const mesh = (q, mat) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2)); return prop(G, mat, 0, 0, 0); };
  const { ink, panes } = drawAlleyInk();

  // what is behind the glass of every window (a few rooms have their lights on)
  { const tex = new THREE.CanvasTexture(panes); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const dark = quads(), lit = quads();
    ALLEY_WINDOWS.forEach((W, i) => {
      const N = W.s === 'N', isLit = W.pane === 4 || W.pane === 5 || W.pane === 7, e = 0.004, flip = i % 3 === 1;
      const u0 = (W.pane + e) / ALLEY_PANES, u1 = (W.pane + 1 - e) / ALLEY_PANES;
      quad(isLit ? lit : dark, [W.x, W.y + W.h / 2, N ? 3.927 : 7.473], [N ? 1 : -1, 0, 0], [0, 1, 0], W.w, W.h, [flip ? u1 : u0, 0.01, flip ? u0 : u1, 0.99]);
    });
    mesh(dark, propMat({ tint: [0.02, 0.02, 0.02], rough: 0.1, map: tex })); mesh(lit, propMat({ emi: [0.28, 0.28, 0.28], map: tex }));
  }

  // graffiti, stencils, stickers, paste-ups and stains: one see-through layer a few millimetres off the surfaces
  { const tex = new THREE.CanvasTexture(ink); tex.premultiplyAlpha = true; tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8;
    const mat = propMat({ tint: [0.5, 0.5, 0.5], rough: 0.9, map: tex }), src = mat.fragmentShader;
    // the prop shader blends its picture over a base colour; here the picture's own transparency is what shows the wall through
    mat.fragmentShader = src.replace('vec4 m = texture(uMap, vUv); alb = mix(alb, m.rgb, m.a);', 'vec4 m = texture(uMap, vUv); alb = pow(m.rgb / max(m.a, .004), vec3(2.2));').replace(/gl_FragColor = vec4\(col, 1\.\);(\s*\}\s*)$/, 'gl_FragColor = vec4(col, uHasMap > .5 ? texture(uMap, vUv).a : 1.);$1');
    const patched = mat.fragmentShader.includes('m.rgb / max(m.a') && mat.fragmentShader.includes('texture(uMap, vUv).a : 1.');
    if (!patched) { console.warn('alley.js: prop shader changed, skipping the graffiti layer'); return; }
    mat.transparent = true; mat.depthWrite = false; mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -4;
    const q = quads(), [AW, AH] = ALLEY_INK_SIZE;
    // face: N our facade (z 3.904), F the far walls (z 7.496), E the dead-end wall (x -15.996), G the ground. a, b: centre (x,y | z,y | x,z).
    const put2 = (name, face, a, b, w, h, rot = 0, c) => {
      const [rx, ry, rw, rh] = ALLEY_INK[name], uv4 = [(rx + 1) / AW, 1 - (ry + rh - 1) / AH, (rx + rw - 1) / AW, 1 - (ry + 1) / AH]; h = h || w * rh / rw;
      let R, U, C;
      if (face === 'N') { R = [1, 0, 0]; U = [0, 1, 0]; C = [a, b, c ?? 3.904]; }
      else if (face === 'F') { R = [-1, 0, 0]; U = [0, 1, 0]; C = [a, b, c ?? 7.496]; }
      else if (face === 'E') { R = [0, 0, -1]; U = [0, 1, 0]; C = [c ?? -15.996, b, a]; }
      else { R = [1, 0, 0]; U = [0, 0, -1]; C = [a, c ?? GY + 0.004, b]; }
      const cs = Math.cos(rot), sn = Math.sin(rot), R2 = R.map((v, k) => v * cs + U[k] * sn), U2 = U.map((v, k) => -R[k] * sn + v * cs);
      quad(q, C, R2, U2, w, h, uv4);
    };
    // --- the brick building
    put2('buff1', 'F', -6.6, 1.95, 1.5, 0.74); put2('throw0', 'F', -5.9, 1.2, 2.3); put2('sten0', 'F', -6.0, 2.17, 1.1); put2('drip0', 'F', -5.8, 1.85, 0.5, 1.3);
    put2('tag1', 'F', -8.05, 1.35, 0.8, 0.48, 0.05, 7.436); put2('stick0', 'F', -7.85, 1.66, 0.42, 0.32, 0, 7.4355);
    put2('paste0', 'F', -2.85, 1.8, 0.5); put2('paste1', 'F', -1.65, 1.55, 0.5); put2('tag0', 'F', -1.8, 2.5, 0.9);
    put2('drip1', 'F', -8.0, 3.7, 0.6, 1.2); put2('buff0', 'F', -9.7, 1.7, 1.7, 0.84); put2('tag5', 'F', -10.6, 1.55, 0.9); put2('stick2', 'F', -12.95, 0.5, 0.5, 0.38, 0, 6.596);
    for (const W of ALLEY_WINDOWS) if (W.s === 'F') { put2('drip2', 'F', W.x - 0.32, W.y - 0.55, 0.36, 0.9); put2('drip0', 'F', W.x + 0.4, W.y - 0.45, 0.3, 0.7); }
    // --- the yard wall
    put2('throw1', 'F', 2.9, 2.75, 2.2); put2('soot', 'F', 4.6, 3.2, 0.95, 0.95); put2('grease', 'F', 4.6, 2.3, 0.62, 0.7);
    put2('sten0', 'F', 8.6, 2.25, 1.15); put2('tag2', 'F', 7.65, 0.72, 0.95, 0.57, 0, 6.346); put2('stick1', 'F', 8.25, 0.95, 0.45, 0.34, 0.1, 6.3455);
    put2('buff0', 'F', 10.1, 2.4, 1.8, 0.89); put2('tag4', 'F', 10.2, 2.42, 0.9); put2('sten3', 'F', 15.6, 1.9, 1.0); put2('paste2', 'F', 13.0, 2.2, 0.5); put2('paste3', 'F', 13.55, 2.1, 0.5); put2('tag5', 'F', 16.9, 2.3, 0.9);
    for (const x of [-0.5, 1.9, 5.3, 7.2, 9.4, 11.6, 14.2, 16.6]) put2(x % 2 > 1 ? 'drip3' : 'drip0', 'F', x, 3.56, 0.45, 0.88);
    // --- our own facade
    put2('buff1', 'N', -12.4, 1.5, 1.5, 0.74); put2('tag2', 'N', -12.3, 1.5, 0.9); put2('sten2', 'N', -10.65, 2.85, 1.0); put2('stick0', 'N', -10.6, 1.45, 0.42, 0.32, 0, 3.954);
    put2('paste0', 'N', -9.3, 1.5, 0.45); put2('paste2', 'N', 7.87, 1.55, 0.42); put2('tag3', 'N', 9.9, 1.35, 1.5, 0.9, 0, 3.972); put2('sten1', 'N', 9.8, 2.6, 1.2, 0.236, 0, 3.972);
    put2('sten0', 'N', 13.0, 2.75, 1.15); put2('throw2', 'N', 15.0, 3.25, 2.0); put2('stick2', 'N', 14.3, 1.55, 0.36, 0.27, 0, 4.024);
    put2('tag0', 'N', -7.7, 0.26, 0.7, 0.42, 0, 4.504); put2('tag1', 'N', 6.65, 0.24, 0.62, 0.37, 0, 4.454);
    for (const W of ALLEY_WINDOWS) if (W.s === 'N') { const up = W.y > 3; put2('drip2', 'N', W.x - 0.4, W.y - (up ? 0.5 : 0.55), 0.4, up ? 0.8 : 0.9); put2('drip3', 'N', W.x + 0.45, W.y - 0.45, 0.32, 0.7); if (W.ac) put2('drip1', 'N', W.x, W.y - 0.65, 0.6, 1.1); }
    // --- the dead end
    put2('buff0', 'E', 5.5, 1.6, 2.0, 1.0); put2('tag4', 'E', 5.6, 1.6, 1.5); put2('paste3', 'E', 4.5, 1.55, 0.5); put2('sten3', 'E', 5.7, 2.6, 1.1); put2('drip0', 'E', 4.9, 3.6, 0.6, 1.6); put2('drip2', 'E', 6.6, 3.2, 0.6, 1.6);
    // --- the ground
    put2('patch', 'G', 5.4, 5.35, 1.9, 0.94, 0.1); put2('patch', 'G', -3.4, 5.5, 1.6, 0.8, 1.5); put2('patch', 'G', -13.2, 5.4, 2.0, 1.0, -0.1);
    put2('hatch', 'G', 9.8, 4.75, 3.2, 0.77); put2('sten1', 'G', 9.8, 5.45, 1.4);
    put2('oil0', 'G', 9.3, 5.0, 0.9, 0.9); put2('oil1', 'G', -12.0, 6.0, 1.0, 1.0); put2('oil0', 'G', 14.6, 5.4, 0.7, 0.7, 2); put2('oil1', 'G', 6.2, 6.0, 0.8, 0.8, 1); put2('oil0', 'G', -7.9, 6.5, 0.6, 0.6, 4);
    put2('manhole', 'G', -11.2, 5.3, 0.78, 0.78, 0.4);
    [[-14, 5.6], [-9.3, 6.3], [-4.2, 4.5], [-2.5, 6.6], [3.2, 4.3], [4.9, 6.1], [8.9, 6.1], [11.9, 5.2], [13.4, 6.3], [16.2, 5.5], [-7.9, 4.9], [1.6, 6.9], [-11.6, 4.5], [7.9, 4.9]].forEach(([x, z], i) => put2('litter' + i % 4, 'G', x, z, 0.3, 0.3, i * 1.7));
    const m = mesh(q, mat); m.renderOrder = 2;
    // keep it out of the depth-only passes (sun shadow map, contact shadows): it is paint, not geometry
    Object.defineProperty(m, 'visible', { get() { let s = this.parent; while (s && s.parent) s = s.parent; return !(s && s.overrideMaterial); }, set() {} });
  }
}
