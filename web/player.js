/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — the one player (bottom bar)
   ═══════════════════════════════════════════════════════════════════════════
   Every preview on the site goes through here: Swipe's CD, an album page's
   tracklist, the review page. Two <audio> decks (for the autofade crossfade),
   each deck → its fader → analyser → gain → out, so the wave in the bar is MEASURED loudness (Swipe's ribbon) and the
   volume slider is a GainNode. Deezer's preview CDN is CORS-open, which is
   what lets the analyser read it (crossOrigin = 'anonymous').
   A queue is a list of tracks { title, artist, preview, id, key, image }.
   When a preview ends the next song in the queue plays; past the last one
   'sd:queue-end' fires (Swipe uses it to move on to the next album).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD;
  /* TWO DECKS, so a song can fade out while the next fades in. `audio` is
     always the live deck; the other is idle or still fading the last song out. */
  const mk = () => { const a = new Audio(); a.crossOrigin = 'anonymous'; a.preload = 'auto'; return a; };
  const decks = [{ el: mk() }, { el: mk() }];
  let live = decks[0], audio = live.el;

  let ctx = null, an = null, gain = null, buf = null, switching = false;
  const P = SD.player = { queue: [], i: -1, get audio() { return audio; }, playing: false, vol: SD.load('vol', 0.35), muted: false, fade: SD.load('fade', 3) };

  function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      an = ctx.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.6;
      gain = ctx.createGain(); gain.gain.value = P.muted ? 0 : P.vol;
      decks.forEach(d => {
        d.fader = ctx.createGain(); d.fader.gain.value = d === live ? 1 : 0;
        ctx.createMediaElementSource(d.el).connect(d.fader); d.fader.connect(an);
      });
      an.connect(gain); gain.connect(ctx.destination);
      buf = new Uint8Array(an.fftSize);
    } catch (e) { ctx = null; decks.forEach(d => { d.fader = null; d.el.volume = P.vol; }); }
  }
  P.wake = wake;
  function applyVol() { if (gain) gain.gain.value = P.muted ? 0 : P.vol; else decks.forEach(d => { d.el.volume = (P.muted ? 0 : P.vol) * (d.lvl == null ? 1 : d.lvl); }); }

  /* Ramp one deck's level to `to` over `secs` (a GainNode ramp; plain volume steps without Web Audio). */
  function ramp(d, to, secs) {
    clearInterval(d.iv);
    if (d.fader) {
      const g = d.fader.gain, now = ctx.currentTime;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
      if (secs > 0) g.linearRampToValueAtTime(to, now + secs); else g.setValueAtTime(to, now);
    } else {
      const from = d.lvl == null ? 1 : d.lvl, t0 = performance.now();
      const step = () => { const k = secs > 0 ? Math.min(1, (performance.now() - t0) / (secs * 1000)) : 1; d.lvl = from + (to - from) * k; d.el.volume = (P.muted ? 0 : P.vol) * d.lvl; if (k >= 1) clearInterval(d.iv); };
      step(); if (secs > 0) d.iv = setInterval(step, 40);
    }
  }
  /* The live deck steps aside: it fades out over `secs`, then stops, and the
     other deck becomes live (for the next song). */
  function retire(secs) {
    const out = live, other = decks[0] === live ? decks[1] : decks[0];
    hush(other);
    out.leaving = true;
    ramp(out, 0, secs);
    clearTimeout(out.to);
    out.to = setTimeout(() => hush(out), secs * 1000 + 60);
    live = other; audio = other.el;
  }
  function hush(d) { clearTimeout(d.to); clearInterval(d.iv); d.leaving = false; d.el.pause(); if (d.fader) d.fader.gain.cancelScheduledValues(0), d.fader.gain.value = 0; else d.lvl = 0; }

  /* AUTOFADE (0–6 s, 3 by default): that many seconds before a preview ends the
     next song starts underneath it — the old one fades out as the new one fades in. */
  let crossing = false;
  function watchEnd() {
    const n = +P.fade || 0;
    if (!n || crossing || !P.playing || audio.paused || !audio.duration) return;
    if (audio.duration - audio.currentTime <= n) {
      crossing = true;
      retire(Math.max(0.1, audio.duration - audio.currentTime));
      P.next();
      crossing = false;
    }
  }
  decks.forEach(d => d.el.addEventListener('timeupdate', () => { if (d === live) watchEnd(); }));

  const cur = () => P.queue[P.i] || null;
  P.current = cur;
  function emit() { document.dispatchEvent(new CustomEvent('sd:player', { detail: { track: cur(), playing: P.playing, i: P.i } })); paintBar(); }

  P.setQueue = function (tracks, i, opts) {
    P.queue = tracks.filter(t => t && t.preview);
    const want = tracks[i || 0];
    P.i = Math.max(0, P.queue.indexOf(want));
    P.source = (opts && opts.source) || null;
    load(true);
  };
  P.playOne = function (t, ctxTracks, source) {
    const list = (ctxTracks || [t]).filter(x => x.preview);
    P.setQueue(list, list.indexOf(t), { source });
  };
  P.isCurrent = t => { const c = cur(); return !!(c && t && c.id === t.id && c.preview); };

  function load(autoplay) {
    const t = cur();
    if (!t) { P.playing = false; emit(); return; }
    wake();
    // a song still playing on the live deck fades out underneath the new one: a full
    // autofade-length crossfade between songs of the same album, a quick one (≤0.6 s) to another album
    if (!audio.paused && audio.src) {
      const was = live.t, same = !!(was && was.key && was.key === t.key);
      retire(same ? (+P.fade || 0) : Math.min(+P.fade || 0, 0.6));
    }
    live.t = t;
    switching = true;
    const n = +P.fade || 0;
    ramp(live, n ? 0 : 1, 0);
    audio.src = t.preview;
    if (n) ramp(live, 1, n);
    if (autoplay) P.play(); else emit();
  }
  P.play = function () {
    wake();
    if (!cur()) return;
    const pr = audio.play();
    P.playing = true;
    if (pr && pr.catch) pr.catch(() => { P.playing = false; emit(); });
    emit();
  };
  const hushLeaving = () => decks.forEach(d => { if (d.leaving) hush(d); });
  P.pause = function () { hushLeaving(); audio.pause(); P.playing = false; emit(); };
  P.toggle = function () { if (!cur()) return; if (P.playing) P.pause(); else P.play(); };
  P.next = function () {
    if (P.i < P.queue.length - 1) { P.i++; load(true); }
    else document.dispatchEvent(new CustomEvent('sd:queue-end', { detail: { source: P.source } }));
  };
  P.prev = function () {
    if (audio.currentTime > 3 || P.i <= 0) { audio.currentTime = 0; return; }
    P.i--; load(true);
  };
  P.stop = function () { hushLeaving(); audio.pause(); P.playing = false; emit(); };

  decks.forEach(d => {
    const el = d.el, isLive = () => d === live;
    el.addEventListener('ended', () => { if (isLive()) P.next(); });
    el.addEventListener('error', () => { if (isLive() && el.getAttribute('src') && cur()) { SD.toast('That preview would not load — skipping'); setTimeout(() => P.next(), 400); } });
    el.addEventListener('playing', () => { if (isLive()) switching = false; });
    // a pause from outside (media keys, the OS) — not the one a src swap fires
    el.addEventListener('pause', () => { if (isLive() && !switching && P.playing && !el.ended) { P.playing = false; emit(); } });
  });

  /* ── the bar ───────────────────────────────────────────────────────────── */
  const bar = document.getElementById('player');
  function paintBar() {
    if (!bar) return;
    const t = cur();
    bar.classList.toggle('is-playing', P.playing);
    bar.classList.toggle('has-track', !!t);
    const img = bar.querySelector('.pb-art img');
    if (t) {
      if (img.getAttribute('src') !== t.image) img.src = t.image || '';
      bar.querySelector('.pb-song').textContent = t.title;
      bar.querySelector('.pb-sub').innerHTML = `<a href="${SD.esc(t.key ? '#/album/' + encodeURIComponent(t.key) : '#/discover')}">${SD.esc(t.album || '')}</a> · <a href="${SD.esc(SD.artistHref(t.artist))}"><b>${SD.esc(t.artist || '')}</b></a>`;
      document.documentElement.style.setProperty('--np-accent', t.accent || 'var(--gold)');
    }
    bar.querySelector('.pb-play').setAttribute('aria-label', P.playing ? 'Pause' : 'Play');
  }
  P.setAccent = function (key, accent) { P.queue.forEach(t => { if (t.key === key) t.accent = accent; }); paintBar(); };

  const vol = document.getElementById('vol');
  if (vol) {
    vol.value = P.vol;
    vol.style.setProperty('--v', P.vol * 100 + '%');
    vol.addEventListener('input', () => {
      P.vol = +vol.value; P.muted = false; applyVol(); SD.save('vol', P.vol);
      vol.style.setProperty('--v', P.vol * 100 + '%'); bar.classList.remove('is-muted');
    });
  }
  P.toggleMute = function () { P.muted = !P.muted; applyVol(); bar.classList.toggle('is-muted', P.muted); };

  /* Autofade slider (0–6 s, starts at 3 in the middle). */
  const fd = document.getElementById('fade'), fdv = document.getElementById('fadeV');
  if (fd) {
    const paint = () => { fd.style.setProperty('--v', P.fade / 6 * 100 + '%'); if (fdv) fdv.textContent = P.fade ? P.fade + 's' : 'Off'; };
    fd.value = P.fade; paint();
    fd.addEventListener('input', () => { P.fade = +fd.value; SD.save('fade', P.fade); paint(); });
  }

  /* The scrubber: a plain bar — fill, knob, click or drag to seek. */
  const sb = document.getElementById('scrub');
  function draw() {
    requestAnimationFrame(draw);
    if (!sb) return;
    const dur = audio.duration || 30, frac = Math.min(1, (audio.currentTime || 0) / dur);
    if (!sb._drag) sb.style.setProperty('--p', (frac * 100).toFixed(2) + '%');
    const cu = bar.querySelector('.pb-cur'), du = bar.querySelector('.pb-dur');
    if (cu) cu.textContent = SD.fmtT(audio.currentTime || 0);
    if (du) du.textContent = SD.fmtT(audio.duration || 30);
    if (P.playing) watchEnd();
  }
  requestAnimationFrame(draw);
  if (sb) {
    const at = e => { const r = sb.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
    sb.addEventListener('pointerdown', e => {
      if (!cur() || !audio.duration) return;
      sb._drag = true; sb.classList.add('drag'); sb.setPointerCapture && sb.setPointerCapture(e.pointerId);
      sb.style.setProperty('--p', at(e) * 100 + '%');
    });
    sb.addEventListener('pointermove', e => { if (sb._drag) sb.style.setProperty('--p', at(e) * 100 + '%'); });
    const end = e => { if (!sb._drag) return; sb._drag = false; sb.classList.remove('drag'); if (audio.duration) audio.currentTime = at(e) * audio.duration; };
    sb.addEventListener('pointerup', end);
    sb.addEventListener('pointercancel', () => { sb._drag = false; sb.classList.remove('drag'); });
    sb.addEventListener('keydown', e => {
      if (!audio.duration) return;
      if (e.key === 'ArrowRight') { audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); e.preventDefault(); e.stopPropagation(); }
      if (e.key === 'ArrowLeft') { audio.currentTime = Math.max(0, audio.currentTime - 5); e.preventDefault(); e.stopPropagation(); }
    });
  }
})();
