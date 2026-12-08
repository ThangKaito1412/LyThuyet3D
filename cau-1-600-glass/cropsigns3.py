import numpy as np, json
from PIL import Image
from scipy import ndimage as ndi
NOLABEL={417,418,419,420,421,423,424,425,431}
EXP={n:3 for n in range(401,451)}
for n in (411,414,415,416,422,426,427,428,429,430,432,433,434,443,450): EXP[n]=2
for n in (417,418,419,420,421,423,424,425,431): EXP[n]=1
def runs(m,gap,minlen=0):
    idx=np.where(m)[0]
    if len(idx)==0: return []
    r=[[idx[0],idx[0]]]
    for i in idx[1:]:
        if i-r[-1][1]<=gap: r[-1][1]=i
        else: r.append([i,i])
    return [x for x in r if x[1]-x[0]+1>=minlen]
out={}
for n in range(401,451):
    im=Image.open(f'/home/claude/rinaheart/tdytools-gplx/public/images/q-{n}.png').convert('RGB'); a=np.array(im).astype(int)
    nw=(a.min(axis=2)<190)
    H=nw.shape[0]
    # tìm dải nhãn (hàng cuối) cho ảnh có nhãn
    sign_bottom=H
    if n not in NOLABEL:
        rr=runs(nw.any(axis=1),1,3)
        if len(rr)>1 and (rr[-1][1]-rr[-1][0])<0.3*(rr[-1][1]-rr[0][0]): sign_bottom=rr[-1][0]
    cols=None
    for gp in (14,10,8,6,4,3,2,1,0):
        cols=[c for c in runs(nw.any(axis=0),gp) if c[1]-c[0]>=14]
        if len(cols)==EXP[n]: break
    if len(cols)!=EXP[n] and sign_bottom<H:
        lab=runs(nw[sign_bottom:].any(axis=0),10,6); ctr=[(c[0]+c[1])/2 for c in lab]
        if len(ctr)==EXP[n]:
            b=[0]+[int((ctr[i]+ctr[i+1])/2) for i in range(len(ctr)-1)]+[nw.shape[1]]
            cols=[[b[i],b[i+1]-1] for i in range(len(ctr))]
    res=[]
    for c0,c1 in cols:
        sub=nw[:,c0:c1+1]; rr=runs(sub.any(axis=1),1,3)
        if n not in NOLABEL and len(rr)>1 and (rr[-1][1]-rr[-1][0])<0.3*(rr[-1][1]-rr[0][0]): rr=rr[:-1]
        if not rr: print("EMPTY",n,c0,c1); continue
        y0,y1=rr[0][0],rr[-1][1]
        xs=np.where(nw[y0:y1+1,c0:c1+1].any(axis=0))[0]; x0,x1=max(0,c0+xs[0]-2),min(nw.shape[1]-1,c0+xs[-1]+2); y0=max(0,y0-2); y1=min(H-1,y1+2)
        crop=a[y0:y1+1,x0:x1+1]; h,w=crop.shape[:2]
        white=(crop.min(axis=2)>=238); lab,_=ndi.label(white)
        edge=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
        bg=np.isin(lab,list(edge)); alpha=ndi.binary_erosion(~bg,iterations=1)*255
        cl,nc=ndi.label(alpha>0); sz=ndi.sum(alpha>0,cl,range(1,nc+1)); keep=np.isin(cl,[i+1 for i,v in enumerate(sz) if v>=0.02*alpha.size]); alpha=alpha*keep
        rgba=np.dstack([crop.astype(np.uint8),alpha.astype(np.uint8)])
        s=min(1,300/max(w,h)); img=Image.fromarray(rgba,'RGBA')
        if s<1: img=img.resize((max(1,int(w*s)),max(1,int(h*s))),Image.LANCZOS)
        img.save(f'signs3/{n}_{len(res)+1}.png'); res.append(list(img.size))
    out[n]=res
json.dump(out,open('signs3/meta.json','w'))
print({k:len(v) for k,v in out.items() if len(v)!=EXP[k]})
