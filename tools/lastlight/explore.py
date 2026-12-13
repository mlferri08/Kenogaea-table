"""Exploration maps (Dec 13): ten levels below the drains and ten stops outside Lastlight's West Gate.
Same painter and scale as sewer.py: 30 x 22 squares, 40 px a square. Every map is seeded, so a rerun gives the same map.
Run: py explore.py [ids...]   Output: ../../maps/explore/<id>.jpg   Set KT_CACHE to a writable folder for the texture cache.
Each map's way in and way out are printed as square coordinates; the portals in shops.js use them."""
import math, random, sys, os
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
import sewer as SW
from sewer import S, sq, rect, wob, jag, wax_trail, render, _wild

W, H = 30, 22
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "maps", "explore")


def lpath(a, b, horiz_first):
    c = (b[0], a[1]) if horiz_first else (a[0], b[1])
    return [a, c, b]


# ------------------------------------------------------------------ below the drains
SEWER_NAMES = ["The overflow tunnels", "The cistern gallery", "The collapsed vaults", "The rat runs", "The old aqueduct",
               "The drowned crossing", "The bone drain", "The wax-choked pipes", "The cracked dark", "The bottom of the drains"]


def sewer_level(n):
    """n = 1..10. Deeper levels: rougher rock, less brick, more water, then cracks, and more wax."""
    rng = random.Random(1000 + n)
    deep = (n - 1) / 9.0
    ey = rng.uniform(7, 15); xy = rng.uniform(6, 16)
    rooms = [(1.5, ey - 2.5, 6.5, ey + 2.5)]                        # the way in, on the left edge
    tries = 0
    while len(rooms) < 6 and tries < 400:
        tries += 1
        w, h = rng.uniform(4.5, 8.5), rng.uniform(4, 7)
        x0, y0 = rng.uniform(7.5, 22 - w), rng.uniform(1.5, H - 1.5 - h)
        r = (x0, y0, x0 + w, y0 + h)
        if all(r[2] + 2 < o[0] or o[2] + 2 < r[0] or r[3] + 2 < o[1] or o[3] + 2 < r[1] for o in rooms):
            rooms.append(r)
    rooms.append((23, xy - 3, 28.5, xy + 3))                        # the way down, on the right
    rooms.sort(key=lambda r: (r[0] + r[2]) / 2)
    cen = [((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) for r in rooms]
    links = [(cen[i], cen[i + 1]) for i in range(len(cen) - 1)]
    for _ in range(2):                                              # a couple of loops
        i, j = sorted(rng.sample(range(len(cen)), 2))
        if j - i > 1: links.append((cen[i], cen[j]))
    paths = [lpath(a, b, rng.random() < 0.5) for a, b in links]
    cw = 1.5 if n < 6 else 1.3
    corr = unary_union([LineString([sq(*p) for p in pth]).buffer(cw * S, cap_style=2, join_style=2) for pth in paths])
    entry = rect(-0.5, ey - 1.5, 2, ey + 1.5)
    if n >= 5:
        rgeoms = [wob([(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])], 0.3 + 0.5 * deep, 50 + n * 7 + k, 5) for k, r in enumerate(rooms)]
    else:
        rgeoms = [rect(*r) for r in rooms]
    roomg = unary_union(rgeoms)
    floor = unary_union([roomg, corr, entry])
    corrmat = "brickfloor" if n <= 3 else ("sewerflag" if n <= 6 else "rockfloor")
    roommat = "sewerflag" if n <= 4 else "rockfloor"
    open_ = [(unary_union([corr, entry]).difference(roomg), corrmat), (roomg, roommat)]
    # water: a channel down the corridors on the upper levels, pools and flooding lower down
    water = [LineString([sq(*p) for p in pth]).buffer(0.35 * S, cap_style=2) for pth in paths[: len(cen) - 1]] if n <= 6 else []
    for k, r in enumerate(rooms[1:-1]):
        if rng.random() < 0.25 + 0.5 * deep:
            cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
            water.append(wob([(cx - 1.8, cy - 1.2), (cx + 1.6, cy - 1.4), (cx + 2.0, cy + 1.1), (cx - 1.4, cy + 1.5)], 0.4, 200 + n * 11 + k, 5))
    if n == 6:                                                      # the drowned crossing: one room under water but for stepping stones
        r = rooms[len(rooms) // 2]
        water.append(rect(r[0] + 0.5, r[1] + 0.5, r[2] - 0.5, r[3] - 0.5))
    waterg = unary_union(water).intersection(floor) if water else None
    chasm = None
    if n >= 7:                                                      # the floor starts to crack
        cr = []
        for k in range(n - 6 + (2 if n == 10 else 0)):
            r = rooms[1 + rng.randrange(len(rooms) - 2)]
            x0, x1 = r[0] + 0.5, r[2] - 0.5
            y = rng.uniform(r[1] + 1, r[3] - 1)
            cr.append(jag([(x0, y), ((x0 + x1) / 2, y + rng.uniform(-1.5, 1.5)), (x1, y + rng.uniform(-1, 1))], 0.6, 1.4 + 0.25 * (n - 7), 300 + n * 13 + k))
        chasm = unary_union(cr).intersection(floor).difference(rect(-1, ey - 2, 7, ey + 2)).difference(rect(*rooms[-1]))
        if waterg is not None: waterg = waterg.difference(chasm)
    props = []
    wx = []                                                         # wax: along the corridors, more of it the deeper you go
    for k in range(1 + n // 3):
        for j, pth in enumerate([[(0.3, ey), cen[0]]] + paths[: len(cen) - 1]):
            jit = [(x + rng.uniform(-0.6, 0.6), y + rng.uniform(-0.6, 0.6)) for x, y in pth] if k else pth
            wx += wax_trail(jit, 400 + n * 17 + k * 31 + j, every=max(0.35, 1.1 - 0.08 * n))
    inside = floor.buffer(-0.3 * S)
    props += [w for w in wx if inside.contains(Point(w["x"], w["y"])) and (chasm is None or not chasm.contains(Point(w["x"], w["y"])))]
    fl = floor.buffer(-0.8 * S)
    def free(x, y, pad=0.0):
        p = Point(*sq(x, y))
        return fl.contains(p) and (chasm is None or not chasm.buffer(pad * S + 0.5).contains(p)) and (waterg is None or not waterg.buffer(pad * S).contains(p))
    junk = ["crate", "barrel", "sack", "rags", "bones"] if n <= 5 else ["bones", "rags", "rock", "bones", "rock"]
    for _ in range(14 + n):
        x, y = rng.uniform(1, W - 1), rng.uniform(1, H - 1)
        if not free(x, y, 0.6): continue
        k = rng.choice(junk)
        if k == "rock": props.append(dict(kind="rock", x=x * S, y=y * S, r=rng.uniform(0.5, 1.3)))
        elif k == "bones": props.append(dict(kind="bones", x=x * S, y=y * S, n=rng.randint(3, 6), skull=rng.random() < 0.3))
        elif k in ("crate", "sack"): props.append(dict(kind=k, x=x * S, y=y * S, a=rng.random() * 3))
        else: props.append(dict(kind=k, x=x * S, y=y * S))
    for r in rooms[1:-1]:                                           # pipes and grates on the walls
        if rng.random() < 0.6:
            props.append(dict(kind="pipe", x=r[0] * S, y=rng.uniform(r[1] + 1, r[3] - 1) * S, r=0.55 * S, flow=(0.8 * S, 0.0)))
        if n <= 6 and rng.random() < 0.5:
            props.append(dict(kind="grate", x=rng.uniform(r[0] + 1.5, r[2] - 1.5) * S, y=rng.uniform(r[1] + 1.5, r[3] - 1.5) * S, w=1.4 * S, h=1.4 * S))
    if n == 2:                                                      # the cistern gallery: pillars in the big rooms
        for r in rooms[1:-1]:
            for px in (r[0] + 1.6, r[2] - 1.6):
                for py in (r[1] + 1.6, r[3] - 1.6):
                    props.append(dict(kind="pillar", x=px * S, y=py * S, s=1.0 * S))
    if n == 3:                                                      # the collapsed vaults: rubble everywhere
        for _ in range(30):
            x, y = rng.uniform(1, W - 1), rng.uniform(1, H - 1)
            if free(x, y, 0.3): props.append(dict(kind="rock", x=x * S, y=y * S, r=rng.uniform(0.6, 1.8)))
    if n == 5:                                                      # the old aqueduct: arches over the corridors
        for pth in paths[:4]:
            a, b = pth[0], pth[1]
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            ang = 0.0 if abs(a[1] - b[1]) > abs(a[0] - b[0]) else math.pi / 2
            props.append(dict(kind="arch", x=mx * S, y=my * S, a=ang, w=3.2 * S))
    if n == 7:
        for r in rooms[1:-1]:
            props.append(dict(kind="bones", x=((r[0] + r[2]) / 2) * S, y=((r[1] + r[3]) / 2) * S, n=9, skull=True))
    # the way down
    dx, dy = (rooms[-1][0] + rooms[-1][2]) / 2, (rooms[-1][1] + rooms[-1][3]) / 2
    props.append(dict(kind="grate", x=dx * S, y=dy * S, w=2.2 * S, h=2.2 * S))
    lights = []
    if n >= 8:                                                      # pale crystals light the deepest levels
        for _ in range(3 + n - 8):
            r = rng.choice(rooms[1:])
            x, y = rng.uniform(r[0] + 1, r[2] - 1), rng.uniform(r[1] + 1, r[3] - 1)
            props.append(dict(kind="crystal", x=x * S, y=y * S)); lights.append((x, y, 4.5, (0.6, 0.8, 1.0), 0.8))
    else:
        for _ in range(2):
            r = rng.choice(rooms[1:-1])
            x, y = rng.uniform(r[0] + 1, r[2] - 1), rng.uniform(r[1] + 1, r[3] - 1)
            lights.append((x, y, 5, (0.75, 0.85, 1.0), 0.7))
    spec = dict(open=open_, water=waterg, chasm=chasm, props=props, dark=0.52 - 0.06 * deep, lights=lights,
                grade=(0.96 - 0.04 * deep, 0.98, 1.03 + 0.03 * deep), brickwalls=n <= 5)
    if spec["water"] is None: spec.pop("water")
    if spec["chasm"] is None: spec.pop("chasm")
    return spec, dict(back=(1.0, round(ey, 1)), down=(round(dx, 1), round(dy, 1)))


# ------------------------------------------------------------------ outside the West Gate
OUT_NAMES = ["The West Road", "The farmsteads", "The river meadow", "The forest edge", "The old watchtower",
             "The foothill pass", "The abandoned camp", "The bog", "The steppe border", "The far cairn"]


def outside(n):
    rng = random.Random(2000 + n)
    whole = rect(0, 0, W, H)
    ya, yb = rng.uniform(8, 14), rng.uniform(8, 14)
    mid = [(-0.5, ya), (8, ya + rng.uniform(-3, 3)), (16, (ya + yb) / 2 + rng.uniform(-3, 3)), (23, yb + rng.uniform(-3, 3)), (W + 0.5, yb)]
    road = LineString([sq(*p) for p in mid])
    roadw = 1.2 if n <= 3 else 0.8
    base = {1: "grass", 2: "lawn", 3: "grass", 4: "wild", 5: "rough", 6: "gravel", 7: "grass", 8: "mud", 9: "wild", 10: "rough"}[n]
    open_ = [(whole, base), (road.buffer(roadw * S), "dirt" if n not in (6, 10) else "rough")]
    keep = [(road.interpolate(d).x / S, road.interpolate(d).y / S, 2.6) for d in [i * S for i in range(int(road.length / S) + 1)]]
    props, water, lights, wall = [], None, [], None
    dark = 0.84
    if n == 1:      # the road out of the gate: fences, a cart, a milestone
        for side in (-2.2, 2.2):
            props.append(dict(kind="fence", pts=[(x * S, (y + side) * S) for x, y in mid[:3]]))
        props += [dict(kind="cart", x=12 * S, y=(mid[1][1] + 3.2) * S, a=0.2), dict(kind="stone", x=20 * S, y=(mid[3][1] - 2.5) * S, r=0.6)]
        props += _wild(2101, W, H, keep + [(12, mid[1][1] + 3, 3)])
    elif n == 2:    # farmsteads: crop beds, a trough, hay
        for k in range(5):
            bx, by = rng.uniform(3, 27), rng.choice([rng.uniform(2, 6), rng.uniform(16, 20)])
            for j in range(4):
                props.append(dict(kind="bed", x=(bx + j * 1.3) * S, y=by * S, a=1.57, w=4.0, h=0.9))
        props += [dict(kind="trough", x=9 * S, y=(ya - 3.5) * S, a=0.0), dict(kind="pile", x=22 * S, y=(yb + 3.5) * S, r=2.4, col=(0.62, 0.52, 0.26)), dict(kind="fence", pts=[(2 * S, 7 * S), (28 * S, 7 * S)])]
        props += _wild(2102, W, H, keep + [(15, 4, 6), (15, 18, 6)])[:30]
    elif n == 3:    # the river meadow: a river across the road, with a ford
        river = LineString([sq(14, -0.5), sq(16, 6), sq(14.5, 12), sq(16.5, 18), sq(15, 22.5)]).buffer(2.2 * S)
        ford = road.buffer(1.4 * S).intersection(river)
        water = river.difference(ford)
        open_.append((ford, "gravel")); open_.append((river.buffer(0.8 * S).difference(river), "mud"))
        props += _wild(2103, W, H, keep + [(15, 11, 4)])
        for _ in range(16):
            q = river.exterior.interpolate(rng.random() * river.exterior.length)
            props.append(dict(kind="hedge", pts=[(q.x, q.y), (q.x + rng.uniform(-1.5, 1.5), q.y + rng.uniform(-1.5, 1.5))], w=0.5))
    elif n == 4:    # the forest edge: thick trees north of the road
        for _ in range(140):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            if any(math.hypot(x - cx, y - cy) < r for cx, cy, r in keep): continue
            if y > (ya + yb) / 2 + 4 and rng.random() < 0.7: continue
            props.append(dict(kind="tree", x=x * S, y=y * S, r=rng.uniform(2.0, 3.8)))
        dark = 0.78
    elif n == 5:    # the old watchtower: a ruined round tower and its yard
        tw = Point(*sq(17, 7)).buffer(3.2 * S, quad_segs=24)
        open_ += [(Point(*sq(17, 7)).buffer(5 * S, quad_segs=24), "cobble"), (tw, "flag")]
        for i in range(12):
            a = 2 * math.pi * i / 12
            if i in (4, 5): continue
            props.append(dict(kind="pillar", x=(17 + 3.4 * math.cos(a)) * S, y=(7 + 3.4 * math.sin(a)) * S, s=1.0 * S, col=(0.40, 0.38, 0.35)))
        for _ in range(14):
            props.append(dict(kind="rock", x=(17 + rng.uniform(-5, 5)) * S, y=(7 + rng.uniform(-4, 5)) * S, r=rng.uniform(0.6, 1.4)))
        props += _wild(2105, W, H, keep + [(17, 7, 7)])
    elif n == 6:    # the foothill pass: the way squeezes between cliffs
        pass_ = road.buffer(3.6 * S).union(Point(*sq(12, ya + 2)).buffer(4.5 * S)).union(Point(*sq(22, yb - 2)).buffer(3.5 * S))
        open_ = [(pass_, "gravel"), (road.buffer(0.8 * S), "rough")]
        wall = "rock"
        for _ in range(26):
            x, y = rng.uniform(1, W - 1), rng.uniform(1, H - 1)
            if pass_.buffer(-1.0 * S).contains(Point(*sq(x, y))) and not road.buffer(1.2 * S).contains(Point(*sq(x, y))):
                props.append(dict(kind="rock", x=x * S, y=y * S, r=rng.uniform(0.7, 1.8)))
        dark = 0.8
    elif n == 7:    # an abandoned camp: a cold fire, bedrolls, crates, a laundry line
        cx, cy = 18, (yb + 4 if yb < 11 else yb - 5)
        open_.append((Point(*sq(cx, cy)).buffer(4.5 * S), "trampled"))
        props += [dict(kind="campfire", x=cx * S, y=cy * S), dict(kind="crate", x=(cx + 2.5) * S, y=(cy - 1.5) * S, a=0.4), dict(kind="sack", x=(cx + 2.8) * S, y=(cy - 0.4) * S, a=1.0),
                  dict(kind="barrel", x=(cx - 2.6) * S, y=(cy - 1.8) * S), dict(kind="rug", x=(cx - 2) * S, y=(cy + 2) * S, a=0.3, w=5.0, h=2.6, col=(0.42, 0.30, 0.20)),
                  dict(kind="rug", x=(cx + 1.5) * S, y=(cy + 2.4) * S, a=-0.4, w=5.0, h=2.6, col=(0.30, 0.32, 0.26)), dict(kind="rags", x=(cx - 3.2) * S, y=(cy + 0.4) * S)]
        props += _wild(2107, W, H, keep + [(cx, cy, 6)])
    elif n == 8:    # the bog: pools everywhere, reeds, a narrow way through
        pools = []
        for k in range(9):
            x, y = rng.uniform(2, 28), rng.uniform(2, 20)
            pools.append(wob([(x - 2, y - 1.2), (x + 1.6, y - 1.6), (x + 2.2, y + 1), (x - 1.2, y + 1.8)], 0.5, 2800 + k, 5))
        water = unary_union(pools).difference(road.buffer(1.0 * S))
        for _ in range(40):
            q = water.boundary.interpolate(rng.random() * water.boundary.length)
            props.append(dict(kind="hedge", pts=[(q.x, q.y), (q.x + rng.uniform(-1.2, 1.2), q.y + rng.uniform(-1.2, 1.2))], w=0.45))
        for _ in range(8):
            x, y = rng.uniform(1, W - 1), rng.uniform(1, H - 1)
            if not water.buffer(1).contains(Point(*sq(x, y))): props.append(dict(kind="tree", x=x * S, y=y * S, r=rng.uniform(1.8, 2.6)))
        dark = 0.76
    elif n == 9:    # the steppe border: open, dry, a lone tree and a boundary cairn
        props += [dict(kind="tree", x=8 * S, y=(ya - 5) * S, r=3.2), dict(kind="stone", x=19 * S, y=(yb + 3) * S, r=1.2), dict(kind="stone", x=19.8 * S, y=(yb + 3.6) * S, r=0.8)]
        for _ in range(12):
            props.append(dict(kind="rock", x=rng.uniform(1, 29) * S, y=rng.choice([rng.uniform(1, 6), rng.uniform(16, 21)]) * S, r=rng.uniform(0.5, 1.2)))
        for _ in range(30):                                         # dry scrub
            x, y = rng.uniform(1, 29), rng.choice([rng.uniform(1, 7), rng.uniform(15, 21)])
            props.append(dict(kind="hedge", pts=[(x * S, y * S), ((x + rng.uniform(-1, 1)) * S, (y + rng.uniform(-0.6, 0.6)) * S)], w=0.7))
        dark = 0.88
    elif n == 10:   # the far cairn: a hilltop ring of stones, the end of the road
        hill = Point(*sq(22, 11)).buffer(6 * S, quad_segs=32)
        open_.append((hill, "gravel")); open_.append((Point(*sq(22, 11)).buffer(2 * S), "flag"))
        for i in range(9):
            a = 2 * math.pi * i / 9 + 0.2
            props.append(dict(kind="stone", x=(22 + 4.2 * math.cos(a)) * S, y=(11 + 4.2 * math.sin(a)) * S, r=0.9))
        props.append(dict(kind="pillar", x=22 * S, y=11 * S, s=1.3 * S, col=(0.42, 0.41, 0.40)))
        props += [p for p in _wild(2110, W, H, keep + [(22, 11, 8)]) if p["kind"] == "rock"]
        dark = 0.82
    spec = dict(open=open_, props=props, dark=dark, lights=lights, grade=(0.98, 1.0, 0.98))
    if water is not None: spec["water"] = water; spec["watermat"] = "pond"
    if wall: spec["wall"] = wall; spec["brickwalls"] = False
    end = mid[-1] if n < 10 else (22, 11)
    return spec, dict(back=(1.0, round(ya, 1)), on=(round(min(end[0], W - 1.0), 1), round(end[1], 1)))


MAPS = {**{f"xs-{n:02d}": (f"Below the drains {n}: {SEWER_NAMES[n - 1]}", (lambda n=n: sewer_level(n))) for n in range(1, 11)},
        **{f"xo-{n:02d}": (f"Outside {n}: {OUT_NAMES[n - 1]}", (lambda n=n: outside(n))) for n in range(1, 11)}}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:] or list(MAPS)
    for k in only:
        name, fn = MAPS[k]
        spec, ways = fn()
        im = render(spec, W, H, os.path.join(OUT, k + ".jpg"))
        print(k, "|", name, "|", ways, "|", im.size, flush=True)
