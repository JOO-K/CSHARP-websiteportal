// Animals, built from spheres, tapered limbs and cones. Each one faces +z, stands on y = 0 and returns
// { root, neck, head, eyes, ears, hitY, hitR, lean }. The head group turns to follow the camera; the eyes are
// additive sprites that only light up when the face is toward the lens (eyeshine).
import { THREE, rnd, rr, g, tex, T, mat, lit, ball, cone, box, glow, lines, limb } from './kit.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const patch = (() => { let t; return () => t || (t = tex(128, 64, (x, w, h) => { x.fillStyle = g(235); x.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { x.fillStyle = g(18); x.beginPath(); x.ellipse(rnd() * w, rnd() * h, rr(10, 26), rr(8, 18), rnd() * 3, 0, 7); x.fill(); } })); })();
const rings = (() => { let t; return () => t || (t = tex(8, 64, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = g(i % 2 ? 30 : 200); x.fillRect(0, i * 8, w, 8); } })); })();

const Q = {   // four-legged kinds: L body length, leg, bw/bh body section, neck length + lean, head (w, h, l), muzzle, ear, tail
  deer:    { L: 1.15, leg: .82, bw: .36, bh: .42, neck: .5, lean: .45, head: [.085, .095, .13], muz: .16, ear: [.05, .15], tail: 'stub', shade: .8 },
  buck:    { L: 1.3, leg: .9, bw: .42, bh: .48, neck: .56, lean: .4, head: [.09, .1, .14], muz: .18, ear: [.05, .15], tail: 'stub', shade: .74, antler: 1 },
  fawn:    { L: .7, leg: .56, bw: .22, bh: .26, neck: .32, lean: .4, head: [.065, .07, .09], muz: .1, ear: [.04, .11], tail: 'stub', shade: .86 },
  cow:     { L: 1.9, leg: .78, bw: .72, bh: .78, neck: .5, lean: 1.15, head: [.15, .17, .2], muz: .26, ear: [.07, .16], tail: 'cow', shade: 1, patch: 1, horn: 1, thick: 1.5 },
  coyote:  { L: .86, leg: .5, bw: .22, bh: .25, neck: .26, lean: .75, head: [.07, .075, .1], muz: .15, ear: [.045, .13], tail: 'bush', shade: .62, thin: 1 },
  fox:     { L: .62, leg: .3, bw: .18, bh: .2, neck: .16, lean: .7, head: [.06, .06, .08], muz: .11, ear: [.045, .12], tail: 'bushbig', shade: .5 },
  dog:     { L: .8, leg: .44, bw: .28, bh: .3, neck: .22, lean: .7, head: [.085, .085, .1], muz: .13, ear: [.05, .09], tail: 'thin', shade: .42, collar: 1, flop: 1 },
  cat:     { L: .4, leg: .2, bw: .14, bh: .15, neck: .07, lean: .5, head: [.058, .055, .06], muz: .03, ear: [.03, .06], tail: 'thin', shade: .28, bell: 1 },
  raccoon: { L: .46, leg: .16, bw: .22, bh: .23, neck: .07, lean: .9, head: [.07, .06, .075], muz: .07, ear: [.03, .05], tail: 'ring', shade: .5, mask: 1 },
  skunk:   { L: .4, leg: .1, bw: .18, bh: .18, neck: .05, lean: .9, head: [.045, .04, .06], muz: .05, ear: [.015, .025], tail: 'plume', shade: .12, stripe: 1 },
  rat:     { L: .2, leg: .05, bw: .085, bh: .085, neck: .02, lean: .9, head: [.032, .03, .042], muz: .035, ear: [.022, .03], tail: 'rat', shade: .4 },
  possum:  { L: .4, leg: .11, bw: .17, bh: .17, neck: .05, lean: .9, head: [.05, .045, .065], muz: .1, ear: [.025, .04], tail: 'rat', shade: .88 },
};

function quadruped(kind, o) {
  const k = Q[kind], m = k.patch ? mat(patch(), 1) : mat(null, k.shade), dk = mat(null, .05), root = new THREE.Group(), sit = !!o.sit, th = k.thick || 1;
  const hip = sit ? V(0, k.bh * .55, -k.L * .25) : V(0, k.leg + k.bh / 2, -k.L * .27), sh = sit ? V(0, hip.y + k.L * .5 * Math.sin(.8), hip.z + k.L * .5 * Math.cos(.8)) : V(0, k.leg + k.bh / 2, k.L * .27);
  ball(root, sh.x, sh.y, sh.z, k.bw * .5, k.bh * .54, k.L * .27, m); ball(root, hip.x, hip.y, hip.z, k.bw * .5, k.bh * .52, k.L * .26, m); limb(root, hip, sh, k.bh * (k.thin ? .36 : .46), k.bh * .48, m);
  const lr = k.bw * .13 * th;
  for (const sx of [-1, 1]) {   // front legs straight down from the shoulder; hind legs with a hock, or folded when sitting
    const fx = sx * k.bw * .3, top = V(fx, sh.y - k.bh * .15, sh.z + k.L * .04), knee = V(fx, top.y * .48, top.z + .01); limb(root, top, knee, lr * 1.15, lr * .8, m); limb(root, knee, V(fx, .03, top.z), lr * .78, lr * .6, m); ball(root, fx, .03, top.z + lr * .3, lr * .8, .03, lr * 1.1, dk);
    if (sit) { ball(root, sx * k.bw * .42, k.bh * .34, hip.z + k.L * .1, k.bw * .24, k.bh * .34, k.L * .2, m); limb(root, V(sx * k.bw * .42, .04, hip.z + k.L * .12), V(sx * k.bw * .42, .04, hip.z + k.L * .34), lr * .8, lr * .7, m); }
    else { const ht = V(fx, hip.y - k.bh * .1, hip.z - k.L * .03), hock = V(fx, k.leg * .46, hip.z - k.L * .1 - .02); limb(root, ht, hock, lr * 1.5, lr * .85, m); limb(root, hock, V(fx, .03, hip.z - k.L * .04), lr * .8, lr * .6, m); ball(root, fx, .03, hip.z - k.L * .02, lr * .8, .03, lr * 1.1, dk); }
  }
  // tail
  const tb = V(0, hip.y + k.bh * .25, hip.z - k.L * .24), tm = k.tail === 'ring' ? mat(rings(), 1) : m;
  if (k.tail === 'stub') ball(root, tb.x, tb.y, tb.z - .03, .05, .08, .04, mat(null, 1));
  else if (k.tail === 'cow') { const e = V(0, k.leg * .45, tb.z - .1); limb(root, tb, e, .025, .018, m); ball(root, 0, e.y - .08, e.z, .04, .1, .04, dk); }
  else if (k.tail === 'thin') limb(root, tb, V(0, tb.y - k.L * (sit ? .05 : .3), tb.z - k.L * .42), k.bw * .09, k.bw * .05, m);
  else if (k.tail === 'rat') limb(root, tb, V(k.L * .25, .02, tb.z - k.L * .9), k.bw * .08, k.bw * .02, mat(null, .7));
  else if (k.tail === 'plume') { limb(root, tb, V(0, tb.y + k.L * .7, tb.z - k.L * .1), k.bw * .2, k.bw * .42, m); ball(root, 0, tb.y + k.L * .72, tb.z - k.L * .1, k.bw * .34, k.bw * .5, k.bw * .34, mat(null, .95)); }
  else { const big = k.tail === 'bushbig' ? 1.35 : 1, e = V(0, sit ? .09 : tb.y - k.L * .32, tb.z - k.L * (sit ? .5 : .45) * big); limb(root, tb, e, k.bw * .16, k.bw * .34 * big, tm); ball(root, e.x, e.y, e.z, k.bw * .3 * big, k.bw * .3 * big, k.bw * .34 * big, k.tail === 'bushbig' ? mat(null, .95) : tm); }
  if (k.stripe) limb(root, V(0, sh.y + k.bh * .5, sh.z), V(0, hip.y + k.bh * .5, hip.z), k.bw * .18, k.bw * .18, mat(null, .95));
  if (k.thin) for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) { const z = hip.z + (sh.z - hip.z) * (.3 + i * .15), y = hip.y + (sh.y - hip.y) * (.3 + i * .15); limb(root, V(sx * k.bw * .44, y + k.bh * .2, z), V(sx * k.bw * .47, y - k.bh * .22, z), .008, .008, mat(null, .3)); }   // ribs showing
  // neck and head
  const neck = new THREE.Group(); neck.position.set(0, sh.y + k.bh * .28, sh.z + k.L * .13); root.add(neck);
  limb(neck, V(0, -.03, 0), V(0, k.neck, 0), k.bw * .3, Math.max(k.head[0] * .95, k.bw * .2), m);
  if (k.collar) { const c = new THREE.Mesh(new THREE.TorusGeometry(k.bw * .27, .018, 6, 14), lit(.9)); c.rotation.x = Math.PI / 2; c.position.y = k.neck * .55; neck.add(c); ball(neck, 0, k.neck * .5, k.bw * .29, .03, .035, .012, lit(1)); }
  if (k.bell) ball(neck, 0, k.neck * .3, k.bw * .34, .018, .018, .018, lit(1));
  const head = new THREE.Group(); head.position.y = k.neck; head.rotation.order = 'YXZ'; neck.add(head);
  const [hw, hh, hl] = k.head; ball(head, 0, 0, 0, hw, hh, hl, m);
  limb(head, V(0, -hh * .2, hl * .5), V(0, -hh * .38, hl * .6 + k.muz), hw * .66, hw * (kind === 'cow' ? .62 : .34), kind === 'fox' || kind === 'possum' ? mat(null, .92) : m); ball(head, 0, -hh * .36, hl * .62 + k.muz, hw * (kind === 'cow' ? .5 : .2), hw * (kind === 'cow' ? .36 : .17), hw * .16, dk);
  if (k.mask) ball(head, 0, hh * .14, hl * .52, hw * 1.02, hh * .36, hl * .5, dk);
  const ears = []; for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * hw * .7, hh * .6, -hl * .25); const b = ball(e, 0, k.ear[1] * .5, 0, k.ear[0], k.ear[1] * .6, k.ear[0] * .35, m); if (k.flop) { e.rotation.z = -sx * 2.2; } else e.rotation.z = -sx * (kind === 'cow' || kind === 'deer' || kind === 'buck' || kind === 'fawn' ? 1.0 : .25); b.rotation.y = 0; head.add(e); ears.push(e); }
  if (k.horn) for (const sx of [-1, 1]) { limb(head, V(sx * hw * .7, hh * .8, -hl * .1), V(sx * hw * 1.5, hh * 1.5, 0), .03, .02, mat(null, .9)); limb(head, V(sx * hw * 1.5, hh * 1.5, 0), V(sx * hw * 1.45, hh * 2.2, .04), .02, .008, mat(null, .9)); }
  if (k.antler) { const p = []; for (const sx of [-1, 1]) { const b = V(sx * .05, hh * .8, -.03), a = V(sx * .26, .42, -.1), c = V(sx * .3, .66, .08); p.push(b, a, a, c, a, V(sx * .17, .62, -.04), new THREE.Vector3().lerpVectors(b, a, .5), V(sx * .1, .44, .12), c, V(sx * .2, .84, .16), c, V(sx * .38, .8, .02)); } lines(head, p, .9); }
  const eyes = []; for (const sx of [-1, 1]) { ball(head, sx * hw * .78, hh * .2, hl * .42, hw * .2, hw * .2, hw * .2, dk); const e = glow(head, sx * hw * .82, hh * .2, hl * .5, Math.max(.1, hw * 2.4)); eyes.push(e); }
  return { root, neck, head, eyes, ears, lean: sit ? k.lean * .5 : k.lean, hitY: (sh.y + k.neck) * .55, hitR: Math.max(.45, k.L * .62), top: sh.y + k.neck + hh };
}

const B = {   // birds: body (w, h, l), head radius, beak, leg, shade
  pigeon: { b: [.07, .075, .13], h: .04, beak: .03, leg: .05, shade: .55 }, crow: { b: [.09, .09, .2], h: .055, beak: .07, leg: .08, shade: .04, shine: 1 },
  hawk: { b: [.12, .14, .24], h: .065, beak: .05, leg: .1, shade: .5, up: .7, hook: 1 }, owl: { b: [.14, .2, .14], h: .11, beak: .03, leg: .04, shade: .62, up: 1.2, big: 1 },
  goose: { b: [.17, .17, .34], h: .055, beak: .07, leg: .22, shade: .7, neck: .34 }, gull: { b: [.09, .09, .2], h: .05, beak: .05, leg: .08, shade: .95 },
};
function bird(kind, o) {
  const k = B[kind], m = mat(null, k.shade), dk = mat(null, .06), root = new THREE.Group(), [bw, bh, bl] = k.b, up = k.up || .25, by = k.leg + bh * .9;
  const body = ball(root, 0, by, 0, bw, bh, bl, m); body.rotation.x = -up; if (k.big) body.rotation.x = 0;
  for (const sx of [-1, 1]) { const w = ball(root, sx * bw * .86, by + bh * .1, -bl * .08, bw * .28, bh * .72, bl * .86, mat(null, k.shade * .7)); w.rotation.x = -up; limb(root, V(sx * bw * .4, by - bh * .7, 0), V(sx * bw * .4, 0, .01), .008, .008, mat(null, .6)); }
  const tl = box(root, 0, by - bh * .3 - Math.sin(up) * bl * .6, -bl * (k.big ? .5 : 1.05), bw * 1.0, .012, bl * .7, mat(null, k.shade * .6)); tl.rotation.x = up;
  const neck = new THREE.Group(); neck.position.set(0, by + bh * .55 + Math.sin(up) * bl * .5, bl * (k.big ? 0 : .5)); root.add(neck);
  const nl = k.neck || .02; if (k.neck) limb(neck, V(0, -.06, -.02), V(0, nl, 0), bw * .34, bw * .22, m);
  const head = new THREE.Group(); head.position.y = nl + k.h * .5; head.rotation.order = 'YXZ'; neck.add(head);
  ball(head, 0, 0, 0, k.h, k.h * (k.big ? .9 : 1), k.h * 1.05, m); const bk = cone(head, 0, 0, 0, k.h * .34, k.beak, kind === 'crow' ? dk : mat(null, .8)); bk.rotation.x = Math.PI / 2 + (k.hook ? .5 : 0); bk.position.set(0, -k.h * .15, k.h + k.beak * .4);
  if (k.big) for (const sx of [-1, 1]) { const e = ball(head, sx * k.h * .55, k.h * .9, -k.h * .1, k.h * .16, k.h * .3, k.h * .1, m); e.rotation.z = -sx * .4; }
  const eyes = []; for (const sx of [-1, 1]) { const fw = k.big ? .5 : .82; ball(head, sx * k.h * fw, k.h * .15, k.h * (k.big ? .8 : .45), k.h * .2, k.h * .2, k.h * .2, dk); eyes.push(glow(head, sx * k.h * fw, k.h * .15, k.h * (k.big ? .95 : .55), k.big ? .2 : .09)); }
  return { root, neck, head, eyes, ears: [], lean: 0, hitY: by, hitR: Math.max(.38, bl * 1.6), top: by + bh + k.h * 2 };
}
function squirrel() {
  const m = mat(null, .58), dk = mat(null, .05), root = new THREE.Group();
  const b = ball(root, 0, .13, 0, .06, .1, .07, m); b.rotation.x = .25; ball(root, 0, .06, -.03, .07, .06, .075, m);
  for (const sx of [-1, 1]) { limb(root, V(sx * .04, .17, .04), V(sx * .025, .13, .09), .014, .01, m); ball(root, sx * .05, .02, .03, .018, .014, .04, m); }
  let p = V(0, .05, -.08); for (let i = 0; i < 6; i++) { const a = i / 5, n = V(0, .06 + a * .26, -.12 - Math.sin(a * 2.6) * .07); limb(root, p, n, .035 + Math.sin(a * 3) * .028, .04 + Math.sin(Math.min(1, a + .2) * 3) * .028, mat(null, .72)); p = n; }
  const neck = new THREE.Group(); neck.position.set(0, .21, .03); root.add(neck); const head = new THREE.Group(); head.position.y = .035; head.rotation.order = 'YXZ'; neck.add(head);
  ball(head, 0, 0, 0, .036, .034, .044, m); ball(head, 0, -.008, .04, .016, .014, .016, dk); const ears = []; for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * .022, .03, -.012); ball(e, 0, .012, 0, .01, .018, .006, m); head.add(e); ears.push(e); }
  const eyes = []; for (const sx of [-1, 1]) { ball(head, sx * .029, .008, .018, .008, .008, .008, dk); eyes.push(glow(head, sx * .031, .008, .022, .075)); }
  return { root, neck, head, eyes, ears, lean: 0, hitY: .18, hitR: .4, top: .36 };
}

/* a person: jacket, hood or hat, hands in pockets or a lit phone. Legs are groups so walkers can swing them. */
function person(o) {
  const root = new THREE.Group(), coat = mat(null, rr(.18, .7)), trouser = mat(null, rr(.08, .4)), skin = mat(null, .82), dk = mat(null, .05), sit = !!o.sit, hip = sit ? .5 : .9;
  const legs = []; for (const sx of [-1, 1]) { const l = new THREE.Group(); l.position.set(sx * .1, hip, 0); root.add(l);
    if (sit) { limb(l, V(0, 0, 0), V(0, 0, .42), .085, .07, trouser); limb(l, V(0, 0, .42), V(0, -.45, .46), .07, .055, trouser); ball(l, 0, -.46, .52, .055, .04, .12, dk); }
    else { limb(l, V(0, 0, 0), V(0, -.84, 0), .09, .06, trouser); ball(l, 0, -.86, .05, .055, .04, .13, dk); } legs.push(l); }
  limb(root, V(0, hip - .04, 0), V(0, hip + .56, 0), .17, .2, coat); ball(root, 0, hip + .52, 0, .23, .1, .14, coat);
  const phone = o.phone;
  for (const sx of [-1, 1]) { const sh = V(sx * .23, hip + .5, 0); if (phone && sx === 1) { const el = V(.26, hip + .18, .08), hd = V(.1, hip + .42, .26); limb(root, sh, el, .06, .05, coat); limb(root, el, hd, .05, .04, coat); box(root, .1, hip + .42, .29, .07, .14, .012, lit(1)); glow(root, .1, hip + .5, .34, .7, .55); }
    else { const el = V(sx * .27, hip + .18, -.02), hd = V(sx * .2, hip - .04, .1); limb(root, sh, el, .06, .05, coat); limb(root, el, hd, .05, .045, coat); } }
  const neck = new THREE.Group(); neck.position.set(0, hip + .6, 0); root.add(neck); const head = new THREE.Group(); head.position.y = .13; head.rotation.order = 'YXZ'; neck.add(head);
  ball(head, 0, 0, 0, .1, .12, .11, skin); const hat = rnd();
  if (hat < .5) { ball(head, 0, .02, -.03, .125, .14, .13, coat); ball(root, 0, hip + .6, -.1, .13, .1, .08, coat); } else if (hat < .8) ball(head, 0, .06, 0, .105, .08, .115, dk); else { ball(head, 0, .07, 0, .105, .06, .115, dk); box(head, 0, .05, .13, .16, .012, .1, dk); }
  for (const sx of [-1, 1]) ball(head, sx * .04, .01, .1, .014, .01, .01, dk);
  if (phone) head.rotation.x = .45;
  return { root, neck, head, eyes: [], ears: [], legs, lean: 0, hitY: hip, hitR: .6, top: hip + .85, still: true };
}
export const KINDS = [...Object.keys(Q), ...Object.keys(B), 'squirrel'];
export function makeAnimal(kind, o = {}) {
  const a = kind === 'person' ? person(o) : Q[kind] ? quadruped(kind, o) : B[kind] ? bird(kind, o) : squirrel();
  a.kind = kind; a.graze = !!o.graze; a.yaw = 0; a.pitch = 0; a.seedT = rnd() * 10;
  const hit = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.scale.setScalar(a.hitR); hit.position.y = a.hitY; a.root.add(hit); a.hit = hit;
  return a;
}
/* a far-off bird in flight: two flapping triangles */
export function flyer() {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .16, 0, 0, -.14, -.55, 0, -.04, 0, 0, .16, .55, 0, -.04, 0, 0, -.14], 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x8a8a8a, side: THREE.DoubleSide, fog: false })); m.userData.pos = geo.attributes.position; return m;
}
