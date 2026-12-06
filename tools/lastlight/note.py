"""The scavenger's note: EKOMS in a hand bad enough that each letter reads two ways
(E/F, K/R, O/D, M/N, S/5)."""
import math, random
import numpy as np, cv2
from PIL import Image

W, H = 1600, 1000
rng = random.Random(7)
np_rng = np.random.default_rng(7)


def fbm(h, w, scale, seed):
    r = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1
    for o in range(5):
        s = max(2, int(scale / 2 ** o))
        g = r.random((h // s + 3, w // s + 3)).astype(np.float32)
        out += amp * cv2.resize(g, ((w // s + 3) * s, (h // s + 3) * s), interpolation=cv2.INTER_CUBIC)[:h, :w]; amp *= 0.5
    return (out - out.min()) / (out.max() - out.min())


# parchment
n = fbm(H, W, 300, 1); n2 = fbm(H, W, 40, 2)
paper = np.stack([0.80 + 0.10 * n, 0.70 + 0.09 * n, 0.52 + 0.08 * n], -1) * (0.92 + 0.08 * n2[..., None])
for _ in range(4):                                    # grime and stains
    cx, cy, r = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(60, 220)
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.hypot(xx - cx, yy - cy) / r
    ring = np.exp(-((d - 1) ** 2) / 0.02) * 0.06 + np.clip(1 - d, 0, 1) ** 2 * 0.14
    paper *= (1 - ring[..., None] * np.array([0.6, 0.8, 1.0]))
for x in (W * 0.5,):                                  # fold crease
    paper[:, int(x) - 2:int(x) + 2] *= 0.86
paper[int(H * 0.52) - 2:int(H * 0.52) + 1, :] *= 0.88
# torn outline
pts = []
for i in range(180):
    t = i / 180
    if t < 0.25: x, y = 60 + t / 0.25 * (W - 120), 50
    elif t < 0.5: x, y = W - 60, 50 + (t - 0.25) / 0.25 * (H - 100)
    elif t < 0.75: x, y = W - 60 - (t - 0.5) / 0.25 * (W - 120), H - 50
    else: x, y = 60, H - 50 - (t - 0.75) / 0.25 * (H - 100)
    pts.append((x + rng.uniform(-14, 14), y + rng.uniform(-14, 14)))
mask = np.zeros((H, W), np.uint8); cv2.fillPoly(mask, [np.array(pts, np.int32)], 255, cv2.LINE_AA)
corner = np.array([(W - 60, 50), (W - 250, 40), (W - 50, 230)], np.int32); cv2.fillPoly(mask, [corner], 0, cv2.LINE_AA)
edge = cv2.GaussianBlur((mask > 0).astype(np.float32), (0, 0), 9)
paper *= (0.55 + 0.45 * edge[..., None])

# letters: strokes in a box 0..1 wide, 0..1.4 tall (y down)
L = {
    "E": [[(0.98, 0.05), (0.15, 0.02), (0.10, 0.62), (0.12, 1.30)], [(0.12, 0.64), (0.85, 0.60)], [(0.16, 1.30), (0.30, 1.29)]],
    "K": [[(0.18, 0.0), (0.12, 1.38)], [(0.50, 0.02), (0.88, 0.14), (0.80, 0.48), (0.20, 0.66)], [(0.36, 0.62), (0.95, 1.36)]],
    "O": [[(0.30, 0.04), (0.22, 0.70), (0.26, 1.34), (0.70, 1.20), (0.92, 0.70), (0.72, 0.12), (0.30, 0.04), (0.38, 0.20)]],
    "M": [[(0.08, 1.38), (0.12, 0.05), (0.52, 1.10), (0.86, 0.30), (0.95, 0.48)]],
    "S": [[(0.95, 0.05), (0.25, 0.08), (0.18, 0.60), (0.70, 0.56), (0.92, 0.95), (0.72, 1.32), (0.12, 1.25)]],
}
ink = np.zeros((H, W), np.float32)
x0, base, size = 200, 310, 265
for ch in "EKOMS":
    slant = rng.uniform(0.18, 0.32); sc = size * rng.uniform(0.92, 1.1); dy = rng.uniform(-30, 30)
    for stroke in L[ch]:
        P = []
        for (u, v) in stroke:
            u2 = u + rng.uniform(-0.07, 0.07); v2 = v + rng.uniform(-0.07, 0.07)
            P.append((x0 + (u2 + slant * (1.4 - v2)) * sc * 0.72, base + dy + v2 * sc * 0.72))
        # densify and draw as pressure-varying dabs
        dense = []
        for (ax, ay), (bx, by) in zip(P[:-1], P[1:]):
            k = int(math.hypot(bx - ax, by - ay) / 2) + 1
            for i in range(k):
                t = i / k; dense.append((ax + (bx - ax) * t, ay + (by - ay) * t))
        dense.append(P[-1])
        ph = rng.random() * 6
        for i, (px, py) in enumerate(dense):
            t = i / max(1, len(dense) - 1)
            pr = 7.5 + 2.0 * math.sin(i / 23.0 + ph) - 2.5 * t + rng.uniform(-0.6, 0.6)
            wob = 3.0 * math.sin(i / 9.0 + ph)
            cv2.circle(ink, (int(px + wob * 0.4), int(py + wob)), max(2, int(pr)), 1.0, -1, cv2.LINE_AA)
        if rng.random() < 0.3:                       # a blot where the pen stopped
            cv2.circle(ink, (int(P[0][0]), int(P[0][1])), rng.randint(9, 13), 1.0, -1, cv2.LINE_AA)
    x0 += size * rng.uniform(0.80, 0.95)
ink = cv2.GaussianBlur(ink, (0, 0), 1.6)
ink *= (0.75 + 0.25 * fbm(H, W, 30, 9))
# a thumb smear across the K and O
yy, xx = np.mgrid[0:H, 0:W]
smear = np.exp(-(((xx - 330) / 120) ** 2 + ((yy - 560) / 55) ** 2)) + np.exp(-(((xx - 560) / 110) ** 2 + ((yy - 330) / 60) ** 2))
ink = np.maximum(ink * (1 - 0.35 * smear), cv2.GaussianBlur(ink, (0, 0), 12) * smear * 0.9)
col = np.array([0.14, 0.10, 0.08])
img = paper * (1 - ink[..., None] * 0.92) + col * ink[..., None] * 0.92
img = img * (mask[..., None] > 0) + np.array([0.05, 0.045, 0.04]) * (mask[..., None] == 0)
out = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
out.save("/home/claude/citymaps/out/sewer/ho-note.jpg", quality=90)
out.save("/home/claude/citymaps/out/sewer/Scavenger-note.png")
print(out.size)
