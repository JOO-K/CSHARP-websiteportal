/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — pages: album, artist, review, trending, reviews, profile
   ═══════════════════════════════════════════════════════════════════════════
   Each page is a function (view, arg) that fills #view. The router (app.js)
   calls them from the hash: #/album/<key> · #/artist/<name> · #/review/<id>
   · #/trending · #/browse/<decade> · #/reviews · #/profile.
   The phone screens these come from: the album page (home shell --album),
   the review page (review-page), Trending's Browse (wall2-browse), the
   profile (profile). Wider here: bigger covers, two columns where the phone
   had to stack.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;
  SD.pages = SD.pages || {};

  /* ── shared bits ───────────────────────────────────────────────────────── */
  SD.reviewCard = function (r, o) {
    o = o || {};
    const a = r.album, liked = !!SD.revLiked[r.id];
    return `
      <article class="rc${o.compact ? ' rc--compact' : ''}${r.mine ? ' rc--mine' : ''}" data-rev="${esc(r.id)}">
        ${o.record ? `<a class="rc-rec" href="${SD.albumHref(a)}"><img src="${esc(a.image)}" alt="" loading="lazy"><span><i>${esc(a.album)}</i><b>${esc(a.artist)}</b></span></a>` : ''}
        <header class="rc-hd">
          <img class="rc-face" src="${r.mine ? 'images/rp-07.jpg' : SD.face(r.name)}" alt="">
          <div class="rc-who"><span class="rc-who-top"><b>${esc(r.mine ? 'You' : r.name)}</b>${r.friend ? '<span class="rc-chip">friend</span>' : ''}</span><span class="rc-ago">${esc(r.ago === 'now' ? 'just now' : r.ago + ' ago')}</span></div>
          <div class="rc-score">${r.rating ? `<b>${SD.num(r.rating)}</b>${SD.discs(r.rating)}` : ''}</div>
        </header>
        ${r.text ? `<p class="rc-text" style="--clamp:${o.clamp || 8}">${esc(r.text)}</p>` : '<p class="rc-text rc-text--none">Rated, no words.</p>'}
        <footer class="rc-ft">
          <button type="button" class="rc-like${liked ? ' on' : ''}" data-revlike="${esc(r.id)}">${ICO.heart}<span>${SD.fmtN(r.likes + (liked ? 1 : 0))}</span></button>
          <span class="rc-cm">${ICO.chat}<span>${SD.commentsFor(r).length}</span></span>
          <a class="rc-more" href="#/review/${encodeURIComponent(r.id)}">Read full review ${ICO.arrow}</a>
        </footer>
      </article>`;
  };
  /* THE FEED REVIEW (Eric 12-07, round 2: "way too large … something like
     rateyourmusic where it's readable, or better yet letterboxd"). Letterboxd's
     review list: a small cover on the left; album + year as the headline; who
     wrote it and their score on one quiet line; the words at reading size in a
     narrow column; likes and comments under it. Rows split by hairlines. */
  SD.bigReview = function (r) {
    const a = r.album, liked = !!SD.revLiked[r.id], cm = SD.commentsFor(r).length;
    return `
      <article class="bv${r.mine ? ' bv--mine' : ''}" data-rev="${esc(r.id)}">
        <div class="bv-main">
          <div class="bv-by">
            <img src="${r.mine ? 'images/rp-07.jpg' : SD.face(r.name)}" alt="">
            <span class="bv-name"><span class="bv-name-top"><b>${esc(r.mine ? 'You' : r.name)}</b>${r.friend ? '<span class="rc-chip">friend</span>' : ''}</span><span class="bv-ago">${esc(r.ago === 'now' ? 'just now' : r.ago + ' ago')}</span></span>
          </div>
          ${r.text ? `<p class="bv-text">${esc(r.text)}</p>` : '<p class="bv-text bv-text--none">Rated, no words.</p>'}
          <footer class="bv-ft">
            <button type="button" class="rc-like${liked ? ' on' : ''}" data-revlike="${esc(r.id)}">${ICO.heart}<span>${SD.fmtN(r.likes + (liked ? 1 : 0))}</span></button>
            <span class="rc-cm">${ICO.chat}<span>${cm}</span></span>
            <a class="rc-more" href="#/review/${encodeURIComponent(r.id)}">Read more ${ICO.arrow}</a>
          </footer>
        </div>
        <div class="bv-side">
          <div class="bv-rec"><a href="${SD.albumHref(a)}"><b>${esc(a.album)}</b></a><span class="bv-artist"><a href="${SD.artistHref(a.artist)}">${esc(a.artist)}</a>${a.year ? ' · ' + esc(a.year) : ''}</span></div>
          <a class="bv-art" href="${SD.albumHref(a)}"><img src="${esc(a.image)}" alt="" loading="lazy">
            <button type="button" class="bv-play" data-playalbum="${esc(a.key)}" aria-label="Preview ${esc(a.album)}">${ICO.play}</button></a>
          ${r.rating ? `<div class="bv-score">${SD.discs(r.rating)}<b>${SD.num(r.rating)}</b></div>` : ''}
        </div>
      </article>`;
  };

  // A card's clicks: the heart likes, anywhere else reads it.
  document.addEventListener('click', e => {
    const lk = e.target.closest('[data-revlike]');
    if (lk) {
      e.preventDefault(); e.stopPropagation();
      const on = SD.toggleRevLike(lk.dataset.revlike);
      const r = SD.review(lk.dataset.revlike);
      lk.classList.toggle('on', on);
      if (r) lk.querySelector('span').textContent = SD.fmtN(r.likes + (on ? 1 : 0));
      return;
    }
    const card = e.target.closest('.rc[data-rev], .bv[data-rev]');
    if (card && !e.target.closest('a, button')) location.hash = '#/review/' + encodeURIComponent(card.dataset.rev);
  });

  const coverTile = (a, o) => `
    <a class="tile${o && o.cls ? ' ' + o.cls : ''}" href="${SD.albumHref(a)}">
      <span class="tile-art"><img src="${esc(a.image)}" alt="" loading="lazy">${o && o.rank ? `<i class="tile-rank">${o.rank}</i>` : ''}
        <button type="button" class="tile-play" data-playalbum="${esc(a.key)}" aria-label="Preview ${esc(a.album)}">${ICO.play}</button></span>
      <span class="tile-t">${esc(a.album)}</span>
      <span class="tile-a">${esc(a.artist)}${o && o.sub ? ` · ${o.sub}` : ''}</span>
      ${o && o.score !== false && a.rating ? `<span class="tile-s">${SD.num(a.rating)}${SD.discs(a.rating)}</span>` : ''}
    </a>`;
  SD.coverTile = coverTile;
  // A tile's ▶ opens Home with that album first, playing (the app's sdDoomOpenWith).
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-playalbum]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    SD.player.wake();
    location.hash = '#/play/' + encodeURIComponent(b.dataset.playalbum);
  });
  const rail = (title, sub, items, more) => `
    <section class="rail">
      <div class="rail-hd"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
        <div class="rail-nav">${more || ''}<button type="button" data-scroll="-1" aria-label="Scroll left">${ICO.back}</button><button type="button" data-scroll="1" aria-label="Scroll right">${ICO.arrow}</button></div></div>
      <div class="rail-row">${items}</div>
    </section>`;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-scroll]');
    if (!b) return;
    const row = b.closest('.rail').querySelector('.rail-row');
    row.scrollBy({ left: +b.dataset.scroll * row.clientWidth * 0.8, behavior: 'smooth' });
  });

  function histHtml(a) {
    const s = SD.spread(a);
    return `<div class="hist" aria-hidden="true">${s.map((v, i) => `<i style="--h:${(v * 100).toFixed(0)}%" title="${(i + 1) / 2}"></i>`).join('')}</div>
      <div class="hist-ax"><span>${SD.num(0.5)}</span><span>${SD.num(5)}</span></div>`;
  }
  function setAccent(el, a) {
    SD.colorOf(a).then(c => { el.style.setProperty('--acc', c.accent); el.style.setProperty('--base', c.base); a._accent = c.accent; });
  }

  /* ── ALBUM PAGE ────────────────────────────────────────────────────────── */
  SD.pages.album = function (view, key) {
    const a = SD.album(key);
    if (!a) { view.innerHTML = notFound('That album is not on the shelf any more.'); return; }
    const m = SD.mark(a.key);
    let sort = 'popular';
    view.innerHTML = `
      <div class="ap">
        <div class="ap-bg" style="background-image:url('${esc(a.coverXl || a.image)}')"></div>
        <section class="ap-hero">
          <div class="ap-art">
            <div class="ap-cd"><div class="cd"><img src="${esc(a.coverXl || a.image)}" alt=""><span class="cd-hole"></span></div></div>
            <img class="ap-cover" src="${esc(a.coverXl || a.image)}" alt="${esc(a.album)} cover">
          </div>
          <div class="ap-info">
            <div class="eyebrow">Album<span class="ap-meta"></span></div>
            <h1 class="ap-title">${esc(a.album)}</h1>
            <a class="ap-artist" href="${SD.artistHref(a.artist)}">${SD.artistImg(a.artist) ? `<img src="${esc(SD.artistImg(a.artist))}" alt="">` : ''}<b>${esc(a.artist)}</b></a>
            <div class="ap-scores">
              <div class="ap-avg">
                <div class="ap-big">${SD.num(a.rating)}</div>
                <div>${SD.discs(a.rating)}<div class="ap-count">${SD.fmtN(a.reviewCount || 0)} ratings</div></div>
              </div>
              <div class="ap-hist">${histHtml(a)}</div>
              <div class="ap-mine">
                <div class="ap-mine-l">Your rating</div>
                <div class="ap-mine-v">${SD.discs(m.rating || 0, { rate: a.key, cls: 'is-mine' })}<b class="ap-mine-n">${m.rating ? SD.num(m.rating) : '—'}</b></div>
              </div>
            </div>
            <div class="ap-acts">
              <button type="button" class="btn btn-play" data-ap="play">${ICO.play}<span>Play preview</span></button>
              <button type="button" class="btn" data-ap="review">${ICO.pen}<span>${m.text ? 'Edit your review' : 'Write a review'}</span></button>
              <button type="button" class="ib${m.fav ? ' on' : ''}" data-ap="fav" title="Like">${ICO.heart}<span>Like</span></button>
              <button type="button" class="ib${m.listened ? ' on' : ''}" data-ap="listened" title="Listened">${ICO.ear}<span>Listened</span></button>
              <button type="button" class="ib${m.later ? ' on' : ''}" data-ap="later" title="Listen later">${ICO.clock}<span>Later</span></button>
              <button type="button" class="ib" data-ap="share" title="Share">${ICO.share}<span>Share</span></button>
            </div>
            ${SD.svcHtml(a)}
          </div>
        </section>
        <section class="ap-body">
          <div class="ap-songs">
            <div class="sec-h"><h2>Songs</h2><span class="ap-trk-meta"></span></div>
            <ol class="tl ap-tracks"><li class="tl-msg">Loading songs…</li></ol>
            <div class="ap-friends"></div>
          </div>
          <div class="ap-revs" id="reviews">
            <div class="sec-h"><h2>Reviews <span>${SD.fmtN(a.reviewCount || 0)}</span></h2>
              <div class="seg">${[['popular', 'Popular'], ['new', 'New'], ['controversial', 'Controversial'], ['friends', 'Friends']].map(([id, l]) => `<button type="button" data-rsort="${id}" class="${id === sort ? 'on' : ''}">${l}</button>`).join('')}</div>
            </div>
            <div class="ap-revlist"></div>
          </div>
        </section>
        <div class="ap-more"></div>
      </div>`;
    const root = view.querySelector('.ap');
    setAccent(root, a);

    const meta = () => {
      const bits = [a.year, a.genre, a.tracks ? a.tracks + ' songs' : '', a.label].filter(Boolean);
      root.querySelector('.ap-meta').innerHTML = bits.map(b => `<span>${esc(b)}</span>`).join('');
    };
    meta();
    SD.hydrate(a).then(meta);

    // songs
    const ol = root.querySelector('.ap-tracks');
    SD.tracks(a).then(list => {
      ol.innerHTML = SD.trackRows(a, list, { scores: true });
      if (list) root.querySelector('.ap-trk-meta').textContent = list.length + ' songs · ' + Math.round(list.reduce((s, t) => s + t.dur, 0) / 60) + ' min';
      syncTl();
    });
    SD.bindTracks(ol, () => a, () => SD.cachedTracks(a), 'album');
    function syncTl() {
      const t = SD.player.current();
      ol.querySelectorAll('.tl-row').forEach(li => {
        const on = !!(t && t.key === a.key && +li.dataset.n === t.n);
        li.classList.toggle('on', on); li.classList.toggle('playing', on && SD.player.playing);
      });
      root.classList.toggle('is-playing', !!(t && t.key === a.key && SD.player.playing));
    }
    document.addEventListener('sd:player', syncTl);
    view._cleanup = () => document.removeEventListener('sd:player', syncTl);

    // friends on it
    const fr = SD.friendsOn(a);
    root.querySelector('.ap-friends').innerHTML = fr.length ? `
      <div class="sec-h"><h2>Friends on this</h2></div>
      <div class="frs">${fr.map(f => `<div class="fr"><img src="${SD.face(f.user)}" alt=""><div class="fr-t"><b>${esc(f.user)}</b><span>${esc(f.did)}</span></div>${f.rating ? `<div class="fr-r">${SD.num(f.rating)}</div>` : ''}</div>`).join('')}</div>` : '';

    // reviews
    function paintRevs() {
      let revs = SD.allReviews(a).slice();
      const mine = revs.filter(r => r.mine);
      revs = revs.filter(r => !r.mine);
      if (sort === 'popular') revs.sort((x, y) => y.likes - x.likes);
      else if (sort === 'new') revs.sort((x, y) => SD.hash(x.id, 'n') % 97 - SD.hash(y.id, 'n') % 97);
      else if (sort === 'controversial') revs.sort((x, y) => Math.abs(y.rating - a.rating) - Math.abs(x.rating - a.rating));
      else revs = revs.filter(r => r.friend);
      const list = mine.concat(revs);
      root.querySelector('.ap-revlist').innerHTML = list.length ? list.map(r => SD.reviewCard(r, { clamp: 6 })).join('')
        : '<p class="empty">No friends have reviewed this yet.</p>';
    }
    paintRevs();

    // more by the artist + the same genre
    const same = SD.byArtist(a.artist).filter(x => x !== a);
    const like = SD.archive.filter(x => x !== a && x.artist !== a.artist && a.genre && SD.norm(x.genre).split(' ')[0] === SD.norm(a.genre).split(' ')[0]).slice(0, 14);
    root.querySelector('.ap-more').innerHTML =
      (same.length ? rail('More by ' + esc(a.artist), '', same.map(x => coverTile(x)).join('')) : '') +
      (like.length ? rail('If you like this', esc(a.genre), like.map(x => coverTile(x)).join('')) : '');
    if (!same.length) SD.dzAlbumId(a).then(() => a.artistId ? SD.dz('artist/' + a.artistId + '/albums?limit=30') : null).then(r => {
      const list = ((r && r.data) || []).filter(x => x.record_type === 'album' && SD.norm(x.title) !== SD.norm(a.album)).slice(0, 14).map(x => SD.fromDz(x, { name: a.artist, id: a.artistId }));
      if (list.length && root.isConnected) root.querySelector('.ap-more').insertAdjacentHTML('afterbegin', rail('More by ' + esc(a.artist), 'From Deezer', list.map(x => coverTile(x)).join('')));
    });

    root.addEventListener('click', e => {
      const t = e.target;
      const so = t.closest('[data-rsort]');
      if (so) { sort = so.dataset.rsort; so.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === so)); paintRevs(); return; }
      const disc = t.closest('.discs--rate .disc');
      if (disc) {
        const v = SD.discValue(disc, e), cur = SD.mark(a.key).rating;
        SD.setMark(a, { rating: cur === v ? 0 : v });
        const mm = SD.mark(a.key);
        root.querySelector('.ap-mine-v').innerHTML = `${SD.discs(mm.rating || 0, { rate: a.key, cls: 'is-mine' })}<b class="ap-mine-n">${mm.rating ? SD.num(mm.rating) : '—'}</b>`;
        paintRevs();
        return;
      }
      const b = t.closest('[data-ap]');
      if (!b) return;
      const k = b.dataset.ap;
      if (k === 'play') {
        const tt = SD.player.current();
        if (tt && tt.key === a.key) { SD.player.toggle(); return; }
        SD.player.wake();
        SD.tracks(a).then(list => {
          if (!list) { SD.toast('No preview for this one on Deezer'); return; }
          const q = SD.queueFor(a, list);
          SD.player.playOne(q[0], q, 'album');
        });
      } else if (k === 'review') SD.openWrite(a);
      else if (k === 'share') SD.share(a);
      else {
        const on = !SD.mark(a.key)[k];
        SD.setMark(a, { [k]: on });
        b.classList.toggle('on', on);
        SD.toast(on ? { fav: 'Liked', listened: 'Marked as listened', later: 'Saved to Listen later' }[k] : 'Removed');
      }
    });
    if (location.hash.indexOf('#reviews') > 0) setTimeout(() => root.querySelector('#reviews').scrollIntoView({ behavior: 'smooth' }), 60);
  };

  /* ── ARTIST PAGE ───────────────────────────────────────────────────────── */
  SD.pages.artist = function (view, name) {
    const shelf = SD.byArtist(name);
    const any = shelf[0];
    const img = SD.artistImg(name) || (any && any.image) || '';
    const bio = any && (any.artistBio || any.artistDesc);
    view.innerHTML = `
      <div class="ar">
        <section class="ar-hero">
          <div class="ar-bg" style="background-image:url('${esc(img)}')"></div>
          <img class="ar-pic" src="${esc(img)}" alt="">
          <div class="ar-info">
            <div class="eyebrow">Artist</div>
            <h1>${esc(name)}</h1>
            <p class="ar-bio">${esc(bio || '')}</p>
            <div class="ar-acts"><button type="button" class="btn btn-play" data-arplay>${ICO.play}<span>Play top songs</span></button></div>
          </div>
        </section>
        <section class="ar-body">
          <div class="ar-top"><div class="sec-h"><h2>Top songs</h2></div><ol class="tl ar-tracks"><li class="tl-msg">Loading…</li></ol></div>
          <div class="ar-albums"><div class="sec-h"><h2>Albums</h2></div><div class="grid ar-grid">${shelf.map(a => coverTile(a)).join('')}</div></div>
        </section>
      </div>`;
    const root = view.querySelector('.ar');
    let top = null, topAlbum = null;
    const idP = any ? SD.dzAlbumId(any).then(() => any.artistId) : Promise.resolve(null);
    idP.then(id => id || SD.dz('search/artist?limit=5&q=' + encodeURIComponent(name)).then(r => {
      const hit = ((r && r.data) || []).find(x => SD.norm(x.name) === SD.norm(name)) || ((r && r.data) || [])[0];
      return hit ? hit.id : null;
    })).then(id => {
      if (!id || !root.isConnected) { root.querySelector('.ar-tracks').innerHTML = '<li class="tl-msg">Not on Deezer</li>'; return; }
      SD.dz('artist/' + id).then(d => {
        if (!d || !root.isConnected) return;
        if (!img && d.picture_xl) { root.querySelector('.ar-pic').src = d.picture_xl; root.querySelector('.ar-bg').style.backgroundImage = `url('${d.picture_xl}')`; }
        if (!bio && d.nb_fan) root.querySelector('.ar-bio').textContent = SD.fmtN(d.nb_fan) + ' fans on Deezer · ' + (d.nb_album || 0) + ' releases';
      });
      SD.dz('artist/' + id + '/top?limit=10').then(r => {
        const data = (r && r.data) || [];
        top = data.map((x, n) => ({ n, pos: n + 1, rank: x.rank, id: x.id, title: x.title_short || x.title, dur: x.duration, preview: x.preview, artist: name,
          key: SD.fromDz(x.album, { name, id }).key, album: x.album.title, image: x.album.cover_xl }));
        topAlbum = { key: 'artist::' + name, album: name, artist: name, image: img };
        if (root.isConnected) root.querySelector('.ar-tracks').innerHTML = top.length ? top.map(t => `
          <li class="tl-row${t.preview ? '' : ' none'}" data-n="${t.n}"><span class="tl-n"><i>${t.pos}</i><span class="tl-pp">${ICO.play}${ICO.pause}</span></span>
            <img class="tl-img" src="${esc(t.image)}" alt=""><span class="tl-t">${esc(t.title)}<small>${esc(t.album)}</small></span><span class="tl-d">${SD.fmtT(t.dur)}</span></li>`).join('') : '<li class="tl-msg">No songs</li>';
      });
      SD.dz('artist/' + id + '/albums?limit=60').then(r => {
        const seen = new Set(shelf.map(a => SD.norm(a.album)));
        const more = ((r && r.data) || []).filter(x => x.record_type === 'album' && !seen.has(SD.norm(x.title)) && seen.add(SD.norm(x.title)))
          .map(x => SD.fromDz(x, { name, id }));
        if (root.isConnected && more.length) root.querySelector('.ar-grid').insertAdjacentHTML('beforeend', more.map(a => coverTile(a, { score: false, sub: a.year || '' })).join(''));
      });
    });
    root.addEventListener('click', e => {
      const row = e.target.closest('.ar-tracks .tl-row');
      if ((row || e.target.closest('[data-arplay]')) && top) {
        const t = row ? top[+row.dataset.n] : top.find(x => x.preview);
        if (!t || !t.preview) return;
        if (SD.player.isCurrent(t)) { SD.player.toggle(); return; }
        SD.player.playOne(t, top, 'artist');
      }
    });
    const sync = () => {
      const t = SD.player.current();
      root.querySelectorAll('.ar-tracks .tl-row').forEach(li => { const on = !!(top && t && top[+li.dataset.n] === t); li.classList.toggle('on', on); li.classList.toggle('playing', on && SD.player.playing); });
    };
    document.addEventListener('sd:player', sync);
    view._cleanup = () => document.removeEventListener('sd:player', sync);
  };

  /* ── REVIEW PAGE — one review in full, with its comments ───────────────── */
  SD.pages.review = function (view, id) {
    const r = SD.review(id);
    if (!r) { view.innerHTML = notFound('That review is gone.'); return; }
    const a = r.album, liked = !!SD.revLiked[r.id];
    const paras = String(r.text || '').split(/(?<=[.!?])\s+(?=[a-z0-9"'])/i);
    // split a long review into two or three paragraphs so it reads like one
    const per = Math.max(2, Math.ceil(paras.length / 3));
    const ps = [];
    for (let i = 0; i < paras.length; i += per) ps.push(paras.slice(i, i + per).join(' '));
    view.innerHTML = `
      <div class="rp">
        <div class="ap-bg" style="background-image:url('${esc(a.coverXl || a.image)}')"></div>
        <aside class="rp-side">
          <a href="${SD.albumHref(a)}" class="rp-cover"><img src="${esc(a.coverXl || a.image)}" alt=""></a>
          <a class="rp-album" href="${SD.albumHref(a)}">${esc(a.album)}</a>
          <a class="rp-artist" href="${SD.artistHref(a.artist)}">${esc(a.artist)}</a>
          <div class="rp-avg">${SD.num(a.rating)}${SD.discs(a.rating)}<span>${SD.fmtN(a.reviewCount || 0)} ratings</span></div>
          <button type="button" class="btn btn-play" data-playalbum="${esc(a.key)}">${ICO.play}<span>Play preview</span></button>
        </aside>
        <article class="rp-main">
          <a class="back" href="${SD.albumHref(a)}#reviews">${ICO.back}All reviews of ${esc(a.album)}</a>
          <header class="rp-hd">
            <img src="${r.mine ? 'images/rp-07.jpg' : SD.face(r.name)}" alt="">
            <div><b>${esc(r.mine ? 'You' : r.name)}</b><span>@${esc(r.mine ? 'you' : r.name)} · ${esc(r.ago)}${r.friend ? ' · friend' : ''}</span></div>
            <div class="rp-score">${r.rating ? `<b>${SD.num(r.rating)}</b>${SD.discs(r.rating)}` : ''}</div>
          </header>
          <div class="rp-text">${ps.map(p => `<p>${esc(p)}</p>`).join('') || '<p class="muted">Rated, no words.</p>'}</div>
          <div class="rp-acts">
            <button type="button" class="ib${liked ? ' on' : ''}" data-revlike="${esc(r.id)}">${ICO.heart}<span>${SD.fmtN(r.likes + (liked ? 1 : 0))}</span></button>
            <button type="button" class="ib" data-rpshare>${ICO.share}<span>Share</span></button>
            ${r.mine ? `<button type="button" class="ib" data-rpedit>${ICO.pen}<span>Edit</span></button>` : ''}
          </div>
          <section class="rp-cmts">
            <h2>Comments <span class="rp-cn"></span></h2>
            <form class="rp-compose"><img src="images/rp-07.jpg" alt=""><input name="c" placeholder="Add a comment…" autocomplete="off" maxlength="400"><button type="submit">Post</button></form>
            <ul class="rp-clist"></ul>
          </section>
          <section class="rp-others"></section>
        </article>
      </div>`;
    const root = view.querySelector('.rp');
    setAccent(root, a);
    function paintCmts() {
      const list = SD.commentsFor(r);
      root.querySelector('.rp-cn').textContent = list.length || '';
      root.querySelector('.rp-clist').innerHTML = list.length ? list.slice().reverse().map(c => `
        <li class="cm${c.mine ? ' cm--mine' : ''}"><img src="${c.mine ? 'images/rp-07.jpg' : SD.face(c.name)}" alt="">
          <div><b>${esc(c.mine ? 'You' : c.name)}</b><span>${esc(c.ago)}</span><p>${esc(c.text)}</p></div>
          <span class="cm-l">${ICO.heart}${c.likes || ''}</span></li>`).join('') : '<li class="empty">No comments yet. Start it.</li>';
    }
    paintCmts();
    root.querySelector('.rp-compose').addEventListener('submit', e => {
      e.preventDefault();
      const inp = e.target.querySelector('input'), v = inp.value.trim();
      if (!v) return;
      SD.addComment(r, v); inp.value = ''; paintCmts();
    });
    const others = SD.allReviews(a).filter(x => x.id !== r.id).sort((x, y) => y.likes - x.likes).slice(0, 4);
    root.querySelector('.rp-others').innerHTML = others.length ? `<h2>More reviews of ${esc(a.album)}</h2><div class="rp-ogrid">${others.map(x => SD.reviewCard(x, { clamp: 4 })).join('')}</div>` : '';
    root.addEventListener('click', e => {
      if (e.target.closest('[data-rpshare]')) SD.share(a, r);
      if (e.target.closest('[data-rpedit]')) SD.openWrite(a);
    });
  };

  /* ── TRENDING = BROWSE (Apple-Music-style rails, as the app's Trending) ── */
  SD.pages.trending = function (view) {
    const byCount = SD.archive.slice().sort((x, y) => (y.reviewCount || 0) - (x.reviewCount || 0));
    const top = SD.archive.slice().sort((x, y) => (y.rating - x.rating) || (y.reviewCount - x.reviewCount));
    const r = SD.rand('start' + new Date().toDateString());
    const start = SD.archive.slice().sort(() => r() - 0.5).slice(0, 16);
    const friends = (window.FRIEND_ACTIVITY || []).map(f => ({ f, a: SD.archive.find(x => SD.norm(x.album) === SD.norm(f.album)) })).filter(x => x.a);
    const decades = {};
    SD.archive.forEach(a => { if (a.year) { const d = Math.floor(a.year / 10) * 10; decades[d] = (decades[d] || 0) + (a.reviewCount || 0); } });
    const decs = Object.keys(decades).sort((x, y) => decades[y] - decades[x]);
    const grad = s => { const h = SD.hash(s) % 360; return `linear-gradient(135deg, hsl(${h} 60% 42%), hsl(${(h + 50) % 360} 55% 22%))`; };
    view.innerHTML = `
      <div class="tr">
        <header class="pg-hd"><h1>Trending</h1><p>What everyone is spinning this week.</p></header>
        <section class="tr-feature"></section>
        <div class="tr-new">${rail('New &amp; charting', 'Deezer editors’ picks and this week’s chart', '<div class="rail-load">Loading…</div>')}</div>
        ${rail('Popular albums', 'Most logged on Spindeck', byCount.slice(0, 20).map((a, i) => coverTile(a, { rank: i + 1 })).join(''))}
        ${rail('Friends are spinning', 'From people you follow', friends.map(({ f, a }) => `
          <a class="tile tile--friend" href="${SD.albumHref(a)}"><span class="tile-art"><img src="${esc(a.image)}" alt="" loading="lazy"><img class="tile-face" src="${SD.face(f.user)}" alt=""></span>
            <span class="tile-t">${esc(a.album)}</span><span class="tile-a"><b>${esc(f.user)}</b> rated ${SD.num(f.rating)}</span></a>`).join(''))}
        <section class="rail"><div class="rail-hd"><div><h2>Genres</h2><p>Open Swipe on a genre</p></div></div>
          <div class="tiles-g">${Object.keys(SD.GENRES).map(g => `<a class="gtile" href="#/feed/${encodeURIComponent(g)}" style="background:${grad(g)}"><span>${esc(g)}</span></a>`).join('')}</div></section>
        ${rail('Start listening', 'Curated for you', start.map(a => coverTile(a)).join(''))}
        <section class="rail"><div class="rail-hd"><div><h2>Decades</h2><p>Ranked by how much they get logged</p></div></div>
          <div class="tiles-g">${decs.map(d => `<a class="gtile gtile--dec" href="#/browse/${d}" style="background:${grad('d' + d)}"><span>${String(d).slice(2)}s</span></a>`).join('')}</div></section>
        ${rail('Highest rated', 'All-time on Spindeck', top.slice(0, 20).map(a => coverTile(a)).join(''))}
      </div>`;
    // the feature: this week's most-reviewed album, big
    const f = byCount[SD.hash(new Date().toDateString()) % 5];
    const revs = SD.reviewsFor(f).slice().sort((x, y) => y.likes - x.likes);
    const feat = view.querySelector('.tr-feature');
    feat.innerHTML = `
      <a class="tf-art" href="${SD.albumHref(f)}"><img src="${esc(f.image)}" alt=""></a>
      <div class="tf-info">
        <div class="eyebrow">Album of the week</div>
        <a class="tf-title" href="${SD.albumHref(f)}">${esc(f.album)}</a>
        <a class="tf-artist" href="${SD.artistHref(f.artist)}">${esc(f.artist)}</a>
        <div class="tf-score">${SD.num(f.rating)}${SD.discs(f.rating)}<span>${SD.fmtN(f.reviewCount)} ratings</span></div>
        <blockquote class="tf-quote">“${esc(revs[0].text.split(/(?<=[.!?])\s/)[0])}”<cite><img src="${SD.face(revs[0].name)}" alt="">${esc(revs[0].name)} · ${SD.num(revs[0].rating)}</cite></blockquote>
        <div class="tf-acts"><button type="button" class="btn btn-play" data-playalbum="${esc(f.key)}">${ICO.play}<span>Play in Swipe</span></button><a class="btn" href="${SD.albumHref(f)}#reviews">Read reviews</a></div>
      </div>`;
    setAccent(feat, f);
    // Deezer's editorial "releases" list comes back empty now: editors' selection + this week's chart.
    Promise.all([SD.dz('editorial/0/selection?limit=30'), SD.dz('chart/0/albums?limit=30')]).then(([r1, r2]) => {
      const seen = new Set();
      const list = ((r1 && r1.data) || []).concat((r2 && r2.data) || []).filter(x => x.artist).map(x => SD.fromDz(x)).filter(a => !seen.has(a.key) && seen.add(a.key));
      const box = view.querySelector('.tr-new .rail-row');
      if (box) box.innerHTML = list.length ? list.map(a => coverTile(a, { score: false, sub: a.year || '' })).join('') : '<div class="rail-load">Could not reach Deezer.</div>';
    });
  };

  // #/browse/<decade> — a grid
  SD.pages.browse = function (view, dec) {
    const d = +dec;
    const list = SD.archive.filter(a => a.year >= d && a.year < d + 10).sort((x, y) => (y.reviewCount || 0) - (x.reviewCount || 0));
    view.innerHTML = `<div class="tr"><a class="back" href="#/trending">${ICO.back}Trending</a><header class="pg-hd"><h1>The ${String(d).slice(2)}s</h1><p>${list.length} albums, most logged first.</p></header>
      <div class="grid">${list.map(a => coverTile(a, { sub: a.year })).join('')}</div></div>`;
  };

  /* ── ARTISTS / ALBUMS / SONGS (12-07: the home deck's three boxes) ───────── */
  SD.pages.albums = function (view) {
    const list = SD.archive.slice().sort((x, y) => (y.reviewCount || 0) - (x.reviewCount || 0));
    view.innerHTML = `<div class="tr"><header class="pg-hd"><h1>Albums</h1><p>${list.length} albums, most logged first.</p></header>
      <div class="grid">${list.map(a => coverTile(a, { sub: a.year })).join('')}</div></div>`;
  };
  SD.pages.artists = function (view) {
    const by = new Map();
    SD.archive.forEach(a => { const k = SD.norm(a.artist); const e = by.get(k) || { name: a.artist, n: 0, logs: 0, img: SD.artistImg(a.artist) || a.image }; e.n++; e.logs += a.reviewCount || 0; by.set(k, e); });
    const list = [...by.values()].sort((x, y) => y.logs - x.logs);
    view.innerHTML = `<div class="tr"><header class="pg-hd"><h1>Artists</h1><p>${list.length} artists, most logged first.</p></header>
      <div class="agrid">${list.map(e => `<a href="${SD.artistHref(e.name)}"><img src="${esc(e.img)}" alt="" loading="lazy"><b>${esc(e.name)}</b><span>${e.n} album${e.n === 1 ? '' : 's'}</span></a>`).join('')}</div></div>`;
  };
  SD.pages.songs = function (view) {
    view.innerHTML = `<div class="tr"><header class="pg-hd"><h1>Songs</h1><p>The Deezer chart right now — click one to hear it on Discover.</p></header>
      <ol class="sl"><li class="sl-msg">Loading songs…</li></ol></div>`;
    const ol = view.querySelector('.sl');
    SD.dz('chart/0/tracks?limit=50').then(r => {
      if (!ol.isConnected) return;
      const tr = ((r && r.data) || []).filter(x => x.album && x.artist);
      if (!tr.length) { ol.innerHTML = '<li class="sl-msg">Couldn\'t load the chart.</li>'; return; }
      ol.innerHTML = tr.map((x, i) => {
        const rec = SD.fromDz(x.album, x.artist);
        return `<li><a href="#/play/${encodeURIComponent(rec.key)}?song=${x.id}"><span class="sl-n">${i + 1}</span><img src="${esc(rec.image)}" alt="" loading="lazy"><span class="sl-t"><b>${esc(x.title_short || x.title)}</b><span>${esc(x.artist.name)} · ${esc(rec.album)}</span></span><span class="sl-p">${ICO.play}</span></a></li>`;
      }).join('');
    });
  };

  /* ── REVIEWS — a reading feed ──────────────────────────────────────────── */
  SD.pages.reviews = function (view, tab, o) {
    const bare = !!(o && o.bare);
    tab = tab || 'popular';
    const tabs = [['friends', 'Friends'], ['popular', 'Popular this week'], ['recent', 'Recent'], ['yours', 'Yours']];
    view.innerHTML = `
      <div class="rv">
        ${bare ? '' : `<header class="pg-hd pg-hd--tabs"><div class="seg seg--lg">${tabs.map(([id, l]) => `<a href="#/reviews/${id}" class="${id === tab ? 'on' : ''}">${l}</a>`).join('')}</div></header>`}
        ${bare ? '<div class="dk-host"></div>' : ''}
        <div class="rv-stack"></div>
      </div>`;
    let list = [];
    if (tab === 'friends') {
      (window.FRIEND_ACTIVITY || []).forEach(f => {
        const a = SD.archive.find(x => SD.norm(x.album) === SD.norm(f.album) && SD.norm(x.artist) === SD.norm(f.artist));
        if (a) { const r = SD.reviewsFor(a).find(x => x.name === f.user); if (r) list.push(r); }
      });
    } else if (tab === 'yours') {
      list = SD.allMarks().filter(m => m.rating || m.text).sort((x, y) => y.at - x.at).map(m => SD.album(m.key)).filter(Boolean).map(a => SD.myReview(a)).filter(Boolean);
    } else if (bare) {
      list = homeList();
    } else {
      const pool = SD.archive.slice().sort((x, y) => (y.reviewCount || 0) - (x.reviewCount || 0)).slice(0, 50);
      pool.forEach(a => { const rs = SD.reviewsFor(a); list.push(tab === 'popular' ? rs.slice().sort((x, y) => y.likes - x.likes)[0] : rs[SD.hash(a.key, 'rec') % rs.length]); });
      if (tab === 'popular') list.sort((x, y) => y.likes - x.likes);
      else list = list.sort(() => SD.rand('recent')() - 0.5).sort((x, y) => ['2h', '5h', '9h', '1d', '2d', '3d', '5d', '1w', '2w', '3w', '1mo', '2mo'].indexOf(x.ago) - ['2h', '5h', '9h', '1d', '2d', '3d', '5d', '1w', '2w', '3w', '1mo', '2mo'].indexOf(y.ago));
    }
    if (bare) list = list.slice(0, 12);   // home: 12, then the footer (Eric 12-07: "too many reviews on the homepage")
    if (bare) view.querySelector('.rv-stack').insertAdjacentHTML('beforebegin', homeBar());
    const stack = view.querySelector('.rv-stack');
    stack.innerHTML = list.length ? list.map(r => SD.bigReview(r)).join('')
      : `<div class="empty-big"><p>You haven't reviewed anything yet.</p><button type="button" class="btn btn-play" data-act="write">${ICO.pen}<span>Write your first review</span></button></div>`;
    if (bare && SD.homeDeck) SD.homeDeck(view.querySelector('.dk-host'));   // the options bar over the feed (deck.js)
    if (bare) {
      stack.insertAdjacentHTML('afterend', `<a class="rv-all" href="#/reviews/popular">See all reviews ${ICO.arrow}</a>`);
      view.querySelector('.rv').insertAdjacentHTML('afterend', SD.footer());
    }
    // the ones that run past six lines get the fade on their last line
    requestAnimationFrame(() => stack.querySelectorAll('.bv-text').forEach(t => t.classList.toggle('is-more', t.scrollHeight > t.clientHeight + 2)));
  };

  /* ── HOME FILTERS (12-07: "above the reviews: Popular as a dropdown to New and
     Controversial, then Genre, and on the right Recent → last 10 days / 30
     days / year / all time"). The pool is every long review (420+ chars, about
     5 lines); filter by genre and age, sort, one per album, top 12. */
  const HOME = { sort: 'popular', genre: '', date: 'all' };
  const SORTS = [['popular', 'Popular'], ['new', 'New'], ['controversial', 'Controversial']];
  const DATES = [['10d', 'Last 10 days', 240], ['30d', 'Last 30 days', 720], ['1y', 'Last year', 8760], ['all', 'All time', Infinity]];
  const agoH = s => { const m = /^(\d+)(mo|m|h|d|w|y)$/.exec(String(s || '')); return m ? +m[1] * { m: 1 / 60, h: 1, d: 24, w: 168, mo: 720, y: 8760 }[m[2]] : 0; };
  function homeList() {
    const lim = (DATES.find(d => d[0] === HOME.date) || DATES[3])[2];
    let pool = [];
    SD.archive.forEach(a => { if (HOME.genre && !SD.inGenre(a, HOME.genre)) return; SD.reviewsFor(a).forEach(r => { if ((r.text || '').length >= 420 && agoH(r.ago) <= lim) pool.push(r); }); });
    const by = { popular: (x, y) => y.likes - x.likes, new: (x, y) => agoH(x.ago) - agoH(y.ago) || y.likes - x.likes,
      controversial: (x, y) => Math.abs((y.rating || 0) - (y.album.rating || 0)) - Math.abs((x.rating || 0) - (x.album.rating || 0)) || y.likes - x.likes }[HOME.sort];
    pool.sort(by);
    const seen = new Set(), out = [];
    for (const r of pool) { if (seen.has(r.album.key)) continue; seen.add(r.album.key); out.push(r); }
    return out;
  }
  const dd = (kind, label, opts, val) => `<div class="hf-dd" data-hf="${kind}"><button type="button" class="hf-btn${val && kind !== 'sort' ? ' is-set' : ''}" aria-haspopup="true" aria-expanded="false"><span>${esc(label)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="hf-menu" role="menu" hidden>${opts.map(o => `<button type="button" role="menuitemradio" aria-checked="${o[0] === val}" class="${o[0] === val ? 'on' : ''}" data-v="${esc(o[0])}">${esc(o[1])}</button>`).join('')}</div></div>`;
  function homeBar() {
    const sortL = (SORTS.find(x => x[0] === HOME.sort) || SORTS[0])[1];
    const gL = HOME.genre || 'Genre', dL = HOME.date === 'all' ? 'Recent' : (DATES.find(d => d[0] === HOME.date) || [0, 'Recent'])[1];
    return `<div class="hf">${dd('sort', sortL, SORTS, HOME.sort)}${dd('genre', gL, [['', 'All genres']].concat(Object.keys(SD.GENRES).map(g => [g, g])), HOME.genre)}
      <span class="hf-sp"></span>${dd('date', dL, DATES, HOME.date === 'all' ? '' : HOME.date)}</div>`;
  }
  function repaintHome() {
    const view = document.getElementById('view'), stack = view && view.querySelector('.rv-stack'); if (!stack) return;
    const list = homeList().slice(0, 12);
    view.querySelector('.hf').outerHTML = homeBar();
    stack.innerHTML = list.length ? list.map(r => SD.bigReview(r)).join('') : '<div class="hf-empty">No long reviews match that — try another genre or a wider date range.</div>';
    requestAnimationFrame(() => stack.querySelectorAll('.bv-text').forEach(t => t.classList.toggle('is-more', t.scrollHeight > t.clientHeight + 2)));
  }
  document.addEventListener('click', e => {
    const btn = e.target.closest('.hf-btn'), opt = e.target.closest('.hf-menu [data-v]');
    document.querySelectorAll('.hf-menu').forEach(m => { if (!btn || m.parentNode !== btn.parentNode) { m.hidden = true; m.parentNode.querySelector('.hf-btn').setAttribute('aria-expanded', 'false'); } });
    if (btn) { const m = btn.parentNode.querySelector('.hf-menu'); m.hidden = !m.hidden; btn.setAttribute('aria-expanded', String(!m.hidden)); return; }
    if (opt) { const k = opt.closest('.hf-dd').dataset.hf; HOME[k] = opt.dataset.v || (k === 'date' ? 'all' : ''); repaintHome(); }
  });

  /* ── THE FOOTER (12-07: home stops at 12 reviews, then this) ──────────────── */
  SD.footer = function () {
    const y = new Date().getFullYear();
    return `<footer class="ft">
      <div class="ft-in">
        <div class="ft-brand"><a href="#/" class="ft-logo" aria-label="Spindeck">${SD.logoSvg ? SD.logoSvg('ft-mark') : ''}<b>Spindeck</b></a>
          <p>Rate, review and discover albums. Thirty seconds at a time.</p></div>
        <nav class="ft-col"><h4>Explore</h4><a href="#/discover">Discover</a><a href="#/trending">Trending</a><a href="#/albums">Albums</a><a href="#/artists">Artists</a><a href="#/songs">Songs</a></nav>
        <nav class="ft-col"><h4>Reviews</h4><a href="#/reviews/popular">Popular</a><a href="#/reviews/recent">Recent</a><a href="#/reviews/friends">Friends</a><a href="#/reviews/yours">Yours</a></nav>
        <nav class="ft-col"><h4>Spindeck</h4><a href="#/about">About</a><a href="#/contact">Contact</a><a href="#/shop">Shop</a><a href="#/profile">Your profile</a></nav>
      </div>
      <div class="ft-base"><span>© ${y} Spindeck · a prototype</span><span>Music previews by Deezer</span></div>
    </footer>`;
  };

  /* ── HOME = the reviews feed (Eric 12-07: the previews moved to Discover) ── */
  // Home = popular reviews, no title, no tabs (Eric 12-07 round 3).
  SD.pages.home = function (view) { SD.pages.reviews(view, 'popular', { bare: true }); };

  /* ── ABOUT / CONTACT (12-07, new nav). Placeholder copy — Eric to fill in. ── */
  SD.pages.about = function (view) {
    view.innerHTML = `
      <div class="ab">
        <header class="pg-hd"><h1>About</h1><p>Spindeck is where you rate, review and discover albums.</p></header>
        <div class="ab-body">
          <p>Log what you listen to, give it a score, and say what you thought. Read what your friends and everyone else are saying about the records you love — or the ones they can't stand.</p>
          <p>Discover plays 30-second previews one album at a time: scroll to the next record, keep the ones you like for later.</p>
          <div class="ab-cta"><a class="btn btn-play" href="#/discover">${ICO.note}<span>Start discovering</span></a><a class="btn" href="#/">Read reviews</a></div>
        </div>
      </div>`;
  };
  /* DOWNLOAD THE APP (12-07: the nav's "Contact" became "Download app"; Contact stays in the footer).
     Placeholder: no app in the stores yet. */
  SD.pages.download = function (view) {
    const badge = (top, name, glyph) => `<button type="button" class="dl-badge" data-act="dl-soon"><span class="dl-g">${glyph}</span><span><i>${top}</i><b>${name}</b></span></button>`;
    view.innerHTML = `
      <div class="ab dl">
        <header class="pg-hd"><h1>Get the app</h1><p>Spindeck on your phone: swipe through previews, rate as you listen, and keep your log with you.</p></header>
        <div class="dl-row">
          ${badge('Download on the', 'App Store', '<svg viewBox="0 0 24 24"><path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.9-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.7-2.3c.9-1.3 1.2-2.5 1.2-2.6 0 0-2.3-.9-2.3-3.8zM14.1 5.8c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.5 2.7-1.3z"/></svg>')}
          ${badge('Get it on', 'Google Play', '<svg viewBox="0 0 24 24"><path d="M4 3.2v17.6c0 .3.2.5.4.6l9.6-9.4L4.4 2.6c-.2.1-.4.3-.4.6zM15.3 13.3 6.1 22l11.6-6.6-2.4-2.1zm0-2.6 2.4-2.1L6.1 2l9.2 8.7zm3.6-1.4-2.8 1.6-2.4 2.1 2.4 2.1 2.8 1.6c.8-.5.8-1.4 0-1.9l.1-.1-.1-5.4z"/></svg>')}
        </div>
        <p class="dl-note">Coming soon — nothing's in the stores yet.</p>
      </div>`;
  };
  SD.pages.contact = function (view) {
    view.innerHTML = `
      <div class="ab">
        <header class="pg-hd"><h1>Contact</h1><p>Questions, feedback, or want to work with us?</p></header>
        <div class="ab-body">
          <p class="ab-todo">Contact details coming soon.</p>
        </div>
      </div>`;
  };

  /* ── PROFILE ───────────────────────────────────────────────────────────── */
  SD.pages.profile = function (view) {
    const marks = SD.allMarks().sort((x, y) => y.at - x.at);
    const rec = m => SD.album(m.key);
    const rated = marks.filter(m => m.rating), reviewed = marks.filter(m => m.text);
    const favs = marks.filter(m => m.fav).map(rec).filter(Boolean);
    const later = marks.filter(m => m.later).map(rec).filter(Boolean);
    const listened = marks.filter(m => m.listened || m.rating).map(rec).filter(Boolean);
    const songs = Object.keys(SD.songFavs).map(k => SD.songFavs[k]).sort((x, y) => y.at - x.at);
    const avg = rated.length ? rated.reduce((s, m) => s + m.rating, 0) / rated.length : 0;
    // your rating spread
    const buckets = new Array(10).fill(0);
    rated.forEach(m => buckets[Math.max(0, Math.round(m.rating * 2) - 1)]++);
    const mx = Math.max(1, ...buckets);
    view.innerHTML = `
      <div class="pf">
        <section class="pf-hero">
          <img class="pf-pic" src="images/rp-07.jpg" alt="">
          <div class="pf-id"><div class="eyebrow">Your profile</div><h1>you</h1><p>Logging records since today. Your marks live in this browser.</p></div>
          <div class="pf-stats">
            <div><b>${listened.length}</b><span>Albums</span></div>
            <div><b>${reviewed.length}</b><span>Reviews</span></div>
            <div><b>${rated.length ? SD.num(avg) : '—'}</b><span>Avg rating</span></div>
            <div><b>${SD.FRIENDS.length}</b><span>Following</span></div>
          </div>
          <div class="pf-hist"><div class="hist">${buckets.map(b => `<i style="--h:${(b / mx * 100).toFixed(0)}%"></i>`).join('')}</div><div class="hist-ax"><span>${SD.num(0.5)}</span><span>Your ratings</span><span>${SD.num(5)}</span></div></div>
        </section>
        ${favs.length ? rail('Favourite albums', '', favs.map(a => coverTile(a, { cls: 'tile--xl' })).join('')) : ''}
        <section class="pf-sec"><div class="sec-h"><h2>Your reviews</h2><a href="#/reviews/yours">See all ${ICO.arrow}</a></div>
          ${reviewed.length || rated.length ? `<div class="rv-cols rv-cols--2">${marks.filter(m => m.rating || m.text).slice(0, 6).map(m => SD.myReview(rec(m))).filter(Boolean).map(r => SD.reviewCard(r, { record: true, clamp: 5 })).join('')}</div>`
            : `<div class="empty-big"><p>Rate or review an album and it shows up here.</p><a class="btn btn-play" href="#/discover">${ICO.note}<span>Start swiping</span></a></div>`}
        </section>
        ${later.length ? rail('Listen later', '', later.map(a => coverTile(a)).join('')) : ''}
        ${songs.length ? `<section class="pf-sec"><div class="sec-h"><h2>Liked songs</h2></div><ol class="tl tl--plain">${songs.slice(0, 20).map((s, i) => `<li class="tl-row"><span class="tl-n"><i>${i + 1}</i></span><span class="tl-t">${esc(s.title)}<small>${esc(s.album)} · ${esc(s.artist)}</small></span></li>`).join('')}</ol></section>` : ''}
        <section class="pf-sec"><div class="sec-h"><h2>Following</h2></div>
          <div class="frs frs--wide">${SD.FRIENDS.map(u => { const n = (window.FRIEND_ACTIVITY || []).filter(f => f.user === u).length; return `<a class="fr" href="#/reviews/friends"><img src="${SD.face(u)}" alt=""><div class="fr-t"><b>${esc(u)}</b><span>${n} review${n === 1 ? '' : 's'}</span></div></a>`; }).join('')}</div>
        </section>
      </div>`;
  };

  function notFound(msg) {
    return `<div class="empty-big empty-big--page"><p>${esc(msg)}</p><a class="btn" href="#/">Back home</a></div>`;
  }
  SD.notFound = notFound;
})();
