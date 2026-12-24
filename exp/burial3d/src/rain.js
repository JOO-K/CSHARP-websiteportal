// RAIN ON THE GLASS = raindrop-fx, the same rain as the Burial home page (vendor/raindrop-fx.js, MIT, (c) 2021 SardineFish,
// licence in vendor/raindrop-fx.LICENSE), moved into this scene: its simulation (RainDrop / Spawner / Simulator), its drop
// picture (tex/raindrop.png), its blending and its lens maths are kept; the settings are the ones in web/themes.js BURIAL; the one addition is the runners, see step().
// It runs on one PANE of glass (its left and right edges join, so the window shows it three times side by side without a seam) and ends in one picture:
//   out.rg = how far a drop bends the view, out.b = mist, out.a = is there water here
import * as THREE from 'three';
import { ROOM } from './scene.js';
export const PANE = { x0: -ROOM.w / 2, w: ROOM.w / 3, h: ROOM.h };
const rnd = (a, b) => Math.random() * (b - a) + a;
export async function makeRain(low, base) {
  const PPM = low ? 480 : 580, W = Math.round(PANE.w * PPM), H = Math.round(PANE.h * PPM), more = W * H / (1920 * 1080);      // drops per area as on the page
  const O = { spawnSize: [26, 70], spawnInterval: [0.08 / more, 0.22 / more], spawnLimit: Math.round(Math.min(900 * more, low ? 1700 : 4200)), droplets: 380 * more, dropletSize: [10, 26], gravity: 2400, slipRate: .5, evaporate: 14,
    motionInterval: [.1, .4], colliderSize: 1, trailDropDensity: .2, trailDistance: [20, 30], trailDropSize: [.3, .5], trailSpread: .6, initialSpread: .5, shrinkRate: .01, velocitySpread: .3, xShifting: [0, .1], mistTime: 12, refractBase: .4, refractScale: .6, smooth: [.96, .99], eraser: [.93, 1] };
  class Drop {
    constructor(x, y, size, density = 1) { this.x = x; this.y = y; this.density = density; this.vx = this.vy = 0; this.resistance = 0; this.shifting = 0; this.next = 0; this.lx = x; this.ly = y; this.trail = rnd(...O.trailDistance); this.sx = this.sy = O.initialSpread; this.parent = null; this.dead = false; this.cell = -1; this.setMass((size * density) ** 2); }
    setMass(m) { this.mass = m; const r = Math.sqrt(Math.max(m, 0)) / this.density; this.w = (this.sx + 1) * r; this.h = (this.sy + 1) * r; }
    get merge() { return this.w * (1 + this.sx) * .16 * O.colliderSize; }
    update(dt, t) {
      if (this.next <= t) { this.next = t + rnd(...O.motionInterval); const m = (O.spawnSize[0] + (O.spawnSize[1] - O.spawnSize[0]) * (1 - O.slipRate)) ** 2 * 4; this.resistance = this.run ? rnd(.5, 1.2) * O.gravity * this.mass : Math.random() * O.gravity * m; this.shifting = (Math.random() * 2 - 1) * rnd(...O.xShifting); }
      this.setMass(this.mass - O.evaporate * dt); if (this.mass <= 1) { this.dead = true; return; }
      this.vy = Math.min(0, this.vy - (O.gravity * this.mass - this.resistance) / this.mass * dt); if (this.run) this.vy = Math.max(this.vy, -this.run); this.vx = -this.vy * this.shifting; this.x += this.vx * dt; this.y += this.vy * dt; if (this.x < 0) { this.x += W; this.lx += W; } else if (this.x >= W) { this.x -= W; this.lx -= W; }
      this.sy = Math.max(this.sy, O.velocitySpread * 2 * Math.atan(Math.abs(this.vy * .005)) / Math.PI); const k = Math.pow(O.shrinkRate, dt); this.sx *= k; this.sy *= k;
      if ((this.lx - this.x) ** 2 + (this.ly - this.y) ** 2 > this.trail ** 2) this.split();
    }
    split() {
      if (this.mass < 1000) return; const d = new Drop(this.x + rnd(-5, 5), this.y + this.h / 4, this.w * rnd(...O.trailDropSize), O.trailDropDensity);
      d.sx = .1; d.sy = Math.abs(this.vy) * .01 * O.trailSpread; d.setMass(d.mass); d.parent = this; this.mass -= d.mass; drops.push(d); this.lx = this.x; this.ly = this.y; this.trail = rnd(...O.trailDistance);
    }
    eat(o) { const m = this.mass + o.mass; this.vx = (this.vx * this.mass + o.vx * o.mass) / m; this.vy = (this.vy * this.mass + o.vy * o.mass) / m; this.mass = m; o.dead = true; }
  }
  let drops = [], T = 0, nextSpawn = 0, nextRun = 0, owed = 0; const GS = O.spawnSize[1] * .3, GW = Math.ceil(W / GS), GH = Math.ceil(H / GS), head = new Int32Array(GW * GH); let link = new Int32Array(8192);
  function step(dt) {
    T += dt; if (drops.length <= O.spawnLimit) while (T >= nextSpawn) { nextSpawn += rnd(...O.spawnInterval); drops.push(new Drop(Math.random() * W, Math.random() * H, rnd(...O.spawnSize))); } else nextSpawn = T;
    // RUNNERS (added for this room): water coming down from above the frame, so streaks start at the top of the glass and go all the way
    while (T >= nextRun) { nextRun += rnd(.25, 1.1); const d = new Drop(Math.random() * W, H * (Math.random() < .7 ? 1.01 : rnd(.8, 1)), rnd(68, 104)); d.run = rnd(260, 820); drops.push(d); }
    for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.update(dt, T); if (d.y < -100) d.dead = true; }
    // who touches whom: a linked list per grid cell
    head.fill(-1); if (link.length < drops.length) link = new Int32Array(drops.length * 2);
    for (let i = 0; i < drops.length; i++) { const d = drops[i], x = d.x / GS | 0, y = Math.floor(d.y / GS); d.cell = d.dead || y < 0 || y >= GH ? -1 : y * GW + x; if (d.cell >= 0) { link[i] = head[d.cell]; head[d.cell] = i; } }
    for (let i = 0; i < drops.length; i++) { const a = drops[i]; if (a.dead || a.cell < 0) continue; const cx = a.cell % GW, cy = a.cell / GW | 0;
      for (let y = Math.max(cy - 1, 0); y <= Math.min(cy + 1, GH - 1); y++) for (let x = Math.max(cx - 1, 0); x <= Math.min(cx + 1, GW - 1); x++) for (let j = head[y * GW + x]; j >= 0 && !a.dead; j = link[j]) {
        const b = drops[j]; if (b === a || b.dead || b.parent === a || a.parent === b || (a.parent && a.parent === b.parent)) continue;
        const dx = a.x - b.x, dy = a.y - b.y, m = a.merge + b.merge; if (dx * dx + dy * dy < m * m) (a.mass >= b.mass ? a.eat(b) : b.eat(a));
      } }
    let n = 0; for (const d of drops) if (!d.dead) { if (d.parent && d.parent.dead) d.parent = null; drops[n++] = d; } drops.length = n; owed += O.droplets * dt; mistDt += dt;
  }
  let mistDt = 0;
  // drawing
  const pic = await new THREE.TextureLoader().loadAsync(new URL('tex/raindrop.png', base).href); pic.colorSpace = THREE.NoColorSpace; pic.generateMipmaps = true; pic.minFilter = THREE.LinearMipmapLinearFilter;
  const k = low ? .6 : 1., rt = (s, o = {}) => new THREE.WebGLRenderTarget(Math.round(W * s), Math.round(H * s), { depthBuffer: false, wrapS: THREE.RepeatWrapping, ...o }), rtDrops = rt(k), rtFine = rt(k), rtMist = rt(k * .5, { type: THREE.HalfFloatType, format: THREE.RedFormat }), out = rt(k, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); out.texture.anisotropy = low ? 2 : 8;
  const CAP = 9000, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const at = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('d', at);
  const C = THREE.CustomBlending, base1 = { transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, blending: C, blendEquation: THREE.AddEquation, side: THREE.DoubleSide };
  const smoother = { blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }, erase = { blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
  const U = { pic: { value: pic }, drops: { value: rtDrops.texture }, fine: { value: rtFine.texture }, mist: { value: rtMist.texture }, add: { value: 0 } };
  const inst = f => new THREE.ShaderMaterial({ ...base1, ...smoother, uniforms: U, vertexShader: `attribute vec4 d; varying vec2 q; varying float s; void main(){ q = position.xy + .5; s = d.z / 100.; gl_Position = vec4((d.xy + position.xy * d.zw) / vec2(${W}., ${H}.) * 2. - 1., 0., 1.); }`, fragmentShader: `uniform sampler2D pic; varying vec2 q; varying float s; void main(){ vec4 c = texture2D(pic, q); gl_FragColor = vec4(c.rg * c.a, ${f}, c.a); }` });
  const full = (f, bl) => new THREE.ShaderMaterial({ ...base1, ...bl, uniforms: U, vertexShader: `varying vec2 q; void main(){ q = position.xy + .5; gl_Position = vec4(position.xy * 2., 0., 1.); }`, fragmentShader: `uniform sampler2D drops, fine, mist; uniform float add; varying vec2 q; void main(){ ${f} }` });
  const mDrop = inst('s * c.a'), mFine = inst('0.'), mErase = full(`gl_FragColor = vec4(0., 0., 0., smoothstep(${O.eraser[0]}, ${O.eraser[1].toFixed(2)}, texture2D(drops, q).a));`, erase), mAdd = full('gl_FragColor = vec4(add);', { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const mOut = full(`vec4 a = texture2D(drops, q), b = texture2D(fine, q), c = vec4(a.rgb + b.rgb - 2. * a.rgb * b.rgb, max(a.a, b.a)); float m = smoothstep(${O.smooth[0]}, ${O.smooth[1]}, c.a); gl_FragColor = vec4(-(c.xy - .5) * (c.b * ${O.refractScale} + ${O.refractBase}) * m, min(texture2D(mist, q).r, 1.) * (1. - m), m);`, {}); mOut.blending = THREE.NoBlending;
  const s = new THREE.Scene(), many = new THREE.Mesh(g, mDrop), one = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mAdd), cam = new THREE.Camera(); many.frustumCulled = one.frustumCulled = false; s.add(many, one); let first = true;
  const put = (R, t, mesh, m, clear) => { many.visible = mesh === many; one.visible = mesh === one; mesh.material = m; R.setRenderTarget(t); if (clear) R.clear(); R.render(s, cam); }, send = n => { g.instanceCount = n; at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; };
  function draw(R, last = true) {
    if (first) { R.setRenderTarget(rtFine); R.clear(); R.setRenderTarget(rtMist); R.clear(); }
    let n = 0; const A = at.array, push = (x, y, w, h) => { if (n < CAP) { A[n * 4] = x; A[n * 4 + 1] = y; A[n * 4 + 2] = w; A[n * 4 + 3] = h; n++; } };
    const fresh = Math.min(owed | 0, CAP); owed -= fresh; for (let i = 0; i < fresh; i++) { const z = rnd(...O.dropletSize); const x = Math.random() * W, y = Math.random() * H; push(x, y, z, z); if (x < z) push(x + W, y, z, z); else if (x > W - z) push(x - W, y, z, z); } if (fresh) { send(n); put(R, rtFine, many, mFine); }
    U.add.value = mistDt / O.mistTime; mistDt = 0; put(R, rtMist, one, mAdd);
    n = 0; for (const d of drops) { push(d.x, d.y, d.w, d.h); if (d.x < 40) push(d.x + W, d.y, d.w, d.h); else if (d.x > W - 40) push(d.x - W, d.y, d.w, d.h); } send(n); put(R, rtDrops, many, mDrop, true);
    put(R, rtFine, one, mErase); put(R, rtMist, one, mErase); if (last) put(R, out, one, mOut); first = false;
  }
  // it has been raining for a while
  function warm(R) { for (let i = 0; i < 260; i++) step(.05); owed = O.droplets * 9; mistDt = O.mistTime * .7; for (let i = 0; i < 90; i++) { draw(R, i === 89); step(.03); } }
  return { step, draw, warm, out: out.texture, count: () => drops.length, size: [W, H] };
}
