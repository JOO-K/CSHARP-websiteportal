// The laptop on the blue side table: a little retro desktop ("slayOS", an original early-2000s pastiche)
// with five programs: Notes archive, Photo book, Forum, Shop, Singles.
//   init({ getNotes, getProfiles, paper, onOpen, onClose })  ·  open()  ·  close()  ·  isOpen()
// Everything is drawn in CSS / inline SVG / canvas. Pictures of her come from Deezer only (JSONP, like the
// jukebox). The Singles listings use the photos in ../dating/; the replies' faces are procedural cartoon portraits. Nothing runs while the laptop is shut.
import { DZ_QUOTES } from './reviews-data.js';

const ARTIST_ID = 50452132, ARTIST = 'Slayyyter', FALLBACK_ALBUM = 'WOR$T GIRL IN AMERICA';
const LOGO = new URL('../tex/slayyyter-logo.png', import.meta.url).href;
const SW = 1000, SH = 625, TB = 30;                       // the screen's own pixel size; the whole thing is scaled to fit

// ------------------------------------------------------------------ Deezer (JSONP, spaced out, cached) — same as jukebox.js
let cbN = 0, nextAt = 0;
const cache = new Map();
function jsonp(url, timeout = 8000) {
  return new Promise((res, rej) => {
    const name = '__lt' + (cbN++), s = document.createElement('script');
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
function albums() {
  return dz('artist/' + ARTIST_ID + '/albums?limit=100').then(r => {
    const seen = new Set();
    return ((r && r.data) || []).filter(a => { const k = a.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(a => ({ id: a.id, title: a.title, type: a.record_type, year: (a.release_date || '').slice(0, 4), date: a.release_date || '', cover: a.cover_medium, coverBig: a.cover_big }))
      .sort((a, b) => b.date.localeCompare(a.date));
  });
}

// ------------------------------------------------------------------ reviews: the app's placeholder generator (app.js dzReviews), as in jukebox.js
const DZ_NAMES = [['echoplex', 'EP'], ['staticfog', 'SF'], ['velvetblast', 'VB'], ['noisegate', 'NG'], ['dustpan', 'DP'], ['kira.wav', 'KW'], ['vxblank', 'VX'],
  ['worstgirlfan', 'WG'], ['cd_binder', 'CB'], ['modem_noise', 'MN'], ['troubled_tape', 'TT'], ['stl_starlet', 'SS'], ['dollarsign99', 'D9']];
const DZ_GRADS = ['linear-gradient(135deg,#e05a6b,#8a2f52)', 'linear-gradient(135deg,#2f7fe0,#1c3f8a)', 'linear-gradient(135deg,#3fae7a,#1d6b4a)', 'linear-gradient(135deg,#b06ae0,#5f2f8a)', 'linear-gradient(135deg,#e0a53f,#8a5f1d)', 'linear-gradient(135deg,#e05aa8,#8a2f6b)', 'linear-gradient(135deg,#4fc3d0,#1d6b7a)'];
function dzSeed() { let h = 0; for (let i = 0; i < arguments.length; i++) { const p = String(arguments[i]); for (let j = 0; j < p.length; j++) h = (h * 131 + p.charCodeAt(j)) & 0x7FFFFFFF; } return h; }
function dzReviews(title, rating, count = 5) {
  const idxs = [], used = {};
  for (let i = 0; i < 40 && idxs.length < count; i++) { const k = dzSeed(title, i) % DZ_QUOTES.length; if (!used[k]) { used[k] = 1; idxs.push(k); } }
  const scale = rating >= 4.4 ? [5, 4.5, 4, 5, 4.5] : [4.5, 4, 4, 3.5, 4.5];
  return idxs.map((pi, k) => { const u = dzSeed(title, 'u', k) % DZ_NAMES.length; return { name: DZ_NAMES[u][0], init: DZ_NAMES[u][1], grad: DZ_GRADS[u % DZ_GRADS.length], rating: scale[k % scale.length], text: DZ_QUOTES[pi], ago: 1 + dzSeed(title, 'd', k) % 26 }; });
}

// ------------------------------------------------------------------ small helpers
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shade(hex, amt) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, v + amt)); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }

const ICON = {
  notes: '<svg viewBox="0 0 32 32"><path d="M5 4h22v17l-7 7H5z" fill="#ffe45c" stroke="#8a6d00"/><path d="M27 21h-7v7z" fill="#d9b92c" stroke="#8a6d00"/><path d="M9 10h14M9 14h14M9 18h8" stroke="#8a6d00" stroke-width="1.4" fill="none"/></svg>',
  photos: '<svg viewBox="0 0 32 32"><rect x="8" y="3" width="20" height="23" rx="1" fill="#f4efe6" stroke="#555" transform="rotate(8 18 14)"/><rect x="4" y="5" width="20" height="23" rx="1" fill="#fff" stroke="#555"/><rect x="6.5" y="7.5" width="15" height="14" fill="#ff8fc4"/><circle cx="11" cy="12" r="2" fill="#fff6"/><path d="M6.5 21.5l5-6 4 4 2-2 4 4z" fill="#e0182d"/></svg>',
  forum: '<svg viewBox="0 0 32 32"><path d="M12 5h16a2 2 0 012 2v10a2 2 0 01-2 2h-2v5l-6-5h-8a2 2 0 01-2-2V7a2 2 0 012-2z" fill="#9ad8ff" stroke="#1c4f8a"/><path d="M4 10h14a2 2 0 012 2v9a2 2 0 01-2 2h-7l-6 5v-5H4a2 2 0 01-2-2v-9a2 2 0 012-2z" fill="#fff" stroke="#1c4f8a"/><path d="M6 15h10M6 19h7" stroke="#1c4f8a" stroke-width="1.5" fill="none"/></svg>',
  shop: '<svg viewBox="0 0 32 32"><path d="M6 11h20l-2 18H8z" fill="#e0182d" stroke="#7a0a15"/><path d="M11 13V9a5 5 0 0110 0v4" fill="none" stroke="#7a0a15" stroke-width="2"/><circle cx="16" cy="20" r="5" fill="#fff"/><path d="M18.2 18.3c-.4-.9-1.2-1.3-2.2-1.3-1.2 0-2 .6-2 1.5 0 2 4.3 1 4.3 3 0 .9-.9 1.5-2.2 1.5-1.1 0-2-.5-2.4-1.400M16 16v8" fill="none" stroke="#e0182d" stroke-width="1.2"/></svg>',
  singles: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#5aa0ee" stroke="#143f8a"/><path d="M3 16h26M16 3c-6 4-6 22 0 26M16 3c6 4 6 22 0 26" fill="none" stroke="#143f8a"/><path d="M16 25c-7-5-9-8-9-11a4.5 4.5 0 019-1.5 4.5 4.5 0 019 1.500c0 3-2 6-9 11z" fill="#ff4f9a" stroke="#8a0f4a"/></svg>',
  power: '<svg viewBox="0 0 32 32"><rect x="3" y="3" width="26" height="26" rx="5" fill="#d8482b" stroke="#fff"/><path d="M16 8v8M11 11a7 7 0 1010 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>'
};

// ------------------------------------------------------------------ styles
const CSS = `
#lt { position: fixed; inset: 0; z-index: 9; display: none; place-items: center; background: rgba(6,6,8,.74); backdrop-filter: blur(6px); font: 11px/1.35 Tahoma, Verdana, 'DM Sans', sans-serif; color: #000; outline: none; user-select: none; -webkit-user-select: none; }
#lt.on { display: grid; }
#lt, #lt * { box-sizing: border-box; }
#lt button { font: inherit; color: inherit; cursor: pointer; margin: 0; }
#lt svg { display: block; width: 100%; height: 100%; }
#lt .off { display: none !important; }
.lt-lap { position: relative; border-radius: 16px; background: linear-gradient(#34343a, #17171a 60%, #0d0d0f); box-shadow: 0 30px 90px rgba(0,0,0,.7), inset 0 1px 0 rgba(255,255,255,.18), inset 0 0 0 1px #000; }
.lt-scr { position: absolute; left: 20px; top: 22px; width: ${SW}px; height: ${SH}px; transform-origin: 0 0; overflow: hidden; background: #000; border-radius: 2px; box-shadow: 0 0 0 2px #050506; }
.lt-brand { position: absolute; left: 0; right: 0; bottom: 9px; text-align: center; color: #8d8d96; font: 700 11px/1 Tahoma, Verdana, sans-serif; letter-spacing: .3em; pointer-events: none; }
.lt-bx, .lt-pw { position: absolute; border: 0; background: none; color: #a9a9b3 !important; display: grid; place-items: center; padding: 0; }
.lt-bx { right: 8px; top: 1px; width: 22px; height: 20px; font-size: 17px !important; line-height: 1; } .lt-bx:hover, .lt-pw:hover { color: #fff !important; }
.lt-pw { right: 20px; bottom: 5px; height: 22px; padding: 0 4px; gap: 6px; grid-auto-flow: column; font-size: 10px !important; letter-spacing: .08em; }
.lt-pw i { width: 9px; height: 9px; border-radius: 50%; background: #58e06a; box-shadow: 0 0 6px #58e06a; }
/* desktop */
.lt-desk { position: absolute; inset: 0 0 ${TB}px 0; overflow: hidden;
  background: radial-gradient(120% 70% at 78% 118%, #7a0a15 0 49.8%, transparent 50%), radial-gradient(110% 80% at 12% 128%, #e0182d 0 49.8%, transparent 50%), radial-gradient(circle at 74% 30%, #fff6e2 0 7%, #ffd9ea 7.2% 9%, transparent 9.2%), linear-gradient(#ff5fa8, #ff8fc4 45%, #ffe9d2 78%); }
.lt-desk::before { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(0deg, rgba(255,255,255,.07) 0 2px, transparent 2px 22px); mask: linear-gradient(transparent 55%, #000); -webkit-mask: linear-gradient(transparent 55%, #000); }
.lt-wm { position: absolute; right: 26px; bottom: 16px; display: flex; align-items: center; gap: 8px; color: #fff; font: 700 italic 26px/1 Tahoma, Verdana, sans-serif; text-shadow: 0 2px 6px rgba(80,0,20,.5); opacity: .9; pointer-events: none; }
.lt-wm img { width: 34px; height: 34px; background: #fff; border-radius: 50%; } .lt-wm small { font: 400 10px/1 Tahoma, sans-serif; opacity: .85; display: block; margin-top: 3px; letter-spacing: .04em; }
.lt-icons { position: absolute; left: 10px; top: 10px; display: flex; flex-direction: column; gap: 6px; }
.lt-ic { width: 78px; padding: 5px 2px 4px; border: 1px solid transparent; background: none; display: flex; flex-direction: column; align-items: center; gap: 4px; color: #fff !important; text-shadow: 0 1px 2px #000, 0 0 3px #000; text-align: center; border-radius: 2px; outline: none; }
.lt-ic span { width: 36px; height: 36px; filter: drop-shadow(0 2px 2px rgba(0,0,0,.4)); } .lt-ic b { font-weight: 400; padding: 1px 3px; }
.lt-ic.sel { border: 1px dotted #fff; } .lt-ic.sel b { background: #0b61ff; text-shadow: none; }
/* taskbar */
.lt-bar { position: absolute; left: 0; right: 0; bottom: 0; height: ${TB}px; display: flex; align-items: stretch; background: linear-gradient(#3f8bf0, #245edb 9%, #2157d7 80%, #1941a5); border-top: 1px solid #0c3aa8; z-index: 9000; }
.lt-start { border: 0; padding: 0 22px 2px 8px; display: flex; align-items: center; gap: 6px; color: #fff !important; font: 700 italic 15px/1 Tahoma, Verdana, sans-serif !important; text-shadow: 1px 1px 1px #0b3b0b; background: linear-gradient(#5fbf5f, #3c9a3c 12%, #2f8a2f 70%, #267326); border-radius: 0 14px 14px 0; box-shadow: inset 0 1px 0 #9be29b, 2px 0 4px rgba(0,0,0,.35); }
.lt-start img { width: 19px; height: 19px; background: #fff; border-radius: 50%; } .lt-start:hover, .lt-start.on { filter: brightness(1.12); } .lt-start.on { box-shadow: inset 0 2px 5px #0a3d0a; }
.lt-tasks { flex: 1; min-width: 0; display: flex; align-items: center; gap: 3px; padding: 0 6px; }
.lt-task { flex: 0 1 150px; min-width: 0; height: 22px; border: 0; border-radius: 3px; padding: 0 8px 0 5px; display: flex; align-items: center; gap: 5px; color: #fff !important; background: linear-gradient(#5a9cf5, #3a80ea); box-shadow: inset 0 1px 0 #8fc0ff, inset 0 0 0 1px #1f55c0; white-space: nowrap; overflow: hidden; }
.lt-task span { width: 15px; height: 15px; flex: 0 0 auto; } .lt-task b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; }
.lt-task.act { background: linear-gradient(#1a48a8, #2459c9); box-shadow: inset 0 2px 4px #0c2f80; font-weight: 700; }
.lt-tray { display: flex; align-items: center; gap: 8px; padding: 0 12px; color: #fff; background: linear-gradient(#1fb0f2, #0f8ee0 10%, #0f7fd0); border-left: 1px solid #0c3aa8; box-shadow: inset 1px 0 0 #5fd0ff; }
.lt-tray i { width: 12px; height: 12px; border-radius: 50%; background: #ff8fc4; border: 2px solid #fff; }
/* start menu */
.lt-menu { position: absolute; left: 0; bottom: ${TB}px; width: 250px; z-index: 9100; background: #fff; border: 2px solid #1b55c8; border-bottom: 0; border-radius: 8px 8px 0 0; overflow: hidden; box-shadow: 3px -2px 12px rgba(0,0,0,.4); }
.lt-mh { display: flex; align-items: center; gap: 9px; padding: 9px 10px; color: #fff; font-weight: 700; font-size: 13px; background: linear-gradient(#2a6fe0, #1b55c8); border-bottom: 2px solid #f29a3a; }
.lt-mh img { width: 34px; height: 34px; border-radius: 4px; background: #fff; border: 2px solid #cfe0ff; }
.lt-mi { width: 100%; border: 0; background: none; display: flex; align-items: center; gap: 9px; padding: 6px 10px; text-align: left; } .lt-mi span { width: 24px; height: 24px; flex: 0 0 auto; } .lt-mi small { display: block; color: #777; font-size: 10px; }
.lt-mi:hover { background: #2f6fd8; color: #fff !important; } .lt-mi:hover small { color: #dbe8ff; }
.lt-mf { display: flex; justify-content: flex-end; padding: 5px 8px; background: linear-gradient(#3f8bf0, #245edb); } .lt-mf .lt-mi { width: auto; color: #fff !important; padding: 3px 8px; border-radius: 3px; }
/* windows */
.lt-win { position: absolute; display: flex; flex-direction: column; min-width: 240px; background: #ece9d8; border: 3px solid #0b53d6; border-top: 0; border-radius: 8px 8px 0 0; box-shadow: 3px 5px 16px rgba(0,0,0,.45); }
.lt-win.max { left: 0 !important; top: 0 !important; width: 100% !important; height: 100% !important; border-radius: 0; }
.lt-tt { flex: 0 0 auto; height: 27px; margin: 0 -3px; padding: 0 5px 0 7px; display: flex; align-items: center; gap: 6px; color: #fff; border-radius: 8px 8px 0 0; cursor: default; touch-action: none;
  background: linear-gradient(#0a5fe0, #3d90f5 8%, #0d5ad8 20%, #0a50cc 78%, #0941ad); }
.lt-win.max .lt-tt { border-radius: 0; }
.lt-win:not(.act) { border-color: #7d96d2; } .lt-win:not(.act) .lt-tt { background: linear-gradient(#7d96d2, #9db1e2 8%, #8098d4 30%, #7389c8); }
.lt-tt span { width: 16px; height: 16px; flex: 0 0 auto; } .lt-tt b { flex: 1; min-width: 0; font-size: 12px; text-shadow: 1px 1px 1px #0a2a7a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lt-tb { width: 21px; height: 21px; border: 1px solid #fff; border-radius: 3px; padding: 0; display: grid; place-items: center; color: #fff !important; font: 700 12px/1 Verdana, sans-serif !important; background: linear-gradient(135deg, #4d8df5, #1d57d0); }
.lt-tb.x { background: linear-gradient(135deg, #f08a6c, #d23a17 55%, #b52a0c); font-size: 13px !important; } .lt-tb:hover { filter: brightness(1.18); }
.lt-body { flex: 1; min-height: 0; overflow: auto; background: #fff; border: 1px solid #9a9a8a; margin: 3px; position: relative; scrollbar-width: thin; user-select: text; -webkit-user-select: text; }
.lt-sb { flex: 0 0 auto; height: 20px; margin: 0 3px 3px; padding: 0 6px; display: flex; align-items: center; gap: 10px; border: 1px solid; border-color: #9a9a8a #fff #fff #9a9a8a; color: #333; white-space: nowrap; overflow: hidden; }
#lt .lt-btn { color: #000; }
.lt-btn { border: 1px solid #003c74; border-radius: 3px; padding: 3px 12px; background: linear-gradient(#fff, #ece9d8 85%, #d6d0c0); min-width: 68px; } .lt-btn:hover { box-shadow: inset 0 0 0 2px #f8b636; } .lt-btn:disabled { opacity: .5; cursor: default; box-shadow: none; }
.lt-msg { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 10px; text-align: center; color: #555; padding: 20px; font-size: 12px; }
.lt-mock { display: inline-block; padding: 1px 6px; border-radius: 9px; background: #fff3b0; border: 1px solid #c9a400; color: #6b5600; font-size: 10px; white-space: nowrap; }
.lt-shade { position: absolute; inset: 0 0 ${TB}px 0; z-index: 9500; display: grid; place-items: center; background: rgba(0,0,0,.08); }
.lt-dlg { position: static; width: 330px; } .lt-dlg .lt-dm { display: flex; gap: 12px; align-items: center; padding: 16px 14px 10px; font-size: 12px; } .lt-dlg .lt-dm img { width: 34px; height: 34px; flex: 0 0 auto; } .lt-dlg .lt-df { text-align: center; padding: 4px 0 12px; }
/* notes */
.nt-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 14px; padding: 16px; background: #c9a57a repeating-linear-gradient(45deg, rgba(0,0,0,.04) 0 3px, transparent 3px 7px); min-height: 100%; align-content: start; }
.nt { aspect-ratio: 1; padding: 12px 9px 8px; font: 500 12px/1.3 'DM Sans', Verdana, sans-serif; color: #2a2418; box-shadow: 1px 3px 6px rgba(0,0,0,.35); overflow: hidden; overflow-wrap: anywhere; white-space: pre-wrap; position: relative; }
.nt::before { content: ''; position: absolute; left: 30%; right: 30%; top: -4px; height: 12px; background: rgba(255,255,255,.55); transform: rotate(-2deg); }
/* photo book */
.pb { position: absolute; inset: 0; display: flex; flex-direction: column; background: #3b2a2a radial-gradient(circle at 50% 30%, #6a4040, #2a1a1c); }
.pb-main { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; gap: 14px; padding: 12px; }
.pb-nav { width: 34px; height: 34px; border-radius: 50%; border: 1px solid #fff8; background: rgba(0,0,0,.35); color: #fff !important; font-size: 16px !important; flex: 0 0 auto; } .pb-nav:hover { background: #e0182d; }
.pb-pol { height: 100%; max-height: 330px; aspect-ratio: .84; background: #fbf8f1; padding: 10px 10px 0; display: flex; flex-direction: column; box-shadow: 0 8px 22px rgba(0,0,0,.55); transition: transform .25s; }
.pb-pol img { width: 100%; aspect-ratio: 1; object-fit: cover; background: #ddd; display: block; }
.pb-cap { flex: 1; display: grid; place-content: center; text-align: center; font: 600 13px/1.2 'DM Sans', Verdana, sans-serif; color: #333; padding: 0 4px; } .pb-cap small { display: block; font-weight: 400; font-size: 11px; color: #888; margin-top: 2px; }
.pb-strip { flex: 0 0 auto; display: flex; gap: 6px; padding: 8px 10px; overflow-x: auto; background: rgba(0,0,0,.4); scrollbar-width: thin; }
.pb-th { flex: 0 0 auto; width: 46px; height: 52px; padding: 3px 3px 9px; border: 0; background: #fbf8f1; opacity: .6; } .pb-th img { width: 100%; height: 100%; object-fit: cover; display: block; background: #ccc; } .pb-th.on, .pb-th:hover { opacity: 1; } .pb-th.on { outline: 2px solid #ff8fc4; }
.pb .lt-msg { color: #f3dede; }
/* forum */
.fm { font: 11px/1.4 Verdana, Tahoma, sans-serif; background: #e4e9f2; min-height: 100%; padding: 8px; }
.fm-hd { background: linear-gradient(#b3122a, #e0182d); color: #fff; padding: 10px 12px; border: 1px solid #6a0816; display: flex; align-items: center; gap: 10px; } .fm-hd img { width: 36px; height: 36px; background: #fff; border-radius: 50%; } .fm-hd b { font-size: 15px; display: block; } .fm-hd .lt-mock { margin-left: auto; }
.fm-nav { padding: 6px 2px; display: flex; align-items: center; gap: 8px; } .fm a { color: #1a3f9a; text-decoration: underline; cursor: pointer; } .fm-nav .lt-btn { margin-left: auto; flex: 0 0 auto; white-space: nowrap; }
.fm table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #5876a8; } .fm th { background: linear-gradient(#6f8fc8, #45649c); color: #fff; text-align: left; padding: 5px 8px; font-size: 10px; } .fm td { padding: 6px 8px; border-top: 1px solid #c8d2e4; vertical-align: top; } .fm tr:nth-child(even) td { background: #f3f6fb; }
.fm td.c { text-align: center; white-space: nowrap; } .fm-pin { color: #b3122a; font-weight: 700; font-size: 10px; } .fm-sub { color: #667; font-size: 10px; }
.fm-post { display: flex; background: #fff; border: 1px solid #5876a8; margin-bottom: 6px; } .fm-u { flex: 0 0 118px; padding: 8px; background: #dde5f2; border-right: 1px solid #c8d2e4; font-size: 10px; color: #445; } .fm-u b { display: block; font-size: 11px; color: #1a3f9a; overflow-wrap: anywhere; }
.fm-av { width: 44px; height: 44px; margin: 5px 0; display: grid; place-items: center; color: #fff; font-weight: 700; font-size: 14px; border: 1px solid #333; }
.fm-b { flex: 1; min-width: 0; padding: 8px 10px; } .fm-meta { display: flex; justify-content: space-between; gap: 8px; color: #667; font-size: 10px; border-bottom: 1px solid #c8d2e4; padding-bottom: 4px; margin-bottom: 6px; } .fm-meta i { color: #e0182d; font-style: normal; letter-spacing: 1px; }
.fm-b p { margin: 0; font-size: 12px; white-space: pre-wrap; } .fm-q { margin: 0 0 6px; padding: 5px 8px; background: #f5f1dc; border: 1px solid #d0c8a0; border-left: 3px solid #b3122a; font-size: 10px; color: #554; } .fm-sig { margin-top: 8px; padding-top: 4px; border-top: 1px dashed #c8d2e4; color: #889; font-size: 10px; }
.fm-ft { text-align: center; color: #667; font-size: 10px; padding: 6px; }
/* shop */
.sh { font: 12px/1.35 Verdana, Tahoma, sans-serif; background: #fff6ee; min-height: 100%; }
.sh-hd { display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: #111; color: #fff; } .sh-hd img { width: 30px; height: 30px; } .sh-hd b { font: 700 16px/1 'DM Sans', Verdana, sans-serif; letter-spacing: .12em; } .sh-hd span:last-child { margin-left: auto; }
.sh-strip { background: #e0182d; color: #fff; font-size: 10px; text-align: center; padding: 3px; letter-spacing: .08em; }
.sh-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding: 14px; }
.sh-it { background: #fff; border: 1px solid #e3d5c8; padding: 8px 8px 10px; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; } .sh-it > span { width: 100%; height: 108px; overflow: hidden; background: radial-gradient(circle, #fff, #ffe3ee); } .sh-it b { font-size: 12px; } .sh-it i { font-style: normal; color: #e0182d; font-weight: 700; }
.sh-add { border: 0; background: #111; color: #fff !important; padding: 5px 12px; font-size: 10px !important; letter-spacing: .06em; text-transform: uppercase; } .sh-add:hover { background: #e0182d; }
/* singles: a fake browser showing a zero-design classifieds page */
.sg { position: absolute; inset: 0; display: flex; flex-direction: column; background: #ece9d8; }
.sg-bar { flex: 0 0 auto; display: flex; align-items: center; gap: 4px; padding: 3px 4px; border-bottom: 1px solid #b8b4a0; } .sg-bar .lt-btn { min-width: 0; padding: 2px 8px; } .sg-bar label { color: #555; padding: 0 2px 0 6px; }
.sg-url { flex: 1; min-width: 0; height: 21px; border: 1px solid #7f9db9; padding: 0 5px; font: 11px Tahoma, Verdana, sans-serif; background: #fff; color: #000; }
.sg-page { flex: 1; min-height: 0; overflow: auto; background: #fff; padding: 8px 10px 14px; font: 11px/1.45 Arial, Helvetica, sans-serif; color: #000; user-select: text; -webkit-user-select: text; scrollbar-width: thin; }
.sg-page a { color: #00e; text-decoration: underline; cursor: pointer; } .sg-page a.v { color: #551a8b; } .sg-page h1 { font: 700 15px Arial, Helvetica, sans-serif; margin: 0; } .sg-page h2 { font: 700 13px Arial, Helvetica, sans-serif; margin: 10px 0 4px; }
.sg-page h4 { margin: 10px 0 2px; font: 700 11px Arial, Helvetica, sans-serif; background: #eee; padding: 2px 5px; } .sg-page p { margin: 3px 0; } .sg-page hr { border: 0; border-top: 1px solid #ccc; margin: 8px 0; }
.sg-cols { display: flex; gap: 12px; align-items: flex-start; margin-top: 8px; } .sg-side { flex: 0 0 150px; background: #eee; border: 1px solid #ccc; padding: 6px 8px; } .sg-side b { display: block; text-align: center; margin: 6px 0 2px; } .sg-side p { margin: 1px 0; } .sg-main { flex: 1; min-width: 0; }
.sg-pic { color: #e07000; font-size: 10px; } .sg-ph img { display: block; height: auto; } .sg-ph { display: block; border: 1px solid #999; padding: 3px 3px 12px; background: #fff; box-shadow: 1px 1px 0 #ccc; }
.sg-post { display: flex; gap: 12px; align-items: flex-start; } .sg-post .sg-ph { width: 240px; flex: 0 0 auto; } .sg-post p { font-size: 12px; margin: 0 0 8px; max-width: 420px; }
.sg-rep { display: flex; gap: 9px; align-items: flex-start; padding: 6px 0; border-top: 1px dotted #bbb; } .sg-rep .sg-ph { width: 62px; flex: 0 0 auto; padding: 2px 2px 6px; } .sg-rep p { font-size: 12px; }
.sg-ft { color: #777; font-size: 10px; text-align: center; margin-top: 12px; } .sg-g { color: #666; font-size: 10px; } .sg-del { font-size: 11px; } .sg-pw { width: 130px; font: inherit; }
`;

// ------------------------------------------------------------------ state + window manager
let root, scr, desk, tasks, menu, clockEl, startBtn, opts = {}, isOn = false, scale = 1, zTop = 10, clockT = 0, selected = null, dlg = null;
const wins = {};

const APPS = {
  notes: { title: 'Notes archive', sub: 'every sticky note in the room', w: 560, h: 400, x: 110, y: 24, build: buildNotes },
  photos: { title: 'Photo book', sub: 'flip through her covers', w: 600, h: 480, x: 330, y: 66, build: buildPhotos },
  forum: { title: 'Forum', sub: 'album discussion board', w: 680, h: 480, x: 190, y: 50, build: buildForum },
  shop: { title: 'Shop', sub: 'merch (mock-up)', w: 650, h: 500, x: 290, y: 22, build: buildShop },
  singles: { title: 'Singles', sub: 'STL Singles Connection', w: 720, h: 510, x: 150, y: 56, build: buildSingles }
};

function focusWin(id) {
  for (const k in wins) { const on = k === id; wins[k].el.classList.toggle('act', on); wins[k].task.classList.toggle('act', on); }
  if (id && wins[id]) wins[id].el.style.zIndex = ++zTop;
}
function topWin() { let best = null; for (const k in wins) { const w = wins[k]; if (!w.open || w.min) continue; if (!best || +w.el.style.zIndex > +wins[best].el.style.zIndex) best = k; } return best; }
function openApp(id) {
  const app = APPS[id]; if (!app) return;
  toggleMenu(false);
  let w = wins[id];
  if (!w) {
    const el = h(`<div class="lt-win" data-app="${id}" style="left:${app.x}px;top:${app.y}px;width:${app.w}px;height:${app.h}px"><div class="lt-tt"><span>${ICON[id]}</span><b>${esc(app.title)}</b><button class="lt-tb" data-w="min" aria-label="Minimise">_</button><button class="lt-tb" data-w="max" aria-label="Maximise">□</button><button class="lt-tb x" data-w="x" aria-label="Close">×</button></div><div class="lt-body"></div><div class="lt-sb"></div></div>`);
    const task = h(`<button class="lt-task" data-app="${id}"><span>${ICON[id]}</span><b>${esc(app.title)}</b></button>`);
    desk.appendChild(el);
    w = wins[id] = { el, task, body: el.querySelector('.lt-body'), sb: el.querySelector('.lt-sb'), titleEl: el.querySelector('.lt-tt b'), open: false, min: false };
    w.status = t => { w.sb.textContent = t; };
    w.title = t => { w.titleEl.textContent = t; w.task.querySelector('b').textContent = t; };
    w.api = app.build(w) || {};
  }
  if (!w.open) { w.open = true; tasks.appendChild(w.task); }
  w.min = false; w.el.classList.remove('off');
  if (w.api.show) w.api.show();
  focusWin(id);
}
function closeWin(id) { const w = wins[id]; if (!w) return; w.open = false; w.el.classList.add('off'); w.task.remove(); focusWin(topWin()); }
function minWin(id) { const w = wins[id]; w.min = true; w.el.classList.add('off'); focusWin(topWin()); }
function dialog(title, msg) {
  if (dlg) dlg.remove();
  dlg = h(`<div class="lt-shade"><div class="lt-win lt-dlg act"><div class="lt-tt"><b>${esc(title)}</b><button class="lt-tb x" aria-label="Close">×</button></div><div class="lt-dm"><img src="${LOGO}" alt=""><span>${esc(msg)}</span></div><div class="lt-df"><button class="lt-btn">OK</button></div></div></div>`);
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('button')) { dlg.remove(); dlg = null; } });
  scr.appendChild(dlg);
}
function toggleMenu(on) { const v = on === undefined ? menu.classList.contains('off') : on; menu.classList.toggle('off', !v); startBtn.classList.toggle('on', v); }
function select(id) { selected = id; desk.querySelectorAll('.lt-ic').forEach(b => b.classList.toggle('sel', b.dataset.app === id)); }
function tick() { clockEl.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function layout() {
  scale = Math.max(0.3, Math.min(1.1, (window.innerWidth * 0.97 - 40) / SW, (window.innerHeight * 0.96 - 58) / SH));
  const lap = root.firstElementChild; lap.style.width = Math.round(SW * scale + 40) + 'px'; lap.style.height = Math.round(SH * scale + 58) + 'px';
  scr.style.transform = 'scale(' + scale + ')';
}
function onKey(e) {
  e.stopPropagation();                                      // WASD etc. must not reach the room behind
  if (e.type !== 'keydown') return;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (dlg) { dlg.remove(); dlg = null; } else if (!menu.classList.contains('off')) toggleMenu(false);
    else { const t = topWin(); t ? closeWin(t) : close(); }
    return;
  }
  if (dlg) { if (e.key === 'Enter') { e.preventDefault(); dlg.remove(); dlg = null; } return; }
  const t = topWin();
  if (t && wins[t].api.key && wins[t].api.key(e)) { e.preventDefault(); return; }
  if (!t) {
    const ids = Object.keys(APPS);
    if (e.key === 'Enter' && selected) { e.preventDefault(); openApp(selected); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const i = ids.indexOf(selected); select(ids[(i + (e.key === 'ArrowDown' ? 1 : ids.length - 1) + (i < 0 && e.key === 'ArrowUp' ? 1 : 0)) % ids.length]); }
  }
}
function bindDrag() {
  let d = null;
  desk.addEventListener('pointerdown', e => {
    const win = e.target.closest('.lt-win'); if (!win) return;
    focusWin(win.dataset.app);
    const tt = e.target.closest('.lt-tt'); if (!tt || e.target.closest('.lt-tb') || win.classList.contains('max')) return;
    d = { win, x: e.clientX, y: e.clientY, l: win.offsetLeft, t: win.offsetTop }; tt.setPointerCapture(e.pointerId); e.preventDefault();
  });
  desk.addEventListener('pointermove', e => {
    if (!d) return;
    const l = d.l + (e.clientX - d.x) / scale, t = d.t + (e.clientY - d.y) / scale;
    d.win.style.left = Math.max(90 - d.win.offsetWidth, Math.min(SW - 90, l)) + 'px';
    d.win.style.top = Math.max(0, Math.min(SH - TB - 28, t)) + 'px';
  });
  const end = () => { d = null; }; desk.addEventListener('pointerup', end); desk.addEventListener('pointercancel', end);
}

// ------------------------------------------------------------------ 1. Notes archive
function buildNotes(w) {
  return { show() {
    let notes = []; try { notes = (opts.getNotes && opts.getNotes()) || []; } catch (e) { notes = []; }
    notes = notes.map((n, i) => ({ t: n.t, c: n.c, k: n.id != null ? +n.id : i })).filter(n => n.t != null && String(n.t).trim()).sort((a, b) => b.k - a.k);
    const paper = opts.paper || ['#ffe45c', '#ff8fc4', '#9ad8ff', '#c9f27a'];
    w.body.innerHTML = notes.length ? '<div class="nt-grid">' + notes.map((n, i) => `<div class="nt" style="background:${paper[n.c] || paper[0]};transform:rotate(${((dzSeed(n.t, i) % 7) - 3) * 0.7}deg)">${esc(n.t)}</div>`).join('') + '</div>'
      : `<div class="lt-msg"><span style="width:44px;height:44px">${ICON.notes}</span><b>No notes yet</b><span>Write one at the coffee table and stick it anywhere in the room.<br>It will show up here.</span></div>`;
    w.status(notes.length + (notes.length === 1 ? ' note' : ' notes') + ' · newest first');
  } };
}

// ------------------------------------------------------------------ 2. Photo book (Deezer pictures only)
function buildPhotos(w) {
  const P = { items: [], i: 0, state: '' };
  const el = h('<div class="pb"></div>'); w.body.appendChild(el); w.body.style.overflow = 'hidden';
  function go(i) {
    if (!P.items.length) return;
    P.i = (i + P.items.length) % P.items.length; const it = P.items[P.i];
    const pol = el.querySelector('.pb-pol'); pol.style.transform = `rotate(${((P.i * 37) % 5 - 2) * 0.8}deg)`;
    pol.querySelector('img').src = it.big; pol.querySelector('.pb-cap').innerHTML = `${esc(it.title)}<small>${esc(it.sub)}</small>`;
    el.querySelectorAll('.pb-th').forEach((b, k) => { b.classList.toggle('on', k === P.i); if (k === P.i) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    w.status(`Photo ${P.i + 1} of ${P.items.length} · pictures from Deezer`);
  }
  function load() {
    P.state = 'loading'; el.innerHTML = '<div class="lt-msg">Opening the photo book…</div>'; w.status('Loading…');
    Promise.allSettled([dz('artist/' + ARTIST_ID), albums()]).then(([a, al]) => {
      const items = [];
      if (a.status === 'fulfilled' && a.value && (a.value.picture_xl || a.value.picture_big)) items.push({ big: a.value.picture_xl || a.value.picture_big, th: a.value.picture_medium || a.value.picture_big, title: ARTIST, sub: 'artist photo' });
      if (al.status === 'fulfilled') al.value.forEach(x => items.push({ big: x.coverBig, th: x.cover, title: x.title, sub: (x.type === 'album' ? 'album' : x.type === 'ep' ? 'EP' : 'single') + (x.year ? ' · ' + x.year : '') }));
      if (!items.length) throw new Error('nothing');
      P.items = items; P.state = 'ok';
      el.innerHTML = `<div class="pb-main"><button class="pb-nav" data-d="-1" aria-label="Previous">◀</button><div class="pb-pol"><img alt=""><div class="pb-cap"></div></div><button class="pb-nav" data-d="1" aria-label="Next">▶</button></div>
        <div class="pb-strip">${items.map((it, k) => `<button class="pb-th" data-k="${k}" title="${esc(it.title)}"><img loading="lazy" src="${it.th}" alt=""></button>`).join('')}</div>`;
      go(0);
    }).catch(() => {
      P.state = 'err'; w.status('Offline');
      el.innerHTML = '<div class="lt-msg"><b>Couldn\'t load the photos</b><span>The picture service is busy right now. Give it a second.</span><button class="lt-btn" data-retry>Try again</button></div>';
    });
  }
  el.addEventListener('click', e => {
    if (e.target.closest('[data-retry]')) return load();
    const n = e.target.closest('.pb-nav'); if (n) return go(P.i + +n.dataset.d);
    const t = e.target.closest('.pb-th'); if (t) go(+t.dataset.k);
  });
  return { show() { if (P.state !== 'ok' && P.state !== 'loading') load(); },
    key(e) { if (e.key === 'ArrowLeft') { go(P.i - 1); return true; } if (e.key === 'ArrowRight') { go(P.i + 1); return true; } } };
}

// ------------------------------------------------------------------ 3. Forum (mock reviews of her newest album)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const RANKS = ['Lurker', 'Regular', 'Street Team', 'Certified Stan', 'Hall of Famer'];
const REPLY_LEAD = ['this ^', 'respectfully: no.', 'co-signed.', 'ok but hear me out', 'printing this post and framing it.', 'you and i are not the same.'];
const SIGS = ['~ sent from the family computer ~', 'no skips club member #0042', 'my other signature is also about this album', '[ this user is listening on repeat ]', 'pls do not quote my old posts'];
function forumThreads(T) {
  const subj = [`[OFFICIAL] ${T} — first listen thread`, 'rank the tracklist (wrong answers only)', 'is this her best era? be honest', 'vinyl variants + shipping megathread', 'the production on this is INSANE', 'unpopular opinions thread (be nice)'];
  const rating = 3.9 + (dzSeed(T, 'r') % 10) / 10;
  return subj.map((s, i) => {
    const posts = dzReviews(T + '#' + i, rating, 5 + dzSeed(T, 'n', i) % 3).map((p, k, all) => {
      const us = dzSeed(p.name, 'flair'), count = 12 + us % 4200;
      const q = k > 0 && dzSeed(T, i, 'q', k) % 5 < 2 ? all[k - 1] : null;
      return Object.assign(p, { count, rank: RANKS[Math.min(4, Math.floor(count / 900))], joined: MONTHS[us % 12] + ' ' + (2001 + us % 5), sig: SIGS[us % SIGS.length],
        quote: q ? { who: q.name, text: q.text.length > 110 ? q.text.slice(0, 110) + '…' : q.text } : null, lead: q ? REPLY_LEAD[dzSeed(T, i, 'l', k) % REPLY_LEAD.length] : '' });
    });
    return { subj: s, pin: i === 0, posts, views: posts.length * 41 + dzSeed(T, 'v', i) % 3000 };
  });
}
function buildForum(w) {
  const F = { title: FALLBACK_ALBUM, threads: null, at: -1 };
  const el = h('<div class="fm"></div>'); w.body.appendChild(el);
  const stars = r => '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '');
  function render() {
    const T = F.title, th = F.threads || (F.threads = forumThreads(T)), cur = th[F.at];
    let html = `<div class="fm-hd"><img src="${LOGO}" alt=""><span><b>${esc(T)} — album discussion</b>the ${esc(ARTIST)} fan board · est. 2003 (not really)</span><span class="lt-mock">mock posts</span></div>`;
    if (!cur) {
      html += `<div class="fm-nav"><span>Board index › <b>${esc(T)}</b></span><button class="lt-btn" data-new>New topic</button></div><table><tr><th>Topic</th><th>Replies</th><th>Views</th><th>Last post</th></tr>` +
        th.map((t, i) => { const last = t.posts[t.posts.length - 1]; return `<tr><td>${t.pin ? '<span class="fm-pin">PINNED</span> ' : ''}<a data-th="${i}">${esc(t.subj)}</a><div class="fm-sub">started by ${esc(t.posts[0].name)}</div></td><td class="c">${t.posts.length - 1}</td><td class="c">${t.views.toLocaleString()}</td><td class="fm-sub">${last.ago}d ago<br>by ${esc(last.name)}</td></tr>`; }).join('') + '</table>';
      w.status(th.length + ' topics · ' + th.reduce((n, t) => n + t.posts.length, 0) + ' posts');
    } else {
      html += `<div class="fm-nav"><span><a data-th="-1">Board index</a> › <a data-th="-1">${esc(T)}</a> › <b>${esc(cur.subj)}</b></span><button class="lt-btn" data-new>Post reply</button></div>` +
        cur.posts.map((p, k) => `<div class="fm-post"><div class="fm-u"><b>${esc(p.name)}</b>${p.rank}<div class="fm-av" style="background:${p.grad}">${p.init}</div>Posts: ${p.count.toLocaleString()}<br>Joined: ${p.joined}</div>
          <div class="fm-b"><div class="fm-meta"><span>#${k + 1} · ${p.ago}d ago</span><span>rated it <i>${stars(p.rating)}</i> ${p.rating.toFixed(1)}</span></div>${p.quote ? `<div class="fm-q"><b>${esc(p.quote.who)} wrote:</b><br>${esc(p.quote.text)}</div>` : ''}<p>${p.lead ? esc(p.lead) + '\n\n' : ''}${esc(p.text)}</p><div class="fm-sig">${esc(p.sig)}</div></div></div>`).join('') +
        '<div class="fm-nav"><a data-th="-1">« back to the board</a></div>';
      w.status(cur.posts.length + ' posts in this topic');
    }
    el.innerHTML = html + '<div class="fm-ft">Sample posts from the Spindeck prototype — nobody here is a real person.</div>';
    w.body.scrollTop = 0;
  }
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-th]'); if (a) { F.at = +a.dataset.th; return render(); }
    if (e.target.closest('[data-new]')) dialog('Forum', 'This board is a mock-up — posting is switched off.');
  });
  render();
  albums().then(l => { const a = l.find(x => x.type === 'album'); if (a && a.title && a.title !== F.title) { F.title = a.title; F.threads = null; w.title('Forum — ' + a.title); render(); } }).catch(() => {});
  w.title('Forum — ' + F.title);
}

// ------------------------------------------------------------------ 4. Shop (mock merch, drawn)
function buildShop(w) {
  const L = (x, y, s) => `<image href="${LOGO}" x="${x}" y="${y}" width="${s}" height="${s}"/>`;
  const art = {
    tee: `<path d="M30 14l14-6q6 8 12 0l14 6 16 16-12 12-6-6v54H32V36l-6 6-12-12z" fill="#16161a" stroke="#000"/><circle cx="50" cy="48" r="12" fill="#fff"/>${L(39, 37, 22)}`,
    hoodie: `<path d="M28 22l12-8h20l12 8 18 24-12 8-6-8v46H28V46l-6 8-12-8z" fill="#ff8fc4" stroke="#b8457c"/><path d="M38 16q12-18 24 0-12 10-24 0z" fill="#e56aa6" stroke="#b8457c"/><path d="M38 70h24l4 14H34z" fill="#f27db6" stroke="#b8457c"/><path d="M46 22v14M54 22v14" stroke="#fff" stroke-width="1.5"/><circle cx="50" cy="52" r="10" fill="#fff"/>${L(41, 43, 18)}`,
    vinyl: `<circle cx="66" cy="50" r="32" fill="#111"/><circle cx="66" cy="50" r="26" fill="none" stroke="#333"/><circle cx="66" cy="50" r="20" fill="none" stroke="#333"/><circle cx="66" cy="50" r="11" fill="#e0182d"/><circle cx="66" cy="50" r="1.5" fill="#fff"/><rect x="6" y="14" width="64" height="72" fill="#f4efe6" stroke="#b9ad9a"/><circle cx="38" cy="50" r="21" fill="#fff"/>${L(19, 31, 38)}`,
    poster: `<rect x="22" y="6" width="56" height="88" fill="#e0182d" stroke="#7a0a15"/><rect x="27" y="11" width="46" height="78" fill="none" stroke="#fff" stroke-width=".800"/><circle cx="50" cy="42" r="19" fill="#fff"/>${L(33, 25, 34)}<text x="50" y="74" text-anchor="middle" font-family="Verdana,sans-serif" font-size="6.5" font-weight="700" fill="#fff" letter-spacing="1">SLAYYYTER</text><text x="50" y="82" text-anchor="middle" font-family="Verdana,sans-serif" font-size="3.6" fill="#fff">18 × 24 in</text>`,
    stickers: `<g transform="rotate(-12 34 40)"><circle cx="34" cy="40" r="22" fill="#fff" stroke="#ccc"/>${L(16, 22, 36)}</g><g transform="rotate(14 70 62)"><rect x="52" y="48" width="38" height="28" rx="6" fill="#111"/><text x="71" y="67" text-anchor="middle" font-family="Verdana,sans-serif" font-size="11" font-weight="700" fill="#ff8fc4">WOR$T</text></g><path d="M68 10l4 9 10 1-7.5 6.5 2.3 9.500L68 31l-8.8 5 2.3-9.500L54 20l10-1z" fill="#ff8fc4" stroke="#b8457c"/><path d="M22 70l6 4-2 8 7-4 7 4-2-8 6-4h-8l-3-7-3 7z" fill="#ffe45c" stroke="#a08a00"/>`,
    cap: `<path d="M20 62q-2-38 32-38 30 0 32 36z" fill="#f4efe6" stroke="#9a8f7c"/><path d="M20 62q-18 2-16 15 26-12 56-10l24-7z" fill="#e0182d" stroke="#7a0a15"/><circle cx="52" cy="24" r="2.5" fill="#e0182d"/><path d="M52 26v36M36 30q-6 14-6 31M68 30q6 14 7 30" fill="none" stroke="#cfc6b4" stroke-width=".800"/>${L(42, 36, 20)}`
  };
  const items = [['tee', 'Circle-$ Tee', 32], ['hoodie', 'Pink Hoodie', 68], ['vinyl', 'Album on Vinyl', 36], ['poster', 'Tour Poster', 18], ['stickers', 'Sticker Pack', 9], ['cap', 'Dad Cap', 28]];
  w.body.appendChild(h(`<div class="sh"><div class="sh-hd"><img src="${LOGO}" alt=""><b>SLAYYYTER SHOP</b><span class="lt-mock">mock-up</span><span>Cart (0)</span></div><div class="sh-strip">FREE SHIPPING ON NOTHING · THIS STORE IS A MOCK-UP</div>
    <div class="sh-grid">${items.map(([k, n, p]) => `<div class="sh-it"><span><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">${art[k]}</svg></span><b>${n}</b><i>$${p}.00</i><button class="sh-add">Add to cart</button></div>`).join('')}</div></div>`));
  w.body.addEventListener('click', e => { if (e.target.closest('.sh-add')) dialog('Shop', 'Mock-up — nothing is for sale yet.'); });
  w.status('6 items · mock-up store, nothing is for sale');
}

// ------------------------------------------------------------------ 5. Singles: reply portraits drawn in code (1985 glamour shots)
const pCache = new Map();
function portrait(key, hint = {}) {
  if (pCache.has(key)) return pCache.get(key);
  const R = rng(dzSeed(key, 'face')), pick = a => a[Math.floor(R() * a.length)], W = 200, H = 240, cx = 100;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const fem = hint.g === 'f', old = (hint.a || 30) >= 50;
  const ell = (ex, ey, rx, ry) => { x.beginPath(); x.ellipse(ex, ey, rx, ry, 0, 0, 7); x.fill(); };
  const skin = pick(['#f3c9a5', '#e8b58c', '#d69a6e', '#b97a50', '#8d5a3a', '#f6d6bb']);
  const hair = old && R() < 0.6 ? pick(['#a9a9a9', '#c9c5bd', '#7d7d80']) : pick(['#2a1a12', '#5a3418', '#8a5a2b', '#c9963f', '#e6c670', '#b3421f', '#1a1a1e']);
  const style = hint.hair || pick(fem ? ['perm', 'feather', 'perm', 'pony', 'teased', 'feather'] : ['mullet', 'feather', 'mullet', 'short', 'bald', 'perm', 'flat']);
  const top = hint.pads ? 'pads' : hint.band ? 'track' : pick(['pads', 'sweater', 'track', 'turtle', 'pads']);
  const cloth = pick(['#e0182d', '#ff5fa2', '#22b8c8', '#7a3fd0', '#f2c230', '#1c8f5a', '#f4efe6', '#2c2c3a']);
  // backdrop: lasers, mottled studio blue / brown, or a sunset fade
  const bd = hint.bd != null ? hint.bd : Math.floor(R() * 4);
  if (bd === 0) {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#150c3a'); g.addColorStop(1, '#4a1668'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const ox = R() < 0.5 ? -20 : W + 20, oy = 40 + R() * 60; x.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const col = pick(['#3ff', '#f4f', '#7f5', '#fff', '#3ff']); x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 8; x.lineWidth = 1.2 + R() * 2.2; x.globalAlpha = 0.8; x.beginPath(); x.moveTo(ox, oy); x.lineTo(W - ox, -50 + i * 42 + R() * 14); x.stroke(); }
    x.shadowBlur = 0; x.globalAlpha = 1;
  } else if (bd === 2) {
    const two = pick([['#ff9ec8', '#58d0d8'], ['#8a5cf0', '#ffb36b'], ['#4fb0ff', '#ffd0ea']]), g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, two[0]); g.addColorStop(1, two[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  } else {
    const pal = bd === 1 ? ['#2f5f9c', '#5d8fc6', '#1d3f73', '#86b0dd'] : ['#6b5a4a', '#9a8468', '#4a3d32', '#b8a88c'];
    x.fillStyle = pal[0]; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) { const bx = R() * W, by = R() * H, r = 18 + R() * 44, g = x.createRadialGradient(bx, by, 0, bx, by, r), col = pick(pal); g.addColorStop(0, col); g.addColorStop(1, 'transparent'); x.globalAlpha = 0.5; x.fillStyle = g; x.fillRect(bx - r, by - r, r * 2, r * 2); }
    x.globalAlpha = 1;
  }
  { const g = x.createRadialGradient(cx, 105, 10, cx, 105, 95); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  // hair behind the head
  x.fillStyle = hair;
  if (style === 'perm') for (let i = 0; i < 70; i++) { const a = R() * 6.283, rr = Math.sqrt(R()); ell(cx + Math.cos(a) * rr * 60, 106 + Math.sin(a) * rr * 72, 9 + R() * 9, 9 + R() * 9); }
  else if (style === 'teased') { for (let i = 0; i < 50; i++) { const a = R() * 6.283, rr = Math.sqrt(R()); ell(cx + Math.cos(a) * rr * 54, 88 + Math.sin(a) * rr * 58, 9 + R() * 8, 9 + R() * 8); } }
  else if (style === 'feather') { ell(cx, 100, 56, 60); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * 38, 104); x.quadraticCurveTo(cx + s * 84, 118, cx + s * 78, 166); x.quadraticCurveTo(cx + s * 58, 150, cx + s * 34, 156); x.fill(); } }
  else if (style === 'mullet') { ell(cx, 92, 43, 44); x.beginPath(); x.moveTo(cx - 40, 98); x.lineTo(cx - 60, 186); x.lineTo(cx + 60, 186); x.lineTo(cx + 40, 98); x.fill(); }
  else if (style === 'pony') { ell(cx, 98, 48, 52); ell(cx + 56, 66, 20, 18); ell(cx + 70, 94, 15, 24); x.fillStyle = pick(['#ff4f9a', '#3ff', '#f2c230']); ell(cx + 44, 72, 7, 9); x.fillStyle = hair; }
  else if (style === 'short') ell(cx, 94, 41, 44);
  else if (style === 'flat') { x.fillRect(cx - 40, 54, 80, 60); }
  else { ell(cx - 35, 108, 11, 16); ell(cx + 35, 108, 11, 16); }
  // neck, shoulders
  x.fillStyle = shade(skin, -22); x.fillRect(cx - 13, 146, 26, 32);
  x.fillStyle = cloth; x.beginPath();
  if (top === 'pads') { x.moveTo(cx - 98, H); x.lineTo(cx - 98, 194); x.lineTo(cx - 90, 178); x.lineTo(cx - 24, 168); x.lineTo(cx + 24, 168); x.lineTo(cx + 90, 178); x.lineTo(cx + 98, 194); x.lineTo(cx + 98, H); }
  else { x.moveTo(cx - 78, H); x.quadraticCurveTo(cx - 82, 184, cx - 24, 172); x.lineTo(cx + 24, 172); x.quadraticCurveTo(cx + 82, 184, cx + 78, H); }
  x.closePath(); x.fill(); x.save(); x.clip();
  if (top === 'pads') { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx - 18, 166); x.lineTo(cx + 18, 166); x.lineTo(cx, 222); x.fill(); x.fillStyle = skin; x.beginPath(); x.moveTo(cx - 12, 166); x.lineTo(cx + 12, 166); x.lineTo(cx, 196); x.fill(); x.strokeStyle = shade(cloth.length === 7 ? cloth : '#888888', -50); x.lineWidth = 2; x.beginPath(); x.moveTo(cx - 20, 166); x.lineTo(cx, 226); x.lineTo(cx + 20, 166); x.stroke(); }
  else if (top === 'sweater') { const c2 = pick(['#fff', '#ffe45c', '#3ff', '#ff8fc4']); x.strokeStyle = c2; x.lineWidth = 4; for (const yy of [198, 216]) { x.beginPath(); for (let i = 0; i <= 20; i++) x.lineTo(i * 10, yy + (i % 2 ? 7 : 0)); x.stroke(); } }
  else if (top === 'track') { x.fillStyle = '#fff'; for (const s of [-1, 1]) { x.save(); x.translate(cx + s * 52, 200); x.rotate(s * 0.5); x.fillRect(-9, -40, 5, 90); x.fillRect(1, -40, 5, 90); x.restore(); } x.fillRect(cx - 1, 172, 2, 70); }
  else { x.fillStyle = shade(cloth, 22); x.fillRect(cx - 19, 156, 38, 20); }
  x.restore();
  // head
  x.fillStyle = skin; ell(cx - 35, 118, 6, 9); ell(cx + 35, 118, 6, 9); ell(cx, 114, 35, 45);
  x.fillStyle = 'rgba(255,90,120,.22)'; ell(cx - 21, 131, 9, 7); ell(cx + 21, 131, 9, 7);
  // hair in front
  x.fillStyle = hair;
  if (style === 'perm') { for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; ell(cx + Math.cos(a) * 36, 102 + Math.sin(a) * 40, 10 + R() * 5, 10 + R() * 5); } for (let i = 0; i < 9; i++) ell(cx - 26 + R() * 52, 72 + R() * 12, 8 + R() * 4, 8 + R() * 4); }
  else if (style === 'teased' || style === 'pony') { ell(cx, 66, 36, 22); for (let i = 0; i < 8; i++) ell(cx - 26 + i * 7.5, 82 + (i % 2) * 5, 7, 9); ell(cx - 34, 96, 8, 16); ell(cx + 34, 96, 8, 16); }
  else if (style === 'feather') { ell(cx, 72, 35, 12); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx, 66); x.quadraticCurveTo(cx + s * 34, 62, cx + s * 42, 118); x.quadraticCurveTo(cx + s * 28, 96, cx + s * 4, 86); x.fill(); } }
  else if (style === 'mullet' || style === 'short') { x.beginPath(); x.moveTo(cx - 37, 106); x.quadraticCurveTo(cx - 40, 60, cx, 62); x.quadraticCurveTo(cx + 40, 60, cx + 37, 106); x.lineTo(cx + 31, 86); for (let i = 5; i >= -5; i--) x.lineTo(cx + i * 6, 82 + (i & 1 ? 6 : 0)); x.lineTo(cx - 31, 86); x.fill(); }
  else if (style === 'flat') { x.fillRect(cx - 38, 52, 76, 32); x.fillRect(cx - 38, 80, 6, 22); x.fillRect(cx + 32, 80, 6, 22); }
  else { x.strokeStyle = hair; x.lineWidth = 1.6; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(cx - 30, 80 - i * 3); x.quadraticCurveTo(cx, 66 - i * 2, cx + 28, 78 - i * 3); x.stroke(); } }
  if (style === 'feather' || style === 'mullet' || style === 'short' || style === 'flat') { x.strokeStyle = 'rgba(255,255,255,.26)'; x.lineWidth = 2.2; x.lineCap = 'round'; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx - 26 + i * 12, 82); x.quadraticCurveTo(cx - 20 + i * 12, 68, cx - 4 + i * 12, 67); x.stroke(); } }
  // face
  const eyeCol = pick(['#3a2412', '#2f6fb0', '#3f8a4a', '#5a3a1a']), lip = fem ? pick(['#e0182d', '#ff4f9a', '#c2185b']) : shade(skin, -70), shadow = fem && R() < 0.75 ? pick(['#4aa8ff', '#c66bff', '#ff6fb1', '#3fd0c0']) : null;
  for (const s of [-1, 1]) {
    const ex = cx + s * 14;
    if (shadow) { x.globalAlpha = 0.6; x.fillStyle = shadow; ell(ex, 107, 9, 5.5); x.globalAlpha = 1; }
    x.fillStyle = '#fff'; ell(ex, 112, 6, 4); x.fillStyle = eyeCol; ell(ex, 112, 2.8, 2.8); x.fillStyle = '#000'; ell(ex, 112, 1.3, 1.3); x.fillStyle = '#fff'; ell(ex + 1, 111, 0.8, 0.8);
    x.strokeStyle = '#1a1010'; x.lineWidth = fem ? 1.8 : 1.2; x.beginPath(); x.ellipse(ex, 112, 6.5, 4.5, 0, Math.PI, 0); x.stroke();
    x.strokeStyle = shade(hair.length === 7 ? hair : '#444444', -30); x.lineWidth = fem ? 1.8 : 3.2; x.lineCap = 'round'; x.beginPath(); x.moveTo(ex - 7, 103); x.quadraticCurveTo(ex, 98, ex + 7, 103); x.stroke();
  }
  x.strokeStyle = shade(skin, -50); x.lineWidth = 1.4; x.beginPath(); x.moveTo(cx - 1, 116); x.quadraticCurveTo(cx - 6, 128, cx + 3, 129); x.stroke();
  const stache = hint.stache != null ? hint.stache : (!fem && R() < 0.55), my = stache ? 141 : 138;
  if (R() < 0.6) { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx - 12, my); x.quadraticCurveTo(cx, my + 13, cx + 12, my); x.quadraticCurveTo(cx, my + 3, cx - 12, my); x.fill(); x.strokeStyle = lip; x.lineWidth = fem ? 2.4 : 1.4; x.stroke(); }
  else { x.strokeStyle = lip; x.lineWidth = fem ? 3 : 2; x.beginPath(); x.moveTo(cx - 10, my); x.quadraticCurveTo(cx, my + 8, cx + 10, my); x.stroke(); }
  if (stache) { x.fillStyle = shade(hair.length === 7 ? hair : '#444444', -12); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx, 130); x.quadraticCurveTo(cx + s * 9, 128, cx + s * 17, 139); x.quadraticCurveTo(cx + s * 8, 138, cx, 136); x.fill(); } }
  if (hint.glasses != null ? hint.glasses : R() < 0.38) {
    const fr = pick(['#2a1a12', '#c9963f', '#e0182d', '#f4efe6']), tint = R() < 0.35; x.strokeStyle = fr; x.lineWidth = 2.6;
    for (const s of [-1, 1]) { const gx = cx + s * 15 - 13; x.beginPath(); x.moveTo(gx + 7, 101); x.arcTo(gx + 26, 101, gx + 26, 124, 7); x.arcTo(gx + 26, 124, gx, 124, 9); x.arcTo(gx, 124, gx, 101, 9); x.arcTo(gx, 101, gx + 26, 101, 7); x.closePath(); if (tint) { x.fillStyle = 'rgba(110,70,20,.35)'; x.fill(); } x.stroke(); x.beginPath(); x.moveTo(cx + s * 28, 108); x.lineTo(cx + s * 36, 106); x.stroke(); }
    x.beginPath(); x.moveTo(cx - 2, 108); x.lineTo(cx + 2, 108); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx - 24, 106); x.lineTo(cx - 18, 118); x.moveTo(cx + 6, 106); x.lineTo(cx + 12, 118); x.stroke();
  }
  if (hint.band != null ? hint.band : R() < 0.1) { const bc = pick(['#e0182d', '#fff', '#22b8c8', '#f2c230']); x.fillStyle = bc; x.fillRect(cx - 37, 82, 74, 10); x.fillStyle = bc === '#fff' ? '#e0182d' : '#fff'; x.fillRect(cx - 37, 85.5, 74, 3); }
  if (fem && R() < 0.65) { x.strokeStyle = pick(['#f2c230', '#ff4f9a', '#3ff', '#fff']); x.lineWidth = 2.6; for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * 38, 134, 6.5, 0, 7); x.stroke(); } }
  // the print: soft focus, faded blacks, halftone dots, vignette
  const t = document.createElement('canvas'); t.width = W; t.height = H; const tx = t.getContext('2d'); tx.filter = 'blur(5px)'; tx.drawImage(c, 0, 0);
  x.globalAlpha = 0.45; x.globalCompositeOperation = 'screen'; x.drawImage(t, 0, 0); x.globalAlpha = 1;
  x.globalCompositeOperation = 'lighten'; x.fillStyle = '#3a2233'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
  x.fillStyle = 'rgba(255,205,150,.14)'; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(50,10,40,.13)'; for (let py = 0; py < H; py += 3) for (let px = (py / 3 & 1) * 1.5; px < W; px += 3) x.fillRect(px, py, 1.2, 1.2);
  { const g = x.createRadialGradient(cx, 112, 62, cx, 112, 158); g.addColorStop(0, 'transparent'); g.addColorStop(1, 'rgba(25,5,30,.62)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  const url = c.toDataURL('image/jpeg', 0.84); pCache.set(key, url); return url;
}

// The 12 listings are Eric's photos from a staged "video dating tape" photo series (exp/slay3d/dating/). Each listing
// says ONLY what that person's own burned-in caption says (first name, age, job, interests): nothing is added.
// Locations are real St. Louis-area place names. The REPLIES are invented, generic, and use the drawn portraits.
const PHOTO = f => new URL('../dating/' + f, import.meta.url).href;
const PEOPLE = [
  { n: 'Thomas', a: 26, f: 'thomas.jpg', loc: 'Soulard', d: 'Jun 15', t: 'Photographer — Yoshinobu Yamamoto', b: ['Age: 26', 'Photographer', 'Interests: Yoshinobu Yamamoto'],
    bio: ['Thomas here. I am 26 and I take photographs for a living, which means I have opinions about your lighting and I will keep most of them to myself.', 'My one listed interest is Yoshinobu Yamamoto. I did consider adding a second interest and decided against it. If you can sit through nine innings without asking who is winning, we will get along.', 'Looking for someone patient, who does not mind being told to stand a little to the left. First date: a ball game. I will bring the camera. No smokers.'],
    r: [['Dale Crockpot', 'm', 'Arnold', 'hey this is me. Who does Yoshinobu play for. Is it the Cardinals. Please say it is the Cardinals.'], ['Joyce Thermos', 'f', 'Alton, IL', 'My nephew is also a photographer. He does mostly cars. Do you do cars.']] },
  { n: 'Tyler', a: 26, f: 'tyler.jpg', loc: 'Clayton', d: 'Jun 15', t: 'CSGO Professional — Valve AntiCheat', b: ['Age: 26', 'CSGO Professional', 'Interests: Valve AntiCheat'],
    bio: ['It is Tyler. 26. I play CSGO professionally, which my mother describes to her friends as "something with computers".', 'I am interested in Valve AntiCheat. I think about it a great deal. I would describe the relationship as close, and at times strained.', 'Seeking someone who will not unplug anything during a match. I am free most days before 2 PM and after the last round. Serious replies only. Semi-serious considered.'],
    r: [['Skip Laminate', 'm', 'Wentzville', 'hey this is me. Is the anti cheat a person. Should I be worried about him.'], ['Bonnie Tupperware', 'f', 'Mehlville', 'I do not know what any of this means but you have a kind face. Call me.']] },
  { n: 'Adena', a: 52, f: 'adena.jpg', loc: 'Kirkwood', d: 'Jun 14', t: 'Professor / nurse practitioner — the revolution will not be televised', b: ['Age: 52', 'Professor/Nurse Practitioner', 'Words to live by: The revolution will not be televised'],
    r: [['Chuck Dazzle', 'm', 'Fenton', 'hey this is me. I own THREE neckties. One of them plays a song.'], ['Bev Nubbins', 'f', 'Lafayette Square', 'Not sure how this works. I am Bev.']] },
  { n: 'Ally', a: 21, f: 'ally.jpg', loc: 'The Loop', d: 'Jun 14', t: 'Painting, cartoons, basketball, spooky stuff', b: ['Age: 21', 'Interests: Painting, cartoons, basketball, spooky stuff', 'Motto: FreakWhatYouFeel'],
    r: [['Gordy Pickleman', 'm', 'Affton', 'hey this is me. I have a waterbed and a positive attitude.'], ['Pam Sprocket', 'f', 'Fairview Heights, IL', 'First time replying to one of these. Do I just say hi. Hi.']] },
  { n: 'Cherie', a: 27, f: 'cherie.jpg', loc: 'Soulard', d: 'Jun 13', t: 'Cancer (Virgo rising) — true crime podcasts & adventures', b: ['Age: 27', 'Star sign: Cancer (Virgo rising)', 'Interests: True crime podcasts & adventures'],
    r: [['Lonnie Cruisewell', 'm', 'Lemay', 'hey this is me. I have been told I dance "a lot".'], ['Wanda Spritz', 'f', 'St. Peters', 'Is this still available. Sorry, I usually reply to the boat ads.']] },
  { n: 'Christine', a: 69, f: 'christine.jpg', loc: 'Webster Groves', d: 'Jun 13', t: 'Capricorn — looking for someone who makes me laugh, enjoys the arts', b: ['Age: 69', 'Star sign: Capricorn', 'Looking for: someone who makes me laugh, enjoys the arts'],
    r: [['Norm Corduroy', 'm', 'Shrewsbury', 'hey this is me. I like most casseroles sight unseen.', { a: 55 }], ['Burt Velour', 'm', 'Glendale', 'My photo is from the mall. It cost eleven dollars.', { a: 57 }]] },
  { n: 'Clarke', a: 24, f: 'clarke.jpg', loc: 'Clayton', d: 'Jun 12', t: 'Leo — looking for a British, brunette, Aquarius boy', b: ['Age: 24', 'Star sign: Leo', 'Looking for: a British, brunette, Aquarius boy'],
    r: [['Terrence Swoopington', 'm', 'Central West End', 'hey this is me. I cut my own hair, please be gentle.'], ['Miles Featherly', 'm', 'University City', 'I make an omelette that has ended friendships (jealousy).']] },
  { n: 'Claudine', a: 81, f: 'claudine.jpg', loc: 'Florissant', d: 'Jun 12', t: 'Homemaker — reading, baking, family', b: ['Age: 81', 'Homemaker', 'Interests: Reading, baking, family'],
    r: [['Dot Pennywhistle', 'f', 'Manchester', 'hey this is me. I eat dinner at 4:30.', { a: 59 }], ['Earl Dinkley', 'm', 'Dogtown', 'Is this the pinochle sign-up.', { a: 58 }]] },
  { n: 'Hugo', a: 26, f: 'hugo.jpg', loc: 'Maplewood', d: 'Jun 11', t: 'Bartender — rare spice blends and unknown dance moves', b: ['Age: 26', 'Bartender', 'Interests: Rare spice blends and unknown dance moves'],
    r: [['Trixie Vanderperm', 'f', 'Soulard', 'hey this is me. I own eleven leotards.', { hair: 'perm', bd: 0 }], ['Kris Shoulderpadd', 'f', 'Brentwood', 'I own a keytar. Just putting that out there.', { pads: true }]] },
  { n: 'Jay', a: 85, f: 'jay.jpg', loc: 'Ballwin', d: 'Jun 11', t: 'Retired speech pathologist — swimming, travel, antiques, family, theater', b: ['Age: 85', 'Retired Speech Pathologist', 'Interests: Swimming, travel, antiques, family, theater'],
    r: [['Marge Legwarmer', 'f', 'Collinsville, IL', 'hey this is me. My air conditioner has been making a noise since March.'], ['Midge Polyester', 'f', 'Maplewood', 'We need a fourth for pinochle on Thursdays. There is snack mix.', { hair: 'perm', glasses: true }]] },
  { n: 'John', a: 53, f: 'john.jpg', loc: 'St. Charles', d: 'Jun 10', t: 'Not a model. Practice kindness', b: ['Age: 53', 'Not a Model', 'Interests: My delusions', 'Motto: Practice kindness'],
    r: [['Sheila Aquanetta', 'f', 'Hazelwood', 'hey this is me. I have jumper cables AND feelings.'], ['Doug Waterbedd', 'm', 'Ferguson', 'Wrong page, I was looking for the one about the Trans Am. Hello anyway.']] },
  { n: 'Masami', a: 29, f: 'masami.jpg', loc: 'Central West End', d: 'Jun 10', t: 'Hair stylist — the future starts today, not tomorrow', b: ['Age: 29', 'Hair Stylist', 'Words to live by: The future starts today, not tomorrow'],
    r: [['Jo Dazzleworth', 'f', 'Richmond Heights', 'hey this is me. I work at the pretzel place.'], ['Gary "The Gar" Plunkett', 'm', 'Florissant', 'Does anyone here need a ride anywhere.', { hair: 'mullet', stache: true }]] },
  { n: 'Sandi', a: 27, f: 'sandi.jpg', loc: 'Fenton', d: 'Jun 9', t: 'Food, karaoke, dumplings, sleeping early — looking for attention', b: ['Age: 27', 'Interests: Food, karaoke, dumplings, sleeping early', 'Looking for: attention'],
    r: [['Brad Powertie', 'm', 'Ladue', 'hey this is me. My assistant will call your assistant. (I do not have an assistant. It is my mom.)', { pads: true }], ['Peg Sturdivant', 'f', 'Arnold', 'I am only here for the pictures. Mine is attached.']] },
  { n: 'Sissòn', a: 31, f: 'sisson.jpg', loc: 'Belleville, IL', d: 'Jun 9', t: 'American painter — communication, honesty, loyalty & vision', b: ['Age: 31', 'American Painter', 'Looking for: communication, honesty, loyalty & vision'],
    r: [['Chet Mantooth', 'm', 'St. Charles', 'hey this is me. I have a fourteen-foot boat. It is in my brother\'s driveway.', { stache: true, hair: 'short', glasses: false }], ['Linda Bramblewick', 'f', "O'Fallon", 'hey this is me. I was told there would be a form to fill out.']] }
];
// VISITORS: profiles made at the camera in the alley (play.js PROFILES) are listed too, newest first. Their photo and
// caption are the visitor's own; the description and the replies under it are WRITTEN HERE from what they typed, the
// same every time for the same person (seeded by their answers). All of it is escaped before it reaches the page.
const AREAS = ['Kirkwood', 'Webster Groves', 'Maplewood', 'Soulard', 'The Loop', 'Florissant', 'St. Charles', 'Clayton', 'Ballwin', 'Fenton', 'Belleville, IL', 'Dogtown', 'Affton', 'The Hill'];
const REPLIERS = [['Dale Crockpot', 'm', 'Arnold'], ['Tammy Glitterman', 'f', 'Crestwood'], ['Rex Fondue', 'm', 'Overland'], ['Darla Hubcap', 'f', 'Granite City, IL'], ['Vince Parmesan', 'm', 'The Hill'], ['Bonnie Tupperware', 'f', 'Mehlville'], ['Skip Laminate', 'm', 'Wentzville'], ['Joyce Thermos', 'f', 'Alton, IL']];
function visitor(v, i) {
  const txt = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n), name = txt(v.name, 14) || 'Somebody', job = txt(v.job, 26), likes = txt(v.likes, 60), age = Math.max(0, Math.min(160, parseInt(v.age, 10) || 0));
  let q = 2166136261; for (const ch of name + '|' + age + '|' + job + '|' + likes) q = Math.imul(q ^ ch.charCodeAt(0), 16777619) >>> 0;
  const r = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; }, pick = a => a[Math.floor(r() * a.length)];
  const things = likes.split(/,|&|\band\b|\//i).map(t => t.trim()).filter(Boolean), one = things.length ? pick(things) : '', low = t => t.charAt(0).toLowerCase() + t.slice(1);
  const bio = [pick([`${name} here.`, `Hello. It is ${name}.`, `My friends made me do this. I am ${name}.`, `${name}. That is the whole name, there is no more of it.`])];
  if (age) bio.push(age > 110 ? `I am ${age}, so I would like to keep this moving.` : age > 64 ? pick([`${age} years young, and I have the knees to prove otherwise.`, `I am ${age} and I have seen things. Mostly coupons.`]) : age < 25 ? pick([`I am ${age}, which my mother says is too young for this and also too old to still be at home.`, `${age}. I have a car. It is not running, but I have it.`]) : pick([`I am ${age}, give or take a birthday I skipped.`, `${age} years old and still not sure how to fold a fitted sheet.`, `At ${age} I know what I want. It is on the next line.`]));
  if (job) bio.push(pick([`By day I am a ${low(job)}. By night I am also a ${low(job)}, the hours are bad.`, `I work as a ${low(job)}. Please do not ask me to do it at dinner.`, `Professionally: ${low(job)}. Emotionally: also ${low(job)}.`, `I have been a ${low(job)} long enough to have opinions about it.`]));
  if (one) bio.push(pick([`I enjoy ${low(likes)}. If you also like ${low(one)}, that is already more than my last relationship had.`, `My interests are ${low(likes)}. I will bring up ${low(one)} within the first four minutes.`, `Looking for someone to share ${low(one)} with. The rest of the list is negotiable.`, `I am serious about ${low(one)}. Everything else I do casually.`]));
  const two = things.length > 1 ? things.find(t => t !== one) : '', area = pick(AREAS);
  // second paragraph: home life, the weekend, a confession
  const home = [pick([`I live alone in ${area} with a plant I have kept alive since March and a television that only gets two channels, both of them weather.`, `I rent the upstairs of a house in ${area}. The landlady is downstairs. She will be reading your letter before I do, so keep it clean for Doris.`, `I have my own place in ${area}, my own teeth, and a waterbed I am still paying off.`, `Home is ${area}. I have a couch, a fondue set I have used once, and a cat who will decide about you before I do.`])];
  home.push(pick([`A good weekend for me is ${one ? low(one) + ', then' : ''} a long drive to nowhere and a sandwich at the end of it.`, `On Saturdays you will find me at the mall, not buying anything, just walking with purpose.`, `Most weekends I ${one ? 'get in some ' + low(one) + ' and then' : ''} fall asleep in front of a movie I rented and will return late.`, `Sundays I call my mother, lose an argument, and feel better.`]));
  if (two) home.push(pick([`People say ${low(two)} and ${low(one)} do not go together. Those people have not met me.`, `I got into ${low(two)} after my divorce and I am not ashamed of it.`, `I will talk about ${low(two)} for as long as you let me. My record is a whole wedding reception.`]));
  home.push(pick([`I should tell you now that I cry at commercials, especially the one with the long distance phone call.`, `Full disclosure: I have been told I chew loudly, and I have decided the person was wrong.`, `I am not a jealous person but I do keep a list.`, `My ex would say I am stubborn. My ex was wrong about that and I can prove it at length.`, `I once won a radio contest and I have been chasing that feeling ever since.`]));
  // third paragraph: who they want, and the first date
  const want = [pick([`I am looking for somebody kind, with a steady hand and a reason to leave the house.`, `What I want is simple: someone who laughs at my jokes the second time I tell them.`, `Seeking a person who can parallel park. I cannot, and one of us has to.`, `I would like to meet someone who is not afraid of commitment, or at least not afraid of brunch.`])];
  if (job) want.push(pick([`You do not have to understand what a ${low(job)} does. I barely do. You only have to nod when I complain about it.`, `It would help if you were patient, because a ${low(job)} comes home tired and wants to be asked about their day in detail.`, `Other ${low(job)}s need not apply. One in the house is plenty.`]));
  want.push(pick([`For a first date I am thinking the salad bar at Ponderosa and then we see how brave we feel.`, `First date: miniature golf. I will let you win once.`, `We could start with a coffee. If that goes well, a second coffee. I do not rush.`, `I picture us at the drive-in, windows down, me explaining the movie.`]));
  if (age) want.push(age > 110 ? pick([`At ${age} I am not looking to waste anyone's afternoon, least of all mine.`, `I have outlived three doctors and I intend to outlive this ad.`]) : age > 64 ? `I have been patient for ${age} years and I can be patient a little longer, but not much.` : pick([`I am not getting any younger than ${age}, and neither, I assume, are you.`, `My horoscope says this is my year. It said that last year too, but it sounded less sure.`]));
  bio.push(pick(['Serious replies only. Semi-serious considered.', 'No smokers, no drummers.', 'Must have own car or a strong bicycle.', 'You: breathing, punctual. Me: flexible on punctual.', 'I answer every letter eventually.', 'Please do not write if you are my cousin Randy.']));
  const a = pick(REPLIERS); let b = pick(REPLIERS); if (b === a) b = REPLIERS[(REPLIERS.indexOf(a) + 3) % REPLIERS.length];
  const lineA = one ? pick([`hey this is me. I also enjoy ${low(one)}, or could start.`, `hey this is me. I have been told I am "a lot" about ${low(one)}.`]) : pick(['hey this is me. I have a boat and a positive outlook.', 'hey this is me. I am free most evenings and all mornings.']);
  const lineB = job ? pick([`I already know a ${low(job)} but I will take another.`, `Is ${low(job)} a real job. Asking for my sister.`]) : pick([`Is ${name} your real name. Mine is.`, 'Wrong page, I wanted the one about the pontoon. Hello anyway.']);
  return { n: name, a: age || '??', src: v.img, loc: area, d: 'Jun 15', own: true, t: [job, likes].filter(Boolean).join(' — ') || 'New in town', b: [age ? 'Age: ' + age : '', job, likes ? 'Interests: ' + likes : ''].filter(Boolean), bio: [bio.slice(0, -1).join(' '), home.join(' '), want.join(' ') + ' ' + bio[bio.length - 1]],
    r: [[a[0], a[1], a[2], lineA], [b[0], b[1], b[2], lineB]], pid: 91000 + (q % 8000), min: 10 + (i * 7) % 49 };
}
const SITE = 'http://www.stl-singles-connection.net/';
function buildSingles(w) {
  const S = { at: 'all', hist: [], fwd: [], seen: new Set() };
  w.body.style.overflow = 'hidden';
  const el = h(`<div class="sg"><div class="sg-bar"><button class="lt-btn" data-n="back">◀ Back</button><button class="lt-btn" data-n="fwd">▶</button><button class="lt-btn" data-n="home">Home</button><label>Address</label><input class="sg-url" readonly aria-label="Address"><button class="lt-btn" data-n="go">Go</button></div><div class="sg-page"></div></div>`);
  w.body.appendChild(el);
  const page = el.querySelector('.sg-page'), url = el.querySelector('.sg-url');
  const face = (n, g, extra) => portrait(n, Object.assign({ g }, extra));
  const foot = '<hr><p class="sg-ft">© 1985 stl singles connection &nbsp; <a data-x>help</a> &nbsp; <a data-x>terms</a> &nbsp; <a data-x>avoid scams</a><br>parody page — the photos are from a staged dating-tape photo series; the replies (and their drawn pictures) are made up; new listings come from the camera in the alley, and the machine writes their descriptions</p>';
  function render() {
    let mine = []; try { mine = ((opts.getProfiles && opts.getProfiles()) || []).filter(v => v && typeof v.img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.img)).map((v, i) => Object.assign(visitor(v, i), { raw: v })); } catch (e) { mine = []; }
    const ALL = mine.concat(PEOPLE); S.all = ALL;
    if (typeof S.at === 'number' && !ALL[S.at]) S.at = 'all';
    const at = S.at; let html = '';
    if (typeof at === 'number') {
      const p = ALL[at], pid = p.pid || 85000 + (at - mine.length) * 137;
      url.value = SITE + 'personals/' + pid + '.html'; w.title(p.n + ', ' + p.a + ' — NetVoyager');
      html = `<p><a data-go="all">stl singles connection</a> &gt; <a data-go="all">personals</a></p><hr>
        <h2>${esc(p.t)} - ${p.a} (${esc(p.loc)})</h2><p class="sg-g">Reply to: <a data-x>pers-${pid}@stl-singles-connection.net</a> &nbsp; Date: 1985-${p.d.replace('Jun ', '06-')}, 7:${p.min || 10 + (at - mine.length) * 3}PM CDT</p><hr>
        <div class="sg-post"><span class="sg-ph"><img loading="lazy" src="${p.src || PHOTO(p.f)}" width="232" height="290" alt="${esc(p.n)}${p.own ? ', a visitor to the room' : ', from the dating-tape photo series'}"></span><div><p><b>${esc(p.n.toUpperCase())}</b></p>${p.b.map(t => `<p>${esc(t)}</p>`).join('')}${[].concat(p.bio || []).map(t => `<p>${esc(t)}</p>`).join('')}
        <p class="sg-g">• Location: ${esc(p.loc)}<br>• it's NOT ok to contact this poster with services or other commercial interests<br>PostingID: ${pid}</p></div></div>
        <h4>replies (${p.r.length})</h4>${p.r.map(([n, g, loc, t, hx]) => `<div class="sg-rep"><span class="sg-ph"><img src="${face(n, g, hx)}" width="56" alt="drawn portrait"></span><div><b>${esc(n)}</b> <span class="sg-g">(${esc(loc)})</span> <span class="sg-pic">pic</span><p>${esc(t)}</p></div></div>`).join('')}
        <p><a data-x>reply to this post</a> &nbsp; <a data-go="all">back to listings</a>${p.own && opts.removeProfile ? ' &nbsp; <a data-del>remove this post</a>' : ''}</p>
        ${p.own && opts.removeProfile ? `<p class="sg-del" hidden>${p.raw && p.raw.id ? 'Moderator password: <input class="sg-pw" type="password" autocomplete="off" aria-label="Moderator password"> ' : 'This one is only on this computer. '}<button class="lt-btn" data-delgo>Remove for good</button> <span class="sg-delmsg sg-g"></span></p>` : ''}`;
    } else {
      url.value = SITE; w.title('STL Singles Connection — NetVoyager');
      const list = ALL.map((p, i) => [p, i]), days = [...new Set(list.map(([p]) => p.d))];
      const areas = ['Kirkwood', 'Webster Groves', 'Maplewood', 'Soulard', 'The Loop', 'Florissant', 'St. Charles', 'Clayton', 'Ballwin', 'Fenton', 'Belleville, IL'];
      html = `<h1>stl singles connection</h1><p class="sg-g">st. louis, mo area personals &nbsp;·&nbsp; serving the metro east too &nbsp;·&nbsp; est. 1985</p>
        <div class="sg-cols"><div class="sg-side"><p style="text-align:center"><a data-x>post to personals</a></p><b>personals</b><p><a data-go="all" style="font-weight:700">all personals</a> <span class="sg-g">${ALL.length}</span></p>
        <b>nearby</b>${areas.map(a => `<p class="sg-g">${a}</p>`).join('')}</div>
        <div class="sg-main"><p><a data-go="all">st louis</a> &gt; <a data-go="all">personals</a></p>${days.map(d => `<h4>${d}</h4>` + list.filter(([p]) => p.d === d).map(([p, i]) => `<p>${d} - <a data-go="${i}"${S.seen.has(i) ? ' class="v"' : ''}>${esc(p.n)}: ${esc(p.t)} - ${p.a}</a> <span class="sg-g">(${esc(p.loc)})</span> <span class="sg-pic">pic</span></p>`).join('')).join('')}
        <p class="sg-g" style="margin-top:10px">${list.length} postings · that is all of them</p></div></div>`;
    }
    page.innerHTML = html + foot; page.scrollTop = 0;
    el.querySelector('[data-n=back]').disabled = !S.hist.length; el.querySelector('[data-n=fwd]').disabled = !S.fwd.length;
    w.status('Done');
  }
  // Taking a visitor's listing (and their print on the wall) down. One that reached the shared archive needs the moderator's
  // password, which the database checks (notes.sql, slay_profile_delete); it is remembered on this computer once it has worked.
  async function removeNow() {
    const p = typeof S.at === 'number' && S.all ? S.all[S.at] : null, f = page.querySelector('.sg-del'); if (!p || !p.own || !f || S.busy) return;
    const pw = f.querySelector('.sg-pw'), msg = f.querySelector('.sg-delmsg'), pass = pw ? pw.value : '';
    if (pw && !pass) { msg.textContent = 'Type the password first.'; return; }
    S.busy = true; msg.textContent = 'Removing…';
    let r = 'error'; try { r = await opts.removeProfile(p.raw, pass); } catch (x) {}
    S.busy = false;
    if (r === 'ok' || r === 'gone') { if (pw) { try { localStorage.setItem('sdweb:slaymod', pass); } catch (x) {} } S.hist = S.hist.filter(v => typeof v !== 'number'); S.fwd = []; S.at = 'all'; render(); return; }
    if (page.contains(msg)) msg.textContent = r === 'denied' ? 'Wrong password.' : r === 'setup' ? 'The database has no delete function yet: run the last part of notes.sql.' : 'Could not reach the archive. Try again.';
  }
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('sg-pw')) { e.preventDefault(); removeNow(); } });
  function go(to) { if (to === S.at) return; S.hist.push(S.at); S.fwd = []; S.at = to; if (typeof to === 'number') S.seen.add(to); render(); }
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-go]'); if (a) { const v = a.dataset.go; return go(/^\d+$/.test(v) ? +v : v); }
    if (e.target.closest('[data-del]')) { const f = page.querySelector('.sg-del'); if (!f) return; f.hidden = !f.hidden; const pw = f.querySelector('.sg-pw'); if (pw && !f.hidden) { try { pw.value = localStorage.getItem('sdweb:slaymod') || ''; } catch (x) {} pw.focus(); } return; }
    if (e.target.closest('[data-delgo]')) return void removeNow();
    if (e.target.closest('[data-x]')) return dialog('NetVoyager', 'This is a parody page — there is nobody to write to, and the replies are made up.');
    const n = e.target.closest('[data-n]'); if (!n) return;
    if (n.dataset.n === 'back' && S.hist.length) { S.fwd.push(S.at); S.at = S.hist.pop(); render(); }
    else if (n.dataset.n === 'fwd' && S.fwd.length) { S.hist.push(S.at); S.at = S.fwd.pop(); render(); }
    else if (n.dataset.n === 'home') go('all'); else if (n.dataset.n === 'go') render();
  });
  render();
}

// ------------------------------------------------------------------ public
export function init(o = {}) {
  opts = o; if (root) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const ids = Object.keys(APPS);
  root = h(`<div id="lt" tabindex="-1" role="dialog" aria-label="Laptop"><div class="lt-lap"><button class="lt-bx" aria-label="Close the laptop" title="Close the laptop">×</button>
    <div class="lt-scr"><div class="lt-desk"><div class="lt-wm"><img src="${LOGO}" alt=""><span>slayOS<small>home edition · not a real computer</small></span></div>
      <div class="lt-icons">${ids.map(id => `<button class="lt-ic" data-app="${id}"><span>${ICON[id]}</span><b>${esc(APPS[id].title)}</b></button>`).join('')}</div></div>
      <div class="lt-menu off"><div class="lt-mh"><img src="${LOGO}" alt=""><span>fan #1</span></div>${ids.map(id => `<button class="lt-mi" data-app="${id}"><span>${ICON[id]}</span><span style="width:auto;height:auto"><b>${esc(APPS[id].title)}</b><small>${esc(APPS[id].sub)}</small></span></button>`).join('')}
        <div class="lt-mf"><button class="lt-mi" data-off><span>${ICON.power}</span>Shut down</button></div></div>
      <div class="lt-bar"><button class="lt-start"><img src="${LOGO}" alt="">start</button><div class="lt-tasks"></div><div class="lt-tray"><i></i><span class="lt-clock"></span></div></div>
    </div><div class="lt-brand">slayOS</div><button class="lt-pw" title="Shut down"><i></i>POWER</button></div></div>`);
  document.body.appendChild(root);
  scr = root.querySelector('.lt-scr'); desk = root.querySelector('.lt-desk'); tasks = root.querySelector('.lt-tasks'); menu = root.querySelector('.lt-menu'); clockEl = root.querySelector('.lt-clock'); startBtn = root.querySelector('.lt-start');
  bindDrag();
  root.addEventListener('click', e => {
    if (e.target === root || e.target.closest('.lt-bx') || e.target.closest('.lt-pw') || e.target.closest('[data-off]')) return close();
    if (e.target.closest('.lt-start')) return toggleMenu();
    const mi = e.target.closest('.lt-mi[data-app]'); if (mi) return openApp(mi.dataset.app);
    if (!e.target.closest('.lt-menu')) toggleMenu(false);
    const tb = e.target.closest('.lt-tb[data-w]');
    if (tb) { const id = tb.closest('.lt-win').dataset.app; if (tb.dataset.w === 'x') closeWin(id); else if (tb.dataset.w === 'min') minWin(id); else wins[id].el.classList.toggle('max'); return; }
    const task = e.target.closest('.lt-task');
    if (task) { const id = task.dataset.app, w = wins[id]; if (!w.min && topWin() === id && w.el.classList.contains('act')) minWin(id); else { w.min = false; w.el.classList.remove('off'); focusWin(id); } return; }
    const ic = e.target.closest('.lt-ic');
    if (ic) { select(ic.dataset.app); focusWin(null); if (e.pointerType === 'touch') openApp(ic.dataset.app); return; }
    if (e.target === desk || e.target.closest('.lt-wm')) { select(null); focusWin(null); }
  });
  root.addEventListener('dblclick', e => { const ic = e.target.closest('.lt-ic'); if (ic) openApp(ic.dataset.app); const tt = e.target.closest('.lt-tt'); if (tt && !e.target.closest('.lt-tb') && tt.parentElement.dataset.app) tt.parentElement.classList.toggle('max'); });
  root.addEventListener('pointerdown', e => { if (!e.target.closest('input, button, a')) setTimeout(() => { if (isOn && !root.contains(document.activeElement)) root.focus({ preventScroll: true }); }, 0); });
  ['wheel', 'contextmenu'].forEach(ev => root.addEventListener(ev, e => e.stopPropagation()));
}
export function open() {
  if (!root || isOn) return; isOn = true;
  root.classList.add('on'); layout(); tick(); clockT = setInterval(tick, 15000);
  window.addEventListener('resize', layout); window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true);
  for (const k in wins) if (wins[k].open && wins[k].api.show && !wins[k].min) wins[k].api.show();
  root.focus({ preventScroll: true });
  if (opts.onOpen) opts.onOpen();
}
export function close() {
  if (!root || !isOn) return; isOn = false;
  root.classList.remove('on'); clearInterval(clockT); toggleMenu(false); if (dlg) { dlg.remove(); dlg = null; }
  window.removeEventListener('resize', layout); window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true);
  if (opts.onClose) opts.onClose();
}
export const isOpen = () => isOn;
// the Singles page's people and writing, for the phone page (post.html)
export { visitor, PEOPLE, PHOTO, portrait };
