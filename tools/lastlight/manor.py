"""Cael's manor in Old Keep: one floor, five bedrooms each with its own bath, on the sewer-map painter.
1 square = 5 ft. Entered from the bottom."""
import math, sys, os
sys.path.insert(0, "/home/claude/citymaps")
import sewer as SW
from sewer import S, sq, rect, render, R, paint_poly, affinity, circ
from shapely.ops import unary_union
import numpy as np

_old = SW.paint_sprop
def paint_sprop(tl, img, p, rng):
    k = p["kind"]; x, y = p.get("x", 0), p.get("y", 0)
    if k == "bed":            # a: direction the head points
        a = p["a"]; L = 3.0 * S / 2.5 * 1.7; W = p.get("w", 3.4)
        fr = R.geo.rrect(x, y, L, W, a)
        paint_poly(tl, img, affinity.translate(fr, 0.5, 0.6), (0, 0, 0), 0.45, blur=4)
        paint_poly(tl, img, fr, (0.24, 0.13, 0.08))
        paint_poly(tl, img, R.geo.rrect(x, y, L - 0.5, W - 0.5, a), p.get("col", (0.36, 0.10, 0.14)))
        hx, hy = x + (L / 2 - 0.9) * math.cos(a), y + (L / 2 - 0.9) * math.sin(a)
        for s in (-0.25, 0.25):
            paint_poly(tl, img, R.geo.rrect(hx - s * W * math.sin(a), hy + s * W * math.cos(a), 1.0, W * 0.38, a).buffer(0.08), (0.86, 0.82, 0.74))
        fx, fy = x - (L / 2 - 0.9) * math.cos(a), y - (L / 2 - 0.9) * math.sin(a)
        paint_poly(tl, img, R.geo.rrect(fx, fy, 1.0, W - 0.5, a), tuple(c * 0.7 for c in p.get("col", (0.36, 0.10, 0.14))))
    elif k == "tub":
        a = p["a"]; pg = R.geo.rrect(x, y, 4.2, 2.0, a).buffer(0.35)
        paint_poly(tl, img, affinity.translate(pg, 0.4, 0.5), (0, 0, 0), 0.4, blur=3)
        paint_poly(tl, img, pg, (0.62, 0.48, 0.24)); paint_poly(tl, img, pg.buffer(-0.28), (0.80, 0.80, 0.78)); paint_poly(tl, img, pg.buffer(-0.6), (0.40, 0.55, 0.60))
    elif k == "basin":
        paint_poly(tl, img, circ(x, y, 0.75, 16), (0.78, 0.76, 0.72)); paint_poly(tl, img, circ(x, y, 0.5, 16), (0.38, 0.52, 0.58))
    elif k == "stove":
        a = p["a"]; pg = R.geo.rrect(x, y, 5.0, 2.2, a)
        paint_poly(tl, img, pg.buffer(0.15), (0.08, 0.08, 0.08)); paint_poly(tl, img, pg, (0.20, 0.20, 0.21))
        for s in (-1.3, 1.3):
            cx, cy = x + s * math.cos(a), y + s * math.sin(a)
            paint_poly(tl, img, circ(cx, cy, 0.75, 16), (0.09, 0.09, 0.09)); paint_poly(tl, img, circ(cx, cy, 0.4, 12), (0.85, 0.35, 0.12))
    else: _old(tl, img, p, rng)
SW.paint_sprop = paint_sprop

def manor():
    W, H = 40, 30
    rooms = []; gaps = []; props = []; lamps = []
    def room(x0, y0, x1, y1, m): rooms.append((rect(x0, y0, x1, y1), m))
    def gap(x0, y0, x1, y1, m="parquet"): gaps.append((rect(x0, y0, x1, y1), m))
    def P(kind, x, y, **kw): props.append(dict(kind=kind, x=x * S, y=y * S, **kw))
    def lamp(x, y, r=4.0): lamps.append((x, y)); props.append(dict(kind="lamp", x=x * S, y=y * S, r=r, col=(1.0, 0.80, 0.48)))
    HP = math.pi / 2
    # hall across the middle, entrance hall below it
    room(3, 13, 37, 15.5, "parquet"); [P("runner", x, 14.25, a=0.0, w=1.6 * S, L=9.6 * S) for x in (9, 20, 31)]   # three short runners: one long prop gets clipped at a tile edge
    room(15, 17, 25, 27, "marble"); gap(18.5, 15, 21.5, 17.5, "marble"); gap(18.6, 26.5, 21.4, 30.5, "marble")
    P("door", 20, 27.6, a=0.0, w=2.6 * S, d=0.8 * S, col=(0.30, 0.18, 0.10))
    P("runner", 20, 22, a=HP, w=3.0 * S, L=8.4 * S)
    for (x, y) in ((16, 18), (24, 18), (16, 26), (24, 26)): P("bust", x, y)
    P("plant", 16.2, 22); P("plant", 23.8, 22)
    # kitchen and dining room, left
    room(3, 17, 13.5, 20.5, "sewerflag"); gap(7, 15, 9, 17.5); P("stove", 5.4, 17.7, a=0.0); P("table", 10.6, 18.8, a=0.0, w=3.6 * S, h=1.2 * S)
    P("bucket", 12.8, 17.6); P("shelf", 3.5, 19.2, a=HP, w=1.8 * S)
    room(3, 21.5, 13.5, 27, "parquet"); gap(5, 20, 7, 22); gap(13, 23.5, 15.5, 25.5)
    P("runner", 8.25, 24.25, a=0.0, w=3.6 * S, L=8.6 * S); P("table", 8.25, 24.25, a=0.0, w=6.4 * S, h=1.6 * S)
    for x in (6.2, 8.25, 10.3):
        P("chair", x, 22.9, a=-HP, s=1.5); P("chair", x, 25.6, a=HP, s=1.5)
    P("hearth", 3.5, 24.25, a=HP)
    # library, right
    room(26.5, 17, 37, 27, "parquet"); gap(24.5, 21, 27, 23); gap(31, 15, 33, 17.5)
    P("runner", 31.75, 22.5, a=0.0, w=4.4 * S, L=7.0 * S)
    for x in (28, 30, 34, 36): P("shelf", x, 17.5, a=0.0, w=1.8 * S)
    for y in (18.6, 20.6, 23.4, 25.4): P("shelf", 36.5, y, a=HP, w=1.8 * S)
    for x in (28, 30, 32, 34, 36): P("shelf", x, 26.5, a=0.0, w=1.8 * S)
    P("table", 31.75, 22.5, a=0.0, w=3.4 * S, h=1.6 * S); P("chair", 30.6, 21.2, a=-HP, s=1.5); P("chair", 32.9, 23.8, a=HP, s=1.5)
    P("chair", 27.6, 25.2, a=0.6, s=1.8, col=(0.30, 0.12, 0.32)); P("book", 31.4, 22.4, a=0.3)
    # five bedrooms along the top, each with its own bath
    cols = [(0.36, 0.10, 0.14), (0.12, 0.22, 0.36), (0.14, 0.30, 0.18), (0.34, 0.22, 0.10), (0.26, 0.14, 0.34)]
    for i in range(5):
        x0 = 3 + i * 7; x1 = x0 + 6; xc = x0 + 3
        room(x0, 6, x1, 12, "parquet"); gap(xc - 0.9, 11.5, xc + 0.9, 13.5)
        room(x0, 2.5, x0 + 3.6, 5, "marble"); gap(x0 + 1.2, 4.5, x0 + 2.4, 6.5, "marble")
        room(x0 + 4.4, 2.5, x1, 5, "panel"); gap(x0 + 4.7, 4.5, x0 + 5.7, 6.5)          # wardrobe
        P("tub", x0 + 1.8, 3.2, a=0.0); P("basin", x0 + 3.1, 4.4)
        P("shelf", x0 + 5.2, 2.9, a=0.0, w=1.3 * S)
        P("runner", xc, 9.2, a=0.0, w=3.0 * S, L=4.6 * S)
        P("bed", x0 + 1.6, 8.6, a=-HP, col=cols[i]); P("table", x1 - 0.8, 7.2, a=HP, w=1.4 * S, h=0.9 * S); P("chair", x1 - 1.4, 10.6, a=2.4, s=1.5)
        lamp(x1 - 0.6, 11.3, 3.5); lamp(x0 + 0.5, 4.5, 2.5)
    for x in (5, 12, 20, 28, 35): lamp(x, 13.3, 3.5)
    for (x, y) in ((15.5, 20), (24.5, 20), (15.5, 24.5), (24.5, 24.5), (3.5, 22), (13, 26.5), (27, 17.5), (27, 26.5), (4, 20), (13, 20)): lamp(x, y)
    lights = [(x, y, 6, (1.0, 0.76, 0.44), 0.9) for (x, y) in lamps] + [(3.5, 24.25, 7, (1.0, 0.55, 0.25), 1.0), (20, 22, 9, (1.0, 0.80, 0.5), 0.8)]
    spec = dict(open=rooms + gaps, props=props, dark=0.42, lights=lights, grade=(1.04, 1.0, 0.94), brickwalls=False, wall="dressed")
    return spec, W, H

if __name__ == "__main__":
    spec, W, H = manor()
    im = render(spec, W, H, "/home/claude/citymaps/out/sewer/ll-manor.jpg")
    print(W, H, im.size)
