"""Paint Lastlight in tiles. World pixels: 16 px per cu, 40 px per 5 ft square."""
import math, random, sys
import numpy as np, cv2
from shapely.geometry import box, Point, Polygon
from shapely.geometry.polygon import orient
from shapely import STRtree
import shapely
sys.path.insert(0, "/home/claude/citymaps")
import geo, tex
from geo import polys, CENTER, RIVER, RIVER_HW

PX = 16
PAD = 72
T = tex.load()
NT = tex.N
LIGHT = np.array([-0.64, -0.46, 0.60]); LIGHT /= np.linalg.norm(LIGHT)
SH = np.array([1.0, 1.25])                      # shadow direction, cu per unit height


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Tile:
    def __init__(self, X0, Y0, w, h):
        self.X0, self.Y0, self.w, self.h = X0, Y0, w, h
        self.ix = np.arange(X0, X0 + w); self.iy = np.arange(Y0, Y0 + h)
        self.xs = (self.ix + 0.5) / PX; self.ys = (self.iy + 0.5) / PX
        self.cache = {}
        self.cu = box(X0 / PX - 3, Y0 / PX - 3, (X0 + w) / PX + 3, (Y0 + h) / PX + 3)

    def t(self, name, scale=1):
        key = (name, scale)
        if key not in self.cache:
            a = T[name]
            self.cache[key] = a[np.ix_((self.iy // scale) % NT, (self.ix // scale) % NT)]
        return self.cache[key]

    def pts(self, coords):
        a = np.asarray(coords, np.float64)
        return np.round((a * PX - [self.X0, self.Y0]) * 16).astype(np.int32)

    def mask(self, geom, clip=True):
        m = np.zeros((self.h, self.w), np.uint8)
        g = shapely.clip_by_rect(geom, *self.cu.bounds) if clip else geom
        for p in polys(g):
            rings = [self.pts(p.exterior.coords)] + [self.pts(r.coords) for r in p.interiors]
            cv2.fillPoly(m, rings, 255, cv2.LINE_AA, 4)
        return m.astype(np.float32) / 255


def put(img, col, m):
    m = m[..., None]
    img *= (1 - m); img += np.asarray(col, np.float32) * m


# ---------------------------------------------------------------- materials
def mat(tl, name):
    key = ("mat", name)
    if key in tl.cache: return tl.cache[key]
    big, mid, fine, grain = tl.t("big"), tl.t("mid"), tl.t("fine"), tl.t("grain")
    H, Wd = tl.h, tl.w
    def rgb(c): return np.broadcast_to(np.asarray(c, np.float32), (H, Wd, 3)).copy()
    if name == "grass":
        a = sstep(-1.2, 1.4, big)[..., None]
        out = rgb((0.27, 0.34, 0.19)) * (1 - a) + rgb((0.40, 0.40, 0.25)) * a
        out *= (1 + 0.07 * mid + 0.06 * fine + 0.05 * grain)[..., None]
    elif name == "lawn":
        out = rgb((0.30, 0.40, 0.21)) * (1 + 0.05 * mid + 0.05 * fine + 0.04 * grain)[..., None]
    elif name == "wild":
        out = mat(tl, "grass") * np.array([0.92, 0.98, 1.05], np.float32)
        frost = sstep(0.6, 2.2, fine + 0.6 * mid)[..., None]
        out = out * (1 - 0.55 * frost) + 0.55 * frost * np.array([0.78, 0.82, 0.86], np.float32)
    elif name == "dirt":
        out = rgb((0.44, 0.38, 0.29)) * (1 + 0.07 * big + 0.06 * mid + 0.05 * fine + 0.05 * grain)[..., None]
    elif name == "trampled":
        a = sstep(-0.4, 0.8, mid + 0.4 * fine)[..., None]
        out = mat(tl, "dirt") * a + mat(tl, "grass") * (1 - a)
    elif name == "cinder":
        out = rgb((0.30, 0.28, 0.26)) * (1 + 0.06 * big + 0.05 * mid + 0.10 * fine + 0.10 * grain)[..., None]
    elif name == "mud":
        out = rgb((0.34, 0.28, 0.21)) * (1 + 0.06 * mid + 0.05 * fine + 0.05 * grain)[..., None]
        pud = sstep(1.1, 1.5, big + 0.4 * mid)[..., None]
        out = out * (1 - pud) + pud * (rgb((0.20, 0.21, 0.20)) + 0.05 * sstep(0.5, 1.5, fine)[..., None])
    elif name == "gravel":
        out = rgb((0.55, 0.52, 0.46)) * (1 + 0.04 * mid + 0.16 * grain + 0.08 * fine)[..., None]
    elif name == "rough":
        g = mat(tl, "grass"); s = rgb((0.47, 0.45, 0.41)) * (1 + 0.1 * fine + 0.08 * grain)[..., None]
        a = sstep(0.5, 1.1, mid + 0.5 * fine)[..., None]
        out = g * (1 - a) + s * a
    elif name in ("cobble", "cobble_small"):
        sc = 1 if name == "cobble" else 1
        v, e = tl.t("cob_v", sc), tl.t("cob_e", sc)
        base = np.array([0.46, 0.43, 0.39], np.float32)
        tone = (0.78 + 0.34 * v + 0.05 * big + 0.04 * mid)[..., None]
        stone = base * tone
        bev = sstep(0.0, 5.0, e)[..., None]
        out = stone * (0.55 + 0.45 * bev)
        out = out * (1 + 0.04 * grain[..., None])
        out = out * (1 - 0.35 * (1 - sstep(0.4, 1.6, e))[..., None]) + 0.35 * (1 - sstep(0.4, 1.6, e))[..., None] * np.array([0.22, 0.20, 0.18], np.float32)
    elif name == "flag":
        v, e = tl.t("flag_v"), tl.t("flag_e")
        stone = np.array([0.55, 0.53, 0.49], np.float32) * (0.82 + 0.25 * v + 0.05 * mid + 0.05 * fine)[..., None]
        out = stone * (0.6 + 0.4 * sstep(0.0, 4.0, e))[..., None] * (1 + 0.04 * grain[..., None])
    elif name == "plaza":
        xx, yy = np.meshgrid(tl.xs - CENTER[0], tl.ys - CENTER[1])
        r = np.hypot(xx, yy); th = np.arctan2(yy, xx)
        row = r / 1.05; k = np.floor(row); fr = row - k
        arc = th * r / 1.25 + (k % 2) * 0.5 + 0.3 * np.sin(k * 1.7)
        fa = arc - np.floor(arc)
        h = np.sin(k * 12.9898 + np.floor(arc) * 78.233) * 43758.5453; h = h - np.floor(h)
        stone = np.array([0.58, 0.55, 0.50], np.float32) * (0.80 + 0.22 * h + 0.05 * big + 0.04 * fine)[..., None]
        joint = np.minimum(sstep(0.0, 0.10, fr) * sstep(1.0, 0.90, fr), sstep(0.0, 0.08, fa) * sstep(1.0, 0.92, fa))
        out = stone * (0.55 + 0.45 * joint[..., None])
        band = (np.abs(r - 30.0) < 0.9) | (np.abs(r - 19.0) < 0.7) | (np.abs(r - 7.5) < 0.6)
        out[band] = out[band] * np.array([0.82, 0.74, 0.64], np.float32)
    else:
        raise KeyError(name)
    out = np.clip(out, 0, 1).astype(np.float32)
    tl.cache[key] = out
    return out


YARD = {"garden": "lawn", "yard": "trampled", "wild": "wild", "dirt": "dirt", "work": "cinder", "store": "dirt", "mud": "mud"}


# ---------------------------------------------------------------- river
def river_field(tl):
    xs, ys = np.meshgrid(tl.xs, tl.ys)
    best = np.full(xs.shape, 1e9, np.float32)
    pts = np.array(RIVER)
    cx0, cy0, cx1, cy1 = tl.cu.bounds
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        if max(ax, bx) < cx0 - 40 or min(ax, bx) > cx1 + 40 or max(ay, by) < cy0 - 40 or min(ay, by) > cy1 + 40: continue
        dx, dy = bx - ax, by - ay
        t = np.clip(((xs - ax) * dx + (ys - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        d = np.hypot(xs - ax - dx * t, ys - ay - dy * t)
        best = np.minimum(best, d)
    return best


def paint_river(tl, img, W):
    if not tl.cu.intersects(W.river.buffer(26)): return
    d = river_field(tl)
    mid, fine, streak = tl.t("mid"), tl.t("fine"), tl.t("streak")
    inside = tl.mask(W.wall_poly.buffer(-1)) > 0.5
    hw = RIVER_HW + 0.7 * mid * (~inside)
    # banks outside the walls: mud and reeds fading into grass
    bank = (1 - sstep(RIVER_HW + 1.5, RIVER_HW + 4.5 + 1.2 * mid, d)) * (~inside)
    put(img, np.array([0.36, 0.31, 0.23]) * 1.0, bank * 0.85)
    # quay walls inside the town
    qw = ((d < RIVER_HW + 1.3) & inside).astype(np.float32)
    stone = mat(tl, "flag") * np.array([0.82, 0.80, 0.78], np.float32)
    img[:] = img * (1 - qw[..., None]) + stone * qw[..., None]
    depth = np.clip((hw - d) / RIVER_HW, 0, 1)
    wm = np.clip((hw - d) * PX / 1.5, 0, 1).astype(np.float32)
    shallow = np.array([0.25, 0.33, 0.31], np.float32); deep = np.array([0.09, 0.17, 0.21], np.float32)
    a = sstep(0.0, 0.75, depth)[..., None]
    col = shallow * (1 - a) + deep * a
    col = col * (1 + 0.08 * mid[..., None]) + 0.05 * sstep(1.0, 2.2, streak)[..., None] - 0.02 * sstep(1.0, 2.0, -streak)[..., None]
    ford = tl.mask(W.street_lines[1][0].buffer(6.5)) * wm
    grav = mat(tl, "gravel") * np.array([0.75, 0.78, 0.76], np.float32)
    col = col * (1 - 0.6 * ford[..., None]) + grav * 0.6 * ford[..., None] * (0.92 + 0.08 * fine[..., None])
    foam = (1 - sstep(0.0, 0.5, np.abs(d - hw + 0.35))) * 0.25
    col = col + foam[..., None] * 0.5
    put(img, np.clip(col, 0, 1), wm)
    # wall shadow on the water at the quay edge
    edge = (1 - sstep(0, 1.6, hw - d)) * wm * inside
    img *= (1 - 0.35 * edge)[..., None]


# ---------------------------------------------------------------- roofs
def roof_patch(tl, b):
    poly = b["poly"]
    x0, y0, x1, y1 = poly.bounds
    px0 = max(0, int(x0 * PX - tl.X0) - 2); py0 = max(0, int(y0 * PX - tl.Y0) - 2)
    px1 = min(tl.w, int(x1 * PX - tl.X0) + 3); py1 = min(tl.h, int(y1 * PX - tl.Y0) + 3)
    if px1 <= px0 or py1 <= py0: return None
    m = np.zeros((py1 - py0, px1 - px0), np.uint8)
    for p in polys(poly):
        rings = [np.round((np.asarray(p.exterior.coords) * PX - [tl.X0 + px0, tl.Y0 + py0]) * 16).astype(np.int32)]
        rings += [np.round((np.asarray(r.coords) * PX - [tl.X0 + px0, tl.Y0 + py0]) * 16).astype(np.int32) for r in p.interiors]
        cv2.fillPoly(m, rings, 255, cv2.LINE_AA, 4)
    xs = (np.arange(px0, px1) + tl.X0 + 0.5) / PX; ys = (np.arange(py0, py1) + tl.Y0 + 0.5) / PX
    X, Y = np.meshgrid(xs, ys)
    return (slice(py0, py1), slice(px0, px1)), m.astype(np.float32) / 255, X, Y


def hashf(a, b, s=0.0):
    h = np.sin(a * 12.9898 + b * 78.233 + s * 37.719) * 43758.5453
    return h - np.floor(h)


def facets(poly, X, Y, gable):
    """Nearest-eave facet per pixel: outward normal, distance to eave, coord along eave."""
    round_ = 4 * math.pi * poly.area / (poly.length ** 2) > 0.86 and len(poly.exterior.coords) > 12
    p = orient(poly.simplify(0.05 if round_ else 0.35), 1.0)
    cs = np.asarray(p.exterior.coords)[:-1]
    n = len(cs)
    if round_:                                       # round: a cone
        c = p.centroid; r = math.sqrt(p.area / math.pi)
        dx, dy = X - c.x, Y - c.y; dist = np.hypot(dx, dy) + 1e-6
        return dx / dist, dy / dist, r - dist, np.arctan2(dy, dx) * r, np.full(X.shape, 0.0)
    edges = []
    for i in range(n):
        a, b2 = cs[i], cs[(i + 1) % n]
        L = math.dist(a, b2)
        if L < 1e-6: continue
        u = ((b2[0] - a[0]) / L, (b2[1] - a[1]) / L)
        edges.append((a, b2, u, L))
    use = edges
    if gable and len(edges) >= 4:
        mrr = p.minimum_rotated_rectangle; mc = np.asarray(mrr.exterior.coords)
        e1 = mc[1] - mc[0]; e2 = mc[2] - mc[1]
        ax = e1 if np.linalg.norm(e1) >= np.linalg.norm(e2) else e2
        ax = ax / np.linalg.norm(ax)
        long_ = [e for e in edges if abs(e[2][0] * ax[0] + e[2][1] * ax[1]) > 0.85]
        if len(long_) >= 2: use = long_
    D = []; Tt = []; NX = []; NY = []
    for a, b2, u, L in use:
        ox, oy = u[1], -u[0]                         # outward for a CCW ring
        if gable and use is not edges:
            d = (X - a[0]) * (-ox) + (Y - a[1]) * (-oy)          # distance to the eave line
        else:
            t = np.clip((X - a[0]) * u[0] + (Y - a[1]) * u[1], 0, L)
            d = np.hypot(X - a[0] - u[0] * t, Y - a[1] - u[1] * t)
        D.append(d); Tt.append((X - a[0]) * u[0] + (Y - a[1]) * u[1]); NX.append(ox); NY.append(oy)
    D = np.stack(D); Tt = np.stack(Tt)
    order = np.argsort(D, axis=0)
    i1 = order[0]
    d1 = np.take_along_axis(D, i1[None], 0)[0]
    d2 = np.take_along_axis(D, order[1][None], 0)[0] if len(D) > 1 else d1 + 9
    t1 = np.take_along_axis(Tt, i1[None], 0)[0]
    return np.asarray(NX)[i1], np.asarray(NY)[i1], d1, t1, d2 - d1


def paint_roof(tl, img, b):
    r = roof_patch(tl, b)
    if r is None: return
    sl, m, X, Y = r
    if m.max() == 0: return
    kind = b["roof"]; col = np.asarray(b["col"], np.float32)
    rnd = random.Random(b["seed"])
    tone = rnd.uniform(0.9, 1.08)
    if kind == "flat":
        paint_flat(tl, img, sl, m, X, Y, col * tone); return
    nx, ny, d, t, ridge = facets(b["poly"], X, Y, b.get("gable", True) and kind not in ("felt",))
    slope = {"thatch": 0.85, "felt": 0.6, "canvas": 0.55, "glass": 0.45}.get(kind, 0.72)
    if kind in ("copper",): slope = 0.8
    N3 = np.stack([nx * math.sin(slope), ny * math.sin(slope), np.full(nx.shape, math.cos(slope))], -1)
    lam = np.clip(N3 @ LIGHT, 0, 1) / LIGHT[2]
    shade = 0.56 + 0.36 * lam
    hh = hashf(np.floor(t * 3.1), np.floor(d * 2.3), b["seed"] % 997)
    if kind in ("tile", "slate", "shingle"):
        rowH = {"tile": 0.52, "slate": 0.42, "shingle": 0.40}[kind]
        tw = {"tile": 0.56, "slate": 0.75, "shingle": 0.5}[kind]
        k = np.floor(d / rowH); fr = d / rowH - k
        tt = t / tw + 0.5 * (k % 2)
        ft = tt - np.floor(tt)
        piece = hashf(k, np.floor(tt), b["seed"] % 1013)
        tex_ = (1 - 0.22 * sstep(0.62, 1.0, fr)) * (0.92 + 0.16 * piece)
        if kind == "tile": tex_ *= 0.86 + 0.14 * np.sin(ft * math.pi)
        else: tex_ *= 1 - 0.28 * (1 - sstep(0.0, 0.09, np.minimum(ft, 1 - ft)))
        if kind == "shingle": tex_ *= 0.9 + 0.2 * hashf(k, np.floor(tt) * 3.3, 5)
    elif kind == "thatch":
        sx = ((t * 40).astype(np.int64)) % NT; sy = ((d * 5).astype(np.int64)) % NT
        tex_ = 0.84 + 0.10 * T["fine"][sy, sx] + 0.06 * T["grain"][sy, sx]
        tex_ *= 1 - 0.12 * sstep(0.7, 1.0, (d / 0.9) % 1)
    elif kind == "canvas":
        stripe = (np.floor(t / 0.62) % 2)[..., None]
        c2 = np.asarray(b.get("col2", (0.85, 0.80, 0.68)), np.float32)
        base = col * (1 - stripe) + c2 * stripe
        tex_ = 1 + 0.03 * tl.t("fine")[sl]
        out = base * (shade * tex_)[..., None]
        out *= (1 - 0.35 * (1 - sstep(0, 0.12, d)))[..., None]
        put(img[sl], np.clip(out, 0, 1), m); return
    elif kind == "felt":
        seam = 1 - 0.25 * (1 - sstep(0.0, 0.08, np.abs(((t / 1.2) % 1) - 0.5) * 2 - 0.9 + 0.08))
        tex_ = (0.92 + 0.06 * tl.t("fine")[sl]) * np.where(d > (math.sqrt(b["poly"].area / math.pi) - 0.55), 0.35, 1.0)
        tex_ *= seam
    elif kind == "copper":
        st = (t / 0.85) % 1
        tex_ = 1 + 0.12 * (1 - sstep(0.0, 0.06, np.abs(st - 0.5) - 0.44)) + 0.05 * tl.t("mid")[sl]
        pat = sstep(0.2, 1.4, tl.t("fine")[sl] + tl.t("mid")[sl])[..., None]
        col = col * (1 - 0.25 * pat) + 0.25 * pat * np.array([0.52, 0.42, 0.30], np.float32)
    elif kind == "glass":
        gx = (t / 1.1) % 1; gy = (d / 1.0) % 1
        frame = np.minimum(sstep(0, 0.07, np.minimum(gx, 1 - gx)), sstep(0, 0.07, np.minimum(gy, 1 - gy)))
        tex_ = 0.55 + 0.45 * frame
        refl = sstep(-0.5, 1.5, (X - Y) * 0.15 % 2 - 0.5)
        shade = shade * (0.9 + 0.15 * refl)
    else:
        tex_ = 1.0
    weather = (1 + 0.06 * tl.t("mid")[sl] + 0.04 * tl.t("fine")[sl]) * (0.86 + 0.14 * sstep(0.0, 2.8, d))
    out = (col[None, None, :] if col.ndim == 1 else col) * (shade * tex_ * tone * weather)[..., None]
    if b.get("d") in ("keep", "lantern", "warrens") and kind in ("slate", "shingle", "thatch"):
        moss = sstep(0.9, 2.0, tl.t("mid")[sl] + 0.6 * tl.t("fine")[sl])[..., None] * 0.35
        out = out * (1 - moss) + moss * np.array([0.30, 0.34, 0.20], np.float32) * shade[..., None]
    if b.get("d") == "guildworks":
        soot = sstep(0.4, 1.8, tl.t("big")[sl] + 0.5 * tl.t("mid")[sl])[..., None] * 0.3
        out = out * (1 - soot)
    capw = 0.16 if kind != "thatch" else 0.32
    cap = (1 - sstep(0.0, capw, ridge))
    capc = {"tile": 0.72, "slate": 0.8, "shingle": 0.75, "thatch": 0.7, "copper": 1.2, "glass": 0.6, "felt": 0.8}.get(kind, 0.8)
    out = out * (1 - cap[..., None] * (1 - capc)) + 0.10 * (1 - sstep(0.0, capw * 0.5, ridge))[..., None]
    eave = 1 - sstep(0.0, 0.14, d)
    out = out * (1 - 0.45 * eave[..., None])
    put(img[sl], np.clip(out, 0, 1), m)
    if b.get("chim") and kind not in ("canvas", "felt", "glass"):
        paint_chimney(tl, img, b, rnd)


def paint_flat(tl, img, sl, m, X, Y, col):
    mb = (m > 0.5).astype(np.uint8)
    dist = cv2.distanceTransform(mb, cv2.DIST_L2, 5) / PX
    gx = cv2.Sobel(dist, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(dist, cv2.CV_32F, 0, 1, ksize=3)
    gn = np.hypot(gx, gy) + 1e-6
    tx_, ty_ = -gy / gn, gx / gn
    along = X * tx_ + Y * ty_
    v = tl.t("slab_v")[sl]; e = tl.t("slab_e")[sl]
    walk = col * (0.82 + 0.22 * v)[..., None] * (0.62 + 0.38 * sstep(0, 2.5, e))[..., None]
    par = dist < 0.8
    merl = ((along / 1.5) % 1) < 0.55
    pc = col * 1.12 * np.where(merl, 1.0, 0.72)[..., None]
    out = np.where(par[..., None], pc, walk)
    inner_sh = (dist >= 0.8) & (dist < 1.25)
    out[inner_sh] *= 0.72
    out *= (1 - 0.5 * (1 - sstep(0.0, 0.12, dist)))[..., None]
    out *= (1 + 0.05 * tl.t("mid")[sl])[..., None]
    put(img[sl], np.clip(out, 0, 1), m)


def paint_chimney(tl, img, b, rnd):
    p = b["poly"]; c = p.centroid
    mrr = np.asarray(p.minimum_rotated_rectangle.exterior.coords)
    e1 = mrr[1] - mrr[0]; e2 = mrr[2] - mrr[1]
    ax = e1 if np.linalg.norm(e1) >= np.linalg.norm(e2) else e2
    L = np.linalg.norm(ax); ax = ax / max(L, 1e-6)
    off = rnd.uniform(-0.3, 0.3) * L
    x, y = c.x + ax[0] * off, c.y + ax[1] * off
    if not p.contains(Point(x, y).buffer(0.8)): return
    ang = math.atan2(ax[1], ax[0])
    sq = geo.rrect(x, y, 1.1, 0.9, ang)
    shad = shapely.affinity.translate(sq, 0.6, 0.75)
    paint_poly(tl, img, shad, (0, 0, 0), 0.35, blur=2)
    paint_poly(tl, img, sq, (0.42, 0.38, 0.34))
    paint_poly(tl, img, geo.rrect(x, y, 0.55, 0.4, ang), (0.10, 0.09, 0.09))


def paint_poly(tl, img, geom, col, alpha=1.0, blur=0):
    x0, y0, x1, y1 = geom.bounds
    pad = blur * 3 + 2
    px0 = max(0, int(x0 * PX - tl.X0) - pad); py0 = max(0, int(y0 * PX - tl.Y0) - pad)
    px1 = min(tl.w, int(x1 * PX - tl.X0) + pad + 1); py1 = min(tl.h, int(y1 * PX - tl.Y0) + pad + 1)
    if px1 <= px0 or py1 <= py0: return
    m = np.zeros((py1 - py0, px1 - px0), np.uint8)
    for p in polys(geom):
        rings = [np.round((np.asarray(p.exterior.coords) * PX - [tl.X0 + px0, tl.Y0 + py0]) * 16).astype(np.int32)]
        rings += [np.round((np.asarray(r.coords) * PX - [tl.X0 + px0, tl.Y0 + py0]) * 16).astype(np.int32) for r in p.interiors]
        cv2.fillPoly(m, rings, 255, cv2.LINE_AA, 4)
    mf = m.astype(np.float32) / 255
    if blur: mf = cv2.GaussianBlur(mf, (0, 0), blur)
    put(img[py0:py1, px0:px1], col, mf * alpha)


def circ(x, y, r, n=18):
    return Polygon([(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n)])


# ---------------------------------------------------------------- props
def paint_prop(tl, img, p, rng):
    k = p["kind"]; x, y = p.get("x", 0), p.get("y", 0)
    if k == "tree":
        r = p["r"]
        paint_poly(tl, img, circ(x + 1.1, y + 1.4, r * 0.95), (0, 0, 0), 0.45, blur=5)
        dead = p.get("dead")
        base = np.array((0.30, 0.31, 0.27) if dead else (0.17, 0.27, 0.15), np.float32) * rng.uniform(0.9, 1.1)
        if dead:
            for i in range(7):
                a = rng.random() * 6.283
                paint_poly(tl, img, shapely.geometry.LineString([(x, y), (x + r * math.cos(a), y + r * math.sin(a))]).buffer(0.18), (0.20, 0.17, 0.14))
            return
        lobes = [(x + rng.uniform(-0.45, 0.45) * r, y + rng.uniform(-0.45, 0.45) * r, r * rng.uniform(0.5, 0.7)) for _ in range(7)]
        lobes.sort(key=lambda l: l[0] + l[1], reverse=True)
        for (lx, ly, lr) in lobes:
            paint_poly(tl, img, circ(lx, ly, lr, 20), base * 0.75)
            paint_poly(tl, img, circ(lx - lr * 0.22, ly - lr * 0.26, lr * 0.68, 16), base * 1.0, 0.9, blur=2)
            paint_poly(tl, img, circ(lx - lr * 0.38, ly - lr * 0.42, lr * 0.32, 12), base * 1.35, 0.7, blur=2)
    elif k == "lamp":
        r = p["r"]; col = np.asarray(p["col"], np.float32)
        x0, y0 = int(x * PX - tl.X0), int(y * PX - tl.Y0); R = int(r * PX)
        sy0, sy1, sx0, sx1 = max(0, y0 - R), min(tl.h, y0 + R), max(0, x0 - R), min(tl.w, x0 + R)
        if sy1 > sy0 and sx1 > sx0:
            yy, xx = np.mgrid[sy0:sy1, sx0:sx1]
            dd = np.hypot(xx - x0, yy - y0) / R
            g = np.clip(1 - dd, 0, 1) ** 2 * 0.28
            img[sy0:sy1, sx0:sx1] += (col * g[..., None]) * 0.9
            np.clip(img, 0, 1, out=img)
        paint_poly(tl, img, circ(x + 0.25, y + 0.3, 0.42), (0, 0, 0), 0.4, blur=1)
        paint_poly(tl, img, circ(x, y, 0.36), (0.14, 0.12, 0.11))
        paint_poly(tl, img, circ(x, y, 0.18), col * 1.0)
    elif k == "well":
        r = p["r"]
        paint_poly(tl, img, circ(x + 0.7, y + 0.9, r + 0.2, 24), (0, 0, 0), 0.4, blur=3)
        paint_poly(tl, img, circ(x, y, r, 28), (0.52, 0.50, 0.47))
        paint_poly(tl, img, circ(x, y, r * 0.62, 28), (0.06, 0.09, 0.11))
        paint_poly(tl, img, circ(x - r * 0.15, y - r * 0.15, r * 0.25, 12), (0.14, 0.20, 0.24), 0.8, blur=2)
        paint_poly(tl, img, geo.rrect(x, y, r * 2.3, 0.35, 0.3), (0.36, 0.26, 0.17))
        paint_poly(tl, img, circ(x + 0.3, y + 0.1, 0.35), (0.40, 0.30, 0.20))
    elif k == "fountain":
        r = p["r"]
        paint_poly(tl, img, circ(x, y, r, 24), (0.62, 0.60, 0.56))
        paint_poly(tl, img, circ(x, y, r * 0.8, 24), (0.22, 0.34, 0.38))
        paint_poly(tl, img, circ(x, y, r * 0.22, 12), (0.62, 0.60, 0.56))
    elif k in ("barrel",):
        paint_poly(tl, img, circ(x + 0.3, y + 0.35, 0.55), (0, 0, 0), 0.4, blur=2)
        paint_poly(tl, img, circ(x, y, 0.55), (0.38, 0.26, 0.16))
        paint_poly(tl, img, circ(x, y, 0.42), (0.50, 0.36, 0.22))
        paint_poly(tl, img, circ(x, y, 0.40).exterior.buffer(0.04), (0.20, 0.18, 0.16))
    elif k in ("crate", "sack"):
        a = p.get("a", 0)
        if k == "crate":
            s = rng.uniform(0.9, 1.25)
            paint_poly(tl, img, geo.rrect(x + 0.35, y + 0.45, s, s, a), (0, 0, 0), 0.4, blur=2)
            paint_poly(tl, img, geo.rrect(x, y, s, s, a), (0.47, 0.37, 0.24))
            paint_poly(tl, img, geo.rrect(x, y, s * 0.78, s * 0.78, a), (0.56, 0.45, 0.30))
            paint_poly(tl, img, geo.rrect(x, y, s * 1.0, 0.1, a + 0.785), (0.36, 0.28, 0.18))
        else:
            paint_poly(tl, img, circ(x + 0.25, y + 0.3, 0.55), (0, 0, 0), 0.35, blur=2)
            paint_poly(tl, img, geo.rrect(x, y, 1.0, 0.75, a).buffer(0.15), (0.62, 0.55, 0.40))
    elif k == "cart":
        a = p["a"]
        paint_poly(tl, img, geo.rrect(x + 0.6, y + 0.75, 4.0, 2.2, a), (0, 0, 0), 0.4, blur=3)
        for s in (-1, 1):
            paint_poly(tl, img, geo.rrect(x + s * 1.1 * -math.sin(a) * 1.0, y + s * 1.1 * math.cos(a), 1.5, 0.35, a), (0.15, 0.12, 0.10))
        paint_poly(tl, img, geo.rrect(x, y, 3.4, 1.9, a), (0.44, 0.32, 0.20))
        for i in range(4):
            off = -1.2 + i * 0.8
            paint_poly(tl, img, geo.rrect(x + off * math.cos(a), y + off * math.sin(a), 0.07, 1.9, a), (0.30, 0.22, 0.14))
        paint_poly(tl, img, geo.rrect(x + 2.4 * math.cos(a), y + 2.4 * math.sin(a), 1.8, 0.18, a), (0.36, 0.26, 0.16))
    elif k == "trough":
        a = p["a"]
        paint_poly(tl, img, geo.rrect(x, y, 2.6, 0.9, a), (0.38, 0.29, 0.19))
        paint_poly(tl, img, geo.rrect(x, y, 2.2, 0.55, a), (0.16, 0.25, 0.27))
    elif k == "pile":
        r = p["r"]; col = np.asarray(p["col"], np.float32)
        paint_poly(tl, img, circ(x + 0.4, y + 0.5, r), (0, 0, 0), 0.35, blur=3)
        for i in range(14):
            rr = r * math.sqrt(rng.random()); a = rng.random() * 6.283
            paint_poly(tl, img, circ(x + rr * math.cos(a), y + rr * math.sin(a), r * rng.uniform(0.25, 0.45), 9), col * rng.uniform(0.8, 1.2))
    elif k == "rock":
        r = p["r"]
        pts = [(x + r * (1 + rng.uniform(-0.3, 0.3)) * math.cos(6.283 * i / 8), y + r * (1 + rng.uniform(-0.3, 0.3)) * math.sin(6.283 * i / 8)) for i in range(8)]
        pg = Polygon(pts)
        paint_poly(tl, img, shapely.affinity.translate(pg, r * 0.5, r * 0.6), (0, 0, 0), 0.4, blur=3)
        paint_poly(tl, img, pg, (0.42, 0.41, 0.38))
        paint_poly(tl, img, shapely.affinity.scale(pg, 0.6, 0.6, origin=(x - r * 0.25, y - r * 0.3)), (0.53, 0.52, 0.49), 0.8, blur=1)
    elif k == "board":
        a = p["a"]; w = p["w"]
        paint_poly(tl, img, geo.rrect(x + 0.4, y + 0.6, w, 0.7, a), (0, 0, 0), 0.45, blur=2)
        paint_poly(tl, img, geo.rrect(x, y, w, 0.6, a), (0.34, 0.24, 0.15))
        for i in range(14):
            off = -w / 2 + 0.5 + rng.random() * (w - 1)
            paint_poly(tl, img, geo.rrect(x + off * math.cos(a) + 0.35 * math.sin(a), y + off * math.sin(a) - 0.35 * math.cos(a), 0.5, 0.18, a),
                       (0.86, 0.82, 0.70) if rng.random() > 0.2 else (0.80, 0.70, 0.55))
    elif k == "sign":
        a = p["a"]
        paint_poly(tl, img, geo.rrect(x, y, 1.6, 0.25, a), (0.25, 0.18, 0.12))
    elif k == "dummy":
        paint_poly(tl, img, circ(x + 0.3, y + 0.35, 0.5), (0, 0, 0), 0.35, blur=2)
        paint_poly(tl, img, geo.rrect(x, y, 1.6, 0.25, 0.3), (0.45, 0.35, 0.22))
        paint_poly(tl, img, circ(x, y, 0.42), (0.68, 0.60, 0.42))
    elif k == "rack":
        a = p["a"]; w = p["w"]
        paint_poly(tl, img, geo.rrect(x + 0.4, y + 0.5, w, 0.8, a), (0, 0, 0), 0.35, blur=2)
        paint_poly(tl, img, geo.rrect(x, y, w, 0.25, a), (0.33, 0.24, 0.15))
        n = int(w / 1.1)
        for i in range(n):
            off = -w / 2 + 0.55 + i * 1.1
            cx2, cy2 = x + off * math.cos(a), y + off * math.sin(a)
            if p.get("hides"):
                paint_poly(tl, img, geo.rrect(cx2, cy2, 0.9, 1.6, a), (0.55, 0.40, 0.28) if i % 2 else (0.48, 0.34, 0.24))
            else:
                paint_poly(tl, img, geo.rrect(cx2, cy2, 0.08, 1.2, a + 0.2), (0.55, 0.55, 0.58))
    elif k == "vat":
        r = p["r"]
        paint_poly(tl, img, circ(x, y, r, 20), (0.36, 0.28, 0.20))
        paint_poly(tl, img, circ(x, y, r * 0.8, 20), np.asarray(p["col"], np.float32))
        paint_poly(tl, img, circ(x - r * 0.25, y - r * 0.25, r * 0.25, 10), np.asarray(p["col"], np.float32) * 1.3, 0.6, blur=2)
    elif k == "anvil":
        a = p["a"]
        paint_poly(tl, img, geo.rrect(x + 0.3, y + 0.4, 1.5, 0.7, a), (0, 0, 0), 0.4, blur=2)
        paint_poly(tl, img, geo.rrect(x, y, 1.4, 0.55, a), (0.22, 0.22, 0.24))
        paint_poly(tl, img, geo.rrect(x, y, 1.0, 0.25, a), (0.40, 0.40, 0.43))
    elif k == "forge":
        r = p["r"]
        paint_poly(tl, img, circ(x, y, r, 16), (0.40, 0.37, 0.34))
        paint_poly(tl, img, circ(x, y, r * 0.6, 16), (0.95, 0.45, 0.12))
        paint_poly(tl, img, circ(x, y, r * 0.3, 12), (1.0, 0.80, 0.40))
        paint_prop(tl, img, dict(kind="lamp", x=x, y=y, r=5.5, col=(1.0, 0.5, 0.15)), rng)
    elif k == "bed":
        a = p["a"]; w = p["w"]; h = p["h"]
        paint_poly(tl, img, geo.rrect(x, y, w, h, a), (0.27, 0.21, 0.15))
        for i in range(int(w / 0.7)):
            off = -w / 2 + 0.35 + i * 0.7
            paint_poly(tl, img, circ(x + off * math.cos(a), y + off * math.sin(a), h * 0.38, 8),
                       (0.25 + 0.1 * rng.random(), 0.42 + 0.1 * rng.random(), 0.20))
    elif k == "hedge":
        line = shapely.geometry.LineString(p["pts"])
        paint_poly(tl, img, shapely.affinity.translate(line.buffer(p["w"] / 2), 0.5, 0.6), (0, 0, 0), 0.35, blur=3)
        paint_poly(tl, img, line.buffer(p["w"] / 2), (0.16, 0.28, 0.15))
        paint_poly(tl, img, shapely.affinity.translate(line.buffer(p["w"] / 3), -0.15, -0.2), (0.22, 0.36, 0.19), 0.8, blur=1)
    elif k == "fence":
        line = shapely.geometry.LineString(p["pts"])
        paint_poly(tl, img, line.buffer(0.12), (0.30, 0.22, 0.14))
        L = line.length
        for i in range(int(L / 1.5) + 1):
            q = line.interpolate(i * 1.5)
            paint_poly(tl, img, circ(q.x, q.y, 0.2, 8), (0.24, 0.17, 0.11))
    elif k == "pier":
        a = p["a"]; w = p["w"]; h = p["h"]
        poly = geo.rrect(x, y, w, h, a)
        paint_poly(tl, img, shapely.affinity.translate(poly, 0.5, 0.7), (0, 0, 0), 0.4, blur=3)
        paint_poly(tl, img, poly, (0.42, 0.32, 0.22))
        for i in range(int(w / 0.5)):
            off = -w / 2 + 0.25 + i * 0.5
            paint_poly(tl, img, geo.rrect(x + off * math.cos(a), y + off * math.sin(a), 0.05, h, a), (0.27, 0.20, 0.13))
        for s in (-1, 1):
            for i in range(int(w / 3) + 1):
                off = -w / 2 + 0.3 + i * 3
                paint_poly(tl, img, circ(x + off * math.cos(a) - s * (h / 2) * math.sin(a), y + off * math.sin(a) + s * (h / 2) * math.cos(a), 0.3, 8), (0.20, 0.15, 0.10))
    elif k == "boat":
        a = p["a"]; L = p["L"]; style = p.get("style", "boat")
        if style == "ferry":
            hull = geo.rrect(x, y, L, L * 0.55, a)
        else:
            w2 = L * 0.32
            pts = [(-L / 2, 0), (-L / 2 + w2 * 0.8, -w2 / 2), (L / 2 - w2 * 0.6, -w2 / 2), (L / 2, 0), (L / 2 - w2 * 0.6, w2 / 2), (-L / 2 + w2 * 0.8, w2 / 2)]
            hull = Polygon(geo.local(x, y, a, pts))
        paint_poly(tl, img, shapely.affinity.translate(hull, 0.4, 0.5), (0, 0, 0), 0.35, blur=3)
        paint_poly(tl, img, hull, (0.30, 0.22, 0.15))
        inner = hull.buffer(-0.35)
        paint_poly(tl, img, inner, (0.47, 0.36, 0.24))
        bb = inner.bounds
        for i in range(int(L / 0.45)):
            off = -L / 2 + i * 0.45
            seam = geo.rrect(x + off * math.cos(a), y + off * math.sin(a), 0.05, L, a + math.pi / 2)
            paint_poly(tl, img, seam.intersection(inner), (0.36, 0.27, 0.18))
        if style != "ferry":
            for off in (-L * 0.15, L * 0.2):
                paint_poly(tl, img, geo.rrect(x + off * math.cos(a), y + off * math.sin(a), 0.35, L * 0.3, a + math.pi / 2).intersection(inner), (0.36, 0.26, 0.17))
        else:
            for i in range(3):
                paint_prop(tl, img, dict(kind="crate", x=x + (i - 1) * 2.2 * math.cos(a), y=y + (i - 1) * 2.2 * math.sin(a), a=a), rng)
    elif k == "rope":
        line = shapely.geometry.LineString(p["pts"])
        paint_poly(tl, img, line.buffer(0.07), (0.55, 0.48, 0.36))
    elif k == "post":
        paint_poly(tl, img, circ(x + 0.2, y + 0.25, 0.32, 8), (0, 0, 0), 0.4, blur=1)
        paint_poly(tl, img, circ(x, y, 0.28, 8), (0.30, 0.22, 0.14))
    elif k == "stone":
        r = p["r"]
        paint_poly(tl, img, circ(x + 0.2, y + 0.25, r, 10), (0, 0, 0), 0.3, blur=2)
        paint_poly(tl, img, circ(x, y, r, 10), (0.36, 0.36, 0.33))
        paint_poly(tl, img, circ(x - r * 0.2, y - r * 0.2, r * 0.55, 8), (0.44, 0.44, 0.40), 0.7, blur=1)
    elif k == "campfire":
        for i in range(9):
            a = 6.283 * i / 9
            paint_poly(tl, img, circ(x + 1.1 * math.cos(a), y + 1.1 * math.sin(a), 0.32, 8), (0.45, 0.44, 0.41))
        paint_poly(tl, img, circ(x, y, 0.75, 12), (0.12, 0.10, 0.09))
        paint_poly(tl, img, circ(x, y, 0.45, 10), (0.95, 0.50, 0.15))
        paint_prop(tl, img, dict(kind="lamp", x=x, y=y, r=5, col=(1.0, 0.55, 0.2)), rng)
    elif k == "portcullis":
        a = p["a"]; w = p["w"]
        paint_poly(tl, img, geo.rrect(x, y, w, 0.3, a), (0.16, 0.15, 0.15))
        for i in range(int(w / 0.8)):
            off = -w / 2 + 0.4 + i * 0.8
            paint_poly(tl, img, circ(x + off * math.cos(a), y + off * math.sin(a), 0.12, 6), (0.30, 0.29, 0.29))
    elif k == "crystal":
        a = rng.random() * 6.283
        pg = Polygon(geo.local(x, y, a, [(-0.5, 0), (0, -0.25), (0.5, 0), (0, 0.25)]))
        paint_poly(tl, img, pg, (0.55, 0.75, 0.85))
        paint_prop(tl, img, dict(kind="lamp", x=x, y=y, r=1.8, col=(0.6, 0.85, 1.0)), rng)
    elif k == "rug":
        a = p["a"]
        paint_poly(tl, img, geo.rrect(x, y, p["w"], p["h"], a), np.asarray(p["col"], np.float32))
        paint_poly(tl, img, geo.rrect(x, y, p["w"] * 0.7, p["h"] * 0.55, a), np.asarray(p["col"], np.float32) * 0.6 + 0.3)
    elif k == "laundry":
        line = shapely.geometry.LineString([p["a"], p["b"]])
        paint_poly(tl, img, line.buffer(0.04), (0.80, 0.78, 0.72))
        for i in range(int(line.length / 0.9)):
            q = line.interpolate(0.4 + i * 0.9)
            if rng.random() < 0.7:
                c = rng.choice([(0.80, 0.78, 0.70), (0.55, 0.30, 0.25), (0.35, 0.42, 0.55), (0.70, 0.62, 0.40)])
                paint_poly(tl, img, geo.rrect(q.x, q.y + 0.3, 0.6, 0.6, 0), c)


# ---------------------------------------------------------------- scatter
def scatter(W):
    """Ordinary clutter: trees in yards, laundry, barrels by doors, carts, lamps on main streets."""
    rng = random.Random(77)
    for yard, d in W.yards:
        if yard.area < 20: continue
        n_trees = {"garden": 0.012, "wild": 0.010, "yard": 0.004, "dirt": 0.002, "work": 0.0, "store": 0.0, "mud": 0.002}[geo.ST[d]["yard"]]
        n = int(yard.area * n_trees + rng.random())
        x0, y0, x1, y1 = yard.bounds
        tries = 0
        while n > 0 and tries < 40:
            tries += 1
            x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
            r = rng.uniform(2.0, 3.4)
            if yard.buffer(-r * 0.6).contains(Point(x, y)):
                W.props.append(dict(kind="tree", x=x, y=y, r=r, dead=(d == "lantern" and rng.random() < 0.5))); n -= 1
        st = geo.ST[d]["yard"]
        if st in ("work", "store") and yard.area > 30:
            for _ in range(int(yard.area / 40) + 1):
                q = random_in(yard.buffer(-1), rng)
                if q:
                    for j in range(rng.randint(2, 6)):
                        W.props.append(dict(kind=rng.choice(("crate", "barrel", "crate")), x=q[0] + rng.uniform(-1.5, 1.5), y=q[1] + rng.uniform(-1.5, 1.5), a=rng.random() * 6.283))
                    if rng.random() < 0.3:
                        W.props.append(dict(kind="pile", x=q[0] + 2, y=q[1], r=1.3, col=(0.45, 0.35, 0.24) if st == "work" else (0.50, 0.42, 0.30)))
        if st in ("yard", "mud") and yard.area > 25 and rng.random() < 0.5:
            mrr = np.asarray(yard.minimum_rotated_rectangle.exterior.coords)
            a = (mrr[0] + mrr[1]) / 2; b = (mrr[2] + mrr[3]) / 2
            ln = shapely.geometry.LineString([a, b]).intersection(yard.buffer(-1.2))
            if ln.geom_type == "LineString" and ln.length > 3:
                c = list(ln.coords)
                W.props.append(dict(kind="laundry", a=c[0], b=c[-1]))
    # lamps along main streets
    for ln, w in W.street_lines:
        L = ln.length
        for i in range(int(L / 22)):
            q = ln.interpolate(8 + i * 22)
            q2 = ln.interpolate(min(L, 8 + i * 22 + 0.5))
            ang = math.atan2(q2.y - q.y, q2.x - q.x)
            s = 1 if i % 2 else -1
            x, y = q.x - s * (w / 2 - 0.6) * math.sin(ang), q.y + s * (w / 2 - 0.6) * math.cos(ang)
            if W.water.buffer(1).contains(Point(x, y)): continue
            W.props.append(dict(kind="lamp", x=x, y=y, r=4.2, col=(1.0, 0.78, 0.42)))
    # piers and boats along the quays
    rl = W.river
    for i in range(70):
        dpos = 6 + i * 13.0
        if dpos > rl.length: break
        q = rl.interpolate(dpos); q2 = rl.interpolate(dpos + 0.5)
        ang = math.atan2(q2.y - q.y, q2.x - q.x)
        if W.district_at(q.x, q.y) != "docks" or not W.interior.contains(q): continue
        if abs(q.y - 362) < 14 or abs(q.y - 292) < 9: continue
        if i % 2: continue
        for s in (-1, 1):
            nx, ny = -math.sin(ang) * s, math.cos(ang) * s
            px, py = q.x + nx * (RIVER_HW - 3.4), q.y + ny * (RIVER_HW - 3.4)
            W.props.append(dict(kind="pier", x=px, y=py, a=ang + math.pi / 2, w=7.5, h=3.2))
            for side in (-1, 1):
                if rng.random() < 0.55:
                    off = side * rng.uniform(3.0, 3.3)
                    bx, by = q.x + nx * (RIVER_HW - 6.2) + math.cos(ang) * off, q.y + ny * (RIVER_HW - 6.2) + math.sin(ang) * off
                    W.props.append(dict(kind="boat", x=bx, y=by, a=ang + math.pi / 2 + rng.uniform(-0.05, 0.05), L=rng.uniform(6.0, 7.2)))
    for _ in range(140):
        q = random_in(W.quay, rng)
        if q:
            for j in range(rng.randint(1, 4)):
                W.props.append(dict(kind=rng.choice(("crate", "barrel", "sack")), x=q[0] + rng.uniform(-1, 1), y=q[1] + rng.uniform(-1, 1), a=rng.random() * 6.283))
    # outside the walls: scattered trees and bushes, willows on the banks
    outside = W.wall_poly.buffer(60).difference(W.wall_poly.buffer(9)).difference(W.roads_out.buffer(2)).difference(W.water.buffer(3))
    for _ in range(900):
        q = random_in(outside, rng)
        if q: W.props.append(dict(kind="tree", x=q[0], y=q[1], r=rng.uniform(1.6, 3.8)))


def random_in(g, rng, tries=30):
    if g.is_empty: return None
    x0, y0, x1, y1 = g.bounds
    for _ in range(tries):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        if g.contains(Point(x, y)): return (x, y)
    return None


# ---------------------------------------------------------------- tile
def render_tile(W, X0, Y0, w, h, focus=None):
    tl = Tile(X0 - PAD, Y0 - PAD, w + 2 * PAD, h + 2 * PAD)
    img = mat(tl, "grass").copy()
    put(img, mat(tl, "dirt"), tl.mask(W.wall_poly))
    yards = {}
    for yg, d in W.yards_idx.query_items(tl.cu):
        yards.setdefault(YARD[geo.ST[d]["yard"]], []).append(yg)
    for m, gs in yards.items():
        put(img, mat(tl, m), tl.mask(shapely.union_all(gs)))
    for d, g in W.lanes_by_d.items():
        if g.intersects(tl.cu):
            lm = tl.mask(g)
            put(img, mat(tl, {"cobble": "cobble", "cinder": "cinder", "mud": "mud"}[geo.ST[d]["lanemat"]]) * (0.86 if d == "warrens" else 0.97), lm)
    put(img, mat(tl, "dirt") * 0.95, tl.mask(W.intervallum))
    rm = cv2.GaussianBlur(tl.mask(W.roads_out.buffer(0.6)), (0, 0), 7)
    rm *= (1 + 0.35 * tl.t("fine")).clip(0.6, 1.3)
    put(img, mat(tl, "dirt") * np.array([0.98, 0.96, 0.92], np.float32), np.clip(rm, 0, 1))
    sm = tl.mask(W.main)
    gut = sm * (1 - cv2.GaussianBlur(sm, (0, 0), 10))
    put(img, mat(tl, "cobble"), sm)
    img *= (1 - 0.25 * gut)[..., None]
    put(img, mat(tl, "flag"), tl.mask(W.quay))
    for g, m in W.grounds:
        if g.intersects(tl.cu): put(img, mat(tl, m), tl.mask(g))
    paint_river(tl, img, W)
    # shadows and ambient occlusion from everything that stands up
    bl = [W.buildings[i] for i in W.bidx.query(tl.cu)]
    shadow = np.zeros((tl.h, tl.w), np.float32)
    solid = np.zeros((tl.h, tl.w), np.float32)
    for b in bl:
        hgt = b.get("h", 1.0)
        sm2 = tl.mask(shapely.affinity.translate(b["poly"], SH[0] * hgt, SH[1] * hgt), clip=False)
        np.maximum(shadow, sm2, out=shadow)
        for f in (0.33, 0.66):
            np.maximum(shadow, tl.mask(shapely.affinity.translate(b["poly"], SH[0] * hgt * f, SH[1] * hgt * f), clip=False), out=shadow)
        np.maximum(solid, tl.mask(b["poly"], clip=False), out=solid)
    wb = tl.mask(W.wall_band)
    for f in (0.5, 1.0, 1.6, 2.2):
        np.maximum(shadow, tl.mask(shapely.affinity.translate(W.wall_band, SH[0] * f, SH[1] * f)), out=shadow)
    np.maximum(solid, wb, out=solid)
    shadow = cv2.GaussianBlur(shadow, (0, 0), 3)
    ao = cv2.GaussianBlur(solid, (0, 0), 14)
    img *= (1 - 0.42 * shadow * (1 - solid))[..., None]
    img *= (1 - 0.28 * ao * (1 - solid))[..., None]
    # roofs, then the wall on top
    for b in bl:
        if not b.get("top"): paint_roof(tl, img, b)
    if wb.max() > 0:
        x0, y0, x1, y1 = tl.cu.bounds
        Xg, Yg = np.meshgrid(tl.xs, tl.ys)
        paint_flat(tl, img, (slice(0, tl.h), slice(0, tl.w)), wb, Xg, Yg, np.array([0.50, 0.48, 0.45], np.float32))
    for b in bl:
        if b.get("top"): paint_roof(tl, img, b)
    for i in W.pidx.query(tl.cu.buffer(6)):
        p = W.props[i]
        paint_prop(tl, img, p, random.Random(hash((round(p.get("x", 0), 2), round(p.get("y", 0), 2), p["kind"])) & 0xffffffff))
    if focus is not None:
        fm = cv2.GaussianBlur(tl.mask(focus), (0, 0), 40)
        grey = img.mean(-1, keepdims=True)
        dim = (1 - fm)[..., None]
        img[:] = (img * (1 - 0.3 * dim) + grey * 0.3 * dim) * (1 - 0.2 * dim)
    img = img * np.array([1.02, 1.0, 0.96], np.float32)
    img = np.clip(img, 0, 1)
    return (img[PAD:PAD + h, PAD:PAD + w] * 255 + 0.5).astype(np.uint8)


def prepare(W):
    W.yards_list = [(g, d) for g, d in W.yards if not g.is_empty]
    class YI:
        def __init__(s, items):
            s.items = items; s.tree = STRtree([g for g, _ in items])
        def query_items(s, g):
            return [s.items[i] for i in s.tree.query(g)]
    W.yards_idx = YI(W.yards_list)
    W.bidx = STRtree([b["poly"] for b in W.buildings])
    pts = []
    for p in W.props:
        if "x" in p: pts.append(Point(p["x"], p["y"]))
        elif "pts" in p: pts.append(shapely.geometry.LineString(p["pts"]).centroid)
        elif "a" in p and isinstance(p["a"], tuple): pts.append(Point(p["a"]))
        else: pts.append(Point(0, 0))
    W.pidx = STRtree(pts)
    W.lanes_by_d = {}
    for k, dp in W.dist.items():
        g = W.lanes.intersection(dp)
        if not g.is_empty: W.lanes_by_d[k] = g


def build_world():
    W = geo.build()
    scatter(W)
    prepare(W)
    return W


def render_crop(W, rect, focus=None, tile=1024):
    x0, y0, x1, y1 = rect
    X0, Y0 = int(round(x0 * PX)), int(round(y0 * PX))
    Wd, Hd = int(round((x1 - x0) * PX)), int(round((y1 - y0) * PX))
    out = np.zeros((Hd, Wd, 3), np.uint8)
    for ty in range(0, Hd, tile):
        for tx in range(0, Wd, tile):
            w = min(tile, Wd - tx); h = min(tile, Hd - ty)
            out[ty:ty + h, tx:tx + w] = render_tile(W, X0 + tx, Y0 + ty, w, h, focus)
    return out
