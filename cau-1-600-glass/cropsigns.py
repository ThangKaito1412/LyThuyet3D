import numpy as np, json
from PIL import Image
from scipy import ndimage as ndi
NOLABEL={334,335,344,345,346,347,348}
out={}
EXP={}
for r in range(301,305):EXP[r]=3
EXP[305]=2
for r in range(306,311):EXP[r]=3
for r in range(311,317):EXP[r]=2
for r in range(317,321):EXP[r]=3
for r in range(321,325):EXP[r]=2
for r in range(325,330):EXP[r]=3
EXP[330]=2
for r in (331,332,333):EXP[r]=3
EXP[334]=EXP[335]=1
for r in range(336,340):EXP[r]=3
EXP[340]=2
for r in (341,342,343):EXP[r]=3
for r in range(344,349):EXP[r]=1
EXP[349]=EXP[350]=3
def runs(m,gap):
    idx=np.where(m)[0]
    if len(idx)==0: return []
    r=[[idx[0],idx[0]]]
    for i in idx[1:]:
        if i-r[-1][1]<=gap: r[-1][1]=i
        else: r.append([i,i])
    return r
for n in range(301,351):
    im=Image.open(f'/home/claude/rinaheart/tdytools-gplx/public/images/q-{n}.png').convert('RGB'); a=np.array(im).astype(int)
    nw=(a.min(axis=2)<235)
    cols=None
    for gp in (14,10,8,6,4,3,2,1):
        cols=runs(nw.any(axis=0),gp)
        if len(cols)==EXP[n]: break
    res=[]
    for c0,c1 in cols:
        sub=nw[:,c0:c1+1]; rr=runs(sub.any(axis=1),2)
        if n not in NOLABEL and len(rr)>1: rr=rr[:-1]
        if n in (327,328): rr=[[0,103]]
        y0,y1=rr[0][0],rr[-1][1]
        # tighten x
        xs=np.where(nw[y0:y1+1,c0:c1+1].any(axis=0))[0]; x0,x1=c0+xs[0],c0+xs[-1]
        crop=a[y0:y1+1,x0:x1+1]
        h,w=crop.shape[:2]
        white=(crop.min(axis=2)>=238)
        lab,_=ndi.label(white)
        edge=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
        bg=np.isin(lab,list(edge))
        alpha=np.where(bg,0,255).astype(np.uint8)
        alpha=ndi.binary_erosion(alpha>0,iterations=1)*255
        rgba=np.dstack([crop.astype(np.uint8),alpha.astype(np.uint8)])
        s=min(1,300/max(w,h)); img=Image.fromarray(rgba,'RGBA')
        if s<1: img=img.resize((max(1,int(w*s)),max(1,int(h*s))),Image.LANCZOS)
        img.save(f'signs/{n}_{len(res)+1}.png'); res.append([img.size[0],img.size[1]])
    out[n]=res
json.dump(out,open('signs/meta.json','w'))
print({k:len(v) for k,v in out.items()})
