// HOLLYWOOD HEARTBREAK — an original vertical bullet-hell for the Slayyyter fan-room arcade cabinet.
// Plain ES module, no libraries, no downloaded art/fonts/sounds: every sprite, the tall-narrow
// bitmap font and all sound are made in code. Fixed 320x240 canvas, 60 Hz fixed-step logic.
//
//   start(host, { onExit, logo })   stop()   title

import { top, submit, clean } from './scores.js';

export const title = 'HOLLYWOOD HEARTBREAK';

const W = 320, H = 240, PX = 8, PY = 8, PW = 200, PH = 224;
const STEP = 1000 / 60;
const LS_KEY = 'sdweb:slayshmup';
const LS_NAME = 'sdweb:slayname';
const GAME_ID = 'shooter';
const TAU = Math.PI * 2;
let G = null;

export function start(host, opts) {
  stop();
  G = create(host, opts || {});
}

export function stop() {
  if (G) { const g = G; G = null; g.destroy(); }
}

// ───────────────────────── tall narrow font: 4 px wide, 9 px tall, one hex digit per row
const FONT = {
  A: '6999F9999', B: 'E999E999E', C: '698888896', D: 'E9999999E', E: 'F888E888F', F: 'F888E8888',
  G: '6988B9996', H: '9999F9999', I: 'E4444444E', J: '111111996', K: '99AACAA99', L: '88888888F',
  M: '9FF999999', N: '99DDBB999', O: '699999996', P: 'E999E8888', Q: '699999B61', R: 'E999EAA99',
  S: '698861196', T: 'E44444444', U: '999999996', V: '999999966', W: '999999FF9', X: '999666999',
  Y: 'AAAA44444', Z: 'F1126488F',
  0: '699BD9996', 1: '4C444444E', 2: '69112488F', 3: '691161196', 4: '266AAF222', 5: 'F88E11196',
  6: '6988E9996', 7: 'F11224444', 8: '699969996', 9: '699971196',
  '.': '000000044', ',': '000000448', '!': '444444044', '?': '691124044', ':': '004400440',
  '-': '0000E0000', '+': '0044E4400', '/': '112244488', "'": '448000000', '"': 'AA0000000',
  $: '4ECCE66E4', '%': '991224899', '*': '00A4E4A00', '(': '244888442', ')': '844222448',
  '<': '012484210', '>': '084212480', '=': '000F00F00', _: '00000000F', '#': '0AAFAAFAA',
};
const FCHARS = Object.keys(FONT);
const FIDX = new Int16Array(128).fill(-1);
FCHARS.forEach((ch, i) => {
  FIDX[ch.charCodeAt(0)] = i;
  const lo = ch.toLowerCase();
  if (lo !== ch) FIDX[lo.charCodeAt(0)] = i;
});

const INK = '#14081c';
const PAL = {
  k: INK, w: '#ffffff', h: '#fbf1c4', H: '#d9c27e', s: '#f6c3a4', S: '#c98a6e',
  p: '#ff5fa8', P: '#c22f78', r: '#e8223e', R: '#96102c', y: '#ffd83a', Y: '#c8901c',
  g: '#5fd068', G: '#2a8040', b: '#4aa8ff', B: '#2456b8', c: '#b8bcc8', C: '#6c7088',
  d: '#3a3c50', t: '#c9a26a', T: '#7a5230', v: '#8a4fd8', V: '#4c2890', o: '#ff9a3c',
  n: '#2a2238', m: '#7ee8f2',
};

// power-ups: colour of the logo -> power
const POW = [
  { col: '#ff3b4f', name: 'SPREAD SHOT', desc: '5-WAY FAN', hud: 'SPREAD' },
  { col: '#ff7ad0', name: 'HOMING HEARTS', desc: 'SEEKS TARGETS', hud: 'HEARTS' },
  { col: '#ffd23a', name: 'DOUBLE SCORE', desc: 'POINTS X2', hud: '2X SCORE' },
  { col: '#4fb0ff', name: 'SHIELD', desc: 'ONE FREE HIT', hud: 'SHIELD' },
  { col: '#5fe070', name: 'EXTRA BOMB', desc: '+1 BOMB', hud: 'BOMB' },
  { col: '#ffffff', name: 'LASER', desc: 'PIERCING BEAM', hud: 'LASER' },
];
const P_SPREAD = 0, P_HOMING = 1, P_DOUBLE = 2, P_SHIELD = 3, P_BOMB = 4, P_LASER = 5, IT_STAR = 6;
const DROP_ORDER = [0, 1, 3, 2, 5, 4];

const HOUND = 0, PAP = 1, DRONE = 2, HELI = 3, MGR = 4, VAN = 5, BOSS = 6;
const ER = [6, 7, 6, 10, 7, 17, 13];
const EHP = [3, 8, 4, 70, 30, 520, 1];
const ESC = [100, 300, 150, 2500, 1500, 10000, 0];

const PHASES = [
  { name: 'SPLIT THE CHECK', quip: 'BABE, YOU OWE ME GAS MONEY!', hp: 520, time: 40 },
  { name: 'U UP? TEXT STORM', quip: "WHY WON'T YOU TEXT BACK?", hp: 560, time: 40 },
  { name: 'PRENUP PAPER WALL', quip: 'MY LAWYER SAYS SIGN HERE!', hp: 560, time: 42 },
  { name: 'MONEYBAG MELTDOWN', quip: 'NOT MY MONEYBAGS!!', hp: 720, time: 50 },
];
const BOSS_NAME = 'BRAXTON CASHWELL, THE EX';
const VAN_NAME = 'DISHRAG DAILY NEWS VAN';

// two tiny original loops (MIDI note numbers, 16 steps a bar)
const SONGS = [
  {
    bpm: 136, roots: [45, 41, 48, 43],
    arps: [[69, 72, 76], [65, 69, 72], [67, 72, 76], [67, 71, 74]],
    lead: [
      [76, 0, 0, 76, 0, 74, 0, 72, 0, 0, 69, 0, 0, 0, 72, 0],
      [77, 0, 0, 77, 0, 76, 0, 72, 0, 0, 69, 0, 0, 0, 0, 0],
      [79, 0, 0, 79, 0, 76, 0, 72, 0, 0, 76, 0, 0, 0, 79, 0],
      [74, 0, 0, 0, 71, 0, 74, 0, 79, 0, 0, 0, 74, 0, 71, 0],
      [81, 0, 0, 81, 0, 79, 0, 76, 0, 0, 72, 0, 76, 0, 0, 0],
      [77, 0, 76, 0, 77, 0, 81, 0, 0, 0, 84, 0, 0, 0, 81, 0],
      [79, 0, 0, 76, 0, 0, 72, 0, 76, 0, 79, 0, 84, 0, 0, 0],
      [83, 0, 0, 0, 79, 0, 0, 0, 74, 0, 79, 0, 83, 0, 86, 0],
    ],
  },
  {
    bpm: 158, roots: [38, 34, 36, 33],
    arps: [[62, 65, 69], [58, 62, 65], [60, 64, 67], [57, 61, 64]],
    lead: [
      [74, 0, 77, 0, 81, 0, 77, 0, 74, 0, 77, 0, 81, 0, 86, 0],
      [82, 0, 0, 77, 0, 0, 74, 0, 82, 0, 0, 77, 0, 0, 74, 0],
      [79, 0, 76, 0, 72, 0, 76, 0, 79, 0, 84, 0, 79, 0, 76, 0],
      [81, 0, 0, 0, 85, 0, 0, 0, 88, 0, 85, 0, 81, 0, 0, 0],
    ],
  },
];

function create(host, opts) {
  const doc = host.ownerDocument || document;
  const win = doc.defaultView || window;
  const mk = (w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const cv = mk(W, H);
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;' +
    'image-rendering:crisp-edges;image-rendering:pixelated;background:#000;touch-action:none;' +
    'user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;';
  while (host.firstChild) host.removeChild(host.firstChild);
  host.appendChild(cv);
  const ctx = cv.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;

  // ───────────────────────── font
  const atlases = new Map();
  function atlas(col) {
    let a = atlases.get(col);
    if (a) return a;
    a = mk(FCHARS.length * 4, 9);
    const g = a.getContext('2d');
    g.fillStyle = col;
    for (let i = 0; i < FCHARS.length; i++) {
      const rows = FONT[FCHARS[i]];
      for (let r = 0; r < 9; r++) {
        const v = parseInt(rows[r], 16);
        for (let c = 0; c < 4; c++) if (v & (8 >> c)) g.fillRect(i * 4 + c, r, 1, 1);
      }
    }
    atlases.set(col, a);
    return a;
  }
  function text(c, s, x, y, col, sc) {
    const a = atlas(col); sc = sc || 1;
    for (let i = 0; i < s.length; i++) {
      const ch = s.charCodeAt(i);
      if (ch === 32) { x += 4 * sc; continue; }
      const gi = ch < 128 ? FIDX[ch] : -1;
      if (gi >= 0) c.drawImage(a, gi * 4, 0, 4, 9, x, y, 4 * sc, 9 * sc);
      x += 5 * sc;
    }
  }
  function tw(s, sc) {
    let w = 0;
    for (let i = 0; i < s.length; i++) w += s.charCodeAt(i) === 32 ? 4 : 5;
    return (w - 1) * (sc || 1);
  }
  function textO(c, s, x, y, col, sc) {
    sc = sc || 1;
    text(c, s, x - sc, y, INK, sc); text(c, s, x + sc, y, INK, sc);
    text(c, s, x, y - sc, INK, sc); text(c, s, x, y + sc, INK, sc);
    text(c, s, x, y, col, sc);
  }
  function textC(c, s, cx, y, col, sc, outline) {
    const x = Math.round(cx - tw(s, sc) / 2);
    if (outline) textO(c, s, x, y, col, sc); else text(c, s, x, y, col, sc);
  }
  function num(c, n, digits, x, y, col) {
    const a = atlas(col);
    n = Math.max(0, Math.floor(n));
    for (let i = digits - 1; i >= 0; i--) {
      const d = n % 10; n = Math.floor(n / 10);
      c.drawImage(a, FIDX[48 + d] * 4, 0, 4, 9, x + i * 5, y, 4, 9);
    }
  }

  // ───────────────────────── pixel helpers + sprites
  function spr(rows) {
    let w = 0;
    for (const r of rows) w = Math.max(w, r.length);
    const c = mk(w, rows.length), g = c.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        g.fillStyle = PAL[ch] || '#f0f';
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }
  function whiteOf(src) {
    const o = mk(src.width, src.height), g = o.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, o.width, o.height);
    return o;
  }
  function shiftRows(rows, fn) {
    return rows.map((r, i) => {
      const d = fn(i);
      if (d > 0) return '.'.repeat(d) + r.slice(0, r.length - d);
      if (d < 0) return r.slice(-d) + '.'.repeat(-d);
      return r;
    });
  }
  function disc(g, cx, cy, r, col) {
    g.fillStyle = col;
    const R = Math.ceil(r);
    for (let dy = -R; dy <= R; dy++) {
      const q = r * r - dy * dy;
      if (q < 0) continue;
      const w = Math.floor(Math.sqrt(q));
      g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }
  function line(g, x0, y0, x1, y1, col) {
    g.fillStyle = col;
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let n = 0; n < 400; n++) {
      g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const R4 = (g, col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };

  // the heroine, seen from behind, flying up the boulevard
  const P_A = [
    '......kkkk......',
    '.....khhhhk.....',
    '....khwwhhhk....',
    '...khwhhhhhhk...',
    '...khhhhhhhhk...',
    '...khhhhhhhHk...',
    '..kkhhhhhhhHkk..',
    '.kskhhHhhhhHksk.',
    '.kpkhhHhhHhHkpk.',
    '.kppkhHhhHhkppk.',
    '..kppkhhHhkppk..',
    '...kkrkhhkrkk...',
    '....krrkkrrk....',
    '...krrrrrrrrk...',
    '...kRrrrrrrRk...',
    '....kssk.kssk...',
    '....kssk.kssk...',
    '....kwwk.kwwk...',
    '....kwwk.kwwk...',
    '....kkk..kkk....',
  ];
  const P_B = P_A.slice();
  P_B[7] = '.kskhHhhhhHhksk.';
  P_B[8] = '.kpkhHhhHhhHkpk.';
  P_B[9] = '.kppkHhhHhhkppk.';
  P_B[10] = '..kppkhHhhkppk..';
  P_B[11] = '...kkrkhHkrkk...';
  const leanFn = (d) => (i) => (i < 7 ? d : i >= 15 ? -d : 0);
  const PLS = [-1, 0, 1].map((d) => [spr(shiftRows(P_A, leanFn(d))), spr(shiftRows(P_B, leanFn(d)))]);

  const S_PAP = spr([
    '....kkkkkk....',
    '...knnnnnnk...',
    '..knnnnnnnnk..',
    '.kkkkkkkkkkkk.',
    '...kssssssk...',
    '..kkcccckyyk..',
    '.kskcdmmdcksk.',
    '.kskcdmmdcksk.',
    '.ktkkcccckktk.',
    '.kttkkkkkkttk.',
    '..kttttttttk..',
    '..kttTttTttk..',
    '..kkddkkddkk..',
    '...kddkkddk...',
    '...kkk..kkk...',
  ]);
  const HOUND_A = [
    '.kkk....kkk.',
    'kwwwk..kwwwk',
    'kwCwkkkkwCwk',
    'kkkkTTTTkkkk',
    '.kgkTTTTkgk.',
    '.kgkksskkgk.',
    '.kgksssskgk.',
    '..kgggggggk.',
    '..kgGgggGgk.',
    '..kgggggggk.',
    '..kkbbkbbkk.',
    '...kbbkbbk..',
    '...kkk.kkk..',
  ];
  const HOUND_B = HOUND_A.slice();
  HOUND_B[0] = '............';
  HOUND_B[1] = '.kkk....kkk.';
  HOUND_B[2] = 'kwCwkkkkwCwk';
  const DRONE_A = [
    '.kkk........kkk.',
    'kcmck......kcmck',
    'kmcmk......kmcmk',
    '.kkkdk....kdkkk.',
    '....kdkkkkdk....',
    '....kdCrrCdk....',
    '....kdCrrCdk....',
    '.kkkdkkkkkkdkkk.',
    'kcmck......kcmck',
    'kmcmk......kmcmk',
    '.kkk........kkk.',
  ];
  const DRONE_B = DRONE_A.map((r) => r.replace(/[cm]/g, (ch) => (ch === 'c' ? 'm' : 'c')).replace('CrrC', 'CyyC'));
  const S_MGR = spr([
    '....kkkkkk....',
    '...knnnnnnk...',
    '..knnnnnnnnk..',
    '..knsssssskk..',
    '..ksksssksk...',
    '..ksssssssk...',
    '..kskkkkksk...',
    '...ksssssk....',
    '..kkvwrwvkk...',
    '.kvvvwrwvvvk..',
    'kvkvvvrvvvkvk.',
    'kskvvvrvvvkwwk',
    '.kkvvVvVvvkwwk',
    '..kvvkkkvvkkk.',
    '..knnk.knnk...',
    '..kkk...kkk...',
  ]);
  const S_BOSS = spr([
    '...........kkkkkkkk...........',
    '.........kkTTTTTTTTkk.........',
    '........kTTTtTTTTtTTTk........',
    '........kTTTTTTTTTTTTk........',
    '........kTTssssssssTTk........',
    '........kTssssssssssTk........',
    '........kkkkkkkkkkkkkk........',
    '........knnwnnkknnwnnk........',
    '.......sknnnnnkknnnnnks.......',
    '........kssssssssssssk........',
    '........ksssssSSsssssk........',
    '........ksssssssswwssk........',
    '.........kssskkkkkkssk........',
    '..........kssssssssk..........',
    '...........kyssssyk...........',
    '......kkkkkbbysssybbkkkkk.....',
    '.....kbbbbbbbsysysbbbbbbbk....',
    '....kbbbbbbbbssyssbbbbbbbbk...',
    '....kbbBbbbbbsyyysbbbbbBbbk...',
    '....kbbBbbbbbwyyywbbbbbBbbk...',
    '....kbbBbbbbbwwwwwbbbbbBbbk...',
    '....kbbkbbbbbwwwwwbbbbbkbbk...',
    '....kssk.kbbbbbbbbbbk.kssk....',
    '....kkkk.kddddddddddk.kkkk....',
    '.........kddddkkddddk.........',
    '.........kdddk..kdddk.........',
    '.........kdddk..kdddk.........',
    '........kkwwwk..kwwwkk........',
    '........kwwwwk..kwwwwk........',
    '........kkkkkk..kkkkkk........',
  ]);
  const S_BAG = spr([
    '...kkkkk...',
    '..kgGgGgk..',
    '...kyyyk...',
    '..kkgggkk..',
    '.kgggygggk.',
    'kgggyyyyggk',
    'kggyyygggGk',
    'kgggyyyggGk',
    'kggggyyygGk',
    'kggyyyyggGk',
    '.kgggygGGk.',
    '.kGGGGGGGk.',
    '..kkkkkkk..',
  ]);
  const S_HEART = spr(['.pp.pp.', 'pwppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...']);
  const S_LIFE = spr(['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...']);
  const S_STAR = spr(['...y...', '..yyy..', 'yyywyyy', '.yyyyy.', '.yy.yy.', 'yy...yy']);
  const S_SHOT = spr(['.w.', 'pwp', 'pwp', 'pwp', 'pwp', 'PpP', '.P.']);
  const S_SHOT2 = spr(['..w..', '.rwr.', 'rrwrr', '.rwr.', '.RrR.', '..R..']);
  const S_FLASH = spr([
    '.....w.....', '.....w.....', '..y..w..y..', '...y.w.y...', '....www....', 'wwwwwwwwwww',
    '....www....', '...y.w.y...', '..y..w..y..', '.....w.....', '.....w.....',
  ]);

  function heliSprite(f) {
    const c = mk(31, 31), g = c.getContext('2d');
    R4(g, INK, 13, 1, 5, 13); R4(g, '#b8bcc8', 14, 2, 3, 11);
    R4(g, INK, 9, 1, 13, 3); R4(g, '#e8223e', 10, 2, 11, 1);
    R4(g, INK, 9, 12, 13, 16); R4(g, INK, 8, 14, 15, 11); R4(g, INK, 10, 27, 11, 2);
    R4(g, '#e8223e', 10, 13, 11, 14); R4(g, '#e8223e', 9, 15, 13, 9); R4(g, '#96102c', 11, 27, 9, 1);
    R4(g, '#ffffff', 9, 17, 13, 2);
    R4(g, INK, 11, 20, 9, 6); R4(g, '#7ee8f2', 12, 21, 7, 4); R4(g, '#ffffff', 13, 22, 2, 1);
    R4(g, INK, 6, 14, 1, 11); R4(g, INK, 24, 14, 1, 11);
    const rc = 'rgba(226,230,244,0.9)';
    if (f) { for (let i = -13; i <= 13; i++) { R4(g, rc, 15 + i, 17 + i, 1, 1); R4(g, rc, 15 + i, 17 - i, 1, 1); } }
    else { R4(g, rc, 0, 17, 31, 1); R4(g, rc, 15, 3, 1, 28); }
    R4(g, INK, 14, 16, 3, 3); R4(g, '#ffd83a', 15, 17, 1, 1);
    return c;
  }
  function vanSprite(f) {
    const c = mk(46, 34), g = c.getContext('2d');
    R4(g, INK, 0, 7, 4, 9); R4(g, INK, 42, 7, 4, 9); R4(g, INK, 0, 21, 4, 9); R4(g, INK, 42, 21, 4, 9);
    R4(g, INK, 2, 3, 42, 30); R4(g, '#e6e2f0', 3, 4, 40, 28); R4(g, '#b8b2cc', 3, 19, 40, 2);
    R4(g, '#ff5fa8', 3, 15, 40, 3);
    text(g, 'TEA TV', 14, 5, '#c22f78');
    disc(g, 9, 9, 4.5, INK); disc(g, 9, 9, 3.5, '#b8bcc8'); disc(g, 9, 9, 2, '#6c7088');
    R4(g, f ? '#ffd83a' : '#e8223e', 9, 9, 1, 1); line(g, 9, 9, 12, 5, INK);
    R4(g, INK, 6, 22, 34, 8); R4(g, '#2456b8', 7, 23, 32, 6); R4(g, '#7ee8f2', 9, 24, 8, 2); R4(g, '#7ee8f2', 19, 24, 3, 2);
    R4(g, '#ffd83a', 4, 30, 6, 2); R4(g, '#ffd83a', 36, 30, 6, 2); R4(g, '#6c7088', 12, 30, 22, 2);
    return c;
  }
  function orb(R, c1, c2, core) {
    const s = Math.ceil(R) * 2 + 5, m = (s - 1) / 2, c = mk(s, s), g = c.getContext('2d');
    disc(g, m, m, R + 1, INK); disc(g, m, m, R, c1); disc(g, m, m, R - 1.2, c2);
    if (core) disc(g, m, m, R - 2.6, '#ffffff');
    return c;
  }
  function paperSprite() {
    const c = mk(9, 11), g = c.getContext('2d');
    R4(g, INK, 0, 0, 9, 11); R4(g, '#ffffff', 1, 1, 7, 9);
    R4(g, '#8c90a8', 2, 3, 5, 1); R4(g, '#8c90a8', 2, 5, 5, 1); R4(g, '#e8223e', 2, 7, 3, 1);
    return c;
  }
  function billSprite() {
    const c = mk(11, 8), g = c.getContext('2d');
    R4(g, INK, 0, 0, 11, 8); R4(g, '#5fd068', 1, 1, 9, 6); R4(g, '#d8ffd0', 2, 2, 7, 4); R4(g, '#2a8040', 4, 2, 3, 4);
    R4(g, '#d8ffd0', 5, 3, 1, 2);
    return c;
  }
  function coinSprite() {
    const c = orb(3.5, '#c8901c', '#ffd83a', false), g = c.getContext('2d'), m = (c.width - 1) / 2;
    R4(g, '#fff6c0', m - 1, m - 2, 1, 2); R4(g, '#c8901c', m, m - 1, 1, 3);
    return c;
  }
  function starBullet() {
    const c = mk(9, 9), g = c.getContext('2d');
    R4(g, INK, 3, 0, 3, 9); R4(g, INK, 0, 3, 9, 3); R4(g, INK, 2, 2, 5, 5);
    R4(g, '#ffe36a', 4, 1, 1, 7); R4(g, '#ffe36a', 1, 4, 7, 1); R4(g, '#ffe36a', 3, 3, 3, 3); R4(g, '#ffffff', 4, 4, 1, 1);
    R4(g, '#ffffff', 4, 3, 1, 3); R4(g, '#ffffff', 3, 4, 3, 1);
    return c;
  }
  // bullet types: 0 pink 1 cyan 2 yellow orb 3 big purple 4 contract 5 coin 6 flash star 7 red 8 dollar bill
  const BS = [
    orb(2.5, '#ff3f9a', '#ffffff'), orb(2.5, '#28b8ff', '#ffffff'), orb(3.5, '#ff9a1c', '#ffe36a', true),
    orb(6.5, '#8a3fe8', '#d9a8ff', true), paperSprite(), coinSprite(), starBullet(),
    orb(2.5, '#ff2a2a', '#ffe0d0'), billSprite(),
  ];
  const BR = [1.7, 1.7, 2.6, 4.6, 2.8, 2.6, 1.8, 1.7, 2.6];
  const BHX = BS.map((s) => (s.width - 1) / 2), BHY = BS.map((s) => (s.height - 1) / 2);

  const BOOM = [];
  for (let i = 0; i < 6; i++) {
    const c = mk(29, 29), g = c.getContext('2d');
    const r = [3, 6.5, 9.5, 11.5, 12.5, 13][i];
    if (i < 2) { disc(g, 14, 14, r, '#ffffff'); }
    else if (i < 4) { disc(g, 14, 14, r, '#ff9a3c'); disc(g, 14, 14, r - 2, '#ffe36a'); disc(g, 14, 14, r - 5, '#ffffff'); }
    else {
      disc(g, 14, 14, r, i === 4 ? '#e8223e' : '#6c2a4c');
      g.globalCompositeOperation = 'destination-out'; disc(g, 14, 14, r - (i === 4 ? 3 : 1.6), '#000');
      g.globalCompositeOperation = 'source-over';
    }
    BOOM.push(c);
  }
  const S_SHIELD = (() => {
    const c = mk(27, 27), g = c.getContext('2d');
    disc(g, 13, 13, 13, '#4fb0ff');
    g.globalCompositeOperation = 'destination-out'; disc(g, 13, 13, 11.6, '#000');
    g.globalCompositeOperation = 'source-over';
    return c;
  })();

  const ES = [], ESW = [];
  const setE = (t, frames) => { ES[t] = frames; ESW[t] = frames.map(whiteOf); };
  setE(HOUND, [spr(HOUND_A), spr(HOUND_B)]);
  setE(PAP, [S_PAP, S_PAP]);
  setE(DRONE, [spr(DRONE_A), spr(DRONE_B)]);
  setE(HELI, [heliSprite(0), heliSprite(1)]);
  setE(MGR, [S_MGR, S_MGR]);
  setE(VAN, [vanSprite(0), vanSprite(1)]);
  setE(BOSS, [S_BOSS, S_BOSS]);
  const S_BAGW = whiteOf(S_BAG);

  // ───────────────────────── power-up icons (her logo, tinted) + labels
  const ICON = [], LABEL = [];
  function buildIcons(img) {
    for (let k = 0; k < POW.length; k++) {
      const col = POW[k].col;
      const c = mk(21, 21), g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      disc(g, 10, 10, 10.4, INK);
      let ok = false;
      if (img && img.naturalWidth > 0) {
        const N = 19, t = mk(N, N), tg = t.getContext('2d');
        const sc = Math.min(N / img.naturalWidth, N / img.naturalHeight);
        const dw = Math.max(1, Math.round(img.naturalWidth * sc)), dh = Math.max(1, Math.round(img.naturalHeight * sc));
        const dx = (N - dw) >> 1, dy = (N - dh) >> 1;
        try {
          // shrink, then snap alpha to on/off so the tiny logo stays crisp pixel art in the type's colour
          tg.imageSmoothingEnabled = true; tg.imageSmoothingQuality = 'high';
          tg.drawImage(img, dx, dy, dw, dh);
          const d = tg.getImageData(0, 0, N, N), px = d.data;
          const n = parseInt(col.slice(1), 16);
          for (let i = 0; i < px.length; i += 4) {
            if (px[i + 3] >= 84) { px[i] = (n >> 16) & 255; px[i + 1] = (n >> 8) & 255; px[i + 2] = n & 255; px[i + 3] = 255; }
            else px[i + 3] = 0;
          }
          tg.putImageData(d, 0, 0);
          ok = true;
        } catch (err) {
          try { // cross-origin image: smoothing off + composite tint
            tg.clearRect(0, 0, N, N); tg.imageSmoothingEnabled = false;
            tg.globalCompositeOperation = 'source-over'; tg.drawImage(img, dx, dy, dw, dh);
            tg.globalCompositeOperation = 'source-in'; tg.fillStyle = col; tg.fillRect(0, 0, N, N);
            ok = true;
          } catch (e2) { ok = false; }
        }
        if (ok) g.drawImage(t, 1, 1);
      }
      if (!ok) {
        disc(g, 10, 10, 9, col); disc(g, 10, 10, 7.6, INK);
        text(g, '$', 9, 6, col);
      }
      ICON[k] = c;
    }
  }
  buildIcons(null);
  for (let k = 0; k < POW.length; k++) {
    const p = POW[k], w = Math.max(tw(p.name), tw(p.desc)) + 2, c = mk(w, 22), g = c.getContext('2d');
    textO(g, p.name, Math.round((w - tw(p.name)) / 2), 1, p.col);
    textO(g, p.desc, Math.round((w - tw(p.desc)) / 2), 12, '#ffffff');
    LABEL[k] = c;
  }
  let logoImg = null, alive = true;
  if (opts.logo) {
    const im = new Image();
    im.onload = () => { if (alive) { logoImg = im; try { buildIcons(im); } catch (e) { buildIcons(null); } } };
    im.onerror = () => {};
    im.src = opts.logo;
  }

  // ───────────────────────── Hollywood-at-night backdrop
  const GH = 512;
  const ground = (() => {
    const c = mk(PW, GH), g = c.getContext('2d'), rnd = rng(1985);
    R4(g, '#0e0a1c', 0, 0, PW, GH);
    const roofs = ['#1a1430', '#201a3a', '#181c36', '#261836', '#1c2038'];
    for (const x0 of [0, 138]) {
      let y = 2;
      while (y < GH - 14) {
        const h = Math.min(GH - 2 - y, 16 + ((rnd() * 22) | 0));
        const split = rnd() < 0.55 ? 26 + ((rnd() * 12) | 0) : 62;
        for (let bx = 0; bx < 62; bx += split) {
          const bw = Math.min(split, 62 - bx) - 3;
          if (bw < 8) continue;
          const X = x0 + bx + 2, col = roofs[(rnd() * roofs.length) | 0];
          R4(g, '#07050f', X + 1, y + 2, bw, h - 3);
          R4(g, col, X, y, bw, h - 4);
          R4(g, 'rgba(255,255,255,0.05)', X, y, bw, 1); R4(g, 'rgba(255,255,255,0.05)', X, y, 1, h - 4);
          const kind = rnd();
          if (kind < 0.3) { R4(g, '#3a3c50', X + 3, y + 3, 4, 3); R4(g, '#14081c', X + 4, y + 4, 2, 1); }
          else if (kind < 0.45 && bw > 16 && h > 18) { R4(g, '#0c3a50', X + 4, y + 4, bw - 9, 6); R4(g, '#1a6a88', X + 5, y + 5, bw - 11, 4); }
          else if (kind < 0.6) { R4(g, '#7a2a5a', X + 3, y + h - 8, Math.min(12, bw - 6), 2); }
          for (let wx = X + 2; wx < X + bw - 2; wx += 4) {
            if (rnd() < 0.45) R4(g, rnd() < 0.7 ? '#8a7030' : '#7a3a6a', wx, y + h - 4, 2, 1);
          }
        }
        y += h + 1;
      }
    }
    // the hills, with a sign that spells an invented word
    for (const x0 of [0, 138]) {
      R4(g, '#0c1612', x0, 306, 62, 124);
      const rr = rng(x0 + 9);
      for (let i = 0; i < 26; i++) {
        const cx = x0 + 6 + rr() * 50, cy = 316 + rr() * 104, r = 8 + rr() * 10;
        disc(g, cx | 0, cy | 0, r, ['#10261c', '#143024', '#0e2018', '#183828'][i & 3]);
      }
      for (let i = 0; i < 30; i++) R4(g, '#1e4a30', x0 + ((rr() * 60) | 0), 310 + ((rr() * 116) | 0), 2, 1);
    }
    const sign = 'SLAYLAND';
    for (let i = 0; i < sign.length; i++) {
      const x = 4 + i * 7, y = 360 - ((i * 5) % 3);
      R4(g, '#06100c', x + 1, y + 9, 4, 4);
      R4(g, '#5a6070', x, y + 9, 1, 3); R4(g, '#5a6070', x + 3, y + 9, 1, 3);
      text(g, sign[i], x, y, '#e4e2ee');
    }
    disc(g, 168, 352, 9, '#07050f'); disc(g, 167, 350, 8, '#8c90a8'); disc(g, 166, 349, 6, '#c8ccd8');
    R4(g, '#2a2238', 167, 343, 1, 12);
    // sidewalks with star tiles
    for (const sx of [62, 124]) {
      R4(g, '#2c2440', sx, 0, 14, GH);
      R4(g, '#1c1630', sx, 0, 1, GH); R4(g, '#1c1630', sx + 13, 0, 1, GH);
      for (let y = 0; y < GH; y += 16) R4(g, '#231c36', sx + 1, y, 12, 1);
      for (let y = 4; y < GH; y += 32) {
        R4(g, '#3a2e52', sx + 3, y, 9, 9);
        const cx = sx + 7, cy = y + 4, sc = '#c8508a';
        R4(g, sc, cx, cy - 3, 1, 3); R4(g, sc, cx - 3, cy - 1, 7, 1); R4(g, sc, cx - 2, cy, 5, 1);
        R4(g, sc, cx - 1, cy + 1, 3, 1); R4(g, sc, cx - 2, cy + 2, 2, 1); R4(g, sc, cx + 1, cy + 2, 2, 1);
        R4(g, sc, cx - 3, cy + 3, 1, 1); R4(g, sc, cx + 3, cy + 3, 1, 1);
      }
    }
    // the boulevard
    R4(g, '#17141f', 76, 0, 48, GH);
    R4(g, '#3a3550', 77, 0, 1, GH); R4(g, '#3a3550', 122, 0, 1, GH);
    for (let y = 0; y < GH; y += 16) R4(g, '#7a6a2c', 99, y, 2, 8);
    for (let y = 30; y < GH; y += 64) {
      for (const lx of [75, 124]) {
        R4(g, 'rgba(255,220,140,0.10)', lx - 4, y - 4, 9, 9); R4(g, 'rgba(255,220,140,0.16)', lx - 2, y - 2, 5, 5);
        R4(g, '#ffe9a0', lx - 1, y - 1, 2, 2);
      }
    }
    return c;
  })();
  function palmSprite(seed) {
    const c = mk(27, 29), g = c.getContext('2d'), rnd = rng(seed);
    line(g, 13, 13, 18, 26, '#2a1a10'); line(g, 14, 13, 19, 26, '#4a3018');
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9 + rnd() * 0.35, L = 9 + rnd() * 3.5;
      const ex = 13 + Math.cos(a) * L, ey = 13 + Math.sin(a) * L * 0.9;
      line(g, 13, 13, ex, ey + 1, '#0b2e1e');
      line(g, 13, 13, ex, ey, '#16512f');
      line(g, 13 + Math.cos(a) * 3, 13 + Math.sin(a) * 3 - 1, 13 + Math.cos(a) * (L - 3), 13 + Math.sin(a) * (L - 3) * 0.9 - 1, '#23703f');
    }
    disc(g, 13, 13, 1.5, '#2f8a50');
    return c;
  }
  function billboard(txt, col) {
    const c = mk(36, 24), g = c.getContext('2d');
    R4(g, '#1c1630', 7, 16, 2, 8); R4(g, '#1c1630', 27, 16, 2, 8);
    R4(g, INK, 0, 0, 36, 18); R4(g, col, 1, 1, 34, 16);
    R4(g, 'rgba(255,255,255,0.14)', 1, 1, 34, 2);
    text(g, txt, Math.round(18 - tw(txt) / 2), 5, '#fff3d0');
    for (let x = 4; x < 34; x += 7) R4(g, '#ffe9a0', x, 18, 1, 1);
    R4(g, 'rgba(14,8,30,0.28)', 0, 0, 36, 24);
    return c;
  }
  function limoSprite(col, up) {
    const c = mk(10, 32), g = c.getContext('2d');
    R4(g, INK, 0, 1, 10, 30); R4(g, INK, 1, 0, 8, 32);
    R4(g, col, 1, 1, 8, 30);
    R4(g, '#0c0a18', 2, 5, 6, 3); for (let y = 10; y < 24; y += 5) { R4(g, '#0c0a18', 2, y, 2, 3); R4(g, '#0c0a18', 6, y, 2, 3); }
    R4(g, '#0c0a18', 2, 25, 6, 2);
    R4(g, up ? '#ffe9a0' : '#c8283c', 1, 1, 2, 1); R4(g, up ? '#ffe9a0' : '#c8283c', 7, 1, 2, 1);
    R4(g, up ? '#c8283c' : '#ffe9a0', 1, 30, 2, 1); R4(g, up ? '#c8283c' : '#ffe9a0', 7, 30, 2, 1);
    return c;
  }
  const S_LAMP = (() => {
    const c = mk(11, 11), g = c.getContext('2d');
    disc(g, 5, 5, 5, INK); disc(g, 5, 5, 4, '#6c7088'); disc(g, 5, 5, 2.5, '#fff3c0');
    return c;
  })();
  const PALMS = [palmSprite(3), palmSprite(11), palmSprite(29)];
  const BILLS = [billboard('SLAY', '#a82868'), billboard('XOXO', '#2456b8'), billboard('$$$', '#1f6a38'), billboard('GLAM', '#6a3ab8')];
  const UPH = 640; // loop length of the tall layer (palms, billboards, searchlights)
  const UPPER = [];
  for (let i = 0; i < 8; i++) {
    UPPER.push({ x: 57, y: i * 80 + 10, s: PALMS[i % 3], beam: 0 });
    UPPER.push({ x: 116, y: i * 80 + 50, s: PALMS[(i + 1) % 3], beam: 0 });
  }
  UPPER.push({ x: 4, y: 40, s: BILLS[0], beam: 0 }, { x: 160, y: 200, s: BILLS[1], beam: 0 },
    { x: 6, y: 360, s: BILLS[2], beam: 0 }, { x: 158, y: 520, s: BILLS[3], beam: 0 });
  UPPER.push({ x: 20, y: 150, s: S_LAMP, beam: 1 }, { x: 172, y: 420, s: S_LAMP, beam: 2 }, { x: 30, y: 560, s: S_LAMP, beam: 3 });
  const LIMOS = [
    { x: 82, y: 40, v: 1.5, s: limoSprite('#9a9ab0', false) },
    { x: 108, y: 150, v: 0.25, s: limoSprite('#b04a80', true) },
    { x: 82, y: -160, v: 1.7, s: limoSprite('#2c2c3c', false) },
    { x: 108, y: -90, v: 0.3, s: limoSprite('#9a9ab0', true) },
  ];
  let scroll = 0;

  // ───────────────────────── pools
  const MAXB = 900, MAXS = 110, MAXE = 48, MAXI = 56, MAXP = 220, MAXF = 28;
  const Bp = []; let nb = 0;
  for (let i = 0; i < MAXB; i++) Bp.push({ x: 0, y: 0, vx: 0, vy: 0, ay: 0, vm: 0, type: 0, gz: 0 });
  const Sp = []; let ns = 0;
  for (let i = 0; i < MAXS; i++) Sp.push({ x: 0, y: 0, vx: 0, vy: 0, dmg: 1, kind: 0 });
  const Ep = []; let ne = 0;
  for (let i = 0; i < MAXE; i++) {
    Ep.push({ type: 0, x: 0, y: 0, x0: 0, y0: 0, a: 0, b: 0, c: 0, t: 0, fl: 0, fx: 0, hp: 1, mhp: 1, drop: 0, inv: 0, ph: 0, pt: 0, ptMax: 0, tl: 0, tx: 0, ty: 0, dead: 0 });
  }
  const Ip = []; let ni = 0;
  for (let i = 0; i < MAXI; i++) Ip.push({ x: 0, y: 0, vy: 0, kind: 0 });
  const Pp = []; let np = 0;
  for (let i = 0; i < MAXP; i++) Pp.push({ x: 0, y: 0, vx: 0, vy: 0, l: 0, c: '#fff', s: 1 });
  const Fp = []; let nf = 0;
  for (let i = 0; i < MAXF; i++) Fp.push({ x: 0, y: 0, t: 0, big: 0 });

  // ───────────────────────── state
  let state = 'title', paused = false, tick = 0, stT = 0, evI = 0, events = [], hold = false;
  let score = 0, hi = 0, lives = 3, bombs = 3, graze = 0, loop = 0, kills = 0, dropI = 0, nextExtend = 300000;
  let bsM = 1, autoFire = false, touchUI = false, muted = false, god = false, stressN = 0;
  const pl = { x: 100, y: 196, alive: true, inv: 0, dead: 0, lean: 0, shield: false, tS: 0, tH: 0, tD: 0, tL: 0 };
  let bombT = 0, flashT = 0, shake = 0, bannerT = 0, bannerK = 0, warnT = 0, warnTxt = '';
  let boss = null, atkT = 0, atkLine = '', atkName = '', atkQuip = '', msgT = 0, msg1 = '', msg2 = '';
  let contT = 0, goT = 0, endT = 0, endWait = 0, continues = 0, lastGz = 0, laserOn = false;
  try { hi = Math.max(0, parseInt(win.localStorage.getItem(LS_KEY), 10) || 0); } catch (e) { hi = 0; }
  function saveHi() { try { win.localStorage.setItem(LS_KEY, String(Math.floor(hi))); } catch (e) { /* private mode */ } }

  // ───────────────────────── audio (made on first input)
  let ac = null, master = null, musG = null, noiseBuf = null, musT = 0, musStep = 0, song = -1;
  function initAudio() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try {
      const AC = win.AudioContext || win.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
      musG = ac.createGain(); musG.gain.value = 0.55; musG.connect(master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate >> 1, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  function tone(type, f0, f1, dur, vol, when, dest) {
    if (!ac) return;
    const t = when || ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, fq, when, dest) {
    if (!ac) return;
    const t = when || ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(fq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(80, fq * 0.25), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || master); s.start(t); s.stop(t + dur + 0.02);
  }
  const sfx = {
    shot() { tone('square', 980, 520, 0.045, 0.022); },
    hit() { noise(0.03, 0.05, 5000); },
    boom() { noise(0.22, 0.16, 2400); tone('triangle', 180, 40, 0.2, 0.12); },
    bigBoom() { noise(0.7, 0.26, 1800); tone('sawtooth', 140, 28, 0.6, 0.14); },
    power() { if (!ac) return; const t = ac.currentTime; [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.09, 0.07, t + i * 0.06)); },
    graze() { tone('square', 2300, 2600, 0.02, 0.018); },
    star() { tone('triangle', 1320, 1760, 0.05, 0.04); },
    bomb() { noise(0.8, 0.22, 6000); tone('sawtooth', 90, 900, 0.5, 0.1); },
    die() { tone('sawtooth', 700, 50, 0.6, 0.16); noise(0.4, 0.14, 3000); },
    flash() { tone('square', 1700, 900, 0.04, 0.03); },
    warn() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 6; i++) tone('square', i & 1 ? 440 : 660, i & 1 ? 440 : 660, 0.2, 0.08, t + i * 0.24); },
    select() { tone('square', 660, 1320, 0.12, 0.08); },
    phase() { tone('sawtooth', 220, 880, 0.35, 0.1); noise(0.3, 0.12, 4000); },
    shield() { tone('triangle', 900, 200, 0.3, 0.12); },
  };
  const mf = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function music() {
    if (!ac || ac.state !== 'running') return;
    const want = state === 'play' ? (boss && boss.type === BOSS ? 1 : 0) : state === 'ending' || state === 'title' ? 0 : -1;
    if (want !== song) { song = want; musStep = 0; musT = ac.currentTime + 0.06; }
    if (song < 0) return;
    const s = SONGS[song], sd = 60 / s.bpm / 4, now = ac.currentTime;
    if (musT < now - 0.2) musT = now + 0.05;
    const q = state === 'title' ? 0.5 : 1;
    while (musT < now + 0.12) {
      const i = musStep++, bar = i >> 4, st = i & 15, ci = bar % 4, root = s.roots[ci], t = musT;
      if ((st & 1) === 0) { const n = root + ((st & 2) ? 12 : 0); tone('triangle', mf(n), mf(n), sd * 1.8, 0.11 * q, t, musG); }
      const an = s.arps[ci][[0, 1, 2, 1][st & 3]];
      tone('square', mf(an), mf(an), sd * 0.9, 0.016 * q, t, musG);
      const L = s.lead[bar % s.lead.length][st];
      if (L) tone('square', mf(L), mf(L), sd * 2.6, 0.032 * q, t, musG);
      if ((st & 3) === 0) tone('sine', 150, 42, 0.09, 0.17 * q, t, musG);
      if ((st & 3) === 2) noise(0.03, 0.03 * q, 9000, t, musG);
      if (st === 4 || st === 12) noise(0.09, 0.05 * q, 3200, t, musG);
      musT += sd;
    }
  }

  // ───────────────────────── spawners
  function fireV(x, y, vx, vy, type) {
    if (nb >= MAXB) return null;
    const b = Bp[nb++];
    b.x = x; b.y = y; b.vx = vx * bsM; b.vy = vy * bsM; b.ay = 0; b.vm = 9; b.type = type; b.gz = 0;
    return b;
  }
  function fire(x, y, ang, spd, type) { return fireV(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, type); }
  function ring(x, y, n, spd, type, off) { for (let i = 0; i < n; i++) fire(x, y, off + (i * TAU) / n, spd, type); }
  function fan(x, y, ang, n, spread, spd, type) {
    for (let i = 0; i < n; i++) fire(x, y, n > 1 ? ang + (i / (n - 1) - 0.5) * spread : ang, spd, type);
  }
  const aim = (x, y) => Math.atan2(pl.y - y, pl.x - x);
  function shot(x, y, vx, vy, dmg, kind) {
    if (ns >= MAXS) return;
    const s = Sp[ns++]; s.x = x; s.y = y; s.vx = vx; s.vy = vy; s.dmg = dmg; s.kind = kind;
  }
  function spawn(type, x, y, a, b, drop) {
    if (ne >= MAXE) return null;
    const e = Ep[ne++];
    e.type = type; e.x = e.x0 = e.tx = x; e.y = e.y0 = e.ty = y; e.a = a || 0; e.b = b || 0; e.c = 0; e.t = 0;
    e.fl = 0; e.fx = 0; e.hp = e.mhp = EHP[type] * (1 + 0.25 * Math.min(loop, 4)); e.drop = drop ? 1 : 0;
    e.inv = 0; e.ph = 0; e.pt = 0; e.ptMax = 0; e.tl = 0; e.dead = 0;
    return e;
  }
  function item(x, y, kind, vy) {
    if (ni >= MAXI) return;
    const it = Ip[ni++]; it.x = clamp(x, 8, PW - 8); it.y = y; it.vy = vy; it.kind = kind;
  }
  function part(x, y, vx, vy, l, c, s) {
    if (np >= MAXP) return;
    const p = Pp[np++]; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.l = l; p.c = c; p.s = s || 1;
  }
  const SPARK = ['#ffffff', '#ffe36a', '#ff9a3c', '#ff5fa8'];
  function burst(x, y, n, spd) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = spd * (0.3 + Math.random());
      part(x, y, Math.cos(a) * v, Math.sin(a) * v, 14 + ((Math.random() * 16) | 0), SPARK[i & 3], i & 1 ? 2 : 1);
    }
  }
  function boom(x, y, big) {
    if (nf < MAXF) { const f = Fp[nf++]; f.x = x; f.y = y; f.t = 0; f.big = big ? 1 : 0; }
    burst(x, y, big ? 16 : 7, big ? 3 : 2);
  }
  function dropPower(x, y) { item(x, y, DROP_ORDER[dropI++ % DROP_ORDER.length], -1.4); }
  function addScore(n) {
    score += Math.floor(n) * (pl.tD > 0 ? 2 : 1);
    if (score > hi) hi = score;
    if (score >= nextExtend) { nextExtend += 400000; if (lives < 6) lives++; msg1 = 'EXTRA LIFE!'; msg2 = ''; msgT = 90; sfx.power(); }
  }
  function clearBullets(points) {
    for (let i = 0; i < nb; i++) {
      const b = Bp[i];
      if ((i & 3) === 0) part(b.x, b.y, 0, -0.6, 12, '#ffe36a', 1);
    }
    if (points) addScore(nb * 10);
    nb = 0;
  }

  // ───────────────────────── stage script
  function showMsg(a, b, t) { msg1 = a; msg2 = b || ''; msgT = t || 150; }
  function warn(txt) { warnT = 170; warnTxt = txt; sfx.warn(); }
  function buildStage() {
    const ev = [];
    const at = (t, f) => ev.push({ t, f });
    const hounds = (t, x, dir, n) => { for (let i = 0; i < n; i++) at(t + i * 13, () => spawn(HOUND, x, -10, dir)); };
    const pap = (t, x, y) => at(t, () => { const e = spawn(PAP, x, -12, y); if (e) e.b = x < 100 ? -1 : 1; });
    const drones = (t, dir, y, n) => {
      for (let i = 0; i < n; i++) at(t + i * 20, () => { const e = spawn(DRONE, dir > 0 ? -14 : PW + 14, y, dir); if (e) e.b = (Math.random() * 44) | 0; });
    };
    const heli = (t, x, amp) => at(t, () => spawn(HELI, x, -20, amp, 0, 1));
    const mgr = (t, x, y) => at(t, () => { const e = spawn(MGR, x, -14, y, 0, 1); if (e) e.b = x < 100 ? -1 : 1; });

    at(20, () => showMsg(loop ? 'LOOP ' + (loop + 1) : 'STAGE 1', loop ? 'THE EX IS BACK. AND BROKE.' : 'GLITTER BOULEVARD, 2 AM'));
    hounds(110, 55, 1, 5);
    hounds(230, 145, -1, 5);
    pap(380, 50, 50); pap(380, 150, 50); pap(430, 100, 72);
    drones(600, 1, 40, 4); drones(700, -1, 62, 4);
    hounds(860, 100, 1, 6); pap(900, 30, 42); pap(900, 170, 42);
    mgr(1080, 60, 50); mgr(1180, 140, 62); hounds(1230, 100, -1, 5);
    drones(1450, 1, 30, 5); drones(1450, -1, 72, 5);
    heli(1620, 100, 56); hounds(1760, 40, 1, 5); hounds(1920, 160, -1, 5); pap(2020, 60, 86); pap(2020, 140, 86);
    pap(2300, 30, 40); pap(2320, 78, 58); pap(2340, 124, 58); pap(2360, 170, 40); drones(2400, 1, 96, 4);
    at(2640, () => warn('PRESS VAN INCOMING'));
    at(2800, () => { const e = spawn(VAN, 100, -30); if (e) { e.tl = 36 * 60; boss = e; hold = true; atkLine = 'ATTACK: BREAKING GOSSIP'; } });
    at(2860, () => showMsg('NICE!', 'ONWARD TO THE HILLS', 110));
    hounds(2900, 45, 1, 6); hounds(2900, 155, -1, 6);
    mgr(3060, 40, 46); mgr(3060, 160, 46); pap(3120, 100, 70);
    drones(3380, 1, 34, 5); drones(3380, -1, 70, 5); heli(3440, 100, 60);
    pap(3820, 30, 36); pap(3840, 65, 52); pap(3860, 100, 68); pap(3880, 135, 52); pap(3900, 170, 36); hounds(3960, 100, 1, 6);
    mgr(4150, 100, 54); drones(4200, 1, 90, 4); drones(4260, -1, 30, 4);
    heli(4430, 60, 34); heli(4470, 140, 34); hounds(4700, 30, 1, 4); hounds(4760, 170, -1, 4);
    at(5150, () => warn('A GREEDY EX APPROACHES'));
    at(5330, () => { const e = spawn(BOSS, 100, -30); if (e) { boss = e; hold = true; atkLine = ''; } });
    ev.sort((a, b) => a.t - b.t);
    return ev;
  }

  function resetRun() {
    score = 0; lives = 3; bombs = 3; graze = 0; loop = 0; kills = 0; dropI = 0; nextExtend = 300000; continues = 0;
    resetStage();
    pl.x = 100; pl.y = 196; pl.alive = true; pl.inv = 120; pl.dead = 0; pl.shield = false; pl.tS = pl.tH = pl.tD = pl.tL = 0;
  }
  function resetStage() {
    nb = ns = ne = ni = np = nf = 0; boss = null; hold = false; stT = 0; evI = 0; bombT = 0; warnT = 0; atkT = 0; endWait = 0;
    bsM = Math.min(1.5, 1 + 0.12 * loop);
    events = buildStage();
  }
  function startPhase(e, i) {
    const p = PHASES[i];
    e.ph = i; e.pt = 0; e.ptMax = p.time * 60; e.tl = e.ptMax; e.hp = e.mhp = p.hp * (1 + 0.2 * Math.min(loop, 4));
    e.inv = 80; e.a = i === 2 ? 100 : 0; e.b = 0;
    atkName = p.name; atkQuip = p.quip; atkLine = 'ATTACK: ' + p.name; atkT = 170;
    sfx.phase();
  }
  function endPhase(e) {
    clearBullets(true);
    boom(e.x, e.y, true); sfx.boom(); shake = 10;
    for (let i = 0; i < 6; i++) item(e.x - 30 + i * 12, e.y + (i & 1) * 8, IT_STAR, -1.6);
    addScore(5000 * (e.ph + 1));
    if (e.ph + 1 < PHASES.length) { dropPower(e.x, e.y + 10); startPhase(e, e.ph + 1); }
    else { e.c = 2; e.t = 0; e.inv = 999; atkLine = ''; atkT = 0; }
  }
  function killEnemy(e) {
    e.dead = 1; kills++;
    addScore(ESC[e.type] * (loop + 1));
    const big = e.type === HELI || e.type === VAN || e.type === MGR;
    boom(e.x, e.y, big); if (big) { sfx.bigBoom(); shake = 8; } else sfx.boom();
    const stars = e.type === VAN ? 10 : big ? 5 : e.type === PAP ? 2 : 1;
    for (let i = 0; i < stars; i++) item(e.x + (Math.random() * 30 - 15), e.y + (Math.random() * 16 - 8), IT_STAR, -1 - Math.random());
    if (e.drop || e.type === VAN) dropPower(e.x, e.y);
    else if (kills === 5 || (kills > 5 && (kills - 5) % 11 === 0)) dropPower(e.x, e.y);
    if (e.type === VAN) { boss = null; hold = false; clearBullets(true); atkLine = ''; }
  }
  function damage(e, d) {
    if (e.inv > 0 || e.dead) return;
    e.hp -= d; e.fl = 2;
    if (e.hp <= 0) {
      if (e.type === BOSS) { if (e.c === 1) endPhase(e); }
      else killEnemy(e);
    }
  }
  function collect(k) {
    addScore(500); sfx.power();
    if (k === P_SPREAD) pl.tS = 14 * 60;
    else if (k === P_HOMING) pl.tH = 14 * 60;
    else if (k === P_DOUBLE) pl.tD = 20 * 60;
    else if (k === P_SHIELD) pl.shield = true;
    else if (k === P_BOMB) bombs = Math.min(8, bombs + 1);
    else if (k === P_LASER) pl.tL = 9 * 60;
    bannerT = 110; bannerK = k;
  }
  function hitPlayer() {
    if (pl.inv > 0 || !pl.alive || god) return;
    if (pl.shield) {
      pl.shield = false; pl.inv = 100; sfx.shield(); flashT = 3;
      for (let i = nb - 1; i >= 0; i--) {
        const b = Bp[i], dx = b.x - pl.x, dy = b.y - pl.y;
        if (dx * dx + dy * dy < 70 * 70) { part(b.x, b.y, 0, -0.5, 10, '#4fb0ff', 1); const l = Bp[--nb]; Bp[nb] = b; Bp[i] = l; }
      }
      showMsg('SHIELD BROKE!', '', 60);
      return;
    }
    pl.alive = false; pl.dead = 70; lives--; pl.tS = pl.tH = pl.tL = 0; pl.tD = 0;
    boom(pl.x, pl.y, true); sfx.die(); shake = 12; flashT = 4;
    clearBullets(false);
  }
  function bomb() {
    if (state !== 'play' || paused || !pl.alive || bombs <= 0 || bombT > 0) return;
    bombs--; bombT = 80; pl.inv = Math.max(pl.inv, 170); flashT = 5; shake = 10; sfx.bomb();
    for (let i = 0; i < 24; i++) { const a = (i * TAU) / 24; part(pl.x, pl.y, Math.cos(a) * 3.4, Math.sin(a) * 3.4, 30, i & 1 ? '#ff7ad0' : '#ffffff', 2); }
  }

  // ───────────────────────── input
  const keys = Object.create(null);
  const USED = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, KeyZ: 1, Space: 1,
    ShiftLeft: 1, ShiftRight: 1, KeyX: 1, KeyP: 1, KeyM: 1, KeyC: 1, Escape: 1, Enter: 1 };
  const typing = (e) => { const t = e.target; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
  // while a name is being entered every letter key is ours (the page behind uses E, F, X...)
  const nameCode = (c) => c === 'Backspace' || c === 'Delete' || (c.length === 4 && c.charCodeAt(0) === 75 && c.charCodeAt(1) === 101 && c.charCodeAt(2) === 121 && c.charCodeAt(3) >= 65 && c.charCodeAt(3) <= 90);
  function onKD(e) {
    const nm = state === 'name' || state === 'saving';
    if (!(USED[e.code] || (nm && nameCode(e.code))) || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    e.preventDefault(); e.stopPropagation();
    if (state === 'name' && e.code !== 'Escape') { if (!e.repeat || e.code.startsWith('Arrow') || e.code === 'Backspace') nameKey(e.code); return; }
    if (e.repeat) return;
    keys[e.code] = 1;
    press(e.code);
  }
  function onKU(e) {
    const nm = state === 'name' || state === 'saving';
    if (!(USED[e.code] || (nm && nameCode(e.code))) || typing(e)) return;
    e.preventDefault(); e.stopPropagation();
    keys[e.code] = 0;
  }
  function onBlur() { for (const k in keys) keys[k] = 0; drag = -1; }
  function exit() { saveHi(); if (typeof opts.onExit === 'function') { try { opts.onExit(); } catch (e) { /* host's problem */ } } }
  function setMute(v) { muted = v; if (master) master.gain.value = muted ? 0 : 0.5; }
  function confirm() {
    if (state === 'title') {
      if (attract) { attract = false; attT = 0; return; }
      resetRun(); state = 'play'; attT = 0; sfx.select();
    }
    else if (state === 'scores') { if (scT > 40) toTitle(); }
    else if (state === 'continue') { continues++; score = 0; lives = 3; bombs = 3; state = 'play'; pl.alive = true; pl.inv = 180; pl.x = 100; pl.y = 196; sfx.select(); }
    else if (state === 'gameover') { if (goT < 120) afterGameOver(); }
    else if (state === 'ending' && endT > 80) { loop++; resetStage(); state = 'play'; pl.inv = 120; sfx.select(); }
  }
  function press(code) {
    initAudio();
    if (code === 'Escape') { exit(); return; }
    if (state === 'saving' || state === 'name') return;
    if (code === 'KeyM') { setMute(!muted); return; }
    if (code === 'KeyC') { autoFire = !autoFire; return; }
    if (code === 'KeyP') { if (state === 'play') paused = !paused; return; }
    if (paused) { if (code === 'KeyZ' || code === 'Enter') paused = false; return; }
    if (code === 'KeyX') { if (state === 'play') bomb(); else if (state === 'continue') gameOver(); else if (state === 'ending' && endT > 80) afterGameOver(); return; }
    if (code === 'KeyZ' || code === 'Space' || code === 'Enter') confirm();
  }
  let drag = -1, dragX = 0, dragY = 0, tdx = 0, tdy = 0;
  const BTN_BOMB = [216, 190, 46, 42], BTN_EXIT = [266, 190, 46, 42];
  const inBtn = (b, x, y) => x >= b[0] && x < b[0] + b[2] && y >= b[1] && y < b[1] + b[3];
  function onPD(e) {
    e.preventDefault();
    initAudio();
    const r = cv.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / (r.width || 1), y = ((e.clientY - r.top) * H) / (r.height || 1);
    if (e.pointerType !== 'mouse') touchUI = true;
    if (touchUI) {
      if (inBtn(BTN_EXIT, x, y)) { exit(); return; }
      if (inBtn(BTN_BOMB, x, y)) { if (state === 'continue') gameOver(); else if (state === 'ending' && endT > 80) afterGameOver(); else bomb(); return; }
    }
    if (paused) { paused = false; return; }
    if (state === 'name') { nameTap(x - PX, y - PY); return; }
    if (state !== 'play') { confirm(); return; }
    drag = e.pointerId; dragX = e.clientX; dragY = e.clientY;
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
  }
  function onPM(e) {
    if (e.pointerId !== drag) return;
    e.preventDefault();
    const r = cv.getBoundingClientRect(), k = (W / (r.width || 1)) * 1.25;
    tdx += (e.clientX - dragX) * k; tdy += (e.clientY - dragY) * k;
    dragX = e.clientX; dragY = e.clientY;
  }
  function onPU(e) { if (e.pointerId === drag) drag = -1; }
  const noCtx = (e) => e.preventDefault();
  win.addEventListener('keydown', onKD, true);
  win.addEventListener('keyup', onKU, true);
  win.addEventListener('blur', onBlur);
  cv.addEventListener('pointerdown', onPD);
  cv.addEventListener('pointermove', onPM);
  cv.addEventListener('pointerup', onPU);
  cv.addEventListener('pointercancel', onPU);
  cv.addEventListener('contextmenu', noCtx);

  function gameOver() { state = 'gameover'; goT = 170; saveHi(); }

  // ───────────────────────── shared high scores + arcade name entry
  const nmCh = [0, 0, 0, 0, 0, 0]; // 0 = empty, 1..26 = A..Z
  let nmCur = 0, nmIdle = 0, scT = 0, saveT = 0, netGen = 0, attract = false, attT = 0;
  const hs = { rows: [], shared: true, rank: 0, loaded: false, mine: false, name: '', score: 0 };
  const NM_X = 28, NM_P = 24, NM_Y = 96; // slot left edge, pitch, glyph top
  const NM_OK = [52, 160, 60, 24], NM_DEL = [118, 160, 34, 24];
  function withTimeout(p, ms) {
    return new Promise((res, rej) => {
      const t = win.setTimeout(() => rej(new Error('timeout')), ms);
      Promise.resolve(p).then((v) => { win.clearTimeout(t); res(v); }, (e) => { win.clearTimeout(t); rej(e); });
    });
  }
  function localRows() { // this device's own scores, for when the shared board cannot be reached at all
    try {
      const o = JSON.parse(win.localStorage.getItem('sdweb:slayscores') || '{}');
      return (o[GAME_ID] || []).filter((r) => r && /^[A-Z]{1,6}$/.test(r.name) && Number.isFinite(r.score)).sort((a, b) => b.score - a.score).slice(0, 10);
    } catch (e) { return []; }
  }
  function setRows(r, shared, rank) {
    hs.rows = (r || []).slice(0, 10).map((x) => ({ name: String(x.name), score: x.score, str: String(Math.floor(x.score)) }));
    hs.shared = !!shared; hs.rank = rank || 0; hs.loaded = true;
  }
  function loadTop() {
    const g = ++netGen;
    withTimeout(top(GAME_ID, 10), 7000).then((t) => { if (alive && g === netGen) setRows(t.rows, t.shared, 0); },
      () => { if (alive && g === netGen) setRows(localRows(), false, 0); });
  }
  function toTitle() { state = 'title'; attract = false; attT = 0; hs.mine = false; hs.rank = 0; }
  function afterGameOver() {
    saveHi();
    if (Math.floor(score) <= 0) { hs.mine = false; hs.rank = 0; state = 'scores'; scT = 0; loadTop(); return; }
    let last = '';
    try { last = clean(win.localStorage.getItem(LS_NAME) || ''); } catch (e) { last = ''; }
    for (let i = 0; i < 6; i++) nmCh[i] = i < last.length ? last.charCodeAt(i) - 64 : 0;
    nmCur = last ? 6 : 0; nmIdle = 0; state = 'name';
    for (const k in keys) keys[k] = 0;
  }
  function nameStr() { let n = ''; for (let i = 0; i < 6; i++) if (nmCh[i]) n += String.fromCharCode(64 + nmCh[i]); return n; }
  function nameDone() {
    const name = clean(nameStr()) || 'AAA', sc = Math.max(0, Math.floor(score)), g = ++netGen;
    try { win.localStorage.setItem(LS_NAME, name); } catch (e) { /* private mode */ }
    hs.mine = true; hs.name = name; hs.score = sc; state = 'saving'; saveT = 0; sfx.power();
    const show = (rows, shared, rank) => {
      if (!alive || g !== netGen || state !== 'saving') return;
      setRows(rows, shared, rank);
      if (!hs.rank) hs.rank = hs.rows.findIndex((r) => r.name === name && r.score === sc) + 1;
      state = 'scores'; scT = 0;
    };
    let p;
    try { p = submit(GAME_ID, name, sc, 10); } catch (e) { p = Promise.reject(e); }
    withTimeout(p, 8000).then((r) => show(r.rows, r.shared, r.rank), () => show(localRows(), false, 0));
  }
  function nameKey(code) {
    nmIdle = 0;
    if (code === 'Enter') { nameDone(); return; }
    if (code === 'ArrowLeft') { nmCur = Math.max(0, nmCur - 1); return; }
    if (code === 'ArrowRight') { nmCur = Math.min(6, nmCur + 1); return; }
    if (nmCur === 6) {
      if (code === 'KeyZ' || code === 'Space') { nameDone(); return; }
      if (code === 'Backspace' || code === 'Delete') { for (let i = 5; i >= 0; i--) if (nmCh[i]) { nmCh[i] = 0; nmCur = i; break; } if (nmCur === 6) nmCur = 0; return; }
      if (code === 'ArrowUp' || code === 'ArrowDown') return;
      let n = 0; while (n < 6 && nmCh[n]) n++;   // typing a letter on OK appends to the name
      if (n >= 6) return;
      nmCur = n;
    }
    if (code === 'ArrowUp') { nmCh[nmCur] = nmCh[nmCur] >= 26 ? 1 : nmCh[nmCur] + 1; sfx.graze(); return; }
    if (code === 'ArrowDown') { nmCh[nmCur] = nmCh[nmCur] <= 1 ? 26 : nmCh[nmCur] - 1; sfx.graze(); return; }
    if (code === 'Backspace' || code === 'Delete') {
      if (nmCh[nmCur]) nmCh[nmCur] = 0; else if (nmCur > 0) { nmCur--; nmCh[nmCur] = 0; }
      return;
    }
    if (code.length === 4 && code.startsWith('Key')) { nmCh[nmCur] = code.charCodeAt(3) - 64; nmCur = Math.min(6, nmCur + 1); sfx.graze(); }
  }
  function nameTap(x, y) { // x, y in playfield pixels
    nmIdle = 0;
    if (inBtn(NM_OK, x, y)) { nameDone(); return; }
    if (inBtn(NM_DEL, x, y)) { if (nmCur === 6) nmCur = 5; nameKey('Backspace'); return; }
    const i = Math.floor((x - NM_X + 6) / NM_P);
    if (i < 0 || i > 5 || y < NM_Y - 28 || y > NM_Y + 56) return;
    nmCur = i;
    if (y < NM_Y - 2) nameKey('ArrowUp'); else if (y > NM_Y + 29) nameKey('ArrowDown');
  }
  loadTop();

  // ───────────────────────── simulation
  function bossUpdate(e) {
    if (e.c === 0) {
      e.y += (46 - e.y) * 0.04; e.inv = 2;
      if (e.t >= 130) { e.c = 1; startPhase(e, 0); }
      return;
    }
    if (e.c === 2) {
      e.inv = 999;
      if (e.t % 6 === 0) { boom(e.x + Math.random() * 40 - 20, e.y + Math.random() * 40 - 20, e.t % 12 === 0); sfx.boom(); shake = 6; }
      if (e.t >= 130) {
        e.dead = 1; boss = null; flashT = 8; shake = 16; sfx.bigBoom();
        for (let i = 0; i < 5; i++) boom(e.x + Math.random() * 50 - 25, e.y + Math.random() * 40 - 20, true);
        for (let i = 0; i < 16; i++) item(e.x + Math.random() * 80 - 40, e.y + Math.random() * 30 - 15, IT_STAR, -2 * Math.random() - 0.5);
        addScore(50000 * (loop + 1));
        endWait = 200;
      }
      return;
    }
    if (e.t % 130 === 0) { e.tx = 40 + Math.random() * 120; e.ty = 34 + Math.random() * 22; }
    e.x += (e.tx - e.x) * 0.02; e.y += (e.ty - e.y) * 0.02;
    if (e.inv > 0) { e.inv--; return; }
    const u = ++e.pt, lv = Math.min(loop, 3);
    e.tl = e.ptMax - u;
    if (e.ph === 0) {
      if (u % 48 === 0) ring(e.x, e.y, 16 + 2 * lv, 1.3, 5, ((u / 48) & 1) * 0.196);
      const k = u % 80;
      if (k === 30 || k === 38 || k === 46) fan(e.x, e.y + 8, aim(e.x, e.y + 8), 3, 0.36, 2.3, 7);
    } else if (e.ph === 1) {
      if (u % 4 === 0) { e.a += 0.23; for (let j = 0; j < 3; j++) fire(e.x, e.y, e.a + j * 2.0944, 1.5, 0); }
      if (u % 8 === 0) { e.b -= 0.17; fire(e.x, e.y, e.b, 1.15, 1); fire(e.x, e.y, e.b + Math.PI, 1.15, 1); }
      if (u % 120 === 60) fan(e.x, e.y + 8, aim(e.x, e.y + 8), 3, 0.7, 1.0, 3);
    } else if (e.ph === 2) {
      if (u % (58 - 4 * lv) === 1) {
        e.a = clamp(e.a + (Math.random() * 2 - 1) * 52, 24, 176);
        for (let x = 5; x < PW; x += 11) if (Math.abs(x - e.a) > 18) fireV(x, -6, 0, 1.1, 4);
      }
      if (u % 100 === 50) fan(e.x, e.y + 8, aim(e.x, e.y + 8), 5, 0.9, 1.8, 0);
    } else {
      if (u % 6 === 0) { e.a += 0.13 + Math.sin(u * 0.008) * 0.22; for (let j = 0; j < 5; j++) fire(e.x, e.y, e.a + j * 1.2566, 1.35, 8); }
      if (u % 110 === 55) ring(e.x, e.y, 10 + lv * 2, 0.85, 3, Math.random() * TAU);
      if (u % 14 === 0) fireV(8 + Math.random() * 184, -6, 0, 1.4, 5);
    }
    if (u >= e.ptMax) endPhase(e);
  }

  function updateEnemies() {
    for (let i = ne - 1; i >= 0; i--) {
      const e = Ep[i];
      let gone = false;
      if (!e.dead) {
        e.t++; if (e.fl > 0) e.fl--; if (e.fx > 0) e.fx--;
        switch (e.type) {
          case HOUND:
            e.y += 1.25; e.x = e.x0 + Math.sin(e.t * 0.05) * 34 * e.a;
            if ((e.t === 46 || (loop > 0 && e.t === 100)) && e.y < 150) fire(e.x, e.y + 4, aim(e.x, e.y), 1.7, 0);
            if (e.y > PH + 14) gone = true;
            break;
          case PAP:
            if (e.t < 60) e.y += (e.a - e.y) * 0.08;
            else if (e.t < 260) {
              const k = (e.t - 60) % 100;
              if (k === 10 || k === 20 || k === 30) {
                e.fx = 7; sfx.flash();
                fan(e.x, e.y + 2, aim(e.x, e.y), loop > 1 ? 5 : 3, loop > 1 ? 0.8 : 0.5, 1.8 + (k - 10) * 0.02, 6);
              }
            } else { e.x += e.b * 1.3; e.y -= 0.7; if (e.y < -16 || e.x < -16 || e.x > PW + 16) gone = true; }
            break;
          case DRONE:
            e.x += e.a * 1.4; e.y = e.y0 + Math.sin(e.t * 0.045) * 18;
            if (e.t % 44 === e.b && e.x > 6 && e.x < PW - 6) { fire(e.x, e.y + 4, Math.PI / 2, 1.5, 1); if (loop > 0) fire(e.x, e.y + 4, aim(e.x, e.y), 1.5, 1); }
            if (e.t > 30 && (e.x < -20 || e.x > PW + 20)) gone = true;
            break;
          case HELI:
            if (e.t < 60) e.y += (46 - e.y) * 0.07;
            else if (e.t < 660) {
              e.x = e.x0 + Math.sin((e.t - 60) * 0.013) * e.a;
              if (e.t % 8 === 0) { e.c += 0.33; fire(e.x, e.y, e.c, 1.15, 0); fire(e.x, e.y, e.c + Math.PI, 1.15, 0); }
              if (e.t % 96 === 40) fan(e.x, e.y + 6, aim(e.x, e.y), 5, 1.0, 1.5, 2);
            } else { e.y -= 1.2; if (e.y < -24) gone = true; }
            break;
          case MGR:
            if (e.t < 70) e.y += (e.a - e.y) * 0.07;
            else if (e.t < 560) {
              const k = (e.t - 70) % 80;
              if (k === 20) {
                const dx = (pl.x - e.x) * 0.008;
                for (let j = 0; j < 5; j++) {
                  const b = fireV(e.x + 5, e.y, (j - 2) * 0.5 + dx, -1.5 - 0.12 * Math.abs(j - 2), 4);
                  if (b) { b.ay = 0.03; b.vm = 1.9 * bsM; }
                }
                sfx.flash();
              }
              if (k === 60) fire(e.x, e.y, aim(e.x, e.y), 2.4, 7);
            } else { e.x += e.b; if (e.x < -16 || e.x > PW + 16) gone = true; }
            break;
          case VAN:
            if (e.c) { e.y -= 1.5; e.inv = 2; if (e.y < -34) { gone = true; boss = null; hold = false; atkLine = ''; } }
            else if (e.t < 90) { e.y += (48 - e.y) * 0.05; e.inv = 2; }
            else {
              const u = e.t - 90, m = u % 640; e.inv = 0;
              e.tl--; e.x = 100 + Math.sin(u * 0.011) * 52;
              if (m < 300) {
                if (m % 42 === 0) ring(e.x - 14, e.y - 8, 14 + 2 * Math.min(loop, 3), 1.35, 1, (m / 42) * 0.22);
                if (m % 70 === 35) fire(e.x, e.y + 10, aim(e.x, e.y + 10), 1.05, 3);
              } else if (m >= 340 && u % 7 === 0) {
                const a = Math.PI / 2 + Math.sin(u * 0.06) * 0.95;
                fire(e.x - 14, e.y + 12, a, 1.9, 2); fire(e.x + 14, e.y + 12, Math.PI - a, 1.9, 2);
              }
              if (e.tl <= 0) { e.c = 1; clearBullets(false); }
            }
            break;
          default: bossUpdate(e);
        }
        if (!e.dead && !gone && pl.alive && pl.inv <= 0) {
          const dx = e.x - pl.x, dy = e.y - pl.y, r = ER[e.type] * 0.7 + 2;
          if (dx * dx + dy * dy < r * r) hitPlayer();
        }
      }
      if (e.dead || gone) { const l = Ep[--ne]; Ep[ne] = e; Ep[i] = l; }
    }
  }

  function stepPlay() {
    // timeline
    while (evI < events.length && events[evI].t <= stT) events[evI++].f();
    if (!hold) stT++;
    if (stressN) while (nb < stressN) { const b = fireV(Math.random() * PW, Math.random() * 120, Math.random() * 2 - 1, 0.3 + Math.random() * 1.2, (Math.random() * 9) | 0); if (!b) break; }

    // player
    if (pl.alive) {
      let mx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
      let my = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
      const focus = keys.ShiftLeft || keys.ShiftRight;
      let sp = focus ? 1.15 : 2.6;
      if (mx && my) sp *= 0.7071;
      let dx = mx * sp + clamp(tdx, -9, 9), dy = my * sp + clamp(tdy, -9, 9);
      tdx = tdy = 0;
      pl.x = clamp(pl.x + dx, 6, PW - 6); pl.y = clamp(pl.y + dy, 10, PH - 10);
      pl.lean = dx < -0.4 ? -1 : dx > 0.4 ? 1 : 0;
      if (pl.inv > 0) pl.inv--;
      if (pl.tS > 0) pl.tS--; if (pl.tH > 0) pl.tH--; if (pl.tD > 0) pl.tD--; if (pl.tL > 0) pl.tL--;
      const firing = keys.KeyZ || keys.Space || autoFire || touchUI;
      laserOn = false;
      if (firing) {
        if (tick % 4 === 0) {
          shot(pl.x - 4, pl.y - 8, 0, -9, 1, 0); shot(pl.x + 4, pl.y - 8, 0, -9, 1, 0);
          if (pl.tS > 0) {
            shot(pl.x - 5, pl.y - 6, -1.3, -8.8, 1, 1); shot(pl.x + 5, pl.y - 6, 1.3, -8.8, 1, 1);
            shot(pl.x - 6, pl.y - 4, -2.9, -8.3, 1, 1); shot(pl.x + 6, pl.y - 4, 2.9, -8.3, 1, 1);
          }
          if ((tick & 7) === 0) sfx.shot();
        }
        if (pl.tH > 0 && tick % 10 === 0) { shot(pl.x - 8, pl.y, -3, -3, 2.5, 2); shot(pl.x + 8, pl.y, 3, -3, 2.5, 2); }
        if (pl.tL > 0) {
          laserOn = true;
          for (let j = 0; j < ne; j++) {
            const e = Ep[j];
            if (!e.dead && e.y < pl.y && e.y > -8 && Math.abs(e.x - pl.x) < ER[e.type] + 4) {
              damage(e, 0.6);
              if ((tick & 3) === 0) part(pl.x + Math.random() * 6 - 3, e.y + 4, Math.random() * 2 - 1, 1, 8, '#7ee8f2', 1);
            }
          }
        }
      }
      if ((tick & 3) === 0) part(pl.x + (Math.random() * 6 - 3), pl.y + 11, 0, 1.2, 9, tick & 4 ? '#ff7ad0' : '#ffe36a', 1);
    } else {
      tdx = tdy = 0;
      if (--pl.dead <= 0) {
        if (lives <= 0) { state = 'continue'; contT = 600; saveHi(); return; }
        pl.alive = true; pl.inv = 190; pl.x = 100; pl.y = 196; if (bombs < 3) bombs = 3;
      }
    }

    // player shots
    for (let i = ns - 1; i >= 0; i--) {
      const s = Sp[i];
      if (s.kind === 2) {
        let best = null, bd = 1e9;
        for (let j = 0; j < ne; j++) {
          const e = Ep[j];
          if (e.dead || e.y < -4) continue;
          const dx = e.x - s.x, dy = e.y - s.y, d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          const want = Math.atan2(best.y - s.y, best.x - s.x), cur = Math.atan2(s.vy, s.vx);
          let df = want - cur;
          while (df > Math.PI) df -= TAU; while (df < -Math.PI) df += TAU;
          const na = cur + clamp(df, -0.16, 0.16);
          s.vx = Math.cos(na) * 5; s.vy = Math.sin(na) * 5;
        } else { s.vy -= 0.3; }
      }
      s.x += s.vx; s.y += s.vy;
      let rm = s.y < -10 || s.x < -10 || s.x > PW + 10 || s.y > PH + 10;
      if (!rm) {
        for (let j = 0; j < ne; j++) {
          const e = Ep[j];
          if (e.dead) continue;
          const r = ER[e.type] + 3, dx = e.x - s.x, dy = e.y - s.y;
          if (dx * dx + dy * dy < r * r) {
            if (e.inv <= 0) { damage(e, s.dmg); addScore(10); if ((tick & 3) === 0) sfx.hit(); }
            part(s.x, s.y, Math.random() * 2 - 1, -1, 6, '#ffffff', 1);
            rm = true; break;
          }
        }
      }
      if (rm) { const l = Sp[--ns]; Sp[ns] = s; Sp[i] = l; }
    }

    updateEnemies();

    // bomb
    if (bombT > 0) {
      bombT--;
      if (nb) clearBullets(true);
      for (let j = 0; j < ne; j++) { const e = Ep[j]; if (!e.dead && e.y > -10) damage(e, 1.6); }
    }

    // enemy bullets
    const px = pl.x, py = pl.y, canHit = pl.alive, GR2 = 11 * 11;
    for (let i = nb - 1; i >= 0; i--) {
      const b = Bp[i];
      if (b.ay !== 0) { b.vy += b.ay; if (b.vy > b.vm) b.vy = b.vm; }
      b.x += b.vx; b.y += b.vy;
      let rm = b.x < -12 || b.x > PW + 12 || b.y < -40 || b.y > PH + 12;
      if (!rm && canHit) {
        const dx = b.x - px, dy = b.y - py, d2 = dx * dx + dy * dy;
        if (d2 < GR2) {
          const rr = BR[b.type] + 1.4;
          if (d2 < rr * rr) {
            if (pl.inv <= 0 && !god) { hitPlayer(); if (nb === 0) break; rm = i < nb; }
          } else if (!b.gz) {
            b.gz = 1; graze++; addScore(20 + 2 * Math.min(graze, 500) / 10);
            part(px, py, dx * 0.2, dy * 0.2, 8, '#ffffff', 1);
            if (tick - lastGz > 3) { lastGz = tick; sfx.graze(); }
          }
        }
      }
      if (rm && i < nb) { const l = Bp[--nb]; Bp[nb] = b; Bp[i] = l; }
    }

    // items
    for (let i = ni - 1; i >= 0; i--) {
      const it = Ip[i], pw = it.kind < IT_STAR;
      it.vy = Math.min(it.vy + 0.045, pw ? 0.62 : 1.3);
      it.y += it.vy;
      let rm = it.y > PH + 30;
      if (pl.alive) {
        const dx = pl.x - it.x, dy = pl.y - it.y, d2 = dx * dx + dy * dy;
        if (!pw && d2 < 46 * 46) { const d = Math.sqrt(d2) || 1; it.x += (dx / d) * 4; it.y += (dy / d) * 4; }
        if (d2 < (pw ? 15 * 15 : 9 * 9)) {
          rm = true;
          if (pw) collect(it.kind);
          else { addScore(100 + 2 * Math.min(graze, 1000)); if ((tick & 1) === 0) sfx.star(); }
        }
      }
      if (rm) { const l = Ip[--ni]; Ip[ni] = it; Ip[i] = l; }
    }

    if (endWait > 0 && --endWait === 0) { state = 'ending'; endT = 0; saveHi(); nb = 0; }
  }

  function updateFx() {
    for (let i = np - 1; i >= 0; i--) {
      const p = Pp[i];
      p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy *= 0.94;
      if (--p.l <= 0) { const l = Pp[--np]; Pp[np] = p; Pp[i] = l; }
    }
    for (let i = nf - 1; i >= 0; i--) {
      const f = Fp[i];
      if (++f.t >= 18) { const l = Fp[--nf]; Fp[nf] = f; Fp[i] = l; }
    }
    if (flashT > 0) flashT--; if (shake > 0) shake--; if (bannerT > 0) bannerT--;
    if (warnT > 0) warnT--; if (atkT > 0) atkT--; if (msgT > 0) msgT--;
  }

  function step() {
    tick++;
    if (paused) return;
    scroll += 0.8;
    for (let i = 0; i < LIMOS.length; i++) {
      const L = LIMOS[i];
      L.y += L.v;
      if (L.y > PH + 40) L.y = -60 - Math.random() * 260;
    }
    if (state === 'play') stepPlay();
    else if (state === 'continue') { if (--contT <= 0) gameOver(); }
    else if (state === 'gameover') { if (--goT <= 0) afterGameOver(); }
    else if (state === 'title') { if (++attT >= 480) { attT = 0; attract = !attract; if (attract) loadTop(); } }
    else if (state === 'name') { if (++nmIdle > 60 * 60) nameDone(); }
    else if (state === 'saving') saveT++;
    else if (state === 'scores') { if (++scT > 60 * 25) toTitle(); }
    else if (state === 'ending') {
      endT++;
      if (endT % 9 === 0) part(Math.random() * PW, PH + 4, Math.random() - 0.5, -2 - Math.random() * 2, 70, SPARK[(endT / 9) & 3], 2);
    }
    updateFx();
  }

  // ───────────────────────── static HUD frame
  const HX = 216;
  const frameCv = (() => {
    const c = mk(W, H), g = c.getContext('2d');
    R4(g, '#0d0716', 0, 0, W, H);
    R4(g, '#1a0f2a', PX + PW + 3, 3, W - PX - PW - 6, H - 6);
    R4(g, '#ff5fa8', PX - 2, PY - 2, PW + 4, PH + 4); R4(g, '#5a1f48', PX - 1, PY - 1, PW + 2, PH + 2);
    g.clearRect(PX, PY, PW, PH);
    R4(g, '#3a1d4a', PX + PW + 3, 3, W - PX - PW - 6, 1); R4(g, '#3a1d4a', PX + PW + 3, H - 4, W - PX - PW - 6, 1);
    text(g, 'HOLLYWOOD', HX, 6, '#ff5fa8'); text(g, 'HEARTBREAK', HX + 47, 6, '#ffd83a');
    R4(g, '#3a1d4a', HX, 18, 96, 1);
    text(g, 'HI-SCORE', HX, 22, '#9a86b8'); text(g, 'SCORE', HX, 44, '#9a86b8');
    text(g, 'LIVES', HX, 68, '#9a86b8'); text(g, 'BOMBS', HX, 80, '#9a86b8');
    text(g, 'GRAZE', HX, 92, '#9a86b8'); text(g, 'LOOP', HX, 104, '#9a86b8');
    R4(g, '#3a1d4a', HX, 117, 96, 1);
    text(g, 'POWERS', HX, 120, '#9a86b8');
    R4(g, '#3a1d4a', HX, 187, 96, 1);
    return c;
  })();

  // ───────────────────────── rendering
  function drawBg() {
    const gy = Math.floor(scroll) % GH;
    ctx.drawImage(ground, 0, gy - GH);
    if (gy < PH) ctx.drawImage(ground, 0, gy);
    for (let i = 0; i < LIMOS.length; i++) { const L = LIMOS[i]; ctx.drawImage(L.s, L.x, L.y | 0); }
    const up = scroll * 1.5;
    for (let i = 0; i < UPPER.length; i++) {
      const o = UPPER[i], y = ((o.y + up) % UPH) - 60;
      if (y > PH || y < -40) continue;
      ctx.drawImage(o.s, o.x, y | 0);
    }
    // searchlight beams
    for (let i = 0; i < UPPER.length; i++) {
      const o = UPPER[i];
      if (!o.beam) continue;
      const y = ((o.y + up) % UPH) - 60 + 5, x = o.x + 5;
      if (y > PH + 150 || y < -20) continue;
      for (let k = 0; k < 2; k++) {
        const a = -Math.PI / 2 + Math.sin(tick * 0.011 + o.beam * 2 + k * 2.4) * 0.8 + (k ? 0.5 : -0.5);
        const ca = Math.cos(a), sa = Math.sin(a), L = 170, wv = 17;
        ctx.fillStyle = 'rgba(255,236,190,0.085)';
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x + ca * L - sa * wv, y + sa * L + ca * wv);
        ctx.lineTo(x + ca * L + sa * wv, y + sa * L - ca * wv);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawBossBar() {
    const e = boss;
    if (!e) return;
    const isB = e.type === BOSS, name = isB ? BOSS_NAME : VAN_NAME;
    R4(ctx, INK, 4, 2, 192, 6); R4(ctx, '#3a1d4a', 5, 3, 190, 4);
    const w = Math.max(0, Math.round((190 * e.hp) / e.mhp));
    if (!isB || e.c === 1) { R4(ctx, '#ff3b4f', 5, 3, w, 4); R4(ctx, '#ffb0c0', 5, 3, w, 1); }
    textO(ctx, name, 5, 10, '#ffffff');
    const tl = Math.max(0, Math.ceil(e.tl / 60));
    if (tl > 0) { text(ctx, '00', 185, 10, INK); num(ctx, tl, 2, 185, 10, tl <= 9 ? '#ff3b4f' : '#ffd83a'); }
    if (isB) for (let i = 0; i < PHASES.length - 1 - e.ph; i++) { R4(ctx, INK, 170 - i * 7, 11, 6, 6); R4(ctx, '#ffd83a', 171 - i * 7, 12, 4, 4); }
    if (atkLine) textO(ctx, atkLine, 5, 21, '#ffd83a');
  }

  function drawField() {
    drawBg();
    if (state === 'title') { drawTitle(); return; }

    // items
    for (let i = 0; i < ni; i++) {
      const it = Ip[i];
      if (it.kind === IT_STAR) ctx.drawImage(S_STAR, (it.x - 3) | 0, (it.y - 3) | 0);
    }
    // laser
    if (laserOn && pl.alive) {
      const x = pl.x | 0, h = Math.max(0, (pl.y - 10) | 0), wv = tick & 2 ? 4 : 3;
      R4(ctx, 'rgba(126,232,242,0.45)', x - wv - 1, 0, wv * 2 + 3, h);
      R4(ctx, '#7ee8f2', x - wv + 1, 0, wv * 2 - 1, h); R4(ctx, '#ffffff', x - 1, 0, 3, h);
    }
    // enemies
    for (let i = 0; i < ne; i++) {
      const e = Ep[i];
      if (e.dead) continue;
      const f = (tick >> (e.type === HELI ? 1 : 3)) & 1, s = (e.fl > 0 && (tick & 3) === 0 ? ESW : ES)[e.type][f];
      const x = (e.x - s.width / 2) | 0, y = (e.y - s.height / 2) | 0;
      if (e.type === BOSS) {
        const bob = Math.sin(tick * 0.12) * 2;
        ctx.drawImage(s, x, y);
        const bg = e.fl > 0 && (tick & 3) === 0 ? S_BAGW : S_BAG;
        ctx.drawImage(bg, x - 4, (y + 13 + bob) | 0); ctx.drawImage(bg, x + 23, (y + 13 - bob) | 0);
      } else ctx.drawImage(s, x, y);
      if (e.fx > 0) ctx.drawImage(S_FLASH, (e.x + 1) | 0, (e.y - 7) | 0);
    }
    // player shots
    for (let i = 0; i < ns; i++) {
      const s = Sp[i];
      if (s.kind === 0) ctx.drawImage(S_SHOT, (s.x - 1) | 0, (s.y - 3) | 0);
      else if (s.kind === 1) ctx.drawImage(S_SHOT2, (s.x - 2) | 0, (s.y - 3) | 0);
      else ctx.drawImage(S_HEART, (s.x - 3) | 0, (s.y - 3) | 0);
    }
    // explosions
    for (let i = 0; i < nf; i++) {
      const f = Fp[i], s = BOOM[Math.min(5, (f.t / 3) | 0)];
      if (f.big) ctx.drawImage(s, (f.x - 29) | 0, (f.y - 29) | 0, 58, 58);
      else ctx.drawImage(s, (f.x - 14) | 0, (f.y - 14) | 0);
    }
    // player
    if (pl.alive && (pl.inv <= 0 || (tick & 3) < 2)) {
      const s = PLS[pl.lean + 1][(tick >> 3) & 1];
      ctx.drawImage(s, (pl.x - 8) | 0, (pl.y - 10) | 0);
      if (pl.shield) ctx.drawImage(S_SHIELD, (pl.x - 13) | 0, (pl.y - 13) | 0);
    }
    // bomb rings
    if (bombT > 0) {
      const r = (80 - bombT) * 4.2;
      ctx.lineWidth = 4; ctx.strokeStyle = '#ff7ad0'; ctx.beginPath(); ctx.arc(pl.x, pl.y, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(pl.x, pl.y, r * 0.7, 0, TAU); ctx.stroke();
    }
    // particles
    for (let i = 0; i < np; i++) { const p = Pp[i]; ctx.fillStyle = p.c; ctx.fillRect(p.x | 0, p.y | 0, p.s, p.s); }
    // enemy bullets
    for (let i = 0; i < nb; i++) {
      const b = Bp[i], t = b.type;
      ctx.drawImage(BS[t], (b.x - BHX[t]) | 0, (b.y - BHY[t]) | 0);
    }
    // hitbox dot (focus / touch)
    if (pl.alive && (keys.ShiftLeft || keys.ShiftRight || touchUI)) {
      const x = pl.x | 0, y = pl.y | 0;
      R4(ctx, '#e8223e', x - 2, y - 1, 5, 3); R4(ctx, '#e8223e', x - 1, y - 2, 3, 5); R4(ctx, '#ffffff', x - 1, y - 1, 3, 3);
    }
    // power-ups on top, with their name and what they do underneath
    for (let i = 0; i < ni; i++) {
      const it = Ip[i];
      if (it.kind >= IT_STAR) continue;
      const bobx = Math.round(Math.sin((tick + i * 20) * 0.08) * 2);
      ctx.drawImage(ICON[it.kind], ((it.x - 10) | 0) + bobx, (it.y - 10) | 0);
      const lb = LABEL[it.kind];
      ctx.drawImage(lb, clamp((it.x - lb.width / 2) | 0, 1, PW - lb.width - 1), (it.y + 12) | 0);
    }
    drawBossBar();

    // overlays
    if (atkT > 0 && atkName) {
      R4(ctx, 'rgba(10,4,20,0.72)', 0, 88, PW, 52);
      R4(ctx, '#ff3b4f', 0, 88, PW, 1); R4(ctx, '#ff3b4f', 0, 139, PW, 1);
      const sl = Math.max(0, atkT - 155) * 14;
      textC(ctx, 'ATTACK:', 100 + sl, 92, '#ff7ad0', 1, true);
      textC(ctx, atkName, 100 - sl, 103, '#ffd83a', 2, true);
      textC(ctx, atkQuip, 100, 126, '#ffffff', 1, true);
    }
    if (warnT > 0) {
      if ((warnT >> 3) & 1) { R4(ctx, 'rgba(232,34,62,0.30)', 0, 78, PW, 4); R4(ctx, 'rgba(232,34,62,0.30)', 0, 128, PW, 4); }
      R4(ctx, 'rgba(10,4,20,0.6)', 0, 82, PW, 46);
      if ((warnT >> 4) & 1) textC(ctx, 'WARNING!', 100, 88, '#ff3b4f', 2, true);
      textC(ctx, warnTxt, 100, 112, '#ffd83a', 1, true);
    }
    if (msgT > 0) {
      textC(ctx, msg1, 100, 70, '#ff7ad0', 2, true);
      if (msg2) textC(ctx, msg2, 100, 92, '#ffffff', 1, true);
    }
    if (bannerT > 0) {
      const p = POW[bannerK], y = 150 - Math.max(0, bannerT - 100) * 2;
      ctx.drawImage(ICON[bannerK], 90, y - 24);
      textC(ctx, p.name, 100, y, p.col, 2, true);
      textC(ctx, p.desc, 100, y + 21, '#ffffff', 1, true);
    }
    if (flashT > 0) R4(ctx, 'rgba(255,255,255,' + (0.12 * flashT) + ')', 0, 0, PW, PH);

    if (state === 'continue') {
      R4(ctx, 'rgba(10,4,20,0.78)', 0, 0, PW, PH);
      textC(ctx, 'CONTINUE?', 100, 60, '#ff7ad0', 2, true);
      const n = Math.ceil(contT / 60) - 1;
      const s = String(Math.max(0, n));
      textC(ctx, s, 100, 90, '#ffd83a', 4, true);
      if ((tick >> 4) & 1) textC(ctx, touchUI ? 'TAP TO CONTINUE' : 'PRESS Z TO CONTINUE', 100, 142, '#ffffff', 1, true);
      textC(ctx, touchUI ? 'BOMB BUTTON TO QUIT' : 'X TO GIVE UP', 100, 156, '#9a86b8', 1, true);
      textC(ctx, 'SCORE RESETS TO ZERO', 100, 176, '#9a86b8', 1, true);
    } else if (state === 'gameover') {
      R4(ctx, 'rgba(10,4,20,0.82)', 0, 0, PW, PH);
      textC(ctx, 'GAME OVER', 100, 70, '#ff3b4f', 3, true);
      textC(ctx, 'THE EX KEEPS THE MONEYBAGS', 100, 112, '#ffffff', 1, true);
      textC(ctx, '...FOR NOW.', 100, 124, '#ffffff', 1, true);
      textC(ctx, 'HI-SCORE', 100, 150, '#9a86b8', 1, true);
      num(ctx, hi, 8, 81, 162, '#ffd83a');
    } else if (state === 'ending') drawEnding();
    else if (state === 'name' || state === 'saving') drawName();
    else if (state === 'scores') drawScores(true);
    if (paused) {
      R4(ctx, 'rgba(10,4,20,0.7)', 0, 0, PW, PH);
      textC(ctx, 'PAUSED', 100, 90, '#ffd83a', 3, true);
      textC(ctx, 'P TO RESUME', 100, 126, '#ffffff', 1, true);
    }
  }

  function tri(x, y, up, col) { for (let i = 0; i < 4; i++) R4(ctx, col, x - (up ? i : 3 - i), y + i, (up ? i : 3 - i) * 2 + 1, 1); }
  function drawName() {
    R4(ctx, 'rgba(10,4,20,0.86)', 0, 0, PW, PH);
    textC(ctx, 'ENTER YOUR NAME', 100, 18, '#ff7ad0', 2, true);
    textC(ctx, 'SCORE', 100, 44, '#9a86b8', 1, true);
    num(ctx, score, 8, 81, 55, '#ffd83a');
    const sav = state === 'saving';
    for (let i = 0; i < 6; i++) {
      const x = NM_X + i * NM_P, cur = !sav && i === nmCur;
      R4(ctx, cur ? '#ff5fa8' : '#3a1d4a', x - 4, NM_Y - 4, 20, 36); R4(ctx, '#12081e', x - 3, NM_Y - 3, 18, 34);
      if (nmCh[i]) text(ctx, String.fromCharCode(64 + nmCh[i]), x, NM_Y, cur ? '#ffffff' : '#ffd83a', 3);
      else if (!cur || (tick >> 4) & 1) R4(ctx, '#5a4a70', x, NM_Y + 25, 12, 2);
      if (!sav) { tri(x + 6, NM_Y - 14, true, cur ? '#ffffff' : '#5a4a70'); tri(x + 6, NM_Y + 40, false, cur ? '#ffffff' : '#5a4a70'); }
    }
    if (sav) {
      textC(ctx, 'SAVING' + '...'.slice(0, 1 + ((saveT >> 4) % 3)), 100, 164, '#7ee8f2', 2, true);
      return;
    }
    const ok = nmCur === 6;
    R4(ctx, ok ? ((tick >> 3) & 1 ? '#ffffff' : '#ffd83a') : '#ff5fa8', NM_OK[0], NM_OK[1], NM_OK[2], NM_OK[3]);
    R4(ctx, ok ? '#5a1f48' : '#3a1030', NM_OK[0] + 1, NM_OK[1] + 1, NM_OK[2] - 2, NM_OK[3] - 2);
    textC(ctx, 'OK', NM_OK[0] + NM_OK[2] / 2, NM_OK[1] + 3, ok ? '#ffffff' : '#ffd83a', 2);
    R4(ctx, '#6c7088', NM_DEL[0], NM_DEL[1], NM_DEL[2], NM_DEL[3]); R4(ctx, '#1a1426', NM_DEL[0] + 1, NM_DEL[1] + 1, NM_DEL[2] - 2, NM_DEL[3] - 2);
    textC(ctx, 'DEL', NM_DEL[0] + NM_DEL[2] / 2, NM_DEL[1] + 8, '#b8bcc8', 1);
    if (touchUI) textC(ctx, 'TAP ARROWS TO PICK LETTERS', 100, 196, '#9a86b8', 1, true);
    else {
      textC(ctx, 'TYPE A-Z OR USE THE ARROWS', 100, 192, '#9a86b8', 1, true);
      textC(ctx, ok ? 'Z OR ENTER = OK' : 'ENTER = OK', 100, 204, '#ffffff', 1, true);
    }
  }
  function drawScores(own) {
    R4(ctx, 'rgba(10,4,20,0.86)', 0, 0, PW, PH);
    textC(ctx, 'HIGH SCORES', 100, 8, '#ffd83a', 2, true);
    textC(ctx, 'HOLLYWOOD HEARTBREAK', 100, 29, '#ff7ad0', 1, true);
    if (!hs.loaded) textC(ctx, 'LOADING...', 100, 96, '#7ee8f2', 1, true);
    else if (!hs.rows.length) { textC(ctx, 'NO SCORES YET', 100, 90, '#ffffff', 1, true); textC(ctx, 'BE THE FIRST!', 100, 104, '#7ee8f2', 1, true); }
    for (let i = 0; i < hs.rows.length; i++) {
      const r = hs.rows[i], y = 44 + i * 14, me = own && hs.mine && i === hs.rank - 1;
      const col = me ? ((tick >> 3) & 1 ? '#ffffff' : '#ffd83a') : i === 0 ? '#ffd83a' : i < 3 ? '#ff7ad0' : '#d8cfe8';
      if (me) { R4(ctx, '#ff5fa8', 14, y - 3, 172, 14); R4(ctx, '#5a1f48', 15, y - 2, 170, 12); tri(8, y + 1, true, '#ffffff'); }
      if (i === 9) text(ctx, '10', 22, y, col); else num(ctx, i + 1, 1, 27, y, col);
      text(ctx, '.', 32, y, col);
      text(ctx, r.name, 48, y, col);
      text(ctx, r.str, 178 - tw(r.str), y, col);
    }
    if (own && hs.mine) {
      if (hs.rank) textC(ctx, 'YOUR RANK: ' + hs.rank + '   ' + hs.name, 100, 187, '#7ee8f2', 1, true);
      else textC(ctx, hs.name + ' ' + hs.score + ' - NOT IN THE TOP 10', 100, 187, '#7ee8f2', 1, true);
    }
    if (hs.loaded && !hs.shared) textC(ctx, 'THIS MACHINE ONLY', 100, 199, '#9a86b8', 1, true);
    if ((tick >> 5) & 1) textC(ctx, own ? (touchUI ? 'TAP FOR TITLE' : 'PRESS Z') : (touchUI ? 'TAP TO PLAY' : 'PRESS Z TO PLAY'), 100, 211, '#ffffff', 1, true);
  }

  function drawTitle() {
    if (attract) { drawScores(false); return; }
    R4(ctx, 'rgba(10,4,20,0.55)', 0, 0, PW, PH);
    textC(ctx, 'SLAYYYTER IN', 100, 20, '#ffffff', 1, true);
    textC(ctx, 'HOLLYWOOD', 100, 34, '#ff5fa8', 3, true);
    textC(ctx, 'HEARTBREAK', 100, 64, '#ffd83a', 3, true);
    textC(ctx, 'VS. THE GREEDY EX', 100, 97, '#7ee8f2', 1, true);
    const bob = Math.round(Math.sin(tick * 0.07) * 3);
    ctx.drawImage(ICON[(tick >> 6) % POW.length], 36, 112 - bob, 42, 42);
    const s = PLS[1][(tick >> 3) & 1];
    ctx.drawImage(s, 84, 112 + bob, 32, 40);
    ctx.drawImage(S_BOSS, 122, 118 - bob, 30, 30);
    ctx.drawImage(S_BAG, 118, 131 + bob); ctx.drawImage(S_BAG, 145, 131 + bob);
    if ((tick >> 5) & 1) textC(ctx, touchUI ? 'TAP TO START' : 'PRESS Z', 100, 164, '#ffffff', 2, true);
    textC(ctx, 'ARROWS/WASD MOVE - Z SHOOT', 100, 190, '#9a86b8', 1, true);
    textC(ctx, 'SHIFT FOCUS - X BOMB', 100, 201, '#9a86b8', 1, true);
    textC(ctx, '1 CREDIT = 1 HEARTBREAK', 100, 213, '#c22f78', 1, true);
  }

  function drawEnding() {
    R4(ctx, 'rgba(10,4,20,' + Math.min(0.8, endT / 60) + ')', 0, 0, PW, PH);
    textC(ctx, "THAT'S A WRAP!", 100, 22, '#ff7ad0', 2, true);
    const bob = Math.round(Math.sin(tick * 0.08) * 3);
    ctx.drawImage(PLS[1][(tick >> 3) & 1], 76, 50 + bob, 48, 60);
    ctx.drawImage(S_HEART, 60, 60 - bob, 14, 12); ctx.drawImage(S_HEART, 128, 70 + bob, 14, 12);
    textC(ctx, 'BRAXTON GOT BLOCKED.', 100, 120, '#ffffff', 1, true);
    textC(ctx, 'THE MONEYBAGS WENT TO CHARITY.', 100, 132, '#ffffff', 1, true);
    textC(ctx, 'GLITTER BOULEVARD IS SAFE...', 100, 144, '#ffffff', 1, true);
    textC(ctx, 'UNTIL HE FINDS A NEW NUMBER.', 100, 156, '#ffffff', 1, true);
    textC(ctx, 'SCORE', 100, 174, '#9a86b8', 1, true);
    num(ctx, score, 8, 81, 185, '#ffd83a');
    if (endT > 80 && (tick >> 4) & 1) textC(ctx, (touchUI ? 'TAP' : 'PRESS Z') + ' FOR LOOP ' + (loop + 2), 100, 201, '#7ee8f2', 1, true);
    if (endT > 80) textC(ctx, touchUI ? 'BOMB BUTTON: SAVE SCORE + QUIT' : 'X: SAVE SCORE AND QUIT', 100, 212, '#9a86b8', 1, true);
  }

  function powLine(y, k, t, max) {
    const p = POW[k];
    text(ctx, p.hud, HX, y, p.col);
    if (t < 0) text(ctx, 'ON', HX + 86, y, p.col);
    else { num(ctx, Math.ceil(t / 60), 2, HX + 86, y, '#ffffff'); R4(ctx, p.col, HX, y + 10, Math.ceil((96 * t) / max), 1); }
  }
  function drawHud() {
    ctx.drawImage(frameCv, 0, 0);
    num(ctx, hi, 9, HX + 51, 32, '#ffd83a');
    num(ctx, score, 9, HX + 51, 54, '#ffffff');
    for (let i = 0; i < Math.min(lives, 7); i++) ctx.drawImage(S_LIFE, HX + 34 + i * 9, 69);
    for (let i = 0; i < Math.min(bombs, 7); i++) ctx.drawImage(S_STAR, HX + 34 + i * 9, 81);
    num(ctx, Math.min(graze, 99999), 5, HX + 71, 92, '#7ee8f2');
    num(ctx, loop + 1, 2, HX + 86, 104, '#ffffff');
    let y = 131;
    if (pl.tS > 0) { powLine(y, P_SPREAD, pl.tS, 840); y += 11; }
    if (pl.tH > 0) { powLine(y, P_HOMING, pl.tH, 840); y += 11; }
    if (pl.tD > 0) { powLine(y, P_DOUBLE, pl.tD, 1200); y += 11; }
    if (pl.tL > 0) { powLine(y, P_LASER, pl.tL, 540); y += 11; }
    if (pl.shield) { powLine(y, P_SHIELD, -1, 1); y += 11; }
    if (y === 131) text(ctx, 'GRAB A LOGO!', HX, y, '#5a4a70');
    if (touchUI) {
      R4(ctx, '#ff5fa8', BTN_BOMB[0], BTN_BOMB[1], BTN_BOMB[2], BTN_BOMB[3]); R4(ctx, '#3a1030', BTN_BOMB[0] + 1, BTN_BOMB[1] + 1, BTN_BOMB[2] - 2, BTN_BOMB[3] - 2);
      textC(ctx, 'BOMB', BTN_BOMB[0] + 23, BTN_BOMB[1] + 8, '#ffd83a', 2);
      R4(ctx, '#6c7088', BTN_EXIT[0], BTN_EXIT[1], BTN_EXIT[2], BTN_EXIT[3]); R4(ctx, '#1a1426', BTN_EXIT[0] + 1, BTN_EXIT[1] + 1, BTN_EXIT[2] - 2, BTN_EXIT[3] - 2);
      textC(ctx, 'EXIT', BTN_EXIT[0] + 23, BTN_EXIT[1] + 8, '#b8bcc8', 2);
    } else {
      text(ctx, 'Z/SPACE SHOOT', HX, 191, '#9a86b8');
      text(ctx, 'X BOMB  SHIFT SLOW', HX, 201, '#9a86b8');
      text(ctx, autoFire ? 'C AUTO:ON  P PAUSE' : 'C AUTO:OFF P PAUSE', HX, 211, '#9a86b8');
      text(ctx, muted ? 'M SOUND:OFF ESC OUT' : 'M SOUND:ON  ESC OUT', HX, 221, muted ? '#ff3b4f' : '#9a86b8');
    }
  }

  function render() {
    const sx = shake > 0 && !paused ? ((Math.random() * shake) | 0) - (shake >> 1) : 0;
    const sy = shake > 0 && !paused ? ((Math.random() * shake) | 0) - (shake >> 1) : 0;
    ctx.setTransform(1, 0, 0, 1, PX + sx, PY + sy);
    drawField();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawHud();
  }

  // ───────────────────────── main loop (fixed 60 Hz step, any refresh rate)
  let raf = 0, last = 0, acc = 0, fps = 60, stepMs = 0, drawMs = 0, fAcc = 0, fN = 0;
  function frame(now) {
    if (!alive) return;
    raf = win.requestAnimationFrame(frame);
    if (!last) last = now;
    let dt = now - last; last = now;
    if (dt > 100) dt = 100; if (dt < 0) dt = 0;
    fAcc += dt; fN++;
    if (fAcc >= 500) { fps = (fN * 1000) / fAcc; fAcc = 0; fN = 0; }
    acc += dt;
    const t0 = performance.now();
    let n = 0;
    while (acc >= STEP && n < 5) { step(); acc -= STEP; n++; }
    if (n === 5) acc = 0;
    const t1 = performance.now();
    render();
    const t2 = performance.now();
    if (n) stepMs += ((t1 - t0) / n - stepMs) * 0.05;
    drawMs += (t2 - t1 - drawMs) * 0.05;
    music();
  }
  raf = win.requestAnimationFrame(frame);

  // tiny debug handle (testing only; harmless in production)
  const dbg = {
    get s() {
      return { state, paused, score, hi, lives, bombs, graze, loop, nb, ne, ni, stT, fps, stepMs, drawMs, tick,
        boss: boss ? { type: boss.type, ph: boss.ph, hp: boss.hp, c: boss.c } : null,
        pl: { x: pl.x, y: pl.y, alive: pl.alive, shield: pl.shield, tS: pl.tS, tH: pl.tH, tD: pl.tD, tL: pl.tL } };
    },
    god(v) { god = !!v; },
    skip(t) { if (state !== 'play') { resetRun(); state = 'play'; } nb = ne = 0; boss = null; hold = false; stT = t; evI = 0; while (evI < events.length && events[evI].t < t) evI++; },
    phase(i) { if (boss && boss.type === BOSS) { nb = 0; boss.c = 1; startPhase(boss, i); } },
    give(k) { collect(k); },
    drop(k, x, y) { item(x, y, k, 0); },
    hurtBoss(d) { if (boss) { boss.inv = 0; damage(boss, d); } },
    over(n) { if (state === 'title') { resetRun(); } score = n; if (score > hi) hi = score; gameOver(); },
    get hs() { return { state, attract, name: nameStr(), cur: nmCur, rows: hs.rows.map((r) => r.name + ' ' + r.score), shared: hs.shared, rank: hs.rank, loaded: hs.loaded }; },
    kill() { god = false; pl.inv = 0; pl.shield = false; lives = 1; hitPlayer(); },
    stress(n) { stressN = n; },
    set(k, v) { if (k === 'lives') lives = v; else if (k === 'bombs') bombs = v; else if (k === 'loop') { loop = v; resetStage(); } else if (k === 'auto') autoFire = v; else if (k === 'touch') touchUI = v; },
    steps(n) { for (let i = 0; i < n; i++) step(); },
    sprites: { PLS, ES, BS, S_BOSS, S_BAG, ICON, LABEL, PALMS, BILLS, ground },
  };
  try { win.__shmup = dbg; } catch (e) { /* ignore */ }

  return {
    destroy() {
      alive = false;
      win.cancelAnimationFrame(raf);
      win.removeEventListener('keydown', onKD, true);
      win.removeEventListener('keyup', onKU, true);
      win.removeEventListener('blur', onBlur);
      cv.removeEventListener('pointerdown', onPD);
      cv.removeEventListener('pointermove', onPM);
      cv.removeEventListener('pointerup', onPU);
      cv.removeEventListener('pointercancel', onPU);
      cv.removeEventListener('contextmenu', noCtx);
      saveHi();
      if (ac) { try { ac.close(); } catch (e) { /* already closed */ } ac = null; }
      try { if (win.__shmup === dbg) delete win.__shmup; } catch (e) { /* ignore */ }
      while (host.firstChild) host.removeChild(host.firstChild);
    },
  };
}
