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
  // an international review (core.js INTL): the original words, and the English kept hidden for "See translation"
  const trText = r => `<span class="rc-o" lang="${esc(r.lang)}">${esc(r.text)}</span><span class="rc-en" hidden>${esc(r.tr)}</span>`;
  const trBtn = '<button type="button" class="rc-tr" data-revtr>See translation</button>';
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
        ${!r.text ? '<p class="rc-text rc-text--none">Rated, no words.</p>'
          : r.tr ? `<p class="rc-text${o.long ? ' rc-text--long' : ''}" style="--clamp:${o.clamp || 8}">${trText(r)}</p>${trBtn}`
          : o.long ? `<div class="rc-text rc-text--long">${SD.revText(r).split(/\n{2,}/).map(p => `<p>${SD.lyricHl(esc(p))}</p>`).join('')}</div>`   // Discover: paragraphs, 60vh, fade
          : `<p class="rc-text" style="--clamp:${o.clamp || 8}">${SD.lyricHl(esc(SD.revText(r))).replace(/\n{2,}/g, ' ')}</p>`}
        <footer class="rc-ft">
          <button type="button" class="rc-like${liked ? ' on' : ''}" data-revlike="${esc(r.id)}">${ICO.heart}<span>${SD.fmtN(r.likes + (liked ? 1 : 0))}</span></button>
          <a class="rc-cm" href="#/review/${encodeURIComponent(r.id)}#comments" aria-label="Comments">${ICO.chat}<span>${SD.commentsFor(r).length}</span></a>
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
          ${r.tr ? `<div class="bv-text"><p>${trText(r)}</p></div>${trBtn}` : r.text ? `<div class="bv-text">${SD.revText(r).split(/\n{2,}/).map(p => `<p>${SD.lyricHl(esc(p))}</p>`).join('')}</div>` : '<p class="bv-text bv-text--none">Rated, no words.</p>'}
          <footer class="bv-ft">
            <button type="button" class="rc-like${liked ? ' on' : ''}" data-revlike="${esc(r.id)}">${ICO.heart}<span>${SD.fmtN(r.likes + (liked ? 1 : 0))}</span></button>
            <a class="rc-cm" href="#/review/${encodeURIComponent(r.id)}#comments" aria-label="Comments">${ICO.chat}<span>${cm}</span></a>
            <a class="rc-more" href="#/review/${encodeURIComponent(r.id)}">Read more ${ICO.arrow}</a>
          </footer>
        </div>
        <div class="bv-side">
          <div class="bv-rec"><a href="${SD.albumHref(a)}"><b>${esc(a.album)}</b></a><span class="bv-artist"><a href="${SD.artistHref(a.artist)}">${esc(a.artist)}</a>${a.year ? ' · ' + esc(a.year) : ''}</span></div>
          <a class="bv-art" href="${SD.albumHref(a)}"><img src="${esc(a.image)}" alt="" loading="lazy">
            <button type="button" class="bv-play" data-playalbum="${esc(a.key)}" aria-label="Preview ${esc(a.album)}">${ICO.play}</button></a>
          ${r.rating ? `<div class="bv-score">${SD.discs(r.rating)}<b>${SD.num(r.rating)}</b></div>` : ''}
          <div class="bv-acts">${actBtns(a)}</div>
        </div>
      </article>`;
  };
  /* 12-15 (Eric): under the vinyls, Rate album (+) then Preview album (▶) — as wide as the vinyl row, the cover's
     corners. Rate → the review popup; Preview plays the album's Deezer previews right here (the floating player),
     and a second press pauses / resumes. The ▶ turns ❚❚ while this album plays (sd:player below). */
  const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const prevOn = key => { const c = SD.player.current(); return !!(c && c.key === key && SD.player.playing); };
  function actBtns(a) {
    const on = prevOn(a.key);
    return `<button type="button" class="bv-act bv-act--rate" data-ratealbum="${esc(a.key)}">${PLUS}<span>Rate album</span></button>
            <button type="button" class="bv-act bv-act--prev${on ? ' on' : ''}" data-prevalbum="${esc(a.key)}">${on ? ICO.pause : ICO.play}<span>Preview album</span></button>`;
  }
  document.addEventListener('click', e => {
    const rb = e.target.closest('[data-ratealbum]');
    if (rb) { e.preventDefault(); e.stopPropagation(); const a = SD.album(rb.dataset.ratealbum); if (a) SD.openWrite(a); return; }
    const pb = e.target.closest('[data-prevalbum]');
    if (!pb) return;
    e.preventDefault(); e.stopPropagation();
    const key = pb.dataset.prevalbum, a = SD.album(key), c = SD.player.current();
    if (c && c.key === key) { SD.player.toggle(); return; }
    if (!a) return;
    SD.player.wake();
    pb.classList.add('is-loading');
    SD.tracks(a).then(list => {
      pb.classList.remove('is-loading');
      const q = SD.queueFor(a, list || []);
      if (!q.length) { SD.toast('No preview for this one'); return; }
      SD.player.playOne(q[0], q, 'home');
    }).catch(() => { pb.classList.remove('is-loading'); SD.toast('No preview for this one'); });
  });
  document.addEventListener('sd:player', () => {
    document.querySelectorAll('[data-prevalbum]').forEach(b => {
      const on = prevOn(b.dataset.prevalbum);
      if (b.classList.contains('on') === on) return;
      b.classList.toggle('on', on);
      b.querySelector('svg').outerHTML = on ? ICO.pause : ICO.play;
    });
  });

  // A card's clicks: the heart likes, "See translation" swaps the words, anywhere else reads it.
  document.addEventListener('click', e => {
    const tb = e.target.closest('[data-revtr]');
    if (tb) {
      e.preventDefault(); e.stopPropagation();
      const card = tb.closest('.rc, .bv'), o = card && card.querySelector('.rc-o'), en = card && card.querySelector('.rc-en');
      if (!o || !en) return;
      const show = en.hidden; en.hidden = !show; o.hidden = show;
      tb.textContent = show ? 'See original' : 'See translation';
      return;
    }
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
  // the album page's bars, with each bucket's count (SD.spread's shape × the album's ratings) for the hover
  function apHist(a) {
    const sp = SD.spread(a), sum = sp.reduce((t, v) => t + v, 0), n = a.reviewCount || 0;
    return `<div class="hist">${sp.map((v, i) => `<i style="--h:${(v * 100).toFixed(0)}%" data-v="${(i + 1) / 2}" data-n="${Math.round(v / sum * n)}" data-p="${Math.round(v / sum * 100)}"></i>`).join('')}</div>`;
  }
  function setAccent(el, a) {
    SD.colorOf(a).then(c => { el.style.setProperty('--acc', c.accent); el.style.setProperty('--base', c.base); a._accent = c.accent; });
  }

  /* THE RATE ALBUM CIRCLE (the app's rateGroupHtml + syncRevCta, 12-09): nothing yet → "Rate album" (letters
     hop every 5s, a + under); else your number over your discs (or "Not rated"), what you did, "✎ Written review".
     Gold outline once rated. RATE · REVIEW · LOG runs round the top with the app's shimmer. */
  let RC_N = 0;
  function rateCircle(m) {
    const rated = m.rating > 0, wrote = !!(m.text || '').trim();
    const did = [m.listened && 'Listened', m.later && 'Listen later', m.fav && 'Favourite'].filter(Boolean);
    const any = rated || wrote || did.length, id = 'rc' + (++RC_N);
    let n = 0;
    const hop = w => [...w].map(ch => `<span class="ap-hop" style="--i:${n++}">${ch}</span>`).join('');
    const inner = !any ? `<span class="ap-rate-w">${hop('Rate')}<br>${hop('album')}</span><svg class="ap-rate-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>`
      : (rated ? `<span class="ap-rate-n">${SD.num(m.rating)}</span>${SD.discs(m.rating, { cls: 'is-mine' })}` : `<span class="ap-rate-sm">Not rated</span>`)
        + (did.length ? `<span class="ap-rate-did">${did.join(' · ')}</span>` : '') + (wrote ? `<span class="ap-rate-did ap-rate-wrote">✎ Written review</span>` : '');
    return `<button type="button" class="ap-rate${rated ? ' is-rated' : any ? ' is-written' : ''}" data-ap="review" aria-label="Rate and review this album">
      <svg class="ap-rate-arc" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="${id}" d="M 24 100 A 76 76 0 0 1 176 100"/>
        <linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="20" x2="180" y1="0" y2="0"><stop offset=".3" stop-color="rgba(232,226,214,.5)"/><stop offset=".5" stop-color="#fff"/><stop offset=".7" stop-color="rgba(232,226,214,.5)"/>
        <animateTransform attributeName="gradientTransform" type="translate" values="-200 0; -200 0; 200 0; 200 0" keyTimes="0; .55; .85; 1" dur="6s" repeatCount="indefinite"/></linearGradient></defs>
        <text fill="url(#${id}g)"><textPath href="#${id}" startOffset="50%" text-anchor="middle">RATE · REVIEW · LOG</textPath></text></svg>
      <span class="ap-rate-in">${inner}</span></button>`;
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
          <div class="ap-artcol">
            <div class="ap-art"><img class="ap-cover" src="${esc(a.coverXl || a.image)}" alt="${esc(a.album)} cover"></div>
            <!-- 12-09 (Eric: "get rid of play preview — a spinning CD under the album image, aligned to its left, like
                 our app"): the app's album-page CD; a click opens Discover on this album, playing -->
            <a class="ap-cdbtn" href="#/play/${encodeURIComponent(a.key)}" title="Play on Discover" aria-label="Play ${esc(a.album)} on Discover">
              <span class="ap-cdw"><span class="cd"><img src="${esc(a.coverXl || a.image)}" alt=""><span class="cd-hole"></span></span><span class="ap-cdplay">${ICO.play}</span></span>
            </a>
          </div>
          <div class="ap-info">
            <h1 class="ap-title">${esc(a.album)}</h1>
            <div class="ap-date">${a.year || ''}</div>
            <a class="ap-artist" href="${SD.artistHref(a.artist)}">${SD.artistImg(a.artist) ? `<img src="${esc(SD.artistImg(a.artist))}" alt="">` : ''}<b>${esc(a.artist)}</b></a>
            <div class="ap-friends"></div>
            <div class="ap-scores">
              <!-- 12-09: the big number, then bigger vinyls and the bigger rating bars under it -->
              <!-- 12-09 round 3: number centred over the vinyls; the bars beside them, as tall as both (cap line → vinyls' bottom); hover = the breakdown -->
              <div class="ap-avg">
                <div class="ap-sc">
                  <div class="ap-big">${SD.num(a.rating)}</div>
                  <div class="ap-avg-discs">${SD.discs(a.rating)}</div>
                  <div class="ap-count">${SD.fmtN(a.reviewCount || 0)} ratings</div>
                </div>
                <div class="ap-hist">${apHist(a)}<div class="ap-tip" hidden></div></div>
              </div>
              <!-- the app's round RATE ALBUM button (rateGroupHtml / syncRevCta) → the review sheet; the other four, bigger -->
              <div class="ap-rg">
                ${rateCircle(m)}
                <div class="ap-acts svcs">
                  <button type="button" class="ib${m.fav ? ' on' : ''}" data-ap="fav" title="Like">${ICO.heart}<span>Like</span></button>
                  <button type="button" class="ib${m.listened ? ' on' : ''}" data-ap="listened" title="Listened">${ICO.ear}<span>Listened</span></button>
                  <button type="button" class="ib${m.later ? ' on' : ''}" data-ap="later" title="Listen later">${ICO.clock}<span>Later</span></button>
                  <button type="button" class="ib" data-ap="share" title="Share">${ICO.share}<span>Share</span></button>
                </div>
              </div>
            </div>
            ${SD.svcHtml(a)}
          </div>
        </section>
        <section class="ap-body">
          <div class="ap-revs" id="reviews">
            <div class="sec-h"><h2>Reviews <span>${SD.fmtN(a.reviewCount || 0)}</span></h2>
              <div class="seg">${[['popular', 'Popular'], ['new', 'New'], ['controversial', 'Controversial'], ['friends', 'Friends']].map(([id, l]) => `<button type="button" data-rsort="${id}" class="${id === sort ? 'on' : ''}">${l}</button>`).join('')}</div>
            </div>
            <div class="ap-revlist sw-revs"></div>
          </div>
          <div class="ap-songs">
            <div class="sec-h"><h2>Songs</h2><span class="ap-trk-meta"></span></div>
            <ol class="tl ap-tracks"><li class="tl-msg">Loading songs…</li></ol>
          </div>
        </section>
        <div class="ap-more"></div>
      </div>`;
    const root = view.querySelector('.ap');
    setAccent(root, a);
    // the bars run from the big number's baseline to its cap line (12-09: "the same height as the large number")
    const fitBars = () => {
      const big = root.querySelector('.ap-big'), h = root.querySelector('.ap-hist'); if (!big || !h) return;
      const fs = parseFloat(getComputedStyle(big).fontSize), box = big.getBoundingClientRect().height;
      const cx = fitBars.cx || (fitBars.cx = document.createElement('canvas').getContext('2d'));
      cx.font = `800 ${fs}px "DM Sans"`;
      const mtr = cx.measureText('4.9');
      const asc = mtr.fontBoundingBoxAscent, capT = mtr.actualBoundingBoxAscent, half = (box - (asc + mtr.fontBoundingBoxDescent)) / 2;
      h.style.setProperty('--cap-top', Math.max(0, half + asc - capT) + 'px');
      const cnt = root.querySelector('.ap-sc .ap-count');   // the bars stop at the vinyls' bottom: the count hangs below
      h.style.setProperty('--cap-bot', (cnt ? cnt.getBoundingClientRect().height + 8 : 0) + 'px');
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(fitBars);
    // 12-09 (Eric: "rate album and icons centred with the nav bar"): the Rate album circle, the four and the streaming
    // tiles shift sideways as one block so their centre sits under the top bar's centre logo
    const centreRg = () => {
      const rg = root.querySelector('.ap-rg'), sv = root.querySelector('.ap-info > .svcs'), logo = document.querySelector('.tb-brand');
      if (!rg || !logo || !rg.isConnected) return;
      const els = [rg, sv].filter(Boolean);
      els.forEach(e => { e.style.transform = ''; });
      if (getComputedStyle(root.querySelector('.ap-hero')).gridTemplateColumns.split(' ').length < 2) return;   // stacked layout: leave it
      const r = rg.getBoundingClientRect(), l = logo.getBoundingClientRect();
      const dx = Math.round(l.left + l.width / 2 - (r.left + r.width / 2));
      els.forEach(e => { e.style.transform = `translateX(${dx}px)`; });
    };
    centreRg(); addEventListener('resize', centreRg);
    const prevClean = view._cleanup; view._cleanup = () => { removeEventListener('resize', centreRg); if (prevClean) prevClean(); };
    const hist = root.querySelector('.ap-hist'), tip = hist.querySelector('.ap-tip');
    hist.addEventListener('mousemove', e => {
      const b = e.target.closest('.hist i');
      hist.querySelectorAll('.hist i').forEach(x => x.classList.toggle('on', x === b));
      if (!b) { tip.hidden = true; return; }
      tip.innerHTML = `<b>${(+b.dataset.v).toFixed(1)}</b>${SD.discs(+b.dataset.v)}<span>${SD.fmtN(+b.dataset.n)} ratings · ${b.dataset.p}%</span>`;
      tip.hidden = false;
      const hr = hist.getBoundingClientRect(), br = b.getBoundingClientRect();
      tip.style.left = (br.left + br.width / 2 - hr.left) + 'px';
    });
    hist.addEventListener('mouseleave', () => { tip.hidden = true; hist.querySelectorAll('.hist i.on').forEach(x => x.classList.remove('on')); });

    // 12-09: just the release YEAR, right under the title, above the artist
    const meta = () => { root.querySelector('.ap-date').textContent = a.year || (/^\d{4}/.exec(a.released || '') || [''])[0]; };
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
    const clean0 = view._cleanup; view._cleanup = () => { document.removeEventListener('sd:player', syncTl); if (clean0) clean0(); };

    // friends on it
    const fr = SD.friendsOn(a);
    root.querySelector('.ap-friends').innerHTML = fr.length ? `
      <div class="apf-h">Friends on this</div>
      <div class="apf">${fr.slice(0, 6).map(f => `<div class="apf-i"><img src="${SD.face(f.user)}" alt=""><span><b>${esc(f.user)}</b><i>${esc(f.did)}</i></span>${f.rating ? `<em>${SD.num(f.rating)}</em>` : ''}</div>`).join('')}${fr.length > 6 ? `<div class="apf-more">+${fr.length - 6}</div>` : ''}</div>` : '';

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
      root.querySelector('.ap-revlist').innerHTML = list.length ? list.map(r => SD.reviewCard(r, { compact: true, long: true })).join('')   /* 12-09: Discover's cards (big face / score / text, .sw-revs) */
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
      const b = t.closest('[data-ap]');
      if (!b) return;
      const k = b.dataset.ap;
      if (k === 'review') SD.openWrite(a);
      else if (k === 'share') SD.share(a);
      else {
        const on = !SD.mark(a.key)[k];
        SD.setMark(a, { [k]: on });
        b.classList.toggle('on', on);
        SD.toast(on ? { fav: 'Liked', listened: 'Marked as listened', later: 'Saved to Listen later' }[k] : 'Removed');
        const rc = root.querySelector('.ap-rate'); if (rc) rc.outerHTML = rateCircle(SD.mark(a.key));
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
    // an essay brings its own paragraphs ("\n\n"); otherwise split a long review into two or three so it reads like one
    const ps = [];
    const words = SD.revText(r);
    if (/\n\n/.test(words)) ps.push(...words.split(/\n{2,}/));
    else {
      const paras = words.split(/(?<=[.!?])\s+(?=[a-z0-9"'])/i);
      const per = Math.max(2, Math.ceil(paras.length / 3));
      for (let i = 0; i < paras.length; i += per) ps.push(paras.slice(i, i + per).join(' '));
    }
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
          <div class="rp-text">${ps.map(p => `<p>${SD.lyricHl(esc(p))}</p>`).join('') || '<p class="muted">Rated, no words.</p>'}</div>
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
    if (location.hash.indexOf('#comments') > 0) setTimeout(() => {   // the comment icon on a card lands here
      const c = root.querySelector('.rp-cmts'); if (!c) return;
      c.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const inp = c.querySelector('input'); if (inp) inp.focus({ preventScroll: true });
    }, 80);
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
    if (bare) view.querySelector('.rv-stack').insertAdjacentHTML('beforebegin', quickCard() + homeBar());   // 12-15: the quick review over the filters
    const stack = view.querySelector('.rv-stack');
    stack.innerHTML = list.length ? list.map(r => SD.bigReview(r)).join('')
      : `<div class="empty-big"><p>You haven't reviewed anything yet.</p><button type="button" class="btn btn-play" data-act="write">${ICO.pen}<span>Write your first review</span></button></div>`;
    if (bare && SD.homeDeck) SD.homeDeck(view.querySelector('.dk-host'));   // the options bar over the feed (deck.js)
    if (bare) {
      stack.insertAdjacentHTML('afterend', `<a class="rv-all" href="#/reviews/popular">See all reviews ${ICO.arrow}</a>`);
      view.querySelector('.rv').insertAdjacentHTML('afterend', SD.footer());
    }
    // the ones that run past six lines get the fade on their last line
    requestAnimationFrame(() => markMore(stack));
    feedRefs(stack, list);
    if (bare) revealFeed(stack, view);
  };
  /* 12-09 HOME LOADING, round 2 (Eric: "a good loading system — the top part, then the reviews one by one"; then
     "it's taking a while, a bit awkward"): NOTHING WAITS. The deck + filter row fade up at once, the cards follow
     ~70ms apart; covers and faces fade in by themselves as they load (no pop). Song / lyric references (feedRefs)
     are only written into cards you haven't seen yet, so nothing on screen ever shifts. Reduced motion: no staging. */
  function fadeImgs(root) {
    root.querySelectorAll('.bv-art img, .bv-by img').forEach(im => {
      if (im.complete && im.naturalWidth) return;
      im.classList.add('ld-img');
      const done = () => im.classList.add('ld-img-in');
      im.addEventListener('load', done, { once: true }); im.addEventListener('error', done, { once: true });
    });
  }
  function revealFeed(stack, view) {
    fadeImgs(stack);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const top = view ? [view.querySelector('.dk-host'), view.querySelector('.bvq'), view.querySelector('.hf')].filter(Boolean) : [];
    const cards = [...stack.querySelectorAll('.bv')];
    top.concat(cards).forEach(el => { el.classList.remove('ld-in'); el.classList.add('ld-wait'); });
    const gen = stack._ld = (stack._ld || 0) + 1, live = () => stack._ld === gen && stack.isConnected;
    requestAnimationFrame(() => {
      top.forEach(el => el.classList.add('ld-in'));
      cards.forEach((card, i) => setTimeout(() => { if (live()) card.classList.add('ld-in'); }, (top.length ? 140 : 0) + i * 70));
    });
  }

  // 12-09: song + lyric references need the album's tracklist / lyrics (core.js SD.revText); on Discover the
  // album page loads them, here each card asks for its own and redraws its words when they land
  function feedRefs(stack, list) {
    list.forEach(r => {
      if (!r || !r.album || r.mine || r.tr) return;
      const redo = () => {
        const el = stack.isConnected && stack.querySelector('.bv[data-rev="' + CSS.escape(r.id) + '"] .bv-text');
        if (!el) return;
        const box = el.getBoundingClientRect();
        if (box.top < innerHeight && box.bottom > 0 && el.closest('.ld-in, .bv:not(.ld-wait)')) return;   // on screen: leave it be (no shift)
        const html = SD.revText(r).split(/\n{2,}/).map(p => `<p>${SD.lyricHl(esc(p))}</p>`).join('');
        if (el.innerHTML !== html) { el.innerHTML = html; markMore(el.parentNode); }
      };
      if (!SD.refTracks(r.album)) SD.tracks(r.album).then(redo);
      if (!SD.cachedLyrics(r.album)) SD.lyricsFor(r.album).then(redo);
    });
  }

  /* ── HOME FILTERS (12-07: "above the reviews: Popular as a dropdown to New and
     Controversial, then Genre, and on the right Recent → last 10 days / 30
     days / year / all time"). Filter by genre and age, sort, one per album, top 12,
     laid out in the RHYTHM below. */
  const HOME = { sort: 'popular', genre: '', date: 'all' };
  const SORTS = [['popular', 'Popular'], ['new', 'New'], ['controversial', 'Controversial']];
  const DATES = [['10d', 'Last 10 days', 240], ['30d', 'Last 30 days', 720], ['1y', 'Last year', 8760], ['all', 'All time', Infinity]];
  const agoH = s => { const m = /^(\d+)(mo|m|h|d|w|y)$/.exec(String(s || '')); return m ? +m[1] * { m: 1 / 60, h: 1, d: 24, w: 168, mo: 720, y: 8760 }[m[2]] : 0; };
  // 12-09 (Eric: "medium, long, short, medium, medium, long, short …"): the feed runs in that rhythm —
  // each slot takes the best-ranked (by the sort) review of that length not used yet. long = an essay
  // (core.js ESSAY, its own paragraphs), short = under 260 characters, medium = the rest.
  // a long review (home feed .bv-text, Discover's .rc-text--long) cut off by its 60vh cap gets .is-more (the
  // fade). Re-checked whenever #view's content changes (Discover redraws its list on every swipe / sort) and on resize.
  const markMore = root => {
    (root || document).querySelectorAll('.bv-text, .rc-text--long').forEach(t => t.classList.toggle('is-more', t.scrollHeight > t.clientHeight + 2));
    (root || document).querySelectorAll('.bv-rec b, .bv-artist').forEach(t => t.classList.toggle('is-cut', t.scrollWidth > t.clientWidth + 1));   // 12-09: a long album title / artist fades out
  };
  SD.markMore = markMore;
  let mmT = 0; const mmLater = () => { clearTimeout(mmT); mmT = setTimeout(() => markMore(), 60); };
  addEventListener('resize', mmLater);
  { const v = document.getElementById('view'); if (v) new MutationObserver(mmLater).observe(v, { childList: true, subtree: true }); }
  const RHYTHM = ['m', 'l', 's', 'm'];
  const lenOf = r => /\n\n/.test(r.text) ? 'l' : r.text.length < 260 ? 's' : 'm';
  /* 12-09 HOME POOL (Eric: "the homepage reviews should be more sporadic popular albums out there — it's too my taste
     from 2016; do the sign-up bar's thing, but not just recent"): the feed's albums come from DEEZER, across genres
     AND eras — the global chart (30) + genre charts (pop, hip-hop, rock, electronic, R&B, alternative, Latin, Asian,
     classical, jazz) + the albums of Deezer's top playlists for the 70s, 80s, 90s, 2000s, 2010s and classic soul.
     ~250 albums, cached raw in sdweb:home-pool for 12h and adopted at load (so #/review/<id> links still resolve);
     the first visit shows the shelf for a moment, then repaints; the shelf only if Deezer can't be reached. */
  const HP_KEY = 'home-pool', HP_TTL = 12 * 3600 * 1000;
  const hpAlbum = e => { const a = SD.fromDz({ id: e.id, title: e.title, cover_xl: e.cover, release_date: e.year ? e.year + '-01-01' : '' }, { name: e.artist, id: e.artistId }); if (!a.genre) a.genre = e.genre; return a; };
  let homePool = (() => { const c = SD.load(HP_KEY, null); return c && c.list && c.list.length ? c.list.map(hpAlbum) : null; })();
  function fetchHomePool() {
    if (fetchHomePool.p) return fetchHomePool.p;
    const ent = (x, genre, year) => x && x.title && x.artist && (x.cover_xl || x.cover_big) ? { id: x.id, title: x.title, cover: x.cover_xl || x.cover_big, artist: x.artist.name, artistId: x.artist.id, year: parseInt(String(x.release_date || '').slice(0, 4), 10) || year || 0, genre } : null;
    const chart = (id, n, genre) => SD.dz('chart/' + id + '/albums?limit=' + n).then(r => ((r && r.data) || []).map(x => ent(x, genre)).filter(Boolean)).catch(() => []);
    const era = (q, n, genre, year) => SD.dz('search/playlist?q=' + encodeURIComponent(q) + '&limit=1')
      .then(r => { const pl = r && r.data && r.data[0]; return pl ? SD.dz('playlist/' + pl.id + '/tracks?limit=100') : null; })
      .then(r => { const seen = new Set(), out = [];
        ((r && r.data) || []).forEach(t => { const al = t.album; if (!al || seen.has(al.id)) return; seen.add(al.id); const e = ent(Object.assign({}, al, { artist: t.artist }), genre, year); if (e) out.push(e); });
        return out.slice(0, n); }).catch(() => []);
    const jobs = [chart(0, 30, ''), chart(132, 15, 'Pop'), chart(116, 15, 'Hip-Hop'), chart(152, 15, 'Rock'), chart(106, 15, 'Electronic'), chart(165, 10, 'R&B'),
      chart(85, 10, 'Alternative'), chart(197, 10, 'Latin'), chart(16, 10, 'Asian Music'), chart(98, 8, 'Classical'), chart(129, 8, 'Jazz'),
      era('70s hits', 18, '', 1975), era('80s hits', 18, '', 1985), era('90s hits', 18, '', 1995), era('2000s hits', 18, '', 2005), era('2010s hits', 18, '', 2015), era('classic soul', 12, 'Soul', 1970)];
    return (fetchHomePool.p = Promise.all(jobs).then(ls => {
      const seen = new Set(), list = [];
      [].concat(...ls).forEach(e => { const k = (e.artist + '::' + e.title).toLowerCase(); if (!seen.has(k)) { seen.add(k); list.push(e); } });
      if (list.length > 40) SD.save(HP_KEY, { at: Date.now(), list });
      return list;
    }));
  }
  function homeAlbums() {
    const c = SD.load(HP_KEY, null);
    if (!homePool || !c || Date.now() - c.at > HP_TTL) fetchHomePool().then(list => {
      if (list.length <= 40) return;
      const first = !homePool; homePool = list.map(hpAlbum);
      if (first && document.body.dataset.page === 'home') repaintHome();   // first visit: swap the shelf for Deezer's
    });
    return homePool || SD.archive;
  }
  // 12-15 (Eric): a Friends pill next to Popular — the feed becomes what friends wrote (FRIEND_ACTIVITY), in the chosen sort
  function friendFeed() {
    const out = [], seen = new Set();
    (window.FRIEND_ACTIVITY || []).forEach(f => {
      const a = SD.archive.find(x => SD.norm(x.album) === SD.norm(f.album) && SD.norm(x.artist) === SD.norm(f.artist));
      if (!a || seen.has(a.key + f.user)) return;
      const r = SD.reviewsFor(a).find(x => x.name === f.user); if (r) { seen.add(a.key + f.user); out.push(r); }
    });
    const by = { popular: (x, y) => y.likes - x.likes, new: (x, y) => agoH(x.ago) - agoH(y.ago),
      controversial: (x, y) => Math.abs((y.rating || 0) - (y.album.rating || 0)) - Math.abs((x.rating || 0) - (x.album.rating || 0)) }[HOME.sort];
    const lim = (DATES.find(d => d[0] === HOME.date) || DATES[3])[2];
    return out.filter(r => (!HOME.genre || SD.inGenre(r.album, HOME.genre)) && agoH(r.ago) <= lim).sort(by);
  }
  function homeList() {
    if (HOME.friends) return friendFeed();
    const lim = (DATES.find(d => d[0] === HOME.date) || DATES[3])[2];
    let pool = [];
    homeAlbums().forEach(a => { if (HOME.genre && !SD.inGenre(a, HOME.genre)) return; SD.reviewsFor(a).forEach(r => { if ((r.text || '').length >= 40 && agoH(r.ago) <= lim) pool.push(r); }); });
    const by = { popular: (x, y) => y.likes - x.likes, new: (x, y) => agoH(x.ago) - agoH(y.ago) || y.likes - x.likes,
      controversial: (x, y) => Math.abs((y.rating || 0) - (y.album.rating || 0)) - Math.abs((x.rating || 0) - (x.album.rating || 0)) || y.likes - x.likes }[HOME.sort];
    // 12-09 (Eric: "the homepage reviews should change every time"): each visit deals afresh — the sort still leads,
    // but every review's weight is jittered (popular ×0.3–1.7 of its likes), so a different 12 come up each time
    pool.forEach(r => { r._j = 0.3 + Math.random() * 1.4; });
    pool.sort(HOME.sort === 'popular' ? (x, y) => y.likes * y._j - x.likes * x._j : (x, y) => by(x, y) || x._j - y._j);
    if (HOME.sort !== 'popular') for (let i = pool.length - 1; i > 0; i--) { const j = Math.max(0, i - 1 - Math.floor(Math.random() * 6)); if (Math.random() < .5) [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const lanes = { s: [], m: [], l: [] }; pool.forEach(r => lanes[lenOf(r)].push(r));
    // one per album, and no essay paragraph twice on the page (the mock essays share a pool — core.js ESSAY)
    const seen = new Set(), used = new Set(), out = [];
    const key = r => String(r.text).split(/\n{2,}/).slice(1).map(p => p.replace(r.album.album, '{A}').replace(r.album.artist, '{R}').slice(0, 60));
    const take = kind => {
      const lane = lanes[kind];
      for (let i = 0; i < lane.length; i++) {
        const r = lane[i]; if (seen.has(r.album.key)) continue;
        const ps = key(r); if (ps.some(p => used.has(p))) continue;
        lane.splice(i, 1); ps.forEach(p => used.add(p)); seen.add(r.album.key); return r;
      }
      return null;
    };
    for (let n = 0; n < 60; n++) {
      const want = RHYTHM[n % RHYTHM.length];
      const r = take(want) || take('m') || take('l') || take('s');   // a lane ran dry → keep going with what's left
      if (!r) break; out.push(r);
    }
    return out;
  }
  /* ── QUICK REVIEW SEARCH (12-15: first a whole blank review card; then Eric: "get rid of everything but that search
     bar"). One search box between the home deck and the filter row: shelf + home pool instantly, Deezer after 260ms,
     ↑↓ Enter Esc; picking an album opens the review popup for it (SD.openWrite — locked when logged out). */
  const QR = { found: [], sel: 0, tok: 0, tm: 0 };
  const QR_SRCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  function quickCard() {
    return `<div class="bvq"><div class="bvq-bg" aria-hidden="true"></div><div class="bvq-find">${QR_SRCH}<input class="bvq-q" type="search" placeholder="Search for an album to review…" autocomplete="off">
        <div class="bvq-list" hidden></div></div></div>`;
  }
  function qrPaint(box, list) {
    QR.found = list; QR.sel = 0;
    const out = box.querySelector('.bvq-list');
    out.innerHTML = list.map((a, i) => `<button type="button" class="sr-row${i === 0 ? ' sel' : ''}" data-qpick="${i}"><img src="${esc(a.image)}" alt=""><span><b>${esc(a.album)}</b><i>${esc(a.artist)}${a.year ? ' · ' + a.year : ''}</i></span></button>`).join('') || '<div class="sr-empty">Nothing yet…</div>';
    out.hidden = false;
  }
  function qrSearch(box, s) {
    const n = SD.norm(s);
    if (!s) { box.querySelector('.bvq-list').hidden = true; return; }
    // 12-15 (Eric: "the search is showing my preference"): NOT the shelf (SD.archive = Eric's own albums) — instant hits come
    // only from the home pool (Deezer charts / eras), then Deezer's own search fills in
    const pool = homePool || [], seen0 = new Set();
    const loc = pool.filter(a => !seen0.has(a.key) && seen0.add(a.key) && SD.norm(a.album + ' ' + a.artist).indexOf(n) >= 0).slice(0, 6);
    qrPaint(box, loc);
    clearTimeout(QR.tm);
    const my = ++QR.tok;
    QR.tm = setTimeout(() => SD.dz('search/album?limit=8&q=' + encodeURIComponent(s)).then(r => {
      if (my !== QR.tok || !box.isConnected) return;
      const seen = new Set(loc.map(a => a.key));
      qrPaint(box, loc.concat(((r && r.data) || []).filter(x => x.artist).map(x => SD.fromDz(x)).filter(a => !seen.has(a.key))).slice(0, 8));
    }).catch(() => {}), 260);
  }
  function qrPick(box, a) {
    if (!a) return;
    const q = box.querySelector('.bvq-q'); q.value = ''; q.blur();
    box.querySelector('.bvq-list').hidden = true; QR.tok++;
    SD.openWrite(a);
  }
  document.addEventListener('input', e => { const q = e.target.closest('.bvq-q'); if (q) qrSearch(q.closest('.bvq'), q.value.trim()); });
  document.addEventListener('keydown', e => {
    const q = e.target.closest && e.target.closest('.bvq-q'); if (!q) return;
    const box = q.closest('.bvq'), out = box.querySelector('.bvq-list'), rows = [...out.querySelectorAll('[data-qpick]')];
    if (e.key === 'Escape') { out.hidden = true; return; }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length && !out.hidden) {
      e.preventDefault(); QR.sel = (QR.sel + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
      rows.forEach((r, i) => r.classList.toggle('sel', i === QR.sel)); rows[QR.sel].scrollIntoView({ block: 'nearest' }); return;
    }
    if (e.key === 'Enter' && !out.hidden) { e.preventDefault(); qrPick(box, QR.found[QR.sel]); }
  });
  document.addEventListener('click', e => {
    const box = e.target.closest('.bvq');
    document.querySelectorAll('.bvq-list').forEach(l => { if (!box) l.hidden = true; });
    const pk = box && e.target.closest('[data-qpick]');
    if (pk) qrPick(box, QR.found[+pk.dataset.qpick]);
  });
  document.addEventListener('focusin', e => { const q = e.target.closest && e.target.closest('.bvq-q'); if (q && q.value.trim()) qrSearch(q.closest('.bvq'), q.value.trim()); });

  const dd = (kind, label, opts, val) => `<div class="hf-dd" data-hf="${kind}"><button type="button" class="hf-btn${val && kind !== 'sort' ? ' is-set' : ''}" aria-haspopup="true" aria-expanded="false"><span>${esc(label)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="hf-menu" role="menu" hidden>${opts.map(o => `<button type="button" role="menuitemradio" aria-checked="${o[0] === val}" class="${o[0] === val ? 'on' : ''}" data-v="${esc(o[0])}">${esc(o[1])}</button>`).join('')}</div></div>`;
  function homeBar() {
    const gL = HOME.genre || 'Genre', dL = HOME.date === 'all' ? 'Recent' : (DATES.find(d => d[0] === HOME.date) || [0, 'Recent'])[1];
    // 12-15 (Eric): a Friends toggle next to the sort; all of them plain text now (no pill outlines)
    // 12-15 round 3 (Eric): no New / Controversial — Popular and Friends are two plain tabs (the white one is on)
    const tab = (id, l, on) => `<button type="button" class="hf-btn hf-tab${on ? ' is-on' : ''}" data-hftab="${id}" aria-pressed="${on}"><span>${l}</span></button>`;
    return `<div class="hf">${tab('popular', 'Popular', !HOME.friends)}${tab('friends', 'Friends', !!HOME.friends)}${dd('genre', gL, [['', 'All genres']].concat(Object.keys(SD.GENRES).map(g => [g, g])), HOME.genre)}
      <span class="hf-sp"></span>${dd('date', dL, DATES, HOME.date === 'all' ? '' : HOME.date)}</div>`;
  }
  function repaintHome() {
    const view = document.getElementById('view'), stack = view && view.querySelector('.rv-stack'); if (!stack) return;
    const list = homeList().slice(0, 12);
    view.querySelector('.hf').outerHTML = homeBar();
    stack.innerHTML = list.length ? list.map(r => SD.bigReview(r)).join('') : `<div class="hf-empty">${HOME.friends ? 'Your friends haven’t reviewed anything yet.' : 'No long reviews match that — try another genre or a wider date range.'}</div>`;
    requestAnimationFrame(() => markMore(stack));
    feedRefs(stack, list);
    revealFeed(stack, null);
  }
  document.addEventListener('click', e => {
    const tab = e.target.closest('.hf-tab');
    if (tab) { const f = tab.dataset.hftab === 'friends'; if (f !== !!HOME.friends) { HOME.friends = f; repaintHome(); } return; }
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
  SD.pages.profile = function (view, tab) {
    // 12-09: the avatar menu's lists — #/profile/favorites · listened · later
    const LISTS = { favorites: ['Favorites', m => m.fav], listened: ['Listened', m => m.listened || m.rating], later: ['Listen later', m => m.later] };
    if (LISTS[tab]) {
      const [title, keep] = LISTS[tab];
      const list = SD.allMarks().filter(keep).sort((x, y) => y.at - x.at).map(m => SD.album(m.key)).filter(Boolean);
      view.innerHTML = `<div class="tr"><a class="back" href="#/profile">${ICO.back}Profile</a><header class="pg-hd"><h1>${title}</h1><p>${list.length} album${list.length === 1 ? '' : 's'}</p></header>
        ${list.length ? `<div class="grid">${list.map(a => coverTile(a, { sub: a.year })).join('')}</div>` : `<div class="empty-big"><p>Nothing here yet.</p><a class="btn btn-play" href="#/discover">${ICO.note}<span>Start swiping</span></a></div>`}</div>`;
      return;
    }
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
