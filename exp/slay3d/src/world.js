// The whole scene, in code: a brutalist living room. Shared by the baker (Node)
// and the viewer (browser), so both agree on geometry and on the lightmap layout.

export const ATLAS = 2048;      // lightmap is ATLAS x ATLAS
export const DENSITY = 44;      // lightmap texels per metre
export const PAD = 2;           // empty texels around each chart

const norm = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };

// Low afternoon sun, coming in diagonally through the window wall (+z).
export const SUN = { dir: norm([0.62, 0.42, 0.66]), irradiance: [21.0, 16.8, 12.2], radius: 0.022 };   // 12-18: strong morning rays (was 11.5, 8.6, 5.9: a softer late afternoon)

// Sky radiance. The viewer has the same function in GLSL (GLSL_COMMON in main.js).
export function sky(dx, dy, dz, out) {
  const t = Math.max(dy, 0), h = Math.pow(1 - t, 3);
  let r = 0.33 + (1.25 - 0.33) * h, g = 0.58 + (1.05 - 0.58) * h, b = 1.08 + (0.82 - 1.08) * h;
  if (dy < 0) { const k = Math.min(-dy / 0.15, 1); r += (0.25 - r) * k; g += (0.23 - g) * k; b += (0.19 - b) * k; }
  const s = Math.max(dx * SUN.dir[0] + dy * SUN.dir[1] + dz * SUN.dir[2], 0), glow = Math.pow(s, 8);
  out[0] = r + 0.9 * glow; out[1] = g + 0.6 * glow; out[2] = b + 0.3 * glow;
}

// Texture layers (tex/N_albedo.webp + tex/N_nr.webp) and their average linear colour.
export const TEXTURES = [
  { name: 'concrete wall',  avg: [0.208, 0.198, 0.177] },
  { name: 'concrete floor', avg: [0.092, 0.094, 0.087] },
  { name: 'parquet',        avg: [0.291, 0.162, 0.074] },
  { name: 'walnut',         avg: [0.397, 0.250, 0.165] },
  { name: 'linen',          avg: [0.262, 0.188, 0.100] },
  { name: 'leather',        avg: [0.082, 0.026, 0.005] },
  { name: 'carpet',         avg: [0.036, 0.028, 0.018] },
  { name: 'brick',          avg: [0.145, 0.087, 0.068] },
  { name: 'bark',           avg: [0.10, 0.075, 0.055] },
];

// tex: texture layer (-1 = none); scale: metres per repeat; gray: desaturate 0..1; tint: multiply;
// rough: multiplier on the texture's roughness (or the roughness itself when tex is -1);
// bevel: rounded-edge radius in metres; style: 1 board-formed concrete, 2 curtain pleats, 3 book.
// kind: which wear the shader paints: 1 concrete, 2 wood, 3 fabric, 4 leather, 5 metal, 6 paper, 7 rug, 8 wood floor, 9 book.
export const MATERIALS = {
  concrete:  { kind: 1, tex: 0, scale: 2.4, gray: 0.35, tint: [2.15, 2.12, 2.08], rough: 1.0, bevel: 0.012, style: 1 },
  beam:      { kind: 1, tex: 0, scale: 2.4, gray: 0.35, tint: [1.95, 1.93, 1.9], rough: 1.0, bevel: 0.015, style: 1 },
  polished:  { kind: 1, tex: 1, scale: 2.2, gray: 0.30, tint: [3.3, 3.25, 3.15], rough: 0.7, bevel: 0.008 },
  parquet:   { kind: 8, tex: 2, scale: 1.7, gray: 0.15, tint: [1.0, 0.98, 0.95], rough: 0.9, bevel: 0 },
  walnut:    { kind: 2, tex: 3, scale: 1.1, gray: 0.0, tint: [0.55, 0.50, 0.46], rough: 0.75, bevel: 0.004 },
  oak:       { kind: 2, tex: 3, scale: 1.1, gray: 0.2, tint: [1.25, 1.2, 1.1], rough: 0.85, bevel: 0.004 },
  linen:     { kind: 3, tex: 4, scale: 0.55, gray: 0.8, tint: [2.7, 2.62, 2.45], rough: 1.0, bevel: 0.035 },
  curtain:   { kind: 3, tex: 4, scale: 0.6, gray: 0.7, tint: [3.0, 2.95, 2.8], rough: 1.0, bevel: 0.0, style: 2 },
  leather:   { kind: 4, tex: 5, scale: 0.8, gray: 0.45, tint: [2.0, 1.55, 1.3], rough: 0.85, bevel: 0.03 },
  rug:       { kind: 7, tex: 6, scale: 0.9, gray: 0.0, tint: [1, 1, 1], rough: 1.0, bevel: 0.004 },
  steel:     { kind: 5, tex: -1, tint: [0.045, 0.045, 0.05], rough: 0.38, bevel: 0.003 },
  paper:     { kind: 6, tex: -1, tint: [0.8, 0.78, 0.72], rough: 0.55, bevel: 0.002 },
  book:      { kind: 9, tex: -1, tint: [0.5, 0.5, 0.5], rough: 0.6, bevel: 0.003, style: 3 },
  fabricDark:{ kind: 3, tex: 4, scale: 0.4, gray: 1.0, tint: [0.22, 0.22, 0.23], rough: 1.0, bevel: 0.006 },
  white:     { tex: -1, tint: [0.78, 0.77, 0.74], rough: 0.5, bevel: 0.002 },
  ground:    { tex: -1, tint: [0.20, 0.23, 0.12], rough: 1.0, bevel: 0 },
  tower:     { kind: 1, tex: 0, scale: 14, gray: 0.6, tint: [1.5, 1.55, 1.7], rough: 1.0, bevel: 0 },
  brick:     { kind: 1, tex: 7, scale: 1.15, gray: 0.1, tint: [1.5, 1.4, 1.35], rough: 1.0, bevel: 0 },
  asphalt:   { kind: 10, tex: 1, scale: 3.0, gray: 0.6, tint: [1.15, 1.15, 1.2], rough: 1.0, bevel: 0 },
  dumpster:  { kind: 5, tex: -1, tint: [0.05, 0.16, 0.11], rough: 0.5, bevel: 0.012 },
  metalGrey: { kind: 5, tex: -1, tint: [0.32, 0.33, 0.33], rough: 0.5, bevel: 0.008 },
  glassDark: { tex: -1, tint: [0.012, 0.014, 0.016], rough: 0.09, bevel: 0 },
  cardboard: { kind: 6, tex: -1, tint: [0.42, 0.29, 0.16], rough: 0.9, bevel: 0.004 },
  chrome:    { kind: 11, tex: -1, tint: [0.62, 0.62, 0.64], rough: 0.14, bevel: 0.006 },
  lacquer:   { tex: -1, tint: [0.016, 0.014, 0.016], rough: 0.10, bevel: 0.008 },
  rubble:    { kind: 1, tex: 0, scale: 1.2, gray: 0.35, tint: [1.8, 1.78, 1.74], rough: 1.0, bevel: 0.01 },
  barkProxy: { tex: -1, tint: [0.09, 0.07, 0.05], rough: 1, bevel: 0 },
  neonPink:  { tex: -1, tint: [0, 0, 0], rough: 1, bevel: 0, emissive: [11, 1.0, 4.2] },
  neonRed:   { tex: -1, tint: [0, 0, 0], rough: 1, bevel: 0, emissive: [10, 0.9, 0.7] },
  lamp:      { tex: -1, tint: [0, 0, 0], rough: 1, bevel: 0, emissive: [22, 14, 6.5] },
  sconce:    { tex: -1, tint: [0, 0, 0], rough: 1, bevel: 0, emissive: [9, 5.6, 2.6] },
  // alley dressing
  winFrame:  { kind: 5, tex: -1, tint: [0.06, 0.07, 0.06], rough: 0.6, bevel: 0.004 },
  iron:      { kind: 5, tex: -1, tint: [0.022, 0.02, 0.02], rough: 0.7, bevel: 0.002 },
  galv:      { kind: 5, tex: -1, tint: [0.36, 0.37, 0.38], rough: 0.42, bevel: 0.004 },
  acCase:    { kind: 5, tex: -1, tint: [0.42, 0.4, 0.34], rough: 0.6, bevel: 0.01 },
  plastic:   { tex: -1, tint: [0.5, 0.06, 0.05], rough: 0.45, bevel: 0.008 },
  pit:       { tex: -1, tint: [0.004, 0.004, 0.005], rough: 1, bevel: 0 },
  sign:      { kind: 5, tex: -1, tint: [0.8, 0.8, 0.8], rough: 0.4, bevel: 0.002 },
};

// Decal atlas (drawn in the browser by decals.js). rect = [x, y, w, h] in pixels of a 2048 atlas.
export const DECAL_ATLAS = 2048;
export const DECALS = {
  rug:      { rect: [0, 0, 1024, 732], avg: [0.33, 0.15, 0.09] },
  painting: { rect: [1024, 0, 1024, 640], avg: [0.34, 0.22, 0.16] },
  poster1:  { rect: [0, 740, 460, 644], avg: [0.62, 0.50, 0.38] },
  poster2:  { rect: [468, 740, 460, 644], avg: [0.55, 0.52, 0.45] },
  poster3:  { rect: [936, 740, 460, 644], avg: [0.50, 0.25, 0.20] },
  poster4:  { rect: [1404, 740, 460, 644], avg: [0.50, 0.50, 0.46] },
  mag0:     { rect: [0, 1656, 256, 340], avg: [0.6, 0.5, 0.4] },
  mag1:     { rect: [264, 1656, 256, 340], avg: [0.5, 0.2, 0.2] },
  mag2:     { rect: [528, 1656, 256, 340], avg: [0.3, 0.4, 0.5] },
};
DECALS.bills = { rect: [800, 1660, 1240, 380], avg: [0.45, 0.35, 0.3] };
for (let i = 0; i < 8; i++) DECALS['sleeve' + i] = { rect: [i * 256, 1392, 256, 256], avg: [0.35, 0.28, 0.28] };
// alley signage (metal signs; the sprayed and pasted stuff is drawn by alley.js from decals.js drawAlleyInk)
Object.assign(DECALS, {
  stPlate:    { rect: [1024, 644, 184, 92], avg: [0.08, 0.14, 0.4] },
  shopSign:   { rect: [1212, 644, 460, 92], avg: [0.7, 0.6, 0.45] },
  deliv:      { rect: [1676, 644, 368, 92], avg: [0.7, 0.7, 0.68] },
  noPark:     { rect: [1868, 740, 176, 236], avg: [0.7, 0.5, 0.48] },
  privateSign:{ rect: [1868, 980, 176, 236], avg: [0.7, 0.55, 0.1] },
  arrowBoard: { rect: [1868, 1220, 176, 160], avg: [0.7, 0.55, 0.1] },
});

// Windows of both alley buildings, shared with alley.js (which draws what is behind each pane of glass).
// s: 'N' our own facade (z 3.9, faces +z) or 'F' the brick building opposite (z 7.5, faces -z).
// pane: which picture is behind the glass (panes 4, 5, 7 are lit rooms); guard: bars; ac: window air-con unit.
export const ALLEY_WINDOWS = [
  ...[-4.2, -1.4, 1.4, 4.2, -9.5, -12.5, 9, 12.5].map((x, i) => ({ s: 'N', x, y: 4.9, w: 1.6, h: 1.6, pane: [1, 3, 5, 0, 2, 6, 1, 4][i], ac: x === 9 || x === -12.5 })),
  { s: 'N', x: -15.0, y: 4.9, w: 1.2, h: 1.6, pane: 3 }, { s: 'N', x: 15.6, y: 4.9, w: 1.6, h: 1.6, pane: 2 },
  { s: 'N', x: -14.0, y: 1.05, w: 1.2, h: 1.4, pane: 6, guard: true }, { s: 'N', x: 16.2, y: 1.05, w: 1.2, h: 1.4, pane: 1, guard: true },
  ...[[-4, 1.2, 0, 0], [-4, 4.4, 1], [-4, 7.0, 3], [-8, 4.4, 2, 0, 1], [-8, 7.0, 5], [-12.5, 1.2, 6, 1], [-12.5, 4.4, 7], [-12.5, 7.0, 0, 0, 1]].map(([x, y, pane, guard, ac]) => ({ s: 'F', x, y, w: 1.2, h: 1.5, pane, guard: !!guard, ac: !!ac })),
];
// Hardware that the viewer animates steam at: the wall exhaust vent (centre of its louvred face) and the sidewalk steam grate (centre, at ground level).
export const ALLEY_SPOTS = { vent: [4.6, 2.9, 7.262], grate: [-7.0, -0.012, 5.6] };
// Round props drawn by alley.js that need a hidden stand-in here (blocks light, stops the player): [x, z].
export const ALLEY_CANS = [[-3.05, 7.05], [-1.8, 7.08], [-5.0, 7.02]];

// Walkable interior volumes: reflection probes, air fog and light-probe validity.
export const ZONES = [
  { lo: [-5, 0, -3.5], hi: [5, 3.6, 3.5], probe: [0.4, 1.55, 0.9] },          // living room
  { lo: [5.35, 0, -2.75], hi: [8, 2.5, -1.35], probe: [6.6, 1.35, -2.05] },   // hallway
];
export const PROBES = { min: [-4.6, 0.3, -3.1], max: [7.6, 3.0, 7.14], dim: [21, 5, 17] };
// Where light probes are allowed to sit: the rooms, plus the alley outside (for the plants there).
export const PROBE_ZONES = [...ZONES, { lo: [-16, -0.03, 3.9], hi: [18, 9, 7.5] }];
// Extra walls for walking only (the window glass). They do not block light.
export const COLLIDERS = [[-5, -3], [-3, -1], [-1, 1], [3, 5]].map(([a, b]) => ({ min: [a, 0, 3.5], max: [b, 3.2, 3.58] }));
// the round roof opening the glass dome sits on: centre and radius (over the coffee table)
export const DOME = { x: 0.2, z: 0.0, r: 3.0 };   // 12-18 later: bigger (was r 2.35 over the table), for more glass
// the blue side table by the sofa: its centre and the height of its top (the laptop sits on it)
export const LAPTOP = { x: -1.975, z: 0.075, y: 0.5 };
// the arcade cabinets against the back wall (centres; they face +z), and the mirror panel on that wall
export const ARCADE = [{ x: 0.85, z: -3.12, game: 'blackjack' }, { x: 1.62, z: -3.12, game: 'shooter' }];
export const MIRROR = { x0: 2.1, x1: 4.75, y0: 0.08, y1: 2.75, z: -3.492 };
export const SPAWN = { pos: [4.1, 0, -2.3], yaw: 2.1 };

// ----------------------------------------------------------------------------- the room
function scene() {
  const B = [];
  const box = (x0, y0, z0, x1, y1, z1, mat, extra) => { const b = { min: [x0, y0, z0], max: [x1, y1, z1], mat, ...extra }; B.push(b); return b; };
  let seed = 20261217;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // ---- shell
  box(-5.35, -0.3, -3.85, 5.35, 0, 3.5, 'parquet');
  // roof slab, cantilevered over the alley, with a hole in the back-left corner where the tree has broken through
  // (12-18) and a ROUND OPENING over the coffee table for the glass dome (viewer: dome.js). A circle cannot be a box, so the
  // slab is laid in strips that stop at the circle; the stepped edge is hidden by the dome's steel ring.
  { const D = DOME, st = 0.1;
    box(-3.15, 3.6, -3.85, 5.35, 3.95, D.z - D.r, 'concrete'); box(-3.15, 3.6, D.z + D.r, 5.35, 3.95, 4.7, 'concrete');
    for (let k = 0; k < Math.round(2 * D.r / st); k++) {
      const z0 = D.z - D.r + k * st, z1 = z0 + st, dz = Math.max(0, Math.min(Math.abs(z0 - D.z), Math.abs(z1 - D.z)) - (z0 < D.z && z1 > D.z ? 9 : 0)), h = Math.sqrt(Math.max(0, D.r * D.r - dz * dz));
      if (D.x - h > -3.15 + 0.01) box(-3.15, 3.6, z0, D.x - h, 3.95, z1, 'concrete'); box(D.x + h, 3.6, z0, 5.35, 3.95, z1, 'concrete');
    } }
  box(-5.35, 3.6, -1.85, -3.15, 3.95, 4.7, 'concrete');
  box(-5.35, 3.6, -3.85, -5.0, 3.95, -1.85, 'concrete'); box(-5.0, 3.6, -3.85, -3.15, 3.95, -3.5, 'concrete');
  // (the ceiling beams are gone, 12-18: Eric - "we don't need them, it's concrete")
  // broken edge: bent rebar, and chunks of the roof on the floor
  for (const [x, z, l] of [[-3.3, -2.6, 0.5], [-3.25, -2.2, 0.35], [-4.1, -1.9, 0.45], [-4.6, -1.92, 0.3]]) box(x - (z > -1.95 ? 0.008 : l), 3.7, z - (z > -1.95 ? l : 0.008), x + 0.008, 3.716, z + 0.008, 'steel');
  for (const [x, z, sx, sy, sz] of [[-3.5, -2.3, 0.34, 0.16, 0.26], [-3.2, -2.75, 0.22, 0.12, 0.3], [-3.75, -1.95, 0.18, 0.1, 0.16], [-2.95, -2.35, 0.12, 0.07, 0.1], [-3.6, -2.9, 0.16, 0.22, 0.14], [-4.6, -1.75, 0.2, 0.09, 0.24]]) box(x, 0, z, x + sx, sy, z + sz, 'rubble');
  box(-4.45, 0, -3.0, -3.95, 3.5, -2.5, 'barkProxy', { proxy: true });          // stand-in for the tree trunk
  box(-5.35, 0, -3.85, 5.35, 3.6, -3.5, 'concrete');                        // back wall
  box(-5.35, 0, -3.5, -5, 3.6, 4.0, 'concrete');                            // left wall (runs out as a fin)
  box(5, 0, -3.5, 5.35, 3.6, -2.6, 'concrete');                             // right wall with doorway
  box(5, 0, -1.5, 5.35, 3.6, 4.0, 'concrete');
  box(5, 2.3, -2.6, 5.35, 3.6, -1.5, 'concrete');
  // window wall: slim steel frame, floor to ceiling
  for (const x of [-3, -1, 1, 3]) box(x - 0.03, 0.05, 3.5, x + 0.03, 3.2, 3.58, 'steel');
  box(-5, 0, 3.5, 5, 0.05, 3.58, 'steel');
  box(-5, 3.2, 3.5, 5, 3.24, 3.58, 'steel');
  // industrial glazing bars: many small panes, so the sun comes in as separate beams. A few panes are boarded over.
  for (let x = -4.5; x <= 4.51; x += 0.5) { if (Math.abs(Math.abs(x) - 1) < 0.01 || Math.abs(Math.abs(x) - 3) < 0.01 || (x > 1 && x < 3)) continue; box(x - 0.012, 0.05, 3.52, x + 0.012, 3.2, 3.56, 'steel'); }
  for (const y of [0.85, 1.65, 2.45]) { box(-5, y - 0.012, 3.52, 1, y + 0.012, 3.56, 'steel'); box(3, y - 0.012, 3.52, 5, y + 0.012, 3.56, 'steel'); }
  { const ys = [0.05, 0.85, 1.65, 2.45, 3.2];
    for (let x = -5; x < 4.99; x += 0.5) for (let j = 0; j < 4; j++) { if (x >= 1 && x < 3) continue; if (rnd() < 0.13) box(x + 0.014, ys[j] + 0.014, 3.534, x + 0.486, ys[j + 1] - 0.014, 3.546, rnd() < 0.5 ? 'oak' : 'metalGrey'); } }
  // ---- the alley outside the window wall (runs along x)
  const out = { density: 14 };
  box(-16, -0.3, 3.5, 18, -0.03, 7.5, 'asphalt', { faces: [2], density: 20 });
  // our own building: facade either side of the room, and the storey above
  box(-16, -0.03, 3.5, -5.35, 7.5, 3.9, 'concrete', { faces: [4], ...out });
  box(5.35, -0.03, 3.5, 18, 7.5, 3.9, 'concrete', { faces: [4], ...out });
  box(-5.35, 3.95, 3.3, 5.35, 7.5, 3.9, 'concrete', { faces: [4], ...out });
  box(-11.2, 0, 3.9, -10.1, 2.15, 3.95, 'metalGrey', { ...out, tint: [0.2, 0.25, 0.3] });          // back door
  box(8.2, 0, 3.9, 11.4, 2.9, 3.96, 'metalGrey', out);                                             // roller shutter
  box(-9.2, 0, 3.9, -6.2, 0.5, 4.5, 'concrete', out); box(5.7, 0, 3.9, 7.6, 0.45, 4.45, 'concrete', out);   // planters
  // the building opposite: tall brick on the left, a low yard wall on the right (the sun comes over it)
  box(-16, -0.3, 7.5, -1, 9.5, 8.1, 'brick', { faces: [5, 0], ...out });
  box(-1, -0.3, 7.5, 18, 4.0, 7.9, 'brick', { faces: [5], ...out });
  box(-1, 4.0, 7.44, 18, 4.12, 7.96, 'concrete', out);
  box(-16.4, -0.3, 3.5, -16, 9.5, 8.1, 'brick', { faces: [0], ...out });                           // dead end
  box(-8.6, 0, 7.44, -7.5, 2.1, 7.5, 'metalGrey', { ...out, tint: [0.3, 0.12, 0.08] });            // steel door
  box(-8.7, 2.1, 7.4, -7.4, 2.2, 7.5, 'concrete', out);
  box(-6.3, 2.5, 7.1, -5.3, 3.15, 7.5, 'metalGrey', out);                                          // air-con unit
  box(-2.3, 0, 7.4, -2.18, 9.5, 7.5, 'steel', out); box(-14.2, 0, 7.4, -14.08, 9.5, 7.5, 'steel', out);   // drain pipes
  for (const x of [-10.5, 6.5]) box(x, 5.2, 3.9, x + 0.02, 5.22, 7.5, 'steel', out);               // cables overhead
  // the photo corner (drawn by booth.js): stand-ins for the paper backdrop and the camera on its tripod, for shadows and so you cannot walk through them
  box(3.05, 0, 7.13, 5.45, 2.56, 7.17, 'barkProxy', { proxy: true, tint: [0.7, 0.69, 0.66] }); box(4.15, 0, 4.65, 4.35, 1.5, 4.85, 'barkProxy', { proxy: true, tint: [0.04, 0.04, 0.05] });
  // alley clutter
  box(6.6, 0.14, 6.35, 8.7, 1.22, 7.35, 'dumpster', { density: 24 });
  box(6.55, 1.22, 6.3, 8.75, 1.3, 7.4, 'steel', { density: 24 });
  for (const x of [6.8, 8.4]) box(x, 0, 6.5, x + 0.1, 0.14, 7.2, 'steel', out);
  for (let k = 0; k < 4; k++) box(10.2 + (k % 2) * 0.04, k * 0.145, 6.3, 11.4 + (k % 2) * 0.04, k * 0.145 + 0.12, 7.35, 'oak', { density: 20 });
  box(10.35, 0.58, 6.5, 10.95, 1.0, 7.05, 'cardboard', { density: 24 }); box(5.6, 0, 6.75, 6.3, 0.5, 7.4, 'cardboard', { density: 24 }); box(5.75, 0.5, 6.85, 6.25, 0.85, 7.3, 'cardboard', { density: 24 });
  box(-13.5, 0, 6.6, -12.4, 0.9, 7.4, 'metalGrey', { ...out, tint: [0.12, 0.16, 0.3] });           // old cabinet
  // ======================= alley dressing: windows, fire escape, services, clutter =======================
  // (round things, pipes, litter and everything sprayed or pasted on the walls are drawn by alley.js)
  { const I = 'iron', lo = { density: 10 }, hi = { density: 24 };
    let s2 = 4711; const rr = () => { s2 = (s2 * 1664525 + 1013904223) >>> 0; return s2 / 4294967296; };   // own dice: the room's must not change
    // ---- windows: frame, sashes, sill, lintel; some with guards or a window air-con unit
    for (const W of ALLEY_WINDOWS) {
      const N = W.s === 'N', z0 = N ? 3.9 : 7.5, front = N ? 4 : 5;
      const wb = (xa, ya, xb, yb, a, b, mat, extra) => N ? box(xa, ya, z0 + a, xb, yb, z0 + b, mat, { ...out, ...extra }) : box(xa, ya, z0 - b, xb, yb, z0 - a, mat, { ...out, ...extra });
      const x0 = W.x - W.w / 2, x1 = W.x + W.w / 2, y0 = W.y, y1 = W.y + W.h, ym = y0 + W.h * 0.5;
      const ft = { tint: N ? [0.05, 0.055, 0.06] : [[0.07, 0.1, 0.07], [0.3, 0.28, 0.24], [0.12, 0.05, 0.04]][Math.floor(rr() * 3)] };
      wb(x0, y0, x1, y1, 0, 0.02, 'glassDark', { faces: [front] });
      wb(x0 - 0.03, y0, x0 + 0.05, y1 - 0.05, 0, 0.08, 'winFrame', ft); wb(x1 - 0.05, y0, x1 + 0.03, y1 - 0.05, 0, 0.08, 'winFrame', ft);
      wb(x0 - 0.03, y1 - 0.05, x1 + 0.03, y1 + 0.03, 0, 0.08, 'winFrame', ft); wb(x0 + 0.05, y0, x1 - 0.05, y0 + 0.05, 0, 0.08, 'winFrame', ft);
      wb(x0 + 0.05, ym - 0.03, x1 - 0.05, ym + 0.03, 0.035, 0.075, 'winFrame', ft);                  // meeting rail of the sashes
      wb(W.x - 0.018, y0 + 0.05, W.x + 0.018, y1 - 0.05, 0.035, 0.06, 'winFrame', ft);              // glazing bar
      wb(x0 - 0.1, y0 - 0.1, x1 + 0.1, y0, 0, 0.13, 'concrete');                                    // sill
      wb(x0 - 0.12, y1 + 0.03, x1 + 0.12, y1 + 0.2, 0, 0.045, 'concrete', { tint: N ? [1.5, 1.48, 1.45] : [2.5, 2.4, 2.2] });   // lintel
      if (W.guard) {
        for (let x = x0 - 0.04; x <= x1 + 0.045; x += 0.125) wb(x - 0.009, y0 - 0.06, x + 0.009, y1 + 0.08, 0.14, 0.158, I, { faces: [front, 0, 1] });
        for (const y of [y0 + 0.02, ym, y1]) wb(x0 - 0.07, y - 0.02, x1 + 0.07, y + 0.02, 0.12, 0.14, I, { faces: [front, 2, 3] });
        for (const x of [x0 - 0.065, x1 + 0.04]) for (const y of [y0 + 0.02, y1]) wb(x, y - 0.015, x + 0.025, y + 0.015, 0, 0.12, I, { faces: [0, 1, 2, 3] });
      }
      if (W.ac) {
        const a0 = W.x - 0.34, a1 = W.x + 0.34, yb = y0 + 0.05, yt = y0 + 0.47;
        wb(a0, yb, a1, yt, 0.03, 0.46, 'acCase');
        for (let k = 0; k < 6; k++) wb(a0 + 0.04, yb + 0.05 + k * 0.058, a1 - 0.04, yb + 0.075 + k * 0.058, 0.46, 0.468, I, { faces: [front, 2, 3] });
        wb(x0 + 0.05, yb, a0, yt, 0.04, 0.055, 'white', { tint: [0.5, 0.48, 0.42] }); wb(a1, yb, x1 - 0.05, yt, 0.04, 0.055, 'white', { tint: [0.5, 0.48, 0.42] });   // accordion side panels
        for (const x of [a0 + 0.08, a1 - 0.105]) wb(x, yb - 0.03, x + 0.025, yb, 0.13, 0.44, I);                                                                      // support rails
      }
    }

    // ---- fire escape on the tall brick building: two slatted platforms, a stair between them, a drop ladder and a roof ladder
    { const xa = -5.7, xb = -2.6, zf = 6.55, fe = { density: 12 };
      for (const [yp, top] of [[4.15, false], [6.75, true]]) {
        box(xa, yp, zf, xb, yp + 0.07, zf + 0.04, I, fe); box(xa, yp, 7.46, xb, yp + 0.07, 7.5, I, fe);
        box(xa, yp, zf + 0.04, xa + 0.04, yp + 0.07, 7.46, I, fe); box(xb - 0.04, yp, zf + 0.04, xb, yp + 0.07, 7.46, I, fe);
        for (let k = 0; k < 9; k++) {
          const z = zf + 0.075 + k * 0.096;
          if (top && k < 5) { box(xa + 0.04, yp + 0.045, z, -5.3, yp + 0.065, z + 0.055, I, fe); box(-3.1, yp + 0.045, z, xb - 0.04, yp + 0.065, z + 0.055, I, fe); }   // the stair comes up through a gap
          else box(xa + 0.04, yp + 0.045, z, xb - 0.04, yp + 0.065, z + 0.055, I, fe);
        }
        if (top) { box(-5.3, yp, zf + 0.04, -5.26, yp + 0.045, 7.07, I, fe); box(-3.14, yp, zf + 0.04, -3.1, yp + 0.045, 7.07, I, fe); box(-5.3, yp, 7.07, -3.1, yp + 0.045, 7.11, I, fe); }
        else for (const x of [-4.7, -3.65]) box(x, yp, zf + 0.04, x + 0.03, yp + 0.045, 7.46, I, fe);
        const r0 = yp + 0.07, r1 = yp + 1.05;
        for (const y of [r1, yp + 0.56]) { box(xa, y - 0.02, zf, xb, y + 0.02, zf + 0.03, I, fe); box(xa, y - 0.02, zf + 0.03, xa + 0.03, y + 0.02, 7.5, I, fe); box(xb - 0.03, y - 0.02, zf + 0.03, xb, y + 0.02, 7.5, I, fe); }
        for (let x = xa + 0.008; x < xb; x += 0.1545) box(x, r0, zf + 0.008, x + 0.014, r1 - 0.02, zf + 0.022, I, { faces: [0, 1, 4, 5], ...lo });
        for (const x of [xa + 0.008, xb - 0.022]) for (let z = zf + 0.16; z < 7.45; z += 0.155) box(x, r0, z, x + 0.014, r1 - 0.02, z + 0.014, I, { faces: [0, 1, 4, 5], ...lo });
        for (const x of [xa, xb - 0.05]) box(x, yp - 0.12, 7.4, x + 0.05, yp, 7.5, I, fe);                                         // wall anchors
      }
      for (let i = 1; i <= 10; i++) { const x = -5.2 + i * 0.19, y = 4.22 + i * 0.2364; box(x - 0.1, y - 0.012, 6.63, x + 0.1, y + 0.012, 7.02, I, fe); }   // stair treads (stringers: alley.js)
      for (const x of [-3.02, -2.71]) box(x, 2.3, 6.49, x + 0.03, 5.45, 6.53, I, fe);                                                // drop ladder, hooked on the lower rail
      for (let y = 2.45; y < 5.3; y += 0.3) box(-2.99, y, 6.5, -2.71, y + 0.02, 6.52, I, { faces: [2, 3, 4, 5], ...lo });
      for (const x of [-5.52, -5.21]) box(x, 6.82, 7.4, x + 0.03, 9.9, 7.44, I, fe);                                                 // ladder to the roof
      for (let y = 7.05; y < 9.85; y += 0.3) box(-5.49, y, 7.41, -5.21, y + 0.02, 7.43, I, { faces: [2, 3, 4, 5], ...lo });
      for (const x of [-5.52, -5.21]) box(x, 9.5, 7.44, x + 0.03, 9.54, 7.9, I, fe);
    }

    // ---- services on the brick building: conduit runs, junction boxes, lamp bases
    box(-15.95, 3.32, 7.455, -1.25, 3.36, 7.5, 'galv', out); box(-15.95, 3.42, 7.465, -7.2, 3.45, 7.5, 'galv', out);
    box(-7.27, 1.6, 7.455, -7.23, 3.32, 7.5, 'galv', out); box(-7.4, 1.25, 7.4, -7.1, 1.6, 7.5, 'metalGrey', out);
    box(-8.15, 2.3, 7.44, -7.95, 2.5, 7.5, 'metalGrey', out); box(-8.07, 2.5, 7.47, -8.03, 3.32, 7.5, 'galv', out);
    box(-7.68, 0.98, 7.4, -7.62, 1.16, 7.44, 'chrome', out); box(-8.55, 0.02, 7.434, -7.55, 0.28, 7.44, 'galv', { ...out, faces: [5] });   // steel door: handle, kick plate
    box(-8.7, -0.03, 7.1, -7.4, 0.04, 7.5, 'concrete', out);                                                                          // door step
    for (const x of [-6.2, -5.42]) box(x, 2.38, 7.12, x + 0.03, 2.5, 7.5, I, out);                                                   // brackets under the big air-con unit
    box(-5.82, 3.15, 7.46, -5.78, 3.32, 7.5, 'galv', out);
    // ---- services on the yard wall: conduit, junction box, the exhaust vent (louvred box + hood + short duct)
    box(-1.0, 3.55, 7.46, 14.0, 3.585, 7.5, 'galv', out); box(5.93, 1.75, 7.46, 5.965, 3.55, 7.5, 'galv', out); box(5.8, 1.4, 7.4, 6.1, 1.75, 7.5, 'metalGrey', out);
    box(4.35, 2.65, 7.28, 4.85, 3.15, 7.5, 'galv', hi);
    box(4.39, 2.69, 7.276, 4.81, 3.11, 7.28, 'pit', { faces: [5], ...hi });
    for (let k = 0; k < 6; k++) box(4.38, 2.7 + k * 0.069, 7.262, 4.82, 2.728 + k * 0.069, 7.28, 'galv', { tint: [0.2, 0.2, 0.21], ...hi });
    box(4.31, 3.15, 7.2, 4.89, 3.18, 7.5, 'galv', hi); box(4.5, 3.18, 7.38, 4.7, 3.98, 7.5, 'galv', out);
    // ---- sidewalk steam grate (flush steel bars over a dark pit) and a small gully drain
    { const gx = -7.0, gz = 5.6, g = { density: 36 }, gy = -0.03, gt = -0.012;
      box(gx - 0.42, gy, gz - 0.42, gx + 0.42, gt, gz - 0.38, I, g); box(gx - 0.42, gy, gz + 0.38, gx + 0.42, gt, gz + 0.42, I, g);
      box(gx - 0.42, gy, gz - 0.38, gx - 0.38, gt, gz + 0.38, I, g); box(gx + 0.38, gy, gz - 0.38, gx + 0.42, gt, gz + 0.38, I, g);
      box(gx - 0.38, gy, gz - 0.38, gx + 0.38, -0.027, gz + 0.38, 'pit', { faces: [2], ...g });
      for (let k = 0; k < 10; k++) { const x = gx - 0.38 + 0.0225 + k * 0.076; box(x, gy, gz - 0.38, x + 0.031, -0.014, gz + 0.38, I, { faces: [2, 0, 1], ...g }); }
      box(gx - 0.38, gy, gz - 0.015, gx + 0.38, -0.013, gz + 0.015, I, { faces: [2, 4, 5], ...g });
      const dx = 12.6, dz = 5.65;
      box(dx - 0.2, gy, dz - 0.2, dx + 0.2, -0.018, dz + 0.2, I, g); box(dx - 0.16, gy, dz - 0.16, dx + 0.16, -0.0165, dz + 0.16, 'pit', { faces: [2], ...g });
      for (let k = 0; k < 5; k++) box(dx - 0.16, gy, dz - 0.145 + k * 0.066, dx + 0.16, -0.015, dz - 0.119 + k * 0.066, I, { faces: [2], ...g });
    }
    // ---- our own facade: back door trim, shutter housing and ribs, electric meters, breaker panel, gas meter body
    box(-11.27, 0, 3.9, -11.2, 2.15, 3.98, 'winFrame', out); box(-10.1, 0, 3.9, -10.03, 2.15, 3.98, 'winFrame', out); box(-11.27, 2.15, 3.9, -10.03, 2.22, 3.98, 'winFrame', out);
    box(-10.28, 1.0, 3.95, -10.22, 1.18, 3.99, 'chrome', out); box(-11.15, 0.02, 3.95, -10.15, 0.3, 3.956, 'galv', { ...out, faces: [4] });
    box(-11.3, -0.03, 3.9, -10.0, 0.05, 4.25, 'concrete', out); box(-10.75, 2.34, 3.9, -10.55, 2.52, 3.95, 'metalGrey', out);
    box(8.1, 2.9, 3.9, 11.5, 3.15, 4.1, 'metalGrey', out); box(8.13, 0, 3.9, 8.2, 2.9, 4.0, 'metalGrey', out); box(11.4, 0, 3.9, 11.47, 2.9, 4.0, 'metalGrey', out);
    for (let y = 0.12; y < 2.85; y += 0.185) box(8.2, y, 3.96, 11.4, y + 0.016, 3.968, 'metalGrey', { tint: [0.16, 0.165, 0.17], faces: [4, 2, 3], ...out });
    box(12.45, 1.0, 3.9, 13.95, 2.0, 3.925, 'galv', out);
    for (const x of [12.55, 13.03, 13.51]) { box(x, 1.1, 3.925, x + 0.36, 1.62, 4.06, 'metalGrey', out); box(x + 0.16, 1.62, 3.93, x + 0.2, 2.05, 3.97, 'galv', out); }
    box(12.45, 2.05, 3.9, 13.95, 2.2, 4.02, 'metalGrey', out); box(13.8, 2.2, 3.9, 13.85, 7.5, 3.95, 'galv', out);
    box(14.1, 1.25, 3.9, 14.5, 1.85, 4.02, 'metalGrey', { ...out, tint: [0.2, 0.21, 0.2] }); box(13.95, 1.5, 3.92, 14.1, 1.54, 3.96, 'galv', out);
    box(11.72, 0.55, 4.0, 12.02, 0.88, 4.2, 'metalGrey', { ...hi, tint: [0.33, 0.36, 0.38] });
    for (const x of [11.6, 12.15]) box(x - 0.06, 0, 4.39, x + 0.06, 0.9, 4.51, 'barkProxy', { proxy: true, tint: [0.6, 0.45, 0.05] });   // bollards (drawn by alley.js)
    // ---- metal signs (art: decals.js)
    const signN = (name, xa, ya, xb, yb) => box(xa, ya, 3.9, xb, yb, 3.912, 'sign', { decal: name, decalFace: 4, density: 20 });
    signN('shopSign', 9.05, 3.22, 10.55, 3.52); signN('deliv', 11.7, 2.4, 12.5, 2.6); signN('stPlate', -9.98, 1.75, -9.62, 1.93); signN('arrowBoard', 17.0, 1.5, 17.33, 1.8);
    box(12.0, 1.95, 7.488, 12.3, 2.35, 7.5, 'sign', { decal: 'noPark', decalFace: 5, density: 20 });
    box(-16, 1.5, 6.55, -15.988, 1.9, 6.85, 'sign', { decal: 'privateSign', decalFace: 0, density: 20 });
    // ---- washing line between the buildings
    box(-13.6, 6.3, 3.9, -13.592, 6.308, 7.5, 'steel', out);
    for (const [z, w, h, t] of [[4.35, 0.5, 0.62, [0.8, 0.8, 0.78]], [4.98, 0.42, 0.9, [0.1, 0.16, 0.34]], [5.55, 0.5, 0.6, [0.7, 0.14, 0.1]], [6.2, 0.36, 0.42, [0.75, 0.6, 0.2]], [6.7, 0.5, 0.66, [0.45, 0.47, 0.5]]]) box(-13.602, 6.3 - h, z, -13.59, 6.3, z + w, 'white', { tint: t, ...out });
    // ---- clutter: mattress, crates, an upright pallet, boxes
    box(13.35, 0, 7.27, 15.25, 0.95, 7.47, 'linen', { tint: [1.5, 1.4, 1.15], density: 20 });                                        // old mattress on its side
    for (const y of [0.03, 0.9]) box(13.35, y, 7.262, 15.25, y + 0.02, 7.27, 'fabricDark', { faces: [5, 2, 3], density: 20 });
    const crate = (x, y, z, tint) => { box(x, y, z, x + 0.34, y + 0.27, z + 0.34, 'plastic', { tint, density: 20 }); box(x + 0.025, y + 0.25, z + 0.025, x + 0.315, y + 0.271, z + 0.315, 'pit', { faces: [2], density: 20 }); };
    crate(15.42, 0, 7.08, [0.5, 0.06, 0.05]); crate(15.44, 0.27, 7.1, [0.06, 0.12, 0.4]); crate(15.41, 0.54, 7.09, [0.5, 0.06, 0.05]); crate(15.4, 0, 6.7, [0.07, 0.3, 0.12]);
    crate(-9.98, 0, 3.92, [0.06, 0.12, 0.4]);                                                                                         // the smoke-break seat by the back door
    for (let k = 0; k < 5; k++) box(15.9 + k * 0.275, 0, 7.36, 16.0 + k * 0.275, 1.2, 7.38, 'oak', { density: 20 });                 // pallet stood against the wall
    for (const y of [0, 0.55, 1.11]) box(15.9, y, 7.38, 17.1, y + 0.09, 7.47, 'oak', { density: 20 });
    for (const x of [15.9, 16.45, 17.0]) box(x, 0, 7.47, x + 0.1, 1.2, 7.49, 'oak', { density: 20, faces: [0, 1, 2] });
    box(14.2, 0, 3.95, 14.75, 0.4, 4.45, 'cardboard', hi); box(14.8, 0, 3.95, 15.25, 0.5, 4.4, 'cardboard', hi); box(14.3, 0.4, 3.98, 14.7, 0.72, 4.38, 'cardboard', hi);
    box(14.47, 0.72, 3.98, 14.53, 0.722, 4.38, 'paper', { tint: [0.5, 0.42, 0.28], faces: [2] }); box(15.0, 0.5, 3.95, 15.06, 0.502, 4.4, 'paper', { tint: [0.5, 0.42, 0.28], faces: [2] });
    box(15.45, -0.03, 4.0, 16.35, -0.012, 4.62, 'cardboard', hi);                                                                     // a flattened box
    box(-10.0, 0, 6.75, -9.4, 0.45, 7.35, 'cardboard', hi); box(-9.9, 0.45, 6.8, -9.45, 0.8, 7.3, 'cardboard', hi); box(-9.35, 0, 6.9, -8.85, 0.35, 7.35, 'cardboard', hi);
    box(3.3, -0.03, 6.72, 4.1, -0.014, 7.3, 'cardboard', hi);
    // ---- hidden stand-ins for the round things alley.js draws (they block light and stop the player)
    for (const [x, z] of ALLEY_CANS) box(x - 0.2, 0, z - 0.2, x + 0.2, 0.68, z + 0.2, 'metalGrey', { proxy: true });
    for (const [xa, za, xb, zb, h] of [[-6.75, 6.75, -5.45, 7.4, 0.38], [13.55, 6.7, 14.75, 7.2, 0.34], [-15.7, 4.2, -14.75, 4.95, 0.36], [-15.7, 6.5, -14.9, 7.3, 0.36]]) box(xa, 0, za, xb, h, zb, 'barkProxy', { proxy: true, tint: [0.02, 0.02, 0.02] });
    box(-11.95, 0, 7.05, -10.15, 0.9, 7.32, 'barkProxy', { proxy: true, tint: [0.05, 0.05, 0.06] });                                  // the bike
  }
  // far end of the alley opens onto a street; towers on the skyline over the yard wall
  box(18, -0.33, -30, 90, -0.06, 60, 'asphalt', { faces: [2], density: 0.5 });
  box(44, -0.3, -30, 56, 16, 40, 'tower', { faces: [1], density: 0.6 });
  box(-46, -4, 82, -28, 30, 96, 'tower', { faces: [1, 0, 2, 5], density: 0.6 });
  box(10, -4, 70, 30, 34, 84, 'tower', { faces: [1, 0, 2, 5], density: 0.6 });
  box(-6, -4, 90, 6, 16, 100, 'tower', { faces: [1, 0, 2, 5], density: 0.6 });

  // ---- hallway (no windows: lit by bounce and one wall light)
  box(5.35, -0.3, -2.75, 8.2, 0, -1.35, 'parquet');
  box(5.35, 2.5, -2.95, 8.2, 2.7, -1.15, 'concrete');
  box(5.35, 0, -2.95, 8.2, 2.5, -2.75, 'concrete');
  box(5.35, 0, -1.35, 8.2, 2.5, -1.15, 'concrete');
  box(8, 0, -2.75, 8.2, 2.5, -1.35, 'concrete');
  box(7.95, 1.75, -2.25, 8.0, 1.87, -1.85, 'sconce');
  box(7.55, 0, -2.7, 7.95, 0.42, -2.45, 'oak');                             // shoe bench
  box(7.6, 0.42, -2.68, 7.75, 0.5, -2.5, 'fabricDark');

  // ---- art on the walls (a dark frame, then the picture 2 mm in front of it)
  const art = (name, face, cx, cy, cz, w, h) => {
    const t = 0.02, f = 0.025;
    if (face === 4) { box(cx - w / 2 - f, cy - h / 2 - f, cz, cx + w / 2 + f, cy + h / 2 + f, cz + t, 'steel'); box(cx - w / 2, cy - h / 2, cz + t, cx + w / 2, cy + h / 2, cz + t + 0.002, 'paper', { decal: name, decalFace: 4 }); }
    if (face === 0) { box(cx, cy - h / 2 - f, cz - w / 2 - f, cx + t, cy + h / 2 + f, cz + w / 2 + f, 'steel'); box(cx + t, cy - h / 2, cz - w / 2, cx + t + 0.002, cy + h / 2, cz + w / 2, 'paper', { decal: name, decalFace: 0 }); }
    if (face === 5) { box(cx - w / 2 - f, cy - h / 2 - f, cz - t, cx + w / 2 + f, cy + h / 2 + f, cz, 'steel'); box(cx - w / 2, cy - h / 2, cz - t - 0.002, cx + w / 2, cy + h / 2, cz - t, 'paper', { decal: name, decalFace: 5 }); }
  };
  art('painting', 0, -5, 1.95, -0.1, 1.7, 1.06);            // left wall, above the console
  art('poster1', 4, -2.05, 1.95, -3.5, 0.55, 0.77);         // back wall, above the sofa
  art('poster2', 4, -1.3, 1.95, -3.5, 0.55, 0.77);
  art('poster3', 4, -0.55, 1.95, -3.5, 0.55, 0.77);
  art('poster4', 5, 6.7, 1.5, -1.35, 0.5, 0.7);             // hallway

  // ---- rug
  box(-2.7, 0, -1.2, 1.5, 0.014, 1.8, 'rug', { decal: 'rug', decalFace: 2 });

  // ---- low modular sofa, L-shaped, facing the window
  box(-2.5, 0, -2.0, 0.8, 0.1, -1.05, 'walnut');                             // plinth
  box(-2.56, 0.1, -2.06, 0.86, 0.36, -0.98, 'linen');                        // base
  for (let i = 0; i < 3; i++) {
    const x0 = -2.52 + i * 1.115;
    box(x0, 0.36, -1.72, x0 + 1.1, 0.5, -1.0, 'linen');                      // seat cushions
    box(x0, 0.5, -2.04, x0 + 1.1, 0.88, -1.74, 'linen');                     // back cushions
  }
  box(-2.78, 0.1, -2.06, -2.57, 0.62, -0.98, 'linen');                       // arm
  box(0.9, 0, -2.0, 1.86, 0.1, 0.15, 'walnut');                              // chaise
  box(0.87, 0.1, -2.06, 1.92, 0.36, 0.22, 'linen');
  box(0.9, 0.36, -1.72, 1.89, 0.5, 0.19, 'linen');
  box(0.9, 0.5, -2.04, 1.89, 0.88, -1.74, 'linen');
  box(1.05, 0.5, -0.5, 1.7, 0.56, 0.05, 'linen', { tint: [1.5, 0.42, 0.16] });   // folded rust blanket

  // ---- coffee table: the legs are her logo, extruded, under a round glass top. Both are drawn by the viewer;
  //      this hidden stand-in lets the table block and tint the baked light.
  box(-1.2, 0, 0.125, -0.5, 0.35, 0.825, 'barkProxy', { proxy: true, tint: [0.5, 0.03, 0.04] });
  // the small blue side table with the laptop (drawn by the viewer, like the coffee table)
  box(LAPTOP.x - 0.24, 0, LAPTOP.z - 0.24, LAPTOP.x + 0.24, LAPTOP.y, LAPTOP.z + 0.24, 'barkProxy', { proxy: true, tint: [0.04, 0.12, 0.5] });

  // ---- floor clutter
  box(-2.3, 0.014, 0.9, -2.04, 0.018, 1.24, 'paper', { decal: 'mag1', decalFace: 2 });
  box(0.55, 0.014, 0.55, 0.81, 0.018, 0.89, 'paper', { decal: 'mag0', decalFace: 2 });
  box(-2.12, 0.018, 1.02, -1.86, 0.022, 1.36, 'paper', { decal: 'mag2', decalFace: 2 });
  box(2.35, 0, -0.75, 2.45, 0.07, -0.48, 'fabricDark');                      // slippers
  box(2.5, 0, -0.7, 2.6, 0.07, -0.43, 'fabricDark');

  // ---- leather lounge chair + ottoman, by the window
  box(2.75, 0, 0.75, 3.35, 0.14, 1.35, 'steel');
  box(2.65, 0.14, 0.65, 3.45, 0.4, 1.45, 'leather');
  box(3.33, 0.4, 0.65, 3.55, 0.98, 1.45, 'leather');
  box(2.65, 0.4, 0.57, 3.4, 0.58, 0.68, 'leather');
  box(2.65, 0.4, 1.42, 3.4, 0.58, 1.53, 'leather');
  box(2.85, 0.06, 1.66, 3.35, 0.36, 2.16, 'leather');                        // ottoman: tucked beside the chair, window side (12-18: it sat in the walkway and kept blocking)
  box(2.95, 0, 1.76, 3.25, 0.06, 2.06, 'steel');

  // ---- built-in concrete bench along the right wall, with seat pads
  box(4.3, 0, 0.0, 5, 0.42, 3.1, 'polished');
  box(4.34, 0.42, 0.1, 4.96, 0.5, 1.2, 'linen', { tint: [0.5, 0.62, 0.34] });
  box(4.34, 0.42, 1.25, 4.96, 0.5, 2.35, 'linen', { tint: [0.5, 0.62, 0.34] });
  box(4.45, 0.42, 2.5, 4.75, 0.46, 2.9, 'book', { tint: [0.7, 0.66, 0.55] });
  box(4.47, 0.46, 2.52, 4.73, 0.49, 2.88, 'book', { tint: [0.65, 0.3, 0.1] });

  // ---- record console along the left wall
  box(-4.92, 0, -1.6, -4.52, 0.14, -1.5, 'steel');
  box(-4.92, 0, 1.3, -4.52, 0.14, 1.4, 'steel');
  box(-4.98, 0.14, -1.7, -4.45, 0.64, 1.5, 'walnut');
  box(-4.9, 0.64, -0.35, -4.52, 0.72, 0.15, 'walnut', { tint: [0.25, 0.23, 0.22] });   // turntable plinth
  box(-4.92, 0.64, -1.6, -4.62, 1.08, -1.3, 'fabricDark');                  // speakers
  box(-4.92, 0.64, 1.1, -4.62, 1.08, 1.4, 'fabricDark');
  box(-4.9, 0.64, 0.45, -4.6, 0.67, 0.78, 'book', { tint: [0.1, 0.25, 0.2] });
  box(-4.88, 0.67, 0.47, -4.62, 0.695, 0.76, 'book', { tint: [0.8, 0.5, 0.12] });
  // record crate on the floor, sleeves standing in it, and three records leaning on the wall
  box(-4.95, 0, 1.75, -4.5, 0.02, 2.3, 'oak'); box(-4.95, 0.02, 1.75, -4.93, 0.3, 2.3, 'oak'); box(-4.52, 0.02, 1.75, -4.5, 0.3, 2.3, 'oak');
  box(-4.93, 0.02, 1.75, -4.52, 0.3, 1.77, 'oak'); box(-4.93, 0.02, 2.28, -4.52, 0.3, 2.3, 'oak');
  for (let i = 0; i < 14; i++) { const z = 1.8 + i * 0.033, lift = rnd() * 0.03; box(-4.89, 0.02, z, -4.575, 0.335 + lift, z + 0.006, 'paper', { tint: [0.25 + rnd() * 0.6, 0.2 + rnd() * 0.5, 0.2 + rnd() * 0.5], ...(i === 13 ? { decal: 'sleeve7', decalFace: 4 } : {}) }); }
  for (let i = 0; i < 3; i++) box(-4.995 + i * 0.008, 0, 2.5 + i * 0.13, -4.989 + i * 0.008, 0.315, 2.815 + i * 0.13, 'paper', { decal: 'sleeve' + i, decalFace: 0 });

  // ---- (12-18) the bookshelf is gone. In its place the back wall carries a big dirty MIRROR (drawn by the viewer), and
  //      to its left stand two arcade cabinets (viewer props; these hidden stand-ins block light and stop the player).
  const shelfProps = [];
  for (const a of ARCADE) box(a.x - 0.34, 0, a.z - 0.37, a.x + 0.34, 1.9, a.z + 0.37, 'barkProxy', { proxy: true, tint: [0.05, 0.05, 0.06] });

  // ---- curtains pulled to each end of the window
  box(-4.96, 0.04, 3.22, -3.95, 3.2, 3.3, 'curtain');
  box(3.8, 0.04, 3.22, 4.96, 3.2, 3.3, 'curtain');

  // ---- small things
  box(4.99, 1.12, -1.4, 5.0, 1.22, -1.32, 'white');                         // light switch
  // Hidden stand-ins so round props (drawn by the viewer) block and bounce baked light.
  box(3.58, 0.44, 1.78, 4.02, 0.47, 2.22, 'oak', { proxy: true });           // side table top
  box(-4.25, 0, 2.62, -3.75, 0.46, 3.08, 'polished', { proxy: true, tint: [1.2, 0.5, 0.3] });   // plant pot
  box(3.72, 1.42, -3.0, 3.98, 1.72, -2.74, 'lamp', { proxy: true });
  // ---- jukebox against the right wall, facing the room. Its neon is real baked light.
  box(4.42, 0, -1.28, 5.0, 0.1, -0.32, 'chrome');                              // plinth
  box(4.46, 0.1, -1.25, 5.0, 1.64, -0.35, 'lacquer');                          // cabinet: tall, the screen fills its upper face
  box(4.5, 1.64, -1.2, 5.0, 1.88, -0.4, 'lacquer'); box(4.54, 1.88, -1.1, 5.0, 2.04, -0.5, 'lacquer'); box(4.58, 2.04, -0.98, 5.0, 2.12, -0.62, 'lacquer');   // stepped arch
  box(4.44, 0.14, -1.27, 4.47, 1.62, -1.22, 'neonPink'); box(4.44, 0.14, -0.38, 4.47, 1.62, -0.33, 'neonPink');                                               // side tubes
  box(4.48, 1.66, -1.22, 4.51, 1.86, -1.17, 'neonPink'); box(4.48, 1.66, -0.43, 4.51, 1.86, -0.38, 'neonPink');
  box(4.52, 1.9, -1.12, 4.55, 2.02, -1.07, 'neonRed'); box(4.52, 1.9, -0.53, 4.55, 2.02, -0.48, 'neonRed');
  box(4.56, 2.06, -0.96, 4.59, 2.1, -0.64, 'neonRed');
  box(4.44, 0.16, -1.16, 4.46, 0.56, -0.44, 'fabricDark');                     // speaker cloth
  box(4.43, 0.6, -1.18, 4.46, 0.64, -0.42, 'chrome'); box(4.43, 1.58, -1.18, 4.46, 1.62, -0.42, 'chrome');         // the bars under and over the screen
  return { boxes: B, shelfProps };
}

const inside = (b, p, e) => p[0] > b.min[0] + e && p[0] < b.max[0] - e && p[1] > b.min[1] + e && p[1] < b.max[1] - e && p[2] > b.min[2] + e && p[2] < b.max[2] - e;
export function pointInAnyBox(boxes, p, skip = -1, e = 1e-4) {
  for (let i = 0; i < boxes.length; i++) if (i !== skip && inside(boxes[i], p, e)) return true;
  return false;
}

// Colour a surface bounces, for the baker. Mirrors what the shader does with texture + tint.
export function bakeAlbedo(b) {
  if (b.decal) return DECALS[b.decal].avg;
  const m = MATERIALS[b.mat], tint = b.tint || m.tint;
  if (m.tex < 0) return tint.map(v => Math.min(v, 0.95));
  const a = TEXTURES[m.tex].avg, l = 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  return a.map((v, k) => Math.min((v + (l - v) * m.gray) * tint[k], 0.95));
}

// Each visible box face becomes one rectangle ("chart") in the lightmap.
// Face ids: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z.
export function buildWorld() {
  const { boxes, shelfProps } = scene(), faces = [], emitters = [];
  const solid = boxes;                                       // everything blocks light, proxies included
  boxes.forEach((b, bi) => {
    const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
    const m = MATERIALS[b.mat];
    for (let a = 0; a < 3; a++) for (let s = 0; s < 2; s++) {
      const id = a * 2 + s;
      if (b.faces && !b.faces.includes(id)) continue;
      const bx = (a + 1) % 3, cx = (a + 2) % 3;
      const o = [b.min[0], b.min[1], b.min[2]], U = [0, 0, 0], V = [0, 0, 0], n = [0, 0, 0];
      if (s === 0) { o[a] = b.max[a]; U[bx] = size[bx]; V[cx] = size[cx]; n[a] = 1; }
      else { U[cx] = size[cx]; V[bx] = size[bx]; n[a] = -1; }
      const at = (u, v, out, up) => [0, 1, 2].map(k => o[k] + U[k] * u + V[k] * v + n[k] * up + out[k]);
      // Drop faces that are completely buried in another box.
      let buried = true;
      for (const [u, v] of [[0.5, 0.5], [0.03, 0.03], [0.97, 0.03], [0.03, 0.97], [0.97, 0.97], [0.5, 0.03], [0.5, 0.97], [0.03, 0.5], [0.97, 0.5]])
        if (!pointInAnyBox(solid, at(u, v, [0, 0, 0], 0.004), bi)) { buried = false; break; }
      if (buried) continue;
      const face = { box: bi, id, mat: b.mat, o, U, V, n, lu: Math.hypot(...U), lv: Math.hypot(...V) };
      if (m.emissive) emitters.push({ ...face, area: face.lu * face.lv, Le: m.emissive });
      if (b.proxy) continue;
      // Which of the 4 edges are open, convex corners (they get a rounded bevel in the shader).
      const e = 0.004, un = U.map(v => v / face.lu), vn = V.map(v => v / face.lv);
      // Also which edges are inside corners (another surface rises there): dirt collects in those.
      face.cave = [0, 0, 0, 0];
      face.edges = [[0, 0.5, un, -1], [1, 0.5, un, 1], [0.5, 0, vn, -1], [0.5, 1, vn, 1]].map(([u, v, dirv, sg], ei) => {
        let open = 1, rising = 0;
        for (const k of [0.15, 0.5, 0.85]) {
          const uu = u === 0.5 ? k : u, vv = v === 0.5 ? k : v, out = dirv.map(c => c * sg * e);
          const above = pointInAnyBox(solid, at(uu, vv, out, e), -1, 0);
          if (above) rising++;
          if (above || pointInAnyBox(solid, at(uu, vv, out, -e), -1, 0)) open = 0;
        }
        if (rising >= 2) face.cave[ei] = 1;
        return open;
      });
      const d = b.density || DENSITY;
      face.w = Math.max(2, Math.ceil(face.lu * d)); face.h = Math.max(2, Math.ceil(face.lv * d)); face.x = 0; face.y = 0;
      if (b.decal && b.decalFace === id) face.decal = b.decal;
      faces.push(face);
    }
  });
  // Shelf-pack the charts into the atlas, tallest first.
  const order = faces.map((_, i) => i).sort((i, j) => faces[j].h - faces[i].h || faces[j].w - faces[i].w);
  let x = 0, y = 0, row = 0;
  for (const i of order) {
    const f = faces[i], w = f.w + PAD * 2, h = f.h + PAD * 2;
    if (w > ATLAS) throw new Error('Chart wider than the atlas');
    if (x + w > ATLAS) { x = 0; y += row; row = 0; }
    f.x = x + PAD; f.y = y + PAD; x += w; row = Math.max(row, h);
  }
  const used = y + row;
  if (used > ATLAS) throw new Error(`Lightmap atlas overflow: needs ${used} rows, has ${ATLAS}`);
  return { boxes, faces, emitters, shelfProps, used };
}
