/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — THE PICKS (12-23): what Trending's picker and Discover's
   feed picker both offer, and the albums behind each choice. Change it here and
   both change.
     Popular = Deezer's album chart · Vibe › sub-vibe = a Deezer playlist ·
     Genre › subgenre = Deezer's chart / web/genrelists.js · Decade = our shelf
     + an editors' playlist.
   A new vibe = one line in VIBES: name: [playlist id (or several, mixed), { sub-vibe: playlist id }].
   Most are Deezer's own editors' lists, kept fresh by them; the rest are members' playlists,
   read over 12-23 (a member can delete theirs: the row then says it couldn't load).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, SUBS = window.SD_GENRE_LISTS || {};
  const VIBES = {
    'Chill': [1925105902, { 'Lo-fi': 1306085715, 'Sunset soul': 763487421, 'Bedroom pop': 10599416182, 'Slow R&B': 3196481502, 'Bedroom electronic': 1950224742, 'Ambient': 5826991102, 'Tropical house': 9028716702, 'Bossa nova': 5923153024, 'Dreamy': 8370474122 }],
    'Late night': [[3798764802, 5045193264, 15787215461, 2078652024], { 'Cozy': 3798764802, 'Grime': 2078652024, 'Night drive': 15787215461, 'After hours': 5045193264, 'Slow jams': 8869955482, 'Smoky jazz': 16117869103, 'Techno': 14241721501, 'Trip-hop': 8962764402, 'Dubstep': SUBS['Electronic|Dubstep'], 'Falling asleep': 1323023495 }],
    'Gym': [2153050122, { 'Rap': 1719648481, 'Rock': 1924357302, 'Metal': 1376669717, 'Phonk': 13663562001, 'Hardstyle': 16068312623, 'Boxing': 10264271362, 'Running': 1358731495, 'Yoga': 1379281715 }],
    'House party': [13577379741, { 'Hip-hop': 10335983602, 'House': 16134859543, 'Disco': 2015058202, '2000s': 1977689462, 'Pop': 1386208615, 'Reggaeton': 15892598483, 'Afrobeats': 13711170221, 'Dancehall': 12743777141, 'Indie': 2558779444, 'Hyperpop': SUBS['Electronic|Hyperpop'] }],
    'Christmas party': [3773404202, { 'Pop': 3833591862, 'Jazz': 3850597162, 'Soul': 16142311443, 'Hip-hop': 2503252744, 'Rock': 7008382984, 'Metal': 1071525581, 'Folk': 1471092965, 'Quiet piano': 6777052164 }],
    'Road trip': [3126664682, { 'Classic rock': 15887467503, 'Singalong': 2251726662, 'Country': 1187389263, 'Hip-hop': 14740104243, 'Desert rock': 15703642821, 'Synthwave': 5896949744, 'California': 8873759502 }],
    'Rainy day': [8606837642, { 'Jazz': 15989594263, 'Folk': 10883060842, 'Shoegaze': 955338625, 'Trip-hop': 8962764402, 'Piano': 10045285302, 'Blues': 2449519082, 'Sad covers': 8606836582 }],
    'Heartbreak': [14693592561, { 'Crying': 1910358422, 'Angry': 14707106041, 'Over it': 11081408402, 'Dancing it off': 10952731482, 'R&B': 15094099483, 'Rap': 7735117842, 'Indie': 16021818883, 'Emo': 10415648522, 'Country': 12338016971 }],
    'Studying': [8749343942, { 'Lo-fi': 8749345882, 'Piano': 6883508544, 'Classical': 15163182163, 'Jazz': 15880843741, 'Electronic': 16083689223, 'Downtempo': 16082747803, 'Video games': 14565781983 }],
    'Coffee shop': [9372936102, { 'Jazz': 7642412182, 'Acoustic': 15829224461, 'Bossa nova': 14531573863, 'Soul': 7393760844, 'Lo-fi': 10783752422, 'French': 15894185883 }],
    'Dinner with friends': [8188318022, { 'Jazz lounge': 1311336155, 'Soul': 4759428368, 'Italian': 13685056741, 'Bossa nova': 7655283162, 'Crooners': 3530284002, 'Cocktails': 1438407667, 'Indie disco': 1311460845 }],
    'Summer': [10361569942, { 'Pool party': 6392386924, 'Barbecue': 6126649404, 'Surf bar': 2199389622, 'Ibiza': 11340708804, 'Afrobeats': 3480617682, 'Indie': 16059603303, 'Rock': 9160725742, 'Country': 1187389263, 'Throwbacks': 14227394141 }],
    'Feel good': [7456464544, { 'Soul': 4485213484, 'Funk': 11938901461, 'Pop': 1964085082, 'Indie': 14141989781, '80s': 13439114043, '2000s': 8873748882, 'K-pop': 11235448504, 'Gospel': 1372403665, 'Morning': 1640842381 }],
  };
  const GENRES = Object.keys(SD.GENRE_TREE), CHART = Object.assign({ 'Folk': 466 }, SD.DZ_GENRE);
  // no Deezer chart, or a thin shelf: an editors' playlist fills it
  const LISTS = { 'World': SUBS['World|World'], 'Experimental': SUBS['Experimental|Experimental'], 'Indie': 7524846162, 'Punk': 1371750135, 'Country': 1130102843, '90s': 878989033, '80s': 867825522, '70s': 1470022445, '60s': 9002635962 };

  const decLabel = d => d < 2000 ? String(d).slice(2) + 's' : d + 's', decOf = a => Math.floor(a.year / 10) * 10;
  const byCount = () => SD.archive.filter(a => a.image).sort((x, y) => (y.reviewCount || 0) - (x.reviewCount || 0));
  const real = a => a.image && a.image.indexOf('d41d8cd98f00b204e9800998ecf8427e') < 0;   // not Deezer's no-artwork picture
  // the same record credited to several people (soloists, a cast) counts once: one per artist AND per cover
  const oneEach = l => { const seen = new Set(); return l.filter(a => real(a) && !seen.has(a.artist) && !seen.has(a.image) && seen.add(a.artist) && seen.add(a.image)); };
  // one album per artist first, then more by the same ones (composers, small scenes)
  const thenMore = l => { const a = oneEach(l), have = new Set(a.map(x => x.image)); return a.concat(l.filter(x => real(x) && !have.has(x.image) && have.add(x.image))); };
  // the year a song was registered, from its ISRC (CC XXX YY nnnnn): playlists carry no release dates
  const NOW = new Date().getFullYear(), recYear = c => { const y = /^[A-Z]{2}\w{3}\d{7}$/.test(c || '') ? +c.slice(5, 7) : -1; return y < 0 ? 0 : y + (2000 + y > NOW ? 1900 : 2000); };
  const list = id => id ? SD.dz('playlist/' + id + '/tracks?limit=100').then(r => ((r && r.data) || []).filter(x => x.album && x.artist && x.album.md5_image).map(x => { const a = SD.fromDz(x.album, x.artist); a._rec = a._rec || recYear(x.isrc); return a; })).catch(() => []) : Promise.resolve([]);
  const chart = (id, n) => SD.dz('chart/' + id + '/albums?limit=' + n).then(r => ((r && r.data) || []).filter(x => x.artist && x.title).map(x => SD.fromDz(x))).catch(() => []);
  // several playlists, a turn each
  const mix = ids => Promise.all(ids.map(list)).then(ls => { const out = []; for (let i = 0; i < 100; i++) ls.forEach(l => { if (l[i]) out.push(l[i]); }); return out; });

  let DEC = null;
  const decades = () => {
    if (DEC) return DEC;
    const count = {}; [1960, 1970, 1980, 1990].forEach(d => { count[d] = 0; });
    SD.archive.forEach(a => { if (a.image && a.year) count[decOf(a)] = (count[decOf(a)] || 0) + 1; });
    return (DEC = Object.keys(count).map(Number).filter(d => count[d] >= 8 || LISTS[decLabel(d)]).sort((x, y) => y - x).map(d => ({ d, name: decLabel(d) })));
  };
  const REISSUE = /remaster|deluxe|anniversar|expanded|reissue|best of|greatest|collection|essential|\blive\b|hits/i;
  const EDIT = Object.assign({ 'Indie': 85 }, CHART);   // genre → Deezer's editors' desk for it
  SD.picks = {
    // → the new ones for a choice: Deezer's editors' selection for Popular / a whole genre, else the pool's last two years, newest first
    fresh(t, w, s, pool) {
      if (t === 'Decade' && w !== decLabel(Math.floor(NOW / 10) * 10)) return Promise.resolve([]);   // nothing is new in the 90s
      const yr = a => a._rec || a.year || 0, late = pool.filter(a => yr(a) >= NOW - 1 && !REISSUE.test(a.album)).sort((x, y) => yr(y) - yr(x));
      const desk = t === 'Popular' ? 0 : t === 'Genre' && !s ? EDIT[w] : null;
      if (desk == null) return Promise.resolve(late);
      return SD.dz('editorial/' + desk + '/selection?limit=30').then(r => oneEach(((r && r.data) || []).filter(x => x.artist && x.title).map(x => SD.fromDz(x)).concat(late))).catch(() => late);
    },
    tabs: ['Popular', 'Vibe', 'Genre', 'Decade'],
    words: t => t === 'Vibe' ? Object.keys(VIBES) : t === 'Genre' ? GENRES : t === 'Decade' ? decades().map(x => x.name) : [],
    // what opens under a word ("All" is added by whoever draws it)
    subs: (t, w) => t === 'Vibe' && VIBES[w] ? Object.keys(VIBES[w][1])
      : t === 'Genre' && SD.GENRE_TREE[w] ? SD.GENRE_TREE[w].filter(s => s.toLowerCase() !== w.toLowerCase() && SUBS[w + '|' + s]) : [],
    // → the pick's albums from 20+ years ago. The shelf knows its years; a playlist's come from the ISRC (a remaster reads as new, so
    // what's left really is old). A whole genre or vibe also looks through a few of its subs, Popular through the decades' lists
    old(t, w, s, pool) {
      const cut = NOW - 20, yr = a => a.year || a._rec || 0, was = l => thenMore(l.filter(a => yr(a) && yr(a) <= cut && !/best of|greatest|\bhits\b|collection|essential|anthology|karaoke|tribute/i.test(a.album)));
      if (t === 'Decade') return Promise.resolve(decades().find(x => x.name === w).d < cut - 5 ? thenMore(pool) : []);
      const shelf = t === 'Popular' ? byCount() : t === 'Genre' ? byCount().filter(a => SD.pickMatch(a, s || w)) : [];
      const more = s ? [] : t === 'Popular' ? ['60s', '70s', '80s', '90s'].map(d => LISTS[d])
        : (l => l.filter((_, i) => i % Math.ceil(l.length / 5) === 0))(SD.picks.subs(t, w)).map(x => t === 'Vibe' ? VIBES[w][1][x] : SUBS[w + '|' + x]);
      return (more.length ? mix(more) : Promise.resolve([])).then(l => was(shelf.concat(pool, l)));
    },
    // → every album for a choice, best first (one per artist, then more by the same ones); [] if Deezer can't be reached
    albums(t, w, s) {
      if (t === 'Popular') return chart(0, 60).then(l => l.length ? oneEach(l) : byCount());
      if (t === 'Vibe') return s ? list(VIBES[w][1][s]).then(thenMore) : mix([].concat(VIBES[w][0])).then(thenMore);
      if (t === 'Genre' && s) return list(SUBS[w + '|' + s]).then(l => thenMore(l.concat(byCount().filter(a => SD.pickMatch(a, s)))));
      const dec = t === 'Decade' && decades().find(x => x.name === w), shelf = byCount().filter(a => dec ? decOf(a) === dec.d : SD.pickMatch(a, w));
      return (!dec && CHART[w] && !LISTS[w] ? chart(CHART[w], 50) : list(LISTS[w])).then(l => dec ? shelf.concat(oneEach(shelf.concat(l)).filter(a => shelf.indexOf(a) < 0)) : oneEach(l.concat(shelf)));
    },
  };
})();
