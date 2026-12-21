import numpy as np,cv2,pickle,time,math
from skimage.morphology import skeletonize
from scipy.spatial import cKDTree
from graph import *
t=time.time()
c=(np.load('clean.npy')>0).astype(np.uint8); f0=np.load('f.npy'); small=np.load('holes_small.npy')
dt0=cv2.distanceTransform(f0,cv2.DIST_L2,5)
# fill the little wedges inside road junctions so each junction has one centre
n,l,s,_=cv2.connectedComponentsWithStats(1-f0,connectivity=4); ring=cv2.dilate(1-f0,np.ones((5,5),np.uint8))
f=f0.copy(); cand=[i for i in range(1,n) if s[i,4]<420]
for i in cand:
    x,y,w,h,a=s[i]; X0,Y0=max(0,x-6),max(0,y-6); sl=(slice(Y0,y+h+6),slice(X0,x+w+6)); m=(l[sl]==i).astype(np.uint8); r=(cv2.dilate(m,np.ones((9,9),np.uint8))-m)*f0[sl]
    v=dt0[sl][(r>0)&(dt0[sl]>1.3)]; 
    if len(v)>8 and np.percentile(v,70)>1.9 and not (8450<x<9150 and 4650<y<5250) : f[sl][m>0]=1
dt=cv2.distanceTransform(f,cv2.DIST_L2,5); sk=skeletonize(f>0); print('skeleton',round(time.time()-t,1))
nodes,paths=trace(sk); print('paths',len(paths),round(time.time()-t,1))
dots=cv2.dilate((small&(dt0>3)).astype(np.uint8),np.ones((9,9),np.uint8))
P=[]
for a,b,p in paths:
    q=p.astype(int); r=dt[q[:,1],q[:,0]]; L=np.hypot(*np.diff(p,axis=0).T).sum(); core=r[4:-4] if len(r)>14 else r
    P.append(dict(a=int(a),b=int(b),p=p,r=float(np.median(core)),L=L,d=float(dots[q[:,1],q[:,0]].mean())))
pickle.dump((nodes,P),open('v_graph.pkl','wb'))
import collections
print(collections.Counter(np.digitize([x['r'] for x in P],[1.2,1.6,1.95,2.6,3.5,4.6,5.5,7]).tolist()),round(time.time()-t,1))
