// THE FURNITURE: black leather and chromed steel, Bauhaus and just after. Two Barcelona chairs and their stool, the daybed, the glass table
// on its crossed steel, a tube-steel club chair (the Wassily) and a round glass side table. Modelled in code, in metres, no files.
// This file has no three.js in it: the light baker reads PROXIES from it too.
// Local axes: x right, y up, z = the way the thing faces. yaw 0 faces +z (away from the big window), Math.PI faces the window.
const PI = Math.PI;
export const PLACES = [
  { kind: 'barcelona', x: -1.05, z: 0.95, yaw: PI - 0.20 }, { kind: 'barcelona', x: 0.55, z: 1.15, yaw: PI + 0.16 }, { kind: 'stool', x: -1.95, z: 0.05, yaw: PI - 0.45 },
  { kind: 'table', x: -0.15, z: -0.72, yaw: 0.0 }, { kind: 'daybed', x: 2.35, z: -0.55, yaw: PI / 2 }, { kind: 'wassily', x: -1.75, z: -1.95, yaw: 0.62 }, { kind: 'side', x: 1.55, z: 0.95, yaw: 0.5 },
  { kind: 'rack', x: 3.85, z: -4.28, yaw: -PI / 2 + .22 }, { kind: 'deck', x: 4.13, z: -2.98, yaw: -PI / 2 + .22 },      // by the front window, turned so the moon falls on the sleeves
];
export const ARM = { x: .165, z: -.115 };                                   // where the tonearm turns
export const DISC = { r: .151, y: .679, x: -.055, z: .005 };      // the record on the player, in the player's own axes
// what each one is, roughly, for the baker and for bumping into: [x, y, z, half sizes] in its own axes, and a footprint
const ROUGH = {
  barcelona: { foot: [.40, .42], box: [[0, .40, .06, .37, .055, .30], [0, .61, -.31, .37, .21, .06]] }, stool: { foot: [.32, .30], box: [[0, .37, 0, .30, .05, .29]] },
  table: { foot: [.52, .52], box: [] }, daybed: { foot: [1.0, .5], box: [[0, .36, 0, .97, .09, .47]] }, wassily: { foot: [.42, .38], box: [[0, .35, .03, .24, .03, .25], [0, .58, -.27, .24, .13, .03]] }, side: { foot: [.28, .28], box: [] },
  rack: { foot: [.68, .24], box: [[0, .29, 0, .61, .17, .16], [0, .72, .03, .60, .15, .03], [0, 1.08, -.10, .60, .15, .03]] }, deck: { foot: [.33, .24], box: [[0, .62, 0, .23, .03, .18], [0, .20, 0, .28, .01, .19]] },
};
export const PROXIES = PLACES.flatMap(p => ROUGH[p.kind].box.map(([x, y, z, a, b, c]) => { const k = Math.cos(p.yaw), s = Math.sin(p.yaw); return { x: p.x + x * k + z * s, y: y + .03, z: p.z - x * s + z * k, h: [a, b, c], yaw: p.yaw }; }));
export const FEET = PLACES.map(p => ({ x: p.x, z: p.z, yaw: p.yaw, h: ROUGH[p.kind].foot }));

export function buildFurniture(fine = 1, picks = []) {                       // picks: filled with the sleeves you can take out (records.js)
  const out = {}; let M = null;                                              // material -> { p, n, i, t } in WORLD space
  const mesh = id => out[id] || (out[id] = { p: [], n: [], i: [], t: [], u: [] });
  const vert = (m, x, y, z, a, b, c, tag = 0, uv = null) => { const k = Math.cos(M.yaw), s = Math.sin(M.yaw); m.p.push(M.x + x * k + z * s, y + M.y, M.z - x * s + z * k); m.n.push(a * k + c * s, b, -a * s + c * k); m.t.push(tag); m.u.push(uv ? uv[0] : 0, uv ? uv[1] : 0); return m.p.length / 3 - 1; };
  const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const bez = (a, b, c, d, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return a.map((_, k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });
  // a path with its corners rounded
  const bend = (pts, rad, closed = false, n = 7) => { const o = [], N = pts.length; for (let i = 0; i < N; i++) { if (!closed && (i === 0 || i === N - 1)) { o.push(pts[i]); continue; } const p = pts[i], a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], da = sub(a, p), db = sub(b, p), A = mix(p, a, Math.min(rad / Math.hypot(...da), .5)), B = mix(p, b, Math.min(rad / Math.hypot(...db), .5)); for (let k = 0; k <= n; k++) { const t = k / n; o.push(mix(mix(A, p, t), mix(p, B, t), t)); } } if (closed) o.push(o[0]); return o; };
  function tube(id, path, r, sides = 12, closed = false, tag = 0) {                 // round steel tube, or piping
    const m = mesh(id), n = path.length; let up = null, first = 0;
    for (let i = 0; i < n; i++) { const t = unit(sub(path[closed ? (i + 1) % (n - 1) : Math.min(i + 1, n - 1)], path[closed ? (i + n - 2) % (n - 1) : Math.max(i - 1, 0)])); if (!up) up = unit(cross(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); up = unit(sub(up, t.map(v => v * (up[0] * t[0] + up[1] * t[1] + up[2] * t[2])))); const w = cross(t, up);
      for (let k = 0; k <= sides; k++) { const a = k / sides * 2 * PI, c = Math.cos(a), s = Math.sin(a), q = [0, 1, 2].map(j => up[j] * c + w[j] * s), id = vert(m, ...path[i].map((v, j) => v + q[j] * r), ...q, tag); if (!i && !k) first = id; if (i < n - 1 && k < sides) { const o = first + i * (sides + 1) + k; m.i.push(o, o + 1, o + sides + 2, o, o + sides + 2, o + sides + 1); } } }
  }
  const face = (m, q, n, tag, uv) => { const o = q.map((v, i) => vert(m, ...v, ...n, tag, uv && uv[i])); m.i.push(o[0], o[1], o[2], o[0], o[2], o[3]); };
  function bar(path, x, wide, thick) {                                       // flat polished bar, bent on edge: path = [y, z]
    const m = mesh('chrome'), N = path.length, nor = path.map((p, i) => { const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, N - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), W = wide / 2, T = thick / 2, B = .0016;
    const ring = [[-W + B, T, 0, 1], [W - B, T, 0, 1], [W, T - B, 1, 0], [W, -T + B, 1, 0], [W - B, -T, 0, -1], [-W + B, -T, 0, -1], [-W, -T + B, -1, 0], [-W, T - B, -1, 0]];
    let o = 0; path.forEach((p, i) => ring.forEach(([a, b, nx, nn], k) => { const id = vert(m, x + a, p[0] + nor[i][0] * b, p[1] + nor[i][1] * b, nx, nor[i][0] * nn, nor[i][1] * nn); if (!i && !k) o = id; if (i < N - 1) { const j = (k + 1) % 8, q = o + i * 8; m.i.push(q + k, q + j, q + 8 + j, q + k, q + 8 + j, q + 8 + k); } }));
  }
  function box(id, c, h, tag = 0) { const m = mesh(id); for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3, n = [0, 0, 0]; n[a] = s; face(m, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const o = [...c]; o[a] += s * h[a]; o[u] += p * h[u]; o[v] += q * h[v]; return o; }), n, tag); } }
  // a leather cushion: squares sewn together, a button in every crossing, piped round the edge. at(a, b, c) = where its (across, along, up) goes
  function cushion(w, l, t, nx, nl, at) {
    const m = mesh('leather'), U = Math.round(w * 96 * fine), V = Math.round(l * 96 * fine), H = (a, b) => { const e = Math.min(a, b, w - a, l - b), round = Math.sqrt(Math.max(1 - (1 - Math.min(e / .042, 1)) ** 2, 0)), p = a / w * nx, q = b / l * nl, fp = Math.abs(p - Math.round(p)) * w / nx, fq = Math.abs(q - Math.round(q)) * l / nl, inP = Math.round(p) > 0 && Math.round(p) < nx, inQ = Math.round(q) > 0 && Math.round(q) < nl;
      const seam = Math.max(inP ? Math.exp(-fp / .007) : 0, inQ ? Math.exp(-fq / .007) : 0), puff = Math.pow(Math.abs(Math.sin(p * PI) * Math.sin(q * PI)), .62), btn = inP && inQ ? Math.exp(-(fp * fp + fq * fq) / .00030) : 0; return round * (t / 2 - .012 + .021 * puff - .004 * seam - .012 * btn); };
    for (const s of [1, -1]) { let o = -1; const pos = (i, j) => { const a = i / U * w, b = j / V * l; return at(a - w / 2, b - l / 2, s * H(a, b)); };
      for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const c = pos(i, j), n = unit(cross(sub(pos(i, Math.min(j + .5, V)), pos(i, Math.max(j - .5, 0))), sub(pos(Math.min(i + .5, U), j), pos(Math.max(i - .5, 0), j)))).map(v => v * s), id = vert(m, ...c, ...n, 1); if (o < 0) o = id; if (i < U && j < V) { const k = o + j * (U + 1) + i; m.i.push(k, k + 1, k + U + 2, k, k + U + 2, k + U + 1); } } }
    const e = .004, R = [[-w / 2 + e, -l / 2 + e, 0], [w / 2 - e, -l / 2 + e, 0], [w / 2 - e, l / 2 - e, 0], [-w / 2 + e, l / 2 - e, 0]]; tube('leather', bend(R, .02, true, 4).map(q => at(...q)), .0065, 7, true);
  }
  // a cushion lying along a slope in the y-z plane: middle (y, z), leaning by ang
  const lean = (y, z, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return (a, b, k) => [a, y + b * s + k * c, z + b * c - k * s]; };
  // a record in its sleeve. Middle at c, standing up; fwd = the way its cover faces (angle round y), lean = tipped back, roll = leaning sideways
  const CELL = 1 / 5, ROW = 1 / 6, art = (id, u, v) => [(id % 5 + .004 + u * .992) * CELL, 1 - (Math.floor(id / 5) + .004 + (1 - v) * .992) * ROW], spine = (id, u, v) => [(413.6 + u * 1634) / 2048, 1 - (2048 + (id + .12 + v * .76) * 15.75) / 2458];
  function sleeve(id, c, fwd, lean = 0, roll = 0, thick = .0042, tag = 0, pull = null) {
    const m = mesh('sleeve'), H = .1575, T = thick / 2, cf = Math.cos(fwd), sf = Math.sin(fwd), cl = Math.cos(lean), sl = Math.sin(lean), cr = Math.cos(roll), sr = Math.sin(roll);
    const R = ([x, y, z]) => { const y1 = y * cl + z * sl, z1 = -y * sl + z * cl, x2 = x * cf + z1 * sf, z2 = -x * sf + z1 * cf; return [x2 * cr + y1 * sr, -x2 * sr + y1 * cr, z2]; }, P = v => R(v).map((q, i) => q + c[i]);
    const f = (q, n, uv) => face(m, q.map(P), R(n), tag, uv);
    if (pull) { const k = Math.cos(M.yaw), s = Math.sin(M.yaw), V = ([x, y, z]) => [x * k + z * s, y, -x * s + z * k], w = V(c); tag = 10 + picks.length; picks.push({ id, tag, c: [M.x + w[0], M.y + w[1], M.z + w[2]], ax: [V(R([1, 0, 0])), V(R([0, 1, 0])), V(R([0, 0, 1]))], h: [H, H, T + .0003], pull: V(pull) }); }
    f([[-H, -H, T], [H, -H, T], [H, H, T], [-H, H, T]], [0, 0, 1], [art(id, 0, 0), art(id, 1, 0), art(id, 1, 1), art(id, 0, 1)]); f([[H, -H, -T], [-H, -H, -T], [-H, H, -T], [H, H, -T]], [0, 0, -1], Array(4).fill(art(id, .02, .5)));
    f([[-H, -H, -T], [-H, -H, T], [-H, H, T], [-H, H, -T]], [-1, 0, 0], [spine(id, 1, 1), spine(id, 1, 0), spine(id, 0, 0), spine(id, 0, 1)]); f([[H, -H, T], [H, -H, -T], [H, H, -T], [H, H, T]], [1, 0, 0], Array(4).fill([.9995, .0005])); f([[-H, H, T], [H, H, T], [H, H, -T], [-H, H, -T]], [0, 1, 0], Array(4).fill(art(id, .02, .98)));
  }
  let seed = 2007; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const X = .355, KIT = {
    // THE RACK: two loops of steel tube, black lacquered shelves; two tiers of sleeves facing out, a full shelf of spines under them
    rack() { const w = .64, r = .0125, lac = (c, h) => box('wood', c, h);
      for (const g of [-1, 1]) { tube('chrome', bend([[g * w, r, -.20], [g * w, r, .20], [g * w, .52, .20], [g * w, .92, .02], [g * w, 1.27, -.13], [g * w, 1.27, -.20]], .06, true), r, 14, true); }
      for (const [y, z] of [[.085, .185], [.085, -.185], [.505, -.185], [1.255, -.165]]) tube('chrome', [[-w, y, z], [w, y, z]], r * .8, 12);
      lac([0, .105, 0], [w - .012, .009, .185]); lac([0, .515, .005], [w - .012, .009, .185]); lac([0, .895, -.105], [w - .012, .009, .075]);
      for (const x of [-.212, .212]) lac([x, .31, -.01], [.004, .196, .165]);
      for (const [y, z] of [[.545, .165], [.925, -.045]]) tube('chrome', [[-w, y, z], [w, y, z]], .006, 10);      // the rail that holds the sleeves
      const tier = (y, z, ids) => ids.forEach((id, k) => { const x = (k - 1) * .405; for (let i = 0; i < 9; i++) sleeve(i ? (id * 7 + i * 5) % 26 : id, [x + (i ? (rnd() - .5) * .008 : 0), y + .1575 * Math.cos(.24) + (i ? rnd() * .004 : 0), z - .1575 * Math.sin(.24) - i * .0052], 0, .24, 0, .0042, 0, i ? null : [0, .045, .045]); });
      tier(.526, .150, [2, 0, 3]); tier(.906, -.058, [9, 1, 4]);
      let n = 0; for (let b = 0; b < 3; b++) { const a = -.622 + b * .424, e = a + .396, stop = b === 1 ? e - .055 : e; let x = a; while (x < stop) { const t = rnd() < .12 ? .0075 : .0042; sleeve(n++ * 11 % 26, [x + t / 2, .1145 + .1575, .015 + rnd() * .006], PI / 2, 0, 0, t, 0, [0, .004, .085]); x += t + .0005; }
        if (b === 1) for (let i = 0; i < 5; i++) sleeve((i * 5 + 3) % 26, [x + .024 + i * .0056, .1145 + .1545, .017], PI / 2, 0, .13, .0042, 0, [0, .004, .085]); } },      // a few lean where one's been taken out
    // THE PLAYER, on its own little tube-steel table: black plinth, steel platter, one record going round
    deck() { const w = .30, d = .20, h = .585, r = .0125;
      for (const g of [-1, 1]) tube('chrome', bend([[g * w, r, -d], [g * w, r, d], [g * w, h, d], [g * w, h, -d]], .05, true), r, 14, true); box('wood', [0, h + .004, 0], [w + .008, .009, d + .012]); box('wood', [0, .20, 0], [w - .012, .007, d - .012]); for (const z of [-d + .02, d - .02]) tube('chrome', [[-w, .188, z], [w, .188, z]], .006, 10);
      box('wood', [0, .638, 0], [.225, .021, .175]); for (const x of [-.18, .18]) for (const z of [-.135, .135]) tube('chrome', [[x, .598, z], [x, .618, z]], .016, 16); box('chrome', [0, .6605, 0], [.225, .0015, .175], 1);
      const disc = (id, R, y, cx, cz, tag, n = 72) => { const m = mesh(id), o = vert(m, cx, y, cz, 0, 1, 0, tag, [0, 0]); for (let k = 0; k <= n; k++) { const a = k / n * 2 * PI, c = Math.cos(a), s = Math.sin(a), q = vert(m, cx + R * c, y, cz + R * s, 0, 1, 0, tag, [c, s]); if (k < n) m.i.push(o, q + 1, q); } }, { x, y, z } = DISC;
      { const m = mesh('chrome'); let o = -1; for (let k = 0; k <= 72; k++) { const a = k / 72 * 2 * PI, c = Math.cos(a), s = Math.sin(a), q = vert(m, x + .154 * c, .664, z + .154 * s, c, 0, s); vert(m, x + .154 * c, .676, z + .154 * s, c, 0, s); if (o < 0) o = q; if (k < 72) m.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } } disc('chrome', .154, .676, x, z, 1); disc('vinyl', DISC.r, y, x, z, 0); tube('chrome', [[x, y, z], [x, y + .009, z]], .0035, 10);
      const px = .165, pz = -.115; tube('chrome', [[px, .661, pz], [px, .700, pz]], .017, 20); disc('chrome', .017, .700, px, pz, 0, 24); tube('chrome', bend([[px, .708, pz - .045], [px, .708, pz + .10], [x + .098, .694, z + .072]], .05), .0042, 10, false, 2); tube('leather', [[px, .708, pz - .062], [px, .708, pz - .034]], .013, 18, false, 2); box('leather', [x + .094, .689, z + .077], [.009, .005, .013], 2);      // the arm, its weight, the head on the groove
      for (const z of [.125, .157]) { tube('chrome', [[.185, .661, z], [.185, .674, z]], .011, 18); disc('chrome', .011, .674, .185, z, 0, 18); }
      sleeve(0, [-.02, .2105, .0], 0, PI / 2, 0, .0042, 3); },      // tag 3: whatever is playing
    barcelona() {
      for (const x of [-X, X]) { bar(bez([.795, -.405], [.40, -.315], [.17, -.08], [.006, .335], 30), x, .035, .012); bar(bez([.415, .385], [.335, .06], [.27, -.12], [.006, -.345], 30), x, .035, .012); }
      for (const [y, z] of [[.755, -.392], [.332, -.085], [.398, .325]]) box('chrome', [0, y, z], [X, .006, .0175]);
      for (let i = 0; i < 8; i++) { const z = -.13 + i * .062; box('leather', [0, .345 + i * .0093, z], [X, .003, .018]); } for (let i = 0; i < 7; i++) { const t = i / 6; box('leather', [0, .44 + t * .29, -.225 - t * .155], [X, .017, .003]); }
      cushion(.74, .62, .105, 5, 4, lean(.437, .075, .150)); cushion(.74, .50, .100, 5, 3, lean(.648, -.302, PI - 1.20)); },
    stool() { const x = .27; for (const s of [-x, x]) for (const g of [-1, 1]) bar(bez([.325, .27 * g], [.25, .10 * g], [.17, -.08 * g], [.006, -.25 * g], 24), s, .035, .012); for (const z of [-.24, .24]) box('chrome', [0, .318, z], [x, .006, .0175]); for (let i = 0; i < 7; i++) box('leather', [0, .328, -.19 + i * .063], [x, .003, .018]); cushion(.60, .58, .10, 4, 4, lean(.385, 0, 0)); },
    table() { const r = .60, H = .425; for (const a of [PI / 4, -PI / 4]) { const c = Math.cos(a), s = Math.sin(a), m = mesh('chrome'), w = .0175, B = (r0, r1, y0, y1) => { const P = (q, k, y) => [q * c - k * s, y, q * s + k * c]; for (const g of [-1, 1]) { face(m, [P(r0, w * g, y0), P(r1, w * g, y0), P(r1, w * g, y1), P(r0, w * g, y1)], [-s * g, 0, c * g]); const q = g > 0 ? r1 : r0, y = g > 0 ? y1 : y0; face(m, [P(q, -w, y0), P(q, w, y0), P(q, w, y1), P(q, -w, y1)], [c * g, 0, s * g]); face(m, [P(r0, -w, y), P(r1, -w, y), P(r1, w, y), P(r0, w, y)], [0, g, 0]); } }; B(-r, -r + .012, .001, H); B(r - .012, r, .001, H); B(-r, r, H - .035, H); } box('glass', [0, H + .010, 0], [.50, .009, .50]); },
    daybed() { box('wood', [0, .255, 0], [.985, .032, .475]); for (const x of [-.82, .82]) for (const z of [-.40, .40]) tube('chrome', [[x, .004, z], [x, .235, z]], .0185, 16); cushion(1.95, .94, .115, 12, 6, (a, b, k) => [a, .347 + k, b]);
      const m = mesh('leather'), r = .088, L = .45, cx = -.80, cy = .347 + .052 + r; let o = -1; const prof = []; for (let i = 0; i <= 8; i++) prof.push([-L - .02 * Math.sin(i / 8 * PI / 2), r * Math.sin(i / 8 * PI / 2) * .97]); for (let i = 0; i <= 16; i++) prof.push([-L + i / 16 * 2 * L, r]); for (let i = 8; i >= 0; i--) prof.push([L + .02 * Math.sin(i / 8 * PI / 2), r * Math.sin(i / 8 * PI / 2) * .97]);
      prof.forEach(([z, q], i) => { const cap = i < 7 ? -1 : i > prof.length - 8 ? 1 : 0; for (let k = 0; k <= 28; k++) { const a = k / 28 * 2 * PI, c = Math.cos(a), s = Math.sin(a), id = vert(m, cx + q * c, cy + q * s, z, cap ? c * .2 : c, cap ? s * .2 : s, cap, 0); if (o < 0) o = id; if (i < prof.length - 1 && k < 28) { const j = o + i * 29 + k; m.i.push(j, j + 1, j + 30, j, j + 30, j + 29); } } });
      for (const z of [-L, L]) tube('leather', Array.from({ length: 29 }, (_, k) => [cx + r * Math.cos(k / 28 * 2 * PI), cy + r * Math.sin(k / 28 * 2 * PI), z]), .005, 6, true); for (const z of [-.28, .28]) tube('leather', Array.from({ length: 29 }, (_, k) => [cx + (r + .001) * Math.cos(k / 28 * 2 * PI), cy + (r + .001) * Math.sin(k / 28 * 2 * PI), z]), .008, 6, true); },
    wassily() { const r = .0115, w = .385, s = .235;
      for (const g of [-1, 1]) { tube('chrome', bend([[g * w, r, -.30], [g * w, r, .32], [g * w, .565, .30], [g * w, .565, -.28]], .07, true), r, 14, true); tube('chrome', bend([[g * w, .30, .315], [g * s, .30, .315], [g * s, .425, .30], [g * s, .275, -.23], [g * s, .735, -.335]], .045), r, 14); }
      tube('chrome', bend([[-s, .70, -.327], [-s, .74, -.336], [s, .74, -.336], [s, .70, -.327]], .035), r, 14); tube('chrome', [[-w, .30, -.285], [w, .30, -.285]], r, 14); tube('chrome', [[-w, .30, .315], [w, .30, .315]], r, 14); tube('chrome', [[-w, r, -.27], [w, r, -.27]], r, 14);
      const sling = (a, b, x0, x1, dip) => { const m = mesh('leather'), N = 14, Nx = 10; for (const g of [1, -1]) { let o = -1; const f = (i, j) => { const t = i / N, q = j / Nx, d = dip * Math.sin(PI * t) * (.45 + .55 * Math.sin(PI * q)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ny = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; return [x0 + (x1 - x0) * q, a[0] + (b[0] - a[0]) * t + ny * (g * .002 - d), a[1] + (b[1] - a[1]) * t + nz * (g * .002 - d)]; };
          for (let i = 0; i <= N; i++) for (let j = 0; j <= Nx; j++) { const n = unit(cross(sub(f(Math.min(i + 1, N), j), f(Math.max(i - 1, 0), j)), sub(f(i, Math.min(j + 1, Nx)), f(i, Math.max(j - 1, 0))))).map(v => v * g), id = vert(m, ...f(i, j), ...n, 0); if (o < 0) o = id; if (i < N && j < Nx) { const k = o + i * (Nx + 1) + j; m.i.push(k, k + 1, k + Nx + 2, k, k + Nx + 2, k + Nx + 1); } } } };
      sling([.285, -.20], [.425, .28], -s, s, .030); sling([.40, -.262], [.52, -.290], -s, s, .012); sling([.60, -.308], [.735, -.338], -s, s, .012); for (const g of [-1, 1]) { sling([.567, -.20], [.567, .22], g * w - .045, g * w + .045, 0); } },
    side() { const ring = (y, R, a0 = 0, a1 = 2 * PI) => Array.from({ length: 41 }, (_, k) => { const a = a0 + (a1 - a0) * k / 40; return [R * Math.cos(a), y, R * Math.sin(a)]; }); tube('chrome', ring(.012, .235, .75, 2 * PI - .75), .0115, 12); tube('chrome', ring(.60, .255), .010, 12, true); for (const z of [-.10, .10]) tube('chrome', [[-.232, .012, z], [-.232, .60, z]], .0095, 12);
      const m = mesh('glass'), o = vert(m, 0, .607, 0, 0, 1, 0); for (let k = 0; k <= 40; k++) { const a = k / 40 * 2 * PI, id = vert(m, .25 * Math.cos(a), .607, .25 * Math.sin(a), 0, 1, 0); if (k < 40) m.i.push(o, id + 1, id); } },
  };
  for (const p of PLACES) { M = { ...p, y: Math.abs(p.x) < 3.4 && p.z > -2.95 && p.z < 2.55 ? .030 : 0 }; KIT[p.kind](); }
  return out;
}
