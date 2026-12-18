// LUCKY SLAY 21 - a deliberately awful gas-station blackjack machine.
// Self-contained: one 320x240 canvas, own bitmap font, WebAudio bleeps. Fake money only.

import { top, submit, clean } from './scores.js';

export const title = 'BLACKJACK';

const W = 320, H = 240;
const STORE = 'sdweb:slaybj';
const NAMEKEY = 'sdweb:slayname';
const GAME = 'blackjack';
const START_BANK = 5000;                       // cents
export const FRACS = [1 / 8, 1 / 4, 1 / 3, 1 / 2, 1];
const FRAC_LABEL = ['1/8', '1/4', '1/3', '1/2'];

/* ------------------------------------------------------------------ pure rules */

export function handTotal(cards) {
  let t = 0, aces = 0;
  for (const c of cards) {
    if (c.r === 1) { aces++; t += 11; } else t += c.r > 10 ? 10 : c.r;
  }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { total: t, soft: aces > 0 };
}
export function isBlackjack(cards) { return cards.length === 2 && handTotal(cards).total === 21; }
export function dealerHits(cards) { return handTotal(cards).total < 17; }   // stands on all 17s
export function betFor(bank, i) {
  if (bank <= 0) return 0;
  return Math.min(bank, Math.max(1, Math.round(bank * FRACS[i])));
}
// net = change to bankroll relative to before the bet was placed (cents)
export function settle(player, dealer, bet) {
  const p = handTotal(player).total, d = handTotal(dealer).total;
  const pb = isBlackjack(player), db = isBlackjack(dealer);
  if (p > 21) return { outcome: 'bust', net: -bet };
  if (pb && db) return { outcome: 'push', net: 0 };
  if (pb) return { outcome: 'blackjack', net: Math.round(bet * 1.5) };
  if (db) return { outcome: 'lose', net: -bet };
  if (d > 21 || p > d) return { outcome: 'win', net: bet };
  if (p < d) return { outcome: 'lose', net: -bet };
  return { outcome: 'push', net: 0 };
}
export function makeShoe(decks = 6, rnd = Math.random) {
  const shoe = [];
  for (let k = 0; k < decks; k++) for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) shoe.push({ r, s });
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = shoe[i]; shoe[i] = shoe[j]; shoe[j] = tmp;
  }
  return shoe;
}
// --- upgrades ---
export const UPGRADES = ['dealer', 'low', 'high'];
export const MAX_TOKENS = 3;
export const isLow = c => c.r <= 7;            // A,2..7
export const isHigh = c => c.r >= 7;           // 7..K
// take the first card (from the top of the shoe = end of the array) that matches; null if none
export function drawMatching(shoe, pred) {
  for (let i = shoe.length - 1; i >= 0; i--) if (pred(shoe[i])) return shoe.splice(i, 1)[0];
  return null;
}
// the player's next card: an armed LOW/HIGH token pulls the first matching card out of the shoe
export function drawFor(shoe, armed) {
  return (armed === 'low' && drawMatching(shoe, isLow)) || (armed === 'high' && drawMatching(shoe, isHigh)) || shoe.pop();
}
// DEALER DRAWS: the dealer takes the top card now. bust = dealer's real total (hole card included) is over 21
export function forceDealer(dealer, shoe) {
  const card = shoe.pop();
  dealer.push(card);
  return { card, bust: handTotal(dealer).total > 21 };
}
// a random token into the bag (max 3). full = nothing was added
export function grantToken(inv, rnd = Math.random) {
  if (inv.length >= MAX_TOKENS) return { got: null, full: true };
  const got = UPGRADES[Math.floor(rnd() * UPGRADES.length) % UPGRADES.length];
  inv.push(got);
  return { got, full: false };
}
export function fmt(c) { return '$' + Math.floor(c / 100) + '.' + String(c % 100).padStart(2, '0'); }

/* ------------------------------------------------------------------ bitmap font (5x7) */

const FONT = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  A: [0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11], B: [0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E],
  C: [0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E], D: [0x1E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1E],
  E: [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F], F: [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10],
  G: [0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F], H: [0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
  I: [0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E], J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0C],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11], L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F],
  M: [0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11], N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E], P: [0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10],
  Q: [0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D], R: [0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11],
  S: [0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E], T: [0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E], V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1B, 0x11], X: [0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04], Z: [0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F],
  0: [0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E], 1: [0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E],
  2: [0x0E, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1F], 3: [0x1F, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0E],
  4: [0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02], 5: [0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E],
  6: [0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E], 7: [0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  8: [0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E], 9: [0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C],
  '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04], '$': [0x04, 0x0F, 0x14, 0x0E, 0x05, 0x1E, 0x04],
  '.': [0, 0, 0, 0, 0, 0x0C, 0x0C], ',': [0, 0, 0, 0, 0x0C, 0x04, 0x08],
  '-': [0, 0, 0, 0x1F, 0, 0, 0], '/': [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  ':': [0, 0x0C, 0x0C, 0, 0x0C, 0x0C, 0], "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  '?': [0x0E, 0x11, 0x01, 0x02, 0x04, 0x00, 0x04], '+': [0, 0x04, 0x04, 0x1F, 0x04, 0x04, 0],
  '%': [0x18, 0x19, 0x02, 0x04, 0x08, 0x13, 0x03], '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08], '*': [0, 0x04, 0x15, 0x0E, 0x15, 0x04, 0],
  '=': [0, 0, 0x1F, 0, 0x1F, 0, 0], '<': [0x02, 0x04, 0x08, 0x10, 0x08, 0x04, 0x02],
  '>': [0x08, 0x04, 0x02, 0x01, 0x02, 0x04, 0x08],
  /* ^ = up arrow, ~ = down arrow */ '^': [0x04, 0x0E, 0x15, 0x04, 0x04, 0x04, 0x04], '~': [0x04, 0x04, 0x04, 0x04, 0x15, 0x0E, 0x04],
  '#': [0x0A, 0x0A, 0x1F, 0x0A, 0x1F, 0x0A, 0x0A],
};
// 7x7 suits: heart, diamond, club, spade
const SUITS = [
  [0x36, 0x7F, 0x7F, 0x7F, 0x3E, 0x1C, 0x08],
  [0x08, 0x1C, 0x3E, 0x7F, 0x3E, 0x1C, 0x08],
  [0x1C, 0x1C, 0x7F, 0x7F, 0x6B, 0x08, 0x1C],
  [0x08, 0x1C, 0x3E, 0x7F, 0x7F, 0x6B, 0x1C],
];
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const TICK = 'PLAY NOW!! WIN BIG!! 21!! *** HOT HOT HOT *** LOOSEST CARDS IN TOWN *** ' +
  'SLAYYYTER SAYS HIT ME *** JACKPOT $$$ *** MUST BE THIS LUCKY TO PLAY *** ' +
  'DOUBLE OR NOTHING = DOUBLE THE FUN!! *** ';

/* ------------------------------------------------------------------ module state */

let host = null, opts = {}, cv = null, g = null, bg = null, raf = 0, lastFrame = 0, now = 0;
let queue = [];
let ac = null, master = null, muted = false;
let spr = {};            // logo coin sprites by size
let stamp = null;
let lights = [];
let running = false;

let state, bank, bet, best, hands, shoe, player, dealer, hole, outcome, lastNet, lastBet;
let inv, armed, offer, runBest, runHands, idleAt, wasAttract;
let nm, ns, board, boardAt, myRow, myRank, scoresAt, asyncId = 0, timers = [];
let sel, pressI, pressT, resultAt, brokeAt, toastMsg, toastEnd, shakeEnd, flashAt, flashKind, coins, creditBlink;

/* ------------------------------------------------------------------ drawing helpers */

function R(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function text(s, x, y, col, sx = 1, sy = 1) {
  s = String(s).toUpperCase();
  g.fillStyle = col;
  for (let i = 0; i < s.length; i++, x += 6 * sx) {
    if (x > W || x + 6 * sx < 0) continue;
    const gl = FONT[s[i]] || FONT['?'];
    for (let r = 0; r < 7; r++) {
      const row = gl[r];
      if (!row) continue;
      for (let c = 0; c < 5; c++) if (row & (16 >> c)) g.fillRect(x + c * sx, y + r * sy, sx, sy);
    }
  }
}
function tw(s, sx = 1) { return String(s).length * 6 * sx - sx; }
function textS(s, x, y, col, sh, sx = 1, sy = 1) { text(s, x + sx, y + sx, sh, sx, sy); text(s, x, y, col, sx, sy); }
function textC(s, cx, y, col, sx = 1, sy = 1, sh) {
  const x = Math.round(cx - tw(s, sx) / 2);
  if (sh) textS(s, x, y, col, sh, sx, sy); else text(s, x, y, col, sx, sy);
}
function suit(i, x, y, col, k = 1) {
  g.fillStyle = col;
  const gl = SUITS[i];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (gl[r] & (64 >> c)) g.fillRect(x + c * k, y + r * k, k, k);
}
function fit(c, max) {
  let s = fmt(c);
  if (s.length > max) s = '$' + Math.floor(c / 100);
  if (s.length > max) s = '$' + Math.floor(c / 1e8) + 'M';
  return s;
}
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function withCtx(c, fn) { const old = g; g = c.getContext('2d'); g.imageSmoothingEnabled = false; fn(g); g = old; }

/* ------------------------------------------------------------------ static art */

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function buildBg() {
  bg = mk(W, H);
  const c = bg.getContext('2d');
  const im = c.createImageData(W, H), d = im.data;
  const dith = (x0, y0, w, h, a, b, horiz) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const t = horiz ? (x - x0) / w : (y - y0) / h;
      const col = t * 16 > BAYER[(y & 3) * 4 + (x & 3)] + 0.5 ? b : a;
      const i = (y * W + x) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  };
  dith(0, 0, W, H, [70, 6, 24], [70, 6, 24]);                      // marquee ring
  dith(7, 7, 306, 226, [58, 0, 120], [0, 20, 110]);                 // cabinet purple -> navy
  dith(8, 8, 304, 32, [255, 0, 170], [255, 150, 0], true);          // header: magenta -> orange
  dith(8, 40, 304, 13, [0, 0, 0], [0, 0, 0]);                       // ticker strip
  dith(8, 54, 223, 121, [212, 175, 0], [150, 100, 0]);              // gold table rim
  dith(10, 56, 219, 117, [0, 170, 60], [0, 96, 120]);               // felt: green -> teal
  dith(233, 54, 79, 121, [0, 220, 255], [40, 40, 220]);             // side panel: cyan -> blue
  dith(8, 176, 304, 46, [150, 0, 150], [60, 0, 20]);                // button tray
  c.putImageData(im, 0, 0);
  c.fillStyle = '#ff2030'; c.fillRect(8, 40, 304, 1); c.fillRect(8, 52, 304, 1);
}
function buildLights() {
  lights = [];
  for (let i = 0; i < 32; i++) lights.push([5 + i * 10, 3]);
  for (let i = 0; i < 22; i++) lights.push([316, 13 + i * 10.2]);
  for (let i = 0; i < 32; i++) lights.push([315 - i * 10, 236]);
  for (let i = 0; i < 22; i++) lights.push([3, 227 - i * 10.2]);
}
// coin sprite: yellow disc with her logo (or a drawn $) on it
function buildSprite(size, img) {
  const c = mk(size, size), x = c.getContext('2d'), r = size / 2;
  x.imageSmoothingEnabled = false;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const dd = Math.hypot(px + 0.5 - r, py + 0.5 - r);
    if (dd <= r) { x.fillStyle = dd > r - 1.2 ? '#b07800' : (px + py < size * 0.8 ? '#fff27a' : '#ffd21a'); x.fillRect(px, py, 1, 1); }
  }
  let ok = false;
  if (img) {
    const n = size - 2;
    try {                                   // downscale then hard-threshold alpha: crunchy, no blur
      const t = mk(n, n), tx = t.getContext('2d');
      tx.imageSmoothingQuality = 'high';
      tx.drawImage(img, 0, 0, n, n);
      const im = tx.getImageData(0, 0, n, n), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 96) { d[i] = 226; d[i + 1] = 0; d[i + 2] = 28; d[i + 3] = 255; } else d[i + 3] = 0;
      }
      tx.putImageData(im, 0, 0);
      x.drawImage(t, 1, 1);
      ok = true;
    } catch (e) {
      try { x.drawImage(img, 1, 1, n, n); ok = true; } catch (e2) { /* fall through */ }
    }
  }
  if (!ok) withCtx(c, () => {
    const k = size >= 20 ? 2 : 1;
    text('$', Math.round(r - 2.5 * k), Math.round(r - 3.5 * k), '#e2001c', k, k);
  });
  return c;
}
function buildSprites(img) { spr = { 20: buildSprite(20, img), 16: buildSprite(16, img), 12: buildSprite(12, img) }; }
function buildStamp() {
  stamp = mk(136, 48);
  withCtx(stamp, () => {
    R(0, 0, 136, 48, '#d00018'); R(3, 3, 130, 42, '#ffee00'); R(5, 5, 126, 38, '#d00018'); R(6, 6, 124, 36, '#ffee00');
    textS('BUST!', 10, 7, '#e0001c', '#5a0010', 4, 5);
  });
}

/* ------------------------------------------------------------------ audio */

function audioInit() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.045;
    master.connect(ac.destination);
  } catch (e) { ac = null; }
}
function tone(f, dur, delay = 0, type = 'square') {
  if (!ac || muted) return;
  try {
    const o = ac.createOscillator(), gn = ac.createGain(), t = ac.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, t);
    gn.gain.setValueAtTime(1, t); gn.gain.setValueAtTime(0, t + dur);
    o.connect(gn); gn.connect(master); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* ignore */ }
}
const sfx = {
  deal() { tone(880, 0.03); tone(1320, 0.02, 0.03); },
  btn() { tone(440, 0.03); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.08, i * 0.085)); },
  bj() { [523, 659, 784, 1047, 1319, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.07, i * 0.075)); },
  lose() { [196, 147, 110].forEach((f, i) => tone(f, 0.16, i * 0.16, 'sawtooth')); },
  bust() { tone(82, 0.45, 0, 'sawtooth'); tone(87, 0.45); },
  push() { tone(330, 0.1); tone(330, 0.1, 0.14); },
  coin() { tone(988, 0.07); tone(1319, 0.22, 0.07); },
};

/* ------------------------------------------------------------------ game flow */

function after(ms, fn) { queue.push({ t: performance.now() + ms, fn }); }
function toast(msg, ms = 2400) { toastMsg = msg; toastEnd = performance.now() + ms; }
function saveBest() { try { localStorage.setItem(STORE, String(best)); } catch (e) { /* private mode */ } }

const UP_NAME = { dealer: 'DEALER DRAWS', low: 'LOW CARD', high: 'HIGH CARD' };
const UP_SHORT = { dealer: 'DLR DRAW', low: 'LOW <=7', high: 'HIGH >=7' };
const UP_COL = { dealer: '#c00018', low: '#1840e0', high: '#c06000' };
function rollOffer() { offer = Math.random() < 0.5; }   // 12-18: 50/50 (was 1 in 4), Eric wanted to see the offer more
function useToken(i) {
  if (state !== 'play' || !inv[i]) return;
  const tp = inv[i];
  if (tp !== 'dealer' && armed) { toast('ONE AT A TIME, HOTSHOT!', 1500); return; }
  inv.splice(i, 1);
  sfx.coin();
  if (tp === 'dealer') {
    if (!shoe.length) shoe = makeShoe();
    const r = forceDealer(dealer, shoe);
    r.card.t = performance.now();
    if (r.bust) { state = 'deal'; hole = false; offer = false; toast('DEALER BUSTS!! HA HA!!', 1500); after(700, finish); }
    else toast('DEALER FORCED TO DRAW!', 1600);
  } else { armed = tp; toast('NEXT HIT: 7 OR ' + (tp === 'low' ? 'LOWER' : 'HIGHER') + '!', 1800); }
}
function give(hand, card) {
  if (!shoe.length) shoe = makeShoe();
  const c = card || shoe.pop();
  c.t = performance.now();
  hand.push(c);
  sfx.deal();
}
function placeBet(i) {
  if (state !== 'bet' || bank <= 0) return;
  lastBet = i;
  bet = betFor(bank, i);
  bank -= bet;
  player = []; dealer = []; hole = true; outcome = null; coins = [];
  state = 'deal';
  if (shoe.length < 60) { shoe = makeShoe(); toast('SHUFFLING 6 DECKS...', 1400); }
  [player, dealer, player, dealer].forEach((h, k) => after(160 + k * 230, () => give(h)));
  after(160 + 4 * 230, () => {
    if (isBlackjack(player) || isBlackjack(dealer)) { hole = false; after(250, finish); }
    else { state = 'play'; sel = 0; rollOffer(); }
  });
}
function hit() {
  if (state !== 'play') return;
  const bait = offer;
  offer = false;
  if (!shoe.length) shoe = makeShoe();
  give(player, drawFor(shoe, armed));
  armed = null;
  if (bait) {                                       // the token is yours even if this card busts you
    const r = grantToken(inv);
    toast(r.full ? 'UPGRADE BAG FULL!! NO PRIZE' : 'GOT UPGRADE: ' + UP_NAME[r.got] + '! KEY ' + (6 + inv.length), 2200);
    if (!r.full) sfx.coin();
  }
  const t = handTotal(player).total;
  if (t > 21) { state = 'deal'; hole = false; after(380, finish); }
  else if (t === 21) stand();
  else rollOffer();
}
function stand() {
  if (state !== 'play') return;
  offer = false;
  state = 'dealer';
  hole = false;
  sfx.btn();
  dealerStep();
}
function dealerStep() {
  after(520, () => {
    if (dealerHits(dealer)) { give(dealer); dealerStep(); } else finish();
  });
}
function finish() {
  const r = settle(player, dealer, bet);
  outcome = r.outcome; lastNet = r.net;
  bank += bet + r.net;
  hands++; runHands++;
  if (bank > runBest) runBest = bank;
  if (bank > best) { best = bank; saveBest(); }
  state = 'result'; sel = 0;
  resultAt = flashAt = creditBlink = performance.now();
  flashKind = outcome;
  if (outcome === 'win' || outcome === 'blackjack') {
    const n = outcome === 'blackjack' ? 46 : 26;
    for (let i = 0; i < n; i++) coins.push({ x: 10 + Math.random() * 290, y: -12 - Math.random() * 150, vx: (Math.random() - 0.5) * 30, vy: 40 + Math.random() * 60 });
    outcome === 'blackjack' ? sfx.bj() : sfx.win();
  } else if (outcome === 'bust') { shakeEnd = resultAt + 350; sfx.bust(); }
  else if (outcome === 'lose') { shakeEnd = resultAt + 200; sfx.lose(); }
  else sfx.push();
}
function next() {
  if (state !== 'result' || performance.now() - resultAt < 450) return false;
  coins = [];
  if (bank <= 0) { state = 'broke'; brokeAt = performance.now(); sel = 0; sfx.lose(); return false; }
  state = 'bet'; sel = lastBet;
  return true;
}
function loadBoard() {
  const id = asyncId;
  boardAt = performance.now();
  try { top(GAME, 10).then(b => { if (running && id === asyncId && b && b.rows && state !== 'scores' && state !== 'saving') board = b; }, () => {}); } catch (e) { /* ignore */ }
}
function toName() {
  if (state !== 'broke' || performance.now() - brokeAt < 600) return;
  let last = '';
  try { last = clean(localStorage.getItem(NAMEKEY)); } catch (e) { /* ignore */ }
  nm = (last || 'AAA').padEnd(6, ' ').split('');
  ns = 0;
  state = 'name'; sel = 5;
}
const LETTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function nameKey(k) {
  if (state !== 'name') return;
  if (k.length === 1 && k >= 'a' && k <= 'z') { nm[ns] = k.toUpperCase(); if (ns < 5) ns++; }
  else if (k === ' ') { nm[ns] = ' '; if (ns < 5) ns++; }
  else if (k === 'Backspace') { if (nm[ns] !== ' ') nm[ns] = ' '; else if (ns > 0) { ns--; nm[ns] = ' '; } }
  else if (k === 'Delete') nm[ns] = ' ';
  else if (k === 'ArrowLeft') ns = Math.max(0, ns - 1);
  else if (k === 'ArrowRight') ns = Math.min(5, ns + 1);
  else if (k === 'ArrowUp' || k === 'ArrowDown') nm[ns] = LETTERS[(LETTERS.indexOf(nm[ns]) + (k === 'ArrowUp' ? 1 : 26)) % 27];
  else if (k === 'Enter') { confirmName(); return; }
  sfx.btn();
}
function confirmName() {
  if (state !== 'name') return;
  const name = clean(nm.join('')) || 'AAA';
  try { localStorage.setItem(NAMEKEY, name); } catch (e) { /* ignore */ }
  myRow = { name, score: runBest };
  state = 'saving';
  const id = ++asyncId;
  let done = false, tm = 0;
  const fin = res => {
    if (done) return;
    done = true; clearTimeout(tm);
    if (!running || id !== asyncId) return;
    if (res && Array.isArray(res.rows)) board = res;
    else {                                          // network trouble: show what we know plus this score
      const rows = [...((board && board.rows) || []), myRow].sort((a, b) => b.score - a.score).slice(0, 10);
      board = { rows, shared: false, rank: rows.indexOf(myRow) + 1 };
    }
    myRank = board.rank || 0;
    state = 'scores'; scoresAt = performance.now(); sel = 0;
    sfx.coin();
  };
  tm = setTimeout(() => fin(null), 6000); timers.push(tm);
  try { submit(GAME, name, runBest, 10).then(fin, () => fin(null)); } catch (e) { fin(null); }
}
function isAttract(t) {
  if (state !== 'bet' || runHands !== 0) return false;
  const idle = t - idleAt - 12000;
  return idle > 0 && ((idle / 8000 | 0) & 1) === 0;
}
function findCoin() {
  if (state !== 'scores' || performance.now() - scoresAt < 500) return;
  bank = START_BANK; runBest = START_BANK; runHands = 0;
  inv = []; armed = null; offer = false; myRow = null; myRank = 0;
  idleAt = performance.now();
  player = []; dealer = []; outcome = null; bet = 0;
  state = 'bet'; sel = lastBet;
  creditBlink = performance.now();
  toast('YOU FOUND $50 UNDER THE MACHINE!');
  sfx.coin();
}

/* ------------------------------------------------------------------ buttons */

const BTN_COL = [['#e01030', '#ff8090', '#70000c'], ['#1840e0', '#80a0ff', '#061470'], ['#10a020', '#80f080', '#045010'], ['#a010c0', '#e080ff', '#48045c']];
function buttons() {
  if (state === 'bet') {
    const bs = [];
    for (let i = 0; i < 4; i++) bs.push({ x: 10 + i * 49, y: 180 + [0, 1, 0, -1][i], w: 46, h: 38, col: BTN_COL[i], kind: 'frac', i, act: () => placeBet(i) });
    bs.push({ x: 206, y: 181, w: 104, h: 38, col: (now / 250 | 0) & 1 ? ['#ff9000', '#ffe080', '#803000'] : ['#ffd000', '#ffffa0', '#806000'], kind: 'don', i: 4, act: () => placeBet(4) });
    return bs;
  }
  if (state === 'play') return [
    { x: 10, y: 180, w: 146, h: 38, col: offer && (now / 200 | 0) & 1 ? ['#d0a000', '#fff080', '#705000'] : BTN_COL[2], kind: 'big', label: 'HIT', offer, hot: offer || !!armed,
      hint: offer ? '+FREE UPGRADE IF U HIT+' : armed ? 'NEXT: 7 OR ' + (armed === 'low' ? 'LOWER' : 'HIGHER') : '(H) ONE MORE CARD', act: hit },
    { x: 162, y: 181, w: 148, h: 38, col: BTN_COL[0], kind: 'big', label: 'STAND', hint: "(S) I'M GOOD", act: stand },
  ];
  if (state === 'result') return [{ x: 38, y: 181, w: 244, h: 36, col: BTN_COL[1], kind: 'wide', label: bank > 0 ? 'DEAL AGAIN!!' : 'UH OH...', act: next }];
  if (state === 'broke') return [{ x: 38, y: 181, w: 244, h: 36, col: BTN_COL[3], kind: 'wide', label: 'ENTER YOUR NAME', act: toName }];
  if (state === 'name') {
    const bs = ['<', '^', '~', '>', 'DEL'].map((label, i) => ({ x: 10 + i * 43, y: 181, w: 40, h: 36, col: BTN_COL[i === 4 ? 0 : 1], kind: 'key', label, act: () => nameKey(['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'Backspace'][i]) }));
    bs.push({ x: 225, y: 181, w: 85, h: 36, col: BTN_COL[2], kind: 'key', label: 'OK', act: confirmName });
    return bs;
  }
  if (state === 'scores') return [{ x: 38, y: 181, w: 244, h: 36, col: BTN_COL[3], kind: 'wide', label: 'LOOK UNDER MACHINE', small: true, act: findCoin }];
  return [];
}
function press(i) {
  const bs = buttons();
  if (!bs[i]) return;
  sel = i; pressI = i; pressT = performance.now();
  sfx.btn();
  bs[i].act();
}
function drawButtons(t) {
  const bs = buttons();
  if (!bs.length) {
    R(37, 184, 246, 30, '#000'); R(38, 185, 244, 28, '#555');
    textC(state === 'saving' ? 'SAVING...' : state === 'dealer' ? "DEALER'S TURN..." : 'NO MORE BETS...', 160, 192, '#bbb', 1, 2);
    return;
  }
  bs.forEach((b, i) => {
    const pr = i === pressI && t - pressT < 130 ? 1 : 0, x = b.x + pr, y = b.y + pr;
    if (i === sel) { const c = (t / 160 | 0) & 1 ? '#fff' : '#ffee00'; R(x - 2, y - 2, b.w + 4, b.h + 4, c); }
    R(x - 1, y - 1, b.w + 2, b.h + 2, '#000');
    R(x, y, b.w, b.h, b.col[0]);
    R(x, y, b.w, 2, b.col[1]); R(x, y, 2, b.h, b.col[1]);
    R(x, y + b.h - 2, b.w, 2, b.col[2]); R(x + b.w - 2, y, 2, b.h, b.col[2]);
    const cx = x + b.w / 2;
    if (b.kind === 'frac') {
      textC(FRAC_LABEL[b.i], cx + 1, y + 5, '#fff', 2, 2, '#000');
      R(x + 3, y + 24, b.w - 6, 11, '#000');
      textC(fit(betFor(bank, b.i), 6), cx, y + 26, '#ffee00');
    } else if (b.kind === 'don') {
      textS('DOUBLE OR', x + 5, y + 3, '#d00018', '#fff', 1, 2);
      textS('NOTHING!!', x + 5, y + 19, '#000', '#fff', 1, 2);
      g.drawImage(spr[12], x + 76, y + 4 + ((t / 200 | 0) & 1));
      R(x + 62, y + 20, 38, 11, '#000');
      textC(fit(bank, 6), x + 81, y + 22, '#ffee00');
    } else if (b.kind === 'big') {
      textC(b.label, b.offer ? x + 42 : cx, y + 4, '#fff', 3, 3, '#000');
      if (b.offer) {                                // the bait: a flashing burst on the button
        const a = (t / 140 | 0) & 1, bx = x + 82, by = y + 3, c1 = a ? '#ff2030' : '#ffee00', c2 = a ? '#ffee00' : '#ff2030';
        R(bx - 3, by + 4, 64, 12, c1); R(bx + 4, by - 2, 50, 24, c1); R(bx, by + 1, 58, 18, c2);
        textC('+UPGRADE!', bx + 29, by + 3, a ? '#d00018' : '#fff', 1, 2);
      }
      textC(b.hint, cx, y + 28, b.hot && (t / 150 | 0) & 1 ? '#fff' : '#ffee00');
    } else if (b.kind === 'key') {
      textC(b.label, cx, y + 11, '#fff', 2, 2, '#000');
    } else {
      if (b.small) textC(b.label, cx, y + 10, '#fff', 1, 2, '#000');
      else textC(b.label, cx, y + 9, '#fff', 2, 2, '#000');
      textC('PRESS ANY BUTTON', cx, y + 26, (t / 300 | 0) & 1 ? '#ffee00' : '#00f6ff');
    }
  });
}

/* ------------------------------------------------------------------ scene */

const CW = 26, CH = 36;
function drawCard(c, x, y, down) {
  R(x, y, CW, CH, '#000'); R(x + 1, y + 1, CW - 2, CH - 2, '#fff');
  if (down) {
    R(x + 2, y + 2, CW - 4, CH - 4, '#e0188a');
    for (let yy = 0; yy < CH - 4; yy += 4) for (let xx = (yy & 4) ? 2 : 0; xx < CW - 4; xx += 4) R(x + 2 + xx, y + 2 + yy, 2, 2, '#2337d6');
    g.drawImage(spr[16], x + 5, y + 10);
    return;
  }
  const col = c.s < 2 ? '#e00018' : '#101010', rk = RANKS[c.r];
  text(rk, x + 3, y + 3, col);
  suit(c.s, x + 17, y + 3, col);
  if (c.r > 10) {                                   // "clip art" royalty: a letter in a box with a crown
    R(x + 4, y + 14, 18, 19, col); R(x + 5, y + 15, 16, 17, '#ffe24a');
    R(x + 7, y + 12, 2, 2, col); R(x + 12, y + 11, 2, 3, col); R(x + 17, y + 12, 2, 2, col);
    text(rk, x + 8, y + 17, col, 2, 2);
  } else suit(c.s, x + 6, y + 15, col, 2);
}
function drawHand(cards, y, t, hideSecond) {
  const n = cards.length;
  const step = n > 1 ? Math.min(22, Math.floor((176 - CW) / (n - 1))) : 0;
  cards.forEach((c, i) => {
    const k = Math.min(1, (t - c.t) / 140);
    const tx = 16 + i * step;
    drawCard(c, Math.round(199 + (tx - 199) * k), Math.round(60 + (y - 60) * k), hideSecond && i === 1);
  });
}
function tag(s, x, y, w, border) { R(x, y, w, 11, border); R(x + 1, y + 1, w - 2, 9, '#000'); text(s, x + 3, y + 2, '#fff'); }

function drawTable(t) {
  // shoe
  for (let i = 3; i >= 0; i--) drawCard(null, 199 + i, 60 - i, true);
  text('SHOE', 201, 99, '#bfffd0');

  tag('DEALER', 13, 58, 41, '#ffee00');
  if (dealer.length) {
    const d = handTotal(dealer).total;
    tag(hole ? '??' : String(d), 57, 57, hole || d > 9 ? 17 : 11, '#ff2030');
  }
  drawHand(dealer, 70, t, hole);

  tag('YOU', 12, 110, 23, '#00f6ff');
  if (player.length) {
    const p = handTotal(player);
    const s = p.soft && p.total < 21 ? (p.total - 10) + '/' + p.total : String(p.total);
    tag(s, 38, 111, tw(s) + 6, '#ff2030');
  }
  drawHand(player, 122, t, false);
  if (armed) {
    const s = 'ARMED: ' + (armed === 'low' ? '7 OR LOWER' : '7 OR HIGHER');
    tag(s, 84, 110, tw(s) + 6, (t / 160 | 0) & 1 ? '#ffee00' : UP_COL[armed]);
  }

  // bet chips
  if (bet && state !== 'bet' && state !== 'broke') {
    const n = [1, 2, 3, 4, 7][lastBet];
    for (let i = 0; i < n; i++) g.drawImage(spr[12], 206, 136 - i * 3);
    text('BET', 203, 150, '#fff');
  }

  // status line
  let msg, col = '#fff';
  if (t < toastEnd) { msg = toastMsg; col = (t / 150 | 0) & 1 ? '#ffee00' : '#fff'; }
  else if (state === 'bet') { msg = 'PLACE YOUR BET!! KEYS 1-5 OR TAP'; col = (t / 400 | 0) & 1 ? '#ffee00' : '#00f6ff'; }
  else if (state === 'deal') msg = 'DEALING...';
  else if (state === 'play') msg = inv.length ? 'HIT OR STAND?? 7 8 9 = UPGRADES' : 'HIT OR STAND??';
  else if (state === 'dealer') msg = "DEALER'S TURN...";
  else if (state === 'result') {
    msg = outcome === 'push' ? 'PUSH - YOUR BET IS RETURNED' : lastNet > 0 ? 'YOU WIN ' + fit(lastNet, 12) + '!!' : 'YOU LOSE ' + fit(-lastNet, 12);
    col = lastNet > 0 ? '#ffee00' : lastNet < 0 ? '#ff8090' : '#fff';
  }
  if (msg) { R(12, 161, 215, 11, '#000'); textC(msg, 120, 163, col); }

  // result banner / stamp
  if (state === 'result') {
    const age = t - resultAt;
    if (outcome === 'bust') {
      const k = age < 180 ? 3 - 2 * (age / 180) : 1;
      g.save(); g.translate(112, 134); g.rotate(-0.2); g.scale(k, k);
      g.drawImage(stamp, -68, -24); g.restore();
    } else {
      const B = { blackjack: ['BLACKJACK!!', '#ff00aa', '#ffd000'], win: ['WINNER!!', '#00a020', '#ff2030'], push: ['PUSH', '#555', '#777'], lose: ['YOU LOSE', '#700010', '#30003a'] }[outcome];
      const bl = (t / 180 | 0) & 1;
      R(17, 95, 206, 29, '#000'); R(18, 96, 204, 27, bl ? '#fff' : '#ffee00'); R(20, 98, 200, 23, bl ? B[1] : B[2]);
      textC(B[0], 120, 99, '#fff', 2, 2, '#000');
      const sub = handTotal(player).total + ' VS ' + handTotal(dealer).total + (outcome === 'blackjack' ? '  PAYS 3 TO 2' : outcome === 'push' ? '  NOBODY WINS' : outcome === 'lose' ? '  HOUSE WINS' : '  NICE ONE');
      textC(sub, 120, 114, '#fff', 1, 1, '#000');
    }
  }
}

function panelBox(x, y, h, label, val, border, vcol) {
  R(x, y, 73, h, border); R(x + 1, y + 1, 71, h - 2, '#000');
  text(label, x + 3, y + 2, '#fff');
  text(val, x + 3, y + 10, vcol, 1, 2);
}
function invRect(i) { return { x: 238, y: 140 + i * 11, w: 69, h: 10 }; }
function drawPanel(t) {
  const blink = t - creditBlink < 900 && (t / 90 | 0) & 1;
  panelBox(236, 56, 26, 'CREDIT', fit(bank, 11), '#ffee00', blink ? '#fff' : '#30ff50');
  panelBox(238, 83, 26, 'BET', state === 'bet' ? '-----' : fit(bet, 11), '#ff2030', '#ffee00');
  R(235, 110, 73, 19, '#ff00aa'); R(236, 111, 71, 17, '#000');
  text('HI ' + fit(best, 8), 238, 112, '#00f6ff'); text('HANDS ' + hands, 238, 120, '#fff');
  R(236, 130, 73, 43, '#30ff50'); R(237, 131, 71, 41, '#000');
  text('UPGRADES', 239, 132, (t / 300 | 0) & 1 && inv.length ? '#ffee00' : '#fff');
  for (let i = 0; i < MAX_TOKENS; i++) {
    const r = invRect(i), tp = inv[i], live = tp && state === 'play';
    R(r.x, r.y, r.w, r.h, tp ? (live ? UP_COL[tp] : '#444') : '#1c1c1c');
    if (live && (t / 250 | 0) % 3 === i) R(r.x, r.y, r.w, 1, '#fff');
    text((7 + i) + ':' + (tp ? UP_SHORT[tp] : '-----'), r.x + 2, r.y + 2, tp ? '#fff' : '#555');
  }
}
function drawBroke(t) {
  R(8, 54, 304, 121, '#000');
  for (let y = 54; y < 175; y += 2) R(8, y, 304, 1, '#2a0008');
  R(8, 54, 304, 2, '#ff2030'); R(8, 173, 304, 2, '#ff2030');
  textC('GAME OVER', 160, 62, (t / 220 | 0) & 1 ? '#ff2030' : '#ffee00', 4, 5, '#5a0010');
  if ((t / 400 | 0) & 1) textC('INSERT COIN', 160, 106, '#fff', 2, 2);
  textC('YOU ARE BROKE. CREDIT $0.00', 160, 127, '#ff8090');
  textC('CONTINUE? ' + (9 - ((t - brokeAt) / 1000 | 0) % 10), 160, 140, '#00f6ff', 1, 2);
  textC('HANDS ' + hands + '   HI SCORE ' + fit(best, 12), 160, 161, '#ffee00');
  g.drawImage(spr[20], 22, 104 + ((t / 300 | 0) & 1)); g.drawImage(spr[20], 278, 104 + (((t / 300 | 0) + 1) & 1));
}

function drawName(t) {
  R(8, 54, 304, 121, '#000');
  for (let y = 54; y < 175; y += 2) R(8, y, 304, 1, '#00103a');
  R(8, 54, 304, 2, '#00f6ff'); R(8, 173, 304, 2, '#00f6ff');
  textC('ENTER YOUR NAME', 160, 59, (t / 250 | 0) & 1 ? '#ffee00' : '#ff60d0', 2, 2, '#5a0010');
  textC('YOUR RUN PEAKED AT ' + fit(runBest, 12), 160, 78, '#fff');
  for (let i = 0; i < 6; i++) {
    const x = 79 + i * 28, on = i === ns && state === 'name';
    R(x, 92, 24, 30, on ? '#ffee00' : '#555'); R(x + 1, 93, 22, 28, on ? '#30003a' : '#000');
    if (nm[i] !== ' ') text(nm[i], x + 5, 96, '#fff', 3, 3);
    else R(x + 6, 116, 12, 2, '#555');
    if (on) { text('^', x + 9, 84, '#00f6ff'); text('~', x + 9, 124, '#00f6ff'); if ((t / 200 | 0) & 1) R(x + 3, 118, 18, 2, '#ff2030'); }
  }
  if (state === 'saving') textC('SAVING' + '...'.slice(0, 1 + (t / 300 | 0) % 3), 160, 142, '#ffee00', 2, 2);
  else {
    textC('TYPE A-Z   ARROWS MOVE + CHANGE   ENTER = OK', 160, 138, '#00f6ff');
    textC('6 LETTERS MAX. KEEP IT CLEAN.', 160, 152, '#ff8090');
  }
  textC('HANDS ' + hands, 160, 164, '#888');
}
function drawScores(t, attract) {
  R(8, 54, 304, 121, '#000');
  for (let y = 54; y < 175; y += 2) R(8, y, 304, 1, '#1a0030');
  R(8, 54, 304, 2, '#ff00aa'); R(8, 173, 304, 2, '#ff00aa');
  textC('HIGH SCORES', 160, 57, ['#ffee00', '#00f6ff', '#ff60d0'][(t / 250 | 0) % 3], 2, 2, '#5a0010');
  g.drawImage(spr[12], 70, 58); g.drawImage(spr[12], 238, 58);
  const rows = board ? board.rows : null;
  if (!rows) textC('LOADING...', 160, 105, '#fff', 1, 2);
  else if (!rows.length) textC('NO SCORES YET - BE THE FIRST!', 160, 105, '#fff', 1, 2);
  else rows.slice(0, 10).forEach((r, i) => {
    const x = i < 5 ? 16 : 166, y = 75 + (i % 5) * 16, mine = !attract && myRank === i + 1;
    if (mine) R(x - 4, y - 1, 146, 16, (t / 200 | 0) & 1 ? '#a00040' : '#5a0080');
    text(String(i + 1).padStart(2, ' ') + ' ' + r.name.padEnd(6, ' ') + ' ' + fit(r.score, 11), x, y, mine ? '#ffee00' : i === 0 ? '#ffd21a' : i < 3 ? '#00f6ff' : '#fff', 1, 2);
  });
  if (attract) { if ((t / 400 | 0) & 1) textC('PRESS ANY BUTTON TO PLAY', 160, 157, '#ffee00'); }
  else if (myRow) textC(myRank ? 'YOU ARE #' + myRank + ' WITH ' + fit(myRow.score, 12) + '!!' : fit(myRow.score, 12) + ' IS NOT IN THE TOP 10. SAD!', 160, 157, '#ffee00');
  if (board && !board.shared) textC('THIS MACHINE ONLY', 160, 165, '#999');
}

function draw(dt) {
  const t = now;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  R(0, 0, W, H, '#000');
  if (t < shakeEnd) g.translate((t / 40 | 0) & 1 ? 2 : -2, (t / 55 | 0) & 1 ? 1 : -1);
  g.drawImage(bg, 0, 0);

  // marquee lights
  const won = state === 'result' && lastNet > 0, ph = t / 110 | 0;
  const party = ['#ffee33', '#ff40c0', '#40ffff', '#60ff60'];
  lights.forEach((p, i) => {
    const on = won ? (i + ph) & 1 : (i + ph) % 4 === 0;
    R(p[0] - 2, Math.round(p[1]) - 2, 4, 4, on ? (won ? party[(i + ph) % 4] : '#ffee33') : '#5a1020');
    if (on) R(p[0] - 1, Math.round(p[1]) - 1, 1, 1, '#fff');
  });

  // header
  textS('LUCKY SLAY 21', 83, 9, (t / 300 | 0) & 1 ? '#fff23a' : '#fff', '#3a0060', 2, 3);
  text('TURBO DELUXE EDITION', 104, 33, '#3a0060');
  g.drawImage(spr[20], 54, 13 + ((t / 260 | 0) & 1)); g.drawImage(spr[20], 246, 14 - ((t / 260 | 0) & 1));
  R(10, 11, 32, 13, '#000'); R(11, 12, 30, 11, '#c00018'); text('QUIT', 15, 14, '#fff'); text('ESC', 17, 27, '#fff');
  R(278, 11, 32, 13, '#000'); R(279, 12, 30, 11, muted ? '#555' : '#0a9020'); text(muted ? 'OFF' : 'SND', 286, 14, '#fff'); text('M', 292, 27, '#fff');

  // attract ticker
  g.save(); g.beginPath(); g.rect(8, 41, 304, 11); g.clip();
  const wpx = TICK.length * 6, off = (t / 22 | 0) % wpx, tc = ['#ffee00', '#00f6ff', '#ff60d0'][(t / 700 | 0) % 3];
  text(TICK, 8 - off, 43, tc); text(TICK, 8 - off + wpx, 43, tc);
  g.restore();

  const attract = isAttract(t);
  if (attract && !wasAttract && t - boardAt > 30000) loadBoard();
  wasAttract = attract;
  if (state === 'broke') drawBroke(t);
  else if (state === 'name' || state === 'saving') drawName(t);
  else if (state === 'scores' || attract) drawScores(t, attract);
  else { drawTable(t); drawPanel(t); }
  drawButtons(t);
  textC('FOR AMUSEMENT ONLY - NO CASH VALUE', 160, 224, '#c8b0ff');

  // coin shower
  for (const c of coins) {
    c.vy += 260 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
    if (c.y < H) g.drawImage(spr[12], Math.round(c.x), Math.round(c.y));
  }
  // screen flash (slow, low alpha)
  const fa = t - flashAt;
  if (flashKind && fa < 720) {
    if (flashKind === 'win' || flashKind === 'blackjack') { if ((fa / 120 | 0) % 2 === 0) R(0, 0, W, H, 'rgba(255,240,60,0.28)'); }
    else if (flashKind !== 'push' && fa < 300) R(0, 0, W, H, 'rgba(255,0,20,' + (0.4 * (1 - fa / 300)).toFixed(2) + ')');
  }
}

function frame(ts) {
  if (!running) return;
  raf = requestAnimationFrame(frame);
  if (ts - lastFrame < 30) return;                 // ~30fps is plenty for this fine machine
  const dt = Math.min(0.1, (ts - lastFrame) / 1000);
  lastFrame = ts;
  now = performance.now();
  if (queue.length) {
    const due = [];
    queue = queue.filter(q => (q.t <= now ? (due.push(q), false) : true));
    due.sort((a, b) => a.t - b.t).forEach(q => q.fn());
  }
  draw(dt);
}

/* ------------------------------------------------------------------ input */

const USED = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'Enter', ' ', '1', '2', '3', '4', '5', '7', '8', '9', 'h', 's', 'm', 'Escape']);
function toggleMute() { muted = !muted; if (!muted) sfx.btn(); }
function onKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const naming = state === 'name' || state === 'saving';      // name entry owns every letter key
  if (!USED.has(k) && !(naming && (/^[a-z]$/.test(k) || k === 'Backspace' || k === 'Delete'))) return;
  e.preventDefault(); e.stopPropagation();
  if (e.type !== 'keydown' || (e.repeat && !(naming && k.startsWith('Arrow')))) return;
  audioInit();
  if (k === 'Escape') { if (opts.onExit) opts.onExit(); return; }
  const wasIdle = isAttract(performance.now());
  idleAt = performance.now();
  if (wasIdle) return;                              // any key just wakes the machine from attract mode
  if (naming) { nameKey(k); return; }
  if (k === 'm') { toggleMute(); return; }
  if (k === '7' || k === '8' || k === '9') { useToken(+k - 7); return; }
  const n = buttons().length;
  if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'a') { if (n) { sel = (sel - 1 + n) % n; sfx.btn(); } }
  else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'd') { if (n) { sel = (sel + 1) % n; sfx.btn(); } }
  else if (k === 'Enter' || k === ' ') { if (n) press(Math.min(sel, n - 1)); }
  else if (k === 'h') { if (state === 'play') press(0); }
  else if (k === 's') { if (state === 'play') press(1); }
  else {                                            // 1-5: bet shortcuts (also straight from the result screen)
    const i = +k - 1;
    if (state === 'result' && !next()) return;
    if (state === 'bet') press(i);
  }
}
function pt(e) {
  const r = cv.getBoundingClientRect();
  return [(e.clientX - r.left) * W / (r.width || 1), (e.clientY - r.top) * H / (r.height || 1)];
}
function hitBtn(x, y) { return buttons().findIndex(b => x >= b.x - 1 && x <= b.x + b.w && y >= b.y - 1 && y <= b.y + b.h); }
function onDown(e) {
  e.preventDefault(); e.stopPropagation();
  audioInit();
  const [x, y] = pt(e);
  if (y >= 8 && y <= 36 && x >= 8 && x <= 46) { if (opts.onExit) opts.onExit(); return; }
  if (y >= 8 && y <= 36 && x >= 274 && x <= 312) { toggleMute(); return; }
  const wasIdle = isAttract(performance.now());
  idleAt = performance.now();
  if (wasIdle) return;
  if (state === 'play') {
    for (let k = 0; k < MAX_TOKENS; k++) { const r = invRect(k); if (x >= r.x && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h) { useToken(k); return; } }
  }
  if (state === 'name' && y >= 82 && y <= 132) { const k = Math.floor((x - 77) / 28); if (k >= 0 && k < 6) { ns = k; sfx.btn(); } return; }
  const i = hitBtn(x, y);
  if (i >= 0) press(i);
  else if (state === 'result' || state === 'broke' || state === 'scores') press(0);
}
function onMove(e) {
  if (isAttract(performance.now())) { idleAt = performance.now(); return; }
  const [x, y] = pt(e), i = hitBtn(x, y);
  if (i >= 0 && state !== 'name') sel = i;
}
function eat(e) { e.stopPropagation(); if (e.type === 'contextmenu') e.preventDefault(); }
const EAT = ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'pointerup'];

/* ------------------------------------------------------------------ lifecycle */

export function start(hostEl, options) {
  if (running) stop();
  host = hostEl; opts = options || {};
  running = true;

  cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  cv.style.cssText = 'display:block;width:100%;height:100%;background:#000;touch-action:none;user-select:none;-webkit-user-select:none;outline:none;cursor:pointer;image-rendering:crisp-edges;image-rendering:pixelated;';
  host.textContent = '';
  host.appendChild(cv);
  g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;

  buildBg(); buildLights(); buildSprites(null); buildStamp();
  if (opts.logo) {
    const img = new Image(), mine = cv;
    img.onload = () => { if (running && cv === mine) buildSprites(img); };
    img.src = opts.logo;
  }

  best = START_BANK;
  try { const v = parseInt(localStorage.getItem(STORE), 10); if (v > best) best = v; } catch (e) { /* ignore */ }
  bank = START_BANK; bet = 0; hands = 0; shoe = makeShoe();
  player = []; dealer = []; hole = true; outcome = null; lastNet = 0; lastBet = 1;
  state = 'bet'; sel = 1; pressI = -1; pressT = 0; resultAt = brokeAt = 0;
  toastMsg = ''; toastEnd = 0; shakeEnd = 0; flashAt = 0; flashKind = null; coins = []; creditBlink = 0;
  queue = []; muted = false; lastFrame = 0; now = performance.now();
  inv = []; armed = null; offer = false; runBest = START_BANK; runHands = 0; idleAt = now; wasAttract = false;
  nm = 'AAA   '.split(''); ns = 0; board = null; boardAt = 0; myRow = null; myRank = 0; scoresAt = 0; timers = [];
  asyncId++;
  loadBoard();

  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  cv.addEventListener('pointerdown', onDown);
  cv.addEventListener('pointermove', onMove);
  EAT.forEach(n => cv.addEventListener(n, eat));

  // tiny debug handle: __bj() reads, __bj({ bank, inv, offer, idle }) pokes (tests)
  window.__bj = o => {
    if (o) { if (o.bank != null) bank = o.bank; if (o.inv) inv = o.inv; if ('offer' in o) offer = o.offer; if (o.idle) idleAt -= o.idle; }
    return { st: state, bank, bet, hands, best, out: outcome, p: handTotal(player).total, d: handTotal(dealer).total, dn: dealer.length, inv: inv.slice(), armed, offer, nm: nm.join(''), ns, run: runBest, rank: myRank, board, attract: isAttract(performance.now()), last: player.length ? player[player.length - 1].r : 0 };
  };
  raf = requestAnimationFrame(frame);
}

export function stop() {
  running = false;
  cancelAnimationFrame(raf); raf = 0;
  queue = [];
  asyncId++;
  timers.forEach(clearTimeout); timers = [];
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
    try { delete window.__bj; } catch (e) { /* ignore */ }
  }
  if (cv) {
    cv.removeEventListener('pointerdown', onDown);
    cv.removeEventListener('pointermove', onMove);
    EAT.forEach(n => cv.removeEventListener(n, eat));
  }
  if (ac) { try { ac.close(); } catch (e) { /* ignore */ } }
  ac = null; master = null;
  if (host) host.textContent = '';
  host = null; cv = null; g = null; bg = null; stamp = null; spr = {}; coins = []; opts = {};
}
