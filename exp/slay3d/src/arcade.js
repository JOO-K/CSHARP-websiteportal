// Two arcade cabinets against the back wall, and the screen you play them on. The cabinets are simple shapes
// built here, each with a curved tube showing the REAL game: a snapshot of its title screen while nobody plays,
// the live picture while somebody does. Walking up and pressing E opens the machine: the game runs on its own
// small canvas (arcade-blackjack.js / arcade-shooter.js: title, start(host, opts), stop()) and is shown through
// a CRT shader: bulged glass, scanlines, a shadow mask, dark corners, a glare.
import { ARCADE } from './world.js';
let T, cam, propMat, el = null, host = null, game = null, openIdx = -1, hooks = {}, crt = null, raf = 0;
const LOGO = new URL('../tex/slayyyter-logo.png', import.meta.url).href, tubes = [];
const LOOK = { blackjack: { name: 'LUCKY SLAY 21', body: [0.03, 0.2, 0.09], trim: [0.85, 0.62, 0.08], glow: '#39ff6a', bg: '#06310f', ink: ['#c8202a', '#f6ecd0', '#f0c64a'], trimInk: '#b08a2c' }, shooter: { name: 'HOLLYWOOD HEARTBREAK', body: [0.05, 0.03, 0.06], trim: [1.0, 0.2, 0.55], glow: '#ff5fb3', bg: '#1a0620', ink: ['#f0308a', '#35dfe6', '#ffd23a'], trimInk: '#d42f80' } };
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------------------------------------------------------------- the cabinets
// Each machine is a real cabinet shape: two side boards cut to a profile with T-moulding round their edge, front
// panels set back between them, a control panel, a tube behind printed smoked glass, a light box for the marquee.
// Everything it is printed with (side art, overlays, legends, stickers) and everything 20 years in a bar did to it
// (chips, scuffs, burns, rings, sun fade) is painted once on one 1024 canvas per machine; the parts are merged by
// material, so a machine is five draw calls: laminate, hard gloss parts, lit parts, the tube, the glass.
const HW = 0.34, TH = 0.019, WI = HW - TH, ZS = 0.37, Y0 = 0.018, TW = 0.53, TTH = 0.3975, WW = 0.55, WH = 0.418, TD = 0.018;
const RECT = { side: [0, 0, 400, 1024], front: [404, 0, 316, 430], cp: [404, 434, 508, 170], bezel: [404, 608, 508, 416], marq: [724, 0, 300, 92], spk: [724, 96, 300, 40], top: [724, 140, 300, 60], btn: [724, 204, 300, 50], door: [724, 258, 150, 172] };
const SWN = ['black', 'void', 'steel', 'chrome', 'trim', 'board', 'rubber', 'ivory', 'c1', 'c2', 'c3', 'c4', 'c5', 'd2', 'd3', 'd4', 'l1', 'l2', 'l3', 'l4', 'l5', 'dead'];
const swCell = n => { const i = SWN.indexOf(n); return [918 + (i % 3) * 35, 436 + (i / 3 | 0) * 35]; };
const sw = n => { const c = swCell(n); return [c[0] + 9, c[1] + 9, 16, 16]; };
const sub = (r, fx, fy, fw, fh) => [r[0] + fx * r[2], r[1] + fy * r[3], fw * r[2], fh * r[3]];
// side profile as [z, y, corner radius], from the front foot up over the top and down the back; then where the panels between the sides sit
const SHAPE = {
  shooter: {
    side: [[0.30, Y0], [0.30, 0.84], [0.362, 0.915, 0.012], [0.362, 0.975, 0.012], [0.185, 1.04, 0.01], [0.075, 1.625, 0.012], [0.29, 1.665, 0.008], [0.325, 1.872, 0.014], [-0.10, 1.895, 0.02], [-0.355, 1.76, 0.02], [-0.355, Y0]],
    zf: 0.282, yu: 0.85, lip: [0.357, 0.922], cpA: [0.357, 0.966], g0: [0.1555, 1.0345], glen: 0.615, spk: [0.262, 1.682], m0: [0.27, 1.686], m1: [0.302, 1.862], t0: [0.302, 1.876], t1: [-0.10, 1.886], b0: [-0.345, 1.752], cy: 1.36, tilt: [0.11, 0.585],
  },
  blackjack: {
    side: [[0.285, Y0], [0.285, 0.79], [0.36, 0.87, 0.035], [0.36, 0.952, 0.02], [0.205, 0.985, 0.01], [0.095, 1.615, 0.012], [0.25, 1.64, 0.008], [0.25, 1.775, 0.006], [0.20, 1.822, 0.01], [-0.30, 1.822, 0.015], [-0.355, 1.76, 0.015], [-0.355, Y0]],
    zf: 0.267, yu: 0.80, lip: [0.355, 0.888], cpA: [0.355, 0.944], g0: [0.1774, 0.9802], glen: 0.655, spk: [0.225, 1.652], m0: [0.23, 1.66], m1: [0.23, 1.765], t0: [0.185, 1.812], t1: [-0.30, 1.812], b0: [-0.345, 1.752], cy: 1.36, tilt: [0.11, 0.63],
  },
};
const SHOOT_BTN = [[0.02, 0.03, 'SHOT', 'c2', 'd2'], [0.10, 0.006, 'BOMB', 'c3', 'd3'], [0.18, -0.004, 'FOCUS', 'c4', 'd4']];
const BJ_BTN = [[-0.15, 'BET', '#ffd21f', 'l1'], [-0.055, 'DEAL', '#3fe070', 'l2'], [0.04, 'HIT', '#ff4a3a', 'l3'], [0.135, 'STAND', '#f4f0e2', 'l4'], [0.23, 'DOUBLE', '#4a3312', 'dead']];
const F = (px, wt = 800) => `${wt} ${px}px 'DM Sans', sans-serif`;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const fillet = pts => { const out = []; pts.forEach((p, i) => { const r = p[2]; if (!r || !i || i === pts.length - 1) { out.push([p[0], p[1]]); return; } const a = pts[i - 1], b = pts[i + 1], da = [a[0] - p[0], a[1] - p[1]], db = [b[0] - p[0], b[1] - p[1]], la = Math.hypot(da[0], da[1]), lb = Math.hypot(db[0], db[1]), ra = Math.min(r, la * 0.45), rb = Math.min(r, lb * 0.45), s = [p[0] + da[0] / la * ra, p[1] + da[1] / la * ra], e = [p[0] + db[0] / lb * rb, p[1] + db[1] / lb * rb]; for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]); } }); return out; };
// ---- painting tools (x is always the 2D context, r a seeded random)
const speck = (x, w, h, n, a, r) => { for (let i = 0; i < n; i++) { const d = r() < 0.55; x.fillStyle = `rgba(${d ? '0,0,0' : '255,250,235'},${(a * r() * (d ? 1 : 0.6)).toFixed(3)})`; const s = 0.6 + r() * 2.2; x.fillRect(r() * w, r() * h, s, s); } };
const scuff = (x, x0, y0, w, h, n, col, r, len = 26, a = 0.3) => { x.save(); x.lineCap = 'round'; x.strokeStyle = col; for (let i = 0; i < n; i++) { const px = x0 + r() * w, py = y0 + r() * h, an = r() * 6.283, l = 3 + r() * len; x.globalAlpha = a * (0.25 + r() * 0.75); x.lineWidth = 0.4 + r() * 1.6; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(an) * l * 0.5 + (r() - 0.5) * 5, py + Math.sin(an) * l * 0.5 + (r() - 0.5) * 5, px + Math.cos(an) * l, py + Math.sin(an) * l); x.stroke(); } x.restore(); };
const blob = (x, cx, cy, rad, r, k = 0.4, n = 11) => { x.beginPath(); for (let i = 0; i < n; i++) { const an = i / n * 6.283, rr = rad * (1 - k + r() * k * 2); x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); } x.closePath(); };
const chip = (x, cx, cy, rad, r) => { x.fillStyle = '#d9d0bd'; blob(x, cx, cy, rad * 1.14, r, 0.35); x.fill(); x.fillStyle = '#5f4226'; blob(x, cx, cy, rad, r, 0.4); x.fill(); x.fillStyle = '#8a6740'; blob(x, cx + rad * 0.15, cy - rad * 0.1, rad * 0.55, r, 0.5); x.fill(); x.save(); x.translate(cx - rad * 0.8, cy - rad * 0.8); speck(x, rad * 1.6, rad * 1.6, rad * 2, 0.4, r); x.restore(); };
const ring = (x, cx, cy, rad, r, col = '70,42,18') => { x.save(); for (let i = 0; i < 6; i++) { const a0 = r() * 6.283; x.lineWidth = 1 + r() * 1.6; x.strokeStyle = `rgba(${col},${(0.14 + r() * 0.3).toFixed(2)})`; x.beginPath(); x.arc(cx + r() - 0.5, cy + r() - 0.5, rad + r() * 1.2, a0, a0 + 1 + r() * 2.8); x.stroke(); } x.restore(); };
const burn = (x, cx, cy, len, rot) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(1, 0.42); const gd = x.createRadialGradient(0, 0, 0, 0, 0, len); gd.addColorStop(0, 'rgba(8,5,3,.95)'); gd.addColorStop(0.45, 'rgba(50,28,10,.8)'); gd.addColorStop(0.8, 'rgba(130,90,40,.3)'); gd.addColorStop(1, 'rgba(130,90,40,0)'); x.fillStyle = gd; x.beginPath(); x.arc(0, 0, len, 0, 6.283); x.fill(); x.restore(); };
const tape = (x, cx, cy, w, h, rot) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = 'rgba(200,174,100,.5)'; x.beginPath(); x.moveTo(-w / 2, -h / 2); for (let i = 0; i <= 5; i++) x.lineTo(w / 2 + (i % 2 ? 2.5 : 0), -h / 2 + h * i / 5); for (let i = 5; i >= 0; i--) x.lineTo(-w / 2 - (i % 2 ? 2.5 : 0), -h / 2 + h * i / 5); x.fill(); x.fillStyle = 'rgba(60,45,20,.3)'; x.fillRect(-w / 2, -h / 2, w, 1); x.fillRect(-w / 2, h / 2 - 1, w, 1); x.restore(); };
const txt = (x, s, px, cx, cy, fill, o = {}) => { x.save(); x.translate(cx, cy); if (o.rot) x.rotate(o.rot); if (o.skew) x.transform(1, 0, o.skew, 1, 0, 0); if (o.sy) x.scale(1, o.sy); x.font = F(px, o.wt || 800); x.textAlign = o.align || 'center'; x.textBaseline = 'middle'; if (o.stroke) { x.lineJoin = 'round'; x.lineWidth = o.sw || 3; x.strokeStyle = o.stroke; x.strokeText(s, 0, 0, o.max); } x.fillStyle = fill; x.fillText(s, 0, 0, o.max); x.restore(); };
const sticker = (x, cx, cy, w, h, rot, bg, fg, lines, r) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(-w / 2 + 1, -h / 2 + 1.5, w, h); x.fillStyle = bg; x.fillRect(-w / 2, -h / 2, w, h); const lh = h / lines.length; lines.forEach((s, i) => txt(x, s, lh * 0.66, 0, (i - (lines.length - 1) / 2) * lh * 0.9, fg, { max: w - 6 })); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.moveTo(w / 2, -h / 2); x.lineTo(w / 2 - h * 0.3, -h / 2); x.lineTo(w / 2, -h / 2 + h * 0.3); x.fill(); x.translate(-w / 2, -h / 2); speck(x, w, h, w * h / 12, 0.3, r); x.restore(); };
const heart = (x, cx, cy, s) => { x.beginPath(); x.moveTo(cx, cy + s * 0.9); x.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.75, cy - s * 1.1, cx, cy - s * 0.35); x.bezierCurveTo(cx + s * 0.75, cy - s * 1.1, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9); x.closePath(); };
const star = (x, cx, cy, s, n = 5, inner = 0.42) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - 1.5708, rr = i % 2 ? s * inner : s; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); };
const suit = (x, k, cx, cy, s) => {   // 0 spade, 1 heart, 2 club, 3 diamond
  if (k === 1) { heart(x, cx, cy, s * 0.8); x.fill(); }
  else if (k === 3) { x.beginPath(); x.moveTo(cx, cy - s); x.lineTo(cx + s * 0.7, cy); x.lineTo(cx, cy + s); x.lineTo(cx - s * 0.7, cy); x.fill(); }
  else if (k === 0) { x.save(); x.translate(cx, cy); x.scale(1, -1); heart(x, 0, s * 0.1, s * 0.8); x.fill(); x.restore(); x.fillRect(cx - s * 0.1, cy + s * 0.2, s * 0.2, s * 0.8); }
  else { for (const [dx, dy] of [[0, -0.45], [-0.48, 0.2], [0.48, 0.2]]) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, s * 0.42, 0, 6.283); x.fill(); } x.fillRect(cx - s * 0.1, cy, s * 0.2, s); }
};
const palm = (x, bx, by, h, col, r) => { x.save(); x.strokeStyle = col; x.lineCap = 'round'; x.lineWidth = h * 0.04; x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + h * 0.12, by - h * 0.5, bx - h * 0.04, by - h); x.stroke(); const tx = bx - h * 0.04, ty = by - h; x.lineWidth = h * 0.032; for (let i = 0; i < 7; i++) { const a = -2.9 + i * 0.46 + (r() - 0.5) * 0.2, l = h * (0.3 + r() * 0.12); x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(tx + Math.cos(a) * l * 0.6, ty + Math.sin(a) * l * 0.6 - l * 0.25, tx + Math.cos(a) * l, ty + Math.sin(a) * l + l * 0.25); x.stroke(); } x.restore(); };
const rr = (x, X, Y, W, H, R) => { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); };
// print worn through to the metal under it
const bare = (x, cx, cy, rx, ry, r) => { x.save(); x.translate(cx, cy); x.scale(1, ry / rx); for (let i = 0; i < 10; i++) { const v = 62 + r() * 34 | 0; x.fillStyle = `rgba(${v},${v + 2},${v + 6},${(0.2 + r() * 0.28).toFixed(2)})`; blob(x, (r() - 0.5) * rx * 0.7, (r() - 0.5) * rx * 0.7, rx * (0.28 + r() * 0.42), r, 0.5, 13); x.fill(); } x.restore(); scuff(x, cx - rx, cy - ry, rx * 2, ry * 2, rx * 1.2, '#2c2d30', r, 10, 0.5); };

// the whole of one machine's print and wear
function paintAtlas(x, game, S, G) {
  const L = LOOK[game], bj = game === 'blackjack', r = rng(bj ? 7 : 19), [PK, CY, YL] = L.ink;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#0b0b0d'; x.fillRect(0, 0, 1024, 1024);
  const reg = (R, fn) => { x.save(); x.beginPath(); x.rect(R[0], R[1], R[2], R[3]); x.clip(); x.translate(R[0], R[1]); fn(R[2], R[3]); x.restore(); };
  // ---- side art, drawn for the side people see (the other gets the same print)
  reg(RECT.side, (w, h) => {
    const k = w / (2 * ZS), sp = (z, y) => [(bj ? z + ZS : ZS - z) * k, (1.9 - y) * h / 1.9];
    const path = () => { x.beginPath(); G.prof.forEach((p, i) => { const q = sp(p[0], p[1]); x[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); x.closePath(); };
    if (!bj) {
      x.fillStyle = '#141216'; x.fillRect(0, 0, w, h);
      x.save(); x.translate(w * 0.5, h * 0.52); x.rotate(-1.02); [[PK, -44, 46], [CY, 14, 11], [YL, 34, 5]].forEach(([c, o, t]) => { x.fillStyle = c; x.fillRect(-700, o, 1400, t); }); x.restore();
      x.save(); x.translate(w * 0.5, h * 0.9); x.rotate(-1.02); [[PK, 0, 14], [CY, 22, 5]].forEach(([c, o, t]) => { x.fillStyle = c; x.fillRect(-700, o, 1400, t); }); x.restore();
      palm(x, 318, 1010, 330, '#40206a', r); palm(x, 232, 1024, 210, '#2e1750', r);
      x.save(); x.translate(272, 300); x.rotate(-0.12);
      for (const s of [-1, 1]) { x.save(); x.translate(s * 6, s * 5); x.rotate(s * 0.07); x.beginPath(); x.moveTo(0, -130); [[10, -60], [-12, -30], [12, 5], [-8, 40], [4, 120]].forEach(p => x.lineTo(p[0], p[1])); x.lineTo(s * 220, 120); x.lineTo(s * 220, -130); x.closePath(); x.clip(); heart(x, 0, 0, 84); x.fillStyle = '#17121a'; x.fill(); x.lineWidth = 12; x.strokeStyle = PK; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#ffd9ec'; x.stroke(); x.restore(); }
      x.restore();
      for (let i = 0; i < 9; i++) { x.fillStyle = i % 3 ? YL : '#fff'; star(x, 150 + r() * 230, 120 + r() * 380, 4 + r() * 9, 4, 0.3); x.fill(); }
      txt(x, 'HOLLYWOOD', 60, 218, 640, PK, { skew: -0.2, stroke: '#141216', sw: 10, max: 320 }); txt(x, 'HEARTBREAK', 60, 212, 698, YL, { skew: -0.2, stroke: '#141216', sw: 10, max: 320 });
      txt(x, 'A PINK MOTEL AMUSEMENT', 13, 214, 742, '#e9e4ee', { wt: 700, max: 300 });
    } else {
      const gd = x.createLinearGradient(0, 0, 0, h); gd.addColorStop(0, '#12532f'); gd.addColorStop(1, '#0b3a20'); x.fillStyle = gd; x.fillRect(0, 0, w, h);
      x.lineJoin = 'round'; path(); x.strokeStyle = '#d2a93c'; x.lineWidth = 50; x.stroke(); path(); x.strokeStyle = '#0f4a2a'; x.lineWidth = 43; x.stroke(); path(); x.strokeStyle = '#d2a93c'; x.lineWidth = 34; x.stroke(); path(); x.strokeStyle = '#0e4527'; x.lineWidth = 31; x.stroke();
      x.save(); x.translate(178, 640); for (let i = 0; i < 28; i++) { x.rotate(6.283 / 28); x.fillStyle = 'rgba(232,190,70,.22)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-9, -230); x.lineTo(9, -230); x.fill(); } x.restore();
      txt(x, '21', 210, 184, 648, '#7c0f14', { max: 250 }); txt(x, '21', 210, 178, 640, '#f0c64a', { stroke: '#fff3c4', sw: 3, max: 250 });
      txt(x, 'LUCKY SLAY', 50, 180, 790, '#f6ecd0', { stroke: '#7c0f14', sw: 7, max: 290 });
      txt(x, 'DOUBLE OR NOTHING', 17, 180, 832, '#f0c64a', { max: 280 });
      [0, 1, 2, 3].forEach(i => { x.fillStyle = i % 2 ? '#c8202a' : '#f6ecd0'; suit(x, i, 70 + i * 50, 470 - i * 34, 19); });
    }
    // wear: grime in from the edges, what the floor mop left, scratches, chipped corners, a side the sun got at
    x.lineJoin = 'round'; for (const lw of [50, 28, 12]) { path(); x.strokeStyle = 'rgba(0,0,0,.14)'; x.lineWidth = lw; x.stroke(); }
    let gd = x.createLinearGradient(0, h - 110, 0, h); gd.addColorStop(0, 'rgba(60,52,40,0)'); gd.addColorStop(1, 'rgba(60,52,40,.6)'); x.fillStyle = gd; x.fillRect(0, h - 110, w, 110);
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(150,140,120,${(0.05 + r() * 0.1).toFixed(2)})`; const px = r() * w, hh = 12 + r() * 50; x.fillRect(px, h - 10 - hh, 1 + r() * 2.5, hh); }
    x.save(); x.beginPath(); x.rect(0, 0, w, h);
    if (bj) { const c = Math.cos(0.06), s = Math.sin(0.06), cx = 118, cy = 300; [[-42, -54], [-42, 54], [42, 54], [42, -54]].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](cx + p[0] * c - p[1] * s, cy + p[0] * s + p[1] * c)); x.closePath(); }
    x.clip('evenodd'); gd = x.createLinearGradient(0, 0, 0, h * 0.72); gd.addColorStop(0, `rgba(214,208,186,${bj ? 0.3 : 0.05})`); gd.addColorStop(1, 'rgba(214,208,186,0)'); x.fillStyle = gd; x.fillRect(0, 0, w, h); x.restore();
    if (bj) { tape(x, 82, 250, 30, 11, -0.7); tape(x, 158, 252, 28, 11, 0.8); tape(x, 120, 354, 26, 10, 0.05); }
    scuff(x, 0, h * 0.42, w, h * 0.58, 150, '#e2ddd2', r, 34, 0.34); scuff(x, 0, h * 0.3, w, h * 0.7, 90, '#000', r, 40, 0.4); scuff(x, 0, h * 0.82, w, h * 0.18, 120, '#cfc8ba', r, 22, 0.4);
    S.side.forEach((p, i) => { if (i > 7 || r() < 0.2) return; const q = sp(p[0], p[1]); chip(x, q[0] + (r() - 0.5) * 6, q[1] + (r() - 0.5) * 6, 4 + r() * 6, r); });
    for (const z of [S.side[0][0], -0.355]) { const q = sp(z, Y0); chip(x, q[0], q[1] - 3, 9 + r() * 6, r); }
    for (let i = 0; i < 7; i++) { const q = sp(S.side[0][0], 0.06 + r() * 0.75); chip(x, q[0] + (bj ? -2 : 2), q[1], 2 + r() * 4, r); }
    for (let i = 0; i < 6; i++) { const q = sp(-0.3 + r() * 0.55, Y0); chip(x, q[0], q[1] - 1, 3 + r() * 5, r); }
    speck(x, w, h, 9000, 0.11, r);
  });
  // ---- the panel below the controls
  reg(RECT.front, (w, h) => {
    const X = m => (m / (2 * WI) + 0.5) * w, Y = y => (1 - (y - Y0) / (S.yu - Y0)) * h;
    if (!bj) {
      x.fillStyle = '#131115'; x.fillRect(0, 0, w, h);
      for (const s of [-1, 1]) { x.save(); x.translate(w / 2 + s * 150, Y(0.56)); x.rotate(s * 0.62); x.fillStyle = PK; x.fillRect(-16, -400, 20, 800); x.fillStyle = CY; x.fillRect(10, -400, 6, 800); x.restore(); }
      txt(x, 'INSERT COIN', 19, w / 2, Y(0.735), YL, { max: 150 }); x.fillStyle = YL; x.beginPath(); x.moveTo(w / 2 - 9, Y(0.705)); x.lineTo(w / 2 + 9, Y(0.705)); x.lineTo(w / 2, Y(0.682)); x.fill();
      x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(X(-0.145), Y(0.64), X(0.145) - X(-0.145), Y(0.3) - Y(0.64));
      sticker(x, X(-0.235), Y(0.2), 52, 24, -0.08, '#efe24a', '#141414', ['TOKENS', 'ONLY'], r);
      x.save(); x.translate(X(0.235), Y(0.72)); x.fillStyle = '#e9e6df'; x.beginPath(); x.arc(0, 0, 15, 0, 6.283); x.fill(); x.fillStyle = PK; star(x, 0, 0, 11); x.fill(); x.restore();
      tape(x, X(0.22), Y(0.24), 36, 12, 0.07); tape(x, X(0.2), Y(0.31), 30, 12, -0.05);
    } else {
      const gd = x.createLinearGradient(0, 0, 0, h); gd.addColorStop(0, '#11502d'); gd.addColorStop(1, '#0b3a20'); x.fillStyle = gd; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#d2a93c'; x.lineWidth = 3; rr(x, 10, 10, w - 20, Y(0.27) - 10, 9); x.stroke(); x.lineWidth = 1.2; rr(x, 16, 16, w - 32, Y(0.27) - 22, 6); x.stroke();
      x.save(); x.translate(X(-0.02), Y(0.665)); x.scale(1, 0.5); x.fillStyle = '#c8202a'; star(x, 0, 0, 88, 16, 0.8); x.fill(); x.strokeStyle = '#f0c64a'; x.lineWidth = 3; x.stroke(); x.restore();
      txt(x, 'DOUBLE', 22, X(-0.02), Y(0.685), '#fff3c4', { max: 120 }); txt(x, 'OR NOTHING!', 16, X(-0.02), Y(0.645), '#f0c64a', { max: 120 });
      txt(x, 'INSERT BILLS', 10, X(0.19), Y(0.5), '#f6ecd0', { max: 60 }); txt(x, '$1  $5  $10  $20', 9, X(0.19), Y(0.48), '#f0c64a', { max: 60 });
      txt(x, 'TICKET OUT', 10, X(-0.19), Y(0.47), '#f6ecd0', { max: 60 });
      [0, 1, 2, 3].forEach(i => { x.fillStyle = i % 2 ? '#c8202a' : '#f6ecd0'; suit(x, i, X(-0.12 + i * 0.065), Y(0.335), 9); });
      x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(X(-0.17), Y(0.2), X(0.17) - X(-0.17), Y(0.09) - Y(0.2));
      sticker(x, X(-0.2), Y(0.58), 58, 26, 0.07, '#f3f0e6', '#b0151c', ['MUST BE 21', 'TO PLAY'], r);
      tape(x, X(0.1), Y(0.4), 40, 12, -0.06);
      x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 1.5; x.strokeRect(5, 5, w - 10, Y(0.24) - 5);
    }
    // kick plate: steel, booted for years
    const ky = Y(bj ? 0.085 : 0.125); x.fillStyle = '#44464a'; x.fillRect(0, ky, w, h - ky); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(0, ky, w, 1.5); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, ky - 2, w, 2);
    for (const m of [-0.29, -0.1, 0.1, 0.29]) { x.fillStyle = '#1c1d1f'; x.beginPath(); x.arc(X(m), ky + 8, 2.6, 0, 6.283); x.fill(); x.fillStyle = '#9a9ca0'; x.beginPath(); x.arc(X(m) - 0.6, ky + 7.4, 1.2, 0, 6.283); x.fill(); }
    scuff(x, 0, ky, w, h - ky, 160, '#0c0c0d', r, 46, 0.6); scuff(x, 0, ky, w, h - ky, 90, '#c9cbd0', r, 20, 0.5);
    const gd = x.createLinearGradient(0, h * 0.62, 0, h); gd.addColorStop(0, 'rgba(50,44,34,0)'); gd.addColorStop(1, 'rgba(50,44,34,.55)'); x.fillStyle = gd; x.fillRect(0, h * 0.62, w, h * 0.38);
    scuff(x, 0, h * 0.45, w, h * 0.55, 110, '#ddd8cc', r, 30, 0.34); scuff(x, 0, h * 0.2, w, h * 0.8, 70, '#000', r, 36, 0.4);
    for (let i = 0; i < 5; i++) chip(x, r() * w, ky - 2 - r() * 5, 2.5 + r() * 4, r);
    speck(x, w, h, 5000, 0.11, r);
  });
  // ---- control panel overlay: printed vinyl on steel
  reg(RECT.cp, (w, h) => {
    const k = w / (2 * WI), X = m => (m / (2 * WI) + 0.5) * w, Y = m => (m / G.cpL + 0.5) * h;
    if (!bj) {
      x.fillStyle = '#111013'; x.fillRect(0, 0, w, h);
      x.save(); x.translate(w * 0.5, h * 0.5); x.rotate(-0.16); x.fillStyle = PK; x.fillRect(-400, 28, 800, 13); x.fillStyle = CY; x.fillRect(-400, 45, 800, 4); x.restore();
      x.strokeStyle = PK; x.lineWidth = 3; rr(x, 7, 7, w - 14, h - 14, 10); x.stroke(); x.strokeStyle = CY; x.lineWidth = 1.3; rr(x, 12, 12, w - 24, h - 24, 7); x.stroke();
      const sx = X(-0.17), sy = Y(0); x.fillStyle = '#111013'; x.beginPath(); x.arc(sx, sy, 0.058 * k, 0, 6.283); x.fill(); x.strokeStyle = YL; x.lineWidth = 2; x.beginPath(); x.arc(sx, sy, 0.055 * k, 0, 6.283); x.stroke();
      for (let i = 0; i < 8; i++) { x.save(); x.translate(sx, sy); x.rotate(i * 0.7854); x.fillStyle = YL; x.beginPath(); x.moveTo(0, -0.05 * k); x.lineTo(-5, -0.038 * k); x.lineTo(5, -0.038 * k); x.fill(); x.restore(); }
      SHOOT_BTN.forEach(([bx, bz, name]) => { x.fillStyle = '#111013'; x.beginPath(); x.arc(X(bx), Y(bz), 0.031 * k, 0, 6.283); x.fill(); x.strokeStyle = PK; x.lineWidth = 2; x.beginPath(); x.arc(X(bx), Y(bz), 0.027 * k, 0, 6.283); x.stroke(); txt(x, name, 11, X(bx), Y(bz) + 0.04 * k, '#f2eef4', { max: 50 }); });
      txt(x, '1P START', 9, X(-0.275), Y(-0.07) + 19, '#f2eef4', { max: 46 }); txt(x, 'MOVE', 11, sx, Y(0) + 0.07 * k, '#f2eef4');
      txt(x, 'HOLLYWOOD HEARTBREAK', 12, X(0.12), Y(-0.078), PK, { skew: -0.2, max: 190 });
      bare(x, sx + 6, sy + 52, 48, 15, r); bare(x, X(0.035), Y(0.03) + 30, 34, 12, r); bare(x, X(0.25), h - 16, 40, 10, r);
      burn(x, X(0.07), h - 7, 17, 1.35); burn(x, X(-0.045), h - 5, 12, 1.75); burn(x, X(0.285), Y(0.02), 10, 0.4);
      ring(x, X(0.265), Y(-0.045), 0.034 * k, r); ring(x, X(-0.285), Y(0.045), 0.03 * k, r, '40,30,24');
    } else {
      x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(214,170,60,${(r() * 0.5).toFixed(2)})`; x.fillRect(r() * w, r() * h, 1.2, 1.2); }
      x.strokeStyle = '#d2a93c'; x.lineWidth = 3; rr(x, 7, 7, w - 14, h - 14, 12); x.stroke();
      BJ_BTN.forEach(([bx]) => { x.fillStyle = '#060607'; x.fillRect(X(bx) - 0.041 * k, Y(0.01) - 0.032 * k, 0.082 * k, 0.064 * k); });
      txt(x, 'CASH OUT', 9, X(-0.255), Y(0.012) + 24, '#f6ecd0', { max: 48 }); txt(x, 'PLAY RESPONSIBLY  ·  FOR AMUSEMENT ONLY', 9, X(0.04), Y(-0.066), '#d2a93c', { wt: 700, max: 300 });
      bare(x, X(-0.055), h - 22, 44, 12, r); bare(x, X(0.04), h - 20, 38, 11, r); bare(x, X(-0.15), h - 20, 26, 9, r);
      burn(x, X(0.2), h - 6, 16, 1.5); burn(x, X(-0.25), h - 6, 13, 1.2); burn(x, X(0.09), h - 4, 10, 1.9); ring(x, X(-0.265), Y(-0.045), 0.033 * k, r); ring(x, X(0.275), Y(-0.04), 0.03 * k, r, '40,30,24');
    }
    scuff(x, 0, 0, w, h, 150, '#d6d2ca', r, 18, 0.3); scuff(x, 0, h * 0.6, w, h * 0.4, 120, '#9b9da2', r, 12, 0.45); speck(x, w, h, 2600, 0.12, r);
  });
  // ---- the printed border of the monitor glass
  reg(RECT.bezel, (w, h) => {
    const wx = (1 - WW / (2 * WI)) / 2 * w, ww = WW / (2 * WI) * w, wy = (1 - (G.cl + WH / 2) / G.len) * h, wh = WH / G.len * h, by = wy + wh;
    x.fillStyle = '#070708'; x.fillRect(0, 0, w, h);
    if (!bj) {
      x.strokeStyle = PK; x.lineWidth = 2.5; rr(x, wx - 8, wy - 8, ww + 16, wh + 16, 22); x.stroke(); x.strokeStyle = CY; x.lineWidth = 1.2; rr(x, wx - 13, wy - 13, ww + 26, wh + 26, 26); x.stroke();
      txt(x, 'HOLLYWOOD HEARTBREAK', 17, w / 2, wy / 2 - 3, PK, { skew: -0.2, max: 300 }); for (const s of [-1, 1]) { x.fillStyle = YL; star(x, w / 2 + s * 150, wy / 2 - 3, 7); x.fill(); star(x, w / 2 + s * 172, wy / 2 - 3, 4); x.fill(); }
      const y0 = by + 22, bh = h - y0 - 8; x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; rr(x, 16, y0, w - 32, bh, 6); x.stroke();
      txt(x, 'HOW TO PLAY', 10, 58, y0 + 10, YL, { max: 80 });
      [['MOVE', 'DODGE EVERYTHING', YL], ['SHOT', 'HOLD TO FIRE', '#e8c21a'], ['BOMB', 'CLEARS THE SCREEN', '#3b86f0'], ['FOCUS', 'SLOW AND PRECISE', PK]].forEach(([a, b, c], i) => { const cx = 36 + i * 118, cy = y0 + 27; x.fillStyle = c; x.beginPath(); x.arc(cx, cy, 7, 0, 6.283); x.fill(); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(cx, cy, 4, 0, 6.283); x.fill(); txt(x, a, 11, cx + 12, cy - 4, '#fff', { align: 'left' }); txt(x, b, 6.5, cx + 12, cy + 6, '#c9c4cf', { align: 'left', wt: 700, max: 96 }); });
      txt(x, 'GRAB A LOGO FOR A POWER-UP   ·   1 COIN 1 PLAY   ·   PINK MOTEL AMUSEMENTS', 7.5, w / 2, y0 + bh - 8, YL, { wt: 700, max: w - 60 });
    } else {
      x.strokeStyle = '#d2a93c'; x.lineWidth = 3; rr(x, wx - 8, wy - 8, ww + 16, wh + 16, 22); x.stroke(); x.lineWidth = 1; rr(x, wx - 13, wy - 13, ww + 26, wh + 26, 26); x.stroke();
      txt(x, 'BLACKJACK PAYS 3 TO 2', 15, w / 2, wy / 2 - 4, '#f0c64a', { max: 300 }); [0, 1, 2, 3].forEach(i => { x.fillStyle = i % 2 ? '#c8202a' : '#f6ecd0'; suit(x, i, i < 2 ? 70 + i * 26 : w - 122 + i * 26, wy / 2 - 4, 7); });
      const y0 = by + 22, bh = h - y0 - 9; x.fillStyle = '#0c3a20'; rr(x, 16, y0, w - 32, bh, 7); x.fill(); x.strokeStyle = '#d2a93c'; x.lineWidth = 1.5; x.stroke();
      txt(x, 'DEALER MUST DRAW TO 16 AND STAND ON ALL 17s', 12, w / 2, y0 + 15, '#f6ecd0', { max: w - 70 }); txt(x, 'INSURANCE PAYS 2 TO 1', 10, w / 2, y0 + 31, '#f0c64a', { wt: 700 });
      ['BET', 'DEAL', 'HIT', 'STAND', 'DOUBLE'].forEach((s, i) => { const cx = 64 + i * 95; x.strokeStyle = '#d2a93c'; x.lineWidth = 1; rr(x, cx - 38, y0 + 43, 76, 22, 4); x.stroke(); txt(x, s, 10, cx, y0 + 50, '#fff3c4'); txt(x, ['PICK YOUR STAKE', 'START THE HAND', 'TAKE A CARD', 'KEEP YOUR HAND', 'OR NOTHING'][i], 5.5, cx, y0 + 59.5, '#bcd3c2', { wt: 700, max: 70 }); });
      txt(x, 'FOR AMUSEMENT ONLY   ·   NO CASH VALUE   ·   VOID WHERE PROHIBITED', 7.5, w / 2, h - 17, '#bcd3c2', { wt: 700, max: w - 70 });
      sticker(x, w - 78, y0 + 4, 92, 30, 0.07, '#e9dfb6', '#2a2620', ['NO REFUNDS', 'ASK AT THE BAR'], r); tape(x, w - 118, y0 - 8, 24, 9, -0.6); tape(x, w - 36, y0 - 4, 24, 9, 0.75);
    }
    speck(x, w, h, 1200, 0.08, r);
  });
  // ---- the marquee: a print on plastic with a light behind it
  reg(RECT.marq, (w, h) => {
    if (!bj) {
      const gd = x.createLinearGradient(0, 0, 0, h); gd.addColorStop(0, '#190826'); gd.addColorStop(0.55, '#641a72'); gd.addColorStop(1, '#ff4d86'); x.fillStyle = gd; x.fillRect(0, 0, w, h);
      x.fillStyle = '#ffd23a'; x.beginPath(); x.arc(w / 2, h + 8, 46, 0, 6.283); x.fill(); x.fillStyle = '#641a72'; for (let i = 0; i < 4; i++) x.fillRect(0, h - 6 - i * 9, w, 2 + i * 0.5);
      palm(x, 26, h + 4, 74, '#12061c', r); palm(x, w - 20, h + 4, 82, '#12061c', r); palm(x, 54, h + 6, 50, '#12061c', r);
      txt(x, 'HOLLYWOOD', 35, w / 2, 29, '#fff', { skew: -0.2, stroke: '#e0187a', sw: 6, max: 210 }); txt(x, 'HEARTBREAK', 35, w / 2, 63, '#ffe45c', { skew: -0.2, stroke: '#3a0a40', sw: 6, max: 222 });
    } else {
      const gd = x.createLinearGradient(0, 0, 0, h); gd.addColorStop(0, '#0e6a34'); gd.addColorStop(1, '#063f1e'); x.fillStyle = gd; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#ffd95a'; x.lineWidth = 3; x.strokeRect(5, 8, w - 10, h - 16);
      for (let i = 0; i < 15; i++) for (const yy of [8, h - 8]) { x.fillStyle = i % 2 ? '#fff6d0' : '#ff5a4a'; x.beginPath(); x.ellipse(12 + i * (w - 24) / 14, yy, 3.2, 6, 0, 0, 6.283); x.fill(); }
      txt(x, 'LUCKY SLAY', 31, w / 2 - 28, h / 2 + 1, '#ffd95a', { sy: 1.85, stroke: '#7c0f14', sw: 5, max: 176 }); txt(x, '21', 37, w - 52, h / 2 + 1, '#fff', { sy: 1.85, stroke: '#d0202a', sw: 6 });
      x.fillStyle = '#fff6d0'; suit(x, 0, 24, h / 2, 9); x.fillStyle = '#ff5a4a'; x.save(); x.translate(w - 16, h / 2); x.scale(0.6, 1.4); suit(x, 3, 0, 0, 9); x.restore();
    }
    // the light box: a tube along the middle, dimmer toward the edges, yellowed at one end, dead flies along the bottom
    let gd = x.createLinearGradient(0, 0, 0, h); gd.addColorStop(0, 'rgba(0,0,0,.42)'); gd.addColorStop(0.32, 'rgba(0,0,0,0)'); gd.addColorStop(0.7, 'rgba(0,0,0,0)'); gd.addColorStop(1, 'rgba(0,0,0,.46)'); x.fillStyle = gd; x.fillRect(0, 0, w, h);
    gd = x.createLinearGradient(0, 0, w, 0); gd.addColorStop(0, 'rgba(40,22,0,.5)'); gd.addColorStop(0.2, 'rgba(40,22,0,.08)'); gd.addColorStop(0.9, 'rgba(0,0,0,0)'); gd.addColorStop(1, 'rgba(0,0,0,.3)'); x.fillStyle = gd; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) { x.fillStyle = 'rgba(0,0,0,.75)'; x.beginPath(); x.ellipse(r() * w, h - 2 - r() * r() * 9, 1 + r() * 1.6, 0.8 + r(), r() * 3, 0, 6.283); x.fill(); }
    speck(x, w, h, 500, 0.12, r);
  });
  reg(RECT.spk, (w, h) => { x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, w, h); for (const cx of [w * 0.27, w * 0.73]) for (let j = 0; j < 5; j++) { x.fillStyle = '#020202'; rr(x, cx - 46, 6 + j * 6, 92, 3, 1.5); x.fill(); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(cx - 44, 9 + j * 6, 88, 0.8); } speck(x, w, h, 500, 0.2, r); });
  reg(RECT.top, (w, h) => { x.fillStyle = '#101012'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(150,142,128,.42)'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { x.strokeStyle = 'rgba(16,16,18,.55)'; x.lineWidth = 5 + r() * 9; x.lineCap = 'round'; x.beginPath(); const px = r() * w, py = r() * h; x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 90, py + (r() - 0.5) * 40); x.stroke(); } speck(x, w, h, 1500, 0.2, r); });
  // ---- lit legends on the gambling machine's buttons
  reg(RECT.btn, (w, h) => { BJ_BTN.forEach(([, name, col], i) => { const cw = w / 5, x0 = i * cw; x.fillStyle = col; x.fillRect(x0, 0, cw, h); const gd = x.createRadialGradient(x0 + cw / 2, h / 2, 2, x0 + cw / 2, h / 2, cw * 0.62); gd.addColorStop(0, 'rgba(255,255,255,.22)'); gd.addColorStop(0.5, 'rgba(255,255,255,0)'); gd.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = gd; x.fillRect(x0, 0, cw, h); txt(x, name, name.length > 5 ? 12 : 16, x0 + cw / 2, h / 2 + 1, i === 4 ? '#17100a' : '#1a1206', { max: cw - 10 }); x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 2; x.strokeRect(x0 + 1, 1, cw - 2, h - 2); }); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 0, w, h); speck(x, w, h, 600, 0.16, r); });
  // ---- door hardware: the arcade's coin door, or the gambling machine's bill acceptor and ticket slot
  reg(RECT.door, (w, h) => {
    if (!bj) {
      x.fillStyle = '#1a1a1c'; x.fillRect(0, 0, w, h); speck(x, w, h, 2600, 0.3, r);
      x.strokeStyle = '#050505'; x.lineWidth = 3; x.strokeRect(5, 5, w - 10, h - 10); x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.strokeRect(7.5, 7.5, w - 15, h - 15);
      for (const fx of [0.27, 0.73]) { const cx = fx * w; x.fillStyle = '#0b0b0c'; rr(x, cx - 24, 0.14 * h, 48, 0.44 * h, 4); x.fill(); x.strokeStyle = 'rgba(255,255,255,.14)'; x.stroke(); x.fillStyle = '#b9bcc0'; rr(x, cx - 9, 0.19 * h, 18, 0.16 * h, 3); x.fill(); x.fillStyle = '#000'; x.fillRect(cx - 1.5, 0.21 * h, 3, 0.12 * h); x.fillStyle = '#ff3a26'; x.fillRect(cx - 0.06 * w, 0.4 * h, 0.12 * w, 0.13 * h); txt(x, '25¢', 10, cx, 0.468 * h, '#fff2d8'); x.fillStyle = '#060606'; rr(x, cx - 22, 0.68 * h, 44, 0.2 * h, 3); x.fill(); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(cx - 20, 0.69 * h, 40, 1.5); }
      x.fillStyle = '#a9acb0'; x.beginPath(); x.arc(w / 2, 0.1 * h, 6, 0, 6.283); x.fill(); x.fillStyle = '#111'; x.fillRect(w / 2 - 0.8, 0.1 * h - 3.5, 1.6, 7);
      scuff(x, 0, 0, w, h, 60, '#b9bcc0', r, 16, 0.4); scuff(x, 0, h * 0.6, w, h * 0.4, 40, '#000', r, 20, 0.5);
    } else {
      x.fillStyle = '#101011'; x.fillRect(0, 0, w, h); speck(x, w, h, 1800, 0.25, r);
      const fw = w * 0.5, fh = h * 0.6; x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1.5; rr(x, 3, 3, fw - 6, fh - 6, 5); x.stroke();
      x.fillStyle = '#2cff7a'; rr(x, fw * 0.1, fh * 0.3, fw * 0.8, fh * 0.25, 4); x.fill(); x.fillStyle = '#020202'; x.fillRect(fw * 0.17, fh * 0.405, fw * 0.66, fh * 0.045);
      for (let i = 0; i < 3; i++) { x.strokeStyle = '#06361a'; x.lineWidth = 2; x.beginPath(); x.moveTo(fw * (0.3 + i * 0.2) - 5, fh * 0.37); x.lineTo(fw * (0.3 + i * 0.2), fh * 0.335); x.lineTo(fw * (0.3 + i * 0.2) + 5, fh * 0.37); x.stroke(); }
      txt(x, 'BILLS', 9, fw / 2, fh * 0.16, '#e9e6df'); txt(x, 'FACE UP', 6.5, fw / 2, fh * 0.68, '#a9acb0', { wt: 700 }); x.fillStyle = '#e9e6df'; x.fillRect(fw * 0.3, fh * 0.76, fw * 0.4, fh * 0.14); x.fillStyle = '#2a6a3a'; x.fillRect(fw * 0.34, fh * 0.785, fw * 0.32, fh * 0.09);
      x.fillStyle = '#9ea1a5'; x.fillRect(fw, 0, fw, h * 0.14); x.fillStyle = '#020202'; rr(x, fw + 8, h * 0.045, fw - 26, h * 0.05, 2); x.fill(); x.fillStyle = '#ffae2a'; x.beginPath(); x.arc(w - 9, h * 0.07, 3.2, 0, 6.283); x.fill();
      scuff(x, 0, 0, w, h, 50, '#c9cbd0', r, 12, 0.4);
    }
  });
  // ---- plain colours for the small parts
  const cols = { black: '#0e0e10', void: '#020203', steel: '#56595d', chrome: '#b4b7bb', trim: L.trimInk, board: '#6a4a2c', rubber: '#17171a', ivory: '#cbc4ae', c1: '#c4141c', c2: '#e8c21a', c3: '#2a6fe0', c4: '#e23a8f', c5: '#e6e3da', d2: '#a88a0c', d3: '#184aa0', d4: '#a31f62', l1: '#8a7010', l2: '#1f7a3a', l3: '#8a2820', l4: '#86837a', l5: '#b08a50', dead: '#3a2910' };
  for (const n of SWN) { const c = swCell(n); x.save(); x.translate(c[0], c[1]); x.fillStyle = cols[n]; x.fillRect(0, 0, 34, 34); speck(x, 34, 34, 26, 0.16, r); x.restore(); }
}
let glassMap = null;
// what is on the glass in front of the tube: dust along the bottom and in the corners, wipe marks, greasy fingers
const glassTex = () => glassMap || (glassMap = tex(256, 256, (x, w, h) => {
  const r = rng(5); x.clearRect(0, 0, w, h);
  let gd = x.createLinearGradient(0, h, 0, h * 0.7); gd.addColorStop(0, 'rgba(200,194,178,.2)'); gd.addColorStop(1, 'rgba(200,194,178,0)'); x.fillStyle = gd; x.fillRect(0, 0, w, h);
  for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) { gd = x.createRadialGradient(cx, cy, 0, cx, cy, 70); gd.addColorStop(0, 'rgba(200,194,178,.16)'); gd.addColorStop(1, 'rgba(200,194,178,0)'); x.fillStyle = gd; x.fillRect(0, 0, w, h); }
  x.lineCap = 'round'; for (let i = 0; i < 7; i++) { x.strokeStyle = `rgba(205,200,190,${(0.015 + r() * 0.03).toFixed(3)})`; x.lineWidth = 8 + r() * 18; x.beginPath(); x.arc(r() * w, h * 1.4 + r() * 60, h * (0.7 + r() * 0.7), -2.4 + r() * 0.5, -0.8 + r() * 0.5); x.stroke(); }
  for (let i = 0; i < 16; i++) { const cx = 20 + r() * (w - 40), cy = h * 0.25 + r() * r() * h * 0.7, a = r() * 3.14, s = 4 + r() * 3; x.save(); x.translate(cx, cy); x.rotate(a); gd = x.createRadialGradient(0, 0, 0, 0, 0, s * 1.6); gd.addColorStop(0, 'rgba(210,206,196,.07)'); gd.addColorStop(1, 'rgba(210,206,196,0)'); x.fillStyle = gd; x.fillRect(-s * 2, -s * 2, s * 4, s * 4); x.strokeStyle = 'rgba(215,210,200,.1)'; x.lineWidth = 0.6; for (let j = 1; j < 5; j++) { x.beginPath(); x.ellipse(0, 0, s * j / 4.5, s * j / 3.2, 0, r() * 2, 4 + r() * 2); x.stroke(); } x.restore(); }
  speck(x, w, h, 900, 0.1, r);
}));

function cabinet(scene, a) {
  const L = LOOK[a.game], S = SHAPE[a.game], bj = a.game === 'blackjack', g = new T.Group(); g.position.set(a.x, 0, a.z); scene.add(g);   // local +z is the front
  const B = { lam: [], gloss: [], lit: [] }, I = new T.Matrix4();
  const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);
  // every part lands in a bucket with its UVs moved into its patch of the atlas
  const add = (b, geo, r, m) => { const q = geo.index ? geo.toNonIndexed() : geo; if (m) q.applyMatrix4(m); const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (r[0] + uv.getX(i) * r[2]) / 1024, 1 - (r[1] + (1 - uv.getY(i)) * r[3]) / 1024); B[b].push(q); };
  const part = (b, r, geo, fr, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => add(b, geo, r, fr.clone().multiply(mat4(x, y, z, rx, ry, rz)));
  const raw = (pos, uv, nor) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (nor) q.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); else q.computeVertexNormals(); return q; };
  const quad = (p0, p1, p2, p3, face) => { if (face) { const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], v = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * face[0] + n[1] * face[1] + n[2] * face[2] < 0) [p1, p3] = [p3, p1]; } return raw([...p0, ...p1, ...p2, ...p0, ...p2, ...p3], [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]); };
  const seg = (b, r, A, C) => add(b, quad([-WI, A[1], A[0]], [WI, A[1], A[0]], [WI, C[1], C[0]], [-WI, C[1], C[0]]), r);
  const box = (b, r, w, h, d, fr, x, y, z, rx, ry, rz) => part(b, r, new T.BoxGeometry(w, h, d), fr, x, y, z, rx, ry, rz);
  const cyl = (b, r, r0, r1, h, fr, x, y, z, rx, ry, rz, n = 18, open = false) => part(b, r, new T.CylinderGeometry(r0, r1, h, n, 1, open), fr, x, y, z, rx, ry, rz);

  // ---- the two side boards, and the T-moulding pressed into their edges
  const prof = fillet(S.side), tris = T.ShapeUtils.triangulateShape(prof.map(p => new T.Vector2(p[0], p[1])), []);
  for (const sx of [-1, 1]) for (const [X, out, r] of [[sx * HW, sx, RECT.side], [sx * WI, -sx, sw('black')]]) {
    const pos = [], uv = [];
    for (const t of tris) { const o = t.map(i => prof[i]), nx = (o[1][1] - o[0][1]) * (o[2][0] - o[0][0]) - (o[1][0] - o[0][0]) * (o[2][1] - o[0][1]); for (const p of nx * out > 0 ? o : [o[0], o[2], o[1]]) { pos.push(X, p[1], p[0]); uv.push(sx < 0 ? (p[0] + ZS) / (2 * ZS) : (ZS - p[0]) / (2 * ZS), p[1] / 1.9); } }
    add('lam', raw(pos, uv), r);
  }
  { const n = prof.length, K = 4, pos = [], nor = [], uv = [];
    const nr2 = prof.map((p, i) => { const p0 = prof[Math.max(i - 1, 0)], p1 = prof[Math.min(i + 1, n - 1)], tz = p1[0] - p0[0], ty = p1[1] - p0[1], l = Math.hypot(tz, ty); return [ty / l, -tz / l]; });
    for (const sx of [-1, 1]) {
      const xc = sx * (HW - TH / 2), vert = (i, j) => { const s = j / K * 2 - 1, h = 0.0006 + 0.0036 * Math.cos(s * 1.5708), c = Math.cos(s * 1.2), sn = Math.sin(s * 1.2), p = prof[i], m = nr2[i]; return { p: [xc + s * (TH / 2 + 0.0012), p[1] + m[1] * h, p[0] + m[0] * h], n: [sn, m[1] * c, m[0] * c], u: [j / K, 0.5 + 0.5 * Math.sin(i * 1.3)] }; };
      const tri = (A, C, D) => { const u = [C.p[0] - A.p[0], C.p[1] - A.p[1], C.p[2] - A.p[2]], v = [D.p[0] - A.p[0], D.p[1] - A.p[1], D.p[2] - A.p[2]], d = (u[1] * v[2] - u[2] * v[1]) * A.n[0] + (u[2] * v[0] - u[0] * v[2]) * A.n[1] + (u[0] * v[1] - u[1] * v[0]) * A.n[2]; for (const q of d >= 0 ? [A, C, D] : [A, D, C]) { pos.push(...q.p); nor.push(...q.n); uv.push(...q.u); } };
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < K; j++) { const q = [vert(i, j), vert(i, j + 1), vert(i + 1, j + 1), vert(i + 1, j)]; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
    }
    add('gloss', raw(pos, uv, nor), sw('trim'));
  }
  // ---- the panels between the sides, from the kick plate up over the top and down the back
  const th = Math.atan2(S.tilt[0], S.tilt[1]), gd = [-Math.sin(th), Math.cos(th)], g1 = [S.g0[0] + gd[0] * S.glen, S.g0[1] + gd[1] * S.glen], cl = (S.cy - S.g0[1]) / Math.cos(th), cpL = Math.hypot(S.cpA[0] - S.g0[0], S.g0[1] - S.cpA[1]);
  [['lam', RECT.front, [S.zf, Y0], [S.zf, S.yu]], ['gloss', sw('black'), [S.zf, S.yu], S.lip], ['gloss', sw('black'), S.lip, S.cpA], ['gloss', RECT.cp, S.cpA, S.g0], ['lam', RECT.spk, g1, S.spk], ['gloss', sw('black'), S.spk, S.m0], ['lit', RECT.marq, S.m0, S.m1], ['gloss', sw('black'), S.m1, S.t0], ['lam', RECT.top, S.t0, S.t1], ['lam', RECT.top, S.t1, S.b0], ['lam', sw('black'), S.b0, [S.b0[0], Y0]]].forEach(s => seg(...s));
  const mq = Math.atan2(S.m1[0] - S.m0[0], S.m1[1] - S.m0[1]);
  for (const m of [S.m0, S.m1]) box('gloss', sw('black'), 2 * WI, 0.02, 0.009, I, 0, m[1] + (m === S.m0 ? 0.006 : -0.006), m[0] + 0.004, mq);   // the strips that hold the marquee in
  for (const [x, z] of [[-0.28, 0.24], [0.28, 0.24], [-0.28, -0.3], [0.28, -0.3]]) cyl('gloss', sw('steel'), 0.02, 0.024, Y0, I, x, Y0 / 2, z);   // leg levellers
  // ---- the monitor: printed glass with a window, a black shroud behind it, the tube at the back of that
  const Gm = mat4(0, S.cy, S.g0[0] + gd[0] * cl, -th);
  { const sh = new T.Shape(); sh.moveTo(-WI, -cl); sh.lineTo(WI, -cl); sh.lineTo(WI, S.glen - cl); sh.lineTo(-WI, S.glen - cl); sh.closePath();
    const hw = WW / 2, hh = WH / 2, R = 0.024, ho = new T.Path(); ho.moveTo(-hw + R, -hh); ho.lineTo(hw - R, -hh); ho.quadraticCurveTo(hw, -hh, hw, -hh + R); ho.lineTo(hw, hh - R); ho.quadraticCurveTo(hw, hh, hw - R, hh); ho.lineTo(-hw + R, hh); ho.quadraticCurveTo(-hw, hh, -hw, hh - R); ho.lineTo(-hw, -hh + R); ho.quadraticCurveTo(-hw, -hh, -hw + R, -hh); sh.holes.push(ho);
    const fg = new T.ShapeGeometry(sh, 5), fp = fg.attributes.position, fu = fg.attributes.uv; for (let i = 0; i < fp.count; i++) fu.setXY(i, (fp.getX(i) + WI) / (2 * WI), (fp.getY(i) + cl) / S.glen);
    add('gloss', fg, RECT.bezel, Gm.clone());
    const tw = TW / 2, tt = TTH / 2, vd = sw('void');
    add('lam', quad([-hw, -hh, 0], [hw, -hh, 0], [tw, -tt, -TD], [-tw, -tt, -TD], [0, 1, 0]), vd, Gm.clone()); add('lam', quad([-hw, hh, 0], [hw, hh, 0], [tw, tt, -TD], [-tw, tt, -TD], [0, -1, 0]), vd, Gm.clone());
    add('lam', quad([-hw, -hh, 0], [-hw, hh, 0], [-tw, tt, -TD], [-tw, -tt, -TD], [1, 0, 0]), vd, Gm.clone()); add('lam', quad([hw, -hh, 0], [hw, hh, 0], [tw, tt, -TD], [tw, -tt, -TD], [-1, 0, 0]), vd, Gm.clone());
  }
  // the tube: glass that bulges toward you, the picture on it drawn from a 320x240 canvas
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240; const g2 = cv.getContext('2d');
  g2.fillStyle = L.bg; g2.fillRect(0, 0, 320, 240); g2.fillStyle = L.glow; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.font = "800 34px 'DM Sans', sans-serif"; L.name.split(' ').forEach((s, i, all) => g2.fillText(s, 160, 100 + (i - (all.length - 1) / 2) * 38, 300));
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const geo = new T.PlaneGeometry(TW, TTH, 24, 18), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (TW / 2), y = p.getY(i) / (TTH / 2); p.setZ(i, 0.013 * (1 - 0.5 * x * x - 0.5 * y * y)); }
  geo.computeVertexNormals();
  const tube = new T.Mesh(geo, propMat({ emi: [2.2, 2.2, 2.2], map: t })); tube.position.set(0, 0, -TD).applyMatrix4(Gm); tube.rotation.x = -th; g.add(tube);
  tubes.push({ cv, g2, t, snap: null });
  // the glass in the window: only its reflections and its dirt are drawn, added over the picture (the printed border round it is the same gloss)
  const gg = new T.PlaneGeometry(WW, WH); gg.applyMatrix4(Gm.clone().multiply(mat4(0, 0, -0.001)));
  const gm = propMat({ tint: [0, 0, 0], rough: 0.24, map: glassTex() }); gm.transparent = true; gm.blending = T.AdditiveBlending; gm.depthWrite = false;
  const glass = new T.Mesh(gg, gm); glass.layers.set(1); cam.layers.enable(1); g.add(glass);   // its own layer: seen by the player's camera, kept out of the shadow and mirror passes

  // ---- controls
  const ca = Math.atan2(S.g0[1] - S.cpA[1], S.cpA[0] - S.g0[0]), C = mat4(0, (S.cpA[1] + S.g0[1]) / 2, (S.cpA[0] + S.g0[0]) / 2, ca), up = -Math.PI / 2;
  if (!bj) {
    cyl('gloss', sw('black'), 0.024, 0.026, 0.003, C, -0.17, 0.0015, 0, 0, 0, 0, 22);                      // dust washer
    cyl('gloss', sw('chrome'), 0.0045, 0.0045, 0.06, C, -0.17, 0.03, 0, 0, 0, 0, 8);
    part('gloss', sw('c1'), new T.SphereGeometry(0.0185, 18, 12), C, -0.17, 0.066, 0);
    const button = (x, z, col, dark, s = 1) => { cyl('gloss', sw('black'), 0.022 * s, 0.022 * s, 0.002, C, x, 0.001, z, 0, 0, 0, 20); cyl('gloss', sw(col), 0.0182 * s, 0.0195 * s, 0.0065, C, x, 0.00325, z, 0, 0, 0, 20, true); part('gloss', sw(col), new T.RingGeometry(0.0132 * s, 0.0182 * s, 20), C, x, 0.0065, z, up); part('gloss', sw(dark), new T.CircleGeometry(0.0132 * s, 20), C, x, 0.0042, z, up); };
    SHOOT_BTN.forEach(([x, z, , col, dark]) => button(x, z, col, dark)); button(-0.275, -0.07, 'c5', 'ivory', 0.72);
    // coin door: a steel door with two coin mechs, their reject buttons lit
    const dz = S.zf, dw = 0.27, dh = 0.32, dy = 0.47;
    box('gloss', sw('black'), dw, dh, 0.012, I, 0, dy, dz + 0.006); part('gloss', RECT.door, new T.PlaneGeometry(dw - 0.006, dh - 0.006), I, 0, dy, dz + 0.0124);
    for (const fx of [0.27, 0.73]) { const x = (fx - 0.5) * (dw - 0.006), y = dy + (0.5 - 0.465) * (dh - 0.006); box('gloss', sw('c1'), 0.032, 0.041, 0.007, I, x, y, dz + 0.0155); part('lit', sub(RECT.door, fx - 0.06, 0.4, 0.12, 0.13), new T.PlaneGeometry(0.032, 0.041), I, x, y, dz + 0.0193); }
  } else {
    BJ_BTN.forEach(([x, , , lit], i) => { const dead = lit === 'dead', b = dead ? 'gloss' : 'lit'; box('gloss', sw('chrome'), 0.076, 0.006, 0.058, C, x, 0.003, 0.01); box(b, sw(lit), 0.063, 0.013, 0.045, C, x, 0.0115, 0.01); part(b, sub(RECT.btn, i / 5, 0, 0.2, 1), new T.PlaneGeometry(0.063, 0.045), C, x, 0.0183, 0.01, up); });
    cyl('gloss', sw('chrome'), 0.021, 0.022, 0.004, C, -0.255, 0.002, 0.012); cyl('gloss', sw('c1'), 0.016, 0.017, 0.012, C, -0.255, 0.008, 0.012);
    const dz = S.zf, fw = 0.094, fh = 0.124;
    box('gloss', sw('black'), 0.1, 0.13, 0.035, I, 0.19, 0.6, dz + 0.0175); part('gloss', sub(RECT.door, 0, 0, 0.5, 0.6), new T.PlaneGeometry(fw, fh), I, 0.19, 0.6, dz + 0.0354);   // bill acceptor
    part('lit', sub(RECT.door, 0.05, 0.18, 0.4, 0.15), new T.PlaneGeometry(fw * 0.8, fh * 0.25), I, 0.19, 0.6 + (0.5 - 0.425) * fh, dz + 0.0358);
    box('gloss', sw('chrome'), 0.12, 0.036, 0.012, I, -0.19, 0.52, dz + 0.006); part('gloss', sub(RECT.door, 0.5, 0, 0.5, 0.14), new T.PlaneGeometry(0.116, 0.032), I, -0.19, 0.52, dz + 0.0124);   // ticket slot
    part('lit', sub(RECT.door, 0.9, 0.045, 0.08, 0.05), new T.PlaneGeometry(0.009, 0.009), I, -0.19 + 0.051, 0.52, dz + 0.0128);
    cyl('gloss', sw('chrome'), 0.012, 0.012, 0.012, I, 0.275, 0.4, dz + 0.006, Math.PI / 2); box('gloss', sw('black'), 0.003, 0.012, 0.002, I, 0.275, 0.4, dz + 0.0125);   // door lock
    box('gloss', sw('steel'), 0.34, 0.006, 0.075, I, 0, 0.105, dz + 0.0375); box('gloss', sw('steel'), 0.34, 0.036, 0.006, I, 0, 0.12, dz + 0.075, -0.25);   // coin tray
    for (const x of [-0.17, 0.17]) box('gloss', sw('steel'), 0.006, 0.05, 0.078, I, x, 0.126, dz + 0.039);
    const ty = S.t0[1];   // the candle on top
    cyl('gloss', sw('chrome'), 0.03, 0.032, 0.012, I, 0, ty + 0.006, -0.05); cyl('lit', sw('l5'), 0.027, 0.027, 0.03, I, 0, ty + 0.027, -0.05); cyl('gloss', sw('chrome'), 0.029, 0.029, 0.004, I, 0, ty + 0.044, -0.05); cyl('gloss', sw('c1'), 0.027, 0.027, 0.03, I, 0, ty + 0.061, -0.05); cyl('gloss', sw('chrome'), 0.024, 0.029, 0.006, I, 0, ty + 0.079, -0.05);
    // a wall socket beside it, and both machines' power cords
    box('gloss', sw('ivory'), 0.072, 0.116, 0.006, I, -0.56, 0.33, -0.377);
    const cord = pts => add('lam', new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q))), 40, 0.0042, 5), sw('rubber'));
    for (const y of [0.352, 0.308]) box('lam', sw('rubber'), 0.03, 0.026, 0.022, I, -0.56, y, -0.363);
    cord([[-0.56, 0.352, -0.352], [-0.558, 0.33, -0.336], [-0.552, 0.15, -0.336], [-0.535, 0.03, -0.33], [-0.48, 0.006, -0.3], [-0.4, 0.006, -0.325], [-0.3, 0.006, -0.34]]);
    cord([[-0.56, 0.308, -0.352], [-0.566, 0.28, -0.34], [-0.592, 0.1, -0.342], [-0.6, 0.02, -0.335], [-0.55, 0.006, -0.366], [-0.4, 0.006, -0.372], [-0.25, 0.006, -0.372]]);
  }
  // ---- one canvas for all the print, three materials over it
  const ac = document.createElement('canvas'); ac.width = ac.height = 1024; const ax = ac.getContext('2d'), G = { prof, cl, len: S.glen, cpL };
  paintAtlas(ax, a.game, S, G); const atlas = new T.CanvasTexture(ac); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 8;
  if (document.fonts && !document.fonts.check(F(20))) document.fonts.load(F(20)).then(() => { paintAtlas(ax, a.game, S, G); atlas.needsUpdate = true; }).catch(() => {});
  const merge = list => { let n = 0; for (const q of list) n += q.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2); let o = 0; for (const q of list) { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); UV.set(q.attributes.uv.array, o * 2); o += q.attributes.position.count; q.dispose(); } const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(P, 3)); out.setAttribute('normal', new T.BufferAttribute(N, 3)); out.setAttribute('uv', new T.BufferAttribute(UV, 2)); return out; };
  g.add(new T.Mesh(merge(B.lam), propMat({ layer: 5, scale: 7, rough: 0.42, bump: 0.16, map: atlas })));          // laminate: a fine pebbled grain under the print
  g.add(new T.Mesh(merge(B.gloss), propMat({ rough: 0.24, map: atlas })));                                       // steel, plastic, the printed glass
  g.add(new T.Mesh(merge(B.lit), propMat({ emi: [1.5, 1.5, 1.5], map: atlas })));                                // marquee and lamps
}
// what a tube shows: the game's picture with the lines of a low-res monitor over it
function paintTube(i, src) { const k = tubes[i]; if (!k || !src) return; k.g2.imageSmoothingEnabled = false; k.g2.drawImage(src, 0, 0, 320, 240); k.g2.fillStyle = 'rgba(0,0,0,.1)'; for (let y = 0; y < 240; y += 2) k.g2.fillRect(0, y, 320, 1); k.t.needsUpdate = true; }
// start each game once, off screen, long enough to photograph its title screen for the cabinet
async function snapshots() {
  for (let i = 0; i < ARCADE.length; i++) {
    if (openIdx >= 0) return;
    try {
      const m = await import(`./arcade-${ARCADE[i].game}.js`), h = document.createElement('div'); h.style.cssText = 'position:fixed;left:-9999px;top:0;width:320px;height:240px;overflow:hidden'; document.body.appendChild(h);
      m.start(h, { onExit() {}, logo: LOGO }); await new Promise(r => setTimeout(r, 900));
      const c = h.querySelector('canvas'); if (c) { const s = document.createElement('canvas'); s.width = 320; s.height = 240; s.getContext('2d').drawImage(c, 0, 0, 320, 240); tubes[i].snap = s; paintTube(i, s); }
      m.stop(); h.remove();
    } catch (e) { console.warn('arcade snapshot', e); }
  }
}

// ---- the CRT: the game's canvas, redrawn every frame through a tube
const CRT_FRAG = `precision mediump float; uniform sampler2D t; uniform float time; varying vec2 v;
  void main(){ vec2 c = v * 2. - 1.; float r2 = dot(c, c);
    vec2 d = c * (1. + .065 * r2 + .025 * r2 * r2) * .955;                          // the glass bulges: the picture is pulled in at the corners
    float inside = smoothstep(1., .985, max(abs(d.x), abs(d.y)));
    vec2 uv = d * .5 + .5; vec3 col = texture2D(t, uv).rgb;
    col = col * .78 + (texture2D(t, uv + vec2(1. / 320., 0.)).rgb + texture2D(t, uv - vec2(1. / 320., 0.)).rgb) * .11;   // the beam smears sideways a little
    col *= (.80 + .20 * cos(uv.y * 240. * 6.2832)) * 1.5;                             // scanlines: one dark gap per picture line
    col *= vec3(.94) + .06 * cos(gl_FragCoord.x * 2.0944 + vec3(0., 2.094, 4.189));   // the shadow mask's faint colour stripes
    col *= smoothstep(1.75, .45, length(d * vec2(.92, 1.)));                           // darker toward the corners
    col *= .985 + .015 * sin(time * 110. + uv.y * 9.);                                // a breath of flicker
    col = col * inside + vec3(.018, .02, .024) * inside;
    col += vec3(.9, .95, 1.) * (.05 * smoothstep(.75, 0., length(c - vec2(-.5, .62))) + .03 * smoothstep(.2, 0., abs(c.y - .93 + .1 * c.x * c.x)));   // the room in the glass
    gl_FragColor = vec4(col, 1.); }`;
function makeCrt(src) {
  const cv = document.createElement('canvas'); cv.className = 'arc-crt'; const gl = cv.getContext('webgl', { antialias: false, alpha: false }); if (!gl) return null;
  const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, CRT_FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const uT = gl.getUniformLocation(pr, 'time');
  return { cv, draw(time) { const w = Math.round(cv.clientWidth * Math.min(devicePixelRatio || 1, 2)), h = Math.round(cv.clientHeight * Math.min(devicePixelRatio || 1, 2)); if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } gl.viewport(0, 0, cv.width, cv.height); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.uniform1f(uT, time); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    kill() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.remove(); } };
}

function overlay() {
  const css = document.createElement('style'); css.textContent = `
    #arc { position: fixed; inset: 0; z-index: 9; display: none; place-items: center; background: #000d; }
    #arc.on { display: grid; }
    .arc-cab { position: relative; padding: 30px 30px 46px; border-radius: 26px; background: linear-gradient(#2a2a31, #0c0c10); box-shadow: 0 30px 80px #000, inset 0 0 0 2px #3a3a44, inset 0 0 40px #000; }
    .arc-host { position: relative; width: min(84vw, calc((100vh - 160px) * 4 / 3)); aspect-ratio: 4 / 3; background: #000; border-radius: 5% / 6.5%; overflow: hidden; box-shadow: inset 0 0 26px 8px #000, 0 0 0 3px #060608; }
    .arc-host canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
    .arc-host canvas.arc-crt { z-index: 1; pointer-events: none; }
    .arc-host canvas.arc-src { z-index: 2; opacity: 0; }                   /* the game's own canvas: unseen, but it still takes the clicks */
    .arc-bar { position: absolute; left: 30px; right: 30px; bottom: 13px; display: flex; justify-content: space-between; font: 600 12px 'DM Sans', sans-serif; letter-spacing: .08em; color: #8a8794; text-transform: uppercase; }
    .arc-bar button { font: inherit; letter-spacing: inherit; text-transform: inherit; color: #d9d2c6; background: none; border: 0; cursor: pointer; text-decoration: underline; padding: 0; }
    .arc-msg { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; color: #e8e2d6; font: 600 20px/1.4 'DM Sans', sans-serif; }`;
  document.head.appendChild(css);
  el = document.createElement('div'); el.id = 'arc'; el.innerHTML = '<div class="arc-cab"><div class="arc-host"></div><div class="arc-bar"><span class="arc-t"></span><button type="button">Esc · walk away</button></div></div>';
  document.body.appendChild(el); host = el.querySelector('.arc-host');
  el.querySelector('button').addEventListener('click', close);
  el.addEventListener('mousedown', e => { if (e.target === el) close(); });
  addEventListener('keydown', e => { if (openIdx >= 0 && e.code === 'Escape') { e.stopPropagation(); close(); } }, true);
}
export function init(o) { ({ THREE: T, camera: cam, propMat } = o); hooks = o; ARCADE.forEach(a => cabinet(o.scene, a)); overlay(); setTimeout(snapshots, 5000); }
// which machine you are standing at and looking toward, or -1
export function near() {
  const p = cam.position, d = cam.getWorldDirection(new T.Vector3()); let best = -1, bd = 1.5 * 1.5;
  ARCADE.forEach((a, i) => { const dx = a.x - p.x, dz = a.z - p.z, q = dx * dx + dz * dz; if (q < bd && dx * d.x + dz * d.z > 0.4 * Math.sqrt(q)) { bd = q; best = i; } });
  return best;
}
export const label = i => LOOK[ARCADE[i].game].name;
export const isOpen = () => openIdx >= 0;
export async function open(i) {
  if (openIdx >= 0) return; openIdx = i; const a = ARCADE[i]; el.classList.add('on'); el.querySelector('.arc-t').textContent = LOOK[a.game].name; host.innerHTML = '<div class="arc-msg">Warming up…</div>';
  if (hooks.onOpen) hooks.onOpen();
  try {
    const m = await import(`./arcade-${a.game}.js`); if (openIdx !== i) return; host.innerHTML = ''; game = m; m.start(host, { onExit: close, logo: LOGO });
    const src = host.querySelector('canvas'); if (!src) return; src.classList.add('arc-src'); crt = makeCrt(src); if (crt) host.appendChild(crt.cv); else src.style.opacity = '1';
    const loop = t => { if (openIdx !== i) return; if (crt) crt.draw(t / 1000); paintTube(i, src); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  } catch (e) { console.warn('arcade', e); if (openIdx === i) host.innerHTML = '<div class="arc-msg">OUT OF ORDER<br><span style="font-weight:400;font-size:14px;opacity:.7">the machine ate your quarter</span></div>'; }
}
export function close() {
  if (openIdx < 0) return; const i = openIdx; cancelAnimationFrame(raf); try { if (game) game.stop(); } catch (e) {} game = null; openIdx = -1;
  if (crt) { crt.kill(); crt = null; } host.innerHTML = ''; el.classList.remove('on'); if (tubes[i] && tubes[i].snap) paintTube(i, tubes[i].snap); if (hooks.onClose) hooks.onClose();
}
