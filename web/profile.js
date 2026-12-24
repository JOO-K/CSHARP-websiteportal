/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — THE PROFILE (12-15, ported from csharpdeveloper's
   profile round of 12-15: screens.js profileHtml / profileEditHtml, app.js
   PROF_THEMES / profThemeCss / pfedit*, fests.js).
   #/profile          your profile, the phone's page opened up (12-22): head, stat bar,
                      the album arc, songs beside artists, pinned reviews. Empty
                      slots are dashed copies of their shape with a + and open
                      the picker right here.
   #/profile/edit     Edit profile: fields, THEME (Midnight · Forest · Orange ·
                      Light blue · Creme — text colour follows the theme, never
                      set by hand), Festivals, the same favourites to swap; a
                      "Save changes" bar rises from the bottom only when
                      something changed. The theme previews live on the page.
   The theme dresses the whole profile page (body vars), nothing else.
   #/profile/favorites · listened · later stay pages.js's grids.
   Stored in sdweb:profile.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;
  const listPage = SD.pages.profile;   // pages.js: the #/profile/<list> grids
  const FAV_MAX = 5, PIN_MAX = 3, TAG_MAX = 5;

  /* ── themes (app.js PROF_THEMES, same colours; each ink ≥ 7.5:1, titles ≥ 4.5:1) ── */
  const THEMES = [
    { id: 'midnight', name: 'Midnight', mode: 'dark', bg: '#111116', ink: '#ece8df', acc: '#e8a83c' },
    { id: 'forest', name: 'Forest', mode: 'dark', bg: '#1d4630', ink: '#eaf3e2', acc: '#f0bd55', title: '#8fdcaa' },
    { id: 'orange', name: 'Orange', mode: 'light', bg: '#f28a2e', ink: '#1a0b01', acc: '#5a1d00', title: '#6a2200' },
    { id: 'sky', name: 'Light blue', mode: 'light', bg: '#b5d6f6', ink: '#081626', acc: '#0b4f9e', title: '#0f4c94' },
    { id: 'creme', name: 'Creme', mode: 'light', bg: '#f5eddc', ink: '#1c140a', acc: '#946010', title: '#85540e' },
  ];
  const rgb = h => { const v = parseInt(h.slice(1), 16); return { r: v >> 16 & 255, g: v >> 8 & 255, b: v & 255 }; };
  const mix = (c, l) => { const t = l / 100, to = t >= 0 ? 255 : 0, k = Math.abs(t); return `rgb(${[c.r, c.g, c.b].map(x => Math.round(x + (to - x) * k)).join(',')})`; };
  const alpha = (c, a) => `rgba(${c.r},${c.g},${c.b},${a})`;
  function themeVars(id) {
    const T = THEMES.find(t => t.id === id); if (!T) return null;
    const bg = rgb(T.bg), ink = rgb(T.ink), lt = T.mode === 'light';
    return {
      '--bg': T.bg, '--panel': mix(bg, lt ? 28 : 5), '--panel2': mix(bg, lt ? 42 : 9),
      '--ink': T.ink, '--ink2': alpha(ink, lt ? 0.76 : 0.68), '--ink3': alpha(ink, lt ? 0.6 : 0.46),
      '--line': alpha(ink, 0.14), '--disc-empty': alpha(ink, 0.18), '--gold': T.acc, '--np-accent': T.acc,
      '--pf-title': T.title || '', '--pf-hole': T.bg, 'color-scheme': lt ? 'light' : 'dark',
    };
  }
  let worn = [];
  function wearTheme(id) {
    const b = document.body, h = document.documentElement;
    worn.forEach(k => b.style.removeProperty(k));
    worn = [];
    h.style.background = '';
    b.classList.remove('pf-themed', 'pf-lt');
    const V = themeVars(id);
    if (!V) return;
    Object.keys(V).forEach(k => { if (V[k]) { b.style.setProperty(k, V[k]); worn.push(k); } });
    h.style.background = V['--bg'];
    b.classList.add('pf-themed');
    if (V['color-scheme'] === 'light') b.classList.add('pf-lt');
  }

  /* ── festivals (fests.js FESTS: name, tint, the years each edition ran) ── */
  const yrs = (from, to, skip) => { const o = []; for (let y = to; y >= from; y--) if ((skip || []).indexOf(y) < 0) o.push(y); return o; };
  const FESTS = [
    ['coachella', 'Coachella', '232,168,60', yrs(2016, 2026, [2020, 2021])], ['glastonbury', 'Glastonbury', '124,168,120', yrs(2016, 2025, [2018, 2020, 2021])],
    ['lollapalooza', 'Lollapalooza', '224,97,111', yrs(2016, 2026, [2020])], ['primavera', 'Primavera Sound', '91,124,196', yrs(2016, 2026, [2020, 2021])],
    ['govball', 'Governors Ball', '79,168,160', yrs(2016, 2026, [2020])], ['bonnaroo', 'Bonnaroo', '200,73,47', yrs(2016, 2026, [2020, 2021])],
    ['outsidelands', 'Outside Lands', '124,168,120', yrs(2016, 2026, [2020])], ['acl', 'Austin City Limits', '232,168,60', yrs(2016, 2026, [2020])],
    ['edc', 'EDC Las Vegas', '168,124,196', yrs(2016, 2026, [2020])], ['tomorrowland', 'Tomorrowland', '168,124,196', yrs(2016, 2026, [2020, 2021])],
    ['readingleeds', 'Reading & Leeds', '200,73,47', yrs(2016, 2026, [2020])], ['roskilde', 'Roskilde', '224,97,111', yrs(2016, 2026, [2020, 2021])],
    ['sonar', 'Sónar', '91,124,196', yrs(2016, 2026, [2020, 2021])], ['fujirock', 'Fuji Rock', '79,168,160', yrs(2016, 2026, [2020])],
    ['pitchfork', 'Pitchfork Music Fest', '184,188,198', yrs(2016, 2024, [2020])], ['splendour', 'Splendour in the Grass', '124,168,120', yrs(2016, 2024, [2020, 2021])],
  ].map(([slug, name, tint, years]) => ({ slug, name, tint, years }));
  function fest(id) {
    const m = /^fest:([a-z]+):(\d{4})$/.exec(String(id)); if (!m) return null;
    const f = FESTS.find(x => x.slug === m[1]);
    return f && f.years.indexOf(+m[2]) >= 0 ? { id, label: f.name + ' ' + m[2], tint: f.tint } : null;
  }
  const chip = (t, x) => `<span class="pf2-tag" style="--t:${t.tint}">${esc(t.label)}${x ? `<button type="button" class="pf2-tag-x" data-pf="untag" data-id="${esc(t.id)}" aria-label="Remove">${ICO.x}</button>` : ''}</span>`;

  /* ── the record ──────────────────────────────────────────────────────────── */
  const blank = () => ({ name: '', handle: '', bio: '', location: '', tags: [], theme: '', favs: [], songs: [], artists: [], pins: [] });
  const rec = a => a && { key: a.key, album: a.album, artist: a.artist, image: a.image, year: a.year || 0, deezerId: a.deezerId || 0 };
  function adopt(r) {
    if (!r || !r.key) return null;
    return SD.album(r.key) || SD.adopt({ _key: r.key, album: r.album, artist: r.artist, image: r.image, year: r.year, deezerId: r.deezerId,
      rating: 3.8 + SD.hash(r.artist, r.album) % 11 / 10, reviewCount: 4000 + SD.hash(r.album, 'rc') % 86 * 1000, reviews: [], _dz: true });
  }
  /* DEMO CONTENT (12-15, Eric: "fill it with content"): a profile that has never been filled starts as a
     full demo — five albums, a song from each, five artists, a bio, festivals, two pinned reviews. Once it
     has been seeded (P.seeded) nothing is refilled, so whatever you remove stays removed. */
  const DEMO = {
    favs: [['Loveless', 'My Bloody Valentine'], ['Untrue', 'Burial'], ['Dummy', 'Portishead'], ['Blonde', 'Frank Ocean'], ['Mezzanine', 'Massive Attack']],
    songs: [['Only Shallow', 'Loveless', 'My Bloody Valentine'], ['Archangel', 'Untrue', 'Burial'], ['Roads', 'Dummy', 'Portishead'], ['Nights', 'Blonde', 'Frank Ocean'], ['Teardrop', 'Mezzanine', 'Massive Attack']],
    artists: ['Burial', 'Frank Ocean', 'Radiohead', 'Björk', 'Massive Attack'],
  };
  function demo(p) {
    const find = (al, ar) => SD.archive.find(a => a.album === al && a.artist === ar) || null;
    p.favs = DEMO.favs.map(([al, ar]) => rec(find(al, ar))).filter(Boolean);
    p.songs = DEMO.songs.map(([t, al, ar]) => { const a = find(al, ar); return { title: t, album: al, artist: ar, image: a ? a.image : '', rec: rec(a) }; });
    p.artists = DEMO.artists.map(name => ({ name, image: SD.artistImg(name) }));
    p.bio = p.bio || 'Night bus albums and anything with a long fade out.';
    p.location = p.location || 'Los Angeles';
    if (!p.tags.length) p.tags = ['fest:coachella:2024', 'fest:primavera:2023'];
    p.pins = SD.allMarks().filter(m => m.text).sort((x, y) => y.at - x.at).slice(0, 2).map(m => m.key);
    p.seeded = true;
    return p;
  }
  function load() {
    const p = Object.assign(blank(), SD.load('profile', {}));
    if (!p.seeded && SD.archive.length && !p.favs.some(Boolean) && !p.songs.length && !p.artists.length) { demo(p); SD.save('profile', p); }
    p.favs.forEach(adopt); p.songs.forEach(s => s && adopt(s.rec));
    return p;
  }
  let P = load();
  const saveP = () => SD.save('profile', P);
  const clone = o => JSON.parse(JSON.stringify(o));
  const nameOf = S => S.name || SD.who || 'You';
  // no username, name or login name yet (the mock logins don't give one) → 'eric', the demo profile's owner
  const handleOf = S => S.handle || String(S.name || SD.who || '').toLowerCase().replace(/[^a-z0-9_.]/g, '') || 'eric';
  SD.username = () => handleOf(P);   // the avatar menu's name (app.js)

  // what the person has done (marks), for stats, the quick row and the pickers
  function tallies() {
    const marks = SD.allMarks().sort((x, y) => y.at - x.at);
    const reviewed = marks.filter(m => m.rating || m.text), rated = marks.filter(m => m.rating);
    return {
      marks, reviewed,
      favs: marks.filter(m => m.fav).length + Object.keys(SD.songFavs).length,
      later: marks.filter(m => m.later).length,
      listened: marks.filter(m => m.listened || m.rating).length,
      avg: rated.length ? rated.reduce((t, m) => t + m.rating, 0) / rated.length : 0,
    };
  }
  const myReviews = () => tallies().reviewed.map(m => SD.album(m.key)).filter(Boolean).map(SD.myReview).filter(Boolean);

  /* ── sections (shared by the profile and the edit form: S = the record shown) ── */
  const plus = '<span class="pf2-plus">+</span>';
  const head = t => `<h2 class="pf2-h"><span>${t}</span></h2>`;
  function albumsHtml(S, edit) {
    const discs = [0, 1, 2, 3, 4].map(i => {
      const a = S.favs[i] && adopt(S.favs[i]);
      if (!a) return `<button type="button" class="pf2-alb pf2-alb--empty" data-pf="album" data-i="${i}" title="Add a favourite album"><span class="pf2-disc">${plus}</span><span class="pf2-alb-t">Add album</span></button>`;
      const inner = `<span class="pf2-disc" style="background-image:url('${esc(a.image)}')"><i></i></span><span class="pf2-alb-t">${esc(a.album)}</span><span class="pf2-alb-a">${esc(a.artist)}</span>`;
      return edit ? `<button type="button" class="pf2-alb" data-pf="album" data-i="${i}" title="Change">${inner}<em class="pf2-chg">Change</em></button>`
        : `<a class="pf2-alb" href="${SD.albumHref(a)}">${inner}</a>`;
    }).join('');
    return `<section class="pf2-sec pf2-albums">${head('Favourite albums')}<div class="pf2-discs">${discs}</div></section>`;
  }
  const likesOf = s => 40 + Math.floor(SD.rand('songlike::' + s.title + '::' + s.album)() * SD.rand('songlike2::' + s.title)() * 4800);
  function songsHtml(S, edit) {
    const rows = S.songs.slice(0, FAV_MAX).map((s, i) => {
      const a = s.rec && adopt(s.rec);
      const body = `<span class="pf2-n">${i + 1}</span><span class="pf2-song-art" style="background-image:url('${esc(s.image || (a && a.image) || '')}')"></span>
        <span class="pf2-song-m"><b>${esc(s.title)}</b><i>${esc(s.artist)}${s.album ? ' · ' + esc(s.album) : ''}</i></span>`;
      return edit ? `<button type="button" class="pf2-song" data-pf="song" data-i="${i}">${body}<em class="pf2-chg">Change</em></button>`
        : `<a class="pf2-song" href="${a ? SD.albumHref(a) : '#/profile'}">${body}<span class="pf2-song-lk">${ICO.heart}<span>${SD.fmtN(likesOf(s))}</span></span></a>`;
    }).join('');
    const add = S.songs.length < FAV_MAX ? `<button type="button" class="pf2-song pf2-song--empty" data-pf="song" data-i="${S.songs.length}"><span class="pf2-n">${S.songs.length + 1}</span><span class="pf2-song-art">${plus}</span><span class="pf2-song-m"><b>Add a song</b></span></button>` : '';
    return `<section class="pf2-sec pf2-songs">${head('Favourite songs')}<div class="pf2-songlist">${rows}${add}</div></section>`;
  }
  function artistsHtml(S, edit) {
    const bubs = S.artists.slice(0, FAV_MAX).map((r, i) => {
      const img = r.image || SD.artistImg(r.name);
      const body = `<span class="pf2-bub-img"${img ? ` style="background-image:url('${esc(img)}')"` : ` data-need="${esc(r.name)}"`}>${img ? '' : esc(r.name.charAt(0).toUpperCase())}</span><span class="pf2-bub-n">${esc(r.name)}</span>`;
      return edit ? `<button type="button" class="pf2-bub" data-pf="artist" data-i="${i}">${body}<em class="pf2-chg">Change</em></button>`
        : `<a class="pf2-bub" href="${SD.artistHref(r.name)}">${body}</a>`;
    }).join('');
    const add = S.artists.length < FAV_MAX ? `<button type="button" class="pf2-bub pf2-bub--empty" data-pf="artist" data-i="${S.artists.length}"><span class="pf2-bub-img">${plus}</span><span class="pf2-bub-n">Add</span></button>` : '';
    return `<section class="pf2-sec pf2-artists">${head('Favourite artists')}<div class="pf2-bubs">${bubs}${add}</div></section>`;
  }
  function pinsHtml(S, edit) {
    const mine = myReviews();
    const cards = S.pins.map((k, i) => {
      const r = mine.find(x => x.album.key === k); if (!r) return '';
      return edit ? `<div class="pf2-pin is-edit">${SD.reviewCard(r, { record: true, clamp: 5 })}<button type="button" class="pf2-pin-chg" data-pf="review" data-i="${i}">Change</button></div>`
        : `<div class="pf2-pin">${SD.reviewCard(r, { record: true, clamp: 6 })}</div>`;
    }).join('');
    const shown = S.pins.filter(k => mine.some(x => x.album.key === k)).length;
    const add = shown < PIN_MAX && mine.length > shown ? `<button type="button" class="pf2-pin-add" data-pf="review" data-i="${S.pins.length}">${plus}<span>Pin a review</span></button>` : '';
    if (!cards && !add) return edit ? `<section class="pf2-sec pf2-pins">${head('Pinned reviews')}<p class="pf2-none">Write a review and you can pin it here.</p></section>` : '';
    return `<section class="pf2-sec pf2-pins">${head('Pinned reviews')}<div class="pf2-pingrid">${cards}${add}</div></section>`;
  }
  // artist bubbles with no picture: one Deezer lookup each, kept on the record
  function hydrateArtists(root, S) {
    root.querySelectorAll('.pf2-bub-img[data-need]').forEach(el => {
      const n = el.dataset.need; el.removeAttribute('data-need');
      SD.dz('search/artist?limit=3&q=' + encodeURIComponent(n)).then(r => {
        const hit = ((r && r.data) || []).find(x => SD.norm(x.name) === SD.norm(n)) || ((r && r.data) || [])[0];
        const u = hit && (hit.picture_big || hit.picture_medium); if (!u) return;
        const row = S.artists.find(x => x.name === n); if (row) { row.image = u; if (S === P) saveP(); }
        el.textContent = ''; el.style.backgroundImage = `url('${u}')`;
      });
    });
  }

  /* ── #/profile (12-22: THE PHONE PROFILE OPENED UP — Eric: "desktop versions that look similar to our mobile
     counterpart"; replaces the Discover-style three panes of 12-15). csharpdeveloper's order top to bottom:
     head (picture · name · @ · bio · location · tags · Edit profile + Import music) → stats + quick row, one
     hairline bar here → FAVOURITE ALBUMS, the arc, edge to edge → FAVOURITE SONGS beside FAVOURITE ARTISTS →
     PINNED REVIEWS, three across. Every free slot shows its +. The page scrolls. ── */
  let VIEW = null, MODE = '', D = null, BASE = '';
  const PTS_WRITE = 20, PTS_LIKE = 5;   // the app's review score (screens.js PROF_PTS_*): points per review posted, per like on one
  const IMP = '<svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>';
  const PIN = '<svg viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
  const five = [0, 1, 2, 3, 4];
  function profileView(view) {
    const T = tallies(), S = P, mine = myReviews();
    const tags = S.tags.map(fest).filter(Boolean);
    const followers = 180 + SD.hash(handleOf(S), 'followers') % 2400;
    const score = mine.length * PTS_WRITE + mine.reduce((t, r) => t + (r.likes || 0), 0) * PTS_LIKE;
    const stat = (n, l) => `<div class="pf6-st"><b>${n}</b><span>${l}</span></div>`;
    const quick = (href, ico, n, l) => `<a class="pf6-st pf6-st--go" href="${href}"><b>${ico}${n}</b><span>${l}</span></a>`;

    const cds = five.map(i => {
      const a = S.favs[i] && adopt(S.favs[i]);
      return a
        ? `<div class="pf6-cd" data-t="${esc(a.album)}" data-y="${a.year || ''}" data-a="${esc(a.artist)}" data-key="${esc(a.key)}">
            <a class="pf6-cd-go" href="${SD.albumHref(a)}" draggable="false" tabindex="-1" aria-label="${esc(a.album)} by ${esc(a.artist)}"><span class="pf6-cd-art" style="background-image:url('${esc(a.coverXl || a.image)}')"></span></a>
            <i class="pf6-cd-hole"></i>
            <button type="button" class="pf6-cd-play" data-prevalbum="${esc(a.key)}" tabindex="-1" aria-label="Preview ${esc(a.album)}">${ICO.play}</button>
          </div>`
        : `<div class="pf6-cd pf6-cd--empty"><button type="button" class="pf6-cd-go" data-pf="album" data-i="${i}" tabindex="-1" aria-label="Add a favourite album">${plus}</button></div>`;
    }).join('');

    const songs = five.map(i => {
      const x = S.songs[i];
      if (!x) return `
        <li class="tl-row pf6-add" data-pf="song" data-i="${S.songs.length}"><span class="tl-n"><i>${i + 1}</i></span><span class="pf6-song-art">${plus}</span><span class="tl-t">Add a song</span></li>`;
      const a = x.rec && adopt(x.rec), fav = Object.keys(SD.songFavs).some(k => { const f = SD.songFavs[k]; return f && f.title === x.title && f.album === x.album; });
      const cm = a ? SD.songCmtBase(a, x) : 0, img = x.image || (a && a.image) || '';
      return `
        <li class="tl-row is-wait" data-si="${i}">
          <span class="tl-n"><i>${i + 1}</i><span class="tl-pp">${ICO.play}${ICO.pause}</span></span>
          <span class="pf6-song-art"${img ? ` style="background-image:url('${esc(img)}')"` : ''}></span>
          <span class="tl-t">${esc(x.title)}<small>${esc(x.artist)}${x.album ? ' · ' + esc(x.album) : ''}</small></span>
          <span class="tl-like${fav ? ' on' : ''}">${ICO.heart}<span>${SD.fmtN(likesOf(x) + (fav ? 1 : 0))}</span></span>
          <span class="tl-cmt">${ICO.chat}<span>${cm || ''}</span></span>
          <span class="tl-d"></span>
        </li>`;
    }).join('');

    const arts = five.map(i => {
      const r = S.artists[i];
      if (!r) return `<button type="button" class="pf2-bub pf2-bub--empty" data-pf="artist" data-i="${S.artists.length}"><span class="pf2-bub-img">${plus}</span><span class="pf2-bub-n">Add</span></button>`;
      const img = r.image || SD.artistImg(r.name);
      return `<a class="pf2-bub" href="${SD.artistHref(r.name)}"><span class="pf2-bub-img"${img ? ` style="background-image:url('${esc(img)}')"` : ` data-need="${esc(r.name)}"`}>${img ? '' : esc(r.name.charAt(0).toUpperCase())}</span><span class="pf2-bub-n">${esc(r.name)}</span></a>`;
    }).join('');

    const pins = S.pins.map(k => mine.find(x => x.album.key === k)).filter(Boolean);
    const free = Array.from({ length: Math.max(0, PIN_MAX - pins.length) }, () => mine.length
      ? `<button type="button" class="pf2-pin-add" data-pf="review" data-i="${S.pins.length}">${plus}<span>Pin a review</span></button>`
      : `<button type="button" class="pf2-pin-add" data-act="write">${plus}<span>Write a review to pin</span></button>`).join('');

    view.innerHTML = `
      <div class="pf2 pf6">
        <header class="pf6-head">
          <div class="pf2-pic pf6-pic" style="background-image:url('images/rp-07.jpg')"></div>
          <h1 class="pf6-name">${esc(nameOf(S))}</h1>
          <div class="pf6-at">@${esc(handleOf(S))}</div>
          ${S.bio ? `<p class="pf6-bio">${esc(S.bio)}</p>` : ''}
          ${S.location || tags.length ? `<div class="pf6-meta">${S.location ? `<span class="pf6-loc">${PIN}${esc(S.location)}</span>` : ''}${tags.map(t => chip(t)).join('')}</div>` : ''}
          <div class="pf6-acts">
            <a class="pf6-act" href="#/profile/edit">${ICO.pen}Edit profile</a>
            <button type="button" class="pf6-act" data-act="import">${IMP}Import music</button>
          </div>
        </header>
        <nav class="pf6-bar" aria-label="Profile stats and lists">
          ${stat(SD.FRIENDS.length, 'Following')}${stat(SD.fmtN(followers), 'Followers')}${stat(SD.fmtN(score), 'Review score')}
          ${quick('#/reviews/yours', '', T.reviewed.length, 'Reviews')}${quick('#/profile/favorites', ICO.heart, T.favs, 'Favorites')}${quick('#/profile/later', ICO.clock, T.later, 'Listen later')}${quick('#/profile/listened', ICO.ear, T.listened, 'Listened')}
        </nav>
        <section class="pf6-albums">
          ${head('Favourite albums')}
          <div class="pf6-arc" tabindex="0" role="group" aria-label="Favourite albums, drag or use the arrow keys">${cds}</div>
          <div class="pf6-info" aria-live="polite"><div><b></b><i></i></div><span></span></div>
        </section>
        <div class="pf6-pair">
          <section>${head('Favourite songs')}<ol class="tl pf6-songs">${songs}</ol></section>
          <section>${head('Favourite artists')}<div class="pf6-arts">${arts}</div></section>
        </div>
        <section class="pf6-pins">${head('Pinned reviews')}<div class="pf6-pingrid">${pins.map(r => SD.reviewCard(r, { record: true, clamp: 6 })).join('')}${free}</div></section>
      </div>`;
    bindSongs(view.querySelector('.pf6-songs'), S);
    bindArc(view.querySelector('.pf6-arc'), view.querySelector('.pf6-info'));
    hydrateArtists(view, S);
  }

  /* ── the arc (the app's profFavArc: discs riding a big hub, turning, shrinking and dimming as they swing out).
     Five discs, one float position, so a drag moves the rim itself and lets go into the nearest disc. It loops:
     a disc changes sides at ±2.5 slots, where it is fully faded. Draws only while it moves. ── */
  let ARC_I = 0;
  function bindArc(el, info) {
    const cds = [...el.querySelectorAll('.pf6-cd')], n = cds.length;
    let pos = ARC_I, to = ARC_I, raf = 0, last = 0, cd = 0, step = 0, mid = -1;
    const lerp = (a, u) => { const i = Math.min(a.length - 2, Math.floor(u)); return a[i] + (a[i + 1] - a[i]) * (u - i); };
    const SCALE = [1, .8, .62, .5], DIM = [1, .75, .4, -.4], TURN = 10.5 * Math.PI / 180;
    function draw() {
      const R = step / Math.sin(TURN);
      cds.forEach((c, i) => {
        let u = ((i - pos) % n + n) % n; if (u > n / 2) u -= n;
        const v = Math.abs(u), th = u * TURN;
        c.style.transform = `translate3d(${(R * Math.sin(th)).toFixed(1)}px,${(R * (1 - Math.cos(th))).toFixed(1)}px,0) rotate(${th.toFixed(4)}rad) scale(${lerp(SCALE, v).toFixed(4)})`;
        c.style.opacity = Math.max(0, lerp(DIM, v)).toFixed(3);
        c.style.zIndex = 10 - Math.round(v * 2);
        c._u = Math.round(u);
      });
      const m = ((Math.round(pos) % n) + n) % n;
      if (m === mid) return;
      mid = ARC_I = m;
      cds.forEach((c, i) => c.classList.toggle('is-mid', i === m));
      const d = cds[m].dataset;
      info.querySelector('b').textContent = d.t || 'Empty slot';
      info.querySelector('i').textContent = d.y || '';
      info.querySelector('span').textContent = d.a || 'Click to add a favourite';
    }
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function tick(t) {
      const dt = Math.min(50, t - last); last = t;
      pos += (to - pos) * (1 - Math.exp(-dt / 95));
      if (calm || Math.abs(to - pos) < .0008) { pos = to; raf = 0; } else raf = requestAnimationFrame(tick);
      draw();
    }
    const go = v => { to = v; if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const turn = d => go(Math.round(to) + d);
    const size = () => {
      const k = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--k')) || 1, w = el.clientWidth;
      if (!w) return;
      cd = Math.round(Math.min(w * .215, 480 * k, Math.max(260, innerHeight * .42))); if (w < 700) cd = Math.round(w * .5);
      step = Math.min(cd * 1.02, w * .215); if (w < 700) step = w * .48;
      el.style.setProperty('--cd', cd + 'px');
      draw();
    };
    size();
    new ResizeObserver(size).observe(el);

    // drag: the rim follows the hand 1:1; a flick carries on by its speed; a press that moved is not a click
    let g = null, moved = false;
    el.addEventListener('pointerdown', e => { if (e.button) return; moved = false; g = { x: e.clientX, p: pos, lx: e.clientX, lt: e.timeStamp, v: 0, id: e.pointerId }; });
    el.addEventListener('pointermove', e => {
      if (!g) return;
      const dx = e.clientX - g.x;
      if (!moved && Math.abs(dx) > 6) { moved = true; el.setPointerCapture(g.id); el.classList.add('is-drag'); }
      if (!moved) return;
      const dt = Math.max(1, e.timeStamp - g.lt); g.v = .6 * g.v + .4 * (e.clientX - g.lx) / dt; g.lx = e.clientX; g.lt = e.timeStamp;
      cancelAnimationFrame(raf); raf = 0; pos = to = g.p - dx / step; draw();
    });
    const drop = e => {
      if (!g) return;
      if (moved) { el.classList.remove('is-drag'); const v = e.timeStamp - g.lt > 80 ? 0 : g.v; go(Math.round(pos - v * 160 / step)); }
      g = null;
    };
    el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('click', e => {
      const c = e.target.closest('.pf6-cd');
      if (moved) { moved = false; e.preventDefault(); e.stopPropagation(); return; }
      if (c && c._u) { e.preventDefault(); e.stopPropagation(); turn(c._u); }
    }, true);
    let acc = 0, hold = 0;   // sideways trackpad swipes turn it; up / down still scrolls the page
    el.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); if (e.timeStamp < hold) return;
      acc += e.deltaX; if (Math.abs(acc) > 40) { turn(Math.sign(acc)); acc = 0; hold = e.timeStamp + 260; }
    }, { passive: false });
    el.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn(e.key === 'ArrowLeft' ? -1 : 1); }
      else if (e.key === 'Enter' && e.target === el) cds[mid].querySelector('.pf6-cd-go').click();
    });
    paintArc();
  }
  // the disc whose album is previewing spins
  function paintArc() {
    if (!VIEW) return;
    const c = SD.player.current();
    VIEW.querySelectorAll('.pf6-cd[data-key]').forEach(d => {
      const on = !!(c && c.key === d.dataset.key);
      d.classList.toggle('is-on', on); d.classList.toggle('is-playing', on && !!SD.player.playing);
    });
  }

  /* ── favourite songs: find each one's Deezer preview, play them as one queue (12-15) ── */
  const SONGQ = [];
  function resolveSong(x) {
    const a = x.rec && adopt(x.rec);
    const byAlbum = a ? SD.tracks(a).then(list => {
      const n = SD.norm(x.title);
      const t = (list || []).find(t => SD.norm(t.title) === n) || (list || []).find(t => SD.norm(t.title).indexOf(n) === 0 || n.indexOf(SD.norm(t.title)) === 0);
      return t && t.preview ? Object.assign(t, { key: a.key, album: a.album, image: a.coverXl || a.image, artist: t.artist || a.artist }) : null;
    }) : Promise.resolve(null);
    return byAlbum.then(t => t || SD.dz('search/track?limit=5&q=' + encodeURIComponent(x.artist + ' ' + x.title)).then(r => {
      const hit = ((r && r.data) || []).find(h => h.preview && SD.norm(h.artist && h.artist.name) === SD.norm(x.artist)) || ((r && r.data) || []).find(h => h.preview);
      if (!hit) return null;
      const al = hit.album ? SD.fromDz(hit.album, hit.artist) : null;
      return { n: 0, pos: 1, id: hit.id, title: hit.title_short || hit.title, dur: hit.duration || 0, preview: hit.preview, rank: hit.rank || 0,
        artist: hit.artist ? hit.artist.name : x.artist, key: al ? al.key : '', album: al ? al.album : x.album, image: al ? al.image : x.image };
    })).catch(() => null);
  }
  function paintSongs(ol) {
    if (!ol || !ol.isConnected) return;
    ol.querySelectorAll('.tl-row[data-si]').forEach(row => {
      const t = SONGQ[+row.dataset.si];
      const on = !!t && SD.player.isCurrent(t);
      row.classList.toggle('on', on); row.classList.toggle('playing', on && SD.player.playing);
    });
  }
  function bindSongs(ol, S) {
    if (!ol) return;
    SONGQ.length = 0;
    S.songs.slice(0, FAV_MAX).forEach((x, i) => resolveSong(x).then(t => {
      SONGQ[i] = t;
      const row = ol.querySelector(`.tl-row[data-si="${i}"]`); if (!row) return;
      row.classList.remove('is-wait');
      if (!t) { row.classList.add('none'); row.title = 'No preview on Deezer'; return; }
      row.querySelector('.tl-d').textContent = SD.fmtT(t.dur);
      const art = row.querySelector('.pf6-song-art'); if (art && !art.style.backgroundImage && t.image) art.style.backgroundImage = `url('${t.image}')`;
      paintSongs(ol);
    }));
    ol.addEventListener('click', e => {
      const row = e.target.closest('.tl-row[data-si]'); if (!row) return;
      const t = SONGQ[+row.dataset.si]; if (!t) return;
      if (SD.player.isCurrent(t)) { SD.player.toggle(); return; }
      SD.player.playOne(t, SONGQ.filter(Boolean), 'profile');
    });
  }
  document.addEventListener('sd:player', () => { paintSongs(VIEW && VIEW.querySelector('.pf6-songs')); paintArc(); });

  /* ── #/profile/edit ──────────────────────────────────────────────────────── */
  const sig = o => JSON.stringify(o);
  function editView(view) {
    const S = D;
    const tags = S.tags.map(fest).filter(Boolean);
    const field = (k, label, ph, max, area) => `<label class="pfe2-f${area ? ' pfe2-f--wide' : ''}"><span>${label}</span>${area
      ? `<textarea data-k="${k}" maxlength="${max}" rows="3" placeholder="${ph}">${esc(S[k] || '')}</textarea>`
      : `<input data-k="${k}" maxlength="${max}" placeholder="${ph}" value="${esc(S[k] || '')}">`}</label>`;
    const cur = S.theme || 'midnight';
    view.innerHTML = `
      <div class="pfe2">
        <a class="back" href="#/profile">${ICO.back}Profile</a>
        <header class="pfe2-hd"><h1>Edit profile</h1></header>
        <div class="pfe2-top">
          <div class="pfe2-pic"><div class="pf2-pic" style="background-image:url('images/rp-07.jpg')"></div><button type="button" class="pfe2-picbtn" data-pf="photo">Change photo</button></div>
          <div class="pfe2-fields">
            ${field('name', 'Name', esc(SD.who || 'Your name'), 40)}
            ${field('handle', 'Username', handleOf(P), 24)}
            ${field('location', 'Location', 'City or country', 40)}
            ${field('bio', 'Bio', 'A line about your taste', 160, true)}
          </div>
        </div>
        <section class="pfe2-sec"><h2 class="pfe2-lbl">Theme</h2>
          <div class="pfe2-themes">${THEMES.map(t => `<button type="button" class="pfe2-theme${t.id === cur ? ' on' : ''}" data-pf="theme" data-id="${t.id}" style="--tb:${t.bg};--ti:${t.ink};--ta:${t.acc}"><span class="pfe2-sw"><b>Aa</b><i></i></span><span>${t.name}</span></button>`).join('')}</div>
          <p class="pfe2-note">Text colours follow the theme so everything stays readable. Only your profile wears it.</p>
        </section>
        <section class="pfe2-sec"><h2 class="pfe2-lbl">Festivals</h2>
          <div class="pf2-tags pf2-tags--edit">${tags.map(t => chip(t, true)).join('')}${tags.length < TAG_MAX ? `<button type="button" class="pf2-tag pf2-tag--add" data-pf="fest">+ Add festival</button>` : ''}</div>
        </section>
        <div class="pfe2-favs">
          ${albumsHtml(S, true)}
          <div class="pf2-pair">${songsHtml(S, true)}${artistsHtml(S, true)}</div>
          ${pinsHtml(S, true)}
        </div>
      </div>
      <div class="pfe2-bar"><button type="button" class="pfe2-discard" data-pf="discard">Discard</button><button type="button" class="pfe2-save" data-pf="save">Save changes</button></div>`;
    view.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => { D[el.dataset.k] = el.value.trim(); dirtyPaint(); }));
    hydrateArtists(view, S);
    dirtyPaint();
  }
  function dirtyPaint() {
    const bar = VIEW && VIEW.querySelector('.pfe2-bar');
    if (bar) bar.classList.toggle('on', sig(D) !== BASE);
  }

  /* ── repaint in place (keeps the scroll) ─────────────────────────────────── */
  function repaint() {
    if (!VIEW || !VIEW.isConnected) return;
    const y = window.scrollY;
    if (MODE === 'edit') editView(VIEW); else profileView(VIEW);
    window.scrollTo(0, y);
  }

  /* ── the picker (albums · songs · artists · your reviews · festivals) ────── */
  function openPick(kind, slot) {
    const S = MODE === 'edit' ? D : P;
    const TITLE = { album: 'Favourite album', song: 'Favourite song', artist: 'Favourite artist', review: 'Pin a review', fest: 'Add a festival' }[kind];
    const PH = { album: 'Search for an album…', song: 'Search for a song…', artist: 'Search for an artist…', review: 'Search your reviews…', fest: 'Search festivals…' }[kind];
    const has = kind === 'album' ? !!S.favs[slot] : kind === 'song' ? !!S.songs[slot] : kind === 'artist' ? !!S.artists[slot] : kind === 'review' ? !!S.pins[slot] : false;
    SD.openLayer(`
      <div class="dlg wr-pick pfp" role="dialog" aria-label="${TITLE}">
        <button type="button" class="dlg-x" data-act="close" aria-label="Close">${ICO.x}</button>
        <h2>${TITLE}</h2>
        <input class="wr-q" type="search" placeholder="${PH}" autocomplete="off">
        <div class="wr-list"></div>
        ${has ? '<button type="button" class="pfp-rm" data-rm>Remove from your profile</button>' : ''}
      </div>`, 'layer--center');
    const dlg = document.querySelector('.pfp'), q = dlg.querySelector('.wr-q'), out = dlg.querySelector('.wr-list');
    let found = [], tok = 0, tm = 0, festOpen = null;
    const row = (img, t, sub, i, round) => `<button type="button" class="sr-row" data-pick="${i}">${img != null ? `<img${round ? ' class="round"' : ''} src="${esc(img)}" alt="">` : ''}<span><b>${esc(t)}</b><i>${esc(sub)}</i></span></button>`;
    const paint = list => {
      found = list;
      out.innerHTML = list.map((x, i) =>
        kind === 'album' ? row(x.image, x.album, x.artist + (x.year ? ' · ' + x.year : ''), i)
        : kind === 'song' ? row(x.image, x.title, x.artist + (x.album ? ' · ' + x.album : ''), i)
        : kind === 'artist' ? row(x.image || SD.artistImg(x.name) || '', x.name, x.sub || 'Artist', i, true)
        : kind === 'review' ? row(x.album.image, x.album.album, `${x.album.artist}${x.rating ? ' · ' + SD.num(x.rating) : ''}`, i)
        : festOpen ? `<button type="button" class="sr-row" data-pick="${i}"><span><b>${x}</b><i>${esc(festOpen.name)}</i></span></button>`
        : `<button type="button" class="sr-row" data-pick="${i}"><span class="pfp-dot" style="--t:${x.tint}"></span><span><b>${esc(x.name)}</b><i>${x.years.length} editions</i></span></button>`
      ).join('') || `<div class="sr-empty">${kind === 'review' ? 'No reviews yet.' : 'Search to find one…'}</div>`;
    };
    // the starting list (what you've already touched first, never an empty box)
    const marks = tallies().marks;
    const seedAlbums = () => { const mine = marks.map(m => SD.album(m.key)).filter(Boolean); return (mine.length ? mine : SD.archive).slice(0, 8); };
    const seedSongs = () => Object.keys(SD.songFavs).map(k => SD.songFavs[k]).sort((x, y) => y.at - x.at).slice(0, 8).map(s => {
      const a = SD.archive.find(x => x.album === s.album && x.artist === s.artist) || null;
      return { title: s.title, album: s.album, artist: s.artist, image: a ? a.image : '', rec: rec(a) };
    });
    const seedArtists = () => { const seen = new Set(), o = []; seedAlbums().concat(SD.archive).forEach(a => { const k = SD.norm(a.artist); if (!seen.has(k) && o.length < 8) { seen.add(k); o.push({ name: a.artist, image: SD.artistImg(a.artist) }); } }); return o; };
    const start = () => kind === 'album' ? paint(seedAlbums()) : kind === 'song' ? paint(seedSongs()) : kind === 'artist' ? paint(seedArtists())
      : kind === 'review' ? paint(myReviews().filter(r => S.pins.indexOf(r.album.key) < 0 || S.pins[slot] === r.album.key))
      : paint(FESTS);
    start();
    q.addEventListener('input', () => {
      const s = q.value.trim(), n = SD.norm(s);
      clearTimeout(tm); const my = ++tok;
      if (kind === 'fest') { festOpen = null; paint(FESTS.filter(f => SD.norm(f.name).indexOf(n) >= 0)); return; }
      if (kind === 'review') { paint(myReviews().filter(r => SD.norm(r.album.album + ' ' + r.album.artist).indexOf(n) >= 0)); return; }
      if (!s) { start(); return; }
      if (kind === 'album') {
        const loc = SD.archive.filter(a => SD.norm(a.album + ' ' + a.artist).indexOf(n) >= 0).slice(0, 8);
        paint(loc);
        tm = setTimeout(() => SD.dz('search/album?limit=8&q=' + encodeURIComponent(s)).then(r => {
          if (my !== tok) return; const seen = new Set(loc.map(a => a.key));
          paint(loc.concat(((r && r.data) || []).filter(x => x.artist).map(x => SD.fromDz(x)).filter(a => !seen.has(a.key))));
        }), 260);
      } else if (kind === 'song') {
        tm = setTimeout(() => SD.dz('search/track?limit=10&q=' + encodeURIComponent(s)).then(r => {
          if (my !== tok) return;
          paint(((r && r.data) || []).filter(x => x.album && x.artist).map(x => { const a = SD.fromDz(x.album, x.artist); return { title: x.title, album: a.album, artist: x.artist.name, image: x.album.cover_medium || a.image, rec: rec(a) }; }));
        }), 260);
      } else if (kind === 'artist') {
        tm = setTimeout(() => SD.dz('search/artist?limit=8&q=' + encodeURIComponent(s)).then(r => {
          if (my !== tok) return;
          paint(((r && r.data) || []).map(x => ({ name: x.name, image: x.picture_big || x.picture_medium || '', sub: x.nb_fan ? SD.fmtN(x.nb_fan) + ' fans' : 'Artist' })));
        }), 260);
      }
    });
    out.addEventListener('click', e => {
      const b = e.target.closest('[data-pick]'); if (!b) return;
      const x = found[+b.dataset.pick];
      if (kind === 'fest' && !festOpen) { festOpen = x; q.value = ''; paint(x.years.filter(y => S.tags.indexOf('fest:' + x.slug + ':' + y) < 0)); return; }
      if (kind === 'album') { S.favs[slot] = rec(x); for (let i = 0; i < FAV_MAX; i++) if (S.favs[i] === undefined) S.favs[i] = null; }
      else if (kind === 'song') S.songs[slot] = { title: x.title, album: x.album, artist: x.artist, image: x.image, rec: x.rec };
      else if (kind === 'artist') S.artists[slot] = { name: x.name, image: x.image || '' };
      else if (kind === 'review') S.pins[slot] = x.album.key;
      else if (kind === 'fest') { if (S.tags.length < TAG_MAX) S.tags.push('fest:' + festOpen.slug + ':' + x); }
      done();
    });
    const rm = dlg.querySelector('[data-rm]');
    if (rm) rm.addEventListener('click', () => {
      if (kind === 'album') S.favs[slot] = null;
      else if (kind === 'song') S.songs.splice(slot, 1);
      else if (kind === 'artist') S.artists.splice(slot, 1);
      else if (kind === 'review') S.pins.splice(slot, 1);
      done();
    });
    function done() {
      if (S === P) saveP();
      SD.closeLayer();
      repaint();
    }
    setTimeout(() => q.focus(), 60);
  }

  /* ── clicks ──────────────────────────────────────────────────────────────── */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pf]'); if (!b || !VIEW || !VIEW.contains(b)) return;
    const k = b.dataset.pf, i = +b.dataset.i || 0;
    e.preventDefault();
    if (k === 'album' || k === 'song' || k === 'artist' || k === 'review' || k === 'fest') openPick(k, i);
    else if (k === 'untag') { D.tags = D.tags.filter(t => t !== b.dataset.id); repaint(); }
    else if (k === 'theme') { D.theme = b.dataset.id === 'midnight' && !P.theme ? '' : b.dataset.id; wearTheme(D.theme); repaint(); }
    else if (k === 'photo') SD.toast('Profile photos are coming soon');
    else if (k === 'discard') { D = clone(P); wearTheme(P.theme); repaint(); }
    else if (k === 'save') {
      D.favs = D.favs.slice(0, FAV_MAX);
      P = clone(D); saveP();
      SD.toast('Profile saved');
      location.hash = '#/profile';
    }
  });

  /* ── the route ───────────────────────────────────────────────────────────── */
  SD.pages.profile = function (view, tab) {
    if (tab && tab !== 'edit') { wearTheme(''); return listPage(view, tab); }
    VIEW = view;
    view._cleanup = () => { wearTheme(''); VIEW = null; };
    if (tab === 'edit') { MODE = 'edit'; D = clone(P); BASE = sig(D); wearTheme(D.theme); editView(view); }
    else { MODE = ''; P = load(); wearTheme(P.theme); profileView(view); }
  };
})();
