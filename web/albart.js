/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — the ALBUM and ARTIST pages (12-22: "desktop versions that
   look similar to our mobile counterpart"). From csharpdeveloper's home shell
   (--album / --artist). Both are built like the profile: the picture sits on the
   page's centre line under the logo, and what the phone stacks below it stands
   on either side.
     ALBUM   left  CD · title year · artist · credits · community review · friends · listen on
             mid   cover · Rate album circle · Listened / Listen later / Favorite / Share
             right the songs
             below reviews (phone rows, two columns) · More by · More like this
     ARTIST  left  name · reviews · label · members · the Wikipedia paragraph
             mid   the photo, fading into the page · Preview / Share / Favorite
             right popular songs (View more → #/artistsongs/<name>)
             below albums (grid / row, View all) · reviews
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;
  const PHONES = '<svg viewBox="0 0 24 24"><path d="M4 15v-2.5a8 8 0 0 1 16 0V15"/><path d="M4 15.2A2.2 2.2 0 0 1 6.2 13H7a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-.8A2.2 2.2 0 0 1 4 17.8zM20 15.2a2.2 2.2 0 0 0-2.2-2.2H17a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h.8a2.2 2.2 0 0 0 2.2-2.2z"/></svg>';   // the phone's Listened
  const ROWS = '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="5.5" height="10" rx="1.4"/><rect x="9.25" y="7" width="5.5" height="10" rx="1.4"/><rect x="16.5" y="7" width="5.5" height="10" rx="1.4"/></svg>';
  const GRID = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.6"/><rect x="13" y="3" width="8" height="8" rx="1.6"/><rect x="3" y="13" width="8" height="8" rx="1.6"/><rect x="13" y="13" width="8" height="8" rx="1.6"/></svg>';
  const SORTS = [['popular', 'Popular'], ['friends', 'Friends'], ['new', 'New'], ['controversial', 'Controversial']];
  const url = s => esc(String(s || '').replace(/'/g, '%27'));
  const onLeave = (view, fn) => { const was = view._cleanup; view._cleanup = () => { fn(); if (was) was(); }; };

  /* ── lookups, ported from the phone ────────────────────────────────────── */
  // MusicBrainz, one request a second, backing off when it says it's busy (app.js mb / creditsFor)
  const MB = new Map();
  let mbNext = 0;
  function mb(path, retry) {
    if (MB.has(path)) return Promise.resolve(MB.get(path));
    const now = Date.now(), at = Math.max(now, mbNext);
    mbNext = at + 1100;
    return new Promise(r => setTimeout(r, at - now)).then(() => fetch('https://musicbrainz.org/ws/2/' + path + '&fmt=json')).then(r => {
      if (r.status === 503 && (retry || 0) < 3) { mbNext = Date.now() + 1500 * Math.pow(2, retry || 0); return mb(path, (retry || 0) + 1); }
      return r.ok ? r.json() : null;
    }).then(d => { if (d) MB.set(path, d); return d; }).catch(() => null);
  }
  const CRED = SD.load('credits', {}) || {};   // looked up once per album; only a real answer is kept
  function creditsFor(a) {   // → [produced by, mixed by]
    const baked = (window.SD_CREDITS || {})[a.key];
    if (baked && (baked[0] || baked[1])) return Promise.resolve(baked);
    if (CRED[a.key]) return Promise.resolve(CRED[a.key]);
    return SD.dzAlbumId(a).then(id => id ? SD.dz('album/' + id) : null).then(d => mb(d && d.upc
      ? 'release/?query=barcode:' + encodeURIComponent(d.upc) + '&limit=1'
      : 'release/?query=' + encodeURIComponent('release:"' + a.album + '" AND artist:"' + a.artist + '"') + '&limit=1')).then(r => {
      if (!r) return null;
      const rel = r.releases && r.releases[0];
      if (!rel) return ['', ''];
      return mb('release/' + rel.id + '?inc=recordings+artist-rels+recording-level-rels').then(full => {
        if (!full) return null;
        const seen = { producer: [], mix: [] };
        (full.media || []).forEach(m => (m.tracks || []).forEach(t => ((t.recording || {}).relations || []).forEach(x => {
          const n = (x.artist || {}).name, l = seen[x.type];
          if (n && l && l.indexOf(n) < 0) l.push(n);
        })));
        return [seen.producer.slice(0, 3).join(', '), seen.mix.slice(0, 3).join(', ')];
      });
    }).then(v => { if (v) { CRED[a.key] = v; SD.save('credits', CRED); } return v; }).catch(() => null);
  }

  // The artist's opening paragraph on Wikipedia (player.js wikiFor): has to read as music or nothing shows
  const WIKI = SD.load('wiki', {}) || {};
  const WIKI_MUSIC = /\b(band|singer|rapper|musician|songwriter|duo|group|producer|dj|composer|record|album|vocalist|guitarist|pianist|artist|trio|ensemble|orchestra)\b/i;
  function wikiFor(name) {
    const n = String(name || '').trim(), k = n.toLowerCase();
    if (!k) return Promise.resolve(null);
    if (k in WIKI) return Promise.resolve(WIKI[k]);
    const j = u => fetch(u).then(r => { if (!r.ok) throw new Error('wiki ' + r.status); return r.json(); });
    const flat = t => String(t).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const API = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=extracts|description|pageprops|info&inprop=url&exintro=1&explaintext=1&ppprop=disambiguation';
    const good = p => p && !p.missing && p.extract && !(p.pageprops && 'disambiguation' in p.pageprops) && (WIKI_MUSIC.test(p.description || '') || WIKI_MUSIC.test(p.extract.slice(0, 220)));
    const direct = [n + ' (band)', n + ' (musician)', n + ' (rapper)', n + ' (singer)', n];
    return j(API + '&titles=' + encodeURIComponent(direct.join('|'))).then(res => {
      const q = (res && res.query) || {}, pages = q.pages || [];
      const order = direct.flatMap(t => [t, ...(q.redirects || []).filter(r => flat(r.from) === flat(t)).map(r => r.to)]);
      for (const t of order) { const p = pages.find(x => flat(x.title) === flat(t)); if (good(p)) return p; }
      return pages.find(good) || j(API + '&generator=search&gsrlimit=4&gsrsearch=' + encodeURIComponent(n + ' musician')).then(r2 =>
        ((r2 && r2.query && r2.query.pages) || []).filter(p => flat(p.title).startsWith(flat(n))).find(good) || null);
    }).then(p => {
      WIKI[k] = p ? { x: p.extract.split('\n')[0], u: p.fullurl || 'https://en.wikipedia.org/wiki/' + encodeURIComponent(p.title) } : null;
      SD.save('wiki', WIKI);
      return WIKI[k];
    }).catch(() => null);
  }

  // The artist on Deezer: id, then photo / top songs / studio albums
  const AID = new Map();
  function artistId(name) {
    const k = SD.norm(name) || name;
    if (!AID.has(k)) AID.set(k, SD.dz('search/artist?limit=5&q=' + encodeURIComponent(name)).then(r => {
      const l = (r && r.data) || [];
      const hit = l.filter(x => String(x.name).toLowerCase() === String(name).toLowerCase()).sort((x, y) => (y.nb_fan || 0) - (x.nb_fan || 0))[0] || l.find(x => SD.norm(x.name) === SD.norm(name)) || null;
      if (!hit) AID.delete(k);
      return hit ? hit.id : null;
    }).catch(() => { AID.delete(k); return null; }));
    return AID.get(k);
  }
  function discography(name) {   // the shelf's records + Deezer's albums, newest first
    const shelf = SD.byArtist(name).filter(a => a.image);
    return artistId(name).then(id => id ? SD.dz('artist/' + id + '/albums?limit=60').then(r => {
      const t = a => SD.norm(a.album || a.title), seen = new Set(shelf.map(t));
      return ((r && r.data) || []).filter(x => x.record_type === 'album' && !seen.has(t(x)) && seen.add(t(x)))
        .map(x => { const a = SD.fromDz(x, { name, id }); a.fans = a.fans || x.fans || 0; return a; });
    }) : []).catch(() => []).then(more => shelf.concat(more).sort((x, y) => (y.year || 0) - (x.year || 0)));
  }
  function dzTrack(x, n, artist) {   // a Deezer song → a playable row
    const ar = artist || x.artist, rec = SD.fromDz(x.album, ar);
    return { n, pos: n + 1, rank: x.rank || 0, id: x.id, title: x.title_short || x.title, dur: x.duration, preview: x.preview || '', artist: ar.name, key: rec.key, album: rec.album, image: x.album.cover_xl || rec.image, thumb: x.album.cover_medium || rec.image, rec };
  }
  function topSongs(name) {   // [{ …track, rec: its album }]
    return artistId(name).then(id => id ? SD.dz('artist/' + id + '/top?limit=50').then(r => ((r && r.data) || []).filter(x => x.title && x.album).map((x, n) => dzTrack(x, n, { name, id }))) : []).catch(() => []);
  }

  /* ── the phone's review row: face + name, words with the score (or the record) on the right, likes + comments ── */
  function reviewRow(r, withRec) {
    const a = r.album, liked = !!SD.revLiked[r.id], href = '#/review/' + encodeURIComponent(r.id);
    const text = r.tr ? `<p class="xr-text"><span class="rc-o" lang="${esc(r.lang)}">${esc(r.text)}</span><span class="rc-en" hidden>${esc(r.tr)}</span></p><button type="button" class="rc-tr" data-revtr>See translation</button>`
      : r.text ? `<div class="xr-text">${SD.revText(r).split(/\n{2,}/).map(p => `<p>${SD.lyricHl(esc(p))}</p>`).join('')}</div>` : '<p class="xr-text xr-text--none">Rated, no words.</p>';
    return `
      <article class="xr${r.mine ? ' xr--mine' : ''}${withRec ? ' xr--rec' : ''}" data-rev="${esc(r.id)}">
        <img class="xr-face" src="${r.mine ? 'images/rp-07.jpg' : SD.face(r.name)}" alt="" loading="lazy">
        <div class="xr-who"><b>${esc(r.mine ? 'You' : r.name)}${r.friend ? '<span class="rc-chip">friend</span>' : ''}</b><span>${esc(r.ago === 'now' ? 'just now' : r.ago)}</span></div>
        ${withRec ? `<a class="xr-ttl" href="${SD.albumHref(a)}"><span>${esc(a.album)}${a.year ? ` <i>${a.year}</i>` : ''}</span><b>${esc(a.artist)}</b></a>` : ''}
        <div class="xr-main">${text}
          <footer class="xr-ft">
            <button type="button" class="rc-like${liked ? ' on' : ''}" data-revlike="${esc(r.id)}" aria-label="Like this review">${ICO.heart}<span>${SD.fmtN(r.likes + (liked ? 1 : 0))}</span></button>
            <a class="rc-cm" href="${href}#comments" aria-label="Comments">${ICO.chat}<span>${SD.commentsFor(r).length}</span></a>
            <a class="xr-more" href="${href}">Read more</a>
          </footer></div>
        <div class="xr-side">${withRec ? `<a class="xr-art" href="${SD.albumHref(a)}" tabindex="-1" aria-hidden="true"><img src="${esc(a.image)}" alt="" loading="lazy"></a>` : r.rating ? `<b class="xr-n">${SD.num(r.rating)}</b>` : ''}${r.rating ? SD.discs(r.rating) : ''}</div>
      </article>`;
  }
  const byMood = {
    popular: (x, y) => y.likes - x.likes,
    new: (x, y) => SD.hash(x.id, 'n') % 97 - SD.hash(y.id, 'n') % 97,
    controversial: (x, y) => Math.abs(y.rating - y.album.rating) - Math.abs(x.rating - x.album.rating),
  };
  /* The reviews block: the phone's four tabs, then rows dealt left / right so each column packs tight.
     get() → every review it can show; PER at first, the rest under "Show all reviews". */
  const PER = 8;
  // the first screenful is a mix: at most 3 one-liners and 3 essays lead, in the tab's own order; the rest follow
  function mixed(list, n) {
    const lead = [], later = [], left = { s: 3, l: 3, m: n };
    list.forEach(r => {
      const len = (SD.revText(r) || '').length, k = len < 140 ? 's' : len > 900 ? 'l' : 'm';
      if (lead.length < n && left[k] > 0) { left[k]--; lead.push(r); } else later.push(r);
    });
    return lead.concat(later);
  }
  function bindReviews(box, get, withRec) {
    let sort = 'popular', all = false;
    box.innerHTML = `<div class="xt" role="tablist">${SORTS.map(([k, l]) => `<button type="button" role="tab" data-xs="${k}">${l}</button>`).join('')}</div><div class="xr-cols"></div><button type="button" class="xa" data-xall>Show all reviews</button>`;
    const paint = () => {
      box.querySelectorAll('[data-xs]').forEach(b => { const on = b.dataset.xs === sort; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      const revs = get(), mine = revs.filter(r => r.mine), rest = revs.filter(r => !r.mine && (sort !== 'friends' || r.friend)).sort(byMood[sort] || byMood.popular);
      const list = mine.concat(mixed(rest, PER - mine.length)), show = all ? list : list.slice(0, PER);
      // each review goes to the column that's shorter so far (guessed from its words), so long and short ones pack evenly
      const deal = [[], []], tall = [0, 0], cap = innerHeight * .6;
      show.forEach(r => {
        const k = tall[1] < tall[0] ? 1 : 0, t = SD.revText(r) || '';
        deal[k].push(r);
        tall[k] += 165 + Math.max(withRec ? 110 : 0, Math.min(cap, t.split(/\n{2,}/).reduce((h, p) => h + Math.ceil(p.length / 78) * 26 + 11, 0)));
      });
      const col = k => `<div>${deal[k].map(r => reviewRow(r, withRec)).join('')}</div>`;
      const cols = box.querySelector('.xr-cols');
      cols.innerHTML = show.length ? col(0) + col(1) : `<p class="empty">${sort === 'friends' ? 'No friends have reviewed this yet.' : 'No reviews yet.'}</p>`;
      cols.classList.toggle('is-one', show.length < 2);
      SD.markMore(cols);   // past the cap → fades, "Read more" shows
      box.querySelector('[data-xall]').hidden = all || list.length <= PER;
    };
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-xs]');
      if (b) { sort = b.dataset.xs; paint(); }
      else if (e.target.closest('[data-xall]')) { all = true; paint(); }
    });
    paint();
    return paint;
  }

  const songHead = art => `<div class="xs-h${art ? ' xs-h--art' : ''}" aria-hidden="true"><span>Song</span><span>Comments</span><span>Rating</span></div>`;
  const act = (k, ico, label, on) => `<button type="button" class="xb${on ? ' on' : ''}" data-x="${k}" aria-pressed="${!!on}">${ico}<span>${label}</span></button>`;

  /* ── ALBUM ─────────────────────────────────────────────────────────────── */
  /* The Rate album circle (rateGroupHtml + syncRevCta): untouched → "Rate album" hopping over a +; else your number
     over your discs (or "Not rated"), what you did, and "✎ Written review". Gold ring once rated. */
  function rateCircle(m) {
    const rated = m.rating > 0, wrote = !!(m.text || '').trim();
    const did = [m.listened && 'Listened', m.later && 'Listen later', m.fav && 'Favorite'].filter(Boolean);
    let n = 0;
    const hop = w => [...w].map(ch => `<span class="al-hop" style="--i:${n++}">${ch}</span>`).join('');
    return `<button type="button" class="al-rate${rated ? ' is-rated' : ''}" data-x="review" aria-label="Rate and review this album">${
      !rated && !wrote && !did.length ? `<span class="al-rate-w">${hop('Rate')}<br>${hop('album')}</span><svg class="al-rate-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>`
        : (rated ? `<span class="al-rate-n">${SD.num(m.rating)}</span>${SD.discs(m.rating, { cls: 'is-mine' })}` : '<span class="al-rate-sm">Not rated</span>')
          + (did.length ? `<span class="al-rate-did">${did.join(' · ')}</span>` : '') + (wrote ? '<span class="al-rate-did">✎ Written review</span>' : '')}</button>`;
  }
  function histHtml(a) {   // bars with each score's share, for the hover
    const sp = SD.spread(a), sum = sp.reduce((t, v) => t + v, 0), n = a.reviewCount || 0;
    return sp.map((v, i) => `<i style="--h:${(v * 100).toFixed(0)}%" data-v="${(i + 1) / 2}" data-n="${Math.round(v / sum * n)}" data-p="${Math.round(v / sum * 100)}"></i>`).join('');
  }
  const SONGS = 12;   // as many as stand beside the cover, the circle and the buttons

  SD.pages.album = function (view, key) {
    const a = SD.album(key);
    if (!a) {   // a shared link or a refresh on a Deezer album: find it again from its key ("artist::album")
      const gone = () => { view.innerHTML = SD.notFound('That album is not on the shelf any more.'); };
      const [ar, al] = String(key || '').split('~')[0].split('::');
      if (!ar || !al) { gone(); return; }
      let left = false;
      view.innerHTML = '<div class="xp"><p class="empty xp-wait">Finding that album…</p></div>';
      onLeave(view, () => { left = true; });
      SD.dz('search/album?limit=25&q=' + encodeURIComponent(ar + ' ' + al)).then(r => {
        if (left) return;
        const hit = ((r && r.data) || []).find(x => x.artist && SD.norm(x.artist.name) === ar && SD.norm(x.title) === al);
        if (!hit) { gone(); return; }
        const rec = SD.fromDz(hit);
        if (rec.key !== key && !SD.album(key)) { location.replace(SD.albumHref(rec)); return; }
        SD.pages.album(view, key);
      });
      return;
    }
    const m = SD.mark(a.key), cover = a.coverXl || a.image;
    view.innerHTML = `
      <div class="xp al">
        <section class="xp-top">
          <div class="xp-l">
            <div class="al-id">
              <button type="button" class="al-cd" aria-label="Preview ${esc(a.album)}"><span class="al-cd-art" style="background-image:url('${url(a.image)}')"></span><span class="al-cd-hole"></span><span class="al-cd-pp">${ICO.play}${ICO.pause}</span></button>
              <div class="al-idt">
                <h1 class="xp-name">${esc(a.album)} <i class="al-year">${a.year || ''}</i></h1>
                <a class="al-artist" href="${SD.artistHref(a.artist)}">${esc(a.artist)}</a>
                <dl class="xp-facts al-cred"></dl>
              </div>
            </div>
            <div class="al-com">
              <h2 class="xp-k">Community review</h2>
              <div class="al-score"><b>${SD.num(a.rating)}</b>${SD.discs(a.rating)}<span>${SD.fmtN(a.reviewCount || 0)} reviews</span></div>
              <div class="al-hist">${histHtml(a)}<div class="ap-tip" hidden></div></div>
              <div class="al-ax"><span>½</span><span>5</span></div>
            </div>
            <div class="al-fr"></div>
            <div class="al-on"><h2 class="xp-k">Listen on</h2>${SD.svcHtml(a)}</div>
          </div>
          <div class="xp-c">
            <img class="al-cover" src="${esc(cover)}" alt="${esc(a.album)} cover">
            ${rateCircle(m)}
            <div class="xb-row">${act('listened', PHONES, 'Listened', m.listened)}${act('later', ICO.clock, 'Listen later', m.later)}${act('fav', ICO.heart, 'Favorite', m.fav)}${act('share', ICO.share, 'Share')}</div>
          </div>
          <div class="xp-r">${songHead()}<ol class="tl xs"><li class="tl-msg">Loading songs…</li></ol><button type="button" class="xa" data-xsongs hidden></button></div>
        </section>
        <section class="xp-revs" id="reviews"></section>
        <div class="xp-rails"><div data-by></div><div data-like></div></div>
      </div>`;
    const root = view.querySelector('.xp'), $ = s => root.querySelector(s);

    // credits, year
    const baked = (window.SD_CREDITS || {})[a.key];
    const cred = (c, label) => {
      $('.al-cred').innerHTML = [['Produced by', c && c[0]], ['Mixed by', c && c[1]], ['Label', label]].filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
    };
    let who = baked, label = a.label || (baked && baked[2]) || '';
    cred(who, label);
    SD.hydrate(a).then(() => {
      if (!root.isConnected) return;
      label = (baked && baked[2]) || a.label || label;
      $('.al-year').textContent = a.year || '';
      cred(who, label);
    });
    creditsFor(a).then(c => { if (c && root.isConnected) { who = c; cred(who, label); } });

    // the bars' hover
    const hist = $('.al-hist'), tip = $('.ap-tip');
    hist.addEventListener('mousemove', e => {
      const b = e.target.closest('i');
      hist.querySelectorAll('i.on').forEach(x => { if (x !== b) x.classList.remove('on'); });
      tip.hidden = !b;
      if (!b) return;
      b.classList.add('on');
      tip.innerHTML = `<b>${SD.num(+b.dataset.v)}</b>${SD.discs(+b.dataset.v)}<span>${SD.fmtN(+b.dataset.n)} ratings · ${b.dataset.p}%</span>`;
      tip.style.left = (b.offsetLeft + b.offsetWidth / 2) + 'px';
    });
    hist.addEventListener('mouseleave', () => { tip.hidden = true; hist.querySelectorAll('i.on').forEach(x => x.classList.remove('on')); });

    // friends on it
    const fr = SD.friendsOn(a);
    if (fr.length) $('.al-fr').innerHTML = `<h2 class="xp-k">Friends on this</h2><div class="al-frs">${fr.slice(0, 5).map(f => `<span title="${esc(f.user)} · ${esc(f.did)}"><img src="${SD.face(f.user)}" alt=""><b>${esc(f.user)}</b><i>${f.rating ? SD.num(f.rating) : esc(f.did)}</i></span>`).join('')}</div>`;

    // songs: the phone's columns (heart · comments · rating); the number turns into ▶ on hover, a click previews
    const ol = $('.xs'), moreB = $('[data-xsongs]');
    let list = null, open = false;
    const paintSongs = () => {
      ol.innerHTML = SD.trackRows(a, list && (open ? list : list.slice(0, SONGS)), { scores: true });
      moreB.hidden = !list || list.length <= SONGS;
      if (list) moreB.textContent = open ? 'Show fewer songs' : `View all ${list.length} songs`;
    };
    SD.tracks(a).then(l => { if (root.isConnected) { list = l; paintSongs(); } });
    SD.bindTracks(ol, () => a, () => SD.cachedTracks(a), 'album');

    const sync = () => {
      const t = SD.player.current(), here = !!(t && t.key === a.key);
      ol.querySelectorAll('.tl-row').forEach(li => { const on = here && +li.dataset.n === t.n; li.classList.toggle('on', on); li.classList.toggle('playing', on && SD.player.playing); });
      $('.al-cd').classList.toggle('is-playing', here && SD.player.playing);
    };
    sync();
    document.addEventListener('sd:player', sync);

    const paintRevs = bindReviews($('.xp-revs'), () => SD.allReviews(a));
    const onMark = e => {   // the review popup posted, or a button here
      if (e.detail.key !== a.key) return;
      const k = SD.mark(a.key);
      $('.al-rate').outerHTML = rateCircle(k);
      ['listened', 'later', 'fav'].forEach(x => { const b = $(`[data-x="${x}"]`); b.classList.toggle('on', !!k[x]); b.setAttribute('aria-pressed', !!k[x]); });
      paintRevs();
    };
    document.addEventListener('sd:mark', onMark);
    onLeave(view, () => { document.removeEventListener('sd:player', sync); document.removeEventListener('sd:mark', onMark); });

    // more by · more like this
    const g = s => SD.norm(String(s || '').split('/')[0]), taken = new Set([a.artist]);
    const rnd = SD.rand('albmore::' + a.key), one = x => !taken.has(x.artist) && taken.add(x.artist);
    let like = a.genre ? SD.archive.filter(x => g(x.genre) === g(a.genre)).map(x => [rnd(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]).filter(one).slice(0, 14) : [];
    if (like.length < 8) like = like.concat(SD.archive.slice().sort((x, y) => y.rating - x.rating).filter(one).slice(0, 14 - like.length));
    const tile = x => SD.coverTile(Object.assign({}, x, { artist: x.year ? x.year + ' · ' + x.artist : x.artist, key: x.key }), { score: false });
    const fit = () => root.querySelectorAll('.rail').forEach(r => { const row = r.querySelector('.rail-row'); r.querySelector('.rail-nav').hidden = row.scrollWidth <= row.clientWidth + 4; });   // no arrows when it all fits
    $('[data-like]').innerHTML = SD.rail('More like this', '', like.map(tile).join(''));
    fit();
    discography(a.artist).then(l => {
      l = l.filter(x => x.key !== a.key && SD.norm(x.album) !== SD.norm(a.album)).slice(0, 18);
      if (l.length && root.isConnected) { $('[data-by]').innerHTML = SD.rail('More by ' + esc(a.artist), '', l.map(tile).join('')); fit(); }
    });

    root.addEventListener('click', e => {
      if (e.target.closest('[data-xsongs]')) { open = !open; paintSongs(); return; }
      if (e.target.closest('.al-cd')) {
        const c = SD.player.current();
        if (c && c.key === a.key) { SD.player.toggle(); return; }
        SD.player.wake();
        SD.tracks(a).then(l => { const q = SD.queueFor(a, l || []); if (q.length) SD.player.playOne(q[0], q, 'album'); else SD.toast('No preview for this one'); });
        return;
      }
      const b = e.target.closest('[data-x]'), k = b && b.dataset.x;
      if (!k) return;
      if (k === 'review') SD.openWrite(a);
      else if (k === 'share') SD.share(a);
      else {
        const on = !SD.mark(a.key)[k];
        SD.setMark(a, { [k]: on });
        SD.toast(on ? { fav: 'Added to favorites', listened: 'Marked as listened', later: 'Saved to Listen later' }[k] : 'Removed');
      }
    });
    if (location.hash.indexOf('#reviews') > 0) setTimeout(() => { if (root.isConnected) $('#reviews').scrollIntoView({ behavior: 'smooth' }); }, 60);
  };

  /* ── ARTIST ────────────────────────────────────────────────────────────── */
  // hand-written on the phone (app.js ARTIST_INFO)
  const INFO = {
    'Crystal Castles': { label: 'Fiction / Last Gang', members: 'Ethan Kath, Edith Frances', desc: 'Toronto electronic duo formed in 2006. Lo-fi, abrasive synth-punk built on chiptune noise and buried, screamed vocals.' },
    'Phoebe Bridgers': { label: 'Dead Oceans', desc: 'Los Angeles singer-songwriter. Hushed, dark-humoured indie folk; also one third of boygenius and half of Better Oblivion Community Center.' },
    '100 gecs': { label: 'Dog Show / Atlantic', members: 'Laura Les, Dylan Brady', desc: 'Hyperpop duo from St. Louis. A maximalist collage of pop-punk, ska, dubstep and nightcore, pitched somewhere between a joke and a manifesto.' },
    'Carpenter Brut': { label: 'No Quarter Prod.', members: 'Franck Hueso', desc: 'French darksynth project from Poitiers. Horror-movie synths over metal drums, wrapped in an ’80s VHS aesthetic.' },
  };
  // Popular songs: the album page's rows with each song's own cover; likes and comments are the album page's too
  const artSongRow = (t, sub) => {
    const fav = !!SD.songFavs[t.key + '::' + t.id];
    return `<li class="tl-row${t.preview ? '' : ' none'}" data-n="${t.n}">
      <span class="xs-art" style="background-image:url('${url(t.thumb)}')"><span class="tl-pp">${ICO.play}${ICO.pause}</span></span>
      <span class="tl-t">${esc(t.title)}<small>${esc(sub || t.album)}</small></span>
      <button type="button" class="tl-like${fav ? ' on' : ''}" data-like="${t.n}" aria-label="Like ${esc(t.title)}">${ICO.heart}</button>
      <button type="button" class="tl-cmt" data-cmt="${t.n}" aria-expanded="false" aria-label="Comments on ${esc(t.title)}">${ICO.chat}<span>${SD.songCmtCount(t.rec, t) || ''}</span></button>
      <span class="tl-s">${SD.num(SD.songScore(t.rec, t))}</span></li>`;
  };
  function bindArtSongs(view, ol, get) {
    ol.addEventListener('click', e => {
      const row = e.target.closest('.tl-row'), t = row && (get() || [])[+row.dataset.n];
      if (!t) return;
      const lk = e.target.closest('.tl-like'), cb = e.target.closest('.tl-cmt');
      if (lk) { lk.classList.toggle('on', SD.toggleSongFav(t.rec, t)); return; }
      if (cb) { SD.toggleThread(ol, cb, t.rec, t); return; }
      if (!t.preview) return;
      if (SD.player.isCurrent(t)) SD.player.toggle(); else SD.player.playOne(t, get(), 'artist');
    });
    const sync = () => {
      const l = get();
      ol.querySelectorAll('.tl-row').forEach(li => { const on = !!(l && SD.player.isCurrent(l[+li.dataset.n])); li.classList.toggle('on', on); li.classList.toggle('playing', on && SD.player.playing); });
    };
    document.addEventListener('sd:player', sync);
    onLeave(view, () => document.removeEventListener('sd:player', sync));
    return sync;
  }
  SD.artSongs = { track: dzTrack, row: artSongRow, bind: bindArtSongs };   // Trending's Top songs uses them
  const AFAV = SD.artistFavs = SD.load('artistfavs', {}) || {};
  const TOP = 7;
  let ALB_VIEW = 'grid';   // like the phone: the choice holds from artist to artist

  SD.pages.artist = function (view, name) {
    const shelf = SD.byArtist(name), any = shelf[0] || {}, info = INFO[name] || {};
    const img = SD.artistImg(name) || any.image || '';
    view.innerHTML = `
      <div class="xp at">
        <div class="at-bg"></div>
        <section class="xp-top">
          <div class="xp-l">
            <h1 class="xp-name">${esc(name)}</h1>
            <div class="at-count"></div>
            <dl class="xp-facts at-facts"></dl>
            <div class="at-bio" hidden></div>
          </div>
          <div class="xp-c">
            <div class="at-pic" role="img" aria-label="${esc(name)}" style="background-image:url('${url(img)}')"></div>
            <div class="xb-row">${act('preview', ICO.note, 'Preview')}${act('share', ICO.share, 'Share')}${act('fav', ICO.heart, 'Favorite', AFAV[name])}</div>
          </div>
          <div class="xp-r"><h2 class="xp-h">Popular songs</h2><ol class="tl xs xs--art"><li class="tl-msg">Loading songs…</li></ol><a class="xm" href="#/artistsongs/${encodeURIComponent(name)}" hidden>View more</a></div>
        </section>
        <section class="at-albs">
          <div class="at-ah"><h2 class="xp-h">Albums <span></span></h2><div class="at-seg"><button type="button" data-av="row" aria-label="Row">${ROWS}</button><button type="button" data-av="grid" aria-label="Grid">${GRID}</button></div></div>
          <div class="at-grid"></div><button type="button" class="xm" data-aall hidden></button>
        </section>
        <section class="xp-revs"></section>
      </div>`;
    const root = view.querySelector('.xp'), $ = s => root.querySelector(s);
    const live = fn => v => { if (root.isConnected) fn(v); };

    // the photo: ours, else Deezer's
    if (!SD.artistImg(name)) artistId(name).then(id => id && SD.dz('artist/' + id)).then(live(d => {
      const u = d && (d.picture_xl || d.picture_big);
      if (u && u.indexOf('/artist//') < 0) $('.at-pic').style.backgroundImage = `url('${u}')`;
    }));

    // behind it: one of their covers (the shelf's first, else their most-followed on Deezer), faded in once it's loaded
    const backdrop = a => {
      const u = a && (a.coverXl || a.image), im = new Image();
      if (!u) return;
      im.onload = live(() => { const b = $('.at-bg'); b.style.backgroundImage = `url('${String(u).replace(/'/g, '%27')}')`; b.classList.add('is-in'); });
      im.src = u;
    };
    backdrop(shelf[0]);
    const onDown = () => root.classList.toggle('is-down', scrollY > 24);
    onDown();
    addEventListener('scroll', onDown, { passive: true });
    onLeave(view, () => removeEventListener('scroll', onDown));

    // label · members · the paragraph
    let label = info.label || any.label || ((window.SD_CREDITS || {})[any.key] || [])[2] || '';
    const facts = () => { $('.at-facts').innerHTML = [['Label', label], ['Members', info.members]].filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join(''); };
    facts();
    const bio = (x, u) => {
      const b = $('.at-bio');
      b.hidden = !x;
      b.innerHTML = `${u ? `<a class="xp-k" href="${esc(u)}" target="_blank" rel="noopener">From Wikipedia</a>` : ''}<p>${esc(x)}</p><button type="button" class="xa" data-bio>Read more</button>`;
      const p = b.querySelector('p');
      b.querySelector('[data-bio]').hidden = p.scrollHeight <= p.clientHeight + 4;
    };
    if (info.desc) bio(info.desc);
    else wikiFor(name).then(live(w => { if (w) bio(w.x, w.u); else if (any.artistBio || any.artistDesc) bio(any.artistBio || any.artistDesc); }));

    // popular songs
    let top = null;
    const ol = $('.xs'), sync = bindArtSongs(view, ol, () => top);
    const songsP = topSongs(name).then(live(l => {
      top = l;
      ol.innerHTML = l.length ? l.slice(0, TOP).map(t => artSongRow(t)).join('') : '<li class="tl-msg">No songs on Deezer</li>';
      $('.xp-r .xm').hidden = l.length <= TOP;
      sync(); syncPrev();
    }));
    const syncPrev = () => {
      const t = SD.player.current(), on = !!(t && top && top.indexOf(t) >= 0 && SD.player.playing), b = $('[data-x="preview"]');
      if (b.classList.contains('on') === on) return;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      b.querySelector('svg').outerHTML = on ? ICO.pause : ICO.note; b.querySelector('span').textContent = on ? 'Pause' : 'Preview';
    };
    document.addEventListener('sd:player', syncPrev);
    onLeave(view, () => document.removeEventListener('sd:player', syncPrev));

    // albums: two rows, the third fading out under View all (the phone's clamp); or one long row
    let albs = shelf.slice(), all = false;
    const paintAlbs = () => {
      const row = ALB_VIEW === 'row', n = albs.length, g = $('.at-grid'), b = $('[data-aall]');
      root.querySelectorAll('[data-av]').forEach(x => { const on = x.dataset.av === ALB_VIEW; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      $('.at-ah h2 span').textContent = n || '';
      g.innerHTML = albs.map(a => SD.coverTile(Object.assign({}, a, { artist: String(a.year || a.artist) }), {})).join('');
      g.style.setProperty('--n', n || 1);   // fewer than a row → centred
      const cols = +getComputedStyle(g).getPropertyValue('--cols') || 6;
      const clamp = !row && !all && n > cols * 2;
      g.className = 'at-grid' + (row ? ' is-row' : '') + (clamp ? ' is-clamp' : '');
      b.hidden = !clamp; b.textContent = `View all ${n} albums`;
      g.querySelectorAll('.tile').forEach((t, i) => { t.inert = clamp && i >= cols * 2; });
    };
    let revAlbs = shelf.slice(0, 5);
    const paintRevs = bindReviews($('.xp-revs'), () => [].concat(...revAlbs.map(a => SD.allReviews(a))), true);
    const count = () => { const n = albs.reduce((t, a) => t + (a.reviewCount || 0), 0); $('.at-count').textContent = n ? SD.fmtN(n) + ' reviews' : ''; };
    paintAlbs(); count();
    discography(name).then(live(l => {
      albs = l; paintAlbs(); count();
      if (!shelf[0]) backdrop(l.slice().sort((x, y) => (y.fans || 0) - (x.fans || 0))[0]);
      if (revAlbs.length < 4 && l.length > revAlbs.length) {   // a thin shelf: their best-known records' reviews join in
        revAlbs = revAlbs.concat(l.filter(a => revAlbs.indexOf(a) < 0).sort((x, y) => (y.fans || 0) - (x.fans || 0)).slice(0, 4 - revAlbs.length));
        paintRevs();
      }
      const lead = shelf[0] || l[0];
      if (!label && lead) SD.hydrate(lead).then(live(() => { label = lead.label || ''; facts(); }));
    }));
    let rz = 0;
    const onSize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (!all && ALB_VIEW === 'grid') paintAlbs(); }); };
    addEventListener('resize', onSize);
    onLeave(view, () => removeEventListener('resize', onSize));

    root.addEventListener('click', e => {
      const v = e.target.closest('[data-av]');
      if (v) { ALB_VIEW = v.dataset.av; paintAlbs(); return; }
      if (e.target.closest('[data-aall]')) { all = true; paintAlbs(); return; }
      const rb = e.target.closest('[data-bio]');
      if (rb) { rb.previousElementSibling.classList.toggle('is-open'); rb.textContent = rb.previousElementSibling.classList.contains('is-open') ? 'Show less' : 'Read more'; return; }
      const b = e.target.closest('[data-x]'), k = b && b.dataset.x;
      if (k === 'fav') {
        if (AFAV[name]) delete AFAV[name]; else AFAV[name] = Date.now();
        SD.save('artistfavs', AFAV);
        b.classList.toggle('on', !!AFAV[name]); b.setAttribute('aria-pressed', !!AFAV[name]);
        SD.toast(AFAV[name] ? 'Added to favorites' : 'Removed');
      } else if (k === 'share') SD.shareLink(SD.artistHref(name));
      else if (k === 'preview') {
        SD.player.wake();
        songsP.then(() => {
          const t = SD.player.current();
          if (t && top && top.indexOf(t) >= 0) { SD.player.toggle(); return; }
          const first = (top || []).find(x => x.preview);
          if (first) SD.player.playOne(first, top, 'artist'); else SD.toast('No preview for this one');
        });
      }
    });
  };

  /* ── ALL OF AN ARTIST'S POPULAR SONGS (the phone's View more page) ──────── */
  SD.pages.artistsongs = function (view, name) {
    view.innerHTML = `
      <div class="xp as">
        <a class="back" href="${SD.artistHref(name)}">${ICO.back}${esc(name)}</a>
        <h1 class="xp-name">Popular songs</h1><div class="at-count"></div>
        ${songHead(true)}<ol class="tl xs xs--art"><li class="tl-msg">Loading songs…</li></ol>
      </div>`;
    const ol = view.querySelector('.xs');
    let top = null;
    const sync = bindArtSongs(view, ol, () => top);
    topSongs(name).then(l => {
      if (!ol.isConnected) return;
      top = l;
      view.querySelector('.at-count').textContent = l.length ? l.length + ' songs' : '';
      ol.innerHTML = l.length ? l.map(t => artSongRow(t)).join('') : '<li class="tl-msg">No songs on Deezer</li>';
      sync();
    });
  };
})();
