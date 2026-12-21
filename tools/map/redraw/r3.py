import numpy as np,cv2,pickle,time
from skimage.graph import route_through_array
from routes import RAIL,BORDER
from graph import *
t=time.time(); f=np.load('f.npy',mmap_mode='r'); D=np.load('fdt.npy',mmap_mode='r'); out={}
railmask=np.zeros(f.shape,np.uint8); solid=np.zeros(f.shape,np.uint8)
for c in pickle.load(open('v_chain.pkl','rb'))[1]:
    if c['L']>125 and c['r']<3.4: cv2.polylines(solid,[c['p'].astype(np.int32)],False,1,7)
def go(pts,kind):
    P=[]
    for p,q in zip(pts[:-1],pts[1:]):
        m=70; x0=max(0,int(min(p[0],q[0]))-m); y0=max(0,int(min(p[1],q[1]))-m); x1=int(max(p[0],q[0]))+m; y1=int(max(p[1],q[1]))+m
        F=np.asarray(f[y0:y1,x0:x1])>0; d=np.asarray(D[y0:y1,x0:x1]).astype(np.float32)
        if kind=='rail': cost=np.where(F,1+3.2*np.clip(4.1-d,0,4),14.)
        else:
            cost=np.where(F,1+4*np.clip(3.2-d,0,3)-.25*np.clip(d-3.2,0,2.6),4.5); cost=np.where(railmask[y0:y1,x0:x1]>0,np.maximum(cost,7),cost); cost=np.where(solid[y0:y1,x0:x1]>0,np.maximum(cost,6.5),cost)
        def snap(z):
            px,py=int(z[0])-x0,int(z[1])-y0; r=22; w=cost[max(0,py-r):py+r,max(0,px-r):px+r]; iy,ix=np.indices(w.shape); k=np.unravel_index(np.argmin(w+.06*np.hypot(iy-min(r,py),ix-min(r,px))),w.shape); return k[0]+max(0,py-r),k[1]+max(0,px-r)
        s=(P[-1][1]-y0,P[-1][0]-x0) if P else snap(p)
        path,_=route_through_array(cost,s,snap(q),fully_connected=True,geometric=True); P+=[(x+x0,y+y0) for y,x in path][1 if P else 0:]
    o=[];at={}
    for z in P:
        if z in at and at[z]<len(o) and o[at[z]]==z and len(o)-at[z]<160: del o[at[z]+1:]; continue
        at[z]=len(o); o.append(z)
    return np.array(o)
for kind,S in(('rail',RAIL),('border',BORDER)):
    for n,p in S.items():
        q=go(p,kind); d=np.asarray(D[q[:,1],q[:,0]],np.float32); on=np.asarray(f[q[:,1],q[:,0]])>0; out[(kind,n)]=(q.astype(float),float(np.median(d[on])) if on.any() else 0,float(on.mean())); print(kind,n,len(q),'r',round(out[(kind,n)][1],2),'ink',round(on.mean(),2))
        if kind=='rail': cv2.polylines(railmask,[q.astype(np.int32)],False,1,11)
pickle.dump(out,open('v_routes.pkl','wb')); print(round(time.time()-t,1))
im=cv2.resize(np.asarray(f)*255,(3000,2825),interpolation=cv2.INTER_AREA); im=cv2.cvtColor(255-(im//3),cv2.COLOR_GRAY2BGR)
for (k,n),(q,r,_) in out.items(): cv2.polylines(im,[np.round(smooth(q,7)*.3*16).astype(np.int32)],False,(0,0,220) if k=='rail' else ((200,60,0) if r>4.4 else (0,150,0)),2,cv2.LINE_AA,4)
cv2.imwrite('rt.png',im[200:2250])
