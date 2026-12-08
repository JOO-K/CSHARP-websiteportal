#!/usr/bin/env node
/* resolve-previews.js — the scalable "resolve once, serve to everyone" pattern.
 *
 * Resolves each rotation album's full tracklist + 30s preview URLs ONCE and
 * writes a cached catalog. Source is Deezer (free, no key, full coverage incl.
 * streaming exclusives) with an iTunes fallback. The client reads the cache
 * instead of calling any API live — so 10k users = 0 third-party calls at
 * runtime (each album was resolved a single time, here). This same script is the
 * seed of the real pipeline: swap the two writeFileSync() calls for Supabase
 * upserts and nothing else changes.
 *
 *   Run:  node tools/resolve-previews.js
 *   Out:  previews.json          (portable data — feeds Supabase later)
 *         vendor/previews.js      (browser global: window.__PREVIEW_CATALOG)
 *
 * Matcher notes: tries the album endpoint AND a song-search fallback, keeps
 * whichever returns more tracks. The song fallback rescues streaming-exclusives
 * that the album endpoint can't see (e.g. Frank Ocean – Blonde). Punctuation is
 * normalized so "Tyler, the Creator" matches "Tyler, The Creator".
 */

const fs = require('fs');
const path = require('path');

/* Keep in sync with the rotation in vendor/sd-data.js (ARCHIVE / trendingAlbums
 * / featuredAlbum). One line per album. */
const ALBUMS = [
  { artist: 'Tame Impala',        album: 'Currents' },
  { artist: 'SZA',                album: 'Ctrl' },
  { artist: 'Phoebe Bridgers',    album: 'Punisher' },
  { artist: 'Kendrick Lamar',     album: 'To Pimp a Butterfly' },
  { artist: 'Frank Ocean',        album: 'Blonde' },
  { artist: 'Tyler, the Creator', album: 'IGOR' },
  { artist: 'Mitski',             album: 'Be the Cowboy' },
  { artist: 'Floating Points',    album: 'Crush' },
];

const norm  = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const keyOf = (a) => norm(a.artist) + '|' + norm(a.album);
const enc   = encodeURIComponent;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'spindeck-resolver' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

const dedup = (tracks) => {
  const seen = new Set(), out = [];
  for (const t of tracks) { const k = norm(t.title); if (!seen.has(k)) { seen.add(k); out.push(t); } }
  return out;
};
const mapTracks = (rows) =>
  dedup(rows
    .filter((s) => s.previewUrl)
    .sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0))
    .map((s) => ({ title: s.trackName, trackNumber: s.trackNumber || 0, previewUrl: s.previewUrl })));

const upsize = (url) => (url || '').replace('100x100', '600x600') || null;

// PRIMARY source — Deezer. Free, no key, ~50 req/5s, CORS-open, and (crucially)
// full coverage of streaming-exclusive albums iTunes can't see: IGOR 12/12,
// Blonde 17/17. Preview URLs are 30s MP3s. NOTE: Deezer preview URLs can rotate
// over time — for the real pipeline, also store `deezerId` and refresh on a
// schedule rather than trusting a cached URL forever.
async function fromDeezer(al) {
  const nA = norm(al.album), nAr = norm(al.artist);
  const s = await getJson(`https://api.deezer.com/search/album?q=${enc(al.artist + ' ' + al.album)}&limit=10`);
  const data = s.data || [];
  const pick = data.find((a) => norm(a.title).includes(nA) && norm(a.artist && a.artist.name).includes(nAr))
            || data.find((a) => norm(a.artist && a.artist.name).includes(nAr))
            || data[0];
  if (!pick) return { tracks: [], method: 'NONE', artwork: null };
  const t = await getJson(`https://api.deezer.com/album/${pick.id}/tracks?limit=200`);
  const tr = dedup((t.data || [])
    .filter((x) => x.preview)
    .map((x, i) => ({ title: x.title, trackNumber: x.track_position || (i + 1), previewUrl: x.preview, deezerId: x.id })));
  return { tracks: tr, method: 'deezer', artwork: pick.cover_xl || pick.cover_big || null };
}

// FALLBACK source — iTunes (album endpoint, then a song-search that rescues some
// streaming-exclusives). Only used if Deezer comes back thin.
async function fromItunes(al) {
  const nA = norm(al.album), nAr = norm(al.artist);
  let best = { tracks: [], method: 'NONE', artwork: null };
  try {
    const ad = await getJson(`https://itunes.apple.com/search?term=${enc(al.artist + ' ' + al.album)}&entity=album&limit=10`);
    const pick = (ad.results || []).find(
      (a) => norm(a.collectionName).includes(nA) && norm(a.artistName).includes(nAr) && (a.trackCount || 0) > 2);
    if (pick) {
      const sd = await getJson(`https://itunes.apple.com/lookup?id=${pick.collectionId}&entity=song&limit=200`);
      const tr = mapTracks((sd.results || []).filter((s) => s.wrapperType === 'track'));
      if (tr.length > best.tracks.length) best = { tracks: tr, method: 'itunes-album', artwork: upsize(pick.artworkUrl100) };
    }
  } catch (e) { /* keep trying */ }
  try {
    const ss = await getJson(`https://itunes.apple.com/search?term=${enc(al.artist + ' ' + al.album)}&entity=song&limit=100`);
    const matches = (ss.results || []).filter((s) => norm(s.collectionName) === nA && norm(s.artistName).includes(nAr));
    const tr = mapTracks(matches);
    if (tr.length > best.tracks.length) best = { tracks: tr, method: 'itunes-song', artwork: best.artwork || upsize((matches[0] || {}).artworkUrl100) };
  } catch (e) { /* leave best */ }
  return best;
}

async function resolveAlbum(al) {
  // iTunes is PRIMARY: its preview URLs (audio-ssl.itunes.apple.com) carry no
  // expiring token, so a cached URL keeps working indefinitely — essential for a
  // prototype that's opened at arbitrary times. Deezer is the fallback ONLY for
  // albums iTunes can't cover (streaming-exclusives like IGOR / Blonde); those
  // Deezer URLs still carry an `hdnea=exp=…` token that rotates, so the runtime
  // (main.js §4) re-resolves live if a cached one has died.
  let best = { tracks: [], method: 'NONE', artwork: null };
  try { best = await fromItunes(al); } catch (e) { /* fall through */ }
  if (best.tracks.length < 3) {                     // iTunes thin/failed → try Deezer
    let dz = { tracks: [] };
    try { dz = await fromDeezer(al); } catch (e) {}
    if (dz.tracks.length > best.tracks.length) best = dz;
  }
  return best;
}

(async () => {
  const catalog = {};
  let total = 0;
  for (const al of ALBUMS) {
    process.stdout.write(`  ${al.artist} – ${al.album} ... `);
    const r = await resolveAlbum(al);
    catalog[keyOf(al)] = { artist: al.artist, album: al.album, artwork: r.artwork, method: r.method, tracks: r.tracks };
    total += r.tracks.length;
    console.log(`${r.tracks.length} tracks (${r.method})`);
    await sleep(500); // be polite to the iTunes rate limit
  }

  const root = path.resolve(__dirname, '..');
  fs.writeFileSync(path.join(root, 'previews.json'), JSON.stringify(catalog, null, 2));
  fs.writeFileSync(path.join(root, 'vendor', 'previews.js'),
    '/* GENERATED by tools/resolve-previews.js — do not hand-edit. */\n' +
    'window.__PREVIEW_CATALOG = ' + JSON.stringify(catalog) + ';\n');

  console.log(`\n✓ ${Object.keys(catalog).length} albums, ${total} tracks → previews.json + vendor/previews.js`);
})();
