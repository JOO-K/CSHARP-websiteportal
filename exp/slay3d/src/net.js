// Other people in the room. Everyone who has the room open joins one Supabase Realtime channel; each sends
// where they stand a few times a second (only while moving) and draws a simple avatar for everyone else.
// New sticky notes go out on the same channel so people already here see them at once. No account, no table:
// you are a random id with a made-up fan name for as long as the tab is open.
// Limits to know (Supabase free plan, checked 12-18): 200 people connected at once, about 100 messages a second.
let T, cam, player, propMat, group, ch = null, me = null, cfg = null, onNote = null, getSit = null;
const others = new Map(), $ = id => document.getElementById(id);
let lastSent = 0, lastState = '', count = 1, ready = false, onJuke = null, getJuke = null, jSeen = 0;

const rid = () => Math.random().toString(36).slice(2, 10);
function identity() {
  try { const s = sessionStorage.getItem('sdweb:slayme'); if (s) return JSON.parse(s); } catch (e) {}
  const m = { i: rid(), n: 'fan ' + (100 + Math.floor(Math.random() * 900)), c: Math.floor(Math.random() * 360) };
  try { sessionStorage.setItem('sdweb:slayme', JSON.stringify(m)); } catch (e) {}
  return m;
}
const hsl = (h, s, l) => { const c = new T.Color().setHSL(h / 360, s, l); return [c.r, c.g, c.b]; };

// a real simple avatar: a rounded body in your colour, a head, two dots for eyes so you can tell which way it looks, a name over it
function avatar(o) {
  const g = new T.Group(), body = propMat({ tint: hsl(o.c, 0.7, 0.5), rough: 0.55 }), skin = propMat({ tint: hsl(o.c, 0.45, 0.78), rough: 0.6 }), dark = propMat({ tint: [0.02, 0.02, 0.03], rough: 0.3 });
  const b = new T.Mesh(new T.CapsuleGeometry(0.2, 0.72, 6, 14), body); b.position.y = 0.58; g.add(b);
  const h = new T.Mesh(new T.SphereGeometry(0.19, 18, 14), skin); h.position.y = 1.34; g.add(h);
  for (const x of [-0.07, 0.07]) { const e = new T.Mesh(new T.SphereGeometry(0.028, 8, 6), dark); e.position.set(x, 1.37, -0.17); g.add(e); }      // -z is forward, like the camera
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = '#111016'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#fff'; x.font = "600 34px 'DM Sans', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(o.n || 'fan').slice(0, 12), 128, 34, 240);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const tag = new T.Mesh(new T.PlaneGeometry(0.44, 0.11), propMat({ emi: [0.9, 0.9, 0.9], map: tex })); tag.position.y = 1.74; g.add(tag);
  g.userData.tag = tag; return g;
}
function upsert(o) {
  if (!o || !o.i || o.i === me.i || !Array.isArray(o.p)) return;
  let a = others.get(o.i);
  if (!a) { if (others.size >= 24) return; a = { mesh: avatar(o), x: o.p[0], z: o.p[1], yaw: o.y || 0, sit: 0 }; a.mesh.position.set(a.x, 0, a.z); group.add(a.mesh); others.set(o.i, a); }
  a.tx = +o.p[0] || 0; a.tz = +o.p[1] || 0; a.tyaw = +o.y || 0; a.tsit = o.s ? 1 : 0; a.seen = performance.now();
}
function drop(id) { const a = others.get(id); if (!a) return; group.remove(a.mesh); a.mesh.traverse(m => { if (m.geometry) m.geometry.dispose(); }); others.delete(id); }
const state = () => ({ i: me.i, n: me.n, c: me.c, p: [+player.pos.x.toFixed(2), +player.pos.z.toFixed(2)], y: +player.yaw.toFixed(2), s: getSit && getSit() ? 1 : 0 });

export async function init(o) {
  ({ THREE: T, camera: cam, player, propMat } = o); cfg = o.config; onNote = o.onNote; getSit = o.getSit; onJuke = o.onJuke; getJuke = o.getJuke; me = identity();
  group = new T.Group(); o.scene.add(group);
  const el = document.createElement('div'); el.id = 'net-count'; el.style.cssText = "position:fixed;right:14px;bottom:12px;z-index:3;font:500 12px 'DM Sans',sans-serif;color:#d9d2c6;opacity:.8;text-shadow:0 1px 3px #000;pointer-events:none"; document.body.appendChild(el);
  if (!cfg || !cfg.url) return;
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const sb = createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, realtime: { params: { eventsPerSecond: 8 } } });
  ch = sb.channel(cfg.room || 'slay-room', { config: { broadcast: { self: false }, presence: { key: me.i } } });
  ch.on('broadcast', { event: 'p' }, ({ payload }) => upsert(payload))
    .on('broadcast', { event: 'n' }, ({ payload }) => { if (onNote && payload && typeof payload.t === 'string') onNote(payload); })
    // the jukebox: 'j' = this song is on now (and how far in); 'jq' = someone just walked in and asks what is playing.
    // Whoever has a song answers after a short random wait, and stays quiet if somebody else got there first.
    .on('broadcast', { event: 'j' }, ({ payload }) => { jSeen = performance.now(); if (onJuke) onJuke(payload); })
    .on('broadcast', { event: 'jq' }, () => { if (!getJuke || !getJuke()) return; const asked = performance.now(); setTimeout(() => { const s = getJuke(); if (jSeen < asked && s && ready) { jSeen = performance.now(); ch.send({ type: 'broadcast', event: 'j', payload: s }); } }, 150 + Math.random() * 1200); })
    .on('presence', { event: 'sync' }, () => { const st = ch.presenceState(), ids = Object.keys(st); count = Math.max(1, ids.length); ids.forEach(k => { const m = st[k] && st[k][0]; if (m) upsert(m); }); for (const id of [...others.keys()]) if (!st[id]) drop(id); })
    .subscribe(s => { if (s === 'SUBSCRIBED') { ready = true; ch.track(state()); lastState = ''; setTimeout(() => { if (ready) ch.send({ type: 'broadcast', event: 'jq', payload: {} }); }, 400); } else if (s === 'CLOSED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') ready = false; });
  addEventListener('pagehide', () => { try { ch.untrack(); sb.removeChannel(ch); } catch (e) {} });
}
// a note you just stuck up, sent to everyone here now
export function sendNote(n) { if (ready) ch.send({ type: 'broadcast', event: 'n', payload: { t: n.t, c: n.c, p: n.p, n: n.n, u: n.u } }); }
// the song you just put on the jukebox, sent to everyone here now
export function sendJuke(p) { if (ready && p) { jSeen = performance.now(); ch.send({ type: 'broadcast', event: 'j', payload: p }); } }
// you, as the others see you: main.js shows this only in the wall mirror
export function selfAvatar() { if (!me) return null; const g = avatar(me); g.userData.tag.visible = false; g.visible = false; return g; }
export const people = () => ({ ready, count, shown: others.size, me: me && me.n });

export function frame(dt, time) {
  const now = performance.now();
  if (ready) {
    // while moving: about 5 a second with a few people, slower in a crowd; standing still: one every 4 s so late joiners place you
    const s = state(), key = s.p.join() + s.y + s.s, gap = key !== lastState ? Math.max(200, count * 45) : 4000;
    if (now - lastSent > gap) { lastSent = now; lastState = key; ch.send({ type: 'broadcast', event: 'p', payload: s }); }
  }
  const k = 1 - Math.exp(-9 * dt);
  for (const [id, a] of others) {
    if (now - a.seen > 15000) { drop(id); continue; }
    a.x += (a.tx - a.x) * k; a.z += (a.tz - a.z) * k; let dy = a.tyaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * k; a.sit += (a.tsit - a.sit) * k;
    const walk = Math.min(1, Math.hypot(a.tx - a.x, a.tz - a.z) * 6);
    a.mesh.position.set(a.x, -0.42 * a.sit + Math.abs(Math.sin(time * 9)) * 0.03 * walk, a.z); a.mesh.rotation.y = a.yaw;
    const tag = a.mesh.userData.tag; tag.quaternion.copy(a.mesh.quaternion).invert().multiply(cam.quaternion);            // the name always faces you
  }
  const el = $('net-count'); if (el) { const t = ready ? (count > 1 ? count + ' people here' : 'Just you here') : ''; if (el.textContent !== t) el.textContent = t; }
}
