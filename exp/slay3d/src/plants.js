// Procedural plants: every leaf and stem is built in code.
// A leaf is a small curved, folded sheet with a real outline; a stem is a thin tube.
// Each plant is merged into one mesh, so it costs a single draw call.
import * as THREE from 'three';

export function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

const SHAPES = {
  oval: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.8),
  lance: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.55)), 1.3),
  heart: t => Math.pow(t, 0.3) * Math.pow(1 - t, 0.8) * 1.75,
  sword: t => (1 - Math.pow(t, 4)) * (0.6 + 0.4 * Math.min(1, t * 4)),
};
const UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();

// A frame whose z axis runs along the leaf and whose y axis is the leaf's upper side.
export function frame(pos, dir, up = UP) {
  const z = dir.clone().normalize(); let x = new THREE.Vector3().crossVectors(up, z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(pos);
}

export class Plant {
  constructor() { this.pos = []; this.uv = []; this.col = []; this.idx = []; }
  // kind: 0 leaf, 1 banded sword leaf. droop bends it down along its length, fold makes the V along the midrib.
  leaf(m, len, wid, { shape = 'oval', droop = 0.5, fold = 0.15, twist = 0, segL = 6, segW = 2, col = [1, 1, 1], kind = 0 } = {}) {
    const base = this.pos.length / 3, prof = SHAPES[shape]; let y = 0, z = 0;
    for (let i = 0; i <= segL; i++) {
      const t = i / segL, ang = droop * t;
      if (i) { z += Math.cos(ang) * len / segL; y -= Math.sin(ang) * len / segL; }
      const hw = prof(t) * wid / 2, tw = twist * t, c = Math.cos(tw), s = Math.sin(tw);
      for (let j = 0; j <= segW; j++) {
        const u = j / segW * 2 - 1, x = u * hw, lift = fold * Math.abs(x);
        v.set(x * c - lift * s, y + x * s + lift * c, z).applyMatrix4(m);
        this.pos.push(v.x, v.y, v.z); this.uv.push(u * 0.5 + 0.5, t); this.col.push(col[0], col[1], col[2], kind);
      }
    }
    for (let i = 0; i < segL; i++) for (let j = 0; j < segW; j++) {
      const a = base + i * (segW + 1) + j, b = a + 1, c = a + segW + 1, d = c + 1;
      this.idx.push(a, c, b, b, c, d);
    }
  }
  // A tube through the points, tapering from r0 to r1. kind 2 = stem.
  tube(pts, r0, r1, col = [1.4, 1.0, 0.6], sides = 5) {
    const base = this.pos.length / 3, n = pts.length, t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
      a.crossVectors(t, Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize(); b.crossVectors(t, a);
      const r = r0 + (r1 - r0) * i / (n - 1);
      for (let k = 0; k < sides; k++) {
        const ang = k / sides * Math.PI * 2;
        v.copy(pts[i]).addScaledVector(a, Math.cos(ang) * r).addScaledVector(b, Math.sin(ang) * r);
        this.pos.push(v.x, v.y, v.z); this.uv.push(-1, i / (n - 1)); this.col.push(col[0], col[1], col[2], 2);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) {
      const p = base + i * sides + k, q = base + i * sides + (k + 1) % sides;
      this.idx.push(p, q, p + sides, q, q + sides, p + sides);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.col, 4));
    g.setIndex(this.idx); g.computeVertexNormals(); return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const shade = (r, lo = 0.75, hi = 1.2) => { const k = lo + r() * (hi - lo); return [k * (0.9 + r() * 0.2), k, k * (0.8 + r() * 0.3)]; };

// Philodendron: long stalks arching out of the pot, one big heart leaf on each.
export function bigLeaf(seed, { stems = 11, h = 1.0, leaf = 0.3 } = {}) {
  const r = rng(seed), P = new Plant();
  for (let i = 0; i < stems; i++) {
    const a = i * 2.39996 + r() * 0.5, lean = 0.25 + r() * 0.85, L = h * (0.55 + r() * 0.5), pts = [];
    for (let k = 0; k <= 7; k++) { const t = k / 7, rad = Math.sin(lean * t) * L * t; pts.push(V(Math.cos(a) * rad, L * Math.cos(lean * 0.55 * t) * t, Math.sin(a) * rad)); }
    P.tube(pts, 0.008, 0.004, [1.3, 1.1, 0.7]);
    const tip = pts[7], out = V(Math.cos(a), -0.25 - r() * 0.5, Math.sin(a)), s = leaf * (0.7 + r() * 0.5);
    P.leaf(frame(tip, out), s, s * (0.78 + r() * 0.15), { shape: 'heart', droop: 0.5 + r() * 0.5, fold: 0.12, twist: (r() - 0.5) * 0.5, segL: 8, segW: 4, col: shade(r) });
  }
  return P.build();
}

// Rubber plant: a few woody trunks with glossy oval leaves spiralling up them.
export function rubber(seed, { h = 1.6, trunks = 3 } = {}) {
  const r = rng(seed), P = new Plant();
  for (let i = 0; i < trunks; i++) {
    const a = i * 2.1 + r(), lean = 0.06 + r() * 0.16, H = h * (0.7 + r() * 0.3), pts = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(V(Math.cos(a) * (0.03 + lean * H * t * t), H * t, Math.sin(a) * (0.03 + lean * H * t * t))); }
    P.tube(pts, 0.014, 0.006, [1.6, 1.0, 0.55]);
    const n = Math.floor(H / 0.085);
    for (let k = 2; k < n; k++) {
      const t = k / n, p = pts[Math.min(8, Math.floor(t * 8))].clone().lerp(pts[Math.min(8, Math.floor(t * 8) + 1)], t * 8 % 1), la = k * 2.39996 + r() * 0.4;
      const len = (0.17 + r() * 0.1) * (0.65 + 0.35 * Math.sin(Math.PI * t)), young = t > 0.9;
      P.leaf(frame(p, V(Math.cos(la), 0.25 + r() * 0.6 + (young ? 1.2 : 0), Math.sin(la))), len, len * 0.52, { shape: 'oval', droop: 0.35 + r() * 0.5, fold: 0.1, segL: 7, segW: 2, col: young ? [1.5, 1.7, 1.0] : shade(r) });
    }
  }
  return P.build();
}

// Snake plant: stiff upright blades, banded, with a yellow edge.
export function snake(seed, { n = 12, h = 0.8 } = {}) {
  const r = rng(seed), P = new Plant();
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, lean = 0.04 + r() * 0.28, rad = r() * 0.07, len = h * (0.45 + r() * 0.55);
    const dir = V(Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean)), side = V(Math.cos(a + 1.3 + r()), 0, Math.sin(a + 1.3 + r()));
    P.leaf(frame(V(Math.cos(a) * rad, 0, Math.sin(a) * rad), dir, side), len, 0.06 + r() * 0.035, { shape: 'sword', droop: 0.08 + r() * 0.15, fold: 0.3, twist: (r() - 0.5) * 1.4, segL: 10, segW: 2, col: [r(), 0.9 + r() * 0.3, 1], kind: 1 });
  }
  return P.build();
}

// Fern: arching fronds, each lined with pairs of small leaflets.
export function fern(seed, { fronds = 15, len = 0.55 } = {}) {
  const r = rng(seed), P = new Plant();
  for (let i = 0; i < fronds; i++) {
    const a = i * 2.39996 + r() * 0.6, L = len * (0.6 + r() * 0.5), rise = 0.35 + r() * 0.5, pts = [], N = 12;
    for (let k = 0; k <= N; k++) { const t = k / N; pts.push(V(Math.cos(a) * L * 0.9 * t, L * (rise * Math.sin(Math.PI * t * 0.6) - 0.35 * t * t), Math.sin(a) * L * 0.9 * t)); }
    P.tube(pts, 0.004, 0.0015, [1.2, 1.1, 0.6], 4);
    const c = shade(r, 0.8, 1.25);
    for (let k = 2; k < N; k++) {
      const t = k / N, along = pts[k + 1].clone().sub(pts[k - 1]).normalize(), sideV = V(-Math.sin(a), 0, Math.cos(a)), l = L * 0.2 * Math.pow(Math.sin(Math.PI * t), 0.7) + 0.012;
      for (const sg of [-1, 1]) P.leaf(frame(pts[k], sideV.clone().multiplyScalar(sg).addScaledVector(along, 0.45).add(V(0, -0.15, 0))), l, l * 0.3, { shape: 'lance', droop: 0.5, fold: 0.1, segL: 3, segW: 2, col: c });
    }
  }
  return P.build();
}

// Trailing vine (pothos): strands spill over an edge and hang, heart leaves alternating down them.
export function trailing(seed, { vines = 6, len = 1.2, spread = 0.2, leaf = 0.085, out = null } = {}) {
  const r = rng(seed), P = new Plant();
  for (let i = 0; i < vines; i++) {
    const a = out ? Math.atan2(out[1], out[0]) + (r() - 0.5) * 1.6 : r() * 6.283, L = len * (0.45 + r() * 0.6), step = 0.04, pts = [];
    const p = V((r() - 0.5) * spread, 0, (r() - 0.5) * spread), d = V(Math.cos(a), 0.3, Math.sin(a));
    for (let k = 0; k * step < L; k++) {
      pts.push(p.clone()); d.add(V((r() - 0.5) * 0.25, -0.2, (r() - 0.5) * 0.25)).normalize(); p.addScaledVector(d, step);
    }
    if (pts.length < 3) continue;
    P.tube(pts, 0.0035, 0.0018, [1.2, 1.15, 0.6], 4);
    for (let k = 1; k < pts.length - 1; k += 2) {
      const sideA = r() * 6.283, s = leaf * (0.65 + r() * 0.6) * (1 - 0.35 * k / pts.length);
      P.leaf(frame(pts[k], V(Math.cos(sideA) * 0.8, -0.55 - r() * 0.4, Math.sin(sideA) * 0.8)), s, s * 0.85, { shape: 'heart', droop: 0.3 + r() * 0.5, fold: 0.14, segL: 4, segW: 2, col: r() < 0.12 ? [1.7, 1.6, 0.7] : shade(r) });
    }
  }
  return P.build();
}

// Ivy climbing a wall. Local space: x along the wall, y up, z out of the wall.
export function ivy(seed, { w = 4, h = 3, starts = 6, steps = 90, fromTop = false, leaf = 0.075 } = {}) {
  const r = rng(seed), P = new Plant(), todo = [];
  for (let i = 0; i < starts; i++) todo.push({ x: r() * w, y: fromTop ? h : 0, a: (fromTop ? Math.PI : 0) + (r() - 0.5) * 0.8, n: steps * (0.5 + r() * 0.5), gen: 0 });
  while (todo.length) {
    const b = todo.pop(), pts = [], home = fromTop ? Math.PI : 0;
    for (let k = 0; k < b.n; k++) {
      if (b.x < 0 || b.x > w || b.y < 0 || b.y > h) break;
      pts.push(V(b.x, b.y, 0.006));
      b.a += (r() - 0.5) * 0.7 + (home - b.a) * 0.06; b.x += Math.sin(b.a) * 0.05; b.y += Math.cos(b.a) * 0.05;
      if (b.gen < 3 && r() < 0.045) todo.push({ x: b.x, y: b.y, a: b.a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7), n: (b.n - k) * 0.7, gen: b.gen + 1 });
      if (r() < 0.8) {
        const la = Math.PI + (r() - 0.5) * 2.4, s = leaf * (0.6 + r() * 0.7), lift = 0.012 + r() * 0.03;
        const c = r() < 0.07 ? [1.9, 0.9, 0.4] : r() < 0.15 ? [1.5, 1.5, 0.8] : shade(r, 0.65, 1.2);
        P.leaf(frame(V(b.x + (r() - 0.5) * 0.05, b.y + (r() - 0.5) * 0.05, lift), V(Math.sin(la), Math.cos(la), 0.15 + r() * 0.35), V((r() - 0.5) * 0.7, (r() - 0.5) * 0.7, 1)), s, s * 0.95, { shape: 'heart', droop: 0.2 + r() * 0.5, fold: 0.12, segL: 3, segW: 2, col: c });
      }
    }
    if (pts.length > 2) P.tube(pts, 0.004 - b.gen * 0.0008, 0.0015, [1.5, 1.0, 0.6], 3);
  }
  return P.build();
}

// Weeds and grass pushing up along the base of a wall.
export function tuft(seed, { n = 10, h = 0.3 } = {}) {
  const r = rng(seed), P = new Plant();
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, lean = 0.1 + r() * 0.6, len = h * (0.4 + r() * 0.6);
    P.leaf(frame(V((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06), V(Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean)), V(Math.cos(a + 1.57), 0, Math.sin(a + 1.57))), len, 0.012 + r() * 0.012, { shape: 'lance', droop: 0.6 + r() * 0.9, fold: 0.35, segL: 5, segW: 2, col: r() < 0.2 ? [1.6, 1.4, 0.6] : shade(r) });
  }
  return P.build();
}

// Bamboo: tall canes with narrow leaves in the upper half.
export function bamboo(seed, { n = 8, h = 2.6, spread = 0.5 } = {}) {
  const r = rng(seed), P = new Plant();
  for (let i = 0; i < n; i++) {
    const bx = (r() - 0.5) * spread * 2, bz = (r() - 0.5) * 0.25, a = r() * 6.283, lean = 0.03 + r() * 0.1, H = h * (0.6 + r() * 0.4), pts = [];
    for (let k = 0; k <= 9; k++) { const t = k / 9; pts.push(V(bx + Math.cos(a) * lean * H * t * t, H * t, bz + Math.sin(a) * lean * H * t * t)); }
    P.tube(pts, 0.012, 0.004, [1.5, 1.5, 0.6]);
    for (let k = 3; k <= 9; k++) for (let j = 0; j < 4; j++) {
      const la = r() * 6.283, len = 0.13 + r() * 0.1;
      P.leaf(frame(pts[k].clone().add(V(0, (r() - 0.5) * 0.12, 0)), V(Math.cos(la), -0.1 - r() * 0.5, Math.sin(la))), len, 0.02 + r() * 0.008, { shape: 'lance', droop: 0.3 + r() * 0.4, fold: 0.2, segL: 4, segW: 2, col: shade(r, 0.8, 1.3) });
    }
  }
  return P.build();
}
