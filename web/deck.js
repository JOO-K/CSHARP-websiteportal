/* ════════════════════════════════════════════════════════════════════════════
   THE HOME DECK (Eric 12-07: "push the reviews down a bit to add some options
   at the top, so you can find the swipe page easier … a custom svg that is like
   our bento but a lot longer and shorter so we can fit multiple options, fluid
   and angular").

   The app's bento, stretched into a long low bar. Now (round 4):
     · ONE rounded shell (R 20), a darker shade of the site's own background;
     · rounded boxes inset inside it: Sign up · Artists · Albums · Songs;
     · a GROOVE up from the bottom edge at the centre (under the top bar's
       logo), round at the top, the CD turning slowly in it with room to
       breathe, "Listen now" under it → #/discover.
   (Rounds 1–3 had a pill notch top-right and a notch up from the bottom.)
   Geometry is computed in px from the bar's width (ResizeObserver), so the
   path and the HTML boxes on top of it always agree.
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;

  const H = 240;          // shell height (168 → 210, 12-07: "a bit short"; → 260, 12-09: room for the quick sign-up; → 240, 12-15: "20px smaller")
  const R = 22;           // shell corner radius = box radius 14 + the 8px margin, so the corners run concentric (round 6)
  const G = 8;            // inset / gap between boxes
  const CDR = 54;         // CD radius
  const RING = 16;        // the gap between the CD and the groove around it (round 5: 10 → 16, room to breathe)
  const F = R;            // the groove's mouth rounds out exactly like the bar's outer corners (round 6: 12 → R)

  /* A rounded orthogonal polygon: pts clockwise, every corner rounded by r
     (concave corners become fillets automatically). */
  function roundPoly(pts, r) {
    const n = pts.length, P = (i) => pts[(i + n) % n];
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = P(i - 1), b = P(i), c = P(i + 1);
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const rr = Math.min(r, l1 / 2, l2 / 2);
      const u1 = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], u2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2];
      const p1 = [b[0] - u1[0] * rr, b[1] - u1[1] * rr], p2 = [b[0] + u2[0] * rr, b[1] + u2[1] * rr];
      const sweep = (u1[0] * u2[1] - u1[1] * u2[0]) > 0 ? 1 : 0;   // right turn (clockwise) = 1
      d += (i ? 'L' : 'M') + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) +
           'A' + rr + ' ' + rr + ' 0 0 ' + sweep + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d + 'Z';
  }

  /* Round 2 (Eric 12-07): [Sign up] [CD — centred, under the top bar's logo]
     [Artists] [Albums] [Songs]. No pill / top notch. The CD's slot sits at the
     bar's centre; Sign up fills the left half, the three share the right. */
  function layout(W) {
    const slot = 2 * (CDR + RING);       // the groove itself; the boxes stop G short of it, the same margin as the outer edge (round 6)
    const mid = W / 2, notchL = mid - slot / 2, notchR = mid + slot / 2;
    const leftW = notchL - 2 * G;                              // Sign up
    const small = (W - notchR - 4 * G) / 3;                    // the three
    const xB = notchR + G, xC = xB + small + G, xD = xC + small + G;
    /* Round 5 (Eric 12-07): a GROOVE the CD slots into — up from the bottom
       edge, its top a half-circle round the CD (which sits at the bar's
       centre), with RING px of air all round. Drawn clockwise by hand. */
    const hr = CDR + RING, c = H / 2, n = v => v.toFixed(1);
    const shell = `M${R} 0H${n(W - R)}A${R} ${R} 0 0 1 ${n(W)} ${R}V${H - R}A${R} ${R} 0 0 1 ${n(W - R)} ${H}` +
      `H${n(mid + hr + F)}A${F} ${F} 0 0 1 ${n(mid + hr)} ${H - F}V${c}A${hr} ${hr} 0 0 0 ${n(mid - hr)} ${c}` +
      `V${H - F}A${F} ${F} 0 0 1 ${n(mid - hr - F)} ${H}H${R}A${R} ${R} 0 0 1 0 ${H - R}V${R}A${R} ${R} 0 0 1 ${R} 0Z`;
    const box = (x, w) => ({ x, y: G, w, h: H - 2 * G });
    return {
      shell,
      boxes: { signup: box(G, leftW), artists: box(xB, small), albums: box(xC, small), songs: box(xD, small) },
      cd: { cx: mid, cy: H / 2 },                              // centred, level with the boxes
    };
  }

  /* 12-09 (Eric: "the sign-up bar is using my tastes — use popular electronic albums from Deezer instead, and classical
     and classic rock"): the CD's album and the boxes' pictures come from DEEZER — chart/106 (Electronic) + chart/98
     (Classical) albums, and classic rock from Deezer's top "classic rock" playlist (there's no classic-rock chart: its
     tracks' albums). Kept as raw entries in sdweb:deck-pool for 6h so the bar is instant next time (refreshed quietly);
     the first visit paints the bar, then again once Deezer answers. The shelf only if Deezer can't be reached. */
  const POOL_KEY = 'deck-pool', POOL_TTL = 6 * 3600 * 1000;
  const toAlbum = e => { const a = SD.fromDz({ id: e.id, title: e.title, cover_xl: e.cover, release_date: e.year ? e.year + '-01-01' : '' }, { name: e.artist, id: e.artistId }); if (!a.genre) a.genre = e.genre; a._artistPic = e.artistPic; return a; };
  function poolNow() { const c = SD.load(POOL_KEY, null); return c && c.list && c.list.length ? c.list.map(toAlbum) : null; }
  function fetchPool() {
    if (fetchPool.p) return fetchPool.p;
    const fromAlbum = (x, genre) => x && x.title && x.artist && (x.cover_xl || x.cover_big) ? { id: x.id, title: x.title, cover: x.cover_xl || x.cover_big, artist: x.artist.name, artistId: x.artist.id, artistPic: x.artist.picture_xl || x.artist.picture_big || '', year: parseInt(String(x.release_date || '').slice(0, 4), 10) || 0, genre } : null;
    const chart = (id, genre) => SD.dz('chart/' + id + '/albums?limit=20').then(r => ((r && r.data) || []).map(x => fromAlbum(x, genre)).filter(Boolean)).catch(() => []);
    const rock = SD.dz('search/playlist?q=' + encodeURIComponent('classic rock') + '&limit=1')
      .then(r => { const pl = r && r.data && r.data[0]; return pl ? SD.dz('playlist/' + pl.id + '/tracks?limit=80') : null; })
      .then(r => { const seen = new Set(), out = [];
        ((r && r.data) || []).forEach(t => { const al = t.album; if (!al || seen.has(al.id)) return; seen.add(al.id); const e = fromAlbum(Object.assign({}, al, { artist: t.artist }), 'Rock'); if (e) out.push(e); });
        return out.slice(0, 20); }).catch(() => []);
    return (fetchPool.p = Promise.all([chart(106, 'Electronic'), chart(98, 'Classical'), rock]).then(ls => {
      const list = [].concat(...ls);
      if (list.length) SD.save(POOL_KEY, { at: Date.now(), list });
      return list;
    }));
  }
  function featured(pool) {
    if (!pool || !pool.length) pool = SD.archive.filter(a => a.image && (a.rating || 0) >= 4);   // Deezer unreachable
    // a different one every time Home renders (Eric 12-07), never the same twice in a row
    let a;
    do { a = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && a === featured.last);
    featured.last = a;
    return a || SD.archive[0];
  }
  const IC = {
    artist: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>',
    album: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/></svg>',
  };

  SD.homeDeck = function (host) {
    const c = SD.load(POOL_KEY, null), pool = poolNow();
    if (!pool || !c || Date.now() - c.at > POOL_TTL) fetchPool().then(list => { if (!pool && list.length && host.isConnected) SD.homeDeck(host); });   // first visit: paint again with Deezer's
    const src = pool || [];
    const a = featured(src);
    /* the three small boxes get their own random picture each time too (Eric
       12-07): an artist's photo, another album's cover, and a third cover for
       Songs — all different from the CD's album and from each other. */
    const pick = (ok) => { const p = (src.length ? src : SD.archive).filter(x => x.image && x !== a && ok(x) && !used.has(x)); const x = p[Math.floor(Math.random() * p.length)]; if (x) used.add(x); return x; };
    const used = new Set();
    const artPic = x => x._artistPic || SD.artistImg(x.artist);
    const arA = pick(x => !!artPic(x)), alA = pick(() => true), soA = pick(() => true);
    const trend = [pick(() => true), pick(() => true), pick(() => true), pick(() => true)].filter(Boolean);   // the Trending box's little cover row
    const art = (src, round) => src ? `<img class="dk-pic${round ? ' dk-pic--round' : ''}" src="${esc(src)}" alt="" loading="lazy">` : '';
    // 12-09: QUICK SIGN-UP (Eric: "the quick Google and other links that sign-up things have, so you can make an account
    // quickly") — Google · Apple · Spotify as round marks, Email as a pill; no accounts yet, so each toasts "coming soon"
    const AUTH = [['Google', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"/></svg>'], ['Apple', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.2-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.6-1-2.6-4.3zM14 5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z"/></svg>'], ['Spotify', '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1DB954"/><path fill="none" style="stroke:#111" stroke-width="1.7" stroke-linecap="round" d="M7 9.2c3.4-1 7.2-.7 10.2 1M7.6 12.3c2.8-.8 6-.5 8.5.9M8.2 15.2c2.2-.6 4.6-.4 6.6.7"/></svg>']].map(([n, ic]) => `<button type="button" class="dk-au" data-act="signup" data-auth="${n}" aria-label="Continue with ${n}" title="Continue with ${n}">${ic}</button>`).join('')
      + `<button type="button" class="dk-au dk-au--mail" data-act="signup" data-auth="email"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><span>Email</span></button>`;
    // 12-09: the shell is filled with the spinning CD's cover, BLURRED (Eric: "use the blurred album image in that custom svg")
    const uid = Math.random().toString(36).slice(2, 8);
    // 12-15: the homepage search wears the same blurred cover (pages.js .bvq-bg reads --dk-cover)
    if (a && a.image) document.documentElement.style.setProperty('--dk-cover', 'url("' + String(a.image).replace(/["\\]/g, '') + '")');
    host.innerHTML = `
      <div class="dk" style="--dk-h:${H}px">
        <svg class="dk-svg" aria-hidden="true">
          <defs>
            <clipPath id="dkClip${uid}"><path class="dk-clip" clip-rule="evenodd"/></clipPath>
            <filter id="dkBlur${uid}" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="38"/></filter>
          </defs>
          <path class="dk-shell"/>
          <g clip-path="url(#dkClip${uid})">
            <image class="dk-blur" href="${esc(a.image)}" preserveAspectRatio="xMidYMid slice" filter="url(#dkBlur${uid})"/>
            <path class="dk-dim"/>
          </g>
        </svg>
        ${SD.loggedIn && SD.loggedIn()
          /* 12-09 (Eric: "replace Sign up after you log in with the Trending page in that box") */
          ? `<a class="dk-box dk-signup dk-trend" data-k="signup" href="#/trending">
          <img class="dk-bg" src="${esc(a.image)}" alt="">
          <b class="dk-big">Trending</b>
          <span class="dk-sub">What everyone is spinning this week</span>
          <span class="dk-trc">${trend.map(x => `<img src="${esc(x.image)}" alt="" loading="lazy">`).join('')}<i>${ICO.arrow}</i></span>
        </a>`
          : `<div class="dk-box dk-signup" data-k="signup">
          <img class="dk-bg" src="${esc(a.image)}" alt="">
          <b class="dk-big">Sign up</b>
          <span class="dk-sub">Make an account to rate, review and keep your listening log</span>
          <div class="dk-auth">${AUTH}</div>
        </div>`}
        <a class="dk-box" data-k="artists" href="#/artists">${art(arA && artPic(arA), true)}<span class="dk-ico">${IC.artist}</span><b>Artists</b></a>
        <a class="dk-box" data-k="albums" href="#/albums">${art(alA && alA.image)}<span class="dk-ico">${IC.album}</span><b>Albums</b></a>
        <a class="dk-box" data-k="songs" href="#/songs">${art(soA && soA.image)}<span class="dk-ico">${ICO.note}</span><b>Songs</b></a>
        <a class="dk-cd" href="${a && a.key ? '#/play/' + encodeURIComponent(a.key) : '#/discover'}" aria-label="Listen to ${esc(a ? a.album : '')} on Discover">
          <span class="cd"><img src="${esc(a.image)}" alt=""><i class="cd-hole"></i></span>
          <span class="dk-cd-t">Listen now</span>
        </a>
      </div>`;
    const dk = host.querySelector('.dk');

    const place = (el, b) => Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
    function draw() {
      const W = dk.clientWidth; if (!W) return;
      const L = layout(W);
      const svg = dk.querySelector('.dk-svg');
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('width', W); svg.setAttribute('height', H);
      svg.querySelector('.dk-shell').setAttribute('d', L.shell);
      svg.querySelector('.dk-clip').setAttribute('d', L.shell);
      svg.querySelector('.dk-dim').setAttribute('d', `M0 0H${W}V${H}H0Z`);
      Object.entries({ x: -W * 0.3, y: -H * 0.8, width: W * 1.6, height: H * 2.6 })   /* 12-16: 1.2 → 1.6 wide, room for the drift (desk.css dkDrift) */.forEach(([k, v]) => svg.querySelector('.dk-blur').setAttribute(k, v));
      Object.entries(L.boxes).forEach(([k, b]) => place(dk.querySelector(`[data-k="${k}"]`), b));
      Object.assign(dk.querySelector('.dk-cd').style, { left: (L.cd.cx - CDR) + 'px', top: (L.cd.cy - CDR) + 'px', width: CDR * 2 + 'px', height: CDR * 2 + 'px' });
    }
    draw();
    new ResizeObserver(draw).observe(dk);
  };
})();
