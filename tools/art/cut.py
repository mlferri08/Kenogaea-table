# Cut a baked-in grey checkerboard out of top-down art. usage: cut.py in.png out.webp [prev.png]
# Fits the checker grid, then keeps every pixel that does not look like the square it sits on.
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
src,dst=sys.argv[1],sys.argv[2]
im=Image.open(src).convert('RGB'); a=np.asarray(im).astype(float)
g=a.mean(2); sat=a.max(2)-a.min(2); H,W=g.shape
c=g[:40]; dk=np.median(c[c<120]); lt=np.median(c[c>=120])
def fit(line):                       # line: 1-D light(+1)/dark(-1) signal along an edge strip
    best=(0,0,0)
    for p in np.arange(20.0,21.0,0.01):
        for off in np.arange(0,2*p,0.5):
            s=np.where(np.floor((np.arange(len(line))+off)/p)%2==0,1,-1)
            v=(s*line).mean()
            if v>best[0]: best=(v,p,off)
    return best
sx=np.sign(g[:30].mean(0)-120); sy=np.sign(g[:,:30].mean(1)-120)
vx,px,ox=fit(sx); vy,py,oy=fit(sy)
cx=np.floor((np.arange(W)+ox)/px)%2==0; cy=np.floor((np.arange(H)+oy)/py)%2==0
# sx,sy are each +1 where their strip is light; a cell is light when the two agree with the corner
isl=(cx[None,:]==cy[:,None]); 
if (isl[:30,:30]==(g[:30,:30]>120)).mean()<0.5: isl=~isl
exp=np.where(isl,lt,dk); r=g/exp
neutral=sat<=12
m1=ndi.uniform_filter(g,7); m2=ndi.uniform_filter(g*g,7); sd=np.sqrt(np.maximum(m2-m1*m1,0))
fx0=((np.arange(W)+ox)%px); fy0=((np.arange(H)+oy)%py)
inner=(np.minimum(fx0,px-fx0)[None,:]>=4.5)&(np.minimum(fy0,py-fy0)[:,None]>=4.5)   # 7px window stays inside one cell
flat=(sd<float(sys.argv[4]) if len(sys.argv)>4 else sd<5)|~inner                 # real checker is flat; drawn art is not
bgL=isl&neutral&(r>(float(sys.argv[5]) if len(sys.argv)>5 else 0.66))&(r<1.08)&flat   # argv[5]: how dark a shadowed light square may be                     # light square, maybe under a soft shadow
ambD=(~isl)&(sat<=10)&(g>dk-19)&(g<dk+14)&flat            # dark square: cannot tell from dark cloth
# pixels near a cell edge are blends: treat as ambiguous too when neutral
fx=((np.arange(W)+ox)%px); fy=((np.arange(H)+oy)%py)
edge=(np.minimum(fx,px-fx)[None,:]<2.2)|(np.minimum(fy,py-fy)[:,None]<2.2)
amb=(ambD|(edge&neutral&(g>dk-19)&(g<lt*1.08)))&~bgL
sure=~bgL&~amb
sure=ndi.binary_opening(sure,iterations=1)
lab,n=ndi.label(sure); sz=ndi.sum(sure,lab,range(1,n+1)); sure=np.isin(lab,1+np.where(sz>400)[0])
R=13; yy,xx=np.ogrid[-R:R+1,-R:R+1]; disk=xx*xx+yy*yy<=R*R
hull=ndi.binary_erosion(ndi.binary_dilation(sure,structure=disk),structure=disk)
fg=sure|(amb&hull)
fg=ndi.binary_fill_holes(ndi.binary_closing(fg,iterations=1))
# punch 1: checker that connects to the outside
lo,no=ndi.label(bgL|amb); bl=np.unique(np.concatenate([lo[0],lo[-1],lo[:,0],lo[:,-1]])); outside=np.isin(lo,bl[bl>0])
fg&=~(bgL&outside)
# punch 2: checker trapped inside the figure (whole light squares), with the dark squares beside it
li,ni=ndi.label(bgL&~outside); trapped=np.zeros_like(fg)
for k,sl in enumerate(ndi.find_objects(li),1):
    m=li[sl]==k; n_=m.sum(); h_,w_=m.shape
    if n_>220 and n_/(h_*w_)>0.72 and 0.5<h_/w_<2: trapped[sl]|=m
if trapped.any():
    fg&=~(trapped|(amb&ndi.binary_dilation(trapped,iterations=22)&~ndi.binary_dilation(sure,iterations=2)))
# punch 3: dark squares left in gaps: a dark cell that is all "can't tell" with 3+ cleared light cells around it
ci=np.floor((np.arange(W)+ox)/px).astype(int); cj=np.floor((np.arange(H)+oy)/py).astype(int)
cid=cj[:,None]*(ci.max()+2)+ci[None,:]; ids=np.unique(cid); NC=ci.max()+2
def frac(m): return dict(zip(ids,ndi.mean(m.astype(float),cid,ids)))
fa=frac(amb|bgL); fb=frac(~fg); fd=frac(~isl)
for _ in range(3):   # repeat: clearing one dark square exposes the next
    fb=frac(~fg)
    kill=[k for k in ids if fd[k]>0.5 and fa[k]>0.85 and fb[k]<0.99 and sum(fb.get(k+d,1)>0.8 for d in (1,-1,NC,-NC))>=2]
    if not kill: break
    fg&=~np.isin(cid,kill)
fg=ndi.binary_opening(fg,iterations=1)
lab,n=ndi.label(fg); sz=ndi.sum(fg,lab,range(1,n+1)); fg=np.isin(lab,1+np.where(sz>sz.max()*0.02)[0])
al=Image.fromarray((fg*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.0))
out=im.convert('RGBA'); out.putalpha(al); out=out.crop(out.getbbox())
if len(sys.argv)>3:
    b=Image.new('RGBA',out.size,(150,60,60,255)); b.alpha_composite(out); b.convert('RGB').resize((420,int(420*out.height/out.width))).save(sys.argv[3])
out.thumbnail((420,420),Image.LANCZOS); out.save(dst,quality=90); print(dst,out.size,'fit',round(vx,2),round(px,2),round(vy,2),round(py,2))
