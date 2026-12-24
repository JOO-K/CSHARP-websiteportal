"""Finds a Deezer playlist for every subgenre of GENRE_TREE (web/pools.js) → web/genrelists.js, for the Trending picker.

Prefers Deezer's own editors, then a title that is the genre's name, then size / fans. FIX pins the ones the search
gets wrong ("Main|Sub": playlist id) and ASK rewords ambiguous names ("Main|Sub": search words).
Run:  python tools/gen-genre-lists.py      (about a minute; prints what it picked so it can be read over)
"""
import json, re, subprocess, sys, threading, time, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
ROOT = Path(__file__).resolve().parent.parent
ASK = {
    'Hip-Hop|Experimental': 'experimental hip hop', 'Hip-Hop|Korean': 'k-hip hop', 'Hip-Hop|Conscious': 'conscious rap', 'Hip-Hop|Abstract': 'abstract hip hop',
    'Hip-Hop|Gangsta': 'gangsta rap', 'Hip-Hop|Trap': 'trap rap', 'Hip-Hop|Drill': 'drill rap',
    'R&B|Alternative': 'alternative r&b', 'R&B|Contemporary': 'contemporary r&b', 'R&B|Electronic soul': 'electronic soul', 'R&B|Boogie': 'boogie funk',
    'Rock|Psychedelic': 'psychedelic rock', 'Metal|Doom': 'doom metal', 'Metal|Sludge': 'sludge metal', 'Metal|Thrash': 'thrash metal', 'Metal|Symphonic': 'symphonic metal',
    'Punk|Hardcore': 'hardcore punk', 'Punk|Anarcho': 'anarcho punk', 'Punk|Oi': 'oi punk', 'Punk|Crust': 'crust punk', 'Punk|No wave': 'no wave',
    'Folk|Songwriter': 'singer songwriter', 'Folk|Traditional': 'traditional folk', 'Folk|Celtic': 'celtic folk', 'Folk|Appalachian': 'appalachian folk',
    'Country|Outlaw': 'outlaw country', 'Country|Nashville': 'nashville country', 'Country|Bakersfield': 'bakersfield sound', 'Country|Red dirt': 'red dirt country',
    'Pop|Bubblegum': 'bubblegum pop', 'Indie|Twee': 'twee pop', 'Indie|Lo-fi': 'lo-fi indie', 'Indie|Indie electro': 'indie electronic', 'World|Asian Music': 'asian music', 'World|Latin': 'latin hits', 'World|Rai': 'raï', 'World|Dub': 'dub reggae',
    'Classical|Chamber': 'chamber music', 'Classical|Baroque': 'baroque classical', 'Classical|Romantic': 'romantic era classical', 'Classical|Renaissance': 'renaissance music', 'Classical|Impressionist': 'impressionist classical', 'Classical|Serialism': 'schoenberg webern',
    'Classical|Minimalism': 'minimalism classical', 'Classical|Neoclassical': 'neoclassical', 'Classical|Symphony': 'symphonies', 'Classical|Concerto': 'concertos', 'Classical|Sonata': 'sonatas', 'Classical|Choral': 'choral music',
    'Soundtrack|Video game': 'video game music', 'Soundtrack|Anime': 'anime', 'Soundtrack|Musical': 'musicals', 'Soundtrack|TV score': 'tv series soundtrack', 'Soundtrack|Trailer': 'trailer music', 'Soundtrack|Library': 'library music', 'Soundtrack|Orchestral': 'orchestral soundtrack',
    'Soundtrack|Synth score': 'synth soundtrack', 'Soundtrack|Jazz score': 'jazz soundtrack', 'Soundtrack|Horror score': 'horror soundtrack', 'Soundtrack|Western score': 'western soundtrack', 'Soundtrack|Documentary': 'documentary music', 'Soundtrack|Ambient score': 'ambient soundtrack', 'Soundtrack|Film score': 'film scores',
    'Experimental|Noise': 'noise music', 'Experimental|Drone': 'drone ambient', 'Experimental|Improvisation': 'free improvisation', 'Experimental|Field recording': 'field recordings', 'Experimental|Lowercase': 'lowercase music', 'Experimental|Glitch': 'glitch electronic', 'Experimental|Tape music': 'tape music',
    'Jazz|Modal': 'modal jazz', 'Jazz|Fusion': 'jazz fusion', 'Jazz|Swing': 'swing jazz', 'Jazz|Lounge': 'jazz lounge', 'Electronic|House': 'house music', 'Electronic|Electro': 'electro', 'Electronic|Jungle': 'jungle drum bass',
}
# read over 12-23: the search's own pick was a different genre
FIX = {
 'Electronic|Techno': 10578670022,
 'Electronic|House': 2265794682,
 'Electronic|Electro': 7344556144,
 'Hip-Hop|Korean': 10623356242,
 'Hip-Hop|Boom bap': 15274952723,
 'Hip-Hop|Drill': 10581717182,
 'R&B|Disco': 2015058202,
 'R&B|Funk': 3798795702,
 'Folk|Songwriter': 16034223183,
 'Folk|Folk rock': 1276857251,
 'Metal|Speed metal': 7247573104,
 'World|Highlife': 14095865821,
 'World|Ska': 13502501743,
 'World|Samba': 5449764382,
 'World|Rai': 9185106802,
 'World|Cumbia': 15863278101,
 'World|World': 1291570085,
 'Classical|Requiem': 1337090915,
 'Classical|Neoclassical': 16122857603,
 'Classical|Symphony': 15836531701,
 'Classical|Sonata': 14906965301,
 'Classical|Chamber': 5583576302,
 'Soundtrack|Horror score': 14247198421,
 'Experimental|Noise': 15814007941,
 'Experimental|Harsh noise': 15096187303,
 'Experimental|Glitch': 15182004803,
 'Experimental|Tape music': 15786667621,
 'Experimental|Electroacoustic': 15813870681,
 'Experimental|Avant-garde': 766601292,
 'Experimental|Experimental': 766601292,
 'Jazz|Hard bop': 66897344,
 'Jazz|Spiritual jazz': 16111033943,
 'Soundtrack|Musical': 4788498284,
 'Experimental|Field recording': 15746501661
}
# nothing on Deezer that fills a row
DROP = ['Classical|Serialism', 'Experimental|Onkyo', 'Soundtrack|Documentary']
lock, nxt = threading.Lock(), [0.0]
def get(path):
    for n in range(4):
        with lock:
            at = max(time.time(), nxt[0]); nxt[0] = at + .11
        time.sleep(max(0, at - time.time()))
        try:
            d = json.load(urllib.request.urlopen('https://api.deezer.com/' + path, timeout=10))
            if 'error' not in d: return d
        except Exception: pass
        time.sleep(1 + n)
    return {}
def norm(s):
    s = unicodedata.normalize('NFKD', s.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', ' ', s.replace('&', ' ')).strip()
def artists(id):
    seen = {}
    for x in get(f'playlist/{id}/tracks?limit=60').get('data', []): seen.setdefault(x['artist']['name'], 1)
    return list(seen)
def find(key):
    if key in FIX: return key, FIX[key], 'pinned', artists(FIX[key])
    q = ASK.get(key, key.split('|')[1]); want = norm(q); toks = want.split()
    def score(x):
        t = norm(x['title']); s = 0
        if re.search(r'christmas|noel|weihnacht|natal|navidad', t): return -99
        if 'eezer' in x['user']['name']: s += 4
        if t == want: s += 5
        elif re.search(r'\b' + want + r'\b', t): s += 4 - min(2, (len(t.split()) - len(toks)) * .4)
        else: s += 3 * sum(k in t for k in toks) / len(toks) - 2.5
        n = x['nb_tracks']; s += 1 if 30 <= n <= 400 else -3 if n < 15 else 0
        return s
    c = sorted(get('search/playlist?limit=50&q=' + urllib.parse.quote(q)).get('data', []), key=score, reverse=True)
    best = None
    for x in c[:3]:                      # the first with enough different artists for a full row
        a = artists(x['id'])
        if best is None or len(a) > len(best[3]): best = (key, x['id'], x['title'] + ' [' + x['user']['name'] + ']', a)
        if len(a) >= 14: return key, x['id'], x['title'] + ' [' + x['user']['name'] + ']', a
    return best or (key, 0, 'NOTHING', [])
def main():
    tree = json.loads(subprocess.run(['node', '-e', "global.window={};require('./web/pools.js');console.log(JSON.stringify(window.SD_POOLS.GENRE_TREE))"], cwd=ROOT, capture_output=True, check=True).stdout.decode('utf-8'))
    keys = [m + '|' + s for m in tree for s in tree[m] if s.lower() != m.lower()] + ['World|World', 'Experimental|Experimental']
    keys = [k for k in keys if k not in DROP]
    with ThreadPoolExecutor(8) as ex: res = list(ex.map(find, keys))
    for k, i, t, a in res: print(f"{k} -> {i} {t} ({len(a)}) {', '.join(a[:4])}"[:170])
    out = {k: i for k, i, t, a in res if i}
    (ROOT / 'web' / 'genrelists.js').write_text('/* GENERATED by tools/gen-genre-lists.py — "Genre|Subgenre": Deezer playlist id, for the Trending picker. Re-run it, don\'t hand-edit. */\nwindow.SD_GENRE_LISTS = ' + json.dumps(out, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
    print(len(out), 'of', len(keys))
if __name__ == '__main__': main()
