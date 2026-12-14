"""Line-of-sight blockers for the outdoor fights (Dec 13): tree trunks and standing stones become small closed wall shapes.
Writes ../../walls.js (window.KT_WALLS = {map: [[x1,y1,x2,y2], ...]} in squares). Run: py los_walls.py"""
import json, math, os, sys
import sewer as SW
S = SW.S
def ring(cx, cy, r, n=6, rot=0.3):
    pts = [(cx + r * math.cos(rot + 2 * math.pi * i / n), cy + r * math.sin(rot + 2 * math.pi * i / n)) for i in range(n)]
    return [[round(a[0], 2), round(a[1], 2), round(b[0], 2), round(b[1], 2)] for a, b in zip(pts, pts[1:] + pts[:1])]
def from_spec(spec, W, H):
    out = []
    for p in spec["props"]:
        x, y = p.get("x", 0) / S, p.get("y", 0) / S
        if not (0.3 < x < W - 0.3 and 0.3 < y < H - 0.3): continue
        if p["kind"] == "tree": out += ring(x, y, max(0.45, 0.55 * p["r"] / S))      # the trunk and the thick of the canopy
        elif p["kind"] == "pillar": out += ring(x, y, 0.5 * p["s"] / S * 1.1, 4, 0.785)
    return out
walls = {}
for k, fn in (("out-stones", SW.stones), ("out-hollow", SW.hollow)):
    spec, W, H = fn(); walls[k] = from_spec(spec, W, H)
# The ore road was painted by hand: trees, boulders and the overturned wagon read off the picture (squares, 26 x 16)
f = 1.06 / 100
ore = []
for (x, y, r) in ((280, 180, 90), (400, 360, 110), (560, 130, 150), (720, 200, 130), (820, 340, 80), (450, 60, 100),
                  (1590, 220, 110), (1990, 140, 110), (2245, 810, 100), (1750, 990, 100), (210, 1360, 100), (600, 1330, 80)):
    ore += ring(x * f, y * f, r * f * 0.75)
for (x, y, r) in ((1415, 440, 70), (2265, 535, 55), (730, 680, 65), (810, 615, 45), (395, 815, 45), (1915, 795, 40), (1640, 910, 45)):
    ore += ring(x * f, y * f, r * f, 5)
wag = [(1005, 730), (1310, 655), (1330, 755), (1030, 830)]
wag = [(x * f, y * f) for x, y in wag]
ore += [[round(a[0], 2), round(a[1], 2), round(b[0], 2), round(b[1], 2)] for a, b in zip(wag, wag[1:] + wag[:1])]
walls["oreroad"] = ore
# Cael's manor: the outline of its rooms and doorways is its walls (home base: Sight starts as Dim)
import manor as MN
from shapely.ops import unary_union
mspec, MW, MH = MN.manor()
floor = unary_union([g for g, _ in mspec["open"]]).simplify(0.05)
segs = []
for poly in getattr(floor, "geoms", [floor]):
    for ringc in [poly.exterior] + list(poly.interiors):
        c = list(ringc.coords)
        for a, b in zip(c, c[1:]):
            segs.append([round(a[0] / S, 2), round(a[1] / S, 2), round(b[0] / S, 2), round(b[1] / S, 2)])
walls["ll-manor"] = segs
mode = {"ll-manor": "dim"}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "walls.js")
with open(out, "w", encoding="utf8", newline="\n") as fh:
    fh.write("/* Line-of-sight blockers for the outdoor fights: tree trunks, standing stones, boulders. Made by tools/lastlight/los_walls.py (Dec 13).\n   Each entry is a wall [x1, y1, x2, y2] in squares. They join a map's walls once, the first time the DM opens the table. */\n")
    fh.write("window.KT_WALLS = " + json.dumps(walls, separators=(",", ":")) + ";\n")
    fh.write("window.KT_WALL_MODE = " + json.dumps(mode) + ";   // Sight mode a map starts in: true (dark) unless named here\n")
print({k: len(v) for k, v in walls.items()})
