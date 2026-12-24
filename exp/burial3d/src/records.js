// THE RECORD PLAYER: aim at a sleeve and it slides out; click and it goes on the player. Click the player to stop or start it.
// Sound: Deezer's 30-second previews, one after another through the release, coming from the player itself (louder near it, panned as you turn,
// a little echo off the concrete), with needle crackle, and the rain on the glass under everything. All mixed here in Web Audio.
import { DISCS } from './discs.js';
const OUT = .42, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wait = s => new Promise(r => setTimeout(r, s * 1000));

// ---- Deezer, by script tag (their API has no CORS). Preview links run out after a while, so a list is only kept ten minutes
let cb = 0; const lists = new Map();
const jsonp = url => new Promise((res, rej) => { const name = '__br' + cb++, s = document.createElement('script'), end = (f, v) => { clearTimeout(t); window[name] = () => {}; s.remove(); f(v); }, t = setTimeout(() => end(rej, new Error('timed out')), 9000); window[name] = d => d && !d.error ? end(res, d) : end(rej, new Error('no answer')); s.onerror = () => end(rej, new Error('unreachable')); s.src = `${url}?limit=50&output=jsonp&callback=${name}`; document.head.append(s); });
async function tracks(i) { const c = lists.get(i); if (c && Date.now() - c.at < 6e5) return c.list; const d = await jsonp(`https://api.deezer.com/album/${DISCS[i][0]}/tracks`), list = d.data.filter(t => t.preview).map(t => ({ title: t.title, url: t.preview })); if (!list.length) throw new Error('no previews'); lists.set(i, { at: Date.now(), list }); return list; }

export function makeRecords({ U, picks, deck, disc, window: win }) {
  const site = () => { try { return parent !== window && parent.SD && parent.SD.player || null; } catch (e) { return null; } };
  // ---- the room's sound
  let ac = null, master, at, crackle, muted = false; const buf = (secs, ch, fill) => { const b = ac.createBuffer(ch, ac.sampleRate * secs | 0, ac.sampleRate); for (let c = 0; c < ch; c++) fill(b.getChannelData(c), c); return b; };
  const G = v => { const g = ac.createGain(); g.gain.value = v; return g; }, F = (type, f, q = .5) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }, loop = (b, ...to) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; to.reduce((a, n) => a.connect(n), s); s.start(); return s; };
  const place = (n, x, y, z) => { if (n.positionX) { n.positionX.value = x; n.positionY.value = y; n.positionZ.value = z; } else n.setPosition(x, y, z); };
  let rainG = null;
  function start() {
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = G(0); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 6; master.connect(lim).connect(ac.destination);
    // rain: a wide hiss off the leaves, a low roar on the roof, and single drops ticking on the glass
    rainG = G(.5); rainG.connect(master); const sr = ac.sampleRate, noise = buf(7, 2, d => { let a = 0, b = 0; const n = d.length, f = sr * .5 | 0, x = new Float32Array(n + f); for (let i = 0; i < n + f; i++) { const w = Math.random() * 2 - 1; a = a * .985 + w * .07; b = b * .80 + w * .25; x[i] = a * .7 + b * .35 + w * .12; } for (let i = 0; i < n; i++) { const k = i < f ? i / f : 1; d[i] = x[i] * Math.sqrt(k) + (i < f ? x[n + i] * Math.sqrt(1 - k) : 0); } });
    loop(noise, F('highpass', 500), F('lowpass', 5200), G(.13), rainG); loop(noise, F('lowpass', 170), G(.50), rainG);
    const drops = buf(11, 2, () => {}); { const L = drops.getChannelData(0), R = drops.getChannelData(1), n = L.length; for (let k = 0; k < 420; k++) { const o = Math.random() * n | 0, big = Math.random() < .12, f = big ? 420 + Math.random() * 500 : 1600 + Math.random() * 3600, len = (big ? .035 : .006 + Math.random() * .010) * sr, v = Math.pow(Math.random(), 2.5) * (big ? .5 : .8), p = Math.random(); for (let i = 0; i < len * 5; i++) { const s = Math.sin(i / sr * 6.283 * f * (1 + (big ? i / len * .08 : 0))) * Math.exp(-i / len) * v, j = (o + i) % n; L[j] += s * (1 - p); R[j] += s * p; } } }
    loop(drops, F('highpass', 300), G(.13), rainG);
    // the player: everything it makes comes from where it stands, plus the concrete's echo
    at = G(1); const pan = ac.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 1.6; pan.rolloffFactor = .55; place(pan, deck.x, .75, deck.z); at.connect(pan).connect(master);
    const room = ac.createConvolver(); room.buffer = buf(1.9, 2, d => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * (.55 - .22 * t); d[i] = t < .012 ? 0 : lp * Math.exp(-t * 3.4); } }); at.connect(G(.26)).connect(room).connect(master);
    crackle = G(0); crackle.connect(at); const cr = buf(9, 1, d => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .0035; for (let k = 0; k < 150; k++) { const o = Math.random() * (d.length - 200) | 0, v = Math.pow(Math.random(), 4) * .5 + .02; for (let i = 0; i < 60; i++) d[o + i] += (Math.random() * 2 - 1) * v * Math.exp(-i / 9); } }); loop(cr, F('highpass', 900), crackle);
    level(1.6);
  }
  const level = (t = .15) => { if (!master) return; const p = site(), v = muted || p && p.muted ? 0 : p && p.vol != null ? p.vol : .9; if (level.v === v) return; level.v = v; master.gain.setTargetAtTime(v, ac.currentTime, t); };
  const wake = () => start(); for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake); setTimeout(start, 500);      // browsers may hold the sound back until the first click or key
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
  addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) { muted = !muted; level(); } });

  // ---- putting a record on
  let on = -1, song = 0, job = 0, src = null, state = 'off', speed = 0, spinTo = 0, arm = OUT, armTo = OUT, lift = 1, liftTo = 0, discY = 0, discTo = 0, songAt = 0, count = 1; on = 6;
  const say = (t, s) => { cap.textContent = t; said = t; saidTill = performance.now() + s * 1000; };
  const hush = (t = .12) => { if (src) { const s = src; src = null; s.onended = null; s.g.gain.setTargetAtTime(0, ac.currentTime, t / 3); s.stop(ac.currentTime + t * 2); } if (crackle) crackle.gain.setTargetAtTime(0, ac.currentTime, .05); };
  const sound = async t => { const r = await fetch(t.url); if (!r.ok) throw new Error('preview ' + r.status); return ac.decodeAudioData(await r.arrayBuffer()); };
  function thud() { const s = ac.createBufferSource(); s.buffer = buf(.25, 1, d => { for (let i = 0; i < d.length; i++) { const t = i / ac.sampleRate; d[i] = Math.sin(t * 6.283 * 70) * Math.exp(-t * 32) * .5 + (Math.random() - .5) * Math.exp(-t * 160) * .5; } }); s.connect(at); s.start(); }
  async function run(i, from, swap) {
    const me = ++job, mine = () => me === job; start(); try { const p = site(); if (p && p.playing) p.pause(); } catch (e) {}
    hush(); state = 'loading'; const coming = tracks(i).then(async l => ({ l, b: await sound(l[from % l.length]) })); coming.catch(() => {});
    liftTo = 1; await wait(.18); if (!mine()) return; armTo = OUT; if (arm < OUT - .05) await wait(.55); if (!mine()) return;
    if (swap) { discTo = 1; await wait(.5); if (!mine()) return; on = i; U.discId.value = i; discTo = 0; await wait(.45); if (!mine()) return; } spinTo = 3.4907;
    let got; try { got = await coming; } catch (e) { if (mine()) { state = 'off'; spinTo = 0; liftTo = 0; say("Couldn't reach Deezer. Try again in a moment.", 4); } return; }
    if (!mine()) return; song = from % got.l.length; count = got.l.length; armTo = -.16 * song / Math.max(count, 4); await wait(.75); if (!mine()) return; liftTo = 0; await wait(.22); if (!mine()) return;
    thud(); crackle.gain.setTargetAtTime(.55, ac.currentTime, .1); await wait(.7); if (!mine()) return; let b = got.b;
    for (; ;) {
      state = 'on'; songAt = ac.currentTime; const s = ac.createBufferSource(), g = G(0); s.buffer = b; s.g = g; s.connect(g).connect(at); g.gain.setTargetAtTime(1.05, ac.currentTime, .12); g.gain.setTargetAtTime(0, ac.currentTime + b.duration - 1.1, .3); src = s; const over = new Promise(r => { s.onended = r; }); s.start(); say(`${got.l[song].title}  ·  ${DISCS[i][1]}`, 5);
      const next = song + 1 < got.l.length ? tracks(i).then(l => { got.l = l; return sound(l[song + 1]); }) : null; next && next.catch(() => {}); await over; if (!mine()) return; src = null; if (!next) break;
      try { b = await next; } catch (e) { break; } if (!mine()) return; song++; await wait(.5); if (!mine()) return;
    }
    song = 0; stop();
  }
  function stop() { job++; hush(.25); state = 'off'; liftTo = 1; setTimeout(() => { if (state === 'off') armTo = OUT; }, 180); setTimeout(() => { if (state === 'off') { liftTo = 0; spinTo = 0; } }, 800); }
  const play = i => i === on && state !== 'off' ? stop() : run(i, i === on ? song : 0, i !== on), toggle = () => state === 'off' ? run(on, song, false) : stop();

  // ---- aiming
  const cap = document.getElementById('cap'), dot = document.getElementById('dot'), hint = document.getElementById('hint'); let said = '', saidTill = 0, hot = null; const pull = [{ p: null, k: 0 }, { p: null, k: 0 }];
  function pick(o, d) { let best = null, bt = 2.6; for (const p of picks) { let a = 0, b = bt; for (let k = 0; k < 3 && a <= b; k++) { const x = p.ax[k], q = (o.x - p.c[0]) * x[0] + (o.y - p.c[1]) * x[1] + (o.z - p.c[2]) * x[2], v = d.x * x[0] + d.y * x[1] + d.z * x[2]; if (Math.abs(v) < 1e-7) { if (Math.abs(q) > p.h[k]) b = -1; continue; } const t1 = (-p.h[k] - q) / v, t2 = (p.h[k] - q) / v; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2)); } if (a <= b && a < bt) { bt = a; best = p; } } return best; }
  U.discId.value = on;
  return {
    click(o, d) { const p = pick(o, d); if (!p) return false; start(); p.deck ? toggle() : play(p.id); return true; },
    state: () => ({ on, song, state, arm, speed, hot: hot && (hot.deck ? 'deck' : DISCS[hot.id][1]), audio: ac && ac.state, vol: level.v }),
    listen(node) { start(); master.connect(node(ac)); },
    step(dt, o, d, locked) {
      const ez = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r)); hot = d ? pick(o, d) : null; const h = hot && !hot.deck ? hot : null;
      if (h !== pull[0].p) { if (pull[0].p) pull[1] = { ...pull[0] }; pull[0] = pull[1].p === h && h ? { ...pull[1] } : { p: h, k: 0 }; if (pull[1].p === h) pull[1] = { p: null, k: 0 }; }
      pull[0].k = ez(pull[0].k, 1, 11); pull[1].k = ez(pull[1].k, 0, 9); pull.forEach((q, i) => { const u = U['pull' + 'AB'[i]].value; q.p ? u.set(q.p.pull[0] * q.k, q.p.pull[1] * q.k, q.p.pull[2] * q.k, q.p.tag) : u.set(0, 0, 0, -1); });
      arm = ez(arm, armTo, 6); lift = ez(lift, liftTo, 14); speed = ez(speed, spinTo, spinTo ? 2.6 : 1.3); discY = clamp(discY + Math.sign(discTo - discY) * Math.min(dt * 2.3, Math.abs(discTo - discY)), 0, 1); U.spin.value = (U.spin.value + speed * dt) % 6.28318; U.armA.value.set(arm, lift * .014); U.discY.value = discY;
      const now = performance.now(), t = hot ? hot.deck ? state === 'off' ? 'Play ' + DISCS[on][1] : 'Stop' : `${DISCS[hot.id][1]}  ${DISCS[hot.id][2]}` : now < saidTill ? said : ''; if (t && cap.textContent !== t) cap.textContent = t; cap.style.opacity = t ? 1 : 0; hint.style.visibility = t ? 'hidden' : '';
      dot.style.opacity = locked && Math.hypot(o.x - deck.x, o.z - (deck.z - .6)) < 3.2 ? hot ? 1 : .45 : 0; document.getElementById('view').style.cursor = hot ? 'pointer' : '';
      if (ac) { level(); const l = ac.listener, y = Math.atan2(-d0.x, -d0.z); if (l.positionX) { l.positionX.value = o.x; l.positionY.value = o.y; l.positionZ.value = o.z; l.forwardX.value = -Math.sin(y); l.forwardY.value = 0; l.forwardZ.value = -Math.cos(y); l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(o.x, o.y, o.z); l.setOrientation(-Math.sin(y), 0, -Math.cos(y), 0, 1, 0); }
        const g = clamp(Math.min(o.z - win.z, Math.max(o.x - win.x, 0) + Math.max(o.z - win.end, 0)), .4, 9); rainG.gain.setTargetAtTime(1.25 / (1 + g * .10), ac.currentTime, .3); }      // rain is louder at the glass
    },
    look(v) { d0.x = v.x; d0.z = v.z; },
  };
}
const d0 = { x: 0, z: -1 };
