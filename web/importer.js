/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — IMPORT YOUR MUSIC, `#/import` (12-23; opened
   from the home deck's Import box, the profile and the avatar menu). Ported
   from csharpdeveloper's import.js (the Import tab): the same file readers and
   the same 11 guides, copied over; the matching and saving use the website's
   own helpers. Files are read in the browser; only artist / album names go to
   Deezer, to find each record. An import only fills what's empty: it never
   overwrites a rating or review you already have.
     left = pick your app · middle = upload · right = that app's guide
   SD.importer = { marks(ids), read(name, text), paint() }.
   Runs on if you leave the page; the last result is kept in sdweb:import-last.
   ⚠ The guides were researched 12-17 from each company's help pages; menus move.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc;
  const MAX_ALBUMS = 300, MAX_TRACKS = 120, MAX_ARTISTS = 60;

  /* ── parsing ── */
  function parseCsv(text) {
    const rows = [];
    let row = [], f = '', q = false;
    text = String(text).replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); f = '';
        if (row.some(x => x !== '')) rows.push(row);
        row = [];
      } else f += c;
    }
    row.push(f); if (row.some(x => x !== '')) rows.push(row);
    return rows;
  }
  const hk = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const clean = s => String(s || '').replace(/\[\/?[a-z]+[^\]]*\]/gi, '').replace(/<[^>]+>/g, '').replace(/\s+\n/g, '\n').trim();
  const half = n => Math.round(n * 2) / 2;

  // → { source, albums: [{artist, album, rating, text, listened, fav}], tracks: [{artist, track, album?}], artists: [names] }
  function readFile(name, text) {
    const out = { source: '', albums: [], tracks: [], artists: [] };
    let json = null;
    if (/^\s*[\[{]/.test(text)) { try { json = JSON.parse(text); } catch (e) {} }
    if (json) {
      // Spotify YourLibrary.json
      if (!Array.isArray(json) && (json.tracks || json.albums || json.artists)) {
        out.source = 'Spotify library';
        (json.albums || []).forEach(a => a && a.artist && a.album && out.albums.push({ artist: a.artist, album: a.album, listened: true, fav: true }));
        (json.tracks || []).forEach(t => t && t.artist && t.album && out.albums.push({ artist: t.artist, album: t.album, listened: true }));
        (json.artists || []).forEach(a => a && (a.name || a.artist) && out.artists.push(a.name || a.artist));
        return out;
      }
      const arr = Array.isArray(json) ? json : [];
      const first = arr.find(x => x && typeof x === 'object') || {};
      // Spotify extended streaming history
      if ('master_metadata_album_album_name' in first) {
        out.source = 'Spotify streaming history';
        const plays = new Map();
        arr.forEach(p => {
          const ar = p && p.master_metadata_album_artist_name, al = p && p.master_metadata_album_album_name;
          if (!ar || !al || (p.ms_played || 0) < 30000) return;
          const k = ar + '\u0001' + al; plays.set(k, (plays.get(k) || 0) + 1);
        });
        [...plays].sort((x, y) => y[1] - x[1]).forEach(([k]) => { const [artist, album] = k.split('\u0001'); out.albums.push({ artist, album, listened: true }); });
        return out;
      }
      // Spotify basic streaming history (no album names: songs → their album on Deezer)
      if ('artistName' in first && 'trackName' in first) {
        out.source = 'Spotify streaming history';
        const plays = new Map();
        arr.forEach(p => { if (!p || (p.msPlayed || 0) < 30000) return; const k = p.artistName + '\u0001' + p.trackName; plays.set(k, (plays.get(k) || 0) + (p.msPlayed || 0)); });
        [...plays].sort((x, y) => y[1] - x[1]).forEach(([k]) => { const [artist, track] = k.split('\u0001'); out.tracks.push({ artist, track }); });
        return out;
      }
      // Apple Music Library Tracks (JSON objects with Album / Artist)
      const ka = Object.keys(first);
      const pick = re => ka.find(k => re.test(hk(k)));
      const kAlb = pick(/^(album|albumname|albumtitle)$/), kArt = pick(/^(albumartist|artist|artistname)$/);
      if (kAlb && kArt) {
        out.source = 'Apple Music library';
        const kLike = pick(/like|loved|rating/);
        arr.forEach(t => {
          const artist = t[pick(/^albumartist$/) || kArt] || t[kArt], album = t[kAlb];
          if (artist && album) out.albums.push({ artist, album, listened: true, fav: kLike ? /like|love|^1$|^true$/i.test(String(t[kLike])) : false });
        });
        return out;
      }
      return out;
    }

    const rows = parseCsv(text);
    if (rows.length < 2) return out;
    /* LAST.FM (12-17): Last.fm has no export of its own; the community
       lastfm-to-csv tool writes rows with NO header — artist, album, track,
       date. Every scrobble with an album counts as a listen of that album. */
    if (rows[0].length === 4 && /\d{1,2} \w{3} \d{4}|\d{4}-\d{2}-\d{2}/.test(rows[0][3]) &&
        !/^(artist|album|track|title)$/i.test(rows[0][0])) {
      out.source = 'Last.fm';
      const plays = new Map();
      rows.forEach(r => { const ar = (r[0] || '').trim(), al = (r[1] || '').trim(); if (ar && al) { const k = ar + '\u0001' + al; plays.set(k, (plays.get(k) || 0) + 1); } });
      [...plays].filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1]).forEach(([k]) => { const [artist, album] = k.split('\u0001'); out.albums.push({ artist, album, listened: true }); });
      return out;
    }
    const H = rows[0].map(hk), col = (...names) => names.map(n => H.indexOf(n)).find(i => i >= 0);
    const body = rows.slice(1);
    // Rate Your Music export
    const cTitle = col('title'), cFirst = col('firstname'), cLast = col('lastname'), cRate = col('rating'), cRev = col('review');
    if (cTitle != null && cLast != null && cRate != null) {
      out.source = 'Rate Your Music';
      body.forEach(r => {
        const artist = [r[cFirst] || '', r[cLast] || ''].join(' ').replace(/\s+/g, ' ').trim();
        const album = (r[cTitle] || '').trim();
        const n = parseFloat(r[cRate]) || 0;
        if (!artist || !album) return;
        out.albums.push({ artist, album, rating: n > 0 ? Math.max(0.5, half(n / 2)) : 0, text: cRev != null ? clean(r[cRev]) : '', listened: true });
      });
      return out;
    }
    // Any CSV with an artist and an album (Apple Play Activity / Library, other sites)
    const cAlb = col('album', 'albumname', 'albumtitle', 'release', 'releasetitle');
    // (12-17) + YouTube Music's Takeout "Artist Names" / "Artist Name 1", Deezer's "Song Title"
    const cArt = col('albumartist', 'artist', 'artistname', 'artists', 'artistnames', 'artistname1');
    const cSong = col('song', 'songname', 'songtitle', 'track', 'trackname', 'tracktitle', 'title', 'contentname');
    const cScore = col('rating', 'score', 'myrating', 'yourrating');
    const cText = col('review', 'reviewtext', 'notes', 'comment');
    if (cArt != null && (cAlb != null || cSong != null)) {
      out.source = /apple/i.test(name) ? 'Apple Music' : 'CSV file';
      // one scale for the whole file, off its highest score (the phone decides row by row: a 4 out of 10 became 4 stars)
      const top = cScore != null ? body.reduce((m, r) => Math.max(m, parseFloat(r[cScore]) || 0), 0) : 0, scale = top > 10 ? 20 : top > 5 ? 2 : 1;
      const seen = new Map();
      body.forEach(r => {
        const artist = (r[cArt] || '').trim(), album = cAlb != null ? (r[cAlb] || '').trim() : '';
        if (!artist) return;
        if (album) {
          const n = cScore != null ? (parseFloat(r[cScore]) || 0) / scale : 0;
          out.albums.push({ artist, album, rating: n > 0 ? Math.max(0.5, half(n)) : 0, text: cText != null ? clean(r[cText]) : '', listened: true });
        } else if (cSong != null && r[cSong]) {
          const k = artist + '\u0001' + r[cSong]; seen.set(k, (seen.get(k) || 0) + 1);
        }
      });
      [...seen].sort((x, y) => y[1] - x[1]).forEach(([k]) => { const [artist, track] = k.split('\u0001'); out.tracks.push({ artist, track }); });
    }
    return out;
  }

  /* ── matching + writing ── */
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\s\p{P}\p{S}]+/gu, '');
  function merge(albums) {
    const M = new Map();
    albums.forEach(a => {
      const k = norm(a.artist) + '|' + norm(a.album);
      const o = M.get(k);
      if (!o) { M.set(k, Object.assign({ hits: 1 }, a)); return; }
      o.hits++;
      if (!o.rating && a.rating) o.rating = a.rating;
      if (!o.text && a.text) o.text = a.text;
      o.fav = o.fav || a.fav; o.listened = o.listened || a.listened;
    });
    // reviews first, then ratings, then the most played / saved
    return [...M.values()].sort((x, y) => (!!y.text - !!x.text) || (!!y.rating - !!x.rating) || (y.hits - x.hits));
  }
  // (artist, album) → our record, through Deezer; the artist has to agree
  async function findAlbum(artist, title) {
    const own = SD.album(SD.keyOf({ artist, album: title }));
    if (own && own.image) return own;
    const want = norm(artist), pick = r => ((r && r.data) || []).find(a => a && a.artist && norm(a.artist.name) === want);
    const hit = pick(await SD.dz('search/album?limit=6&q=' + encodeURIComponent(`artist:"${artist}" album:"${title}"`)))
      || pick(await SD.dz('search/album?limit=6&q=' + encodeURIComponent(artist + ' ' + title)));
    return hit ? SD.fromDz(hit) : null;
  }
  async function trackToAlbum(t) {
    const r = await SD.dz('search/track?limit=5&q=' + encodeURIComponent(`artist:"${t.artist}" track:"${t.track}"`));
    const hit = ((r && r.data) || []).find(x => x && x.artist && x.album && norm(x.artist.name) === norm(t.artist));
    return hit ? { artist: hit.artist.name, album: hit.album.title } : null;
  }
  function writeAlbum(rec, a) {
    const m = SD.mark(rec.key), p = {};
    if (a.rating && !m.rating) p.rating = a.rating;
    if (a.text && !(m.text || '').trim()) p.text = a.text;
    if (a.listened && !m.listened) p.listened = true;
    if (a.fav && !m.fav) p.fav = true;
    if (!Object.keys(p).length) return null;
    SD.setMark(rec, p);
    return p.text ? 'review' : p.rating ? 'rating' : 'listened';
  }

  let ST = null, BUSY = false, SEL = 'spotify';   // ST: { k: 'progress' | 'done' | 'error', … }
  const set = s => { ST = s; paint(); };
  const fail = msg => set({ k: 'error', msg });
  async function run(file) {
    if (BUSY) { SD.toast('An import is already running'); return; }
    if (/\.zip$/i.test(file.name)) return fail('That’s the whole zip. Open it and upload the .csv or .json file inside.');
    if (/\.xlsx?$/i.test(file.name)) return fail('That’s a spreadsheet. Open it, save it as .csv and upload that.');
    BUSY = true;
    try {
      set({ k: 'progress', what: 'Reading ' + file.name, i: 0, n: 0 });
      const got = readFile(file.name, await file.text());
      if (!got.source || !(got.albums.length || got.tracks.length || got.artists.length)) return fail('We couldn’t read that file. It needs an artist column and an album or song column. Your app’s guide says which file to pick.');
      const c = { review: 0, rating: 0, listened: 0, artist: 0 }, missed = [], added = [];
      const capped = got.tracks.length > MAX_TRACKS;
      let n = 0;
      const tracks = got.tracks.slice(0, MAX_TRACKS);
      for (const t of tracks) {
        set({ k: 'progress', what: 'Finding the albums your songs are on', i: ++n, n: tracks.length });
        const a = await trackToAlbum(t).catch(() => null);
        if (a) got.albums.push(Object.assign(a, { listened: true }));
      }
      const every = merge(got.albums), albums = every.slice(0, MAX_ALBUMS);
      n = 0;
      await Promise.all(albums.map(a => findAlbum(a.artist, a.album).catch(() => null).then(rec => {
        if (!rec) missed.push(a.artist + ' · ' + a.album);
        else { const k = writeAlbum(rec, a); if (k) { c[k]++; added.push({ key: rec.key, album: rec.album, image: rec.image }); } }
        set({ k: 'progress', what: 'Matching your albums', i: ++n, n: albums.length, art: added.slice(-9) });
      })));
      got.artists.slice(0, MAX_ARTISTS).forEach(name => { if (!SD.artistFavs[name]) { SD.artistFavs[name] = Date.now(); c.artist++; } });
      if (c.artist) SD.save('artistfavs', SD.artistFavs);
      const done = { k: 'done', source: got.source, c, missed: missed.slice(0, 80), nMissed: missed.length, found: albums.length - missed.length + got.artists.length, capped: capped || every.length > MAX_ALBUMS, art: added.slice(0, 9) };
      SD.save('import-last', done);
      set(done);
    } catch (e) { fail('Something went wrong while importing. Try the file again.'); console.warn('import', e); }
    finally { BUSY = false; }
  }

  /* ── the guides: written from each company's own help pages (csharpdeveloper, 12-17) ── */
  const IMX = [
    { id: 'spotify', g: 'stream', name: 'Spotify', mark: 'S', bg: '#1db954', ink: '#0b0b0b', kind: 'official', wait: '~5 days',
      gets: ['Listened albums', 'Liked songs', 'Followed artists'],
      steps: ['Open your <b>Privacy settings</b> on spotify.com (Account → Privacy settings).',
              'Under <b>Download your data</b>, tick <b>Account data</b> and press <b>Request data</b>. Want every play you ever made? Tick <b>Extended streaming history</b> too (that one takes up to 30 days).',
              'Confirm with the link Spotify emails you right away.',
              'When the “your data is ready” email lands, download the zip and open it.'],
      file: 'YourLibrary.json  ·  or  Streaming_History_Audio_….json',
      open: { label: 'Open Spotify privacy', url: 'https://www.spotify.com/account/privacy/' },
      doc: { label: 'Spotify Support · Understanding my data', url: 'https://support.spotify.com/article/understanding-my-data/' } },
    { id: 'apple', g: 'stream', name: 'Apple Music', mark: '♪', bg: '#fa2d48', ink: '#fff', kind: 'official', wait: 'up to 7 days',
      gets: ['Your library', 'What you played', 'Loved songs'],
      steps: ['Sign in at <b>privacy.apple.com</b> with your Apple Account.',
              'Choose <b>Request a copy of your data</b>.',
              'Tick <b>Apple Media Services information</b>, continue, pick a file size and press <b>Complete request</b>.',
              'Apple emails you when it’s ready. Download it, unzip <b>Apple Media Services</b> and open the Apple Music Activity folder.'],
      file: 'Apple Music - Library Tracks.json  ·  or  Play History Daily Tracks.csv',
      open: { label: 'Open privacy.apple.com', url: 'https://privacy.apple.com/' },
      doc: { label: 'Apple Support · Get a copy of your data', url: 'https://support.apple.com/en-us/102208' } },
    { id: 'ytm', g: 'stream', name: 'YouTube Music', mark: '▶', bg: '#ff0033', ink: '#fff', kind: 'official', wait: 'hours to days',
      gets: ['Library songs', 'Albums they’re on'],
      steps: ['Go to <b>Google Takeout</b> (takeout.google.com) and press <b>Deselect all</b>.',
              'Scroll to <b>YouTube and YouTube Music</b>, tick it, then <b>All YouTube data included</b> → keep only <b>music-library-songs</b>.',
              'Press <b>Next step</b>, choose <b>Export once</b> as a .zip, then <b>Create export</b>.',
              'Google emails a download link. In the zip: Takeout → YouTube and YouTube Music → music (library and uploads).'],
      file: 'music-library-songs.csv',
      open: { label: 'Open Google Takeout', url: 'https://takeout.google.com/' },
      doc: { label: 'Google Account Help · Download your data', url: 'https://support.google.com/accounts/answer/3024190' } },
    { id: 'tidal', g: 'stream', name: 'TIDAL', mark: 'T', bg: '#000', ink: '#fff', kind: 'request', wait: 'ask support',
      gets: ['Your collection', 'What you played'],
      steps: ['TIDAL has no download button. Its Privacy Notice says to email <b>support@tidal.com</b>.',
              'Ask for “a copy of my personal data, including my music library and listening history”, from the email on your account.',
              'TIDAL replies with the files. Upload the one that lists your tracks or albums.'],
      file: 'the library / listening .csv they send',
      open: { label: 'Email TIDAL support', url: 'mailto:support@tidal.com?subject=Copy%20of%20my%20personal%20data&body=Hi%2C%20please%20send%20me%20a%20copy%20of%20my%20personal%20data%2C%20including%20my%20music%20library%20and%20listening%20history.' },
      doc: { label: 'TIDAL Privacy Notice', url: 'https://tidal.com/privacy' } },
    { id: 'amazon', g: 'stream', name: 'Amazon Music', mark: 'a', bg: '#25d1da', ink: '#0b0b0b', kind: 'official', wait: 'up to a month',
      gets: ['Your library', 'What you played'],
      steps: ['On amazon.com, open <b>Request Your Personal Information</b> (Help → Privacy).',
              'Pick <b>Request My Data</b>, choose the music category (or <b>Request All Your Data</b> at the bottom of the list) and press <b>Submit Request</b>.',
              'Click the confirmation link Amazon emails you, or the request never starts.',
              'A secure download link arrives by email. Unzip it and find the music folder.'],
      file: 'the music library / listening .csv',
      open: { label: 'Open Request My Data', url: 'https://www.amazon.com/hz/privacy-central/data-requests/preview.html' },
      doc: { label: 'Amazon Help · Request your personal information', url: 'https://www.amazon.com/gp/help/customer/display.html?nodeId=TP1zlemejtTn6pwYKS' } },
    { id: 'deezer', g: 'stream', name: 'Deezer', mark: 'D', bg: '#a238ff', ink: '#fff', kind: 'official', wait: 'up to 7 days',
      gets: ['Listening history', 'Favourites'],
      steps: ['On a computer, log in at <b>deezer.com</b> (the request isn’t in the app).',
              'Open <b>Account settings → Private information</b> and press <b>My personal data</b>.',
              'Enter the code Deezer emails you. A second email brings the download link (it expires after 30 days).',
              'The file is a spreadsheet (.xlsx): open it and save the listening history sheet <b>as .csv</b>.'],
      file: 'deezer-data_….xlsx  →  saved as .csv',
      open: { label: 'Open Deezer settings', url: 'https://www.deezer.com/account' },
      doc: { label: 'Deezer Support · Manage your privacy information', url: 'https://support.deezer.com/hc/en-gb/articles/360016118958' } },
    { id: 'soundcloud', g: 'stream', name: 'SoundCloud', mark: 'SC', bg: '#ff5500', ink: '#fff', kind: 'request', wait: 'ask support',
      gets: ['Listening history', 'Likes'],
      steps: ['SoundCloud has no download button: open the <b>Help Center</b> and start the <b>chatbot</b>.',
              'Ask for a <b>copy of your personal data</b> (a Subject Access Request). It includes your listening history.',
              'Download what they send. Some tracks can be missing if they aren’t available in your region.'],
      file: 'the listening history .csv',
      open: { label: 'Open SoundCloud Help', url: 'https://help.soundcloud.com/hc/en-us' },
      doc: { label: 'SoundCloud Help · Your listening history in a SAR', url: 'https://help.soundcloud.com/hc/en-us/articles/54853915859611' } },
    { id: 'lastfm', g: 'stream', name: 'Last.fm', mark: 'fm', bg: '#d51007', ink: '#fff', kind: 'community', wait: 'minutes',
      gets: ['Every scrobble', 'Albums you return to'],
      steps: ['Last.fm itself has no export, but your scrobbles are public, so a free community tool can read them.',
              'Open <b>lastfm-to-csv</b>, type your Last.fm username and let it run.',
              'Download the CSV. Albums you scrobbled at least twice come in as Listened.'],
      file: 'yourname.csv',
      open: { label: 'Open lastfm-to-csv', url: 'https://benjaminbenben.com/lastfm-to-csv/' },
      doc: { label: 'Last.fm · your library (needs to be public)', url: 'https://www.last.fm/settings/privacy' } },

    { id: 'rym', g: 'review', name: 'Rate Your Music', short: 'RYM', mark: 'RYM', bg: '#2c7be5', ink: '#fff', kind: 'official', wait: 'right away',
      gets: ['Ratings', 'Written reviews'],
      steps: ['Log in at <b>rateyourmusic.com</b> and open your profile.',
              'Scroll to the very bottom and click <b>export your data</b>, then <b>Begin export</b>.',
              'When it finishes, download the CSV. Ratings come over on Spindeck’s 5-star scale, reviews word for word.'],
      file: 'user_albums_export.csv',
      open: { label: 'Open Rate Your Music', url: 'https://rateyourmusic.com/' },
      doc: { label: 'Rate Your Music · your profile', url: 'https://rateyourmusic.com/' } },
    { id: 'aoty', g: 'review', name: 'Album of the Year', short: 'AOTY', mark: 'AOTY', bg: '#1f6f4a', ink: '#fff', kind: 'official', wait: 'right away',
      gets: ['Ratings', 'Reviews'],
      steps: ['Log in at <b>albumoftheyear.org</b> and open <b>Settings</b>.',
              'Use <b>Export ratings</b> (added April 2026) to download a .csv.',
              'Upload it here. Scores out of 100 become stars out of 5.'],
      file: 'your ratings .csv',
      open: { label: 'Open AOTY settings', url: 'https://www.albumoftheyear.org/settings/' },
      doc: { label: 'AOTY Changelog · rating export', url: 'https://www.albumoftheyear.org/changelog/' } },
    { id: 'musicboard', g: 'review', name: 'Musicboard', short: 'Musicboard', mark: 'MB', bg: '#ff3d5a', ink: '#fff', kind: 'community', wait: 'minutes',
      gets: ['Ratings', 'Reviews'],
      steps: ['Musicboard never shipped an export of its own. Your ratings are public, so a community tool can collect them.',
              'Open <b>Musicboard Exporter</b>, type your username and download the <b>album ratings CSV</b>.',
              'If it can’t reach Musicboard, try again later: it depends on Musicboard’s servers being up.'],
      file: 'album ratings .csv',
      open: { label: 'Open Musicboard Exporter', url: 'https://musicboardexport.bytecreator.dev/' },
      doc: { label: 'Musicboard Exporter · how it works', url: 'https://bytecreator.dev/blog/mb-export' } },
  ];
  const IX = {
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
  };
  const I = {
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>',
  };
  const SVC = {}; ((window.SD_POOLS || {}).SVC || []).forEach(s => { SVC[s.id] = s; });
  const LOGO = { spotify: 'spotify', apple: 'apple', deezer: 'deezer', ytm: 'ytmusic' };   // the real marks we have; the rest are letters, as on the phone
  const mark = p => { const s = SVC[LOGO[p.id]];
    return s ? `<span class="im-mk" style="background:${s.bg}">${s.ico.replace(/^<svg([^>]*?)\sfill="([^"]*)"/, '<svg$1 style="fill:$2;stroke:none"')}</span>`
      : `<span class="im-mk" data-l="${p.mark.length}" style="background:${p.bg};color:${p.ink}">${p.mark}</span>`; };
  const ACCEPT = '.csv,.json,.txt,.xlsx,.zip,text/csv,application/json';
  const up = (label, cls) => `<label class="btn ${cls}">${I.up}<span>${label}</span><input type="file" accept="${ACCEPT}"></label>`;
  const row = p => `<li><button type="button" class="im-app" data-im="${p.id}" aria-pressed="${p.id === SEL}">${mark(p)}<b>${esc(p.name)}</b><small>${esc(p.wait)}</small></button></li>`;
  const guide = p => `
    <h2 class="xp-h">From ${esc(p.name)}</h2>
    <p class="im-gets">${p.gets.map(esc).join(', ')}</p>
    <ol class="im-steps">${p.steps.map(s => `<li>${s}</li>`).join('')}</ol>
    <div class="im-file">${IX.file}<span><small>Upload this file</small>${p.file.split(/\s+·\s+or\s+/).map(f => `<b>${esc(f)}</b>`).join('<i>or</i>')}</span></div>
    <div class="im-btns"><a class="btn" href="${esc(p.open.url)}" target="_blank" rel="noopener">${I.out}<span>${esc(p.open.label)}</span></a></div>
    <a class="im-src" href="${esc(p.doc.url)}" target="_blank" rel="noopener">From ${esc(p.doc.label)}</a>`;
  function art() {   // three records as rows of a CSV, then as what they become
    const A = SD.archive.filter(a => a.image).slice(0, 3), R = [4.5, 4, 5];
    return `<div class="im-art" aria-hidden="true">
      <div class="im-sheet"><div class="im-sheet-n">${IX.file}export.csv</div><div class="im-r im-r--h"><span>artist</span><span>album</span><span>rating</span></div>
        ${A.map((a, i) => `<div class="im-r"><span>${esc(a.artist)}</span><span>${esc(a.album)}</span><span>${R[i] * 2}/10</span></div>`).join('')}</div>
      <div class="im-recs">${A.map((a, i) => `<span style="--i:${i}"><img src="${esc(a.image)}" alt=""><b>${R[i].toFixed(1)}</b></span>`).join('')}</div></div>`;
  }
  const plural = (n, w) => n ? [`${n} ${w}${n === 1 ? '' : 's'}`] : [];
  function middle() {
    const s = ST;
    if (!s || s.k === 'error') return `${art()}${s ? `<p class="im-err" role="alert">${esc(s.msg)}</p>` : ''}${up('Upload your file', 'btn-play im-up')}<p class="im-note">Your file isn’t uploaded. We only look up the names on Deezer.</p>`;
    const covers = l => l && l.length ? `<div class="im-in">${l.map(a => `<a href="#/album/${encodeURIComponent(a.key)}" title="${esc(a.album)}"><img src="${esc(a.image)}" alt="${esc(a.album)}"></a>`).join('')}</div>` : '';
    if (s.k === 'progress') return `<div class="im-st"><b>${esc(s.what)}</b><span class="im-bar"><i style="width:${s.n ? Math.round(s.i / s.n * 100) : 0}%"></i></span>${s.n ? `<small>${s.i} of ${s.n}</small>` : ''}</div>${covers(s.art)}`;
    const got = [...plural(s.c.review, 'review'), ...plural(s.c.rating, 'rating'), ...(s.c.listened ? [s.c.listened + ' listened'] : []), ...plural(s.c.artist, 'artist')];
    return `<div class="im-st"><b>${got.length ? 'Imported from ' + esc(s.source) : s.found ? 'You already had these' : 'Nothing could be matched'}</b>${got.length ? `<span class="im-ok">${got.join(' · ')}</span>` : ''}
        ${s.capped ? `<small>That’s a big file, so the first ${MAX_ALBUMS} albums came in.</small>` : ''}
        ${s.nMissed ? `<details><summary>${s.nMissed} couldn’t be found</summary><div>${s.missed.map(esc).join('<br>')}</div></details>` : ''}</div>
      ${covers(s.art)}
      <div class="im-btns">${SD.loggedIn() ? '<a class="btn btn-play" href="#/profile">See your profile</a>' : '<button type="button" class="btn btn-play" data-act="login">Log in to see them</button>'}<button type="button" class="btn" data-im-again>Import more</button></div>`;
  }
  function paint() { const m = document.querySelector('.im-mid'); if (m) m.innerHTML = middle(); }

  SD.artistFavs = SD.artistFavs || SD.load('artistfavs', {}) || {};
  SD.importer = { read: readFile, paint, marks: ids => ids.map(id => mark(IMX.find(p => p.id === id))).join('') };
  SD.pages.import = function (view) {
    view.innerHTML = `<div class="xp im-page">
      <section class="xp-top im">
        <div class="xp-l"><h2 class="xp-h">Where’s your music now?</h2><ul class="im-apps">${IMX.map(row).join('')}</ul></div>
        <div class="xp-c"><h1 class="xp-name">Bring your music with you</h1><p class="im-lead">Get a copy of your data from the app you use now, then upload it here. Your ratings, reviews and albums go on your profile.</p><div class="im-mid" aria-live="polite">${middle()}</div></div>
        <div class="xp-r im-guide">${guide(IMX.find(p => p.id === SEL))}</div>
      </section></div>`;
      const im = view.querySelector('.im');
      im.addEventListener('click', e => {
        const b = e.target.closest('[data-im]');
        if (b) {
          SEL = b.dataset.im;
          im.querySelectorAll('[data-im]').forEach(x => x.setAttribute('aria-pressed', x.dataset.im === SEL));
          const g = im.querySelector('.im-guide');
          g.innerHTML = guide(IMX.find(p => p.id === SEL));
          if (innerWidth <= 1100) g.scrollIntoView({ behavior: 'smooth', block: 'center' });   // narrow: the guide sits under the list
        } else if (e.target.closest('[data-im-again]')) set(null);
      });
      im.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) { e.target.value = ''; im.querySelector('.xp-c').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); run(f); } });
      // or drop the file anywhere on it
      im.addEventListener('dragover', e => { e.preventDefault(); im.classList.add('is-drop'); });
      im.addEventListener('dragleave', e => { if (!im.contains(e.relatedTarget)) im.classList.remove('is-drop'); });
      im.addEventListener('drop', e => { e.preventDefault(); im.classList.remove('is-drop'); const f = e.dataTransfer.files[0]; if (f) run(f); });
  };
})();
