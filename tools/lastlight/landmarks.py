"""Hand-placed places from the Lastlight map: each one reserves its ground and adds
buildings, ground patches and props. Positions are the map's numbered places."""
import math, random
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union
from shapely import affinity
from geo import rrect, local, radial, CENTER, GATES, RIVER, WALL, polys, ST

TAU = 2 * math.pi


def place(W):
    rng = random.Random(404)
    B = lambda poly, roof, col, **k: W.buildings.append(dict(poly=poly, roof=roof, col=col, gable=k.get("gable", True),
                                                              chim=k.get("chim", False), seed=rng.randrange(1 << 30), h=k.get("h", 1.0), d=k.get("d"), top=k.get("top", False)))
    G = lambda geom, mat: W.grounds.append((geom, mat))
    P = lambda kind, **k: W.props.append(dict(kind=kind, **k))
    R = lambda geom: W.special.append(geom)

    def lamp(x, y, col=(1.0, 0.78, 0.42), r=5.0):
        P("lamp", x=x, y=y, col=col, r=r)

    # ---------------- Old Keep: the keep on the hill ----------------
    ag = math.atan2(50, 60)                       # gate faces down the keep road
    kx, ky = 300 - 31 * math.cos(ag), 190 - 31 * math.sin(ag)
    L = lambda pts: local(kx, ky, ag, pts)
    outer = Polygon(L([(-29, -26), (29, -26), (29, 26), (-29, 26)]))
    inner = Polygon(L([(-26.5, -23.5), (26.5, -23.5), (26.5, 23.5), (-26.5, 23.5)]))
    gap = Polygon(L([(24, -3.2), (32, -3.2), (32, 3.2), (24, 3.2)]))
    hill = outer.buffer(9, join_style=1)
    R(hill)
    G(hill.difference(outer), "rough")
    G(inner, "flag")
    G(Polygon(L([(26, -3.2), (40, -3.2), (40, 3.2), (26, 3.2)])), "flag")
    B(outer.difference(inner).difference(gap), "flat", (0.47, 0.45, 0.42), h=1.6)
    for cx, cy in [(-29, -26), (29, -26), (29, 26), (-29, 26)]:
        x, y = L([(cx, cy)])[0]
        B(Point(x, y).buffer(4.2, quad_segs=10), "slate", (0.33, 0.34, 0.39), h=2.4)
    for s in (-1, 1):
        x, y = L([(29.5, s * 6.8)])[0]
        B(rrect(x, y, 7.2, 6.4, ag), "flat", (0.46, 0.44, 0.41), h=2.0)
    B(Polygon(L([(-24, -21), (-4, -21), (-4, -1), (-24, -1)])), "flat", (0.44, 0.42, 0.40), h=3.2)     # donjon
    for cx, cy in [(-24, -21), (-4, -21), (-24, -1), (-4, -1)]:
        x, y = L([(cx, cy)])[0]
        B(Point(x, y).buffer(2.4, quad_segs=8), "slate", (0.30, 0.31, 0.36), h=3.6)
    B(Polygon(L([(-22, 6), (14, 6), (14, 19), (-22, 19)])), "slate", (0.34, 0.36, 0.41), chim=True, h=1.6)   # council hall
    B(Polygon(L([(2, -21), (20, -21), (20, -13), (2, -13)])), "slate", (0.38, 0.38, 0.40), chim=True)      # offices
    P("well", **dict(zip(("x", "y"), L([(10, 0)])[0])), r=1.8)
    for cx, cy in [(23, -9), (23, 9), (36, -6), (36, 6)]:
        x, y = L([(cx, cy)])[0]; lamp(x, y)
    for i in range(26):
        a = rng.random() * TAU; rr = rng.uniform(31, 37)
        x, y = L([(math.cos(a) * rr * 1.0, math.sin(a) * rr * 0.92)])[0]
        if Point(x, y).distance(Polygon(L([(26, -5), (60, -5), (60, 5), (26, 5)]))) > 2:
            P("rock", x=x, y=y, r=rng.uniform(0.8, 2.0))
    for i in range(9):
        a = rng.random() * TAU; rr = rng.uniform(32, 36)
        x, y = L([(math.cos(a) * rr, math.sin(a) * rr * 0.95)])[0]
        if abs(math.sin(a)) > 0.25 or math.cos(a) < 0: P("tree", x=x, y=y, r=rng.uniform(2.6, 3.6))

    # Aldmere envoy's house: walled garden and a blue-slate manor
    ea = -3 * math.pi / 4
    ex, ey = 378, 222
    E = lambda pts: local(ex, ey, ea, pts)
    yard = Polygon(E([(-16, -13), (16, -13), (16, 13), (-16, 13)]))
    R(yard.buffer(1))
    G(yard, "lawn")
    wall = yard.difference(yard.buffer(-0.9, join_style=2)).difference(Polygon(E([(13, -2), (17, -2), (17, 2), (13, 2)])))
    B(wall, "flat", (0.55, 0.52, 0.47), h=0.6)
    B(Polygon(E([(-13, -10), (4, -10), (4, 2), (-13, 2)])), "slate", (0.33, 0.36, 0.42), chim=True)
    G(Polygon(E([(4, -1.4), (16, -1.4), (16, 1.4), (4, 1.4)])), "gravel")
    for t in range(4):
        x, y = E([(-12 + t * 8, 8)])[0]; P("tree", x=x, y=y, r=2.4)
    P("hedge", pts=E([(5, 4), (13, 4)]), w=1.2); P("hedge", pts=E([(5, -4), (13, -4)]), w=1.2)
    P("fountain", **dict(zip(("x", "y"), E([(9, 7.5)])[0])), r=1.6)
    for s in (-1, 1):
        x, y = E([(17.5, s * 2.8)])[0]; lamp(x, y)

    # Temple of Mixed Faiths: octagon, a candle ring round the forecourt
    tx, ty = 235, 226
    fore = Point(tx, ty).buffer(19, quad_segs=24)
    R(fore.buffer(1))
    G(fore, "flag")
    oct_ = Polygon([(tx + 11.5 * math.cos(TAU * i / 8 + TAU / 16), ty + 11.5 * math.sin(TAU * i / 8 + TAU / 16)) for i in range(8)])
    for i in range(4):
        a = TAU * i / 4
        B(rrect(tx + 13 * math.cos(a), ty + 13 * math.sin(a), 7, 7.5, a), "slate", (0.36, 0.33, 0.30), h=1.4)
    B(oct_, "slate", (0.34, 0.31, 0.29), h=2.2, gable=False)
    cup = Polygon([(tx + 3.4 * math.cos(TAU * i / 8 + TAU / 16), ty + 3.4 * math.sin(TAU * i / 8 + TAU / 16)) for i in range(8)])
    B(cup, "copper", (0.36, 0.55, 0.47), h=3.0, gable=False)
    for i in range(12):
        a = TAU * i / 12 + 0.13
        lamp(tx + 17.5 * math.cos(a), ty + 17.5 * math.sin(a), r=3.2)

    # ---------------- The Candlerows: the Crossed Antlers ----------------
    ia = math.atan2(-60, 15)                      # street heading north
    ix, iy = 528 + 17.5 * math.cos(ia + math.pi / 2), 225 + 17.5 * math.sin(ia + math.pi / 2)
    I = lambda pts: local(ix, iy, ia, pts)
    comp = Polygon(I([(-14, -13), (14, -13), (14, 13), (-14, 13)]))
    R(comp.buffer(0.8))
    G(comp, "dirt")
    B(Polygon(I([(-13, -12.5), (13, -12.5), (13, -2.5), (-13, -2.5)])), "tile", (0.55, 0.27, 0.19), chim=True, h=1.5)   # front range on the street
    B(Polygon(I([(4, -2.5), (13, -2.5), (13, 9), (4, 9)])), "tile", (0.50, 0.25, 0.18), chim=True, h=1.3)             # kitchen wing
    B(Polygon(I([(-13, 6), (2, 6), (2, 12.5), (-13, 12.5)])), "shingle", (0.40, 0.33, 0.26), h=0.9)                  # stable
    B(Polygon(I([(-13, -2.5), (-12.2, -2.5), (-12.2, 6), (-13, 6)])), "flat", (0.50, 0.46, 0.40), h=0.5)
    P("cart", **dict(zip(("x", "y"), I([(-6, 2)])[0])), a=ia + 0.3)
    P("trough", **dict(zip(("x", "y"), I([(-4, 4.6)])[0])), a=ia + math.pi / 2)
    P("pile", **dict(zip(("x", "y"), I([(0, 3.5)])[0])), r=1.4, col=(0.72, 0.62, 0.34))
    for k in range(5):
        x, y = I([(1.2 + k * 0.9, -1.6)])[0]; P("barrel", x=x, y=y)
    for s in (-1, 1):
        x, y = I([(s * 6, -14)])[0]; lamp(x, y)
    x, y = I([(0, -14.2)])[0]; P("sign", x=x, y=y, a=ia)

    # ---------------- The Lantern Close ----------------
    la = math.atan2(-12, 95)
    wx, wy = 750, 158.5
    Wm = lambda pts: local(wx, wy, la, pts)
    plot = Polygon(Wm([(-7, -11), (17, -11), (17, 11), (-7, 11)]))
    R(plot.buffer(0.5))
    G(plot, "wild")
    B(Polygon(Wm([(-6, -5.5), (6, -5.5), (6, 5.5), (-6, 5.5)])), "slate", (0.25, 0.22, 0.30), chim=True, h=1.9, gable=False)
    for s in (-1, 1):
        x, y = Wm([(-7.5, s * 3.4)])[0]; lamp(x, y, col=(0.78, 0.88, 1.0), r=4.5)
    for k in range(5):
        x, y = Wm([(9 + (k % 3) * 3, -6 + (k // 3) * 9)])[0]; P("tree", x=x, y=y, r=2.3, dead=True)
    tx2, ty2 = 690, 180.5
    T = lambda pts: local(tx2, ty2, la, pts)
    tp = Polygon(T([(-9, -7), (9, -7), (9, 9), (-9, 9)]))
    R(tp.buffer(0.5))
    G(tp, "wild")
    B(Polygon(T([(-6, -6), (6, -6), (6, 2), (-6, 2)])), "slate", (0.30, 0.26, 0.37), chim=True, h=1.6)
    for k in range(6):
        x, y = T([(-6 + k * 2.4, 5.5 + (k % 2) * 1.6)])[0]; P("crystal", x=x, y=y)
    # lanterns down the whole street
    for t in range(6):
        x = 646 + t * 18; y = 172 - (x - 640) * 12 / 95
        lamp(x, y - 4.2 if t % 2 else y + 4.2, col=(0.82, 0.9, 1.0), r=4.0)

    # ---------------- Market Ring ----------------
    cx, cy = CENTER
    G(W.plaza, "plaza")
    P("well", x=cx, y=cy, r=2.6)
    palette = [((0.62, 0.22, 0.18), (0.86, 0.80, 0.66)), ((0.20, 0.36, 0.50), (0.86, 0.80, 0.66)), ((0.75, 0.55, 0.20), (0.40, 0.25, 0.16)),
               ((0.30, 0.45, 0.28), (0.82, 0.76, 0.60)), ((0.52, 0.30, 0.48), (0.88, 0.82, 0.68)), ((0.70, 0.40, 0.18), (0.30, 0.22, 0.16))]
    for ringr, n, off in ((12.5, 10, 0.1), (24, 17, 0.0)):
        for i in range(n):
            a = TAU * i / n + off
            if any(abs(((a - sa + math.pi) % TAU) - math.pi) < 0.12 for sa in [radial(*s.coords[0]) for s in W.market_spokes]):
                continue
            x, y = cx + ringr * math.cos(a), cy + ringr * math.sin(a)
            c1, c2 = rng.choice(palette)
            B(rrect(x, y, 3.6, 2.6, a + math.pi / 2), "canvas", c1, col2=c2, h=0.55) if False else \
                W.buildings.append(dict(poly=rrect(x, y, 3.8, 2.7, a + math.pi / 2), roof="canvas", col=c1, col2=c2, gable=True, chim=False,
                                        seed=rng.randrange(1 << 30), h=0.5, d="market"))
            for k in range(rng.randint(0, 3)):
                r2 = ringr + rng.choice((-2.6, 2.6)); a2 = a + rng.uniform(-0.08, 0.08)
                P(rng.choice(("crate", "barrel", "sack")), x=cx + r2 * math.cos(a2), y=cy + r2 * math.sin(a2), a=rng.random() * TAU)
    for i in range(12):
        a = TAU * i / 12 + 0.26
        lamp(cx + 32 * math.cos(a), cy + 32 * math.sin(a))
    for i in range(5):
        a = rng.random() * TAU; r2 = rng.uniform(17, 20)
        P("cart", x=cx + r2 * math.cos(a), y=cy + r2 * math.sin(a), a=a + math.pi / 2)
    # Provisioner and the Brasswick Exchange face the plaza
    for (px, py, w, h, roof, col) in ((425, 345, 14, 9.5, "tile", (0.60, 0.42, 0.24)), (540, 345, 15, 11, "copper", (0.27, 0.44, 0.39))):
        a = radial(px, py); r0 = 49
        bx, by = cx + r0 * math.cos(a), cy + r0 * math.sin(a)
        fp = rrect(bx, by, w, h, a + math.pi / 2)
        R(fp.buffer(1.0))
        B(fp, roof, col, chim=True, h=1.4)
        for k in range(4):
            r2 = r0 - h / 2 - 1.2; a2 = a + (k - 1.5) * 0.06
            P("crate" if k % 2 else "sack", x=cx + r2 * math.cos(a2), y=cy + r2 * math.sin(a2), a=a)
    a = radial(492, 418); ex2, ey2 = cx + 52 * math.cos(a), cy + 52 * math.sin(a)
    yard2 = Point(ex2, ey2).buffer(8.5, quad_segs=16)
    R(yard2.buffer(0.5)); G(yard2, "dirt")
    for k in range(5):
        aa = TAU * k / 5 + 0.4
        c1, c2 = rng.choice(palette)
        W.buildings.append(dict(poly=Point(ex2 + 4.6 * math.cos(aa), ey2 + 4.6 * math.sin(aa)).buffer(2.4, quad_segs=6),
                                roof="canvas", col=c1, col2=c2, gable=False, chim=False, seed=rng.randrange(1 << 30), h=0.6, d="market"))
    P("rug", x=ex2, y=ey2, a=a, w=3.2, h=2.2, col=(0.55, 0.20, 0.18))

    # ---------------- Gatehold ----------------
    sa = math.atan2(12, 118)
    G(rrect(205, 336.5, 24, 9, sa), "cobble")
    R(rrect(205, 332, 26, 20, sa))
    B(rrect(205, 327.5, 15, 9.5, sa), "slate", (0.38, 0.39, 0.42), chim=True, h=1.4)          # Warden's Post
    P("board", x=205 - 0.0, y=333.6, a=sa, w=10)                                              # the Contract Wall
    for s in (-1, 1): lamp(205 + s * 7.5, 334.4)
    # Watch barracks: U around a drill yard
    bx, by, ba = 322, 397, 0.1
    Bk = lambda pts: local(bx, by, ba, pts)
    comp = Polygon(Bk([(-21, -16), (21, -16), (21, 16), (-21, 16)]))
    R(comp.buffer(1)); G(comp, "dirt")
    B(Polygon(Bk([(-21, -16), (21, -16), (21, -7), (-21, -7)])), "slate", (0.36, 0.37, 0.40), chim=True, h=1.5)
    B(Polygon(Bk([(-21, -7), (-12, -7), (-12, 16), (-21, 16)])), "slate", (0.35, 0.36, 0.39), chim=True, h=1.4)
    B(Polygon(Bk([(12, -7), (21, -7), (21, 16), (12, 16)])), "slate", (0.37, 0.38, 0.41), chim=True, h=1.4)
    wall = Polygon(Bk([(-12, 15), (-3, 15), (-3, 16), (-12, 16)])).union(Polygon(Bk([(3, 15), (12, 15), (12, 16), (3, 16)])))
    B(wall, "flat", (0.50, 0.48, 0.45), h=0.7)
    for k in range(4):
        x, y = Bk([(-7 + k * 4.5, -2)])[0]; P("dummy", x=x, y=y)
    for k in range(2):
        x, y = Bk([(-6 + k * 12, 9)])[0]; P("rack", x=x, y=y, a=ba, w=4)
    x, y = Bk([(8.5, 5)])[0]; P("trough", x=x, y=y, a=ba + math.pi / 2)
    # The Snuffhouse
    sx, sy = 236, 443
    S = lambda pts: local(sx, sy, 0.05, pts)
    comp = Polygon(S([(-12, -9), (12, -9), (12, 10), (-12, 10)]))
    R(comp.buffer(1)); G(comp, "dirt")
    B(Polygon(S([(-12, -9), (12, -9), (12, 1), (-12, 1)])), "flat", (0.40, 0.39, 0.37), h=2.2)
    ywall = comp.difference(comp.buffer(-1.0, join_style=2)).difference(Polygon(S([(-12.5, -9.5), (12.5, -9.5), (12.5, 1), (-12.5, 1)])))
    B(ywall, "flat", (0.45, 0.43, 0.40), h=1.5)
    for s in (-1, 1):
        x, y = S([(s * 3, -10)])[0]; lamp(x, y)

    # ---------------- The Guildworks ----------------
    ga = math.atan2(5, -50)
    gx, gy = 290 + 18 * math.cos(ga), 485 + 18 * math.sin(ga)
    Gk = lambda pts: local(gx, gy, ga, pts)
    comp = Polygon(Gk([(-17, -13), (17, -13), (17, 13), (-17, 13)]))
    R(comp.buffer(1)); G(comp, "cinder")
    B(Polygon(Gk([(-2, -13), (17, -13), (17, -3), (-2, -3)])), "tile", (0.30, 0.26, 0.25), chim=True, h=1.5)    # forge hall
    B(Polygon(Gk([(5, 4), (17, 4), (17, 13), (5, 13)])), "slate", (0.38, 0.38, 0.41), chim=True)               # Mining Guild office
    B(Polygon(Gk([(-17, -13), (-8, -13), (-8, -4), (-17, -4)])), "shingle", (0.33, 0.29, 0.25))              # ore shed
    for (px, py) in ((-3, 3), (2, 6)):
        x, y = Gk([(px, py)])[0]; P("anvil", x=x, y=y, a=ga)
    x, y = Gk([(-6, 1)])[0]; P("forge", x=x, y=y, r=1.8)
    for (px, py, r, col) in ((-13, 3, 2.2, (0.16, 0.15, 0.15)), (-13, 8.5, 2.0, (0.42, 0.33, 0.27)), (-7, 10, 1.7, (0.40, 0.34, 0.30))):
        x, y = Gk([(px, py)])[0]; P("pile", x=x, y=y, r=r, col=col)
    x, y = Gk([(0, 10)])[0]; P("trough", x=x, y=y, a=ga)
    # Greenreach: beds, a glasshouse and the apothecary
    ra = math.atan2(-35, -51)
    rx, ry = 425 + 16 * math.cos(ra), 505 + 16 * math.sin(ra)
    Rk = lambda pts: local(rx, ry, ra, pts)
    comp = Polygon(Rk([(-15, -12), (15, -12), (15, 12), (-15, 12)]))
    R(comp.buffer(1)); G(comp, "grass")
    B(Polygon(Rk([(4, -12), (15, -12), (15, -2), (4, -2)])), "tile", (0.45, 0.40, 0.28), chim=True)          # apothecary
    B(Polygon(Rk([(-14, -11), (1, -11), (1, -4), (-14, -4)])), "glass", (0.66, 0.78, 0.74), h=0.9)
    for k in range(5):
        x, y = Rk([(-7, -0.5 + k * 2.6)])[0]
        P("bed", x=x, y=y, a=ra, w=13, h=1.5)
    for k in range(3):
        x, y = Rk([(9.5, 1 + k * 3.6)])[0]
        P("bed", x=x, y=y, a=ra, w=9, h=1.6)
    G(Polygon(Rk([(-15, -3.6), (15, -3.6), (15, -2.2), (-15, -2.2)])), "gravel")
    # Tannery Row: pits, racks, and the stable against the wall
    ta = math.atan2(18, 120)
    tx3, ty3 = 383, 613
    Tk = lambda pts: local(tx3, ty3, ta, pts)
    comp = Polygon(Tk([(-19, -12), (19, -12), (19, 12), (-19, 12)]))
    R(comp.buffer(1)); G(comp, "mud")
    B(Polygon(Tk([(-19, -12), (-3, -12), (-3, -4), (-19, -4)])), "shingle", (0.36, 0.30, 0.24), chim=True)
    B(Polygon(Tk([(8, 5), (19, 5), (19, 12), (8, 12)])), "thatch", (0.47, 0.41, 0.29))
    vats = [(0.45, 0.32, 0.18), (0.55, 0.45, 0.22), (0.38, 0.22, 0.16), (0.24, 0.27, 0.40), (0.50, 0.38, 0.26)]
    for i in range(3):
        for j in range(5):
            x, y = Tk([(-16 + j * 3.4, 0 + i * 3.4)])[0]
            P("vat", x=x, y=y, r=1.35, col=vats[(i * 5 + j) % 5])
    for k in range(3):
        x, y = Tk([(3 + k * 0, -8 + k * 4.5)])[0]
        P("rack", x=x, y=y, a=ta, w=6, hides=True)
    P("fence", pts=Tk([(8, 4), (8, -4), (19, -4), (19, 4)]))
    x, y = Tk([(13, 0)])[0]; P("trough", x=x, y=y, a=ta)

    # ---------------- Riverdocks ----------------
    # ferry landing on the west bank
    P("pier", x=733, y=292, a=0.0, w=14, h=5)
    P("boat", x=751, y=297.5, a=0.0, L=11, style="ferry")
    P("rope", pts=[(740, 293), (768, 290)])
    B(rrect(717, 299, 7, 6, 0.0), "shingle", (0.37, 0.30, 0.25))
    R(rrect(717, 299, 9, 8, 0.0))
    # traders' camp on the east bank
    blob = Polygon([(806 + (31 + 3.5 * math.sin(3 * a + 1) + 2.5 * math.sin(7 * a)) * math.cos(a),
                     318 + (31 + 3.5 * math.sin(3 * a + 1) + 2.5 * math.sin(7 * a)) * math.sin(a)) for a in [TAU * i / 90 for i in range(90)]])
    camp = blob.intersection(W.interior).difference(W.river.buffer(17))
    R(camp); G(camp, "trampled")
    felt = [(0.62, 0.55, 0.42), (0.52, 0.40, 0.30), (0.70, 0.62, 0.48), (0.45, 0.30, 0.24), (0.58, 0.50, 0.40)]
    placed = []
    for _ in range(400):
        x, y = rng.uniform(770, 840), rng.uniform(285, 350); r = rng.uniform(2.8, 4.4)
        if not camp.buffer(-1.5).contains(Point(x, y).buffer(r)): continue
        if any(math.dist((x, y), q) < r + qr + 2.6 for q, qr in placed): continue
        if math.dist((x, y), (806, 309)) < r + 3 or math.dist((x, y), (823, 330)) < r + 3: continue
        placed.append(((x, y), r))
        W.buildings.append(dict(poly=Point(x, y).buffer(r, quad_segs=8), roof="felt", col=rng.choice(felt), gable=False, chim=False,
                                seed=rng.randrange(1 << 30), h=0.8, d="docks"))
        if len(placed) >= 14: break
    for (x, y) in ((806, 309), (823, 330)):
        P("campfire", x=x, y=y)
    for (x, y, a) in ((790, 344, 1.2), (835, 333, 2.0), (816, 285, 0.4)):
        if camp.contains(Point(x, y)): P("cart", x=x, y=y, a=a)
    P("fence", pts=[(838, 300), (846, 302), (845, 314), (837, 312), (838, 300)])

    # ford: posts down each side of the crossing, stepping stones beside it
    for t in range(11):
        x = 714 + t * 4.4
        for yy in (356.4, 368.4):
            if W.water.buffer(0.6).contains(Point(x, yy)): P("post", x=x, y=yy)
    for t in range(16):
        x, yy = 712 + t * 3.3 + rng.uniform(-0.4, 0.4), 353.4 + rng.uniform(-0.5, 0.5)
        if W.water.buffer(-0.6).contains(Point(x, yy)): P("stone", x=x, y=yy, r=rng.uniform(0.8, 1.05))

    # gates: twin towers and an open passage
    W.gate_cuts = []
    for name, (gx2, gy2) in GATES.items():
        d = W.wall_line.project(Point(gx2, gy2))
        p0 = W.wall_line.interpolate(d - 1); p1 = W.wall_line.interpolate(d + 1)
        ang = math.atan2(p1.y - p0.y, p1.x - p0.x)
        gp = W.wall_line.interpolate(d)
        cut = rrect(gp.x, gp.y, 9.5, 12, ang)
        W.gate_cuts.append(cut)
        for s in (-1, 1):
            x, y = gp.x + s * 9.0 * math.cos(ang), gp.y + s * 9.0 * math.sin(ang)
            B(rrect(x, y, 8.6, 10.5, ang), "flat", (0.46, 0.44, 0.41), h=2.6, top=True)
        P("portcullis", x=gp.x, y=gp.y, a=ang, w=9.5)
        for s in (-1, 1):
            x, y = gp.x + s * 5.6 * math.cos(ang) - 6.8 * math.sin(ang) * (1 if name != "ford" else -1), \
                   gp.y + s * 5.6 * math.sin(ang) + 6.8 * math.cos(ang) * (1 if name != "ford" else -1)
            lamp(x, y)

    # wall towers at the wall's corners, except at gates and water gates
    W.towers = []
    avoid = list(GATES.values()) + list(getattr(W, "water_gates", []))
    for (x, y) in WALL:
        if min(math.dist((x, y), a) for a in avoid) > 18:
            W.towers.append((x, y))
            B(Point(x, y).buffer(5.4, quad_segs=12), "slate", (0.34, 0.35, 0.39), h=2.8, top=True)
