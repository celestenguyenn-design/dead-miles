from PIL import Image, ImageDraw, ImageFilter
import numpy as np
from scipy import ndimage
U='/root/.claude/uploads/33670dd5-2843-5e0c-8aea-fbcf97201005/'
BALD=np.asarray(Image.open(U+'e3cc7ed2-image.png').convert('RGB')).astype(float)
H,W=BALD.shape[:2]
def register(path, region=(slice(1180,1600),slice(320,640)), scales=None):
    I=Image.open(path).convert('RGB')
    if scales is None:
        scales=[1.0] if I.size==(910,1728) else list(np.arange(0.9,1.25,0.005))
    ref=BALD.mean(2)[region]
    best=None
    for s in scales:
        J=I.resize((round(I.width*s),round(I.height*s)),Image.BILINEAR) if s!=1 else I
        a=np.asarray(J).astype(float).mean(2)
        # coarse: align by matching the shoe/leg block centred search
        for dy in range(-40,41,4) if s!=1 else range(-12,13):
            for dx in range(-40,41,4) if s!=1 else range(-12,13):
                y0=region[0].start+dy+ (a.shape[0]-H)//2*0; x0=region[1].start+dx
                # place J so that J pixel (y,x) maps to bald (y - oy, x - ox); search oy,ox around centring offset
                oy=dy+(a.shape[0]-H)//2 if s!=1 else dy; ox=dx+(a.shape[1]-W)//2 if s!=1 else dx
                ys=slice(region[0].start+oy,region[0].stop+oy); xs=slice(region[1].start+ox,region[1].stop+ox)
                if ys.start<0 or xs.start<0 or ys.stop>a.shape[0] or xs.stop>a.shape[1]: continue
                e=np.abs(a[ys,xs]-ref).mean()
                if best is None or e<best[0]: best=(e,s,oy,ox)
    e,s,oy,ox=best
    # refine around best
    J=I.resize((round(I.width*s),round(I.height*s)),Image.BILINEAR) if s!=1 else I
    a=np.asarray(J).astype(float); g=a.mean(2)
    for dy in range(-4,5):
        for dx in range(-4,5):
            ys=slice(region[0].start+oy+dy,region[0].stop+oy+dy); xs=slice(region[1].start+ox+dx,region[1].stop+ox+dx)
            if ys.start<0 or xs.start<0 or ys.stop>g.shape[0] or xs.stop>g.shape[1]: continue
            ee=np.abs(g[ys,xs]-ref).mean()
            if ee<e: e,boy,box=ee,dy,dx
    try: oy+=boy; ox+=box
    except NameError: pass
    out=np.full((H,W,3),255.0)
    # copy a[y+oy, x+ox] -> out[y,x]
    y0=max(0,-oy); x0=max(0,-ox); y1=min(H,a.shape[0]-oy); x1=min(W,a.shape[1]-ox)
    out[y0:y1,x0:x1]=a[y0+oy:y1+oy,x0+ox:x1+ox]
    return out, e, s
def fgmask(im):
    I=Image.fromarray(im.astype('uint8')); w,h=I.size; M=I.copy()
    for p in [(0,0),(w-1,0),(0,h-1),(w-1,h-1)]: ImageDraw.floodfill(M,p,(255,0,255),thresh=30)
    m=np.asarray(M); return ~((m[...,0]==255)&(m[...,1]==0)&(m[...,2]==255))
