import time, sys, json, os
sys.path.insert(0,'/home/claude/citymaps')
import render, geo
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
os.makedirs('out', exist_ok=True)
W = render.build_world()
crops = geo.crops(W)
only = sys.argv[1:] or list(crops)
meta = {}
for k in only:
    t = time.time()
    rect = crops[k]
    img = render.render_crop(W, rect, focus=W.dist[k].intersection(W.wall_poly.buffer(26)))
    im = Image.fromarray(img)
    im.save(f'out/{k}.jpg', quality=84, optimize=True, progressive=True)
    s = 1600 / max(im.size); im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS).save(f'out/prev_{k}.jpg', quality=85)
    x0, y0, x1, y1 = rect
    meta[k] = dict(rect=rect, cols=int(round((x1 - x0) / 2.5)), rows=int(round((y1 - y0) / 2.5)), w=im.width, h=im.height,
                   mb=round(os.path.getsize(f'out/{k}.jpg') / 1e6, 1))
    print(k, meta[k], round(time.time() - t, 1), 's', flush=True)
json.dump(meta, open('out/meta.json', 'w'), indent=1)
