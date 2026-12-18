// The town: a small, approximate College Hill in Providence (Waterman, Angell and College streets climbing from
// North Main past Benefit and Prospect to Thayer), plus three rooms you can step into. Built from boxes, prisms and
// canvas-drawn facades. Landmarks are placed for the walk, not surveyed: this is a sketch of the area, not a map of it.
import { THREE, rnd, rr, pick, g, tex, facade, T, signTex, mat, lit, tiled, BOX, PLANE, box, cyl, ball, cone, quad, glow, lines, speckle } from './kit.js';

/* the hill: flat terraces at the north-south streets, slopes between them */
const HP = [[-48, 0], [-32, 4], [-16, 4], [16, 11], [32, 11], [48, 12], [64, 12]];
export function hAt(x) {
  if (x <= HP[0][0]) return 0;
  for (let i = 0; i < HP.length - 1; i++) { const [a, ha] = HP[i], [b, hb] = HP[i + 1]; if (x <= b) { let t = (x - a) / (b - a); t = t * t * (3 - 2 * t); return ha + (hb - ha) * t; } }
  return 12;
}
export const NODES = [
  { id: 'market', name: 'Market Square', x: -56, z: 0 }, { id: 'church', name: 'Waterman, lower', x: -40, z: 0 }, { id: 'benefit', name: 'Benefit & Waterman', x: -24, z: 0 },
  { id: 'hill', name: 'Waterman, the hill', x: 0, z: 0 }, { id: 'prospect', name: 'Prospect & Waterman', x: 24, z: 0 }, { id: 'upper', name: 'Waterman, upper', x: 40, z: 0 },
  { id: 'thayer', name: 'Thayer & Waterman', x: 56, z: 0 }, { id: 'college', name: 'College & North Main', x: -56, z: 28 }, { id: 'athen', name: 'Benefit & College', x: -24, z: 28 },
  { id: 'chill', name: 'College, the hill', x: 0, z: 28 }, { id: 'gates', name: 'The gates', x: 24, z: 28 }, { id: 'beach', name: 'Benefit & Angell', x: -24, z: -28 },
  { id: 'angell', name: 'Angell, the hill', x: 0, z: -28 }, { id: 'pangell', name: 'Prospect & Angell', x: 24, z: -28 }, { id: 'tangell', name: 'Thayer & Angell', x: 56, z: -28 },
  // rooms (each its own little map)
  { id: 'm1', name: 'Museum, door', x: 300, z: 10, y: 0, area: 'museum' }, { id: 'm2', name: 'Museum, gallery', x: 300, z: -6, y: 0, area: 'museum' },
  { id: 't1', name: 'Tunnel, mouth', x: 400, z: 24, y: 0, area: 'tunnel' }, { id: 't2', name: 'Tunnel, middle', x: 400, z: 4, y: 0, area: 'tunnel' }, { id: 't3', name: 'Tunnel, deep', x: 400, z: -16, y: 0, area: 'tunnel' },
  { id: 's1', name: 'Mart, door', x: 500, z: 4, y: 0, area: 'mart' }, { id: 's2', name: 'Mart, counter', x: 500, z: -3, y: 0, area: 'mart' },
];
NODES.forEach(n => { n.area = n.area || 'town'; if (n.y === undefined) n.y = hAt(n.x); });
export const STREETS = [
  { name: 'Waterman St', a: [-64, 0], b: [64, 0] }, { name: 'Angell St', a: [-28, -28], b: [64, -28] }, { name: 'College St', a: [-64, 28], b: [26, 28] },
  { name: 'N Main', a: [-56, -40], b: [-56, 40] }, { name: 'Benefit St', a: [-24, -40], b: [-24, 40] }, { name: 'Prospect St', a: [24, -40], b: [24, 40] }, { name: 'Thayer St', a: [56, -40], b: [56, 12] },
];
export const ROOMS = {   // outlines for the room maps: [x0, z0, x1, z1] and the door's place
  museum: { name: 'RISD Museum', box: [294, -14, 306, 14], door: [300, 14] }, tunnel: { name: 'The bus tunnel', box: [395.4, -50, 404.6, 30], door: [400, 30] }, mart: { name: 'Thayer Mart', box: [495, -6, 505, 6], door: [500, 6] },
};

export function buildTown(scene) {
  const world = new THREE.Group(); scene.add(world);
  const foot = [], doors = [], spots = {}, lamps = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* ground that follows the hill */
  function strip(x0, x1, z0, z1, m, lift = 0, uv = 4) {
    const n = Math.max(1, Math.ceil((x1 - x0) / 2)), pos = [], uvs = [], idx = [];
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = hAt(x) + lift; pos.push(x, y, z0, x, y, z1); uvs.push(x / uv, z0 / uv, x / uv, z1 / uv); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const o = new THREE.Mesh(geo, m); world.add(o); return o;
  }
  const rep = (t, n) => { const c = t.clone(); c.repeat.set(n, n); c.needsUpdate = true; return new THREE.MeshLambertMaterial({ map: c }); };
  const mAsph = rep(T.asphalt, 1), mWalk = rep(T.brickwalk, 1), mStone = rep(T.stonewalk, 1), mGrass = rep(T.grass, 1);
  strip(-130, 110, -90, 80, mat(null, .13), -.02);
  const XI = [[-90, -60.5], [-51.5, -28.5], [-19.5, 19.5], [28.5, 51.5], [60.5, 90]], ZI = [[-60, -32.5], [-23.5, -4.5], [4.5, 23.5], [32.5, 60]];
  for (const [x0, x1] of XI) for (const [z0, z1] of ZI) strip(x0, x1, z0, z1, x0 < -60 ? mStone : mWalk, .15, 2.2);
  strip(-90, -28.5, -32.5, -23.5, mWalk, .15, 2.2); strip(28.5, 90, 23.5, 32.5, mGrass, .15, 3);   // Angell starts at Benefit; College ends at the gates
  strip(-90, 90, -4.5, 4.5, mAsph, .02, 9); strip(-28.5, 90, -32.5, -23.5, mAsph, .02, 9); strip(-90, 28.5, 23.5, 32.5, mAsph, .02, 9);
  for (const x of [-56, -24, 24, 56]) strip(x - 4.5, x + 4.5, -60, x === 56 ? 12 : 60, mAsph, .03, 9);
  // painted lines and crossings on Waterman
  for (let x = -60; x < 62; x += 6) { const o = strip(x, x + 2.6, -.08, .08, lit(.42), .05); o.material = lit(.42); }
  for (const x of [-56, -24, 24, 56]) for (let k = -3; k <= 3; k++) for (const s of [-6.2, 6.2]) strip(x + s - .9, x + s + .9, k * 1.2 - .35, k * 1.2 + .35, lit(.5), .05);

  /* buildings */
  const bays = n => Math.max(1, Math.round(n / 2.7));
  function prism(w, d, rh, alongX) {   // a gabled roof, ridge along x or z
    const a = alongX ? w / 2 + .35 : d / 2 + .35, b = alongX ? d / 2 + .35 : w / 2 + .35, P = (u, y, s) => alongX ? [u, y, s] : [s, y, u];
    const q = [[-a, 0, -b], [a, 0, -b], [a, rh, 0], [-a, rh, 0], [-a, 0, b], [a, 0, b]].map(([u, y, s]) => P(u, y, s));
    const tri = (i, j, k) => [...q[i], ...q[j], ...q[k]];
    const pos = [...tri(0, 3, 2), ...tri(0, 2, 1), ...tri(4, 5, 2), ...tri(4, 2, 3), ...tri(0, 4, 3), ...tri(1, 2, 5)];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push((pos[i] + pos[i + 2]) / 3, pos[i + 1] / 2); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.addGroup(0, 12, 0); geo.addGroup(12, 6, 1); geo.computeVertexNormals(); return geo;
  }
  let variant = 0;
  function building(o) {
    const { x, z, w, d, h, wall = 'brick', roof = 'flat', v = 1, label, chim = 0 } = o;
    const g0 = Math.min(hAt(x - w / 2), hAt(x + w / 2)), g1 = Math.max(hAt(x - w / 2), hAt(x + w / 2)), H = h + (g1 - g0), floors = Math.max(1, Math.round(h / 3.3));
    const sheet = facade(wall, variant++ % 3), mx = tiled(sheet, bays(w) / 4, floors / 3, v), mz = tiled(sheet, bays(d) / 4, floors / 3, v), top = mat(T.roof, .7);
    const m = new THREE.Mesh(BOX, [mz, mz, top, top, mx, mx]); m.scale.set(w, H + 1, d); m.position.set(x, g0 + (H - 1) / 2, z); world.add(m);
    const tone = wall === 'white' ? .86 : wall === 'clap' ? .6 : wall === 'stone' ? .55 : .4;
    box(world, x, g0 + H - .25, z, w + .5, .4, d + .5, mat(null, tone * 1.1));                                   // cornice
    let ridge = g0 + H;
    if (roof === 'gable' || roof === 'gableZ') { const ax = roof === 'gable' ? w >= d : false, rh = (ax ? d : w) * .36; const r = new THREE.Mesh(prism(w, d, rh, ax), [mat(T.roof, .85, { side: THREE.DoubleSide }), mat(null, tone, { side: THREE.DoubleSide })]); r.position.set(x, g0 + H, z); world.add(r); ridge += rh; }
    else box(world, x, g0 + H, z, w - .6, .5, d - .6, mat(null, .2));
    for (let i = 0; i < chim; i++) box(world, x + (i ? 1 : -1) * w * .28, g0 + H, z + rr(-1, 1), .9, (ridge - g0 - H) + 1.3, .9, mat(T.brick, .8));
    foot.push({ x, z, w, d, label }); return { g0, top: g0 + H, ridge, x, z, w, d };
  }
  // a door on a face: 'n' looks toward -z, 's' +z, 'e' +x, 'w' -x
  function door(b, face, u, o = {}) {
    const ns = face === 'n' || face === 's', sg = face === 's' || face === 'e' ? 1 : -1, w = o.w || 1.5, h = o.h || 2.5;
    const px = ns ? b.x + u : b.x + sg * (b.d ? b.w / 2 : 0), pz = ns ? b.z + sg * b.d / 2 : b.z + u, gy = hAt(px) + .15, grp = new THREE.Group();
    grp.position.set(px, gy, pz); grp.rotation.y = face === 's' ? 0 : face === 'n' ? Math.PI : face === 'e' ? Math.PI / 2 : -Math.PI / 2; world.add(grp);   // local +z = out of the wall
    box(grp, 0, 0, .5, w + 1.6, .2, 1.0, mat(T.stonewalk, .9)); box(grp, 0, .2, .3, w + 1.0, .2, .6, mat(T.stonewalk, .9));
    box(grp, 0, .4, .06, w + .7, h + .5, .14, mat(null, o.dark ? .2 : .85)); box(grp, 0, .4, .12, w, h, .1, mat(T.wood, o.open ? .05 : .32));
    if (!o.plain) { const p = new THREE.Mesh(prism(w + .9, .3, .55, true), [mat(null, .85), mat(null, .85, { side: THREE.DoubleSide })]); p.position.set(0, h + .9, .2); grp.add(p); }
    ball(grp, w * .32, 1.45, .2, .05, .05, .05, mat(null, .9));
    box(grp, w / 2 + .55, h + .2, .22, .2, .34, .2, lit(1)); glow(grp, w / 2 + .55, h + .3, .4, 1.5, .8);
    if (o.sign) quad(grp, 0, h + 1.9, .1, o.signW || 4, .8, 0, new THREE.MeshBasicMaterial({ map: signTex([o.sign], 18, 220, 256, 52) }));
    if (o.enter) { const hit = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ visible: false })); hit.scale.set(w + 1.4, h + 1, 1.2); hit.position.set(0, h / 2 + .4, .4); grp.add(hit); hit.userData = { door: o.enter, label: o.label }; doors.push(hit); }
    return grp;
  }
  function chimneyLamp(x, z, lightIt = true) {   // an old-style street lantern
    const y = hAt(x) + .15; cyl(world, x, y, z, .07, 3.3, mat(null, .16)); cyl(world, x, y, z, .14, .5, mat(null, .16)); box(world, x, y + 3.3, z, .36, .5, .36, lit(.95)); cone(world, x, y + 3.8, z, .3, .3, mat(null, .12));
    glow(world, x, y + 3.55, z, 3.0, .85); if (lightIt) { const l = new THREE.PointLight(0xffffff, 30, 26, 1.4); l.position.set(x, y + 3.5, z); world.add(l); lamps.push(l); }
  }
  function tree(x, z, h = 7, dense = 4) {
    const y = hAt(x) + .1, pts = []; cyl(world, x, y, z, .2, h * .4, mat(T.wood, .4), .2);
    const grow = (p, dir, len, depth) => { const e = p.clone().addScaledVector(dir, len); pts.push(p, e); if (depth <= 0) return; const n = depth > 2 ? 3 : 2; for (let i = 0; i < n; i++) grow(e, dir.clone().add(V(rr(-.8, .8), rr(-.05, .5), rr(-.8, .8))).normalize(), len * rr(.62, .82), depth - 1); };
    grow(V(x, y + h * .38, z), V(rr(-.1, .1), 1, rr(-.1, .1)).normalize(), h * .26, dense); lines(world, pts, .5);
  }
  function car(x, z, ry, shade = .5) {
    const fx = Math.sin(ry) * 2.2, hf = hAt(x + fx), hb = hAt(x - fx);   // nose and tail heights: the car lies on the slope
    const c = new THREE.Group(); c.rotation.order = 'YXZ'; c.position.set(x, (hf + hb) / 2 + .05, z); c.rotation.y = ry; c.rotation.x = -Math.atan2(hf - hb, 4.4); world.add(c);
    const m = mat(null, shade), dk = mat(null, .05), gl = mat(null, .1);
    box(c, 0, .34, 0, 1.8, .5, 4.4, m); box(c, 0, .78, .05, 1.74, .16, 4.3, m); ball(c, 0, .98, -.25, .82, .52, 1.3, m); box(c, 0, .84, -.25, 1.6, .5, 2.1, gl);
    ball(c, 0, .98, -.25, .78, .5, 1.24, gl); box(c, 0, 1.36, -.3, 1.3, .06, 1.3, m);
    for (const sx of [-1, 1]) for (const sz of [-1.45, 1.4]) { const w = cyl(c, sx * .88, 0, sz, .34, .22, dk); w.rotation.z = Math.PI / 2; w.position.y = .34; const hub = cyl(c, sx * 1.0, 0, sz, .16, .03, mat(null, .6)); hub.rotation.z = Math.PI / 2; hub.position.y = .34; }
    box(c, 0, .3, 2.22, 1.76, .2, .08, mat(null, .7)); box(c, 0, .3, -2.22, 1.76, .2, .08, mat(null, .7));
    for (const sx of [-1, 1]) { box(c, sx * .62, .62, 2.2, .34, .14, .05, mat(null, .9)); box(c, sx * .66, .66, -2.2, .3, .12, .05, mat(null, .35)); }
    return c;
  }
  const fence = (x0, z0, x1, z1) => { const pts = [], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .5); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, y = hAt(x) + .15; pts.push(V(x, y, z), V(x, y + 1.3, z)); if (i < n) { const xb = x0 + (x1 - x0) * (i + 1) / n, zb = z0 + (z1 - z0) * (i + 1) / n; pts.push(V(x, y + 1.2, z), V(xb, hAt(xb) + 1.35, zb), V(x, y + .25, z), V(xb, hAt(xb) + .4, zb)); } } lines(world, pts, .32); };

  /* ── block A: First Baptist Meeting House (white, with the steeple) ── */
  { const b = building({ x: -40, z: -14, w: 15, d: 15, h: 9, wall: 'white', roof: 'gable', label: 'First Baptist' }); door(b, 's', 0, { w: 1.8, h: 2.9 });
    for (const sx of [-3, -1, 1, 3]) cyl(world, -40 + sx * 1.3, b.g0 + .5, -5.6, .28, 5.4, mat(null, .9)); box(world, -40, b.g0 + 5.9, -5.6, 9.6, .5, 1.6, mat(null, .9));
    const p = new THREE.Mesh(prism(9.6, 1.6, 2.1, true), [mat(null, .88), mat(null, .88, { side: THREE.DoubleSide })]); p.position.set(-40, b.g0 + 6.4, -5.6); world.add(p);
    let y = b.top; const tiers = [[4.2, 5], [3.3, 4], [2.5, 3.4]]; for (const [s, hh] of tiers) { box(world, -40, y, -10, s, hh, s, mat(facade('white', 1), .95)); box(world, -40, y + hh, -10, s + .5, .3, s + .5, mat(null, .9)); y += hh + .3; }
    cone(world, -40, y, -10, 1.3, 9, mat(null, .9)); spots.steeple = V(-40, y - 3.4 + 3.6, -8.7); spots.churchRoof = V(-36, b.ridge + .02, -14); }
  /* ── block B: the museum (brick, banners, a door you can use) ── */
  { const b = building({ x: -40, z: 14, w: 20, d: 17, h: 12.5, wall: 'brick', label: 'RISD Museum' }); door(b, 'n', 0, { w: 2.2, h: 3, enter: 'museum', label: 'Go into the museum', sign: 'MUSEUM', dark: true });
    for (const sx of [-6.5, 6.5]) quad(world, -40 + sx, b.g0 + 7, 5.4, 1.5, 6.5, Math.PI, new THREE.MeshLambertMaterial({ map: signTex(['M', 'U', 'S', 'E', 'U', 'M'], 205, 20, 48, 256) })); spots.museumRoof = V(-33, b.top + .5, 6.2); }
  /* ── block C: Carr House (turret), the Beach lawn, a brick hall ── */
  { const b = building({ x: -13.5, z: -15, w: 10, d: 12, h: 9.5, wall: 'stone', roof: 'gable', chim: 1, label: 'Carr House' }); door(b, 's', 1.5, {});
    const ty = b.g0; cyl(world, -18, ty, -9.6, 2.1, 12.5, mat(facade('stone', 1), .9)); cone(world, -18, ty + 12.5, -9.6, 2.5, 4.2, mat(T.roof, .8)); spots.carrRoof = V(-13.5, b.ridge + .02, -15); spots.carrEave = V(-10, b.top + .28, -9.2);
    strip(-6, 9, -22, -6.5, mGrass, .22, 3); foot.push({ x: 1.5, z: -14, w: 15, d: 15, label: 'The Beach', lawn: true }); spots.lawn = V(1.5, 0, -14);
    for (const [bx, bz] of [[-3, -8], [6, -20]]) { const y = hAt(bx) + .25; box(world, bx, y, bz, 1.8, .08, .5, mat(T.wood, .7)); box(world, bx, y + .3, bz - .22, 1.8, .5, .07, mat(T.wood, .7)); for (const s of [-.8, .8]) box(world, bx + s, y - .1, bz, .07, .4, .45, mat(null, .15)); }
    tree(-4.5, -19, 8.5, 5); tree(8, -9, 7);
    const h2 = building({ x: 15, z: -14, w: 8, d: 16, h: 10.5, wall: 'brick', roof: 'gableZ', chim: 2 }); door(h2, 's', 0, {}); spots.hallRoof = V(15, h2.ridge + .02, -12); }
  /* ── block D: Benefit Street houses, then the concrete art building ── */
  { let i = 0; for (const [x, w, wall, h] of [[-14.5, 8.5, 'clap', 7.2], [-5, 8.5, 'white', 6.6], [4.5, 8.5, 'clap', 7.6]]) { const b = building({ x, z: 10.5 + (i % 2), w, d: 10, h, wall, roof: 'gable', chim: 1, v: i === 2 ? .8 : 1 }); door(b, 'n', i === 1 ? 2 : -2, { w: 1.2, h: 2.3 }); if (i === 0) spots.houseRoof = V(x, b.ridge + .02, 10.5); i++; }
    const b = building({ x: 14.5, z: 14, w: 9, d: 17, h: 13, wall: 'concrete', label: 'List Art' }); for (let k = -3; k <= 3; k++) box(world, 14.5 + k * 1.25, b.g0 + 3.5, 5.3, .22, 10, .9, mat(null, .5)); spots.listRoof = V(12, b.top + .5, 6); }
  /* ── block E: upper Waterman, north side ── */
  { const a = building({ x: 34.5, z: -14, w: 11, d: 17, h: 10.5, wall: 'brick', roof: 'gable', chim: 2 }); door(a, 's', 0, {}); const b = building({ x: 46, z: -13, w: 9.5, d: 12, h: 7.2, wall: 'clap', roof: 'gableZ', chim: 1 }); door(b, 's', -1.5, { w: 1.2, h: 2.3 }); spots.upperRoof = V(46, b.ridge + .02, -11); }
  /* ── block F: the green, the clock tower on its corner ── */
  { strip(28.5, 51.5, 4.5, 23.5, mGrass, .2, 3); foot.push({ x: 40, z: 14, w: 23, d: 19, label: 'The green', lawn: true });
    const y = hAt(31); box(world, 31.5, y, 7.5, 3.4, 20, 3.4, mat(facade('brick', 2), .95)); box(world, 31.5, y + 20, 7.5, 4.0, .5, 4.0, mat(null, .8)); box(world, 31.5, y + 20.5, 7.5, 2.6, 3.4, 2.6, mat(facade('stone', 0), 1)); cone(world, 31.5, y + 23.9, 7.5, 1.9, 3, mat(T.roof, .8));
    for (const [dx, dz, ry] of [[0, -1.72, Math.PI], [-1.72, 0, -Math.PI / 2]]) { const c = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20), lit(.85)); c.position.set(31.5 + dx, y + 17, 7.5 + dz); c.rotation.y = ry; world.add(c); }
    foot.push({ x: 31.5, z: 7.5, w: 3.4, d: 3.4, label: 'Carrie Tower' }); spots.tower = V(31.5, y + 20.52, 5.7); spots.green = V(41, 0, 14);
    tree(38, 10, 9, 5); tree(47, 18, 9.5, 5); tree(36, 20, 8, 5); fence(28.6, 4.6, 51.4, 4.6);
    // the gates at the top of College Street
    const gx = 29.2, gy = hAt(gx) + .15; for (const s of [-4.4, -1.9, 1.9, 4.4]) { box(world, gx, gy, 28 + s, 1.0, Math.abs(s) < 2 ? 4.6 : 3.4, 1.0, mat(T.brick, 1)); ball(world, gx, gy + (Math.abs(s) < 2 ? 4.95 : 3.75), 28 + s, .34, .34, .34, mat(null, .8)); }
    const gp = []; for (let z = -1.5; z <= 1.5; z += .2) gp.push(V(gx, gy, 28 + z), V(gx, gy + 3.6 + Math.cos(z * 1.0) * .9, 28 + z)); for (const s of [-1, 1]) for (let z = 2.3; z <= 4; z += .22) gp.push(V(gx, gy, 28 + s * z), V(gx, gy + 2.6, 28 + s * z)); gp.push(V(gx, gy + 1.2, 26.5), V(gx, gy + 1.2, 29.5), V(gx, gy + 3, 26.5), V(gx, gy + 3, 29.5)); lines(world, gp, .6);
    foot.push({ x: 29.2, z: 28, w: 1.2, d: 9.6, label: 'Van Wickle Gates' }); spots.gate = V(gx, gy + 4.95 + .34, 28 - 1.9); chimneyLamp(27, 22.5, false); }
  /* ── north of Angell, south of College: rows of houses that close the views ── */
  { const kinds = ['clap', 'brick', 'white', 'clap', 'stone', 'brick']; let k = 0;
    for (const [x0, x1] of [[-51, -29], [-19, 19], [29, 51]]) for (let x = x0 + 5; x < x1 - 3; x += 10.5) { const wl = kinds[k++ % 6]; const b = building({ x, z: -40.5, w: 8.6, d: 11, h: rr(6.4, 9.5), wall: wl, roof: k % 2 ? 'gable' : 'gableZ', chim: 1, v: rr(.75, 1) }); door(b, 's', rr(-2, 2), { w: 1.2, h: 2.3 }); }
    for (const [x0, x1] of [[-51, -29], [-17, 19]]) for (let x = x0 + 5; x < x1 - 3; x += 10.5) { const wl = kinds[k++ % 6]; const b = building({ x, z: 40.5, w: 8.6, d: 11, h: rr(6.4, 9), wall: wl, roof: k % 2 ? 'gable' : 'gableZ', chim: 1, v: rr(.75, 1) }); door(b, 'n', rr(-2, 2), { w: 1.2, h: 2.3 }); } }
  /* ── the Athenaeum: a small granite temple closing Benefit Street ── */
  { const b = building({ x: -24, z: 44, w: 13, d: 12, h: 8, wall: 'stone', roof: 'gableZ', v: 1.25, label: 'Athenaeum' }); for (const s of [-4.5, -1.5, 1.5, 4.5]) cyl(world, -24 + s, b.g0 + .9, 36.6, .5, 6.6, mat(null, .8));
    box(world, -24, b.g0, 36.4, 13, .9, 3.4, mat(T.stonewalk, 1)); box(world, -24, b.g0 + 7.5, 36.8, 13, .7, 2.2, mat(null, .75)); const p = new THREE.Mesh(prism(13, 2.2, 2.6, true), [mat(null, .78), mat(null, .78, { side: THREE.DoubleSide })]); p.position.set(-24, b.g0 + 8.2, 36.8); world.add(p); spots.steps = V(-21.5, b.g0 + .9, 35.6); }
  /* ── Market Square, the river, the skyline across it ── */
  { const b = building({ x: -70, z: 13, w: 11, d: 20, h: 9, wall: 'brick', roof: 'gableZ', label: 'Market House' }); for (let k = -3; k <= 3; k++) quad(world, -64.45, b.g0 + 1.9, 13 + k * 2.6, 1.6, 3.2, Math.PI / 2, mat(null, .05));
    building({ x: -70, z: -15, w: 11, d: 18, h: 13, wall: 'brick' });
    const w = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: (() => { const t = T.water.clone(); t.repeat.set(10, 30); t.needsUpdate = true; return t; })(), fog: false })); w.rotation.x = -Math.PI / 2; w.scale.set(60, 180, 1); w.position.set(-108, -1.6, 0); world.add(w); box(world, -78.2, -1.8, 0, .8, 2.1, 180, mat(T.stonewalk, .8));
    const rp = []; for (let z = -8; z <= 8; z += 1.2) rp.push(V(-77.6, .15, z), V(-77.6, 1.25, z)); rp.push(V(-77.6, 1.25, -8), V(-77.6, 1.25, 8), V(-77.6, .7, -8), V(-77.6, .7, 8)); lines(world, rp, .5);
    for (let i = 0; i < 9; i++) { const x = -140 - rr(0, 20), z = -70 + i * 17 + rr(-4, 4), hh = i === 4 ? 46 : rr(12, 30); const t = tex(64, 128, (c, cw, ch) => { c.fillStyle = g(10); c.fillRect(0, 0, cw, ch); for (let r = 0; r < 22; r++) for (let q = 0; q < 8; q++) if (rnd() < .3) { c.fillStyle = g(rr(120, 230)); c.fillRect(q * 8 + 2, r * 6 + 2, 4, 3); } });
      const m = new THREE.MeshBasicMaterial({ map: t, fog: false }); box(world, x, -1, z, i === 4 ? 12 : rr(9, 15), hh, 10, m); if (i === 4) { box(world, x, hh - 1, z, 7, 9, 6, m); box(world, x, hh + 8, z, 3.5, 6, 3.5, m); cone(world, x, hh + 14, z, 1.6, 3, lit(.6)); } }
    spots.rail = V(-77.6, 1.27, 3); spots.square = V(-66, 0, -3); chimneyLamp(-62, 6.5); chimneyLamp(-62, -6.5, false); }
  /* ── Thayer Street: shopfronts, the mart, the tunnel mouth ── */
  { const shops = [['RECORDS', -6], ['PIZZA · SLICES', 6], ['LAUNDRY', 18]];
    const b = building({ x: 68, z: 6, w: 14, d: 36, h: 7.5, wall: 'brick' });
    for (const [name, z] of shops) { quad(world, 60.95, b.g0 + 1.75, z, 9.5, 2.6, -Math.PI / 2, mat(null, .08)); quad(world, 60.9, b.g0 + 3.65, z, 9.5, .9, -Math.PI / 2, new THREE.MeshBasicMaterial({ map: signTex([name], 20, 215, 256, 40) })); box(world, 60.3, b.g0 + 3.1, z, 1.4, .08, 9.5, mat(null, .3)); }
    const m = building({ x: 68, z: -28, w: 14, d: 15, h: 5.5, wall: 'brick', label: 'Thayer Mart' }); door(m, 'w', 0, { w: 1.6, h: 2.5, enter: 'mart', label: 'Go into the mart', plain: true, dark: true });
    m.w = 14; const mg = hAt(61); quad(world, 60.95, mg + 4.3, -28, 11, 1.1, -Math.PI / 2, new THREE.MeshBasicMaterial({ map: signTex(['THAYER MART · OPEN LATE'], 225, 15, 512, 52) })); for (const s of [-4.2, 4.2]) { quad(world, 60.93, mg + 1.9, -28 + s, 3.6, 2.4, -Math.PI / 2, lit(.75)); glow(world, 60.6, mg + 1.9, -28 + s, 5, .35); }
    const sl = new THREE.PointLight(0xffffff, 22, 18, 1.5); sl.position.set(59.5, mg + 2.4, -28); world.add(sl); spots.martRoof = V(61.4, mg + 5.52, -24); spots.dumpster = V(63.5, 0, -39);
    box(world, 64.5, hAt(64) + .15, -38.6, 2.2, 1.3, 1.3, mat(null, .22)); box(world, 64.5, hAt(64) + 1.45, -38.6, 2.3, .1, 1.4, mat(null, .3));
    // the bus tunnel: a stone mouth across Thayer
    const ty = hAt(56); box(world, 56, ty, 22, 30, 9, 18, mat(facade('stone', 2), .8)); foot.push({ x: 56, z: 20, w: 20, d: 14, label: 'Bus tunnel' });
    const arch = new THREE.Mesh(new THREE.CircleGeometry(4.3, 24, 0, Math.PI), mat(null, .01)); arch.position.set(56, ty + 2.2, 12.96); arch.rotation.y = Math.PI; world.add(arch); quad(world, 56, ty + 1.1, 12.95, 8.6, 2.3, Math.PI, mat(null, .01));
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.3, 5.0, 24, 1, 0, Math.PI), mat(null, .9)); ring.position.set(56, ty + 2.2, 12.94); ring.rotation.y = Math.PI; world.add(ring);
    quad(world, 56, ty + 7.6, 12.93, 9, 1, Math.PI, new THREE.MeshBasicMaterial({ map: signTex(['BUS TUNNEL · BUSES ONLY'], 20, 215, 512, 52) }));
    const hit = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ visible: false })); hit.scale.set(8.6, 6, 1); hit.position.set(56, ty + 3, 12.8); world.add(hit); hit.userData = { door: 'tunnel', label: 'Walk into the tunnel' }; doors.push(hit);
    building({ x: 68, z: -52, w: 14, d: 14, h: 8, wall: 'clap', roof: 'gable' }); }
  /* street furniture */
  for (const [x, z, on] of [[-44.5, 5.4, 1], [-28, -5.4, 1], [-12, 5.4, 0], [4, -5.4, 1], [20, 5.4, 1], [36, -5.4, 0], [51, 5.4, 1], [-19.5, -24, 1], [10, -33, 0], [28.5, -33, 1], [51, -23, 1], [-51, 33, 1], [-19, 23, 0], [6, 33, 1], [-29, -40, 0]]) chimneyLamp(x, z, !!on);
  for (const [x, z, ry, s] of [[-37, 3.2, Math.PI / 2, .55], [-9, -3.2, -Math.PI / 2, .25], [8, 3.2, Math.PI / 2, .7], [38, -3.2, -Math.PI / 2, .4], [-21, 14, 0, .6], [-21, -16, 0, .3], [27, -14, 0, .5], [52.8, -12, 0, .65], [59, -44, 0, .3], [-8, 24.8, Math.PI / 2, .45], [10, -24.8, Math.PI / 2, .6]]) car(x, z, ry, s);
  for (const [x, z, hh] of [[-30.5, -6.5, 7], [-8, 6.5, 8], [9, -6.3, 7.5], [20.5, -21, 8], [-29.5, 21, 7], [-3, -33.5, 8], [14, 34, 7], [43, -6.3, 8], [-46, 34, 7.5], [-62, -22, 8], [62, 9, 6]]) tree(x, z, hh, 4);
  // wires with places to sit
  const wire = (a, b, sag = .9) => { const pts = []; let prev = null; for (let i = 0; i <= 14; i++) { const t = i / 14, p = V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag, a.z + (b.z - a.z) * t); if (prev) pts.push(prev, p); prev = p; } lines(world, pts, .3); return pts; };
  const pole = (x, z) => { const y = hAt(x) + .15; cyl(world, x, y, z, .12, 8.6, mat(T.wood, .35)); box(world, x, y + 7.9, z, .1, .1, 2.4, mat(T.wood, .35)); return V(x, y + 8, z); };
  { const a = pole(-19, -5.6), b = pole(3, -5.6), c = pole(19.5, -5.6), w1 = wire(a, b), w2 = wire(b, c); spots.wire = w1[13].clone(); spots.wire2 = w2[9].clone(); const d = pole(51, -5.6); wire(c, d, 1.4);
    const e = pole(-51, 5.6), f = pole(-29, 5.6), w3 = wire(e, f, 1.1); spots.wire3 = w3[11].clone(); spots.wire4 = w3[15].clone(); }
  // bus stop, hydrants, bins, a newspaper box, bikes
  { const y = hAt(-50) + .15; cyl(world, -50, y, 5.2, .04, 2.7, mat(null, .6)); quad(world, -50, y + 2.4, 5.2, .6, .7, 0, new THREE.MeshBasicMaterial({ map: signTex(['RIPTA', 'BUS'], 215, 15, 64, 64), side: THREE.DoubleSide })); spots.stop = V(-50, y + 2.77, 5.2);
    for (const [x, z] of [[-27.5, 5.2], [20.5, -5.2], [52, 5.3]]) { const yy = hAt(x) + .15; cyl(world, x, yy, z, .14, .6, mat(null, .7)); ball(world, x, yy + .66, z, .14, .12, .14, mat(null, .75)); }
    for (const [x, z, tip] of [[-45, -5.3, 0], [-16, 5.3, 0], [30, 5.2, 1], [53, -22.6, 0], [62.2, -20, 0]]) { const yy = hAt(x) + .15, b = box(world, x, yy, z, .6, 1.0, .68, mat(null, .22)); box(world, x, yy + 1.0, z, .64, .07, .72, mat(null, .3)); if (tip) { b.rotation.z = 1.45; b.position.y = yy + .3; } }
    for (const [x, z] of [[61.2, 2], [61.2, 3], [-18.9, -6]]) { const yy = hAt(x) + .15, c = new THREE.Group(); c.position.set(x, yy, z); world.add(c); for (const s of [-.5, .5]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.32, .025, 5, 14), mat(null, .5)); t.position.set(0, .34, s); t.rotation.y = Math.PI / 2; c.add(t); } lines(c, [V(0, .34, -.5), V(0, .75, -.1), V(0, .75, -.1), V(0, .34, .5), V(0, .75, -.1), V(0, .9, .4), V(0, .34, -.5), V(0, .85, -.45)], .5); } }

  /* ── rooms ── */
  const room = (cx, w, d, h, z0, wallM, floorM, ceilV = .12) => { const r = new THREE.Group(); r.position.set(cx, 0, 0); scene.add(r); const zc = z0 + d / 2;
    const f = new THREE.Mesh(PLANE, floorM); f.rotation.x = -Math.PI / 2; f.scale.set(w, d, 1); f.position.set(0, 0, zc); r.add(f); const c = new THREE.Mesh(PLANE, mat(null, ceilV)); c.rotation.x = Math.PI / 2; c.scale.set(w, d, 1); c.position.set(0, h, zc); r.add(c);
    quad(r, 0, h / 2, z0, w, h, 0, wallM(w)); quad(r, 0, h / 2, z0 + d, w, h, Math.PI, wallM(w)); quad(r, -w / 2, h / 2, zc, d, h, Math.PI / 2, wallM(d)); quad(r, w / 2, h / 2, zc, d, h, -Math.PI / 2, wallM(d)); return r; };
  const exitDoor = (r, z, to, label) => { box(r, 0, 0, z - .08, 2.4, 3.1, .12, mat(null, .9)); box(r, 0, 0, z - .16, 2.0, 2.9, .1, lit(.55)); glow(r, 0, 1.6, z - .5, 5, .3); quad(r, 0, 3.5, z - .1, 1.2, .4, Math.PI, new THREE.MeshBasicMaterial({ map: signTex(['EXIT'], 235, 10, 96, 32) }));
    const hit = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ visible: false })); hit.scale.set(2.6, 3.2, .8); hit.position.set(0, 1.6, z - .4); r.add(hit); hit.userData = { door: to, label }; doors.push(hit); };
  const light = (r, x, y, z, i = 26, dist = 16) => { const l = new THREE.PointLight(0xffffff, i, dist, 1.5); l.position.set(x, y, z); r.add(l); };
  { // the museum gallery
    const wm = n => tiled(tex(64, 128, (x, w, h) => { x.fillStyle = g(170); x.fillRect(0, 0, w, h); speckle(x, w, h, 300, 150, 185); x.fillStyle = g(90); x.fillRect(0, h - 14, w, 14); x.fillStyle = g(120); x.fillRect(0, h - 16, w, 2); }), n / 2, 1);
    const r = room(300, 12, 28, 5.6, -14, wm, tiled(T.wood, 6, 14, .55)); exitDoor(r, 14, 'out:museum', 'Back out to Waterman');
    const art = k => tex(96, 128, (x, w, h) => { x.fillStyle = g(rr(20, 70)); x.fillRect(0, 0, w, h); if (k % 3 === 0) { x.fillStyle = g(rr(150, 220)); x.beginPath(); x.ellipse(w / 2, h * .38, w * .2, h * .16, 0, 0, 7); x.fill(); x.fillRect(w * .22, h * .56, w * .56, h * .5); } else if (k % 3 === 1) { for (let i = 0; i < 7; i++) { x.fillStyle = g(rr(40, 230)); x.fillRect(rnd() * w, rnd() * h, rr(10, 50), rr(10, 50)); } } else { x.strokeStyle = g(200); x.lineWidth = 3; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(0, rnd() * h); x.bezierCurveTo(w * .3, rnd() * h, w * .6, rnd() * h, w, rnd() * h); x.stroke(); } } });
    let k = 0; for (const sx of [-1, 1]) for (let z = -11; z <= 9; z += 5) { const w = rr(1.4, 2.4), h = rr(1.6, 2.6); box(r, sx * 5.93, 2.3 - h / 2 - .1, z, .1, h + .2, w + .2, mat(null, .75)); quad(r, sx * 5.86, 2.3, z, w, h, -sx * Math.PI / 2, new THREE.MeshLambertMaterial({ map: art(k++) })); }
    for (const [x, z] of [[-2.6, 3], [2.6, -2], [-2.6, -8]]) { box(r, x, 0, z, .8, 1.15, .8, mat(null, .8)); ball(r, x, 1.75, z, .28, .34, .3, mat(null, .85)); cyl(r, x, 1.15, z, .16, .3, mat(null, .85)); ball(r, x, 1.3, z, .4, .2, .26, mat(null, .85)); }
    box(r, 0, 0, 0, 2.2, .45, .7, mat(T.wood, .3)); for (let z = -10; z <= 10; z += 10) { box(r, 0, 5.5, z, 5, .08, 1.2, lit(.5)); light(r, 0, 4.6, z, 22, 15); }
    spots.gallery = V(301.3, 0, -3.5); spots.guard = V(298.3, 0, 4.6); }
  { // the tunnel
    const r = room(400, 9.4, 82, 5.3, -51, n => tiled(T.tile, n * .9, 4, .62), tiled(T.asphalt, 2, 16), .16);
    for (const sx of [-1, 1]) box(r, sx * 4.25, 0, -10, .9, .9, 82, mat(T.stonewalk, .6));
    for (let z = 27; z > -50; z -= 9) { const rib = new THREE.Mesh(new THREE.TorusGeometry(4.75, .22, 6, 18, Math.PI), mat(T.stonewalk, .7)); rib.position.set(0, .7, z); r.add(rib); }
    quad(r, 0, 3, -51, 10, 8, 0, mat(null, .0)); for (let z = 24; z > -48; z -= 9) { box(r, 0, 5.45, z, .25, .08, 1.6, lit(z < -20 ? .25 : .7)); if (z > -24) light(r, 0, 4.8, z, z < -8 ? 9 : 24, 15); }
    for (let z = 26; z > -48; z -= 5) { const o = new THREE.Mesh(PLANE, lit(.34)); o.rotation.x = -Math.PI / 2; o.scale.set(.16, 2.2, 1); o.position.set(0, .01, z); r.add(o); }
    exitDoor(r, 30, 'out:tunnel', 'Back out to Thayer'); r.children[r.children.length - 1].scale.set(8, 6, .8);
    // what was left: a chalk outline, markers, tufts
    const chalk = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ transparent: true, map: tex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(235,235,235,.9)'; x.lineWidth = 3; x.setLineDash([7, 3]); x.beginPath(); x.ellipse(64, 76, 26, 34, 0, 0, 7); x.stroke(); x.beginPath(); x.ellipse(64, 34, 14, 14, 0, 0, 7); x.stroke(); for (const s of [-1, 1]) { x.beginPath(); x.ellipse(64 + s * 9, 10, 5, 14, s * .2, 0, 7); x.stroke(); } }) }));
    chalk.rotation.x = -Math.PI / 2; chalk.scale.set(1.5, 1.5, 1); chalk.position.set(-1.2, .02, -3.5); r.add(chalk);
    for (let i = 0; i < 16; i++) ball(r, -1.2 + rr(-1.6, 1.6), .05, -3.5 + rr(-1.8, 1.8), rr(.04, .1), .04, rr(.04, .1), mat(null, .95));
    for (const [x, z, n] of [[-.2, -2.6, '1'], [-2.4, -4.6, '2'], [.3, -5.4, '3']]) { const c = new THREE.Mesh(new THREE.ConeGeometry(.16, .26, 4), mat(null, .9)); c.position.set(x, .13, z); c.rotation.y = Math.PI / 4; r.add(c); quad(r, x, .14, z + .13, .14, .14, 0, new THREE.MeshBasicMaterial({ map: signTex([n], 235, 10, 32, 32) })); }
    spots.rat = V(402.9, .9, -2.4); spots.den = V(401.2, 0, -27.5); light(r, 0, 3.5, -23, 5, 12); }
  { // the mart
    const wm = n => tiled(T.tile, n * 1.2, 3, .9), r = room(500, 10, 12, 3.4, -6, wm, tiled(T.tile, 8, 10, .7), .5); exitDoor(r, 6, 'out:mart', 'Back out to Thayer');
    for (const x of [-3.4, -1.5]) { box(r, x, 0, .5, .7, 1.7, 5.4, mat(null, .3)); for (let y = .25; y < 1.7; y += .42) for (let z = -1.9; z < 3; z += .34) for (const s of [-1, 1]) box(r, x + s * .3, y, z + rr(-.03, .03), .16, rr(.2, .34), .26, mat(null, rr(.15, .6))); }
    box(r, 3.5, 0, -3.4, 2.6, 1.05, .8, mat(T.wood, .5)); box(r, 3.9, 1.05, -3.4, .5, .36, .4, mat(null, .15)); box(r, 4.6, 0, 1, .7, 2.1, 5, mat(null, .2)); quad(r, 4.24, 1.15, 1, 4.6, 1.7, -Math.PI / 2, lit(.8)); glow(r, 3.8, 1.2, 1, 5, .3);
    for (let k = 0; k < 5; k++) for (let y = .4; y < 2; y += .5) box(r, 4.2, y, -1 + k * 1, .1, .03, .9, mat(null, .1));
    quad(r, 0, 2.6, -5.95, 5, .7, 0, new THREE.MeshBasicMaterial({ map: signTex(['COFFEE MILK · WIENERS · LOTTO'], 20, 220, 512, 52) }));
    for (const z of [-3, 1.5]) { box(r, 0, 3.32, z, 3.6, .06, .3, lit(1)); light(r, 0, 2.9, z, 20, 11); }
    spots.counter = V(503.0, 1.05, -3.4); }

  return { world, doors, spots, foot, lamps };
}
