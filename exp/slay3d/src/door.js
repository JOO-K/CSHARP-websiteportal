// The way out: a steel fire door with a push bar in the alley's far wall, a lit EXIT sign over it, and steam
// rising from two vents. Push the bar (E) and the door swings open onto white light; the page then leaves the room.
let T, cam, propMat, pivot = null, light = null, open = 0, opening = false, done = false, onExit = null, steam = null, steamHost = null;
const DOOR = { x: 0, z: 7.5, w: 1.0, h: 2.1 };          // centre of the opening on the far wall (the wall faces -z)
const VENTS = [                                          // where steam comes out: position, drift, how big, how many puffs
  { p: [-7.0, 0.0, 5.6], v: [0.10, 1.0, -0.05], size: 1.0, n: 46, spread: 0.3 },      // the grate in the ground
  { p: [4.6, 2.9, 7.24], v: [-0.12, 0.55, -0.5], size: 0.7, n: 30, spread: 0.12 },    // the exhaust vent on the far wall
];

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
const box = (parent, w, h, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };

function build(group) {
  const steel = propMat({ tint: [0.16, 0.2, 0.19], rough: 0.55 }), frame = propMat({ tint: [0.09, 0.1, 0.1], rough: 0.6 }), chrome = propMat({ tint: [0.72, 0.72, 0.74], rough: 0.22 });
  const { x, z, w, h } = DOOR, zf = z - 0.03;
  // the frame, standing a little proud of the brick, and a concrete step
  box(group, 0.09, h + 0.09, 0.1, frame, x - w / 2 - 0.045, (h + 0.09) / 2, zf); box(group, 0.09, h + 0.09, 0.1, frame, x + w / 2 + 0.045, (h + 0.09) / 2, zf);
  box(group, w + 0.18, 0.09, 0.1, frame, x, h + 0.045, zf); box(group, w + 0.5, 0.06, 0.5, propMat({ tint: [0.42, 0.41, 0.4], rough: 0.9 }), x, 0.0, z - 0.25);
  // what is behind the door: light
  const white = canvasTex(4, 4, (g, a, b) => { g.fillStyle = '#fff'; g.fillRect(0, 0, a, b); });
  light = new T.Mesh(new T.PlaneGeometry(w, h), propMat({ emi: [7, 6.6, 6.0], map: white })); light.position.set(x, h / 2, z - 0.006); light.rotation.y = Math.PI; light.visible = false; group.add(light);
  // the leaf hangs on the +x side and swings out into the alley
  pivot = new T.Group(); pivot.position.set(x + w / 2, 0, zf - 0.03); group.add(pivot);
  const L = w - 0.02, cx = -L / 2;
  box(pivot, L, h - 0.02, 0.045, steel, cx, h / 2, 0);
  box(pivot, L - 0.06, 0.26, 0.006, chrome, cx, 0.16, -0.026);                                              // kick plate
  // the small wired-glass window
  const glass = canvasTex(64, 128, (g, a, b) => { g.fillStyle = '#0b0f10'; g.fillRect(0, 0, a, b); g.strokeStyle = 'rgba(190,200,200,.35)'; g.lineWidth = 1; for (let i = -b; i < a + b; i += 9) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + b, b); g.stroke(); g.beginPath(); g.moveTo(i, b); g.lineTo(i + b, 0); g.stroke(); } });
  box(pivot, 0.17, 0.52, 0.012, frame, cx + 0.22, 1.56, -0.024); const win = new T.Mesh(new T.PlaneGeometry(0.13, 0.48), propMat({ tint: [1, 1, 1], rough: 0.15, map: glass })); win.position.set(cx + 0.22, 1.56, -0.0315); win.rotation.y = Math.PI; pivot.add(win);
  // the push bar: a rail on two housings, with the wide touch pad in front
  box(pivot, 0.07, 0.09, 0.07, frame, cx - L / 2 + 0.1, 1.02, -0.057); box(pivot, 0.07, 0.09, 0.07, frame, cx + L / 2 - 0.1, 1.02, -0.057);
  box(pivot, L - 0.16, 0.055, 0.03, chrome, cx, 1.02, -0.09); box(pivot, L - 0.34, 0.075, 0.022, propMat({ tint: [0.5, 0.05, 0.05], rough: 0.4 }), cx, 1.02, -0.107);
  for (const y of [0.25, 1.05, 1.85]) box(pivot, 0.03, 0.11, 0.03, chrome, 0.005, y, -0.03);              // hinges
  // a stencilled notice on the leaf
  const note = canvasTex(256, 96, (g, a, b) => { g.clearRect(0, 0, a, b); g.fillStyle = 'rgba(232,226,214,.82)'; g.font = "700 30px 'DM Sans', sans-serif"; g.textAlign = 'center'; g.fillText('EMERGENCY EXIT', a / 2, 38); g.font = "600 20px 'DM Sans', sans-serif"; g.fillText('PUSH BAR TO OPEN', a / 2, 72); });
  const sticker = new T.Mesh(new T.PlaneGeometry(0.5, 0.19), propMat({ tint: [0.16, 0.2, 0.19], rough: 0.55, map: note })); sticker.position.set(cx, 1.2, -0.0235); sticker.rotation.y = Math.PI; pivot.add(sticker);
  // the EXIT sign: a lit box over the frame
  const exit = () => canvasTex(512, 256, (g, a, b) => { g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, a, b); g.fillStyle = '#e2141c'; g.font = "800 190px 'DM Sans', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', a / 2, b / 2 + 8, a - 40); });
  box(group, 0.46, 0.25, 0.09, frame, x, h + 0.34, z - 0.045);
  const face = new T.Mesh(new T.PlaneGeometry(0.42, 0.21), propMat({ emi: [1.25, 1.15, 1.05], map: exit() })); face.position.set(x, h + 0.34, z - 0.092); face.rotation.y = Math.PI; group.add(face);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const old = face.material.uniforms.uMap.value; face.material.uniforms.uMap.value = exit(); old.dispose(); });
}

// steam: soft round puffs that rise, spread and thin out. One Points object for both vents, moved in the shader.
function makeSteam() {
  const N = VENTS.reduce((a, v) => a + v.n, 0), pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), seed = new Float32Array(N * 3); let i = 0;
  let s = 7; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (const v of VENTS) for (let k = 0; k < v.n; k++, i++) {
    pos.set([v.p[0] + (r() - 0.5) * v.spread * 2, v.p[1], v.p[2] + (r() - 0.5) * v.spread * 2], i * 3);
    vel.set([v.v[0] + (r() - 0.5) * 0.16, v.v[1] * (0.7 + r() * 0.6), v.v[2] + (r() - 0.5) * 0.16], i * 3); seed.set([r(), 2.6 + r() * 2.2, v.size * (0.7 + r() * 0.6)], i * 3);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aVel', new T.BufferAttribute(vel, 3)); g.setAttribute('aSeed', new T.BufferAttribute(seed, 3));
  const m = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 600 } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime, uPx; attribute vec3 aVel, aSeed; varying float vA, vS;
      void main(){ float t = fract(uTime / aSeed.y + aSeed.x); vec3 p = position + aVel * t * aSeed.y * .55;
        p.x += sin(t * 5. + aSeed.x * 40.) * .12 * t; p.z += cos(t * 4. + aSeed.x * 23.) * .10 * t;
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = min(uPx * aSeed.z * (.22 + t * 1.15) / max(-mv.z, .2), 700.);
        vA = smoothstep(0., .12, t) * (1. - t) * (1. - t); vS = aSeed.x; }`,
    fragmentShader: `varying float vA, vS; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; if (d > 1.) discard;
        float a = (1. - d * d); a *= a; a *= .8 + .2 * sin((q.x + q.y) * 14. + vS * 30.); gl_FragColor = vec4(vec3(.78, .8, .84) * 1.25, a * vA * .11); }`,
  });
  steam = new T.Points(g, m); steam.frustumCulled = false; steam.renderOrder = 3; return steam;
}

export function init(o) {
  ({ THREE: T, camera: cam, propMat } = o); onExit = o.onExit || null;
  const group = new T.Group(); o.scene.add(group); build(group);
  steamHost = o.transparent || o.scene; if (!o.lowPower) steamHost.add(makeSteam());      // laptops on built-in graphics start without the steam (Eric 12-18: save power)
}
// are you at the door, facing it
export function near() { if (done || opening) return false; const p = cam.position, d = cam.getWorldDirection(new T.Vector3()); return Math.abs(p.x - DOOR.x) < 1.1 && p.z > DOOR.z - 1.9 && d.z > 0.45; }
export function push() { if (opening || done) return; opening = true; light.visible = true; }
export const busy = () => opening;
export function frame(dt, time) {
  if (steam) { steam.material.uniforms.uTime.value = time; steam.material.uniforms.uPx.value = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)); }
  if (!opening) return;
  open = Math.min(1, open + dt / 1.1); const e = 1 - Math.pow(1 - open, 3); pivot.rotation.y = -e * 1.75;           // swings out toward you
  if (open >= 1 && !done) { done = true; opening = false; if (onExit) onExit(); }
}
// back to shut (the page did not leave, e.g. the room is open on its own)
export function reset() { open = 0; opening = false; done = false; if (pivot) pivot.rotation.y = 0; if (light) light.visible = false; }
// the vent steam, on or off (the performance panel); made the first time it is wanted
export function setSteam(v) { if (v && !steam && steamHost) steamHost.add(makeSteam()); if (steam) steam.visible = !!v; }
export const steamOn = () => !!steam && steam.visible;
