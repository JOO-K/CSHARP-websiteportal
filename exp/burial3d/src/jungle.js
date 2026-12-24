// THE JUNGLE outside the glass: a rainforest at night, in rain, in fog so thick the third tree is already a ghost.
// Everything is made here: a sheet of leaves drawn once on a canvas, bent leaf cards, buttressed trunks, lianas, a muddy floor.
// It is drawn into its own small picture (like the city before it, old-city/), then a volume of fog is marched through it: mist banks along the
// ground, moonlight falling through the holes in the canopy. The wet window bends and blurs that picture.
import * as THREE from 'three';
import { FLOOD, WIN_Z, LEFT_X } from './scene.js';
export const SKY = /* glsl */`
vec3 sky(vec3 d){ return vec3(.0215, .0278, .0322) * (.62 + .80 * max(d.y, 0.) - .36 * min(max(-d.y, 0.) * 2., 1.)); }`;            // same as sky() in scene.js
const v3 = a => `vec3(${a.map(x => x.toFixed(4))})`, FAR = 28, KINDS = 8;

// ---- the sheet of leaves: 8 kinds, each drawn base down, tip up. colour = how bright, alpha = where there is leaf
function leafSheet(R, size) {
  const c = document.createElement('canvas'); c.width = size * 4; c.height = size * 2; const x = c.getContext('2d'), g = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  const leaf = (px, py, a, l, w, v, vein = true) => {                        // one simple pointed leaf from (px, py), a = angle from up
    x.save(); x.translate(px, py); x.rotate(-a); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(w * 1.25, l * .22, w * .95, l * .72, 0, l); x.bezierCurveTo(-w * .95, l * .72, -w * 1.25, l * .22, 0, 0); x.fillStyle = g(v); x.fill();
    if (vein) { x.strokeStyle = g(v * 1.45); x.lineWidth = w * .09; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, l * .95); x.stroke(); } x.restore(); };
  const line = (pts, w, v) => { x.strokeStyle = g(v); x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); };
  const cut = f => { x.save(); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; f(); x.restore(); };
  const DRAW = [
    () => {                                                                  // 0 banana: a long paddle, torn along its veins
      const w = y => .36 * Math.pow(Math.sin(Math.PI * Math.min(Math.pow(y, .72), 1)), .55); x.beginPath(); for (let i = 0; i <= 60; i++) x.lineTo(w(i / 60), i / 60 * .97 + .02); for (let i = 60; i >= 0; i--) x.lineTo(-w(i / 60), i / 60 * .97 + .02); x.fillStyle = g(135); x.fill();
      for (let i = 0; i < 46; i++) for (const s of [-1, 1]) { const y = .05 + i / 46 * .9; line([[0, y], [s * w(y) * 1.05, y + .07]], .004, i % 3 ? 118 : 160); }
      cut(() => { for (let i = 0; i < 17; i++) { const s = R() < .5 ? -1 : 1, y = .14 + R() * .76, d = .1 + R() * .75, o = .006 + R() * .024; x.beginPath(); x.moveTo(s * .5, y + .09 - o); x.lineTo(s * w(y) * (1 - d), y + .07 * (1 - d)); x.lineTo(s * .5, y + .09 + o); x.fill(); } });
      line([[0, 0], [0, .97]], .018, 205); },
    () => {                                                                  // 1 palm frond
      line([[0, 0], [0, .96]], .014, 190); for (let i = 0; i < 44; i++) for (const s of [-1, 1]) { const t = .12 + i / 44 * .86, l = .50 * Math.pow(Math.sin(Math.PI * Math.min(t * .84 + .1, 1)), .7) * (.88 + R() * .2); leaf(0, t, s * -(1.22 - t * .72 + (R() - .5) * .14), l, .013, 105 + R() * 70, false); } },
    () => {                                                                  // 2 monstera: a heart with slots and holes
      x.beginPath(); x.moveTo(0, .1); x.bezierCurveTo(.16, -.06, .52, .06, .47, .42); x.bezierCurveTo(.43, .72, .2, .88, 0, 1); x.bezierCurveTo(-.2, .88, -.43, .72, -.47, .42); x.bezierCurveTo(-.52, .06, -.16, -.06, 0, .1); x.fillStyle = g(120); x.fill();
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) line([[0, .16 + i * .1], [s * .46, .16 + i * .1 + .14 - i * .012]], .008, 165);
      cut(() => { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = .22 + i * .105 + (R() - .5) * .02, d = .15 + R() * .1; x.beginPath(); x.moveTo(s * .56, y + .13); x.quadraticCurveTo(s * .3, y + .02, s * d, y + .035); x.quadraticCurveTo(s * .3, y + .085, s * .56, y + .20); x.fill(); if (R() < .6) { x.beginPath(); x.ellipse(s * .10, y + .055, .028, .012, s * .35, 0, 7); x.fill(); } } });
      line([[0, 0], [0, .97]], .014, 200); },
    () => {                                                                  // 3 fern
      line([[0, 0], [0, .97]], .010, 150); for (let i = 0; i < 26; i++) for (const s of [-1, 1]) { const t = .1 + i / 26 * .87, L = .44 * Math.pow(1 - t, .62) * Math.min(1, t * 4.5) + .02, a = 1.25 - t * .5, dx = Math.sin(a) * s, dy = Math.cos(a), v = 100 + R() * 60; for (let k = 0; k < 11; k++) { const q = k / 11; leaf(dx * L * q, t + dy * L * q, s * -(a - 1.05), .036 * (1 - q * .75), .010 * (1 - q * .5), v, false); leaf(dx * L * q, t + dy * L * q, s * -(a + 1.05), .036 * (1 - q * .75), .010 * (1 - q * .5), v * .85, false); } } },
    () => {                                                                  // 4 a twig of leaves
      let px = 0, py = 0, a = 0; for (let i = 0; i < 15; i++) { const nx = px + Math.sin(a) * .06, ny = py + Math.cos(a) * .06; line([[px, py], [nx, ny]], .011 - i * .0005, 95); px = nx; py = ny; a += (R() - .5) * .22 - a * .1; for (const s of [-1, 1]) if (i > 1 && R() < .92) leaf(px, py, -(s * (.75 + R() * .5)), .16 + R() * .13, .035 + R() * .016, 90 + R() * 85); } },
    () => { for (let i = 0; i < 190; i++) { const r = Math.sqrt(R()) * .40, a = R() * 6.283, k = i / 190; leaf(Math.cos(a) * r, .5 + Math.sin(a) * r, R() * 6.283, .09 + R() * .09, .022 + R() * .014, 45 + k * 95 + R() * 30, k > .6); } },      // 5 a clump of canopy
    () => { for (let i = 0; i < 11; i++) { const s = (i / 10 - .5) * 2; x.save(); x.beginPath(); const tx = s * .42, ty = .97 - Math.abs(s) * .28 - R() * .1; x.moveTo(-.012, 0); x.quadraticCurveTo(s * .10 - .022, ty * .6, tx, ty); x.quadraticCurveTo(s * .10 + .026, ty * .6, .012, 0); x.fillStyle = g(95 + R() * 75); x.fill(); x.restore(); } },      // 6 straps
    () => { for (let i = 0; i < 13; i++) { let px = (i / 12 - .5) * .8, l = .45 + R() * .5, y = 0; while (y < l) { const nx = px + (R() - .5) * .014; line([[px, y], [nx, y + .022]], .005, 90); px = nx; y += .022; if (R() < .7) leaf(px, y, (R() < .5 ? -1 : 1) * (.5 + R() * .7), .05 + R() * .035, .014, 75 + R() * 80, false); } } },      // 7 a hanging curtain
  ];
  DRAW.forEach((f, i) => { x.save(); const cx = i % 4, cy = i >> 2; x.beginPath(); x.rect(cx * size + 3, cy * size + 3, size - 6, size - 6); x.clip(); x.translate((cx + .5) * size, (cy + 1) * size - 4); x.scale(size - 8, -(size - 8)); f(); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return { tex: t, canvas: c };
}

export function makeJungle(low) {
  let s = 4711; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + R() * (b - a);
  const sheet = leafSheet(R, 640), scene = new THREE.Scene(), cast = new THREE.Scene(), Z0 = WIN_Z - .1, X0 = LEFT_X - .1;
  const off = (x, z) => x > X0 ? Z0 - z : z < Z0 ? Math.hypot(Z0 - z, X0 - x) : X0 - x;      // how far out from the glass (the room is a corner: glass in front, glass on the left)
  // THE MOON'S VIEW: every frame or so the plants, as they sway, are drawn from where the moon is. That picture is the shadow: it cuts the rays in the
  // fog outside, in the room, and the light on the floor. .r = something is in the way (with mipmaps, so it can be read soft), its depth = how far down the ray
  const MS = low ? 1280 : 1536, moonT = new THREE.WebGLRenderTarget(MS, MS, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthTexture: new THREE.DepthTexture(MS, MS, THREE.UnsignedIntType) }), moon = new THREE.OrthographicCamera(-11, 11, 9, -9, 1, 60);
  { const c = new THREE.Vector3(-3.2, 1.6, -4.6), d = new THREE.Vector3(...FLOOD.d); moon.position.copy(c).addScaledVector(d, -30); moon.up.set(0, 1, 0); moon.lookAt(c); moon.updateMatrixWorld(); }
  const moonVP = new THREE.Matrix4().multiplyMatrices(moon.projectionMatrix, moon.matrixWorldInverse.copy(moon.matrixWorld).invert());
  // noise, as a volume: the fog, the holes in the canopy, bark, mud
  const NS = 48, nd = new Uint8Array(NS ** 3); for (let i = 0; i < nd.length; i++) nd[i] = R() * 255;
  const n3d = new THREE.Data3DTexture(nd, NS, NS, NS); n3d.format = THREE.RedFormat; n3d.minFilter = n3d.magFilter = THREE.LinearFilter; n3d.wrapS = n3d.wrapT = n3d.wrapR = THREE.RepeatWrapping; n3d.unpackAlignment = 1; n3d.needsUpdate = true;
  const U = { T: { value: 0 }, n3d: { value: n3d }, leaf: { value: sheet.tex }, moonD: { value: moonT.depthTexture }, moonVP: { value: moonVP } };
  const LIGHT = SKY + /* glsl */`
    precision highp sampler3D; uniform float T; uniform sampler3D n3d; const vec3 MD = ${v3(FLOOD.d)}, MC = ${v3(FLOOD.c.map(a => a * .55))};
    float v(vec3 p){ return texture(n3d, p / 48.).r; }
    uniform sampler2D moonD; uniform mat4 moonVP;
    // does the moon get through the leaves to this point? Their real shadow near the house, thicker and thinner patches of canopy above that
    float open(vec3 p){ vec2 h = p.xz - MD.xz * ((p.y - 15.) / MD.y); float o = .30 + .85 * smoothstep(.40, .62, v(vec3(h * .30, 3.5)) * .7 + v(vec3(h * .95, 9.5)) * .3);
      vec3 q = (moonVP * vec4(p, 1.)).xyz * .5 + .5; return q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. ? o * .5 : o * step(q.z - .0011, textureLod(moonD, q.xy, 0.).r); }
    // what a wet, dark thing in there looks like: fog light from above and around, moonlight, moonlight through the leaf, a wet shine
    vec3 wet(vec3 alb, vec3 p, vec3 n, vec3 V, float thin, float gloss){
      float deep = mix(.30, 1., smoothstep(-.5, 7., p.y)), m = open(p); vec3 a = sky(n) * 1.25 * deep * PI_; float d = -dot(n, MD);
      vec3 c = alb * (a + MC * m * (max(d, 0.) + thin * max(-d, 0.) * .9)) / PI_, Rr = reflect(-V, n), H = normalize(V - MD); float f = .035 + .6 * pow(1. - max(dot(n, V), 0.), 5.);
      return c + (sky(Rr) * 1.3 * deep * f + MC * m * pow(max(dot(n, H), 0.), 160.) * smoothstep(.45, .7, v(p * 37.)) * .22) * gloss; }`.replaceAll('PI_', '3.14159');
  const ground = (x, z) => -.42 + .30 * Math.sin(x * .37 + z * .21) * Math.sin(z * .29 - x * .13) + .14 * Math.sin(x * 1.1 + 2.) * Math.sin(z * .9) + .018 * Math.max(0, off(x, z) - 4) + .012 * Math.abs(x);

  // ---- wood: trunks, buttresses, lianas, in one mesh
  const P = [], K = [], UV = [], I = [];
  function tube(path, rad, sides, kind) {
    const o = P.length / 3, n = path.length; let len = 0;
    for (let i = 0; i < n; i++) { const p = path[i], a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, n - 1)], t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(Math.abs(t.y) > .9 ? 1 : 0, Math.abs(t.y) > .9 ? 0 : 1, 0).cross(t).normalize(), w = t.clone().cross(u); if (i) len += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      for (let k = 0; k <= sides; k++) { const g = k / sides * 6.2832, r = rad(i / (n - 1), g, p); P.push(p[0] + (u.x * Math.cos(g) + w.x * Math.sin(g)) * r, p[1] + (u.y * Math.cos(g) + w.y * Math.sin(g)) * r, p[2] + (u.z * Math.cos(g) + w.z * Math.sin(g)) * r); UV.push(k / sides, len); K.push(kind); if (i < n - 1 && k < sides) { const q = o + i * (sides + 1) + k; I.push(q, q + 1, q + sides + 2, q, q + sides + 2, q + sides + 1); } } }
  }
  const trees = [], leaves = [];                                             // leaf: x y z kind | width length bend fold | yaw pitch phase tint
  const put = (x, y, z, kind, w, l, bend, fold, yaw, pitch, tint = R()) => leaves.push([x, y, z, kind, w, l, bend, fold, yaw, pitch, R() * 6.28, tint]);
  function tree(x, z, r, big) {
    const g0 = ground(x, z), lx = rr(-.05, .05), lz = rr(-.05, .05), ph = R() * 6.28, H = 25, ribs = big ? 5 + (R() * 3 | 0) : 4, fl = big ? rr(2.2, 3.4) : rr(.5, 1.2), path = []; for (let i = 0; i <= 22; i++) { const h = Math.pow(i / 22, 1.7) * H; path.push([x + lx * h + Math.sin(h * .3 + ph) * .10, g0 - .4 + h, z + lz * h + Math.cos(h * .27 + ph) * .10]); }
    tube(path, (t, a, p) => { const h = p[1] - g0, e = Math.exp(-Math.max(h, 0) / (big ? 1.25 : .6)), rib = Math.pow(.5 + .5 * Math.cos(a * ribs + Math.sin(h * .8 + ph) * .25 + ph), 2.4); return r * (1 - t * .45) * (1 + fl * e * (.12 + rib)) * (1 + .05 * Math.sin(a * 3 + h * 1.3 + ph)); }, low ? 20 : 34, 0);
    trees.push([x, z, r, g0]);
    // things growing ON it: climbing leaves, a bird's nest fern or two
    const near = off(x, z) < 12; if (near) { const n = big ? 26 : 12; for (let i = 0; i < n; i++) { const h = rr(.6, 6.5), a = rr(0, 6.28), q = r * (1.05 + (big ? .7 : .2) * Math.exp(-h / 1.2)); put(x + lx * h + Math.sin(a) * q, g0 + h, z + lz * h + Math.cos(a) * q, 2, rr(.3, .62), rr(.4, .8), rr(.5, 1.3), .2, a, rr(1.1, 2.0)); }
      if (R() < .75) { const h = rr(2.4, 5), a = rr(-1.2, 1.2); for (let i = 0; i < 9; i++) put(x + Math.sin(a) * r, g0 + h, z + Math.cos(a) * r, i % 2 ? 6 : 3, .7, rr(.8, 1.3), rr(1.0, 1.8), .1, a + rr(-1.5, 1.5), rr(.3, .9)); } }
    // its crown, low enough that you see the underside
    for (let i = 0; i < 16; i++) { const h = rr(5.5, 17), a = R() * 6.28, q = rr(.6, 4.2); put(x + Math.sin(a) * q, g0 + h, z + Math.cos(a) * q, R() < .55 ? 5 : 4, rr(1.8, 3.4), rr(1.8, 3.4), rr(-.4, .9), .1, R() * 6.28, rr(.6, 2.4)); }
  }
  tree(-3.6, -8.9, .40, false); tree(4.6, -9.5, .72, true); tree(-9.7, -2.6, .60, true); tree(.7, -11.6, .5, true); tree(8.8, -8.3, .36, false); tree(-8.4, -7.9, .22, false); tree(-1.4, -10.4, .15, false); tree(-8.6, .9, .24, false); tree(-12.6, -7.4, .5, true);
  for (let i = 0; i < 1500 && trees.length < 46; i++) { const x = rr(-25, 17), z = rr(-24, 7), d = off(x, z); if (d < 3.4 || d > 18 || R() > Math.exp(-d / 12)) continue; if (trees.some(t => Math.hypot(t[0] - x, t[1] - z) < 2.5 + t[2])) continue; tree(x, z, Math.pow(R(), 2) * .5 + .11, R() < .25); }
  // lianas: hung between trunks, or straight down out of the dark, with a slow twist
  for (let i = 0; i < 46; i++) {
    const a = trees[R() * Math.min(trees.length, 26) | 0], b = trees[R() * Math.min(trees.length, 26) | 0], path = [], r = rr(.012, .045), ph = R() * 6.28;
    if (R() < .45 && a !== b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 13) { const h0 = rr(5, 12), h1 = rr(5, 12), sag = rr(2.5, 7); for (let k = 0; k <= 26; k++) { const t = k / 26; path.push([a[0] + (b[0] - a[0]) * t + Math.sin(t * 19 + ph) * .06, h0 + (h1 - h0) * t - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t + Math.cos(t * 17 + ph) * .06]); } if (path.some(p => off(p[0], p[2]) < .4)) continue; }
    else { const side = R() < .4, q0 = 1 + Math.pow(R(), 1.6) * 9, x = side ? X0 - q0 : rr(-9, 9), z = side ? rr(-9, 3) : Z0 - q0, y1 = R() < .4 ? ground(x, z) : rr(.8, 3.6); for (let k = 0; k <= 24; k++) { const t = k / 24, h = 14 + (y1 - 14) * t; path.push([x + Math.sin(h * .55 + ph) * .16 + Math.sin(h * 3.1 + ph) * r * 1.4, h, z + Math.cos(h * .47 + ph) * .16 + Math.cos(h * 3.1 + ph) * r * 1.4]); } }
    tube(path, () => r, 6, 1); if (R() < .55) for (let k = 3; k < path.length; k += 2) if (path[k][1] < 9) put(path[k][0], path[k][1], path[k][2], R() < .5 ? 7 : 4, rr(.4, .8), rr(.5, 1.3), .1, .1, R() * 6.28, rr(2.5, 3.1));
  }
  // ---- plants
  const rosette = (x, z, kind, n, len, wid, p0, p1, b0, b1, lift = 0) => { const y = ground(x, z) + lift, a0 = R() * 6.28; for (let i = 0; i < n; i++) { const l = len * rr(.7, 1.12), t = rr(0, 1); put(x + rr(-.06, .06), y + rr(0, .1), z + rr(-.06, .06), kind, l * wid, l, b0 + (b1 - b0) * R(), .22, a0 + i * 2.4 + rr(-.3, .3), p0 + (p1 - p0) * t); } };
  const banana = (x, z, k = 1) => { const y = ground(x, z), h = rr(.7, 1.5) * k; tube([[x, y - .2, z], [x + .03, y + h * .5, z], [x, y + h, z]], t => .10 * k * (1 - t * .35), 9, 2); rosette(x, z, 0, 8, 2.5 * k, .40, .15, .85, .5, 1.35, h - .1); };
  const palm = (x, z, k = 1) => rosette(x, z, 1, 12, 2.3 * k, .62, .2, 1.15, .6, 1.4, .1), fern = (x, z, k = 1) => rosette(x, z, 3, 11, 1.05 * k, .72, .45, 1.2, .7, 1.5), mons = (x, z, k = 1) => { const y = ground(x, z); for (let i = 0; i < 9; i++) { const a = R() * 6.28, h = rr(.45, 1.35) * k, q = rr(.1, .55) * k, X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q; tube([[x, y, z], [x + (X - x) * .4, y + h * .65, z + (Z - z) * .4], [X, y + h, Z]], () => .011, 4, 2); put(X, y + h, Z, 2, rr(.5, .85) * k, rr(.6, .95) * k, rr(.3, .8), .16, a, rr(1.25, 1.9)); } };
  // the frame: big leaves right against the glass at both sides and along the bottom, the middle left open to look INTO the fog
  banana(-5.2, -7.6, 1.0); banana(6.3, -7.4, 1.1); palm(-3.2, -7.3, .75); palm(4.3, -7.1, .85); mons(5.5, -6.5, 1.05); mons(2.9, -6.6, .7); mons(-2.4, -6.7, .62); fern(-1.2, -6.75, .75); fern(1.5, -6.8, .85); fern(.2, -7.3, .8); fern(-4.6, -6.5, .9); fern(3.8, -6.5, .8);
  mons(-7.2, -6.4, .9); banana(-8.3, -4.3, 1.05); fern(-7.2, -4.9, .9); mons(-7.3, -2.9, .95); fern(-7.1, -1.7, .8); palm(-7.8, -.6, .8); mons(-7.3, .5, .9); fern(-7.2, -3.8, .7); banana(-8.6, 2.0, 1.1);
  for (let i = 0; i < 34; i++) { const side = i % 5 > 2, t = R(), x = side ? X0 - .25 - R() * .7 : -6.2 + t * 12.6, z = side ? -5.4 + t * 6.6 : Z0 - .25 - R() * .7, e = side ? t : Math.abs(x) / 6.4; put(x, 4.6 + R() * .4, z, [7, 7, 4, 0, 1][R() * 5 | 0], rr(.5, 1), .45 + e * .9 + R() * .5, rr(-.1, .5), .1, (side ? -1.57 : 3.14) + rr(-.9, .9), rr(2.3, 3.05)); }      // hanging off the roof edge: these cut the light
  for (let i = 0, k = 0, n = 270; i < 6000 && k < n; i++) {
    const x = rr(-22, 15), z = rr(-21, 6), d = off(x, z), q = R(), mid = x > -5 && Math.abs(x + .6) < (z > -10.5 ? 2.4 : 1.4); if (d < 1.1 || d > 15 || R() > Math.exp(-d / 6.5) || trees.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] * 1.6)) continue; k++;
    if (mid) { if (q < .5) fern(x, z, rr(.4, .7)); continue; }                 // an old path, nearly grown over
    if (q < .30) fern(x, z, rr(.7, 1.4)); else if (q < .52) palm(x, z, rr(.7, 1.35)); else if (q < .62) banana(x, z, rr(.8, 1.4)); else if (q < .74) mons(x, z, rr(.8, 1.4)); else if (q < .86) rosette(x, z, 6, 6, rr(.7, 1.2), .9, .1, .6, .3, .9); else if (d > 2.5) for (let m = 0; m < 6; m++) put(x + rr(-.7, .7), ground(x, z) + rr(.2, 2.4), z + rr(-.7, .7), R() < .6 ? 4 : 5, rr(.9, 1.7), rr(.9, 1.7), rr(-.2, .8), .1, R() * 6.28, rr(.2, 1.5));
  }
  const wood = new THREE.BufferGeometry(); wood.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wood.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); wood.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); wood.setIndex(I); wood.computeVertexNormals();
  const shadow = (geo, vs, fs) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; cast.add(m); };
  const add = (geo, vs, fs) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; scene.add(m); return m; };
  const KEEP = `if (W.z > ${Z0.toFixed(3)} && W.x > ${X0.toFixed(3)}) discard;`;                         // nothing pokes through the glass
  const WV = `uniform float T; attribute float k; varying vec3 W, N; varying vec2 G; varying float K; void main(){ W = position; if (k > .5 && k < 1.5) W.xz += vec2(sin(T * .8 + W.y * .35 + W.x), cos(T * .67 + W.y * .3 + W.z)) * .07 * smoothstep(13., 4., W.y); N = normal; G = uv; K = k; gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); }`;      // lianas swing
  shadow(wood, WV, `varying vec3 W; void main(){ ${KEEP} gl_FragColor = vec4(1.); }`);
  add(wood, WV, LIGHT + /* glsl */`varying vec3 W, N; varying vec2 G; varying float K;
    void main(){ ${KEEP} vec3 V = normalize(cameraPosition - W), n = normalize(N); if (dot(n, V) < 0.) n = -n; float d = length(cameraPosition - W), fine = smoothstep(16., 4., d);
      vec3 q = W * vec3(9., 1.5, 9.); float r = v(q) * .6 + v(q * 2.7) * .4, r2 = v(q + vec3(.35, 0., 0.)) * .6 + v(q * 2.7 + vec3(.9, 0., 0.)) * .4, r3 = v(q + vec3(0., 0., .35)) * .6 + v(q * 2.7 + vec3(0., 0., .9)) * .4;
      n = normalize(n + vec3(r - r2, (v(W * 7.) - .5) * .15, r - r3) * 2.4 * fine * step(K, .5));
      float moss = smoothstep(.42, .66, v(W * 1.7) * .6 + v(W * 6.1) * .4 + n.y * .35 - W.y * .018) * step(K, .5), run = smoothstep(.45, .75, v(vec3(W.x * 5., W.y * .35 + T * .22, W.z * 5.)));
      vec3 alb = K > 1.5 ? vec3(.050, .066, .040) : K > .5 ? vec3(.045, .042, .036) : mix(vec3(.075, .068, .060) * (.35 + 1.1 * r), vec3(.036, .056, .026) * (.5 + v(W * 23.)), moss);
      gl_FragColor = vec4(wet(alb, W, n, V, 0., K > 1.5 ? .8 : (.25 + .9 * run) * (1. - moss * .8)), 1.); }`);
  // ---- the floor: mud, litter, standing water
  const gg = new THREE.PlaneGeometry(60, 46, low ? 70 : 130, low ? 50 : 100).rotateX(-Math.PI / 2).translate(-8, 0, -14); { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i))); gg.computeVertexNormals(); }
  add(gg, `varying vec3 W, N; void main(){ W = position; N = normal; gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); }`, LIGHT + /* glsl */`varying vec3 W, N; void main(){ ${KEEP}
      vec3 V = normalize(cameraPosition - W), n = normalize(N); float a = v(W * 6.) * .5 + v(W * 17.) * .5, pud = smoothstep(.50, .60, v(vec3(W.xz * .55, 1.).xzy) * .7 + v(vec3(W.xz * 2.1, 5.).xzy) * .3 - W.y * .35 - .12), ring = v(vec3(W.x * 8., T * 5., W.z * 8.)) - .5;
      n = normalize(mix(n + vec3(v(W * 9.) - .5, 0., v(W * 9. + 20.) - .5) * 1.1, vec3(ring * .10, 1., -ring * .08), pud)); vec3 alb = mix(vec3(.040, .034, .026), vec3(.070, .058, .040), a) * (1. - .7 * pud);
      gl_FragColor = vec4(wet(alb, W, n, V, 0., mix(.35, 3.2, pud)), 1.); }`);
  // ---- all the leaves: one bent card each, swaying, twitching when a drop lands
  const lg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 2, low ? 5 : 7).translate(0, .5, 0)); leaves.sort((a, b) => off(a[0], a[2]) - off(b[0], b[2])); lg.instanceCount = leaves.length;      // near ones first: they hide the rest
  const ia = (n, a, b) => lg.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(leaves.flatMap(l => l.slice(a, b))), 4)); ia('aP', 0, 4); ia('aS', 4, 8); ia('aR', 8, 12);
  const LV = /* glsl */`uniform float T; attribute vec4 aP, aS, aR; varying vec3 W, N; varying vec2 G; varying vec3 C;
    void main(){ float s = position.y, x = position.x * 2., gust = .5 + .5 * sin(T * .62 + aP.x * .33 + aP.z * .27) * sin(T * .23 + aP.x * .11 - aP.z * .19), w = sin(T * (1.2 + aR.w * .8) + aR.z) * (.03 + .07 * gust) + (gust - .4) * .16 + sin(T * (5.5 + aR.w * 3.) + aR.z * 3.) * .022 * gust;      // gusts cross the jungle; leaves lean, sway, and flutter
      float hit = fract(T * (.16 + aR.w * .22) + aR.z), tw = exp(-hit * 9.) * sin(hit * 62.) * .16;                                         // a raindrop: the leaf dips and springs back
      float b = aS.z + (w + tw) * 1.6, p = aR.y + w, a = p + b * s, k = abs(b) < .02 ? .02 : b; vec2 q = vec2(cos(p) - cos(p + k * s), sin(p + k * s) - sin(p)) / k * aS.y;          // an arc: out, up
      float sy = sin(aR.x), cy = cos(aR.x); vec3 o = vec3(sy, 0., cy), r = vec3(cy, 0., -sy), t = o * sin(a) + vec3(0., cos(a), 0.), n = cross(r, t); float f = aS.w;
      W = aP.xyz + o * q.x + vec3(0., q.y, 0.) + r * (position.x * aS.x) - n * abs(x) * f * aS.x * .5; N = normalize(n + r * sign(x) * f * step(.01, abs(x))); G = (vec2(mod(aP.w, 4.), aP.w > 3.5 ? 0. : 1.) + vec2(position.x + .5, s) * .984 + .008) / vec2(4., 2.); C = vec3(aR.w, s, aP.w);
      gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); }`;
  shadow(lg, LV, /* glsl */`uniform sampler2D leaf; varying vec3 W; varying vec2 G; varying vec3 C; void main(){ ${KEEP} if (W.y > 4.9 && fract(C.x * 31.7) > .22) discard; if (texture2D(leaf, G, ${low ? '-1.3' : '-1.'}).a < .45) discard; gl_FragColor = vec4(1.); }`);      // the canopy is thinned, or no moon would get through at all
  add(lg, LV, LIGHT + /* glsl */`uniform sampler2D leaf; varying vec3 W, N; varying vec2 G; varying vec3 C;
    void main(){ ${KEEP} vec4 l = texture2D(leaf, G); vec2 z = fwidth(G) * vec2(textureSize(leaf, 0)); float lod = max(log2(max(z.x, z.y)), 0.); if (l.a * (1. + lod * .22) < .5) discard;
      vec3 V = normalize(cameraPosition - W), n = normalize(N); if (dot(n, V) < 0.) n = -n; float b = l.r / max(l.a, .01); n = normalize(n + vec3(v(W * 11.) - .5, v(W * 11. + 9.) - .5, 0.) * .35);
      vec3 alb = mix(vec3(.038, .072, .034), vec3(.074, .098, .038), C.x) * (b * b * 3.4) * (C.z > 3.5 && C.z < 5.5 ? .7 : 1.); alb = mix(alb, vec3(.085, .066, .036) * b, step(.93, fract(C.x * 17.)));      // some are dying
      gl_FragColor = vec4(wet(alb, W, n, V, .8, C.z > 3.5 && C.z < 5.5 ? .5 : 1.), 1.); }`);

  // ---- THE FOG: a real volume, marched once per pixel of the small picture
  const raw = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const CU = { ...U, col: { value: raw.texture }, dep: { value: raw.depthTexture }, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() } };
  const cm = new THREE.ShaderMaterial({ uniforms: CU, depthTest: false, depthWrite: false, defines: { N: low ? 14 : 36 }, vertexShader: `varying vec2 Q; void main(){ Q = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: LIGHT + /* glsl */`
    uniform sampler2D col, dep; uniform mat4 inv; uniform vec3 eye; varying vec2 Q;
    float dens(vec3 p){ vec3 q = p * vec3(.42, .62, .42) + vec3(T * .10, -T * .015, T * .045); float a = v(q), f = a * .55 + v(q * 2.3 + 7.) * .30 + v(q * 5.3 + vec3(3., T * .09, 9.)) * .15, bank = v(p * vec3(.13, .10, .13) + vec3(T * .05, 0., T * .02));
      float lowk = exp(-max(p.y + .4, 0.) * .42); return .20 + .30 * smoothstep(.30, .72, bank) * (.35 + 1.3 * smoothstep(.3, .75, f)) + .34 * lowk * smoothstep(.34, .70, f * .7 + bank * .3); }      // so thick that 15 feet out things are nearly gone; banks drift through it, a layer lies on the ground
    void main(){
      vec4 e = inv * vec4(Q * 2. - 1., texture2D(dep, Q).r * 2. - 1., 1.); vec3 d = e.xyz / e.w - eye; float L = min(length(d), ${FAR}.); d = normalize(d); float t0 = min(d.z < -.001 ? (${Z0.toFixed(3)} - eye.z) / d.z : 1e3, d.x < -.001 ? (${X0.toFixed(3)} - eye.x) / d.x : 1e3); if (L <= t0) { gl_FragColor = vec4(texture2D(col, Q).rgb, 1.); return; }
      float j = fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))), tr = 1., pt = t0, mu = dot(d, -MD), ph = .55 + 1.9 * pow(max(mu * .5 + .5, 0.), 6.); vec3 s = vec3(0.);
      for (int i = 0; i < N; i++) { float x = (float(i) + j) / float(N), t = t0 + (L - t0) * x * (.10 + .90 * x), dt = t - pt; pt = t; if (tr < .015) break; vec3 p = eye + d * t; float k = dens(p), a = 1. - exp(-k * dt);
        vec3 c = sky(vec3(0., 1., 0.)) * mix(.42, 1.12, smoothstep(-.5, 8., p.y)) * (.75 + .5 * v(p * .3 + 11.)) + MC * open(p) * ph * .17; s += tr * a * c; tr *= 1. - a; }
      s += tr * step(${FAR - 1}., L) * sky(d); gl_FragColor = vec4(texture2D(col, Q).rgb * (L >= ${FAR}. ? 0. : tr) + s, 1.); }` });
  const cs = new THREE.Scene(), cc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cm); cq.frustumCulled = false; cs.add(cq);
  return { moon: moonT.texture, moonVP, light(r, t) { U.T.value = t; r.setRenderTarget(moonT); r.clear(); r.render(cast, moon); }, count: leaves.length, size: (w, h) => raw.setSize(w, h), draw(r, cam, out, t) { U.T.value = t; r.setRenderTarget(raw); r.clear(); r.render(scene, cam); CU.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); CU.eye.value.copy(cam.position); r.setRenderTarget(out); r.render(cs, cc); } };
}
