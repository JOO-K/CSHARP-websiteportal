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
     #/import           bring your music from other apps (importer.js)
     #/experiences      marketing catalogue · /<id> home in that theme · /<id>/enter its playable part
   Nav (Eric 12-22): Spindeck (= home, the reviews) · Discover · logo · Trending · Download app. (#/experiences has no link: Eric took it back out.)
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;
  const view = document.getElementById('view');
  const layer = document.getElementById('layer');
  // 12-09: a reload starts at the TOP, not where the browser last was (it restores scroll by default)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  // 12-22: pageshow waits for every image, so it could throw you back up mid-scroll; once you've touched the page it leaves you alone
  let touched = false;
  ['wheel', 'pointerdown', 'keydown', 'touchstart'].forEach(t => addEventListener(t, () => { touched = true; }, { once: true, passive: true, capture: true }));
  addEventListener('pageshow', () => { if (!touched) window.scrollTo(0, 0); });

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
    SD.visit = page === 'experiences' ? SD.visitOf(arg) : null;   // trying one out = the home page in its theme (themes.js)
    if (SD.visit) page = 'home';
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
    if (k === 'write') SD.openWrite();   // logged out: the popup opens LOCKED (lockWrite)
    else if (k === 'login') openLogin();
    else if (k === 'mode') { const L = document.documentElement.dataset.mode !== 'light'; SD.setMode(L ? 'light' : 'dark'); b.querySelector('.pm-sw').classList.toggle('on', !L); b.setAttribute('aria-checked', String(!L)); }
    else if (k === 'settings') { closePm(); SD.toast('Settings are coming soon'); }
    else if (k === 'import') { closePm(); location.hash = '#/import'; }
    else if (k === 'logout') { SD.setLoggedIn(false); SD.toast('Logged out'); }
    else if (k === 'login-as') { if (b.dataset.auth === 'Eric') seedEric(); SD.setLoggedIn(true); closeLayer(); SD.toast(b.dataset.auth === 'Eric' ? 'Logged in as Eric (developer)' : 'Logged in with ' + b.dataset.auth + ' (mock)'); }
    else if (k === 'activity') { if (SD.openDms) SD.openDms(); else openActivity(); }   // 12-09: Recent activity lives inside Messages (dms.js)
    else if (k === 'toggle') SD.player.toggle();
    else if (k === 'next') SD.player.next();
    else if (k === 'prev') SD.player.prev();
    else if (k === 'mute') SD.player.toggleMute();
    else if (k === 'np-open') { const t = SD.player.current(); if (t && t.key) location.hash = '#/album/' + encodeURIComponent(t.key); }
    else if (k === 'close') closeLayer();
    else if (k === 'signup') { const au = b.dataset.auth; SD.setLoggedIn(true); SD.toast(au ? 'Signed up with ' + (au === 'email' ? 'Email' : au) + ' (mock)' : 'Signed up (mock)'); }
    else if (k === 'dl-soon') SD.toast('The app is coming soon');   // the home deck's Sign up (no accounts yet)
  });

  /* ── account (12-09, MOCK — no real accounts) ──────────────────────────────
     Logged out by default: html.sd-out hides Recent activity + the avatar and shows
     one merged "Log in" pill in their place. Review asks you to log in. Any of the
     Log in choices (or the home deck's quick sign-up) just flips sdweb:in = 1.
     Marketing menu → Account → "Logged in" switches it back and forth for demos. */
  const AUTH_ICO = {
    Google: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"/></svg>',
    Apple: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.2-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.6-1-2.6-4.3zM14 5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z"/></svg>',
    Spotify: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1DB954"/><path fill="none" style="stroke:#111" stroke-width="1.7" stroke-linecap="round" d="M7 9.2c3.4-1 7.2-.7 10.2 1M7.6 12.3c2.8-.8 6-.5 8.5.9M8.2 15.2c2.2-.6 4.6-.4 6.6.7"/></svg>',
    Email: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
  };
  SD.loggedIn = () => !document.documentElement.classList.contains('sd-out');
  if (SD.loggedIn()) SD.who = SD.load('who', null) || undefined;   // who you logged in as, back after a reload
  SD.setLoggedIn = function (v) {
    document.documentElement.classList.toggle('sd-out', !v);
    try { localStorage.setItem('sdweb:in', v ? '1' : '0'); } catch (e) {}
    if (!v) { SD.who = undefined; SD.save('who', null); }
    hideNeed(); closePm();
    if (SD.importer) SD.importer.paint();   // its last button is See your profile / Log in
    document.querySelectorAll('[data-acct]').forEach(t => t.classList.toggle('on', !!v));
    if (!v && /^#\/profile/.test(location.hash)) location.hash = '#/';
    const dkh = document.querySelector('.dk-host'); if (dkh && SD.homeDeck) SD.homeDeck(dkh);   // Sign up ↔ Trending in the home deck
  };
  function openLogin(why) {
    hideNeed();
    const opt = n => `<button type="button" class="li-au li-au--${n.toLowerCase()}" data-act="login-as" data-auth="${n}">${AUTH_ICO[n]}<span>Continue with ${n}</span></button>`;
    openLayer(`
      <div class="dlg li" role="dialog" aria-label="Log in">
        <button type="button" class="dlg-x" data-act="close" aria-label="Close">${ICO.x}</button>
        <h2>${esc(why || 'Log in to Spindeck')}</h2>
        <p>Rate albums, write reviews and see what your friends are spinning.</p>
        <div class="li-list">${['Google', 'Apple', 'Spotify', 'Email'].map(opt).join('')}</div>
        <div class="li-dev"><span>Developer</span><button type="button" class="li-eric" data-act="login-as" data-auth="Eric"><img src="images/rp-07.jpg" alt=""><span>Log in as Eric</span></button></div>
        <div class="li-ft">Prototype — no real accounts; this only switches the site to logged in.</div>
      </div>`, 'layer--center');
  }
  // Review while logged out: a little callout under the Review button
  const need = document.getElementById('tbNeed');
  let needT = 0;
  function hideNeed() { if (!need) return; clearTimeout(needT); need.classList.remove('on'); needT = setTimeout(() => { need.hidden = true; }, 180); }
  function needReview(btn) {
    if (!need) { openLogin('You must log in to review'); return; }
    if (!need.hidden && need.classList.contains('on')) { hideNeed(); return; }
    clearTimeout(needT);
    need.hidden = false;
    const box = need.parentNode.getBoundingClientRect(), r = btn.getBoundingClientRect();
    need.style.setProperty('--ax', Math.max(18, box.right - (r.left + r.width / 2)) + 'px');   // arrow points at the button
    requestAnimationFrame(() => need.classList.add('on'));
    needT = setTimeout(hideNeed, 4000);
  }
  document.addEventListener('click', e => { if (need && !need.hidden && !e.target.closest('.tb-need, .tb-write')) hideNeed(); });
  addEventListener('hashchange', hideNeed);
  // the demo switch, at the bottom of the Marketing menu (themes.js + rain.js build it after this file)
  setTimeout(() => {
    const menu = document.querySelector('.mkb-menu');
    if (!menu) return;
    menu.insertAdjacentHTML('beforeend', `<div class="mkb-sep"></div><div class="mkb-h">Account</div>
      <button type="button" class="mkb-tog${SD.loggedIn() ? ' on' : ''}" data-acct><span class="mkb-t"><b>Logged in</b><span>mock — no real accounts</span></span><span class="mkb-sw-t" aria-hidden="true"></span></button>`);
    menu.querySelector('[data-acct]').addEventListener('click', e => { e.stopPropagation(); SD.setLoggedIn(!SD.loggedIn()); });
  }, 0);

  /* ── the avatar menu (12-09, Eric: "the profile button shouldn't go straight to the profile —
     a dropdown with your favorites, listened, listen later and reviews, your profile numbers and
     review score, and the interactions on your reviews in total as a sort of currency") ───── */
  const me = document.querySelector('.tb-me');
  let pm = null;
  function closePm() { if (!pm) return; const el = pm; pm = null; el.classList.remove('on'); me && me.setAttribute('aria-expanded', 'false'); setTimeout(() => el.remove(), 180); }
  function openPm() {
    const marks = SD.allMarks().sort((x, y) => y.at - x.at);
    const al = m => SD.album(m.key);
    const pick = f => marks.filter(f).map(al).filter(Boolean);
    const favs = pick(m => m.fav), listened = pick(m => m.listened || m.rating), later = pick(m => m.later);
    const revs = marks.filter(m => m.rating || m.text), rated = marks.filter(m => m.rating);
    const avg = rated.length ? rated.reduce((t, m) => t + m.rating, 0) / rated.length : 0;
    let likes = 0, cmts = 0;
    revs.forEach(m => { const e = SD.myEngage(m.key); likes += e.likes; cmts += e.comments; });
    const n = x => x.toLocaleString('en-US');
    const covers = list => list.slice(0, 3).map(a => `<img src="${esc(a.image)}" alt="">`).join('');
    const row = (href, ico, label, count, list) => `<a class="pm-row" href="${href}"><span class="pm-ri">${ico}</span><span class="pm-rl">${label}</span><span class="pm-rc">${covers(list)}</span><b class="pm-rn">${n(count)}</b></a>`;
    const who = SD.username();   // 12-23 (Eric): your username, not "you" (profile.js)
    const light = document.documentElement.dataset.mode === 'light';
    const PI = {
      imp: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
      gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
      moon: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
      help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.3a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.6-2.8 2.6"/><path d="M12 17h.01"/></svg>'
    };
    const el = document.createElement('div');
    el.className = 'pm';
    el.setAttribute('role', 'menu');
    el.innerHTML = `
      <a class="pm-hd" href="#/profile" title="View profile"><img src="images/rp-07.jpg" alt=""><span><b>${esc(who)}</b>
        <i class="pm-int" title="${n(likes)} likes + ${n(cmts)} comments on your reviews"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" style="fill:var(--gold);stroke:none"/><circle cx="20" cy="20" r="4.5" style="fill:var(--panel);stroke:none"/></svg>${n(likes + cmts)} interactions</i></span>${ICO.arrow}</a>
      <nav class="pm-list">
        ${row('#/profile/favorites', ICO.heart, 'Favorites', favs.length, favs)}
        ${row('#/profile/listened', ICO.ear, 'Listened', listened.length, listened)}
        ${row('#/profile/later', ICO.clock, 'Listen later', later.length, later)}
        ${row('#/reviews/yours', ICO.pen, 'Your reviews', revs.length, revs.map(al).filter(Boolean))}
      </nav>
      <div class="pm-list">
        <button type="button" class="pm-row" data-act="import"><span class="pm-ri">${PI.imp}</span><span class="pm-rl">Import music</span></button>
        <button type="button" class="pm-row" data-act="settings"><span class="pm-ri">${PI.gear}</span><span class="pm-rl">Settings</span></button>
        <button type="button" class="pm-row" data-act="mode" role="switch" aria-checked="${!light}"><span class="pm-ri">${PI.moon}</span><span class="pm-rl">Dark mode</span><i class="pm-sw${light ? '' : ' on'}" aria-hidden="true"></i></button>
        <a class="pm-row" href="#/contact"><span class="pm-ri">${PI.help}</span><span class="pm-rl">Contact support</span></a>
      </div>
      <button type="button" class="pm-out" data-act="logout">Log out</button>`;
    me.parentNode.appendChild(el);
    pm = el;
    me.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => el.classList.add('on'));
  }
  if (me) {
    me.setAttribute('aria-haspopup', 'true');
    me.addEventListener('click', e => { e.preventDefault(); if (pm) closePm(); else openPm(); });
  }
  document.addEventListener('click', e => { if (pm && !e.target.closest('.pm, .tb-me')) closePm(); if (pm && e.target.closest('.pm a')) closePm(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePm(); });
  addEventListener('hashchange', closePm);

  // Dark / light (12-09, first pass: the palette vars flip; marketing themes keep their own colours)
  SD.setMode = function (m) {
    if (m === 'light') document.documentElement.dataset.mode = 'light'; else delete document.documentElement.dataset.mode;
    try { localStorage.setItem('sdweb:mode', m); } catch (e) {}
  };
  /* "Log in as Eric" (developer): if this browser has (almost) no marks yet, fill in a demo account —
     ~36 albums off the shelf: listened, rated, ~14 written reviews, favourites, a listen-later pile. */
  function seedEric() {
    SD.who = 'Eric'; SD.save('who', 'Eric');   // remembered with the login (12-15)
    if (SD.allMarks().length >= 5) return;
    const TXT = ['Front to back without skipping once. The production still sounds ahead of its time.',
      'Took me three listens to get it and now I can’t stop. The back half is where it really opens up.',
      'A couple of filler tracks, but the highs are some of the best things they’ve done.',
      'Perfect late-night album. Headphones, lights off, the whole thing.',
      'I wanted to love it more than I did. Great sound, but it never quite lands an emotional punch.',
      'The sequencing on this is unreal — every transition feels planned.',
      'Comfort album. I’ve had this on repeat every winter for years.',
      'Gorgeous textures, and the closer is one of my favourite songs ever.'];
    const shelf = SD.archive.slice().sort((x, y) => SD.hash(x.key, 'eric') - SD.hash(y.key, 'eric')).slice(0, 44);
    shelf.forEach((a, i) => {
      if (i >= 36) { SD.setMark(a, { later: true }); return; }
      const h = SD.hash(a.key, 'eric-r');
      const rating = i < 30 ? Math.max(2, Math.min(5, 2.5 + (h % 6) * 0.5)) : 0;
      SD.setMark(a, { listened: true, rating, text: i < 14 ? TXT[h % TXT.length] : '', fav: i % 5 === 0 && rating >= 4, later: false });
    });
  }

  /* ── layer (dialogs + the activity panel) ──────────────────────────────── */
  function openLayer(html, cls) {
    layer.className = 'layer ' + (cls || '');
    layer.innerHTML = `<div class="layer-scrim" data-act="close"></div>${html}`;
    layer.hidden = false;
    requestAnimationFrame(() => layer.classList.add('open'));
  }
  SD.openLayer = (h, c) => openLayer(h, c); SD.closeLayer = () => closeLayer();
  function closeLayer() {
    if (layer.hidden) return;
    layer.classList.remove('open');
    setTimeout(() => { if (!layer.classList.contains('open')) { layer.hidden = true; layer.innerHTML = ''; } }, 220);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeLayer(); closeSearch(); } });

  /* ── search ────────────────────────────────────────────────────────────── */
  const input = document.getElementById('search');
  const box = document.getElementById('searchResults');
  let sTimer = 0, sFit = 0, sToken = 0, sItems = [], sSel = -1;
  // 12-23 (Eric: "disjointed as well"): the field and its results are ONE panel (.sr sits behind the field and grows
  // down from it by --qh), like the homepage search. While Deezer is still looking it may grow but not shrink
  const sWrap = input.closest('.tb-search');
  function closeSearch() { clearTimeout(sTimer); sToken++; sSel = -1; sWrap.classList.remove('is-open'); sWrap.style.setProperty('--qh', '0px'); }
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
    const was = sWrap.classList.contains('is-open') ? parseFloat(sWrap.style.getPropertyValue('--qh')) || 0 : 0;
    box.innerHTML = `<div class="sr-sc"><div class="sr-in">${html}</div></div>`;
    const h = Math.min(box.querySelector('.sr-in').offsetHeight, innerHeight * .7, 580);
    sWrap.style.setProperty('--qh', (dz ? h : Math.max(was, h)) + 'px');
    sWrap.classList.add('is-open');
    clearTimeout(sFit);
    if (!dz && was > h) sFit = setTimeout(() => { if (sWrap.classList.contains('is-open')) sWrap.style.setProperty('--qh', h + 'px'); }, 900);   // slow connection: don't sit on an empty panel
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

  /* ── write a review — THE APP'S LOG SHEET, on desktop (12-09 round 3, Eric: "the vinyl cd review system for
     the website and mobile should be the same … song reference and lyric reference is required … fav / listened /
     listen later shouldn't be checkboxes, they should be over the review box"). Ported from csharpdeveloper's
     ensureLogSheet / openLogSheet:
       · THE VINYL CONTROL: a TAP cycles the record it lands on, empty → half → full → empty (reads that disc's own
         state, so only disc 1 clears the score); a press that travels past TAP_SLOP becomes a SLIDE that reads
         halves off the pointer (left half of a record = the half); sliding off the left clears; the number above
         follows live; ←/→ by a half, Home/End, Delete. Same gesture on every song row.
       · Listened · Listen later · Favorite = the app's toggle row (icon + word, coloured when on), above the box.
       · REFERENCE LYRICS / REFERENCE A SONG over the box: the album's Deezer tracklist as chips; in lyrics mode a
         chip loads that song's lines (LRCLIB) and a tapped line goes in as “line” between two U+2063; in song mode
         a chip goes in as its title between two U+2062. A backdrop behind the see-through textarea paints them
         (amber lyric / orange-red song), the same markers SD.lyricHl colours everywhere reviews render.
       · SONGS (optional): every track with a heart (song favourite) and its own discs; only rated songs are kept
         (mark.songs = { title: rating }).
     Your marks: SD.setMark(a, { rating, text, listened, later, fav, songs }). */
  const LOG_ICO = {
    ear: '<svg viewBox="0 0 24 24"><path d="M6 15V11a6 6 0 0 1 12 0v4"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    quote: '<svg viewBox="0 0 24 24"><path d="M7 7h4v4c0 3-1.5 5-4 6M14 7h4v4c0 3-1.5 5-4 6"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/></svg>'
  };
  const TAP_SLOP = 6;
  const tapValue = (n, cur) => (cur >= n ? n - 1 : cur === n - 0.5 ? n : n - 0.5);
  const discsHtml = (v, cls) => `<span class="discs lg-track ${cls || ''}" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${v}">${[1, 2, 3, 4, 5].map(i => `<i class="disc ${v >= i ? 'full' : v >= i - 0.5 ? 'half' : 'off'}"></i>`).join('')}</span>`;
  const paintDiscs = (tr, v) => { tr.querySelectorAll('.disc').forEach((d, i) => { d.className = 'disc ' + (v >= i + 1 ? 'full' : v >= i + 0.5 ? 'half' : 'off'); }); tr.setAttribute('aria-valuenow', v); };
  // the gesture, on one .lg-track: get() → current value, live(v) paints while you act, set(v) commits on release
  function bindRater(tr, get, live, set) {
    const at = x => { const r = tr.getBoundingClientRect(); return { r, cell: r.width / 5, x: x - r.left }; };
    const disc = x => { const g = at(x); return Math.max(1, Math.min(5, Math.floor(g.x / g.cell) + 1)); };
    const slide = x => { const g = at(x); if (g.x < -8) return 0; const i = Math.max(0, Math.min(4, Math.floor(g.x / g.cell))); return Math.min(5, i + ((g.x - i * g.cell) < g.cell / 2 ? 0.5 : 1)); };
    let down = null;
    tr.addEventListener('pointerdown', e => {
      e.preventDefault(); try { tr.setPointerCapture(e.pointerId); } catch (x) {}
      const v = tapValue(disc(e.clientX), get());
      down = { x0: e.clientX, last: v, slid: false }; tr.classList.add('is-rating'); live(v);
    });
    tr.addEventListener('pointermove', e => {
      if (!down) return;
      if (!down.slid && Math.abs(e.clientX - down.x0) < TAP_SLOP) return;
      down.slid = true; const v = slide(e.clientX);
      if (v !== down.last) { down.last = v; live(v); }
    });
    tr.addEventListener('pointerup', () => { if (!down) return; const v = down.last; down = null; tr.classList.remove('is-rating'); set(v); });
    tr.addEventListener('pointercancel', () => { if (!down) return; down = null; tr.classList.remove('is-rating'); live(get()); });
    tr.addEventListener('keydown', e => {
      const c = get(); let v = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v = Math.min(5, c + 0.5);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v = Math.max(0, c - 0.5);
      if (e.key === 'Home') v = 0.5; if (e.key === 'End') v = 5;
      if (e.key === 'Delete' || e.key === 'Backspace') v = 0;
      if (v === null) return; e.preventDefault(); live(v); set(v);
    });
  }
  const LYR_LINES = new Map();   // "artist::title" → lines | Promise
  function songLines(artist, title) {
    const k = artist + '::' + title;
    if (LYR_LINES.has(k)) return Promise.resolve(LYR_LINES.get(k));
    const p = (SD.lrclib ? SD.lrclib(artist, title) : Promise.resolve(null)).then(l => { LYR_LINES.set(k, l || []); return l || []; });
    LYR_LINES.set(k, p); return p;
  }
  SD.openWrite = function (a) {
    if (!a) { openPicker(); lockWrite(); return; }
    const m = SD.mark(a.key);
    const S = { rating: m.rating || 0, text: m.text || '', listened: m.listened != null ? !!m.listened : !m.at, later: !!m.later, fav: !!m.fav, songs: Object.assign({}, m.songs || {}) };
    const posted = !!(m.rating || m.text);
    const num = v => v ? SD.num(v) : '0.0';
    openLayer(`
      <div class="dlg wr lg" role="dialog" aria-label="Review ${esc(a.album)}">
        <button type="button" class="dlg-x" data-act="close" aria-label="Close">${ICO.x}</button>
        <div class="wr-rec lg-rec"><img src="${esc(a.image)}" alt=""><div><b>${esc(a.album)}</b><span>${esc(a.artist)}${a.year ? ' · ' + a.year : ''}</span></div></div>
        <div class="lg-rate">
          <div class="lg-num${S.rating ? '' : ' is-blank'}">${num(S.rating)}</div>
          ${discsHtml(S.rating, 'is-mine lg-main')}
          <div class="wr-hint">Tap a record: half → full → empty · drag across to slide</div>
        </div>
        <div class="lg-opts">
          <button type="button" class="lg-opt lg-opt--fav${S.fav ? ' on' : ''}" data-k="fav">${LOG_ICO.heart}<span>Favorite</span></button>
          <button type="button" class="lg-opt lg-opt--later${S.later ? ' on' : ''}" data-k="later">${LOG_ICO.clock}<span>Listen later</span></button>
          <button type="button" class="lg-opt lg-opt--listened${S.listened ? ' on' : ''}" data-k="listened">${LOG_ICO.ear}<span>Listened</span></button>
        </div>
        <div class="lg-refs">
          <button type="button" class="lg-ref" data-ref="lyric">${LOG_ICO.quote}<span>Reference lyrics</span></button>
          <button type="button" class="lg-ref" data-ref="song">${LOG_ICO.note}<span>Reference a song</span></button>
        </div>
        <div class="lg-panel" hidden>
          <div class="lg-chips"></div>
          <div class="lg-lines"></div>
        </div>
        <div class="lg-box"><div class="lg-hl" aria-hidden="true"></div><textarea class="wr-text lg-text" placeholder="Write a review…" maxlength="6000">${esc(S.text)}</textarea></div>
        <div class="lg-songs"><div class="lg-songs-hd">Songs <span>optional · only rated songs get logged</span></div><div class="lg-songs-list"><div class="lg-msg">Loading the tracklist…</div></div></div>
        <div class="wr-ft">
          ${posted ? `<button type="button" class="btn btn-ghost lg-del" data-wr="delete" title="Delete review">${LOG_ICO.trash}<span>Delete</span></button>` : '<span></span>'}
          <button type="button" class="btn btn-play" data-wr="save">Post review</button>
        </div>
      </div>`, 'layer--center');
    const dlg = layer.querySelector('.lg');
    const ta = dlg.querySelector('.lg-text'), hl = dlg.querySelector('.lg-hl'), panel = dlg.querySelector('.lg-panel');
    // the textarea's twin underneath: the same words, references coloured
    const paintHl = () => { hl.innerHTML = SD.lyricHl(esc(ta.value)) + '\n'; hl.scrollTop = ta.scrollTop; };
    ta.addEventListener('input', () => { S.text = ta.value; paintHl(); });
    ta.addEventListener('scroll', () => { hl.scrollTop = ta.scrollTop; });
    paintHl();
    // the album rating
    const main = dlg.querySelector('.lg-main'), big = dlg.querySelector('.lg-num');
    const liveMain = v => { paintDiscs(main, v); big.innerHTML = num(v); big.classList.toggle('is-blank', !v); };
    bindRater(main, () => S.rating, liveMain, v => { S.rating = v; liveMain(v); if (v && !S.listened) { S.listened = true; dlg.querySelector('[data-k="listened"]').classList.add('on'); } });
    // toggles
    dlg.querySelector('.lg-opts').addEventListener('click', e => {
      const b = e.target.closest('.lg-opt'); if (!b) return;
      S[b.dataset.k] = !S[b.dataset.k]; b.classList.toggle('on', S[b.dataset.k]);
    });
    // references
    let mode = '', tracks = null, pick = -1;
    const insert = s => {
      const p0 = ta.selectionStart != null && document.activeElement === ta ? ta.selectionStart : ta.value.length, p1 = document.activeElement === ta ? ta.selectionEnd : p0;
      const before = ta.value.slice(0, p0), pad = before && !/\s$/.test(before) ? ' ' : '';
      ta.value = before + pad + s + ' ' + ta.value.slice(p1);
      const at = (before + pad + s + ' ').length; ta.focus(); ta.setSelectionRange(at, at);
      S.text = ta.value; paintHl();
    };
    const paintPanel = () => {
      const chips = panel.querySelector('.lg-chips'), lines = panel.querySelector('.lg-lines');
      if (!tracks) { chips.innerHTML = '<div class="lg-msg">Finding the tracklist…</div>'; lines.innerHTML = ''; return; }
      if (!tracks.length) { chips.innerHTML = '<div class="lg-msg">No tracklist found for this one.</div>'; lines.innerHTML = ''; return; }
      chips.innerHTML = tracks.map((t, i) => `<button type="button" class="lg-chip${mode === 'lyric' && i === pick ? ' on' : ''}" data-i="${i}">${esc(t.title)}</button>`).join('');
      if (mode !== 'lyric') { lines.innerHTML = ''; return; }
      if (pick < 0) { lines.innerHTML = ''; return; }
      const t = tracks[pick];
      lines.innerHTML = '<div class="lg-msg">Looking up the lyrics…</div>';
      songLines(t.artist || a.artist, t.title).then(ls => {
        if (mode !== 'lyric' || tracks[pick] !== t) return;
        lines.innerHTML = ls.length ? ls.map(l => `<button type="button" class="lg-line">${esc(l)}</button>`).join('') : '<div class="lg-msg">No lyrics found for this song.</div>';
      });
    };
    dlg.querySelector('.lg-refs').addEventListener('click', e => {
      const b = e.target.closest('.lg-ref'); if (!b) return;
      const m2 = b.dataset.ref;
      mode = mode === m2 ? '' : m2; pick = -1;
      dlg.querySelectorAll('.lg-ref').forEach(x => x.classList.toggle('on', x.dataset.ref === mode));
      panel.hidden = !mode;
      if (mode) paintPanel();
    });
    panel.addEventListener('mousedown', e => e.preventDefault());   // keep the caret in the box
    panel.addEventListener('click', e => {
      const c = e.target.closest('.lg-chip');
      if (c) { const t = tracks[+c.dataset.i]; if (mode === 'song') insert('⁢' + t.title + '⁢'); else { pick = +c.dataset.i; paintPanel(); } return; }
      const l = e.target.closest('.lg-line');
      if (l) { insert('⁣“' + l.textContent + '”⁣'); l.classList.add('is-used'); }
    });
    // songs
    const list = dlg.querySelector('.lg-songs-list');
    SD.tracks(a).then(ts => {
      tracks = (ts || []).slice().sort((x, y) => x.pos - y.pos);
      if (mode) paintPanel();
      if (!dlg.isConnected) return;
      if (!tracks.length) { list.innerHTML = '<div class="lg-msg">No tracklist for this one.</div>'; return; }
      // 12-15 (Eric: "like mobile"): number · title · length · favourite · comments · discs — the app's row
      // (no score number, the discs say it), plus the song's length on desktop. The bubble opens the song's
      // thread under the row (the same thread as Discover / the album page: SD.songComments).
      const likesOf = t => Math.max(3, Math.round((t.rank || 0) / 240));
      list.innerHTML = tracks.map((t, i) => {
        const r = S.songs[t.title] || 0, fav = !!SD.songFavs[a.key + '::' + t.id], nc = SD.songCmtCount(a, t);
        // the song's like count — the same seeded number Discover / the album page show (swipe.js trackRows)
        return `<div class="lg-song${r ? ' is-logged' : ''}" data-i="${i}"><span class="lg-sn">${t.pos}</span><span class="lg-st">${esc(t.title)}</span>
          <span class="lg-sd">${SD.fmtT(t.dur)}</span>
          <button type="button" class="lg-sfav${fav ? ' on' : ''}" aria-label="Favourite ${esc(t.title)}">${LOG_ICO.heart}<span>${SD.fmtN(likesOf(t) + (fav ? 1 : 0))}</span></button>
          <button type="button" class="lg-scmt" aria-expanded="false" aria-label="Comments on ${esc(t.title)}">${ICO.chat}<span>${nc || ''}</span></button>
          ${discsHtml(r, 'is-mine lg-strack')}</div>`;
      }).join('');
      list.querySelectorAll('.lg-song').forEach(row => {
        const t = tracks[+row.dataset.i], tr = row.querySelector('.lg-strack');
        const live = v => { paintDiscs(tr, v); row.classList.toggle('is-logged', !!v); };
        bindRater(tr, () => S.songs[t.title] || 0, live, v => { if (v) S.songs[t.title] = v; else delete S.songs[t.title]; live(v); });
        row.querySelector('.lg-sfav').addEventListener('click', e => { const on = SD.toggleSongFav(a, t), b = e.currentTarget; b.classList.toggle('on', on); b.querySelector('span').textContent = SD.fmtN(likesOf(t) + (on ? 1 : 0)); });
        row.querySelector('.lg-scmt').addEventListener('click', e => {
          const btn = e.currentTarget, nx = row.nextElementSibling, was = nx && nx.classList.contains('lg-thread');
          list.querySelectorAll('.lg-thread').forEach(x => x.remove());
          list.querySelectorAll('.lg-scmt.open').forEach(x => { x.classList.remove('open'); x.setAttribute('aria-expanded', 'false'); });
          if (was) return;
          const th = document.createElement('div');
          th.className = 'tl-thread lg-thread';
          th.innerHTML = `<form class="tl-compose"><img src="images/rp-07.jpg" alt=""><input type="text" placeholder="Comment on ${esc(t.title)}…" maxlength="400"><button type="submit">Post</button></form><ul class="tl-cl"></ul>`;
          const paint = () => { const cs = SD.songComments(a, t); th.querySelector('.tl-cl').innerHTML = cs.length ? cs.slice().reverse().map(SD.cmtHtml).join('') : '<li class="empty">No comments on this song yet. Start it.</li>'; btn.querySelector('span').textContent = cs.length || ''; };
          row.after(th); paint();
          th.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); const inp = ev.target.querySelector('input'), v = inp.value.trim(); if (!v) return; SD.addSongComment(a, t, v); inp.value = ''; paint(); });
          btn.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
          th.querySelector('input').focus({ preventScroll: true });
          th.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      });
    });
    // post / delete
    dlg.addEventListener('click', e => {
      const b = e.target.closest('[data-wr]'); if (!b) return;
      if (b.dataset.wr === 'delete') { SD.setMark(a, { rating: 0, text: '', songs: {} }); closeLayer(); SD.toast('Review deleted'); route(); return; }
      SD.setMark(a, { rating: S.rating, text: ta.value.trim(), listened: S.listened, fav: S.fav, later: S.later, songs: S.songs });
      closeLayer();
      SD.toast(S.rating || ta.value.trim() ? 'Review posted' : 'Saved');
      if (document.body.dataset.page !== 'discover') route();
    });
    if (!lockWrite()) setTimeout(() => ta.focus(), 60);
  };

  // 12-09 (Eric: "the you must log in to review — over the review popup that usually comes out"): logged out,
  // the review popup opens as usual but LOCKED — its contents dimmed + blurred under a "You must log in to
  // review" card with a Log in button (→ the Log in dialog). Returns true when it locked.
  function lockWrite() {
    if (SD.loggedIn()) return false;
    const d = layer.querySelector('.dlg'); if (!d) return false;
    d.classList.add('is-locked');
    d.insertAdjacentHTML('beforeend', `<div class="wr-lock"><div class="wr-lock-in"><b>You must log in to review</b><p>Log in to rate albums, write reviews and keep your lists.</p><button type="button" class="btn btn-play" data-act="login">Log in</button></div></div>`);
    return true;
  }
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
    setTimeout(() => { if (SD.loggedIn()) q.focus(); }, 60);
  }

  /* ── share: a link to the album (or the review) ────────────────────────── */
  SD.share = (a, r) => SD.shareLink(r ? '#/review/' + encodeURIComponent(r.id) : SD.albumHref(a));
  SD.shareLink = function (hash) {
    const url = location.href.split('#')[0] + hash;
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

  /* ── go ────────────────────────────────────────────────────────────────── */
  route();
})();
