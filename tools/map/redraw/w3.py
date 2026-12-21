import numpy as np,cv2,pickle,time,shapely
from shapely.geometry import Polygon,LineString,Point
from shapely.ops import unary_union
from skimage.measure import find_contours
from graph import *
t=time.time(); ell=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1)); j=np.load('wm1.npy')
n,l,s,_=cv2.connectedComponentsWithStats(1-j,connectivity=4); d=s[:,4]<330; d[0]=False; j[d[l]]=1    # islets under 13 px across go
for x0,y0,x1,y1 in((8430,5070,8900,5260),(8860,4980,9060,5230),(8980,4850,9080,5010)):
    z=1-j[y0-40:y1+40,x0-40:x1+40]; z=cv2.dilate(cv2.erode(z,ell(15)),ell(15)); j[y0:y1,x0:x1]=np.maximum(j[y0:y1,x0:x1],1-z[40:-40,40:-40])
body=cv2.dilate(cv2.erode(j,ell(5)),ell(6))&j
n,l,s,_=cv2.connectedComponentsWithStats(body); d=s[:,4]<420; d[0]=False; body[d[l]]=0
f=cv2.GaussianBlur(np.pad(body,8,mode='edge').astype(np.float32),(0,0),3.); f[0]=f[-1]=0; f[:,0]=f[:,-1]=0
def ribbon(q,r):
    nv=np.gradient(q,axis=0); nv/=np.maximum(np.hypot(*nv.T),1e-6)[:,None]; nv=np.c_[-nv[:,1],nv[:,0]]
    P=[]
    for i in range(0,len(q)-1,6):
        k=slice(i,min(i+8,len(q))); P.append(Polygon(np.vstack([q[k]+nv[k]*r[k,None],(q[k]-nv[k]*r[k,None])[::-1]])).buffer(0))
    P+=[Point(*q[0]).buffer(r[0],quad_segs=6),Point(*q[-1]).buffer(r[-1],quad_segs=6)]; return shapely.simplify(shapely.union_all(P),.1)
polys=[]
for c in find_contours(f,.5):
    p=c[:,::-1]-8+.5
    if len(p)<20: continue
    p=smooth(p,5,True); a=Polygon(shapely.simplify(LineString(p),.12).coords).buffer(0)
    if a.area>300: polys.append(a)
polys.sort(key=lambda a:-a.area); print('bodies',len(polys),round(time.time()-t,1))
area=[]; holes=[]
for p in polys: (area if j[int(p.representative_point().y),int(p.representative_point().x)] else holes).append(p)
from skimage.morphology import skeletonize
S=[]
nr=(j>0)&(cv2.erode(body,ell(2))==0); d0=cv2.distanceTransform(j,cv2.DIST_L2,5); near=(cv2.dilate(nr.astype(np.uint8),ell(12))>0)&(j>0)
nl,lb,stt,_c=cv2.connectedComponentsWithStats(near.astype(np.uint8),connectivity=8); skn=np.zeros(near.shape,bool)
for i in range(1,nl):
    x0,y0,w0,h0,_a=stt[i]; s_=np.s_[y0:y0+h0,x0:x0+w0]; skn[s_]|=skeletonize(np.pad(lb[s_]==i,1))[1:-1,1:-1]
_,pp=trace(skn&nr)
for _,_,p in pp:
    r=d0[p[:,1].astype(int),p[:,0].astype(int)]; L=np.hypot(*np.diff(p,axis=0).T).sum()
    if len(p)<8 or L<max(12,2.2*r.max()): continue
    q=smooth(p+.5,7,step=2.); q=resample(q,3.); 
    if len(q)<3: continue
    w=np.interp(np.linspace(0,1,len(q)),np.linspace(0,1,len(p)),np.clip(r+.6,3.6,99)); from scipy.ndimage import gaussian_filter1d as gf
    S.append(ribbon(q,gf(w,4)))
print('narrow',len(S))
for name,P in pickle.load(open('v_creeks.pkl','rb')):
    q=smooth(P[:,:2]+.5,8,step=2.); q=resample(q,3.); w=np.interp(np.linspace(0,1,len(q)),np.linspace(0,1,len(P)),np.clip(P[:,2]+.6,2.4,7)); from scipy.ndimage import gaussian_filter1d as gf
    w=gf(w,9) if name[:3]!='gap' else np.maximum(w,6.5); k=min(12,len(q)//4) if name[:3]!='gap' else 0; w[:k]*=np.linspace(.45,1,k); S.append(ribbon(q,np.maximum(w,1.2)))
big=unary_union(area).difference(unary_union(holes)); al=unary_union([big,*S]).buffer(0); rings=[]
for g in (al.geoms if hasattr(al,'geoms') else [al]):
    if g.area<500: continue
    for i,r in enumerate([g.exterior,*g.interiors]):
        if Polygon(r).area<(230 if i else 500): continue
        rings.append(np.array(shapely.simplify(LineString(smooth(np.array(r.coords),3.5,True)),.1).coords))
pickle.dump(rings,open('v_water.pkl','wb')); print('rings',len(rings),'pts',sum(map(len,rings)),round(time.time()-t,1))
