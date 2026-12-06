"""Lastlight world model, in city units (cu) from the Lastlight district map.

1 cu = 2 ft, so one 5 ft square is 2.5 cu. Coordinates match the interactive
district map's SVG (viewBox 1000 x 720), so every battle map lines up with it.
"""
import math, random
import numpy as np
from shapely.geometry import Polygon, LineString, Point, MultiLineString, box, MultiPolygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union, split
from shapely.prepared import prep
from shapely import affinity

SQ = 2.5                      # cu per 5 ft square
CENTER = (480.0, 360.0)
RING = 70.0

WALL = [[500,70],[620,74],[730,105],[810,170],[850,260],[858,360],[840,460],[790,550],[710,612],[600,645],
        [480,650],[360,632],[260,585],[190,510],[150,420],[142,330],[165,240],[220,165],[300,112],[400,80]]


def bez(p0, p1, p2, p3, n):
    out = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append((u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0],
                    u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1]))
    return out


def smooth_closed(p, n=16):
    out = []; N = len(p)
    for i in range(N):
        a, b, c, e = p[(i - 1) % N], p[i], p[(i + 1) % N], p[(i + 2) % N]
        c1 = (b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6)
        c2 = (c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6)
        out.extend(bez(b, c1, c2, c, n)[:-1])
    return out


def chaikin(pts, it=2):
    pts = [tuple(p) for p in pts]
    for _ in range(it):
        if len(pts) < 3: break
        new = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]):
            new.append((0.75*a[0] + 0.25*b[0], 0.75*a[1] + 0.25*b[1]))
            new.append((0.25*a[0] + 0.75*b[0], 0.25*a[1] + 0.75*b[1]))
        new.append(pts[-1]); pts = new
    return pts


RIVER = bez([905,40],[860,120],[790,200],[760,270], 24) + bez([760,270],[735,330],[725,390],[745,450], 24)[1:] \
      + bez([745,450],[770,520],[760,600],[720,720], 24)[1:]
RIVER_HW = 12.0               # half width of open water (48 ft river)

# (points, width in cu)
STREETS = [
    ([[142,340],[260,352],[410,358]], 10),
    ([[550,360],[660,366],[735,362],[800,362],[857,365]], 10),
    ([[480,430],[476,550],[480,650]], 10),
    ([[430,310],[360,240],[300,190]], 8),
    ([[500,290],[525,230],[540,170],[560,110]], 8),
    ([[540,170],[640,172],[735,160]], 7),
    ([[530,410],[610,500],[665,570]], 7),
    ([[430,410],[340,480],[290,485]], 7),
    ([[476,540],[425,505]], 6),
    ([[476,565],[390,595]], 6),
    ([[660,366],[690,410],[680,430]], 6),
    ([[250,352],[240,400],[235,430]], 6),
]
ROADS_OUT = [
    [[142,340],[70,352],[0,350]], [[142,340],[80,296],[0,258]], [[857,365],[930,374],[1000,368]],
    [[480,650],[484,690],[486,720]], [[142,340],[112,230],[98,150]],
]
GATES = {"west": (142,340), "ford": (857,365), "steppe": (480,650)}

DIST_PTS = {
    "keep":       [[0,0],[430,0],[480,265],[400,290],[0,230]],
    "candlerows": [[430,0],[700,0],[640,200],[565,290],[480,265]],
    "lantern":    [[700,0],[1000,0],[1000,170],[640,200]],
    "market":     [[400,290],[480,265],[565,290],[590,360],[560,435],[480,455],[400,430],[375,360]],
    "gatehold":   [[0,230],[400,290],[375,360],[400,430],[0,500]],
    "guildworks": [[480,455],[520,720],[0,720],[0,500],[400,430]],
    "docks":      [[565,290],[640,200],[1000,170],[1000,540],[620,480],[560,435],[590,360]],
    "warrens":    [[560,435],[620,480],[1000,540],[1000,720],[520,720],[480,455]],
}
DIST_NAMES = {"keep": "Old Keep", "candlerows": "The Candlerows", "lantern": "The Lantern Close", "market": "Market Ring",
              "gatehold": "Gatehold", "guildworks": "The Guildworks", "docks": "Riverdocks", "warrens": "The Low Warrens"}

# Look and density of ordinary blocks, per district.
ST = {
    "keep":       dict(spoke=44, lane=4.0, lot=(9,14), depth=(11,15), roof="slate", gable=0.45, chim=0.45, gap=0.06, yard="garden", lanemat="cobble",
                       roofs=[(0.37,0.39,0.43),(0.31,0.32,0.36),(0.43,0.41,0.39),(0.46,0.31,0.26),(0.40,0.42,0.45)]),
    "candlerows": dict(spoke=28, lane=3.2, lot=(5,8), depth=(8,10), roof="tile", gable=0.75, chim=0.7, gap=0.05, yard="yard", lanemat="cobble",
                       roofs=[(0.56,0.30,0.22),(0.49,0.27,0.20),(0.37,0.39,0.43),(0.61,0.37,0.25),(0.43,0.34,0.29),(0.52,0.33,0.27)]),
    "lantern":    dict(spoke=0, lane=3.2, lot=(8,12), depth=(10,13), roof="slate", gable=0.6, chim=0.5, gap=0.12, yard="wild", lanemat="cobble",
                       roofs=[(0.27,0.27,0.34),(0.31,0.29,0.37),(0.23,0.25,0.31)]),
    "market":     dict(spoke=30, lane=3.4, lot=(6,10), depth=(9,11), roof="tile", gable=0.6, chim=0.5, gap=0.04, yard="yard", lanemat="cobble",
                       roofs=[(0.63,0.39,0.23),(0.56,0.31,0.22),(0.66,0.50,0.31),(0.46,0.31,0.26),(0.41,0.41,0.43)]),
    "gatehold":   dict(spoke=36, lane=3.6, lot=(8,13), depth=(10,13), roof="slate", gable=0.5, chim=0.4, gap=0.05, yard="dirt", lanemat="cobble",
                       roofs=[(0.39,0.40,0.43),(0.35,0.36,0.39),(0.46,0.45,0.44)]),
    "guildworks": dict(spoke=34, lane=3.6, lot=(8,14), depth=(11,14), roof="tile", gable=0.65, chim=0.85, gap=0.08, yard="work", lanemat="cinder",
                       roofs=[(0.51,0.31,0.23),(0.41,0.29,0.23),(0.34,0.31,0.30),(0.48,0.41,0.33)]),
    "docks":      dict(spoke=34, lane=3.6, lot=(10,18), depth=(12,15), roof="shingle", gable=0.8, chim=0.3, gap=0.06, yard="store", lanemat="cobble",
                       roofs=[(0.43,0.36,0.30),(0.37,0.32,0.27),(0.49,0.42,0.35),(0.40,0.41,0.43),(0.47,0.33,0.26)]),
    "warrens":    dict(spoke=22, lane=2.6, lot=(4,7), depth=(6,8), roof="thatch", gable=0.7, chim=0.3, gap=0.13, yard="mud", lanemat="mud",
                       roofs=[(0.49,0.43,0.31),(0.41,0.36,0.27),(0.37,0.33,0.29),(0.45,0.31,0.25)]),
}

RADII = [98, 128, 160, 194, 230, 268, 308, 350]


def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == "Polygon": return [g]
    if hasattr(g, "geoms"):
        out = []
        for x in g.geoms: out.extend(polys(x))
        return out
    return []


def lines(g):
    if g is None or g.is_empty: return []
    if g.geom_type == "LineString": return [g]
    if hasattr(g, "geoms"):
        out = []
        for x in g.geoms: out.extend(lines(x))
        return out
    return []


def rrect(cx, cy, w, h, ang):
    """Rectangle w x h centred on (cx, cy), long side along angle ang (radians)."""
    r = box(-w / 2, -h / 2, w / 2, h / 2)
    return affinity.translate(affinity.rotate(r, ang, use_radians=True, origin=(0, 0)), cx, cy)


def local(cx, cy, ang, pts):
    """Points given in a frame centred on (cx, cy), x along ang."""
    c, s = math.cos(ang), math.sin(ang)
    return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in pts]


def radial(x, y):
    return math.atan2(y - CENTER[1], x - CENTER[0])


class World:
    pass


def build(seed=11):
    W = World()
    W.dist = {k: Polygon(v) for k, v in DIST_PTS.items()}
    W.dist_p = {k: prep(v) for k, v in W.dist.items()}

    def district_at(x, y):
        p = Point(x, y)
        for k, pp in W.dist_p.items():
            if pp.contains(p): return k
        return None
    W.district_at = district_at

    # --- wall ---
    wp = smooth_closed(WALL, 16)
    W.wall_line = LineString(wp + [wp[0]])
    W.wall_poly = Polygon(wp)
    W.interior = W.wall_poly.buffer(-3.2)
    W.wall_band = W.wall_poly.buffer(3.2).difference(W.interior)

    # --- river ---
    W.river = LineString(RIVER)
    W.water = W.river.buffer(RIVER_HW)
    W.corridor = W.river.buffer(16)
    W.quay = W.river.buffer(20.5).intersection(W.dist["docks"]).intersection(W.interior).difference(W.water)
    wg = W.wall_line.intersection(W.river)
    W.water_gates = [(p.x, p.y) for p in (wg.geoms if hasattr(wg, "geoms") else [wg])]

    # --- main streets, market ring, plaza ---
    st_polys, W.street_lines = [], []
    for pts, w in STREETS:
        sm = chaikin(pts, 2)
        ln = LineString(sm)
        W.street_lines.append((ln, w))
        st_polys.append(ln.buffer(w / 2))
    circ = Point(CENTER).buffer(RING, quad_segs=64).exterior
    W.ring_line = circ
    st_polys.append(circ.buffer(4.6))
    W.plaza = Point(CENTER).buffer(34, quad_segs=64)
    spokes_in = []
    for pts, w in STREETS:
        for end in (pts[0], pts[-1]):
            d = math.dist(end, CENTER)
            if 66 <= d <= 76:
                a = radial(*end)
                ln = LineString([end, (CENTER[0] + 32 * math.cos(a), CENTER[1] + 32 * math.sin(a))])
                spokes_in.append(ln); st_polys.append(ln.buffer(3.4))
    W.market_spokes = spokes_in
    out_roads = [LineString(chaikin(r, 2)).buffer(4.0) for r in ROADS_OUT]
    W.roads_out = unary_union(out_roads).difference(W.wall_poly.buffer(-1))
    # small squares inside each gate
    gate_sq = [Point(g).buffer(11).intersection(W.interior) for g in GATES.values()]
    W.gate_squares = unary_union(gate_sq)
    W.main = unary_union(st_polys + gate_sq).intersection(W.wall_poly.buffer(4))

    # --- landmarks reserve ground first ---
    import landmarks
    W.buildings, W.grounds, W.props, W.special = [], [], [], []
    landmarks.place(W)
    W.reserved = unary_union([s for s in W.special])
    W.wall_band = W.wall_band.difference(unary_union(W.gate_cuts))

    # --- lanes: concentric rings and staggered spokes, like the city map ---
    rng = random.Random(seed)
    lane_lines = []
    for i, r in enumerate(RADII):
        ph1, ph2 = rng.random() * 6.283, rng.random() * 6.283
        pts = []
        for k in range(1441):
            a = k / 1440 * 2 * math.pi
            rr = r + 2.6 * math.sin(3 * a + ph1) + 1.6 * math.sin(7 * a + ph2)
            pts.append((CENTER[0] + rr * math.cos(a), CENTER[1] + rr * math.sin(a)))
        # chop into arcs and drop a few so blocks vary
        step = max(8, int(55 / (2 * math.pi * r / 1440)))
        for s in range(0, 1440, step):
            if rng.random() < 0.09: continue
            seg = pts[s:s + step + 1]
            if len(seg) > 1: lane_lines.append(LineString(seg))
    bands = [70] + RADII + [400]
    for bi in range(len(bands) - 1):
        r0, r1 = bands[bi], bands[bi + 1]
        rm = (r0 + r1) / 2
        a = rng.random() * 6.283; a_end = a + 2 * math.pi
        while a < a_end:
            x, y = CENTER[0] + rm * math.cos(a), CENTER[1] + rm * math.sin(a)
            d = district_at(x, y)
            sp = ST[d]["spoke"] if d else 32
            if sp == 0: sp = 30
            if d != "lantern" and rng.random() > 0.1:
                drift = rng.uniform(-0.05, 0.05)
                lane_lines.append(LineString([(CENTER[0] + (r0 - 1) * math.cos(a), CENTER[1] + (r0 - 1) * math.sin(a)),
                                              (CENTER[0] + (r1 + 1) * math.cos(a + drift), CENTER[1] + (r1 + 1) * math.sin(a + drift))]))
            a += sp * rng.uniform(0.75, 1.25) / rm
    lanes = unary_union(lane_lines)
    keepout = unary_union([Point(CENTER).buffer(73), W.corridor, W.reserved.buffer(0.5), W.dist["lantern"]])
    lane_area = W.interior.buffer(-3.5)
    lanes = lanes.intersection(lane_area).difference(keepout)
    W.lane_lines = lanes
    lp = []
    for k, dp in W.dist.items():
        part = lanes.intersection(dp)
        if not part.is_empty: lp.append(part.buffer(ST[k]["lane"] / 2))
    W.intervallum = W.interior.difference(W.interior.buffer(-4.0))
    W.lanes = unary_union(lp)

    # --- blocks and lots ---
    taken = unary_union([W.main, W.lanes, W.plaza, W.corridor, W.quay, W.reserved, W.intervallum])
    blocks = [b for b in polys(W.interior.difference(taken)) if b.area > 12]
    W.blocks = blocks
    W.yards = []
    rng2 = random.Random(seed + 1)
    for b in blocks:
        c = b.representative_point()
        d = district_at(c.x, c.y) or "gatehold"
        lots_for_block(W, b, d, rng2)
    return W


def lots_for_block(W, b, d, rng):
    st = ST[d]
    b = orient(b.simplify(0.15), 1.0)
    D = rng.uniform(*st["depth"])
    inner = b.buffer(-D, join_style=2)
    if inner.area < 25:
        # small block: build it all, split into a few lots across the long axis
        pieces = split_long(b, st["lot"], rng)
    else:
        strip = b.difference(inner)
        cuts = []
        ext = b.exterior
        P = ext.length
        def tang(s0):
            p0 = ext.interpolate((s0 - 0.9) % P); p1 = ext.interpolate((s0 + 0.9) % P)
            L = math.hypot(p1.x - p0.x, p1.y - p0.y) or 1.0
            return (p1.x - p0.x) / L, (p1.y - p0.y) / L
        s = rng.uniform(*st["lot"]) * 0.5
        while s < P - st["lot"][0] * 0.4:
            ua = tang(s - 1.6); ub = tang(s + 1.6)
            if ua[0] * ub[0] + ua[1] * ub[1] < 0.8:        # a corner: let the corner lot run round it
                s += 1.0; continue
            ux, uy = tang(s)
            nx, ny = -uy, ux                                # inward for a CCW ring
            q = ext.interpolate(s)
            cuts.append(LineString([(q.x - nx * 0.6, q.y - ny * 0.6), (q.x + nx * (D + 1.5), q.y + ny * (D + 1.5))]))
            s += rng.uniform(*st["lot"])
        pieces = polys(strip.difference(unary_union(cuts).buffer(0.07, cap_style=2))) if cuts else polys(strip)
        W.yards.append((inner, d))
        big = [p for p in pieces if p.area > st["lot"][1] * st["depth"][1] * 2.2 or len(p.interiors)]
        pieces = [p for p in pieces if p not in big]
        for p in big:
            for q in split_long(Polygon(p.exterior), st["lot"], rng):
                q = q.difference(inner)
                pieces.extend(polys(q))
    for p in pieces:
        if p.area < 7:
            W.yards.append((p, d)); continue
        if rng.random() < st["gap"]:
            W.yards.append((p, d)); continue
        fp = p.buffer(-0.12, join_style=2)
        if fp.is_empty: continue
        for q in polys(fp):
            if q.area > 6:
                if len(q.interiors): q = Polygon(q.exterior)
                W.buildings.append(dict(poly=q, d=d, roof=pick_roof(st, rng), col=rng.choice(st["roofs"]),
                                        gable=rng.random() < st["gable"], chim=rng.random() < st["chim"], seed=rng.randrange(1 << 30)))


def pick_roof(st, rng):
    if st["roof"] == "thatch": return "thatch" if rng.random() < 0.6 else "shingle"
    if st["roof"] == "tile": return "tile" if rng.random() < 0.8 else "slate"
    return st["roof"]


def split_long(p, lot, rng):
    """Split a polygon across its long axis into lots about lot wide."""
    out, todo = [], [p]
    while todo:
        q = todo.pop()
        mrr = q.minimum_rotated_rectangle
        cs = list(mrr.exterior.coords)[:4]
        e1 = math.dist(cs[0], cs[1]); e2 = math.dist(cs[1], cs[2])
        long_ = max(e1, e2)
        if long_ < lot[1] * 1.3 or q.area < lot[0] * lot[0] * 1.2:
            out.append(q); continue
        if e1 >= e2: a, b2, c = cs[0], cs[1], cs[2]
        else: a, b2, c = cs[1], cs[2], cs[3]
        t = rng.uniform(0.4, 0.6)
        mx, my = a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t
        vx, vy = c[0] - b2[0], c[1] - b2[1]
        cut = LineString([(mx - vx, my - vy), (mx + 2 * vx, my + 2 * vy)])
        try:
            parts = polys(split(q, cut))
        except Exception:
            parts = [q]
        if len(parts) < 2: out.append(q)
        else: todo.extend(parts)
    return out


def crops(W, pad=6.0):
    """Map rectangle per district, snapped to the global 5 ft grid."""
    out = {}
    town = W.wall_poly.buffer(26)
    for k, dp in W.dist.items():
        g = dp.intersection(town)
        x0, y0, x1, y1 = g.bounds
        x0 = math.floor((x0 - pad) / SQ) * SQ; y0 = math.floor((y0 - pad) / SQ) * SQ
        x1 = math.ceil((x1 + pad) / SQ) * SQ; y1 = math.ceil((y1 + pad) / SQ) * SQ
        out[k] = (x0, y0, x1, y1)
    return out
