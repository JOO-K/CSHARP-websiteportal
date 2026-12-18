// A geodesic glass dome over the middle of the room, greenhouse style. The roof slab has a round opening
// (world.js DOME, stepped out of boxes so the light baker sees it); everything here is the part boxes cannot
// make: the ring that trims the opening, the dome's steel struts and hubs (one mesh), and its glass panes.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function buildDome({ THREE: T, props, propMat, glass, glassMat, at }) {
  const { x: cx, z: cz, r: R } = at, Y0 = 3.6, YR = 3.95, YC = 4.14;            // ceiling, roof top, top of the kerb the dome sits on
  const steel = propMat({ tint: [0.5, 0.5, 0.49], rough: 0.45 }), kerb = propMat({ tint: [0.5, 0.49, 0.47], rough: 0.85 });
  const add = (geo, mat, y) => { const m = new T.Mesh(geo, mat); m.position.set(cx, y, cz); props.add(m); return m; };
  // the opening: a steel liner inside it, a flange on the ceiling that hides the stepped concrete edge, a kerb on the roof
  // (no dark band: the inside of the opening is the same pale concrete as the ceiling)
  const lm = propMat({ tint: [0.62, 0.61, 0.59], rough: 0.9 }); lm.side = T.DoubleSide; add(new T.CylinderGeometry(R, R, YC - Y0, 96, 1, true), lm, (YC + Y0) / 2);
  const fl = new T.RingGeometry(R - 0.01, R + 0.14, 96); fl.rotateX(Math.PI / 2); add(fl, lm, Y0 - 0.004);                       // faces down
  const top = new T.RingGeometry(R - 0.05, R + 0.34, 72); top.rotateX(-Math.PI / 2); add(top, kerb, YC);
  add(new T.CylinderGeometry(R + 0.34, R + 0.34, YC - YR, 72, 1, true), kerb, (YC + YR) / 2);
  // the dome: the top half of a twice-divided icosahedron; whatever dips below the kerb is pulled onto it
  const ico = new T.IcosahedronGeometry(R, 2).toNonIndexed(), p = ico.attributes.position, tri = [], key = v => v.map(n => n.toFixed(3)).join(','), verts = new Map(), edges = new Map();
  const fix = (i) => { let v = [p.getX(i), p.getY(i), p.getZ(i)]; if (v[1] < 0.02) { const l = Math.hypot(v[0], v[2]) || 1; v = [v[0] / l * R, 0, v[2] / l * R]; } return v; };
  for (let f = 0; f < p.count; f += 3) {
    const cyv = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3; if (cyv < 0.06 * R) continue;
    const t = [fix(f), fix(f + 1), fix(f + 2)]; tri.push(t);
    t.forEach(v => verts.set(key(v), v));
    for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], ka = key(a), kb = key(b); if (ka === kb) continue; edges.set(ka < kb ? ka + '|' + kb : kb + '|' + ka, [a, b]); }
  }
  const parts = [], up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), m4 = new T.Matrix4();
  for (const [a, b] of edges.values()) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), len = d.length(); if (len < 0.02) continue;
    const g = new T.CylinderGeometry(0.013, 0.013, len, 6, 1, true); q.setFromUnitVectors(up, d.normalize()); g.applyMatrix4(m4.compose(A.add(B).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1))); parts.push(g);
  }
  for (const v of verts.values()) { const g = new T.SphereGeometry(0.028, 8, 6); g.translate(v[0], v[1], v[2]); parts.push(g); }
  const ring = new T.TorusGeometry(R, 0.02, 6, 96); ring.rotateX(Math.PI / 2); parts.push(ring);
  const frame = add(mergeGeometries(parts.map(g => (g.index ? g.toNonIndexed() : g))), steel, YC); frame.frustumCulled = false;
  // the panes
  const gp = new Float32Array(tri.length * 9); tri.forEach((t, i) => t.forEach((v, k) => gp.set(v, i * 9 + k * 3)));
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(gp, 3)); gg.computeVertexNormals();
  const panes = new T.Mesh(gg, glassMat); panes.position.set(cx, YC, cz); panes.frustumCulled = false; glass.add(panes);
  return { panes: tri.length, struts: edges.size, top: YC + R };
}
