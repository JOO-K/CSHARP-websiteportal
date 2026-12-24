/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — HOME = SWIPE (csharpdeveloper's doomscroll.js, widened)
   ═══════════════════════════════════════════════════════════════════════════
   One album at a time, the CD in the middle spinning while its 30s Deezer
   preview plays; the big score + discs above it (the discs rate — gold is the
   community, green is yours); title + artist under it, then THE PLAYER (the
   site's one player is docked here on Home: song, scrubber wave, controls,
   volume — off Home it floats as a small pill). Rail (Like · Listened · Later ·
   Share · Review) right of the CD, album ↑ / ↓ left of it.
     left  = the WHOLE song list (Popular first · Chrono, song hearts) + the
             streaming services as their app-icon tiles
     right = the album's popular reviews (read in full on click)
   Change album with the wheel / trackpad, ↑ ↓ (or J K), or the arrows.
   Space plays / pauses. A finished preview plays the next SONG; the end of
   the album moves on to the next ALBUM (sd:queue-end), as in the app.
   THE FEED PICKER (12-23, Trending's picker): the feed's name in big text top left
   (Popular / a vibe / a genre / a decade / an artist). Press it: the score, the CD
   and the title blur as far as the page's own background and the choices sit on
   them (web/picks.js). A vibe or genre only opens its subs: the feed
   changes when All, a sub, a decade or Popular is pressed, which also closes it. The
   magnifier = artists and albums (an artist deals their discography in release
   order, an album starts there). Click off it, or Esc, to close.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;
  const SW = SD.swipe = { list: [], i: 0, mode: 'foryou', genres: [], pick: null, disco: null, sort: 'popular', revSort: 'popular', revDate: 'all', armed: false, root: null };

  /* ── the feed ──────────────────────────────────────────────────────────── */
  function shuffle(arr, seed) {
    const r = SD.rand(seed), a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const SESSION = String(Date.now());
  function dzAlbums(path) {
    return SD.dz(path).then(r => ((r && r.data) || []).filter(x => x && x.title && x.artist).map(x => SD.fromDz(x))).catch(() => []);
  }
  // Mix Deezer albums into the part of the feed still ahead (shelf, Deezer, shelf…), keeping the album on screen.
  function mixIn(extra, every, want) {
    if (want() || !extra.length) return;
    const seen = new Set(SW.list.map(a => a.key)), add = extra.filter(a => !seen.has(a.key) && seen.add(a.key));
    const head = SW.list.slice(0, SW.i + 1), tail = SW.list.slice(SW.i + 1), out = [];
    tail.forEach((a, n) => { out.push(a); if (n % every === every - 1 && add.length) out.push(add.shift()); });
    SW.list = head.concat(out, add);
    paintNav();
  }
  // Drop a few albums at random points in the part of the feed still ahead (never the next one up, never behind you).
  function scatter(extra, stale, seed) {
    if (stale() || !extra.length) return;
    const seen = new Set(SW.list.map(a => a.key)), add = extra.filter(a => !seen.has(a.key) && seen.add(a.key));
    const head = SW.list.slice(0, SW.i + 2), tail = SW.list.slice(SW.i + 2), r = SD.rand('sc' + seed + SESSION);
    add.forEach(a => tail.splice(Math.floor(r() * (tail.length + 1)), 0, a));
    SW.list = head.concat(tail);
    paintNav();
  }
  // the genre tree's mains → Deezer chart ids [id, tag] (no 1:1 for Indie / Punk / World / Experimental: the nearest)
  const GENRE_DZ = {
    Electronic: [[106]], Rock: [[152]], Alternative: [[85]], Indie: [[85]], Pop: [[132]], 'Hip-Hop': [[116]],
    'R&B': [[165], [169, 'Soul & Funk']], Jazz: [[129]], Metal: [[464]], Punk: [[152]], Folk: [[466]], Country: [[84]],
    World: [[2, 'African'], [16, 'Asian Music'], [197, 'Latin'], [75, 'Brazilian']], Classical: [[98]], Soundtrack: [[173]],
    Experimental: [[106], [85]],
  };
  SD.feedLabel = () => SW.mode === 'disco' && SW.disco ? SW.disco.name
    : SW.mode === 'genres' && SW.genres.length ? SW.genres[0] + (SW.genres.length > 1 ? ' +' + (SW.genres.length - 1) : '')
    : SW.mode === 'pick' && SW.pick ? SW.pick.sub || SW.pick.w
    : SW.mode === 'all' ? 'Everything' : 'Popular';
  function deal(mode) {
    SW.mode = mode;
    if (mode === 'disco') { SW.list = SW.disco ? SW.disco.list.slice() : []; return Promise.resolve(); }
    if (mode === 'all') {
      SW.list = SD.archive.slice().sort((x, y) => (y.reviewCount || 0) - (x.reviewCount || 0));
      dzAlbums('chart/0/albums?limit=80').then(extra => mixIn(shuffle(extra, 'dz' + SESSION), 1, () => SW.mode !== mode));
      return Promise.resolve();
    }
    if (mode === 'foryou') {
      // 12-09 (Eric: "reset this to a blank state, no preference, general off Deezer"): FOR YOU is Deezer only.
      // It starts as soon as the GLOBAL chart is in (one request), then a few from each genre chart are folded
      // into what's still ahead, two chart albums to one genre pick, one request at a time in the background
      // (Deezer is paced; 13 up front kept the page blank for seconds). The shelf only if Deezer can't be reached.
      SW.list = [];
      const stale = () => SW.mode !== 'foryou';
      const GEN = [['Pop', 132], ['Hip-Hop', 116], ['Rock', 152], ['Electronic', 106], ['R&B', 165], ['Alternative', 85],
        ['Latin', 197], ['Asian Music', 16], ['Jazz', 129], ['Country', 84], ['Classical', 98], ['Soundtrack', 173]];
      return dzAlbums('chart/0/albums?limit=60').then(top => {
        if (stale()) return;
        const head = SW.list.slice(0, SW.i + 1);   // an album opened by link (#/play/…) while this loaded stays in front
        const rest = top.length ? shuffle(top, 'fyt' + SESSION) : shuffle(SD.archive, 'fy' + SESSION);
        SW.list = head.concat(rest.filter(x => head.indexOf(x) < 0));
        paintNav();
        if (!top.length) return;
        shuffle(GEN, 'fyg' + SESSION).reduce((acc, [g, id]) => acc.then(() => stale() ? null :
          dzAlbums('chart/' + id + '/albums?limit=8').then(l => { l.forEach(a => { if (!a.genre) a.genre = g; }); scatter(shuffle(l, 'fyg' + g + SESSION).slice(0, 4), stale, g); })),
          new Promise(r => setTimeout(r, 1500)));   // let the first album's own requests (tracks, lyrics) go first
      });
    }
    // A VIBE, A SUBGENRE or A DECADE (12-23): its albums from picks.js, one per artist first, dealt in a fresh order
    if (mode === 'pick') {
      const p = SW.pick;
      SW.list = [];
      return SD.picks.albums(p.tab, p.w, p.sub).then(l => {
        if (SW.mode !== 'pick' || SW.pick !== p) return;
        const head = SW.list.slice(0, SW.i + 1);
        if (p.tab === 'Genre') l.forEach(a => { if (!a.genre) a.genre = p.sub || p.w; });
        SW.list = head.concat(shuffle(l, 'pk' + p.tab + p.w + p.sub + SESSION).filter(x => head.indexOf(x) < 0));
        paintNav();
      });
    }
    // GENRES (12-09, Eric: "when I go to genres it goes back to my selections, not Deezer's catalogue"): Deezer
    // only, like For You — each picked genre's Deezer chart(s) (a sub-genre uses its main's), shuffled together;
    // the shelf's matches only if Deezer can't be reached. Albums are tagged with their chart's genre.
    const picks = SW.genres.slice();
    const stale = () => SW.mode !== 'genres' || SW.genres.join() !== picks.join();
    const mains = [...new Set(picks.map(g => SD.GENRE_TREE[g] ? g : SD.mainOf(g)).filter(Boolean))];
    const charts = [...new Map([].concat(...mains.map(m => (GENRE_DZ[m] || []).map(([id, tag]) => [id, tag || m])))).entries()];
    const shelf = () => shuffle(SD.archive.filter(a => picks.some(g => SD.pickMatch(a, g))), 'g' + picks.join() + SESSION);
    SW.list = [];
    if (!charts.length) { SW.list = shelf(); return Promise.resolve(); }
    return Promise.all(charts.map(([id, tag]) => dzAlbums('chart/' + id + '/albums?limit=50').then(l => { l.forEach(a => { if (!a.genre) a.genre = tag; }); return l; })))
      .then(ls => {
        if (stale()) return;
        const seen = new Set(), out = [];
        shuffle([].concat(...ls), 'gd' + picks.join() + SESSION).forEach(a => { if (!seen.has(a.key)) { seen.add(a.key); out.push(a); } });
        const head = SW.list.slice(0, SW.i + 1);
        SW.list = head.concat((out.length ? out : shelf()).filter(x => head.indexOf(x) < 0));
        paintNav();
      });
  }
  // #/feed/<genre> (the Trending page's genre tiles) and the picker land here.
  SD.swipeFeed = function (g) {
    if (g === 'foryou' || g === 'all') { if (SW.mode === g) return; SW.mode = g; SW.genres = []; }
    else { if (SW.mode === 'genres' && SW.genres.join() === g) return; SW.mode = 'genres'; SW.genres = [g]; }
    SW.list = []; SW.i = 0;
  };

  /* ── markup ────────────────────────────────────────────────────────────── */
  // 12-09 LOADER: the Spindeck mark (shop.js SD.logoSvg's geometry: belt, record, motor) as a 3px outline drawing
  // itself round the CD while an album loads; its record ring is sized to the CD (desk.css .sw-loader).
  const LOADER = `<svg class="sw-loader" viewBox="0 0 221 221" aria-hidden="true">
      <path pathLength="1" d="M110.5 221A110.5 110.5 0 1 1 221 110.5V198.5A22.5 22.5 0 0 1 198.5 221Z"/>
      <circle pathLength="1" cx="110.5" cy="110.5" r="93.6"/>
      <circle pathLength="1" cx="194.67" cy="194.67" r="15.4"/>
    </svg>`;
  function shell() {
    return `
    <section class="sw" tabindex="-1">
      <div class="sw-bg"><div class="sw-bgimg"></div></div>
      <div class="sw-grid">
        <aside class="sw-col sw-left"><div class="sw-pane"></div></aside>
        <div class="sw-center">
          <button type="button" class="sw-genbtn" data-pick aria-haspopup="dialog" aria-expanded="false"></button>
          <div class="sw-pick" hidden role="dialog" aria-label="Choose what to discover"></div>
          <div class="sw-hint"><kbd>↑</kbd><kbd>↓</kbd> or scroll to swipe · <kbd>space</kbd> to play</div>
          <div class="sw-score"></div>
          <div class="sw-cdwrap">
            <div class="sw-cd" role="button" tabindex="0" aria-label="Play or pause the preview">
              <div class="sw-discs"></div>
              <span class="sw-cdplay" aria-hidden="true">${ICO.play}</span>
              ${LOADER}
            </div>
            <div class="sw-rail"></div>
          </div>
          <div class="sw-title"></div>
          <div class="sw-dock"></div>
        </div>
        <aside class="sw-col sw-right"><div class="sw-pane"></div></aside>
      </div>
    </section>`;
  }

  function scoreHtml(a) {
    const m = SD.mark(a.key), mine = m.rating > 0;
    return `
      ${mine ? `<div class="sw-side is-mine"><b>Your rating</b><span>· avg ${SD.num(a.rating)}</span></div>` : ''}
      <div class="sw-score-row${mine ? ' is-mine' : ''}">
        <div class="sw-big">${SD.num(mine ? m.rating : a.rating)}</div>
      </div>
      ${SD.discs(mine ? m.rating : a.rating, { cls: mine ? 'is-mine' : '' })}`;   // 12-09: display only — no rating from the discs here
  }
  function titleHtml(a) {
    return `
      <a class="sw-album" href="${SD.albumHref(a)}">${esc(a.album)}</a>
      <div class="sw-artist"><a href="${SD.artistHref(a.artist)}">${esc(a.artist)}</a>${a.year ? `<span class="sw-year">${a.year}</span>` : ''}${a.genre ? `<span class="sw-genre">${esc(a.genre)}</span>` : ''}</div>`;
  }
  function railHtml(a) {
    const m = SD.mark(a.key);
    const b = (cls, on, ico, lbl, extra) => `<button type="button" class="rb rb-${cls}${on ? ' on' : ''}" data-rail="${cls}">${extra || ''}${ico}<span>${lbl}</span></button>`;
    return b('fav', m.fav, ICO.heart, 'Like', `<b class="rb-n">${SD.fmtN(SD.likeCount(a))}</b>`) +
      b('listened', m.listened, ICO.ear, 'Listened') +
      b('later', m.later, ICO.clock, 'Later') +
      b('share', false, ICO.share, 'Share') +
      b('review', !!m.text, ICO.pen, m.text ? 'Edit review' : 'Review');
  }
  // 12-09 MOCK AD: a Sennheiser-style banner in the pocket left of the streaming tiles. NOT a real ad
  // (says so in its title; clicking just toasts). Brand drawn as plain text, no logo file — swap for a
  // real or house ad before the site is shown publicly. Left edge = the song numbers.
  const AD_HTML = `<a class="gad" href="#" data-ad title="Ad placement mockup — not a real ad">
      <span class="gad-body"><span class="gad-brand">SENNHEISER</span><b class="gad-h">MOMENTUM 4 Wireless</b><span class="gad-d">Up to 60 hours of playtime</span><span class="gad-cta">Shop now</span></span>
      <span class="gad-img"><svg viewBox="0 0 120 100" aria-hidden="true"><defs><linearGradient id="gadBand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5a5f"/><stop offset="1" stop-color="#1c1c1f"/></linearGradient><linearGradient id="gadCup" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a4a50"/><stop offset="1" stop-color="#101012"/></linearGradient></defs><path d="M26 58 C26 20 94 20 94 58" style="fill:none;stroke:url(#gadBand);stroke-width:7;stroke-linecap:round"/><path d="M30 56 C31 27 89 27 90 56" style="fill:none;stroke:#8a8a90;stroke-width:1.2;opacity:.6"/><rect x="14" y="52" width="26" height="38" rx="12" style="fill:url(#gadCup);stroke:none"/><rect x="80" y="52" width="26" height="38" rx="12" style="fill:url(#gadCup);stroke:none"/><rect x="17" y="57" width="6" height="26" rx="3" style="fill:#77777d;stroke:none;opacity:.55"/><rect x="97" y="57" width="6" height="26" rx="3" style="fill:#77777d;stroke:none;opacity:.55"/></svg></span>
      <span class="gad-ch"><svg viewBox="0 0 15 15" aria-hidden="true"><path d="M1 1h13v13z" fill="#00aecd" style="stroke:none"/><circle cx="10.2" cy="5" r="1.1" fill="#fff" style="stroke:none"/><path d="M10.2 7.2v4" stroke="#fff" stroke-width="1.5"/></svg><svg viewBox="0 0 15 15" aria-hidden="true"><path d="M4 4l7 7M11 4l-7 7" stroke="#00aecd" stroke-width="1.6"/></svg></span></a>`;
  // LEFT: the songs (Popular first), then where to listen.
  function leftHtml(a) {
    return `
      <div class="sw-songs">
      <div class="sw-h">Songs
        <div class="seg">${[['popular', 'Popular'], ['chrono', 'Chrono']].map(([id, l]) => `<button type="button" data-sort="${id}" class="${SW.sort === id ? 'on' : ''}">${l}</button>`).join('')}</div>
      </div>
      <ol class="tl sw-tracks"><li class="tl-msg">Loading songs…</li></ol>
      </div>
      <div class="sw-svcwrap">${AD_HTML}${SD.svcHtml(a)}</div>`;
  }
  // RIGHT: the album's reviews (yours first when you have one), with a Sort by and a Date filter.
  const REV_SORTS = [['popular', 'Popular'], ['new', 'New'], ['controversial', 'Controversial']];
  const REV_DATES = [['today', 'Today', 24, 'today'], ['week', 'This week', 168, 'this week'], ['30d', '30 days', 720, 'the last 30 days'], ['year', 'This year', 8760, 'this year'], ['all', 'Everything', Infinity, '', 'All']];
  // "14m" / "5h" / "2d" / "1w" / "1mo" / "1y" / "now" -> hours ago
  function agoHours(s) {
    const m = /^(\d+)(mo|m|h|d|w|y)$/.exec(String(s || '').trim());
    if (!m) return 0;
    return +m[1] * { m: 1 / 60, h: 1, d: 24, w: 168, mo: 720, y: 8760 }[m[2]];
  }
  function revDd(kind, label, opts, val) {
    const cur = opts.find(o => o[0] === val) || opts[0];
    return `<div class="sw-dd" data-dd="${kind}"><button type="button" class="sw-dd-btn" aria-haspopup="true" aria-expanded="false"><span class="sw-dd-l">${label}:</span> <b>${cur[4] || cur[1]}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="sw-dd-menu" role="menu">${opts.map(o => `<button type="button" role="menuitemradio" aria-checked="${o[0] === val}" class="${o[0] === val ? 'on' : ''}" data-ddv="${o[0]}">${o[1]}</button>`).join('')}</div></div>`;
  }
  function revListHtml(a) {
    const mine = SD.myReview(a), d = REV_DATES.find(x => x[0] === SW.revDate) || REV_DATES[REV_DATES.length - 1];
    const revs = SD.reviewsFor(a).filter(r => agoHours(r.ago) <= d[2]);
    if (SW.revSort === 'new') revs.sort((x, y) => agoHours(x.ago) - agoHours(y.ago));
    else if (SW.revSort === 'controversial') revs.sort((x, y) => Math.abs(y.rating - a.rating) - Math.abs(x.rating - a.rating));
    else revs.sort((x, y) => (y.likes || 0) - (x.likes || 0));
    const list = (mine ? [mine] : []).concat(revs).slice(0, 6);
    if (!list.length) return `<p class="sw-revs-none">No reviews from ${d[3]}.</p>`;
    // the album's tracklist (song references) and real lyrics (LRCLIB, lyric references): when either lands, redraw in place
    const redraw = got => {
      const box = SW.root && SW.list[SW.i] === a && SW.root.querySelector('.sw-revs');
      if (!got || !box) return;
      const top = box.scrollTop; box.innerHTML = revListHtml(a); box.scrollTop = top;
    };
    if (!SD.cachedTracks(a)) SD.tracks(a).then(redraw);
    if (!SD.cachedLyrics(a)) SD.lyricsFor(a).then(redraw);
    return list.map(r => SD.reviewCard(r, { compact: true, long: true })).join('');
  }
  function rightHtml(a) {
    const n = SD.reviewsFor(a).length;
    return `
      <div class="sw-h sw-h--revs"><div class="sw-revbar">${revDd('sort', 'Sort by', REV_SORTS, SW.revSort)}${revDd('date', 'Date', REV_DATES, SW.revDate)}</div><div class="sw-h-t">${(REV_SORTS.find(o => o[0] === SW.revSort) || REV_SORTS[0])[1]} reviews <span>${SD.fmtN(a.reviewCount || n)}</span></div></div>
      <div class="sw-revs">${revListHtml(a)}</div>`;
  }
  function closeDds(except) {
    document.querySelectorAll('.sw-dd.open').forEach(d => { if (d !== except) { d.classList.remove('open'); d.querySelector('.sw-dd-btn').setAttribute('aria-expanded', 'false'); } });
  }
  document.addEventListener('click', e => { if (!e.target.closest('.sw-dd')) closeDds(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.sw-dd.open')) { closeDds(); e.stopPropagation(); } }, true);

  SD.songScore = (a, t) => Math.min(5, Math.round((2.8 + (SD.hash(a.key, t.id, 'sr') % 22) / 10) * 2) / 2);   // a song's score (MOCK, seeded)
  SD.trackRows = function (a, list, opts) {
    opts = opts || {};
    if (!list) return '<li class="tl-msg">No previews for this one on Deezer</li>';
    const ordered = opts.sort === 'popular' ? list.slice().sort((x, y) => (y.rank - x.rank) || (x.n - y.n)) : list;
    return ordered.map(t => {
      const fav = !!SD.songFavs[a.key + '::' + t.id];
      const on = SD.player.isCurrent(t);
      return `
        <li class="tl-row${t.preview ? '' : ' none'}${on ? ' on' : ''}${on && SD.player.playing ? ' playing' : ''}" data-n="${t.n}">
          <span class="tl-n"><i>${t.pos}</i>${t.preview ? `<span class="tl-pp">${ICO.play}${ICO.pause}</span>` : ''}</span>
          <span class="tl-t">${esc(t.title)}</span>
          ${opts.scores ? `<span class="tl-s">${SD.num(SD.songScore(a, t))}</span>` : ''}
          <button type="button" class="tl-like${fav ? ' on' : ''}" data-like="${t.n}" aria-label="Like this song">${ICO.heart}<span>${SD.fmtN(Math.max(3, Math.round((t.rank || 0) / 240)) + (fav ? 1 : 0))}</span></button>
          <button type="button" class="tl-cmt" data-cmt="${t.n}" aria-expanded="false" aria-label="Comments on ${esc(t.title)}">${ICO.chat}<span>${SD.songCmtCount(a, t) || ''}</span></button>
          <span class="tl-d">${SD.fmtT(t.dur)}</span>
        </li>`;
    }).join('');
  };
  // A tracklist's clicks: play / pause a song, like a song.
  SD.bindTracks = function (ol, getAlbum, getList, source) {
    ol.addEventListener('click', e => {
      const a = getAlbum(), list = getList();
      if (!a || !list) return;
      // the comment bubble: the song's thread opens under its row (one open at a time)
      const cb = e.target.closest('.tl-cmt');
      if (cb) { toggleThread(ol, cb, a, list.find(x => x.n === +cb.dataset.cmt)); return; }
      if (e.target.closest('.tl-thread')) return;
      const like = e.target.closest('.tl-like');
      if (like) {
        const t = list.find(x => x.n === +like.dataset.like);
        const on = SD.toggleSongFav(a, t);
        like.classList.toggle('on', on);
        like.querySelector('span').textContent = SD.fmtN(Math.max(3, Math.round((t.rank || 0) / 240)) + (on ? 1 : 0));
        return;
      }
      const row = e.target.closest('.tl-row');
      if (!row || row.classList.contains('none')) return;
      const t = list.find(x => x.n === +row.dataset.n);
      if (SD.player.isCurrent(t)) { SD.player.toggle(); return; }
      SD.player.playOne(t, SD.queueFor(a, list), source);
    });
  };
  SD.toggleThread = toggleThread;
  function toggleThread(ol, btn, a, t) {
    const row = btn.closest('.tl-row'), next = row.nextElementSibling;
    const was = next && next.classList.contains('tl-thread');
    ol.querySelectorAll('.tl-thread').forEach(x => x.remove());
    ol.querySelectorAll('.tl-cmt.open').forEach(x => { x.classList.remove('open'); x.setAttribute('aria-expanded', 'false'); });
    if (!was && t) {
      const li = document.createElement('li');
      li.className = 'tl-thread';
      const paint = () => {
        const list = SD.songComments(a, t);
        li.querySelector('.tl-cl').innerHTML = list.length ? list.slice().reverse().map(SD.cmtHtml).join('') : '<li class="empty">No comments on this song yet. Start it.</li>';
        btn.querySelector('span').textContent = list.length || '';
      };
      li.innerHTML = `<form class="tl-compose"><img src="images/rp-07.jpg" alt=""><input type="text" placeholder="Comment on ${esc(t.title)}…" maxlength="400"><button type="submit">Post</button></form><ul class="tl-cl"></ul>`;
      row.after(li);
      paint();
      li.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        const inp = e.target.querySelector('input'), v = inp.value.trim();
        if (!v) return;
        SD.addSongComment(a, t, v); inp.value = ''; paint();
      });
      btn.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
      li.querySelector('input').focus({ preventScroll: true });
      if (li.scrollIntoView) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    ol.dispatchEvent(new CustomEvent('sd:tl-resize', { bubbles: true }));
  }
  // A queue of an album's songs, in album order, carrying what the bar shows.
  SD.queueFor = function (a, list) {
    return list.filter(t => t.preview).map(t => Object.assign(t, { key: a.key, album: a.album, image: a.coverXl || a.image, artist: t.artist || a.artist }));
  };

  /* ── painting ──────────────────────────────────────────────────────────── */
  const cur = () => SW.list[SW.i];
  let token = 0;
  function show(dir) {
    const root = SW.root, a = cur();
    if (!root || !root.isConnected) return;
    const center = root.querySelector('.sw-center');
    // THE LOADING GATE (logo → CD) is ONLY for coming into Discover: entering (dir 0), while the feed loads (no
    // album yet) and the first album after that. A swipe keeps the CD's own spin-out / spin-in (Eric 12-09).
    const gate = !a || dir === 0 || SW.wasEmpty;
    SW.wasEmpty = !a;
    center.classList.toggle('is-loading', gate); root.classList.toggle('is-loading', gate);
    center.classList.toggle('show-mark', gate);
    { const ld = root.querySelector('.sw-loader'), cdw = root.querySelector('.sw-cd').offsetWidth;   // 1.5 screen px in svg units
      if (ld && cdw) ld.style.setProperty('--lsw', (1.5 * 93.6 / (cdw * 0.5)).toFixed(2)); }   // the centre waits for the cover, then score + CD + rail + title come in together
    if (!a) {
      root.querySelector('.sw-center').classList.add('is-empty');
      root.querySelector('.sw-title').innerHTML = '<div class="sw-album">Loading the feed…</div>';
      return;
    }
    const my = ++token;
    root.querySelector('.sw-center').classList.remove('is-empty');
    if (gate) {
      // everything comes in at once: the cover decoded AND the tracklist in (4s cap); entering Discover holds 0.9s
      const im = new Image(); im.src = a.coverXl || a.image || '';
      const cover = im.decode ? im.decode().catch(() => {}) : new Promise(r => { im.onload = im.onerror = r; });
      const lyr = Promise.race([SD.lyricsFor(a).catch(() => null), new Promise(r => setTimeout(r, 2500))]);   // lyrics get 2.5s at most
      const ready = Promise.all([cover, SD.tracks(a).catch(() => null), lyr]);
      const hold = dir === 0 ? new Promise(r => setTimeout(r, 900)) : null;
      Promise.race([ready, new Promise(r => setTimeout(r, 4000))]).then(() => hold).then(() => {
        if (my !== token) return;
        requestAnimationFrame(() => { if (my === token) { center.classList.remove('is-loading'); root.classList.remove('is-loading'); } });   // after the track rows are painted
      });
    }
    root.style.setProperty('--dir', dir < 0 ? -1 : 1);
    // swap the text blocks with a short slide
    const blocks = [['.sw-score', scoreHtml], ['.sw-title', titleHtml], ['.sw-rail', railHtml], ['.sw-left .sw-pane', leftHtml], ['.sw-right .sw-pane', rightHtml]];
    blocks.forEach(([sel, fn]) => {
      const el = root.querySelector(sel);
      el.classList.remove('in'); void el.offsetWidth;
      el.innerHTML = fn(a);
      if (dir) el.classList.add('in');
      el.scrollTop = 0;
      el.querySelectorAll('.sw-tracks, .sw-revs').forEach(x => { x.scrollTop = 0; });
    });
    // the CD: the old disc spins out, the new one in
    const host = root.querySelector('.sw-discs');
    host.querySelectorAll('.disc-l').forEach(d => { if (dir) { d.classList.add('d-out'); setTimeout(() => d.remove(), 450); } else d.remove(); });
    const d = document.createElement('div');
    d.className = 'disc-l' + (dir ? ' d-in' : '');
    d.innerHTML = `<div class="cd"><img alt="" src="${esc(a.coverXl || a.image)}"><span class="cd-hole"></span></div>`;
    host.appendChild(d);
    // background + accent
    root.querySelector('.sw-bgimg').style.backgroundImage = `url("${(a.coverXl || a.image || '').replace(/"/g, '%22')}")`;
    SD.colorOf(a).then(c => {
      if (my !== token) return;
      root.style.setProperty('--acc', c.accent);
      root.style.setProperty('--base', c.base);
      a._accent = c.accent;
      SD.player.setAccent(a.key, c.accent);
    });
    paintNav();
    syncPlaying();
    // songs
    const ol = root.querySelector('.sw-tracks');
    SD.tracks(a).then(list => {
      if (my !== token) return;
      if (!a.coverXl && a.deezerId == null) { /* no Deezer match */ }
      ol.innerHTML = SD.trackRows(a, list, { sort: SW.sort });
      if (SW.armed && list && dir !== 0) playFirst(a, list);
      if (a.coverXl && !/^https?:/.test(a.image || '')) { /* keep the local cover */ }
    });
    // warm the next two
    [1, 2].forEach(k => { const n = SW.list[SW.i + k]; if (n) { SD.tracks(n); const im = new Image(); im.src = n.image; } });
    SD.save('swipe-at', { mode: SW.mode, key: a.key });
  }
  function playFirst(a, list) {
    const q = SD.queueFor(a, list);
    if (!q.length) return;
    const first = SW.sort === 'popular' ? q.slice().sort((x, y) => (y.rank - x.rank) || (x.n - y.n))[0] : q[0];
    SD.player.playOne(first, q, 'swipe');
  }
  function paintNav() {
    const root = SW.root;
    if (!root || !root.isConnected) return;
    paintBtn();
  }
  function syncPlaying() {
    const root = SW.root;
    if (!root || !root.isConnected) return;
    const a = cur(), t = SD.player.current();
    const mine = !!(a && t && t.key === a.key);
    root.classList.toggle('is-playing', mine && SD.player.playing);
    root.classList.toggle('is-loaded', mine);
    root.querySelectorAll('.sw-tracks .tl-row').forEach(li => {
      const on = mine && t && +li.dataset.n === t.n;
      li.classList.toggle('on', on);
      li.classList.toggle('playing', on && SD.player.playing);
    });
  }
  document.addEventListener('sd:player', syncPlaying);
  document.addEventListener('sd:queue-end', e => { if (e.detail.source === 'swipe' && SW.root && SW.root.isConnected) go(1); });

  function go(d) {
    const n = Math.max(0, Math.min(SW.list.length - 1, SW.i + d));
    if (n === SW.i) return;
    SW.i = n;
    show(d);
  }
  SD.swipeGo = go;

  /* ── events ────────────────────────────────────────────────────────────── */
  function bind(root) {
    root.addEventListener('click', e => {
      const a = cur();
      const t = e.target;
      if (t.closest('[data-ad]')) { e.preventDefault(); SD.toast('Ad placement mockup'); return; }
      if (t.closest('[data-pick]')) { togglePick(); return; }
      if (t.closest('.sw-pick')) { if (!t.closest('button, input, label, .pk-res')) closePick(); return; }   // the blur itself
      if (t.closest('.sw-cd')) { toggleCd(); return; }
      const g = t.closest('[data-go]'); if (g) { go(+g.dataset.go); return; }
      const so = t.closest('[data-sort]');
      if (so) {
        SW.sort = so.dataset.sort;
        so.parentNode.querySelectorAll('[data-sort]').forEach(b => b.classList.toggle('on', b === so));
        const list = SD.cachedTracks(a);
        root.querySelector('.sw-tracks').innerHTML = SD.trackRows(a, list, { sort: SW.sort });
        syncPlaying();
        return;
      }
      const dd = t.closest('.sw-dd');
      if (dd) {
        const v = t.closest('[data-ddv]');
        if (v) {
          if (dd.dataset.dd === 'sort') SW.revSort = v.dataset.ddv; else SW.revDate = v.dataset.ddv;
          root.querySelector('.sw-right .sw-pane').innerHTML = rightHtml(a);
          return;
        }
        if (t.closest('.sw-dd-btn')) {
          const open = !dd.classList.contains('open');
          closeDds(dd);
          dd.classList.toggle('open', open);
          dd.querySelector('.sw-dd-btn').setAttribute('aria-expanded', String(open));
        }
        return;
      }
      const disc = t.closest('.discs--rate .disc');
      if (disc && a) {
        const v = SD.discValue(disc, e);
        const m = SD.mark(a.key);
        SD.setMark(a, { rating: m.rating === v ? 0 : v });
        root.querySelector('.sw-score').innerHTML = scoreHtml(a);
        if (m.rating !== v) SD.toast(`Rated ${a.album} ${v.toFixed(1)}`);
        return;
      }
      const rb = t.closest('[data-rail]');
      if (rb && a) { rail(rb.dataset.rail, a, rb); return; }
    });
    SD.bindTracks(root.querySelector('.sw-left'), cur, () => cur() && SD.cachedTracks(cur()), 'swipe');
    // the wheel / trackpad swipes albums — unless a column under the pointer can still scroll
    let acc = 0, lock = 0;
    root.addEventListener('wheel', e => {
      if (e.target.closest('.sw-pick')) return;
      const sc = e.target.closest('.sw-tracks, .sw-revs');
      if (sc) {
        const up = e.deltaY < 0;
        const can = up ? sc.scrollTop > 0 : sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1;
        if (can) return;
      }
      e.preventDefault();
      if (Date.now() < lock) return;
      acc += e.deltaY;
      if (Math.abs(acc) > 60) { go(acc > 0 ? 1 : -1); acc = 0; lock = Date.now() + 650; }
      clearTimeout(root._wt); root._wt = setTimeout(() => { acc = 0; }, 160);
    }, { passive: false });
  }
  function toggleCd() {
    const a = cur();
    if (!a) return;
    SW.armed = true;
    const t = SD.player.current();
    if (t && t.key === a.key) { SD.player.toggle(); return; }
    SD.player.wake();
    const list = SD.cachedTracks(a);
    if (list) playFirst(a, list);
    else SD.tracks(a).then(l => { if (l) playFirst(a, l); else SD.toast('No preview for this one'); });
  }
  function rail(kind, a, btn) {
    const m = SD.mark(a.key);
    if (kind === 'fav' || kind === 'listened' || kind === 'later') {
      const on = !m[kind];
      SD.setMark(a, { [kind]: on });
      btn.classList.toggle('on', on);
      if (kind === 'fav') btn.querySelector('.rb-n').textContent = SD.fmtN(SD.likeCount(a));
      SD.toast(on ? { fav: 'Liked', listened: 'Marked as listened', later: 'Saved to Listen later' }[kind] : 'Removed');
      return;
    }
    if (kind === 'share') { SD.share(a); return; }
    if (kind === 'review') SD.openWrite(a);
  }

  /* ── the feed picker (Trending's, over the blurred CD) ──────────────────── */
  const PK = { tab: 'Popular', w: '', find: false, tok: 0 };
  const pickEl = () => SW.root && SW.root.querySelector('.sw-pick');
  const pickOpen = () => { const p = pickEl(); return !!(p && p.classList.contains('open')); };
  // what's dealt now, in the picker's terms
  const picked = () => SW.mode === 'pick' ? SW.pick : SW.mode === 'genres' && SW.genres.length === 1 ? { tab: 'Genre', w: SW.genres[0], sub: '' } : { tab: SW.mode === 'foryou' ? 'Popular' : '', w: '', sub: '' };
  function paintBtn() {
    const b = SW.root.querySelector('.sw-genbtn'), p = picked(), open = pickOpen();
    b.classList.toggle('open', open); b.setAttribute('aria-expanded', open);
    b.setAttribute('aria-label', open ? 'Close' : 'Discover: ' + SD.feedLabel() + '. Change');
    b.innerHTML = open ? (ICO.x || '×') : `<b>${esc(SD.feedLabel())}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg>${p.sub ? `<i>${esc(p.w)}</i>` : ''}`;
  }
  const togglePick = () => pickOpen() ? closePick() : openPick();
  // the picker covers the column from its top down to the artist's name; the player stays clear under it
  function fitPick() {
    const p = pickEl(), t = SW.root && SW.root.querySelector('.sw-title');
    if (p && t) p.style.height = Math.max(320, t.getBoundingClientRect().bottom - SW.root.querySelector('.sw-center').getBoundingClientRect().top + 8) + 'px';
  }
  const under = on => ['.sw-score', '.sw-cdwrap', '.sw-title'].forEach(s => { SW.root.querySelector(s).inert = on; });
  function openPick() {
    const p = pickEl(); if (!p) return;
    PK.tab = picked().tab || 'Popular'; PK.w = picked().w; PK.find = false;
    p.innerHTML = `
      <div class="pk-in">
        <div class="tf-tabs">${SD.picks.tabs.map(t => `<button type="button" class="tf-tab" data-tab="${t}">${t}</button>`).join('')}<button type="button" class="tf-tab pk-find" data-find aria-label="Search artists and albums"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button></div>
        <label class="pk-search" hidden><input type="search" placeholder="An artist or an album" autocomplete="off" spellcheck="false"></label>
        <div class="pk-res" hidden></div>
        <div class="pk-list"><div class="tf-fold" data-f="words"><div><div class="tf-words"></div></div></div><div class="tf-fold" data-f="subs"><div><div class="tf-subs"></div></div></div></div>
      </div>`;
    p.hidden = false; fitPick(); dealPick();
    void p.offsetWidth;
    p.classList.add('open'); SW.root.classList.add('is-picking'); under(true); paintBtn();
    const inp = p.querySelector('input');
    inp.addEventListener('input', () => { clearTimeout(PK.t); PK.t = setTimeout(() => search(inp.value), 260); });
    p.onclick = pickClick;
    addEventListener('resize', fitPick);
    document.addEventListener('pointerdown', outside);
  }
  function closePick() {
    const p = pickEl();
    document.removeEventListener('pointerdown', outside); removeEventListener('resize', fitPick);
    if (!p || !pickOpen()) return;
    p.classList.remove('open'); SW.root.classList.remove('is-picking'); under(false); paintBtn();
    if (document.activeElement) document.activeElement.blur();   // so space is play / pause again
    setTimeout(() => { if (!p.classList.contains('open')) p.hidden = true; }, 400);
  }
  function outside(e) { if (!e.target.closest('.sw-pick, [data-pick]')) closePick(); }
  const pkBtns = (l, k) => l.map(w => `<button type="button" data-${k}="${esc(w)}">${esc(w)}</button>`).join('');
  function dealPick() {
    const p = pickEl(), at = picked(), words = PK.find ? [] : SD.picks.words(PK.tab), subs = PK.w && !PK.find ? SD.picks.subs(PK.tab, PK.w) : [], dealt = at.tab === PK.tab && at.w === PK.w;
    const put = (f, sel, l, html) => { if (l.length) p.querySelector(sel).innerHTML = html(); p.querySelector(`[data-f="${f}"]`).classList.toggle('is-open', !!l.length); };
    put('words', '.tf-words', words, () => pkBtns(words, 'w'));
    put('subs', '.tf-subs', subs, () => '<button type="button" data-s="">All</button>' + pkBtns(subs, 's'));
    const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
    p.querySelectorAll('[data-tab]').forEach(b => press(b, !PK.find && b.dataset.tab === PK.tab));
    press(p.querySelector('[data-find]'), PK.find);
    p.querySelectorAll('[data-w]').forEach(b => press(b, b.dataset.w === PK.w));
    p.querySelectorAll('[data-s]').forEach(b => press(b, dealt && b.dataset.s === at.sub));
    p.querySelector('.pk-search').hidden = !PK.find;
    if (!PK.find) p.querySelector('.pk-res').hidden = true;
  }
  function pickClick(e) {
    const t = e.target, tab = t.closest('[data-tab]'), w = t.closest('[data-w]'), s = t.closest('[data-s]'), row = t.closest('.pk-row'), at = picked();
    if (t.closest('[data-find]')) { PK.find = !PK.find; dealPick(); if (PK.find) { const i = pickEl().querySelector('input'); i.value = ''; i.focus(); } return; }
    if (tab) {
      PK.tab = tab.dataset.tab; PK.w = at.tab === PK.tab ? at.w : ''; PK.find = false;
      if (PK.tab === 'Popular') { closePick(); if (SW.mode !== 'foryou') setFeed('foryou'); } else dealPick();
    } else if (w) {
      PK.w = w.dataset.w;
      if (SD.picks.subs(PK.tab, PK.w).length) dealPick();   // nothing plays yet: All or a sub does that
      else { closePick(); if (at.tab !== PK.tab || at.w !== PK.w) choose(PK.tab, PK.w, ''); }
    } else if (s) { closePick(); if (at.tab !== PK.tab || at.w !== PK.w || at.sub !== s.dataset.s) choose(PK.tab, PK.w, s.dataset.s); }
    else if (row) pickResult(row);
  }
  function choose(tab, w, sub) {
    if (tab === 'Genre' && !sub) { SW.genres = [w]; setFeed('genres'); }   // a whole genre = its Deezer charts
    else { SW.pick = { tab, w, sub }; setFeed('pick'); }
  }
  let feedTurn = 0;
  function setFeed(mode) {
    const my = ++feedTurn;
    SW.i = 0;
    const p = deal(mode);
    show(1); paintNav();
    if (!SW.list.length) p.then(() => {
      if (my !== feedTurn) return;
      SW.i = 0;
      if (!SW.list.length && mode === 'pick') { SD.toast('Couldn’t load that one. Back to Popular'); setFeed('foryou'); return; }
      show(1);
    });
  }
  // Search: the shelf at once, Deezer's artists + albums after a beat.
  let SRES = [];
  function search(q) {
    const box = pickEl() && pickEl().querySelector('.pk-res');
    if (!box) return;
    q = q.trim();
    box.hidden = !q;
    if (!q) return;
    const tok = ++PK.tok, n = SD.norm(q);
    const shelf = SD.archive.filter(a => SD.norm(a.album).indexOf(n) >= 0 || SD.norm(a.artist).indexOf(n) >= 0).slice(0, 6);
    const paint = (artists, albums) => {
      SRES = [];
      const row = (kind, img, title, sub, data) => { SRES.push(data); return `<button type="button" class="pk-row" data-r="${SRES.length - 1}"><img src="${esc(img || '')}" alt=""${kind === 'artist' ? ' class="round"' : ''}><span><b>${esc(title)}</b><i>${esc(sub)}</i></span><em>${kind === 'artist' ? 'Discography' : 'Start here'}</em></button>`; };
      const seen = new Set(shelf.map(a => a.key));
      const dzAl = albums.filter(a => !seen.has(a.key));
      box.innerHTML = (artists.length ? '<div class="pk-lbl">Artists</div>' + artists.map(r => row('artist', r.picture_medium, r.name, SD.fmtN(r.nb_fan || 0) + ' fans', { kind: 'artist', name: r.name, id: r.id })).join('') : '')
        + (shelf.length + dzAl.length ? '<div class="pk-lbl">Albums</div>' + shelf.concat(dzAl).slice(0, 10).map(a => row('album', a.image, a.album, a.artist + (a.year ? ' · ' + a.year : ''), { kind: 'album', a })).join('') : '')
        || '<div class="pk-empty">Searching…</div>';
    };
    paint([], []);
    Promise.all([
      SD.dz('search/artist?limit=4&q=' + encodeURIComponent(q)).then(r => (r && r.data) || []).catch(() => []),
      dzAlbums('search/album?limit=10&q=' + encodeURIComponent(q)),
    ]).then(([ar, al]) => {
      if (tok !== PK.tok || !pickEl()) return;
      paint(ar, al);
      if (!ar.length && !al.length && !shelf.length) box.innerHTML = `<div class="pk-empty">Nothing for “${esc(q)}”.</div>`;
    });
  }
  async function pickResult(row) {
    const d = SRES[+row.dataset.r];
    if (!d) return;
    row.classList.add('is-wait');
    let name = d.name, id = d.id, lead = null;
    if (d.kind === 'album') {
      lead = d.a; name = lead.artist;
      if (!lead.artistId) await SD.dzAlbumId(lead).catch(() => null);
      id = lead.artistId;
    }
    // the discography: the shelf's + Deezer's albums, in release order
    const shelf = SD.byArtist(name);
    let dzl = [];
    if (id) {
      const r = await SD.dz('artist/' + id + '/albums?limit=80').catch(() => null);
      const lc = t => String(t).toLowerCase().trim();       // not norm(): it drops "(Live …)" and merges a live set into the studio album
      const seen = new Set(shelf.map(a => lc(a.album)));
      dzl = ((r && r.data) || []).filter(x => x.record_type === 'album' && !seen.has(lc(x.title)) && seen.add(lc(x.title))).map(x => SD.fromDz(x, { name, id }));
    }
    let list = shelf.concat(dzl).sort((x, y) => (x.year || 9999) - (y.year || 9999));
    if (lead) {
      const at = list.findIndex(a => a.key === lead.key || SD.norm(a.album) === SD.norm(lead.album));
      if (at < 0) list = [lead].concat(list);                     // an EP / single: it leads anyway
      else list = list.slice(at).concat(list.slice(0, at));       // from it onward, then the earlier ones
    }
    if (!list.length) { row.classList.remove('is-wait'); SD.toast(`Couldn't find ${name} albums`); return; }
    SW.disco = { name, list };
    closePick();
    setFeed('disco');
  }

  // Keyboard, only while Home is up and nobody is typing.
  document.addEventListener('keydown', e => {
    if (!SW.root || !SW.root.isConnected || document.getElementById('layer').hidden === false) return;
    if (pickOpen()) { if (e.key === 'Escape') closePick(); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); go(-1); }
    else if (e.key === ' ') { e.preventDefault(); toggleCd(); }
    else if (e.key === 'l') { const b = SW.root.querySelector('[data-rail="fav"]'); if (b) b.click(); }
  });
  document.addEventListener('sd:mark', e => {
    const a = cur();
    if (!a || !SW.root || !SW.root.isConnected || e.detail.key !== a.key) return;
    SW.root.querySelector('.sw-score').innerHTML = scoreHtml(a);
    SW.root.querySelector('.sw-rail').innerHTML = railHtml(a);
    SW.root.querySelector('.sw-right .sw-pane').innerHTML = rightHtml(a);
  });

  /* ── mount (the router calls this for #/discover, #/play, #/feed) ─────────── */
  SD.pages = SD.pages || {};
  SD.pages.discover = function (view, arg, opts) {
    view.innerHTML = shell();
    SW.root = view.querySelector('.sw');
    SW.root.querySelector('.sw-dock').appendChild(document.getElementById('player'));   // the one player, docked under the title
    bind(SW.root); paintBtn();
    // #/play/<key> — open the feed with that album first (the app's sdDoomOpenWith)
    const lead = arg && SD.album(arg);
    if (lead) {
      if (!SW.list.length) deal(SW.mode === 'disco' && !SW.disco ? 'foryou' : SW.mode);
      const at = SW.list.indexOf(lead);
      if (at >= 0) SW.list.splice(at, 1);
      SW.i = Math.min(SW.i, SW.list.length);
      SW.list.splice(SW.i, 0, lead);
      show(0);
      const song = opts && opts.song;
      if (song) {
        SW.armed = true;
        SD.player.wake();
        SD.tracks(lead).then(l => {
          if (!l) { SD.toast('No preview for this one'); return; }
          const q = SD.queueFor(lead, l), t = q.find(x => x.id === song) || q[0];
          if (t) SD.player.playOne(t, q, 'swipe');
        });
      } else toggleCd();
      return;
    }
    if (!SW.list.length) {
      const p = deal(SW.mode);
      show(0);   // with nothing yet this just puts the mark up
      if (!SW.list.length) p.then(() => { if (SW.root && SW.root.isConnected) show(0); });
    } else show(0);
  };
})();
