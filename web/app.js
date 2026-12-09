/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — router, search, write a review, share, recent activity
   ═══════════════════════════════════════════════════════════════════════════
   Hash routes (works from file:// and any static host):
     #/                 Home = Reviews feed     #/discover     Swipe (previews)
     #/play/<key>       Swipe, that album first, playing
     #/feed/<genre>     Swipe on a genre        #/album/<key>  album page (#reviews jumps down)
     #/artist/<name>    artist page             #/review/<id>  one review + comments
     #/trending         Browse rails            #/browse/<dec> a decade's grid
     #/reviews[/tab]    reading feed            #/profile      you
     #/about · #/contact
   Nav (Eric 12-07): Spindeck (= home, the reviews) · Discover · logo · About · Contact.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;
  const view = document.getElementById('view');
  const layer = document.getElementById('layer');
  // 12-09: a reload starts at the TOP, not where the browser last was (it restores scroll by default)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  addEventListener('pageshow', () => window.scrollTo(0, 0));

  /* ── router ────────────────────────────────────────────────────────────── */
  function route() {
    const h = location.hash.replace(/^#\/?/, '').split('#')[0];
    const [name, ...rest] = h.split('/');
    const raw = rest.join('/').split('?');
    const arg = raw[0] ? decodeURIComponent(raw[0]) : '';
    const song = (/song=(\d+)/.exec(raw[1] || '') || [])[1];
    if (view._cleanup) { view._cleanup(); view._cleanup = null; }
    // the player docks into Swipe on Home; everywhere else it floats as a pill
    const pl = document.getElementById('player');
    if (pl.parentNode !== document.body) document.body.insertBefore(pl, document.getElementById('toast'));
    closeLayer();
    closeSearch();
    let page = name || 'home', nav = page;
    if (page === 'play') { page = 'discover'; nav = 'discover'; }
    if (page === 'feed') {
      page = 'discover'; nav = 'discover';
      SD.swipeFeed(arg);
    }
    if (page === 'browse') nav = 'trending';
    if (page === 'reviews') nav = 'home';          // the home page IS the reviews feed
    const fn = SD.pages[page];
    document.body.dataset.page = page;
    document.querySelectorAll('.tb-nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === nav));
    if (!fn) { view.innerHTML = SD.notFound('Nothing here.'); return; }
    fn(view, name === 'play' ? arg : (page === 'discover' || page === 'home') ? '' : arg, { song: song ? +song : 0 });
    if (page !== 'discover') window.scrollTo(0, 0);
    view.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', route);

  /* ── top bar + player clicks ───────────────────────────────────────────── */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const k = b.dataset.act;
    if (k === 'write') SD.openWrite();
    else if (k === 'activity') openActivity();
    else if (k === 'toggle') SD.player.toggle();
    else if (k === 'next') SD.player.next();
    else if (k === 'prev') SD.player.prev();
    else if (k === 'mute') SD.player.toggleMute();
    else if (k === 'np-open') { const t = SD.player.current(); if (t && t.key) location.hash = '#/album/' + encodeURIComponent(t.key); }
    else if (k === 'close') closeLayer();
    else if (k === 'signup') { const au = b.dataset.auth; SD.toast(au ? (au === 'email' ? 'Email sign-up' : 'Continue with ' + au) + ' is coming soon' : 'Accounts are coming soon'); }
    else if (k === 'dl-soon') SD.toast('The app is coming soon');   // the home deck's Sign up (no accounts yet)
  });

  /* ── layer (dialogs + the activity panel) ──────────────────────────────── */
  function openLayer(html, cls) {
    layer.className = 'layer ' + (cls || '');
    layer.innerHTML = `<div class="layer-scrim" data-act="close"></div>${html}`;
    layer.hidden = false;
    requestAnimationFrame(() => layer.classList.add('open'));
  }
  function closeLayer() {
    if (layer.hidden) return;
    layer.classList.remove('open');
    setTimeout(() => { if (!layer.classList.contains('open')) { layer.hidden = true; layer.innerHTML = ''; } }, 220);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeLayer(); closeSearch(); } });

  /* ── search ────────────────────────────────────────────────────────────── */
  const input = document.getElementById('search');
  const box = document.getElementById('searchResults');
  let sTimer = 0, sToken = 0, sItems = [], sSel = -1;
  function closeSearch() { box.hidden = true; sSel = -1; }
  function localHits(q) {
    const n = SD.norm(q);
    if (!n) return { albums: [], artists: [] };
    const albums = SD.archive.filter(a => SD.norm(a.album).indexOf(n) >= 0 || SD.norm(a.artist).indexOf(n) >= 0)
      .sort((x, y) => (SD.norm(y.album).indexOf(n) === 0) - (SD.norm(x.album).indexOf(n) === 0) || (y.reviewCount || 0) - (x.reviewCount || 0)).slice(0, 6);
    const artists = [...new Set(SD.archive.map(a => a.artist))].filter(x => SD.norm(x).indexOf(n) >= 0).slice(0, 3);
    return { albums, artists };
  }
  function paintSearch(q, dz) {
    const L = localHits(q);
    const seen = new Set(L.albums.map(a => a.key));
    const dzAlbums = ((dz && dz.albums) || []).filter(a => !seen.has(a.key)).slice(0, 6);
    const artists = L.artists.slice();
    ((dz && dz.artists) || []).forEach(x => { if (artists.length < 4 && artists.every(y => SD.norm(y) !== SD.norm(x.name))) artists.push(x.name); });
    const songs = ((dz && dz.songs) || []).slice(0, 5);
    sItems = [];
    const row = (href, img, t, sub, kind, round) => { sItems.push(href); return `<a class="sr-row" href="${esc(href)}" data-i="${sItems.length - 1}"><img src="${esc(img)}" alt=""${round ? ' class="round"' : ''}><span><b>${esc(t)}</b><i>${esc(sub)}</i></span><em>${kind}</em></a>`; };
    let html = '';
    const albums = L.albums.concat(dzAlbums);
    if (albums.length) html += `<div class="sr-h">Albums</div>` + albums.map(a => row(SD.albumHref(a), a.image, a.album, a.artist + (a.year ? ' · ' + a.year : ''), 'Album')).join('');
    if (artists.length) html += `<div class="sr-h">Artists</div>` + artists.map(n => row(SD.artistHref(n), SD.artistImg(n) || ((dz && dz.artists) || []).filter(x => x.name === n).map(x => x.picture_medium)[0] || (SD.byArtist(n)[0] || {}).image || '', n, 'Artist', 'Artist', true)).join('');
    if (songs.length) html += `<div class="sr-h">Songs</div>` + songs.map(s => row('#/play/' + encodeURIComponent(s.rec.key) + '?song=' + s.id, s.rec.image, s.title, s.rec.album + ' · ' + s.rec.artist, 'Song')).join('');
    if (!html) html = `<div class="sr-empty">${dz ? 'Nothing found.' : 'Searching…'}</div>`;
    else if (!dz) html += `<div class="sr-more">Searching Deezer…</div>`;
    box.innerHTML = html;
    box.hidden = false;
  }
  input.addEventListener('input', () => {
    const q = input.value.trim();
    clearTimeout(sTimer);
    if (!q) { closeSearch(); return; }
    paintSearch(q, null);
    const my = ++sToken;
    sTimer = setTimeout(() => {
      const enc = encodeURIComponent(q);
      Promise.all([SD.dz('search/album?limit=8&q=' + enc), SD.dz('search/artist?limit=4&q=' + enc), SD.dz('search/track?limit=6&q=' + enc)]).then(([al, ar, tr]) => {
        if (my !== sToken) return;
        paintSearch(q, {
          albums: ((al && al.data) || []).filter(x => x.artist).map(x => SD.fromDz(x)),
          artists: (ar && ar.data) || [],
          songs: ((tr && tr.data) || []).filter(x => x.album && x.artist).map(x => ({ id: x.id, title: x.title_short || x.title, rec: SD.fromDz(x.album, x.artist) })),
        });
      });
    }, 260);
  });
  input.addEventListener('focus', () => { if (input.value.trim()) paintSearch(input.value.trim(), null), input.dispatchEvent(new Event('input')); });
  input.addEventListener('keydown', e => {
    const rows = [...box.querySelectorAll('.sr-row')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sSel = Math.max(0, Math.min(rows.length - 1, sSel + (e.key === 'ArrowDown' ? 1 : -1)));
      rows.forEach((r, i) => r.classList.toggle('sel', i === sSel));
    } else if (e.key === 'Enter') {
      const r = rows[Math.max(0, sSel)];
      if (r) { location.hash = r.getAttribute('href'); input.blur(); }
    }
  });
  box.addEventListener('click', e => { if (e.target.closest('.sr-row')) { SD.player.wake(); input.blur(); closeSearch(); } });
  document.addEventListener('click', e => { if (!e.target.closest('.tb-search')) closeSearch(); });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); input.focus(); input.select(); }
  });

  /* ── write a review (the app's log sheet, as a dialog) ─────────────────── */
  SD.openWrite = function (a) {
    if (!a) { openPicker(); return; }
    const m = SD.mark(a.key);
    let rating = m.rating || 0;
    openLayer(`
      <div class="dlg wr" role="dialog" aria-label="Review ${esc(a.album)}">
        <button type="button" class="dlg-x" data-act="close" aria-label="Close">${ICO.x}</button>
        <div class="wr-rec"><img src="${esc(a.image)}" alt=""><div><b>${esc(a.album)}</b><span>${esc(a.artist)}${a.year ? ' · ' + a.year : ''}</span></div></div>
        <div class="wr-rate">
          <div class="wr-big">${rating ? SD.num(rating) : '—'}</div>
          ${SD.discs(rating, { rate: a.key, cls: 'is-mine discs--xl' })}
          <div class="wr-hint">Left half of a disc = half a point</div>
        </div>
        <textarea class="wr-text" placeholder="What did you think? (optional)" maxlength="4000">${esc(m.text || '')}</textarea>
        <div class="wr-flags">
          <label><input type="checkbox" name="listened" ${m.listened || !m.at ? 'checked' : ''}> ${ICO.ear} Listened</label>
          <label><input type="checkbox" name="fav" ${m.fav ? 'checked' : ''}> ${ICO.heart} Like</label>
          <label><input type="checkbox" name="later" ${m.later ? 'checked' : ''}> ${ICO.clock} Listen later</label>
        </div>
        <div class="wr-ft">
          ${m.rating || m.text ? '<button type="button" class="btn btn-ghost" data-wr="delete">Delete review</button>' : '<span></span>'}
          <button type="button" class="btn btn-play" data-wr="save" ${rating ? '' : 'disabled'}>Save</button>
        </div>
      </div>`, 'layer--center');
    const dlg = layer.querySelector('.wr');
    const paint = () => {
      dlg.querySelector('.wr-big').innerHTML = rating ? SD.num(rating) : '—';
      dlg.querySelector('.discs').outerHTML = SD.discs(rating, { rate: a.key, cls: 'is-mine discs--xl' });
      dlg.querySelector('[data-wr="save"]').disabled = !rating && !dlg.querySelector('.wr-text').value.trim();
    };
    dlg.addEventListener('click', e => {
      const d = e.target.closest('.disc');
      if (d) { const v = SD.discValue(d, e); rating = rating === v ? 0 : v; paint(); return; }
      const b = e.target.closest('[data-wr]');
      if (!b) return;
      if (b.dataset.wr === 'delete') { SD.setMark(a, { rating: 0, text: '' }); closeLayer(); SD.toast('Review deleted'); route(); return; }
      const f = n => dlg.querySelector(`[name="${n}"]`).checked;
      SD.setMark(a, { rating, text: dlg.querySelector('.wr-text').value.trim(), listened: f('listened'), fav: f('fav'), later: f('later') });
      closeLayer();
      SD.toast('Review saved');
      if (document.body.dataset.page !== 'discover') route();
    });
    dlg.querySelector('.wr-text').addEventListener('input', paint);
    setTimeout(() => dlg.querySelector('.wr-text').focus(), 60);
  };
  // No album yet: pick one (the + in the app's nav opens search in review mode).
  function openPicker() {
    openLayer(`
      <div class="dlg wr-pick" role="dialog" aria-label="Pick an album to review">
        <button type="button" class="dlg-x" data-act="close" aria-label="Close">${ICO.x}</button>
        <h2>Review an album</h2>
        <input class="wr-q" type="search" placeholder="Search for an album…" autocomplete="off">
        <div class="wr-list"></div>
      </div>`, 'layer--center');
    const dlg = layer.querySelector('.wr-pick'), q = dlg.querySelector('.wr-q'), out = dlg.querySelector('.wr-list');
    let found = [], tok = 0, tm = 0;
    const paint = list => {
      found = list;
      out.innerHTML = list.map((a, i) => `<button type="button" class="sr-row" data-pick="${i}"><img src="${esc(a.image)}" alt=""><span><b>${esc(a.album)}</b><i>${esc(a.artist)}${a.year ? ' · ' + a.year : ''}</i></span></button>`).join('') || '<div class="sr-empty">Nothing yet…</div>';
    };
    const recent = SD.swipe.list.slice(Math.max(0, SD.swipe.i - 1), SD.swipe.i + 5);
    paint(recent.length ? recent : SD.archive.slice(0, 8));
    q.addEventListener('input', () => {
      const s = q.value.trim(), n = SD.norm(s);
      if (!s) { paint(SD.archive.slice(0, 8)); return; }
      const loc = SD.archive.filter(a => SD.norm(a.album + ' ' + a.artist).indexOf(n) >= 0).slice(0, 8);
      paint(loc);
      clearTimeout(tm);
      const my = ++tok;
      tm = setTimeout(() => SD.dz('search/album?limit=8&q=' + encodeURIComponent(s)).then(r => {
        if (my !== tok) return;
        const seen = new Set(loc.map(a => a.key));
        paint(loc.concat(((r && r.data) || []).filter(x => x.artist).map(x => SD.fromDz(x)).filter(a => !seen.has(a.key))));
      }), 260);
    });
    out.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) SD.openWrite(found[+b.dataset.pick]); });
    setTimeout(() => q.focus(), 60);
  }

  /* ── share: a link to the album (or the review) ────────────────────────── */
  SD.share = function (a, r) {
    const url = location.href.split('#')[0] + (r ? '#/review/' + encodeURIComponent(r.id) : SD.albumHref(a));
    const done = () => SD.toast('Link copied');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => prompt('Copy this link', url));
    else prompt('Copy this link', url);
  };

  /* ── recent activity (the DM inbox's Recent activity row, as a panel) ──── */
  function openActivity() {
    const acts = [];
    (window.FRIEND_ACTIVITY || []).forEach((f, i) => {
      const a = SD.archive.find(x => SD.norm(x.album) === SD.norm(f.album));
      if (!a) return;
      acts.push({ who: [f.user], what: 'reviewed', a, rating: f.rating, at: i });
      const fr = SD.friendsOn(a).filter(x => x.did === 'Favorited' && x.user !== f.user).map(x => x.user);
      if (fr.length) acts.push({ who: fr, what: 'liked', a, at: i + 0.5 });
    });
    const groups = [['Today', acts.slice(0, 5)], ['This week', acts.slice(5, 14)], ['Earlier', acts.slice(14)]];
    openLayer(`
      <aside class="act" role="dialog" aria-label="Recent activity">
        <div class="act-hd"><h2>Recent activity</h2><button type="button" class="dlg-x" data-act="close" aria-label="Close">${ICO.x}</button></div>
        <div class="act-body">${groups.filter(g => g[1].length).map(([h, list]) => `
          <div class="act-g">${h}</div>
          ${list.map(x => `
            <a class="act-row" href="${SD.albumHref(x.a)}">
              <span class="act-faces">${x.who.slice(0, 3).map(u => `<img src="${SD.face(u)}" alt="">`).join('')}</span>
              <span class="act-t"><b>${esc(x.who[0])}</b>${x.who.length > 1 ? ` and ${x.who.length - 1} other${x.who.length > 2 ? 's' : ''}` : ''} ${x.what} <b>${esc(x.a.album)}</b>${x.rating ? ` · ${SD.num(x.rating)}` : ''}</span>
              <img class="act-cov" src="${esc(x.a.image)}" alt="">
            </a>`).join('')}`).join('')}</div>
      </aside>`, 'layer--side');
    SD.save('act-seen', acts.length);
    document.getElementById('actDot').hidden = true;
  }
  document.getElementById('actDot').hidden = SD.load('act-seen', 0) >= (window.FRIEND_ACTIVITY || []).length;

  /* ── go ────────────────────────────────────────────────────────────────── */
  route();
})();
