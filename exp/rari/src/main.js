// Night count: a murder on College Hill, seen through old infrared pole cameras.
// You move between fixed cameras, step into three buildings, and talk to the animals. Everything is built in code
// (kit.js textures, town.js streets and rooms, animals.js, story.js the case): no models, no image files.
// One 480x360 render and one post pass give the night-camera picture.
import { THREE, rnd, rr, T, makeTextures, mat, box, cyl } from './kit.js';
import { buildTown, NODES, STREETS, ROOMS, hAt } from './town.js';
import { makeAnimal, flyer } from './animals.js';
import { CAST, PLACES, ANSWER, IDLE, PEOPLE } from './story.js';

const Q = new URLSearchParams(location.search);
const EMBED = Q.has('embed'), FEED = +Q.get('feed') || 0;
const $ = id => document.getElementById(id);
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], DIRNAME = ['north', 'east', 'south', 'west'];

/* ───────────── renderer: a small picture, scaled up ───────────── */
const RW = 480, RH = 360;
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
renderer.setPixelRatio(1); renderer.setSize(RW, RH, false);
const rt = new THREE.WebGLRenderTarget(RW, RH, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
makeTextures();
const scene = new THREE.Scene();
scene.background = T.sky; T.sky.wrapS = T.sky.wrapT = THREE.ClampToEdgeWrapping;
scene.fog = new THREE.FogExp2(0x1a1a1a, 0.016);
const camera = new THREE.PerspectiveCamera(70, RW / RH, 0.12, 190);
camera.rotation.order = 'YXZ'; scene.add(camera);
const FLASH = 46, flash = new THREE.PointLight(0xffffff, FLASH, 0, 1.25); camera.add(flash);   // the camera's own infrared lamp
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.62));
const town = buildTown(scene);
const idx = new Map(NODES.map((n, i) => [n.id, i]));

function neighbour(i, d) {   // the nearest camera straight ahead on the same street (or in the same room)
  const a = NODES[i]; let best, bd = 37;
  NODES.forEach((b, j) => { if (j === i || b.area !== a.area) return; const dx = b.x - a.x, dz = b.z - a.z, along = dx * DIRS[d][0] + dz * DIRS[d][1], off = Math.abs(dx * DIRS[d][1]) + Math.abs(dz * DIRS[d][0]); if (along > 1 && off < .6 && along < bd) { bd = along; best = j; } });
  return best;
}

/* ───────────── animals ───────────── */
const animals = [];
const PERCH = { bin: 1.07, box: 1.18, post: 2.75 };
for (const [kind, who, o] of PLACES) {
  const a = makeAnimal(kind, o); let x, y, z, face = (o.face || 0) * Math.PI / 180;
  if (o.near) { const [id, d, ahead, side] = o.near, n = NODES[idx.get(id)], f = DIRS[d]; x = n.x + f[0] * ahead - f[1] * side; z = n.z + f[1] * ahead + f[0] * side; y = (n.area === 'town' ? hAt(x) + .16 : n.y) + (o.y || 0); face = Math.atan2(n.x - x, n.z - z) + rr(-.35, .35);
    if (o.on) { const h = PERCH[o.on]; if (o.on === 'bin') { box(scene, x, y, z, .6, h - .07, .68, mat(null, .22)); box(scene, x, y + h - .07, z, .64, .07, .72, mat(null, .3)); } else if (o.on === 'box') { box(scene, x, y, z, .5, h, .46, mat(null, .38)); box(scene, x, y + h * .45, z + .235, .36, .3, .01, mat(null, .1)); } else { cyl(scene, x, y, z, .04, h - .5, mat(null, .55)); box(scene, x, y + h - .5, z, .7, .5, .04, mat(null, .8)); } y += h; } }
  else if (o.walk) { [x, , z] = o.walk; y = hAt(x) + .16; a.walk = { x0: o.walk[0], x1: o.walk[1], v: o.walk[3], ph: rnd() * 9 }; a.still = false; }
  else { const p = o.spot ? town.spots[o.spot] : null; if (o.spot && !p) continue; if (p) { x = p.x; z = p.z; y = p.y === 0 && p.x < 200 ? hAt(p.x) + .16 : p.y; } else { x = o.at[0]; z = o.at[1]; y = o.y !== undefined ? o.y : hAt(x) + .16; } }
  a.root.position.set(x, y, z); a.root.rotation.y = face; if (o.s) { a.root.scale.setScalar(o.s); a.top *= o.s; } a.who = who; a.hit.userData = { animal: a }; scene.add(a.root); animals.push(a);
}
const hits = [...town.doors, ...animals.map(a => a.hit)];
const v3 = new THREE.Vector3(), v3b = new THREE.Vector3();
let wakeT = 0;   // seconds since this camera woke: they look up a beat later
function animateAnimals(t, dt) {
  for (const a of animals) {
    if (a.walk) { const w = a.walk, span = Math.abs(w.x1 - w.x0), u = ((t * w.v + w.ph * 9) % (span * 2)), k = u < span ? u : span * 2 - u, sg = Math.sign(w.x1 - w.x0), x = w.x0 + sg * k; a.root.position.x = x; a.root.position.y = hAt(x) + .16; a.root.rotation.y = (u < span ? sg : -sg) * Math.PI / 2; const sw = Math.sin(t * 5.2 * w.v + w.ph) * .5; a.legs[0].rotation.x = sw; a.legs[1].rotation.x = -sw; continue; }
    if (a.still) continue;
    v3.subVectors(camera.position, a.root.position); const dist = v3.length(); if (dist > 60) continue;
    let ty = 0, tp = 0; const watch = wakeT > .9 + (a.seedT % 1) * 1.2 && dist < 34 && !a.graze || a === speaker;
    if (watch) { v3.copy(camera.position); a.root.worldToLocal(v3); ty = THREE.MathUtils.clamp(Math.atan2(v3.x, v3.z), -2.2, 2.2); tp = THREE.MathUtils.clamp(-Math.atan2(v3.y - a.top * .8, Math.hypot(v3.x, v3.z)) * .6, -.5, .5); }
    else if (a.graze) tp = 1.5 + Math.sin(t * 1.3 + a.seedT) * .06; else ty = Math.sin(t * .23 + a.seedT) * .3;
    const sp = watch ? 2.4 : 1.2; a.yaw += (ty - a.yaw) * Math.min(1, dt * sp); a.pitch += (tp - a.pitch) * Math.min(1, dt * sp);
    const lean = a.graze ? a.lean * .5 + a.pitch : a.lean;
    a.neck.rotation.set(lean, a.yaw * .45, 0); a.head.rotation.set(a.graze ? .3 : -lean + a.pitch, a.yaw * .55, 0);
    if (a.ears.length) { const fl = Math.sin(t * 9 + a.seedT * 7) > .96 ? .5 : 0; a.ears[0].rotation.x = -fl; a.ears[1].rotation.x = -fl * .6; }
    a.head.getWorldPosition(v3); v3b.set(0, 0, 1).transformDirection(a.head.matrixWorld); v3.subVectors(camera.position, v3).normalize();
    const f = THREE.MathUtils.smoothstep(v3b.dot(v3), .1, .55); for (const e of a.eyes) { e.visible = f > .02; e.material.opacity = f; }
  }
}
/* birds crossing overhead */
const flock = []; for (let i = 0; i < 9; i++) { const f = flyer(); f.visible = false; scene.add(f); flock.push({ m: f, ph: rnd() * 6, off: new THREE.Vector3((i % 3 - 1) * 2.2 + rr(-.6, .6), rr(-.6, .6), -Math.floor(i / 3) * 2 - Math.abs(i % 3 - 1) * 1.4) }); }
let flyT = 3, flyDir = new THREE.Vector3(1, 0, 0), flyAt = new THREE.Vector3(), flyOn = false;
function birds(t, dt) {
  if (NODES[at].area !== 'town') { flock.forEach(f => f.m.visible = false); return; }
  flyT -= dt;
  if (!flyOn && flyT <= 0) { flyOn = true; const f = DIRS[dir], side = rnd() < .5 ? 1 : -1; flyDir.set(-f[1] * side + f[0] * .25, 0, f[0] * side + f[1] * .25).normalize();
    flyAt.copy(camera.position).addScaledVector(new THREE.Vector3(f[0], 0, f[1]), rr(22, 34)).addScaledVector(flyDir, -42); flyAt.y = camera.position.y + rr(13, 20); }
  if (flyOn) { flyAt.addScaledVector(flyDir, dt * 9); const yaw = Math.atan2(flyDir.x, flyDir.z);
    flock.forEach(b => { b.m.visible = true; b.m.rotation.y = yaw; b.m.position.copy(flyAt).add(v3.copy(b.off).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)); const w = Math.sin(t * 9 + b.ph) * .3, p = b.m.userData.pos; p.setY(2, w); p.setY(4, w); p.needsUpdate = true; });
    if (flyAt.distanceTo(camera.position) > 95) { flyOn = false; flyT = rr(9, 20); flock.forEach(b => b.m.visible = false); } }
}

/* ───────────── post: what an old night camera does to the picture ───────────── */
const post = new THREE.ShaderMaterial({
  uniforms: { tMap: { value: rt.texture }, uT: { value: 0 }, uStatic: { value: 0 }, uRoll: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `precision mediump float; varying vec2 vUv; uniform sampler2D tMap; uniform float uT, uStatic, uRoll;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uT * 37.) * 43758.5453); }
    void main(){
      vec2 q = vUv - .5; float r2 = dot(q, q);
      vec2 uv = .5 + q * (1. + .16 * r2 + .12 * r2 * r2) * .955;                   // cheap wide lens: barrel bend
      float line = floor(uv.y * 360.);
      float band = fract(uv.y * .9 - uT * .11);                                    // a tape tracking band crawling up the picture
      float tear = smoothstep(.0, .012, band) * (1. - smoothstep(.012, .05, band));
      uv.x += (h(vec2(line, 1.)) - .5) * (.0022 + uStatic * .12) + tear * .012 * (h(vec2(line, 7.)) - .2);
      uv.x += mod(line, 2.) * .0016 * sin(uT * 23.);                               // interlace comb
      uv.y = fract(uv.y + uRoll);
      vec2 px = 1. / vec2(480., 360.);
      vec3 c = texture2D(tMap, uv).rgb * .46 + (texture2D(tMap, uv + vec2(px.x, 0.)).rgb + texture2D(tMap, uv - vec2(px.x, 0.)).rgb + texture2D(tMap, uv + vec2(0., px.y)).rgb + texture2D(tMap, uv - vec2(0., px.y)).rgb) * .11
             + texture2D(tMap, uv - vec2(px.x * 5., 0.)).rgb * .1;                 // ghost to the right, like a bad cable
      float l = dot(c, vec3(.3, .5, .2));
      l = 1. - exp(-l * 2.2);                                                      // sensor shoulder: near things blow out
      l *= clamp(1.08 - r2 * 2.3, 0., 1.);                                         // the lamp is brightest in the middle
      l = l * .9 + .035;                                                           // lifted blacks: old tubes never reach black
      l += (h(floor(vUv * vec2(480., 360.))) - .5) * (.1 + uStatic * .9);          // sensor noise
      l += uStatic * .25 * h(vec2(line, 3.)) + tear * .1;
      l *= .9 + .1 * sin(line * 3.14159);                                          // scan lines
      float edge = smoothstep(.0, .012, uv.x) * smoothstep(.0, .012, 1. - uv.x) * smoothstep(.0, .012, uv.y) * smoothstep(.0, .012, 1. - uv.y);
      l = clamp(l, 0., 1.) * edge;
      gl_FragColor = vec4(l * vec3(.90, .98, .93), 1.);                            // black and white, a touch cold
    }`,
  depthTest: false, depthWrite: false,
});
const postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
const postCam = new THREE.Camera();

/* ───────────── state ───────────── */
let at = 0, dir = 1, started = true, over = false, staticT = 0, rollT = 0, speaker = null;
const seen = new Set(), trust = {}, round = {}, told = {}; let notes = [];
const log = s => { $('log').textContent = s; };
function setCam() { const n = NODES[at], room = n.area !== 'town'; camera.position.set(n.x, n.y + (room ? 1.65 : 2.3), n.z); camera.rotation.set(room ? -.06 : -.03, -dir * Math.PI / 2, 0); camera.fov = 70; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  flash.intensity = room ? 15 : FLASH; scene.fog.density = n.area === 'tunnel' ? .032 : room ? .012 : .016; scene.background = room ? null : T.sky; }

/* what can be clicked from here: ray through the bent lens, nearest animal or door, nothing through walls */
const tip = $('tip');
const ray = new THREE.Raycaster(); ray.camera = camera;
function lensNdc(u, v) { const qx = u - .5, qy = v - .5, r2 = qx * qx + qy * qy, k = (1 + .16 * r2 + .12 * r2 * r2) * .955; return new THREE.Vector2(qx * k * 2, qy * k * 2); }
function blocked(from, to) { if (NODES[at].area !== 'town') return false; const d = v3.subVectors(to, from), L = d.length(); ray.set(from, d.normalize()); ray.far = L - .8; return ray.intersectObject(town.world, true).some(h => h.object.isMesh && h.object.material.visible !== false && !(h.object.material.transparent)); }
function pickAt(u, v) {
  ray.setFromCamera(lensNdc(u, v), camera); ray.far = 40; const h = ray.intersectObjects(hits, false)[0]; if (!h) return null;
  const p = h.point.clone(); if (blocked(camera.position.clone(), p)) return null; return h.object.userData;
}
const labelOf = u => u.door ? u.label : u.animal.who ? 'Talk to ' + CAST[u.animal.who].name.toLowerCase() : u.animal.kind === 'person' ? 'Somebody walking' : 'A ' + u.animal.kind;
/* the trust meter that floats over each animal you can talk to: four cells, the middle gap is neutral */
let shown = []; const meterBox = $('meters'), meterEl = new Map();
function meters() {
  if (FEED) return; const live = new Set();
  for (const u of shown) { const a = u.animal; if (!a || !a.who || over) continue; if (speaker && speaker !== a) continue;
    a.head.getWorldPosition(v3); v3.y += (a.top || .4) * .32 + .12; v3.project(camera); if (v3.z > 1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) continue;
    let sx = v3.x / 2, sy = v3.y / 2, qx = sx, qy = sy; for (let i = 0; i < 4; i++) { const r2 = qx * qx + qy * qy, k = (1 + .16 * r2 + .12 * r2 * r2) * .955; qx = sx / k; qy = sy / k; }   // undo the lens bend
    if (Math.abs(qx) > .47 || qy > .42 || qy < -.4) continue;
    let el = meterEl.get(a.who); if (!el) { el = document.createElement('div'); el.className = 'tm'; el.innerHTML = '<b></b><span><i></i><i></i><i></i><i></i></span>'; el.firstChild.textContent = CAST[a.who].name; meterBox.appendChild(el); meterEl.set(a.who, el); }
    const n = trust[a.who]; [...el.lastChild.children].forEach((c, i) => c.className = i < n ? 'on' : ''); el.dataset.n = n; el.style.left = ((.5 + qx) * 100).toFixed(2) + '%'; el.style.top = ((.5 - qy) * 100).toFixed(2) + '%'; el.style.display = 'block'; live.add(a.who); }
  for (const [k, el] of meterEl) if (!live.has(k)) el.style.display = 'none';
}
function focus() {   // while you talk, the camera pushes in on whoever is speaking
  if (!speaker || !speaker.root) return; speaker.head.getWorldPosition(v3); v3.y -= speaker.top * .18; const d = v3.distanceTo(camera.position); camera.lookAt(v3); camera.fov = THREE.MathUtils.clamp(2 * Math.atan((speaker.top * .75 + .35) / d) * 57.3, 9, 62); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
function inView() {   // the things worth a button under the picture
  const f = new THREE.Vector3(DIRS[dir][0], 0, DIRS[dir][1]), out = [], got = new Set();
  for (const hObj of hits) { const u = hObj.userData, p = hObj.getWorldPosition(new THREE.Vector3()), d = p.clone().sub(camera.position), L = d.length(); if (L > (u.door ? 26 : 34)) continue; d.y = 0; if (d.normalize().dot(f) < .72) continue;
    const key = u.door || u.animal.who; if (!key || got.has(key)) continue; if (blocked(camera.position.clone(), p)) continue; got.add(key); out.push(u); }
  return out;
}
function act(u) { if (!u || over) return; if (u.door) return enter(u.door); if (u.animal.who) talk(u.animal); else { endTalk(); const ppl = u.animal.kind === 'person'; $('who').textContent = 'A ' + u.animal.kind; $('say').className = ''; $('say').textContent = (ppl ? PEOPLE : IDLE)[(u.animal.seedT * 10 | 0) % 4]; } }

const DOORS = { museum: ['m1', 0], tunnel: ['t1', 0], mart: ['s1', 0], 'out:museum': ['church', 0], 'out:tunnel': ['thayer', 0], 'out:mart': ['tangell', 3] };
function enter(d) { const [id, face] = DOORS[d]; endTalk(); at = idx.get(id); dir = face; staticT = .5; rollT = .3; click(); arrive(); refresh(); }
function arrive() { wakeT = 0; const n = NODES[at]; if (!seen.has(at)) { seen.add(at); if (n.id === 't2') log('Chalk on the roadway. Three markers. Tufts of white fur.'); else if (n.id === 't3') log('Two eyes, low, at the back of the tunnel.'); else if (n.id === 'm1') log('The museum is open at night, apparently. A dog by the door.'); else if (n.id === 's1') log('The fridge hums. Something is sitting on the counter.'); else log('Camera ' + String(at + 1).padStart(2, '0') + ' · ' + n.name + '.'); } }
function refresh() {
  tip.style.display = 'none'; setCam(); const n = NODES[at], fwd = neighbour(at, dir), back = neighbour(at, (dir + 2) % 4);
  $('bF').disabled = fwd === undefined; $('bB').disabled = back === undefined;
  $('camname').textContent = n.name; $('camno').textContent = 'Cam ' + String(at + 1).padStart(2, '0');
  $('facing').textContent = 'Facing ' + DIRNAME[dir]; $('mapName').textContent = n.area === 'town' ? 'College Hill' : ROOMS[n.area].name;
  $('dest').innerHTML = fwd === undefined ? 'Ahead: <b>no camera this way</b>' : 'Ahead: <b>' + NODES[fwd].name + '</b>';
  const box = $('chips'); box.textContent = ''; shown = FEED ? [] : inView(); for (const u of shown) { const b = document.createElement('button'); b.type = 'button'; b.textContent = labelOf(u); b.onclick = () => act(u); box.appendChild(b); }
  drawMap();
}
function go(what) {
  if (!started || over) return; endTalk();
  if (what === 'L') dir = (dir + 3) % 4; else if (what === 'R') dir = (dir + 1) % 4;
  else { const n = neighbour(at, what === 'F' ? dir : (dir + 2) % 4); if (n === undefined) return; at = n; arrive(); rollT = .3; }
  wakeT = Math.min(wakeT, .4); staticT = what === 'F' || what === 'B' ? .34 : .16; click(); refresh();
}

/* ───────────── talking ───────────── */
const pips = n => '●'.repeat(n) + '○'.repeat(4 - n);
function show(name, n, text, how, options) {
  $('who').textContent = name; $('pips').textContent = n === null ? '' : pips(n); $('how').textContent = how || ''; const say = $('say'); say.className = ''; say.textContent = '';
  let i = 0; const my = show.token = {}; const tick = () => { if (show.token !== my) return; say.textContent = text.slice(0, i += 3); if (i < text.length) setTimeout(tick, 16); }; tick();
  const box = $('opts'); box.textContent = ''; (options || []).forEach((o, k) => { const b = document.createElement('button'); b.type = 'button'; if (o.away) b.className = 'away'; const num = document.createElement('i'); num.textContent = (k + 1) + '.'; b.append(num, document.createTextNode(o.t)); b.onclick = o.f; box.appendChild(b); });
}
function endTalk() { if (!speaker && !$('opts').children.length) return; const was = speaker; speaker = null; if (was && was.root) setCam(); show.token = null; $('who').textContent = 'Nobody'; $('pips').textContent = ''; $('how').textContent = ''; $('opts').textContent = ''; const s = $('say'); s.className = 'idle'; s.textContent = 'Click an animal in the picture to talk to it. Click a door to go in.'; }
function note(who, text, n) { notes.push({ who, text, n }); const box = $('notes'); if (notes.length === 1) box.textContent = ''; const p = document.createElement('p'); if (n <= 1) p.className = 'low'; const b = document.createElement('b'); b.textContent = CAST[who].name + ' · trust ' + pips(n); p.append(b, document.createTextNode(text)); box.appendChild(p); box.scrollTop = box.scrollHeight; $('nCount').textContent = notes.length + ' told'; }
const away = { t: 'Walk away.', away: true, f: () => endTalk() };
function ask(a, lead) {
  const who = a.who, c = CAST[who], n = trust[who];
  if (told[who] === 'clue' && n >= 4) return show(c.name, n, (lead ? lead + '\n\n' : '') + c.clue, c.how, [
    { t: 'Are you sure?', f: () => show(c.name, n, 'I know what I saw. ' + c.clue, c.how, [away]) },
    { t: 'Who do you think it was?', f: () => show(c.name, n, 'I am not saying a name. I told you what I saw. The name is your job.', c.how, [away]) },
    { t: 'Thank you.', f: () => endTalk() }, away]);
  const r = c.rounds[round[who] % c.rounds.length], opts = [{ t: r.good, ok: 1 }, { t: r.bad[0] }, { t: r.bad[1] }].sort(() => Math.random() - .5);
  show(c.name, n, (lead ? lead + '\n\n' : '') + r.q, c.how, [...opts.map(o => ({ t: o.t, f: () => answer(a, r, !!o.ok) })), away]);
}
function answer(a, r, ok) {
  const who = a.who, c = CAST[who]; round[who]++; trust[who] = Math.max(0, Math.min(4, trust[who] + (ok ? 1 : -1))); const n = trust[who];
  if (n === 0) { show(c.name, 0, r.no + '\n\nWe are done. And I am telling the others about you.', '', []); return setTimeout(() => end('lost', 'Word got round the hill before you reached the next camera. Nobody looks at the lens now. ' + c.name + ' will not forgive you, and the rest follow.'), 2600); }
  if (n >= 4 && told[who] !== 'clue') { told[who] = 'clue'; note(who, c.clue, n); return ask(a, r.yes + ' Alright. You did not get this from me.'); }
  if (n === 1) { told[who] = 'lie'; note(who, c.lie, n); return show(c.name, n, r.no + '\n\nFine. You want something to write down? ' + c.lie, c.how, [{ t: 'Keep talking.', f: () => ask(a) }, away]); }
  ask(a, ok ? r.yes : r.no);
}
function talk(a) { const who = a.who, n = trust[who], c = CAST[who]; speaker = a; if (!shown.some(u => u.animal === a)) shown.push(a.hit.userData); ask(a, c.greet[n <= 1 ? 0 : n >= 4 ? 2 : 1]); }

/* ───────────── the accusation, the endings ───────────── */
function end(kind, text) { over = true; speaker = null; staticT = 2.5; click(); $('endHead').textContent = kind === 'won' ? 'Case closed' : 'Signal lost'; $('endLine').textContent = text; setTimeout(() => $('end').classList.add('on'), kind === 'won' ? 2600 : 900); }
$('turn').addEventListener('submit', e => { e.preventDefault(); if (!started || over) return; const g = $('guess').value.trim().toLowerCase(); if (!g) return; $('guess').blur();
  if (g.includes(ANSWER)) { endTalk(); at = idx.get('t3'); dir = 0; staticT = .6; refresh(); show('The coyote', null, 'Yes. Me. Nine days without eating. They cut the ravine down in spring and everything I used to hunt left with it. She was not afraid of me. I said sorry the whole time.', '', []);
    end('won', 'The coyote. He was starving, and Dot was there. Nobody on the hill gave you his name: you listened until what they saw added up. ' + notes.filter(x => x.n >= 4).length + ' true accounts, ' + notes.filter(x => x.n <= 1).length + ' lies in your notebook.'); }
  else end('lost', '"' + $('guess').value.trim() + '" did not do it. You named the wrong animal out loud, on the hill, at night. Nobody talks to the camera after that.'); });

/* ───────────── the maps ───────────── */
const mapC = $('map'), mx = mapC.getContext('2d');
function drawMap() {
  if (FEED) return; const r = mapC.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!r.width) return;
  mapC.width = r.width * dpr; mapC.height = r.height * dpr; mx.setTransform(dpr, 0, 0, dpr, 0, 0); mx.clearRect(0, 0, r.width, r.height);
  const area = NODES[at].area, B = area === 'town' ? [-84, -50, 78, 52] : (b => [b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3])(ROOMS[area].box), pad = 12;
  const s = Math.min((r.width - pad * 2) / (B[2] - B[0]), (r.height - pad * 2) / (B[3] - B[1])), ox = (r.width - (B[2] - B[0]) * s) / 2 - B[0] * s, oz = (r.height - (B[3] - B[1]) * s) / 2 - B[1] * s, X = x => ox + x * s, Z = z => oz + z * s;
  const fs = Math.max(8, parseFloat(getComputedStyle(document.body).fontSize) * .62); mx.font = fs + "px 'DM Mono', monospace"; mx.textBaseline = 'middle'; mx.lineJoin = 'round';
  if (area === 'town') {
    mx.fillStyle = '#0b1210'; mx.fillRect(X(-84), Z(-50), (78.2 - 84 + 84 - 78.2 + 5.8) * s, 102 * s); mx.strokeStyle = '#1c2a25'; mx.lineWidth = 1; for (let z = -48; z < 52; z += 4) { mx.beginPath(); mx.moveTo(X(-84), Z(z)); mx.lineTo(X(-79), Z(z + 2)); mx.stroke(); }   // the river
    for (const f of town.foot) { mx.fillStyle = f.lawn ? '#0d1611' : '#141c18'; mx.strokeStyle = f.lawn ? '#22342a' : '#2f3d36'; mx.setLineDash(f.lawn ? [2, 2] : []); mx.fillRect(X(f.x - f.w / 2), Z(f.z - f.d / 2), f.w * s, f.d * s); mx.strokeRect(X(f.x - f.w / 2), Z(f.z - f.d / 2), f.w * s, f.d * s); } mx.setLineDash([]);
    mx.strokeStyle = '#26332d'; mx.lineWidth = Math.max(3, 7 * s); mx.lineCap = 'butt'; for (const st of STREETS) { mx.beginPath(); mx.moveTo(X(st.a[0]), Z(st.a[1])); mx.lineTo(X(st.b[0]), Z(st.b[1])); mx.stroke(); }
    mx.fillStyle = '#6c7d74'; for (const st of STREETS) { const ew = st.a[1] === st.b[1]; mx.save(); if (ew) { mx.translate(X(st.b[0]) - 2, Z(st.a[1]) - fs * .95); mx.textAlign = 'right'; } else { mx.translate(X(st.a[0]) + fs * .95, Z(st.a[1]) + 2); mx.rotate(Math.PI / 2); mx.textAlign = 'left'; } mx.fillText(st.name.toUpperCase(), 0, 0); mx.restore(); }
    mx.fillStyle = '#93a39a'; mx.textAlign = 'center'; if (s > 1.9) for (const f of town.foot) if (f.label && f.w > 3) { const words = f.label.toUpperCase().split(' '); words.forEach((w, i) => mx.fillText(w, X(f.x), Z(f.z) + (i - (words.length - 1) / 2) * fs * 1.05)); }
    mx.save(); mx.translate(X(72), Z(-44)); mx.strokeStyle = '#93a39a'; mx.lineWidth = 1; mx.beginPath(); mx.moveTo(0, 7); mx.lineTo(0, -7); mx.lineTo(-3, -2); mx.moveTo(0, -7); mx.lineTo(3, -2); mx.stroke(); mx.fillText('N', 0, 14); mx.restore();
  } else { const b = ROOMS[area].box, d = ROOMS[area].door; mx.fillStyle = '#101814'; mx.strokeStyle = '#93a39a'; mx.lineWidth = 1.5; mx.fillRect(X(b[0]), Z(b[1]), (b[2] - b[0]) * s, (b[3] - b[1]) * s); mx.strokeRect(X(b[0]), Z(b[1]), (b[2] - b[0]) * s, (b[3] - b[1]) * s);
    mx.fillStyle = '#f1f7f3'; mx.fillRect(X(d[0]) - 8, Z(d[1]) - 2, 16, 4); mx.textAlign = 'center'; mx.fillStyle = '#93a39a'; mx.fillText('DOOR', X(d[0]), Z(d[1]) + fs * 1.2); }
  const fwd = neighbour(at, dir), P = i => [X(NODES[i].x), Z(NODES[i].z)]; mx.lineWidth = 1; mx.lineCap = 'butt';
  if (fwd !== undefined) { mx.strokeStyle = '#f1f7f3'; mx.setLineDash([3, 3]); mx.beginPath(); mx.moveTo(...P(at)); mx.lineTo(...P(fwd)); mx.stroke(); mx.setLineDash([]); }
  NODES.forEach((n, i) => { if (n.area !== area) return; const [x, y] = P(i); mx.fillStyle = '#050706'; mx.strokeStyle = i === fwd ? '#f1f7f3' : seen.has(i) ? '#c3d0c8' : '#66756c'; mx.beginPath(); mx.rect(x - 3.5, y - 3.5, 7, 7); mx.fill(); mx.stroke(); if (seen.has(i)) { mx.fillStyle = '#c3d0c8'; mx.fillRect(x - 1.5, y - 1.5, 3, 3); } });
  const [x, y] = P(at); mx.save(); mx.translate(x, y); mx.rotate(dir * Math.PI / 2); mx.fillStyle = '#f1f7f3'; mx.beginPath(); mx.moveTo(0, -11); mx.lineTo(7, 5); mx.lineTo(0, 2); mx.lineTo(-7, 5); mx.closePath(); mx.fill(); mx.restore();
}
addEventListener('resize', drawMap);

/* ───────────── pointer, keys ───────────── */

const uvOf = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, e.clientX - r.left, e.clientY - r.top]; };
if (!FEED) {
  canvas.addEventListener('pointermove', e => { if (!started || over) return; const [u, v, px, py] = uvOf(e), hit = pickAt(u, v); canvas.style.cursor = hit ? 'pointer' : 'crosshair'; if (hit) { tip.textContent = labelOf(hit); tip.style.display = 'block'; tip.style.left = px + 'px'; tip.style.top = py + 'px'; } else tip.style.display = 'none'; });
  canvas.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
  canvas.addEventListener('click', e => { if (!started || over) return; const [u, v] = uvOf(e); act(pickAt(u, v)); });
  $('bF').onclick = () => go('F'); $('bB').onclick = () => go('B'); $('bL').onclick = () => go('L'); $('bR').onclick = () => go('R');
  addEventListener('keydown', e => { if (e.target === $('guess')) return; const m = { ArrowUp: 'F', KeyW: 'F', ArrowDown: 'B', KeyS: 'B', ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R' }[e.code]; if (m) { e.preventDefault(); return go(m); }
    const k = '1234'.indexOf(e.key); if (k >= 0) { const b = $('opts').children[k]; if (b) b.click(); } });
}

/* ───────────── sound: a hum and a click, made in code; starts with the first press ───────────── */
let ac = null, noiseBuf = null;
function audio() { if (ac) return; try { ac = new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), gn = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 60; const lp = ac.createBiquadFilter(); lp.frequency.value = 180; gn.gain.value = .018; o.connect(lp).connect(gn).connect(ac.destination); o.start();
    noiseBuf = ac.createBuffer(1, ac.sampleRate * .4, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const ng = ac.createGain(); ng.gain.value = .006; n.connect(ng).connect(ac.destination); n.start(); } catch (e) { ac = null; } }
function click() { if (!ac || !noiseBuf) return; const n = ac.createBufferSource(); n.buffer = noiseBuf; const gn = ac.createGain(); gn.gain.setValueAtTime(.09, ac.currentTime); gn.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .28); n.connect(gn).connect(ac.destination); n.start(); n.stop(ac.currentTime + .3); }

/* ───────────── start, start over, leave ───────────── */
function reset() { at = idx.get('hill'); dir = 0; over = false; seen.clear(); notes = []; for (const k in CAST) { trust[k] = 2; round[k] = 0; told[k] = null; }
  $('end').classList.remove('on'); $('notes').innerHTML = '<p class="none">Nothing yet. What you are told is written here, with how far they trusted you when they said it. Anyone who barely trusts you will lie.</p>'; $('nCount').textContent = '0 told'; $('guess').value = '';
  speaker = {}; endTalk(); arrive(); log('Dot the rabbit was killed in the bus tunnel last night. Somebody on the hill saw it.'); refresh(); }
addEventListener('pointerdown', audio, { once: true }); addEventListener('keydown', audio, { once: true });
$('again').onclick = () => { reset(); staticT = .5; };
$('leave').onclick = () => { if (EMBED) parent.postMessage({ type: 'rari-exit' }, location.origin); else if (history.length > 1) history.back(); else location.href = '../../index.html'; };
function stamp() { const d = new Date(), p = n => String(n).padStart(2, '0'); $('stamp').textContent = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}  ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; }

/* feed only (the homepage's side monitors): no controls, the view changes by itself */
const TOUR = [['hill', 0], ['benefit', 1], ['church', 0], ['hill', 3], ['benefit', 0], ['market', 3], ['prospect', 1], ['gates', 1], ['thayer', 2], ['beach', 1], ['athen', 2], ['tangell', 1], ['angell', 3], ['upper', 3], ['t2', 0], ['m1', 0], ['chill', 1], ['s1', 0]];
let tourI = FEED === 2 ? 7 : 0, tourT = 0;
function tour(dt) { tourT -= dt; if (tourT > 0) return; tourT = rr(6, 9); const [id, d] = TOUR[tourI++ % TOUR.length]; at = idx.get(id); dir = d; wakeT = 0; staticT = .4; rollT = .25; refresh(); }

/* ───────────── loop: about 15 pictures a second is all a pole camera gives you ───────────── */
let last = 0, acc = 0; const FPS = FEED ? 10 : 15;
function frame(ms) {
  requestAnimationFrame(frame);
  const t = ms / 1000, dt = Math.min(.25, t - last); if (dt < 1 / (FPS + 1)) return; last = t; acc += dt; wakeT += dt;
  if (FEED) { if (document.hidden) return; tour(dt); }
  staticT = Math.max(0, staticT - dt); rollT = Math.max(0, rollT - dt);
  animateAnimals(t, dt); birds(t, dt); focus(); meters();
  post.uniforms.uT.value = t % 100; post.uniforms.uStatic.value = Math.min(1, staticT * 3.2) + (over && $('endHead').textContent !== 'Case closed' ? .6 : 0); post.uniforms.uRoll.value = rollT > 0 ? rollT * 1.7 : 0;
  renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  if (acc > .5) { acc = 0; stamp(); }
}
reset(); stamp();
document.fonts.ready.then(drawMap);
window.__rari = { go, enter, act, inView, start: () => {}, jump: (id, d) => { at = idx.get(id); dir = d; arrive(); refresh(); }, talkTo: who => { const a = animals.find(x => x.who === who); if (a) talk(a); }, opts: () => [...$('opts').children].map(b => b.textContent),
  get state() { return { at: NODES[at].id, dir, over, trust: { ...trust }, notes: notes.length, say: $('say').textContent }; } };
requestAnimationFrame(frame);
window.__ready = true;
