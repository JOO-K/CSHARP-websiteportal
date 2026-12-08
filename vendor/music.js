// music.js — tiny bottom-left music player (Material Symbols controls + calmer viz + K/S/H)
// Publishes window.__AUDIO_BUS and a public window.__MUSIC_API with:
//   addFiles(files[]), setTrackIndex(i), removeAt(i), getPlaylist(),
//   on(event, fn), off(event, fn), isReady, isPlaying, play(), toggle(),
//   seekTo(t), nudge(sec), currentTime, duration
//
// NOTE: Paths are GitHub Pages–safe via MUSIC_BASE. To override at runtime, set:
//   window.__MUSIC_BASE = '/my-site/music/';

const MUSIC_BASE = (window.__MUSIC_BASE || './music/').replace(/\/+$/, '') + '/';

/* ---------- small helpers ---------- */
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mk = (tag, style = {}) => { const el = document.createElement(tag); Object.assign(el.style, style); return el; };

const UI = { text:'#e6e8f0', white:'#ffffff' };
const SIZE = {
  leftPad: 50,
  gapY: 11,
  dot: 12, // Reduced from 18 to 12 (3px smaller radius)
  W: 300,   // wider so the playing song title reads easier
  vizH: 56,
  barGap: 2,
  kshH: 6,
};

/* ---------- mobile guard ---------- */
const MOBILE_MAX_WIDTH = 800;
const isMobileViewport = () =>
  (window.innerWidth || document.documentElement.clientWidth || 0) <= MOBILE_MAX_WIDTH;

/* ====== SENSITIVITY CONTROLS ====== */
const VISUALIZER_SCALE = 0.90;
const VISUALIZER_SENS = 1.12;
const ANALYSER_SMOOTHING = 0.75;

const DRUM_THR = { kick:0.040, snare:0.050, hat:0.030 };
const DRUM_COOLDOWN_MS = 60;
const DRUM_HIT_BOOST = 0.90;
const DRUM_DECAY = 0.02;

/* ================================== */

let audio, ctx, sourceNode, analyser, gainNode;
let volume = 0.05, muted = false;   // master volume (0..1) + mute, driven by the volume bar — starts low (previews are LOUD)
let dataFreq, dataTime;
let playlist = [];          // [{id, title, src, kind:'file'|'net'}]
const MAX_QUEUE = 20;       // hard cap on preview-queue length (CD album + per-song adds)
let trackIdx = 0;
let isPlaying = false;
let rafId = 0;
let _ui = {};               // caches for UI bits used in render
let _events = {};           // simple event bus

const features = { bands:{}, rms:0, kick:0, snare:0, hat:0 };
const _prevSubband = { kick:null, snare:null, hat:null };
const _kshCooldown = { kick:0, snare:0, hat:0 };

/* ---------- AUDIO BUS PUBLISHER ---------- */
function publishAudioBus() {
  if (!window.__AUDIO_BUS) window.__AUDIO_BUS = {
    rms: 0, playing: false,
    bands: { bass:0, mid:0, treble:0 },
    kick: 0, snare: 0, hat: 0,
  };
  const bus = window.__AUDIO_BUS;
  bus.rms = clamp01(features.rms);
  bus.playing = !!isPlaying;
  bus.bands.bass   = clamp01(features.bands.bass   || 0);
  bus.bands.mid    = clamp01(features.bands.mid    || 0);
  bus.bands.treble = clamp01(features.bands.treble || 0);
  bus.kick  = clamp01(features.kick);
  bus.snare = clamp01(features.snare);
  bus.hat   = clamp01(features.hat);
}

/* ---------- material symbols (icons) ---------- */
function ensureMaterialSymbols() {
  if (document.getElementById('ms-font-link')) return;
  const link = document.createElement('link');
  link.id = 'ms-font-link';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0,0';
  document.head.appendChild(link);

  const css = document.createElement('style');
  css.textContent = `
    #music-host .ms-icn {
      font-family: 'Material Symbols Outlined';
      font-weight: 400;
      font-style: normal;
      font-size: 13px;
      line-height: 0;
      display: block;
      font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;
      color: ${UI.white};
      pointer-events: none;
      transform: translateY(0.4px);
    }
  `;
  document.head.appendChild(css);
}

/* ---------- playlist bootstrap ---------- */
async function loadPlaylist() {
  try {
    const res = await fetch(MUSIC_BASE + 'manifest.json', { cache:'no-store' });
    if (res.ok) {
      const list = await res.json();
      const out = [];
      for (const item of list) {
        if (typeof item === 'string') out.push({ id: crypto.randomUUID?.() || String(out.length), file:item, title:item, src:(/^(?:https?:)?\/\//i.test(item)? item : MUSIC_BASE + item), kind:'net' });
        else if (item && item.file) {
          const src = /^(?:https?:)?\/\//i.test(item.file) ? item.file : (MUSIC_BASE + item.file);
          out.push({ id: crypto.randomUUID?.() || String(out.length), title:(item.title||item.file), src, kind:'net' });
        }
      }
      if (out.length) { playlist = out; return; }
    }
  } catch {}
  try {
    const head = await fetch(MUSIC_BASE + 'default.mp3', { method:'HEAD' });
    if (head.ok) {
      playlist = [{ id: 'default', title: 'default', src: MUSIC_BASE + 'default.mp3', kind:'net' }];
      return;
    }
  } catch {}
  // no tracks; start empty (upload will fill)
}

/* ---------- public API (event bus) ---------- */
function on(evt, fn){ (_events[evt] ||= new Set()).add(fn); }
function off(evt, fn){ _events[evt]?.delete(fn); }
function emit(evt, payload){ (_events[evt]||[]).forEach(fn => { try { fn(payload); } catch(_){} }); }

/* ---------- audio graph ---------- */
async function ensureAudioContext() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();

  gainNode = ctx.createGain();
  gainNode.gain.value = muted ? 0 : volume;

  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = ANALYSER_SMOOTHING;

  dataFreq = new Uint8Array(analyser.frequencyBinCount);
  dataTime = new Uint8Array(analyser.fftSize);

  sourceNode = ctx.createMediaElementSource(audio);
  // Analyser taps the signal BEFORE the gain, so the visualiser always sees full
  // amplitude regardless of output volume (gain controls only what you hear).
  sourceNode.connect(analyser);
  analyser.connect(gainNode);
  gainNode.connect(ctx.destination);
}

function currentTrack() { return playlist[trackIdx]; }

// Push the current volume/mute onto the live gain node (no-op until the graph
// exists — ensureAudioContext reads `volume`/`muted` when it builds the node).
function applyGain() { if (gainNode) gainNode.gain.value = muted ? 0 : volume; }

// Rolling-queue eviction: drop the OLDEST track (top), fixing up trackIdx so the
// current track keeps playing after indices shift down.
function evictOldest() {
  const removed = playlist.shift();
  if (removed && removed._blob) { try { URL.revokeObjectURL(removed._blob); } catch {} }
  if (trackIdx > 0) trackIdx--;
}

function loadTrack(autoplay, onTitle) {
  const t = currentTrack();
  if (!t) { audio.removeAttribute('src'); audio.load(); return; }
  audio.src = t.src; audio.load();
  onTitle?.();
  emit('titlechange', { title: t.title || '' });
  if (autoplay) {
    const go = () => audio.play().catch(()=>{});
    if (ctx && ctx.state === 'suspended') ctx.resume().then(go); else go();
  }
}

/* ---------- analysis helpers ---------- */
function hzToIndex(hz) {
  const sr = ctx?.sampleRate || 44100;
  const binHz = sr / analyser.fftSize;
  let i = Math.round(hz / binHz);
  const max = analyser.frequencyBinCount - 1;
  if (!isFinite(i)) i = 0;
  return Math.max(0, Math.min(max, i));
}

function aWeighting(hz) {
  if (hz <= 0) return 0;
  const f2 = hz * hz;
  const num = (12194**2) * f2 * f2;
  const den = (f2 + 20.6**2) * Math.sqrt((f2 + 107.7**2) * (f2 + 737.9**2)) * (f2 + 12194**2);
  return num / den; // linear
}

function subbandEnergyWeighted(loHz, hiHz) {
  const i0 = hzToIndex(loHz), i1 = hzToIndex(hiHz);
  let ws = 0, wsum = 0;
  const sr = ctx?.sampleRate || 44100;
  const binHz = sr / analyser.fftSize;

  for (let i = i0; i <= i1; i++) {
    const hz = i * binHz;
    const tilt = 0.85 + Math.min(1.25, Math.pow(hz / 3500, 0.28));
    const w = aWeighting(hz) * tilt;
    ws += (dataFreq[i] / 255) * w;
    wsum += w;
  }
  let v = wsum ? (ws / wsum) : 0;
  v = Math.pow(v, 0.75) * 0.9;
  v *= VISUALIZER_SENS;
  return v;
}

function updateFeatures() {
  analyser.getByteFrequencyData(dataFreq);
  analyser.getByteTimeDomainData(dataTime);

  features.bands.bass    = subbandEnergyWeighted( 20, 120);
  features.bands.lowMid  = subbandEnergyWeighted(120, 300);
  features.bands.mid     = subbandEnergyWeighted(300, 1200);
  features.bands.highMid = subbandEnergyWeighted(1200, 4000);
  features.bands.treble  = subbandEnergyWeighted(4000, 12000);

  // RMS
  let sum=0; for (let i=0;i<dataTime.length;i++){ const v=(dataTime[i]-128)/128; sum+=v*v; }
  features.rms = Math.sqrt(sum/dataTime.length);

  // drums via spectral flux + cooldown
  const bands = { kick:[40,120], snare:[180,2500], hat:[5000,12000] };
  const dt = 16;
  for (const k of ['kick','snare','hat']) {
    const [lo,hi] = bands[k];
    const i0 = hzToIndex(lo), i1 = hzToIndex(hi);
    if (!_prevSubband[k]) _prevSubband[k] = new Float32Array(i1 - i0 + 1);

    let flux=0, n=0;
    for (let i=i0,j=0; i<=i1; i++,j++){
      const cur = dataFreq[i]/255, prev = _prevSubband[k][j]||0;
      const d = cur - prev; if (d>0) flux += d;
      _prevSubband[k][j] = cur; n++;
    }
    flux = n ? flux/n : 0;

    const thr = DRUM_THR[k];
    const hit = flux > thr && _kshCooldown[k] <= 0;

    if (hit) {
      features[k] = Math.min(1, features[k] + DRUM_HIT_BOOST);
      _kshCooldown[k] = DRUM_COOLDOWN_MS;
    } else {
      features[k] = Math.max(0, features[k] - DRUM_DECAY);
      _kshCooldown[k] = Math.max(0, _kshCooldown[k] - dt);
    }
  }
}

/* Build 24 log-ish bands with extra resolution 2–10 kHz */
function buildBandEdges(count) {
  const edges = [];
  const lo = 40, hi = 12000;
  for (let i=0;i<=count;i++){
    const t = i/count;
    const bias = 0.55;
    const tb = Math.pow(t, 1 - (bias - 0.5) * 0.8);
    edges.push(lo * Math.pow(hi/lo, tb));
  }
  edges[edges.length-2] *= 1.15;
  edges[edges.length-1] = hi;
  return edges;
}

/* ---------- UI ---------- */
function buildUI() {
  document.getElementById('music-host')?.remove();
  ensureMaterialSymbols();

  const host = mk('div', {
    position:'fixed', right:`${SIZE.leftPad}px`, bottom:'50px', zIndex:'900',
    display:'flex', flexDirection:'column', gap:`${SIZE.gapY}px`,
    color:UI.text, userSelect:'none',
    fontFamily:'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Courier New", monospace',
    pointerEvents:'auto', isolation:'isolate'
  });
  host.id = 'music-host';

  // Hide on mobile
  if (isMobileViewport()) {
    host.style.display = 'none';
  }

  document.body.appendChild(host);

  const column = mk('div', {
    width: `${SIZE.W}px`, display:'flex', flexDirection:'column',
    gap:`${SIZE.gapY}px`, pointerEvents:'none', boxSizing:'border-box'
  });
  host.appendChild(column);

  // --- visualizer ---
  const vizBox = mk('div', { width:'100%', pointerEvents:'none', boxSizing:'border-box' });

  const barsWrap = mk('div', { position:'relative', width:'100%', height:`${SIZE.vizH}px` });
  const bars = [];   // create ONCE
  const caps = [];
  const bandCount = 24;

  const gapsTotal = SIZE.barGap * (bandCount - 1);
  const usable = SIZE.W - gapsTotal;
  const barW = Math.floor(usable / bandCount);
  const remainder = usable - barW * bandCount;

  const minH = 0; // Start at 0 height (hidden until music plays)

  for (let i=0;i<bandCount;i++){
    const extra = (i === bandCount - 1) ? remainder : 0;
    const widthPx = barW + extra;
    const x = i*(barW + SIZE.barGap);

    const bar = mk('div', {
      position:'absolute', bottom:'0', left:`${x}px`, width:`${widthPx}px`,
      height:`${minH}px`, background:UI.white, opacity:'0', pointerEvents:'none'
    });
    const cap = mk('div', {
      position:'absolute', left:`${x}px`, width:`${widthPx}px`, height:'2px',
      background:UI.white, opacity:'0', bottom:'0', pointerEvents:'none' // Start hidden
    });
    barsWrap.appendChild(bar); barsWrap.appendChild(cap);
    bars.push(bar); caps.push(cap);
  }

  vizBox.appendChild(barsWrap);

  // save onto _ui for reuse in render
  _ui.barsWrap = barsWrap;
  _ui.bars = bars;
  _ui.caps = caps;
  _ui.bandEdges = buildBandEdges(bandCount);
  _ui.capsPeak = new Array(bandCount).fill(0);
  _ui.capsHold = new Array(bandCount).fill(0);

  // --- K/S/H meters ---
  const kshWrap = mk('div', {
    display:'grid', gridTemplateColumns:'1fr 1fr 1fr', alignItems:'center',
    gap:'6px', width:'100%', height:`${SIZE.kshH + 4}px`, marginTop:`${SIZE.gapY}px`
  });
  const mkMeter = () => {
    const box = mk('div', { height:`${SIZE.kshH}px`, background:'rgba(255,255,255,0.15)', position:'relative' });
    const fill = mk('div', { height:'100%', width:'0%', background:UI.white, opacity:'0.9' });
    box.appendChild(fill); return { box, fill };
  };
  const k = mkMeter(), s = mkMeter(), h = mkMeter();
  kshWrap.appendChild(k.box); kshWrap.appendChild(s.box); kshWrap.appendChild(h.box);

  vizBox.appendChild(kshWrap);

  // --- hidden file input for upload ---
  const uploadInput = document.createElement('input');
  uploadInput.type = 'file';
  uploadInput.accept = 'audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac';
  uploadInput.multiple = true;
  Object.assign(uploadInput.style, { position: 'absolute', left: '-9999px' });
  document.body.appendChild(uploadInput);

  // --- glass controls container (matches dock pill style) ---
  const ctrlWrap = mk('div', {
    width: '100%', boxSizing: 'border-box',
    display: 'flex', flexDirection: 'column', gap: '8px',
    padding: '8px 10px',
    background: 'rgba(14,17,26,0.45)',
    backdropFilter: 'blur(6px)',
    border: '1px solid rgba(230,232,240,0.14)',
    borderRadius: '10px',
    pointerEvents: 'auto',
  });

  // --- scrub bar (div-based, clean) ---
  const scrubOuter = mk('div', { position: 'relative', width: '100%', height: '2px', cursor: 'pointer' });
  scrubOuter.appendChild(mk('div', {
    position: 'absolute', top: '0', left: '0', width: '100%', height: '100%',
    background: 'rgba(230,232,240,0.18)', borderRadius: '999px',
  }));
  const scrubFill = mk('div', {
    position: 'absolute', top: '0', left: '0', width: '0%', height: '100%',
    background: 'rgba(230,232,240,0.6)', borderRadius: '999px', pointerEvents: 'none',
  });
  scrubOuter.appendChild(scrubFill);
  const prog = document.createElement('input');
  prog.type = 'range'; prog.min = '0'; prog.max = '1'; prog.step = '0.001'; prog.value = '0';
  Object.assign(prog.style, {
    position: 'absolute', top: '-8px', left: '0',
    width: '100%', height: '18px',
    opacity: '0', cursor: 'pointer', margin: '0', padding: '0',
  });
  scrubOuter.appendChild(prog);
  const setScrubFill = () => { scrubFill.style.width = (Number(prog.value) * 100).toFixed(2) + '%'; };
  prog.addEventListener('input', setScrubFill);

  // --- icon buttons (Material Symbols, circle style) ---
  const dotBtn = (title, iconName) => {
    const b = mk('div', {
      width: '20px', height: '20px',
      borderRadius: '50%',
      border: '1px solid rgba(230,232,240,0.35)',
      background: 'transparent',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      cursor: 'pointer', boxSizing: 'border-box',
      userSelect: 'none', flex: '0 0 auto',
      transition: 'border-color 150ms ease, background 150ms ease',
    });
    b.title = title || '';
    b.setAttribute('role', 'button'); b.setAttribute('tabindex', '0');
    const span = document.createElement('span');
    span.className = 'ms-icn';
    span.textContent = iconName;
    b.appendChild(span); b._iconSpan = span;
    b.addEventListener('mouseenter', () => { b.style.borderColor = 'rgba(230,232,240,0.8)'; b.style.background = 'rgba(230,232,240,0.08)'; });
    b.addEventListener('mouseleave', () => { b.style.borderColor = 'rgba(230,232,240,0.35)'; b.style.background = 'transparent'; });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } });
    return b;
  };

  const prevBtn   = dotBtn('Previous', 'arrow_back_ios_new');
  const playBtn   = dotBtn('Play/Pause', 'play_arrow');
  const nextBtn   = dotBtn('Next', 'arrow_forward_ios');
  const vinylBtn  = dotBtn('DJ scrub disc', 'album');
  const uploadBtn = dotBtn('Upload audio', 'upload');

  // title — static "song  artist" (no marquee), truncates with ellipsis
  const titleBox = mk('div', {
    flex: '1 1 0', minWidth: '0',
    overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', position: 'relative',
  });
  const titleInner = mk('div', {
    display: 'block', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
    fontSize: '10px',
    fontFamily: '"DM Mono", ui-monospace, monospace',
  });
  titleBox.appendChild(titleInner);

  // controls row
  const row = mk('div', {
    display: 'flex', alignItems: 'center', gap: '8px',
    width: '100%', boxSizing: 'border-box',
  });
  row.appendChild(prevBtn);
  row.appendChild(playBtn);
  row.appendChild(nextBtn);
  row.appendChild(titleBox);
  row.appendChild(vinylBtn);
  row.appendChild(uploadBtn);

  // --- volume row: [mute icon] [——slider——] (mirrors the scrub bar's style) ---
  const volBtn = dotBtn('Mute / unmute', 'volume_up');
  const volOuter = mk('div', { position: 'relative', flex: '1 1 0', height: '2px', cursor: 'pointer' });
  volOuter.appendChild(mk('div', {
    position: 'absolute', top: '0', left: '0', width: '100%', height: '100%',
    background: 'rgba(230,232,240,0.18)', borderRadius: '999px',
  }));
  const volFill = mk('div', {
    position: 'absolute', top: '0', left: '0', width: '0%', height: '100%',
    background: 'rgba(230,232,240,0.6)', borderRadius: '999px', pointerEvents: 'none',
  });
  volOuter.appendChild(volFill);
  const volInput = document.createElement('input');
  volInput.type = 'range'; volInput.min = '0'; volInput.max = '1'; volInput.step = '0.01'; volInput.value = String(volume);
  volInput.setAttribute('aria-label', 'Volume');
  Object.assign(volInput.style, {
    position: 'absolute', top: '-8px', left: '0',
    width: '100%', height: '18px',
    opacity: '0', cursor: 'pointer', margin: '0', padding: '0',
  });
  volOuter.appendChild(volInput);
  const volRow = mk('div', { display: 'flex', alignItems: 'center', gap: '8px', width: '100%', boxSizing: 'border-box' });
  volRow.appendChild(volBtn);
  volRow.appendChild(volOuter);

  // reflect current volume/mute onto the slider + icon (called by the API too)
  const volIcon = (v, m) => (m || v <= 0) ? 'volume_off' : (v < 0.5 ? 'volume_down' : 'volume_up');
  const updateVol = () => {
    volInput.value = String(volume);
    volFill.style.width = ((muted ? 0 : volume) * 100).toFixed(1) + '%';
    if (volBtn._iconSpan) volBtn._iconSpan.textContent = volIcon(volume, muted);
    volBtn.title = muted ? 'Unmute' : 'Mute';
  };
  _ui.updateVol = updateVol;
  volInput.addEventListener('input', () => { window.__MUSIC_API?.setVolume?.(Number(volInput.value)); });
  volBtn.addEventListener('click', () => window.__MUSIC_API?.toggleMute?.());
  updateVol();   // seed the bar to the default volume

  ctrlWrap.appendChild(scrubOuter);
  ctrlWrap.appendChild(row);
  ctrlWrap.appendChild(volRow);

  // assemble column
  column.appendChild(vizBox);
  column.appendChild(ctrlWrap);

  const kf = document.createElement('style');
  kf.textContent = `@keyframes music-marquee { 0% { transform:translateX(0%); } 100% { transform:translateX(-100%); } }`;
  document.head.appendChild(kf);

  /* ----- wiring ----- */
  const updateTitle = () => {
    const t = currentTrack();
    const title = t ? (t.title || '') : '';
    const artist = t ? (t.artist || '') : '';
    // show "song  artist" (artist greyed) like the playlist rows — no marquee
    titleInner.innerHTML = '';
    if (title) { const s = mk('span', { opacity:'0.9' }); s.textContent = title; titleInner.appendChild(s); }
    if (artist) { const s = mk('span', { opacity:'0.45' }); s.textContent = '  ' + artist; titleInner.appendChild(s); }
    emit('titlechange', { title });
  };
  _ui.updateTitle = updateTitle;

  vinylBtn.addEventListener('click', () => window.__MIDDLE_UI?.toggleVinyl?.());
  uploadBtn.addEventListener('click', () => uploadInput.click());
  uploadInput.addEventListener('change', () => {
    const files = Array.from(uploadInput.files || []);
    if (files.length) window.__MUSIC_API?.addFiles?.(files);
    uploadInput.value = '';
  });

  prevBtn.addEventListener('click', () => {
    if (!playlist.length) return;
    trackIdx = (trackIdx - 1 + playlist.length) % playlist.length;
    loadTrack(isPlaying, updateTitle);
    notifyPlaylist();
  });
  nextBtn.addEventListener('click', () => {
    if (!playlist.length) return;
    trackIdx = (trackIdx + 1) % playlist.length;
    loadTrack(isPlaying, updateTitle);
    notifyPlaylist();
  });
  playBtn.addEventListener('click', async () => {
    await ensureAudioContext();
    if (!playlist.length && !audio.src) return;
    if (audio.paused) {
      await audio.play().catch(()=>{});
      isPlaying = true;
      if (playBtn._iconSpan) playBtn._iconSpan.textContent = 'pause';
    } else {
      audio.pause();
      isPlaying = false;
      if (playBtn._iconSpan) playBtn._iconSpan.textContent = 'play_arrow';
    }
    publishAudioBus();
    emit('state', { playing: isPlaying });
  });

  // scrub sync
  audio.addEventListener('timeupdate', () => {
    if (!audio.duration || isNaN(audio.duration)) return;
    if (!prog.matches(':active')) { prog.value = String(audio.currentTime / audio.duration); setScrubFill(); }
  });
  prog.addEventListener('input', () => {
    if (!audio.duration || isNaN(audio.duration)) return;
    audio.currentTime = clamp01(Number(prog.value)) * audio.duration;
  });

  /* ----- render loop ----- */
  const capsPeak = _ui.capsPeak;
  const capsHold = _ui.capsHold;
  const bandEdges = _ui.bandEdges;
  const barsRef = _ui.bars;
  const capsRef = _ui.caps;
  const PEAK_HOLD_MS = 160;
  const PEAK_FALL = 0.05;

  function frame() {
    if (analyser && !audio.paused && !audio.ended) {
      updateFeatures();
      publishAudioBus();

      for (let i = 0; i < bandEdges.length - 1; i++) {
        const lo = bandEdges[i], hi = bandEdges[i + 1];
        let v = subbandEnergyWeighted(lo, hi);
        const center = Math.sqrt(lo * hi);
        const autoGain = 1 + Math.min(1.0, Math.pow(center / 3200, 0.30));
        v = Math.min(1, v * autoGain);

        const vScaled = Math.min(1, v * VISUALIZER_SCALE);
        const HEADROOM = 0.85;
        const h = Math.round(2 + vScaled * (SIZE.vizH - 6) * HEADROOM);

        barsRef[i].style.height = `${h}px`;
        barsRef[i].style.opacity = String(0.45 + vScaled * 0.5);

        const now = performance.now();
        if (vScaled > capsPeak[i]) { capsPeak[i] = vScaled; capsHold[i] = now + PEAK_HOLD_MS; }
        else if (now > capsHold[i]) { capsPeak[i] = Math.max(0, capsPeak[i] - PEAK_FALL); }

        const capH = Math.round(2 + capsPeak[i] * (SIZE.vizH - 6) * HEADROOM);
        capsRef[i].style.bottom = Math.max(capH - 2, 0) + 'px';
        capsRef[i].style.opacity = '0.85';
      }

      const kW = Math.round(clamp01(features.kick  * VISUALIZER_SCALE) * 100);
      const sW = Math.round(clamp01(features.snare * VISUALIZER_SCALE) * 100);
      const hW = Math.round(clamp01(features.hat   * VISUALIZER_SCALE) * 100);
      k.fill.style.width = `${kW}%`;
      s.fill.style.width = `${sW}%`;
      h.fill.style.width = `${hW}%`;
    } else {
      // idle wave — gentle sine ripple across bars when no music is playing
      const t = performance.now() * 0.001;
      for (let i = 0; i < barsRef.length; i++) {
        const phase = (i / barsRef.length) * Math.PI * 4;
        const wave = 0.5 + 0.5 * Math.sin(t * 0.6 + phase);
        const h = Math.round(1 + wave * (SIZE.vizH * 0.12));
        barsRef[i].style.height = `${h}px`;
        barsRef[i].style.opacity = String(0.12 + wave * 0.10);
        capsRef[i].style.opacity = '0'; // hide caps during idle
      }
      publishAudioBus();
    }
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);

  return { updateTitle, playBtn, host };
}

/* ---------- public init ---------- */
export async function initMusicPlayer() {
  // Remove any existing music host first
  const existing = document.getElementById('music-host');
  if (existing) existing.remove();

  // initialize a default bus so listeners don't fail before audio starts
  publishAudioBus();

  // Mobile guard: disable UI + graph on small viewports (800px and below)
  if (isMobileViewport()) {
    if (window.__AUDIO_BUS) {
      window.__AUDIO_BUS.playing = false;
      window.__AUDIO_BUS.rms = 0;
      window.__AUDIO_BUS.bands.bass = 0;
      window.__AUDIO_BUS.bands.mid = 0;
      window.__AUDIO_BUS.bands.treble = 0;
      window.__AUDIO_BUS.kick = 0;
      window.__AUDIO_BUS.snare = 0;
      window.__AUDIO_BUS.hat = 0;
    }
    window.__AUDIO_DISABLED = true;
    // Still expose a stub API for middleui
    buildAPI(true);
    return; // Don't create UI on mobile
  }

  window.__AUDIO_DISABLED = false;

  audio = document.createElement('audio');
  audio.preload = 'auto';
  audio.crossOrigin = 'anonymous';

  await loadPlaylist();
  const { updateTitle, playBtn } = buildUI();

  if (playlist.length) { loadTrack(false, updateTitle); }

  audio.addEventListener('play', async () => {
    await ensureAudioContext();
    isPlaying = true;
    if (playBtn && playBtn._iconSpan) playBtn._iconSpan.textContent = 'pause';
    publishAudioBus();
    emit('state', { playing: isPlaying });
  });
  audio.addEventListener('pause', () => {
    isPlaying = false;
    if (playBtn && playBtn._iconSpan) playBtn._iconSpan.textContent = 'play_arrow';
    publishAudioBus();
    emit('state', { playing: isPlaying });
  });
  audio.addEventListener('ended', () => {
    if (!playlist.length) return;
    trackIdx = (trackIdx + 1) % playlist.length;
    loadTrack(true, _ui.updateTitle);
    notifyPlaylist();
  });

  window.addEventListener('beforeunload', () => {
    try { cancelAnimationFrame(rafId); } catch {}
    try { audio.pause(); } catch {}
    try { ctx && ctx.close && ctx.close(); } catch {}
    isPlaying = false;
    publishAudioBus();
  });

  buildAPI(false);
}

/* ---------- API & helpers used by middleui ---------- */

function notifyPlaylist(){
  const api = window.__MUSIC_API;
  if (!api) return;
  emit('playlistchange', { items: api.getPlaylist ? api.getPlaylist() : [] });
}

function buildAPI(isStub){
  const api = {
    get isReady(){ return !!audio; },
    get isPlaying(){ return !!isPlaying; },
    play: () => audio?.play?.().catch(()=>{}),
    toggle: async () => {
      await ensureAudioContext();
      if (!audio) return;
      if (audio.paused) { await audio.play().catch(()=>{}); }
      else { audio.pause(); }
    },
    seekTo: (t) => {
      if (!audio || !isFinite(t)) return;
      const d = audio.duration || 0;
      if (d > 0) audio.currentTime = clamp(t, 0, d);
    },
    nudge: (sec) => {
      if (!audio || !isFinite(sec)) return;
      const d = audio.duration || 0;
      if (d > 0) audio.currentTime = clamp((audio.currentTime||0) + sec, 0, d);
    },
    get currentTime(){ return audio?.currentTime || 0; },
    get duration(){ return audio?.duration || 0; },

    // ── Volume / mute (driven by the volume bar in the control pill) ──
    get volume(){ return volume; },
    get muted(){ return muted; },
    setVolume: (v) => {
      volume = Math.max(0, Math.min(1, Number(v) || 0));
      if (volume > 0) muted = false;
      applyGain();
      _ui.updateVol?.();
      emit('volumechange', { volume, muted });
    },
    toggleMute: () => {
      muted = !muted;
      applyGain();
      _ui.updateVol?.();
      emit('volumechange', { volume, muted });
    },

    addFiles: (files=[]) => {
      // append uploaded files to playlist
      const added = [];
      for (const f of files) {
        if (!f || !/audio\//i.test(f.type || '') && !/\.(mp3|wav|ogg|m4a|aac)$/i.test(f.name||'')) continue;
        const url = URL.createObjectURL(f);
        added.push({
          id: crypto.randomUUID?.() || (Date.now() + '_' + Math.random().toString(36).slice(2)),
          title: f.name || 'upload',
          src: url,
          kind: 'file',
          _blob: url
        });
      }
      if (!added.length) return;

      const hadNone = playlist.length === 0;
      playlist.push(...added);

      if (hadNone) {
        trackIdx = 0;
        loadTrack(true, _ui.updateTitle);
      } else {
        // don’t switch track; just notify
        notifyPlaylist();
      }
    },

    setTrackIndex: (i) => {
      if (!playlist.length) return;
      trackIdx = Math.max(0, Math.min(playlist.length-1, i|0));
      loadTrack(true, _ui.updateTitle);
      notifyPlaylist();
    },

    removeAt: (i) => {
      if (i<0 || i>=playlist.length) return;
      const it = playlist[i];
      if (it && it.kind==='file' && it._blob) { try { URL.revokeObjectURL(it._blob); } catch {} }

      const wasPlaying = isPlaying;
      playlist.splice(i, 1);

      if (!playlist.length) {
        trackIdx = 0;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        isPlaying = false;
        publishAudioBus();
        emit('state', { playing: isPlaying });
      } else if (i < trackIdx) {
        // deleted a track before current — shift index, don't reload (track keeps playing)
        trackIdx -= 1;
        _ui.updateTitle?.();
      } else if (i === trackIdx) {
        // deleted the current track — clamp and load next
        trackIdx = Math.min(trackIdx, playlist.length - 1);
        loadTrack(wasPlaying, _ui.updateTitle);
      }
      // i > trackIdx: deleted after current — no change needed

      notifyPlaylist();
    },

    getPlaylist: () => playlist.map(({id,title,src,artist}) => ({ id, title, src, artist })),
    getCurrentIndex: () => trackIdx,   // which row is current → playlist highlights it (accent) by index

    // Load an ordered list of tracks (e.g. a whole album's song previews) as the
    // queue and play from the top. music.js already auto-advances on 'ended', so
    // it walks the album in order; the playlist panel lists every song and each
    // row is individually clickable (setTrackIndex) to hear one on its own.
    setQueue: async (tracks, autoplay = true) => {
      if (!tracks || !tracks.length) return;
      await ensureAudioContext();
      playlist = tracks.slice(0, MAX_QUEUE).map((t, i) => ({
        id: t.id || ('cd_' + i),
        title: t.title || ('track ' + (i + 1)),
        src: t.src, kind: 'net', artist: t.artist || ''
      }));
      trackIdx = 0;
      loadTrack(false, _ui.updateTitle);
      notifyPlaylist();
      if (autoplay) {
        const go = () => audio.play().catch(() => {});
        if (ctx.state === 'suspended') ctx.resume().then(go); else go();
      }
    },

    // Append a whole album's tracks to the END of the playlist (the CD "add to
    // queue" gesture). Unlike setQueue (which replaces), this stacks behind what's
    // already queued so you can build a multi-album preview list. Auto-starts only
    // when the playlist was empty; dedupes by src; stops at the MAX_QUEUE cap.
    // Returns the number of tracks actually added.
    appendQueue: async (tracks, autoplayIfEmpty = true) => {
      if (!Array.isArray(tracks) || !tracks.length) return 0;
      await ensureAudioContext();
      const wasEmpty = playlist.length === 0;
      let added = 0;
      for (const t of tracks) {
        if (!t || !t.src) continue;
        if (playlist.some(p => p.src === t.src)) continue;  // dedupe
        if (playlist.length >= MAX_QUEUE) evictOldest();    // ROLLING: full → drop the top, keep appending
        playlist.push({
          id: t.id || ('net_' + Date.now() + '_' + (added) + '_' + Math.random().toString(36).slice(2)),
          title: t.title || 'track', src: t.src, kind: 'net', artist: t.artist || ''
        });
        added++;
      }
      if (added && wasEmpty) {
        trackIdx = 0;
        loadTrack(autoplayIfEmpty, _ui.updateTitle);    // play (or prime paused) the first
      }
      notifyPlaylist();
      return added;
    },

    // Append a SINGLE net track to the playlist (vs setQueue's whole-album load).
    // Used by the review tracklist's per-song "add" — clicking one song adds just
    // that song to the bottom of the preview queue (the panel). Dedupes by src:
    // clicking a song that's already queued jumps to it instead of duplicating.
    // Rolling: once the queue hits MAX_QUEUE, adding a new song drops the oldest
    // (top) and appends the new one at the bottom.
    addTrack: async (track, autoplay = true) => {
      if (!track || !track.src) return;
      await ensureAudioContext();
      let at = playlist.findIndex(t => t.src === track.src);
      if (at < 0) {
        if (playlist.length >= MAX_QUEUE) evictOldest();   // full → drop the top
        playlist.push({
          id: track.id || ('net_' + Date.now() + '_' + Math.random().toString(36).slice(2)),
          title: track.title || 'track', src: track.src, kind: 'net', artist: track.artist || ''
        });
        at = playlist.length - 1;
      }
      if (autoplay) {
        trackIdx = at;
        loadTrack(true, _ui.updateTitle);     // loadTrack emits titlechange + plays
      } else if (playlist.length === 1) {
        trackIdx = 0;
        loadTrack(false, _ui.updateTitle);    // prime the first track, paused
      }
      notifyPlaylist();
    },

    // Play an arbitrary URL as a one-off track (e.g. the bento CD's album
    // preview). Routes through THIS single audio element so the transport /
    // pause button controls it — no second audio graph fighting the player.
    playURL: async (url, title) => {
      if (!url) return;
      await ensureAudioContext();
      const track = { id: '__cd__', title: title || 'preview', src: url, kind: 'net' };
      const at = playlist.findIndex(t => t.id === '__cd__');
      if (at >= 0) playlist.splice(at, 1, track); else playlist.unshift(track);
      trackIdx = playlist.findIndex(t => t.id === '__cd__');
      audio.src = url; audio.load();
      const go = () => audio.play().catch(()=>{});
      if (ctx.state === 'suspended') ctx.resume().then(go); else go();
      _ui.updateTitle?.();
      emit('titlechange', { title: track.title });
      notifyPlaylist();
    },

    // Live stream injection (radio mode)
    setStream: async (url, title) => {
      await ensureAudioContext();
      // Inject / replace a 'stream' slot at front of playlist
      const track = { id: '__radio__', title: title || 'Live Radio', src: url, kind: 'stream' };
      const idx = playlist.findIndex(t => t.id === '__radio__');
      if (idx >= 0) playlist.splice(idx, 1, track); else playlist.unshift(track);
      trackIdx = 0;
      audio.src = url;
      audio.load();
      const go = () => audio.play().catch(() => {});
      if (ctx.state === 'suspended') ctx.resume().then(go); else go();
      _ui.updateTitle?.();
      emit('titlechange', { title: track.title });
    },

    stopStream: () => {
      const idx = playlist.findIndex(t => t.id === '__radio__');
      if (idx < 0) return;
      playlist.splice(idx, 1);
      trackIdx = Math.max(0, Math.min(trackIdx, playlist.length - 1));
      if (playlist.length) {
        loadTrack(false, _ui.updateTitle);
        emit('titlechange', { title: currentTrack()?.title || '' });
      } else {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        isPlaying = false;
        emit('titlechange', { title: '' });
      }
    },

    on, off,
    _emit: emit
  };
  window.__MUSIC_API = api;
}

/* ---------- default export ---------- */
export default initMusicPlayer;
