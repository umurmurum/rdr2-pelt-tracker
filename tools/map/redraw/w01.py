import numpy as np,cv2,time
t=time.time(); ell=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
ev=np.load('ev.npy'); old=(np.load('water.npy')>0).astype(np.uint8); f=np.load('f.npy'); er=cv2.dilate((np.load('erase.npy')>0).astype(np.uint8),ell(4)); dt=np.load('fdt.npy').astype(np.float32)
body=cv2.morphologyEx(old,cv2.MORPH_OPEN,ell(9))
road=cv2.dilate((dt>1.9).astype(np.uint8),ell(3))*f            # road, rail and border ink
hot=(ev>150).astype(np.uint8); hot[(er>0)]=(body>0)[er>0]
hot[(f>0)&(body==0)]=0
core=cv2.morphologyEx(hot,cv2.MORPH_OPEN,ell(1))                # open water, no ink
core=cv2.morphologyEx(core,cv2.MORPH_CLOSE,ell(3))&~road
n,l,s,_=cv2.connectedComponentsWithStats(core,connectivity=8)
d=cv2.distanceTransform(core,cv2.DIST_L2,5); mx=np.zeros(n); np.maximum.at(mx,l.ravel(),d.ravel())
q=np.bincount(l.ravel(),(ev>175).ravel(),n)/np.maximum(s[:,4],1); ext=np.hypot(s[:,2],s[:,3]); dr=cv2.dilate(road,ell(3)); onroad=np.bincount(l.ravel(),dr.ravel(),n)/np.maximum(s[:,4],1)
keep=(s[:,4]>70)&(q>.45)&(ext>13)&((onroad<.35)|(s[:,4]>6000)); keep[0]=False
k=keep[l].astype(np.uint8)
# Saint Denis: only the pond is water inside the city
city=(np.array([(8470,4860),(8520,4770),(8790,4760),(8820,4720),(8960,4700),(9000,4990),(9020,5080),(8860,5130),(8640,5130),(8440,5120),(8440,5040),(8520,5020)])).astype(np.int32)
# join pieces: banks and bridges are at most a dozen pixels wide
j=cv2.morphologyEx(k,cv2.MORPH_CLOSE,ell(7)); allow=((f>0)|(ev>70)|(er>0)).astype(np.uint8); j=(j&allow)|k
n,l,s,c=cv2.connectedComponentsWithStats(j,connectivity=8); ext=np.hypot(s[:,2],s[:,3])
print(n,time.time()-t); np.save('wm1.npy',j); np.save('wm1l.npy',l)
def dn(a): return cv2.resize(a.astype(np.float32),(3000,2825),interpolation=cv2.INTER_AREA)
o=np.full((2825,3000,3),245,np.float32)
for a,cc in((dn(f),(180,180,180)),(dn(j),(200,110,20))): z=np.clip(a*2,0,1)[...,None]; o=o*(1-z)+np.array(cc)*z
o=o.astype(np.uint8)
for i in range(1,n):
    if s[i,4]<40000 and (ext[i]>25): cv2.putText(o,str(i),(int(c[i][0]*.3)+4,int(c[i][1]*.3)),0,.42,(20,20,220),1,cv2.LINE_AA)
cv2.imwrite('wm1_a.png',o[230:1400,1050:2950]); cv2.imwrite('wm1_b.png',o[1100:1900,1050:2950]); cv2.imwrite('wm1_c.png',o[1550:2480,0:1650]); np.save('wm1s.npy',s)
