"""
Neonix preview generator.
Usage: python3 make_previews.py <image.jpg> x0 y0 x1 y1 [ONLY_SLUG ...]
  (x0..y1 = box around the sign + its glow, in pixels of the 1000px photo)
Creates next to the image:  <name>-<colour>.jpg  (medium),  -thumb.jpg,  -small.jpg,  -large.jpg
"""
import sys, numpy as np, cv2
from PIL import Image

PAL={"white":"#f4f6ff","pink":"#ff2ea6","green":"#2ed36b","blue":"#2587ff","purple":"#8b3dff",
"orange":"#ff8a00","ice-blue":"#65c8ff","warm-white":"#ffc477","red":"#ff2f45","yellow":"#ffc400"}
def hexrgb(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)/255
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def blur(a,s): return cv2.GaussianBlur(a,(0,0),s)

path=sys.argv[1]; x0,y0,x1,y1=map(int,sys.argv[2:6])
opts={a.split('=')[0]:a.split('=')[1] for a in sys.argv[6:] if '=' in a}
only=[a for a in sys.argv[6:] if '=' not in a] or list(PAL)
VLO=float(opts.get('vlo',0.66)); SLO=float(opts.get('slo',0.26))
POP=[float(v) for v in opts.get('pop','').split(',')] if 'pop' in opts else None
base=path[:-4]
src=np.asarray(Image.open(path).convert("RGB")).astype(np.float32)/255
H,W,_=src.shape
V=src.max(-1); mn=src.min(-1); S=(V-mn)/(V+1e-6)

# box with soft edges (glow may extend ~10% past the box)
yy,xx=np.mgrid[0:H,0:W]
MARG=float(opts.get('margin',0.08)); px,py=MARG*(x1-x0),MARG*(y1-y0)
d=np.minimum(np.minimum(xx-(x0-px),(x1+px)-xx),np.minimum(yy-(y0-py),(y1+py)-yy))
reg=ss(0,1,np.clip(d/28,0,1))

# tube pixels = bright & saturated, plus the white-hot centre when it touches a tube
# vlo: brightness where a pixel starts to count as tube. Raise it (and use pop) for rooms
# whose wall is itself bright/orange, so only the real tubes are picked up.
pop=ss(POP[0],POP[1],V-blur(V,16)) if POP else 1.0
tube=ss(VLO,VLO+0.19,V)*ss(SLO,SLO+0.22,S)*pop*reg
near=ss(0.02,0.25,blur(tube,5))
core=ss(0.88,0.97,mn)*ss(0.85,0.96,V)*near*reg
M=np.clip(np.maximum(tube,core),0,1)
M=np.clip(blur(M,0.7)*1.15,0,1)
# halo = soft light the tubes throw on the wall
halo=np.clip(blur(M,9)*1.5+blur(M,26)*0.9,0,1)*reg
g_tube=M
g_halo=halo*0.93
g=np.clip(np.maximum(g_tube,g_halo),0,1)
c=ss(0.50,0.92,mn)*M   # white-hot core amount

def render(slug):
    T=hexrgb(PAL[slug]); T=T/T.max()
    white=np.array([1,1,1],np.float32) if slug!="warm-white" else np.array([1.0,0.955,0.84],np.float32)
    wh=0.88 if slug=="warm-white" else (0.55 if slug=="white" else 0.80)
    lum=np.clip(V,0,1)[...,None]
    hot=T*(1-c[...,None]*wh)+white*(c[...,None]*wh)
    new=hot*np.clip(lum*1.05,0,1)
    out=src*(1-g[...,None])+new*g[...,None]
    return (np.clip(out,0,1)*255).astype(np.uint8)

# --- clean wall (for Small / Large) ---
sign_w=x1-x0; sign_h=y1-y0
mask=(cv2.dilate((halo>0.03).astype(np.uint8)*255,np.ones((15,15),np.uint8))).astype(np.uint8)
orig8=(src*255).astype(np.uint8)
sm=cv2.resize(orig8,(W//4,H//4),interpolation=cv2.INTER_AREA)
m4=cv2.resize(mask,(W//4,H//4),interpolation=cv2.INTER_NEAREST)
fill=cv2.inpaint(sm,m4,5,cv2.INPAINT_TELEA); fill=blur(fill,5)
fill=cv2.resize(fill,(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32)
soft=blur(mask.astype(np.float32)/255,6)[...,None]
clean=orig8.astype(np.float32)*(1-soft)+fill*soft
AX,AY=(x0+x1)/2,(y0+y1)/2
# keep the scaled sign inside the picture
big=min(1.22,0.94*W/sign_w,0.94*H/sign_h*1.2); big=max(big,1.1)
SCALE={"small":0.72,"large":big}

for slug in only:
    med=render(slug)
    Image.fromarray(med).save(f"{base}-{slug}.jpg",quality=86,optimize=True)
    Image.fromarray(med).resize((360,360),Image.LANCZOS).save(f"{base}-{slug}-thumb.jpg",quality=80,optimize=True)
    # reload what we saved so size variants are consistent with the medium image
    full=np.asarray(Image.open(f"{base}-{slug}.jpg").convert("RGB")).astype(np.float32)
    layer=(full-clean)*(soft>0.02)
    for name,s in SCALE.items():
        M_=np.array([[s,0,AX-s*AX],[0,s,AY-s*AY]],np.float32)
        lay=cv2.warpAffine(layer,M_,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
        Image.fromarray(np.clip(clean+lay,0,255).astype(np.uint8)).save(f"{base}-{slug}-{name}.jpg",quality=84,optimize=True)
print("done",path,"large scale",round(big,2))
