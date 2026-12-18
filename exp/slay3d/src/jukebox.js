// The jukebox: Spindeck's desktop player, adapted. Three columns:
//   left   her albums, and the songs on the one you picked
//   centre album name, the big spinning disc, song and artist, then the player
//   right  reviews
// Data and audio come from Deezer the same way the app does it (JSONP + 30-second previews
// through Web Audio). The sound sits at the jukebox in 3D and keeps playing when you walk off.
import { DZ_QUOTES } from './reviews-data.js';

const ARTIST_ID = 50452132, ARTIST = 'Slayyyter';
export const JUKEBOX_POS = [4.45, 1.0, -0.8];

// ------------------------------------------------------------------ Deezer (JSONP, spaced out, cached)
let cbN = 0, nextAt = 0;
const cache = new Map();
function jsonp(url, timeout = 8000) {
  return new Promise((res, rej) => {
    const name = '__jb' + (cbN++), s = document.createElement('script');
    const done = (fn, v) => { clearTimeout(t); delete window[name]; s.remove(); fn(v); };
    const t = setTimeout(() => done(rej, new Error('Deezer timed out')), timeout);
    window[name] = d => done(res, d);
    s.onerror = () => done(rej, new Error('Deezer unreachable'));
    s.src = url + (url.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + name;
    document.head.appendChild(s);
  });
}
function dz(path, retry) {
  if (cache.has(path)) return Promise.resolve(cache.get(path));
  const now = Date.now(), at = Math.max(now, nextAt); nextAt = at + 130;
  return new Promise(r => setTimeout(r, at - now)).then(() => jsonp('https://api.deezer.com/' + path)).then(d => {
    if (d && !d.error) { cache.set(path, d); return d; }
    if (retry) throw new Error('Deezer is busy'); nextAt = Date.now() + 1200; return dz(path, true);
  });
}

// ------------------------------------------------------------------ reviews: the app's own placeholder generator (app.js dzReviews)
const DZ_NAMES = [['echoplex', 'EP'], ['staticfog', 'SF'], ['velvetblast', 'VB'], ['noisegate', 'NG'], ['dustpan', 'DP'], ['kira.wav', 'KW'], ['vxblank', 'VX']];
const DZ_GRADS = ['linear-gradient(135deg,#e05a6b,#8a2f52)', 'linear-gradient(135deg,#2f7fe0,#1c3f8a)', 'linear-gradient(135deg,#3fae7a,#1d6b4a)', 'linear-gradient(135deg,#b06ae0,#5f2f8a)', 'linear-gradient(135deg,#e0a53f,#8a5f1d)', 'linear-gradient(135deg,#e05aa8,#8a2f6b)', 'linear-gradient(135deg,#4fc3d0,#1d6b7a)'];
function dzSeed() { let h = 0; for (let i = 0; i < arguments.length; i++) { const p = String(arguments[i]); for (let j = 0; j < p.length; j++) h = (h * 131 + p.charCodeAt(j)) & 0x7FFFFFFF; } return h; }
function dzReviews(title, rating, count = 5) {
  const idxs = [], used = {};
  for (let i = 0; i < 24 && idxs.length < count; i++) { const k = dzSeed(title, i) % DZ_QUOTES.length; if (!used[k]) { used[k] = 1; idxs.push(k); } }
  const scale = rating >= 4.4 ? [5, 4.5, 4, 5, 4.5] : [4.5, 4, 4, 3.5, 4.5];
  return idxs.map((pi, k) => { const u = dzSeed(title, 'u', k) % DZ_NAMES.length; return { name: DZ_NAMES[u][0], init: DZ_NAMES[u][1], grad: DZ_GRADS[u], rating: scale[k % scale.length], text: DZ_QUOTES[pi], ago: 1 + dzSeed(title, 'd', k) % 26 }; });
}

// ------------------------------------------------------------------ state
const S = { albums: [], tab: 'album', album: null, tracks: [], sort: 'chron', vol: 0.8, open: false, now: null, queue: [] };
let el, chip, audio, ctx, gain, panner, lowpass, hooks = {};
const $ = s => el.querySelector(s);
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `
#jb { position: fixed; inset: 0; z-index: 8; display: none; place-items: center; background: rgba(6,6,8,.6); backdrop-filter: blur(10px); font-family: 'DM Sans', system-ui, sans-serif; color: #f3efe8; }
#jb.on { display: grid; }
.jb-card { --jb-accent: #b0203a; --gold: #e8a83c; position: relative; width: min(1180px, 96vw); height: min(680px, 92vh); border-radius: 24px; overflow: hidden;
  display: grid; grid-template-columns: 300px minmax(0, 1fr) 300px; background: radial-gradient(90% 70% at 50% 30%, color-mix(in srgb, var(--jb-accent) 55%, transparent), transparent 72%), linear-gradient(180deg, #16161c, #0c0c10); box-shadow: 0 30px 90px rgba(0,0,0,.6); }
.jb-card > * { min-width: 0; min-height: 0; }
.jb-x { position: absolute; right: 14px; top: 14px; z-index: 2; border: 0; background: rgba(255,255,255,.1); color: inherit; width: 32px; height: 32px; border-radius: 50%; font-size: 18px; cursor: pointer; }
.jb-pills { display: inline-flex; gap: 2px; padding: 2px; border-radius: 999px; background: rgba(0,0,0,.28); }
.jb-pill { border: 0; border-radius: 999px; background: none; padding: 6px 11px; cursor: pointer; color: rgba(255,255,255,.6); font: 500 12px/1 'DM Sans', sans-serif; }
.jb-pill.on { background: rgba(255,255,255,.92); color: #111; }
.jb-lbl { font-size: 13px; font-weight: 600; flex: 1; }
.jb-hd { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.jb-scroll { overflow-y: auto; scrollbar-width: thin; scrollbar-color: #ffffff33 transparent; }
/* left: albums, then songs */
.jb-left { display: flex; flex-direction: column; padding: 18px 8px 14px 20px; background: rgba(0,0,0,.18); }
.jb-brand { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; } .jb-brand img { width: 28px; height: 28px; } .jb-brand b { font-size: 19px; font-weight: 500; letter-spacing: -.01em; }
.jb-albums { flex: 0 0 38%; padding-right: 8px; margin-bottom: 14px; }
.jb-al { display: flex; align-items: center; gap: 10px; width: 100%; border: 0; background: none; padding: 5px 6px; border-radius: 8px; color: inherit; text-align: left; cursor: pointer; font: inherit; }
.jb-al:hover { background: rgba(255,255,255,.06); } .jb-al.on { background: rgba(255,255,255,.1); }
.jb-al img { width: 42px; height: 42px; border-radius: 6px; object-fit: cover; background: #222; flex: 0 0 auto; }
.jb-al span { min-width: 0; display: flex; flex-direction: column; line-height: 1.25; } .jb-al b { font-weight: 500; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .jb-al i { font-style: normal; font-size: 12px; opacity: .55; }
.jb-tracks { list-style: none; margin: 0; padding: 0 8px 0 0; flex: 1; }
.jb-tr, .jb-msg { display: flex; align-items: center; gap: 10px; height: 32px; font-size: 15px; }
.jb-msg { justify-content: center; opacity: .55; font-size: 14px; }
.jb-tr { cursor: pointer; border-radius: 6px; padding: 0 6px; }
.jb-tr:hover { background: rgba(255,255,255,.06); } .jb-tr.none { opacity: .35; cursor: default; }
.jb-n { width: 18px; flex: 0 0 auto; opacity: .5; font-variant-numeric: tabular-nums; }
.jb-t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.jb-d { opacity: .5; font-variant-numeric: tabular-nums; font-size: 13px; width: 32px; text-align: right; }
.jb-tr.on .jb-t { font-weight: 600; color: var(--gold); } .jb-tr.on .jb-n { opacity: 1; color: var(--gold); }
/* centre: album name, disc, song + artist, player */
.jb-mid { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 26px 30px 22px; text-align: center; }
.jb-album { font-size: 24px; font-weight: 500; line-height: 1.15; letter-spacing: -.01em; max-width: 100%; } .jb-album span { font-weight: 400; opacity: .55; font-size: 14px; margin-left: 8px; }
.jb-cd { --cd: min(300px, 38vh); width: var(--cd); height: var(--cd); flex: 0 0 auto; margin: 22px 0 20px; border-radius: 50%; position: relative; background: #222 center/cover; box-shadow: 0 18px 50px rgba(0,0,0,.55); animation: jbspin 5s linear infinite; animation-play-state: paused; }
.jb-cd.spin { animation-play-state: running; }
.jb-cd::after { content: ''; position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle, #16161c 0 8%, rgba(255,255,255,.55) 9% 11%, rgba(220,220,230,.3) 12% 16%, transparent 17%), conic-gradient(from 20deg, rgba(255,255,255,.18), transparent 18%, transparent 50%, rgba(255,255,255,.13) 62%, transparent 78%); }
@keyframes jbspin { to { transform: rotate(360deg); } }
.jb-song { font-size: 20px; font-weight: 600; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.jb-artist { font-size: 15px; opacity: .75; margin-top: 3px; }
.jb-dock { width: min(100%, 440px); margin-top: 18px; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); grid-template-areas: "wave wave wave" "meta ctl vol"; gap: 8px 12px; align-items: center; }
.jb-wave { grid-area: wave; display: flex; align-items: center; gap: 10px; font-size: 12px; opacity: .8; font-variant-numeric: tabular-nums; }
.jb-prog { flex: 1; height: 4px; border-radius: 4px; background: rgba(255,255,255,.16); overflow: hidden; cursor: pointer; } .jb-prog i { display: block; height: 100%; width: 0; background: var(--gold); }
.jb-meta { grid-area: meta; justify-self: start; font-size: 11px; opacity: .45; text-align: left; }
.jb-ctl { grid-area: ctl; display: flex; align-items: center; gap: 8px; }
.jb-btn { border: 0; background: rgba(255,255,255,.92); color: #111; width: 44px; height: 44px; border-radius: 50%; cursor: pointer; display: grid; place-items: center; }
.jb-btn.ghost { background: none; color: inherit; width: 34px; height: 34px; } .jb-btn svg { width: 17px; height: 17px; fill: currentColor; }
.jb-vol { grid-area: vol; justify-self: end; width: min(100%, 130px); accent-color: #e8a83c; }
/* right: reviews (the app's .rc cards) */
.jb-right { display: flex; flex-direction: column; padding: 56px 20px 14px 8px; background: rgba(0,0,0,.18); }
.jb-score { display: flex; align-items: baseline; gap: 8px; margin: 0 0 12px 12px; } .jb-score b { font-size: 30px; font-weight: 800; color: var(--gold); line-height: 1; } .jb-score span { font-size: 13px; opacity: .6; }
.jb-revs { flex: 1; padding: 0 0 0 12px; display: flex; flex-direction: column; gap: 10px; }
.rc { padding: 14px 16px 12px; border-radius: 16px; background: rgba(0,0,0,.22); border: 1px solid rgba(255,255,255,.06); box-shadow: inset 0 1px 0 rgba(255,255,255,.05); }
.rc-hd { display: flex; align-items: center; gap: 10px; }
.rc-face { width: 34px; height: 34px; border-radius: 50%; flex: 0 0 auto; display: grid; place-items: center; font-size: 12px; font-weight: 700; color: #fff; }
.rc-who { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.2; } .rc-who b { font-weight: 700; font-size: 14px; } .rc-ago { font-size: 12px; opacity: .5; }
.rc-score b { font-size: 20px; font-weight: 800; color: var(--gold); }
.rc p { margin: 10px 0 0; font-size: 14px; line-height: 1.45; opacity: .9; }
.jb-sample { font-size: 11px; opacity: .4; margin: 10px 0 0 12px; }
/* outside the panel: the "press E" button and the now-playing chip you carry around the room */
#jb-hint { position: fixed; left: 50%; bottom: 76px; transform: translateX(-50%); z-index: 4; display: none; border: 0; cursor: pointer; font: 500 14px 'DM Sans', sans-serif; color: #14110d; background: #e8a83c; border-radius: 999px; padding: 10px 18px; box-shadow: 0 6px 24px rgba(0,0,0,.45); }
#jb-hint.on { display: block; }
#jb-chip { position: fixed; right: 14px; bottom: 14px; z-index: 4; display: none; align-items: center; gap: 10px; padding: 7px 12px 7px 7px; border-radius: 999px; background: rgba(14,14,18,.78); backdrop-filter: blur(8px); color: #f3efe8; font: 500 13px 'DM Sans', sans-serif; max-width: min(320px, 70vw); }
#jb-chip.on { display: flex; }
#jb-chip img { width: 30px; height: 30px; border-radius: 50%; animation: jbspin 5s linear infinite; }
#jb-chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#jb-chip button { border: 0; background: rgba(255,255,255,.92); color: #111; width: 26px; height: 26px; border-radius: 50%; cursor: pointer; display: grid; place-items: center; flex: 0 0 auto; } #jb-chip svg { width: 11px; height: 11px; fill: currentColor; }
@media (max-width: 900px) {
  .jb-card { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto auto; height: 94vh; overflow-y: auto; }
  .jb-mid { order: -1; padding-top: 48px; } .jb-cd { --cd: min(220px, 52vw); } .jb-left { max-height: none; } .jb-albums { flex: 0 0 auto; max-height: 190px; } .jb-tracks { max-height: 240px; } .jb-right { padding-top: 14px; }
}
`;
const ICON = { play: '<svg viewBox="0 0 20 20"><path d="M5 3l12 7-12 7z"/></svg>', pause: '<svg viewBox="0 0 20 20"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>', prev: '<svg viewBox="0 0 20 20"><path d="M3 3h2.5v14H3zM17 3v14L7 10z"/></svg>', next: '<svg viewBox="0 0 20 20"><path d="M14.5 3H17v14h-2.5zM3 3v14l10-7z"/></svg>' };

// ------------------------------------------------------------------ audio, placed in the room
function audioSetup() {
  if (ctx || !audio) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaElementSource(audio);
    gain = ctx.createGain(); gain.gain.value = S.vol;
    lowpass = ctx.createBiquadFilter(); lowpass.type = 'lowpass'; lowpass.frequency.value = 20000;
    // gentle fall-off: clearly quieter across the room, never silent
    panner = ctx.createPanner(); panner.panningModel = 'HRTF'; panner.distanceModel = 'inverse'; panner.refDistance = 2.6; panner.rolloffFactor = 0.7; panner.maxDistance = 60;
    panner.positionX.value = JUKEBOX_POS[0]; panner.positionY.value = JUKEBOX_POS[1]; panner.positionZ.value = JUKEBOX_POS[2];
    // a little room echo, from a generated burst of decaying noise
    const len = Math.floor(ctx.sampleRate * 1.1), imp = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const verb = ctx.createConvolver(); verb.buffer = imp; const wet = ctx.createGain(); wet.gain.value = 0.16;
    src.connect(gain); gain.connect(lowpass); lowpass.connect(panner); panner.connect(ctx.destination);
    lowpass.connect(verb); verb.connect(wet); wet.connect(ctx.destination);
  } catch (e) { ctx = null; audio.volume = S.vol; }
}
// Called every frame by the viewer with the camera position and facing direction.
export function listener(px, py, pz, fx, fy, fz) {
  if (!ctx) return;
  const l = ctx.listener, t = ctx.currentTime;
  if (l.positionX) { l.positionX.value = px; l.positionY.value = py; l.positionZ.value = pz; l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; }
  else { l.setPosition(px, py, pz); l.setOrientation(fx, fy, fz, 0, 1, 0); }
  lowpass.frequency.setTargetAtTime(pz > 3.7 ? 1800 : px > 5.3 ? 3000 : 20000, t, 0.25);     // muffled out in the alley or down the hallway
}

// ------------------------------------------------------------------ rendering
function ordered() { const l = S.tracks.slice(); if (S.sort === 'pop') l.sort((a, b) => b.rank - a.rank); return l; }
function renderAlbums() {
  const list = S.albums.filter(a => a.type === S.tab);
  $('.jb-albums').innerHTML = list.map(a => `<button class="jb-al${S.album && a.id === S.album.id ? ' on' : ''}" data-id="${a.id}"><img loading="lazy" src="${a.cover}" alt=""><span><b>${esc(a.title)}</b><i>${a.year}</i></span></button>`).join('') || '<div class="jb-msg">Nothing here</div>';
}
function renderAlbum() {
  const a = S.album; if (!a) return;
  $('.jb-cd').style.backgroundImage = `url(${a.coverBig})`;
  $('.jb-album').innerHTML = `${esc(a.title)}<span>${a.year}</span>`;
  el.querySelectorAll('.jb-al').forEach(b => b.classList.toggle('on', +b.dataset.id === a.id));
  const rating = 3.9 + (dzSeed(a.title, 'r') % 10) / 10, revs = dzReviews(a.title, rating);
  $('.jb-score').innerHTML = `<b>${rating.toFixed(1)}</b><span>out of 5</span>`;
  $('.jb-revs').innerHTML = revs.map(v => `<div class="rc"><div class="rc-hd"><div class="rc-face" style="background:${v.grad}">${v.init}</div><div class="rc-who"><b>${esc(v.name)}</b><span class="rc-ago">${v.ago}d ago</span></div><div class="rc-score"><b>${v.rating.toFixed(1)}</b></div></div><p>${esc(v.text)}</p></div>`).join('');
}
function renderTracks(msg) {
  const ul = $('.jb-tracks');
  if (msg) { ul.innerHTML = `<li class="jb-msg">${msg}</li>`; return; }
  ul.innerHTML = ordered().map(t => `<li class="jb-tr${t.preview ? '' : ' none'}${S.now && S.now.id === t.id ? ' on' : ''}" data-id="${t.id}"><span class="jb-n">${t.pos}</span><span class="jb-t">${esc(t.title)}</span><span class="jb-d">${fmt(t.dur)}</span></li>`).join('');
}
function renderNow() {
  const playing = !!audio && !audio.paused;
  $('.jb-play').innerHTML = playing ? ICON.pause : ICON.play;
  $('.jb-song').textContent = S.now ? S.now.title : 'Pick a song';
  $('.jb-artist').textContent = ARTIST;
  $('.jb-cd').classList.toggle('spin', playing && S.now && S.album && S.now.albumId === S.album.id);
  chip.classList.toggle('on', !!S.now && !S.open);
  if (S.now) { chip.querySelector('img').src = S.now.cover; chip.querySelector('img').style.animationPlayState = playing ? 'running' : 'paused'; chip.querySelector('span').textContent = S.now.title + ' · ' + ARTIST; chip.querySelector('button').innerHTML = playing ? ICON.pause : ICON.play; }
}

// ------------------------------------------------------------------ actions
async function pickAlbum(a) {
  S.album = a; S.tracks = []; renderAlbum(); renderNow(); renderTracks('Loading songs…');
  try {
    const r = await dz('album/' + a.id + '/tracks?limit=60');
    if (S.album !== a) return;
    S.tracks = ((r && r.data) || []).map((x, n) => ({ id: x.id, pos: x.track_position || n + 1, rank: x.rank || 0, title: x.title_short || x.title || '', dur: x.duration || 0, preview: x.preview || '', albumId: a.id, albumTitle: a.title, cover: a.cover, coverBig: a.coverBig }));
    renderTracks(S.tracks.length ? '' : 'No songs found');
  } catch (e) { if (S.album === a) renderTracks('Could not reach Deezer'); }
}
function play(t) {
  if (!t || !t.preview) return;
  audioSetup(); if (ctx && ctx.state === 'suspended') ctx.resume();
  S.now = t; S.queue = ordered().filter(x => x.preview);
  audio.src = t.preview; audio.play().catch(() => {});
  renderTracks(); renderNow(); hooks.onPlay && hooks.onPlay(t);
}
function skip(dir) { const q = S.queue || [], i = q.findIndex(x => S.now && x.id === S.now.id); if (i < 0) return; play(q[(i + dir + q.length) % q.length]); }
function toggle() {
  if (!S.now) { const first = ordered().find(t => t.preview); if (first) play(first); return; }
  if (audio.paused) { if (ctx && ctx.state === 'suspended') ctx.resume(); audio.play().catch(() => {}); } else audio.pause();
}

// ------------------------------------------------------------------ public
export function init(h = {}) {
  hooks = h;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'jb';
  el.innerHTML = `<div class="jb-card" role="dialog" aria-label="Jukebox"><button class="jb-x" aria-label="Close">×</button>
    <div class="jb-left">
      <div class="jb-brand"><img src="./tex/slayyyter-logo.png" alt=""><b>${ARTIST}</b></div>
      <div class="jb-hd"><div class="jb-pills" data-g="tab"><button class="jb-pill on" data-v="album">Albums</button><button class="jb-pill" data-v="ep">EPs</button><button class="jb-pill" data-v="single">Singles</button></div></div>
      <div class="jb-albums jb-scroll"><div class="jb-msg">Loading…</div></div>
      <div class="jb-hd"><span class="jb-lbl">Songs</span><div class="jb-pills" data-g="sort"><button class="jb-pill" data-v="pop">Popular</button><button class="jb-pill on" data-v="chron">Chronological</button></div></div>
      <ul class="jb-tracks jb-scroll"></ul>
    </div>
    <div class="jb-mid">
      <div class="jb-album"></div><div class="jb-cd"></div><div class="jb-song">Pick a song</div><div class="jb-artist">${ARTIST}</div>
      <div class="jb-dock">
        <div class="jb-wave"><span class="jb-cur">0:00</span><div class="jb-prog"><i></i></div><span class="jb-len">0:30</span></div>
        <div class="jb-meta">30-second previews · Deezer</div>
        <div class="jb-ctl"><button class="jb-btn ghost jb-prev" aria-label="Previous">${ICON.prev}</button><button class="jb-btn jb-play" aria-label="Play or pause">${ICON.play}</button><button class="jb-btn ghost jb-next" aria-label="Next">${ICON.next}</button></div>
        <input class="jb-vol" type="range" min="0" max="1" step=".01" value="${S.vol}" aria-label="Volume">
      </div>
    </div>
    <div class="jb-right"><div class="jb-hd" style="margin-left:12px"><span class="jb-lbl">Reviews</span></div><div class="jb-score"></div><div class="jb-revs jb-scroll"></div><div class="jb-sample">Sample reviews from the Spindeck prototype</div></div>
  </div>`;
  document.body.appendChild(el);
  const hint = document.createElement('button'); hint.id = 'jb-hint'; hint.textContent = 'Press E · Jukebox'; document.body.appendChild(hint); hint.addEventListener('click', () => open());
  chip = document.createElement('div'); chip.id = 'jb-chip'; chip.innerHTML = '<img alt=""><span></span><button aria-label="Play or pause"></button>'; document.body.appendChild(chip);
  chip.querySelector('button').addEventListener('click', toggle);
  audio = new Audio(); audio.crossOrigin = 'anonymous'; audio.preload = 'auto';
  audio.addEventListener('ended', () => skip(1));
  audio.addEventListener('timeupdate', () => { const d = audio.duration || 30; $('.jb-prog i').style.width = (100 * audio.currentTime / d) + '%'; $('.jb-cur').textContent = fmt(audio.currentTime); $('.jb-len').textContent = fmt(d); });
  ['play', 'pause'].forEach(ev => audio.addEventListener(ev, () => { renderNow(); hooks.onState && hooks.onState(!audio.paused); }));
  el.addEventListener('click', e => {
    if (e.target === el || e.target.closest('.jb-x')) return close();
    const pill = e.target.closest('.jb-pill');
    if (pill) { const g = pill.parentElement; g.querySelectorAll('.jb-pill').forEach(p => p.classList.toggle('on', p === pill)); S[g.dataset.g] = pill.dataset.v; g.dataset.g === 'tab' ? renderAlbums() : renderTracks(); return; }
    const al = e.target.closest('.jb-al'); if (al) return pickAlbum(S.albums.find(a => a.id === +al.dataset.id));
    const tr = e.target.closest('.jb-tr'); if (tr) return play(S.tracks.find(t => t.id === +tr.dataset.id));
    if (e.target.closest('.jb-play')) return toggle();
    if (e.target.closest('.jb-prev')) return skip(-1);
    if (e.target.closest('.jb-next')) return skip(1);
    const pr = e.target.closest('.jb-prog'); if (pr && audio.duration) { const b = pr.getBoundingClientRect(); audio.currentTime = audio.duration * (e.clientX - b.left) / b.width; }
  });
  $('.jb-vol').addEventListener('input', e => { S.vol = +e.target.value; if (gain) gain.gain.value = S.vol; else audio.volume = S.vol; });
  return dz('artist/' + ARTIST_ID + '/albums?limit=100').then(r => {
    const seen = new Set();
    S.albums = ((r && r.data) || []).filter(a => { const k = a.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(a => ({ id: a.id, title: a.title, type: a.record_type === 'ep' ? 'ep' : a.record_type === 'single' ? 'single' : 'album', year: (a.release_date || '').slice(0, 4), date: a.release_date || '', cover: a.cover_medium, coverBig: a.cover_big }))
      .sort((a, b) => b.date.localeCompare(a.date));
    renderAlbums(); const first = S.albums.find(a => a.type === 'album'); if (first) pickAlbum(first);
    hooks.onAlbums && hooks.onAlbums(S.albums); return S.albums;
  }).catch(() => { $('.jb-albums').innerHTML = '<div class="jb-msg">Could not reach Deezer</div>'; return []; });
}
export function open() { if (S.open) return; S.open = true; el.classList.add('on'); document.getElementById('jb-hint').classList.remove('on'); renderNow(); audioSetup(); if (ctx && ctx.state === 'suspended') ctx.resume(); hooks.onOpen && hooks.onOpen(); }
// Closing the panel never stops the music: walk away and it keeps playing from the jukebox.
export function close() { if (!S.open) return; S.open = false; el.classList.remove('on'); renderNow(); hooks.onClose && hooks.onClose(); }
export const isOpen = () => S.open;
export const isPlaying = () => !!audio && !audio.paused;
export const debug = () => ({ paused: audio.paused, time: audio.currentTime, src: audio.src });
export function hint(show) { const h = document.getElementById('jb-hint'); if (h) h.classList.toggle('on', show && !S.open); }
