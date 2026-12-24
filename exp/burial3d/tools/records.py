# Burial's records -> tex/records.webp: 26 real sleeves (5 across, 409.6 px each) and, in the last row, their spines. Run from exp/burial3d.
# Covers from Deezer's public API, by album id. Order here = the numbers used in src/furniture.js.
import io, json, os, urllib.request as u
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont, ImageStat
R = [(8045388,'UNTRUE',2007),(100535462,'BURIAL',2006),(8136240,'KINDRED EP',2012),(8062916,'RIVAL DEALER',2013),(278178742,'ANTIDAWN EP',2022),(119651522,'TUNES 2011-2019',2019),
 (8045444,'STREET HALO',2011),(8062912,'TRUANT / ROUGH SLEEPER',2012),(8045432,'GHOST HARDWARE',2007),(8045430,'DISTANT LIGHTS',2006),(8045426,'SOUTH LONDON BOROUGHS',2005),(14971525,'TEMPLE SLEEPER',2015),
 (14670508,'YOUNG DEATH / NIGHTMARKET',2016),(41591521,'SUBTEMPLE / BEACHFIRES',2017),(47744432,'RODENT',2017),(100531152,'CLAUSTRO / STATE FOREST',2019),(190487692,'HER REVOLUTION / HIS ROPE',2020),(225520962,'CHEMZ / DOLPHINZ',2021),
 (225188482,'SHOCK POWER OF LOVE EP',2021),(365694057,'STREETLANDS EP',2022),(695647941,'INFIRMARY / UNKNOWN SUMMER',2023),(537007402,'DREAMFEAR / BOY SENT FROM ABOVE',2024),(590871872,'PHONEGLOW / EYES GO BLANK',2024),(786598601,'COMAFIELDS / IMAGINARY FESTIVAL',2025),
 (1159257521,'SHY OCCULT / LATERS',2026),(704826551,'FABRICLIVE 100',2018)]
def get(r):
    a = json.load(u.urlopen(f'https://api.deezer.com/album/{r[0]}', timeout=30)); return Image.open(io.BytesIO(u.urlopen(a['cover_xl'], timeout=30).read())).convert('RGB')
with ThreadPoolExecutor(4) as p: C = list(p.map(get, R))
W, K = 2048, 2048 / 5; A = Image.new('RGB', (W, round(K * 6)), (12, 12, 13)); D = ImageDraw.Draw(A)
for i, c in enumerate(C):
    x, y = round(i % 5 * K), round(i // 5 * K); A.paste(c.resize((round((i % 5 + 1) * K) - x, round((i // 5 + 1) * K) - y), Image.LANCZOS), (x, y))
fp = next((f for f in (os.path.expanduser('~/Downloads/DM_Sans,Space_Mono/DM_Sans/DMSans-VariableFont_opsz,wght.ttf'), 'C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/arial.ttf') if os.path.exists(f)))
F = ImageFont.truetype(fp, 12); X0, Y0, H = round(K) + 4, round(K * 5), 15.75          # spines: 26 strips right of the last cover
for i, (c, r) in enumerate(zip(C, R)):
    m = tuple(round(v) for v in ImageStat.Stat(c.resize((40, 40)).crop((0, 0, 4, 40))).mean); y = Y0 + i * H; D.rectangle((X0, y, W, y + H), fill=m)
    ink = (22, 22, 24) if sum(m) > 380 else (214, 216, 218); D.text((X0 + 60, y + H / 2), 'BURIAL', font=F, fill=ink, anchor='lm'); D.text((X0 + 190, y + H / 2), r[1], font=F, fill=ink, anchor='lm'); D.text((W - 60, y + H / 2), str(r[2]), font=F, fill=ink, anchor='rm')
T = [[r[0], r[1].title().replace(' Ep', ' EP').replace(' Of ', ' of '), r[2]] for r in R]
open('src/discs.js', 'w', encoding='utf-8', newline='\n').write('// Burial, 26 releases: Deezer album id, title, year. Written by tools/records.py; the order is the order in tex/records.webp\nexport const DISCS = [\n' + ''.join('  ' + json.dumps(t, ensure_ascii=False) + ',\n' for t in T) + '];\n')
A.save('tex/records.webp', quality=86, method=6); print(A.size, os.path.getsize('tex/records.webp') // 1024, 'KB', fp)
