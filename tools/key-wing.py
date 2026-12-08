"""Key the flat slate background out of a wing painting -> transparent PNG.
Usage: python tools/key-wing.py images/mk/top-wing-src.jpg images/mk/top-wing.png
Only background CONNECTED to the image border is removed (flood fill), so dark
shadows inside the wing stay. Edges get a soft alpha ramp by colour distance."""
import sys
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(np.float32)
H, W, _ = a.shape
# background colour = median of the border pixels
border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
bg = np.median(border, axis=0)
dist = np.sqrt(((a - bg) ** 2).sum(axis=2))
# bg-like region, then keep only the part connected to the border
near = (dist < 9).astype(np.uint8) * 255
m = Image.fromarray(near, 'L').copy()   # .copy(): a fromarray image can be read-only, and floodfill then silently does nothing
for seed in [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1), (W // 2, 0), (W // 2, H - 1), (0, H // 2), (W - 1, H // 2)]:
    if m.getpixel(seed) == 255:
        ImageDraw.floodfill(m, seed, 128)
conn = (np.asarray(m) == 128)
# grow the connected region a little so the soft ramp covers the fringe
conn_img = Image.fromarray((conn * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
conn = np.asarray(conn_img) > 0
soft = np.clip((dist - 3) / 16, 0, 1)
alpha = np.where(conn, soft, 1.0)
# de-spill: pull the slate tint out of semi-transparent edge pixels
rgb = a.copy()
k = (alpha > 0) & (alpha < 1)
rgb[k] = np.clip((a[k] - bg * (1 - alpha[k, None])) / np.maximum(alpha[k, None], 0.05), 0, 255)
rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
img = Image.fromarray(rgba, 'RGBA')
bbox = img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
img = img.crop(bbox)
# keep it light: max 1400px tall
if img.height > 1400:
    img = img.resize((round(img.width * 1400 / img.height), 1400), Image.LANCZOS)
img.save(out, optimize=True)
print('bg', bg.round(), 'size', img.size, 'bbox', bbox)
