// BURIAL · the room: viewer. Soft light is baked (tools/bake.mjs); live: the beams (exact, no shadow maps), the city, the rain, the haze, the carpet's depth.
// ?shot&pos=x,y,z&yaw=&pitch= holds still for screenshots · ?q=low | high
import * as THREE from 'three';
import { buildScene, MATS, ROOM, WIN_Z, GLASS_Z, FRAME, TILE, AROUND, RUG, SLAB, EYE, FLOOD, SLOTS } from './scene.js';
import { makeCity, SKY } from './city.js';
import { makeRain, PANE } from './rain.js';
const Q = new URLSearchParams(location.search), SHOT = Q.has('shot'), $ = id => document.getElementById(id), cv = $('view');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', depth: false }); renderer.autoClear = false; renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const gpu = (() => { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })();
const TOUCH = matchMedia('(pointer:coarse)').matches, LOW = Q.get('q') === 'low' || (Q.get('q') !== 'high' && (TOUCH || /Intel|Iris|UHD|Radeon\(TM\) Graphics|Vega|SwiftShader|Basic Render/i.test(gpu)));
const here = new URL('..', import.meta.url), get = f => fetch(new URL(f, here)).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });

const M = await get('baked/manifest.json').then(r => r.json());
const [lb, db, carpet, cAlb, cNr] = await Promise.all([get('baked/light.bin?' + M.v).then(r => r.arrayBuffer()), get('baked/dir.bin?' + M.v).then(r => r.arrayBuffer()), ...['carpet', 'concrete_albedo', 'concrete_nr'].map(f => new THREE.TextureLoader().loadAsync(new URL('tex/' + f + '.webp', here).href))]);
for (const t of [cAlb, cNr]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = LOW ? 4 : 12; t.colorSpace = THREE.NoColorSpace; t.flipY = false; }
const lin = t => { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
const light = lin(new THREE.DataTexture(new Uint16Array(lb), M.w, M.h, THREE.RGBAFormat, THREE.HalfFloatType)), ldir = lin(new THREE.DataTexture(new Uint8Array(db), M.w, M.h, THREE.RGBAFormat));
carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.anisotropy = LOW ? 4 : 12; carpet.colorSpace = THREE.NoColorSpace; carpet.flipY = false;

const cam = new THREE.PerspectiveCamera(64, 1, 0.05, 2500), scene = new THREE.Scene(), city = makeCity(LOW), rain = await makeRain(LOW, here), cityCam = cam.clone();
// a 256 x 256 table of random numbers: smooth noise becomes one texture read instead of arithmetic
const noise = (() => { const a = new Uint8Array(65536); let s = 77; for (let i = 0; i < 65536; i++) a[i] = (s = (s * 16807) % 2147483647) / 2147483647 * 255; const t = new THREE.DataTexture(a, 256, 256, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const U = { T: { value: 0 }, SW: { value: new THREE.Vector4(0, 0, 1, 0) }, light: { value: light }, ldir: { value: ldir }, carpet: { value: carpet }, cAlb: { value: cAlb }, cNr: { value: cNr }, rain: { value: rain.out }, noise: { value: noise }, cityVP: { value: new THREE.Matrix4() }, cityAt: { value: cityCam.position }, city: { value: null }, RES: { value: new THREE.Vector2() } };

const v3 = a => `vec3(${a.map(x => x.toFixed(4))})`, f2 = x => x.toFixed(3);
const COMMON = SKY + /* glsl */`
uniform float T; uniform vec2 RES; uniform sampler2D noise;
uniform vec4 SW; const float EYE = ${f2(EYE)}, WZ = ${WIN_Z.toFixed(3)};
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(noise, (i + f + .5) / 256., 0.).r; }
// THE BEAMS (scene.js): x = the floodlight through the window, y = the roof slots, z = the searchlight going past
const vec3 FD = ${v3(FLOOD.d)}, FC = ${v3(FLOOD.c)}, SD = ${v3(SLOTS.d)}, SC = ${v3(SLOTS.c)}, QC = vec3(.13, .16, .20);
float win(vec2 q, float so){ vec2 w = abs(q - vec2(0., ${f2(ROOM.h / 2)})) - vec2(${f2(ROOM.w / 2 - ROOM.r)}, ${f2(ROOM.h / 2 - ROOM.r)}); return smoothstep(-so, so, ${f2(ROOM.r - FRAME)} - length(max(w, 0.)) - min(max(w.x, w.y), 0.)); }
float slot(vec2 q, float so){ float k = q.x / ${f2(SLOTS.pitch)} + ${f2(SLOTS.n / 2)}, x = abs(fract(k) - .5) * ${f2(SLOTS.pitch)}, z = min(q.y - (${f2(SLOTS.z0)}), ${f2(SLOTS.z1)} - q.y); return smoothstep(-so, so, ${f2(SLOTS.w / 2)} - x) * smoothstep(-so, so, z) * step(0., k) * step(k, ${f2(SLOTS.n)}); }
vec3 beams(vec3 p, float streak){
  float t = (p.z - WZ) / FD.z, u = (${f2(ROOM.h)} - p.y) / -SD.y, a = 0.; vec2 q = p.xy - FD.xy * t;
  vec3 b = vec3(win(q, .03 + .022 * t), slot(p.xz - SD.xz * u, .012 + .013 * u) * mix(1., .3 + 1.3 * vn((p.xz - SD.xz * u) * vec2(1.3, 1.1) + T * .05), .8), 0.);
  b.x *= mix(1., .12 + 1.5 * smoothstep(.34, .74, vn(vec2(q.x * 1.9 + T * .06, q.y * .55 + 3.)) * .65 + vn(vec2(q.x * 5.3 - T * .04, q.y * .9)) * .35), streak);      // fog and wet glass comb it into rays
  if (SW.w > .003) { t = (p.z - WZ) / SW.z; q = p.xy - SW.xy * t; b.z = SW.w * win(q, .02 + .012 * t) * mix(1., .25 + 1.3 * smoothstep(.3, .7, vn(vec2(q.x * 3.1, q.y * .7 + 9.))), streak); }
  return b; }
vec3 lit(vec3 p, vec3 n){ vec3 b = beams(p, .7); return FC * b.x * max(-dot(n, FD), 0.) + SC * b.y * max(-dot(n, SD), 0.) + QC * b.z * max(-dot(n, SW.xyz), 0.); }
// damp air in the room: how much window light it scatters towards you on the way to p (the integral is exact)
// EYE: at midnight your eyes are used to the dark, so the room reads brighter than the baked light alone
vec3 haze(vec3 c, vec3 o, vec3 p){
  vec3 d = p - o; float L = length(d); d /= L; const float k = 3.6; float a = (o.z - WZ) / k, b = d.z / k, w = abs(b) < 1e-3 ? L / (1. + a * a) : (atan(a + b * L) - atan(a)) / b;
  return c * exp(-L * .022) + vec3(.010, .013, .019) * w * .0105;
}`;
const VERT = `attribute vec2 uv1; attribute vec3 tan1; varying vec3 W, N, TG; varying vec2 UV, LM; void main(){ W = position; N = normal; TG = tan1; UV = uv; LM = uv1; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const FR = COMMON + /* glsl */`uniform sampler2D light, ldir, carpet, cAlb, cNr; varying vec3 W, N, TG; varying vec2 UV, LM;
float vs(vec2 k, float o){ float a = vn(UV * k + o); return UV.x < .9 ? mix(vn((UV + vec2(${AROUND.toFixed(2)}, 0.)) * k + o), a, smoothstep(0., .9, UV.x)) : a; }     // noise with no seam where the loop closes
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
    vec2 p = UV / ${SLAB.toFixed(2)}, id = floor(p), f = fract(p) * ${SLAB.toFixed(2)}, fw = max(fwidth(UV), vec2(.0015)); float r = h21(mod(id, vec2(${Math.round(AROUND / SLAB)}., 97.)) + 3.), px = max(fw.x, fw.y), dist = length(cameraPosition - W);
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
    // smooth concrete at a low angle: the window lies in it, soft and long
    vec3 R = reflect(-V, normalize(mix(n, nn, .35))); if (R.z < -.02) { float k = (WZ - W.z) / R.z; vec2 q = W.xy + R.xy * k; float so = .12 + k * .22 * (.6 + m.b); vec2 w = abs(q - vec2(0., ${(ROOM.h / 2).toFixed(2)})) - vec2(${(ROOM.w / 2 - ROOM.r).toFixed(2)}, ${(ROOM.h / 2 - ROOM.r).toFixed(2)}); float sd = ${ROOM.r.toFixed(2)} - length(max(w, 0.)) - min(max(w.x, w.y), 0.), F = .03 + .55 * pow(1. - max(dot(n, V), 0.), 5.);
      col += sky(R) * smoothstep(-so, so, sd) * F * (.30 + .75 * damp + .25 * smoothstep(.8, 1., n.y)) * (1. - .7 * joint); }
    gl_FragColor = vec4(haze(col, cameraPosition, W), 1.);
  }`,
  metal: /* glsl */`
  void main(){ vec3 n = normalize(N), V = normalize(cameraPosition - W), E = texture2D(light, LM).rgb * EYE * (1. + SW.w * vec3(.6, .7, .85)), R = reflect(-V, n); float f = .05 + .5 * pow(1. - max(dot(n, V), 0.), 5.);
    vec3 col = vec3(${MATS.metal.albedo}) * E / PI + sky(R) * f * smoothstep(.3, -.5, R.z) + vec3(.0011, .0013, .0017) * f; gl_FragColor = vec4(haze(col, cameraPosition, W), 1.); }`,
};
// geometry: one mesh per material
const S = buildScene();
for (const id of Object.keys(MATS)) {
  const P = [], N = [], TG = [], UV = [], LM = [], I = [];
  for (const p of S.patches) if (p.mat === id) {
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
// THE WINDOW: one pane the shape of the loop, wet outside, misted at the edges
const glass = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.h).translate(0, ROOM.h / 2, GLASS_Z), new THREE.ShaderMaterial({ uniforms: U, defines: { TAPS: LOW ? 4 : 8, SMALL: LOW ? '.75' : '.58', PX0: PANE.x0.toFixed(3), PW: PANE.w.toFixed(3), PH: PANE.h.toFixed(3) },
  vertexShader: `varying vec3 W; varying vec2 G; void main(){ W = position; G = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  fragmentShader: COMMON + /* glsl */`uniform sampler2D city, rain; uniform mat4 cityVP; uniform vec3 cityAt; varying vec3 W; varying vec2 G; const vec2 SZ = vec2(${ROOM.w.toFixed(2)}, ${ROOM.h.toFixed(2)});
  void main(){
    vec2 q = abs(vec2(W.x, W.y - ${(ROOM.h / 2).toFixed(2)})) - vec2(${(ROOM.w / 2 - ROOM.r).toFixed(3)}, ${(ROOM.h / 2 - ROOM.r).toFixed(3)}); float edge = ${ROOM.r.toFixed(2)} - length(max(q, 0.)) - min(max(q.x, q.y), 0.);
    if (edge < 0.) discard;
    vec3 V = normalize(W - cameraPosition); float dist = length(W - cameraPosition);
    // which pane, and where on it 
    float px = (W.x - PX0) / PW, pane = floor(px); vec2 g = vec2(fract(px), W.y / PH), dg = vec2(1. / PW, 1. / PH), gx = dFdx(W.xy) * dg, gy = dFdy(W.xy) * dg; vec4 rn = textureGrad(rain, g, gx, gy);
    float wet = rn.a; vec2 n = rn.xy / max(wet, .05) * 5.5; n *= .5 / max(length(n), .5); n *= smoothstep(0., .4, wet); float mist = clamp(rn.b * (.62 + .5 * vn(W.xy * 1.1 + 7.)) * (.55 + .6 * smoothstep(1.7, .1, edge)), 0., 1.);
    // raindrop-fx's lens: the drop shows the whole view, small and upside down
    vec4 cp = cityVP * vec4(cityAt + V * 200., 1.); vec2 uv = cp.xy / cp.w * .5 + .5 + n * vec2(.7, 1.05);
    float lod = max(mix(mix(.7, 3.4, mist), 1.1, wet) - SMALL, 0.), rot = h21(gl_FragCoord.xy + fract(T) * 91.) * 6.283; vec2 ts = vec2(textureSize(city, 0)); vec3 c = vec3(0.);
    for (int i = 0; i < TAPS; i++) { float a = rot + float(i) * 2.399, r = sqrt((float(i) + .5) / float(TAPS)); c += textureLod(city, clamp(uv + vec2(cos(a), sin(a)) * r * exp2(lod) / ts, .004, .996), max(lod - .8, 0.)).rgb; } c /= float(TAPS);
    c *= vec3(.80, .82, .82);                                                             // smoked glass
    vec3 mc = sky(vec3(V.x, 0., V.z)) * 1.35; c = mix(c, mc, mist * .42);           // mist: milky, softer
    // its light: a soft shade from the sky side, a dark rim, a glint
    float up = -n.y * 2., rim = dot(n, n) * 4.; c *= mix(1., clamp((1.12 - .50 * up) * (1. - .62 * rim * rim), .12, 1.7), wet);      // backlit: sky low in the drop, ground high, dark rim
    vec2 gl = n * 2. - vec2(.22, -.52); c += sky(vec3(0., 1., 0.)) * exp(-dot(gl, gl) * 42.) * wet * .55;
    // rain falling past outside
    float fall = 0.; for (int i = 0; i < 2; i++) { float fi = float(i), z = 1.6 + fi * 2.2; vec2 p = (cameraPosition + V * ((WZ - z - cameraPosition.z) / V.z)).xy * vec2(26. - fi * 8., .55); p.x += p.y * .55; float id = floor(p.x), y = p.y + T * (4.6 + h21(vec2(id, fi)) * 1.6) + h21(vec2(id, 3. + fi)) * 40.; fall += smoothstep(.46, .5, abs(fract(p.x) - .5) + .47) * 0. + (1. - smoothstep(0., .10, abs(fract(p.x) - .5))) * smoothstep(.90, .97, fract(y)) * smoothstep(1., .985, fract(y)) * step(.5, h21(vec2(id, floor(y)))); } c += vec3(.8, .92, 1.) * fall * .006;
    gl_FragColor = vec4(haze(c, cameraPosition, W), 1.);
  }` })); glass.frustumCulled = false; scene.add(glass);

// THE RAYS: the same beams, seen in the damp air. Marched into a tiny picture (soft anyway) and laid over the room.
const raysM = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, defines: { N: LOW ? 14 : 32 }, vertexShader: `varying vec3 W; void main(){ W = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, fragmentShader: COMMON + /* glsl */`varying vec3 W;
  float hg(float m){ return .84 / pow(1.16 - .8 * m, 1.5); }
  void main(){ vec3 d = W - cameraPosition; float L = length(d); d /= L; float j = fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))), st = L / float(N); vec3 s = vec3(0.);
    for (int i = 0; i < N; i++) { float t = (float(i) + j) * st; vec3 p = cameraPosition + d * t; s += beams(p, 1.) * (.55 + .9 * vn(vec2(p.x + p.y * .6, p.z - p.y * .4) * .9 + vec2(T * .11, -T * .07))) * exp(-t * .05); }
    s *= st * AIR; gl_FragColor = vec4(FC * s.x * .42 * min(hg(-dot(d, FD)), 1.6) + SC * s.y * 7. * hg(-dot(d, SD)) + QC * s.z * .5 * min(hg(-dot(d, SW.xyz)), 2.2), 1.); }` }); raysM.defines.AIR = '.0042';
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
function resize() { const W = innerWidth, H = innerHeight, px = Math.min(devicePixelRatio, 2) * Math.min(1, Math.sqrt((LOW ? 1.0e6 : 3.2e6) / (W * H * Math.min(devicePixelRatio, 2) ** 2))) * scale, w = Math.round(W * px), h = Math.round(H * px); renderer.setSize(w, h, false); rtRoom.setSize(w, h); const cs = LOW ? .25 : .4; rtCity.setSize(w * cs | 0, h * cs | 0); city.size(w * cs | 0, h * cs | 0); rtB.setSize(w >> 1, h >> 1); rtRays.setSize(w / (LOW ? 4 : 3) | 0, h / (LOW ? 4 : 3) | 0); rtG2.setSize(w >> 3, h >> 3); cityDue = 0; U.RES.value.set(w, h); cam.aspect = W / H; cam.fov = W < H ? 74 : 54; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// you
const at = (Q.get('pos') || '0.3,1.62,4.3').split(',').map(Number), P = new THREE.Vector3(...at), vel = new THREE.Vector3(), keys = new Set(); let yaw = +(Q.get('yaw') || 0), pitch = +(Q.get('pitch') || -0.03), bob = 0, touch = null;
addEventListener('keydown', e => { keys.add(e.code); if (/^(Key[WASD]|Arrow)/.test(e.code)) $('hint').style.opacity = 0; }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
cv.addEventListener('click', () => { if (!TOUCH) cv.requestPointerLock?.(); $('hint').style.opacity = 0; });
addEventListener('mousemove', e => { if (document.pointerLockElement === cv) { yaw -= e.movementX * .0019; pitch = Math.max(-1.35, Math.min(1.35, pitch - e.movementY * .0019)); } });
const T2 = new Map(); cv.addEventListener('touchstart', e => { for (const t of e.changedTouches) T2.set(t.identifier, { x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, walk: t.clientX < innerWidth * .4 }); $('hint').style.opacity = 0; }, { passive: true });
cv.addEventListener('touchmove', e => { for (const t of e.changedTouches) { const o = T2.get(t.identifier); if (!o) continue; if (!o.walk) { yaw += (t.clientX - o.x) * .005; pitch = Math.max(-1.35, Math.min(1.35, pitch + (t.clientY - o.y) * .005)); } o.x = t.clientX; o.y = t.clientY; } }, { passive: true });
for (const n of ['touchend', 'touchcancel']) cv.addEventListener(n, e => { for (const t of e.changedTouches) T2.delete(t.identifier); });
if (TOUCH) $('hint').textContent = 'Drag to look · left side to walk, push further to run';
function move(dt) {
  let f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')), s = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
  let touch2 = false; for (const o of T2.values()) if (o.walk) { touch2 = Math.hypot(o.x - o.sx, o.y - o.sy) > 95; s = Math.max(-1, Math.min(1, (o.x - o.sx) / 50)); f = Math.max(-1, Math.min(1, (o.sy - o.y) / 50)); }
  const l = Math.max(1, Math.hypot(f, s)), sp = keys.has('ShiftLeft') || keys.has('ShiftRight') || touch2 ? 3.9 : 1.75, vx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) / l * sp, vz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) / l * sp, k = 1 - Math.exp(-dt * 7); vel.x += (vx - vel.x) * k; vel.z += (vz - vel.z) * k;
  P.x += vel.x * dt; P.z += vel.z * dt; const lim = ROOM.w / 2 - .95; P.x = Math.max(-lim, Math.min(lim, P.x)); P.z = Math.max(WIN_Z + .42, Math.min(ROOM.d / 2 - .55, P.z));
  const v = Math.hypot(vel.x, vel.z); bob += v * dt * (v > 2.2 ? 2.9 : 3.8);
}
let last = 0, n = 0, slow = 0, rainDt = 0; const t0 = performance.now(); window.__f = { ms: [], low: LOW, gpu };
function draw(dt) {
  // rain: 60 times a second, 30 on small machines
  rainDt += dt; if (!LOW || n % 2) { rain.step(Math.min(rainDt * 1.8, .06)); rainDt = 0; rain.draw(renderer); }
  // the city is far away, so its picture is reused for a few frames: the glass looks it up by DIRECTION, so turning your head stays exact
  if (Math.cos(yaw) > -.75 && --cityDue <= 0) {
    cityDue = U.SW.value.w > 0 ? (LOW ? 4 : 2) : LOW ? 10 : 5; cityCam.copy(cam); cityCam.near = 2; cityCam.fov = Math.min(cam.fov * 1.14, 100); cityCam.updateProjectionMatrix(); cityCam.updateMatrixWorld(); U.cityVP.value.multiplyMatrices(cityCam.projectionMatrix, cityCam.matrixWorldInverse);
    city.draw(renderer, cityCam, rtCity, U.T.value, U.SW.value);
  }
  scene.overrideMaterial = raysM; renderer.setRenderTarget(rtRays); renderer.clear(); renderer.render(scene, cam); scene.overrideMaterial = null;
  renderer.setRenderTarget(rtRoom); renderer.clear(); renderer.render(scene, cam); PU.src.value = rtRoom.texture; pass(down, rtB); pass(glowM, rtG2); pass(post, null);
}
function frame(now) {
  if (!SHOT || n < 40) requestAnimationFrame(frame); if (LOW && now - last < 14) return;      // no use running a laptop at 120
  const real = (now - last) / 1000; last = now; const dt = Math.min(real, .05); n++;
  U.T.value = (now - t0) / 1000 + 40; if (!SHOT) move(dt);
  // the searchlight: something flies past every 24 s, 9 s each time, a different height and way round
  { const c = U.T.value - 45, i = Math.floor(c / 24), k = Q.has('sweep') ? +Q.get('sweep') : (c - i * 24) / 9; if (k > 0 && k < 1 && (c > 0 || SHOT)) { const a = (i % 2 ? -1 : 1) * (k * 2 - 1) * 1.05, y = .20 + .10 * Math.sin(i * 2.4) + .06 * Math.sin(k * 5.); const l = Math.hypot(Math.sin(a), y, Math.cos(a)); U.SW.value.set(-Math.sin(a) / l, -y / l, Math.cos(a) / l, Math.sin(Math.PI * k) ** .8); } else U.SW.value.w = 0; }
  const lift = Math.max(0, Math.abs(P.x) - (ROOM.w / 2 - ROOM.r)); cam.position.set(P.x, P.y + Math.sin(bob * 2) * .011 + (SHOT ? 0 : ROOM.r - Math.sqrt(Math.max(ROOM.r ** 2 - lift ** 2, 0))), P.z); cam.rotation.set(pitch, yaw, Math.sin(bob) * .0016, 'YXZ'); cam.updateMatrixWorld();
  draw(dt);
  if (n > 5) { window.__f.ms.push(real * 1000); if (window.__f.ms.length > 600) window.__f.ms.shift(); }
  if (!SHOT && n > 60 && real < .5) { slow = real > .021 ? slow + 1 : Math.max(0, slow - .5); if (slow > 40 && scale > .5) { scale *= .85; slow = 0; resize(); } }      // too slow for this machine: fewer pixels
  if (n === 3) { $('veil').classList.add('gone'); if (SHOT) { $('veil').remove(); $('hint').remove(); } } if (n >= 40) window.__ready = true;
}
// what one frame costs: average ms over k frames, with the graphics card forced to finish
window.__bench = (k = 200) => { const g = renderer.getContext(), px = new Uint8Array(4), done = () => { renderer.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }; draw(.016); done(); const a = performance.now(); for (let i = 0; i < k; i++) { n++; draw(.016); } const cpu = performance.now() - a; done(); return { ms: +((performance.now() - a) / k).toFixed(3), cpu: +(cpu / k).toFixed(3), size: U.RES.value.toArray(), drops: rain.count() }; };
rain.warm(renderer);
requestAnimationFrame(frame);
window.__pos = () => P.toArray();
