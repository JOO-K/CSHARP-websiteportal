/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — core: data, storage, Deezer, colour, reviews, markup bits
   ═══════════════════════════════════════════════════════════════════════════
   The desktop site runs on the same data as csharpdeveloper: web/data.js is a
   straight copy of its data.js (ARCHIVE, ARTIST_IMG, FRIEND_ACTIVITY) and
   web/pools.js carries its review pools. Everything the app gets from Deezer
   (tracklists, 30s previews, search, charts) comes from the same public API
   through JSONP, so the site works from file:// as well as a server.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD = {};

  /* ── small helpers ─────────────────────────────────────────────────────── */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  SD.esc = esc;
  SD.$ = (sel, root) => (root || document).querySelector(sel);
  SD.$$ = (sel, root) => [...(root || document).querySelectorAll(sel)];

  function hash() {
    let h = 7;
    for (let i = 0; i < arguments.length; i++) {
      const p = String(arguments[i]);
      for (let j = 0; j < p.length; j++) h = (h * 131 + p.charCodeAt(j)) & 0x7FFFFFFF;
    }
    return h;
  }
  SD.hash = hash;
  // A seeded 0..1 stream (mulberry32) — `hash % n` is too linear for small n.
  SD.rand = function (seed) {
    let t = hash(seed) >>> 0;
    return function () {
      t = (t + 0x6D2B79F5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  };
  SD.fmtN = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'm' : n >= 1000 ? (n / 1000).toFixed(n >= 1e4 ? 0 : 1).replace('.0', '') + 'k' : String(n | 0);
  SD.fmtT = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  SD.norm = norm;

  /* THE RATING DOT (ratingdot.js in the app): a score's "." is a round dot,
     because DM Sans's period is square at heavy weights. */
  SD.num = function (x, digits) {
    const s = (+x || 0).toFixed(digits == null ? 1 : digits);
    const [a, b] = s.split('.');
    return b == null ? a : `<span class="rn">${a}<i class="rd" aria-hidden="true"></i><span class="rt">.</span>${b}</span>`;
  };

  /* The rating discs (vinyl records, half steps). `rate` makes them buttons. */
  SD.discs = function (r, opts) {
    opts = opts || {};
    let s = '';
    for (let i = 1; i <= 5; i++) {
      const cls = r >= i ? 'full' : r >= i - 0.5 ? 'half' : 'off';
      s += opts.rate
        ? `<button type="button" class="disc ${cls}" data-v="${i}" aria-label="Rate ${i}"></button>`
        : `<i class="disc ${cls}"></i>`;
    }
    return `<span class="discs${opts.rate ? ' discs--rate' : ''}${opts.cls ? ' ' + opts.cls : ''}"${opts.rate ? ` data-rate="${esc(opts.rate)}"` : ''}>${s}</span>`;
  };
  // Which value a click on a rate disc means: left half = .5, right half = whole.
  SD.discValue = function (btn, ev) {
    const v = +btn.dataset.v, r = btn.getBoundingClientRect();
    return (ev.clientX - r.left) < r.width * 0.5 ? v - 0.5 : v;
  };

  SD.face = function (user) {
    return `images/rp-${String(hash('face', user) % 64 + 1).padStart(2, '0')}.jpg`;
  };

  /* ── storage (namespaced like the app's sddev: shim) ───────────────────── */
  const NS = 'sdweb:';
  SD.load = (k, d) => { try { const v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  SD.save = (k, v) => { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) {} };

  /* ── albums ────────────────────────────────────────────────────────────── */
  const ALBUMS = new Map();          // key → record
  SD.keyOf = a => norm(a.artist) + '::' + norm(a.album);
  SD.adopt = function (a) {
    const k = a._key || SD.keyOf(a);
    const old = ALBUMS.get(k);
    if (old) { for (const f in a) if (old[f] == null || old[f] === '' || ((f === 'deezerId' || f === 'year' || f === 'artistId') && !old[f])) old[f] = a[f]; return old; }
    a.key = k;
    ALBUMS.set(k, a);
    return a;
  };
  SD.album = k => ALBUMS.get(k) || null;
  SD.archive = [];
  (window.ARCHIVE || []).forEach(a => SD.archive.push(SD.adopt(Object.assign({}, a))));
  SD.byArtist = name => SD.archive.filter(a => norm(a.artist) === norm(name));
  SD.artistImg = name => (window.ARTIST_IMG || {})[name] || '';
  SD.albumHref = a => '#/album/' + encodeURIComponent(a.key || SD.keyOf(a));
  SD.artistHref = name => '#/artist/' + encodeURIComponent(name);

  /* ── genres (the app's SD_GENRE_TREE, mains only + their subs) ─────────── */
  SD.GENRES = {
    'Electronic': ['ambient', 'techno', 'house', 'trance', 'drum', 'dubstep', 'idm', 'downtempo', 'trip-hop', 'garage', 'breakbeat', 'synth', 'electro', 'hyperpop', 'jungle', 'dance', 'edm'],
    'Rock': ['rock', 'psychedelic', 'grunge', 'post-rock', 'garage rock', 'j-rock'],
    'Alternative': ['alternative', 'art pop', 'shoegaze', 'dream pop', 'noise', 'emo', 'slowcore', 'math rock', 'post-punk', 'post-hardcore'],
    'Indie': ['indie', 'bedroom', 'lo-fi', 'chamber pop', 'baroque'],
    'Pop': ['pop', 'k-pop', 'j-pop', 'city pop'],
    'Hip-Hop': ['hip-hop', 'hip hop', 'rap', 'grime', 'trap', 'drill', 'boom bap', 'jazz rap', 'cloud rap', 'abstract'],
    'R&B': ['r&b', 'neo-soul', 'soul', 'funk', 'disco', 'gospel'],
    'Jazz': ['jazz', 'bebop', 'fusion'],
    'Metal': ['metal', 'doom', 'sludge', 'thrash', 'grindcore'],
    'Punk': ['punk', 'hardcore', 'no wave'],
    'Folk': ['folk', 'americana', 'songwriter', 'bluegrass'],
  };
  SD.inGenre = (a, g) => { const s = String(a.genre || '').toLowerCase(); return (SD.GENRES[g] || []).some(w => s.indexOf(w) >= 0) || s.indexOf(g.toLowerCase()) >= 0; };
  // Deezer's chart ids for the mains it has.
  SD.DZ_GENRE = { 'Pop': 132, 'Hip-Hop': 116, 'Rock': 152, 'Electronic': 106, 'R&B': 165, 'Alternative': 85, 'Jazz': 129, 'Metal': 464, 'Country': 84, 'Classical': 98, 'Soundtrack': 173 };

  /* ── Deezer (JSONP, paced like the app's dz()) ─────────────────────────── */
  let seq = 0;
  function jsonp(url, timeout) {
    return new Promise(resolve => {
      const cb = '__sdj' + (++seq);
      const s = document.createElement('script');
      let done = false;
      const fin = v => { if (done) return; done = true; delete window[cb]; s.remove(); resolve(v); };
      window[cb] = fin;
      s.onerror = () => fin(null);
      s.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'callback=' + cb;
      document.head.appendChild(s);
      setTimeout(() => fin(null), timeout || 8000);
    });
  }
  const DZ_CACHE = new Map();
  let dzNext = 0;
  SD.dz = function dz(path, retry) {
    if (DZ_CACHE.has(path)) return Promise.resolve(DZ_CACHE.get(path));
    const url = 'https://api.deezer.com/' + path + (path.indexOf('?') >= 0 ? '&' : '?') + 'output=jsonp';
    const now = Date.now(), at = Math.max(now, dzNext);
    dzNext = at + 110;
    return new Promise(r => setTimeout(r, at - now))
      .then(() => jsonp(url, 8000))
      .then(d => {
        if (d && !d.error) { DZ_CACHE.set(path, d); return d; }
        if (retry) return d;
        dzNext = Date.now() + 1200;
        return dz(path, true);
      });
  };

  // A Deezer album object → our record (ratings and reviews are seeded, like the app).
  SD.fromDz = function (al, artist) {
    const ar = artist || al.artist || {};
    const title = al.title || '';
    const rating = Math.round((3.8 + (hash(ar.name, title) % 11) * 0.1) * 10) / 10;
    // keys drop "(…)", so "Hail to the Thief (Live …)" would land on the studio album: a different Deezer record with a different title gets its own key
    let _key = SD.keyOf({ artist: ar.name || '', album: title });
    const clash = ALBUMS.get(_key);
    if (clash && clash.deezerId && al.id && clash.deezerId !== al.id && String(clash.album).toLowerCase() !== title.toLowerCase()) _key += '~' + al.id;
    return SD.adopt({
      _key, album: title, artist: ar.name || '',
      year: parseInt(String(al.release_date || '').slice(0, 4), 10) || 0,
      genre: '', tracks: al.nb_tracks || 0,
      image: al.cover_xl || al.cover_big || al.cover_medium || '',
      rating, reviewCount: 4000 + (hash(title, 'rc') % 86) * 1000,
      reviews: [], deezerId: al.id, artistId: ar.id, _dz: true,
    });
  };

  // Find the Deezer id for one of our records (artist has to agree first).
  SD.dzAlbumId = function (a) {
    if (a.deezerId) return Promise.resolve(a.deezerId);
    if (a._idp) return a._idp;
    const want = norm(a.album), artist = norm(a.artist);
    const pick = r => {
      const list = ((r && r.data) || []).filter(x => x.artist && norm(x.artist.name) === artist);
      return list.find(x => norm(x.title) === want) || list.find(x => norm(x.title).indexOf(want) === 0 || want.indexOf(norm(x.title)) === 0) || null;
    };
    a._idp = SD.dz('search/album?limit=25&q=' + encodeURIComponent('artist:"' + a.artist + '" album:"' + a.album + '"'))
      .then(r => pick(r) || SD.dz('search/album?limit=25&q=' + encodeURIComponent(a.artist + ' ' + a.album)).then(pick))
      .then(hit => {
        if (hit) { a.deezerId = hit.id; a.artistId = hit.artist && hit.artist.id; a.coverXl = hit.cover_xl; }
        return hit ? hit.id : null;
      })
      .catch(() => null);
    return a._idp;
  };

  // Tracks + previews. Preview links expire, so a list is trusted for 10 minutes.
  const TRACKS = new Map();
  SD.tracks = function (a) {
    const hit = TRACKS.get(a.key);
    if (hit && (hit.p || Date.now() - hit.at < 600000)) return hit.p || Promise.resolve(hit.list);
    const bucket = Math.floor(Date.now() / 600000);
    const p = SD.dzAlbumId(a)
      .then(id => id ? SD.dz('album/' + id + '/tracks?limit=80&b=' + bucket) : null)
      .then(r => {
        const list = ((r && r.data) || []).map((x, n) => ({
          n, pos: x.track_position || n + 1, rank: x.rank || 0, id: x.id,
          title: x.title_short || x.title || '', dur: x.duration || 0, preview: x.preview || '',
          artist: (x.artist && x.artist.name) || a.artist,
        }));
        return list.length ? list : null;
      })
      .catch(() => null)
      .then(list => { TRACKS.set(a.key, { at: Date.now(), list }); return list; });
    TRACKS.set(a.key, { at: Date.now(), list: null, p });
    return p;
  };
  SD.cachedTracks = a => { const h = TRACKS.get(a.key); return h && !h.p ? h.list : null; };

  // Album details (label, release date, genre) when a page opens.
  SD.hydrate = function (a) {
    return SD.dzAlbumId(a).then(id => id ? SD.dz('album/' + id) : null).then(d => {
      if (d && !d.error) {
        a.label = d.label || a.label;
        a.released = d.release_date || a.released;
        a.year = a.year || parseInt(String(d.release_date || '').slice(0, 4), 10) || 0;
        const g = (((d.genres || {}).data || [])[0] || {}).name;
        if (!a.genre && g) a.genre = g.replace('Rap/Hip Hop', 'Hip-Hop').replace('Electro', 'Electronic');
        a.tracks = a.tracks || d.nb_tracks;
        a.dzDur = d.duration;
        a.fans = d.fans;
        if (!a.image) a.image = d.cover_xl;
      }
      return a;
    });
  };

  /* ── colour from the cover (the app's procedural colour, simplified) ───── */
  const COL = new Map();
  function fallbackCol(seed) {
    const h = hash(seed) % 360;
    return { accent: `hsl(${h} 55% 52%)`, base: `hsl(${h} 30% 9%)`, rgb: null };
  }
  SD.colorOf = function (a) {
    const url = a.image;
    if (COL.has(url)) return COL.get(url);
    const p = new Promise(resolve => {
      if (!url) return resolve(fallbackCol(a.album));
      const img = new Image();
      if (/^https?:/.test(url)) img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = 24;
          const x = c.getContext('2d', { willReadFrequently: true });
          x.drawImage(img, 0, 0, 24, 24);
          const d = x.getImageData(0, 0, 24, 24).data;
          let best = null, bs = -1, r0 = 0, g0 = 0, b0 = 0, n = 0;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2];
            r0 += r; g0 += g; b0 += b; n++;
            const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
            const s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
            const score = s * (1 - Math.abs(l - 140) / 140);
            if (score > bs) { bs = score; best = [r, g, b]; }
          }
          const avg = [r0 / n, g0 / n, b0 / n];
          const pick = bs > 0.18 ? best : avg;
          // lift a dark accent so it reads on the dark page
          const L = (Math.max(...pick) + Math.min(...pick)) / 2;
          const k = L < 110 ? 110 / Math.max(L, 1) : 1;
          const acc = pick.map(v => Math.min(255, Math.round(v * k)));
          const base = avg.map(v => Math.round(v * 0.22 + 6));
          resolve({ accent: `rgb(${acc})`, base: `rgb(${base})`, rgb: acc });
        } catch (e) { resolve(fallbackCol(a.album)); }   // file:// taints the canvas → seeded colour
      };
      img.onerror = () => resolve(fallbackCol(a.album));
      img.src = url;
    });
    COL.set(url, p);
    return p;
  };

  /* ── your marks (the app's log drafts) ─────────────────────────────────── */
  let MARKS = SD.load('marks', {});
  SD.mark = k => MARKS[k] || {};
  SD.setMark = function (a, patch) {
    const k = a.key;
    const m = Object.assign({}, MARKS[k] || {}, patch, { at: Date.now() });
    m.rec = { album: a.album, artist: a.artist, image: a.image, year: a.year, deezerId: a.deezerId };
    MARKS[k] = m;
    SD.save('marks', MARKS);
    document.dispatchEvent(new CustomEvent('sd:mark', { detail: { key: k, mark: m } }));
    return m;
  };
  SD.allMarks = () => Object.keys(MARKS).map(k => Object.assign({ key: k }, MARKS[k]));
  // Records you marked that came from Deezer come back on reload.
  Object.keys(MARKS).forEach(k => {
    if (!ALBUMS.has(k) && MARKS[k].rec) {
      const r = MARKS[k].rec;
      SD.adopt({ album: r.album, artist: r.artist, image: r.image, year: r.year, deezerId: r.deezerId,
        rating: 3.8 + hash(r.artist, r.album) % 11 / 10, reviewCount: 4000 + hash(r.album, 'rc') % 86 * 1000, reviews: [], _dz: true });
    }
  });
  SD.likeCount = a => 120 + hash(a.album, 'likes') % 9000 + (SD.mark(a.key).fav ? 1 : 0);
  SD.songFavs = SD.load('songfavs', {});
  SD.toggleSongFav = function (a, t) {
    const k = a.key + '::' + t.id;
    if (SD.songFavs[k]) delete SD.songFavs[k]; else SD.songFavs[k] = { title: t.title, album: a.album, artist: a.artist, at: Date.now() };
    SD.save('songfavs', SD.songFavs);
    return !!SD.songFavs[k];
  };

  /* ── reviews (the app's revsFor: base + extras to 8, re-dealt, half long) ── */
  const P = window.SD_POOLS || { REV_NAMES: [], REV_MORE: [], DZ_QUOTES: [], DZ_NAMES: [], DZ_GRADS: [] };
  const AGO = ['2m', '8m', '14m', '27m', '41m', '1h', '2h', '3h', '5h', '7h', '9h', '14h', '20h', '1d', '2d', '3d', '5d', '1w', '2w', '1mo', '2mo', '4mo', '7mo', '10mo', '1y', '2y'];   // older ones added 12-07 so the home date filter means something
  SD.reviewsFor = function (a) {
    if (a._revs) return a._revs;
    const base = (a.reviews || []).map(r => ({ name: r.name, rating: r.rating, text: r.text }));
    const names = base.map(r => r.name), lines = base.map(r => r.text);
    const pool = P.DZ_NAMES.concat(P.REV_NAMES);
    for (let t = 0; base.length < 8 && t < 80 && pool.length && P.DZ_QUOTES.length; t++) {
      const u = pool[hash(a.album, 'xn', t) % pool.length][0];
      const q = P.DZ_QUOTES[hash(a.album, 'xq', t) % P.DZ_QUOTES.length];
      if (names.indexOf(u) >= 0 || lines.indexOf(q) >= 0) continue;
      names.push(u); lines.push(q);
      base.push({ name: u, text: q });
    }
    // friends who reviewed it lead
    (window.FRIEND_ACTIVITY || []).filter(f => norm(f.album) === norm(a.album) && norm(f.artist) === norm(a.artist)).forEach(f => {
      if (names.indexOf(f.user) < 0) base.unshift({ name: f.user, rating: f.rating, text: f.quote || f.text || 'on repeat all week.', friend: true });
      else { const r = base.find(x => x.name === f.user); if (r) r.friend = true; }
    });
    const hi = (a.rating || 4) >= 4.4;
    const rpool = hi ? [5, 5, 4.5, 4.5, 4, 4, 4, 3.5, 3.5, 3, 2.5, 5] : [4.5, 4, 4, 3.5, 3.5, 3.5, 3, 3, 2.5, 2, 5, 4];
    a._revs = base.map((r, i) => {
      const rnd = SD.rand('rv::' + a.album + '::' + r.name + '::' + i);
      const rating = r.friend && r.rating ? r.rating : rpool[Math.floor(rnd() * rpool.length)];
      const h = hash(a.album, 'len', r.name, i);
      let text = r.text || '';
      if (!(h % 2) && P.REV_MORE.length) {
        const n = 2 + (h >> 4) % 4, extra = [];
        for (let k = 0; k < n; k++) { const x = P.REV_MORE[(h >> (6 + k * 4)) % P.REV_MORE.length]; if (extra.indexOf(x) < 0) extra.push(x); }
        text = text.replace(/\s+$/, '') + (/[.!?)]$/.test(text.trim()) ? ' ' : '. ') + extra.join(' ');
      }
      return {
        id: a.key + '::' + r.name, album: a, name: r.name, friend: !!r.friend, rating, text,
        ago: AGO[hash(a.album, r.name, 'ago') % AGO.length],
        likes: 3 + hash(a.album, r.name, 'lk') % 640, comments: hash(a.album, r.name, 'cm') % 7,
      };
    });
    return a._revs;
  };
  SD.myReview = function (a) {
    const m = SD.mark(a.key);
    if (!m.rating && !m.text) return null;
    return { id: a.key + '::you', album: a, name: 'you', mine: true, rating: m.rating || 0, text: m.text || '', ago: 'now', likes: 0, comments: 0 };
  };
  SD.allReviews = a => { const me = SD.myReview(a); return (me ? [me] : []).concat(SD.reviewsFor(a)); };
  SD.review = function (id) {
    const k = id.split('::').slice(0, 2).join('::');
    const a = SD.album(k);
    return a ? SD.allReviews(a).find(r => r.id === id) || null : null;
  };
  SD.revLiked = SD.load('revlikes', {});
  SD.toggleRevLike = function (id) { if (SD.revLiked[id]) delete SD.revLiked[id]; else SD.revLiked[id] = 1; SD.save('revlikes', SD.revLiked); return !!SD.revLiked[id]; };

  // Rating spread for an album's histogram (seeded bell around its score).
  SD.spread = function (a) {
    const rnd = SD.rand('hist::' + a.key);
    const c = ((a.rating || 4) - 0.5) * 2;   // 0..9 bucket index of the mean
    const out = [];
    for (let i = 0; i < 10; i++) out.push(Math.exp(-Math.pow(i - c, 2) / (2 * 2.1)) * (0.75 + rnd() * 0.5) + 0.03);
    const mx = Math.max(...out);
    return out.map(v => v / mx);
  };

  /* Comments on a review (MOCK, seeded) + yours. */
  const CMT = ['this is exactly it', 'the back half point is so real', 'ok i have to relisten now', 'hard disagree but i respect it',
    'track 3 though', 'you put it better than i could', 'saving this review', 'the closer!!', 'never thought about it that way',
    'underrated take', 'need this on vinyl', 'wrote basically the same thing lol', 'the production note is spot on', 'coming back to this one'];
  SD.commentsFor = function (rv) {
    const mine = (SD.load('comments', {})[rv.id] || []);
    const n = rv.comments || 0, out = [];
    for (let i = 0; i < n; i++) {
      const pool = P.REV_NAMES.concat(P.DZ_NAMES);
      const u = pool.length ? pool[hash(rv.id, 'cu', i) % pool.length][0] : 'listener';
      out.push({ name: u, text: CMT[hash(rv.id, 'ct', i) % CMT.length], ago: AGO[hash(rv.id, 'ca', i) % AGO.length], likes: hash(rv.id, 'cl', i) % 40 });
    }
    return out.concat(mine);
  };
  SD.addComment = function (rv, text) {
    const all = SD.load('comments', {});
    (all[rv.id] = all[rv.id] || []).push({ name: 'you', text, ago: 'now', likes: 0, mine: true });
    SD.save('comments', all);
  };

  /* SONG COMMENTS (the app's, 0.14): casual comments on a song, not reviews.
     The count is SEEDED off the song (about one song in five has none yet), so
     it never jumps between renders; yours are kept under sdweb:songcmts. */
  const SCMT = ['the bridge on this one 😭', 'this is the one i come back to', 'why is nobody talking about the outro', 'the bass line carries the whole album',
    'skipped it for years, big mistake', 'best song on here and it is not close', 'this gave me chills on the train', 'the drums at the 2 minute mark',
    'love the little detail at the very end', 'this should have been the single', 'background music until it suddenly isn’t', 'played this 40 times this week',
    'the lyrics hit different at 2am', 'live version is even better', 'the transition into the next track!!', 'sounds like summer to me',
    'can’t believe this is a deep cut', 'that synth swell', 'my favourite on the record', 'the vocals here are unreal'];
  SD.songCmtKey = (a, t) => a.key + '::' + (t.id || SD.norm(t.title));
  SD.songCmtBase = (a, t) => { const r = SD.rand('songcmt::' + a.album + '::' + t.title); return r() < 0.22 ? 0 : 1 + Math.floor(r() * 13); };
  SD.songComments = function (a, t) {
    const k = SD.songCmtKey(a, t), n = SD.songCmtBase(a, t), out = [];
    const pool = P.REV_NAMES.concat(P.DZ_NAMES);
    for (let i = 0; i < n; i++) {
      const u = pool.length ? pool[hash(k, 'su', i) % pool.length][0] : 'listener';
      out.push({ name: u, text: SCMT[hash(k, 'st', i) % SCMT.length], ago: AGO[hash(k, 'sa', i) % AGO.length], likes: hash(k, 'sl', i) % 60 });
    }
    return out.concat(SD.load('songcmts', {})[k] || []);
  };
  SD.songCmtCount = (a, t) => SD.songCmtBase(a, t) + (SD.load('songcmts', {})[SD.songCmtKey(a, t)] || []).length;
  SD.addSongComment = function (a, t, text) {
    const all = SD.load('songcmts', {}), k = SD.songCmtKey(a, t);
    (all[k] = all[k] || []).push({ name: 'you', text, ago: 'now', likes: 0, mine: true });
    SD.save('songcmts', all);
  };
  SD.cmtHtml = c => `
        <li class="cm${c.mine ? ' cm--mine' : ''}"><img src="${c.mine ? 'images/rp-07.jpg' : SD.face(c.name)}" alt="">
          <div><b>${esc(c.mine ? 'You' : c.name)}</b><span>${esc(c.ago)}</span><p>${esc(c.text)}</p></div>
          <span class="cm-l">${SD.ICO.heart}${c.likes || ''}</span></li>`;

  /* Friends on an album: everyone in FRIEND_ACTIVITY on it, then seeded listeners. */
  SD.FRIENDS = [...new Set((window.FRIEND_ACTIVITY || []).map(f => f.user))];
  SD.friendsOn = function (a) {
    const out = [];
    (window.FRIEND_ACTIVITY || []).forEach(f => {
      if (norm(f.album) === norm(a.album) && out.every(o => o.user !== f.user)) out.push({ user: f.user, rating: f.rating, did: 'Reviewed' });
    });
    const rnd = SD.rand('fr::' + a.key);
    SD.FRIENDS.forEach(u => {
      if (out.some(o => o.user === u)) return;
      const x = rnd();
      if (x < 0.3) out.push({ user: u, did: x < 0.12 ? 'Favorited' : x < 0.22 ? 'Listened' : 'Listen later', rating: x < 0.2 ? Math.round((3 + rnd() * 2) * 2) / 2 : 0 });
    });
    return out;
  };

  /* Listen on — the app's four services as their app-icon tiles (csharpdeveloper
     SD_SERVICES marks, generated into pools.js). Search links; Deezer direct when
     we have the id. Order as in Swipe's rail: Deezer, Apple, Spotify, YouTube. */
  const SVC = {}; ((window.SD_POOLS || {}).SVC || []).forEach(s => { SVC[s.id] = s; });
  // The marks carry fill="…" on the <svg>; the site's global `svg { fill: none; stroke: … }` beats an
  // attribute and turned them into outlines (the Deezer heart read wrong). Inline style beats the rule.
  const markOf = id => String((SVC[id] || {}).ico || '').replace(/^<svg([^>]*?)\sfill="([^"]*)"/, '<svg$1 style="fill:$2;stroke:none"');
  SD.services = function (a) {
    const q = encodeURIComponent(a.artist + ' ' + a.album);
    return [
      { id: 'deezer', name: 'Deezer', url: a.deezerId ? 'https://www.deezer.com/album/' + a.deezerId : 'https://www.deezer.com/search/' + q },
      { id: 'apple', name: 'Apple Music', url: 'https://music.apple.com/us/search?term=' + q },
      { id: 'spotify', name: 'Spotify', url: 'https://open.spotify.com/search/' + q },
      { id: 'ytmusic', name: 'YouTube Music', url: 'https://music.youtube.com/search?q=' + q },
    ].map(s => Object.assign(s, { bg: (SVC[s.id] || {}).bg || '#333', ico: markOf(s.id) }));
  };
  SD.svcHtml = a => `<div class="svcs">${SD.services(a).map(s => `
      <a class="svc" href="${esc(s.url)}" target="_blank" rel="noopener" title="Open in ${esc(s.name)}">
        <span class="svc-ico" style="background:${s.bg}">${s.ico}</span><span class="svc-n">${esc(s.name)}</span></a>`).join('')}</div>`;

  /* The app's full genre tree (SD_GENRE_TREE): 16 mains, each with its subs.
     A pick matches by containment, as in the app (a label is a substring of the
     genre it means); a main also takes everything under it. */
  SD.GENRE_TREE = (window.SD_POOLS || {}).GENRE_TREE || {};
  SD.pickMatch = function (a, g) {
    const s = String(a.genre || '').toLowerCase();
    if (SD.GENRE_TREE[g]) return SD.inGenre(a, g) || SD.GENRE_TREE[g].some(x => s.indexOf(x.toLowerCase()) >= 0);
    return s.indexOf(g.toLowerCase()) >= 0;
  };
  SD.mainOf = g => SD.GENRE_TREE[g] ? g : Object.keys(SD.GENRE_TREE).find(m => SD.GENRE_TREE[m].indexOf(g) >= 0) || '';

  /* ── icons ─────────────────────────────────────────────────────────────── */
  SD.ICO = {
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 2.9 1.4-1.8 3-2.9 5-2.9 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>',
    ear: '<svg viewBox="0 0 24 24"><path d="M6 8.5a6 6 0 1 1 12 0c0 3.5-3 4.6-3.6 7.1-.5 2.2-1.9 3.9-4.2 3.9A3.4 3.4 0 0 1 6.8 16"/><path d="M9.5 9a2.5 2.5 0 1 1 4.6 1.4c-.7 1-1.6 1.4-1.6 2.6"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M12 3v13"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12z"/></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };

  /* ── toast ─────────────────────────────────────────────────────────────── */
  let tt = 0;
  SD.toast = function (msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(tt);
    tt = setTimeout(() => el.classList.remove('on'), 2200);
  };
})();
