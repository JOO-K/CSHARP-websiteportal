// Things to DO in the room, all light: sticky notes you write at the coffee table and press onto any surface
// (kept in a shared archive when one is set up, see ARCHIVE), sitting on the furniture, and a dart board.
import * as Door from './door.js';
import { LAPTOP, ARCADE } from './world.js';
let Laptop = null, nearLaptop = false, Net = null, Arcade = null, nearArcade = -1, Booth = null, nearBooth = false, noRoom = false;      // net.js = the other people in the room, loaded the same way                 // laptop.js, loaded on its own so a problem there cannot stop the room
let T, cam, canvas, player, keys, propMat, group, busy, boxes, nearDoor = false;
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------------------------------------- the notes
// THE ARCHIVE: every note any fan sticks up, kept on a server so the room fills up over time. It is a table in
// Supabase (see ../notes.sql for the table and its rules). Until that table exists the request fails and notes
// are kept on this device only (KEY). The key below is the project's public "publishable" key, safe in a page.
const ARCHIVE = { url: 'https://msxbtpnpioqtypkfyzhm.supabase.co', key: 'sb_publishable_jPR6r7DVZTNMv_KPesf8uw_urETvpwt', table: 'slay_notes' };
const KEY = 'sdweb:slaynotes', REACH = 3.6, SIZE = 0.16, GRID = 16, CELL = 128, MAX = GRID * GRID;   // 256 notes, one 2048px sheet, one draw call
const PAPER = ['#ffe45c', '#ff8fc4', '#9ad8ff', '#c9f27a'];
const PAD = [-0.52, 0.371, 0.78];                    // the pad of notes on the coffee table
let notes = [], shared = false, sheet = null, sheetTex = null, wall = null, placing = null, ghost = null, writing = false, aimed = -1, nearPad = false, colour = 0;

const ok = n => n && typeof n.t === 'string' && Array.isArray(n.p) && n.p.length === 3 && Array.isArray(n.n) && Array.isArray(n.u) && [...n.p, ...n.n, ...n.u].every(Number.isFinite);
const local = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter(ok); } catch (e) { return []; } };
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(notes.filter(n => !n.id).slice(0, MAX))); } catch (e) {} };
const rest = (q, opt = {}) => fetch(`${ARCHIVE.url}/rest/v1/${ARCHIVE.table}${q}`, { ...opt, headers: { apikey: ARCHIVE.key, Authorization: 'Bearer ' + ARCHIVE.key, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
async function pull() {
  if (!ARCHIVE.url) return;
  try {
    const r = await rest(`?select=id,t,c,p,n,u&order=id.desc&limit=${MAX}`); if (!r.ok) return;
    const rows = (await r.json()).filter(ok); shared = true;
    const mine = notes.filter(n => !n.id);                       // anything written before the archive answered goes up now
    notes = rows; mine.forEach(n => { notes.unshift(n); push(n); }); notes = notes.slice(0, MAX); redraw();
  } catch (e) {}
}
async function push(n) {
  if (!shared) return;
  try {
    const r = await rest('', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ t: n.t, c: n.c, p: n.p, n: n.n, u: n.u }) });
    if (r.ok) { const row = (await r.json())[0]; if (row && row.id) { n.id = row.id; saveLocal(); } }
  } catch (e) {}
}

// one square of paper with words on it, drawn into `g` at x, y
function paper(g, text, c, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 256, s / 256);
  g.fillStyle = PAPER[c % PAPER.length]; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, 0, 256, 34);                       // the sticky strip
  const grad = g.createLinearGradient(0, 180, 0, 256); grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = grad; g.fillRect(0, 180, 256, 76);
  g.fillStyle = '#1b1a22'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 86, lines = [];
  for (; size >= 18; size -= 6) {                                                 // the biggest size that fits in five lines
    g.font = `600 ${size}px 'DM Sans', sans-serif`; lines = []; let line = '';
    for (const w of text.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > 216 && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line);
    if (lines.length * size * 1.16 <= 190 && lines.every(l => g.measureText(l).width <= 226)) break;
  }
  lines.forEach((l, i) => g.fillText(l, 128, 140 + (i - (lines.length - 1) / 2) * size * 1.16, 232));
  g.restore();
}
const flat = m => { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; };       // paper lying on a surface always draws in front of it
// the sheet in your hand: drawn like any paper, but it can turn red (uRed) while there is no room for it where you aim
function ghostMat(tex) {
  const m = propMat({ tint: [1, 1, 1], rough: 0.9, map: tex }), re = /gl_FragColor = vec4\(col, 1\.\);(\s*\}\s*)$/; m.uniforms.uRed = { value: 0 };
  if (re.test(m.fragmentShader) && m.fragmentShader.includes('void main(){')) m.fragmentShader = m.fragmentShader.replace('void main(){', 'uniform float uRed;\n  void main(){').replace(re, 'gl_FragColor = vec4(mix(col, vec3(1.5, .05, .04) * (.35 + .65 * dot(col, vec3(.33))), uRed * .8), 1.);$1');
  flat(m); return m;
}
const frameOf = (n, lift) => { const z = new T.Vector3(...n.n).normalize(), y = new T.Vector3(...n.u), x = new T.Vector3().crossVectors(y, z).normalize(); y.crossVectors(z, x); return { x, y, z, o: new T.Vector3(...n.p).addScaledVector(z, lift) }; };
// all the notes = ONE mesh: every note is a quad, its picture a cell of one shared sheet
function redraw() {
  if (!sheet) { sheet = document.createElement('canvas'); sheet.width = sheet.height = GRID * CELL; sheetTex = new T.CanvasTexture(sheet); sheetTex.colorSpace = T.SRGBColorSpace; sheetTex.anisotropy = 8; }
  const g = sheet.getContext('2d'), N = Math.min(notes.length, MAX), pos = new Float32Array(N * 12), nor = new Float32Array(N * 12), uv = new Float32Array(N * 8), ix = [];
  g.clearRect(0, 0, sheet.width, sheet.height);
  for (let i = 0; i < N; i++) {
    const n = notes[i], cx = i % GRID, cy = i / GRID | 0, f = frameOf(n, 0.004 + (i % 7) * 0.0004), h = SIZE / 2;
    paper(g, n.t, n.c || 0, cx * CELL, cy * CELL, CELL);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => {
      const p = f.o.clone().addScaledVector(f.x, a * h).addScaledVector(f.y, b * h); pos.set([p.x, p.y, p.z], i * 12 + k * 3); nor.set([f.z.x, f.z.y, f.z.z], i * 12 + k * 3);
      uv.set([(cx + (a + 1) / 2) / GRID, 1 - (cy + (1 - b) / 2) / GRID], i * 8 + k * 2);
    });
    ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  sheetTex.needsUpdate = true;
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(ix);
  if (!wall) { wall = new T.Mesh(geo, propMat({ tint: [1, 1, 1], rough: 0.9, map: sheetTex })); wall.frustumCulled = false; flat(wall.material); group.add(wall); }
  else { wall.geometry.dispose(); wall.geometry = geo; }
}

// ---------------------------------------------------------------------------------------------- the dating profiles
// What the camera in the alley makes (booth.js): a small print with your picture and caption on it, stuck up like a
// note. PROFILES: kept in the archive's second table (../notes.sql, slay_profiles) once that exists, so every visitor
// sees them; until then they stay on this device (PKEY). All of them are ONE mesh and one sheet, newest PMAX.
const PTABLE = 'slay_profiles', PKEY = 'sdweb:slayprofiles', PSIZE = [0.69, 0.8625], PGRID = [8, 6], PCELL = [384, 480], PMAX = PGRID[0] * PGRID[1];
const KEEP = -0.12, POSTED = [];                  // how close posters may come: negative = they may overlap by that much (Eric 12-18: 0.1 m apart was too strict); POSTED = the twelve that were already taped up
let profs = [], pShared = false, pOld = false, pSheet = null, pTex = null, pWall = null, pTape = null, aimedP = -1; const pImgs = new Map();
const sending = new Set();                        // prints on their way up, so a second fetch does not send one twice
const okP = n => n && typeof n.img === 'string' && n.img.length < 90000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(n.img) && Array.isArray(n.p) && n.p.length === 3 && Array.isArray(n.n) && Array.isArray(n.u) && [...n.p, ...n.n, ...n.u].every(Number.isFinite);
const localP = () => { try { return JSON.parse(localStorage.getItem(PKEY) || '[]').filter(okP); } catch (e) { return []; } };
const saveP = () => { try { localStorage.setItem(PKEY, JSON.stringify(profs.filter(n => !n.id).slice(0, 8))); } catch (e) {} };
const restP = (q, opt = {}) => fetch(`${ARCHIVE.url}/rest/v1/${PTABLE}${q}`, { ...opt, headers: { apikey: ARCHIVE.key, Authorization: 'Bearer ' + ARCHIVE.key, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
async function pullP() {
  if (!ARCHIVE.url) return;
  try {
    let r = await restP(`?select=id,img,name,age,job,likes,p,n,u&order=id.desc&limit=${PMAX}`);
    if (r.status === 400) { pOld = true; r = await restP(`?select=id,img,name,p,n,u&order=id.desc&limit=${PMAX}`); }        // the table from before age / job / likes were kept
    if (!r.ok) return;
    const rows = (await r.json()).filter(okP); pShared = true;
    const mine = profs.filter(n => !n.id); profs = rows; mine.forEach(n => { profs.unshift(n); pushP(n); }); profs = profs.slice(0, PMAX); redrawP();
  } catch (e) {}
}
// Taking a print down for good (asked for on the laptop's Singles page). One of your own that never reached the archive just goes.
// One in the archive is deleted by the database, and only if the moderator's password is right (notes.sql, slay_profile_delete).
async function removeProfile(v, pass) {
  if (!profs.includes(v)) return 'gone';
  if (v.id) {
    try {
      const r = await fetch(`${ARCHIVE.url}/rest/v1/rpc/slay_profile_delete`, { method: 'POST', headers: { apikey: ARCHIVE.key, Authorization: 'Bearer ' + ARCHIVE.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ pid: v.id, pass: String(pass || '').slice(0, 200) }) });
      if (!r.ok) return r.status === 404 ? 'setup' : 'error';
      if ((await r.json()) !== true) return 'denied';
    } catch (e) { return 'error'; }
  }
  const k = profs.indexOf(v); if (k >= 0) profs.splice(k, 1); saveP(); redrawP(); return 'ok';
}
// Posters can also arrive from phones (post.html) while you stand in the room: every 12 s ask only for the newest id, and
// fetch the lot again when it is one we have not seen.
function watchP() {
  setInterval(async () => {
    if (!pShared || document.hidden) return;
    try { const r = await restP('?select=id&order=id.desc&limit=1'); if (!r.ok) return; const top = ((await r.json())[0] || {}).id || 0; if (top > profs.reduce((m, n) => Math.max(m, n.id || 0), 0)) pullP(); } catch (e) {}
  }, 12000);
}
async function pushP(n) {
  if (!pShared || sending.has(n)) return; sending.add(n);
  try {
    const r = await restP('', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ img: n.img, name: n.name || '', p: n.p, n: n.n, u: n.u, ...(pOld ? {} : { age: +n.age || null, job: n.job || '', likes: n.likes || '' }) }) });
    if (r.ok) { const row = (await r.json())[0]; if (row && row.id) { n.id = row.id; saveP(); } }
  } catch (e) {}
  sending.delete(n);
}
function redrawP() {
  const [GX, GY] = PGRID, [CW, CH] = PCELL;
  if (!pSheet) { pSheet = document.createElement('canvas'); pSheet.width = GX * CW; pSheet.height = GY * CH; pTex = new T.CanvasTexture(pSheet); pTex.colorSpace = T.SRGBColorSpace; pTex.anisotropy = 8; }
  const g = pSheet.getContext('2d'), N = Math.min(profs.length, PMAX), pos = new Float32Array(N * 12), nor = new Float32Array(N * 12), uv = new Float32Array(N * 8), ix = [];
  g.fillStyle = '#dfe9e7'; g.fillRect(0, 0, pSheet.width, pSheet.height);
  for (let i = 0; i < N; i++) {
    const n = profs[i], cx = i % GX, cy = i / GX | 0, f = frameOf(n, 0.005 + (i % 7) * 0.0004), hw = PSIZE[0] / 2, hh = PSIZE[1] / 2;
    let im = pImgs.get(n.img); if (!im) { im = new Image(); im.onload = redrawP; im.src = n.img; pImgs.set(n.img, im); }
    if (im.complete && im.naturalWidth) g.drawImage(im, cx * CW, cy * CH, CW, CH);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => {
      const p = f.o.clone().addScaledVector(f.x, a * hw).addScaledVector(f.y, b * hh); pos.set([p.x, p.y, p.z], i * 12 + k * 3); nor.set([f.z.x, f.z.y, f.z.z], i * 12 + k * 3);
      uv.set([(cx + (a + 1) / 2) / GX, 1 - (cy + (1 - b) / 2) / GY], i * 8 + k * 2);
    });
    ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  if (pImgs.size > PMAX * 2) for (const k of pImgs.keys()) if (!profs.some(n => n.img === k)) pImgs.delete(k);
  pTex.needsUpdate = true;
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(ix);
  if (!pWall) { pWall = new T.Mesh(geo, propMat({ tint: [1, 1, 1], rough: 0.92, map: pTex })); pWall.frustumCulled = false; flat(pWall.material); group.add(pWall); }
  else { pWall.geometry.dispose(); pWall.geometry = geo; }
  // two bits of masking tape over the top corners of each, like the posters that were already up
  const tp = [], tn = [], ti = [];
  for (let i = 0; i < N; i++) {
    const n = profs[i], f = frameOf(n, 0.0085 + (i % 7) * 0.0004), hw = PSIZE[0] / 2, hh = PSIZE[1] / 2; let q = (Math.abs(Math.round((n.p[0] * 131 + n.p[1] * 71 + n.p[2] * 37) * 100)) % 9973) + 1; const rr = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; };
    for (const sg of [-1, 1]) {
      const a = sg * (-0.6 + rr() * 0.5), c = f.o.clone().addScaledVector(f.x, sg * (hw - 0.03)).addScaledVector(f.y, hh - 0.016), ax = f.x.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.y, Math.sin(a)), ay = f.y.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.x, -Math.sin(a)), b = tp.length / 3;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => { const p = c.clone().addScaledVector(ax, u * 0.055).addScaledVector(ay, v * 0.017); tp.push(p.x, p.y, p.z); tn.push(f.z.x, f.z.y, f.z.z); });
      ti.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(tp, 3)); tg.setAttribute('normal', new T.Float32BufferAttribute(tn, 3)); tg.setIndex(ti);
  if (!pTape) { pTape = new T.Mesh(tg, propMat({ tint: [0.86, 0.8, 0.58], rough: 0.25 })); pTape.frustumCulled = false; flat(pTape.material); group.add(pTape); }
  else { pTape.geometry.dispose(); pTape.geometry = tg; }
}
// the print is in your hand: from here it goes up the same way a note does
function holdProfile(o) {
  dropGhost(); placing = { img: o.img, name: o.name, age: o.age, job: o.job, likes: o.likes, roll: (0.05 + Math.random() * 0.035) * (Math.random() < 0.5 ? -1 : 1) };   // 3 to 5 degrees off straight, like the others
  const tex = new T.CanvasTexture(o.canvas); tex.colorSpace = T.SRGBColorSpace;
  ghost = new T.Mesh(new T.PlaneGeometry(PSIZE[0], PSIZE[1]), ghostMat(tex)); ghost.matrixAutoUpdate = false; ghost.visible = false; group.add(ghost);
  if (matchMedia('(pointer:fine)').matches) canvas.requestPointerLock?.();
}

// ---- what you are looking at: the nearest wall, floor, piece of furniture or pane of glass along the view
const dir = new Float32Array(3);
function aim() {
  const o = cam.position, d = cam.getWorldDirection(new T.Vector3());
  let best = REACH, hit = null;
  for (const b of boxes) {
    let t0 = 0, t1 = best, ax = -1, sg = 0;
    for (let a = 0; a < 3; a++) {
      const oa = a === 0 ? o.x : a === 1 ? o.y : o.z, da = a === 0 ? d.x : a === 1 ? d.y : d.z;
      if (Math.abs(da) < 1e-8) { if (oa < b.min[a] || oa > b.max[a]) { t0 = 1; t1 = 0; break; } continue; }
      let n = (b.min[a] - oa) / da, f = (b.max[a] - oa) / da, s = -1; if (n > f) { const k = n; n = f; f = k; s = 1; }
      if (n > t0) { t0 = n; ax = a; sg = s; } if (f < t1) t1 = f; if (t0 > t1) break;
    }
    if (t0 <= t1 && ax >= 0 && t0 < best && t0 > 0.05) { best = t0; const n = [0, 0, 0]; n[ax] = sg; hit = { p: [o.x + d.x * t0, o.y + d.y * t0, o.z + d.z * t0], n, b, ax }; }
  }
  if (d.y < -1e-4) {                                                               // the round glass top of the coffee table
    const t = (0.372 - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t;
    if (t > 0.05 && t < best && (x + 0.85) ** 2 + (z - 0.475) ** 2 < 0.66 * 0.66) hit = { p: [x, 0.372, z], n: [0, 1, 0] };
  }
  if (!hit) return null;
  // which way is "up" on the note: straight up on a wall; away from you on a floor, a table or a ceiling
  let u = [0, 1, 0]; if (Math.abs(hit.n[1]) > 0.5) { const l = Math.hypot(d.x, d.z) || 1; u = [d.x / l, 0, d.z / l]; }
  const roll = placing ? placing.roll || 0 : 0, c = Math.cos(roll), s = Math.sin(roll), N = hit.n, cr = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]];
  hit.u = [u[0] * c + cr[0] * s, u[1] * c + cr[1] * s, u[2] * c + cr[2] * s];
  // keep the whole sheet on the face it is going onto: no corner hanging past an edge into whatever is next to it, none through the floor
  if (hit.b) {
    const [w, h] = placing && placing.img ? PSIZE : [SIZE, SIZE], U = hit.u, X = [U[1] * N[2] - U[2] * N[1], U[2] * N[0] - U[0] * N[2], U[0] * N[1] - U[1] * N[0]], ext = [0, 0, 0];
    for (let a = 0; a < 3; a++) if (a !== hit.ax) {
      const e = Math.abs(X[a]) * w / 2 + Math.abs(U[a]) * h / 2; let lo = hit.b.min[a] + e, hi = hit.b.max[a] - e;
      // a wall is often several boxes side by side: where the same surface carries on past this box's edge, the sheet may cross it
      const on = v => { const q = hit.p.slice(); q[a] = v; q[hit.ax] -= N[hit.ax] * 0.01; return boxes.some(o => o !== hit.b && q[0] > o.min[0] && q[0] < o.max[0] && q[1] > o.min[1] && q[1] < o.max[1] && q[2] > o.min[2] && q[2] < o.max[2]); };
      if (hit.p[a] < lo && on(hit.p[a] - e)) lo = -1e9; if (hit.p[a] > hi && on(hit.p[a] + e)) hi = 1e9;
      if (a === 1) lo = Math.max(lo, (hit.p[2] > 3.6 ? -0.03 : 0) + e + 0.01);
      hit.p[a] = lo > hi && lo > -1e8 && hi < 1e8 ? (hit.b.min[a] + hit.b.max[a]) / 2 : Math.min(hi, Math.max(lo, hit.p[a])); ext[a] = Math.max(0.01, e - 0.02);
    }
    // and nothing may stick out of that face through the sheet (a sill, a pipe, a shelf): there is no room for it there
    const lo3 = [0, 0, 0], hi3 = [0, 0, 0]; for (let a = 0; a < 3; a++) { if (a === hit.ax) { const q = hit.p[a] + N[a] * 0.012, r = hit.p[a] + N[a] * 0.03; lo3[a] = Math.min(q, r); hi3[a] = Math.max(q, r); } else { lo3[a] = hit.p[a] - ext[a]; hi3[a] = hit.p[a] + ext[a]; } }
    hit.blocked = boxes.some(b => b !== hit.b && b.min[0] < hi3[0] && b.max[0] > lo3[0] && b.min[1] < hi3[1] && b.max[1] > lo3[1] && b.min[2] < hi3[2] && b.max[2] > lo3[2]);
    // posters keep clear of each other: nothing goes up over a dating profile, or within KEEP of its edge
    const clash = (q, qn, qw, qh) => { if (N[0] * qn[0] + N[1] * qn[1] + N[2] * qn[2] < 0.9) return false; const d = [hit.p[0] - q[0], hit.p[1] - q[1], hit.p[2] - q[2]], dot = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2]; return Math.abs(dot(N)) < 0.13 && Math.abs(dot(X)) < (w + qw) / 2 + KEEP && Math.abs(dot(U)) < (h + qh) / 2 + KEEP; };
    hit.blocked = hit.blocked || profs.some(q => clash(q.p, q.n, PSIZE[0], PSIZE[1])) || POSTED.some(q => clash(q.p, q.n, q.w, q.h));
    delete hit.b;
  }
  return hit;
}
// a note of YOURS that never reached the archive, in the middle of the view: that one you can still take down
function aimedNote(list = notes, reach = SIZE * 0.6) {
  if (list === notes && shared) return -1;
  const o = cam.position; let best = -1, bd = 2.2;
  list.forEach((n, i) => {
    if (list !== notes && n.id) return;
    const vx = n.p[0] - o.x, vy = n.p[1] - o.y, vz = n.p[2] - o.z, t = vx * dir[0] + vy * dir[1] + vz * dir[2]; if (t < 0.1 || t > bd) return;
    const px = vx - dir[0] * t, py = vy - dir[1] * t, pz = vz - dir[2] * t; if (px * px + py * py + pz * pz < reach ** 2) { best = i; bd = t; }
  });
  return best;
}

function ui() {
  const css = document.createElement('style'); css.textContent = `
    #pl-hint { position: fixed; left: 50%; bottom: 84px; transform: translateX(-50%); z-index: 4; display: none; font: 600 17px 'DM Sans', sans-serif; color: #fff; text-shadow: 0 2px 10px #000d, 0 1px 2px #000c; pointer-events: none; white-space: nowrap; }
    #pl-tips { position: fixed; inset: 0; z-index: 4; pointer-events: none; overflow: hidden; }
    .pl-tip { position: absolute; left: 0; top: 0; white-space: nowrap; font: 600 17px 'DM Sans', sans-serif; color: #fff; text-shadow: 0 2px 10px #000d, 0 1px 2px #000c; opacity: 0; transition: opacity .16s; will-change: transform; }
    .pl-tip.on { opacity: 1; }
    .pl-tip b, #pl-hint b { display: inline-block; min-width: 13px; text-align: center; font-weight: 700; font-size: 14px; line-height: 20px; border: 1.5px solid #fff; border-radius: 6px; padding: 0 6px; margin-right: 9px; box-shadow: 0 2px 10px #0009; text-shadow: none; vertical-align: 1px; }
    @media (pointer: fine) { #jb-hint { display: none !important; } }
    #pl-hint.on { display: block; }
    #pl-score { position: fixed; left: 50%; top: 96px; transform: translateX(-50%); z-index: 4; display: none; font: 500 15px 'DM Sans', sans-serif; color: #fff; background: #000a; border-radius: 999px; padding: 10px 20px; pointer-events: none; white-space: nowrap; font-variant-numeric: tabular-nums; }
    #pl-score.on { display: block; } #pl-score b { font-weight: 600; color: #ff8fc4; }
    #pl-pop { position: fixed; left: 50%; top: 30%; transform: translate(-50%, -50%); z-index: 4; opacity: 0; pointer-events: none; text-align: center; color: #fff; text-shadow: 0 2px 18px #000c; font: 600 64px/1 'DM Sans', sans-serif; }
    #pl-pop i { display: block; margin-top: 8px; font: 500 18px 'DM Sans', sans-serif; font-style: normal; }
    #pl-pop.on { animation: pl-pop 1.5s ease-out both; }
    @keyframes pl-pop { 0% { opacity: 0; transform: translate(-50%, -30%) scale(.7); } 12% { opacity: 1; transform: translate(-50%, -50%) scale(1); } 70% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -62%); } }
    #pl-dot { position: fixed; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1.5px #0007; z-index: 4; display: none; pointer-events: none; }
    #pl-dot.on { display: block; } #pl-dot.dart { width: 14px; height: 14px; margin: -7px; background: none; border: 2px solid #fff; box-sizing: border-box; }
    #pl-write { position: fixed; inset: 0; z-index: 6; display: none; place-items: center; background: #0008; }
    #pl-write.on { display: grid; }
    .pl-sheet { width: 280px; display: flex; flex-direction: column; gap: 12px; align-items: center; }
    .pl-note { width: 260px; height: 260px; box-sizing: border-box; padding: 44px 20px 20px; border: 0; outline: 0; resize: none; background: ${PAPER[0]}; color: #1b1a22; font: 600 26px/1.2 'DM Sans', sans-serif; text-align: center; box-shadow: 0 18px 40px #000a; rotate: -2deg; }
    .pl-note::placeholder { color: #1b1a2266; }
    .pl-row { display: flex; gap: 8px; align-items: center; }
    .pl-sw { width: 22px; height: 22px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; padding: 0; } .pl-sw.on { border-color: #fff; }
    .pl-go { font: 600 14px 'DM Sans', sans-serif; border: 0; border-radius: 999px; padding: 11px 20px; cursor: pointer; background: #efe9df; color: #14110d; margin-left: 10px; }
    .pl-x { font: 500 13px 'DM Sans', sans-serif; border: 0; background: none; color: #d9d2c6; cursor: pointer; text-decoration: underline; }`;
  document.head.appendChild(css);
  for (const id of ['pl-hint', 'pl-dot', 'pl-score', 'pl-pop']) { const e = document.createElement('div'); e.id = id; document.body.appendChild(e); }
  const w = document.createElement('div'); w.id = 'pl-write';
  w.innerHTML = `<form class="pl-sheet"><textarea class="pl-note" maxlength="70" placeholder="write something"></textarea>
    <div class="pl-row">${PAPER.map((c, i) => `<button type="button" class="pl-sw${i ? '' : ' on'}" data-c="${i}" style="background:${c}" aria-label="Paper colour ${i + 1}"></button>`).join('')}<button class="pl-go" type="submit">Stick it somewhere</button></div>
    <button type="button" class="pl-x">Never mind</button></form>`;
  document.body.appendChild(w);
  const ta = w.querySelector('textarea');
  w.querySelectorAll('.pl-sw').forEach(b => b.addEventListener('click', () => { colour = +b.dataset.c; w.querySelectorAll('.pl-sw').forEach(x => x.classList.toggle('on', x === b)); ta.style.background = PAPER[colour]; ta.focus(); }));
  w.querySelector('.pl-x').addEventListener('click', closeWriter);
  w.querySelector('form').addEventListener('submit', e => {
    e.preventDefault(); const t = ta.value.replace(/\s+/g, ' ').trim().slice(0, 70); if (!t) { ta.focus(); return; }
    closeWriter(); placing = { t, c: colour, roll: (Math.random() - 0.5) * 0.24 };        // how crooked it hangs is decided once, not on every frame
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; paper(cv.getContext('2d'), t, colour, 0, 0, 256); const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    ghost = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE), ghostMat(tex)); ghost.matrixAutoUpdate = false; ghost.visible = false; group.add(ghost);
    if (matchMedia('(pointer:fine)').matches) canvas.requestPointerLock?.();
  });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); w.querySelector('form').requestSubmit(); } });
}
function openWriter() { writing = true; keys.clear(); document.exitPointerLock?.(); const w = $('pl-write'), ta = w.querySelector('textarea'); w.classList.add('on'); ta.value = ''; setTimeout(() => ta.focus(), 30); }
function closeWriter() { writing = false; $('pl-write').classList.remove('on'); }
function dropGhost() { if (ghost) { group.remove(ghost); ghost.geometry.dispose(); ghost.material.uniforms.uMap.value.dispose(); ghost.material.dispose(); ghost = null; } placing = null; }
function stick() {
  const h = aim(); if (!placing || !h || h.blocked) return;
  if (placing.img) {                                                                // a dating profile
    const n = { img: placing.img, name: placing.name, age: placing.age || '', job: placing.job || '', likes: placing.likes || '', p: h.p.map(v => +v.toFixed(3)), n: h.n, u: h.u.map(v => +v.toFixed(3)) };
    profs.unshift(n); profs = profs.slice(0, PMAX); saveP(); dropGhost(); redrawP(); pushP(n); return;
  }
  const n = { t: placing.t, c: placing.c, p: h.p.map(v => +v.toFixed(3)), n: h.n, u: h.u.map(v => +v.toFixed(3)) };
  notes.unshift(n); notes = notes.slice(0, MAX); saveLocal(); dropGhost(); redraw(); push(n); if (Net) Net.sendNote(n);
}

// ---------------------------------------------------------------------------------------------- sitting
// where you can sit: x, z, seat height, and where you stand up to
const SEATS = [
  ...[0, 1, 2].map(i => ({ x: -2.52 + i * 1.115 + 0.55, z: -1.34, y: 0.5, out: [0, 0.62] })),   // sofa
  { x: 1.4, z: -0.75, y: 0.5, out: [0, 1.25] },                                                // chaise
  { x: 3.0, z: 1.05, y: 0.4, out: [-0.72, 0] },                                                // leather chair
  { x: 4.62, z: 0.65, y: 0.5, out: [-0.66, 0] }, { x: 4.62, z: 1.8, y: 0.5, out: [-0.66, 0] },   // bench pads
];
let sit = null, sitT = 0, nearSeat = null;
function stand() { if (!sit) return; player.pos.x = sit.x + sit.out[0]; player.pos.z = sit.z + sit.out[1]; sit = null; }
export const sitAt = () => (sit ? { x: sit.x, z: sit.z, eye: sit.y + 0.74 } : null);

// ---------------------------------------------------------------------------------------------- darts
// A real-size board (451 mm across) on the right wall, over the bench, in her colours, her logo as the bull. E near it starts a
// round of three; the ring in the middle of the view is your hand, it never holds quite still; click throws.
const BK = 2;                                            // the board is twice regulation size; scoring scales with it
const BOARD = { x: 4.965, y: 1.78, z: 2.6, r: 0.2255 * BK }, ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5], BEST = 'sdweb:slaydarts';
let darts = null, dartMeshes = [], flying = null, nearBoard = false, best = 0, sway = [0, 0], held = null, heldT = 0;
const LENS = 1 / (1 - 0.103 * 1.31);   // main.js's lens magnifies the middle of the picture by this much; the aiming ring has to follow it
function boardTexture(logo) {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), c = S / 2, mm = S / 2 / 250;   // 250 mm = the edge of the picture
  g.fillStyle = '#f4ecdf'; g.beginPath(); g.arc(c, c, 250 * mm, 0, 7); g.fill();       // no dark rim: cream right to the edge
  if (logo) g.drawImage(logo, c - 248 * mm, c - 248 * mm, 496 * mm, 496 * mm);         // her circle-$ mark, edge to edge
  g.strokeStyle = 'rgba(20,16,18,.2)'; g.lineWidth = 1 * mm;                          // the scoring wires, faint: it still plays as a real board
  for (const r of [6.35, 15.9, 99, 107, 162, 170]) { g.beginPath(); g.arc(c, c, r * mm, 0, 7); g.stroke(); }
  for (let i = 0; i < 20; i++) { const a = -Math.PI / 2 + (i - 0.5) * Math.PI / 10; g.beginPath(); g.moveTo(c + Math.cos(a) * 15.9 * mm, c + Math.sin(a) * 15.9 * mm); g.lineTo(c + Math.cos(a) * 170 * mm, c + Math.sin(a) * 170 * mm); g.stroke(); }
  g.font = `700 ${22 * mm}px 'DM Sans', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5 * mm; g.strokeStyle = 'rgba(244,236,223,.9)'; g.fillStyle = '#1b1418';
  ORDER.forEach((n, i) => { const a = -Math.PI / 2 + i * Math.PI / 10, x = c + Math.cos(a) * 190 * mm, y = c + Math.sin(a) * 190 * mm; g.strokeText(n, x, y); g.fillText(n, x, y); });   // so you can still tell the number
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function makeBoard() {
  const img = new Image(); img.src = './tex/slayyyter-logo.png';
  const face = new T.Mesh(new T.CircleGeometry(0.25 * BK, 72), propMat({ tint: [1, 1, 1], rough: 0.8, map: boardTexture(null) }));
  face.position.set(BOARD.x, BOARD.y, BOARD.z); face.rotation.y = -Math.PI / 2; group.add(face);
  const back = new T.Mesh(new T.CylinderGeometry(0.25 * BK, 0.25 * BK, 0.03, 72), propMat({ tint: [0.82, 0.78, 0.72], rough: 0.8 })); back.position.set(BOARD.x + 0.016, BOARD.y, BOARD.z); back.rotation.z = Math.PI / 2; group.add(back);
  const paint = () => { const old = face.material.uniforms.uMap.value; face.material.uniforms.uMap.value = boardTexture(img.complete && img.naturalWidth ? img : null); old.dispose(); };
  img.onload = paint; if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
}
function dartMesh() {
  const o = new T.Group(), g = new T.Group(), body = propMat({ tint: [0.75, 0.75, 0.78], rough: 0.25 }), pink = propMat({ tint: [1.0, 0.25, 0.55], rough: 0.6 }); pink.side = T.DoubleSide;
  const tip = new T.Mesh(new T.ConeGeometry(0.004, 0.03, 8), body); tip.rotation.z = Math.PI / 2; tip.position.x = -0.015; g.add(tip);        // points along -x
  const sh = new T.Mesh(new T.CylinderGeometry(0.0045, 0.003, 0.11, 8), body); sh.rotation.z = Math.PI / 2; sh.position.x = 0.055; g.add(sh);
  for (const r of [0, Math.PI / 2]) { const f = new T.Mesh(new T.PlaneGeometry(0.045, 0.04), pink); f.position.x = 0.125; f.rotation.x = r; g.add(f); }
  g.rotation.y = Math.PI; o.add(g); return o;                                        // turned round: the board is on the +x wall
}
function scoreAt(y, z) {                                                             // seen from the room, +z is on your RIGHT
  const dy = y - BOARD.y, dz = z - BOARD.z, r = Math.hypot(dy, dz) * 1000 / BK; if (r > 170) return { s: 0, label: 'miss' };
  if (r <= 6.35) return { s: 50, label: 'BULL' }; if (r <= 15.9) return { s: 25, label: '25' };
  let a = Math.atan2(dz, dy); if (a < 0) a += Math.PI * 2;                           // clockwise from the top
  const n = ORDER[Math.floor((a + Math.PI / 20) / (Math.PI / 10)) % 20];
  return r >= 162 ? { s: n * 2, label: 'D' + n } : r >= 99 && r <= 107 ? { s: n * 3, label: 'T' + n } : { s: n, label: '' + n };
}
// the shot, called out big for a moment
function pop(h) { const e = $('pl-pop'); if (!e) return; e.innerHTML = h.s ? `<b>${h.label}</b><i>${h.s} point${h.s === 1 ? '' : 's'}</i>` : '<b>Miss</b>'; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
function startDarts() { clearDarts(); darts = { thrown: [], done: false }; if (!held) { held = dartMesh(); held.scale.setScalar(1.5); group.add(held); } heldT = 1; if (matchMedia('(pointer:fine)').matches) canvas.requestPointerLock?.(); }
function clearDarts() { dartMeshes.forEach(m => group.remove(m)); dartMeshes = []; flying = null; }
function stopDarts() { darts = null; clearDarts(); if (held) held.visible = false; }
// the dart in your hand: bottom right of the view, pointing at the board, never quite still
const hq = { a: null, b: null, e: null };
function holdDart(time, dt) {
  if (!held) return; heldT = Math.min(1, heldT + dt / 0.35);                         // 0 just after a throw: the next dart comes up from below
  held.visible = !!darts && !darts.done; if (!held.visible) return;
  if (!hq.a) { hq.a = new T.Quaternion(); hq.b = new T.Vector3(); hq.e = new T.Euler(); }
  const rise = 1 - heldT, bob = Math.sin(time * 1.7) * 0.006, drift = Math.sin(time * 1.1 + 1) * 0.005;
  hq.b.set(0.2 + drift + sway[0] * 0.5, -0.16 + bob - rise * 0.22 + sway[1] * 0.5, -0.44).applyQuaternion(cam.quaternion).add(cam.position); held.position.copy(hq.b);
  hq.e.set(Math.sin(time * 0.9) * 0.05, Math.PI / 2 + 0.16 + Math.sin(time * 1.3) * 0.02, 0.2 + Math.sin(time * 1.7 + 0.6) * 0.03 - rise * 0.5, 'YZX');
  held.quaternion.copy(cam.quaternion).multiply(hq.a.setFromEuler(hq.e));
}
function throwDart() {
  if (!darts || flying) return; if (darts.done) { startDarts(); return; }
  const d = cam.getWorldDirection(new T.Vector3()), right = new T.Vector3().crossVectors(d, new T.Vector3(0, 1, 0)).normalize(), up = new T.Vector3().crossVectors(right, d);
  d.addScaledVector(right, sway[0]).addScaledVector(up, sway[1]).normalize();          // it goes exactly where the ring is
  if (d.x < 0.05) return;                                                            // not facing the wall
  const t = (BOARD.x - 0.004 - cam.position.x) / d.x, to = cam.position.clone().addScaledVector(d, t), from = held ? held.position.clone() : cam.position.clone().addScaledVector(right, 0.18).addScaledVector(up, -0.16);
  heldT = 0; const m = dartMesh(); group.add(m); dartMeshes.push(m); flying = { m, from, to, t: 0, dur: Math.min(0.5, 0.16 + t * 0.07) };
}
function flyDart(dt) {
  if (!flying) return; const f = flying; f.t = Math.min(1, f.t + dt / f.dur);
  const p = f.from.clone().lerp(f.to, f.t); p.y += Math.sin(f.t * Math.PI) * 0.07; f.m.position.copy(p);
  f.m.rotation.set(f.t * 6, 0, (1 - f.t) * 0.25);
  if (f.t < 1) return;
  f.m.rotation.set(Math.random() * 3, (Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.2 + 0.08); flying = null;
  if (!darts) return; darts.thrown.push(scoreAt(f.to.y, f.to.z)); pop(darts.thrown[darts.thrown.length - 1]);
  if (darts.thrown.length === 3) { darts.done = true; const sum = darts.thrown.reduce((a, h) => a + h.s, 0); if (sum > best) { best = sum; try { localStorage.setItem(BEST, String(best)); } catch (e) {} } }
}

// ---------------------------------------------------------------------------------------------- the mess
// Set dressing: crushed beer cans around the room, and on the glass coffee table a few lines of white powder,
// a half-open baggie, a card and a rolled note. All small viewer-only shapes; nothing here is baked.
function litter() {
  let s = 31337; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const cans = [[0.75, 0.2, 0.12], [0.8, 0.8, 0.82], [0.1, 0.25, 0.6], [0.85, 0.7, 0.1]].map(t => propMat({ tint: t, rough: 0.28 }));
  const canGeo = (crush) => { const g = new T.CylinderGeometry(0.033, 0.033, 0.122, 14, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - crush * Math.exp(-(y * y) / 0.0012) * (0.55 + 0.25 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3 + crush * 9)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (k * 0.6 + 0.4)); p.setY(i, y * (1 - crush * 0.32)); }
    g.computeVertexNormals(); return g; };
  // [x, z, on the floor (0) or a height] : by the sofa, under the table, by the chair and bench, near the jukebox and the tree
  const spots = [[-2.7, -0.55], [-1.55, -0.72], [-0.2, -0.78], [0.45, 0.62], [-1.35, 1.45], [-0.35, 1.52], [2.05, 0.35], [3.2, 1.75], [3.95, 2.3], [3.5, -0.2], [-3.4, 0.9], [-3.9, -0.6], [1.3, 2.4], [-2.4, 2.6], [4.1, -1.9], [-0.9, -0.2]];
  spots.forEach(([x, z], i) => { const m = new T.Mesh(canGeo(0.55 + r() * 0.4), cans[i % cans.length]); m.position.set(x, 0.028, z); m.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.2, 0, r() * 6.28); m.scale.set(1, 1, 0.62); group.add(m); });
  for (const [x, z, c] of [[-1.22, 0.3, 1], [-0.62, 0.12, 0]]) { const m = new T.Mesh(canGeo(c ? 0.25 : 0), cans[c ? 0 : 1]); m.position.set(x, 0.371 + 0.061 * (c ? 0.92 : 1), z); m.rotation.y = r() * 6; group.add(m); }   // two still standing on the table
  // the table: powder
  const white = propMat({ tint: [0.93, 0.93, 0.92], rough: 0.95 }), Y = 0.3725, add = (geo, mat, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.set(sx, sy, sz); group.add(m); return m; };
  const card = add(new T.BoxGeometry(0.2, 0.004, 0.14), propMat({ tint: [0.02, 0.02, 0.025], rough: 0.08 }), -1.02, Y + 0.002, 0.62, 0.35);   // a little black mirror
  for (let k = 0; k < 4; k++) { const len = 0.07 + r() * 0.02, a = 0.35 + (r() - 0.5) * 0.08, ox = -0.045 + k * 0.03; add(new T.BoxGeometry(len, 0.0022, 0.0065), white, -1.02 + Math.cos(a) * 0 + ox * Math.cos(a + 1.57), Y + 0.0052, 0.62 - ox * Math.sin(a + 1.57), a + 1.57); }
  for (let k = 0; k < 26; k++) add(new T.SphereGeometry(0.0022 + r() * 0.002, 5, 4), white, -1.02 + (r() - 0.5) * 0.17, Y + 0.0045, 0.62 + (r() - 0.5) * 0.11, 0, 1, 0.4, 1);   // crumbs
  add(new T.BoxGeometry(0.086, 0.0012, 0.054), propMat({ tint: [0.75, 0.6, 0.15], rough: 0.3 }), -0.95, Y + 0.0048, 0.57, -0.5);                                             // a bank card
  const note = add(new T.CylinderGeometry(0.0045, 0.0045, 0.075, 10, 1, true), propMat({ tint: [0.42, 0.5, 0.38], rough: 0.8 }), -1.1, Y + 0.0085, 0.7, 0); note.rotation.set(Math.PI / 2, 0, 1.1); note.material.side = T.DoubleSide;
  // the baggie, half open, some of it out on the glass
  add(new T.BoxGeometry(0.042, 0.004, 0.058), propMat({ tint: [0.78, 0.8, 0.84], rough: 0.12 }), -0.78, Y + 0.002, 0.78, 0.9);
  add(new T.SphereGeometry(0.014, 10, 6), white, -0.775, Y + 0.004, 0.775, 0, 1, 0.3, 1.2); add(new T.SphereGeometry(0.02, 10, 6), white, -0.815, Y + 0.002, 0.745, 0.4, 1.3, 0.16, 0.9);
  for (let k = 0; k < 14; k++) add(new T.SphereGeometry(0.002 + r() * 0.002, 5, 4), white, -0.82 + (r() - 0.5) * 0.07, Y + 0.001, 0.74 + (r() - 0.5) * 0.06, 0, 1, 0.4, 1);
}

// ---------------------------------------------------------------------------------------------- the print-outs
// Six of the Singles photos, printed on cheap paper and stuck up by hand: two on the mirror, two on the inside of
// the window, two out in the alley. Each sheet is a little grid that curls off the surface, hangs a few degrees
// crooked, has its own stains and fold, some have a corner torn off, and each is held by two bits of tape.
function pasteups() {
  let s = 90210; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const W = 0.69, H = 0.882, tape = propMat({ tint: [0.86, 0.8, 0.58], rough: 0.25 }), blank = propMat({ tint: [0.8, 0.78, 0.72], rough: 0.9 });
  // [file, x, y, z, facing (0 = +z, PI = -z), torn corner?]
  const E = Math.PI / 2;                                                                                       // facing: 0 = +z, PI = -z, E = +x, -E = -x
  const sheets = [['hugo', 2.5, 2.2, -3.487, 0, 0], ['sandi', 3.12, 1.25, -3.485, 0, 1],                       // both on the left of the mirror, one high, one low
    ['john', -2.35, 1.5, 3.493, Math.PI, 1], ['masami', 0.42, 1.78, 3.493, Math.PI, 0],                           // on the window, inside
    ['adena', 4.99, 1.6, 0.95, -E, 0], ['ally', 4.99, 2.2, -0.02, -E, 1], ['sisson', 4.99, 2.26, 1.73, -E, 0], ['jay', 4.99, 1.25, -0.05, -E, 1],   // all four on the dart board wall: two at eye level, two above
    ['cherie', -3.4, 1.4, 3.587, 0, 1], ['christine', 3.62, 1.62, 3.587, 0, 0],                                   // flyers on the outside of the window glass
    ['claudine', 1.32, 1.5, 7.493, Math.PI, 1], ['clarke', 6.3, 1.55, 3.908, 0, 0],
    ['thomas', 2.05, 2.08, 7.493, Math.PI, 0], ['tyler', 2.1, 1.14, 7.493, Math.PI, 0]];                            // Eric's co-founders, one over the other beside the photo backdrop                              // in the alley: by the exit door, and on our own wall
  for (const [name, x, y, z, face, torn] of sheets) {
    POSTED.push({ p: [x, y, z], n: [Math.round(Math.sin(face)), 0, Math.round(Math.cos(face))], w: W, h: H });
    // the print: off-white paper, the photo a bit washed out, then what time did to it
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 328; const g = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const seed = r(), paint = img => {
      let q = Math.floor(seed * 1e6); const rr = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; };
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#ece6d8'; g.fillRect(0, 0, 256, 328);
      if (img) { g.drawImage(img, 0, 0, 256, 328); g.fillStyle = 'rgba(236,226,200,.2)'; g.fillRect(0, 0, 256, 328); }             // the photo runs to the paper's edge (no white border); toner running low
      for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(255,255,255,${0.05 + rr() * 0.07})`; g.fillRect(0, rr() * 328, 256, 1 + rr() * 2); }   // printer banding
      const ed = g.createRadialGradient(128, 164, 90, 128, 164, 215); ed.addColorStop(0, 'rgba(120,90,30,0)'); ed.addColorStop(1, 'rgba(120,90,30,.28)'); g.fillStyle = ed; g.fillRect(0, 0, 256, 328);   // yellowed edges
      const fy = 120 + rr() * 90; g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, fy, 256, 1.5); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, fy + 1.5, 256, 1);                              // it was folded once
      const sx = 40 + rr() * 170, sy = 40 + rr() * 240, sr = 16 + rr() * 22; g.strokeStyle = 'rgba(110,70,20,.33)'; g.lineWidth = 2.5; g.beginPath(); g.arc(sx, sy, sr, rr() * 6, rr() * 6 + 4.6); g.stroke(); g.fillStyle = 'rgba(110,70,20,.07)'; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill();   // a cup ring
      for (let k = 0; k < 3; k++) { g.fillStyle = `rgba(60,45,25,${0.08 + rr() * 0.1})`; g.beginPath(); g.ellipse(rr() * 256, rr() * 328, 6 + rr() * 22, 4 + rr() * 12, rr() * 3, 0, 7); g.fill(); }   // water and grime
      for (let k = 0; k < 140; k++) { g.fillStyle = `rgba(30,25,20,${rr() * 0.25})`; g.fillRect(rr() * 256, rr() * 328, 1, 1); }                                                                    // specks
      tex.needsUpdate = true;
    };
    paint(null); const im = new Image(); im.onload = () => paint(im); im.src = new URL(`../dating/${name}.jpg`, import.meta.url).href;
    // the sheet: flat where the tape holds it at the top, lifting toward the bottom corners, with a ripple
    const NX = 7, NY = 9, pos = [], uv = [], ix = [], a1 = 0.006 + r() * 0.01, a2 = 0.006 + r() * 0.012, ph = r() * 6, tc = r() < 0.5 ? 0 : 1, td = 0.2 + r() * 0.12;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v = j / NY, low = 1 - v; pos.push((u - 0.5) * W, (v - 0.5) * H, 0.002 + low * low * ((1 - u) * (1 - u) * a1 + u * u * a2) + Math.sin(u * 5 + ph) * 0.0015 * low + Math.sin(v * 7 + ph) * 0.001); uv.push(u, v); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const u = (i + 0.5) / NX, v = (j + 0.5) / NY; if (torn && (tc ? 1 - u : u) + v * 0.9 < td + Math.sin(i * 3.1 + j * 1.7) * 0.05) continue;       // the torn-off corner
      const a = j * (NX + 1) + i; ix.push(a, a + 1, a + NX + 2, a, a + NX + 2, a + NX + 1);
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
    const grp = new T.Group(); grp.position.set(x, y, z); grp.rotation.set(0, face, (0.052 + r() * 0.035) * (r() < 0.5 ? -1 : 1)); group.add(grp);       // 3 to 5 degrees off straight
    grp.add(new T.Mesh(geo, propMat({ tint: [1, 1, 1], rough: 0.92, map: tex })));
    const back = new T.Mesh(geo, blank); back.rotation.y = Math.PI; back.scale.x = -1; back.material.side = T.DoubleSide; back.position.z = -0.0005; grp.add(back);   // the plain back (you see it through the window from outside)
    for (const sgn of [-1, 1]) { const t = new T.Mesh(new T.PlaneGeometry(0.11, 0.034), tape); t.position.set(sgn * (W / 2 - 0.03), H / 2 - 0.016, 0.0045); t.rotation.z = sgn * (-0.6 + r() * 0.5); grp.add(t); }
  }
}

// ---------------------------------------------------------------------------------------------- the way out
// the door has swung open: the view goes white, and the page that holds the room (if there is one) takes over
function leaveRoom() {
  let f = $('pl-fade'); if (!f) { f = document.createElement('div'); f.id = 'pl-fade'; f.style.cssText = 'position:fixed;inset:0;z-index:9;background:#fff;opacity:0;transition:opacity .7s;pointer-events:none'; document.body.appendChild(f); }
  requestAnimationFrame(() => { f.style.opacity = '1'; });
  setTimeout(() => {
    if (parent !== window) { try { parent.postMessage({ type: 'slay3d-exit' }, location.origin); } catch (e) {} }
    setTimeout(() => { Door.reset(); f.style.opacity = '0'; }, parent !== window ? 1500 : 600);      // on its own there is nowhere to go: the door shuts again
  }, 750);
}

// ---------------------------------------------------------------------------------------------- wiring
export function init(o) {
  ({ THREE: T, camera: cam, canvas, player, keys, propMat, boxes } = o); busy = o.busy || (() => false);
  boxes = boxes.filter(b => !b.proxy).concat(o.colliders || []);
  group = new T.Group(); o.scene.add(group); signHost = new T.Group(); (o.transparent || o.scene).add(signHost); tipS = new T.Vector3();
  // the pad on the coffee table, and a pen beside it
  const pad = new T.Mesh(new T.BoxGeometry(0.11, 0.022, 0.11), propMat({ tint: [1.0, 0.82, 0.16], rough: 0.85 })); pad.position.set(PAD[0], PAD[1] + 0.011, PAD[2]); pad.rotation.y = 0.3; group.add(pad);
  const pen = new T.Mesh(new T.CylinderGeometry(0.005, 0.005, 0.14, 8), propMat({ tint: [0.03, 0.03, 0.04], rough: 0.35 })); pen.position.set(PAD[0] + 0.12, PAD[1] + 0.005, PAD[2] - 0.02); pen.rotation.set(Math.PI / 2, 0, 0.7); group.add(pen);
  Door.init({ THREE: T, camera: cam, propMat, scene: o.scene, transparent: o.transparent, onExit: leaveRoom, lowPower: o.lowPower });
  // the laptop on the blue side table: a base, a lid leaning back, a lit screen facing the room
  { const dark = propMat({ tint: [0.07, 0.07, 0.08], rough: 0.4 });
    const lap = new T.Group(); lap.position.set(LAPTOP.x, LAPTOP.y, LAPTOP.z); lap.rotation.y = Math.PI; group.add(lap);   // turned so the screen faces the couch
    const base = new T.Mesh(new T.BoxGeometry(0.3, 0.016, 0.21), dark); base.position.set(0, 0.008, 0.02); lap.add(base);
    const lid = new T.Group(); lid.position.set(0, 0.016, -0.085); lid.rotation.x = -0.3; lap.add(lid);
    const back = new T.Mesh(new T.BoxGeometry(0.3, 0.2, 0.008), dark); back.position.set(0, 0.1, 0); lid.add(back);
    { // her wordmark on the back of the lid (tex/slayyyter-wordmark.png: its white ground is keyed out, the cyan kept, on a panel the lid's colour)
      const lc = document.createElement('canvas'); lc.width = 600; lc.height = 400; const lg = lc.getContext('2d', { willReadFrequently: true }), lt = new T.CanvasTexture(lc); lt.colorSpace = T.SRGBColorSpace; lt.anisotropy = 8;
      lg.fillStyle = '#17171a'; lg.fillRect(0, 0, 600, 400);
      const wm = new Image(); wm.onload = () => {
        const w = 440, h = Math.round(w * wm.naturalHeight / wm.naturalWidth), t = document.createElement('canvas'); t.width = w; t.height = h; const tg = t.getContext('2d', { willReadFrequently: true }); tg.drawImage(wm, 0, 0, w, h);
        try { const d = tg.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const k = Math.min(1, (255 - Math.min(a[i], a[i + 1], a[i + 2])) / 150); a[i + 3] = Math.round(255 * k); } tg.putImageData(d, 0, 0); lg.drawImage(t, (600 - w) / 2, (400 - h) / 2); lt.needsUpdate = true; } catch (e) {}
      }; wm.src = new URL('../tex/slayyyter-wordmark.png', import.meta.url).href;
      const deco = new T.Mesh(new T.PlaneGeometry(0.296, 0.196), propMat({ tint: [1, 1, 1], rough: 0.4, map: lt })); deco.position.set(0, 0.1, -0.0046); deco.rotation.y = Math.PI; lid.add(deco); }
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const g = cv.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 160); sky.addColorStop(0, '#2a6fd6'); sky.addColorStop(1, '#ff8fc4'); g.fillStyle = sky; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#1f4fbf'; g.fillRect(0, 144, 256, 16); g.fillStyle = '#3aa03a'; g.fillRect(0, 144, 44, 16);
    for (let i = 0; i < 5; i++) { g.fillStyle = ['#ffe45c', '#fff', '#e0182d', '#9ad8ff', '#ff8fc4'][i]; g.fillRect(12, 10 + i * 26, 16, 16); }
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const scr = new T.Mesh(new T.PlaneGeometry(0.28, 0.175), propMat({ emi: [1.5, 1.5, 1.6], map: tex })); scr.position.set(0, 0.1, 0.0045); lid.add(scr); }
  import('./net.js').then(m => m.init({ THREE: T, scene: o.scene, camera: cam, player, propMat, config: { url: ARCHIVE.url, key: ARCHIVE.key, room: 'slay-room' }, getSit: () => sit, onJuke: o.juke && o.juke.on, getJuke: o.juke && o.juke.get,
    onNote: n => { if (!ok(n) || notes.some(q => q.t === n.t && q.p.join() === n.p.join())) return; notes.unshift({ ...n, id: n.id || -1 }); notes = notes.slice(0, MAX); redraw(); } }).then(() => { Net = m; })).catch(e => console.warn('net', e));
  import('./arcade.js').then(m => { m.init({ THREE: T, scene: o.scene, camera: cam, propMat, onOpen: () => { keys.clear(); document.exitPointerLock?.(); } }); Arcade = m; }).catch(e => console.warn('arcade', e));
  import('./booth.js').then(m => { m.init({ THREE: T, scene: o.scene, camera: cam, propMat, onOpen: () => { keys.clear(); document.exitPointerLock?.(); }, onDone: holdProfile }); Booth = m; }).catch(e => console.warn('booth', e));
  import('./laptop.js').then(m => { Laptop = m; m.init({ getNotes: () => notes, getProfiles: () => profs, removeProfile, paper: PAPER, onOpen: () => { keys.clear(); document.exitPointerLock?.(); } }); }).catch(e => console.warn('laptop', e));
  litter(); pasteups();
  makeBoard(); try { best = +localStorage.getItem(BEST) || 0; } catch (e) {}
  ui(); notes = local().slice(0, MAX); redraw(); pull();
  profs = localP().slice(0, PMAX); redrawP(); pullP(); watchP();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);
  canvas.addEventListener('mousedown', e => { if (placing && e.button === 2) { dropGhost(); return; } if (document.pointerLockElement !== canvas || e.button !== 0) return; if (placing) stick(); else if (darts) throwDart(); });   // right click: never mind
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') return; if (placing) stick(); else if (darts) throwDart(); });
}
// returns true when the key was ours (main.js then leaves it alone)
export function key(e, active) {
  if ((Laptop && Laptop.isOpen()) || (Arcade && Arcade.isOpen()) || (Booth && Booth.isOpen())) return true;                                        // the laptop has the keyboard
  if (writing) { if (e.code === 'Escape') closeWriter(); return true; }
  if (!active || busy()) return false;
  if (placing) { if (e.code === 'Escape') { dropGhost(); return true; } return false; }
  if (darts) { if (e.code === 'KeyE') { stopDarts(); return true; } return false; }
  if (sit) { if (e.code === 'KeyF' || ((e.code === 'KeyW' || e.code === 'KeyS' || e.code === 'KeyA' || e.code === 'KeyD') && sitT > 0.5)) { stand(); return e.code === 'KeyF'; } return false; }
  if (e.code === 'KeyE' && nearDoor) { Door.push(); document.exitPointerLock?.(); return true; }
  if (e.code === 'KeyE' && nearArcade >= 0 && Arcade) { Arcade.open(nearArcade); return true; }
  if (e.code === 'KeyE' && nearLaptop && Laptop) { Laptop.open(); return true; }
  if (e.code === 'KeyE' && nearBooth && Booth) { Booth.open(); return true; }
  if (e.code === 'KeyE' && nearPad) { openWriter(); return true; }
  if (e.code === 'KeyE' && nearBoard) { startDarts(); return true; }
  if (e.code === 'KeyF' && nearSeat) { sit = nearSeat; sitT = 0; keys.clear(); player.vel.set(0, 0, 0); return true; }
  if (e.code === 'KeyX' && aimed >= 0) { notes.splice(aimed, 1); saveLocal(); redraw(); return true; }
  if (e.code === 'KeyX' && aimedP >= 0) { profs.splice(aimedP, 1); saveP(); redrawP(); return true; }
  return false;
}
export const setSteam = v => Door.setSteam(v), steamOn = () => Door.steamOn();
export const boothOpen = () => !!(Booth && Booth.isOpen());
export const panelOpen = () => !!(Booth && Booth.isOpen()) || !!(Laptop && Laptop.isOpen()) || !!(Arcade && Arcade.isOpen());
export const isOpen = () => writing || !!(Laptop && Laptop.isOpen()) || !!(Arcade && Arcade.isOpen()) || !!(Booth && Booth.isOpen());
export const selfAvatar = () => (Net && Net.selfAvatar ? Net.selfAvatar() : null);
export const people = () => (Net ? Net.people() : null);
export const sendJuke = p => { if (Net && Net.sendJuke) Net.sendJuke(p); };
export const state = () => ({ shared, notes: notes.length, pShared, profiles: profs.length, nearBooth, placing: !!placing, darts: darts && { thrown: darts.thrown, done: darts.done }, best, nearBoard });

// THE PROMPTS ARE LETTERING IN THE ROOM: white letters with real thickness, standing at a fixed spot by the thing they
// belong to. They do not turn with the camera. One on a wall faces out of the wall; a free-standing one picks the
// compass direction nearest to you at the moment it appears and then stays put (both its sides read correctly).
const signs = new Map(); let signHost = null;
function makeSign(key, label) {
  const H = 144, F = "600 90px 'DM Sans', sans-serif", KF = "700 68px 'DM Sans', sans-serif", m0 = document.createElement('canvas').getContext('2d');
  m0.font = F; const lw = m0.measureText(label).width; m0.font = KF; const kw = Math.max(82, m0.measureText(key).width + 44), W = Math.ceil(kw + 34 + lw + 44);
  const draw = soft => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.textBaseline = 'middle';
    if (soft) { g.shadowColor = '#000'; g.shadowBlur = 20; }
    g.fillStyle = g.strokeStyle = soft ? '#000' : '#fff'; g.lineWidth = soft ? 16 : 7; g.beginPath(); g.roundRect(20, 30, kw, 84, 20); g.stroke();
    g.font = KF; g.textAlign = 'center'; g.fillText(key, 20 + kw / 2, 76); g.font = F; g.textAlign = 'left'; g.fillText(label, 20 + kw + 34, 75); if (soft) { g.lineWidth = 12; g.strokeText(label, 20 + kw + 34, 75); g.fillText(label, 20 + kw + 34, 75); }
    const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; };
  const w = W * 0.15 / H, h = 0.15, N = 9, D = 0.016, pos = [], uv = [], sh = [], ix = [];
  const face = (z, flip, s) => { const b = pos.length / 3, x = flip ? -1 : 1; pos.push(-w / 2 * x, -h / 2, z, w / 2 * x, -h / 2, z, w / 2 * x, h / 2, z, -w / 2 * x, h / 2, z); uv.push(0, 0, 1, 0, 1, 1, 0, 1); sh.push(s, s, s, s); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (let k = N; k >= 1; k--) { const z = D * (k / N), s = k === N ? 1 : 0.16 + 0.2 * k / N; face(z, false, s); face(-z, true, s); }          // two stacks back to back: the outermost layer of each is the white face
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setAttribute('aShade', new T.Float32BufferAttribute(sh, 1)); geo.setIndex(ix);
  const vs = 'attribute float aShade; varying vec2 vUv; varying float vS; void main(){ vUv = uv; vS = aShade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const letters = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { uMap: { value: draw(false) } }, vertexShader: vs,
    fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying float vS; void main(){ if (texture2D(uMap, vUv).a < .5) discard; gl_FragColor = vec4(vec3(1.75 * vS), 1.); }' }));
  const halo = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ uniforms: { uMap: { value: draw(true) } }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; void main(){ gl_FragColor = vec4(0., 0., 0., texture2D(uMap, vec2(gl_FrontFacing ? vUv.x : 1. - vUv.x, vUv.y)).a * .78); }' }));   // a soft shadow sandwiched in the middle, so the white reads against a bright wall
  halo.renderOrder = 4; letters.renderOrder = 5;
  const grp = new T.Group(); grp.add(halo, letters); grp.visible = false; grp.matrixAutoUpdate = false; signHost.add(grp);
  return { grp, k: 0, on: false, yaw: 0 };
}
function showTips(tips) {
  if (!signHost) return;
  const live = new Set();
  for (const [key, label, at, facing] of tips) {
    const id = key + label; live.add(id); let sg = signs.get(id); if (!sg) { sg = makeSign(key, label); signs.set(id, sg); }
    if (!sg.on) {                                                    // it appears: decide where it stands and which way it faces, once
      sg.on = true; sg.at = at.slice(); sg.frame = null;
      if (facing && facing.n) sg.frame = frameOf(facing, 0.03);
      else if (Array.isArray(facing)) sg.yaw = Math.atan2(facing[0], facing[1]);
      else sg.yaw = Math.round(Math.atan2(cam.position.x - at[0], cam.position.z - at[2]) / (Math.PI / 4)) * (Math.PI / 4);
    }
  }
  for (const [id, sg] of signs) {
    if (!live.has(id)) sg.on = false;
    sg.k = Math.max(0, Math.min(1, sg.k + (sg.on ? 0.14 : -0.2))); sg.grp.visible = sg.k > 0.01; if (!sg.grp.visible) continue;
    const e = 1 - (1 - sg.k) * (1 - sg.k), sc = 0.7 + 0.3 * e, m = sg.grp.matrix;
    if (sg.frame) { const f = sg.frame; m.makeBasis(f.x, f.y, f.z); m.scale(tipS.set(sc, sc * e, sc)); m.setPosition(f.o.x - f.y.x * sg.at[3], f.o.y - f.y.y * sg.at[3], f.o.z - f.y.z * sg.at[3]); }
    else { m.makeRotationY(sg.yaw); m.scale(tipS.set(sc, sc * e, sc)); m.setPosition(sg.at[0], sg.at[1], sg.at[2]); }
    sg.grp.matrixWorldNeedsUpdate = true;
  }
}
let tipS = null;

export function frame(dt, time, active, juke) {
  if (sit) sitT += dt;
  const px = cam.position.x, pz = cam.position.z, d = cam.getWorldDirection(new T.Vector3()); dir[0] = d.x; dir[1] = d.y; dir[2] = d.z;
  nearLaptop = active && !sit && !placing && !darts && (px - LAPTOP.x) ** 2 + (pz - LAPTOP.z) ** 2 < 1.25 * 1.25 && (LAPTOP.x - px) * d.x + (LAPTOP.z - pz) * d.z > 0.3;   // close, and looking its way
  nearArcade = Arcade && active && !sit && !placing && !darts ? Arcade.near() : -1;
  nearPad = active && !sit && !placing && !darts && !nearLaptop && (px - PAD[0]) ** 2 + (pz - PAD[2]) ** 2 < 1.7 * 1.7;
  nearBoard = active && !sit && !placing && !nearPad && px > 1.0 && px < 4.2 && Math.abs(pz - BOARD.z) < 1.3 && d.x > 0.5;
  if (darts && (px < 0.3 || Math.abs(pz - BOARD.z) > 2.2)) stopDarts();          // walked away
  nearSeat = null; if (active && !sit && !placing && !darts) { let bd = 1.25 * 1.25; for (const s of SEATS) { const q = (px - s.x) ** 2 + (pz - s.z) ** 2; if (q < bd) { bd = q; nearSeat = s; } } }
  noRoom = false; if (placing && ghost) { const h = aim(); ghost.visible = !!h; noRoom = !!h && !!h.blocked; ghost.material.uniforms.uRed.value = noRoom ? 1 : 0; if (h) { const f = frameOf(h, 0.008); ghost.matrix.makeBasis(f.x, f.y, f.z).setPosition(f.o); ghost.matrixWorldNeedsUpdate = true; } }
  aimed = active && !placing && !writing && !darts ? aimedNote() : -1;
  aimedP = active && !placing && !writing && !darts && aimed < 0 ? aimedNote(profs, 0.34) : -1;
  nearBooth = !!Booth && active && !sit && !placing && !darts && Booth.near();
  if (Net) Net.frame(dt, time);
  flyDart(dt); holdDart(time, dt); Door.frame(dt, time); nearDoor = active && !sit && !placing && !darts && Door.near();
  // the hand: two slow wobbles each way, in radians (about 1.2 degrees at most)
  sway = darts ? [Math.sin(time * 1.9) * 0.013 + Math.sin(time * 3.1 + 1) * 0.008, Math.sin(time * 2.3 + 2) * 0.012 + Math.sin(time * 3.7) * 0.007] : [0, 0];
  const dot = $('pl-dot'); if (dot) { dot.classList.toggle('on', !!placing || (!!darts && !darts.done)); dot.classList.toggle('dart', !!darts); const fpx = innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360); dot.style.transform = darts ? `translate(${(sway[0] * fpx * LENS).toFixed(1)}px,${(-sway[1] * fpx * LENS).toFixed(1)}px)` : ''; }
  const sc = $('pl-score'); if (sc) {
    let s = ''; if (darts) { const th = darts.thrown, sum = th.reduce((a, h) => a + h.s, 0); s = `Darts · ${[0, 1, 2].map(i => (th[i] ? `<b>${th[i].label}</b>` : '–')).join(' · ')} · ${sum}` + (best ? ` · best ${best}` : ''); }
    if (sc.innerHTML !== s) sc.innerHTML = s; sc.classList.toggle('on', !!s);
  }
  // what you can do right now. Things with a place in the room get their prompt beside them, in the picture; the rest sits at the bottom.
  const quiet = !active || writing || busy() || (Laptop && Laptop.isOpen()) || (Arcade && Arcade.isOpen()) || (Booth && Booth.isOpen());
  const text = quiet ? '' : placing ? (noRoom ? 'No room for it there · Right click to cancel' : 'Click to stick it up · Right click to cancel') : darts ? (darts.done ? 'Click to throw three more · E to stop' : 'Click to throw · E to stop') : sit ? '<b>F</b>Stand up' : '';
  const tips = []; if (!quiet && !placing && !darts && !sit) {
    if (aimed >= 0) tips.push(['X', 'Take this note down', [...notes[aimed].p, SIZE / 2 + 0.085], notes[aimed]]); else if (aimedP >= 0) tips.push(['X', 'Take this profile down', [...profs[aimedP].p, PSIZE[1] / 2 + 0.1], profs[aimedP]]);
    else {
      // [key, words, where it stands, which way it faces: [x, z] for one on a wall, nothing = toward wherever you were when it appeared]
      if (juke) tips.push(['E', 'Play the jukebox', [4.42, 1.76, -0.8], [-1, 0]]);
      else {
        if (nearDoor) tips.push(['E', 'Push the bar to leave', [0, 1.42, 7.36], [0, -1]]);
        if (nearBooth) tips.push(['E', 'Make a dating profile', [4.25, 1.82, 4.75]]);
        if (nearArcade >= 0) tips.push(['E', 'Play ' + Arcade.label(nearArcade), [ARCADE[nearArcade].x, 2.02, ARCADE[nearArcade].z + 0.34], [0, 1]]);
        if (nearLaptop) tips.push(['E', 'Use the laptop', [LAPTOP.x, LAPTOP.y + 0.36, LAPTOP.z]]);
        if (nearPad) tips.push(['E', 'Write a note', [PAD[0], PAD[1] + 0.2, PAD[2]]]);
        if (nearBoard) tips.push(['E', 'Play darts', [BOARD.x - 0.035, BOARD.y - BOARD.r - 0.13, BOARD.z], [-1, 0]]);
      }
      if (nearSeat) tips.push(['F', 'Sit', [nearSeat.x, nearSeat.y + 0.52, nearSeat.z]]);
    }
  }
  const h = $('pl-hint'); if (h) { if (h.innerHTML !== text) h.innerHTML = text; h.classList.toggle('on', !!text); }
  showTips(tips);
}
