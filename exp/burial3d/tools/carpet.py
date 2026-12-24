"""tex/carpet.webp: a deep cut-pile carpet, made here (no photo). 0.8 m of tufts that wrap at the edges.
R, G = normal x, y; B = height. Idea from backyard-pov's rug.py: every tuft has its own lean, height and twist."""
import numpy as np, os
from PIL import Image
S, N = 1024, 128; r = np.random.default_rng(4); H = np.zeros((S, S), np.float32)
def smooth(k, seed):
    q = np.random.default_rng(seed).normal(size=(S, S)); f = np.fft.fftfreq(S); g = np.exp(-(f[:, None] ** 2 + f[None] ** 2) * (S / k) ** 2 / 2); a = np.fft.ifft2(np.fft.fft2(q) * g).real; return a / a.std()
lx, ly, tall = smooth(7, 1), smooth(7, 2), smooth(12, 3); p = S / N
for j in range(N):
    for i in range(N):
        x, y = (i + .5 * (j % 2) + r.uniform(.15, .85)) * p, (j + r.uniform(.15, .85)) * p; a, b = int(y) % S, int(x) % S
        w = p * r.uniform(.62, 1.0); top = .72 + .10 * tall[a, b] + r.normal(0, .13); dx, dy = (.35 * lx[a, b] + r.normal(0, .6)) * w, (.35 * ly[a, b] + r.normal(0, .6)) * w
        R = int(w * 1.7) + 2; X, Y = np.meshgrid(np.arange(int(x) - R, int(x) + R + 1), np.arange(int(y) - R, int(y) + R + 1)); u, v = X - x, Y - y; d = np.hypot(u - dx * .5, v - dy * .5) / w; th = np.arctan2(v, u); ph, k = r.uniform(0, 6.28), r.integers(5, 9)
        z = top * np.clip(1 - d ** 1.5, 0, 1) ** .8 * (1 + .26 * np.sin(k * th + ph + d * 4) * np.clip(d * 1.6, 0, 1)) + .10 * (u * dx + v * dy) / (w * w) * (d < 1)          # yarn ends splay out in strands
        H[Y % S, X % S] = np.maximum(H[Y % S, X % S], z)
f = r.normal(size=(S, S)); f = (f + np.roll(f, 1, 0) + np.roll(f, 1, 1)) / 3; H = np.clip(H + .11 * f * (H > .05), 0, 1)                                                          # fuzz
gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * 2.6; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * 2.6; n = np.sqrt(gx * gx + gy * gy + 1)
o = np.stack([-gx / n * .5 + .5, -gy / n * .5 + .5, H], -1); p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../tex/carpet.webp')
Image.fromarray((o * 255).round().astype(np.uint8)).save(p, quality=84, method=5); print('height mean', H.mean(), os.path.getsize(p) // 1024, 'KB')
