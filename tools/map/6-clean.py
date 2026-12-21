# erase lettering, then mend lines that ran beneath it
import numpy as np,cv2,time
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize
lab=np.load('lab.npy'); er=np.load('erase.npy'); ink=(lab>0).astype(np.uint8)
er[6985:7060,3108:3155]=0; er[7056:7092,3034:3072]=1; ink[3700:3830,6290:6400]=np.where(np.load('hw.npy')[lab[3700:3830,6290:6400]]<2.2,0,ink[3700:3830,6290:6400])
ell=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
H,W=ink.shape; out=ink*(1-er); joins=0; drops=0
n,el,es,_=cv2.connectedComponentsWithStats(cv2.dilate(er,ell(3)))
for i in range(1,n):
    x,y,w,h,a=es[i]; P=26; x0,y0,x1,y1=max(0,x-P),max(0,y-P),min(W,x+w+P),min(H,y+h+P)
    E=er[y0:y1,x0:x1]&(el[y0:y1,x0:x1]==i); O=out[y0:y1,x0:x1]
    # leftover crumbs touching the erased zone
    c,l,s,_=cv2.connectedComponentsWithStats(O); near=cv2.dilate(E,ell(3))
    touch=np.unique(l[(near>0)&(O>0)])
    for t in touch:
        if t and s[t,4]<60 and s[t,0]>0 and s[t,1]>0 and s[t,0]+s[t,2]<l.shape[1] and s[t,1]+s[t,3]<l.shape[0]: O[l==t]=0; drops+=1
    # stubs: where surviving ink meets the erased zone
    rim=(cv2.dilate(E,ell(2))>0)&(O>0)&(E==0); c,l,s,ce=cv2.connectedComponentsWithStats(rim.astype(np.uint8))
    dt=cv2.distanceTransform(np.pad(O,1),cv2.DIST_L2,5)[1:-1,1:-1]; st=[]
    if c<3: continue
    sk=skeletonize(O>0); sy,sx=np.nonzero(sk)
    if len(sx)<4: continue
    T=cKDTree(np.c_[sx,sy])
    for t in range(1,c):
        cx,cy=ce[t]; q=T.query_ball_point((cx,cy),17); 
        if len(q)<5: continue
        pts=np.c_[sx[q],sy[q]].astype(float); d=np.array((cx,cy))-pts.mean(0); L=np.hypot(*d)
        if L<2.5: continue
        q2=T.query_ball_point((cx,cy),11); r=np.median(dt[sy[q2],sx[q2]]) if q2 else 1.5
        st.append((np.array((cx,cy)),d/L,max(r,1.2)))
    cand=[]
    for a1 in range(len(st)):
        for b1 in range(a1+1,len(st)):
            p,d,r=st[a1]; q,e,r2=st[b1]; g=q-p; L=np.hypot(*g)
            if L<3 or L>110: continue
            u=g/L; al=d@u; be=-(e@u)
            city=9000<x0+x<9900 and 4400<y0<5700
            if al<(.95 if city else .55) or be<(.95 if city else .55) or max(r,r2)/min(r,r2)>1.9: continue
            m=np.array([(p+g*z) for z in np.linspace(.15,.85,9)]).astype(int); 
            if np.mean(cv2.dilate(E,ell(4))[np.clip(m[:,1],0,E.shape[0]-1),np.clip(m[:,0],0,E.shape[1]-1)])<.75: continue
            cand.append((L*(1+2.2*(2-al-be))*(1+abs(r-r2)*.25),a1,b1))
    used=set()
    for _,a1,b1 in sorted(cand):
        if a1 in used or b1 in used: continue
        used|={a1,b1}; p,d,r=st[a1]; q,e,r2=st[b1]; L=np.hypot(*(q-p)); k=L*.36; p0=p-d*3; q0=q-e*3
        z=np.linspace(0,1,24)[:,None]; bz=(1-z)**3*p0+3*(1-z)**2*z*(p+d*k)+3*(1-z)*z*z*(q+e*k)+z**3*q0
        cv2.polylines(O,[np.round(bz*16).astype(np.int32)],False,1,max(2,int(round(2*(r+r2)/2-.2))),cv2.LINE_8,4); joins+=1
    # crumbs that remain unjoined
n,l,s,_=cv2.connectedComponentsWithStats(out,connectivity=8); keep=s[:,4]>=14; keep[0]=False; out=keep[l].astype(np.uint8)
np.save('clean.npy',out); print(joins,'joins',drops,'crumbs removed')
