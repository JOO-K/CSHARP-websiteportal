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
        // 12-22: rate-limited (code 4) or no answer → up to 3 tries, waiting longer each time; a real "no such thing" gets one
        const n = +retry || 0, busy = !d || (d.error && d.error.code === 4);
        if (n >= (busy ? 3 : 1)) return d;
        dzNext = Math.max(dzNext, Date.now() + 1200 * (n + 1));
        return dz(path, n + 1);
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
    let failed = false;
    const pick = r => {
      if (!r || r.error) failed = true;
      const list = ((r && r.data) || []).filter(x => x.artist && norm(x.artist.name) === artist);
      return list.find(x => norm(x.title) === want) || list.find(x => norm(x.title).indexOf(want) === 0 || want.indexOf(norm(x.title)) === 0) || null;
    };
    a._idp = SD.dz('search/album?limit=25&q=' + encodeURIComponent('artist:"' + a.artist + '" album:"' + a.album + '"'))
      .then(r => pick(r) || SD.dz('search/album?limit=25&q=' + encodeURIComponent(a.artist + ' ' + a.album)).then(pick))
      .then(hit => {
        if (hit) { a.deezerId = hit.id; a.artistId = hit.artist && hit.artist.id; a.coverXl = hit.cover_xl; }
        if (!hit && failed) a._idp = null;   // Deezer didn't answer: ask again next time instead of remembering "not there"
        return hit ? hit.id : null;
      })
      .catch(() => { a._idp = null; return null; });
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
      .then(list => { TRACKS.set(a.key, { at: list ? Date.now() : Date.now() - 590000, list }); if (list) refStore('tl', a.key, list.map(t => ({ title: t.title, rank: t.rank, pos: t.pos }))); return list; });
    TRACKS.set(a.key, { at: Date.now(), list: null, p });
    return p;
  };
  SD.cachedTracks = a => { const h = TRACKS.get(a.key); return h && !h.p ? h.list : null; };   // live, playable tracks only
  SD.refTracks = a => SD.cachedTracks(a) || refStore('tl', a.key);   // for references: live, or the remembered titles
  /* 12-09: REMEMBERED REFERENCES — an album's song titles (and, below, its LRCLIB lines) are kept in localStorage
     once fetched (sdweb:ref-tl / ref-ly, newest 400 albums), so a review's song / lyric references are there at
     once on the next visit (the home feed's first cards included) instead of waiting on Deezer. refStore(kind,
     key) reads, refStore(kind, key, value) writes. Titles only — preview links expire, they're never stored. */
  const REF = {};
  function refStore(kind, key, val) {
    const box = REF[kind] || (REF[kind] = SD.load('ref-' + kind, {}) || {});
    if (val === undefined) return box[key] ? box[key].v : null;
    box[key] = { v: val, at: Date.now() };
    const keys = Object.keys(box);
    if (keys.length > 400) keys.sort((x, y) => box[x].at - box[y].at).slice(0, keys.length - 400).forEach(k => delete box[k]);
    clearTimeout(refStore['t' + kind]); refStore['t' + kind] = setTimeout(() => SD.save('ref-' + kind, box), 800);
    return val;
  }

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
  /* ESSAYS (12-09: "show longer reviews, ones that are like 4 paragraphs long … the super popular
     reviews are a bit longer anyways"). About 1 review in 4 per album is a long one: its quote, then a
     paragraph from each of the three pools below ({A} = album, {R} = artist), "\n\n" between paragraphs.
     Essays get a likes boost, so the popular feeds lean long. Mock text — generic on purpose. */
  const ESSAY = [
    [ // 2: the way in
      "i came to {A} late. a friend kept putting it on in the car and i kept asking to skip, mostly because i'd already decided what {R} sounded like and didn't want to be wrong about it. it took a long walk home with nothing else downloaded for me to actually sit with it, and by the second side i'd stopped checking how long was left.",
      "the first time through, {A} felt almost too polite. nothing grabs you by the collar. it's only on the third or fourth listen that you notice how much is going on underneath — the little counter-melodies, the way the drums drop out for a bar right when you'd expect them to hit hardest.",
      "context matters here: {R} had every reason to play it safe after the last record, and the easy move would have been to make that album again with a bigger budget. instead {A} sounds like someone clearing out a room and only keeping the things they'd actually miss.",
      "i've had {A} on rotation for long enough now that it's attached to a whole season of my life — late trains, a bad flat with a good window, a lot of cold mornings. so take this with that in mind. but i've gone back recently with fresh ears and it still holds up, which isn't true of most records i loved that much that fast.",
      "what struck me first wasn't a song, it was the sound of the room. {A} has this close, slightly dry quality, like you're sitting a few feet from the band and somebody forgot to close the door. it makes the loud moments feel earned instead of mixed in.",
      "i'll be honest, i expected to like {A} less than i do. the singles didn't do much for me out of context. but this is very much an album-album — the songs lean on each other, and pulled apart they lose the thread that makes them work.",
    ],
    [ // 3: the middle
      "the middle stretch is where it really earns its reputation. there's a run of three songs that flow so cleanly into each other that i genuinely didn't notice the track changing the first few times. the writing gets more specific here too — fewer big statements, more small details that land harder because of it.",
      "people talk about the hooks, but the thing i keep coming back to is the restraint. {R} leaves so much space in these arrangements. a lot of artists would fill every gap with another layer; here the silence is doing half the work, and when something finally does come in it feels enormous.",
      "if there's a weak spot it's probably the stretch just after the halfway point, where a couple of tracks run a little long and the ideas start to repeat. it's not bad — it just doesn't have the same urgency as what's around it, and on a record this tight you notice.",
      "lyrically it's more direct than anything {R} has done before. there are lines on here i'd have found corny from anyone else, but the delivery sells them — there's no wink, no hiding behind a clever turn of phrase. it's a brave way to write and it mostly pays off.",
      "the production deserves its own paragraph. everything is placed so deliberately — a vocal pushed slightly off to one side, a guitar that only shows up in the second chorus, a synth that swells in from nowhere and is gone again before you can name it. headphones are not optional for this one.",
      "there's a song about two thirds of the way in that i think is the real centre of the album, even though it's not one anyone talks about. it's quiet, it's short, and it re-frames everything before it. once you've heard it you can't un-hear how the rest of the record is building toward it.",
    ],
    [ // 4: the way out
      "the ending is what moved it from 'really good' to something i'll keep coming back to for years. it doesn't wrap things up neatly — it just sort of exhales and stops, and the silence afterward feels like part of the record. i sat there for a minute before putting anything else on.",
      "is {A} perfect? no. but it's the rare record that sounds exactly like what it set out to be, and that's worth more to me than a handful of flawless singles. it rewards attention, it gets better with time, and i've never once skipped the closer.",
      "if you bounced off it the first time, give it one more go with nothing else competing for your attention. no phone, no tabs open. {A} isn't hard to like, it's just easy to under-hear, and it's so much better than the version of it you get half-listening.",
      "a few months on, {A} has quietly become the album i reach for when i don't know what i want to hear. that's the highest compliment i've got. it fits more moods than it has any right to, and it still has corners i haven't fully explored.",
      "what i'll remember most is how generous it feels. {R} could have made something colder and cleverer and probably got the same reviews. instead it's warm, a little messy in places, and completely sincere. records like this don't come along every year.",
      "it's the kind of album that makes you want to go back through the whole catalogue and hear everything else differently. i did exactly that, and {A} still comes out on top. if you only hear one {R} record, make it this one.",
    ],
  ];
  SD.ESSAY = ESSAY;
  /* INTERNATIONAL REVIEWS (12-09: "for international music more international reviews in the language of
     that album"). An album's language comes from its script (Hangul → ko, kana → ja), its genre (J-…, Korean …)
     or the artist (INTL_ARTIST). About 3 in 5 of its non-friend, non-essay reviews are then written by local
     users in that language; each keeps an English line (`tr`) for "See translation". Mock text. */
  const INTL = {
    ko: { names: ['minji.k', 'jiwoo_', 'seojun', 'haneul.lee', 'yuna_p', 'dohyun92', 'soyeon.mp3', 'jaehyun_k'], q: [
      ['가사 하나하나가 너무 와닿아요. 새벽에 혼자 들으면 진짜 눈물 나요.', 'every single lyric hits. listening alone at dawn genuinely makes me cry.'],
      ['이 앨범은 진짜 명반이다. 몇 년이 지나도 계속 돌려 듣게 됨.', 'this album is a true classic. years later i still keep replaying it.'],
      ['처음 들었을 때 소름 돋았음. 아직도 인트로만 들으면 그때 생각남.', 'got goosebumps the first time. the intro still takes me right back.'],
      ['학창시절 생각나는 앨범. 버스에서 이어폰 끼고 듣던 기억이 난다.', 'reminds me of school days. i remember listening with earphones on the bus.'],
      ['타이틀곡도 좋지만 수록곡이 진짜 보석이에요.', 'the title track is good but the b-sides are the real gems.'],
      ['편곡이 너무 섬세해서 헤드폰으로 꼭 들어보세요. 안 들리던 소리가 들려요.', 'the arrangements are so delicate — listen on headphones. you hear things you missed.'],
      ['솔직히 처음엔 별로였는데 세 번째 들을 때부터 완전히 빠져버림.', "honestly i didn't like it at first, but by the third listen i was completely hooked."],
      ['목소리에 감정이 꽉 차 있어서 듣는 내내 먹먹했어요.', 'the voice is so full of feeling that my chest was tight the whole way through.'],
      ['이 장르 좋아하면 무조건 들어야 하는 앨범. 후회 안 함.', "if you like this genre you have to hear this one. you won't regret it."],
      ['마지막 트랙 끝나고 한동안 아무것도 못 틀었다.', "after the last track ended i couldn't put anything else on for a while."],
      ['요즘 노래들이랑은 결이 달라. 시간이 지나도 전혀 촌스럽지 않음.', "it's a different texture from songs these days. it hasn't aged at all."],
      ['처음부터 끝까지 순서대로 들어야 진가가 나오는 앨범이에요.', "it's an album that only shows its real worth front to back, in order."],
    ] },
    ja: { names: ['haruto_92', 'yui.m', 'sora_k', 'ren.music', 'aoi_t', 'kenta', 'mio_s', 'takumi.n'], q: [
      ['何度聴いても泣ける。特にラストの曲は反則。', 'makes me cry no matter how many times i listen. the last track especially is unfair.'],
      ['イントロが流れた瞬間に鳥肌が立った。', 'got goosebumps the moment the intro started.'],
      ['学生時代を思い出すアルバム。通学の電車でずっと聴いてた。', 'an album that takes me back to school. i played it on the train every day.'],
      ['歌詞の一つ一つが刺さる。夜中に一人で聴くのがおすすめ。', 'every line pierces. best heard alone, late at night.'],
      ['シングル曲も良いけど、アルバム曲の方が好きかも。', 'the singles are good, but i might like the album tracks more.'],
      ['音の作り込みがすごい。ヘッドホン推奨。', 'the sound design is incredible. headphones recommended.'],
      ['最初はピンと来なかったけど、三回目くらいで完全にハマった。', "didn't click at first, but around the third listen i was completely hooked."],
      ['この空気感は唯一無二だと思う。', 'i think this atmosphere is one of a kind.'],
      ['ライブで聴いたら絶対やばい。', 'hearing this live would be unreal.'],
      ['曲順が完璧。最初から最後まで通して聴いてほしい。', 'the track order is perfect. please listen to it start to finish.'],
      ['今聴いても全然古く感じない。名盤。', "doesn't feel old at all even now. a classic."],
      ['最後の曲が終わったあと、しばらく何も聴けなかった。', "after the last song ended, i couldn't listen to anything for a while."],
    ] },
    cs: { names: ['tomas.h', 'jana_k', 'petr.novak', 'klara.m', 'ondrej_v'], q: [
      ['Neuvěřitelně čistý úhoz. Krásná nahrávka.', 'an incredibly clean touch. a beautiful recording.'],
      ['Klasika, ke které se pořád vracím.', 'a classic i keep coming back to.'],
      ['Zvuk je možná trochu starší, ale ta interpretace je nadčasová.', 'the sound may be a bit dated, but the interpretation is timeless.'],
      ['Poslouchám to v neděli ráno s kávou. Dokonalé.', 'i put this on on sunday mornings with coffee. perfect.'],
      ['Druhá věta mě pokaždé dostane.', 'the second movement gets me every time.'],
      ['Česká interpretační škola v nejlepší formě.', 'the czech school of interpretation at its best.'],
      ['Krásně vyvážené, nic se nepřehání.', 'beautifully balanced, nothing overdone.'],
      ['Tohle by měl slyšet každý, kdo si myslí, že klasika je nuda.', 'anyone who thinks classical music is boring should hear this.'],
    ] },
    // 12-09: five more, kept neutral (no lyrics, no instruments) so they fit anything they're dealt to
    es: { names: ['lucia.mp3', 'mateo_g', 'valen.rios', 'sofi_m', 'diego.r', 'carmen_v'], q: [
      ['Lo escucho una y otra vez y cada vez descubro algo nuevo.', 'i listen to it again and again and find something new every time.'],
      ['Una obra preciosa de principio a fin.', 'a beautiful piece of work from start to finish.'],
      ['No esperaba que me gustara tanto. Ahora no puedo dejar de escucharlo.', "didn't expect to like it this much. now i can't stop listening."],
      ['Perfecto para las noches largas. Me pone la piel de gallina.', 'perfect for long nights. it gives me goosebumps.'],
      ['La producción es impecable, hay que escucharlo con auriculares.', 'the production is flawless — you have to hear it on headphones.'],
      ['Me recuerda a un viaje que hice hace años. Pura nostalgia.', 'reminds me of a trip i took years ago. pure nostalgia.'],
      ['Un clásico que envejece muy bien.', 'a classic that ages really well.'],
      ['El final me dejó sin palabras.', 'the ending left me speechless.'],
    ] },
    fr: { names: ['camille.l', 'theo_m', 'manon.b', 'lucas.d', 'ines_r'], q: [
      ["Je l'écoute en boucle depuis des semaines.", "i've had it on loop for weeks."],
      ['Magnifique du début à la fin. Rien à jeter.', 'gorgeous start to finish. not a weak moment.'],
      ["Ça m'a pris du temps, mais maintenant je ne peux plus m'en passer.", "it took me a while, but now i can't do without it."],
      ['Une ambiance unique, parfaite pour les soirées pluvieuses.', 'a one-of-a-kind atmosphere, perfect for rainy evenings.'],
      ['Le son est incroyable, à écouter au casque absolument.', 'the sound is incredible — headphones are a must.'],
      ['Ça me rappelle tellement de souvenirs.', 'it brings back so many memories.'],
      ["Un chef-d'œuvre, tout simplement.", 'a masterpiece, plain and simple.'],
      ["La fin m'a donné des frissons.", 'the ending gave me chills.'],
    ] },
    de: { names: ['lena.k', 'jonas_b', 'mia.schmidt', 'felix_w', 'hannah.m'], q: [
      ['Läuft bei mir seit Wochen in Dauerschleife.', "it's been on repeat for me for weeks."],
      ['Von Anfang bis Ende großartig. Kein einziger Ausfall.', 'great from start to finish. not a single dud.'],
      ['Beim ersten Hören unterschätzt, beim dritten verliebt.', 'underrated it on the first listen, in love by the third.'],
      ['Perfekt für lange Nächte. Gänsehaut pur.', 'perfect for long nights. pure goosebumps.'],
      ['Der Klang ist unglaublich detailliert – unbedingt mit Kopfhörern hören.', 'the sound is incredibly detailed — definitely listen on headphones.'],
      ['Weckt so viele Erinnerungen.', 'brings back so many memories.'],
      ['Ein zeitloses Werk.', 'a timeless work.'],
      ['Das Ende hat mich sprachlos gemacht.', 'the ending left me speechless.'],
    ] },
    pt: { names: ['joao.p', 'beatriz_s', 'gabriel.m', 'ana.luiza', 'rafa_c'], q: [
      ['Ouço sem parar há semanas.', "i've been listening nonstop for weeks."],
      ['Lindo do começo ao fim.', 'beautiful from beginning to end.'],
      ['Demorei pra entender, mas agora não consigo parar de ouvir.', "took me a while to get it, but now i can't stop listening."],
      ['Perfeito pra noites longas. Me arrepiou inteiro.', 'perfect for long nights. gave me chills all over.'],
      ['A produção é impecável, escuta de fone.', 'the production is flawless, listen with headphones.'],
      ['Me traz tanta saudade.', 'it fills me with so much saudade.'],
      ['Um clássico que só melhora com o tempo.', 'a classic that only gets better with time.'],
      ['O final me deixou sem palavras.', 'the ending left me speechless.'],
    ] },
    it: { names: ['giulia.r', 'marco_b', 'chiara.m', 'luca_f', 'sara.v'], q: [
      ['Lo ascolto in loop da settimane.', "i've had it on loop for weeks."],
      ["Bellissimo dall'inizio alla fine.", 'beautiful from start to finish.'],
      ['Al primo ascolto non mi aveva convinto, ora non riesco a smettere.', "it didn't win me over at first, now i can't stop."],
      ["Perfetto per le notti lunghe. Pelle d'oca.", 'perfect for long nights. goosebumps.'],
      ['Il suono è curatissimo, da ascoltare in cuffia.', 'the sound is so carefully made — listen on headphones.'],
      ['Mi riporta a tanti ricordi.', 'it takes me back to so many memories.'],
      ['Un capolavoro senza tempo.', 'a timeless masterpiece.'],
      ['Il finale mi ha lasciato senza parole.', 'the ending left me speechless.'],
    ] },
  };
  const INTL_ARTIST = { 'radwimps': 'ja', 'asian kung-fu generation': 'ja', 'shiro sagisu': 'ja', 'megumi hayashibara': 'ja', 'yoko takahashi': 'ja',
    'epik high': 'ko', 'leessang': 'ko', 'davichi': 'ko', 'jan panenka': 'cs' };
  SD.langOf = function (a) {
    const s = (a.album || '') + ' ' + (a.artist || '');
    if (/[가-힯]/.test(s)) return 'ko';
    if (/[぀-ヿ]/.test(s)) return 'ja';
    const byArtist = INTL_ARTIST[String(a.artist || '').toLowerCase()];
    if (byArtist) return byArtist;
    if (/\bj-(pop|rock)|anime/i.test(a.genre || '')) return 'ja';
    if (/korean|k-pop/i.test(a.genre || '')) return 'ko';
    return '';
  };
  /* 12-09: "more international reviews, not a lot, just where it's appropriate — classical a lot,
     soundtracks etc, but probably not 2hollis". By GENRE (first match wins), [languages, share of 5]:
     an album with its own language (SD.langOf) keeps it. Everything else (hip-hop, pop, rock…) stays English. */
  const MIX = [
    [/classical|opera|baroque|orchestr|symphon|chamber music/i, ['de', 'fr', 'it', 'cs', 'es'], 4],
    [/soundtrack|score\b|\bost\b/i, ['fr', 'es', 'de', 'it', 'pt', 'ja', 'ko'], 3],
    [/latin|reggaeton|salsa|bachata|cumbia|corrido/i, ['es'], 3],
    [/brazil|mpb|bossa|samba|sertanejo/i, ['pt'], 3],
    [/j-?pop|j-?rock|anime|city pop/i, ['ja'], 3],
    [/asian|k-?pop|korean/i, ['ko'], 3],
    [/french|chanson/i, ['fr'], 3],
    [/electronic|techno|house|ambient|trip-hop|dubstep/i, ['de', 'fr'], 1],
    [/jazz/i, ['fr', 'ja'], 1],
  ];
  SD.langPlan = function (a) {
    const one = SD.langOf(a);
    if (one) return { langs: [one], share: one === 'cs' ? 4 : 3 };
    const g = String(a.genre || '').split('/')[0];   // the MAIN genre only: "Hip-hop / Jazz" stays a hip-hop record
    for (const [re, langs, share] of MIX) if (re.test(g)) return { langs, share };
    return null;
  };
  /* TYPING STYLES (12-09: "some people type differently than others, using emojis … most will be normal").
     A reviewer keeps one style everywhere (picked off their name): 70% as written; the rest emoji, CAPS
     emphasis, Proper capitals, trailing dots… or no full stops. Essays only take the light ones. */
  const EMO = { hi: ['🔥', '😭', '💿', '🫶', '✨', '🙏', '❤️', '🎧'], mid: ['🎧', '👌', '🙂', '💭', '🌙'], lo: ['😐', '🥱', '🤷'] };
  const LOUD = ['so', 'this', 'every', 'never', 'always', 'best', 'really', 'actually', 'whole', 'all'];
  function typeStyle(text, name, rating, essay) {
    const k = hash('style', name) % 20;
    const style = k < 14 ? '' : ['emoji', 'emoji', 'caps', 'proper', 'dots', 'nopunct'][k - 14];
    if (!style || (essay && style !== 'emoji' && style !== 'proper')) return text;
    if (style === 'emoji') {
      const set = rating >= 4 ? EMO.hi : rating >= 2.5 ? EMO.mid : EMO.lo, e1 = set[hash(name, 'e1') % set.length], e2 = set[hash(name, 'e2') % set.length];
      return text.replace(/\s*$/, '') + ' ' + (e1 === e2 ? e1 : e1 + e2);
    }
    if (style === 'caps') {
      let done = false;
      const t = text.replace(/\b(\w+)\b/g, w => (!done && LOUD.indexOf(w.toLowerCase()) >= 0) ? (done = true, w.toUpperCase()) : w);
      return t.replace(/\.(\s*)$/, '!!$1');
    }
    if (style === 'proper') return text.replace(/(^|[.!?]\s+|\n\n)([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/\bi\b/g, 'I').replace(/\bi'/g, "I'");
    if (style === 'dots') return text.replace(/\.\s+/g, '... ').replace(/\.\s*$/, '...');
    return text.replace(/\.(\s|$)/g, '$1').replace(/\s+$/, '');   // nopunct
  }

  /* LYRIC REFERENCES (12-09: "some reviews use the reference lyrics tool we made for mobile"). The app's
     composer puts a referenced line in as “line” between two U+2063 (invisible separator) — that pair is the
     whole marker, coloured by `SD.lyricHl` (the app's sdLyricHl, `.sd-lyric`). Here the lines are REAL: the
     album's top Deezer songs looked up on LRCLIB (keyless, CORS-open, the app's source too), fetched when
     Discover shows the album; then about 1 review in 6 (not yours, not a translated one) opens with one. */
  const LYR = new Map();   // album key → { song, lines } | null | a pending Promise
  function lrclib(artist, title) {
    const u = 'https://lrclib.net/api/search?artist_name=' + encodeURIComponent(artist) + '&track_name=' + encodeURIComponent(title);
    return fetch(u).then(r => r.ok ? r.json() : null).then(list => {
      const d = (list || []).find(x => x && x.plainLyrics && !x.instrumental);
      if (!d) return null;
      const seen = new Set();
      return d.plainLyrics.split('\n').map(l => l.trim()).filter(l => l.length >= 14 && l.length <= 72 && !/^[\[(]/.test(l)
        && !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase()));
    }).catch(() => null);
  }
  SD.lrclib = lrclib;   // 12-09: the review popup's Reference lyrics
  SD.lyricsFor = function (a) {
    const h = LYR.get(a.key);
    if (h !== undefined) return h instanceof Promise ? h : Promise.resolve(h);
    const p = SD.tracks(a).then(list => {
      const top = (list || []).slice().sort((x, y) => y.rank - x.rank).slice(0, 3);
      return top.reduce((acc, t) => acc.then(got => got || lrclib(t.artist || a.artist, t.title)
        .then(lines => lines && lines.length >= 4 ? { song: t.title, lines } : null)), Promise.resolve(null));
    }).catch(() => null).then(v => { LYR.set(a.key, v); if (v) refStore('ly', a.key, { song: v.song, lines: v.lines.slice(0, 40) }); return v; });
    LYR.set(a.key, p);
    return p;
  };
  SD.cachedLyrics = a => { const h = LYR.get(a.key); return h && !(h instanceof Promise) ? h : refStore('ly', a.key); };
  const LYR_TAIL = ['this line lives in my head now.', 'the way this line hits on the third listen.', 'i think about this line way too much.',
    "tell me this isn't one of the lines of the year.", 'this part. every single time.', 'had to stop what i was doing the first time i heard this.'];
  /* SONG REFERENCES (12-09: "a song reference where songs in the album are highlighted orange-red"): about 1
     review in 5 without a lyric names one of the album's real songs (its Deezer tracklist, top 6 by plays), the
     title between two U+2062 (invisible times) → `.sd-song`. {S} = the song. */
  const SONG_SAY = {
    hi: ['{S} is the best thing on here.', '{S} on repeat for a week straight.', 'the run from {S} onward is unreal.', '{S} is the one i keep coming back to.',
      'skip whatever you want but not {S}.', 'nobody is talking about {S} enough.'],
    lo: ['{S} is the only one that really landed for me.', '{S} is good, the rest i could take or leave.', 'came for {S}, stayed for… not much else.'],
  };
  // 12-09 round 2 (Eric: "more reviews should have song references, the longer ones multiple, and some people might
  // organise their review by song"): ~2 in 5 reviews name a song; an essay's later paragraphs each usually pick
  // up their own (different) song; and ~1 in 8 non-essay reviews is TRACK BY TRACK — an intro, 4–6 songs in
  // album order each with a quick take, then the reviewer's own words to close.
  const ESSAY_SONG = ['{S} is where it all comes together.', 'by the time {S} hits, you get it.', "listen to how {S} ends and tell me that's not on purpose.",
    '{S} is the moment i point people to.', 'even {S}, which i skipped at first, makes sense in context.', '{S} carries more of this than it gets credit for.'];
  const TBT_INTRO = ['track by track because i have thoughts:', 'going song by song on this one.', 'quick rundown:', 'ok track by track.'];
  const TBT = {
    hi: ['best hook on the record', 'the one i keep replaying', 'quietly the best thing here', 'that bridge. that BRIDGE',
      'the production on this is unreal', 'grows every single listen', 'skip-proof', 'the heart of the album'],
    first: ['sets the whole mood in under a minute', 'what an opener'], last: ['perfect closer, no notes', 'the ending wrecked me'],
    lo: ['fine, a bit long', "didn't click for me yet", 'good idea, flat chorus', 'the one i skip', 'saved by its last minute', 'best of a mixed bunch'],
  };
  // a review's words as shown: with its lyric / song references, once the album's lyrics / tracklist are in
  SD.revText = function (r) {
    if (!r.text || r.tr || r.mine) return r.text || '';
    const a = r.album, parts = r.text.split(/\n{2,}/), L = SD.cachedLyrics(a), T = SD.refTracks(a);
    const songs = T && T.length > 1 ? T.slice().sort((x, y) => y.rank - x.rank) : null;   // most played first
    const mark = t => '⁢' + t.title + '⁢';
    const pick = k => songs[(hash(a.key, r.name, 'sp') + k * 3) % Math.min(songs.length, 8)];   // k-th distinct-ish song
    // TRACK BY TRACK
    if (songs && songs.length >= 4 && parts.length === 1 && hash(a.key, r.name, 'tbt') % 6 === 0) {
      const n = Math.min(songs.length, 4 + hash(r.name, 'tn') % 3), chosen = [];
      for (let k = 0; chosen.length < n && k < songs.length * 2; k++) { const t = songs[(hash(a.key, r.name, 'tb') + k * 5) % songs.length]; if (chosen.indexOf(t) < 0) chosen.push(t); }
      chosen.sort((x, y) => (x.pos || 0) - (y.pos || 0));
      const last = Math.max(...songs.map(t => t.pos || 0)), base = hash(a.key, r.name, 'tc');
      const lines = chosen.map((t, k) => {   // the opener / the closer get their own lines; no take twice in one review
        const pool = t.pos === 1 ? TBT.first : t.pos === last ? TBT.last : r.rating >= 3.5 || hash(r.name, t.title, 'm') % 3 ? TBT.hi : TBT.lo;
        return mark(t) + ' — ' + pool[(base + k * 3) % pool.length];
      });
      return [TBT_INTRO[hash(r.name, 'ti') % TBT_INTRO.length]].concat(lines, parts[0]).join('\n\n');
    }
    // the opener: a lyric (1 in 6, when lyrics are in) or a song (2 in 5)
    if (L && !(hash(a.key, r.name, 'lyr') % 6)) {
      const line = L.lines[hash(a.key, r.name, 'll') % L.lines.length], tail = LYR_TAIL[hash(r.name, 'lt') % LYR_TAIL.length];
      parts[0] = '⁣“' + line + '”⁣ ' + tail + ' ' + parts[0];
    } else if (songs && hash(a.key, r.name, 'song') % 5 < 3) {
      const say = r.rating >= 3.5 ? SONG_SAY.hi : SONG_SAY.lo;
      parts[0] = parts[0].replace(/\s*$/, '') + ' ' + say[hash(r.name, 'ss') % say.length].replace('{S}', mark(pick(0)));
    }
    // an essay's later paragraphs: most pick up their own song
    if (songs && parts.length > 2) for (let k = 1; k < parts.length; k++) {
      if (hash(a.key, r.name, 'ep', k) % 4 === 0) continue;
      parts[k] = parts[k].replace(/\s*$/, '') + ' ' + ESSAY_SONG[hash(r.name, 'es', k) % ESSAY_SONG.length].replace('{S}', mark(pick(k)));
    }
    return parts.join('\n\n');
  };
  // the markers → coloured spans (on already-escaped HTML): lyric = amber .sd-lyric, song = orange-red .sd-song
  SD.lyricHl = html => String(html).replace(/⁣([^⁣]*)⁣/g, '<span class="sd-lyric">$1</span>')
    .replace(/⁢([^⁢]*)⁢/g, '<span class="sd-song">$1</span>');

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
    const plan = SD.langPlan(a), took = {};   // took[lang] = local names / quotes used on this album so far
    a._revs = base.map((r, i) => {
      let tr = '', lang = '';
      if (plan && !r.friend && hash(a.album, 'intl', i) % 5 < plan.share) {   // a local reviewer, in a language that suits the album
        const l = plan.langs[hash(a.album, 'il', i) % plan.langs.length], L = INTL[l], n = took[l] || 0;
        if (L && n < L.names.length) {
          const k = (hash(a.album, 'iq', l) + n * 5) % L.q.length;
          r = { name: L.names[(hash(a.album, 'in', l) + n) % L.names.length], text: L.q[k][0] }; tr = L.q[k][1]; lang = l; took[l] = n + 1;
        }
      }
      const rnd = SD.rand('rv::' + a.album + '::' + r.name + '::' + i);
      const rating = r.friend && r.rating ? r.rating : rpool[Math.floor(rnd() * rpool.length)];
      const h = hash(a.album, 'len', r.name, i);
      let text = r.text || '';
      if (!tr && !(h % 2) && P.REV_MORE.length) {
        const n = 2 + (h >> 4) % 4, extra = [];
        for (let k = 0; k < n; k++) { const x = P.REV_MORE[(h >> (6 + k * 4)) % P.REV_MORE.length]; if (extra.indexOf(x) < 0) extra.push(x); }
        text = text.replace(/\s+$/, '') + (/[.!?)]$/.test(text.trim()) ? ' ' : '. ') + extra.join(' ');
      }
      const essay = !tr && r.text && hash(a.album, 'essay', r.name, i) % 4 === 0;
      if (essay) {   // the long one: quote + three paragraphs (see ESSAY)
        const fill = s => s.replace(/\{A\}/g, a.album).replace(/\{R\}/g, a.artist);
        text = [text.trim()].concat(ESSAY.map((g, k) => fill(g[hash(a.album, r.name, 'es', k) % g.length]))).join('\n\n');
      }
      if (!tr && !r.friend) text = typeStyle(text, r.name, rating, essay);
      return {
        id: a.key + '::' + r.name, album: a, name: r.name, friend: !!r.friend, rating, text, tr, lang,
        ago: AGO[hash(a.album, r.name, 'ago') % AGO.length],
        likes: 3 + hash(a.album, r.name, 'lk') % 640 + (essay ? 120 + hash(a.album, r.name, 'lk2') % 420 : 0), comments: hash(a.album, r.name, 'cm') % 7,
      };
    });
    return a._revs;
  };
  SD.myReview = function (a) {
    const m = SD.mark(a.key);
    if (!m.rating && !m.text) return null;
    const e = SD.myEngage(a.key);
    return { id: a.key + '::you', album: a, name: 'you', mine: true, rating: m.rating || 0, text: m.text || '', ago: 'now', likes: e.likes, comments: e.comments };
  };
  // 12-09 MOCK: likes + comments other people left on YOUR review of an album (seeded, steady per album;
  // written reviews draw far more than a bare rating). Summed in the avatar menu as your "interactions".
  SD.myEngage = function (key) {
    const m = SD.mark(key);
    if (!m.rating && !m.text) return { likes: 0, comments: 0 };
    const long = (m.text || '').length > 160;
    return { likes: 2 + hash(key, 'my-l') % (m.text ? (long ? 240 : 120) : 18), comments: hash(key, 'my-c') % (m.text ? (long ? 38 : 16) : 3) };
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
     we have the id. Order (12-09): Apple, Spotify, Deezer, YouTube. */
  const SVC = {}; ((window.SD_POOLS || {}).SVC || []).forEach(s => { SVC[s.id] = s; });
  // The marks carry fill="…" on the <svg>; the site's global `svg { fill: none; stroke: … }` beats an
  // attribute and turned them into outlines (the Deezer heart read wrong). Inline style beats the rule.
  const markOf = id => String((SVC[id] || {}).ico || '').replace(/^<svg([^>]*?)\sfill="([^"]*)"/, '<svg$1 style="fill:$2;stroke:none"');
  SD.services = function (a) {
    const q = encodeURIComponent(a.artist + ' ' + a.album);
    return [
      { id: 'apple', name: 'Apple Music', url: 'https://music.apple.com/us/search?term=' + q },
      { id: 'spotify', name: 'Spotify', url: 'https://open.spotify.com/search/' + q },
      { id: 'deezer', name: 'Deezer', url: a.deezerId ? 'https://www.deezer.com/album/' + a.deezerId : 'https://www.deezer.com/search/' + q },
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
