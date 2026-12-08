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
   THE FEED PICKER is the app's For You panel (12-04): the button top left
   (For You / Everything / "Rock +2" / an artist) opens it — search artists and
   albums (an artist deals their discography in release order, an album starts
   there), For You · Everything, then the genre tree: click a main to pick it
   and open its subgenres, click subs to toggle; nothing changes until Pick.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;
  const SW = SD.swipe = { list: [], i: 0, mode: 'foryou', genres: [], disco: null, sort: 'popular', revSort: 'popular', revDate: 'all', armed: false, root: null };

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
  SD.feedLabel = () => SW.mode === 'disco' && SW.disco ? SW.disco.name
    : SW.mode === 'genres' && SW.genres.length ? SW.genres[0] + (SW.genres.length > 1 ? ' +' + (SW.genres.length - 1) : '')
    : SW.mode === 'all' ? 'Everything' : 'For You';
  function deal(mode) {
    SW.mode = mode;
    if (mode === 'disco') { SW.list = SW.disco ? SW.disco.list.slice() : []; return Promise.resolve(); }
    if (mode === 'foryou' || mode === 'all') {
      SW.list = mode === 'all' ? SD.archive.slice().sort((x, y) => (y.reviewCount || 0) - (x.reviewCount || 0)) : shuffle(SD.archive, 'fy' + SESSION);
      dzAlbums('chart/0/albums?limit=80').then(extra => mixIn(shuffle(extra, 'dz' + SESSION), mode === 'all' ? 1 : 3, () => SW.mode !== mode));
      return Promise.resolve();
    }
    // genres: the shelf's matches, topped up from the picked mains' Deezer charts
    const picks = SW.genres.slice();
    SW.list = shuffle(SD.archive.filter(a => picks.some(g => SD.pickMatch(a, g))), 'g' + picks.join() + SESSION);
    let mains = picks.filter(g => SD.DZ_GENRE[g]);
    if (!mains.length) mains = [...new Set(picks.map(SD.mainOf))].filter(m => SD.DZ_GENRE[m]);
    if (!mains.length) return Promise.resolve();
    const stale = () => SW.mode !== 'genres' || SW.genres.join() !== picks.join();
    const p = Promise.all(mains.map(m => dzAlbums('chart/' + SD.DZ_GENRE[m] + '/albums?limit=40').then(l => { l.forEach(a => { if (!a.genre) a.genre = m; }); return l; })))
      .then(ls => mixIn(shuffle([].concat(...ls), 'gd' + picks.join()), 1, stale));
    return SW.list.length >= 4 ? Promise.resolve() : p;
  }
  // #/feed/<genre> (the Trending page's genre tiles) and the picker land here.
  SD.swipeFeed = function (g) {
    if (g === 'foryou' || g === 'all') { if (SW.mode === g) return; SW.mode = g; SW.genres = []; }
    else { if (SW.mode === 'genres' && SW.genres.join() === g) return; SW.mode = 'genres'; SW.genres = [g]; }
    SW.list = []; SW.i = 0;
  };

  /* ── markup ────────────────────────────────────────────────────────────── */
  function shell() {
    return `
    <section class="sw" tabindex="-1">
      <div class="sw-bg"><div class="sw-bgimg"></div></div>
      <div class="sw-grid">
        <aside class="sw-col sw-left"><div class="sw-pane"></div></aside>
        <div class="sw-center">
          <button type="button" class="sw-genbtn" data-pick aria-haspopup="dialog">Genres</button>
          <div class="sw-pick" hidden role="dialog" aria-label="Genres"></div>
          <div class="sw-hint"><kbd>↑</kbd><kbd>↓</kbd> or scroll to swipe · <kbd>space</kbd> to play</div>
          <div class="sw-score"></div>
          <div class="sw-cdwrap">
            <div class="sw-cd" role="button" tabindex="0" aria-label="Play or pause the preview">
              <div class="sw-discs"></div>
              <span class="sw-cdplay" aria-hidden="true">${ICO.play}</span>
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
      <div class="sw-score-row${mine ? ' is-mine' : ''}">
        <div class="sw-big">${SD.num(mine ? m.rating : a.rating)}</div>
        <div class="sw-side">${mine ? `<b>Your rating</b><span>avg ${SD.num(a.rating)}</span>` : `<b>${SD.fmtN(a.reviewCount || 0)}</b><span>ratings</span>`}</div>
      </div>
      ${SD.discs(mine ? m.rating : a.rating, { rate: a.key, cls: mine ? 'is-mine' : '' })}
      <div class="sw-ratehint">${mine ? 'click your score again to clear it' : 'click the discs to rate'}</div>`;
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
  // LEFT: the songs (Popular first), then where to listen.
  function leftHtml(a) {
    return `
      <div class="sw-songs">
      <div class="sw-h">Songs
        <div class="seg">${[['popular', 'Popular'], ['chrono', 'Chrono']].map(([id, l]) => `<button type="button" data-sort="${id}" class="${SW.sort === id ? 'on' : ''}">${l}</button>`).join('')}</div>
      </div>
      <ol class="tl sw-tracks"><li class="tl-msg">Loading songs…</li></ol>
      </div>
      <div class="sw-svcwrap"><div class="sw-h sw-h--svc">Listen on</div>${SD.svcHtml(a)}</div>`;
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
    return `<div class="sw-dd" data-dd="${kind}"><button type="button" class="sw-dd-btn" aria-haspopup="true" aria-expanded="false">${label}: <b>${cur[4] || cur[1]}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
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
    return list.map(r => SD.reviewCard(r, { clamp: 6, compact: true })).join('');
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

  SD.trackRows = function (a, list, opts) {
    opts = opts || {};
    if (!list) return '<li class="tl-msg">No previews for this one on Deezer</li>';
    const ordered = opts.sort === 'popular' ? list.slice().sort((x, y) => (y.rank - x.rank) || (x.n - y.n)) : list;
    return ordered.map(t => {
      const fav = !!SD.songFavs[a.key + '::' + t.id];
      const on = SD.player.isCurrent(t);
      const sr = Math.round((2.8 + (SD.hash(a.key, t.id, 'sr') % 22) / 10) * 2) / 2;   // a song's score (MOCK, seeded)
      return `
        <li class="tl-row${t.preview ? '' : ' none'}${on ? ' on' : ''}${on && SD.player.playing ? ' playing' : ''}" data-n="${t.n}">
          <span class="tl-n"><i>${t.pos}</i>${t.preview ? `<span class="tl-pp">${ICO.play}${ICO.pause}</span>` : ''}</span>
          <span class="tl-t">${esc(t.title)}</span>
          ${opts.scores ? `<span class="tl-s">${SD.num(Math.min(5, sr))}</span>` : ''}
          <button type="button" class="tl-cmt" data-cmt="${t.n}" aria-expanded="false" aria-label="Comments on ${esc(t.title)}">${ICO.chat}<span>${SD.songCmtCount(a, t) || ''}</span></button>
          <button type="button" class="tl-like${fav ? ' on' : ''}" data-like="${t.n}" aria-label="Like this song">${ICO.heart}<span>${SD.fmtN(Math.max(3, Math.round((t.rank || 0) / 240)) + (fav ? 1 : 0))}</span></button>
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
    if (!a) {
      root.querySelector('.sw-center').classList.add('is-empty');
      root.querySelector('.sw-title').innerHTML = '<div class="sw-album">Loading the feed…</div>';
      return;
    }
    const my = ++token;
    root.querySelector('.sw-center').classList.remove('is-empty');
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
    const gb = root.querySelector('.sw-genbtn'); if (gb) { gb.classList.toggle('is-set', SW.mode !== 'foryou'); gb.title = 'Feed: ' + SD.feedLabel(); }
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
      if (t.closest('[data-pick]')) { togglePick(); return; }
      if (t.closest('.sw-pick')) return;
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

  /* ── the feed picker (the app's For You panel) ─────────────────────────── */
  const PK = { picks: new Set(), open: new Set(), tok: 0 };
  const pickEl = () => SW.root && SW.root.querySelector('.sw-pick');
  const pickOpen = () => { const p = pickEl(); return !!(p && !p.hidden); };
  function togglePick() { pickOpen() ? closePick() : openPick(); }
  function openPick() {
    const p = pickEl(); if (!p) return;
    PK.picks = new Set(SW.mode === 'genres' ? SW.genres : []); PK.open = new Set();
    p.innerHTML = `
      <div class="pk-hd"><b>Genres</b><button type="button" class="pk-x" data-pk="close" aria-label="Close">${ICO.x || '×'}</button></div>
      <label class="pk-search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" placeholder="Search artists and albums" autocomplete="off" spellcheck="false"></label>
      <div class="pk-res" hidden></div>
      <div class="pk-list"></div>
      <button type="button" class="pk-go" data-pk="go" hidden>Pick genres</button>`;
    paintGenres();
    p.hidden = false;
    const gb = SW.root.querySelector('.sw-genbtn'); if (gb) gb.classList.add('open');
    requestAnimationFrame(() => { p.classList.add('open'); p.querySelector('input').focus(); });
    const inp = p.querySelector('input');
    inp.addEventListener('input', () => { clearTimeout(PK.t); PK.t = setTimeout(() => search(inp.value), 260); });
    p.addEventListener('click', pickClick);
    setTimeout(() => document.addEventListener('pointerdown', outside), 0);
  }
  function closePick() {
    const p = pickEl(); if (!p || p.hidden) return;
    p.classList.remove('open'); p.hidden = true;
    p.removeEventListener('click', pickClick);
    document.removeEventListener('pointerdown', outside);
    const b = SW.root && SW.root.querySelector('.sw-genbtn'); if (b) b.classList.remove('open');
  }
  function outside(e) { if (!e.target.closest('.sw-pick, [data-pick]')) closePick(); }
  function paintGenres() {
    const box = pickEl().querySelector('.pk-list'), T = SD.GENRE_TREE;
    const bub = (g, cls, kind) => `<button type="button" class="pk-b${cls}" data-${kind}="${esc(g)}">${esc(g)}</button>`;
    const none = !PK.picks.size;
    box.innerHTML = `<button type="button" class="pk-b pk-b--fy${none && SW.mode === 'foryou' ? ' on' : ''}" data-pk="foryou">For You</button>`
      + `<button type="button" class="pk-b pk-b--fy${none && SW.mode === 'all' ? ' on' : ''}" data-pk="all">Everything</button><span class="pk-break"></span>`
      + Object.keys(T).map(m => {
        const on = PK.picks.has(m), open = PK.open.has(m);
        const lit = !on && T[m].some(g => PK.picks.has(g));
        const subs = T[m].filter(x => x.toLowerCase() !== m.toLowerCase());
        return bub(m, (on ? ' on' : lit ? ' lit' : '') + (open ? ' open' : ''), 'main') +
          (open ? `<div class="pk-subs">${subs.map(x => bub(x, PK.picks.has(x) ? ' on' : '', 'sub')).join('')}</div>` : '');
      }).join('');
    const n = PK.picks.size, go = pickEl().querySelector('.pk-go');
    go.hidden = !n; go.textContent = n > 1 ? `Pick ${n} genres` : 'Pick genres';
  }
  function pickClick(e) {
    const t = e.target, k = t.closest('[data-pk]');
    if (k) {
      const v = k.dataset.pk;
      if (v === 'close') closePick();
      else if (v === 'foryou' || v === 'all') { SW.genres = []; setFeed(v); }
      else if (v === 'go') { SW.genres = [...PK.picks]; setFeed('genres'); }
      return;
    }
    const m = t.closest('[data-main]');
    if (m) { const g = m.dataset.main; if (PK.open.has(g)) { PK.open.delete(g); PK.picks.delete(g); } else { PK.open.add(g); PK.picks.add(g); } paintGenres(); return; }
    const sb = t.closest('[data-sub]');
    if (sb) { const g = sb.dataset.sub; PK.picks.has(g) ? PK.picks.delete(g) : PK.picks.add(g); paintGenres(); return; }
    const row = t.closest('.pk-row');
    if (row) pickResult(row);
    if (t.closest('[data-pk-back]')) search(pickEl().querySelector('input').value);
  }
  function setFeed(mode) {
    closePick();
    SW.i = 0;
    const p = deal(mode);
    show(1);
    if (!SW.list.length) p.then(() => { SW.i = 0; show(1); });
  }
  // Search: the shelf at once, Deezer's artists + albums after a beat.
  let SRES = [];
  function search(q) {
    const box = pickEl() && pickEl().querySelector('.pk-res');
    if (!box) return;
    q = q.trim();
    box.hidden = !q; pickEl().querySelector('.pk-list').hidden = !!q;
    if (!q) { pickEl().querySelector('.pk-go').hidden = !PK.picks.size; return; }
    pickEl().querySelector('.pk-go').hidden = true;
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
    setFeed('disco');
  }

  // Keyboard, only while Home is up and nobody is typing.
  document.addEventListener('keydown', e => {
    if (!SW.root || !SW.root.isConnected || document.getElementById('layer').hidden === false) return;
    if (e.key === 'Escape' && pickOpen()) { closePick(); return; }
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
    bind(SW.root);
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
      if (SW.list.length) show(0); else p.then(() => show(0));
    } else show(0);
  };
})();
