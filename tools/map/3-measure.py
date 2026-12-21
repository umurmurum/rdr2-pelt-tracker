import numpy as np,cv2
from labels import *
lab=np.load('lab.npy'); st=np.load('st.npy'); cen=np.load('cen.npy')
H,W=lab.shape
# per component max stroke half-width
dt=cv2.distanceTransform((lab>0).astype(np.uint8),cv2.DIST_L2,3)
order=np.zeros(len(st)); np.maximum.at(order,lab.ravel(),dt.ravel()); np.save('hw.npy',order)
LIM={'town':(60,60,3),'place':(45,45,1.4),'land':(45,45,1.4),'water':(70,70,1.2),'lake':(130,130,2),'region':(60,60,2)}
for t,k,q,x0,y0,x1,y1 in BOXED:
    a,b=src(q,x0,y0); c,d=src(q,x1,y1); n=len(t.replace('|','').replace(' ',''))
    w,h,m=LIM[k]
    s=[i for i in range(1,len(st)) if a<=st[i,0] and st[i,0]+st[i,2]<=c and b<=st[i,1] and st[i,1]+st[i,3]<=d and st[i,2]<=w and st[i,3]<=h and order[i]>=m and st[i,4]>=8]
    print(f"{t:26}{k:7} chars {n:2} comps {len(s):2} hw {np.round(np.percentile(order[s],[5,50,95]),1) if s else '-'} h {np.percentile(st[s,3],[10,50,90]).astype(int) if s else '-'}")
