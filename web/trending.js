/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — TRENDING. The tabs on top (Popular / Vibe / Genre / Decade,
   then big words, then their subs: web/picks.js) steer the WHOLE PAGE (12-23,
   Eric): every section under them is that pick's own.
     Looking around changes nothing (as on Discover): a tab, a vibe or a genre only
     opens its list; All, a sub, a decade or Popular is what turns the page.
     New Releases = Deezer's editors for a whole genre, else the pick's albums
       from the last two years (hidden when it has under 4, so in the old decades)
     Highest rated = the pick's best · Friends are listening = your friends'
       ratings on its albums · Staff picks = our own shelf's albums in it first,
       a new handful each week · Oldies = its albums from 20+ years ago
     Every row goes round (carousel below): hold and drag, the arrows, a sideways
     wheel. The first and last album in view are faded.
     Events = festivals for that sound (web/events.js), a plain text listing
   ⚠ MOCK: friends' ratings outside FRIEND_ACTIVITY and the scores of Deezer
   albums are seeded; event months are usual seasons.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;
  const url = s => esc(String(s || '').replace(/'/g, '%27'));
  const RAIL = 18;
  const PICKS = SD.picks, AT = { tab: 'Popular', w: '', sub: '' };   // what the page shows; kept while the site is open, so Back lands on it
  /* A row that goes round: its albums between two copies of themselves in a clipped box; scrollLeft jumps a whole set when it nears an end. Rests on whole
     albums, starting one back, so the row's first album is the first one that isn't faded. Too few to fill it = a plain centred row. */
  function carousel(rail) {
    const row = rail.querySelector('.rail-row'), nav = rail.querySelector('.rail-nav');
    if (!row || !nav || !row.querySelector('a.tile-art')) return null;
    const own = [...row.children];
    let n = 0, step = 0, W = 0, pos = 0, to = 0, raf = 0, last = 0, loop = false;
    const put = () => { const k = pos < 0 ? W : pos > 2 * W ? -W : 0; pos += k; to += k; row.scrollLeft = pos; };
    const run = t => {
      raf = 0;
      if (!row.isConnected) return;
      const dt = Math.min(50, t - last); last = t;
      pos += (to - pos) * (matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt / 120));
      if (Math.abs(to - pos) < .4) pos = to; else raf = requestAnimationFrame(run);
      put();
    };
    const glide = x => { to = Math.round(x / step) * step; if (!raf) { last = performance.now(); raf = requestAnimationFrame(run); } };
    const still = () => { cancelAnimationFrame(raf); raf = 0; to = pos; };
    const size = () => {
      const at = step ? Math.round(pos / step) : own.length - 1;
      n = +getComputedStyle(row).getPropertyValue('--n') || 7;
      const on = own.length >= n;
      if (on !== loop) {
        loop = on; rail.classList.toggle('is-loop', on); nav.hidden = !on;
        [...row.children].forEach(x => { if (own.indexOf(x) < 0) x.remove(); });
        if (on) [0, 1].forEach(end => own.forEach(x => { const c = x.cloneNode(true); c.setAttribute('aria-hidden', 'true'); [c, ...c.querySelectorAll('a, button')].forEach(e => { e.tabIndex = -1; }); if (end) row.appendChild(c); else row.insertBefore(c, own[0]); }));
      }
      if (!on) { nav.hidden = true; return; }
      step = row.children[1].getBoundingClientRect().left - row.children[0].getBoundingClientRect().left; W = step * own.length;
      still(); pos = to = at * step; put();
    };
    nav.querySelectorAll('[data-scroll]').forEach(b => {   // ours, not the site's plain scroll
      const d = +b.dataset.scroll; b.removeAttribute('data-scroll');
      b.addEventListener('click', () => glide(to + d * Math.max(1, n - 2) * step));
    });
    // hold and drag; a throw carries on, then settles on an album
    let id = null, x0 = 0, px = 0, v = 0, vt = 0, moved = false;
    row.addEventListener('pointerdown', e => { if (!loop || e.button) return; id = e.pointerId; x0 = px = e.clientX; v = 0; vt = e.timeStamp; moved = false; still(); });
    row.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      if (!moved) { if (Math.abs(e.clientX - x0) < 6) return; moved = true; px = e.clientX; row.setPointerCapture(id); row.classList.add('is-held'); }
      const dx = e.clientX - px, dt = Math.max(1, e.timeStamp - vt);
      v = v * .6 + dx / dt * .4; px = e.clientX; vt = e.timeStamp; pos -= dx; to = pos; put();
    });
    const drop = e => { if (e.pointerId !== id) return; id = null; row.classList.remove('is-held'); glide(moved && e.timeStamp - vt < 80 ? pos - v * 320 : pos); };
    row.addEventListener('pointerup', drop); row.addEventListener('pointercancel', drop);
    row.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);   // a drag isn't a click
    row.addEventListener('dragstart', e => e.preventDefault());
    let wt = 0;
    row.addEventListener('wheel', e => { if (!loop || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); still(); pos += e.deltaX; to = pos; put(); clearTimeout(wt); wt = setTimeout(() => glide(pos), 140); }, { passive: false });
    // the row keeps its own place: anything else that scrolls it (a layout that collapses for a moment, the browser's focus scroll) is put back
    row.addEventListener('scroll', () => { if (loop && !raf && Math.abs(row.scrollLeft - pos) > 2) put(); });
    row.addEventListener('focusin', e => {   // tabbing to an album that's faded or out of view brings it in
      const i = own.indexOf(e.target.closest('.tile'));
      if (!loop || i < 0 || !e.target.matches(':focus-visible')) return;
      const L = own.length, at = ((i - Math.round(to / step)) % L + L) % L;
      const d = (L + i - at) * step - to; pos += d; to += d; put();   // same picture, but with the real album on screen rather than its copy
      if (at < 1 || at > n - 2) glide(to + (at - 1) * step);
    });
    size();
    return size;
  }

  SD.pages.trending = function (view) {
    const A = SD.archive.filter(a => a.image), logs = a => a.reviewCount || 0;
    const byRate = l => l.slice().sort((x, y) => (y.rating - x.rating) || (logs(y) - logs(x)));
    // cover + album name → the album, artist name → the artist (so not SD.coverTile, which is one link)
    const tile = (a, art, who, score) => `
      <div class="tile"><a class="tile-art" href="${SD.albumHref(a)}" tabindex="-1" aria-label="${esc(a.album)}"><img src="${esc(a.image)}" alt="" loading="lazy">${art}</a>
        <a class="tile-t" href="${SD.albumHref(a)}">${esc(a.album)}</a><a class="tile-a" href="${SD.artistHref(a.artist)}">${esc(a.artist)}</a>${who}
        ${score ? `<span class="tile-s">${SD.num(score)}${SD.discs(score)}</span>` : ''}</div>`;
    const tiles = l => l.map(a => tile(a, `<button type="button" class="tile-play" data-playalbum="${esc(a.key)}" aria-label="Preview ${esc(a.album)}">${ICO.play}</button>`, '', a.rating)).join('');
    const friendTile = x => tile(x.a, `<img class="tile-face" src="${SD.face(x.user)}" alt="">`, `<span class="tile-a"><b>${esc(x.user)}</b> rated</span>`, x.rating);
    const BLANK = '<span class="tile"><span class="tile-art"></span><span class="tile-t">&nbsp;</span><span class="tile-a">&nbsp;</span></span>'.repeat(8);
    const TITLES = ['New Releases', 'Highest rated', 'Friends are listening', 'Staff picks', 'Oldies'];

    view.innerHTML = `
      <div class="xp at td">
        <h1 class="td-h1">Trending</h1>
        <section class="rail tf" aria-label="Find albums by vibe, genre or decade">
          <div class="tf-tabs">${PICKS.tabs.map(t => `<button type="button" class="tf-tab" data-tab="${t}">${t}</button>`).join('')}</div>
          <div class="tf-pick"><div class="tf-fold" data-f="words"><div><div class="tf-words"></div></div></div><div class="tf-fold" data-f="subs"><div><div class="tf-subs"></div></div></div></div>
        </section>
        <div class="xp-rails" aria-live="polite">${TITLES.slice(0, 3).map(t => SD.rail(t, '', BLANK)).join('')}</div>
      </div>`;
    const root = view.querySelector('.xp'), $ = s => root.querySelector(s);
    const live = fn => v => { if (root.isConnected) fn(v); };

    // ── the picker
    const page = $('.xp-rails'), words = $('.tf-words'), subs = $('.tf-subs');
    const fold = (n, on) => $(`[data-f="${n}"]`).classList.toggle('is-open', on);
    const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
    let turn = 0, tab = AT.tab, word = AT.w;   // tab, word = where you're looking, not yet what's shown
    const lit = () => {
      root.querySelectorAll('.tf-tab').forEach(b => press(b, b.dataset.tab === tab));
      words.querySelectorAll('button').forEach(b => press(b, b.dataset.w === word));
      subs.querySelectorAll('button').forEach(b => press(b, AT.tab === tab && AT.w === word && b.dataset.s === AT.sub));
    };
    // ── the page for a pick
    const eventsHtml = l => !l.length ? '' : `<section class="rail td-ev"><div class="rail-hd"><div><h2>${esc(AT.tab === 'Decade' ? 'Events' : (AT.sub || AT.w || 'Popular') + ' events')}</h2></div></div>
      <table><thead><tr><th scope="col">When</th><th scope="col">Event</th><th scope="col">Where</th><th scope="col">Sound</th></tr></thead>
      <tbody>${l.map(e => `<tr><td class="ev-d">${e.mon} <span>${e.year}</span></td><th scope="row">${esc(e.name)}<small>${esc(e.tag)}</small></th><td class="ev-w">${esc(e.where)}</td><td class="ev-g">${esc(e.g.join(', '))}</td></tr>`).join('')}</tbody></table></section>`;
    // → [the page, a function that makes the Oldies row once those albums are in]
    function sections(pool, fresh) {
      const all = AT.tab === 'Popular', used = new Set();
      // n albums, the ones no row above shows first; a small scene repeats a few rather than leave a short row
      const take = (l, n) => { const x = l.filter(a => !used.has(a.key)), out = x.concat(l.filter(a => used.has(a.key)).slice(0, Math.max(0, 10 - x.length))).slice(0, n); out.forEach(a => used.add(a.key)); return out; };
      const neu = take(fresh, 14), best = byRate(take(byRate(all ? A : pool), 14));
      let fr = [];
      if (all) fr = (window.FRIEND_ACTIVITY || []).map(f => ({ user: f.user, rating: f.rating, a: A.find(x => SD.norm(x.album) === SD.norm(f.album)) })).filter(x => x.a);
      else {   // a different friend each time, as far as they go
        const n = {}, can = pool.filter(a => SD.friendsOn(a).some(f => f.rating));
        fr = take(can, 12).map(a => { const f = SD.friendsOn(a).filter(x => x.rating).sort((x, y) => (n[x.user] || 0) - (n[y.user] || 0))[0]; n[f.user] = (n[f.user] || 0) + 1; return { user: f.user, rating: f.rating, a }; });
      }
      // ⚠ MOCK until someone picks them: our shelf's albums in this pick, then the rest of it, reshuffled every week
      const wk = SD.rand('staff' + Math.floor(Date.now() / 6048e5) + AT.tab + AT.w + AT.sub);
      const staff = take((all ? A : pool).map(a => [wk() + (a._dz ? 1 : 0), a]).sort((x, y) => x[0] - y[0]).map(x => x[1]), 12);
      const rnd = SD.rand('old' + new Date().toDateString() + AT.tab + AT.w);   // a different handful each day
      const oldies = old => { const l = take(old.map(a => [rnd(), a]).sort((x, y) => x[0] - y[0]).map(x => x[1]), RAIL); return rail(4, l, tiles(l)); };
      const rail = (i, l, html) => l.length < 4 ? '' : SD.rail(TITLES[i], '', html);
      return [rail(0, neu, tiles(neu)) + rail(1, best, tiles(best)) + rail(2, fr, fr.map(friendTile).join('')) + rail(3, staff, tiles(staff)) + `<div data-old>${SD.rail(TITLES[4], '', BLANK)}</div>` + eventsHtml(SD.eventsFor(AT.tab, AT.w, AT.sub)), oldies];
    }
    const fill = () => {
      const my = ++turn, at = [AT.tab, AT.w, AT.sub];
      page.classList.add('is-out');   // the old page stays, dimmed, until the new one is here
      Promise.all([PICKS.albums(...at).then(pool => PICKS.fresh(...at, pool).then(f => [pool, f])), new Promise(r => setTimeout(r, 160))]).then(live(([[pool, fresh]]) => {
        if (my !== turn) return;
        const [html, oldies] = pool.length ? sections(pool, fresh) : [];
        page.innerHTML = html || '<p class="tf-none">Couldn’t reach Deezer. Try another one.</p>';
        page.querySelectorAll('.rail').forEach((r, n) => r.querySelectorAll('.tile, tbody tr').forEach((t, i) => t.style.setProperty('--i', Math.min(i, 8) + n * 2)));
        page.classList.remove('is-out'); fit();
        // Oldies looks through more playlists: it lands when it's ready instead of holding the page
        if (oldies) PICKS.old(...at, pool).catch(() => []).then(live(old => { const b = my === turn && $('[data-old]'); if (b) { b.outerHTML = oldies(old); fit(); } }));
      }));
    };
    const btns = (l, k) => l.map(w => `<button type="button" data-${k}="${esc(w)}">${esc(w)}</button>`).join('');
    // the vibe's or genre's subs under it, All first (as the app's genre sheet opens them)
    const dealSubs = () => {
      const l = word ? PICKS.subs(tab, word) : [];
      if (l.length) subs.innerHTML = '<button type="button" data-s="">All</button>' + btns(l, 's');
      fold('subs', !!l.length);
    };
    const look = () => {
      const l = PICKS.words(tab);
      if (l.length) words.innerHTML = btns(l, 'w');   // Popular has none: the old words fold away as they are
      fold('words', !!l.length); dealSubs(); lit();
    };
    const show = (w, sub) => { if (AT.tab === tab && AT.w === w && AT.sub === sub) return; Object.assign(AT, { tab, w, sub }); lit(); fill(); };

    const onDown = () => root.classList.toggle('is-down', scrollY > 24);
    onDown();
    addEventListener('scroll', onDown, { passive: true });
    // every new row starts going round; the ones already going are re-measured
    let rows = new Map();
    const fit = () => { const now = new Map(); root.querySelectorAll('.rail').forEach(r => { const s = rows.get(r); if (s) s(); const c = s || carousel(r); if (c) now.set(r, c); }); rows = now; };
    let rz = 0;
    const onSize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(fit); };
    const ro = new ResizeObserver(onSize); ro.observe(page);   // the rows' own width, whatever changed it
    view._cleanup = () => { removeEventListener('scroll', onDown); ro.disconnect(); };

    look(); fill();

    root.addEventListener('click', e => {
      const t = e.target.closest('.tf-tab'), w = e.target.closest('.tf-words button'), s = e.target.closest('.tf-subs button');
      if (t && t.dataset.tab !== tab) { tab = t.dataset.tab; word = AT.tab === tab ? AT.w : ''; look(); if (tab === 'Popular') show('', ''); }
      else if (w && w.dataset.w !== word) { word = w.dataset.w; dealSubs(); lit(); if (!PICKS.subs(tab, word).length) show(word, ''); }   // a decade has nothing under it
      else if (s) show(word, s.dataset.s);
    });
  };
})();
