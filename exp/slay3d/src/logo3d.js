// Turns a flat logo image into a solid: the outline is traced from the picture's
// transparency (marching squares) and pulled straight up, like a cookie cutter.
// Used for the coffee-table legs. Nothing is modelled by hand.
import * as THREE from 'three';

export async function logoExtrusion(url, size = 1.0, height = 0.355, res = 168) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const c = document.createElement('canvas'); c.width = c.height = res;
  const g = c.getContext('2d', { willReadFrequently: true }), s = Math.min((res - 6) / img.width, (res - 6) / img.height);
  g.drawImage(img, (res - img.width * s) / 2, (res - img.height * s) / 2, img.width * s, img.height * s);
  const px = g.getImageData(0, 0, res, res).data, A = (x, y) => x < 0 || y < 0 || x >= res || y >= res ? 0 : px[(y * res + x) * 4 + 3] / 255;
  const pos = [], nor = [], T = 0.5;
  // image (u right, v down) -> table top, turned so the logo reads the right way up from the sofa
  const X = u => (0.5 - u / res) * size, Z = v => (0.5 - v / res) * size;
  const grad = (u, v) => {                                   // points away from the solid: the wall's outward direction
    const x = Math.round(u), y = Math.round(v), gx = A(x + 1, y) - A(x - 1, y), gy = A(x, y + 1) - A(x, y - 1), l = Math.hypot(gx, gy) || 1;
    return [gx / l, gy / l];                                 // in image space this points inwards; both axes flip on the way to the table, twice a minus
  };
  const corner = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let j = -1; j < res; j++) for (let i = -1; i < res; i++) {
    const v = corner.map(([dx, dy]) => A(i + dx, j + dy)), poly = [], cross = [];
    for (let k = 0; k < 4; k++) {
      const a = v[k], b = v[(k + 1) % 4], [ax, ay] = corner[k], [bx, by] = corner[(k + 1) % 4];
      if (a >= T) poly.push([i + ax, j + ay]);
      if ((a >= T) !== (b >= T)) { const t = (T - a) / (b - a), p = [i + ax + (bx - ax) * t, j + ay + (by - ay) * t]; poly.push(p); cross.push(p); }
    }
    for (let k = 1; k + 1 < poly.length; k++) for (const p of [poly[0], poly[k + 1], poly[k]]) { pos.push(X(p[0]), height, Z(p[1])); nor.push(0, 1, 0); }   // top face
    for (let k = 0; k + 1 < cross.length; k += 2) {                                                                                                          // side wall
      const p = cross[k], q = cross[k + 1], np = grad(p[0], p[1]), nq = grad(q[0], q[1]);
      const quad = [[p, 0, np], [q, 0, nq], [q, height, nq], [p, 0, np], [q, height, nq], [p, height, np]];
      for (const [pt, y, n] of quad) { pos.push(X(pt[0]), y, Z(pt[1])); nor.push(n[0], 0, n[1]); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return geo;
}
