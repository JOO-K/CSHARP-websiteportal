// BURIAL · the room. The whole scene in code, shared by the light baker (Node) and the viewer (browser).
// Metres. x right, y up, the window is at -z. Everything is a PATCH: a (u,v) -> position + normal function,
// so curved things bake exactly like flat ones (unlike slay3d's box-only baker).
export const ROOM = { w: 12.5, h: 4.2, r: 1.9, d: 11, back: 1 };      // width, height, corner radius, depth, fillet into the back wall
export const WIN_Z = -ROOM.d / 2, GLASS_Z = WIN_Z + 0.045, FRAME = 0.075;
export const RUG = { x: 0, z: -0.2, w: 7.0, d: 5.6, y: 0.034 }, SLAB = 2.4;   // the big rug; the concrete's formwork panels
// THE BEAMS. Hard light is worked out exactly (viewer and baker alike); the baker adds what it bounces around the room.
//   FLOOD: the floodlight on the tower to the left, throwing the window's shape across the room
//   SLOTS: eight slits cut through the ceiling slab, cold light from the roof falling through them in blades
const nrm = v => { const l = Math.hypot(...v); return v.map(a => a / l); };
export const EYE = 1.7;                                                    // at midnight your eyes are used to the dark: bounced light reads this much brighter
export const FLOOD = { d: nrm([45, -20, 90]), c: [0.120, 0.150, 0.200] };
export const SLOTS = { d: nrm([-0.42, -1, 0.14]), c: [0.135, 0.168, 0.220], n: 8, pitch: 0.8, w: 0.10, z0: -2.9, z1: -0.9 };
// is the point lit by the flood / the slots? (nothing stands in the room yet)
export const inFlood = (x, y, z) => { const t = (z - WIN_Z) / FLOOD.d[2]; return inside(x - FLOOD.d[0] * t, y - FLOOD.d[1] * t, FRAME); };
export const inSlots = (x, y, z) => { const t = (ROOM.h - y) / -SLOTS.d[1], qx = x - SLOTS.d[0] * t, qz = z - SLOTS.d[2] * t, k = qx / SLOTS.pitch + SLOTS.n / 2; return qz > SLOTS.z0 && qz < SLOTS.z1 && k > 0 && k < SLOTS.n && Math.abs(k - Math.floor(k) - 0.5) * SLOTS.pitch < SLOTS.w / 2; };
export const TILE = 0.8;                                                   // the carpet texture covers this many metres
export const DENSITY = 22, ATLAS_W = 512;

export const MATS = {
  carpet: { id: 0, albedo: [0.40, 0.395, 0.39] },
  concrete: { id: 3, albedo: [0.33, 0.33, 0.33] },
  metal: { id: 1, albedo: [0.035, 0.036, 0.038] },
};

// Light from outside, by direction: midnight fog, near black overhead, the city's light coming up from the streets.
// The viewer has the same function in GLSL (SKY in main.js): change both.
export function sky(dx, dy, dz, out) {
  const up = Math.max(dy, 0), dn = Math.max(-dy, 0), a = 0.52 + 0.95 * up * up / (up + 0.12) - 0.30 * Math.min(dn * dn / (dn + 0.12) * 2.6, 1), g = Math.min(dn * dn / (dn + 0.12) * 2.1, 1);
  out[0] = 0.0085 * a + 0.034 * g; out[1] = 0.0115 * a + 0.036 * g; out[2] = 0.0170 * a + 0.044 * g;
}

// ---- the loop: a rounded rectangle walked by arc length (seam at the middle of the ceiling), inset by d
const { w, h, r, d: D, back: F } = ROOM, HW = w / 2, CX = HW - r, HS = h - 2 * r, Q = Math.PI * r / 2;
export const LOOP = 4 * CX + 4 * Q + 2 * HS;
function loop(s, d) {
  const arc = (cx, cy, a) => { const c = Math.cos(a), n = Math.sin(a); return [cx + (r - d) * c, cy + (r - d) * n, -c, -n]; };
  if (s < CX) return [s, h - d, 0, -1]; s -= CX;
  if (s < Q) return arc(CX, h - r, Math.PI / 2 - s / r); s -= Q;
  if (s < HS) return [HW - d, h - r - s, -1, 0]; s -= HS;
  if (s < Q) return arc(CX, r, -s / r); s -= Q;
  if (s < 2 * CX) return [CX - s, d, 0, 1]; s -= 2 * CX;
  if (s < Q) return arc(-CX, r, -Math.PI / 2 - s / r); s -= Q;
  if (s < HS) return [-HW + d, r + s, 1, 0]; s -= HS;
  if (s < Q) return arc(-CX, h - r, -Math.PI - s / r); s -= Q;
  return [-CX + Math.min(s, CX), h - d, 0, -1];
}
// is (x, y) inside the loop, inset by d?
export function inside(x, y, d) {
  const qx = Math.max(Math.abs(x) - CX, 0), qy = Math.max(Math.abs(y - h / 2) - HS / 2, 0);
  return qx * qx + qy * qy < (r - d) * (r - d);
}

export const AROUND = Math.round(LOOP / SLAB / 2) * 2 * SLAB;            // whole (an even number, so floor, ceiling and back wall joints meet) concrete panels once round the loop
export function buildScene() {
  const P = [];
  const add = (mat, nu, nv, wu, wv, f, uv) => P.push({ mat, nu, nv, wu, wv, f, uv: uv || ((u, v) => [u * wu, v * wv]) });
  const straight = D - F, total = straight + F * Math.PI / 2, su = AROUND / LOOP;      // whole panels round the loop: no seam
  // the shell: floor, walls and ceiling in one piece, rolling into the back wall
  add('concrete', 168, 90, LOOP, total, (u, v) => {
    const t = v * total, a = Math.max(t - straight, 0) / F, p = loop(u * LOOP, F * (1 - Math.cos(a))), c = Math.cos(a), s = Math.sin(a);
    return [p[0], p[1], WIN_Z + Math.min(t, straight) + F * s, p[2] * c, p[3] * c, -s];
  }, (u, v) => [u * LOOP * su, v * total]);
  // the back wall
  // (rings shrinking to the middle, so its edge is exactly the shell's last edge: no gaps)
  P.push({ mat: 'concrete', nu: 168, nv: 14, wu: LOOP * 0.7, wv: h / 2 - F, tan: [1, 0, 0], f: (u, v) => { const p = loop(u * LOOP, F), k = 1 - v * 0.9999; return [p[0] * k, h / 2 + (p[1] - h / 2) * k, D / 2, 0, 0, -1]; }, uv: (u, v) => { const p = loop(u * LOOP, F), k = 1 - v; return [p[0] * k * su, (p[1] - h / 2) * k]; } });
  // the rug: flat, with its outer few centimetres rolling down to the floor
  const along = (t, n, size) => { const c = t * n, e = 0.035; return c < 1 ? c * e : c > n - 1 ? size - (n - c) * e : e + (c - 1) / (n - 2) * (size - 2 * e); };
  add('carpet', 60, 50, RUG.w, RUG.d, (u, v) => {
    const a = along(u, 60, RUG.w), b = along(v, 50, RUG.d), e = Math.min(a, b, RUG.w - a, RUG.d - b), k = Math.min(e / 0.035, 1), nx = a < 0.03 ? -1 : a > RUG.w - 0.03 ? 1 : 0, nz = b < 0.03 ? -1 : b > RUG.d - 0.03 ? 1 : 0, l = Math.hypot(nx * 0.8, 1, nz * 0.8);
    return [RUG.x - RUG.w / 2 + a, 0.002 + (RUG.y - 0.002) * k, RUG.z - RUG.d / 2 + b, nx * 0.8 / l, 1 / l, nz * 0.8 / l];
  }, (u, v) => [2 + along(u, 60, RUG.w), along(v, 50, RUG.d)]);
  // window frame: one thin dark ring, no bars: the glass is a single sheet
  add('metal', 168, 1, LOOP, 0.1, (u, v) => { const p = loop(u * LOOP, FRAME); return [p[0], p[1], WIN_Z + v * 0.1, p[2], p[3], 0]; });
  add('metal', 168, 1, LOOP, FRAME, (u, v) => { const p = loop(u * LOOP, v * FRAME); return [p[0], p[1], WIN_Z + 0.1, 0, 0, 1]; });

  // lightmap layout: one rectangle per patch, shelf packed
  let x = 0, y = 0, row = 0;
  for (const p of [...P].sort((a, b) => b.wv - a.wv)) {
    if (MATS[p.mat].emissive) continue;
    p.lw = Math.min(ATLAS_W - 4, Math.max(2, Math.round(p.wu * DENSITY))); p.lh = Math.max(2, Math.round(p.wv * DENSITY));
    if (x + p.lw + 4 > ATLAS_W) { x = 0; y += row; row = 0; }
    p.lx = x + 2; p.ly = y + 2; x += p.lw + 4; row = Math.max(row, p.lh + 4);
  }
  return { patches: P, atlasH: y + row };
}
