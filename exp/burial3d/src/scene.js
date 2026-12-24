// BURIAL · the room. The whole scene in code, shared by the light baker (Node) and the viewer (browser).
// Metres. x right, y up, the big window is at -z. Everything is a PATCH: a (u,v) -> position + normal function, so curved things bake like flat ones.
// The shell (12-23): ceiling, right wall and floor are one curve (radius r); the LEFT side is square: a flat wall at x = LEFT_X whose first
// SIDE metres are glass, meeting the front window in a bare glass corner; behind that it is concrete, rolling into the back wall like the rest.
import { PROXIES } from './furniture.js';
export const ROOM = { w: 12.5, h: 4.2, r: 1.9, d: 11, back: 1 };      // width, height, corner radius, depth, fillet into the back wall
export const WIN_Z = -ROOM.d / 2, GLASS_Z = WIN_Z + 0.045, FRAME = 0.075, LEFT_X = -ROOM.w / 2, SIDE = 0.6 * ROOM.d;
export const RUG = { x: 0, z: -0.2, w: 7.0, d: 5.6, y: 0.034 }, SLAB = 2.4;   // the big rug; the concrete's formwork panels
const nrm = v => { const l = Math.hypot(...v); return v.map(a => a / l); };
export const EYE = 1.9;                                                    // at midnight your eyes are used to the dark: bounced light reads this much brighter
// THE BEAMS. Hard light is worked out live (viewer); the baker adds what it bounces around the room.
//   FLOOD: the moon, through the leaves and both windows (leaf = how much of it they let past on average, for the baker; the viewer uses their real, moving shadows)
//   SLOTS: eight slits cut through the ceiling slab, cold light falling through them in blades
export const FLOOD = { d: nrm([0.52, -0.47, 0.72]), c: [1.62, 1.86, 2.02], leaf: 0.40 };
export const SLOTS = { d: nrm([-0.42, -1, 0.14]), c: [0.135, 0.168, 0.220], n: 8, pitch: 0.8, w: 0.10, z0: -2.9, z1: -0.9 };
const { w, h, r, d: D, back: F } = ROOM, HW = w / 2, CX = HW - r, HS = h - 2 * r, Q = Math.PI * r / 2;
// is (x, y) inside the front window's outline, inset by d? (square on the left, round on the right)
export function inside(x, y, d) {
  if (x < 0) return x > -HW + d && y > d && y < h - d;
  const qx = Math.max(x - CX, 0), qy = Math.max(Math.abs(y - h / 2) - HS / 2, 0); return qx * qx + qy * qy < (r - d) * (r - d);
}
export const inside2 = (z, y, d) => z > WIN_Z && z < WIN_Z + SIDE - d && y > d && y < h - d;      // ... the side window's
export const inFlood = (x, y, z) => { const [a, b, c] = FLOOD.d, tz = (z - WIN_Z) / c, tx = (x - LEFT_X) / a; return tz < tx ? inside(x - a * tz, y - b * tz, FRAME) : inside2(z - c * tx, y - b * tx, 0.05); };
export const inSlots = (x, y, z) => { const t = (ROOM.h - y) / -SLOTS.d[1], qx = x - SLOTS.d[0] * t, qz = z - SLOTS.d[2] * t, k = qx / SLOTS.pitch + SLOTS.n / 2; return qz > SLOTS.z0 && qz < SLOTS.z1 && k > 0 && k < SLOTS.n && Math.abs(k - Math.floor(k) - 0.5) * SLOTS.pitch < SLOTS.w / 2; };
export const TILE = 0.8;                                                   // the carpet texture covers this many metres
export const DENSITY = 22, ATLAS_W = 512;
export const PROBES = { n: [12, 5, 11], lo: [-5.95, 0.12, -5.2], hi: [5.6, 3.9, 5.1] };      // soft light in the air, for the furniture

export const MATS = {
  carpet: { id: 0, albedo: [0.40, 0.395, 0.39] },
  concrete: { id: 3, albedo: [0.33, 0.33, 0.33] },
  metal: { id: 1, albedo: [0.035, 0.036, 0.038] },
  things: { id: 2, albedo: [0.05, 0.05, 0.052] },                          // stand-ins for the furniture, baker only
};

// Light from outside, by direction: moonlit fog, paler overhead, dark at the ground.
// The viewer has the same function in GLSL (SKY in jungle.js): change both.
export function sky(dx, dy, dz, out) {
  const k = 0.62 + 0.80 * Math.max(dy, 0) - 0.36 * Math.min(Math.max(-dy, 0) * 2, 1);
  out[0] = 0.0215 * k; out[1] = 0.0278 * k; out[2] = 0.0322 * k;
}

// ---- the curve: ceiling (left to right), right wall, floor (right to left), walked by arc length, inset by d
const A1 = w - r;
export const LOOP = 2 * A1 + 2 * Q + HS;
function strip(s, d) {
  const arc = (cy, a) => { const c = Math.cos(a), n = Math.sin(a); return [CX + (r - d) * c, cy + (r - d) * n, -c, -n]; };
  if (s < A1) return [-HW + d + (A1 - d) * s / A1, h - d, 0, -1]; s -= A1;
  if (s < Q) return arc(h - r, Math.PI / 2 - s / r); s -= Q;
  if (s < HS) return [HW - d, h - r - s, -1, 0]; s -= HS;
  if (s < Q) return arc(r, -s / r); s -= Q;
  return [CX - (A1 - d) * Math.min(s / A1, 1), d, 0, 1];
}

export function buildScene() {
  const P = [];
  const add = (mat, nu, nv, wu, wv, f, uv) => P.push({ mat, nu, nv, wu, wv, f, uv: uv || ((u, v) => [u * wu, v * wv]) });
  const straight = D - F, total = straight + F * Math.PI / 2, J = CX + HS / 2 + Q - 3 * SLAB;      // J: where a floor joint falls, so the back wall's line up with it
  const roll = t => { const a = Math.max(t - straight, 0) / F; return [F * (1 - Math.cos(a)), Math.cos(a), Math.sin(a), WIN_Z + Math.min(t, straight) + F * Math.sin(a)]; };
  // the shell: ceiling, right wall and floor in one piece, rolling into the back wall
  add('concrete', 168, 90, LOOP, total, (u, v) => { const [d, c, s, z] = roll(v * total), p = strip(u * LOOP, d); return [p[0], p[1], z, p[2] * c, p[3] * c, -s]; }, (u, v) => { const s = u * LOOP, x = strip(s, roll(v * total)[0])[0], k = J + 3 * SLAB; return [s < A1 ? x - k : s > LOOP - A1 ? k - x : s - LOOP / 2, v * total]; });      // joints run straight in x, also up the bend
  // the left wall: flat, from the end of its glass to the same bend
  add('concrete', 24, 60, h, total - SIDE, (u, v) => { const [d, c, s, z] = roll(SIDE + v * (total - SIDE)); return [-HW + d, d + u * (h - 2 * d), z, c, 0, -s]; }, (u, v) => [(u - 0.5) * h + 40 * SLAB, SIDE + v * (total - SIDE)]);
  // the back wall: from the bend's last edge in to the middle, so there are no gaps
  const back = (n, wu, e) => P.push({ mat: 'concrete', nu: n, nv: 14, wu, wv: h / 2 - F, tan: [1, 0, 0], f: (u, v) => { const p = e(u), k = 1 - v * 0.9999; return [p[0] * k, h / 2 + (p[1] - h / 2) * k, D / 2, 0, 0, -1]; }, uv: (u, v) => { const p = e(u), k = 1 - v; return [p[0] * k - J, (p[1] - h / 2) * k + 20 * SLAB]; } });
  back(168, LOOP * 0.7, u => strip(u * LOOP, F)); back(24, 3, u => [-HW + F, F + u * (h - 2 * F)]);
  // the rug: flat, with its outer few centimetres rolling down to the floor
  const along = (t, n, size) => { const c = t * n, e = 0.035; return c < 1 ? c * e : c > n - 1 ? size - (n - c) * e : e + (c - 1) / (n - 2) * (size - 2 * e); };
  add('carpet', 60, 50, RUG.w, RUG.d, (u, v) => {
    const a = along(u, 60, RUG.w), b = along(v, 50, RUG.d), e = Math.min(a, b, RUG.w - a, RUG.d - b), k = Math.min(e / 0.035, 1), nx = a < 0.03 ? -1 : a > RUG.w - 0.03 ? 1 : 0, nz = b < 0.03 ? -1 : b > RUG.d - 0.03 ? 1 : 0, l = Math.hypot(nx * 0.8, 1, nz * 0.8);
    return [RUG.x - RUG.w / 2 + a, 0.002 + (RUG.y - 0.002) * k, RUG.z - RUG.d / 2 + b, nx * 0.8 / l, 1 / l, nz * 0.8 / l];
  }, (u, v) => [2 + along(u, 60, RUG.w), along(v, 50, RUG.d)]);
  // window frames: thin dark metal round the outside only. Where the two windows meet there is nothing but glass
  add('metal', 168, 1, LOOP, 0.1, (u, v) => { const p = strip(u * LOOP, FRAME); return [u === 0 || u === 1 ? -HW : p[0], p[1], WIN_Z + v * 0.1, p[2], p[3], 0]; });
  add('metal', 168, 1, LOOP, FRAME, (u, v) => { const p = strip(u * LOOP, v * FRAME); return [u === 0 || u === 1 ? -HW : p[0], p[1], WIN_Z + 0.1, 0, 0, 1]; });
  const quad = (o, a, b, n) => { const L = v => Math.hypot(...v); add('metal', 24, 1, L(a), L(b), (u, v) => [0, 1, 2].map(k => o[k] + a[k] * u + b[k] * v).concat(n)); }, e = 0.05, z0 = WIN_Z + 0.1, z1 = WIN_Z + SIDE;
  quad([-HW, e, z0], [0, 0, SIDE - 0.1], [0.08, 0, 0], [0, 1, 0]); quad([-HW + 0.08, 0, z0], [0, 0, SIDE - 0.1], [0, e, 0], [1, 0, 0]);                          // sill
  quad([-HW, h - e, z0], [0, 0, SIDE - 0.1], [0.08, 0, 0], [0, -1, 0]); quad([-HW + 0.08, h - e, z0], [0, 0, SIDE - 0.1], [0, e, 0], [1, 0, 0]);              // head
  quad([-HW, 0, z1 - e], [0, h, 0], [0.02, 0, 0], [0, 0, -1]); quad([-HW + 0.02, 0, z1 - e], [0, h, 0], [0, 0, e], [1, 0, 0]);                                 // the end, against the concrete
  // the furniture, as plain boxes, so it darkens the floor under it in the bake
  for (const b of PROXIES) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), W = (x, y, z) => [b.x + x * c + z * s, b.y + y, b.z - x * s + z * c], V = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    for (const [n, a, t] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) for (const g of [-1, 1]) P.push({ mat: 'things', occ: true, nu: 1, nv: 1, wu: 1, wv: 1, f: (u, v) => { const q = [0, 1, 2].map(k => (n[k] * g + a[k] * (u * 2 - 1) + t[k] * (v * 2 - 1)) * b.h[k]); return [...W(...q), ...V(...n.map(x => x * g))]; } }); }

  // lightmap layout: one rectangle per patch, shelf packed
  let x = 0, y = 0, row = 0;
  for (const p of P.filter(p => !p.occ).sort((a, b) => b.wv - a.wv)) {
    p.lw = Math.min(ATLAS_W - 4, Math.max(2, Math.round(p.wu * DENSITY))); p.lh = Math.max(2, Math.round(p.wv * DENSITY));
    if (x + p.lw + 4 > ATLAS_W) { x = 0; y += row; row = 0; }
    p.lx = x + 2; p.ly = y + 2; x += p.lw + 4; row = Math.max(row, p.lh + 4);
  }
  return { patches: P, atlasH: y + row };
}
