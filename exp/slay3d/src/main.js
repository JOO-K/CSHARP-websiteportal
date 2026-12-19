// Viewer. three.js is used for the scene graph, camera, buffers and draw calls.
// All shading is our own GLSL:
//   baked bounce light (lightmap + light direction + probe grid)
//   live sun with one cached, contact-hardening shadow map
//   box-projected reflection probes, screen-space contact shadows (AO)
//   ray-marched light shafts, temporal anti-aliasing, bloom, auto exposure, body-cam lens
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildWorld, SUN, MATERIALS, TEXTURES, DECALS, DECAL_ATLAS, ATLAS, ZONES, SPAWN, COLLIDERS, DOME, LAPTOP, MIRROR } from './world.js';
import * as Plants from './plants.js';
import { buildTree } from './tree.js';
import * as Jukebox from './jukebox.js';
import * as Play from './play.js';
import * as Splat from './splat.js';
import { logoExtrusion } from './logo3d.js';
import { drawDecals } from './decals.js';
import { buildAlley } from './alley.js';
import { buildDome } from './dome.js';
import * as Soft from './soft.js';

const Q = new URLSearchParams(location.search), SHOT = Q.has('shot'), EMBED = Q.has('embed'), $ = id => document.getElementById(id);
// Quality tier. Phones get a lighter version of every effect; ?q=low or ?q=high forces one.
const WEAK = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || /CrOS/.test(navigator.userAgent);   // Chromebooks and other small machines
// Laptops with built-in graphics (Intel, AMD's on-chip Radeon) have plenty of cores and memory but a small GPU: ask the driver what it is.
const GPU = (() => { try { const c = document.createElement('canvas').getContext('webgl', { powerPreference: 'high-performance' }), x = c && c.getExtension('WEBGL_debug_renderer_info'), s = x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; const l = c && c.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); return String(s || ''); } catch (e) { return ''; } })();
const INTEGRATED = /Intel|Iris|UHD|HD Graphics|Radeon\(TM\) (Vega|R\d|Graphics)|Radeon Graphics|Vega \d|SwiftShader|llvmpipe|Basic Render/i.test(GPU) && !/Arc\(TM\)|Arc [AB]\d|RTX|GTX|Radeon RX|Radeon Pro/i.test(GPU);
const MOBILE = Q.get('q') === 'low' || (Q.get('q') !== 'high' && (WEAK || INTEGRATED || matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent)));
const QUAL = MOBILE ? { maxPx: INTEGRATED && !matchMedia('(pointer:coarse)').matches ? 1.15e6 : 0.85e6, shaft: 18, ao: 6, shadow: 2048, tex: 512, mirror: false, dust: 0 } : { maxPx: 3.2e6, shaft: 30, ao: 12, shadow: 4096, tex: 1024, mirror: true, dust: 1 };
const LAPTOP_GPU = INTEGRATED && !matchMedia('(pointer:coarse)').matches && Q.get('q') !== 'high';      // built-in graphics with a mouse: Eric's laptop settings (12-18) = 90% resolution, no figure in the alley
const SCALE0 = LAPTOP_GPU ? 0.9 : 1;
let renderScale = SCALE0;   // lowered automatically if frames get slow
let jitterAmt = 0.35, jitSign = 1;      // a small nudge: at a full pixel a still view visibly wobbled (measured 12-18)
 const jitUV = new THREE.Vector2(); window.__jit = (v, s) => { jitterAmt = v; if (s != null) jitSign = s; };
let lite = 0, perfAt = 0, autoPerf = true, wallOn = true;   // and if that is not enough, effects go one at a time: 1 floor reflections, 2 the wall mirror, 3 light shafts, 4 contact shadows
window.__q = () => ({ gpu: GPU, low: MOBILE, laptop: LAPTOP_GPU, scale: renderScale, lite });

// ------------------------------------------------------------------ renderer
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // we tone-map and encode ourselves
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 600);
camera.rotation.order = 'YXZ';
const sunDir = new THREE.Vector3(...SUN.dir);

// ------------------------------------------------------------------ shared GLSL
const SHADOW_HALF = 16, SHADOW_NEAR = 1, SHADOW_FAR = 60;
const GLSL_COMMON = /* glsl */`
precision highp sampler3D; precision highp sampler2DArray;
const float PI = 3.14159265;
uniform vec3 sunDir, sunE;
uniform float giOn, reflOn, aoOn, frame;
uniform vec2 res;
uniform sampler2D tAO, tMirror;
uniform float mirrorOn, clipY;
vec4 mirrorOverride = vec4(0.);      // a floor sets this to use the true mirror image in place of the probe
uniform sampler2DArray albArr, nrArr;

vec3 skyColor(vec3 d){                      // must match sky() in world.js
  float t = max(d.y, 0.), h = pow(1. - t, 3.);
  vec3 c = mix(vec3(.33, .58, 1.08), vec3(1.25, 1.05, .82), h);
  if (d.y < 0.) c = mix(c, vec3(.25, .23, .19), min(-d.y / .15, 1.));
  return c + vec3(.9, .6, .3) * pow(max(dot(d, sunDir), 0.), 8.);
}
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// Four octaves. The count comes from a uniform (always 4) so that the shader compiler keeps this as a real loop: with a
// fixed "4" Direct3D's compiler copies the noise four times into every one of the ~90 places that call it, which made
// the first load take 20 s. Same arithmetic, same numbers.
uniform int octaves;
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < octaves; i++){ s += a * vnoise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
// noise that changes every frame; temporal anti-aliasing averages it away
float ign(vec2 p){ p += 5.588238 * frame; return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }

// ---- live sun shadow: one cached depth map; the further the blocker, the wider the blur
uniform sampler2D shadowMap;
uniform mat4 sunMatrix;
uniform float shadowTexel;       // one shadow texel, in uv
float sunVis(vec3 wp, vec3 n, float noise){
  vec4 sc = sunMatrix * vec4(wp + n * .012, 1.);
  vec3 c = sc.xyz * .5 + .5;
  if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  const float bias = .00028;
  float ang = noise * 6.2832, avg = 0., cnt = 0.;
  for (int i = 0; i < 5; i++){
    float r = sqrt((float(i) + .5) / 5.), a = float(i) * 2.39996 + ang;
    float d = texture(shadowMap, c.xy + vec2(cos(a), sin(a)) * r * shadowTexel * 10.).r;
    if (d < c.z - bias){ avg += d; cnt += 1.; }
  }
  if (cnt < .5) return 1.;
  float dist = (c.z - avg / cnt) * ${(SHADOW_FAR - SHADOW_NEAR).toFixed(1)};                         // metres to the blocker
  float rad = clamp(.64 + .011 * dist / (shadowTexel * ${(SHADOW_HALF * 2).toFixed(1)}), .85, 18.) * shadowTexel;
  float s = step(c.z - bias, texture(shadowMap, c.xy).r);
  for (int i = 0; i < 12; i++){
    float r = sqrt((float(i) + .5) / 12.), a = float(i) * 2.39996 + ang;
    s += step(c.z - bias, texture(shadowMap, c.xy + vec2(cos(a), sin(a)) * r * rad).r);
  }
  return s / 13.;
}

// ---- reflections: one probe per room, projected onto the room's walls
uniform samplerCube envA, envB;
uniform vec3 zoneLo[2], zoneHi[2], zoneC[2];
vec3 envSample(vec3 p, vec3 r, float rough){
  if (p.z > 3.6 || p.y > 3.97) return mix(vec3(.06, .055, .05), skyColor(r) * .8, smoothstep(-.08, .12, r.y));   // outdoors: reflect the sky
  int i = p.x > 5.17 ? 1 : 0;
  vec3 q = clamp(p, zoneLo[i] + .01, zoneHi[i] - .01);
  vec3 t = (mix(zoneLo[i], zoneHi[i], step(vec3(0.), r)) - q) / (abs(r) + 1e-5) * sign(r);
  vec3 dir = q + r * min(t.x, min(t.y, t.z)) - zoneC[i];
  float lod = rough * 6.5;
  return i == 1 ? textureLod(envB, dir, lod).rgb : textureLod(envA, dir, lod).rgb;
}
// Specular: GGX with height-correlated visibility for the sun; split-sum for the surroundings.
// Rough surfaces reflect their own baked light (gi), smooth ones the probe, so dark corners don't glow.
vec3 specular(vec3 p, vec3 N, vec3 Ng, vec3 V, float rough, float vis, vec3 gi, float ao, vec3 f0){
  rough = max(rough, .09);
  float nv = max(dot(N, V), 1e-3);
  vec4 r = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  float a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  vec2 ab = vec2(-1.04, 1.04) * a004 + r.zw;
  vec3 R = reflect(-V, N);
  vec3 broad = gi * (.71 - .28 * rough) * 3.0;
  vec3 inc = rough < .69 ? mix(envSample(p, R, rough), broad, smoothstep(.3, .69, rough)) : broad;
  inc = mix(inc, mirrorOverride.rgb, mirrorOverride.a);
  vec3 s = inc * (f0 * ab.x + ab.y) * smoothstep(-.14, .11, dot(R, Ng)) * mix(1., ao, .8) * reflOn;
  vec3 H = normalize(V + sunDir);
  float nl = max(dot(N, sunDir), 0.), nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.), a2 = rough * rough * rough * rough;
  float d = nh * nh * (a2 - 1.) + 1.;
  float D = a2 / (PI * d * d);
  float G = .5 / (nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2) + 1e-5);
  vec3 F = f0 + (1. - f0) * pow(1. - vh, 5.);
  s += sunE * nl * vis * min(15., D * G) * F;
  return s;
}
`;

const U = {   // uniforms shared by every material
  uTime: { value: 0 }, octaves: { value: 4 },
  sunDir: { value: sunDir }, sunE: { value: new THREE.Vector3(...SUN.irradiance) },
  giOn: { value: 1 }, reflOn: { value: 1 }, aoOn: { value: 1 }, wear: { value: 1 }, frame: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, tAO: { value: null }, tMirror: { value: null }, mirrorOn: { value: 0 }, clipY: { value: 0 },
  albArr: { value: null }, nrArr: { value: null }, decalTex: { value: null },
  shadowMap: { value: null }, sunMatrix: { value: new THREE.Matrix4() }, shadowTexel: { value: 1 / 4096 },
  envA: { value: null }, envB: { value: null },
  zoneLo: { value: ZONES.map(z => new THREE.Vector3(...z.lo)) }, zoneHi: { value: ZONES.map(z => new THREE.Vector3(...z.hi)) }, zoneC: { value: ZONES.map(z => new THREE.Vector3(...z.probe)) },
  lightmap: { value: null }, lightdir: { value: null },
  probeTex: { value: null }, pMin: { value: new THREE.Vector3() }, pMax: { value: new THREE.Vector3() }, pDim: { value: new THREE.Vector3(1, 1, 1) },
};

// ------------------------------------------------------------------ world meshes (a handful of draw calls, see WORLD_PARTS)
function worldGeometry(list) {
  const F = list.length, A = (n) => new Float32Array(F * 4 * n);
  const pos = A(3), nor = A(3), lm = A(2), tex = A(4), tint = A(3), par = A(4), emi = A(3), fuv = A(4), edge = A(4), cave = A(4), duv = A(2), idx = new Uint32Array(F * 6);
  list.forEach((fi, i) => {
    const f = world.faces[fi];
    const b = world.boxes[f.box], m = MATERIALS[f.mat], t = b.tint || m.tint, st = [[0, 0], [1, 0], [1, 1], [0, 1]];
    // decal image coordinates: upright for someone facing the surface
    let dfn = null;
    if (f.decal) {
      const [rx, ry, rw, rh] = DECALS[f.decal].rect.map(v => v / DECAL_ATLAS), in01 = (v, a) => (v - b.min[a]) / (b.max[a] - b.min[a]);
      dfn = p => {
        let u, v;
        if (f.n[1]) { u = in01(p[0], 0); v = in01(p[2], 2); }
        else { v = 1 - in01(p[1], 1); u = f.n[2] > 0 ? in01(p[0], 0) : f.n[2] < 0 ? 1 - in01(p[0], 0) : f.n[0] > 0 ? 1 - in01(p[2], 2) : in01(p[2], 2); }
        return [rx + u * rw, ry + v * rh];
      };
    }
    for (let c = 0; c < 4; c++) {
      const [s, tt] = st[c], v = i * 4 + c, p = [0, 1, 2].map(k => f.o[k] + f.U[k] * s + f.V[k] * tt);
      pos.set(p, v * 3); nor.set(f.n, v * 3); tint.set(t, v * 3); emi.set(m.emissive || [0, 0, 0], v * 3);
      lm.set([(f.x + s * f.w) / ATLAS, (f.y + tt * f.h) / ATLAS], v * 2);
      tex.set([m.tex, 1 / (m.scale || 1), m.gray || 0, m.style || 0], v * 4);
      par.set([m.rough, m.bevel || 0, f.decal ? 1 : 0, m.kind || 0], v * 4);
      fuv.set([s * f.lu, tt * f.lv, f.lu, f.lv], v * 4); edge.set(f.edges, v * 4); cave.set(f.cave, v * 4);
      if (dfn) duv.set(dfn(p), v * 2);
    }
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  });
  const g = new THREE.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k));
  set('position', pos, 3); set('normal', nor, 3); set('aLm', lm, 2); set('aTex', tex, 4); set('aTint', tint, 3); set('aPar', par, 4); set('aEmi', emi, 3); set('aFuv', fuv, 4); set('aEdge', edge, 4); set('aCave', cave, 4); set('aDuv', duv, 2);
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// The surface shader paints every kind of wear there is, and a shader that size takes the browser seconds to compile
// the first time it meets it (all of the first-visit wait was that). Each W_... switch below keeps one material's wear
// in or out, so a mesh can carry a copy that holds only what its own faces can reach: see WORLD_PARTS.
const worldMat = flags => new THREE.ShaderMaterial({
  defines: Object.fromEntries(flags.map(f => [f, 1])), uniforms: U,
  vertexShader: /* glsl */`
    attribute vec2 aLm, aDuv; attribute vec3 aTint, aEmi; attribute vec4 aTex, aPar, aFuv, aEdge, aCave;
    varying vec3 vW, vN, vTint, vEmi; varying vec2 vLm, vDuv; varying vec4 vTex, vPar, vFuv, vEdge, vCave;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.);
      vW = w.xyz; vN = normal; vLm = aLm; vDuv = aDuv; vTint = aTint; vEmi = aEmi; vTex = aTex; vPar = aPar; vFuv = aFuv; vEdge = aEdge; vCave = aCave;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: GLSL_COMMON + /* glsl */`
    uniform sampler2D lightmap, lightdir, decalTex; uniform float wear;
    varying vec3 vW, vN, vTint, vEmi; varying vec2 vLm, vDuv; varying vec4 vTex, vPar, vFuv, vEdge, vCave;
    // thin scratches: three sets of short random lines at different angles
    float scratches(vec2 p){
      float s = 0.;
      for (int i = 0; i < 3; i++){
        float a = .4 + float(i) * 1.25; vec2 d = vec2(cos(a), sin(a));
        vec2 q = vec2(dot(p, d), dot(p, vec2(-d.y, d.x)));
        float id = floor(q.y * 34.), h = hash11(id + float(i) * 17.);
        s += (1. - smoothstep(0., .09, abs(fract(q.y * 34.) - .5))) * step(.70, h) * step(fract(q.x * (.5 + h) + h * 7.), .3 + .3 * h);
      }
      return min(s, 1.);
    }
    // 5x5 block letters for box printing and stencils (0 K, 1 O, 2 R, 3 V, 4 "4", 5 "7"); a word = letter codes packed 3 bits each
    float word5(vec2 p, float h, int w, int n){
      float pitch = h * 1.2, i = floor(p.x / pitch); vec2 c = vec2((p.x - i * pitch) / h, p.y / h);
      if (i < 0. || i >= float(n) || c.x >= 1. || c.y < 0. || c.y >= 1.) return 0.;
      int ch = (w >> (3 * int(i))) & 7, g = ch == 0 ? 18128177 : ch == 1 ? 15255086 : ch == 2 ? 18136623 : ch == 3 ? 4539953 : ch == 4 ? 8682793 : 4334111;
      return float((g >> ((4 - int(c.y * 5.)) * 5 + int(c.x * 5.))) & 1);
    }
    void main(){
      if (clipY > .5 && vW.y < .003) discard;                  // mirror pass: nothing below the floor
      if (vEmi.r + vEmi.g + vEmi.b > 0.){ gl_FragColor = vec4(vEmi, 1.); return; }
      vec3 Ng = normalize(vN), V = normalize(cameraPosition - vW);
      float wall = 1. - abs(Ng.y), style = floor(vTex.w + .5);

      // Texture coordinates straight from world position, so patterns continue across objects.
      vec2 uv; vec3 T, B, Ud, Vd;
      if (abs(Ng.y) > .5){ uv = vW.xz; T = vec3(1,0,0); B = vec3(0,0,1); if (Ng.y > 0.){ Ud = vec3(0,0,1); Vd = vec3(1,0,0); } else { Ud = vec3(1,0,0); Vd = vec3(0,0,1); } }
      else if (abs(Ng.x) > .5){ uv = vW.zy; T = vec3(0,0,1); B = vec3(0,1,0); if (Ng.x > 0.){ Ud = vec3(0,1,0); Vd = vec3(0,0,1); } else { Ud = vec3(0,0,1); Vd = vec3(0,1,0); } }
      else { uv = vW.xy; T = vec3(1,0,0); B = vec3(0,1,0); if (Ng.z > 0.){ Ud = vec3(1,0,0); Vd = vec3(0,1,0); } else { Ud = vec3(0,1,0); Vd = vec3(1,0,0); } }

      vec3 alb = vTint, nts = vec3(0., 0., 1.);
      float rough = vPar.x;
      if (vTex.x > -.5){
        vec3 tc = vec3(uv * vTex.y, floor(vTex.x + .5));
        vec3 a = texture(albArr, tc).rgb, nr = texture(nrArr, tc).rgb;
        alb = mix(a, vec3(luma(a)), vTex.z) * vTint;
        nts.xy = nr.xy * 2. - 1.; nts.z = sqrt(max(1. - dot(nts.xy, nts.xy), .04));
        rough = clamp(nr.b * vPar.x, .09, 1.);
        if (vPar.z > .5) alb = texture(decalTex, vDuv).rgb * clamp(luma(a) / .03, .55, 1.5);        // rug: printed pattern over the pile
      } else if (vPar.z > .5) alb = texture(decalTex, vDuv).rgb;

      float big = fbm(vW * 1.1), fine = fbm(vW * 14.);
      if (false){}
#ifdef W_S1
      else if (style == 1.){
        // board-formed concrete: the plank lines come from the texture; add tone drift, tie holes, panel joints, drip stains
        alb *= mix(.84, 1.10, big);
        if (wall > .5){
          vec2 g = vec2(uv.x / 1.2, vW.y / .9), cell = (fract(g) - .5) * vec2(1.2, .9);
          float patched = step(hash11(floor(g.x) * 5.7 + floor(g.y) * 11.3), .3) * wear;      // some tie holes were filled, in a different mix
          float hole = (1. - smoothstep(.011, .017, length(cell))) * (1. - patched);
          alb *= 1. - .7 * hole; nts.xy += normalize(cell + 1e-5) * hole * .6;
          float panel = smoothstep(0., .006, abs(fract(uv.x / 2.4) - .5) * 2.4);
          alb *= mix(.72, 1., panel);
          float streak = fbm(vec3(uv.x * 4.5, vW.y * .3, 4.));
          alb *= mix(1., .74, smoothstep(.5, .78, streak) * smoothstep(3.7, 1.2, vW.y));
        }
        rough = clamp(rough + .1 * fine, .2, 1.);
      }
#endif
#ifdef W_S2
      else if (style == 2.){
        // curtain: soft vertical pleats
        float ph = uv.x * 6.2832 / .085 + 2.5 * fbm(vec3(uv.x * 2., vW.y * .5, 1.));
        nts.x += cos(ph) * .8; alb *= .80 + .20 * sin(ph);
      }
#endif
#ifdef W_S3
      else if (style == 3.){
        // books: page edges on thin top faces, a band on the spine
        if (Ng.y > .5 && min(vFuv.z, vFuv.w) < .065) alb = vec3(.74, .70, .60) * (.86 + .14 * sin(max(uv.x, 0.) * 2500. + uv.y * 300.));
        else if (wall > .5){ float fy = vFuv.y / vFuv.w, h = hash11(vTint.r * 91. + vTint.g * 17.); float band = step(.70 + .1 * h, fy) * step(fy, .78 + .1 * h) + step(fy, .1) * step(.5, h); alb = mix(alb, alb * .35 + .30, band); }
      }
#endif
      else {
        alb *= mix(.88, 1.06, big) * mix(.96, 1.03, fine);
      }

      // Rounded edges without extra triangles: bend the normal near open corners.
      float r = min(vPar.y, .45 * min(vFuv.z, vFuv.w));
      vec4 k = vec4(0.);
      if (r > 0.) k = clamp(1. - vec4(vFuv.x, vFuv.z - vFuv.x, vFuv.y, vFuv.w - vFuv.y) / r, 0., 1.) * vEdge;
      vec3 Nb = normalize(Ng + (k.y * k.y - k.x * k.x) * Ud + (k.w * k.w - k.z * k.z) * Vd);
      float edgeAmt = max(max(k.x, k.y), max(k.z, k.w));
      alb += vec3(.026, .019, .012) * edgeAmt * step(.5, vTex.x + 1.);   // worn, lighter edges
      // ---- wear and tear, painted in code (K switches it off and on)
      {
        vec3 a0 = alb; float r0 = rough; vec2 n0 = nts.xy;
        float kind = floor(vPar.w + .5), up = max(Ng.y, 0.);
        float mid = fbm(vW * 2.6 + 20.), wide = fbm(vW * .45 + 4.);
#if defined(W_K2) || defined(W_K8) || defined(W_K0OUT) || defined(W_K6CARD)
        float scr = scratches(uv);
#endif
        // the alley's clutter (z > 3.6) is painted per face: fq = metres across / up the face (x, z on a top), fs = the face's size, hw = the world coordinate that runs across it
        bool outdoor = vW.z > 3.6;
        vec2 fq = vFuv.xy, fs = vFuv.zw;
        if (Ud.y > .5 || (abs(Ng.y) > .5 && Ud.z > .5)){ fq = fq.yx; fs = fs.yx; }
        float hw = (wall > .5 && abs(Ng.x) > .5) ? vW.z : vW.x, fEdge = min(min(fq.x, fs.x - fq.x), min(fq.y, fs.y - fq.y));
        float fx = (Ng.z < -.5 || Ng.x > .5) ? fs.x - fq.x : fq.x;      // across the face, left to right for someone facing it
        if (false){}
#ifdef W_K1
        else if (kind == 1.){
          // concrete: chipped corners, hairline cracks, rust running from the tie holes, damp from the ceiling, scuffs low down
          float chip = smoothstep(.5, .85, edgeAmt * (.25 + 1.5 * fbm(vW * 8.)));
          alb *= 1. - .35 * chip; nts.xy += (vec2(vnoise(vW * 40.), vnoise(vW * 40. + 9.)) - .5) * 1.2 * chip;
          float crack = (1. - smoothstep(0., .0035, abs(fbm(vec3(uv * .3, 5.)) - .5))) * smoothstep(.54, .66, wide);
          alb *= 1. - .55 * crack;
          if (wall > .5){
            vec2 g = vec2(uv.x / 1.2, vW.y / .9), cell = (fract(g) - .5) * vec2(1.2, .9);
            float has = step(.4, hash11(floor(g.x) * 7.3 + floor(g.y) * 3.1));
            float rust = has * (1. - smoothstep(.004, .03 + .02 * mid, abs(cell.x + .01 * sin(cell.y * 30.)))) * step(cell.y, 0.) * smoothstep(-.42, -.02, cell.y) * (.5 + .5 * fine);
            alb = mix(alb, alb * vec3(.80, .45, .22), .7 * rust);
            alb *= 1. - .30 * smoothstep(.55, .8, fbm(vec3(uv.x * 1.8, vW.y * .12, 9.))) * smoothstep(1.6, 3.6, vW.y);
            alb *= 1. - .35 * (1. - smoothstep(0., .9, vW.y)) * mid;
          } else if (up > .5) alb *= 1. - .3 * smoothstep(.6, .75, mid);
          // ---- indoors this is an old, damp building: the roof is open in the back-left corner and water has been getting in for years
#ifdef W_K1IN
          if (style == 1. && abs(vW.x) < 5.03 && abs(vW.z) < 3.53 && vW.y < 3.97){
            float dTree = length(vW.xz - vec2(-4.5, -3.0)), damp = smoothstep(4.4, .9, dTree + (wide - .5) * 1.8);
            float trk = 0.;
            if (wall > .5){
              vec2 wp = vec2(uv.x, vW.y);
              // filled tie holes: a paler, smoother disc of patching mortar
              vec2 g = vec2(uv.x / 1.2, vW.y / .9), cell = (fract(g) - .5) * vec2(1.2, .9);
              float pt = step(hash11(floor(g.x) * 5.7 + floor(g.y) * 11.3), .3) * (1. - smoothstep(.024, .032, length(cell) + .012 * (vnoise(vec3(cell * 70., 2.)) - .5)));
              alb = mix(alb, vec3(.52, .50, .46) * (.85 + .3 * fine), .8 * pt); nts.xy *= 1. - .8 * pt;
              // water running down from the ceiling line: dark wet tracks with pale mineral edges, longest under the hole
              float lane = vnoise(vec3(uv.x * 2.3, 0., 4.)), len = mix(.4, 3.3, lane * lane) + 2.2 * damp;
              float fromTop = smoothstep(3.62 - len, 3.45, vW.y);
              trk = smoothstep(.44, .7, fbm(vec3(uv.x * 11., vW.y * .3, 4.)) + .22 * lane + .1 * damp) * fromTop;
              alb *= 1. - .45 * trk;
              float lime = smoothstep(.6, .72, vnoise(vec3(uv.x * 46., vW.y * .7, 7.))) * fromTop * smoothstep(.3, .65, lane + .3 * damp);
              alb = mix(alb, vec3(.56, .55, .5), .28 * lime);
              // hairline cracks wandering across the panels
              float cr2 = (1. - smoothstep(0., .0026, abs(fbm(vec3(wp * .7 + 3., 9.)) - .47))) * smoothstep(.42, .58, fbm(vec3(wp * .25, 2.)) + .3 * damp);
              alb *= 1. - .6 * cr2;
              // holes drilled for shelves and pictures that are long gone: some still open (a few with the plug left in), some filled and never painted
              vec2 hc = wp / .55, hi = floor(hc); float hh = hash11(hi.x * 17.3 + hi.y * 41.7 + Ng.x * 3.);
              if (hh > .5) for (int i = 0; i < 2; i++){
                float h1 = hash11(hh * 91. + float(i) * 7.), h2 = hash11(hh * 53. + float(i) * 13.);
                vec2 dd = (fract(hc) - vec2(.2 + .6 * h1, .2 + .6 * h2)) * .55; float dl = length(dd);
                if (h1 + h2 > 1.2){
                  float bl = 1. - smoothstep(.013, .022, dl + .012 * (vnoise(vec3(dd * 90., hh)) - .5));
                  alb = mix(alb, vec3(.62, .61, .57) * (.9 + .2 * fine), .85 * bl); nts.xy *= 1. - .7 * bl;
                } else {
                  float rr = .0035 + .003 * h2, ho = 1. - smoothstep(rr, rr + .0015, dl);
                  float chip = (1. - smoothstep(rr + .002, rr + .012, dl + .008 * vnoise(vec3(dd * 150., 1.)))) * step(.45, h1);
                  alb = mix(alb, alb * 1.4 + .02, .6 * chip); alb *= 1. - .93 * ho; nts.xy += normalize(dd + 1e-5) * ho * .7;
                  if (h1 < .28) alb = mix(alb, vec3(.45, .11, .04), ho * step(dl, rr * .8));
                }
              }
              // dirt built up along the skirting line, and dark scuffs where furniture and shoes have hit the wall
              float skirt = 1. - smoothstep(.03, .2 + .28 * vnoise(vec3(uv.x * 2.5, 0., 3.)), vW.y);
              alb = mix(alb, alb * vec3(.40, .36, .31), .8 * skirt * (.45 + .55 * fine));
              float scuff = smoothstep(.74, .86, vnoise(vec3(uv.x * 7., vW.y * 80., 3.))) * smoothstep(.48, .66, fbm(vec3(uv.x * 1.6, vW.y * 2.5, 8.))) * smoothstep(1.15, .8, vW.y) * smoothstep(.08, .22, vW.y);
              alb *= 1. - .45 * scuff;
              // rust weeping from the corners of the steel picture frames
              float rs = 0.;
              if (Ng.z > .5 && vW.z < -3.4 && vW.y < 1.545 && vW.x > -2.45 && vW.x < -.15) rs = (1. - smoothstep(.003, .014 + .02 * mid, abs(abs((fract((vW.x + 2.425) / .75) - .5) * .75) - .3))) * smoothstep(.7 + .6 * big, 1.545, vW.y);
              else if (Ng.x > .5 && vW.x < -4.9 && vW.y < 1.395) rs = (1. - smoothstep(.003, .014 + .02 * mid, abs(abs(vW.z + .1) - .86))) * smoothstep(.5 + .6 * big, 1.395, vW.y);
              alb = mix(alb, alb * vec3(.80, .43, .20), .8 * rs * (.5 + .5 * fine));
              // ghosts of posters that hung here for years: a cleaner rectangle, dust along its top, yellowed tape at the corners
              vec4 gh = vec4(0.);
              if (Ng.z > .5 && vW.z < -3.4) gh = vec4(.82, 1.86, .31, .44);
              else if (Ng.x > .5 && vW.x < -4.9) gh = vec4(2.3, 1.95, .27, .37);
              else if (Ng.x < -.5 && vW.x > 4.9) gh = vec4(.72, 1.78, .3, .42);
              if (gh.z > 0.){
                vec2 q = abs(wp - gh.xy) - gh.zw; float md = max(q.x, q.y), inside = 1. - smoothstep(-.004, .002, md + .004 * (fine - .5));
                alb *= 1. - .2 * (1. - inside) * exp(-max(md, 0.) / .14) * (.6 + .8 * mid);      // the wall round it kept on getting dirtier
                alb = mix(alb, max(a0, alb) * 1.16, .7 * inside);
                alb *= 1. - .3 * (1. - smoothstep(0., .03, abs(md))) * (1. - inside) * (.4 + .6 * step(0., wp.y - gh.y));
                vec2 tq = abs(abs(wp - gh.xy) - gh.zw + vec2(.012, .016)); float tape = step(tq.x, .024) * step(tq.y, .011) * step(.25, hash11(floor(wp.x * 3.) + floor(wp.y * 3.) * 7.));
                alb = mix(alb, vec3(.50, .44, .28) * (.8 + .3 * fine), .8 * tape); rough = mix(rough, .45, tape);
              }
            } else if (Ng.y < -.5){
              // ceiling: old leaks have dried into brown tide marks
              float st = fbm(vec3(vW.xz * .7, 6.)) + .3 * damp;
              alb = mix(alb, alb * vec3(.72, .63, .47), .6 * smoothstep(.55, .6, st));
              alb *= 1. - .4 * max(1. - smoothstep(0., .012, abs(st - .575)), 1. - smoothstep(0., .008, abs(st - .65))) * (.5 + .5 * fine);
            }
            if (up < .5){
              // damp, green and black algae and mould spreading out from the tree corner
              float low = (1. - smoothstep(0., .9, vW.y)) * wall;
              float wet = damp * smoothstep(.3, .72, mid + .55 * damp - .2 + .3 * low);
              alb *= mix(vec3(1.), vec3(.50, .52, .48), wet); rough = mix(rough, .42, .7 * wet);
              float alg = smoothstep(.52, .8, fbm(vW * 3.3 + 2.) * .7 + .6 * damp * (.55 + .45 * trk) + .25 * low * damp) * smoothstep(.02, .3, damp);
              alb = mix(alb, mix(vec3(.045, .08, .022), vec3(.012, .014, .01), smoothstep(.4, .62, fbm(vW * 11.))), .88 * alg);
              float mould = smoothstep(.6, .72, vnoise(vW * 75.)) * smoothstep(.45, .68, fbm(vW * 2.2 + 5.) + .35 * damp - .1);
              alb *= 1. - .65 * mould * (.12 + .88 * damp);
              rough = mix(rough, 1., alg);
            }
          }
#endif
        }
#endif
#ifdef W_K2OUT
        else if (kind == 2. && outdoor){
          // pallet timber left out in the rain: silvered, split along the grain, dirty; the stacked pallets show their boards, blocks and the gaps between
          bool longX = fs.x > fs.y; float lc = longX ? fq.x : fq.y, sc = longX ? fq.y : fq.x;
          float bh = hash11(floor(hw * 9.) + floor(vW.y * 7.) * 3.1);
          alb = mix(alb, vec3(luma(alb)) * vec3(1.0, .97, .9) * .8, .5 + .35 * wide);
          alb *= mix(.8, 1.1, bh) * (1. - .35 * smoothstep(.5, .75, mid));
          float split = (1. - smoothstep(0., .05, abs(vnoise(vec3(sc * 110., lc * 2.5, 7.)) - .5))) * smoothstep(.38, .6, fbm(vec3(lc * 3., sc * 30., 2.)));
          alb *= 1. - .6 * split; nts.xy += split * .35;
          alb *= 1. - .3 * (1. - smoothstep(0., .25, vW.y)) * (.5 + .5 * fine);
          rough = 1.;
          if (wall > .5 && fs.y > .1 && fs.y < .14 && fs.x > .9){
            float t = fq.y / fs.y, blk = min(min(abs(fq.x - .07), abs(fq.x - .5 * fs.x)), abs(fq.x - fs.x + .07));
            float gap = step(.18, t) * step(t, .8) * smoothstep(.068, .072, blk);
            alb *= 1. - .6 * (1. - smoothstep(0., .035, min(abs(t - .18), abs(t - .8)) * fs.y)) * (1. - gap) * step(.17, t) * step(t, .81);
            alb = mix(alb, vec3(.012, .011, .01), gap); nts.xy *= 1. - gap;
            if (t > .8 || t < .18) alb *= .82 + .3 * hash11(floor(fq.x / .1475) + floor(vW.y * 9.) * 5.);
          } else if (up > .5 && fs.x > .9 && fs.y > .9){
            float bp = fq.x / .1475, slot = 1. - smoothstep(.1, .115, abs(fract(bp) - .5) - .28);
            alb *= .8 + .35 * hash11(floor(bp + .5) * 3.3 + 1.); alb = mix(alb, vec3(.012, .011, .01), 1. - slot); nts.xy *= slot;
            vec2 nl = vec2((fract(bp + .5) - .5) * .1475, min(fq.y, fs.y - fq.y) - .05);
            alb = mix(alb, vec3(.07, .04, .025), (1. - smoothstep(.004, .006, min(length(nl - vec2(.03, 0.)), length(nl + vec2(.03, 0.))))) * slot);
          }
        }
#endif
#ifdef W_K2
        else if (kind == 2.){
          // wood furniture: scratches, finish rubbed off the edges, cup rings and dust on top, dark stains
          alb = mix(alb, alb * 1.6 + .03, .30 * scr); rough = min(1., rough + .25 * scr);
          float rub = smoothstep(.25, .9, edgeAmt * (.5 + 1.3 * mid));
          alb = mix(alb, alb * 1.8 + .04, .55 * rub); rough = mix(rough, .95, rub);
          if (up > .5){
            vec2 rc = uv * 2.3, ci = floor(rc); float h = hash11(ci.x * 13.7 + ci.y * 5.3);
            float d = length(fract(rc) - .5 - (vec2(h, fract(h * 7.3)) - .5) * .4);
            float ring = (1. - smoothstep(0., .012, abs(d - .085))) * step(.55, h);
            alb = mix(alb, alb * 1.5 + .03, .4 * ring); rough = mix(rough, .9, ring);
            alb = mix(alb, vec3(.5, .47, .42), .10 * smoothstep(.45, .7, wide));
          }
          alb *= 1. - .25 * smoothstep(.62, .78, mid);
        }
#endif
#ifdef W_K8
        else if (kind == 8.){
          // wood floor: scratches, dull pale paths where people walk, dark stains
          alb = mix(alb, alb * 1.5 + .02, .35 * scr); rough = min(1., rough + .2 * scr);
          float traffic = smoothstep(.42, .68, wide);
          alb = mix(alb, mix(alb, vec3(luma(alb)), .35) * 1.18, .5 * traffic); rough = mix(rough * .8, 1., traffic);
          alb *= 1. - .4 * smoothstep(.66, .8, mid);
          if (abs(vW.x) < 5.03 && abs(vW.z) < 3.53){
            // round the tree: soil and rot worked into the boards, dark stains running out along the roots, leaves and the prints they leave
            vec2 tv = vW.xz - vec2(-4.2, -2.75); float td = length(tv), tr = smoothstep(3.4, .5, td + (wide - .5) * 2.4);
            float soil = smoothstep(.4, .78, tr * (.55 + .9 * fbm(vec3(vW.xz * 2.7, 5.))));
            float rootS = smoothstep(.56, .8, vnoise(vec3(atan(tv.y, tv.x) * 7., td * .9, 2.))) * smoothstep(3.8, 1.2, td);
            alb *= 1. - .5 * rootS;
            alb = mix(alb, vec3(.040, .031, .022) * (.6 + .8 * fine), .88 * soil); rough = mix(rough, 1., soil);
            alb = mix(alb, vec3(.03, .05, .015), .5 * smoothstep(.55, .85, tr * (.5 + mid)) * (1. - soil));
            vec2 lc = vW.xz / .12, li = floor(lc); float lh = hash11(li.x * 12.7 + li.y * 78.2);
            if (lh > .45){
              float la = lh * 40.; vec2 lp = (fract(lc) - .5 - (vec2(hash11(lh * 31.), hash11(lh * 57.)) - .5) * .35) * .12; lp = mat2(cos(la), -sin(la), sin(la), cos(la)) * lp;
              float leaf = (1. - smoothstep(.75, 1., abs(lp.y) / .013 + lp.x * lp.x / .0011)) * smoothstep(.1, .55, tr + .7 * (hash11(lh * 77.) - .5) + .12);
              if (lh > .78) alb = mix(alb, mix(vec3(.17, .09, .025), vec3(.07, .05, .02), hash11(lh * 9.)) * (1. - .5 * (1. - smoothstep(0., .0012, abs(lp.y)))), .92 * leaf);
              else alb *= mix(vec3(1.), vec3(.58, .47, .34), leaf);
            }
            // dust and grit that the broom never reaches, along the foot of the walls
            float wd = min(5. - abs(vW.x), 3.5 - abs(vW.z));
            alb = mix(alb, vec3(.085, .078, .07), .4 * (1. - smoothstep(0., .22 + .25 * mid, wd)));
          }
          // rain gets in through the hole in the roof: standing water, most of it near the tree
          float pud = smoothstep(.61, .67, fbm(vec3(vW.xz * .4, 11.)) + .22 * smoothstep(3.2, 0., length(vW.xz - vec2(-3.4, -2.2))));
          alb *= mix(1., .42, pud); rough = mix(rough, .03, pud); nts.xy *= 1. - pud;
        }
#endif
#ifdef W_K3
        else if (kind == 3.){
          // fabric: stains, fading where people sit, grubby edges, wrinkles, dirty curtain hems
          alb *= 1. - .28 * smoothstep(.58, .74, mid);
          alb = mix(alb, mix(alb, vec3(luma(alb)), .4) * 1.12, .5 * up * smoothstep(.4, .7, wide));
          alb *= 1. - .25 * edgeAmt * (.4 + .6 * fine);
          nts.xy += (vec2(vnoise(vW * 16.), vnoise(vW * 16. + 9.)) - .5) * .5;
          if (style == 2.) alb *= 1. - .4 * (1. - smoothstep(0., .7, vW.y));
#ifdef W_K3OUT
          if (outdoor && vPar.y > .03){
            // the dumped mattress: quilted diamonds, yellow-brown water marks with a tide line round each, grime along the foot
            vec2 dq = fract(vec2(fq.x + fq.y, fq.x - fq.y) / .17) - .5, dc = abs(dq);
            float stitch = 1. - smoothstep(0., .07, .5 - max(dc.x, dc.y));
            alb *= 1. - .22 * stitch; nts.xy += vec2(dq.x + dq.y, dq.x - dq.y) * .45 * (1. - stitch);
            float sn = fbm(vec3(fq * 2.3, 4.)), stain = smoothstep(.5, .54, sn);
            alb = mix(alb, alb * vec3(.74, .58, .36), .7 * stain * (.6 + .4 * fine));
            alb *= 1. - .3 * (1. - smoothstep(0., .012, abs(sn - .52)));
            alb *= 1. - .55 * (1. - smoothstep(0., .1 + .3 * mid, vW.y));
          }
#endif
        }
#endif
#ifdef W_K4
        else if (kind == 4.){
          // leather: pale creases, rubbed edges, a shiny patina on the seat
          float cr = (1. - smoothstep(0., .06, abs(fbm(vW * 9.) - .5))) * smoothstep(.35, .6, mid + .3 * up);
          alb = mix(alb, alb * 1.9 + .05, .5 * cr); rough = mix(rough, 1., .6 * cr);
          float rub = smoothstep(.2, .85, edgeAmt * (.6 + 1.2 * mid));
          alb = mix(alb, alb * 1.7 + .05, .6 * rub);
          rough *= mix(1., .6, up * smoothstep(.4, .65, wide));
        }
#endif
#ifdef W_K5OUT
        else if (kind == 5. && outdoor){
          // painted steel that lives outside: chalked paint, dirty run-off, rust that starts at edges and the foot with a stained halo and drips under it, dents
          bool dump = vTint.g > 2.5 * vTint.r && vPar.y > .011;
          float streak = fbm(vec3(hw * 26., vW.y * 1.3, 3.)), big2 = min(fs.x, fs.y);
          alb = mix(alb, mix(alb, vec3(luma(alb)), .4) * 1.3 + .008, (.2 + .35 * smoothstep(.35, .7, wide)) * (dump ? 1. : .6));
          alb *= .9 + .2 * fine;
          if (wall > .5) alb *= 1. - .3 * smoothstep(.48, .75, streak) * smoothstep(.05, .5, big2);
          if (big2 > .3) nts.xy += (vec2(vnoise(vW * 5. + 3.), vnoise(vW * 5. + 11.)) - .5) * (dump ? .5 : .22);
          if (dump && wall > .5){
            // pressed ribs, a top rail, fork pockets on the ends, a stencilled number
            float per = fs.x / floor(fs.x / .36 + .5), rc = fract(fq.x / per) - .5, rd = abs(rc) * per;
            float inBand = step(.1, fq.y) * step(fq.y, fs.y - .13);
            nts.x += sign(rc) * (step(.02, rd) - step(.036, rd)) * .8 * inBand;
            alb *= 1. - .3 * (smoothstep(.03, .04, rd) - smoothstep(.04, .075, rd)) * inBand;
            float rail = fq.y - (fs.y - .1);
            nts.y += (step(-.008, rail) - step(.008, rail)) * .8; alb *= 1. - .35 * (1. - smoothstep(0., .02, abs(rail + .012)));
            if (fs.x < 1.3){
              vec2 pk = abs(vec2(fq.x - .5 * fs.x, fq.y - .62 * fs.y)) - vec2(.17, .05); float pd = max(pk.x, pk.y);
              alb = mix(alb, vec3(.006), 1. - smoothstep(-.004, 0., pd)); alb *= 1. + .35 * (smoothstep(0., .004, pd) - smoothstep(.012, .016, pd));
            } else {
              float st = word5(vec2(fx - (fs.x - .42), fq.y - (fs.y - .21)), .06, 865, 4) * smoothstep(.3, .5, fine + .25 * mid);
              alb = mix(alb, vec3(.62, .62, .57), .85 * st);
            }
          } else if (wall > .5 && Ng.z > .5 && vW.x > 8.2 && vW.x < 11.4 && fs.y > 2.5){
            float sp = vW.y * 67.93;                                   // roller shutter: curved slats, dirt in the joints
            nts.y += cos(sp) * .55; alb *= (.92 + .1 * sin(sp)) * (1. - .3 * smoothstep(.75, 1., -sin(sp)) * (.5 + mid));
          } else if (wall > .5 && fs.x > .9 && fs.x < 1.3 && fs.y > 2. && fs.y < 2.2){
            bool hi = fq.y > 1.05;                                      // steel doors: two pressed panels
            vec2 dd = abs(vec2(fq.x - .5 * fs.x, fq.y - (hi ? 1.55 : .6))) - vec2(.5 * fs.x - .15, hi ? .4 : .34); float db = max(dd.x, dd.y);
            alb *= (1. - .4 * (1. - smoothstep(0., .007, abs(db)))) * (db < 0. ? .93 : 1.);
            nts.xy += (dd.x > dd.y ? vec2(sign(fq.x - .5 * fs.x), 0.) : vec2(0., sign(fq.y - (hi ? 1.55 : .6)))) * (1. - smoothstep(0., .012, abs(db))) * .6;
          }
          float rv = fbm(vW * 7.) + .28 * (1. - smoothstep(0., .3, vW.y)) + .13 * (1. - smoothstep(0., .035, fEdge)) * smoothstep(.04, .25, big2) + .06 * (wide - .5);
          float rs = smoothstep(.6, .7, rv), halo = smoothstep(.5, .62, rv) * (1. - rs);
          float above = wall > .5 ? smoothstep(.56, .68, fbm(vec3(vW.x, vW.y + .13, vW.z) * vec3(7., 4., 7.)) + .06) * smoothstep(.5, .68, streak) * (1. - rs) : 0.;
          alb = mix(alb, alb * vec3(.95, .62, .38), .75 * max(halo, above));
          vec3 rust = mix(vec3(.2, .075, .025), vec3(.07, .03, .016), smoothstep(.68, .85, rv)) * (.55 + .9 * fine);
          alb = mix(alb, rust, rs); rough = mix(rough, .96, max(rs, .5 * halo));
          nts.xy += (vec2(vnoise(vW * 140.), vnoise(vW * 140. + 7.)) - .5) * (1.3 * rs + .5 * halo);
        }
#endif
#ifdef W_K0OUT
        else if (kind == 0. && outdoor && vTex.x < -.5 && abs(vPar.y - .008) < .001 && abs(vPar.x - .45) < .02){
          // plastic bottle crates: a lattice of openings in each side, sun-bleached, scuffed and grubby
          alb = mix(alb, vec3(luma(alb)) * 1.5 + .02, .12 + .25 * smoothstep(.4, .7, wide));
          alb = mix(alb, alb * 1.9 + .06, .35 * scr); alb *= 1. - .4 * smoothstep(.55, .75, mid);
          if (wall > .5){
            vec2 g = vec2((fq.x - .028) / ((fs.x - .056) / 6.), (fq.y - .028) / ((fs.y - .078) / 4.));
            if (g.x > 0. && g.x < 6. && g.y > 0. && g.y < 4.){
              vec2 c = abs(fract(g) - .5); float hole = (1. - smoothstep(.33, .37, c.x)) * (1. - smoothstep(.3, .36, c.y));
              alb = mix(alb * (1. + .25 * step(.5, fract(g.y))), alb * .07, hole); rough = mix(rough, 1., hole);
            }
            alb *= 1. - .35 * (1. - smoothstep(0., .008, abs(fq.y - fs.y + .042)));
          }
          alb *= 1. - .4 * (1. - smoothstep(0., .12, vW.y)) * fine;
        }
#endif
#ifdef W_K5
        else if (kind == 5.){
          // steel: rust patches, more of them near the floor
          float rs = smoothstep(.55, .72, fbm(vW * 7.) + .25 * (1. - smoothstep(0., .25, vW.y)));
          alb = mix(alb, vec3(.22, .08, .03) * (.6 + .8 * fine), rs); rough = mix(rough, .95, rs);
        }
#endif
#ifdef W_K6CARD
        else if (kind == 6. && outdoor && vPar.x > .8){
          // corrugated cardboard boxes: kraft fibre, ribs pressing through, flap seam and packing tape, one-colour print, a shipping label, creases, crushed corners, damp wicking up from the ground
          vec2 q = vec2(fx, fq.y); float px = max(fwidth(fq.x), fwidth(fq.y));
          float topY = wall > .5 ? vW.y - fq.y + fs.y : vW.y, bk = hash11(floor(topY * 100. + .5) * 7.13 + 3.);
          float fh = hash11(floor((hw - fq.x + .5 * fs.x) * 50. + .5) * 3.7 + bk * 91. + Ng.x * 13. + Ng.z * 29. + Ng.y * 5.);
          bool seamZ = bk < .5, flatBox = topY < 0., alongY = up > .5 && seamZ;
          vec3 kraft = mix(vec3(.30, .215, .13), vec3(.43, .31, .185), bk) * mix(.88, 1.08, fh);
          float mott = fbm(vec3(q * 17., bk * 7.)), speck = vnoise(vec3(q * vec2(500., 900.), 1.)) * (1. - smoothstep(.0008, .003, px));
          alb = kraft * (.82 + .3 * mott) * (.95 + .1 * speck); rough = .92;
          // flutes
          float fph = (alongY ? q.y : q.x) * 785.4, flu = cos(fph), fvis = 1. - smoothstep(.0012, .004, px);
          float thru = .1 + .3 * smoothstep(.42, .7, mid); vec2 fdir = alongY ? vec2(0., 1.) : vec2(1., 0.);
          nts.xy += fdir * sin(fph) * thru * fvis; alb *= 1. + .12 * thru * flu * fvis;
          // buckled panels, creases, scuffs, stains
          nts.xy += (vec2(vnoise(vec3(q * 8., fh * 3.)), vnoise(vec3(q * 8., fh * 3. + 5.))) - .5) * .4;
          float crs = (1. - smoothstep(0., .0035, abs(fbm(vec3(q * 2.3, fh * 9.)) - .5))) * smoothstep(.42, .58, wide + .3 * (fh - .5));
          alb = mix(alb, alb * 1.3 + .012, .6 * crs); nts.xy += crs * .5;
          alb = mix(alb, alb * 1.4 + .01, .3 * scr); alb *= 1. - .3 * smoothstep(.6, .76, mid);
          if (wall > .5 && fs.y < .03){
            float t = q.y / fs.y;                                   // a cut edge: the two liners and the wavy medium between them
            alb = kraft * mix(.22, 1.15, max(1. - smoothstep(.1, .17, abs(t - .5 - .3 * sin(q.x * 785.4))), step(.38, abs(t - .5))));
          } else if (flatBox){
            // a flattened box on the ground: fold lines, a tyre track, soaked patches
            float fold = min(abs(fract(q.x / fs.x * 3. + .5) - .5) * fs.x / 3., abs(q.y - .5 * fs.y));
            alb *= 1. - .35 * (1. - smoothstep(0., .004, fold)); alb *= 1. + .12 * (smoothstep(.004, .008, fold) - smoothstep(.008, .02, fold));
            float tb = abs(q.x - fs.x * .62 + q.y * .25), tread = (1. - smoothstep(.05, .058, tb)) * step(.45, fract((q.y + tb * .9) * 24.));
            alb *= 1. - .38 * tread * (.4 + .6 * mott);
            float wet = smoothstep(.42, .55, fbm(vec3(vW.xz * 2.6, 2.)));
            alb *= mix(1., .5, wet) * (.7 + .25 * mott); alb = mix(alb, vec3(.09, .085, .08), .35 * smoothstep(.35, .7, fine));
          } else {
            float tape = 0.;
            if (up > .5){
              float sc = seamZ ? q.x - .5 * fs.x : q.y - .5 * fs.y;
              alb *= (sc > 0. ? 1.04 : .96) * (1. - .7 * (1. - smoothstep(.0006, .002, abs(sc))));
              tape = 1. - smoothstep(.024, .0255, abs(sc));
              alb = mix(alb, vec3(.3, .28, .25), .14 * smoothstep(.35, .7, wide));          // dust
            } else if (wall > .5){
              bool endFace = (abs(Ng.z) > .5) == seamZ; float cxq = q.x - .5 * fs.x;
              if (endFace){
                float rag = .012 * vnoise(vec3(q.x * 200., fh * 9., 1.));
                tape = (1. - smoothstep(.024, .0255, abs(cxq))) * max(step(fs.y - q.y, .06 + .05 * fract(bk * 5.3) + rag), step(q.y, .05 + .04 * fract(fh * 8.1) + rag));
                alb *= 1. - .6 * (1. - smoothstep(.0005, .0018, abs(cxq))) * step(fs.y - q.y, .012);
                if (fract(fh * 6.1) > .45 && fs.x > .4){
                  vec2 hp = vec2(cxq, q.y - fs.y * .64); float hd = length(vec2(max(abs(hp.x) - .034, 0.), hp.y)) - .014;       // hand hole
                  alb = mix(alb, vec3(.012, .009, .006), 1. - smoothstep(-.0015, 0., hd));
                  alb = mix(alb, kraft * 1.5, (smoothstep(0., .001, hd) - smoothstep(.003, .0045, hd)) * step(hp.y, 0.));
                }
              } else alb *= 1. - .35 * (1. - smoothstep(0., .0015, abs(q.x - .034))) ;      // the maker's glued joint
              // print
              vec3 inkC = bk < .3 ? vec3(.012, .016, .05) : bk < .75 ? vec3(.015) : vec3(.2, .028, .02);
              float ink = 0., lh = min(.07, fs.x * .11);
              if (fs.y > .28){
                if (fract(fh * 5.1) > .3){
                  vec2 wp = q - vec2(.05, fs.y * .5);
                  ink = word5(wp, lh, 5768, 5);
                  ink = max(ink, step(abs(wp.y + .014), .0035) * step(0., wp.x) * step(wp.x, lh * 5.8));
                  ink = max(ink, step(abs(wp.y + .03), .004) * step(0., wp.x) * step(wp.x, lh * 4.2) * step(.3, hash11(floor(wp.x / .009) + fh * 40.)));
                }
                vec2 ar = (q - vec2(fs.x - .15, fs.y - .145)) / vec2(.05, .085);
                if (ar.x > 0. && ar.x < 2. && ar.y > 0. && ar.y < 1.){ float ax = abs(fract(ar.x) - .5); ink = max(ink, ar.y > .5 ? step(ax, (1. - ar.y) * .84) : step(ax, .14)); }
                ink = max(ink, step(abs(q.y - fs.y + .158), .004) * step(abs(q.x - fs.x + .1), .05));
                if (fract(fh * 9.7) > .45){
                  vec2 gp = (q - vec2(fs.x - .125, .05)) / vec2(.075, .095), gc = vec2(abs(gp.x - .5), gp.y);        // the "fragile" glass in a frame
                  if (gp.x > 0. && gp.x < 1. && gp.y > 0. && gp.y < 1.){
                    float gl = gc.y > .45 ? step(gc.x, .3 * sqrt(clamp((gc.y - .45) / .16, 0., 1.))) * step(gc.y, .86) : gc.y > .2 ? step(gc.x, .035) : step(gc.x, .2) * step(.13, gc.y);
                    ink = max(ink, max(gl, step(.46, max(gc.x, abs(gp.y - .5)))));
                  }
                }
              }
              ink *= (.74 + .22 * smoothstep(.25, .6, vnoise(vec3(q * 260., 7.)))) * (.88 + .12 * flu * fvis) * (1. - .4 * smoothstep(.6, .8, mott));
              alb = mix(alb, inkC, ink);
              if (fract(fh * 13.3) > .4 && fs.y > .28){
                float la = (fh - .5) * .16; vec2 lp = q - vec2(.06 + fract(fh * 2.9) * max(fs.x - .36, 0.), .05 + .05 * fract(fh * 4.3));
                lp = vec2(lp.x * cos(la) - lp.y * sin(la), lp.x * sin(la) + lp.y * cos(la)) / vec2(.105, .075);              // a shipping label
                if (lp.x > 0. && lp.x < 1. && lp.y > 0. && lp.y < 1.){
                  float lk = 0.;
                  if (lp.y < .42) lk = step(.06, lp.y) * step(.08, lp.x) * step(lp.x, .92) * step(.5, hash11(floor(lp.x * 70.) + fh * 100.));
                  else if (lp.y < .92) lk = step(abs(fract(lp.y * 8.) - .5), .2) * step(.06, lp.x) * step(lp.x, .45 + .4 * hash11(floor(lp.y * 8.) + fh * 7.)) * step(.25, hash11(floor(lp.x * 26.) + floor(lp.y * 8.) * 3.));
                  alb = mix(vec3(.62, .61, .56) * (.85 + .2 * mott), vec3(.03), lk * .9) * (1. - .3 * smoothstep(.6, .76, mid)); rough = .6; nts.xy *= .4;
                }
              }
              // a patch where the outer liner has torn away and the fluting shows
              if (fract(fh * 3.7) > .4){
                float tr = length((q - fs * vec2(.3 + .45 * fract(fh * 17.), .25 + .3 * fract(fh * 23.))) * vec2(1., 1.7)) + (fbm(vec3(q * 24., fh * 5.)) - .5) * .09;
                float torn = 1. - smoothstep(.04, .046, tr);
                alb = mix(alb, kraft * 1.4, .7 * (1. - smoothstep(.046, .052, tr)) * (1. - torn));
                alb = mix(alb, kraft * vec3(1.22, 1.2, 1.12) * mix(1., .62 + .5 * flu, fvis) * (.85 + .3 * mott), torn); nts.xy += fdir * sin(fph) * 1.1 * fvis * torn;
              }
              // damp wicking up from the ground, with an older, higher tide line
              if (vW.y - fq.y < .02){
                float th = .03 + .12 * fbm(vec3(hw * 5., bk * 4., 3.)), wetm = 1. - smoothstep(th - .015, th, vW.y);
                alb = mix(alb, alb * vec3(.5, .46, .42), wetm); alb *= 1. - .28 * (1. - smoothstep(0., .005, abs(vW.y - th)));
                alb *= 1. - .14 * (1. - smoothstep(0., .004, abs(vW.y - th * 1.7 - .02)));
              }
            }
            // brown packing tape: darker, glossy, with pale bubbles where it has let go
            float bub = smoothstep(.5, .8, vnoise(vec3(q * 45., 3.)));
            alb = mix(alb, mix(alb * vec3(.66, .5, .32), vec3(.2, .12, .055), .4) * (1. + .1 * bub), tape); rough = mix(rough, .52 + .25 * bub, tape); nts.xy *= 1. - .6 * tape;
            // soft, pale edges and crushed corners
            float ew = 1. - smoothstep(0., .006 + .022 * mid, fEdge);
            alb = mix(alb, kraft * 1.5, .5 * ew * (.3 + fine));
            vec2 cq = min(q, fs - q); float crush = (1. - smoothstep(0., .05 + .06 * fract(fh * 11.3), length(cq))) * step(.35, fract(fh * 29.3 + floor(q.x / fs.x * 2.) * .37 + floor(q.y / fs.y * 2.) * .61));
            alb = mix(alb, alb * 1.25 + .01, .5 * crush); nts.xy += (vec2(vnoise(vec3(q * 70., 2.)), vnoise(vec3(q * 70., 9.))) - .5) * 1.6 * crush;
          }
        }
#endif
#ifdef W_K6TAPE
        else if (kind == 6. && outdoor && up > .5 && min(fs.x, fs.y) < .08 && vTint.r < .55){
          // the strips of packing tape across two of the boxes
          float bub = smoothstep(.55, .72, vnoise(vec3(fq * 70., 3.)));
          alb = vec3(.2, .125, .06) * (1. + .1 * bub) * (.85 + .3 * mid); rough = .52 + .25 * bub;
        }
#endif
#ifdef W_K6
        else if (kind == 6.){
          // paper: yellowing, brown specks, fold creases on the big prints
          alb = mix(alb, alb * vec3(1., .92, .76), .30 + .35 * wide);
          alb *= 1. - .25 * smoothstep(.70, .78, fbm(vW * 34.));
          if (min(vFuv.z, vFuv.w) > .4){ vec2 f2 = abs(vFuv.xy / vFuv.zw - .5) * vFuv.zw; alb *= 1. - .16 * (1. - smoothstep(0., .004, min(f2.x, f2.y))); }
        }
#endif
#ifdef W_K7
        else if (kind == 7.){
          // rug: threadbare grey patches and stains
          alb = mix(alb, vec3(luma(alb)) * .95 + .02, .45 * smoothstep(.48, .72, wide));
          alb *= 1. - .35 * smoothstep(.64, .78, mid);
        }
#endif
#ifdef W_K10
        else if (kind == 10.){
          // asphalt: cracks, oil stains, and puddles that mirror the sky
          alb *= 1. - .6 * (1. - smoothstep(0., .006, abs(fbm(vec3(uv * .5, 2.)) - .5)));
          alb *= 1. - .45 * smoothstep(.6, .78, mid);
          float puddle = smoothstep(.53, .60, fbm(vec3(vW.xz * .33, 7.)));
          alb *= mix(1., .4, puddle); rough = mix(rough, .03, puddle); nts.xy *= 1. - puddle;
        }
#endif
#ifdef W_K9
        else if (kind == 9.){
          alb = mix(alb, alb * 1.5 + .05, .5 * smoothstep(.3, .9, edgeAmt * (.5 + mid)));
        }
#endif
        // grime gathers in inside corners: where walls meet the floor, under furniture, along skirting lines
        vec4 cd = vec4(vFuv.x, vFuv.z - vFuv.x, vFuv.y, vFuv.w - vFuv.y);
        vec4 cc = (1. - smoothstep(vec4(0.), vec4(.04 + .16 * big), cd)) * vCave;
        float crev = max(max(cc.x, cc.y), max(cc.z, cc.w)) * (.5 + .5 * fine);
        alb *= 1. - .5 * crev; rough = mix(rough, 1., .5 * crev);
        alb = mix(a0, alb, wear); rough = mix(r0, rough, wear); nts.xy = mix(n0, nts.xy, wear);
      }
      vec3 N = normalize(T * nts.x + B * nts.y + Nb * nts.z);

      // Bounced light, baked offline (stored log-squashed in 8 bits), plus where it mostly comes from.
      vec3 gi = (exp2(10. * texture(lightmap, vLm).rgb) - 1.) / 64.;
      vec3 dv = texture(lightdir, vLm).xyz * 2. - 1.;
      vec3 dn = normalize(dv + Ng * .05);
      vec3 Nsoft = normalize(T * nts.x * .45 + B * nts.y * .45 + Nb * nts.z);   // gentler bumps for bounce light: grazing light would exaggerate them
      gi *= mix(1., clamp(max(dot(Nsoft, dn), 0.) / max(dot(Ng, dn), .5), .5, 1.5), .8);
      gi = mix(vec3(.035, .04, .05), gi, giOn);
      float ao = mix(1., texture(tAO, gl_FragCoord.xy / res).r, aoOn);
      gi *= ao;

      // Live sun.
      float noise = ign(gl_FragCoord.xy);
      float vis = sunVis(vW, Ng, noise);
      float nl = max(dot(N, sunDir), 0.) * smoothstep(-.045, .082, dot(Ng, sunDir));
      vec3 direct = sunE / PI * nl * vis * mix(1., ao, .35);
#ifdef W_S2
      if (style == 2.) direct += sunE / PI * max(dot(-Ng, sunDir), 0.) * sunVis(vW - Ng * .1, -Ng, noise) * .30;   // sun glowing through the cloth
#endif

      // Smooth floors and puddles show a true mirror image: the room rendered a second time, upside down.
      if (mirrorOn > .5 && Ng.y > .9 && vW.y < .03 && vW.y > -.06 && rough < .26){
        vec2 muv = gl_FragCoord.xy / res; muv.y = 1. - muv.y; muv += (N - Ng).xz * .02;
        mirrorOverride = vec4(textureLod(tMirror, muv, rough * 8.).rgb, smoothstep(.26, .06, rough));      // only standing water and truly glossy patches
      }
      vec3 f0 = vec3(.04);
      if (floor(vPar.w + .5) == 11.){ f0 = vTint; alb *= .06; }      // chrome: all reflection, almost no diffuse
      vec3 col = alb * (gi + direct) + specular(vW, N, Ng, V, rough, vis, gi, ao, f0);
      gl_FragColor = vec4(col, 1.);
    }`,
});
// A face goes to the first part whose shader holds everything it needs. The first three are what you see in the room;
// the "late" ones are the alley's own materials: they are compiled after the room is up, and until then their faces
// wear the plain shader (texture and light, no wear), which from behind the dirty window is hard to tell apart.
const W_ALL = ['W_S1', 'W_S2', 'W_S3', 'W_K1', 'W_K1IN', 'W_K2', 'W_K2OUT', 'W_K3', 'W_K3OUT', 'W_K4', 'W_K5', 'W_K5OUT', 'W_K0OUT', 'W_K6', 'W_K6CARD', 'W_K6TAPE', 'W_K7', 'W_K8', 'W_K9', 'W_K10'];
const WORLD_PARTS = [
  { name: 'plain', flags: [] },
  { name: 'concrete', flags: ['W_S1', 'W_K1', 'W_K1IN'] },
  { name: 'room', flags: ['W_S1', 'W_S2', 'W_S3', 'W_K1', 'W_K2', 'W_K3', 'W_K4', 'W_K5', 'W_K6', 'W_K7', 'W_K8', 'W_K9'] },
  { name: 'boxes', late: true, flags: ['W_K6CARD'] },
  { name: 'alley', late: true, flags: ['W_S1', 'W_K1', 'W_K2OUT', 'W_K3', 'W_K3OUT', 'W_K5OUT', 'W_K0OUT', 'W_K6', 'W_K6TAPE', 'W_K10'] },
  { name: 'rest', late: true, flags: W_ALL },
];
// Start the room's big shaders compiling before anything else is built: a program needs no geometry, and laying out
// the world and the furniture takes a third of a second that the compiler can already be using.
const shaderT0 = new WeakMap();      // material -> when its program was started (see "shaders compile in the background")
const precompile = mat => { shaderT0.set(mat, performance.now()); renderer.compile(new THREE.Mesh(new THREE.BufferGeometry(), mat), camera, scene); };
WORLD_PARTS.forEach(p => { p.faces = []; p.mat = worldMat(p.flags); if (!p.late) precompile(p.mat); });
precompile(Soft.material({ U, GLSL_COMMON }));
const world = buildWorld();
// Which parts of the surface shader can a face reach? Everything the shader tests is the same right across a face (its
// material, which way it points, its size) except where it is, so a face is sorted by its material and by where it
// lies. This may say yes too often, never too rarely: the shader still makes every test itself.
function faceNeeds(f) {
  const m = MATERIALS[f.mat], kind = m.kind || 0, style = m.style || 0, bevel = m.bevel || 0, need = [], E = 1e-3;
  if (m.emissive && m.emissive[0] + m.emissive[1] + m.emissive[2] > 0) return need;      // lit faces leave the shader on its second line
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) for (let k = 0; k < 3; k++) { const p = f.o[k] + f.U[k] * u + f.V[k] * v; lo[k] = Math.min(lo[k], p); hi[k] = Math.max(hi[k], p); }
  const out = hi[2] > 3.6 - E, ins = lo[2] < 3.6 + E;                                    // the shader's "outdoor" is z > 3.6
  if (style === 1) need.push('W_S1'); else if (style === 2) need.push('W_S2'); else if (style === 3) need.push('W_S3');
  if (kind === 1) { need.push('W_K1'); if (style === 1 && lo[0] < 5.03 + E && hi[0] > -5.03 - E && lo[2] < 3.53 + E && hi[2] > -3.53 - E && lo[1] < 3.97 + E) need.push('W_K1IN'); }
  else if (kind === 2) { if (out) need.push('W_K2OUT'); if (ins) need.push('W_K2'); }
  else if (kind === 3) { need.push('W_K3'); if (out && bevel > .029) need.push('W_K3OUT'); }
  else if (kind === 5) { if (out) need.push('W_K5OUT'); if (ins) need.push('W_K5'); }
  else if (kind === 0) { if (out && m.tex < 0 && Math.abs(bevel - .008) < .0011 && Math.abs(m.rough - .45) < .021) need.push('W_K0OUT'); }
  else if (kind === 6) { if (out && m.rough > .79) need.push('W_K6CARD'); if (ins || m.rough < .81) need.push('W_K6'); if (out && m.rough < .81) need.push('W_K6TAPE'); }
  else if (kind === 4 || kind === 7 || kind === 8 || kind === 9 || kind === 10) need.push('W_K' + kind);
  return need;
}
const lateWorld = [];
{ world.faces.forEach((f, i) => {
    if (Soft.isSoft(world.boxes[f.box])) return;            // upholstery is drawn padded and rounded by soft.js
    const need = faceNeeds(f); WORLD_PARTS.find(p => need.every(n => p.flags.includes(n))).faces.push(i);
  });
  for (const p of WORLD_PARTS) {
    if (!p.faces.length) continue;
    const mesh = new THREE.Mesh(worldGeometry(p.faces), p.late ? WORLD_PARTS[0].mat : p.mat);
    mesh.name = 'world:' + p.name; mesh.frustumCulled = false; scene.add(mesh);
    if (p.late) lateWorld.push({ mesh, mat: p.mat });
  } }

// sky
const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
  uniforms: U, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }`,
  fragmentShader: GLSL_COMMON + `varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 c = skyColor(d); c += sunE * 40. * smoothstep(.9994, .9998, dot(d, sunDir)); gl_FragColor = vec4(c, 1.); }`,
}));
skyMesh.frustumCulled = false; scene.add(skyMesh);

// ------------------------------------------------------------------ props: round things, lit by the baked probe grid
const PROP_FRAG = GLSL_COMMON + /* glsl */`
  uniform sampler3D probeTex; uniform vec3 pMin, pMax, pDim, uTint, uEmi; uniform float uRough, uLayer, uScale, uGray, wear, uBump, uMoss, uHasMap; uniform sampler2D uMap;
  varying vec3 vW, vN, vL, vLN; varying vec2 vUv;
  vec3 block(vec3 g, float k){ vec3 q = clamp(g, vec3(.5), pDim - .5); return texture(probeTex, vec3((q.x + k * pDim.x) / (6. * pDim.x), q.y / pDim.y, q.z / pDim.z)).rgb; }
  vec3 probeLight(vec3 p, vec3 n){
    vec3 g = (p + n * .07 - pMin) / (pMax - pMin) * (pDim - 1.) + .5, n2 = n * n;
    return n2.x * block(g, n.x > 0. ? 0. : 1.) + n2.y * block(g, n.y > 0. ? 2. : 3.) + n2.z * block(g, n.z > 0. ? 4. : 5.);
  }
  void main(){
    if (clipY > .5 && vW.y < .003) discard;
    if (uHasMap > .5 && uEmi.r > 0.){ gl_FragColor = vec4(uEmi * texture(uMap, vUv).rgb, 1.); return; }      // a lit screen
    if (uEmi.r + uEmi.g + uEmi.b > 0.){ gl_FragColor = vec4(uEmi * (.75 + .25 * max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.)), 1.); return; }
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW), alb = uTint;
    float rough = uRough;
    if (uLayer > -.5){
      vec3 an = abs(normalize(vLN));
      vec2 uv = an.y > an.x && an.y > an.z ? vL.xz : an.x > an.z ? vL.zy : vL.xy;
      vec3 a = texture(albArr, vec3(uv * uScale, uLayer)).rgb;
      alb = mix(a, vec3(luma(a)), uGray) * uTint;
      vec3 nr = texture(nrArr, vec3(uv * uScale, uLayer)).rgb;
      rough = clamp(nr.b * uRough, .09, 1.);
      bool top = an.y > an.x && an.y > an.z;
      vec3 T = top || an.z >= an.x ? vec3(1., 0., 0.) : vec3(0., 0., 1.), B = top ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
      N = normalize(N + (T * (nr.x * 2. - 1.) + B * (nr.y * 2. - 1.)) * uBump);
    }
    if (uHasMap > .5){ vec4 m = texture(uMap, vUv); alb = mix(alb, m.rgb, m.a); }
    if (uMoss > 0.){ float ms = smoothstep(.38, .72, N.y * .4 + .6 * fbm(vW * 2.2)) * uMoss; alb = mix(alb, vec3(.05, .09, .02) * (.6 + .9 * fbm(vW * 28.)), ms); rough = mix(rough, 1., ms); }
    float blot = fbm(vL * 7. + 3.), speck = smoothstep(.62, .75, fbm(vL * 23.));
    alb *= mix(1., mix(.70, 1.08, blot) * (1. - .35 * speck), wear); rough = mix(rough, min(1., rough + .3 * speck + .2 * blot), wear);
    float ao = mix(1., texture(tAO, gl_FragCoord.xy / res).r, aoOn);
    vec3 gi = mix(vec3(.035, .04, .05), probeLight(vW, N), giOn) * ao;
    float vis = sunVis(vW, N, ign(gl_FragCoord.xy));
    vec3 col = alb * (gi + sunE / PI * max(dot(N, sunDir), 0.) * vis) + specular(vW, N, N, V, rough, vis, gi, ao, vec3(.04));
    gl_FragColor = vec4(col, 1.);
  }`;
const PROP_VERT = `varying vec3 vW, vN, vL, vLN; varying vec2 vUv; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vL = position; vLN = normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;
const props = new THREE.Group(); scene.add(props);
const propMat = ({ tint = [0.7, 0.7, 0.7], rough = 0.6, layer = -1, scale = 2, gray = 0, emi = [0, 0, 0], bump = 0, moss = 0, map = null }) => new THREE.ShaderMaterial({
  uniforms: { ...U, uBump: { value: bump }, uMoss: { value: moss }, uMap: { value: map }, uHasMap: { value: map ? 1 : 0 }, uTint: { value: new THREE.Vector3(...tint) }, uEmi: { value: new THREE.Vector3(...emi) }, uRough: { value: rough }, uLayer: { value: layer }, uScale: { value: scale }, uGray: { value: gray } },
  vertexShader: PROP_VERT, fragmentShader: PROP_FRAG,
});
function prop(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); props.add(m); return m;
}
// ---- plants: leaves and stems from plants.js, lit by the probe grid, with veins and sun glowing through
const PLANT_FRAG = GLSL_COMMON + /* glsl */`
  uniform sampler3D probeTex; uniform vec3 pMin, pMax, pDim, uTint; uniform float uRough, wear;
  varying vec3 vW, vN; varying vec2 vUv; varying vec4 vCol;
  vec3 block(vec3 g, float k){ vec3 q = clamp(g, vec3(.5), pDim - .5); return texture(probeTex, vec3((q.x + k * pDim.x) / (6. * pDim.x), q.y / pDim.y, q.z / pDim.z)).rgb; }
  vec3 probeLight(vec3 p, vec3 n){
    vec3 g = (p + n * .07 - pMin) / (pMax - pMin) * (pDim - 1.) + .5, n2 = n * n;
    return n2.x * block(g, n.x > 0. ? 0. : 1.) + n2.y * block(g, n.y > 0. ? 2. : 3.) + n2.z * block(g, n.z > 0. ? 4. : 5.);
  }
  void main(){
    if (clipY > .5 && vW.y < .003) discard;
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vW);
    float kind = floor(vCol.a + .5), rough = uRough, thin = 1.;
    vec3 alb = uTint * vCol.rgb * .8;
    rough = max(rough, .42);                        // leaves are waxy, not mirror-like
    if (kind == 2.){ thin = 0.; rough = .7; }
    else if (kind == 1.){
      // snake plant: cross bands and a yellow margin
      alb = uTint * mix(.55, 1.2, smoothstep(.35, .65, fbm(vec3(vUv.y * 16., vCol.r * 40., vUv.x * 1.5)))) * vCol.g;
      alb = mix(alb, vec3(.42, .38, .08), smoothstep(.34, .45, abs(vUv.x - .5)));
      thin = .3;
    } else {
      float mid = 1. - smoothstep(0., .04, abs(vUv.x - .5));
      float side = 1. - smoothstep(0., .07, abs(fract(vUv.y * 8. - abs(vUv.x - .5) * 5.) - .5));
      alb *= 1. + .45 * mid + .13 * side * (1. - mid);
      alb *= mix(.82, 1.12, fbm(vW * 26.));
      // wear: brown tips and spots, a few yellowing leaves
      float tip = smoothstep(.78, 1., vUv.y + .25 * fbm(vW * 40.)) * step(.55, fbm(vW * 3.1 + vCol.r * 9.));
      float spot = smoothstep(.70, .76, fbm(vW * 55. + 7.));
      alb = mix(alb, vec3(.20, .12, .04), wear * max(tip * .8, spot * .6));
    }
    float ao = mix(1., texture(tAO, gl_FragCoord.xy / res).r, aoOn);
    vec3 gi = mix(vec3(.035, .04, .05), probeLight(vW, N), giOn) * ao;
    float vis = sunVis(vW, N, ign(gl_FragCoord.xy));
    vec3 col = alb * (gi + sunE / PI * max(dot(N, sunDir), 0.) * vis);
    col += alb * vec3(1.1, 1.25, .4) * sunE / PI * max(dot(-N, sunDir), 0.) * vis * .22 * thin;       // sun glowing through the leaf
    col += alb * probeLight(vW, -N) * .25 * thin * giOn * ao;
    col += specular(vW, N, N, V, rough, vis, gi, ao, vec3(.04));
    gl_FragColor = vec4(col, 1.);
  }`;
const PLANT_VERT = `attribute vec4 aCol; varying vec3 vW, vN; varying vec2 vUv; varying vec4 vCol; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; vCol = aCol; gl_Position = projectionMatrix * viewMatrix * w; }`;
function plant(geo, tint, rough, x, y, z, ry = 0, scale = 1) {
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, uTint: { value: new THREE.Vector3(...tint) }, uRough: { value: rough } }, vertexShader: PLANT_VERT, fragmentShader: PLANT_FRAG, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(scale); m.frustumCulled = false; props.add(m); return m;
}
// ---- window glass: mostly clear, reflective at a glancing angle, a little dirty
const glass = new THREE.Group(); scene.add(glass);
const glassMat = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: GLSL_COMMON + /* glsl */`uniform float wear; varying vec3 vW, vN;
    void main(){
      vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
      float F = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
      vec3 refl = envSample(vW + N * .1, reflect(-V, N), 0.) * F * reflOn;
      float dirt = (smoothstep(.45, .8, fbm(vec3(vW.x * 1.5, vW.y * .25, 2.))) * .6 + smoothstep(.6, .8, fbm(vW * 5.)) * .4) * wear;
      vec3 col = refl + vec3(.30, .28, .25) * dirt * .05; float a = clamp(F + dirt * .12, 0., 1.) * .9;
      gl_FragColor = vec4(col, a);
    }`,
});
for (const x of [-4, -2, 0, 4]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 3.15), glassMat); g.position.set(x, 1.625, 3.54); glass.add(g); }
{ const g = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.016, 80), glassMat); g.position.set(-0.85, 0.363, 0.475); glass.add(g); }   // round coffee-table top
// ---- dust in the light. Real dust in a sunbeam is thousands of specks, most of them a pixel or less, hanging almost
//      still and drifting together on slow air; a few near the eye are soft out-of-focus discs. They only show where
//      the sun reaches them, and brightest when you look toward the sun (they scatter forward, like the beams do).
{ const N = 14000, pos = new Float32Array(N * 3), seed = new Float32Array(N * 3); let s = 4242; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < N; i++) { pos.set([-4.9 + r() * 9.8, 0.05 + r() * 5.2, -3.4 + r() * 6.8], i * 3); seed.set([r(), r(), Math.pow(r(), 3.)], i * 3); }   // seed.z: size, mostly tiny
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `uniform float uTime; uniform vec2 res; uniform vec3 sunDir; attribute vec3 aSeed; varying vec3 vW; varying float vI, vSoft;
      void main(){ float t = uTime * .022;
        // one slow shared current (so neighbours move together) plus a small private wander and a very slow fall
        vec3 p = position; vec3 q = p * .55 + vec3(t, t * .7, -t * .8);
        p += vec3(sin(q.y * 2.1 + q.z) + sin(q.z * 1.3 + t), sin(q.x * 1.7 + q.z * .9) * .6, cos(q.x * 1.9 + q.y)) * .16;
        p += vec3(sin(uTime * (.11 + aSeed.x * .1) + aSeed.y * 40.), sin(uTime * (.09 + aSeed.y * .08) + aSeed.x * 31.), cos(uTime * (.1 + aSeed.x * .07) + aSeed.y * 17.)) * .035;
        p.y = mod(p.y - uTime * (.004 + .006 * aSeed.y), 5.2) + .02;
        vW = p; vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float d = max(-mv.z, .12);
        float px = res.y * (.0009 + .0022 * aSeed.z) / d;                             // its real size on screen
        float blur = res.y * .0045 * max(0., .9 - d) / d;                             // close to the eye: out of focus
        gl_PointSize = clamp(px + blur, 1., 26.); vSoft = blur / max(px + blur, 1.);
        vec3 V = normalize(p - cameraPosition); float fwd = pow(max(dot(V, sunDir), 0.), 3.);
        float flick = .7 + .3 * sin(uTime * (.6 + aSeed.x * 1.7) + aSeed.y * 50.);       // a slow turn, not a twinkle
        // a speck smaller than a pixel still fills one: dim it by the area it really covers; a blurred one spreads its light
        vI = (.16 + 1.5 * fwd) * flick * min(px * px, 1.6) / max(1., gl_PointSize * gl_PointSize * .22) * smoothstep(.12, .3, d); }`,
    fragmentShader: GLSL_COMMON + /* glsl */`varying vec3 vW; varying float vI, vSoft;
      void main(){ vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; if (r > 1.) discard;
        float lit = sunVis(vW, sunDir, .5); if (lit < .02) discard;
        float a = mix(1. - r * r, smoothstep(1., .75, r) * .55, vSoft);                // a point, or a soft flat disc when out of focus
        gl_FragColor = vec4(sunE * vec3(1., .96, .9) * .9 * vI * lit * a, 0.); }`,
  });
  const dust = new THREE.Points(g, dustMat); dust.frustumCulled = false; dust.renderOrder = 2; glass.add(dust); }
// ---- the dirty mirror on the back wall. A real reflection: the room is drawn once more from behind the glass
//      (half size, only while the mirror is in view) and the mirror shows that picture under its grime.
const wallCam = new THREE.PerspectiveCamera(); wallCam.matrixAutoUpdate = false; wallCam.matrixWorldAutoUpdate = false;
let wallRT = null, selfAvatar = null;
const mirrorMat = new THREE.ShaderMaterial({
  uniforms: { ...U, tWall: { value: null }, uHas: { value: 0 }, uRect: { value: new THREE.Vector4(MIRROR.x0, MIRROR.y0, MIRROR.x1, MIRROR.y1) } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: GLSL_COMMON + /* glsl */`uniform sampler2D tWall; uniform float uHas, wear; uniform vec4 uRect; varying vec3 vW;
    void main(){
      vec2 suv = gl_FragCoord.xy / res, p = vW.xy; vec3 V = normalize(cameraPosition - vW);
      // old glass is never flat: the picture wobbles a little
      vec2 wob = (vec2(fbm(vec3(p * 1.7, 3.)), fbm(vec3(p * 1.7, 9.))) - .5) * .006;
      vec3 c = uHas > .5 ? texture(tWall, vec2(1. - suv.x, suv.y) + wob).rgb : envSample(vW + vec3(0., 0., .1), reflect(-V, vec3(0., 0., 1.)), 0.) * reflOn;
      c *= vec3(.80, .86, .83);                                                   // greenish old silvering
      vec2 e = min(p - uRect.xy, uRect.zw - p); float edge = min(e.x, e.y);          // metres from the nearest edge
      float haze = smoothstep(.35, .75, fbm(vec3(p * .9, 1.))) * .5 + smoothstep(.5, .85, fbm(vec3(p.x * 3., p.y * .5, 4.))) * .35;   // greasy film, wiped in streaks
      float spots = smoothstep(.62, .7, fbm(vec3(p * 9., 2.))) * smoothstep(.5, .0, edge) + smoothstep(.74, .78, fbm(vec3(p * 23., 6.))) * .7;   // the silver gone: black blooms from the edges, flyspecks all over
      float drip = smoothstep(.72, .8, fbm(vec3(p.x * 14., p.y * .7, 8.))) * smoothstep(uRect.w, uRect.w - 1.2, p.y) * .25;
      c = mix(c, c * .55 + vec3(.05, .048, .04), clamp(haze * wear, 0., 1.));
      c = mix(c, vec3(.018, .014, .01), clamp((spots + smoothstep(.05, 0., edge) * .7) * wear, 0., 1.));
      c += vec3(.03, .028, .024) * drip * wear;
      gl_FragColor = vec4(c, 1.);
    }`,
});
const mirrorMesh = new THREE.Mesh(new THREE.PlaneGeometry(MIRROR.x1 - MIRROR.x0, MIRROR.y1 - MIRROR.y0), mirrorMat); mirrorMesh.position.set((MIRROR.x0 + MIRROR.x1) / 2, (MIRROR.y0 + MIRROR.y1) / 2, MIRROR.z); scene.add(mirrorMesh);
const mirrorBox = new THREE.Box3(new THREE.Vector3(MIRROR.x0, MIRROR.y0, MIRROR.z - .01), new THREE.Vector3(MIRROR.x1, MIRROR.y1, MIRROR.z + .01)), viewFrustum = new THREE.Frustum(), wallPlane = new THREE.Plane(), wallClip = new THREE.Vector4(), wallQ = new THREE.Vector4();
const REFLECT = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 2 * MIRROR.z, 0, 0, 0, 1), FLIPX = new THREE.Matrix4().makeScale(-1, 1, 1);

async function buildProps() {
  const cyl = (r0, r1, h, seg = 28) => new THREE.CylinderGeometry(r0, r1, h, seg), sph = new THREE.SphereGeometry(1, 28, 18);
  const M = {
    steel: propMat({ tint: [0.05, 0.05, 0.055], rough: 0.35 }), oak: propMat({ tint: [1.25, 1.2, 1.1], layer: 3, scale: 1, gray: 0.2, rough: 0.85 }),
    white: propMat({ tint: [0.8, 0.78, 0.74], rough: 0.35 }), paper: propMat({ tint: [0.86, 0.83, 0.76], rough: 0.95 }), terra: propMat({ tint: [0.55, 0.24, 0.13], rough: 0.8 }),
    leaf: propMat({ tint: [0.045, 0.11, 0.03], rough: 0.4 }), leaf2: propMat({ tint: [0.07, 0.15, 0.035], rough: 0.45 }), black: propMat({ tint: [0.02, 0.02, 0.022], rough: 0.3 }),
    pink: propMat({ tint: [0.8, 0.2, 0.42], rough: 0.5 }), orange: propMat({ tint: [0.85, 0.36, 0.04], rough: 0.55 }), blue: propMat({ tint: [0.12, 0.2, 0.36], rough: 0.3 }),
    shade: propMat({ emi: [1.9, 1.38, 0.8], map: (() => {      // a linen drum shade lit from inside: brightest in a band where the bulb is, the weave and a seam showing
      const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); let s = 77; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      const v = g.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, '#5a4a36'); v.addColorStop(0.3, '#c9ac7c'); v.addColorStop(0.5, '#f3ddb0'); v.addColorStop(0.72, '#b99766'); v.addColorStop(1, '#4e3f2d'); g.fillStyle = v; g.fillRect(0, 0, 512, 256);
      for (let x = 0; x < 512; x += 2) { g.fillStyle = `rgba(40,28,14,${0.05 + r() * 0.13})`; g.fillRect(x, 0, 1, 256); }                 // warp threads
      for (let y = 0; y < 256; y += 2) { g.fillStyle = `rgba(40,28,14,${0.04 + r() * 0.1})`; g.fillRect(0, y, 512, 1); }                  // weft threads
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(255,240,205,${0.05 + r() * 0.08})`; g.fillRect(r() * 512, r() * 256, 10 + r() * 60, 1); }   // slubs in the cloth
      g.fillStyle = 'rgba(40,28,14,.35)'; g.fillRect(250, 0, 4, 256); g.fillStyle = 'rgba(30,20,10,.5)'; g.fillRect(0, 0, 512, 7); g.fillRect(0, 249, 512, 7);   // the seam, the bound rims
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t; })() }), stem: propMat({ tint: [0.2, 0.14, 0.08], rough: 0.8 }),
    rust: propMat({ tint: [1.5, 0.42, 0.16], layer: 4, scale: 2.4, gray: 0.5, rough: 1 }), olive: propMat({ tint: [0.5, 0.62, 0.34], layer: 4, scale: 2.4, gray: 0.5, rough: 1 }),
    cream: propMat({ tint: [2.9, 2.75, 2.4], layer: 4, scale: 2.4, gray: 0.5, rough: 1 }), blush: propMat({ tint: [2.2, 0.9, 1.1], layer: 4, scale: 2.4, gray: 0.6, rough: 1 }),
  };
  // floor lamp in the back corner (its light is baked)
  prop(cyl(0.16, 0.17, 0.025), M.steel, 3.85, 0.012, -2.87); prop(cyl(0.011, 0.011, 1.42, 10), M.steel, 3.85, 0.72, -2.87); prop(cyl(0.15, 0.19, 0.3, 32), M.shade, 3.85, 1.57, -2.87);
  // vines spilling off the top of the bookshelf, and a hanging planter by the window
  for (const [x, sd, ln] of [[2.4, 5, 1.3], [4.4, 6, 1.0]]) { prop(cyl(0.09, 0.07, 0.13, 20), M.terra, x, 2.355, -3.24); plant(Plants.trailing(sd, { vines: 7, len: ln, out: [0, 1] }), [0.09, 0.21, 0.04], 0.35, x, 2.41, -3.22); }
  prop(cyl(0.14, 0.09, 0.17, 24), M.white, -2.5, 2.62, 2.55); prop(cyl(0.003, 0.003, 0.55, 5), M.black, -2.5, 2.975, 2.55); plant(Plants.trailing(7, { vines: 10, len: 1.5, spread: 0.16 }), [0.08, 0.2, 0.04], 0.35, -2.5, 2.7, 2.55);
  // ---- outside: vines hanging off the roof edge, ivy on the walls, bamboo, weeds, pots by the door
  [-4.6, -3.9, -2.3, -0.5, 0.3, 3.7, 4.6].forEach((x, i) => plant(Plants.trailing(20 + i, { vines: 6, len: 1.0 + (i * 37 % 10) * 0.11, spread: 0.6, leaf: 0.095, out: [0, 1] }), [0.06, 0.17, 0.035], 0.4, x, 3.6, 4.66));
  plant(Plants.ivy(40, { w: 10, h: 4, starts: 14, steps: 70, fromTop: true }), [0.045, 0.12, 0.03], 0.4, 17, 0, 7.5, Math.PI);
  plant(Plants.ivy(41, { w: 8, h: 2.2, starts: 7, steps: 50 }), [0.05, 0.13, 0.03], 0.4, 17.5, 0, 7.5, Math.PI);
  plant(Plants.ivy(42, { w: 5.6, h: 7.5, starts: 9, steps: 170 }), [0.04, 0.11, 0.03], 0.4, -9.2, 0, 7.5, Math.PI);
  plant(Plants.ivy(43, { w: 2.7, h: 6, starts: 5, steps: 130 }), [0.045, 0.12, 0.03], 0.4, 5.4, 0, 3.9, 0);
  plant(Plants.ivy(44, { w: 3.2, h: 4.5, starts: 5, steps: 100 }), [0.045, 0.12, 0.03], 0.4, -15.9, 0, 3.9, 0);
  plant(Plants.bamboo(30, { n: 11, h: 3.0, spread: 1.3 }), [0.10, 0.2, 0.05], 0.4, -7.7, 0.5, 4.2);
  plant(Plants.fern(31, { len: 0.55 }), [0.07, 0.19, 0.04], 0.45, 6.2, 0.45, 4.18); plant(Plants.tuft(32, { n: 22, h: 0.55 }), [0.11, 0.2, 0.05], 0.5, 7.15, 0.45, 4.18);
  prop(cyl(0.19, 0.15, 0.34, 28), M.terra, 3.45, 0.14, 4.3); plant(Plants.rubber(33, { h: 1.15, trunks: 2 }), [0.03, 0.085, 0.028], 0.2, 3.45, 0.31, 4.3);
  prop(cyl(0.15, 0.12, 0.26, 28), M.white, 0.55, 0.1, 4.25); plant(Plants.snake(34, { h: 0.62, n: 9 }), [0.07, 0.15, 0.06], 0.3, 0.55, 0.23, 4.25);
  { const r = Plants.rng(77); for (let i = 0; i < 46; i++) { const side = r() < 0.6, x = -15.5 + r() * 32.5; if (!side && x > -5.2 && x < 5.2) continue; plant(Plants.tuft(100 + i, { n: 6 + Math.floor(r() * 9), h: 0.12 + r() * 0.3 }), [0.10, 0.19, 0.05], 0.5, x, -0.03, side ? 7.44 - r() * 0.05 : 3.96 + r() * 0.05); } }
  // alley props: oil drums and bin bags
  prop(cyl(0.29, 0.29, 0.88, 28), propMat({ tint: [0.07, 0.14, 0.3], rough: 0.45 }), 12.3, 0.41, 6.9); prop(cyl(0.29, 0.29, 0.88, 28), propMat({ tint: [0.3, 0.1, 0.05], rough: 0.7 }), 12.98, 0.41, 7.05);
  for (const [x, y, z, k] of [[9.2, 0.2, 6.9, 1], [9.65, 0.19, 7.1, 0.9], [9.4, 0.5, 7.05, 0.8], [5.95, 0.19, 6.45, 0.95]]) prop(sph, propMat({ tint: [0.025, 0.025, 0.028], rough: 0.5 }), x, y, z, 0.3 * k, x, 0.2, 0.36 * k, 0.24 * k, 0.31 * k);
  // paper lantern hanging over the coffee table
  prop(sph, M.paper, -0.78, 2.5, 0.48, 0, 0, 0, 0.3, 0.27, 0.3); prop(cyl(0.004, 0.004, 4.1, 6), M.black, -0.78, 4.82, 0.48);   // its cord now runs up to the top of the dome
  // cushions thrown on the sofa, a pouf on the rug
  const cush = new RoundedBoxGeometry(0.46, 0.46, 0.15, 5, 0.07);
  prop(cush, M.rust, -2.15, 0.755, -1.5, -0.52, 0.12, 0.05); prop(cush, M.cream, -1.55, 0.75, -1.47, -0.56, -0.2, -0.06); prop(cush, M.olive, 0.25, 0.755, -1.5, -0.5, 0.25, 0.04);   // 12-18: forward and up, they were sinking into the rounded backs
  prop(cush, M.blush, 1.42, 0.635, -1.2, -1.45, 0.3, 0.1); prop(new RoundedBoxGeometry(0.58, 0.34, 0.58, 6, 0.13), M.blush, 0.55, 0.17, 1.2, 0, 0.4, 0);
  // coffee table: mugs on the tray, a bowl of oranges
  prop(cyl(0.04, 0.035, 0.085, 20), M.white, -1.27, 0.4135, 0.3); prop(cyl(0.04, 0.035, 0.085, 20), M.pink, -1.33, 0.4135, 0.5);
  prop(new THREE.SphereGeometry(0.13, 28, 12, 0, 6.2832, 1.7, 1.45), M.blue, -0.42, 0.50, 0.72);
  for (const [dx, dz, dy] of [[0, 0, 0], [0.06, 0.03, 0.01], [-0.04, 0.05, 0.012], [0.01, -0.055, 0.008]]) prop(sph, M.orange, -0.42 + dx, 0.42 + dy, 0.72 + dz, 0, 0, 0, 0.036, 0.034, 0.036);
  // turntable: platter, record, label, tonearm
  prop(cyl(0.155, 0.155, 0.012, 40), M.steel, -4.72, 0.726, -0.12); prop(cyl(0.15, 0.15, 0.004, 40), M.black, -4.72, 0.734, -0.12); prop(cyl(0.05, 0.05, 0.005, 24), M.pink, -4.72, 0.735, -0.12);
  prop(cyl(0.006, 0.006, 0.24, 8), M.steel, -4.6, 0.75, 0.02, Math.PI / 2, 0.5, 0);
  // vase with dry branches on the console
  prop(cyl(0.05, 0.075, 0.3, 24), M.white, -4.72, 0.79, 0.95);
  for (let i = 0; i < 6; i++) prop(cyl(0.003, 0.005, 0.7, 5), M.stem, -4.72 + Math.sin(i * 2.2) * 0.07, 1.25, 0.95 + Math.cos(i * 2.2) * 0.07, Math.cos(i * 2.2) * 0.2, 0, -Math.sin(i * 2.2) * 0.2);
  // ---- Slayyyter: her logo under the glass of the coffee table, and the jukebox screen
  // the coffee table's legs: her logo, traced from the image and extruded straight up
  { const legs = new THREE.Mesh(await logoExtrusion('./tex/slayyyter-logo.png', 1.06, 0.355), propMat({ tint: [0.62, 0.03, 0.045], rough: 0.2 })); legs.material.side = THREE.DoubleSide; legs.position.set(-0.85, 0, 0.475); legs.frustumCulled = false; props.add(legs); }
  // the blue side table: her logo again as the legs, a round blue top; the laptop on it is play.js's
  { const blue = propMat({ tint: [0.03, 0.13, 0.62], rough: 0.22 }), legs = new THREE.Mesh(await logoExtrusion('./tex/slayyyter-logo.png', 0.5, LAPTOP.y - 0.03), blue); legs.material.side = THREE.DoubleSide; legs.position.set(LAPTOP.x, 0, LAPTOP.z); legs.frustumCulled = false; props.add(legs);
    prop(cyl(0.3, 0.3, 0.03, 56), propMat({ tint: [0.04, 0.17, 0.75], rough: 0.16 }), LAPTOP.x, LAPTOP.y - 0.015, LAPTOP.z); }
  jukeTex = new THREE.CanvasTexture(jukeCanvas); jukeTex.colorSpace = THREE.SRGBColorSpace; jukeTex.anisotropy = 8;
  prop(new THREE.PlaneGeometry(0.76, 0.9), propMat({ emi: [1.7, 1.7, 1.7], map: jukeTex }), 4.455, 1.11, -0.8, 0, -Math.PI / 2, 0);
  // ---- the tree that has taken over the corner
  const tree = buildTree(5);
  const wood = new THREE.Mesh(tree.wood, propMat({ tint: [1.75, 1.6, 1.45], layer: 8, scale: 0.85, rough: 1, bump: 1.4, moss: 0.75 })); wood.frustumCulled = false; props.add(wood);
  plant(tree.leaves, [0.05, 0.12, 0.03], 0.45, 0, 0, 0);
  // objects in the empty bookshelf cells
  world.shelfProps.forEach((s, i) => {
    if (s.kind === 'vase') { prop(cyl(0.045, 0.07, 0.24, 24), i % 2 ? M.blue : M.white, s.x, s.y + 0.12, s.z); prop(sph, M.terra, s.x + 0.2, s.y + 0.06, s.z + 0.02, 0, 0, 0, 0.06, 0.06, 0.06); }
    else if (s.kind === 'plant') { prop(cyl(0.07, 0.055, 0.11, 20), M.white, s.x, s.y + 0.055, s.z); plant(Plants.trailing(60 + i, { vines: 5, len: 0.42, leaf: 0.05, spread: 0.06, out: [0, 1] }), [0.09, 0.21, 0.04], 0.35, s.x, s.y + 0.11, s.z); }
    else { prop(sph, [M.pink, M.orange, M.white][i % 3], s.x, s.y + 0.05, s.z, 0, 0, 0, 0.05, 0.05, 0.05); prop(cyl(0.02, 0.02, 0.12, 12), M.paper, s.x + 0.12, s.y + 0.06, s.z); }
  });
  buildAlley({ THREE, prop, propMat });
  window.__dome = buildDome({ THREE, props, propMat, glass, glassMat, at: DOME });   // the geodesic glass dome over the roof opening
}

// ------------------------------------------------------------------ jukebox screen, and her real covers on the walls
const jukeCanvas = document.createElement('canvas'); jukeCanvas.width = 760; jukeCanvas.height = 900;
const jukeBase = document.createElement('canvas'); jukeBase.width = 760; jukeBase.height = 900;         // everything but the moving bar, drawn once per song
let jukeTex = null, decalCanvas = null, jukeDraw = 0, jukeAt = 0, jukeLast = -1;
const loadImg = src => new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const logoImg = loadImg('./tex/slayyyter-logo.png');
const JF = '"DM Sans", system-ui, sans-serif';
const fitText = (g, s, w) => { s = String(s); if (g.measureText(s).width <= w) return s; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s.trimEnd() + '…'; };
// The tall screen: the sleeve, the song, the record it is from, who put it on; idle, her logo and how to start it.
async function drawJukeScreen(track, by) {
  const n = ++jukeDraw, g = jukeBase.getContext('2d'), w = jukeBase.width, h = jukeBase.height;
  const logo = await logoImg, cover = track ? await loadImg(track.coverBig || track.cover) : null; if (n !== jukeDraw) return;
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#3a0812'); bg.addColorStop(1, '#0d0508'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.textBaseline = 'alphabetic';
  if (track) {
    if (logo) g.drawImage(logo, 100, 26, 54, 54);
    g.textAlign = 'left'; g.font = `600 26px ${JF}`; g.fillStyle = '#fff'; g.fillText('SLAYYYTER', 168, 62);
    g.textAlign = 'right'; g.font = `600 22px ${JF}`; g.fillStyle = '#e8a83c'; g.fillText('NOW PLAYING', 660, 61);
    g.fillStyle = '#1a0a0e'; g.fillRect(100, 100, 560, 560); if (cover) g.drawImage(cover, 100, 100, 560, 560);
    g.textAlign = 'left'; g.font = `600 48px ${JF}`; g.fillStyle = '#fff'; g.fillText(fitText(g, track.title, 560), 100, 728);
    g.font = `500 28px ${JF}`; g.fillStyle = '#ff9ab0'; g.fillText(fitText(g, (track.albumTitle || '') + (track.year ? '  ·  ' + track.year : ''), 560), 100, 772);
    if (by) { g.textAlign = 'center'; g.font = `500 21px ${JF}`; g.fillStyle = 'rgba(255,255,255,.62)'; g.fillText('Picked by ' + by, 380, 852); }
  } else {
    if (logo) g.drawImage(logo, 210, 130, 340, 340);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `600 70px ${JF}`; g.fillText('SLAYYYTER', 380, 580); g.font = `500 36px ${JF}`; g.fillStyle = '#ff9ab0'; g.fillText('JUKEBOX', 380, 632);
    g.font = `500 26px ${JF}`; g.fillStyle = '#e8a83c'; g.fillText('Press E to pick a song', 380, 716);
    g.font = `500 21px ${JF}`; g.fillStyle = 'rgba(255,255,255,.62)'; g.fillText('The whole room hears it', 380, 756);
  }
  jukeLast = -1; jukeTick(true);
}
// The bar and the clock on top, a couple of times a second while a song is on.
function jukeTick(force) {
  const st = Jukebox.now(), sec = st ? Math.floor(st.e * 2) : -2; if (!force && sec === jukeLast) return; jukeLast = sec;
  const g = jukeCanvas.getContext('2d'); g.drawImage(jukeBase, 0, 0);
  if (st && jukeDraw) {
    const f = Math.min(1, st.e / st.len), mm = v => '0:' + String(Math.floor(v)).padStart(2, '0');
    g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(100, 800, 560, 6); g.fillStyle = '#e8a83c'; g.fillRect(100, 800, 560 * f, 6);
    g.font = `500 20px ${JF}`; g.fillStyle = 'rgba(255,255,255,.8)'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText(mm(st.e), 100, 852); g.textAlign = 'right'; g.fillText(mm(st.len), 660, 852);
  }
  if (jukeTex) jukeTex.needsUpdate = true;
}
function wrap(g, text, x, y, maxW, lh) { let line = ''; for (const word of String(text).split(' ')) { const t = line ? line + ' ' + word : word; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y, maxW); y += lh; line = word; } else line = t; } g.fillText(line, x, y, maxW); }
// Replace the invented record sleeves and three posters with her real covers, once Deezer answers.
async function paintCovers(albums) {
  if (!decalCanvas || !albums.length) return;
  const g = decalCanvas.getContext('2d'), F = '"DM Sans", system-ui, sans-serif', lp = albums.filter(a => a.type === 'album'), rest = albums.filter(a => a.type !== 'album'), order = lp.concat(rest);
  await Promise.all([0, 1, 2, 7, 3, 4, 5, 6].map(async (slot, i) => { const a = order[i % order.length], img = await loadImg(a.coverBig); if (!img) return; const [x, y, w, h] = DECALS['sleeve' + slot].rect; g.drawImage(img, x, y, w, h); }));
  await Promise.all([1, 2, 3].map(async (n, i) => {
    const a = lp[i % lp.length], img = await loadImg(a.coverBig); if (!img) return; const [x, y, w, h] = DECALS['poster' + n].rect;
    g.fillStyle = '#0d0d10'; g.fillRect(x, y, w, h); g.drawImage(img, x + 24, y + 24, w - 48, w - 48);
    g.fillStyle = '#f3efe8'; g.textAlign = 'left'; g.font = `600 34px ${F}`; g.fillText(a.title.toUpperCase(), x + 24, y + w + 30, w - 48);
    g.font = `500 22px ${F}`; g.fillStyle = '#e8a83c'; g.fillText('SLAYYYTER · ' + a.year, x + 24, y + w + 68, w - 48);
  }));
  if (U.decalTex.value) U.decalTex.value.needsUpdate = true;
}

// ------------------------------------------------------------------ cached sun shadow map
// The sun's shadow map and the reflection probes hold the room as built, without what play.js adds on top (notes,
// paste-ups, the laptop, cabinets, other visitors): roomKids is the scene's own list from before those arrive.
let roomKids = null;
function roomOnly(draw) { const hid = roomKids ? scene.children.filter(c => c.visible && !roomKids.has(c)) : []; hid.forEach(c => { c.visible = false; }); draw(); hid.forEach(c => { c.visible = true; }); }
const maxTex = renderer.capabilities.maxTextureSize, SHADOW_SIZE = Math.min(QUAL.shadow, maxTex >= 4096 ? 4096 : 2048);
const shadowRT = new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { depthTexture: new THREE.DepthTexture(SHADOW_SIZE, SHADOW_SIZE) });
const sunCam = new THREE.OrthographicCamera(-SHADOW_HALF, SHADOW_HALF, SHADOW_HALF, -SHADOW_HALF, SHADOW_NEAR, SHADOW_FAR);
const depthOnly = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
function renderShadow() {
  const c = new THREE.Vector3(1.5, 2, 3);
  sunCam.position.copy(c).addScaledVector(sunDir, 30); sunCam.lookAt(c); sunCam.updateMatrixWorld(); sunCam.updateProjectionMatrix();
  U.sunMatrix.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse);
  U.shadowTexel.value = 1 / SHADOW_SIZE;
  skyMesh.visible = false; glass.visible = false; scene.overrideMaterial = depthOnly; U.shadowMap.value = null;
  roomOnly(() => { renderer.setRenderTarget(shadowRT); renderer.clear(); renderer.render(scene, sunCam); renderer.setRenderTarget(null); });
  scene.overrideMaterial = null; skyMesh.visible = true; glass.visible = true;
  U.shadowMap.value = shadowRT.depthTexture;
}

// ------------------------------------------------------------------ reflection probes, captured once at load
const cubeRTs = ZONES.map(() => new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
function captureProbes() {      // taken at load, and once more when the alley's own materials have arrived
  const rf = U.reflOn.value, ao = U.aoOn.value;
  U.reflOn.value = 0; U.aoOn.value = 0; U.mirrorOn.value = 0; mirrorMat.uniforms.uHas.value = 0; U.envA.value = null; U.envB.value = null; glass.visible = false;
  roomOnly(() => ZONES.forEach((z, i) => { const cc = new THREE.CubeCamera(0.05, 500, cubeRTs[i]); cc.position.set(...z.probe); cc.update(renderer, scene); }));
  U.envA.value = cubeRTs[0].texture; U.envB.value = cubeRTs[1].texture; U.reflOn.value = rf; U.aoOn.value = ao; glass.visible = true;
}

// ------------------------------------------------------------------ screen passes
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsScene = new THREE.Scene(), fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
fsQuad.frustumCulled = false; fsScene.add(fsQuad);
const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (mat, target) => { fsQuad.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); };
const fsMat = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: FS_VERT, fragmentShader, depthTest: false, depthWrite: false, ...extra });
const IGN = `uniform float frame; float ign(vec2 p){ p += 5.588238 * frame; return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;

// contact shadows: a 12-tap spiral over the depth buffer, at half resolution
const aoMat = fsMat({ tDepth: { value: null }, projInv: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, aspect: { value: 1 }, frame: U.frame }, IGN + /* glsl */`
  uniform sampler2D tDepth; uniform mat4 projInv; uniform vec2 px; uniform float aspect; varying vec2 vUv;
  // always read depth at an exact pixel centre: in-between reads band on slanted walls
  vec3 vp(vec2 uv){ vec2 ds = vec2(textureSize(tDepth, 0)); uv = (floor(uv * ds) + .5) / ds; vec4 p = projInv * vec4(uv * 2. - 1., texture(tDepth, uv).r * 2. - 1., 1.); return p.xyz / p.w; }
  void main(){
    vec3 p = vp(vUv);
    if (-p.z > 26.){ gl_FragColor = vec4(1.); return; }
    vec3 dxa = vp(vUv + vec2(px.x, 0.)) - p, dxb = p - vp(vUv - vec2(px.x, 0.)), dya = vp(vUv + vec2(0., px.y)) - p, dyb = p - vp(vUv - vec2(0., px.y));
    vec3 n = normalize(cross(abs(dxa.z) < abs(dxb.z) ? dxa : dxb, abs(dya.z) < abs(dyb.z) ? dya : dyb));
    float rad = clamp(.19 / -p.z, 3. * px.y, .15), ang = ign(gl_FragCoord.xy) * 6.2832, sum = 0.;
    vec2 dir = vec2(cos(ang), sin(ang));
    for (int i = 0; i < ${QUAL.ao}; i++){
      float s = (float(i) + .51) / ${QUAL.ao}.;
      vec3 dp = vp(vUv + dir * (rad * s * s + 1.5 * px.y) * vec2(1. / aspect, 1.)) - p;
      float l = length(dp) + 1e-5;
      sum += max(0., (dot(n, dp) - .0024) / l - .105) * max(0., 1. - 5.8 * l * l);
      dir = mat2(-.73737, .67549, -.67549, -.73737) * dir;
    }
    gl_FragColor = vec4(vec3(1. - min(.74, sum * .159 * 1.6 * ${(12 / QUAL.ao).toFixed(1)})), 1.);
  }`);

// light shafts: march from the eye to the surface, adding sunlight scattered by dusty air
const shaftMat = fsMat({ tDepth: { value: null }, shadowMap: U.shadowMap, sunMatrix: U.sunMatrix, sunDir: U.sunDir, sunE: U.sunE, zoneLo: U.zoneLo, zoneHi: U.zoneHi, invViewProj: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() }, frame: U.frame, time: { value: 0 } }, IGN + /* glsl */`
  uniform float time;
  float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  uniform sampler2D tDepth, shadowMap; uniform mat4 invViewProj, sunMatrix; uniform vec3 camPos, sunDir, sunE, zoneLo[2], zoneHi[2]; varying vec2 vUv;
  bool indoors(vec3 p){ for (int i = 0; i < 2; i++) if (all(greaterThan(p, zoneLo[i] - vec3(.3, .1, .05))) && all(lessThan(p, zoneHi[i] + vec3(.3, .1, .05)))) return true; return false; }
  void main(){
    vec4 w = invViewProj * vec4(vUv * 2. - 1., texture(tDepth, vUv).r * 2. - 1., 1.);
    vec3 ray = w.xyz / w.w - camPos; float dist = min(length(ray), 24.); vec3 dir = normalize(ray);
    const int N = ${QUAL.shaft}; float stepLen = dist / float(N), t = stepLen * ign(gl_FragCoord.xy), lit = 0., air = 0.;
    for (int i = 0; i < N; i++){
      vec3 p = camPos + dir * t; float near = smoothstep(.1, 2.0, t); t += stepLen;
      if (!indoors(p)) continue;
      air += stepLen;
      vec3 c = (sunMatrix * vec4(p, 1.)).xyz * .5 + .5;
      float dust = ${QUAL.dust ? '.5 + 1.0 * n3(p * 5. + vec3(time * .04, -time * .025, time * .02))' : '1.'};      // drifting dust: the beams are not uniform
      lit += stepLen * near * step(c.z - .0003, texture(shadowMap, c.xy).r) * (.75 + .5 * smoothstep(0., 3.6, p.y)) * dust;
    }
    float ct = max(dot(dir, sunDir), 0.), phase = .255 + .68 * pow(ct, 1.6) + .76 * pow(ct, 7.);
    gl_FragColor = vec4(sunE * phase * lit * .021 + vec3(.0003, .00033, .0004) * air, 1.);   // 12-18: .0085 -> .021, the dome made the room brighter and the beams had faded against it
  }`);

// temporal anti-aliasing: blend each frame into a reprojected history, clamped to nearby colours
const taaMat = fsMat({ tCur: { value: null }, tShaft: { value: null }, tHist: { value: null }, tDepth: { value: null }, invViewProj: { value: new THREE.Matrix4() }, prevViewProj: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, keep: { value: 0 }, shafts: { value: 1 }, jit: { value: new THREE.Vector2() } }, /* glsl */`
  uniform sampler2D tCur, tShaft, tHist, tDepth; uniform mat4 invViewProj, prevViewProj; uniform vec2 px, jit; uniform float keep, shafts; varying vec2 vUv;
  void main(){
    // the beams are drawn at half size with noisy steps: average four neighbours so no dot pattern survives
    vec3 sh = (texture(tShaft, vUv + px * vec2(1.5, .5)).rgb + texture(tShaft, vUv + px * vec2(-.5, 1.5)).rgb + texture(tShaft, vUv + px * vec2(-1.5, -.5)).rgb + texture(tShaft, vUv + px * vec2(.5, -1.5)).rgb) * .25 * shafts;
    // this frame was drawn nudged by a fraction of a pixel (that is what gathers the extra detail): read it back from where it really is, or a still view wobbles
    vec2 cu = vUv + jit;
    vec3 c = texture(tCur, cu).rgb, a = texture(tCur, cu + vec2(px.x, 0.)).rgb, b = texture(tCur, cu - vec2(px.x, 0.)).rgb, d = texture(tCur, cu + vec2(0., px.y)).rgb, e = texture(tCur, cu - vec2(0., px.y)).rgb;
    vec3 lo = min(c, min(min(a, b), min(d, e))), hi = max(c, max(max(a, b), max(d, e)));
    vec3 slack = .008 + .135 * c + .14 * (hi - lo);
    vec4 w = invViewProj * vec4(vUv * 2. - 1., texture(tDepth, vUv).r * 2. - 1., 1.);
    vec4 q = prevViewProj * vec4(w.xyz / w.w, 1.);
    vec2 huv = q.xy / q.w * .5 + .5;
    float ok = keep * step(0., huv.x) * step(huv.x, 1.) * step(0., huv.y) * step(huv.y, 1.) * step(0., q.w);
    vec3 cur = c + sh, hist = clamp(texture(tHist, huv).rgb, lo - slack + sh, hi + slack + sh);
    float speed = length((huv - vUv) / px);
    gl_FragColor = vec4(mix(cur, hist, ok * .92 * exp(-.009 * speed)), 1.);
  }`);

const downMat = fsMat({ t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, /* glsl */`uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv;
  vec3 pick(vec2 o){ vec3 c = texture(t, vUv + px * o).rgb; if (first > .5){ float m = max(c.r, max(c.g, c.b)); c *= smoothstep(.16, 1.15, m) * min(1., 8. / max(m, 1e-3)); } return c; }
  void main(){ gl_FragColor = vec4((pick(vec2(-1., -1.)) + pick(vec2(1., -1.)) + pick(vec2(-1., 1.)) + pick(vec2(1., 1.))) * .25, 1.); }`);
const upMat = fsMat({ t: { value: null }, px: { value: new THREE.Vector2() } }, /* glsl */`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
  void main(){
    vec3 s = texture(t, vUv).rgb * 4.;
    s += (texture(t, vUv + px * vec2(1., 0.)).rgb + texture(t, vUv - px * vec2(1., 0.)).rgb + texture(t, vUv + px * vec2(0., 1.)).rgb + texture(t, vUv - px * vec2(0., 1.)).rgb) * 2.;
    s += texture(t, vUv + px).rgb + texture(t, vUv - px).rgb + texture(t, vUv + px * vec2(1., -1.)).rgb + texture(t, vUv + px * vec2(-1., 1.)).rgb;
    gl_FragColor = vec4(s / 16., 1.);
  }`, { transparent: true, blending: THREE.AdditiveBlending });

// auto exposure: the eye slowly adapts to how bright the view is (kept in a 1x1 texture, no read-back)
const meterMat = fsMat({ t: { value: null }, tPrev: { value: null }, dt: { value: 0.016 }, reset: { value: 1 } }, /* glsl */`uniform sampler2D t, tPrev; uniform float dt, reset;
  void main(){
    float s = 0.;
    for (int j = 0; j < 10; j++) for (int i = 0; i < 10; i++){ vec3 c = texture(t, (vec2(i, j) + .5) / 10.).rgb; s += log(max(dot(c, vec3(.2126, .7152, .0722)), 1e-4)); }
    float goal = clamp(pow(.095 / exp(s / 100.), .72), .385, 7.8), prev = texture(tPrev, vec2(.5)).r;
    gl_FragColor = vec4(vec3(reset > .5 ? goal : mix(prev, goal, 1. - exp(-(goal < prev ? 5.18 : 2.32) * dt))), 1.);
  }`);

const finalMat = fsMat({ tColor: { value: null }, tBloom: { value: null }, tExp: { value: null }, px: { value: new THREE.Vector2() }, time: { value: 0 }, userExp: { value: 1 }, aspect: { value: 1 }, lens: { value: 1 } }, /* glsl */`
  uniform sampler2D tColor, tBloom, tExp; uniform vec2 px; uniform float time, userExp, aspect, lens; varying vec2 vUv;
  float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  void main(){
    // body-cam lens: barrel distortion, slight colour fringing towards the corners
    vec2 q = (vUv - .5) * 2.; float r2 = dot(q, q) * .5;
    vec2 uv = .5 + q * .5 * (1. + .103 * lens * (r2 + .31 * r2 * r2 - 1.31));
    vec2 fr = q * r2 * r2 * .0016 * lens * step(.22, r2);
    vec3 col = vec3(texture(tColor, uv + fr).r, texture(tColor, uv).g, texture(tColor, uv - fr).b);
    // sharpen a little (temporal smoothing softens the image)
    vec3 around = (texture(tColor, uv + vec2(px.x, 0.)).rgb + texture(tColor, uv - vec2(px.x, 0.)).rgb + texture(tColor, uv + vec2(0., px.y)).rgb + texture(tColor, uv - vec2(0., px.y)).rgb) * .25;
    col += clamp((col - around) * .95, -.20 * col, .29 * col);
    col += texture(tBloom, uv).rgb * .05;
    col *= texture(tExp, vec2(.5)).r * userExp;
    // grade: cooler shadows, a touch more saturation
    float l = dot(col, vec3(.2126, .7152, .0722));
    col = mix(col * vec3(.90, 1.0, 1.12), col, smoothstep(0., .22, l));
    col = mix(vec3(l), col, 1.06);
    col *= 1. - lens * (.30 * r2 + .34 * r2 * r2);
    vec3 x = max(col - .0022, 0.), over = max(x - 1., 0.);
    col = clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14 + .08 * over * over), 0., 1.);
    col = pow(col, vec3(1. / 2.2));
    col += (hash(gl_FragCoord.xy + 71. * fract(time * 7.3)) - .5) * .019 * (1.3 - dot(col, vec3(.33)));
    gl_FragColor = vec4(col, 1.);
  }`);

const whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); whiteTex.needsUpdate = true;
let mirrorRT = null; const mirrorCam = new THREE.PerspectiveCamera(); mirrorCam.rotation.order = 'YXZ';
let depthRT, aoRT, shaftRT, mainRT, histRT = [], bloomRTs = [], expRT = [new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }), new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })];
let histIdx = 0, expIdx = 0, keepHistory = 0, frameNo = 0;
const BLOOM_LEVELS = 5;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5), fw = innerWidth * dpr, fh = innerHeight * dpr, k = Math.min(1, Math.sqrt(QUAL.maxPx / (fw * fh))) * renderScale;
  const w = Math.max(2, Math.floor(fw * k)), h = Math.max(2, Math.floor(fh * k));
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  [depthRT, aoRT, shaftRT, mainRT, mirrorRT, ...histRT, ...bloomRTs].forEach(r => r?.dispose());
  const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), hdr = { type: THREE.HalfFloatType, depthBuffer: false };
  depthRT = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h) });
  aoRT = new THREE.WebGLRenderTarget(hw, hh, { depthBuffer: false });
  shaftRT = new THREE.WebGLRenderTarget(hw, hh, hdr);
  mainRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
  mirrorRT = QUAL.mirror ? new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
  if (wallRT) wallRT.dispose(); wallRT = QUAL.mirror ? new THREE.WebGLRenderTarget(Math.round(w * 0.6), Math.round(h * 0.6), { type: THREE.HalfFloatType }) : null;
  histRT = [new THREE.WebGLRenderTarget(w, h, hdr), new THREE.WebGLRenderTarget(w, h, hdr)];
  bloomRTs = Array.from({ length: BLOOM_LEVELS }, (_, i) => new THREE.WebGLRenderTarget(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)), hdr));
  U.res.value.set(w, h); finalMat.uniforms.aspect.value = w / h; keepHistory = 0;
}
addEventListener('resize', resize);

// ------------------------------------------------------------------ walking
const player = { pos: new THREE.Vector3(...SPAWN.pos), vel: new THREE.Vector3(), yaw: SPAWN.yaw, pitch: -0.04, bob: 0, bobAmt: 0 };
const keys = new Set(), R = 0.28, EYE = 1.62;
let eyeY = EYE;   // lower while sitting (play.js)
const stick = { id: -1, x0: 0, y0: 0, dx: 0, dy: 0 }, look = { id: -1, x: 0, y: 0 };
let active = false, taaOn = 1, userExposure = 1, nearJuke = false, splat = null;

const solids = world.boxes.filter(b => !(b.max[1] < 0.25 || b.min[1] > 1.7 || b.faces)).concat(COLLIDERS);
function collide(p) {
  for (let it = 0; it < 3; it++) for (const b of solids) {
    const cx = Math.min(Math.max(p.x, b.min[0]), b.max[0]), cz = Math.min(Math.max(p.z, b.min[2]), b.max[2]);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= R * R) continue;
    if (d2 > 1e-10) { const d = Math.sqrt(d2); p.x = cx + dx / d * R; p.z = cz + dz / d * R; }
    else {
      const l = p.x - b.min[0], r = b.max[0] - p.x, n = p.z - b.min[2], f = b.max[2] - p.z, m = Math.min(l, r, n, f);
      if (m === l) p.x = b.min[0] - R; else if (m === r) p.x = b.max[0] + R; else if (m === n) p.z = b.min[2] - R; else p.z = b.max[2] + R;
    }
  }
  if (p.z > 3.62) {                              // out in the alley: stay between the buildings
    p.z = Math.min(p.z, 7.2); p.x = Math.max(-15.6, Math.min(17.5, p.x));
    if (p.x < -5.05 || p.x > 5.05) p.z = Math.max(p.z, 4.2);
  }
}
function step(dt) {
  let fx = 0, fz = 0;
  if (Jukebox.isOpen() || Play.isOpen() || !document.hasFocus()) keys.clear();      // no focus = no key-ups would reach us either
  const seat = Play.sitAt();
  if (keys.has('KeyW') || keys.has('ArrowUp')) fz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) fz -= 1;
  if (keys.has('KeyD')) fx += 1; if (keys.has('KeyA')) fx -= 1;
  if (stick.id >= 0) { fx += stick.dx; fz -= stick.dy; }
  if (keys.has('ArrowLeft')) player.yaw += 1.8 * dt; if (keys.has('ArrowRight')) player.yaw -= 1.8 * dt;
  const len = Math.hypot(fx, fz); if (len > 1) { fx /= len; fz /= len; }
  const speed = keys.has('ShiftLeft') ? 3.8 : 1.9, s = Math.sin(player.yaw), c = Math.cos(player.yaw);
  const tx = (-s * fz + c * fx) * speed, tz = (-c * fz - s * fx) * speed, k = 1 - Math.exp(-10 * dt);
  player.vel.x += (tx - player.vel.x) * k; player.vel.z += (tz - player.vel.z) * k;
  if (seat) { const e = 1 - Math.exp(-7 * dt); player.vel.set(0, 0, 0); player.pos.x += (seat.x - player.pos.x) * e; player.pos.z += (seat.z - player.pos.z) * e; }   // settle onto the seat; you can still look around
  else { player.pos.x += player.vel.x * dt; player.pos.z += player.vel.z * dt; collide(player.pos); }
  eyeY += ((seat ? seat.eye : EYE) - eyeY) * (1 - Math.exp(-6 * dt));
  const v = Math.hypot(player.vel.x, player.vel.z);
  player.bob += v * dt * 3.6; player.bobAmt += (Math.min(v / 1.9, 1.6) - player.bobAmt) * (1 - Math.exp(-6 * dt));
  camera.position.set(player.pos.x, eyeY + Math.sin(player.bob * 2) * 0.022 * player.bobAmt, player.pos.z);
  camera.rotation.set(player.pitch + Math.sin(player.bob * 2 + 1) * 0.003 * player.bobAmt, player.yaw, Math.sin(player.bob) * 0.005 * player.bobAmt);
}
addEventListener('keydown', e => {
  if (Jukebox.isOpen()) { if (e.code === 'Escape' || e.code === 'KeyE') Jukebox.close(); return; }
  if (e.code === 'KeyE' && nearJuke && active) { Jukebox.open(); return; }
  if (Play.key(e, active)) return;
  keys.add(e.code);
  if (e.code === 'KeyG') U.giOn.value = 1 - U.giOn.value;
  if (e.code === 'KeyR') U.reflOn.value = 1 - U.reflOn.value;
  if (e.code === 'KeyO') U.aoOn.value = 1 - U.aoOn.value;
  if (e.code === 'KeyK') U.wear.value = 1 - U.wear.value;
  if (e.code === 'KeyV') taaMat.uniforms.shafts.value = 1 - taaMat.uniforms.shafts.value;
  if (e.code === 'KeyL') finalMat.uniforms.lens.value = 1 - finalMat.uniforms.lens.value;
  if (e.code === 'KeyT') taaOn = 1 - taaOn;
  if (e.code === 'BracketRight') userExposure *= 1.15; if (e.code === 'BracketLeft') userExposure /= 1.15;
  hud();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
canvas.addEventListener('click', () => { if (active && !Play.isOpen() && matchMedia('(pointer:fine)').matches) canvas.requestPointerLock?.(); });
// Taking or losing the mouse: some laptops report one or two wild jumps right after, and a key held across the change never
// gets its key-up. So: forget held keys, ignore the mouse for a moment, and never accept a jump no hand could make.
let lockAt = 0;
document.addEventListener('pointerlockchange', () => { lockAt = performance.now(); keys.clear(); player.vel.set(0, 0, 0); });
document.addEventListener('visibilitychange', () => keys.clear());
addEventListener('mousemove', e => {
  if (document.pointerLockElement !== canvas) return;
  if (performance.now() - lockAt < 180 || Math.abs(e.movementX) > 220 || Math.abs(e.movementY) > 220) return;
  player.yaw -= e.movementX * 0.0022; player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - e.movementY * 0.0022));
});
const stickEl = $('stick');       // touch: left half = move stick, right half = look
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || !active) return;
  if (e.clientX < innerWidth / 2 && stick.id < 0) {
    Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 });
    stickEl.style.display = 'block'; stickEl.style.left = e.clientX - 55 + 'px'; stickEl.style.top = e.clientY - 55 + 'px'; stickEl.firstElementChild.style.transform = '';
  } else if (look.id < 0) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY });
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) {
    let dx = (e.clientX - stick.x0) / 50, dy = (e.clientY - stick.y0) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    stick.dx = dx; stick.dy = dy; stickEl.firstElementChild.style.transform = `translate(${dx * 33}px,${dy * 33}px)`;
  } else if (e.pointerId === look.id) {
    player.yaw -= (e.clientX - look.x) * 0.005; player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - (e.clientY - look.y) * 0.005));
    look.x = e.clientX; look.y = e.clientY;
  }
});
const endTouch = e => { if (e.pointerId === stick.id) { stick.id = -1; stick.dx = stick.dy = 0; stickEl.style.display = 'none'; } if (e.pointerId === look.id) look.id = -1; };
canvas.addEventListener('pointerup', endTouch); canvas.addEventListener('pointercancel', endTouch);

function hud() {
  const on = v => v > 0.5 ? 'on' : 'off';
  $('hud').innerHTML = active && EMBED ? '<b>Click</b> the room, then <b>mouse</b> to look · <b>WASD</b> move · <b>Shift</b> run · <b>E</b> jukebox, notes, darts · <b>F</b> sit · <b>Esc</b> frees the mouse<br>Figure in the alley: “Dan Barash — synthetic Gaussian splat” by Dan Barash, CC BY 4.0' : active ? `<b>WASD</b> move · <b>Mouse</b> look · <b>Shift</b> run · <b>E</b> jukebox<br><b>K</b> wear ${on(U.wear.value)} · <b>G</b> baked light ${on(U.giOn.value)} · <b>O</b> contact shadows ${on(U.aoOn.value)} · <b>R</b> reflections ${on(U.reflOn.value)} · <b>V</b> light shafts ${on(taaMat.uniforms.shafts.value)} · <b>T</b> smoothing ${on(taaOn)} · <b>L</b> lens ${on(finalMat.uniforms.lens.value)} · <b>[ ]</b> exposure` : '';
}

// ------------------------------------------------------------------ shaders compile in the background
// The first time a browser meets these shaders it has to compile them, and that takes seconds (later visits read them
// from its cache). three.js would compile each one the moment something is first drawn with it and the page would
// freeze until it was done. Instead every program is started ahead of time (KHR_parallel_shader_compile: the browser
// works on them on other threads) and a material is simply not drawn until its program has finished. Rule: nothing is
// ever drawn with an unfinished program, or the page waits for it after all.
const PAR = renderer.extensions.has('KHR_parallel_shader_compile') && !Q.has('nopar');      // ?nopar tries the path for browsers without it
const matState = new WeakMap(), linked = new WeakSet(), shaders = { total: 0, done: 0, waiting: new Set(), budget: 0, late: -1 };
// One catch (Chrome 159 on Direct3D, measured): a program that finishes on its own in the background is NOT kept in the
// browser's shader cache, so it would be compiled again on every visit; one whose result the page is already blocked
// waiting for when it finishes IS kept. So the page remembers how long each program took on this machine, and on a
// later visit waits in the background for 85% of that and then blocks for the last bit (a few short hitches behind the
// loading bar, once). From then on they come out of the cache in milliseconds and nothing here blocks at all.
const TIMES = 'sdweb:slay3d-shaders', took = {}, texts = new Map();
let learnt = {}; try { learnt = JSON.parse(localStorage.getItem(TIMES)) || {}; } catch (e) { /* no storage: always in the background */ }
const fnv = t => { let h = texts.get(t); if (h === undefined) { h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); texts.set(t, h >>>= 0); } return h; };
const shaderKey = m => fnv(m.fragmentShader || m.type).toString(36) + '.' + fnv(m.vertexShader || '').toString(36) + '.' + Object.keys(m.defines || {}).join('') + '.' + m.side + (m.transparent ? 't' : '');
function shaderDone(mat) { const k = shaderKey(mat), d = Math.round(performance.now() - (shaderT0.get(mat) || performance.now())); took[k] = Math.max(took[k] || 0, d); }
function saveTimes() {      // a time far under the remembered one means it came from the cache: keep the real one
  const out = {}; for (const k in took) out[k] = learnt[k] > 2 * took[k] ? learnt[k] : took[k];
  try { localStorage.setItem(TIMES, JSON.stringify(out)); } catch (e) { /* ignore */ }
}
function progsDone(mat) {
  const pp = renderer.properties.get(mat).programs; if (!pp || !pp.size) return false;
  let wait = false;
  for (const p of pp.values()) {
    if (PAR) { if (!p.isReady()) wait = true; }
    else if (!linked.has(p)) { if (shaders.budget-- <= 0) return false; p.getUniforms(); linked.add(p); }   // no parallel compile: finish one program per tick, so the page still breathes between them
  }
  if (!wait) return true;
  const t = learnt[shaderKey(mat)];
  if (!(t >= 150) || shaders.budget <= 0 || performance.now() - shaderT0.get(mat) < 0.85 * t) return false;
  shaders.budget--; for (const p of pp.values()) p.getUniforms();      // blocks until this one is finished (see above)
  return true;
}
// Call before drawing. Starts whatever is new compiling, hides what is not ready, shows what has become ready; returns how many are still to come.
function watchShaders() {
  const W = shaders.waiting; W.clear(); shaders.budget = 1; let added = false;
  scene.traverse(o => {
    const m = o.material; if (!m || m.isMaterial !== true || matState.get(m) === 1 || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
    if (matState.get(m) === undefined) { matState.set(m, 0); m.visible = false; shaders.total++; added = true; if (!shaderT0.has(m)) shaderT0.set(m, performance.now()); }
    W.add(m);
  });
  if (added) renderer.compile(scene, camera);
  let left = 0;
  for (const m of W) { if (progsDone(m)) { matState.set(m, 1); m.visible = true; shaders.done++; shaderDone(m); } else left++; }
  for (const m of passMats) { if (matState.get(m) === 1) continue; if (progsDone(m)) { matState.set(m, 1); shaders.done++; shaderDone(m); } else left++; }
  return left;
}
// the screen passes are not on anything in the scene: start them by hand
const passMats = [aoMat, shaftMat, taaMat, downMat, upMat, meterMat, finalMat];
function warmPasses() { for (const m of passMats) { shaderT0.set(m, performance.now()); fsQuad.material = m; renderer.compile(fsScene, fsCam); shaders.total++; } }
// the alley's finished surfaces: compiled once the room is up, swapped in for the plain stand-in as each one is ready
function startLate() { shaders.late = lateWorld.length; for (const l of lateWorld) { shaderT0.set(l.mat, performance.now()); renderer.compile(new THREE.Mesh(l.mesh.geometry, l.mat), camera, scene); } }
function watchLate() {
  if (shaders.late <= 0) return;
  for (const l of lateWorld) if (l.mesh.material !== l.mat && progsDone(l.mat)) { matState.set(l.mat, 1); l.mesh.material = l.mat; shaders.late--; shaderDone(l.mat); }
  if (shaders.late === 0) { captureProbes(); saveTimes(); fullCheck(); }      // the reflections were taken with the stand-in
}
let splatSettled = false, splatAsked = false, loadSplat = () => {};
function fullCheck() { if (shaders.late === 0 && splatSettled) window.__full = true; }      // everything that arrives late has arrived (tests wait for this)

// ------------------------------------------------------------------ frame
const clock = new THREE.Clock(), prevVP = new THREE.Matrix4(), cleanVP = new THREE.Matrix4(), tmp = new THREE.Matrix4();
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
let fpsN = 0, fpsT = 0, emaMs = 16;
// ------------------------------------------------------------------ the performance panel, lower left: frames a second, and switches to try on a slow machine.
// Click the fps line to open it (Esc frees the mouse first), or press P. "Auto" is the room adjusting itself; touching Resolution turns Auto off.
let perfEl = null, perfSync = () => {}, perfRead = () => {};
function perfPanel() {
  const st = document.createElement('style');
  st.textContent = `#perf { position: fixed; left: 14px; bottom: 58px; z-index: 5; font: 500 12px/1.35 'DM Sans', system-ui, sans-serif; color: #f1ece3; text-shadow: 0 1px 3px #000; user-select: none; }
    #perf .pf-top { all: unset; cursor: pointer; font: 600 13px 'DM Mono', ui-monospace, monospace; padding: 4px 9px; border-radius: 8px; background: rgba(12,12,16,.55); }
    #perf .pf-box { display: none; margin-bottom: 6px; width: 268px; padding: 10px 12px; border-radius: 12px; background: rgba(12,12,16,.82); backdrop-filter: blur(8px); text-shadow: none; }
    #perf.open .pf-box { display: block; }
    #perf .pf-info { font: 400 11px/1.45 'DM Mono', ui-monospace, monospace; opacity: .75; margin-bottom: 8px; word-break: break-word; }
    #perf .pf-h { font-weight: 600; margin: 8px 0 4px; opacity: .9; }
    #perf .pf-row { display: flex; flex-wrap: wrap; gap: 4px; }
    #perf .pf-row button { all: unset; cursor: pointer; padding: 4px 8px; border-radius: 999px; background: rgba(255,255,255,.1); font-size: 12px; }
    #perf .pf-row button.on { background: #f1ece3; color: #111; }
    #perf label { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 3px 0; cursor: pointer; }
    #perf label.off { opacity: .4; cursor: default; }
    #perf input { accent-color: #e8a83c; width: 15px; height: 15px; margin: 0; }
    #perf .pf-note { font-size: 11px; opacity: .55; margin-top: 8px; }`;
  document.head.appendChild(st);
  const T = [   // label, read, write, available
    ['Floor reflections', () => U.reflOn.value > 0.5, v => { U.reflOn.value = v ? 1 : 0; }, () => !!QUAL.mirror],
    ['Wall mirror', () => wallOn, v => { wallOn = v; }, () => !!QUAL.mirror],
    ['Light shafts', () => taaMat.uniforms.shafts.value > 0.5, v => { taaMat.uniforms.shafts.value = v ? 1 : 0; }, () => true],
    ['Contact shadows', () => U.aoOn.value > 0.5, v => { U.aoOn.value = v ? 1 : 0; }, () => true],
    ['Smoothing', () => !!taaOn, v => { taaOn = v ? 1 : 0; }, () => true],
    ['Lens effects', () => finalMat.uniforms.lens.value > 0.5, v => { finalMat.uniforms.lens.value = v ? 1 : 0; }, () => true],
    ['Vent steam', () => Play.steamOn(), v => Play.setSteam(v), () => true],
    ['Figure in the alley', () => !!splat && splat.mesh.visible, v => { if (splat) splat.mesh.visible = v; else if (v) loadSplat(); }, () => true],
  ], RES = [0.3, 0.4, 0.5, 0.65, 0.8, 0.9, 1];
  perfEl = document.createElement('div'); perfEl.id = 'perf';
  perfEl.innerHTML = `<div class="pf-box"><div class="pf-info"></div>
    <div class="pf-h">Resolution</div><div class="pf-row" data-k="res"><button data-v="auto">Auto</button>${RES.map(r => `<button data-v="${r}">${Math.round(r * 100)}%</button>`).join('')}</div>
    <div class="pf-h">Effects</div>${T.map((t, i) => `<label data-i="${i}"><span>${t[0]}</span><input type="checkbox"></label>`).join('')}
    <div class="pf-h">Quality level (reloads the room)</div><div class="pf-row" data-k="tier"><button data-v="low">Low</button><button data-v="high">High</button></div>
    <div class="pf-note">Low = smaller textures and shadows, no mirrors. P opens and closes this.</div></div><button class="pf-top">– fps</button>`;
  document.body.appendChild(perfEl);
  const top = perfEl.querySelector('.pf-top'), info = perfEl.querySelector('.pf-info');
  perfSync = () => {
    perfEl.querySelectorAll('[data-k=res] button').forEach(b => b.classList.toggle('on', b.dataset.v === 'auto' ? autoPerf : !autoPerf && Math.abs(+b.dataset.v - renderScale) < 0.02));
    perfEl.querySelectorAll('[data-k=tier] button').forEach(b => b.classList.toggle('on', (b.dataset.v === 'low') === MOBILE));
    perfEl.querySelectorAll('label').forEach(l => { const t = T[+l.dataset.i], ok = t[3](), c = l.querySelector('input'); l.classList.toggle('off', !ok); c.disabled = !ok; c.checked = ok && t[1](); });
  };
  perfRead = f => {
    top.textContent = Math.round(f) + ' fps';
    if (!perfEl.classList.contains('open')) return;
    info.textContent = `${f.toFixed(1)} fps · ${(1000 / Math.max(f, 0.1)).toFixed(1)} ms\n${mainRT ? mainRT.width + ' × ' + mainRT.height : ''} drawn (${Math.round(renderScale * 100)}%) on a ${innerWidth} × ${innerHeight} window\n${MOBILE ? 'Low' : 'High'} level${autoPerf ? ', auto' : ', manual'}\n${GPU.replace(/^ANGLE \(|\)$/g, '').replace(/ \(0x[0-9A-Fa-f]+\)/, '').replace(/ Direct3D.*| vs_\d.*/, '') || 'graphics chip not reported'}`;
    info.style.whiteSpace = 'pre-line'; perfSync();
  };
  top.addEventListener('click', () => { perfEl.classList.toggle('open'); perfSync(); });
  perfEl.addEventListener('click', e => {
    const b = e.target.closest('.pf-row button'); if (!b) return;
    if (b.parentElement.dataset.k === 'tier') { const u = new URL(location.href); u.searchParams.set('q', b.dataset.v); location.href = u.href; return; }
    if (b.dataset.v === 'auto') { autoPerf = true; renderScale = SCALE0; emaMs = 16; resize(); } else { autoPerf = false; renderScale = +b.dataset.v; resize(); }
    perfSync();
  });
  perfEl.addEventListener('change', e => { const l = e.target.closest('label'); if (!l) return; T[+l.dataset.i][2](e.target.checked); perfSync(); });
  addEventListener('keydown', e => { if (e.code === 'KeyP' && !e.repeat && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '') && !Jukebox.isOpen() && !Play.isOpen()) { perfEl.classList.toggle('open'); perfSync(); } });
  perfSync();
}
let boothSkip = 0;
function frame() {
  // While the photo form is up the room is only a blur behind it: draw it a few times a second and leave the machine to the camera.
  // Same while an arcade game, the laptop or the jukebox panel covers it: the game gets the machine, the room ticks over behind.
  if ((Play.panelOpen() || Jukebox.isOpen()) && (boothSkip = (boothSkip + 1) % 15)) { clock.getDelta(); requestAnimationFrame(frame); return; }
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05), time = clock.elapsedTime;
  // keep it smooth: if frames run slow, render fewer pixels; if there is headroom, give them back
  // Checked by the clock, not by frame count: a machine at 6 frames a second must not wait 15 seconds for each step down.
  emaMs = emaMs * 0.9 + Math.min(raw, 0.12) * 1000 * 0.1;
  if (frameNo > 8 && time - perfAt > 1.1 && !SHOT && autoPerf && !document.hidden && (window.__full || time > 20)) { perfAt = time;
    if (emaMs > 21) {
      if (renderScale > 0.5) { renderScale = Math.max(0.5, renderScale * (emaMs > 40 ? 0.7 : 0.86)); resize(); }
      else if (emaMs > 24 && lite < 4) { lite++; if (lite === 1) U.reflOn.value = 0; if (lite === 2) wallOn = false; if (lite === 3) taaMat.uniforms.shafts.value = 0; if (lite === 4) U.aoOn.value = 0; emaMs = 18; perfSync(); }
    } else if (emaMs < 12.5 && renderScale < SCALE0) { renderScale = Math.min(SCALE0, renderScale * 1.1); resize(); }
  }
  const w = mainRT.width, h = mainRT.height;
  watchShaders(); watchLate();
  if (active) step(dt);
  { // jukebox: are we close enough to use it, and where is the listener for the 3D sound
    const dx = camera.position.x - 4.2, dz = camera.position.z + 0.8; nearJuke = active && dx * dx + dz * dz < 2.0;
    Jukebox.hint(nearJuke);
    if (splat) splat.update(camera);
    U.uTime.value = time; Play.frame(dt, time, active, nearJuke || Jukebox.isOpen());
    if (performance.now() - jukeAt > 250) { jukeAt = performance.now(); jukeTick(); }
    Jukebox.listener(camera.position.x, camera.position.y, camera.position.z, -Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), -Math.cos(player.yaw) * Math.cos(player.pitch));
  }
  frameNo++; U.frame.value = taaOn ? frameNo % 64 : 0;

  // sub-pixel jitter: every frame samples a slightly different spot, the history averages them
  camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  cleanVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  jitUV.set(0, 0);
  if (taaOn) { const j = frameNo % 16 + 1, jx = (halton(j, 2) - 0.5) * jitterAmt, jy = (halton(j, 3) - 0.5) * jitterAmt; camera.projectionMatrix.elements[8] += jx * 2 / w; camera.projectionMatrix.elements[9] += jy * 2 / h; jitUV.set(-jx / w * jitSign, -jy / h * jitSign); }
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  tmp.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);

  // 1. depth only
  skyMesh.visible = false; glass.visible = false; scene.overrideMaterial = depthOnly;
  renderer.setRenderTarget(depthRT); renderer.render(scene, camera);
  scene.overrideMaterial = null; skyMesh.visible = true; glass.visible = true;
  // 2. contact shadows and light shafts, both at half resolution
  aoMat.uniforms.tDepth.value = depthRT.depthTexture; aoMat.uniforms.projInv.value.copy(camera.projectionMatrixInverse); aoMat.uniforms.px.value.set(1 / aoRT.width, 1 / aoRT.height); aoMat.uniforms.aspect.value = w / h;
  if (U.aoOn.value > 0.5) pass(aoMat, aoRT); U.tAO.value = aoRT.texture;
  shaftMat.uniforms.tDepth.value = depthRT.depthTexture; shaftMat.uniforms.invViewProj.value.copy(tmp); shaftMat.uniforms.camPos.value.copy(camera.position);
  shaftMat.uniforms.time.value = time;
  if (taaMat.uniforms.shafts.value > 0.5) pass(shaftMat, shaftRT);
  // 2a. the wall mirror: the room from behind the glass. The camera is the real one reflected in the mirror plane (and
  //     flipped left-right so its picture is drawn the normal way round); its near plane is slid onto the glass so
  //     the wall behind the mirror does not get in the way.
  mirrorMat.uniforms.uHas.value = 0;
  viewFrustum.setFromProjectionMatrix(cleanVP);
  if (wallRT && wallOn && camera.position.z > MIRROR.z + 0.05 && viewFrustum.intersectsBox(mirrorBox)) {
    wallCam.matrixWorld.multiplyMatrices(REFLECT, camera.matrixWorld).multiply(FLIPX); wallCam.matrixWorldInverse.copy(wallCam.matrixWorld).invert();
    wallCam.projectionMatrix.copy(camera.projectionMatrix);
    wallPlane.set(new THREE.Vector3(0, 0, 1), -MIRROR.z).applyMatrix4(wallCam.matrixWorldInverse); wallClip.set(wallPlane.normal.x, wallPlane.normal.y, wallPlane.normal.z, wallPlane.constant);
    const pe = wallCam.projectionMatrix.elements; wallQ.set((Math.sign(wallClip.x) + pe[8]) / pe[0], (Math.sign(wallClip.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]);
    wallClip.multiplyScalar(2 / wallClip.dot(wallQ)); pe[2] = wallClip.x; pe[6] = wallClip.y; pe[10] = wallClip.z + 1 - 0.003; pe[14] = wallClip.w;
    wallCam.projectionMatrixInverse.copy(wallCam.projectionMatrix).invert();
    if (!selfAvatar) selfAvatar = Play.selfAvatar ? Play.selfAvatar() : null;
    if (selfAvatar) { if (!selfAvatar.parent) scene.add(selfAvatar); const st = Play.sitAt(); selfAvatar.position.set(player.pos.x, st ? -0.42 : 0, player.pos.z); selfAvatar.rotation.y = player.yaw; selfAvatar.visible = true; }
    const ao = U.aoOn.value, rf = U.reflOn.value; U.reflOn.value = 0; U.aoOn.value = 0; glass.visible = false; mirrorMesh.visible = false; U.tMirror.value = whiteTex;
    renderer.setRenderTarget(wallRT); renderer.render(scene, wallCam);
    U.reflOn.value = rf; U.aoOn.value = ao; glass.visible = true; mirrorMesh.visible = true; if (selfAvatar) selfAvatar.visible = false;
    mirrorMat.uniforms.tWall.value = wallRT.texture; mirrorMat.uniforms.uHas.value = 1;
  }
  // 2b. the room again, upside down, for the mirror image in puddles and polished floor
  U.mirrorOn.value = 0;
  if (mirrorRT && U.reflOn.value > 0.5) {
    mirrorCam.position.set(camera.position.x, -camera.position.y, camera.position.z); mirrorCam.rotation.set(-camera.rotation.x, camera.rotation.y, -camera.rotation.z);
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix); mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); mirrorCam.updateMatrixWorld(true);
    const ao = U.aoOn.value; U.clipY.value = 1; U.reflOn.value = 0; U.aoOn.value = 0; glass.visible = false; mirrorMesh.visible = false; U.tMirror.value = whiteTex;
    renderer.setRenderTarget(mirrorRT); renderer.render(scene, mirrorCam);
    mirrorMesh.visible = true; U.clipY.value = 0; U.reflOn.value = 1; U.aoOn.value = ao; glass.visible = true; U.tMirror.value = mirrorRT.texture; U.mirrorOn.value = 1;
  }
  // 3. the scene, in HDR
  renderer.setRenderTarget(mainRT); renderer.render(scene, camera);
  // 4. temporal anti-aliasing
  const out = histRT[histIdx], prev = histRT[1 - histIdx], t = taaMat.uniforms;
  t.tCur.value = mainRT.texture; t.tShaft.value = shaftRT.texture; t.tHist.value = prev.texture; t.tDepth.value = depthRT.depthTexture;
  t.invViewProj.value.copy(tmp); t.prevViewProj.value.copy(prevVP); t.px.value.set(1 / w, 1 / h); t.jit.value.copy(jitUV); t.keep.value = taaOn ? keepHistory : 0;
  pass(taaMat, out); histIdx = 1 - histIdx; keepHistory = 1; prevVP.copy(cleanVP);
  // 5. bloom: shrink 5 times, then add back up
  let src = out;
  bloomRTs.forEach((rt, i) => { downMat.uniforms.t.value = src.texture; downMat.uniforms.px.value.set(0.5 / src.width, 0.5 / src.height); downMat.uniforms.first.value = i === 0 ? 1 : 0; pass(downMat, rt); src = rt; });
  renderer.autoClear = false;
  for (let i = BLOOM_LEVELS - 1; i > 0; i--) { upMat.uniforms.t.value = bloomRTs[i].texture; upMat.uniforms.px.value.set(1 / bloomRTs[i].width, 1 / bloomRTs[i].height); pass(upMat, bloomRTs[i - 1]); }
  renderer.autoClear = true;
  // 6. exposure meter
  meterMat.uniforms.t.value = bloomRTs[2].texture; meterMat.uniforms.t.value = out.texture; meterMat.uniforms.tPrev.value = expRT[1 - expIdx].texture; meterMat.uniforms.dt.value = dt;
  pass(meterMat, expRT[expIdx]); meterMat.uniforms.reset.value = 0;
  // 7. lens, tone map, to the screen
  const u = finalMat.uniforms;
  u.tColor.value = out.texture; u.tBloom.value = bloomRTs[0].texture; u.tExp.value = expRT[expIdx].texture; u.px.value.set(1 / w, 1 / h); u.time.value = time; u.userExp.value = userExposure;
  pass(finalMat, null); expIdx = 1 - expIdx;
  camera.updateProjectionMatrix();

  fpsN++; if (time - fpsT > 0.5) { const f = fpsN / (time - fpsT); $('fps').textContent = active ? Math.round(f) + ' fps' : ''; perfRead(f); fpsN = 0; fpsT = time; }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ load everything on the download list
async function fetchBytes(url, onBytes) {
  const res = await fetch(url); if (!res.ok) throw new Error('Missing ' + url);
  const reader = res.body.getReader(), chunks = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.length; onBytes(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; } return out;
}
const bitmap = (bytes, type) => createImageBitmap(new Blob([bytes], { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
function dataTexture(bmp) {
  const t = new THREE.Texture(bmp); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}
async function load() {
  const status = $('status'), bar = $('bar');
  // shaders first: the room's own start compiling now, the furniture's and props' as soon as those are built, all of it while the files download
  Soft.build({ world, parent: props, U, GLSL_COMMON });      // sofa, leather chair, bench pads (first: theirs is the slowest shader in the room)
  warmPasses(); watchShaders(); const poll = setInterval(watchShaders, 16);
  const F = '"DM Sans", system-ui, sans-serif', fonts = Promise.all([document.fonts.load(`600 40px ${F}`), document.fonts.load(`400 16px ${F}`), document.fonts.load(`500 16px ${F}`)]).catch(() => {});
  const built = fonts.then(buildProps).then(() => { watchShaders(); });      // the alley's signs and graffiti are drawn with the page's font: wait for it
  const manifest = await (await fetch('./baked/manifest.json', { cache: 'no-store' })).json();
  const total = manifest.files.reduce((s, f) => s + f.bytes, 0); let got = 0;
  const prog = n => { got += n; bar.style.width = (90 * got / total).toFixed(1) + '%'; status.textContent = `Loading ${(got / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB`; };
  const TS = QUAL.tex, L = TEXTURES.length, albData = new Uint8Array(TS * TS * 4 * L), nrData = new Uint8Array(TS * TS * 4 * L);
  const cv = document.createElement('canvas'); cv.width = cv.height = TS; const g = cv.getContext('2d', { willReadFrequently: true });
  await Promise.all(manifest.files.map(async f => {
    const bytes = await fetchBytes(`./${f.url}?v=${manifest.version}`, prog);
    if (f.kind === 'lightmap') U.lightmap.value = dataTexture(await bitmap(bytes, 'image/png'));
    else if (f.kind === 'lightdir') U.lightdir.value = dataTexture(await bitmap(bytes, 'image/png'));
    else if (f.kind === 'probes') {
      const src = new Float32Array(bytes.buffer, 0, bytes.byteLength / 4), half = new Uint16Array(src.length);
      for (let i = 0; i < src.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(src[i], 60000));
      const t = new THREE.Data3DTexture(half, f.dim[0] * 6, f.dim[1], f.dim[2]);
      t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
      U.probeTex.value = t; U.pMin.value.set(...f.min); U.pMax.value.set(...f.max); U.pDim.value.set(...f.dim);
    } else {
      const bmp = await bitmap(bytes, 'image/webp');
      g.clearRect(0, 0, TS, TS); g.drawImage(bmp, 0, 0, TS, TS);              // synchronous from here, so layers never mix
      (f.kind === 'albedo' ? albData : nrData).set(g.getImageData(0, 0, TS, TS).data, f.layer * TS * TS * 4); bmp.close();
    }
  }));
  status.textContent = 'Preparing textures, shadows and reflections';
  await new Promise(r => setTimeout(r, 30));
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const arr = (data, srgb) => { const t = new THREE.DataArrayTexture(data, TS, TS, L); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  U.albArr.value = arr(albData, true); U.nrArr.value = arr(nrData, false);
  decalCanvas = await drawDecals(); await drawJukeScreen(null);
  const dc = new THREE.CanvasTexture(decalCanvas); dc.flipY = false; dc.colorSpace = THREE.SRGBColorSpace; dc.anisotropy = aniso; dc.needsUpdate = true; U.decalTex.value = dc;
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; U.tAO.value = white;
  await built; resize(); roomKids = new Set(scene.children);
  if (SHOT) {
    if (Q.get('pos')) player.pos.set(...Q.get('pos').split(',').map(Number));
    if (Q.get('yaw')) player.yaw = +Q.get('yaw'); if (Q.get('pitch')) player.pitch = +Q.get('pitch');
    if (Q.get('gi')) U.giOn.value = +Q.get('gi');
    if (Q.get('wear')) U.wear.value = +Q.get('wear'); if (Q.get('ao')) U.aoOn.value = +Q.get('ao'); if (Q.get('taa')) taaOn = +Q.get('taa'); if (Q.get('lens')) finalMat.uniforms.lens.value = +Q.get('lens'); if (Q.get('fov')) { camera.fov = +Q.get('fov'); }
  }
  window.__jb = Jukebox; if (!SHOT) perfPanel();
  Play.init({ THREE, scene, transparent: glass, camera, canvas, player, keys, propMat, boxes: world.boxes, colliders: COLLIDERS, busy: () => Jukebox.isOpen(), lowPower: LAPTOP_GPU, juke: { on: p => Jukebox.remote(p), get: () => Jukebox.shareState() } });
  window.__play = Play; window.__player = player;
  // wait until everything in the room has its shader (the loading bar's last tenth), then take the shadow map and the reflections and start drawing
  clearInterval(poll);
  await new Promise(go => { const tick = () => {
    const left = watchShaders(); if (!left) return go();
    bar.style.width = (90 + 10 * shaders.done / shaders.total).toFixed(1) + '%'; status.textContent = `Preparing the room · ${shaders.done} of ${shaders.total}`; setTimeout(tick, 30); }; tick(); });
  renderShadow(); captureProbes();
  bar.style.width = '100%'; status.textContent = '';
  step(0); requestAnimationFrame(frame); if (!Q.has('nolate')) startLate();      // ?nolate leaves the alley on its stand-in, to look at it
  const btn = $('enter'); btn.disabled = false; btn.textContent = 'Enter 3D experience';
  const enter = () => { active = true; $('gate').classList.add('gone'); hud(); if (!SHOT && matchMedia('(pointer:fine)').matches) canvas.requestPointerLock?.(); };
  btn.addEventListener('click', enter);
  // a Gaussian splat of a person, standing out in the alley ("Dan Barash - synthetic Gaussian splat" by Dan Barash, CC BY 4.0,
  // superspl.at/scene/30122eb9; see splat/license.txt). It rides in the glass group: drawn after the room, skipped by the depth, shadow and probe passes.
  loadSplat = () => { if (splatAsked) return; splatAsked = true;
    Splat.load({ THREE, dir: './splat/', keep: MOBILE ? 0.45 : 1, res: U.res, height: 1.8, at: [Q.get('sx') ? +Q.get('sx') : 4.3, -0.03, Q.get('sz') ? +Q.get('sz') : 4.2], yaw: Q.get('syaw') ? +Q.get('syaw') : Math.PI, gain: Q.get('sgain') ? +Q.get('sgain') : 0.85 })
    .then(s => { splat = s; glass.add(s.mesh); window.__splat = s; }).catch(e => console.warn('splat', e)).then(() => { splatSettled = true; fullCheck(); perfSync(); }); };
  if (LAPTOP_GPU) { splatSettled = true; fullCheck(); } else loadSplat();       // laptops leave him out (and skip his download) unless the panel asks for him
  Jukebox.init({ onAlbums: paintCovers, onPlay: drawJukeScreen, onShare: p => Play.sendJuke(p), me: () => (Play.people() || {}).me, onOpen: () => { document.exitPointerLock?.(); keys.clear(); } });
  if (SHOT) { enter(); window.__ready = true; }
  else if (EMBED) { active = true; $('gate').classList.add('gone'); hud(); window.__ready = true; }   // inside the site: no second button, the room just appears; a click on it takes the mouse
}
load().catch(e => { $('status').textContent = e.message; console.error(e); });
