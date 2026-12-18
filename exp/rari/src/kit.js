// Shared drawing kit for the night count: seeded random, canvas textures, cached materials, small mesh helpers.
// Everything is grey: the camera sees no colour.
import * as THREE from 'three';
export { THREE };

let seed = 90210;
export const reseed = s => { seed = s; };
export const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = a => a[(rnd() * a.length) | 0];
export const g = v => `rgb(${v | 0},${v | 0},${v | 0})`;

export function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function speckle(x, w, h, n, lo, hi, s = 2) { for (let i = 0; i < n; i++) { x.fillStyle = g(rr(lo, hi)); x.fillRect(rnd() * w, rnd() * h, rr(1, s), rr(1, s)); } }
function streaks(x, w, h, n, a = .2) { for (let i = 0; i < n; i++) { const px = rnd() * w, len = rr(h * .2, h * .8), gr = x.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(px, rr(0, h * .3), rr(2, 7), len); } }

/* one sash window, drawn into a facade sheet */
function sash(x, px, py, w, h, o = {}) {
  const lit = o.lit;
  x.fillStyle = g(o.frame ?? 205); x.fillRect(px - 3, py - 3, w + 6, h + 6);                         // casing
  if (o.lintel) { x.fillStyle = g(o.lintel); x.fillRect(px - 7, py - 12, w + 14, 9); x.fillRect(px - 6, py + h + 3, w + 12, 5); }
  const gr = x.createLinearGradient(0, py, 0, py + h);
  if (lit) { gr.addColorStop(0, g(235)); gr.addColorStop(1, g(170)); } else { gr.addColorStop(0, g(30)); gr.addColorStop(1, g(12)); }
  x.fillStyle = gr; x.fillRect(px, py, w, h);
  if (lit && rnd() < .6) { x.fillStyle = g(110); x.fillRect(px, py, w * rr(.2, .45), h); }                  // a curtain
  if (!lit) { x.fillStyle = 'rgba(255,255,255,.06)'; x.beginPath(); x.moveTo(px, py + h * .7); x.lineTo(px + w, py + h * .2); x.lineTo(px + w, py + h * .45); x.lineTo(px, py + h * .95); x.fill(); }
  x.fillStyle = g(o.frame ?? 205); const nx = o.nx ?? 3, ny = o.ny ?? 4;
  for (let i = 1; i < nx; i++) x.fillRect(px + w * i / nx - .7, py, 1.4, h);
  for (let i = 1; i < ny; i++) x.fillRect(px, py + h * i / ny - .7, w, i === ny / 2 ? 3 : 1.4);
  if (o.shutter) { x.fillStyle = g(o.shutter); for (const sx of [px - 5 - w * .42, px + w + 5]) { x.fillRect(sx, py - 2, w * .42, h + 4); x.fillStyle = 'rgba(0,0,0,.35)'; for (let k = 0; k < 9; k++) x.fillRect(sx + 2, py + k * (h / 9) + 2, w * .42 - 4, 1.5); x.fillStyle = g(o.shutter); } }
  if (o.arch) { x.fillStyle = g(o.frame ?? 205); x.beginPath(); x.arc(px + w / 2, py, w / 2 + 3, Math.PI, 0); x.fill(); x.fillStyle = lit ? g(220) : g(22); x.beginPath(); x.arc(px + w / 2, py, w / 2, Math.PI, 0); x.fill(); }
}
/* A facade sheet = 4 bays by 3 floors of one wall type, a few windows lit. Tiled across a wall by bay and floor count. */
const W = 512, H = 432, BW = W / 4, FH = H / 3;
function wallBase(x, type) {
  if (type === 'brick') { x.fillStyle = g(62); x.fillRect(0, 0, W, H); for (let r = 0; r < H / 6; r++) for (let c = -1; c < W / 14; c++) { x.fillStyle = g(rr(78, 112)); x.fillRect(c * 14 + (r % 2 ? 7 : 0) + 1, r * 6 + 1, 12.4, 4.4); } speckle(x, W, H, 1500, 50, 110); streaks(x, W, H, 16); }
  else if (type === 'clap' || type === 'white') { const b = type === 'white' ? 226 : 150; x.fillStyle = g(b); x.fillRect(0, 0, W, H); for (let r = 0; r < H / 7; r++) { x.fillStyle = g(b - 46); x.fillRect(0, r * 7, W, 1.3); x.fillStyle = `rgba(255,255,255,.08)`; x.fillRect(0, r * 7 + 1.3, W, 1); } speckle(x, W, H, 700, b - 40, b + 14); streaks(x, W, H, 10, .12); }
  else if (type === 'stone') { x.fillStyle = g(120); x.fillRect(0, 0, W, H); for (let r = 0; r < H / 18; r++) for (let c = -1; c < W / 36; c++) { x.fillStyle = g(rr(118, 158)); x.fillRect(c * 36 + (r % 2 ? 18 : 0) + 1, r * 18 + 1, 34, 16); } speckle(x, W, H, 2400, 96, 160); streaks(x, W, H, 12, .16); }
  else if (type === 'concrete') { x.fillStyle = g(128); x.fillRect(0, 0, W, H); speckle(x, W, H, 4200, 100, 150); for (let c = 0; c < 16; c++) { x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(c * 32, 0, 2, H); } for (let r = 0; r < 6; r++) { x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, r * 72, W, 2); } streaks(x, W, H, 22, .22); }
  else { x.fillStyle = g(88); x.fillRect(0, 0, W, H); speckle(x, W, H, 2000, 70, 110); }
}
const sheets = new Map();
export function facade(type, variant = 0) {
  const k = type + variant; if (sheets.has(k)) return sheets.get(k);
  const t = tex(W, H, x => {
    wallBase(x, type === 'shop' ? 'brick' : type);
    for (let f = 0; f < 3; f++) for (let b = 0; b < 4; b++) {
      const cx = b * BW + BW / 2, top = f * FH, lit = rnd() < .09;
      if (type === 'brick') sash(x, cx - 21, top + 34, 42, 80, { lit, lintel: 190, frame: 215 });
      else if (type === 'clap') sash(x, cx - 19, top + 36, 38, 76, { lit, shutter: 40, frame: 220 });
      else if (type === 'white') sash(x, cx - 20, top + 40, 40, 84, { lit, frame: 240, arch: true, ny: 5 });
      else if (type === 'stone') sash(x, cx - 20, top + 34, 40, 86, { lit, frame: 70, arch: f === 2, nx: 2 });
      else if (type === 'concrete') { x.fillStyle = g(lit ? 200 : 16); x.fillRect(cx - 44, top + 44, 88, 64); x.fillStyle = g(60); x.fillRect(cx - 1, top + 44, 2, 64); x.fillRect(cx - 44, top + 44, 88, 3); }
      else sash(x, cx - 21, top + 34, 42, 80, { lit, lintel: 190, frame: 215 });
    }
    if (type === 'brick' || type === 'stone') { x.fillStyle = 'rgba(255,255,255,.12)'; for (let f = 1; f < 3; f++) x.fillRect(0, f * FH - 3, W, 5); }   // string course
  });
  sheets.set(k, t); return t;
}
export const T = {};
export function makeTextures() {
  T.asphalt = tex(256, 256, (x, w, h) => { x.fillStyle = g(46); x.fillRect(0, 0, w, h); speckle(x, w, h, 6000, 26, 78);
    x.strokeStyle = g(18); x.lineWidth = 1.2; for (let i = 0; i < 8; i++) { x.beginPath(); let px = rnd() * w, py = rnd() * h; x.moveTo(px, py); for (let k = 0; k < 9; k++) { px += rr(-22, 22); py += rr(-22, 22); x.lineTo(px, py); } x.stroke(); }
    x.fillStyle = g(64); for (let i = 0; i < 4; i++) x.fillRect(rnd() * w, rnd() * h, rr(20, 60), rr(14, 40)); });
  T.brickwalk = tex(128, 128, (x, w, h) => { x.fillStyle = g(54); x.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { x.fillStyle = g(rr(84, 122)); const hz = (r + c) % 2; x.fillRect(c * 16 + 1, r * 8 + 1, hz ? 14 : 14, 6); } speckle(x, w, h, 500, 50, 110); });   // Providence's brick sidewalks
  T.stonewalk = tex(128, 128, (x, w, h) => { x.fillStyle = g(126); x.fillRect(0, 0, w, h); speckle(x, w, h, 1800, 100, 148); x.fillStyle = g(62); x.fillRect(0, 0, w, 2); x.fillRect(0, 0, 2, h); });
  T.grass = tex(128, 128, (x, w, h) => { x.fillStyle = g(80); x.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { x.strokeStyle = g(rr(62, 150)); const px = rnd() * w, py = rnd() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + rr(-2, 2), py - rr(2, 6)); x.stroke(); } });
  T.brick = tex(128, 128, (x, w, h) => { x.fillStyle = g(62); x.fillRect(0, 0, w, h); for (let r = 0; r < 22; r++) for (let c = -1; c < 10; c++) { x.fillStyle = g(rr(78, 114)); x.fillRect(c * 14 + (r % 2 ? 7 : 0) + 1, r * 6 + 1, 12.4, 4.4); } speckle(x, w, h, 300, 50, 110); });
  T.roof = tex(128, 128, (x, w, h) => { x.fillStyle = g(42); x.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = -1; c < 11; c++) { x.fillStyle = g(rr(34, 62)); x.fillRect(c * 12 + (r % 2 ? 6 : 0), r * 8, 11, 7); } });
  T.wood = tex(64, 64, (x, w, h) => { x.fillStyle = g(120); x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.strokeStyle = g(rr(86, 140)); x.beginPath(); const py = rnd() * h; x.moveTo(0, py); x.bezierCurveTo(20, py + rr(-5, 5), 44, py + rr(-5, 5), 64, py + rr(-3, 3)); x.stroke(); } });
  T.water = tex(128, 128, (x, w, h) => { x.fillStyle = g(14); x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${rr(.03, .2)})`; x.fillRect(rnd() * w, rnd() * h, rr(4, 22), 1); } });
  T.tile = tex(64, 64, (x, w, h) => { x.fillStyle = g(150); x.fillRect(0, 0, w, h); x.fillStyle = g(96); x.fillRect(0, 0, w, 2); x.fillRect(0, 0, 2, h); x.fillRect(32, 0, 2, h); x.fillRect(0, 32, w, 2); speckle(x, w, h, 200, 120, 170); });
  T.glow = tex(64, 64, x => { const r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.85)'); r.addColorStop(.45, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); });
  T.glow.wrapS = T.glow.wrapT = THREE.ClampToEdgeWrapping;
  T.sky = tex(8, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, g(40)); gr.addColorStop(.4, g(78)); gr.addColorStop(.6, g(128)); gr.addColorStop(1, g(128)); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
}
export function signTex(lines, bg = 30, fg = 225, w = 256, h = 64) {
  const t = tex(w, h, x => { x.fillStyle = g(bg); x.fillRect(0, 0, w, h); x.fillStyle = g(fg); x.textAlign = 'center'; x.textBaseline = 'middle';
    const fs = Math.min(h / lines.length * .74, 44); x.font = `700 ${fs}px Arial, Helvetica, sans-serif`;
    lines.forEach((s, i) => x.fillText(s, w / 2, h * (i + .5) / lines.length + 1, w - 12)); speckle(x, w, h, 200, bg, bg + 40); });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

const mats = new Map();
export function mat(map, v = 1, extra) { const k = (map ? map.uuid : '') + '|' + v + JSON.stringify(extra || 0); if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ map: map || null, color: new THREE.Color(v, v, v), ...extra })); return mats.get(k); }
export const lit = v => { const k = 'lit' + v; if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v) })); return mats.get(k); };
export function tiled(t, rx, ry, v = 1) { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return new THREE.MeshLambertMaterial({ map: c, color: new THREE.Color(v, v, v) }); }

export const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 12), SPH = new THREE.SphereGeometry(1, 16, 12), PLANE = new THREE.PlaneGeometry(1, 1), CONE = new THREE.ConeGeometry(1, 1, 10);
export function box(p, x, y, z, w, h, d, m, ry = 0) { const o = new THREE.Mesh(BOX, m); o.position.set(x, y + h / 2, z); o.scale.set(w, h, d); o.rotation.y = ry; p.add(o); return o; }
export function cyl(p, x, y, z, r, h, m, r2) { const o = new THREE.Mesh(CYL, m); o.position.set(x, y + h / 2, z); o.scale.set(r, h, r2 || r); p.add(o); return o; }
export function ball(p, x, y, z, sx, sy, sz, m) { const o = new THREE.Mesh(SPH, m); o.position.set(x, y, z); o.scale.set(sx, sy ?? sx, sz ?? sx); p.add(o); return o; }
export function cone(p, x, y, z, r, h, m) { const o = new THREE.Mesh(CONE, m); o.position.set(x, y + h / 2, z); o.scale.set(r, h, r); p.add(o); return o; }
export function quad(p, x, y, z, w, h, ry, m) { const o = new THREE.Mesh(PLANE, m); o.position.set(x, y, z); o.scale.set(w, h, 1); o.rotation.y = ry; p.add(o); return o; }
export function glow(p, x, y, z, s, op = 1) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, blending: THREE.AdditiveBlending, depthWrite: false, opacity: op })); o.position.set(x, y, z); o.scale.set(s, s, 1); p.add(o); return o; }
export function lines(p, pts, v = .6) { const o = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: new THREE.Color(v, v, v) })); p.add(o); return o; }
/* a tapered limb between two points */
export function limb(p, a, b, r0, r1, m) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, 8), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); p.add(o); return o; }
