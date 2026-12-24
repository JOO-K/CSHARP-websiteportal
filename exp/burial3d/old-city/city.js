// THE CITY, most of it hidden: towers as instanced boxes standing in fog that gets thicker with distance and drifts.
// The room is ~330 m up. Drawn into its own half-size picture, which the wet window then bends and blurs.
import * as THREE from 'three';
export const GROUND = -330;
export const SKY = /* glsl */`
vec3 sky(vec3 d){ float up = max(d.y, 0.), dn = max(-d.y, 0.), a = .52 + .95 * up * up / (up + .12) - .30 * min(dn * dn / (dn + .12) * 2.6, 1.), g = min(dn * dn / (dn + .12) * 2.1, 1.);
  return vec3(.0085, .0115, .0170) * a + vec3(.034, .036, .044) * g; }`;            // same as sky() in scene.js
const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const FOG = SKY + NOISE + /* glsl */`
uniform float T;
// how much fog lies on the way to p, and what it looks like
float through(vec3 p){ float L = length(p); vec3 d = p / L; float bank = n3(p * .011 + vec3(T * .035, -T * .008, T * .02)) * .65 + n3(p * .031 + vec3(T * .06, 0., 0.)) * .35;
  float low = exp(-(p.y * .5 + 20.) / 260.); return exp(-L * .0044 * (.55 + .9 * bank) * clamp(low, .55, 1.7)); }
vec3 fogCol(vec3 d){ float b = n3(d * 3.2 + vec3(T * .012, 0., T * .006)); return sky(d) * (.62 + .24 * b); }`;

export function makeCity(low) {
  const scene = new THREE.Scene(), U = { T: { value: 0 }, SW: { value: new THREE.Vector4(0, 0, 1, 0) } }; let s = 1982; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // backdrop: nothing but fog
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: `varying vec3 P; void main(){ P = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: FOG + `varying vec3 P; void main(){ gl_FragColor = vec4(fogCol(normalize(P)), 1.); }` })); dome.renderOrder = -1; scene.add(dome);
  const boxes = [], beacons = []; const box = (x, z, w, d, y0, y1, k) => boxes.push([x, (y0 + y1) / 2, z, w, y1 - y0, d, k]);
  function tower(x, z, w, d, top, k) {                                     // stacked setbacks, a plant room, sometimes a mast
    let y = GROUND, W = w, D = d; const n = 2 + (R() * 3 | 0);
    for (let i = 0; i < n; i++) { const y1 = i === n - 1 ? top : y + (top - y) * (.45 + R() * .3); box(x, z, W, D, y, y1, k + i * .13); if (R() < .6) box(x + (R() - .5) * W * .3, z + D * .5, W * (.12 + R() * .2), D * .12, y, y1 - R() * 12, k + 3.1); y = y1; W *= .62 + R() * .24; D *= .62 + R() * .24; }
    box(x, z, W * .5, D * .5, top, top + 5 + R() * 9, 7.7); if (R() < .55) { const h = 18 + R() * 40; box(x, z, .9, .9, top, top + h, 7.7); beacons.push([x, top + h, z, .9 + R()]); } else beacons.push([x + W * .3, top + 10, z, .9 + R()]);
  }
  // three close ones frame the view, the rest sinks away
  tower(-62, -96, 34, 30, 74, .21); tower(48, -78, 26, 30, -14, .52); tower(104, -138, 44, 38, 150, .37); tower(-8, -172, 38, 34, 6, .83); tower(-128, -150, 40, 42, -36, .11);
  for (let i = 0; i < 26; i++) { const a = (R() - .5) * 2.5, r = 190 + Math.pow(R(), .8) * 420; tower(Math.sin(a) * r, -Math.cos(a) * r, 26 + R() * 34, 26 + R() * 34, -210 + Math.pow(R(), 1.6) * 330, R()); }
  // HONG KONG: thin cross-shaped apartment blocks, packed close, a water tank on each roof (K over 10 = flats)
  const near = [[-62, -96], [48, -78], [104, -138], [-8, -172], [-128, -150]], put = [];
  for (let i = 0; i < 1400 && put.length < (low ? 170 : 230); i++) {
    const a = (R() - .5) * 2.7, r = 74 + Math.pow(R(), .75) * 400, x = Math.sin(a) * r, z = -Math.cos(a) * r, w = 11 + R() * 7; if (near.some(n => Math.hypot(n[0] - x, n[1] - z) < 32) || put.some(q => Math.hypot(q[0] - x, q[1] - z) < 17 + r * .02)) continue;
    put.push([x, z]); const top = r < 130 ? -78 + R() * 52 : -62 + Math.pow(R(), 1.25) * (70 + r * .16), k = 10 + R() * .99; box(x, z, w, w * .46, GROUND, top, k); box(x, z, w * .46, w, GROUND, top - .4, k); box(x + w * .06, z, w * .22, w * .26, top, top + 3 + R() * 5, 7.7);
    if (R() < .22) beacons.push([x, top + 9, z, .9 + R()]);
  }
  for (let i = 0; i < 9; i++) { const f = 1 - i / 10.5; box(-190, -330, 230 * f, 150 * f, GROUND + i * 38, GROUND + (i + 1) * 38, .66 + i * .03); }      // a stepped giant, far off
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1)); geo.instanceCount = boxes.length;
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(boxes.flatMap(b => [b[0], b[1], b[2], b[6]])), 4)); geo.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(boxes.flatMap(b => [b[3], b[4], b[5]])), 3));
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `attribute vec4 aP; attribute vec3 aS; varying vec3 W, N, Q; varying float K; void main(){ Q = position * aS; W = Q + aP.xyz; N = normal; K = aP.w; gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); }`,
    fragmentShader: FOG + /* glsl */`varying vec3 W, N, Q; varying float K;
    void main(){
      vec3 d = normalize(W - cameraPosition); float t = through(W - cameraPosition); vec3 n = normalize(N);
      vec2 f = abs(n.x) > .5 ? vec2(Q.z, W.y) : abs(n.y) > .5 ? vec2(9e3) : vec2(Q.x, W.y);
      vec3 alb = mix(vec3(.050, .055, .062), vec3(.085, .078, .070), fract(K * 7.3)), c = alb * (sky(vec3(0., 1., 0.)) * (.35 + .4 * max(n.y, 0.)) + sky(vec3(n.x, -.1, n.z)) * .5);
      float ribs = smoothstep(.42, .5, abs(fract(f.x / 3.1) - .5)); c *= 1. - .45 * ribs;
      if (f.x < 8e3 && K > 10.) {                                         // flats: small windows in pairs, a dark air shaft between, every home its own light
        vec2 g = vec2(f.x / 2.3 + .5, W.y / 2.9), id = floor(g), q = fract(g), w = fwidth(g); float r = h21(id + K * 57. + floor(n.xz * 3.1) * 7.), a = smoothstep(.2, .2 + w.x + .02, q.x) * smoothstep(.8, .8 - w.x - .02, q.x) * smoothstep(.3, .3 + w.y + .02, q.y) * smoothstep(.82, .82 - w.y - .02, q.y);
        vec3 lc = fract(r * 37.) > .5 ? vec3(.86, .94, 1.) : fract(r * 91.) > .45 ? vec3(1., .74, .46) : vec3(1., .93, .80);
        c *= .72 + .5 * step(.24, q.y); c += lc * step(.60, r) * a * (.14 + 1.0 * pow(fract(r * 13.), 2.)); }
      if (f.x < 8e3 && K < 7.) {                                          // windows: offices left on, a few warm rooms
        vec2 g = vec2(f.x / 1.55, W.y / 3.6), id = floor(g), q = fract(g), w = fwidth(g); float fl = h21(vec2(id.y, K * 91.)), r = h21(id + K * 57.);
        float lit = step(fl > .80 ? .32 : .84, r), a = smoothstep(.12, .12 + w.x + .02, q.x) * smoothstep(.88, .88 - w.x - .02, q.x) * smoothstep(.22, .22 + w.y + .02, q.y) * smoothstep(.80, .80 - w.y - .02, q.y);
        vec3 lc = fract(r * 37.) > .55 ? vec3(1., .72, .42) : fract(r * 91.) > .3 ? vec3(.84, .93, 1.) : vec3(.55, .78, 1.);
        c = mix(c * mix(1., .55, a), c, 0.); c += lc * lit * a * (.10 + .62 * fract(r * 13.));
      }
      c += vec3(.62, .52, .46) * .20 * smoothstep(-140., -330., W.y);       // street light climbing the walls
      gl_FragColor = vec4(mix(fogCol(d), c, t), 1.);
    }` })); m.frustumCulled = false; scene.add(m);
  // lights that glow INTO the fog: beacons, two huge blurred screens, traffic far below, a few things flying
  const L = []; const light = (x, y, z, size, col, kind, sp = 0) => L.push([x, y, z, size, ...col, kind, sp]);
  beacons.forEach(b => light(b[0], b[1], b[2], 9, [2.6, .16, .08], 1, b[3]));
  light(-45, 20, -90, 46, [.34, .46, .68], 0); light(-45, 20, -89, 9, [2.8, 3.4, 4.2], 0); light(0, 0, 0, 30, [5, 6, 7.2], 4);      // the floodlight; the searchlight
  light(82, 60, -122, 62, [.16, .40, .62], 2, .3); light(-190, -20, -300, 150, [.28, .32, .44], 0);
  for (let i = 0; i < 46; i++) { const a = (R() - .5) * 2.2, r = 60 + R() * 260; light(Math.sin(a) * r, GROUND + 60 + R() * 60, -Math.cos(a) * r, 40 + R() * 70, [.72, .58, .48], 0); }
  for (let i = 0; i < 5; i++) light(0, -46 + i * 21, -84 - i * 34, 4, i % 2 ? [2.2, 2.3, 2.5] : [2.5, 1.7, 1.], 3, .13 + R() * .5);
  const lg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); lg.instanceCount = L.length;
  lg.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(l => l.slice(0, 4))), 4)); lg.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(l => l.slice(4, 7))), 3)); lg.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(l => l.slice(7, 9))), 2));
  const lm = new THREE.Mesh(lg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    vertexShader: FOG + /* glsl */`uniform vec4 SW; attribute vec4 aP; attribute vec3 aC; attribute vec2 aK; varying vec2 Q; varying vec3 C; void main(){ Q = position.xy * 2.; vec3 p = aP.xyz; float b = 1.;
      if (aK.x > 3.5) { p = SW.xyz * -75.; b = SW.w; } else if (aK.x > 2.5) { float s = aK.y > .35 ? 1. : -1., x = mod(T * (9. + aK.y * 9.) + aK.y * 900., 560.) - 280.; p.x = x * s; p.y += sin(T * .13 + aK.y * 40.) * 5.; b = smoothstep(280., 200., abs(x)); }
      else if (aK.x > 1.5) b = .82 + .18 * sin(T * .7) * sin(T * .43 + 1.); else if (aK.x > .5) b = .12 + smoothstep(.35, .9, sin(T * 1.5 * aK.y + aP.x));
      vec4 v = viewMatrix * vec4(p, 1.); C = aC * .42 * b * through(p - cameraPosition); v.xy += position.xy * aP.w; v.z += aP.w * .3; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 Q; varying vec3 C; void main(){ float r = length(Q); if (r > 1.) discard; float g = exp(-r * r * 5.) * .5 + exp(-r * r * 60.) * .55; gl_FragColor = vec4(C * g * (1. - r), 1.); }` })); lm.frustumCulled = false; scene.add(lm);
  // THE CLOUDS: up here you look down on them. A real volume, marched once per pixel of the (small) city picture, between you and whatever stands there.
  const NS = 48, nd = new Uint8Array(NS ** 3); for (let i = 0; i < nd.length; i++) nd[i] = R() * 255;
  const n3d = new THREE.Data3DTexture(nd, NS, NS, NS); n3d.format = THREE.RedFormat; n3d.minFilter = n3d.magFilter = THREE.LinearFilter; n3d.wrapS = n3d.wrapT = n3d.wrapR = THREE.RepeatWrapping; n3d.unpackAlignment = 1; n3d.needsUpdate = true;
  const raw = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const CU = { T: U.T, SW: U.SW, col: { value: raw.texture }, dep: { value: raw.depthTexture }, n3d: { value: n3d }, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() } };
  const cm = new THREE.ShaderMaterial({ uniforms: CU, depthTest: false, depthWrite: false, defines: { N: low ? 16 : 40 }, vertexShader: `varying vec2 Q; void main(){ Q = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: SKY + /* glsl */`
    precision highp sampler3D; uniform float T; uniform vec4 SW; uniform sampler2D col, dep; uniform sampler3D n3d; uniform mat4 inv; uniform vec3 eye; varying vec2 Q;
    float v(vec3 p){ return texture(n3d, p / 48.).r; }
    float dens(vec3 p){
      vec3 q = p * vec3(.021, .034, .021) + vec3(T * .030, -T * .006, T * .012);
      float big = v(q), f = big * .56 + v(q * 2.3 + 7.) * .28 + v(q * 5.1 + vec3(3., T * .03, 9.)) * .16;
      float top = -82. + 78. * v(p * vec3(.0085, 0., .0085) + vec3(T * .010, 5.5, 2.)), sea = smoothstep(26., -34., p.y - top);             // the sea of cloud, heaped up between the towers
      float wisp = smoothstep(.45, .62, big * .45 + v(q * .47 + 20.) * .55) * .95 * smoothstep(120., 15., p.y);                                // and a huge bank of it rolling past at your own floor
      return clamp(smoothstep(.40, .74, f + sea * .42 - .16) * sea + wisp * smoothstep(.26, .62, f), 0., 1.); }
    void main(){
      vec4 e = inv * vec4(Q * 2. - 1., texture2D(dep, Q).r * 2. - 1., 1.); vec3 d = e.xyz / e.w - eye; float L = min(length(d), 620.); d = normalize(d);
      float j = fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))), tr = 1., pt = 14.; vec3 s = vec3(0.);
      for (int i = 0; i < N; i++) {
        float x = (float(i) + j) / float(N), t = 14. + (L - 14.) * x * x * (.35 + .65 * x); if (t > L || tr < .02) break; float dt = t - pt; pt = t; vec3 p = eye + d * t; float k = dens(p); if (k < .004) continue;
        float above = dens(p + vec3(4., 15., 3.)), under = smoothstep(10., -120., p.y);
        vec3 lit = vec3(.017, .0215, .029) * exp(-above * 2.6) * 1.5 + vec3(.020, .021, .025) * under * (.5 + .7 * (1. - k)) + vec3(.0022, .0030, .0044);      // paler on top, lit from inside by the streets
        lit += vec3(.060, .072, .087) * SW.w * pow(max(-dot(d, SW.xyz), 0.), 10.);                                                                             // the searchlight blooms in it
        float a = 1. - exp(-k * dt * .034); lit = mix(sky(d) * .6, lit, exp(-t * .0032)); s += tr * a * lit; tr *= 1. - a; }
      gl_FragColor = vec4(texture2D(col, Q).rgb * tr + s, 1.); }` });
  const cs = new THREE.Scene(), cc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cm); cq.frustumCulled = false; cs.add(cq);
  return { size: (w, h) => raw.setSize(w, h), draw(r, cam, out, t, sw) { U.T.value = t; U.SW.value.copy(sw); r.setRenderTarget(raw); r.clear(); r.render(scene, cam); CU.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); CU.eye.value.copy(cam.position); r.setRenderTarget(out); r.render(cs, cc); } };
}
