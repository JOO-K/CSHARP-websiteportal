// Wall art, rug, magazines and record sleeves: all drawn in code onto one canvas.
// Everything here is invented artwork, no real covers or brands.
import { DECALS, DECAL_ATLAS } from './world.js';

const F = '"DM Sans", system-ui, sans-serif';

function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// Paper grain and uneven ink, so prints don't look like flat vector fills.
function grain(g, x, y, w, h, amount, seed) {
  const r = rnd(seed), img = g.getImageData(x, y, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amount; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, x, y);
}

function rug(g, w, h) {
  const r = rnd(7);
  g.fillStyle = '#8f3b20'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e4d6bb'; g.fillRect(34, 34, w - 68, h - 68);
  g.fillStyle = '#9a4526'; g.fillRect(52, 52, w - 104, h - 104);
  // border of small triangles
  g.fillStyle = '#2b2622';
  for (let x = 40; x < w - 40; x += 28) { tri(g, x, 36, 14, 1); tri(g, x, h - 36, 14, -1); }
  // field: staggered diamonds
  const cols = 7, rows = 5, cw = (w - 150) / cols, ch = (h - 150) / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const cx = 75 + cw * (i + 0.5), cy = 75 + ch * (j + 0.5), big = (i + j) % 2 === 0;
    diamond(g, cx, cy, cw * 0.46, ch * 0.46, big ? '#e4d6bb' : '#2b2622');
    diamond(g, cx, cy, cw * 0.30, ch * 0.30, big ? '#b7672c' : '#c9a45c');
    diamond(g, cx, cy, cw * 0.12, ch * 0.12, big ? '#2b2622' : '#e4d6bb');
  }
  // worn patches
  for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(230,215,190,${0.03 + r() * 0.06})`; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 110, 14 + r() * 50, r() * 3, 0, 7); g.fill(); }
  grain(g, 0, 0, w, h, 34, 3);
}
function tri(g, x, y, s, dir) { g.beginPath(); g.moveTo(x, y + s * dir); g.lineTo(x + s, y - s * dir * 0); g.lineTo(x - s, y); g.closePath(); g.fill(); }
function diamond(g, cx, cy, rx, ry, col) { g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - ry); g.lineTo(cx + rx, cy); g.lineTo(cx, cy + ry); g.lineTo(cx - rx, cy); g.closePath(); g.fill(); }

function painting(g, w, h) {
  const r = rnd(21);
  g.fillStyle = '#d8cdb9'; g.fillRect(0, 0, w, h);
  const blocks = [['#b9482b', 0.06, 0.10, 0.50, 0.52], ['#1f2c3a', 0.44, 0.30, 0.50, 0.60], ['#d9a441', 0.10, 0.58, 0.30, 0.32], ['#efe6d4', 0.58, 0.08, 0.30, 0.20]];
  for (const [c, x, y, bw, bh] of blocks) {
    g.fillStyle = c; g.globalAlpha = 0.93;
    g.beginPath(); const X = x * w, Y = y * h, W = bw * w, H = bh * h, j = () => (r() - 0.5) * 16;
    g.moveTo(X + j(), Y + j()); g.lineTo(X + W + j(), Y + j()); g.lineTo(X + W + j(), Y + H + j()); g.lineTo(X + j(), Y + H + j()); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
  g.strokeStyle = '#17130f'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.arc(w * 0.47, h * 0.47, h * 0.26, 2.4, 5.6); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.08, h * 0.9); g.lineTo(w * 0.92, h * 0.84); g.stroke();
  // brush texture
  for (let k = 0; k < 900; k++) { g.strokeStyle = `rgba(${r() > 0.5 ? '255,245,225' : '20,14,8'},${0.03 + r() * 0.05})`; g.lineWidth = 1 + r() * 3; const x = r() * w, y = r() * h, l = 20 + r() * 80; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (r() - 0.5) * 8); g.stroke(); }
  grain(g, 0, 0, w, h, 22, 5);
}

function poster(g, w, h, kind) {
  const r = rnd(40 + kind);
  const text = (s, x, y, size, weight = 600, col = '#17130f', align = 'left') => { g.font = `${weight} ${size}px ${F}`; g.fillStyle = col; g.textAlign = align; g.fillText(s, x, y); };
  if (kind === 1) {            // sun over slabs
    g.fillStyle = '#e9dfcb'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d5562b'; g.beginPath(); g.arc(w * 0.5, h * 0.34, w * 0.27, 0, 7); g.fill();
    g.fillStyle = '#1d1a17'; g.fillRect(w * 0.12, h * 0.46, w * 0.32, h * 0.3); g.fillRect(w * 0.40, h * 0.38, w * 0.2, h * 0.38); g.fillRect(w * 0.58, h * 0.52, w * 0.3, h * 0.24);
    g.fillStyle = '#e9dfcb'; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) g.fillRect(w * 0.15 + i * w * 0.055, h * 0.49 + j * h * 0.06, w * 0.03, h * 0.035);
    text('BÉTON BRUT', w * 0.12, h * 0.86, 44, 600); text('An exhibition of raw concrete · 1972', w * 0.12, h * 0.91, 15, 400);
  } else if (kind === 2) {     // concentric record grooves
    g.fillStyle = '#20324a'; g.fillRect(0, 0, w, h);
    for (let i = 14; i > 0; i--) { g.strokeStyle = i % 2 ? '#e8dcc6' : '#d98f2b'; g.lineWidth = 5; g.beginPath(); g.arc(w * 0.5, h * 0.42, i * w * 0.028, 0, 7); g.stroke(); }
    g.fillStyle = '#d5562b'; g.beginPath(); g.arc(w * 0.5, h * 0.42, w * 0.05, 0, 7); g.fill();
    text('SIDE A', w * 0.5, h * 0.84, 58, 600, '#e8dcc6', 'center'); text('33 ⅓ RPM · STEREO', w * 0.5, h * 0.9, 16, 500, '#d98f2b', 'center');
  } else if (kind === 3) {     // stacked colour bars
    g.fillStyle = '#b83a2c'; g.fillRect(0, 0, w, h);
    const cols = ['#f0e4cf', '#e3a52f', '#1d1a17', '#f0e4cf', '#2e5a55'];
    cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(w * 0.14, h * (0.12 + i * 0.115), w * (0.72 - i * 0.09), h * 0.085); });
    text('LISTEN', w * 0.14, h * 0.82, 70, 600, '#f0e4cf'); text('LOUDER', w * 0.14, h * 0.91, 70, 600, '#1d1a17');
  } else {                     // grid of half circles
    g.fillStyle = '#e6e1d6'; g.fillRect(0, 0, w, h);
    const cols = ['#1d1a17', '#c9542e', '#3d6b7a', '#d9a441'];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { g.fillStyle = cols[Math.floor(r() * 4)]; g.beginPath(); g.arc(w * (0.2 + i * 0.2), h * (0.14 + j * 0.14), w * 0.085, r() > 0.5 ? 0 : Math.PI, r() > 0.5 ? Math.PI : Math.PI * 2); g.fill(); }
    text('FORM / 04', w * 0.12, h * 0.9, 34, 600);
  }
  grain(g, 0, 0, w, h, 18, 9 + kind);
}

function sleeve(g, w, h, i) {
  const r = rnd(100 + i * 13), pal = [['#e9dfcb', '#d5562b', '#1d1a17'], ['#1e2a38', '#e3a52f', '#f0e4cf'], ['#c94f7c', '#f3d9c9', '#2a1a22'], ['#2e5a55', '#f0e4cf', '#d98f2b'], ['#111', '#ddd', '#b83a2c'], ['#d9a441', '#1d1a17', '#f0e4cf'], ['#6d4fa3', '#f0e4cf', '#111'], ['#f0e4cf', '#20324a', '#c9542e']][i % 8];
  g.fillStyle = pal[0]; g.fillRect(0, 0, w, h);
  const kind = i % 4;
  if (kind === 0) { g.fillStyle = pal[1]; g.beginPath(); g.arc(w / 2, h / 2, w * 0.33, 0, 7); g.fill(); g.fillStyle = pal[2]; g.beginPath(); g.arc(w / 2, h / 2, w * 0.12, 0, 7); g.fill(); }
  if (kind === 1) { for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? pal[1] : pal[2]; g.fillRect(0, h * 0.1 + k * h * 0.09, w * (0.3 + r() * 0.7), h * 0.05); } }
  if (kind === 2) { g.fillStyle = pal[1]; g.beginPath(); g.moveTo(0, h); g.lineTo(w, h * 0.25); g.lineTo(w, h); g.fill(); g.fillStyle = pal[2]; g.beginPath(); g.arc(w * 0.3, h * 0.32, w * 0.14, 0, 7); g.fill(); }
  if (kind === 3) { g.strokeStyle = pal[1]; g.lineWidth = 6; for (let k = 1; k < 7; k++) g.strokeRect(w * 0.07 * k, h * 0.07 * k, w * (1 - 0.14 * k), h * (1 - 0.14 * k)); }
  g.font = `600 17px ${F}`; g.fillStyle = pal[2]; g.textAlign = 'left'; g.fillText(['NIGHT SWIM', 'SLOW HOURS', 'PINK STATIC', 'GREEN ROOM', 'B-SIDES', 'GOLD TAPE', 'VIOLET HOUR', 'LOW TIDE'][i % 8], 14, h - 16);
  g.fillStyle = 'rgba(0,0,0,.08)'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.46, 0, 7); g.arc(w / 2, h / 2, w * 0.44, 0, 7, true); g.fill();   // ring wear
  grain(g, 0, 0, w, h, 20, 60 + i);
}

function magazine(g, w, h, i) {
  const bg = ['#e8dfd0', '#b23a2a', '#2f4c5c'][i], fg = ['#1d1a17', '#f3e9d6', '#f3e9d6'][i];
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.font = `600 58px ${F}`; g.fillStyle = fg; g.textAlign = 'left'; g.fillText(['DECK', 'FORM', 'HAUS'][i], 16, 66);
  g.fillStyle = ['#c9542e', '#e3a52f', '#d98f2b'][i]; g.fillRect(16, 92, w - 32, h * 0.46);
  g.fillStyle = fg; g.globalAlpha = 0.85; g.beginPath(); g.arc(w * 0.5, 92 + h * 0.23, w * 0.2, 0, 7); g.fill(); g.globalAlpha = 1;
  g.font = `500 13px ${F}`; g.fillText(['Living with concrete', 'The listening room', 'Homes for records'][i], 16, h - 46); g.font = `400 11px ${F}`; g.fillText('Issue ' + (12 + i * 7), 16, h - 26);
  grain(g, 0, 0, w, h, 16, 80 + i);
}

// A wall of pasted-up gig posters, torn and layered, with a spray tag across them.
function bills(g, w, h) {
  const r = rnd(300);
  g.fillStyle = '#5a4a40'; g.fillRect(0, 0, w, h);
  const names = ['NIGHT SWIM', 'PINK STATIC', 'LOW TIDE', 'THE SLOW HOURS', 'GOLD TAPE', 'VIOLET HOUR', 'GREEN ROOM', 'B-SIDES'], cols = [['#e8dcc6', '#1d1a17'], ['#d5562b', '#f0e4cf'], ['#1e2a38', '#e3a52f'], ['#c94f7c', '#fff1e6'], ['#e3a52f', '#1d1a17'], ['#2e5a55', '#f0e4cf'], ['#111', '#e8dcc6']];
  for (let k = 0; k < 16; k++) {
    const pw = 150 + r() * 60, ph = pw * 1.38, x = -20 + (k % 8) * (w / 7.6) + (r() - 0.5) * 40, y = (k < 8 ? 0 : h - ph) + (r() - 0.5) * 30 + (k < 8 ? 10 : -10), [bg, fg] = cols[Math.floor(r() * cols.length)];
    g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate((r() - 0.5) * 0.09); g.translate(-pw / 2, -ph / 2);
    g.fillStyle = bg; g.fillRect(0, 0, pw, ph);
    g.fillStyle = fg; g.globalAlpha = 0.9; g.beginPath(); g.arc(pw / 2, ph * 0.38, pw * (0.18 + r() * 0.14), 0, 7); g.fill(); g.globalAlpha = 1;
    g.font = `600 ${Math.floor(pw * 0.13)}px ${F}`; g.textAlign = 'center'; g.fillText(names[Math.floor(r() * names.length)], pw / 2, ph * 0.72, pw * 0.9);
    g.font = `500 ${Math.floor(pw * 0.065)}px ${F}`; g.fillText(['FRI 12 · DOORS 8PM', 'SAT 20 · THE BASEMENT', 'LIVE · ONE NIGHT ONLY', 'THU 03 · ALL AGES'][Math.floor(r() * 4)], pw / 2, ph * 0.84, pw * 0.9);
    // torn corner showing the wall or the poster underneath
    if (r() < 0.6) { g.fillStyle = r() < 0.5 ? '#5a4a40' : '#d9d0c0'; g.beginPath(); const cx = r() < 0.5 ? 0 : pw, cy = r() < 0.5 ? 0 : ph; g.moveTo(cx, cy); g.lineTo(cx + (cx ? -1 : 1) * pw * (0.2 + r() * 0.3), cy); g.lineTo(cx + (cx ? -1 : 1) * pw * 0.1, cy + (cy ? -1 : 1) * ph * 0.12); g.lineTo(cx, cy + (cy ? -1 : 1) * ph * (0.15 + r() * 0.25)); g.fill(); }
    g.restore();
  }
  // spray tag
  g.strokeStyle = '#ff4fa3'; g.lineWidth = 13; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 0.85;
  g.beginPath(); g.moveTo(w * 0.30, h * 0.7); g.bezierCurveTo(w * 0.34, h * 0.1, w * 0.40, h * 0.95, w * 0.44, h * 0.3); g.bezierCurveTo(w * 0.47, h * 0.9, w * 0.52, h * 0.2, w * 0.56, h * 0.65); g.bezierCurveTo(w * 0.6, h * 0.85, w * 0.66, h * 0.4, w * 0.62, h * 0.3); g.stroke();
  g.lineWidth = 5; for (let k = 0; k < 5; k++) { const x = w * (0.32 + k * 0.07); g.beginPath(); g.moveTo(x, h * 0.72); g.lineTo(x + 2, h * (0.8 + r() * 0.18)); g.stroke(); }
  g.globalAlpha = 1;
  // weather: streaks and fading
  for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${r() > 0.5 ? '40,30,25' : '225,215,200'},${0.04 + r() * 0.08})`; g.fillRect(r() * w, 0, 3 + r() * 14, h); }
  grain(g, 0, 0, w, h, 26, 31);
}

export async function drawDecals() {
  try { await Promise.all([document.fonts.load(`600 40px ${F}`), document.fonts.load(`400 16px ${F}`), document.fonts.load(`500 16px ${F}`)]); } catch { /* fall back to system font */ }
  const c = document.createElement('canvas'); c.width = c.height = DECAL_ATLAS;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#777'; g.fillRect(0, 0, c.width, c.height);
  const into = (name, fn) => { const [x, y, w, h] = DECALS[name].rect; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(g, w, h); g.restore(); };
  // grain() uses absolute pixel coordinates, so draw each decal on its own small canvas instead
  const tile = (name, fn) => { const [x, y, w, h] = DECALS[name].rect, t = document.createElement('canvas'); t.width = w; t.height = h; fn(t.getContext('2d', { willReadFrequently: true }), w, h); g.drawImage(t, x, y); };
  void into;
  tile('rug', rug); tile('painting', painting);
  for (let i = 1; i <= 4; i++) tile('poster' + i, (gg, w, h) => poster(gg, w, h, i));
  for (let i = 0; i < 8; i++) tile('sleeve' + i, (gg, w, h) => sleeve(gg, w, h, i));
  for (let i = 0; i < 3; i++) tile('mag' + i, (gg, w, h) => magazine(gg, w, h, i));
  tile('bills', bills);
  drawAlleySigns(tile);
  return c;
}

// ============================================================================ the alley
// Metal signs go into the main decal atlas (rects in world.js). Everything sprayed, pasted or spilled
// (graffiti, stencils, stickers, paste-ups, stains) and what is behind each window pane is drawn onto
// two more canvases by drawAlleyInk(), which alley.js maps onto flat quads. All of it is invented.
function vnoise2(seed) {
  const r = rnd(seed), P = new Float32Array(4096); for (let i = 0; i < 4096; i++) P[i] = r();
  const at = (x, y) => P[(x & 63) + (y & 63) * 64];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
}
// Wear paint away in patches (multiplies alpha by noise). amount 0.3 = a few chips, 0.6 = mostly gone.
function chip(g, w, h, seed, amount = 0.4, scale = 0.05) {
  const n = vnoise2(seed), img = g.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    if (!d[i]) continue;
    const v = n(x * scale, y * scale) * 0.55 + n(x * scale * 3.1, y * scale * 3.1) * 0.3 + n(x * scale * 9.3, y * scale * 9.3) * 0.15;
    d[i] *= Math.min(1, Math.max(0, (v - (amount - 0.25)) / 0.16));
  }
  g.putImageData(img, 0, 0);
}
const pickOf = (r, a) => a[Math.floor(r() * a.length)];
const rrect = (g, x, y, w, h, q) => { g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.closePath(); };

function alleySign(g, w, h, kind) {
  const text = (s, x, y, size, col, weight = 600, align = 'center', maxW) => { g.font = `${weight} ${size}px ${F}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, maxW); };
  if (kind === 'stPlate') {
    g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b3c8c'; rrect(g, 5, 5, w - 10, h - 10, 8); g.fill();
    g.strokeStyle = '#e9e6dc'; g.lineWidth = 2.5; rrect(g, 11, 11, w - 22, h - 22, 5); g.stroke(); text('214', w / 2, h / 2 + 3, 58, '#f1eee4');
  } else if (kind === 'shopSign') {
    g.fillStyle = '#e6d8b8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1f4a36'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
    const word = 'NINE CATS LAUNDRY'; g.font = `600 37px ${F}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    let x = 26; [...word].forEach((ch, k) => { g.save(); g.translate(x, 37 + ((k * 7) % 3 - 1) * 1.6); g.rotate(((k * 5) % 5 - 2) * 0.012); g.fillStyle = '#7a1d12'; g.fillText(ch, 2, 2); g.fillStyle = '#c23a22'; g.fillText(ch, 0, 0); g.restore(); x += g.measureText(ch).width + 2.5; });
    text('wash · dry · fold      service door at rear', w / 2, 72, 15, '#1f4a36', 500);
  } else if (kind === 'deliv') {
    g.fillStyle = '#e8e6df'; g.fillRect(0, 0, w, h); g.strokeStyle = '#141414'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#141414'; g.beginPath(); g.moveTo(22, h / 2); g.lineTo(62, h / 2 - 24); g.lineTo(62, h / 2 - 9); g.lineTo(104, h / 2 - 9); g.lineTo(104, h / 2 + 9); g.lineTo(62, h / 2 + 9); g.lineTo(62, h / 2 + 24); g.closePath(); g.fill();
    text('DELIVERIES', 232, h / 2 + 2, 40, '#141414', 600, 'center', 236);
  } else if (kind === 'noPark') {
    g.fillStyle = '#eceae3'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c3261c'; g.lineWidth = 6; rrect(g, 7, 7, w - 14, h - 14, 10); g.stroke();
    g.lineWidth = 11; g.beginPath(); g.arc(w / 2, 74, 42, 0, 7); g.stroke(); text('P', w / 2, 77, 60, '#141414');
    g.beginPath(); g.moveTo(w / 2 - 30, 44); g.lineTo(w / 2 + 30, 104); g.stroke();
    text('NO PARKING', w / 2, 150, 25, '#c3261c'); text('ANY TIME', w / 2, 180, 25, '#c3261c'); text('active driveway', w / 2, 210, 14, '#141414', 500);
  } else if (kind === 'privateSign') {
    g.fillStyle = '#e3b21a'; g.fillRect(0, 0, w, h); g.fillStyle = '#141414'; g.fillRect(0, 0, w, 64); text('NOTICE', w / 2, 34, 38, '#e3b21a');
    text('PRIVATE', w / 2, 96, 29, '#141414'); text('PROPERTY', w / 2, 128, 29, '#141414'); text('NO DUMPING', w / 2, 170, 22, '#141414'); text('violators will be towed', w / 2, 204, 13, '#141414', 500);
  } else {
    g.fillStyle = '#e3b21a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#141414'; g.lineWidth = 5; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#141414'; g.beginPath(); g.moveTo(w - 22, 62); g.lineTo(w - 70, 22); g.lineTo(w - 70, 46); g.lineTo(24, 46); g.lineTo(24, 78); g.lineTo(w - 70, 78); g.lineTo(w - 70, 102); g.closePath(); g.fill();
    text('LOADING ZONE', w / 2, 132, 20, '#141414');
  }
  // sun-fade, grime streaks, a few scratches, rusty fixings
  const r = rnd(kind.length * 31 + w);
  for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(${r() > 0.4 ? '50,34,20' : '235,230,220'},${0.05 + r() * 0.1})`; g.fillRect(r() * w, 0, 2 + r() * 9, h); }
  g.strokeStyle = 'rgba(30,22,16,.35)'; g.lineWidth = 1; for (let k = 0; k < 7; k++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 30); g.stroke(); }
  for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) { g.fillStyle = '#5b5148'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.fillStyle = 'rgba(110,50,15,.5)'; g.fillRect(x - 1.5, y, 3, 16); }
  grain(g, 0, 0, w, h, 20, 17);
}

// ---- ink atlas: name -> [x, y, w, h]
export const ALLEY_INK = {};
for (let i = 0; i < 3; i++) ALLEY_INK['throw' + i] = [i * 684, 0, 680, 340];
for (let i = 0; i < 6; i++) ALLEY_INK['tag' + i] = [i * 340, 344, 336, 200];
for (let i = 0; i < 4; i++) ALLEY_INK['sten' + i] = [i * 512, 548, 508, 100];
for (let i = 0; i < 3; i++) ALLEY_INK['stick' + i] = [i * 340, 652, 336, 256];
for (let i = 0; i < 4; i++) ALLEY_INK['paste' + i] = [1024 + i * 256, 652, 252, 320];
for (let i = 0; i < 4; i++) ALLEY_INK['drip' + i] = [i * 128, 976, 124, 512];
Object.assign(ALLEY_INK, {
  soot: [512, 976, 256, 256], oil0: [768, 976, 256, 256], oil1: [1024, 976, 256, 256], manhole: [1280, 976, 256, 256], buff0: [1536, 976, 508, 250],
  patch: [512, 1236, 508, 250], buff1: [1024, 1236, 508, 250], hatch: [1536, 1236, 508, 122], grease: [1536, 1362, 508, 124],
});
for (let i = 0; i < 4; i++) ALLEY_INK['litter' + i] = [i * 128, 1492, 124, 124];
export const ALLEY_INK_SIZE = [2048, 1620];
export const ALLEY_PANES = 8, ALLEY_PANE_SIZE = [256, 320];     // panes canvas: 8 tiles side by side

// Soft-edged spray line through points, with the odd drip.
function spray(g, pts, col, lw, r, drip = 0.22) {
  g.save(); g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
  const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); const l = pts[pts.length - 1]; g.lineTo(l[0], l[1]); };
  g.globalAlpha = 0.22; g.lineWidth = lw * 2; g.filter = `blur(${(lw * 0.45).toFixed(1)}px)`; path(); g.stroke();
  g.filter = 'none'; g.globalAlpha = 0.95; g.lineWidth = lw; path(); g.stroke();
  g.lineWidth = Math.max(1.5, lw * 0.28); g.globalAlpha = 0.9;
  for (const p of pts) if (r() < drip) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + (r() - 0.5) * 2, p[1] + lw * (2 + r() * 5)); g.stroke(); }
  g.restore();
}
function tag(g, w, h, i) {
  const r = rnd(900 + i * 17), col = ['#0c0c0e', '#f2efe6', '#ff4fa3', '#c9ccd2', '#d8261c', '#27c4b8'][i % 6], lw = 6 + r() * 4;
  const n = 4 + Math.floor(r() * 2), cw = (w - 60) / n, top = 26, bot = h - 62;
  for (let k = 0; k < n; k++) {
    const x0 = 28 + k * cw, pts = [], m = 3 + Math.floor(r() * 3);
    for (let j = 0; j < m; j++) pts.push([x0 + r() * cw * 1.1, j % 2 ? bot - r() * (bot - top) * 0.3 : top + r() * (bot - top) * 0.35]);
    if (r() < 0.5) pts.push([x0 + cw * (0.2 + r() * 0.6), (top + bot) / 2]);
    spray(g, pts, col, lw, r);
  }
  spray(g, [[16, h - 44 + r() * 8], [w * 0.45, h - 30 - r() * 10], [w - 22, h - 46 + r() * 12]], col, lw * 0.8, r, 0.5);
  const sx = w - 40 - r() * 30, sy = 30 + r() * 20, star = []; for (let k = 0; k < 6; k++) { const a = k * Math.PI * 0.8 - 1.57; star.push([sx + Math.cos(a) * 17, sy + Math.sin(a) * 17]); }
  spray(g, star, col, lw * 0.5, r, 0);
  chip(g, w, h, 40 + i, 0.33 + (i % 3) * 0.05, 0.07);
}
function throwup(g, w, h, i) {
  const word = ['VELM', 'PLUX', 'GROZ'][i], [fill, edge, shine] = [['#e6e2d6', '#0b0b0d', '#ffffff'], ['#ff5aa8', '#1a0a1e', '#ffd6ec'], ['#f0ae1a', '#1c0f06', '#fff2b8']][i], r = rnd(700 + i);
  g.font = `600 ${Math.floor(h * 0.62)}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineCap = 'round';
  const cw = (w - 150) / word.length;
  const each = fn => [...word].forEach((ch, k) => { g.save(); g.translate(75 + cw * (k + 0.5), h * 0.47 + ((k * 37) % 3 - 1) * 8); g.rotate(((k * 53) % 5 - 2) * 0.04); fn(ch, k); g.restore(); });
  each(ch => { g.strokeStyle = edge; g.globalAlpha = 0.85; g.lineWidth = 58; g.strokeText(ch, 12, 14); }); g.globalAlpha = 1;
  each(ch => { g.strokeStyle = edge; g.lineWidth = 56; g.strokeText(ch, 0, 0); g.strokeStyle = fill; g.lineWidth = 40; g.strokeText(ch, 0, 0); g.fillStyle = fill; g.fillText(ch, 0, 0); });
  each(() => { g.strokeStyle = shine; g.lineWidth = 7; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(-cw * 0.3, -h * 0.2); g.lineTo(-cw * 0.2, -h * 0.26); g.stroke(); g.beginPath(); g.arc(-cw * 0.33, -h * 0.13, 3.5, 0, 7); g.stroke(); }); g.globalAlpha = 1;
  g.strokeStyle = fill; g.lineWidth = 7; for (let k = 0; k < 7; k++) { const x = 90 + r() * (w - 180); g.beginPath(); g.moveTo(x, h * 0.72); g.lineTo(x + 1, h * (0.8 + r() * 0.17)); g.stroke(); }
  spray(g, [[40, h - 30], [w * 0.3, h - 18], [w * 0.7, h - 34], [w - 40, h - 22]], edge, 6, r, 0.3);
  chip(g, w, h, 60 + i, 0.3, 0.035);
}
function stencil(g, w, h, i) {
  const txt = ['POST NO BILLS', 'NO PARKING', 'DELIVERIES', 'NO DUMPING'][i], col = ['#ece8dc', '#d3251b', '#ece8dc', '#101012'][i];
  g.font = `600 ${Math.floor(h * 0.6)}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.filter = 'blur(7px)'; g.globalAlpha = 0.28; g.fillStyle = col; g.fillText(txt, w / 2, h / 2, w - 50); g.restore();
  g.fillStyle = col; g.fillText(txt, w / 2, h / 2 + 2, w - 50);
  g.globalCompositeOperation = 'destination-out'; g.fillRect(0, h / 2 - 0.5, w, 3.5); g.globalCompositeOperation = 'source-over';      // stencil bridge
  chip(g, w, h, 80 + i, 0.36, 0.09);
}
function stickers(g, w, h, i) {
  const r = rnd(500 + i * 7), words = ['OK!', 'ZZZ', 'hi-fi', 'NOPE', 'CLUB 9', 'ugh', 'XO', 'SLOW', '24HR', 'yes??', 'BZZT', 'MOTH'], cols = ['#f2efe6', '#ffd21f', '#ff4fa3', '#27c4b8', '#101012', '#d8261c', '#3b6fe0', '#f2efe6'];
  for (let k = 0; k < 14; k++) {
    const sw = 46 + r() * 58, sh = 30 + r() * 40, x = 26 + r() * (w - 52 - sw), y = 18 + r() * (h - 36 - sh), kind = Math.floor(r() * 4), bg = pickOf(r, cols), fg = bg === '#101012' || bg === '#d8261c' || bg === '#3b6fe0' ? '#f2efe6' : '#101012';
    g.save(); g.translate(x + sw / 2, y + sh / 2); g.rotate((r() - 0.5) * 0.7); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 0) { g.fillStyle = bg; rrect(g, -sw / 2, -sh / 2, sw, sh, 5); g.fill(); g.font = `600 ${Math.floor(sh * 0.5)}px ${F}`; g.fillStyle = fg; g.fillText(pickOf(r, words), 0, 1, sw - 8); }
    else if (kind === 1) { const q = Math.min(sw, sh * 1.3) / 2; g.fillStyle = bg; g.beginPath(); g.arc(0, 0, q, 0, 7); g.fill(); g.fillStyle = fg; g.beginPath(); g.arc(-q * 0.33, -q * 0.15, q * 0.12, 0, 7); g.arc(q * 0.33, -q * 0.15, q * 0.12, 0, 7); g.fill(); g.strokeStyle = fg; g.lineWidth = 2.5; g.beginPath(); g.arc(0, q * 0.05, q * 0.5, 0.4, 2.74); g.stroke(); }
    else if (kind === 2) { g.fillStyle = '#d8261c'; rrect(g, -sw / 2, -sh / 2, sw, sh, 4); g.fill(); g.fillStyle = '#f2efe6'; g.fillRect(-sw / 2 + 3, -sh / 2 + sh * 0.36, sw - 6, sh * 0.56); g.font = `600 ${Math.floor(sh * 0.22)}px ${F}`; g.fillText('HELLO', 0, -sh / 2 + sh * 0.2); g.strokeStyle = '#101012'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-sw * 0.36, sh * 0.2); for (let q = 1; q <= 6; q++) g.lineTo(-sw * 0.36 + q * sw * 0.12, sh * (0.2 + (q % 2 ? -0.16 : 0.08) * (0.5 + r()))); g.stroke(); }
    else { g.fillStyle = '#ebe7dc'; g.fillRect(-sw / 2, -sh / 2, sw, sh); g.fillStyle = '#101012'; g.fillRect(-sw / 2 + 4, -sh / 2 + 4, sw * 0.3, 5); for (let q = 0; q < 3; q++) g.fillRect(-sw / 2 + 4, -sh / 2 + 14 + q * 6, sw * (0.5 + r() * 0.4), 1.5); }
    if (r() < 0.4) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); const cx = r() < 0.5 ? -sw / 2 : sw / 2, cy = r() < 0.5 ? -sh / 2 : sh / 2; g.moveTo(cx, cy); g.lineTo(cx - Math.sign(cx) * sw * (0.3 + r() * 0.4), cy); g.lineTo(cx, cy - Math.sign(cy) * sh * (0.4 + r() * 0.5)); g.fill(); g.globalCompositeOperation = 'source-over'; }   // half peeled off
    g.restore();
  }
  chip(g, w, h, 20 + i, 0.3, 0.12);
}
function paste(g, w, h, i) {
  const r = rnd(1500 + i * 3), text = (s, x, y, size, col, weight = 600, maxW) => { g.font = `${weight} ${size}px ${F}`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, maxW); };
  g.save(); g.translate(w / 2, h / 2); g.rotate((r() - 0.5) * 0.05); g.translate(-w / 2, -h / 2);
  const X = 14, Y = 12, pw = w - 28, ph = h - 24;
  if (i === 0) {             // lost cat flyer with tear-off tabs
    g.fillStyle = '#ece8dd'; g.fillRect(X, Y, pw, ph); text('LOST CAT', w / 2, Y + 36, 40, '#141414', 600, pw - 16);
    g.fillStyle = '#2a2622'; g.beginPath(); g.ellipse(w / 2, Y + 128, 48, 38, 0, 0, 7); g.fill(); g.beginPath(); g.arc(w / 2 + 40, Y + 90, 24, 0, 7); g.fill();
    g.beginPath(); g.moveTo(w / 2 + 22, Y + 78); g.lineTo(w / 2 + 26, Y + 54); g.lineTo(w / 2 + 40, Y + 70); g.lineTo(w / 2 + 54, Y + 54); g.lineTo(w / 2 + 60, Y + 80); g.fill();
    g.strokeStyle = '#2a2622'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2 - 44, Y + 120); g.quadraticCurveTo(w / 2 - 90, Y + 100, w / 2 - 76, Y + 62); g.stroke();
    text('answers to “Biscuit”', w / 2, Y + 196, 17, '#141414', 500); text('grey · very loud · reward', w / 2, Y + 218, 14, '#141414', 400);
    g.strokeStyle = '#141414'; g.lineWidth = 1; for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(X + k * pw / 8, Y + ph - 54); g.lineTo(X + k * pw / 8, Y + ph); g.stroke(); }
    g.globalCompositeOperation = 'destination-out'; for (const k of [1, 4, 5]) g.fillRect(X + k * pw / 8, Y + ph - 54, pw / 8, 56); g.globalCompositeOperation = 'source-over';
  } else if (i === 1) {      // drummer wanted
    g.fillStyle = '#f0c81e'; g.fillRect(X, Y, pw, ph); text('DRUMMER', w / 2, Y + 50, 50, '#141414', 600, pw - 14); text('WANTED', w / 2, Y + 100, 50, '#141414', 600, pw - 14);
    g.strokeStyle = '#141414'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, Y + 176, 40, 0, 7); g.stroke(); g.beginPath(); g.moveTo(w / 2 - 60, Y + 130); g.lineTo(w / 2 + 6, Y + 176); g.moveTo(w / 2 + 60, Y + 130); g.lineTo(w / 2 - 6, Y + 176); g.stroke();
    text('loud band · no flakes', w / 2, Y + 244, 17, '#141414', 500); text('ask at the laundromat', w / 2, Y + 268, 14, '#141414', 400);
  } else if (i === 2) {      // club night
    g.fillStyle = '#1b1430'; g.fillRect(X, Y, pw, ph);
    for (let yy = 0; yy < 9; yy++) for (let xx = 0; xx < 9; xx++) { const q = 2 + 9 * Math.max(0, 1 - Math.hypot(xx - 4, yy - 3.4) / 5.4); g.fillStyle = '#ff4fa3'; g.beginPath(); g.arc(X + 20 + xx * (pw - 40) / 8, Y + 22 + yy * 21, q, 0, 7); g.fill(); }
    text('SAT NITE', w / 2, Y + 226, 42, '#f2efe6', 600, pw - 16); text('BASEMENT · 11 TIL LATE', w / 2, Y + 264, 14, '#ff4fa3', 500);
  } else {                   // the ghost of older posters, mostly ripped away
    for (let k = 0; k < 5; k++) { g.fillStyle = pickOf(r, ['#d9d2c2', '#b9c4c9', '#c9b7a0', '#e3dccb']); g.fillRect(X + r() * 40, Y + k * ph / 5 + r() * 10, pw - 40 - r() * 60, ph / 5 - 6 - r() * 20); }
    text('TONIGHT', w / 2, Y + 60, 34, 'rgba(20,20,20,.7)'); text('ONE NIGHT', w / 2, Y + 190, 26, 'rgba(160,30,20,.7)');
  }
  g.restore();
  // torn edges and missing corners, then weather
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < (i === 3 ? 26 : 9); k++) { const e = Math.floor(r() * 4), t = r(), s = 14 + r() * (i === 3 ? 70 : 38), cx = e < 2 ? t * w : e === 2 ? 0 : w, cy = e < 2 ? (e ? h : 0) : t * h; g.beginPath(); g.moveTo(cx - s, cy - s * (0.3 + r())); g.lineTo(cx + s * r(), cy - s); g.lineTo(cx + s, cy + s * r()); g.lineTo(cx - s * r(), cy + s); g.closePath(); g.fill(); }
  g.globalCompositeOperation = 'source-atop';
  for (let k = 0; k < 18; k++) { g.fillStyle = `rgba(${r() > 0.5 ? '50,36,24' : '230,224,210'},${0.05 + r() * 0.09})`; g.fillRect(r() * w, 0, 3 + r() * 12, h); }
  g.globalCompositeOperation = 'source-over';
  chip(g, w, h, 30 + i, i === 3 ? 0.45 : 0.31, 0.05);
}
function dripStain(g, w, h, i) {
  const r = rnd(1200 + i), col = ['22,16,10', '70,36,12', '10,10,11', '60,56,40'][i];
  g.filter = 'blur(1.6px)';
  for (let k = 0; k < 10; k++) {
    const x = w * (0.16 + 0.68 * r()), len = h * (0.3 + 0.68 * r()), ww = 3 + r() * 11, gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, `rgba(${col},${0.45 + 0.35 * r()})`); gr.addColorStop(0.6, `rgba(${col},${0.2 + 0.15 * r()})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - ww, 0); g.quadraticCurveTo(x - ww * 0.3, len * 0.5, x + (r() - 0.5) * 6, len); g.quadraticCurveTo(x + ww * 0.3, len * 0.5, x + ww, 0); g.fill();
  }
  g.filter = 'none';
}
function blot(g, w, h, kind) {
  const r = rnd(1300 + kind.length * 7 + kind.charCodeAt(kind.length - 1));
  if (kind === 'soot' || kind === 'grease') {
    const col = kind === 'soot' ? '8,8,9' : '32,22,10';
    for (let k = 0; k < 26; k++) {
      const x = w * (0.2 + 0.6 * r()), y = kind === 'soot' ? h * (0.25 + 0.5 * r()) : h * 0.1 * r(), q = (kind === 'soot' ? 0.13 : 0.05) * w * (0.5 + r()), len = kind === 'soot' ? q : h * (0.4 + 0.55 * r());
      const gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, `rgba(${col},${0.3 + 0.25 * r()})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1, len / q); g.translate(-x, -y); g.fillRect(x - q, y - q, q * 2, q * 2); g.restore();
    }
  } else {                   // oil on the ground: a dark irregular pool with a faint rainbow rim
    g.filter = 'blur(3px)';
    for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(6,6,8,${0.35 + 0.3 * r()})`; g.beginPath(); g.ellipse(w * (0.35 + 0.3 * r()), h * (0.35 + 0.3 * r()), w * (0.1 + 0.2 * r()), h * (0.08 + 0.16 * r()), r() * 3, 0, 7); g.fill(); }
    g.filter = 'blur(2px)'; g.lineWidth = 3;
    ['rgba(120,60,160,.25)', 'rgba(40,130,150,.22)', 'rgba(170,150,50,.18)'].forEach((c, k) => { g.strokeStyle = c; g.beginPath(); g.ellipse(w * 0.5, h * 0.5, w * (0.2 + k * 0.035), h * (0.15 + k * 0.03), 0.4, 0, 7); g.stroke(); });
    g.filter = 'none';
  }
}
function manhole(g, w, h) {
  const c = w / 2, r = rnd(77);
  g.fillStyle = '#1c1a18'; g.beginPath(); g.arc(c, c, c - 4, 0, 7); g.fill();
  g.fillStyle = '#3a3531'; g.beginPath(); g.arc(c, c, c - 14, 0, 7); g.fill();
  g.strokeStyle = '#1c1a18'; g.lineWidth = 5; for (const q of [c - 30, c - 62]) { g.beginPath(); g.arc(c, c, q, 0, 7); g.stroke(); }
  g.save(); g.beginPath(); g.arc(c, c, c - 66, 0, 7); g.clip(); g.fillStyle = '#211f1c'; for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 0 : 8; x < w; x += 16) g.fillRect(x, y, 8, 8); g.restore();
  g.font = `600 17px ${F}`; g.fillStyle = '#18161a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...'CITY SEWER · 1974 · CITY SEWER · 1974 · '].forEach((ch, k, a) => { const t = k / a.length * 6.2832; g.save(); g.translate(c + Math.cos(t - 1.57) * (c - 46), c + Math.sin(t - 1.57) * (c - 46)); g.rotate(t); g.fillText(ch, 0, 0); g.restore(); });
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(120,60,20,${0.05 + r() * 0.12})`; g.beginPath(); g.arc(c + (r() - 0.5) * w * 0.8, c + (r() - 0.5) * w * 0.8, 4 + r() * 16, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
}
function paintPatch(g, w, h, kind) {
  const r = rnd(1400 + kind.charCodeAt(kind.length - 1));
  if (kind === 'patch') {     // asphalt repair: darker rectangle with tar seams
    g.fillStyle = 'rgba(10,10,12,.34)'; g.beginPath(); g.moveTo(14, 18); g.lineTo(w - 20, 10); g.lineTo(w - 12, h - 22); g.lineTo(22, h - 12); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(4,4,5,.6)'; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.3, 16); g.quadraticCurveTo(w * 0.36, h * 0.5, w * 0.28, h - 14); g.stroke();
    chip(g, w, h, 5, 0.28, 0.1);
  } else if (kind === 'hatch') {   // faded yellow keep-clear hatching
    g.save(); g.beginPath(); g.rect(6, 6, w - 12, h - 12); g.clip(); g.strokeStyle = '#d9a514'; g.lineWidth = 15; for (let x = -h; x < w; x += 58) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); } g.restore();
    g.strokeStyle = '#d9a514'; g.lineWidth = 9; g.strokeRect(8, 8, w - 16, h - 16);
    chip(g, w, h, 6, 0.5, 0.06);
  } else {                    // buffed-out graffiti: a roller-painted rectangle that never matches the wall
    const col = kind === 'buff0' ? '128,112,100' : '86,90,96';
    g.fillStyle = `rgba(${col},.62)`; g.beginPath(); g.moveTo(10, 16 + r() * 10); for (let x = 10; x <= w - 10; x += 30) g.lineTo(x, 10 + r() * 14); for (let y = 20; y <= h - 14; y += 26) g.lineTo(w - 8 - r() * 12, y); for (let x = w - 10; x >= 10; x -= 30) g.lineTo(x, h - 8 - r() * 16); for (let y = h - 20; y >= 20; y -= 26) g.lineTo(8 + r() * 12, y); g.closePath(); g.fill();
    g.globalCompositeOperation = 'source-atop';
    for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.05})`; g.fillRect(12 + r() * (w - 80), 12, 30 + r() * 40, h - 24); }
    g.globalCompositeOperation = 'source-over';
    chip(g, w, h, 7 + kind.length, 0.27, 0.05);
  }
}
function litter(g, w, h, i) {
  const r = rnd(1600 + i);
  g.save(); g.translate(w / 2, h / 2); g.rotate(r() * 3);
  if (i === 0) { g.fillStyle = '#d9d5c9'; g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, q = w * (0.26 + r() * 0.16); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.strokeStyle = 'rgba(60,60,60,.4)'; g.lineWidth = 1; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo((r() - 0.5) * w * 0.5, (r() - 0.5) * w * 0.5); g.lineTo((r() - 0.5) * w * 0.5, (r() - 0.5) * w * 0.5); g.stroke(); } }
  else if (i === 1) { g.fillStyle = '#e7e2d2'; g.fillRect(-w * 0.34, -h * 0.42, w * 0.68, h * 0.84); g.fillStyle = '#c23a22'; g.fillRect(-w * 0.34, -h * 0.42, w * 0.68, h * 0.2); g.fillStyle = '#333'; for (let k = 0; k < 6; k++) g.fillRect(-w * 0.28, -h * 0.14 + k * 9, w * (0.3 + r() * 0.26), 2.5); }
  else if (i === 2) { g.fillStyle = '#cfcabb'; g.fillRect(-w * 0.44, -h * 0.3, w * 0.88, h * 0.6); g.fillStyle = '#555'; for (let c = 0; c < 3; c++) for (let k = 0; k < 9; k++) g.fillRect(-w * 0.4 + c * w * 0.28, -h * 0.24 + k * 6.5, w * 0.23 * (0.6 + r() * 0.4), 1.6); g.fillStyle = '#222'; g.fillRect(-w * 0.4, -h * 0.27, w * 0.5, 5); }
  else { g.fillStyle = '#5b3a1e'; g.beginPath(); g.ellipse(0, 0, w * 0.34, h * 0.2, 0, 0, 7); g.fill(); g.fillStyle = '#e9e4d8'; g.beginPath(); g.ellipse(-3, -3, w * 0.3, h * 0.17, 0, 0, 7); g.fill(); g.fillStyle = '#d8261c'; g.fillRect(-w * 0.2, -6, w * 0.4, 9); }
  g.restore(); chip(g, w, h, 90 + i, 0.3, 0.08);
}

// What is behind the glass. Kinds 4, 5 and 7 are lit rooms.
function pane(g, w, h, kind) {
  const r = rnd(2000 + kind * 11), lit = kind === 4 || kind === 5 || kind === 7;
  const bg = g.createLinearGradient(0, 0, 0, h);
  if (kind === 7) { bg.addColorStop(0, '#0d1626'); bg.addColorStop(1, '#16304e'); }
  else if (lit) { bg.addColorStop(0, '#c98a3a'); bg.addColorStop(0.6, '#e9b25c'); bg.addColorStop(1, '#a86a2a'); }
  else { bg.addColorStop(0, '#0d1013'); bg.addColorStop(1, '#07090b'); }
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const blinds = (to, colA, colB, gap) => {
    for (let y = 0; y < to; y += 11) { const sk = (r() - 0.5) * 2; g.fillStyle = colA; g.beginPath(); g.moveTo(0, y + sk); g.lineTo(w, y - sk); g.lineTo(w, y + 8 - sk); g.lineTo(0, y + 8 + sk); g.fill(); g.fillStyle = colB; g.fillRect(0, y + 7, w, 1.6); }
    if (gap) { g.fillStyle = lit ? '#f6d28a' : '#07090b'; g.beginPath(); g.moveTo(w * 0.55, to * 0.5); g.lineTo(w * 0.86, to * 0.47); g.lineTo(w * 0.8, to * 0.56); g.lineTo(w * 0.58, to * 0.55); g.fill(); }
    g.fillStyle = colB; g.fillRect(0, to, w, 7); g.fillStyle = 'rgba(220,215,200,.7)'; g.fillRect(w * 0.82, 0, 1.5, to + 40);
  };
  const curtains = (colA, colB, open) => { for (const side of [0, 1]) { const cw = w * open * (0.8 + r() * 0.4); for (let x = 0; x < cw; x += 9) { const t = (Math.sin(x * 0.5 + side) + 1) / 2; g.fillStyle = t > 0.5 ? colA : colB; g.fillRect(side ? w - x - 9 : x, 0, 9, h - (x / cw) * 14); } } };
  if (kind === 1) blinds(h * 0.56, '#bdb6a4', '#6e685b', false);
  if (kind === 2) blinds(h * 0.97, '#a8a394', '#5d584d', true);
  if (kind === 3) curtains('#8c5a52', '#5f3c38', 0.3);
  if (kind === 4) { curtains('#f3dcae', '#e0bf82', 0.24); g.fillStyle = '#2a1d10'; g.fillRect(w * 0.42, h * 0.84, w * 0.2, h * 0.16); for (let k = 0; k < 9; k++) { g.save(); g.translate(w * 0.52, h * 0.84); g.rotate(-1.3 + k * 0.33); g.beginPath(); g.ellipse(0, -h * 0.13, 7, h * 0.13, 0, 0, 7); g.fill(); g.restore(); } }
  if (kind === 5) { blinds(h * 0.5, '#f0d9a6', '#9a6a2c', false); g.fillStyle = '#3a2410'; g.fillRect(w * 0.2, h * 0.72, 5, h * 0.28); g.beginPath(); g.moveTo(w * 0.1, h * 0.74); g.lineTo(w * 0.33, h * 0.74); g.lineTo(w * 0.28, h * 0.6); g.lineTo(w * 0.15, h * 0.6); g.fill(); g.fillStyle = '#fff1c4'; g.fillRect(w * 0.12, h * 0.745, w * 0.19, 5); }
  if (kind === 6) { g.fillStyle = '#7b5a36'; g.fillRect(0, h * 0.5, w * 0.5, h * 0.5); g.fillStyle = '#8f8d86'; g.fillRect(w * 0.5, h * 0.5, w * 0.5, h * 0.5); g.fillStyle = 'rgba(20,20,20,.5)'; for (let k = 0; k < 12; k++) g.fillRect(w * 0.54, h * 0.54 + k * 11, w * (0.2 + r() * 0.2), 2); g.strokeStyle = '#b9a67c'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, h * 0.52); g.lineTo(w * 0.5, h * 0.52); g.moveTo(w * 0.25, h * 0.5); g.lineTo(w * 0.25, h); g.stroke(); }
  if (kind === 7) { curtains('#22324a', '#152236', 0.2); g.fillStyle = '#060a12'; g.beginPath(); g.ellipse(w * 0.58, h * 0.93, 34, 22, 0, 0, 7); g.fill(); g.beginPath(); g.arc(w * 0.68, h * 0.83, 13, 0, 7); g.fill(); g.beginPath(); g.moveTo(w * 0.64, h * 0.8); g.lineTo(w * 0.655, h * 0.75); g.lineTo(w * 0.69, h * 0.79); g.lineTo(w * 0.72, h * 0.75); g.lineTo(w * 0.73, h * 0.81); g.fill(); }
  if (kind === 0) { g.fillStyle = 'rgba(160,180,200,.05)'; g.fillRect(0, 0, w, h * 0.4); }
  // dirty glass: streaks, and a lighter bloom of dust along the bottom
  for (let k = 0; k < 16; k++) { g.fillStyle = `rgba(${lit ? '60,40,20' : '150,150,140'},${0.02 + r() * 0.05})`; g.fillRect(r() * w, 0, 2 + r() * 16, h); }
  const dg = g.createLinearGradient(0, h * 0.7, 0, h); dg.addColorStop(0, 'rgba(120,115,100,0)'); dg.addColorStop(1, `rgba(120,115,100,${lit ? 0.12 : 0.2})`); g.fillStyle = dg; g.fillRect(0, h * 0.7, w, h * 0.3);
}

function drawAlleySigns(tile) { for (const k of ['stPlate', 'shopSign', 'deliv', 'noPark', 'privateSign', 'arrowBoard']) tile(k, (gg, w, h) => alleySign(gg, w, h, k)); }

// Returns { ink, panes }: two canvases. ink has transparency (ALLEY_INK rects); panes is 8 opaque tiles in a row.
export function drawAlleyInk() {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ink = mk(...ALLEY_INK_SIZE), ig = ink.getContext('2d');
  const tile = (name, fn) => { const [x, y, w, h] = ALLEY_INK[name], t = mk(w, h); fn(t.getContext('2d', { willReadFrequently: true }), w, h); ig.drawImage(t, x, y); };
  for (let i = 0; i < 3; i++) tile('throw' + i, (g, w, h) => throwup(g, w, h, i));
  for (let i = 0; i < 6; i++) tile('tag' + i, (g, w, h) => tag(g, w, h, i));
  for (let i = 0; i < 4; i++) tile('sten' + i, (g, w, h) => stencil(g, w, h, i));
  for (let i = 0; i < 3; i++) tile('stick' + i, (g, w, h) => stickers(g, w, h, i));
  for (let i = 0; i < 4; i++) tile('paste' + i, (g, w, h) => paste(g, w, h, i));
  for (let i = 0; i < 4; i++) tile('drip' + i, (g, w, h) => dripStain(g, w, h, i));
  for (const k of ['soot', 'grease', 'oil0', 'oil1']) tile(k, (g, w, h) => blot(g, w, h, k));
  tile('manhole', manhole);
  for (const k of ['patch', 'hatch', 'buff0', 'buff1']) tile(k, (g, w, h) => paintPatch(g, w, h, k));
  for (let i = 0; i < 4; i++) tile('litter' + i, (g, w, h) => litter(g, w, h, i));
  const panes = mk(ALLEY_PANE_SIZE[0] * ALLEY_PANES, ALLEY_PANE_SIZE[1]), pg = panes.getContext('2d');
  for (let i = 0; i < ALLEY_PANES; i++) { const t = mk(...ALLEY_PANE_SIZE); pane(t.getContext('2d'), ...ALLEY_PANE_SIZE, i); pg.drawImage(t, i * ALLEY_PANE_SIZE[0], 0); }
  return { ink, panes };
}
