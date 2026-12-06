"""Session 1 sewer maps, on the same painter as the Lastlight districts.
Layouts are given in squares (5 ft); 1 square = 2.5 cu = 40 px."""
import math, random, sys, os
import numpy as np, cv2
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import affinity
import shapely
sys.path.insert(0, "/home/claude/citymaps")
import render as R
from render import Tile, mat, put, paint_poly, paint_prop, sstep, circ, PX, PAD
from geo import polys
from PIL import Image

S = 2.5
def sq(x, y): return (x * S, y * S)
def rect(x0, y0, x1, y1): return box(x0 * S, y0 * S, x1 * S, y1 * S)
def poly(pts): return Polygon([sq(x, y) for x, y in pts])
def wob(pts, amp, seed, n=6):
    """Polygon with jittered, subdivided edges (squares in, cu out)."""
    rng = random.Random(seed); out = []
    P = pts + [pts[0]]
    for (x0, y0), (x1, y1) in zip(P[:-1], P[1:]):
        for k in range(n):
            t = k / n
            out.append(((x0 + (x1 - x0) * t + rng.uniform(-amp, amp)) * S, (y0 + (y1 - y0) * t + rng.uniform(-amp, amp)) * S))
    return Polygon(out).buffer(0)
def crack(pts, w0, w1, seed, amp=0.4):
    rng = random.Random(seed); ln = LineString([sq(x, y) for x, y in pts])
    parts = []
    L = ln.length; n = max(4, int(L / 1.2))
    for i in range(n + 1):
        q = ln.interpolate(L * i / n); w = (w0 + (w1 - w0) * math.sin(math.pi * i / n)) * S * rng.uniform(0.75, 1.2)
        parts.append(Point(q.x + rng.uniform(-amp, amp) * S, q.y + rng.uniform(-amp, amp) * S).buffer(w / 2, quad_segs=6))
    g = unary_union(parts)
    return g.buffer(0.4).buffer(-0.4)


def jag(pts, w0, w1, seed, rough=0.35):
    """Jagged fissure along a polyline (squares), width w0 at the ends to w1 in the middle."""
    rng = random.Random(seed); ln = LineString(pts); L = ln.length; n = max(6, int(L / 0.7))
    left, right = [], []
    for i in range(n + 1):
        t = i / n; q = ln.interpolate(L * t); q2 = ln.interpolate(min(L, L * t + 0.05)); q1 = ln.interpolate(max(0, L * t - 0.05))
        ux, uy = q2.x - q1.x, q2.y - q1.y; m = math.hypot(ux, uy) or 1; nx, ny = -uy / m, ux / m
        w = (w0 + (w1 - w0) * math.sin(math.pi * t)) / 2
        a, b = w * rng.uniform(1 - rough, 1 + rough), w * rng.uniform(1 - rough, 1 + rough)
        left.append(((q.x + nx * a) * S, (q.y + ny * a) * S)); right.append(((q.x - nx * b) * S, (q.y - ny * b) * S))
    return Polygon(left + right[::-1]).buffer(0)


def smat(tl, name):
    key = ("smat", name)
    if key in tl.cache: return tl.cache[key]
    big, mid, fine, grain = tl.t("big"), tl.t("mid"), tl.t("fine"), tl.t("grain")
    H, W = tl.h, tl.w
    rgb = lambda c: np.broadcast_to(np.asarray(c, np.float32), (H, W, 3)).copy()
    if name == "rock":
        out = rgb((0.13, 0.12, 0.11)) * (1 + 0.22 * mid + 0.16 * fine + 0.10 * grain)[..., None]
    elif name == "rockfloor":
        e = tl.t("flag_e")
        out = rgb((0.25, 0.23, 0.20)) * (1 + 0.10 * big + 0.10 * mid + 0.08 * fine + 0.07 * grain)[..., None]
        out *= (0.55 + 0.45 * sstep(0.0, 1.6, e + 0.8 * (fine > 0.6)))[..., None]
    elif name == "sewerflag":
        out = mat(tl, "flag") * np.array([0.62, 0.62, 0.56], np.float32)
        grime = sstep(0.2, 1.6, mid + 0.5 * fine)[..., None]
        out = out * (1 - 0.35 * grime) + 0.35 * grime * np.array([0.18, 0.20, 0.14], np.float32)
    elif name == "brickfloor":
        xs, ys = np.meshgrid(tl.xs, tl.ys)
        row = np.floor(ys / 0.55); fr = ys / 0.55 - row
        u = xs / 1.1 + 0.5 * (row % 2); fu = u - np.floor(u)
        h = R.hashf(row, np.floor(u), 3)
        brick = np.array([0.38, 0.27, 0.21], np.float32) * (0.75 + 0.35 * h + 0.06 * mid)[..., None]
        joint = np.minimum(sstep(0, 0.08, fr) * sstep(1, 0.92, fr), sstep(0, 0.05, fu) * sstep(1, 0.95, fu))
        out = brick * (0.45 + 0.55 * joint)[..., None]
        grime = sstep(0.0, 1.5, mid + 0.6 * fine)[..., None]
        out = out * (1 - 0.4 * grime) + 0.4 * grime * np.array([0.16, 0.17, 0.12], np.float32)
    elif name == "sewage":
        streak = tl.t("streak")
        out = rgb((0.17, 0.19, 0.13)) * (1 + 0.12 * mid + 0.06 * fine)[..., None]
        scum = sstep(0.9, 1.8, big + 0.7 * mid)[..., None]
        out = out * (1 - 0.5 * scum) + 0.5 * scum * np.array([0.33, 0.33, 0.21], np.float32)
        out += 0.035 * sstep(1.0, 2.2, streak)[..., None]
    elif name == "marble":
        xs, ys = np.meshgrid(tl.xs, tl.ys)
        gx = np.floor(xs / 2.5); gy = np.floor(ys / 2.5)
        chk = ((gx + gy) % 2)[..., None]
        base = rgb((0.31, 0.30, 0.28)) * (1 - chk) + rgb((0.25, 0.25, 0.24)) * chk
        vein = 1 - sstep(0.0, 0.12, np.abs(mid + 0.5 * fine))
        out = base * (1 + 0.05 * fine[..., None]) + 0.18 * vein[..., None]
        fx = xs / 2.5 - gx; fy = ys / 2.5 - gy
        seam = np.minimum(sstep(0, 0.02, fx) * sstep(1, 0.98, fx), sstep(0, 0.02, fy) * sstep(1, 0.98, fy))
        out *= (0.7 + 0.3 * seam)[..., None]
        dust = sstep(1.2, 2.0, big + 0.5 * mid)[..., None] * 0.25
        out = out * (1 - dust) + dust * np.array([0.30, 0.27, 0.22], np.float32)
    elif name == "dressed":
        xs, ys = np.meshgrid(tl.xs, tl.ys)
        row = np.floor(ys / 0.75); fr = ys / 0.75 - row; u = xs / 1.5 + 0.5 * (row % 2); fu = u - np.floor(u)
        h = R.hashf(row, np.floor(u), 7)
        joint = np.minimum(sstep(0, 0.06, fr) * sstep(1, 0.94, fr), sstep(0, 0.03, fu) * sstep(1, 0.97, fu))
        out = rgb((0.22, 0.20, 0.18)) * (0.85 + 0.25 * h + 0.06 * mid)[..., None] * (0.55 + 0.45 * joint)[..., None]
    elif name == "parquet":
        xs, ys = np.meshgrid(tl.xs, tl.ys)
        u = (xs + ys) / 1.4; v = (xs - ys) / 1.4
        cu_, cv_ = np.floor(u / 0.5), np.floor(v / 2.0 + 0.5 * (np.floor(u / 0.5) % 2))
        h = R.hashf(cu_, cv_, 11)
        fu = u / 0.5 - np.floor(u / 0.5); fv = (v / 2.0 + 0.5 * (cu_ % 2)); fv = fv - np.floor(fv)
        seam = np.minimum(sstep(0, 0.07, fu) * sstep(1, 0.93, fu), sstep(0, 0.02, fv) * sstep(1, 0.98, fv))
        out = rgb((0.34, 0.20, 0.11)) * (0.80 + 0.32 * h + 0.05 * mid + 0.04 * fine)[..., None] * (0.6 + 0.4 * seam)[..., None]
    elif name == "pond":
        out = rgb((0.13, 0.22, 0.24)) * (1 + 0.10 * mid + 0.05 * fine)[..., None] + 0.04 * sstep(1.0, 2.0, tl.t("streak"))[..., None]
    elif name == "sand":
        out = rgb((0.56, 0.47, 0.33)) * (1 + 0.06 * big + 0.07 * mid + 0.05 * fine + 0.08 * grain)[..., None]
        stain = sstep(1.3, 2.1, mid + 0.8 * big)[..., None] * 0.35
        out = out * (1 - stain) + stain * np.array([0.30, 0.13, 0.10], np.float32)
    elif name == "planks":
        xs, ys = np.meshgrid(tl.xs, tl.ys)
        r_ = np.hypot(xs - 13 * 2.5, (ys - 10 * 2.5) * 1.25)
        row = np.floor(r_ / 1.25); h = R.hashf(row, np.floor(np.arctan2(ys - 25, xs - 32.5) * 9), 5)
        out = rgb((0.30, 0.20, 0.12)) * (0.8 + 0.3 * h + 0.05 * fine)[..., None] * (0.6 + 0.4 * sstep(0, 0.1, r_ / 1.25 - row))[..., None]
    elif name == "panel":
        xs, ys = np.meshgrid(tl.xs, tl.ys)
        out = rgb((0.30, 0.19, 0.12)) * (0.85 + 0.15 * np.sin(xs * 9 + 3 * fine) * 0.5 + 0.08 * mid)[..., None]
    else:
        out = mat(tl, name)
    out = np.clip(out, 0, 1).astype(np.float32)
    tl.cache[key] = out
    return out


def paint_sprop(tl, img, p, rng):
    k = p["kind"]; x, y = p.get("x", 0), p.get("y", 0)
    if k == "wax":
        r = p.get("r", 0.35)
        pts = [(x + r * (1 + rng.uniform(-0.35, 0.35)) * math.cos(6.283 * i / 9), y + r * (1 + rng.uniform(-0.35, 0.35)) * 0.8 * math.sin(6.283 * i / 9)) for i in range(9)]
        pg = Polygon(pts).buffer(0)
        paint_poly(tl, img, affinity.translate(pg, 0.08, 0.1), (0, 0, 0), 0.35, blur=1)
        paint_poly(tl, img, pg, (0.70, 0.65, 0.52))
        paint_poly(tl, img, affinity.scale(pg, 0.5, 0.5, origin=(x - r * 0.2, y - r * 0.2)), (0.84, 0.80, 0.68), 0.7)
    elif k == "door":
        a = p["a"]; w = p["w"]; d = p.get("d", 0.9)
        col = np.asarray(p.get("col", (0.36, 0.22, 0.12)), np.float32)
        paint_poly(tl, img, R.geo.rrect(x, y, w + 0.6, d + 0.3, a), (0.10, 0.09, 0.09))
        paint_poly(tl, img, R.geo.rrect(x, y, w, d, a), col)
        n = int(w / 0.75)
        for i in range(n + 1):
            off = -w / 2 + i * w / max(n, 1)
            paint_poly(tl, img, R.geo.rrect(x + off * math.cos(a), y + off * math.sin(a), 0.07, d, a), col * 0.6)
        for s in (-0.28, 0.28):
            paint_poly(tl, img, R.geo.rrect(x - s * d * math.sin(a), y + s * d * math.cos(a), w, 0.14, a), (0.18, 0.17, 0.17))
        if p.get("slot"):
            paint_poly(tl, img, R.geo.rrect(x, y, 0.9, 0.22, a), (0.05, 0.04, 0.04))
        for s in (-1, 1):
            hx, hy = x + s * (w / 2 - 0.25) * math.cos(a), y + s * (w / 2 - 0.25) * math.sin(a)
            paint_poly(tl, img, circ(hx, hy, 0.16, 8), (0.55, 0.45, 0.25))
    elif k == "grate":
        a = p.get("a", 0); w = p["w"]; h = p["h"]
        paint_poly(tl, img, R.geo.rrect(x, y, w, h, a), (0.05, 0.05, 0.05))
        for i in range(int(w / 0.35)):
            off = -w / 2 + 0.17 + i * 0.35
            paint_poly(tl, img, R.geo.rrect(x + off * math.cos(a), y + off * math.sin(a), 0.1, h, a), (0.27, 0.25, 0.23))
        paint_poly(tl, img, R.geo.rrect(x, y, w, h, a).exterior.buffer(0.08), (0.30, 0.28, 0.26))
    elif k == "pipe":
        r = p["r"]
        paint_poly(tl, img, circ(x, y, r + 0.25, 20), (0.30, 0.28, 0.25))
        paint_poly(tl, img, circ(x, y, r, 20), (0.05, 0.05, 0.04))
        if p.get("flow"):
            fx, fy = p["flow"]
            ln = LineString([(x, y), (x + fx, y + fy)])
            paint_poly(tl, img, ln.buffer(r * 0.7), (0.36, 0.36, 0.24), 0.75, blur=2)
            paint_poly(tl, img, circ(x + fx, y + fy, r * 1.6, 16), (0.45, 0.44, 0.32), 0.45, blur=4)
    elif k == "pillar":
        s = p["s"]
        pg = R.geo.rrect(x, y, s, s, 0)
        paint_poly(tl, img, affinity.translate(pg, 0.7, 0.9), (0, 0, 0), 0.5, blur=4)
        c0 = np.asarray(p.get("col", (0.30, 0.22, 0.18)), np.float32)
        paint_poly(tl, img, pg, c0)
        paint_poly(tl, img, R.geo.rrect(x - 0.08, y - 0.1, s * 0.78, s * 0.78, 0), c0 * 1.3)
    elif k == "desk":
        pts = p["pts"]; pg = Polygon(pts)
        paint_poly(tl, img, affinity.translate(pg, 0.5, 0.6), (0, 0, 0), 0.45, blur=4)
        paint_poly(tl, img, pg, (0.30, 0.17, 0.10))
        paint_poly(tl, img, pg.buffer(-0.25), (0.42, 0.26, 0.15))
        paint_poly(tl, img, pg.buffer(-0.25).exterior.buffer(0.05), (0.62, 0.48, 0.22))
    elif k == "book":
        a = p.get("a", 0)
        paint_poly(tl, img, R.geo.rrect(x, y, 1.6, 1.1, a), (0.82, 0.78, 0.66))
        paint_poly(tl, img, R.geo.rrect(x, y, 0.06, 1.1, a), (0.35, 0.25, 0.18))
        for i in range(5):
            paint_poly(tl, img, R.geo.rrect(x - 0.4 * math.cos(a) + (-0.3 + i * 0.15) * -math.sin(a), y - 0.4 * math.sin(a) + (-0.3 + i * 0.15) * math.cos(a), 0.5, 0.03, a), (0.35, 0.30, 0.26))
    elif k == "bell":
        paint_poly(tl, img, circ(x, y, 0.32, 12), (0.70, 0.56, 0.22)); paint_poly(tl, img, circ(x - 0.08, y - 0.08, 0.12, 8), (0.95, 0.85, 0.50))
    elif k == "bench":
        a = p["a"]; w = p["w"]
        paint_poly(tl, img, R.geo.rrect(x + 0.3, y + 0.4, w, 1.0, a), (0, 0, 0), 0.4, blur=2)
        paint_poly(tl, img, R.geo.rrect(x, y, w, 1.0, a), (0.36, 0.22, 0.13))
        paint_poly(tl, img, R.geo.rrect(x, y, w, 0.08, a), (0.24, 0.15, 0.09))
        paint_poly(tl, img, R.geo.rrect(x - 0.4 * -math.sin(a), y - 0.4 * math.cos(a), w, 0.25, a), (0.48, 0.18, 0.16))
    elif k == "plant":
        paint_poly(tl, img, circ(x, y, 0.7, 16), (0.38, 0.24, 0.16))
        paint_prop(tl, img, dict(kind="tree", x=x, y=y, r=1.0), rng)
    elif k == "runner":
        a = p["a"]; w = p["w"]; L = p["L"]
        paint_poly(tl, img, R.geo.rrect(x, y, L, w, a), (0.40, 0.10, 0.10))
        paint_poly(tl, img, R.geo.rrect(x, y, L - 0.6, w - 0.6, a), (0.55, 0.15, 0.13))
        paint_poly(tl, img, R.geo.rrect(x, y, L - 0.6, w - 0.6, a).exterior.buffer(0.07), (0.78, 0.60, 0.26))
        paint_poly(tl, img, R.geo.rrect(x, y, L - 1.6, w - 1.6, a).exterior.buffer(0.05), (0.78, 0.60, 0.26))
    elif k == "arch":
        a = p["a"]; w = p["w"]
        paint_poly(tl, img, R.geo.rrect(x, y, w, 1.0, a), (0.20, 0.15, 0.12))
        paint_poly(tl, img, R.geo.rrect(x, y, w, 0.5, a), (0.33, 0.24, 0.19))
    elif k == "bones":
        for i in range(p.get("n", 5)):
            bx, by = x + rng.uniform(-0.8, 0.8), y + rng.uniform(-0.8, 0.8); a = rng.random() * 6.283
            paint_poly(tl, img, R.geo.rrect(bx, by, rng.uniform(0.6, 1.1), 0.14, a), (0.78, 0.74, 0.64))
        if p.get("skull"):
            paint_poly(tl, img, circ(x, y, 0.33, 12), (0.82, 0.78, 0.68)); paint_poly(tl, img, circ(x - 0.1, y - 0.03, 0.07, 6), (0.1, 0.1, 0.1)); paint_poly(tl, img, circ(x + 0.1, y - 0.03, 0.07, 6), (0.1, 0.1, 0.1))
    elif k == "rags":
        for i in range(4):
            a = rng.random() * 6.283
            paint_poly(tl, img, R.geo.rrect(x + rng.uniform(-0.4, 0.4), y + rng.uniform(-0.4, 0.4), rng.uniform(0.6, 1.1), rng.uniform(0.3, 0.6), a).buffer(0.08),
                       rng.choice([(0.40, 0.34, 0.26), (0.30, 0.28, 0.22), (0.45, 0.38, 0.30)]))
    elif k == "shelf":
        a = p["a"]; w = p["w"]
        pg = R.geo.rrect(x, y, w, 1.5, a)
        paint_poly(tl, img, affinity.translate(pg, 0.5, 0.6), (0, 0, 0), 0.5, blur=3)
        paint_poly(tl, img, pg, (0.24, 0.14, 0.08))
        n = int(w / 0.42)
        for i in range(n):
            off = -w / 2 + 0.25 + i * (w - 0.5) / max(1, n - 1)
            c = rng.choice([(0.45, 0.16, 0.14), (0.20, 0.30, 0.40), (0.50, 0.40, 0.20), (0.22, 0.34, 0.24), (0.38, 0.30, 0.42), (0.60, 0.52, 0.38)])
            paint_poly(tl, img, R.geo.rrect(x + off * math.cos(a), y + off * math.sin(a), 0.32, rng.uniform(0.8, 1.1), a), c)
    elif k == "chair":
        a = p["a"]; s_ = p.get("s", 1.5)
        paint_poly(tl, img, R.geo.rrect(x + 0.3, y + 0.4, s_, s_, a), (0, 0, 0), 0.4, blur=2)
        paint_poly(tl, img, R.geo.rrect(x, y, s_, s_, a).buffer(0.12), (0.28, 0.16, 0.09))
        paint_poly(tl, img, R.geo.rrect(x, y, s_ * 0.78, s_ * 0.78, a).buffer(0.1), np.asarray(p.get("col", (0.45, 0.13, 0.13)), np.float32))
        bx, by = x - (s_ / 2) * math.cos(a), y - (s_ / 2) * math.sin(a)
        paint_poly(tl, img, R.geo.rrect(bx, by, 0.35, s_ * 1.05, a).buffer(0.08), (0.22, 0.12, 0.07))
    elif k == "bust":
        paint_poly(tl, img, circ(x + 0.4, y + 0.5, 0.9, 16), (0, 0, 0), 0.45, blur=3)
        paint_poly(tl, img, R.geo.rrect(x, y, 1.5, 1.5, 0.785), (0.20, 0.19, 0.19))
        paint_poly(tl, img, circ(x, y, 0.62, 16), (0.80, 0.76, 0.66))
        paint_poly(tl, img, circ(x - 0.15, y - 0.18, 0.28, 10), (0.94, 0.91, 0.82), 0.8, blur=1)
    elif k == "jar":
        col = np.asarray(p.get("col", (0.70, 0.82, 0.95)), np.float32)
        paint_prop(tl, img, dict(kind="lamp", x=x, y=y, r=2.2, col=col), rng)
        paint_poly(tl, img, circ(x, y, 0.36, 12), (0.30, 0.34, 0.38))
        paint_poly(tl, img, circ(x, y, 0.26, 12), col * 0.9)
    elif k == "hearth":
        a = p["a"]
        paint_poly(tl, img, R.geo.rrect(x, y, 4.6, 1.6, a), (0.20, 0.19, 0.18))
        paint_poly(tl, img, R.geo.rrect(x, y, 3.4, 1.0, a), (0.06, 0.05, 0.05))
        for i in range(5):
            off = -1.2 + i * 0.6
            paint_poly(tl, img, circ(x + off * math.cos(a), y + off * math.sin(a), 0.32, 8), (0.98, 0.55 + 0.1 * (i % 2), 0.15))
        paint_prop(tl, img, dict(kind="lamp", x=x, y=y, r=9, col=(1.0, 0.55, 0.2)), rng)
    elif k == "table":
        a = p["a"]; w = p["w"]; h = p["h"]
        pg = R.geo.rrect(x, y, w, h, a).buffer(0.2)
        paint_poly(tl, img, affinity.translate(pg, 0.5, 0.6), (0, 0, 0), 0.45, blur=4)
        paint_poly(tl, img, pg, (0.26, 0.14, 0.08))
        paint_poly(tl, img, pg.buffer(-0.3), (0.40, 0.23, 0.12))
        paint_poly(tl, img, pg.buffer(-0.3).exterior.buffer(0.05), (0.66, 0.52, 0.24))
    elif k == "bucket":
        paint_poly(tl, img, circ(x, y, 0.45, 14), (0.42, 0.33, 0.22)); paint_poly(tl, img, circ(x, y, 0.33, 14), (0.25, 0.24, 0.20))
        paint_poly(tl, img, R.geo.rrect(x + 0.7, y - 0.2, 1.4, 0.1, 0.6), (0.45, 0.35, 0.22))
    else:
        paint_prop(tl, img, p, rng)


def wax_trail(pts, seed, every=0.55):
    rng = random.Random(seed); ln = LineString([sq(x, y) for x, y in pts]); out = []
    d = 0.0
    while d < ln.length:
        q = ln.interpolate(d)
        if rng.random() < 0.8:
            out.append(dict(kind="wax", x=q.x + rng.uniform(-0.55, 0.55), y=q.y + rng.uniform(-0.55, 0.55), r=rng.uniform(0.14, 0.32)))
        d += every * rng.uniform(0.5, 1.6)
    return out


def render(spec, wsq, hsq, out_path, tile=1024):
    """spec: dict(open=[(geom, mat)], water=geom, chasm=geom, props=[...], lights=[(x,y,r,col,strength)], dark=float)"""
    Wd, Hd = int(wsq * S * PX), int(hsq * S * PX)
    out = np.zeros((Hd, Wd, 3), np.uint8)
    openg = unary_union([g for g, _ in spec["open"]] + [spec.get("water") or Polygon(), spec.get("chasm") or Polygon()])
    for ty in range(0, Hd, tile):
        for tx in range(0, Wd, tile):
            w = min(tile, Wd - tx); h = min(tile, Hd - ty)
            tl = Tile(tx - PAD, ty - PAD, w + 2 * PAD, h + 2 * PAD)
            img = smat(tl, spec.get("wall", "rock")).copy()
            om = tl.mask(openg)
            for g, m in spec["open"]:
                put(img, smat(tl, m), tl.mask(g))
            if spec.get("water") is not None:
                wm = tl.mask(spec["water"])
                d = cv2.distanceTransform((wm > 0.5).astype(np.uint8), cv2.DIST_L2, 5) / PX
                wc = smat(tl, spec.get("watermat", "sewage")) * (0.75 + 0.25 * (1 - sstep(0, 2.0, d)))[..., None]
                put(img, wc, wm)
                edge = (1 - sstep(0.0, 0.25, d)) * wm
                img *= (1 - 0.35 * edge)[..., None]
            if spec.get("chasm") is not None:
                cm = tl.mask(spec["chasm"])
                d = cv2.distanceTransform((cm > 0.5).astype(np.uint8), cv2.DIST_L2, 5) / PX
                fall = np.clip(1 - d / 1.6, 0, 1) ** 1.5
                strata = 0.75 + 0.25 * tl.t("fine") + 0.1 * np.sin(d * 9)
                cc = np.array([0.012, 0.012, 0.016], np.float32) + np.array([0.30, 0.26, 0.22], np.float32) * (fall * strata)[..., None]
                rimh = (1 - sstep(0.0, 0.18, d))[..., None]
                cc = cc * (1 - rimh) + rimh * np.array([0.40, 0.37, 0.33], np.float32)
                put(img, cc, cm)
                lip = (1 - sstep(0, 3.0, cv2.distanceTransform((cm < 0.5).astype(np.uint8), cv2.DIST_L2, 5))) * (1 - cm)
                img *= (1 - 0.25 * lip)[..., None]
            # wall faces and shadow where floor meets rock
            solid = 1 - om
            dist_in = cv2.distanceTransform((solid > 0.5).astype(np.uint8), cv2.DIST_L2, 5) / PX
            face = (1 - sstep(0.0, 0.6, dist_in)) * solid
            brick = smat(tl, "brickfloor") * 1.15
            put(img, brick * 0.9 if spec.get("brickwalls", True) else smat(tl, "rockfloor") * 0.8, face * 0.9)
            ao = cv2.GaussianBlur(solid, (0, 0), 22)
            img *= (1 - 0.55 * ao * om)[..., None]
            sh = cv2.GaussianBlur(np.roll(np.roll(solid, 14, 0), 11, 1), (0, 0), 6)
            img *= (1 - 0.35 * sh * om)[..., None]
            for p in spec["props"]:
                if "x" in p and not tl.cu.buffer(4).contains(Point(p["x"], p["y"])): continue
                paint_sprop(tl, img, p, random.Random(hash((round(p.get("x", 0), 2), round(p.get("y", 0), 2), p["kind"])) & 0xffffffff))
            # light and darkness
            xs, ys = np.meshgrid(tl.xs, tl.ys)
            lightf = np.zeros(xs.shape, np.float32); add = np.zeros(img.shape, np.float32)
            for (lx, ly, lr, col, st) in spec.get("lights", []):
                dd = np.hypot(xs - lx * S, ys - ly * S) / (lr * S)
                g = np.clip(1 - dd, 0, 1) ** 1.6
                lightf = np.maximum(lightf, g * st)
                add += (np.asarray(col, np.float32) * g[..., None]) * 0.10 * st
            dark = spec.get("dark", 0.6)
            cxn, cyn = xs / (wsq * S) - 0.5, ys / (hsq * S) - 0.5
            vig = np.clip(1 - 1.1 * (cxn ** 2 + cyn ** 2), 0, 1)
            lvl = dark + (1 - dark) * np.maximum(lightf, 0.35 * vig)
            img = img * lvl[..., None] + add
            img = img * np.array(spec.get("grade", (1.0, 1.0, 1.0)), np.float32)
            img = np.clip(img, 0, 1)
            out[ty:ty + h, tx:tx + w] = (img[PAD:PAD + h, PAD:PAD + w] * 255 + 0.5).astype(np.uint8)
    im = Image.fromarray(out)
    im.save(out_path, quality=86, optimize=True, progressive=True)
    return im


# ------------------------------------------------------------------ the maps
def chasm_room():
    W, H = 32, 24
    cave = wob([(3, 3), (13, 2), (20, 2.5), (29, 3.5), (30, 12), (29.5, 21), (19, 21.5), (12, 21.2), (3, 20.5), (2, 12)], 0.6, 1, 5)
    corridors = [rect(14, 20, 18, 24.5), rect(-0.5, 9, 3.5, 13), rect(15, -0.5, 18, 3.5), rect(28.5, 13.5, 32.5, 16.5)]
    floor = unary_union([cave] + corridors)
    main = poly([(6.6, 10.2), (8.2, 8.1), (10.6, 8.6), (12.3, 6.9), (14.6, 7.6), (16.2, 6.4), (18.4, 7.5), (20.6, 6.6), (22.4, 8.3), (24.8, 8.0),
                 (25.9, 10.4), (24.6, 12.1), (25.3, 13.9), (22.9, 14.4), (20.6, 13.4), (18.5, 15.2), (16.3, 14.0), (13.8, 15.3), (11.6, 13.8), (9.4, 14.6), (7.6, 12.9)])
    bridge = poly([(15.3, 5), (17.5, 5), (17.2, 16), (15.6, 16)])
    cracks = [jag([(1.6, 17.6), (4.5, 16.8), (7.0, 17.9), (9.2, 17.2)], 0.6, 1.7, 13),
              jag([(30.6, 7.2), (28.0, 8.4), (25.6, 9.6)], 0.5, 1.6, 14),
              jag([(19.8, 20.9), (21.8, 18.9), (24.2, 18.4), (26.4, 16.6)], 0.5, 1.3, 15),
              jag([(7.4, 10.5), (5.6, 8.0), (6.2, 5.4), (4.2, 4.0)], 0.6, 1.4, 16),
              jag([(23.0, 8.6), (24.0, 5.5), (26.8, 4.6)], 0.5, 1.2, 17)]
    chasm = unary_union([main.difference(bridge)] + cracks).intersection(floor).difference(rect(14, 19.5, 18, 24.5))
    brick = rect(14, 18.5, 18, 24.5)
    channel = rect(15.6, 18.5, 16.4, 24.5).union(LineString([sq(16, 18.6), sq(16.4, 15.2)]).buffer(0.32 * S)).difference(bridge.buffer(-0.01).intersection(rect(0, 0, 32, 15.0)))
    open_ = [(floor.difference(brick), "rockfloor"), (brick, "sewerflag")]
    props = []
    props += wax_trail([(15, 23.6), (14.6, 20.5), (12.5, 18.8), (9, 16.8), (6.5, 14.2), (4.5, 12.3), (0.3, 11)], 101)
    rng = random.Random(5)
    for _ in range(26):
        x, y = rng.uniform(3, 29), rng.uniform(3, 21)
        if floor.buffer(-1).contains(Point(*sq(x, y))) and not chasm.buffer(1.2).contains(Point(*sq(x, y))) and not bridge.contains(Point(*sq(x, y))):
            props.append(dict(kind="rock", x=x * S, y=y * S, r=rng.uniform(0.5, 1.4)))
    props += [dict(kind="bones", x=26 * S, y=19 * S, n=6), dict(kind="rags", x=5 * S, y=6 * S)]
    for i in range(12):
        pass
    spec = dict(open=open_, water=channel, chasm=chasm, props=props, dark=0.42, lights=[], grade=(0.95, 0.98, 1.04))
    return spec, W, H


def lobby():
    W, H = 24, 20
    room = rect(3, 3, 21, 17)
    corr = [rect(10.5, 16.5, 13.5, 20.5), rect(-0.5, 8.5, 3.5, 11.5), rect(10.5, -0.5, 13.5, 3.5), rect(20.5, 8.5, 24.5, 11.5)]
    floor = unary_union([room] + corr)
    cis = Point(*sq(12, 10)).buffer(3.3 * S, quad_segs=24)
    rim = Point(*sq(12, 10)).buffer(3.8 * S, quad_segs=24)
    chans = unary_union([rect(-0.5, 9.55, 8.6, 10.45), rect(15.4, 9.55, 24.5, 10.45), rect(11.55, -0.5, 12.45, 6.6), rect(11.55, 13.4, 12.45, 20.5)])
    water = unary_union([cis, chans])
    open_ = [(floor, "sewerflag"), (rim.difference(cis), "brickfloor")]
    props = [dict(kind="pillar", x=x * S, y=y * S, s=1.2 * S) for x, y in ((6.5, 6.5), (17.5, 6.5), (6.5, 13.5), (17.5, 13.5))]
    for (x, y, w, h, a) in ((11, 9.9, 1.6, 0.9, 0), (11.9, 15.0, 0.9, 1.6, 0), (16.6, 9.9, 1.6, 0.9, 0)):
        pass
    props += [dict(kind="grate", x=19 * S, y=6 * S, w=2.4 * S, h=1.6 * S, a=0), dict(kind="grate", x=5 * S, y=15 * S, w=1.6 * S, h=1.2 * S, a=0)]
    props += [dict(kind="pipe", x=3.25 * S, y=5 * S, r=0.6 * S, flow=(0.6 * S, 0.0))]
    props += wax_trail([(10.9, 19.8), (10.9, 16.8), (9.0, 14.2), (6.0, 12.4), (3.5, 11.0), (0.3, 11.0)], 202)
    props += [dict(kind="crate", x=19.6 * S, y=15.3 * S, a=0.3), dict(kind="crate", x=20.2 * S, y=14.4 * S, a=0.9), dict(kind="barrel", x=4.2 * S, y=4.2 * S),
              dict(kind="rags", x=15 * S, y=4.3 * S), dict(kind="bones", x=20 * S, y=4 * S, n=4)]
    for x in (8.8, 9.6, 10.4):
        props.append(dict(kind="pier", x=x * S - 0.0, y=10 * S, a=math.pi / 2, w=1.4 * S, h=0.3 * S)) if False else None
    lights = [(19, 6, 5.5, (0.75, 0.85, 1.0), 1.0)]
    spec = dict(open=open_, water=water, props=props, dark=0.45, lights=lights, grade=(0.96, 0.98, 1.03))
    return spec, W, H


def door_room():
    W, H = 26, 20
    room = wob([(3, 3), (23, 3), (23.2, 17), (3, 17.2)], 0.25, 3, 6)
    corr = [rect(11.5, 16.5, 14.5, 20.5), rect(-0.5, 7, 3.5, 13), rect(22.5, 7.5, 26.5, 12.5)]
    floor = unary_union([room] + corr)
    tunnel_water = unary_union([rect(-0.5, 7, 5.5, 8.4), rect(-0.5, 11.6, 5.5, 13)])
    pool = wob([(18.5, 7.3), (23, 7.3), (26.5, 7.6), (26.5, 12.4), (23, 12.7), (18.8, 12.6), (17.8, 10)], 0.25, 4, 5)
    water = unary_union([tunnel_water, pool])
    open_ = [(floor, "sewerflag"), (rect(-0.5, 8.4, 5.5, 11.6), "brickfloor"), (rect(11, 3, 15, 5.5), "brickfloor")]
    props = [dict(kind="door", x=13 * S, y=2.7 * S, a=0.0, w=2.6 * S, d=0.9 * S, slot=True),
             dict(kind="arch", x=23.4 * S, y=10 * S, a=math.pi / 2, w=5.4 * S),
             dict(kind="pipe", x=20.5 * S, y=7.3 * S, r=0.55 * S, flow=(0.0, 0.8 * S))]
    props += wax_trail([(12.4, 19.8), (12.6, 16.5), (13.2, 12.5), (12.8, 8.0), (13.0, 4.2)], 303, every=0.45)
    for i in range(10):
        props.append(dict(kind="wax", x=(12.2 + i * 0.18) * S, y=(3.9 + (i % 3) * 0.25) * S, r=0.5))
    rng = random.Random(9)
    for (cx, cy, n) in ((5.5, 15, 7), (20.5, 15.5, 6), (5, 4.5, 4)):
        for _ in range(n):
            props.append(dict(kind="rock", x=(cx + rng.uniform(-1.6, 1.6)) * S, y=(cy + rng.uniform(-1.2, 1.2)) * S, r=rng.uniform(0.6, 1.5)))
    props += [dict(kind="bones", x=8 * S, y=13 * S, n=5, skull=True), dict(kind="rags", x=17 * S, y=15.5 * S), dict(kind="crate", x=4.2 * S, y=14.0 * S, a=0.4),
              dict(kind="barrel", x=21.6 * S, y=14.7 * S), dict(kind="sack", x=6.6 * S, y=16.0 * S, a=0.8), dict(kind="grate", x=9 * S, y=9 * S, w=1.4 * S, h=1.4 * S)]
    spec = dict(open=open_, water=water, props=props, dark=0.45, lights=[], grade=(0.97, 0.98, 1.02))
    return spec, W, H


def reception():
    W, H = 22, 17
    room = rect(2, 2, 20, 15)
    door_gap = rect(9.6, 14.5, 12.4, 17.5)
    floor = unary_union([room, door_gap])
    open_ = [(room, "marble"), (door_gap, "sewerflag")]
    outer = [(11 + 4.8 * math.cos(a), 3.2 + 3.6 * math.sin(a)) for a in np.linspace(0.25, math.pi - 0.25, 24)]
    inner = [(11 + 3.7 * math.cos(a), 3.2 + 2.55 * math.sin(a)) for a in np.linspace(math.pi - 0.25, 0.25, 24)]
    desk = [sq(x, y) for x, y in outer + inner]
    props = [dict(kind="runner", x=11 * S, y=10.8 * S, a=math.pi / 2, w=2.6 * S, L=7.6 * S),
             dict(kind="desk", pts=desk),
             dict(kind="book", x=10.0 * S, y=6.3 * S, a=0.05), dict(kind="bell", x=12.4 * S, y=6.25 * S),
             dict(kind="door", x=11 * S, y=15.3 * S, a=0.0, w=2.6 * S, d=0.9 * S, slot=True),
             dict(kind="door", x=4.5 * S, y=1.7 * S, a=0.0, w=2.2 * S, d=0.7 * S, col=(0.42, 0.26, 0.14)),
             dict(kind="door", x=17.5 * S, y=1.7 * S, a=0.0, w=2.2 * S, d=0.7 * S, col=(0.42, 0.26, 0.14)),
             dict(kind="bench", x=2.9 * S, y=10 * S, a=math.pi / 2, w=3.2 * S), dict(kind="bench", x=19.1 * S, y=10 * S, a=-math.pi / 2, w=3.2 * S),
             dict(kind="plant", x=3 * S, y=13.8 * S), dict(kind="plant", x=19 * S, y=13.8 * S), dict(kind="plant", x=3 * S, y=3.2 * S), dict(kind="plant", x=19 * S, y=3.2 * S),
             dict(kind="bucket", x=8.2 * S, y=14.2 * S)]
    for (x, y) in ((2.4, 6), (2.4, 12), (19.6, 6), (19.6, 12), (7.5, 2.4), (14.5, 2.4), (9.2, 14.6), (12.8, 14.6)):
        props.append(dict(kind="lamp", x=x * S, y=y * S, r=4.5 * S / 2.5, col=(1.0, 0.78, 0.45)))
    lights = [(x, y, 6, (1.0, 0.75, 0.42), 1.0) for (x, y) in ((2.4, 6), (2.4, 12), (19.6, 6), (19.6, 12), (7.5, 2.4), (14.5, 2.4), (11, 14.6))]
    spec = dict(open=open_, props=props, dark=0.55, lights=lights, grade=(1.03, 1.0, 0.95), brickwalls=False, wall="dressed")
    return spec, W, H


def office():
    W, H = 22, 17
    room = rect(2, 2, 20, 15)
    door_gap = rect(9.6, 14.5, 12.4, 17.5)
    open_ = [(room, "parquet"), (door_gap, "marble")]
    props = [dict(kind="runner", x=11 * S, y=9.2 * S, a=0.0, w=7.0 * S, L=11.0 * S),
             dict(kind="table", x=11 * S, y=5.0 * S, a=0.0, w=6.4 * S, h=2.0 * S),
             dict(kind="chair", x=11 * S, y=3.3 * S, a=-math.pi / 2, s=1.9, col=(0.30, 0.12, 0.32)),
             dict(kind="chair", x=8.6 * S, y=7.6 * S, a=math.pi / 2, s=1.6), dict(kind="chair", x=11 * S, y=7.8 * S, a=math.pi / 2, s=1.6),
             dict(kind="chair", x=13.4 * S, y=7.6 * S, a=math.pi / 2, s=1.6),
             dict(kind="book", x=9.6 * S, y=5.0 * S, a=0.2), dict(kind="bell", x=13.2 * S, y=4.8 * S),
             dict(kind="door", x=11 * S, y=15.3 * S, a=0.0, w=2.2 * S, d=0.7 * S, col=(0.42, 0.26, 0.14)),
             dict(kind="hearth", x=2.5 * S, y=8.5 * S, a=math.pi / 2)]
    for y in (3.5, 5.6, 11.3, 13.4):
        props.append(dict(kind="shelf", x=2.55 * S, y=y * S, a=math.pi / 2, w=1.8 * S))
    for y in (3.5, 5.6, 7.7):
        props.append(dict(kind="shelf", x=19.45 * S, y=y * S, a=math.pi / 2, w=1.8 * S))
    for x in (4.2, 6.2, 15.8, 17.8):
        props.append(dict(kind="shelf", x=x * S, y=2.5 * S, a=0.0, w=1.8 * S))
    for (x, y) in ((4.6, 13.4), (17.4, 13.4), (6.4, 10.6), (15.6, 10.6)):
        props.append(dict(kind="bust", x=x * S, y=y * S))
    # the work: a cabinet of jars of pale smoke along the right wall
    props.append(dict(kind="table", x=19.2 * S, y=11.4 * S, a=math.pi / 2, w=4.2 * S, h=1.0 * S))
    for i in range(7):
        props.append(dict(kind="jar", x=(19.2 + (0.18 if i % 2 else -0.18)) * S, y=(9.8 + i * 0.52) * S))
    for (x, y) in ((8.2, 4.6), (13.8, 5.4), (4.2, 3.6), (17.8, 3.6), (9.2, 14.4), (12.8, 14.4), (3.2, 14.2), (18.8, 14.2)):
        props.append(dict(kind="lamp", x=x * S, y=y * S, r=4.0, col=(1.0, 0.80, 0.48)))
    lights = [(11, 6.5, 9, (1.0, 0.78, 0.45), 1.0), (2.5, 8.5, 7, (1.0, 0.55, 0.25), 1.0), (19.2, 11.4, 5, (0.70, 0.82, 0.95), 0.8), (11, 13, 6, (1.0, 0.78, 0.45), 0.8)]
    spec = dict(open=open_, props=props, dark=0.5, lights=lights, grade=(1.04, 1.0, 0.94), brickwalls=False, wall="dressed")
    return spec, W, H


def arena():
    W, H = 26, 20
    from shapely.affinity import scale as sc
    pit = sc(Point(*sq(13, 10)).buffer(7.2 * S, quad_segs=40), 1.25, 1.0)
    ring = sc(Point(*sq(13, 10)).buffer(8.0 * S, quad_segs=40), 1.25, 1.0)
    stands = sc(Point(*sq(13, 10)).buffer(9.6 * S, quad_segs=40), 1.22, 1.0).intersection(rect(0.5, 0.5, 25.5, 19.5))
    gates = [rect(-0.5, 8.8, 4.5, 11.2), rect(21.5, 8.8, 26.5, 11.2)]
    open_ = [(stands, "planks"), (ring, "sewerflag"), (unary_union(gates), "sewerflag"), (pit, "sand")]
    props = []
    for i in range(14):
        a = 2 * math.pi * i / 14 + 0.22
        if abs(math.sin(a)) < 0.2: continue
        props.append(dict(kind="lamp", x=(13 + 9.6 * math.cos(a)) * S, y=(10 + 7.7 * math.sin(a)) * S, r=6.5, col=(1.0, 0.70, 0.35)))
    for (x, y) in ((8.5, 6.5), (17.5, 13.5), (11, 13), (15.5, 6.8)):
        props.append(dict(kind="post", x=x * S, y=y * S))
    props += [dict(kind="portcullis", x=4.6 * S, y=10 * S, a=math.pi / 2, w=2.4 * S), dict(kind="portcullis", x=21.4 * S, y=10 * S, a=math.pi / 2, w=2.4 * S),
              dict(kind="rack", x=13 * S, y=3.0 * S, a=0.0, w=5), dict(kind="bones", x=18.8 * S, y=10.6 * S, n=3), dict(kind="barrel", x=2.2 * S, y=8.2 * S), dict(kind="crate", x=24.0 * S, y=12.0 * S, a=0.3)]
    lights = [(13, 10, 11, (1.0, 0.72, 0.40), 1.0)]
    spec = dict(open=open_, props=props, dark=0.5, lights=lights, grade=(1.05, 0.99, 0.92), brickwalls=True)
    return spec, W, H


def _wild(seed, W, H, keep_clear):
    rng = random.Random(seed); props = []
    for _ in range(90):
        x, y = rng.uniform(0.5, W - 0.5), rng.uniform(0.5, H - 0.5)
        edge = min(x, y, W - x, H - y)
        if edge > 5 and rng.random() < 0.8: continue
        if any(math.hypot(x - cx, y - cy) < r for cx, cy, r in keep_clear): continue
        props.append(dict(kind="tree", x=x * S, y=y * S, r=rng.uniform(2.2, 4.0)))
    for _ in range(18):
        x, y = rng.uniform(2, W - 2), rng.uniform(2, H - 2)
        if any(math.hypot(x - cx, y - cy) < r * 0.7 for cx, cy, r in keep_clear): continue
        props.append(dict(kind="rock", x=x * S, y=y * S, r=rng.uniform(0.6, 1.5)))
    return props


def stones():
    W, H = 30, 22
    whole = rect(0, 0, W, H)
    path = LineString([sq(15, 22.5), sq(14, 17), sq(15.5, 13)]).buffer(1.0 * S)
    circle = Point(*sq(15, 10)).buffer(4.2 * S, quad_segs=32)
    open_ = [(whole, "grass"), (path, "dirt"), (circle, "trampled"), (Point(*sq(15, 10)).buffer(1.6 * S, quad_segs=24), "flag")]
    props = _wild(31, W, H, [(15, 10, 7), (15, 18, 3)])
    for i in range(7):
        a = 2 * math.pi * i / 7 + 0.3
        props.append(dict(kind="pillar", x=(15 + 4.6 * math.cos(a)) * S, y=(10 + 4.6 * math.sin(a)) * S, s=1.1 * S, col=(0.38, 0.39, 0.40)))
    props.append(dict(kind="pillar", x=10.2 * S, y=13.6 * S, s=0.9 * S, col=(0.36, 0.37, 0.38)))
    for (dx, dy) in ((0, 0), (0.5, 0.3), (-0.4, 0.4), (0.2, -0.5)):
        props.append(dict(kind="crystal", x=(15 + dx) * S, y=(10 + dy) * S))
    lights = [(15, 10, 6, (0.6, 0.85, 1.0), 0.9)]
    return dict(open=open_, props=props, dark=0.82, lights=lights, grade=(0.98, 1.0, 1.0)), W, H


def hollow():
    W, H = 30, 22
    whole = rect(0, 0, W, H)
    pond = wob([(8, 7), (15, 5.5), (21, 7.5), (22.5, 12), (18, 15.5), (11, 15), (7, 11.5)], 0.5, 41, 6)
    bank = pond.buffer(1.6 * S)
    path = LineString([sq(-0.5, 19), sq(6, 18), sq(11, 18.5)]).buffer(0.9 * S)
    open_ = [(whole, "grass"), (bank, "mud"), (path, "dirt")]
    props = _wild(42, W, H, [(15, 10.5, 10)])
    rng = random.Random(7)
    for (cx, cy) in ((5.5, 6), (24.5, 6.5), (25, 15.5), (13, 18.5)):          # herb patches: the nodes
        for k in range(4):
            props.append(dict(kind="bed", x=(cx + rng.uniform(-1.2, 1.2)) * S, y=(cy + rng.uniform(-1, 1)) * S, a=rng.random() * 3.1, w=rng.uniform(1.6, 3.0), h=0.9))
    for _ in range(26):
        a = rng.random() * 6.283; q = pond.exterior.interpolate(rng.random() * pond.exterior.length)
        props.append(dict(kind="hedge", pts=[(q.x, q.y), (q.x + rng.uniform(-1.5, 1.5), q.y + rng.uniform(-1.5, 1.5))], w=0.5))
    for (x, y) in ((13, 9), (17, 12), (15.5, 8)):
        props.append(dict(kind="stone", x=x * S, y=y * S, r=1.1))
    return dict(open=open_, water=pond, watermat="pond", props=props, dark=0.84, lights=[], grade=(0.97, 1.0, 0.98)), W, H


MAPS = {"out-stones": ("The standing stones", stones), "out-hollow": ("Toad hollow", hollow), "ar-pit": ("The Pit", arena), "sw-office": ("The private office", office), "sw-chasm": ("The dark chasm", chasm_room), "sw-lobby": ("The lobby", lobby), "sw-door": ("The door room", door_room), "sw-reception": ("Reception, behind the door", reception)}

if __name__ == "__main__":
    os.makedirs("/home/claude/citymaps/out/sewer", exist_ok=True)
    only = sys.argv[1:] or list(MAPS)
    for k in only:
        name, fn = MAPS[k]
        spec, W, H = fn()
        im = render(spec, W, H, f"/home/claude/citymaps/out/sewer/{k}.jpg")
        print(k, W, H, im.size)
