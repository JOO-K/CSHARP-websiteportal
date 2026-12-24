// BURIAL · the room: viewer. Soft light is baked (tools/bake.mjs); live: the beams (exact, no shadow maps), the jungle outside (jungle.js; `city` below = its picture), the rain, the haze, the carpet's depth.
// ?shot&pos=x,y,z&yaw=&pitch= holds still for screenshots · ?q=low | high
import * as THREE from 'three';
import { buildScene, MATS, ROOM, WIN_Z, GLASS_Z, FRAME, LEFT_X, SIDE, TILE, RUG, SLAB, EYE, FLOOD, SLOTS, PROBES } from './scene.js';
import { buildFurniture, FEET, PLACES, DISC, ARM } from './furniture.js';
import { makeRecords } from './records.js';
import { makeJungle, SKY } from './jungle.js';
import { makeRain, PANE } from './rain.js';
const Q = new URLSearchParams(location.search), SHOT = Q.has('shot'), $ = id => document.getElementById(id), cv = $('view');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', depth: false }); renderer.autoClear = false; renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const gpu = (() => { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })();
const TOUCH = matchMedia('(pointer:coarse)').matches, LOW = Q.get('q') === 'low' || (Q.get('q') !== 'high' && (TOUCH || /Intel|Iris|UHD|Radeon\(TM\) Graphics|Vega|SwiftShader|Basic Render/i.test(gpu)));
const here = new URL('..', import.meta.url), get = f => fetch(new URL(f, here)).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });

const M = await get('baked/manifest.json').then(r => r.json());
const [lb, db, ab, carpet, cAlb, cNr] = await Promise.all([get('baked/light.bin?' + M.v).then(r => r.arrayBuffer()), get('baked/dir.bin?' + M.v).then(r => r.arrayBuffer()), get('baked/air.bin?' + M.v).then(r => r.arrayBuffer()), ...['carpet', 'concrete_albedo', 'concrete_nr'].map(f => new THREE.TextureLoader().loadAsync(new URL('tex/' + f + '.webp', here).href))]);
for (const t of [cAlb, cNr]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = LOW ? 4 : 12; t.colorSpace = THREE.NoColorSpace; t.flipY = false; }
const lin = t => { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
const light = lin(new THREE.DataTexture(new Uint16Array(lb), M.w, M.h, THREE.RGBAFormat, THREE.HalfFloatType)), ldir = lin(new THREE.DataTexture(new Uint8Array(db), M.w, M.h, THREE.RGBAFormat));
carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.anisotropy = LOW ? 4 : 12; carpet.colorSpace = THREE.NoColorSpace; carpet.flipY = false;

const cam = new THREE.PerspectiveCamera(64, 1, 0.05, 2500), scene = new THREE.Scene(), city = makeJungle(LOW), rain = await makeRain(LOW, here), cityCam = cam.clone();
// a 256 x 256 table of random numbers: smooth noise becomes one texture read instead of arithmetic
const noise = (() => { const a = new Uint8Array(65536); let s = 77; for (let i = 0; i < 65536; i++) a[i] = (s = (s * 16807) % 2147483647) / 2147483647 * 255; const t = new THREE.DataTexture(a, 256, 256, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const U = { T: { value: 0 }, SW: { value: new THREE.Vector4(0, 0, 1, 0) }, light: { value: light }, ldir: { value: ldir }, carpet: { value: carpet }, cAlb: { value: cAlb }, cNr: { value: cNr }, rain: { value: rain.out }, noise: { value: noise }, moonC: { value: city.moon }, moonVP: { value: city.moonVP }, fsA: { value: null }, fsB: { value: null }, fmA: { value: new THREE.Matrix4() }, fmB: { value: new THREE.Matrix4() },
  ...Object.fromEntries(['airR', 'airG', 'airB'].map((k, c) => { const [x, y, z] = PROBES.n, n = x * y * z * 4, t = new THREE.Data3DTexture(new Uint16Array(ab, c * n * 2, n), x, y, z); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return [k, { value: t }]; })), cityVP: { value: new THREE.Matrix4() }, cityAt: { value: cityCam.position }, city: { value: null }, RES: { value: new THREE.Vector2() } };

const v3 = a => `vec3(${a.map(x => x.toFixed(4))})`, f2 = x => x.toFixed(3);
const COMMON = SKY + /* glsl */`
uniform float T; uniform vec2 RES; uniform sampler2D noise, moonC; uniform sampler2DShadow fsA, fsB; uniform mat4 moonVP, fmA, fmB; const float LX = ${LEFT_X.toFixed(3)}, RH = ${ROOM.h.toFixed(2)}, SE = ${(WIN_Z + SIDE).toFixed(3)};
uniform vec4 SW; const float EYE = ${f2(EYE)}, WZ = ${WIN_Z.toFixed(3)};
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(noise, (i + f + .5) / 256., 0.).r; }
// THE BEAMS (scene.js): x = the moon through the leaves and the window, y = the roof slots, z = spare (SW.w is 0)
const vec3 FD = ${v3(FLOOD.d)}, FC = ${v3(FLOOD.c)}, SD = ${v3(SLOTS.d)}, SC = ${v3(SLOTS.c)}, QC = vec3(.13, .16, .20);
// the two windows: how far inside the front one's outline (square and frameless on the left, where it meets the other), and the side one's
float sdF(vec2 q){ q.y -= RH * .5; if (q.x < 0.) return RH * .5 - abs(q.y); vec2 w = vec2(q.x, abs(q.y)) - vec2(${f2(ROOM.w / 2 - ROOM.r)}, ${f2(ROOM.h / 2 - ROOM.r)}); return ${f2(ROOM.r)} - length(max(w, 0.)) - min(max(w.x, w.y), 0.); }
float sdS(vec2 q){ return min(SE - q.x, RH * .5 - abs(q.y - RH * .5)); }
// shadows of the furniture, from the moon (A) and from the roof slots (B): drawn once, nothing in here moves
float shade(sampler2DShadow s, mat4 M, vec3 p, float so){ vec3 q = (M * vec4(p, 1.)).xyz * .5 + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 1.; if (so < .5) return textureLod(s, vec3(q.xy, q.z - .0008), 0.);
  so = min(so, 1.6); float a = 0.; for (int i = 0; i < 16; i++) a += textureLod(s, vec3(q.xy + (vec2(float(i % 4), float(i / 4)) - 1.5) * so / 2048., q.z - .0008), 0.); return a / 16.; }
float slot(vec2 q, float so){ float k = q.x / ${f2(SLOTS.pitch)} + ${f2(SLOTS.n / 2)}, x = abs(fract(k) - .5) * ${f2(SLOTS.pitch)}, z = min(q.y - (${f2(SLOTS.z0)}), ${f2(SLOTS.z1)} - q.y); return smoothstep(-so, so, ${f2(SLOTS.w / 2)} - x) * smoothstep(-so, so, z) * step(0., k) * step(k, ${f2(SLOTS.n)}); }
vec3 beams(vec3 p, float streak){
  float tz = (p.z - WZ) / FD.z, tx = (p.x - LX) / FD.x, t = min(tz, tx), u = (${f2(ROOM.h)} - p.y) / -SD.y; vec3 o = p - FD * t, m = (moonVP * vec4(p, 1.)).xyz * .5 + .5; vec2 q;
  float w = smoothstep(-1., 1., ((tz < tx ? sdF(o.xy) : sdS(o.zy)) - ${f2(FRAME)}) / (.02 + .012 * t)), leaf = 0., lod = .9 + .24 * t;      // the leaves' real shadow (jungle.js), softer the further it has fallen
  if (w > 0.) { if (streak > .9) leaf = 1. - textureLod(moonC, m.xy, lod + .6).r; else { float e = exp2(lod) * .6 / float(textureSize(moonC, 0).x); for (int i = 0; i < 4; i++) leaf += .25 - .25 * textureLod(moonC, m.xy + vec2(i < 2 ? e : -e, i % 2 == 0 ? e : -e), lod).r; }
    w *= smoothstep(.08, .92, leaf) * shade(fsA, fmA, p, streak > .9 ? 0. : 1. + t * .22); }
  vec3 b = vec3(w, slot(p.xz - SD.xz * u, .012 + .013 * u) * mix(1., .3 + 1.3 * vn((p.xz - SD.xz * u) * vec2(1.3, 1.1) + T * .05), .8), 0.); if (b.y > 0.) b.y *= shade(fsB, fmB, p, streak > .9 ? 0. : 1.2);
  return b; }
vec3 lit(vec3 p, vec3 n){ vec3 b = beams(p + n * .012, .7); return FC * b.x * max(-dot(n, FD), 0.) + SC * b.y * max(-dot(n, SD), 0.); }
// the windows, seen in something shiny at p looking along R
vec3 wrefl(vec3 p, vec3 R, float rough){ float a = 0.; if (R.z < -.01) { float k = (WZ - p.z) / R.z, so = .02 + k * rough; vec3 q = p + R * k; a = smoothstep(-so, so, min(sdF(q.xy), q.x - LX)); } if (R.x < -.01) { float k = (LX - p.x) / R.x, so = .02 + k * rough; vec3 q = p + R * k; a = max(a, smoothstep(-so, so, min(sdS(q.zy), q.z - WZ))); }
  if (a <= 0.) return vec3(0.); float g = atan(R.x, -R.z), tr = mix(.35 + 1.1 * smoothstep(.3, .7, vn(vec2(g * 9., R.y * 1.5 + 3.)) * .7 + vn(vec2(g * 31., R.y * 5.)) * .3), 1., clamp(rough * 5., 0., 1.)); return sky(R) * a * tr * (2.2 + 5. * pow(max(-dot(R, FD), 0.), 6.)); }
// damp air in the room: how much window light it scatters towards you on the way to p (the integral is exact)
// EYE: at midnight your eyes are used to the dark, so the room reads brighter than the baked light alone
vec3 haze(vec3 c, vec3 o, vec3 p){
  vec3 d = p - o; float L = length(d); d /= L; const float k = 3.6; float a = (o.z - WZ) / k, b = d.z / k, w = abs(b) < 1e-3 ? L / (1. + a * a) : (atan(a + b * L) - atan(a)) / b;
  return c * exp(-L * .022) + vec3(.010, .013, .019) * w * .0105;
}`;
const VERT = `attribute vec2 uv1; attribute vec3 tan1; varying vec3 W, N, TG; varying vec2 UV, LM; void main(){ W = position; N = normal; TG = tan1; UV = uv; LM = uv1; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const FR = COMMON + /* glsl */`uniform sampler2D light, ldir, carpet, cAlb, cNr; varying vec3 W, N, TG; varying vec2 UV, LM;
float vs(vec2 k, float o){ return vn(UV * k + o); }
`;
const mats = {
  carpet: /* glsl */`
  void main(){
    vec3 n = normalize(N), V = normalize(cameraPosition - W), tg = normalize(TG - n * dot(TG, n)), bt = cross(n, tg); if (dot(bt, dFdx(W)) * dFdx(UV.y) + dot(bt, dFdy(W)) * dFdy(UV.y) < 0.) bt = -bt;
    vec2 re = min(UV - vec2(2., 0.), vec2(${RUG.w.toFixed(2)}, ${RUG.d.toFixed(2)}) - UV + vec2(2., 0.)); if (min(re.x, re.y) < .016 * vn(UV * 90.)) discard;      // a shaggy edge, not a cut line
    float dist = length(cameraPosition - W); vec2 uv = UV / ${TILE.toFixed(2)}, gx = dFdx(uv), gy = dFdy(uv); vec3 v = vec3(dot(V, tg), dot(V, bt), dot(V, n));
    // look down INTO the pile: march the view ray through the tufts, near you only
    float deep = smoothstep(5., 1.6, dist); 
    #if STEPS > 0
    if (deep > 0.) { vec2 st = -v.xy / max(v.z, .22) * (.013 * deep / ${TILE.toFixed(2)}) / float(STEPS); float z = 1., dz = 1. / float(STEPS), hp = 1., hh = 1.; vec2 q = uv;
      for (int i = 0; i < STEPS; i++) { hh = textureGrad(carpet, q, gx, gy).b; if (hh >= z) break; hp = hh; q += st; z -= dz; }
      float a = hh - z, b = z + dz - hp; uv = q - st * clamp(a / max(a + b, 1e-3), 0., 1.); }
    #endif
    vec3 c = textureGrad(carpet, uv, gx, gy).rgb; float hgt = c.b; vec2 nx = c.rg * 2. - 1.;
    // the nap: feet and a vacuum have brushed it different ways, so it goes lighter and darker as you move
    float big = vs(vec2(.9), 0.) * .6 + vs(vec2(2.4), 4.) * .3 + vs(vec2(6.3), 0.) * .1, ang = big * 9.; vec2 lean = vec2(cos(ang), sin(ang)) * smoothstep(.25, .7, vs(vec2(1.5), 9.));
    float floorK = smoothstep(.75, .97, n.y), nap = dot(lean, v.xy) * (.05 + .26 * floorK);
    vec3 E = texture2D(light, LM).rgb * EYE * (1. + SW.w * vec3(.6, .7, .85)), L = normalize(texture2D(ldir, LM).rgb * 2. - 1.), nn = normalize((tg * nx.x + bt * nx.y) * mix(1.0, .45, smoothstep(1.5, 5., dist)) + n);
    float wrap = .45, s = (max(dot(nn, L), -wrap) + wrap) / (max(dot(n, L), .0) + wrap); s = clamp(mix(1., s, .8), .1, 1.9);
    float far = smoothstep(1.5, 5.5, dist), occ = mix(mix(.34, .74, far), mix(1.16, 1.08, far), smoothstep(.05, .85, hgt)), nv = max(dot(n, V), 0.);
    vec3 alb = vec3(${MATS.carpet.albedo}) * (.86 + .28 * vs(vec2(3.1), 20.)) * (1. - .16 * floorK * smoothstep(.45, .75, vs(vec2(.8, .35), 3.)));
    alb = mix(alb, alb * vec3(1.03, 1., .95), vn(UV * 41.) * .5);
    vec3 col = alb * E / PI * s * occ * (1. + nap) + E / PI * alb * pow(1. - nv, 4.) * .55 * occ + alb * lit(W, normalize(mix(n, nn, .7))) / PI * mix(occ, 1., .25) * (1. + nap);      // the last part: fibres catch light at a flat angle
    gl_FragColor = vec4(haze(col, cameraPosition, W), 1.);
  }`,
  // BOARD-MARKED CONCRETE: cast in panels, with joints, tie holes, damp and age
  concrete: /* glsl */`
  void main(){
    vec3 n = normalize(N), V = normalize(cameraPosition - W), tg = normalize(TG - n * dot(TG, n)), bt = cross(n, tg); if (dot(bt, dFdx(W)) * dFdx(UV.y) + dot(bt, dFdy(W)) * dFdy(UV.y) < 0.) bt = -bt;
    vec2 p = UV / ${SLAB.toFixed(2)}, id = floor(p), f = fract(p) * ${SLAB.toFixed(2)}, fw = max(fwidth(UV), vec2(.0015)); float r = h21(mod(id, vec2(89., 97.)) + 3.), px = max(fw.x, fw.y), dist = length(cameraPosition - W);
    vec2 cu = UV / 2.4; vec3 t = texture2D(cAlb, cu).rgb, m = texture2D(cNr, cu).rgb; t = t * t; vec2 nm = m.rg * 2. - 1.;
    vec2 j = min(f, ${SLAB.toFixed(2)} - f); float jd = min(j.x, j.y), joint = 1. - smoothstep(.004, .008 + px, jd), lip = (1. - smoothstep(.0, .035, jd)) * .5;       // the joints
    vec2 h = abs(f - ${(SLAB / 2).toFixed(2)}) - ${(SLAB / 4).toFixed(2)}; float hd = length(h), hole = 1. - smoothstep(.017, .021 + px, hd), ring = smoothstep(.045 + px, .03, hd) * (1. - hole); nm += normalize(h + 1e-5) * (smoothstep(.026 + px, .019, hd) * .8) * step(.012, hd);      // four tie holes a panel
    float g = dot(t, vec3(.333)) / .155, damp = smoothstep(.52, .86, vs(vec2(.42, .16), 11.) * .7 + vs(vec2(2.1, .5), 5.) * .3), age = vs(vec2(.9), 2.) * .6 + vs(vec2(4.2), 7.) * .4;
    vec3 alb = vec3(${MATS.concrete.albedo}) * mix(1., clamp(g, .3, 1.8), .85) * (.90 + .16 * r) * (.80 + .36 * age) * (1. - .34 * damp) * (1. - .8 * joint) * (1. - lip * .22) * (1. - .85 * hole) * (1. - .16 * ring);
    vec3 E = texture2D(light, LM).rgb * EYE * (1. + SW.w * vec3(.6, .7, .85)), L = normalize(texture2D(ldir, LM).rgb * 2. - 1.), nn = normalize(tg * nm.x * .9 + bt * nm.y * .9 + n);
    float s = clamp((max(dot(nn, L), -.2) + .2) / (max(dot(n, L), .06) + .2), .2, 1.9); vec3 col = alb * (E * s + lit(W, nn)) / PI;
    if (n.y < -.95) { float o = slot(W.xz, .004 + px * .5); if (o > 0.) {      // a slit: you look up through the slab
      vec3 up = -V; float th = .42, k = floor(W.x / ${f2(SLOTS.pitch)}) + .5, sx = up.x > 0. ? 1. : -1., tx = (k * ${f2(SLOTS.pitch)} + sx * ${f2(SLOTS.w / 2)} - W.x) / (abs(up.x) < 1e-4 ? 1e-4 : up.x), tz = ((up.z > 0. ? ${f2(SLOTS.z1)} : ${f2(SLOTS.z0)}) - W.z) / (abs(up.z) < 1e-4 ? 1e-4 : up.z), ty = th / max(up.y, 1e-3), tt = min(tx, tz);
      vec3 inn = ty < tt ? SC * .55 : SC * .16 * (.25 + .75 * clamp(tt * up.y / th, 0., 1.)) * (tx < tz && sx < 0. ? 1.5 : .7); col = mix(col, inn, o); } }
    // smooth concrete at a low angle: the windows lie in it, soft and long
    col += wrefl(W, reflect(-V, normalize(mix(n, nn, .35))), .22 * (.6 + m.b)) * (.03 + .55 * pow(1. - max(dot(n, V), 0.), 5.)) * (.18 + .45 * damp + .15 * smoothstep(.8, 1., n.y)) * (1. - .7 * joint);
    gl_FragColor = vec4(haze(col, cameraPosition, W), 1.);
  }`,
  metal: /* glsl */`
  void main(){ vec3 n = normalize(N), V = normalize(cameraPosition - W), E = texture2D(light, LM).rgb * EYE * (1. + SW.w * vec3(.6, .7, .85)), R = reflect(-V, n); float f = .05 + .5 * pow(1. - max(dot(n, V), 0.), 5.);
    vec3 col = vec3(${MATS.metal.albedo}) * E / PI + sky(R) * f * smoothstep(.3, -.5, R.z) + vec3(.0011, .0013, .0017) * f; gl_FragColor = vec4(haze(col, cameraPosition, W), 1.); }`,
};
// geometry: one mesh per material
const S = buildScene();
for (const id of Object.keys(mats)) {
  const P = [], N = [], TG = [], UV = [], LM = [], I = [];
  for (const p of S.patches) if (p.mat === id && !p.occ) {
    const o = P.length / 3;
    for (let j = 0; j <= p.nv; j++) for (let i = 0; i <= p.nu; i++) {
      const u = i / p.nu, v = j / p.nv, q = p.f(u, v), a = p.f(Math.min(u + 1e-4, 1), v), b = p.f(Math.max(u - 1e-4, 0), v), l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1;
      P.push(q[0], q[1], q[2]); N.push(q[3], q[4], q[5]); TG.push(...(p.tan || [(a[0] - b[0]) / l, (a[1] - b[1]) / l, (a[2] - b[2]) / l])); UV.push(...p.uv(u, v)); LM.push(((p.lx || 0) + .5 + u * ((p.lw || 1) - 1)) / M.w, ((p.ly || 0) + .5 + v * ((p.lh || 1) - 1)) / M.h);
      if (i < p.nu && j < p.nv) { const k = o + j * (p.nu + 1) + i; I.push(k, k + 1, k + p.nu + 2, k, k + p.nu + 2, k + p.nu + 1); }
    }
  }
  const g = new THREE.BufferGeometry(), at = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); at('position', P, 3); at('normal', N, 3); at('tan1', TG, 3); at('uv', UV, 2); at('uv1', LM, 2); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, defines: { STEPS: LOW ? 0 : 14, PI: Math.PI }, vertexShader: VERT, fragmentShader: FR + mats[id] })); m.frustumCulled = false; scene.add(m);
}
// THE WINDOWS: two panes, wet outside, misted at the edges, meeting in a bare glass corner. The rain runs on round it.
for (const side of [0, 1]) { const glass = new THREE.Mesh(side ? new THREE.PlaneGeometry(SIDE, ROOM.h).rotateY(Math.PI / 2).translate(LEFT_X + .02, ROOM.h / 2, WIN_Z + SIDE / 2) : new THREE.PlaneGeometry(ROOM.w, ROOM.h).translate(0, ROOM.h / 2, GLASS_Z), new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, defines: { SIDEW: side, TAPS: LOW ? 4 : 8, SMALL: LOW ? '.75' : '.58', PX0: PANE.x0.toFixed(3), PW: PANE.w.toFixed(3), PH: PANE.h.toFixed(3) },
  vertexShader: `varying vec3 W; varying vec2 G; void main(){ W = position; G = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  fragmentShader: COMMON + /* glsl */`uniform sampler2D city, rain; uniform mat4 cityVP; uniform vec3 cityAt; varying vec3 W; varying vec2 G; const vec2 SZ = vec2(${ROOM.w.toFixed(2)}, ${ROOM.h.toFixed(2)});
  void main(){
    float ax = SIDEW == 1 ? LX - (W.z - WZ) : W.x, edge = SIDEW == 1 ? sdS(W.zy) : sdF(W.xy); vec2 wp = vec2(ax, W.y);      // ax: metres along the glass, carrying on round the corner
    if (edge < 0.) discard;
    vec3 V = normalize(W - cameraPosition); float dist = length(W - cameraPosition);
    // which pane, and where on it 
    float px = (ax - PX0) / PW, pane = floor(px); vec2 g = vec2(fract(px), W.y / PH), dg = vec2(1. / PW, 1. / PH), gx = dFdx(wp) * dg, gy = dFdy(wp) * dg; vec4 rn = textureGrad(rain, g, gx, gy);
    float wet = rn.a; vec2 n = rn.xy / max(wet, .05) * 5.5; n *= .5 / max(length(n), .5); n *= smoothstep(0., .4, wet); float mist = clamp(rn.b * (.62 + .5 * vn(wp * 1.1 + 7.)) * (.55 + .6 * smoothstep(1.7, .1, edge)), 0., 1.);
    // raindrop-fx's lens: the drop shows the whole view, small and upside down
    vec4 cp = cityVP * vec4(W + V * 2.6, 1.);      // looked up as if everything stood 2.6 m behind the glass: right enough for the near plants when you walk
     vec2 uv = cp.xy / cp.w * .5 + .5 + n * vec2(.7, 1.05);
    float lod = max(mix(mix(.45, 2.5, mist), 1.1, wet) - SMALL, 0.), rot = h21(gl_FragCoord.xy + fract(T) * 91.) * 6.283; vec2 ts = vec2(textureSize(city, 0)); vec3 c = vec3(0.);
    for (int i = 0; i < TAPS; i++) { float a = rot + float(i) * 2.399, r = sqrt((float(i) + .5) / float(TAPS)); c += textureLod(city, clamp(uv + vec2(cos(a), sin(a)) * r * exp2(lod) / ts, .004, .996), max(lod - .8, 0.)).rgb; } c /= float(TAPS);
    c *= vec3(.80, .82, .82);                                                             // smoked glass
    vec3 mc = sky(vec3(V.x, 0., V.z)) * 1.35; c = mix(c, mc, mist * .30);           // mist: milky, softer
    // its light: a soft shade from the sky side, a dark rim, a glint
    float up = -n.y * 2., rim = dot(n, n) * 4.; c *= mix(1., clamp((1.12 - .50 * up) * (1. - .62 * rim * rim), .12, 1.7), wet);      // backlit: sky low in the drop, ground high, dark rim
    vec2 gl = n * 2. - vec2(.22, -.52); c += sky(vec3(0., 1., 0.)) * exp(-dot(gl, gl) * 42.) * wet * .55;
    // rain falling past outside
    float fall = 0.; for (int i = 0; i < 2; i++) { float fi = float(i), z = 1.6 + fi * 2.2; vec3 h3 = cameraPosition + V * (SIDEW == 1 ? (LX - z - cameraPosition.x) / V.x : (WZ - z - cameraPosition.z) / V.z); vec2 p = vec2(SIDEW == 1 ? -h3.z : h3.x, h3.y) * vec2(26. - fi * 8., .55); p.x += p.y * .55; float id = floor(p.x), y = p.y + T * (4.6 + h21(vec2(id, fi)) * 1.6) + h21(vec2(id, 3. + fi)) * 40.; fall += smoothstep(.46, .5, abs(fract(p.x) - .5) + .47) * 0. + (1. - smoothstep(0., .10, abs(fract(p.x) - .5))) * smoothstep(.90, .97, fract(y)) * smoothstep(1., .985, fract(y)) * step(.5, h21(vec2(id, floor(y)))); } c += vec3(.8, .92, 1.) * fall * .016; c *= 1. - .75 * smoothstep(.014, .008, SIDEW == 1 ? W.z - WZ - .045 : W.x - LX - .02);      // the last bit: the thin dark seam in the corner
   
    gl_FragColor = vec4(haze(c, cameraPosition, W), 1.);
  }` })); glass.frustumCulled = false; scene.add(glass); }

// THE FURNITURE (furniture.js): soft light from the baked air, hard light from the beams, the windows lying in the leather and the steel
const things = new THREE.Scene(), PICKS = [], FB = buildFurniture(LOW ? .6 : 1, PICKS), FCOM = COMMON + /* glsl */`uniform highp sampler3D airR, airG, airB; uniform sampler2D records; uniform float discId, spin, discY; vec2 cell(vec2 q, float id){ return vec2((mod(id, 5.) + q.x) / 5., 1. - (floor(id / 5.) + 1. - q.y) / 6.); } varying vec3 W, N; varying float K; varying vec2 UV;
  vec3 airq(vec3 p){ vec3 n = vec3(${PROBES.n.map(x => x + '.').join(',')}); return (clamp((p - ${v3(PROBES.lo)}) / (${v3(PROBES.hi)} - ${v3(PROBES.lo)}), 0., 1.) * (n - 1.) + .5) / n; }
  vec3 airE(vec3 p, vec3 n){ vec3 q = airq(p); vec4 w = vec4(PI, n * PI * 2.); return max(vec3(dot(texture(airR, q), w), dot(texture(airG, q), w), dot(texture(airB, q), w)), 0.) * EYE; }
  vec3 airL(vec3 p, vec3 n){ vec3 q = airq(p); vec4 w = vec4(1., n * 2.); return max(vec3(dot(texture(airR, q), w), dot(texture(airG, q), w), dot(texture(airB, q), w)), 0.) * EYE; }
  void main(){ vec3 V = normalize(cameraPosition - W), n = normalize(N); if (dot(n, V) < 0.) n = -n; float d = length(cameraPosition - W), nv = max(dot(n, V), 0.), low = mix(.35, 1., smoothstep(.0, .42, W.y)); vec3 col;`;
const REC = await new THREE.TextureLoader().loadAsync(new URL('tex/records.webp', here).href); REC.colorSpace = THREE.SRGBColorSpace; REC.anisotropy = LOW ? 4 : 12; U.records = { value: REC };      // his sleeves and their spines (tools/records.py)
const DK = PLACES.find(p => p.kind === 'deck'), DC = [DK.x + DISC.x * Math.cos(DK.yaw) + DISC.z * Math.sin(DK.yaw), DISC.y, DK.z - DISC.x * Math.sin(DK.yaw) + DISC.z * Math.cos(DK.yaw)];
const ARMW = `vec2(${(DK.x + ARM.x * Math.cos(DK.yaw) + ARM.z * Math.sin(DK.yaw)).toFixed(4)}, ${(DK.z - ARM.x * Math.sin(DK.yaw) + ARM.z * Math.cos(DK.yaw)).toFixed(4)})`;
for (const [k, v] of Object.entries({ discId: 6, spin: 0, discY: 0, armA: new THREE.Vector2(.42, 0), pullA: new THREE.Vector4(0, 0, 0, -1), pullB: new THREE.Vector4(0, 0, 0, -1) })) U[k] = { value: v };
const STUFF = {
  // printed card, a little sheen
  sleeve: `vec3 a = texture2D(records, K > 2.5 && K < 3.5 ? UV + vec2(mod(discId, 5.) / 5., -floor(discId / 5.) / 6.) : UV).rgb * .85 + .006, b = beams(W + n * .012, .7), H = normalize(V - FD); float F = .035 + .4 * pow(1. - nv, 5.);
    col = a * (airE(W, n) * low + FC * b.x * max(-dot(n, FD), 0.) + SC * b.y * max(-dot(n, SD), 0.)) / PI + wrefl(W, reflect(-V, n), .25) * F + FC * b.x * max(-dot(n, FD), 0.) * pow(max(dot(n, H), 0.), 30.) * .05;`,
  // the record: grooves pull every light into a line through the middle; the label turns at 33 1/3
  vinyl: `float r = length(UV), an = -spin, c = cos(an), s = sin(an); vec3 b = beams(W + n * .012, .7), t = normalize(cross(vec3(0., 1., 0.), W - ${v3(DC)} + 1e-5)); vec3 lh = normalize(V - FD); float g = pow(max(1. - pow(dot(t, lh), 2.), 0.), 90.) * max(dot(n, lh), 0.), gap = smoothstep(.012, .0, abs(fract(r * 5.3 + .1) - .5)), F = .05 + .5 * pow(1. - nv, 5.);
    vec3 a = vec3(.008); if (r < .331) { vec2 q = mat2(c, -s, s, c) * vec2(UV.x, -UV.y) / .331 * .47 + .5; a = texture2D(records, cell(q, discId)).rgb * .85; if (r < .024) a = vec3(.3); } else g *= 1. - .5 * gap;
    col = a * (airE(W, n) + FC * b.x * max(-FD.y, 0.)) / PI + (r < .331 ? vec3(0.) : FC * b.x * g * .30) + wrefl(W, reflect(-V, normalize(n + t * .0 + (W - ${v3(DC)}) * sin(r * 900.) * .15)), .10) * (F + .05); float al = 1. - smoothstep(.25, 1., discY); gl_FragColor = vec4(haze(col, cameraPosition, W) * al, al); return;`,
  // black leather, worn soft: a fine grain, a few long creases, light lying along the piping
  leather: `float f = smoothstep(4.5, .8, d); vec3 g = vec3(vn(W.xz * 210. + W.y * 90.), vn(W.zy * 210. + W.x * 70.), vn(W.xy * 210.)) - .5, cr = vec3(vn(W.xz * 26. + W.y * 17.), vn(W.zy * 26.), vn(W.xy * 26. + 5.)) - .5; n = normalize(n + (g * .20 + cr * .16) * f); nv = max(dot(n, V), 0.);
    vec3 b = beams(W + n * .012, .7), H = normalize(V - FD), H2 = normalize(V - SD), alb = vec3(.0125, .0122, .0125) * (.8 + .5 * vn(W.xz * 9. + W.y * 6.)); float F = .062 + .6 * pow(1. - nv, 5.), sh = .17 + .08 * cr.x;
    col = alb * (airE(W, n) * low + FC * b.x * max(-dot(n, FD), 0.) + SC * b.y * max(-dot(n, SD), 0.)) / PI + (wrefl(W, reflect(-V, n), sh) + airL(W, reflect(-V, n)) * 1.5 * low) * F
      + FC * b.x * max(-dot(n, FD), 0.) * (pow(max(dot(n, H), 0.), 26.) * .055 + pow(max(dot(n, H), 0.), 110.) * .10) + SC * b.y * max(-dot(n, SD), 0.) * pow(max(dot(n, H2), 0.), 40.) * .12;`,
  chrome: `vec3 R = reflect(-V, n), b = beams(W + n * .012 - FD * .07, .7), H = normalize(V - FD); float F = .58 + .4 * pow(1. - nv, 5.); vec3 fl = vec3(0.); if (R.y < -.04) { float k = W.y / -R.y; vec3 q = W + R * k; if (k < 9.) fl = lit(vec3(q.x, .035, q.z), vec3(0., 1., 0.)) * .11 * smoothstep(9., 4., k); }
    col = vec3(.95, .98, 1.) * F * (wrefl(W, R, .015) * 1.5 + fl + airL(W, R) * mix(.45, .30, smoothstep(-.1, .5, R.y)) * low + min(FC * b.x * pow(max(dot(n, H), 0.), 420.) * 2.2, vec3(3.)) + FC * b.x * .012);
    if (K > .5 && K < 1.5) col = col * .45 + vec3(.30, .31, .32) * (.9 + .2 * vn(vec2(W.x * 4., W.z * 900.))) * (airE(W, n) + FC * b.x * max(-dot(n, FD), 0.) + SC * b.y * max(-dot(n, SD), 0.)) / PI + wrefl(W, R, .3) * .25;`,
  wood: `vec3 b = beams(W + n * .012, .7); float gr = vn(vec2(W.x * 3. + W.z * 3., W.y * 90.)); col = vec3(.020, .017, .015) * (.7 + .6 * gr) * (airE(W, n) * low + FC * b.x * max(-dot(n, FD), 0.)) / PI + wrefl(W, reflect(-V, n), .12) * (.03 + .5 * pow(1. - nv, 5.));`,
  glass: `vec3 R = reflect(-V, n), b = beams(W + n * .012, .7), H = normalize(V - FD); float F = n.y > .5 ? .05 + .95 * pow(1. - nv, 4.) : .22; col = (wrefl(W, R, .01) + airL(W, R)) * F + FC * b.x * pow(max(dot(n, H), 0.), 900.) * 1.5 + (n.y > .5 ? vec3(0.) : airL(W, n) * vec3(.10, .22, .19)); gl_FragColor = vec4(haze(col, cameraPosition, W), n.y > .5 ? F * .8 + .05 : .75); return;`,
};
const furn = [];
{ const c = Math.cos(DK.yaw), s = Math.sin(DK.yaw); PICKS.push({ deck: true, c: [DK.x, .665, DK.z], ax: [[c, 0, -s], [0, 1, 0], [s, 0, c]], h: [.24, .06, .19] }); }
const records = SHOT ? null : makeRecords({ U, picks: PICKS, deck: DK, window: { x: LEFT_X, z: WIN_Z, end: WIN_Z + SIDE } }); window.__rec = records; window.__picks = PICKS;
for (const [id, src] of Object.entries(STUFF)) { const o = FB[id], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(o.t, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i);
  const see = id === 'glass' || id === 'vinyl', mm = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, defines: { PI: Math.PI }, transparent: see, depthWrite: !see, premultipliedAlpha: true, blending: see ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute float k; uniform vec4 pullA, pullB; uniform vec2 armA; uniform float discY; varying vec3 W, N; varying float K; varying vec2 UV; void main(){ W = position; N = normal; K = k; UV = uv; if (abs(k - pullA.w) < .5) W += pullA.xyz; if (abs(k - pullB.w) < .5) W += pullB.xyz;
      ${id === 'vinyl' ? 'W.y += discY * discY * .16;' : ''} if (abs(k - 2.) < .5) { vec2 a = ${ARMW}, d = W.xz - a; float c = cos(armA.x), s = sin(armA.x); W.xz = a + vec2(d.x * c + d.y * s, d.y * c - d.x * s); W.y += armA.y * length(d) * 4.4; N.xz = vec2(N.x * c + N.z * s, N.z * c - N.x * s); }      // the arm swings and lifts
      gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); }`, fragmentShader: FCOM + src + ` gl_FragColor = vec4(haze(col, cameraPosition, W), 1.); }` })); mm.frustumCulled = false; mm.userData.see = see; scene.add(mm); furn.push(mm); if (!see) { const c = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); c.frustumCulled = false; things.add(c); } }
// their shadows: one picture from the moon, one from the roof slots, drawn once
for (const [k, dir] of [['A', FLOOD.d], ['B', SLOTS.d]]) { const dt = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter; const t = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: dt }), c = new THREE.OrthographicCamera(-6.4, 6.4, 6.4, -6.4, 1, 26), at = new THREE.Vector3(.2, .4, -.5); c.position.copy(at).addScaledVector(new THREE.Vector3(...dir), -12); c.lookAt(at); c.updateMatrixWorld(); renderer.setRenderTarget(t); renderer.clear(); renderer.render(things, c); U['fs' + k].value = t.depthTexture; U['fm' + k].value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); }

// THE RAYS: the same beams, seen in the damp air. Marched into a tiny picture (soft anyway) and laid over the room.
const raysM = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, defines: { N: LOW ? 14 : 32 }, vertexShader: `varying vec3 W; void main(){ W = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, fragmentShader: COMMON + /* glsl */`varying vec3 W;
  float hg(float m){ return .84 / pow(1.16 - .8 * m, 1.5); }
  void main(){ vec3 d = W - cameraPosition; float L = length(d); d /= L; float j = fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))), st = L / float(N); vec3 s = vec3(0.);
    for (int i = 0; i < N; i++) { float t = (float(i) + j) * st; vec3 p = cameraPosition + d * t; s += beams(p, 1.) * (.55 + .9 * vn(vec2(p.x + p.y * .6, p.z - p.y * .4) * .9 + vec2(T * .11, -T * .07))) * exp(-t * .05); }
    s *= st * AIR; gl_FragColor = vec4(FC * s.x * RAYS * min(hg(-dot(d, FD)), 2.4) + SC * s.y * 7. * hg(-dot(d, SD)), 1.); }` }); raysM.defines.AIR = '.0042'; raysM.defines.RAYS = '3.0';
// passes
const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, ...o }), mip = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter };
const rtRays = rt(), rtCity = rt(mip), rtRoom = rt({ samples: LOW ? 2 : 4 }), rtB = rt(mip), rtG2 = rt(); U.city.value = rtCity.texture;
const fs = new THREE.Scene(), fcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; fs.add(quad);
const FV = `varying vec2 uvv; void main(){ uvv = uv; gl_Position = vec4(position.xy, 0., 1.); }`, PU = { src: { value: null }, blo: { value: rtB.texture }, glow: { value: rtG2.texture }, rays: { value: rtRays.texture }, T: U.T, RES: U.RES };
const down = new THREE.ShaderMaterial({ uniforms: PU, vertexShader: FV, depthTest: false, depthWrite: false, fragmentShader: `uniform sampler2D src; varying vec2 uvv; void main(){ vec2 e = 1. / vec2(textureSize(src, 0)); vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 s = texture2D(src, uvv + e * vec2(i % 2 == 0 ? -1. : 1., i < 2 ? -1. : 1.)).rgb; c += min(s, vec3(6.)); } gl_FragColor = vec4(c * .25, 1.); }` });
const glowM = new THREE.ShaderMaterial({ uniforms: PU, vertexShader: FV, depthTest: false, depthWrite: false, fragmentShader: `uniform sampler2D blo; varying vec2 uvv;
  vec3 bl(float l){ vec2 e = exp2(l) / vec2(textureSize(blo, 0)) * .75; vec3 c = vec3(0.); for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i % 3) - 1., float(i / 3) - 1.); c += textureLod(blo, uvv + o * e, l).rgb * (o.x == 0. ? 2. : 1.) * (o.y == 0. ? 2. : 1.); } return c / 16.; }
  void main(){ gl_FragColor = vec4(bl(1.6) * .3 + bl(3.) * .26 + bl(4.6) * .26 + bl(6.) * .18, 1.); }` });
const post = new THREE.ShaderMaterial({ uniforms: PU, vertexShader: FV, depthTest: false, depthWrite: false, fragmentShader: /* glsl */`uniform sampler2D src, glow, rays; uniform float T; uniform vec2 RES; varying vec2 uvv;
  float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){
    vec3 c = texture2D(src, uvv).rgb, b = texture2D(glow, uvv).rgb; c = mix(c, b, .15); { vec2 e = 1. / vec2(textureSize(rays, 0)); vec3 r = vec3(0.); for (int i = 0; i < 9; i++) r += texture2D(rays, uvv + e * 1.25 * (vec2(float(i % 3), float(i / 3)) - 1.)).rgb; c += r / 9.; } vec2 v = uvv - .5; c *= 1. - dot(v, v) * .62;
    c *= EXPO; c = c * vec3(.99, 1., 1.02);
    c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); float l = dot(c, vec3(.3, .59, .11));
    c = mix(vec3(l), c, .94); c += vec3(-.002, .000, .008) * (1. - l) ; float g = h(gl_FragCoord.xy + fract(T * 7.3) * 517.) + h(gl_FragCoord.xy * 1.7 + fract(T * 3.1) * 311.) - 1.; c += g * (.030 - .016 * l);
    gl_FragColor = vec4(c, 1.); }`, defines: { EXPO: '2.9' } });
const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(fs, fcam); };
let scale = 1, cityDue = 0;
function resize() { const W = innerWidth, H = innerHeight, px = Math.min(devicePixelRatio, 2) * Math.min(1, Math.sqrt((LOW ? 1.0e6 : 3.2e6) / (W * H * Math.min(devicePixelRatio, 2) ** 2))) * scale, w = Math.round(W * px), h = Math.round(H * px); renderer.setSize(w, h, false); rtRoom.setSize(w, h); const cs = LOW ? .32 : .6; rtCity.setSize(w * cs | 0, h * cs | 0); city.size(w * cs | 0, h * cs | 0); rtB.setSize(w >> 1, h >> 1); rtRays.setSize(w / (LOW ? 4 : 3) | 0, h / (LOW ? 4 : 3) | 0); rtG2.setSize(w >> 3, h >> 3); cityDue = 0; U.RES.value.set(w, h); cam.aspect = W / H; cam.fov = W < H ? 74 : 54; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// you
const at = (Q.get('pos') || '2.5,1.62,4.1').split(',').map(Number), P = new THREE.Vector3(...at), vel = new THREE.Vector3(), keys = new Set(); let yaw = +(Q.get('yaw') || .42), pitch = +(Q.get('pitch') || -0.06), bob = 0, touch = null;
addEventListener('keydown', e => { keys.add(e.code); if (/^(Key[WASD]|Arrow)/.test(e.code)) $('hint').style.opacity = 0; }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const aim = new THREE.Vector3(), eye = new THREE.Vector3(), mouse = { x: -1, y: 0 }, locked = () => document.pointerLockElement === cv, ray = (x, y) => aim.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize();
cv.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }); cv.addEventListener('mouseleave', () => { mouse.x = -1; });
cv.addEventListener('click', e => { const l = locked(); if (records && records.click(cam.position, l ? ray(innerWidth / 2, innerHeight / 2) : ray(e.clientX, e.clientY))) { $('hint').style.opacity = 0; return; } if (!TOUCH) cv.requestPointerLock?.(); $('hint').style.opacity = 0; });
addEventListener('mousemove', e => { if (document.pointerLockElement === cv) { yaw -= e.movementX * .0019; pitch = Math.max(-1.35, Math.min(1.35, pitch - e.movementY * .0019)); } });
const T2 = new Map(); cv.addEventListener('touchstart', e => { for (const t of e.changedTouches) T2.set(t.identifier, { x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, walk: t.clientX < innerWidth * .4 }); $('hint').style.opacity = 0; }, { passive: true });
cv.addEventListener('touchmove', e => { for (const t of e.changedTouches) { const o = T2.get(t.identifier); if (!o) continue; if (!o.walk) { yaw += (t.clientX - o.x) * .005; pitch = Math.max(-1.35, Math.min(1.35, pitch + (t.clientY - o.y) * .005)); } o.x = t.clientX; o.y = t.clientY; } }, { passive: true });
for (const n of ['touchend', 'touchcancel']) cv.addEventListener(n, e => { for (const t of e.changedTouches) T2.delete(t.identifier); });
if (TOUCH) $('hint').textContent = 'Drag to look · left side to walk, push further to run';
function move(dt) {
  let f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')), s = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
  let touch2 = false; for (const o of T2.values()) if (o.walk) { touch2 = Math.hypot(o.x - o.sx, o.y - o.sy) > 95; s = Math.max(-1, Math.min(1, (o.x - o.sx) / 50)); f = Math.max(-1, Math.min(1, (o.sy - o.y) / 50)); }
  const l = Math.max(1, Math.hypot(f, s)), sp = keys.has('ShiftLeft') || keys.has('ShiftRight') || touch2 ? 3.9 : 1.75, vx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) / l * sp, vz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) / l * sp, k = 1 - Math.exp(-dt * 7); vel.x += (vx - vel.x) * k; vel.z += (vz - vel.z) * k;
  P.x += vel.x * dt; P.z += vel.z * dt; const lim = ROOM.w / 2 - .95; P.x = Math.max(LEFT_X + .45, Math.min(lim, P.x)); P.z = Math.max(WIN_Z + .42, Math.min(ROOM.d / 2 - .55, P.z));
  for (const f of FEET) { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), dx = P.x - f.x, dz = P.z - f.z, a = dx * c - dz * s, b = dx * s + dz * c, A = f.h[0] + .2, B = f.h[1] + .2; if (Math.abs(a) < A && Math.abs(b) < B) { const u = A - Math.abs(a), v = B - Math.abs(b), pa = u < v ? Math.sign(a || 1) * u : 0, pb = u < v ? 0 : Math.sign(b || 1) * v; P.x += pa * c + pb * s; P.z += -pa * s + pb * c; } }      // round the furniture, not through it
  const v = Math.hypot(vel.x, vel.z); bob += v * dt * (v > 2.2 ? 2.9 : 3.8);
}
let last = 0, n = 0, slow = 0, rainDt = 0; const t0 = performance.now(); window.__f = { ms: [], low: LOW, gpu };
function draw(dt) {
  // rain: 60 times a second, 30 on small machines
  rainDt += dt; if (!LOW || n % 2) { rain.step(Math.min(rainDt * 1.8, .06)); rainDt = 0; rain.draw(renderer); }
  if (n % (LOW ? 3 : 2) === 0 || n < 3) city.light(renderer, U.T.value);      // the leaves' shadow, as they are now
  // the jungle's picture is reused for a frame or three: the glass looks it up in space, so turning your head stays exact
  if ((Math.cos(yaw) > -.75 || Math.sin(yaw) > -.5) && --cityDue <= 0) {
    cityDue = LOW ? 4 : 2; cityCam.copy(cam); cityCam.near = .1; cityCam.far = 140; cityCam.fov = Math.min(cam.fov * 1.14, 100); cityCam.updateProjectionMatrix(); cityCam.updateMatrixWorld(); U.cityVP.value.multiplyMatrices(cityCam.projectionMatrix, cityCam.matrixWorldInverse);
    city.draw(renderer, cityCam, rtCity, U.T.value, U.SW.value);
  }
  for (const f of furn) f.visible = !f.userData.see; scene.overrideMaterial = raysM; renderer.setRenderTarget(rtRays); renderer.clear(); renderer.render(scene, cam); scene.overrideMaterial = null; for (const f of furn) f.visible = true;
  renderer.setRenderTarget(rtRoom); renderer.clear(); renderer.render(scene, cam); PU.src.value = rtRoom.texture; pass(down, rtB); pass(glowM, rtG2); pass(post, null);
}
function frame(now) {
  if (!SHOT || n < 40) requestAnimationFrame(frame); if (LOW && now - last < 14) return;      // no use running a laptop at 120
  const real = (now - last) / 1000; last = now; const dt = Math.min(real, .05); n++;
  U.T.value = (now - t0) / 1000 + 40; if (!SHOT) move(dt);
  const lift = Math.max(0, P.x - (ROOM.w / 2 - ROOM.r)); cam.position.set(P.x, P.y + Math.sin(bob * 2) * .011 + (SHOT ? 0 : ROOM.r - Math.sqrt(Math.max(ROOM.r ** 2 - lift ** 2, 0))), P.z); cam.rotation.set(pitch, yaw, Math.sin(bob) * .0016, 'YXZ'); cam.updateMatrixWorld();
  if (records) { cam.getWorldDirection(eye); records.look(eye); const l = locked(); records.step(dt, cam.position, l ? ray(innerWidth / 2, innerHeight / 2) : mouse.x < 0 || TOUCH ? null : ray(mouse.x, mouse.y), l); }
  draw(dt);
  if (n > 5) { window.__f.ms.push(real * 1000); if (window.__f.ms.length > 600) window.__f.ms.shift(); }
  if (!SHOT && n > 60 && real < .5) { slow = real > .021 ? slow + 1 : Math.max(0, slow - .5); if (slow > 40 && scale > .5) { scale *= .85; slow = 0; resize(); } }      // too slow for this machine: fewer pixels
  if (n === 3) { $('veil').classList.add('gone'); if (SHOT) { $('veil').remove(); $('hint').remove(); } } if (n >= 40) window.__ready = true;
}
// what one frame costs: average ms over k frames, with the graphics card forced to finish
window.__bench = (k = 200) => { const g = renderer.getContext(), px = new Uint8Array(4), done = () => { renderer.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }; draw(.016); done(); const a = performance.now(); for (let i = 0; i < k; i++) { n++; draw(.016); } const cpu = performance.now() - a; done(); return { ms: +((performance.now() - a) / k).toFixed(3), cpu: +(cpu / k).toFixed(3), size: U.RES.value.toArray(), drops: rain.count() }; };
rain.warm(renderer);
requestAnimationFrame(frame);
window.__proj = c => { const v = new THREE.Vector3(...c).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
window.__go = (p, y, t) => { P.set(...p); yaw = y; pitch = t; };
window.__pos = () => P.toArray();
