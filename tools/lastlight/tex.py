"""Periodic textures sampled in world pixels, so every map and tile agrees."""
import os
import numpy as np
from scipy.spatial import cKDTree

N = 1024
CACHE = os.environ.get("KT_CACHE", "/home/claude/citymaps/cache")
os.makedirs(CACHE, exist_ok=True)


def _noise(n, lo, hi, seed, aniso=(1.0, 1.0)):
    rng = np.random.default_rng(seed)
    F = np.fft.rfft2(rng.standard_normal((n, n)))
    ky = np.fft.fftfreq(n)[:, None] * n * aniso[1]
    kx = np.fft.rfftfreq(n)[None, :] * n * aniso[0]
    k = np.sqrt(kx ** 2 + ky ** 2)
    filt = np.exp(-(k / hi) ** 2) * (1 - np.exp(-(k / max(lo, 1e-3)) ** 2))
    out = np.fft.irfft2(F * filt, s=(n, n))
    return ((out - out.mean()) / out.std()).astype(np.float32)


def _voronoi(n, spacing, seed):
    rng = np.random.default_rng(seed)
    g = int(n / spacing)
    gy, gx = np.mgrid[0:g, 0:g]
    pts = np.stack([(gx + 0.5 + rng.uniform(-0.38, 0.38, gx.shape)) * n / g,
                    (gy + 0.5 + rng.uniform(-0.38, 0.38, gy.shape)) * n / g], -1).reshape(-1, 2) % n
    tree = cKDTree(pts, boxsize=n)
    yy, xx = np.mgrid[0:n, 0:n]
    q = np.stack([xx.ravel() + 0.5, yy.ravel() + 0.5], -1)
    d, i = tree.query(q, k=2)
    val = rng.random(len(pts)).astype(np.float32)
    edge = (d[:, 1] - d[:, 0]).reshape(n, n).astype(np.float32)
    return val[i[:, 0]].reshape(n, n), edge


def load():
    path = os.path.join(CACHE, "tex.npz")
    if os.path.exists(path):
        z = np.load(path)
        return {k: z[k] for k in z.files}
    T = {}
    T["big"] = _noise(N, 1, 4, 1)
    T["mid"] = _noise(N, 4, 24, 2)
    T["fine"] = _noise(N, 60, 300, 3)
    T["grain"] = _noise(N, 200, 1000, 4)
    T["streak"] = _noise(N, 2, 60, 5, aniso=(0.12, 1.0))
    T["cob_v"], T["cob_e"] = _voronoi(N, 13.0, 6)
    T["flag_v"], T["flag_e"] = _voronoi(N, 36.0, 7)
    T["hex"] = _noise(N, 8, 40, 8)
    T["slab_v"], T["slab_e"] = _voronoi(N, 20.0, 9)
    np.savez(path, **T)
    return T
