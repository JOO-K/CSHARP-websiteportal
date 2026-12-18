// An overgrown tree, grown by rules rather than modelled:
//  - every limb is a path that wanders, is pulled towards a target, and thins as it goes
//  - limbs throw off thinner children at random; the thinnest carry leaves
//  - surface roots hug the floor, some climb the walls, aerial roots hang from the limbs
// Wood is knobbly tubes (bark texture comes from the shader); leaves reuse plants.js.
import * as THREE from 'three';
import { Plant, frame, rng } from './plants.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), tmp = new THREE.Vector3();

class Wood {
  constructor() { this.pos = []; this.idx = []; }
  tube(pts, radii, sides, phase = 0) {
    const base = this.pos.length / 3, n = pts.length, t = new THREE.Vector3(), nrm = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
    let along = 0;
    for (let i = 0; i < n; i++) {
      t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
      if (i === 0) nrm.crossVectors(t, Math.abs(t.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize();
      else nrm.addScaledVector(t, -nrm.dot(t)).normalize();                       // carry the frame along, no twisting
      b.crossVectors(t, nrm);
      if (i) along += pts[i].distanceTo(pts[i - 1]);
      for (let k = 0; k < sides; k++) {
        const a = k / sides * Math.PI * 2;
        const r = radii[i] * (1 + 0.10 * Math.sin(3 * a + along * 5 + phase) + 0.06 * Math.sin(7 * a - along * 11 + phase * 2));   // knobbly, not a perfect pipe
        v.copy(pts[i]).addScaledVector(nrm, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r);
        this.pos.push(v.x, v.y, v.z);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) {
      const p = base + i * sides + k, q = base + i * sides + (k + 1) % sides;
      this.idx.push(p, q, p + sides, q, q + sides, p + sides);
    }
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setIndex(this.idx); g.computeVertexNormals(); return g; }
}

export function buildTree(seed = 5) {
  const r = rng(seed), W = new Wood(), L = new Plant();
  const inRoom = p => p.x > -4.85 && p.x < 4.85 && p.z > -3.35 && p.z < 3.3 && p.y > 0.02 && p.y < 3.12;
  const inHole = p => p.x > -4.85 && p.x < -3.35 && p.z > -3.35 && p.z < -2.05;       // the gap in the roof
  const around = (d, ang) => {                                                        // d tilted by ang in a random direction
    const a = tmp.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(d).normalize().clone();
    return d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(a, Math.sin(ang)).normalize();
  };
  const leaves = (p, d, big = 1) => {
    const n = 2 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const dir = around(d, 0.7 + r() * 0.9); dir.y -= 0.25; const len = (0.085 + r() * 0.07) * big, k2 = 0.7 + r() * 0.5;
      const col = r() < 0.06 ? [1.6, 1.3, 0.5] : [k2 * (0.85 + r() * 0.3), k2, k2 * (0.7 + r() * 0.4)];
      L.leaf(frame(p.clone().add(V((r() - 0.5) * 0.05, (r() - 0.5) * 0.05, (r() - 0.5) * 0.05)), dir), len, len * (0.42 + r() * 0.12), { shape: 'oval', droop: 0.3 + r() * 0.6, fold: 0.12, segL: 4, segW: 2, col });
    }
  };
  // Grow one limb. o: target/pull (steer), wiggle, end (radius left at the tip), depth (levels of children),
  // branch (chance per step), free (ignore the room), floor / wallX / wallZ (creep along a surface), bare (no leaves).
  function limb(start, dir, rad, len, o = {}) {
    const pts = [start.clone()], radii = [rad], p = start.clone(), d = dir.clone().normalize();
    const step = Math.max(0.07, rad * 0.9), n = Math.max(3, Math.ceil(len / step)), ph = r() * 6, bend = V(0, 0, 0);
    for (let i = 1; i <= n; i++) {
      const t = i / n, w = o.wiggle ?? 0.2, rr = rad * (1 - t * (1 - (o.end ?? 0.12)));
      // the wander has momentum (no zig-zags), and thin twigs sag under their own weight
      bend.multiplyScalar(0.72).add(tmp.set((r() - 0.5) * w, (r() - 0.5) * w * (o.floor ? 0.2 : 1), (r() - 0.5) * w).multiplyScalar(0.55));
      d.add(bend); d.y += (o.up ?? 0) - (o.droop ?? 0) * t;
      if (o.target) d.addScaledVector(tmp.subVectors(o.target, p).normalize(), o.pull ?? 0.15);
      d.normalize();
      const q = p.clone().addScaledVector(d, step);
      if (!o.free && !inRoom(q) && !(inHole(q) && q.y < 9)) {                       // about to leave the room: bend back inwards
        d.addScaledVector(tmp.set(0.5 - q.x, 1.9 - q.y, -q.z).normalize(), 0.9).normalize(); q.copy(p).addScaledVector(d, step);
      }
      if (o.floor) { q.x = Math.max(-4.9, Math.min(4.8, q.x)); q.z = Math.max(-3.42, Math.min(3.3, q.z)); q.y = rr * (0.3 + 0.55 * Math.abs(Math.sin(i * 0.8 + ph))); }
      if (o.wallX !== undefined) q.x = o.wallX + rr * 0.6 * (o.wallX < 0 ? 1 : -1);
      if (o.wallZ !== undefined) q.z = o.wallZ + rr * 0.6 * (o.wallSide ?? 1);
      p.copy(q); pts.push(p.clone()); radii.push(rr);
      if ((o.depth ?? 0) > 0 && i > 2 && i < n && r() < (o.branch ?? 0.2)) {
        const cr = rr * (0.42 + r() * 0.25);
        limb(p.clone(), o.floor ? V(d.x + (r() - 0.5) * 1.6, 0, d.z + (r() - 0.5) * 1.6) : around(d, 0.55 + r() * 0.7), cr, len * (0.3 + r() * 0.35) * (1 - t * 0.5), { ...o, target: null, depth: o.depth - 1, wiggle: w * 1.25, end: 0.1, droop: o.floor ? 0 : 0.09 });
      }
      if (!o.bare && rr < 0.034) leaves(p, d, o.leaf ?? 1);
    }
    if (o.flare) for (let i = 0; i < pts.length; i++) radii[i] *= 1 + o.flare * Math.exp(-pts[i].y / 0.28);
    W.tube(pts, radii, rad > 0.12 ? 11 : rad > 0.04 ? 7 : 5, ph);
    pts.radii = radii; return pts;
  }

  // ---- trunk: up from the back-left corner and out through the hole in the roof
  const base = V(-4.2, 0, -2.75);
  const trunk = limb(base, V(0.05, 1, 0.03), 0.27, 6.6, { target: V(-4.1, 9, -2.7), pull: 0.25, wiggle: 0.1, end: 0.4, flare: 0.9, bare: true });
  const at = y => trunk.reduce((b, p) => Math.abs(p.y - y) < Math.abs(b.y - y) ? p : b).clone();
  // crown above the roof (seen through the hole)
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + r(); limb(at(4.6 + r() * 1.9), V(Math.cos(a), 0.5 + r() * 0.5, Math.sin(a)), 0.07 + r() * 0.04, 1.8 + r() * 1.6, { free: true, depth: 2, branch: 0.3, wiggle: 0.25, up: 0.03, leaf: 1.15 }); }
  // ---- three big limbs that reach into the room under the ceiling
  const limbs = [
    limb(at(2.35), V(1, 0.4, 0.1), 0.13, 5.4, { target: V(1.0, 2.95, -2.85), pull: 0.14, depth: 2, branch: 0.26, wiggle: 0.16, end: 0.08 }),     // along the back wall, over the sofa
    limb(at(2.0), V(0.15, 0.45, 1), 0.12, 5.8, { target: V(-4.15, 2.95, 2.7), pull: 0.14, depth: 2, branch: 0.26, wiggle: 0.16, end: 0.08 }),    // along the left wall, towards the window
    limb(at(2.75), V(1, 0.2, 0.9), 0.095, 3.0, { target: V(-2.0, 2.95, -0.6), pull: 0.14, depth: 2, branch: 0.3, wiggle: 0.2, end: 0.08 }),      // out over the room
  ];
  // ---- lianas: ropes of vine slung between limbs. A hanging rope takes a catenary curve;
  //      a parabola is the same shape to within a few percent at these sags.
  const heart = (p, dir, k = 1) => { const len = (0.05 + r() * 0.04) * k, c = 0.7 + r() * 0.5; L.leaf(frame(p, dir), len, len * 0.9, { shape: 'heart', droop: 0.3 + r() * 0.5, fold: 0.13, segL: 4, segW: 2, col: r() < 0.08 ? [1.6, 1.4, 0.6] : [c * 0.9, c, c * 0.75] }); };
  function tendril(p, len) {                                   // a thin strand dangling off a liana, curling slightly
    const pts = [], a0 = r() * 6.283, rad = 0.012 + r() * 0.02, n = Math.max(4, Math.round(len / 0.05));
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(V(p.x + Math.cos(a0 + t * 5) * rad * t, p.y - len * t, p.z + Math.sin(a0 + t * 5) * rad * t)); if (i && i % 2 === 0) heart(pts[i], V(Math.cos(a0 + i), -0.9, Math.sin(a0 + i)), 0.9); }
    W.tube(pts, pts.map((_, i) => 0.004 * (1 - 0.6 * i / n)), 4, a0);
  }
  function liana(a, b) {
    const dist = a.distanceTo(b), sag = dist * (0.2 + r() * 0.3), n = Math.max(10, Math.round(dist / 0.12)), pts = [], rv = 0.007 + r() * 0.011;
    const side = V(-(b.z - a.z), 0, b.x - a.x).normalize(), amp = dist * 0.03 * (r() - 0.5) * 2, f = 1 + Math.floor(r() * 2), ph = r() * 6;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); p.addScaledVector(side, amp * Math.sin(Math.PI * t) * Math.sin(Math.PI * f * t + ph));
      p.y = Math.max(p.y, 1.95); pts.push(p);                                                          // never hangs below head height
      if (i > 0 && i < n) { if (r() < 0.45) heart(p, V((r() - 0.5), -0.8, (r() - 0.5))); if (r() < 0.07) tendril(p, 0.2 + r() * 0.55); }
    }
    W.tube(pts, pts.map(() => rv), 5, ph);
    if (r() < 0.5) {                                                                                   // a second, thinner vine spiralling round the first
      const tw = pts.map((p, i) => p.clone().add(V(Math.cos(i * 0.9) * rv * 2.2, Math.sin(i * 0.9) * rv * 2.2, Math.sin(i * 0.9 + 1.5) * rv * 2.2)));
      W.tube(tw, tw.map(() => rv * 0.45), 4, ph);
    }
  }
  const anchors = [];
  for (const pts of limbs) for (let k = 4; k < pts.length - 1; k += 2) if (pts[k].y > 2.3) anchors.push(pts[k]);
  for (let i = 0; i < 9; i++) anchors.push(V(-4.6 + r() * 3.6, 3.22, -3.2 + r() * 5.2));               // tie-off points under the ceiling beams
  for (let made = 0, tries = 0; made < 13 && tries < 400; tries++) {
    const a = anchors[Math.floor(r() * anchors.length)], b = anchors[Math.floor(r() * anchors.length)], dh = Math.hypot(a.x - b.x, a.z - b.z);
    if (dh < 1.1 || dh > 3.6) continue; liana(a, b); made++;
  }
  // ---- vines twining up the trunk and along the two wall limbs: a helix around the wood
  function twine(pts, from, to, turnsPerM, phase) {
    const out = [], t = new THREE.Vector3(), nrm = new THREE.Vector3(), b = new THREE.Vector3(); let th = phase;
    for (let i = from; i < to; i++) {
      t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
      if (i === from) nrm.crossVectors(t, Math.abs(t.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(); else nrm.addScaledVector(t, -nrm.dot(t)).normalize();
      b.crossVectors(t, nrm);
      const seg = i > from ? pts[i].distanceTo(pts[i - 1]) : 0, R = pts.radii[i] * 1.08 + 0.008, sub = Math.max(1, Math.round(seg / 0.05));
      for (let k = 0; k < sub; k++) {
        th += seg / sub * turnsPerM * 6.283;
        const c = pts[Math.max(i - 1, 0)].clone().lerp(pts[i], (k + 1) / sub), o = nrm.clone().multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th));
        const p = c.addScaledVector(o, R); out.push(p);
        if (r() < 0.5) heart(p.clone().addScaledVector(o, 0.01), o.clone().add(V(0, -0.5, 0)), 1.2);
      }
    }
    if (out.length > 3) W.tube(out, out.map(() => 0.008), 4, phase);
  }
  twine(trunk, 2, trunk.length - 1, 1.3, 0); twine(trunk, 3, trunk.length - 1, 0.9, 3.1);
  twine(limbs[0], 1, Math.floor(limbs[0].length * 0.6), 1.8, 1); twine(limbs[1], 1, Math.floor(limbs[1].length * 0.6), 1.8, 2);
  // ---- aerial roots, banyan style. A few reach the floor: those thicken, plait together and splay out where they land.
  //      The rest are thin and stop in mid-air, ending in a fringe of rootlets.
  function aerial(s, anchored) {
    const len = anchored ? s.y : s.y * (0.2 + r() * 0.45), n = Math.max(8, Math.round(len / 0.1)), strands = anchored ? 2 + Math.floor(r() * 2) : 1;
    const ax = (r() - 0.5) * 0.14, az = (r() - 0.5) * 0.14, k1 = 0.6 + r() * 0.9, p1 = r() * 6, p0 = r() * 6;
    for (let q = 0; q < strands; q++) {
      const pts = [], rad = [], off = q * 2.1 + p0, tw = anchored ? 0.012 + r() * 0.012 : 0;
      for (let i = 0; i <= n; i++) {
        const t = i / n, y = s.y - len * t, sway = Math.sin(Math.PI * t * k1 + p1) * t;                 // a slow, smooth swing, wider lower down
        pts.push(V(s.x + ax * sway + Math.cos(off + t * 7) * tw, y, s.z + az * sway + Math.sin(off + t * 7) * tw));
        rad.push(anchored ? (0.007 + 0.012 * t) * (1 + 1.6 * Math.exp(-y / 0.12)) : 0.006 * (1 - 0.5 * t));
      }
      W.tube(pts, rad, anchored ? 6 : 4, off);
      const tip = pts[n];
      if (anchored) for (let j = 0; j < 3; j++) { const a = off + j * 2.1 + r(); limb(V(tip.x, 0.03, tip.z), V(Math.cos(a), 0, Math.sin(a)), 0.014, 0.25 + r() * 0.35, { floor: true, free: true, bare: true, wiggle: 0.3, end: 0.1 }); }
      else for (let j = 0; j < 3; j++) { const a = j * 2.1 + r(), l = 0.08 + r() * 0.14; W.tube([tip.clone(), V(tip.x + Math.cos(a) * 0.02, tip.y - l * 0.5, tip.z + Math.sin(a) * 0.02), V(tip.x + Math.cos(a) * 0.05, tip.y - l, tip.z + Math.sin(a) * 0.05)], [0.003, 0.002, 0.001], 3, a); }
    }
  }
  for (const pts of [limbs[0], limbs[1]]) { let landed = 0; for (let k = 5; k < pts.length - 2; k += 4 + Math.floor(r() * 5)) { const s = pts[k]; if (s.y < 2.3) continue; const down = landed < 2 && r() < 0.45; if (down) landed++; aerial(s, down); } }
  // ---- surface roots spreading over the floor: long along the walls, short out into the room
  for (let i = 0; i < 11; i++) {
    const a = -0.35 + i * 0.235 + (r() - 0.5) * 0.12, mid = Math.sin((a + 0.35) / 2.35 * Math.PI);       // 0 at the walls, 1 on the diagonal
    limb(base.clone().add(V(Math.cos(a) * 0.14, 0.16, Math.sin(a) * 0.14)), V(Math.cos(a), -0.3, Math.sin(a)), 0.075 + r() * 0.06, (3.9 - 2.6 * mid) * (0.7 + r() * 0.4), { floor: true, free: true, bare: true, wiggle: 0.38, depth: 2, branch: 0.16, end: 0.08 });
  }
  // ---- roots climbing the two walls of the corner, and three coming down the outside of the building into the alley
  for (let i = 0; i < 4; i++) limb(V(-4.9, 0.15 + r() * 0.3, -2.6 + i * 0.25), V(0, 0.55 + r() * 0.4, 1), 0.035 + r() * 0.03, 2.2 + r() * 2.4, { wallX: -5.0, free: true, bare: i > 1, wiggle: 0.3, depth: 1, branch: 0.15, up: 0.02, end: 0.1 });
  for (let i = 0; i < 4; i++) limb(V(-4.0 + i * 0.25, 0.15 + r() * 0.3, -3.4), V(1, 0.5 + r() * 0.4, 0), 0.035 + r() * 0.03, 2.0 + r() * 2.6, { wallZ: -3.5, free: true, bare: i > 1, wiggle: 0.3, depth: 1, branch: 0.15, up: 0.02, end: 0.1 });
  for (let i = 0; i < 3; i++) limb(V(-6.3 + i * 0.5 + r() * 0.2, 7.5, 3.93), V((r() - 0.5) * 0.3, -1, 0), 0.05 + r() * 0.04, 7.6, { wallZ: 3.9, free: true, bare: true, wiggle: 0.14, depth: 1, branch: 0.1, end: 0.35, target: V(-6.2 + i * 0.6, 0, 3.95), pull: 0.25 });
  return { wood: W.build(), leaves: L.build() };
}
