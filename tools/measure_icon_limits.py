#!/usr/bin/env python3
"""Measure the tightest feature of every icon and write js/icon-limits.js.

Run after adding or changing artwork in images/logos/ (needs numpy, scipy,
scikit-image, Pillow):   python tools/measure_icon_limits.py

All values are in source-image pixels, measured on the tube centre line:
  gap    closest two separate or parallel tubes (centre to centre)
  radius tightest smooth curve or small circle
  piece  shortest stand-alone lit piece (seeds, dots, dashes)
The designer turns them into inches with the workshop rules in config.js.
Sharp corners are assumed to be cut and joined, so they are not bend limits.
Always check a new icon's result by eye.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize
from skimage.measure import label

def trace(sk):
    pts={tuple(p) for p in np.argwhere(sk)}
    nb=lambda p:[(p[0]+a,p[1]+b) for a in(-1,0,1) for b in(-1,0,1) if (a or b) and (p[0]+a,p[1]+b) in pts]
    deg={p:len(nb(p)) for p in pts}
    junc={p for p in pts if deg[p]>2}
    rest=pts-junc; paths=[]; seen=set()
    def walk(s):
        path=[s];seen.add(s)
        while True:
            n=[q for q in nb(path[-1]) if q in rest and q not in seen]
            if not n: return path
            n.sort(key=lambda q:abs(q[0]-path[-1][0])+abs(q[1]-path[-1][1]))
            path.append(n[0]);seen.add(n[0])
    for p in sorted(rest):
        if p not in seen and sum(q in rest for q in nb(p))<=1: paths.append((walk(p),False))
    for p in sorted(rest):
        if p not in seen: paths.append((walk(p),True))
    return paths

def measure(path):
    a=np.array(Image.open(path).convert('RGBA'))[:,:,3]
    m=np.pad(a>127,4)
    dt=ndi.distance_transform_edt(m)
    sk=skeletonize(m)
    w=float(np.median(dt[sk])*2)
    lab=label(m,connectivity=2)
    P=np.argwhere(sk); L=lab[sk]
    ys,xs=np.nonzero(m)
    out={'w':w,'imgH':a.shape[0],'imgW':a.shape[1],'artW':int(xs.max()-xs.min()+1),'artH':int(ys.max()-ys.min()+1)}
    # separate pieces: closest centre-line distance
    best=(1e9,None)
    trees={i:(cKDTree(P[L==i]),P[L==i]) for i in np.unique(L)}
    ids=list(trees)
    for i,x in enumerate(ids):
        for y in ids[i+1:]:
            d,j=trees[x][0].query(trees[y][1]); k=int(np.argmin(d))
            if d[k]<best[0]: best=(float(d[k]),(trees[y][1][k],trees[x][1][j[k]]))
    # pieces' lengths (a whole separate piece = at least one cut unit)
    short=(1e9,None)
    for i in ids:
        pts=trees[i][1]; e=np.ptp(pts,axis=0)
        l=float(np.hypot(*e))+w   # lit length incl. rounded ends
        if l<short[0]: short=(l,pts.mean(0))
    # round enclosed holes -> circle on the tube centre line
    holes=label(~m,connectivity=1); circ=(1e9,None)
    for h in range(1,holes.max()+1):
        r=holes==h
        if r[0,0]: continue
        area=r.sum()
        if area<20: pass
        ed=r & ~ndi.binary_erosion(r)
        pts=np.argwhere(ed); c=np.argwhere(r).mean(0)
        rad=np.hypot(*(pts-c).T)
        if rad.min()/max(rad.max(),1)>0.72:
            D=2*np.sqrt(area/np.pi)+w
            if D<circ[0]: circ=(float(D),c)
    # parallel runs on the same piece
    paths=trace(sk); S=[];T=[];C=[];G=[]
    for k,(p,closed) in enumerate(paths):
        p=np.array(p,float)
        for n in range(len(p)):
            a0=p[max(0,n-8)];b0=p[min(len(p)-1,n+8)];t=b0-a0;nn=np.linalg.norm(t)
            if nn<8: continue
            S.append(p[n]);T.append(t/nn);C.append(k);G.append(n)
    S=np.array(S);T=np.array(T);tr=cKDTree(S)
    par=(1e9,None)
    for i,j in tr.query_pairs(4*w):
        v=S[j]-S[i];d=np.linalg.norm(v)
        if d<1.25*w or d>=par[0]: continue
        if abs(T[i]@T[j])<0.975: continue
        if abs(v/d@T[i])>0.25 or abs(v/d@T[j])>0.25: continue
        if C[i]==C[j] and abs(G[i]-G[j])<2.5*d: continue
        line=np.round(S[i]+v*np.linspace(0,1,int(d))[:,None]).astype(int)
        if (~m[line[:,0],line[:,1]]).sum()<2: continue
        par=(float(d),(S[i],S[j]))
    # tightest smooth curve: circle fit over an arc; skip sharp corners
    bend=(1e9,None); half=int(round(1.3*w))
    for p,closed in paths:
        p=np.array(p,float)
        if len(p)<2*half+1: continue
        q=ndi.uniform_filter1d(p,7,axis=0,mode='wrap' if closed else 'nearest')
        for n in range(half,len(q)-half):
            s=q[n-half:n+half+1]
            A=np.c_[2*s,np.ones(len(s))];b=(s**2).sum(1)
            sol=np.linalg.lstsq(A,b,rcond=None)[0];c=sol[:2];R=np.sqrt(sol[2]+c@c)
            err=np.abs(np.hypot(*(s-c).T)-R).max()
            if err>1.6: continue   # corner or S-inflexion, not one arc
            t1=q[n]-q[n-half];t2=q[n+half]-q[n]
            turn=np.degrees(np.arccos(np.clip(t1@t2/np.linalg.norm(t1)/np.linalg.norm(t2),-1,1)))
            if turn<25: continue
            if R<bend[0]: bend=(float(R),q[n])
    out.update(piece=best,short=short,circ=circ,par=par,bend=bend)
    return out,m

def main():
    root = Path(__file__).resolve().parent.parent
    res = {}
    for f in sorted((root / "images" / "logos").glob("*.png")):
        o, _ = measure(f)
        pick = lambda *v: round(float(min(v)), 1) if min(v) < 1e8 else None
        res[f.name] = {
            "imgW": o["imgW"], "imgH": o["imgH"], "artW": o["artW"], "artH": o["artH"],
            "gap": pick(o["piece"][0], o["par"][0]),
            "radius": pick(o["bend"][0], o["circ"][0] / 2),
            "piece": pick(o["short"][0]),
        }
    (root / "js" / "icon-limits.js").write_text(
        "/* Generated by tools/measure_icon_limits.py. Do not edit by hand. */\n"
        "window.NEONIX_ICON_LIMITS = " + json.dumps(res, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    print(f"Wrote limits for {len(res)} icons")


if __name__ == "__main__":
    main()
