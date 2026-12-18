// Upholstery. world.js describes the sofa, the leather chair and the bench pads as plain boxes (the baker needs boxes);
// the viewer hides those boxes and draws padded, rounded pieces in the same places: crowned cushions with piping,
// wrinkles, lumps, stains and wear. They are lit by the baked lightmap of the box they replace (each of the box's
// faces lights the part of the cushion that points the same way), so they sit in the room like before.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MATERIALS, ATLAS } from './world.js';

// Which world boxes are replaced (main.js skips them when it builds the room mesh).
export function isSoft(b) {
  if (b.proxy) return false;
  if (b.mat === 'leather') return true;
  if (b.mat !== 'linen') return false;
  return (b.min[0] > -2.9 && b.max[0] < 2.0 && b.min[2] > -2.1 && b.max[2] < 0.3) || (b.min[0] > 4.3 && b.max[2] < 3.5);   // bench pads (indoors only: not the mattress in the alley)
}

// piece types the shader knows: 0 upholstered frame (base, arm), 1 seat cushion, 2 back cushion, 3 blanket, 4 bench pad, 5 leather
function describe(b, i) {
  const s = [0, 1, 2].map(k => b.max[k] - b.min[k]), rnd = k => { const n = Math.sin((i + 1) * 91.7 + k * 37.3) * 43758.5453; return n - Math.floor(n); };
  const o = { type: 0, r: 0.04, crown: [0, 0, 0, 0, 0, 0], lump: 0.002, rot: [0, 0, 0], dents: [], seed: rnd(0) * 10, channels: null };
  if (b.mat === 'leather') {
    o.type = 5; o.lump = 0.003;
    if (s[1] > 0.5) { o.r = 0.085; o.crown = [0.008, 0.034, 0.016, 0, 0.008, 0.008]; o.channels = { face: 1, axis: 2, n: 3, depth: 0.55 }; o.rot = [0, 0, -0.035]; }        // back, leaning a little
    else if (s[2] < 0.15) { o.r = 0.05; o.crown = [0.004, 0.006, 0.014, 0, 0.005, 0.005]; }                                                                              // arms
    else if (b.min[1] < 0.1) { o.r = 0.075; o.crown = [0.012, 0.012, 0.034, 0, 0.012, 0.012]; o.dents = [{ x: 0.02, z: -0.01, rad: 0.11, depth: 0.012 }]; o.rot = [0, 0.06, 0]; }   // ottoman
    else { o.r = 0.075; o.crown = [0, 0.014, 0.03, 0, 0.004, 0.004]; o.channels = { face: 2, axis: 2, n: 3, depth: 0.4 }; o.dents = [{ x: 0.0, z: 0.03, rad: 0.2, depth: 0.012 }]; }   // seat
    return o;
  }
  if (b.min[0] > 4.3) { o.type = 4; o.r = 0.032; o.crown = [0.003, 0.004, 0.014, 0, 0.004, 0.004]; o.lump = 0.003; o.rot = [0, (rnd(1) - 0.5) * 0.03, 0]; o.dents = [{ x: 0, z: (rnd(2) - 0.5) * 0.3, rad: 0.2, depth: 0.006 }]; return o; }
  if (b.tint && s[1] < 0.08) { o.type = 3; o.r = 0.024; o.crown = [0.003, 0.003, 0.007, 0, 0.003, 0.003]; o.lump = 0.005; o.rot = [0, 0.05, 0]; return o; }
  if (b.min[1] > 0.45) {                                                                     // back cushions: fat, slumped, each a bit different
    o.type = 2; o.r = 0.09; o.crown = [0.004, 0.004, 0.02, 0, 0.04 + rnd(1) * 0.012, 0.006]; o.lump = 0.006;
    o.rot = [-(0.02 + rnd(2) * 0.07), (rnd(3) - 0.5) * 0.03, (rnd(4) - 0.5) * 0.03]; o.pivotBottom = true;
    o.dents = [{ x: (rnd(5) - 0.5) * 0.4, z: 0, rad: 0.22, depth: 0.012, face: 4 }];
    return o;
  }
  if (b.min[1] > 0.3) {                                                                      // seat cushions
    o.type = 1; o.r = 0.05; o.crown = [0.004, 0.004, 0.019 + rnd(1) * 0.008, 0, 0.007, 0.003]; o.lump = 0.004;
    o.rot = [0, (rnd(2) - 0.5) * 0.012, (rnd(3) - 0.5) * 0.008];
    const long = s[2] > 1.2;
    o.dents = long ? [{ x: 0.02, z: -0.25, rad: 0.3, depth: 0.012 }, { x: -0.05, z: 0.55, rad: 0.25, depth: 0.007 }] : [{ x: (rnd(4) - 0.5) * 0.25, z: 0.03, rad: 0.27, depth: 0.007 + rnd(5) * 0.008 }];
    return o;
  }
  if (s[0] < 0.25) { o.r = 0.075; o.crown = [0.003, 0.006, 0.014, 0, 0.006, 0.004]; o.lump = 0.003; return o; }   // arm
  o.r = 0.04; o.crown = [0.004, 0.004, 0.002, 0, 0.005, 0.004]; return o;                                          // base
}

const hsh = (x, y, z, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return n - Math.floor(n); };
function vnoise(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t, c = (dx, dy, dz) => hsh(ix + dx, iy + dy, iz + dz, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), fx), L(c(0, 1, 0), c(1, 1, 0), fx), fy), L(L(c(0, 0, 1), c(1, 0, 1), fx), L(c(0, 1, 1), c(1, 1, 1), fx), fy), fz);
}

// One padded piece: a finely divided box, its edges rolled to radius r, then pushed out into a crown on each face,
// dented where people sit and made slightly lumpy. Returns positions and the undeformed ("pattern") positions.
function puff(b0, o) {
  const b = o.type === 2 ? { min: [b0.min[0], b0.min[1] - 0.05, b0.min[2]], max: b0.max } : b0;
  const s = [0, 1, 2].map(k => b.max[k] - b.min[k]), h = s.map(v => v / 2), r = Math.min(o.r, 0.46 * Math.min(...s)), E = 4;
  const n = s.map(v => 2 * E + Math.max(2, Math.min(22, Math.ceil((v - 2 * r) / 0.055))));
  const g = new THREE.BoxGeometry(s[0], s[1], s[2], n[0], n[1], n[2]); g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const P = g.attributes.position, L = new Float32Array(P.count * 3);
  const remap = (u, a) => { const k = Math.round((u / h[a] * 0.5 + 0.5) * n[a]); return k < E ? -h[a] + r * k / E : k > n[a] - E ? h[a] - r * (n[a] - k) / E : -h[a] + r + (2 * h[a] - 2 * r) * (k - E) / (n[a] - 2 * E); };
  for (let i = 0; i < P.count; i++) {
    const p = [remap(P.getX(i), 0), remap(P.getY(i), 1), remap(P.getZ(i), 2)];
    const c = p.map((v, a) => Math.max(-(h[a] - r), Math.min(h[a] - r, v))), d = p.map((v, a) => v - c[a]), len = Math.hypot(...d) || 1, nn = d.map(v => v / len);
    const q = c.map((v, a) => v + nn[a] * r);                       // on the rounded box
    L.set(q, i * 3);
    const out = q.slice(), t = q.map((v, a) => v / h[a]);
    for (let a = 0; a < 3; a++) for (let sg = 0; sg < 2; sg++) {
      const sign = sg ? -1 : 1, id = a * 2 + sg, w = Math.max(0, nn[a] * sign); if (w <= 0) continue;
      const b1 = (a + 1) % 3, b2 = (a + 2) % 3;
      let fall = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t[b1]), 2.4)), 0.7) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t[b2]), 2.4)), 0.7);
      if (o.channels && o.channels.face === id) { const u = t[o.channels.axis] * 0.5 + 0.5; fall *= 1 - o.channels.depth * Math.pow(Math.abs(Math.cos(Math.PI * o.channels.n * u)), 10); }
      let push = o.crown[id] * fall;
      for (const dn of o.dents) if ((dn.face ?? 2) === id) { const dx = q[a === 0 ? 2 : 0] - dn.x, dz = q[a === 1 ? 2 : 1] - dn.z; push -= dn.depth * Math.exp(-(dx * dx + dz * dz) / (dn.rad * dn.rad)); }
      out[a] += sign * push * w;
    }
    const lump = (vnoise(q[0] * 7 + 3, q[1] * 7, q[2] * 7, o.seed) - 0.5) * 2 * o.lump + (vnoise(q[0] * 19, q[1] * 19, q[2] * 19, o.seed + 3) - 0.5) * o.lump * 0.7;
    P.setXYZ(i, out[0] + nn[0] * lump, out[1] + nn[1] * lump, out[2] + nn[2] * lump);
  }
  g.setAttribute('aL', new THREE.BufferAttribute(L, 3));
  const m = mergeVertices(g, 1e-4); m.computeVertexNormals();
  // settle it: a small turn, about its foot for the back cushions so they lean on the wall side
  const c = [0, 1, 2].map(k => (b.min[k] + b.max[k]) / 2), piv = new THREE.Vector3(0, o.pivotBottom ? -h[1] : 0, 0);
  const M = new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]).multiply(new THREE.Matrix4().makeTranslation(piv.x, piv.y, piv.z)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot))).multiply(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z));
  m.applyMatrix4(M);
  return { geo: m, h, r, c };
}

const sdBox = (p, b) => { const q = [0, 1, 2].map(k => Math.max(b.min[k] - p[k], p[k] - b.max[k])), o = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)); return o + Math.min(Math.max(q[0], q[1], q[2]), 0); };

// The material on its own, so the viewer can start compiling its shader before the geometry is built.
let softMat = null;
export function material({ U, GLSL_COMMON }) { return softMat || (softMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: GLSL_COMMON + FRAG })); }

export function build({ world, parent, U, GLSL_COMMON }) {
  const acc = { position: [], normal: [], aL: [], aH: [], aC: [], aTint: [], aTex: [], aLmA: [], aLmB: [], aOk: [] }, index = []; let base = 0;
  const near = world.boxes.map((b, i) => ({ b, i })).filter(({ b }) => !b.faces && b.min[1] < 1.2 && b.max[1] > -0.4 && b.min[0] > -6 && b.max[0] < 6 && b.max[2] < 3.6);
  world.boxes.forEach((b, bi) => {
    if (!isSoft(b)) return;
    const o = describe(b, bi), { geo, h, r, c } = puff(b, o), m = MATERIALS[b.mat], tint = b.tint || m.tint;
    const faces = []; for (const f of world.faces) if (f.box === bi) faces[f.id] = f;
    const P = geo.attributes.position, N = geo.attributes.normal, L = geo.attributes.aL;
    const occl = near.filter(({ b: o2, i }) => i !== bi && [0, 1, 2].every(k => o2.min[k] < b.max[k] + 0.15 && o2.max[k] > b.min[k] - 0.15)).map(x => x.b);
    for (let i = 0; i < P.count; i++) {
      const p = [P.getX(i), P.getY(i), P.getZ(i)], nn = [N.getX(i), N.getY(i), N.getZ(i)], l = [L.getX(i), L.getY(i), L.getZ(i)];
      acc.position.push(...p); acc.normal.push(...nn); acc.aL.push(...l); acc.aH.push(h[0], h[1], h[2], r); acc.aTint.push(...tint);
      acc.aTex.push(m.tex, 1 / (m.scale || 1), m.gray || 0, m.rough);
      // baked light: where this point would be on each of the box's three nearest faces
      const lm = [], ok = [];
      for (let a = 0; a < 3; a++) {
        const f = faces[a * 2 + (l[a] >= 0 ? 0 : 1)];
        if (!f) { lm.push(0, 0); ok.push(0); continue; }
        const q = l.map((v, k) => Math.max(b.min[k], Math.min(b.max[k], c[k] + v)) - f.o[k]);
        let s = (q[0] * f.U[0] + q[1] * f.U[1] + q[2] * f.U[2]) / (f.lu * f.lu), t = (q[0] * f.V[0] + q[1] * f.V[1] + q[2] * f.V[2]) / (f.lv * f.lv);
        s = Math.max(0.5 / f.w, Math.min(1 - 0.5 / f.w, s)); t = Math.max(0.5 / f.h, Math.min(1 - 0.5 / f.h, t));
        lm.push((f.x + s * f.w) / ATLAS, (f.y + t * f.h) / ATLAS); ok.push(1);
      }
      acc.aLmA.push(lm[0], lm[1], lm[2], lm[3]); acc.aLmB.push(lm[4], lm[5]); acc.aOk.push(...ok);
      // contact shadow where it presses against its neighbours
      const sp = p.map((v, k) => v + nn[k] * 0.035); let oc = 0;
      for (const o2 of occl) { const d = sdBox(sp, o2); if (d < 0.045) { const t = Math.max(0, Math.min(1, (d + 0.015) / 0.06)); oc = Math.max(oc, 1 - t * t * (3 - 2 * t)); } }
      acc.aC.push(o.seed, o.type, 1 - 0.55 * oc, 0);
    }
    const ix = geo.index.array; for (let i = 0; i < ix.length; i++) index.push(ix[i] + base);
    base += P.count; geo.dispose();
  });
  const g = new THREE.BufferGeometry(), size = { position: 3, normal: 3, aL: 3, aH: 4, aC: 4, aTint: 3, aTex: 4, aLmA: 4, aLmB: 2, aOk: 3 };
  for (const k in acc) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(acc[k]), size[k]));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, material({ U, GLSL_COMMON }));
  mesh.frustumCulled = false; parent.add(mesh);
  return mesh;
}

const VERT = /* glsl */`
  attribute vec3 aL, aTint, aOk; attribute vec4 aH, aC, aTex, aLmA; attribute vec2 aLmB;
  varying vec3 vW, vN, vL, vTint, vOk; varying vec4 vH, vC, vTex, vLmA; varying vec2 vLmB;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz; vN = normal; vL = aL; vTint = aTint; vOk = aOk; vH = aH; vC = aC; vTex = aTex; vLmA = aLmA; vLmB = aLmB;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG = /* glsl */`
  uniform sampler2D lightmap; uniform float wear;
  varying vec3 vW, vN, vL, vTint, vOk; varying vec4 vH, vC, vTex, vLmA; varying vec2 vLmB;
  vec3 lmS(vec2 uv){ return (exp2(10. * texture(lightmap, uv).rgb) - 1.) / 64.; }
  // an irregular stain: x = how far inside (0..1), y = the darker tide line at its edge
  vec2 blot(vec2 p, vec2 c, float rad, float sd){
    vec2 d = p - c; float l = length(d) / rad + .55 * (fbm(vec3(d * 4.5 / rad, sd)) - .5) + .25 * (vnoise(vec3(d * 13. / rad, sd + 4.)) - .5);
    float in_ = 1. - smoothstep(.86, 1., l);
    return vec2(in_, in_ * smoothstep(.62, .95, l));
  }
  float ringMark(vec2 p, vec2 c, float rad, float sd){
    vec2 d = p - c; float l = length(d);
    return (1. - smoothstep(.0016, .0045, abs(l - rad + .0025 * (vnoise(vec3(d * 60., sd)) - .5)))) * smoothstep(.22, .5, vnoise(vec3(d * 26., sd + 2.)) + .2);
  }
  void main(){
    if (clipY > .5 && vW.y < .003) discard;
    vec3 Ns = normalize(vN), V = normalize(cameraPosition - vW);
    float seed = vC.x, type = floor(vC.y + .5), rad = vH.w, up = max(Ns.y, 0.);
    vec3 H = vH.xyz, dE = H - abs(vL);
    float edgeD = dE.x + dE.y + dE.z - min(dE.x, min(dE.y, dE.z)) - max(dE.x, max(dE.y, dE.z));     // distance to the nearest edge of the pattern
    float rim = 1. - smoothstep(0., .085, edgeD);
    float near = smoothstep(.0045, .0012, length(fwidth(vW)));                                      // fine detail only when it is big enough on screen

    // cloth / hide texture, laid on from three sides so it never stretches round the curves
    vec3 bw = pow(abs(Ns), vec3(5.)); bw /= bw.x + bw.y + bw.z;
    vec3 off = vec3(seed * 3.7, seed * 1.3, seed * 2.9);
    vec3 tx = vec3((vW.zy + off.xy) * vTex.y, vTex.x), ty = vec3((vW.xz + off.yz) * vTex.y, vTex.x), tz = vec3((vW.xy + off.zx) * vTex.y, vTex.x);
    vec3 nx = texture(nrArr, tx).rgb, ny = texture(nrArr, ty).rgb, nz = texture(nrArr, tz).rgb;
    vec3 a = texture(albArr, tx).rgb * bw.x + texture(albArr, ty).rgb * bw.y + texture(albArr, tz).rgb * bw.z;
    vec3 tn = (vec3(0., nx.y * 2. - 1., nx.x * 2. - 1.)) * bw.x + (vec3(ny.x * 2. - 1., 0., ny.y * 2. - 1.)) * bw.y + (vec3(nz.x * 2. - 1., nz.y * 2. - 1., 0.)) * bw.z;
    vec3 alb = mix(a, vec3(luma(a)), vTex.z) * vTint;
    float rough = clamp((nx.b * bw.x + ny.b * bw.y + nz.b * bw.z) * vTex.w, .09, 1.);

    float big = fbm(vW * 1.1 + seed), fine = fbm(vW * 14.), mid = fbm(vW * 2.6 + 20. + seed), wide = fbm(vW * .45 + 4.);
    alb *= mix(.88, 1.06, big) * mix(.96, 1.03, fine) * (.93 + .12 * hash11(seed * 7.3));           // no two cushions quite the same shade
    vec3 a0 = alb; float r0 = rough, hgt = 0.;                                                       // hgt: surface relief in metres, turned into a normal below

    // seams: a piped welt round each cushion, a sunk topstitch on the frame
    vec3 et = H.x < H.y && H.x < H.z ? vec3(1., 0., 0.) : H.y < H.z ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
    float lt = abs(dot(vL, et)), ht = dot(H, et);
    if (type == 0.){
      float q = (lt - (ht - .7 * rad)) / .0022, line = exp(-q * q);
      hgt -= .0016 * line; alb *= 1. - .30 * line;
      float st = line * step(.5, fract((vL.x + vL.y + vL.z) * 160.)) * near; alb = mix(alb, alb * 1.5 + .02, .5 * st);
    } else if (type != 3.){
      float q = (lt - (ht - .5 * rad)) / .0045, pipe = exp(-q * q), halo = exp(-q * q / 9.);
      hgt += .005 * pipe - .0014 * halo; alb *= 1. - .30 * (halo - pipe);
      if (type == 5.) alb = mix(alb, alb * 1.5 + .03, .35 * pipe * (.5 + mid));      // the welt rubs pale first
    }
    if (type == 3.){                                                                 // folded blanket: the folds show on its sides, loose ripples on top
      hgt += .0025 * sin(vL.y * 6.2832 / .019) * (1. - up) + .004 * (fbm(vec3(vL.xz * 9., seed)) - .5) * up;
      alb *= 1. - .35 * (1. - up) * smoothstep(.3, -.9, sin(vL.y * 6.2832 / .019));
      float stripe = smoothstep(.42, .5, abs(fract(vL.z * 6.) - .5)); alb = mix(alb, alb * vec3(.45, .4, .5), .6 * stripe);
    }

    if (type < 4.5){
      // ---------------- cloth
      // wrinkles: pulled tight from the seams, slack and soft across the middle
      float wr = vnoise(vec3(vL.x * 5. + seed, vL.y * 5., vL.z * 34.)) * rim * step(H.z, H.x + .2) + vnoise(vec3(vL.x * 34., vL.y * 5., vL.z * 5. + seed)) * rim;
      hgt += .0048 * (wr - .5 * rim) * (type == 0. ? .45 : 1.) + .006 * (fbm(vL * vec3(6., 9., 6.) + seed * 4.) - .5);
      hgt += .0004 * (vnoise(vW * 420.) - .5) * near;
      // stains and blotches
      alb *= 1. - .26 * smoothstep(.56, .74, mid);
      // sun-faded where the window light lands: tops and the sides that face the glass
      float fade = smoothstep(.36, .6, wide * .8 + .22 * smoothstep(-1.7, .2, vW.z) + .2 * (fbm(vW * 1.7 + 9.) - .5)) * clamp(up + .7 * max(Ns.z, 0.), 0., 1.);
      alb = mix(alb, mix(alb, vec3(luma(alb)), .55) * 1.2 + .01, .6 * fade);
      // grubby where hands, heads and legs go
      float grub = 0.;
      if (type == 0.) grub = H.x < .15 ? up * (.55 + .45 * smoothstep(-.5, .45, vL.z)) + .35 * max(Ns.x, 0.) * smoothstep(-.1, .26, vL.y) : .65 * (1. - smoothstep(.1, .24, vW.y)) + .5 * rim * smoothstep(0., .13, vL.y);
      else if (type == 1.) grub = up * (1. - smoothstep(.02, .2, dE.z)) * step(0., vL.z) * .9 + .45 * max(Ns.z, 0.) + .3 * up * exp(-dot(vL.xz, vL.xz) / .05);
      else if (type == 2.) grub = max(Ns.z, 0.) * smoothstep(-.02, .16, vL.y) * exp(-pow(vL.x - .25 * sin(seed * 5.), 2.) / .035) * .9 + .3 * rim * up;
      else if (type == 4.) grub = .45 * rim + .4 * up * exp(-pow(vL.z - .1 * sin(seed * 3.), 2.) / .05);
      grub *= smoothstep(.25, .7, fbm(vW * 5.5 + seed)) * 1.25;
      alb = mix(alb, alb * vec3(.50, .45, .39), min(.75 * grub, .8));
      // spills on the seats: a coffee ring pair, a dried spill with a tide line and a run down the front, wine on the chaise
      vec2 p = vW.xz; float top = smoothstep(.3, .7, Ns.y);
      float ring = max(ringMark(p, vec2(-.74, -1.23), .041, 1.), .6 * ringMark(p, vec2(-.70, -1.27), .039, 5.)) + .7 * ringMark(p, vec2(4.62, 1.62), .043, 9.);
      alb = mix(alb, alb * vec3(.52, .40, .27), .8 * ring * top);
      vec2 s1 = blot(p, vec2(-1.92, -1.27), .16, 3.), s2 = blot(p, vec2(1.33, -.83), .1, 8.), s3 = blot(p, vec2(-.1, -1.52), .07, 12.), s4 = blot(p, vec2(4.66, .52), .12, 15.);
      alb = mix(alb, alb * vec3(.78, .66, .47), (.45 * s1.x + .5 * s1.y) * top);
      alb = mix(alb, alb * vec3(.56, .25, .30), (.55 * s2.x + .35 * s2.y) * top);
      alb = mix(alb, alb * vec3(.45, .42, .40), (.5 * s3.x + .3 * s3.y) * top);
      alb = mix(alb, alb * vec3(.70, .62, .42), (.4 * s4.x + .5 * s4.y) * top);
      float run = smoothstep(.45, .7, fbm(vec3(vW.x * 38., vW.y * 2.5, 2.))) * (1. - smoothstep(.03, .1, abs(vW.x + 1.93))) * smoothstep(.12, .46, vW.y) * max(Ns.z, 0.) * step(vW.z, -.9);
      alb = mix(alb, alb * vec3(.72, .60, .44), .6 * run);
      // wear: pilled and rubbed pale along the edges
      float pill = smoothstep(.70, .82, vnoise(vW * 240.)) * smoothstep(.2, .9, rim * (.4 + mid)) * near;
      alb = mix(alb, alb * 1.35 + .03, .6 * pill); hgt += .0006 * pill;
      alb = mix(alb, mix(alb, vec3(luma(alb)), .3) * 1.22 + .012, .5 * smoothstep(.35, 1., rim * (.45 + 1.1 * mid)) * (1. - .7 * grub));
      rough = 1.;
    } else {
      // ---------------- leather: padded, creased, cracked where it is sat on, scuffed low down
      float cl = (1. - smoothstep(0., .05, abs(fbm(vW * 17. + seed) - .5))) * smoothstep(.45, .7, mid + .25 * up + .3 * rim);
      alb = mix(alb, alb * 1.7 + .03, .4 * cl); rough = mix(rough, 1., .6 * cl); hgt -= .0006 * cl;
      float fold = vnoise(vec3(vL.x * 30. + seed, vL.y * 30., vL.z * 4.)) * rim; hgt += .0028 * (fold - .5 * rim) + .003 * (fbm(vL * 8. + seed) - .5);
      float worn = smoothstep(.5, .85, .45 * up + .5 * wide + .35 * mid + .3 * rim);
      float ck = (1. - smoothstep(0., .05, abs(fbm(vW * 46.) - .5))) * worn * near;
      alb = mix(alb, vec3(.34, .22, .13) * (.7 + .6 * fine), .7 * ck); rough = mix(rough, 1., ck); hgt -= .0005 * ck;
      float rub = smoothstep(.3, .95, rim * (.55 + 1.2 * mid));
      alb = mix(alb, alb * 1.75 + .05, .55 * rub);
      float scuff = smoothstep(.66, .8, vnoise(vec3(vW.x * 5. + seed, vW.y * 110., vW.z * 5.))) * (1. - up) * smoothstep(.55, .08, vW.y) * smoothstep(.35, .6, fbm(vW * 3.2 + 7.));
      alb = mix(alb, alb * 1.7 + .05, .55 * scuff); rough = mix(rough, 1., .7 * scuff);
      vec2 d1 = blot(vW.xz, vec2(2.92, 1.18), .1, 21.);                               // a ring of something dried on the seat
      alb *= 1. - .35 * d1.y * up; rough = mix(rough, .95, d1.x * up * .6);
      float tape = step(abs(vW.x - 2.93), .075) * step(.5, Ns.y + .35) * step(vW.z, .7) * step(.3, vW.y) * step(vW.y, .7);   // a split in the arm, taped over
      float te = tape * (.85 + .15 * fbm(vec3(vW.x * 90., vW.z * 14., 3.)));
      alb = mix(alb, vec3(.19, .19, .2) * (.8 + .4 * fine), te); rough = mix(rough, .42, tape); hgt = mix(hgt, .0006 + .0005 * sin(vW.z * 900.), tape);
      rough = max(rough * mix(1., .7, up * smoothstep(.35, .65, wide + .15) * (1. - ck)), .44);       // sat-on shine
      alb *= 1. - .22 * up * (1. - rim) * smoothstep(.3, .7, mid);
    }
    alb = mix(a0, alb, wear); rough = mix(r0, rough, wear);

    // relief -> normal (surface gradient from screen derivatives)
    vec3 dpx = dFdx(vW), dpy = dFdy(vW), r1 = cross(dpy, Ns), r2 = cross(Ns, dpx);
    float det = dot(dpx, r1);
    vec3 sg = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
    vec3 Nr = normalize(abs(det) * Ns - sg * 1.6 * step(1e-9, abs(det)));
    vec3 N = normalize(Nr + tn * (type == 5. ? .55 : .8));

    // baked light of the box this piece replaces, each face lighting what points its way
    vec3 Nw = normalize(mix(Ns, N, .7)), w = Nw * Nw, wk = w * vOk;
    float ws = wk.x + wk.y + wk.z;
    vec3 gi = (lmS(vLmA.xy) * wk.x + lmS(vLmA.zw) * wk.y + lmS(vLmB) * wk.z) / max(ws, 1e-3) * mix(.3, 1., smoothstep(0., .6, ws));
    gi = mix(vec3(.035, .04, .05), gi, giOn);
    float ao = mix(1., texture(tAO, gl_FragCoord.xy / res).r, aoOn) * vC.z;
    gi *= ao;
    float noise = ign(gl_FragCoord.xy), vis = sunVis(vW, Ns, noise);
    float nl = max(dot(N, sunDir), 0.) * smoothstep(-.05, .1, dot(Ns, sunDir));
    vec3 direct = sunE / PI * nl * vis * mix(1., ao, .5);
    vec3 col = alb * (gi + direct) + specular(vW, N, Ns, V, rough, vis, gi, ao, vec3(.04));
    if (type < 4.5) col += alb * (gi + direct * .5) * .35 * pow(1. - max(dot(N, V), 0.), 3.);        // cloth fuzz catching light at a glance
    gl_FragColor = vec4(col, 1.);
  }`;
