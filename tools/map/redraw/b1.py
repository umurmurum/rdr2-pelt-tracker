import numpy as np,cv2,time
from skimage.morphology import skeletonize
t=time.time()
c=(np.load('clean.npy')>0).astype(np.uint8)
# fill pinholes (rail dots, junction wedges)
n,l,s,_=cv2.connectedComponentsWithStats(1-c,connectivity=4); hol=s[:,4]<46; hol[0]=False
print('holes<46',hol.sum(), np.histogram(s[1:,4],bins=[0,10,20,30,46,70,100,150,250,500,1000,3000,1e4,1e9]))
f=c|hol[l].astype(np.uint8)
dt=cv2.distanceTransform(f,cv2.DIST_L2,5); sk=skeletonize(f>0)
np.save('f.npy',f); np.save('fsk.npy',sk); np.save('fdt.npy',dt.astype(np.float16)); np.save('holes_small.npy',hol[l])
print(np.histogram(dt[sk],bins=np.arange(0,9,.25))); print(time.time()-t)
col=np.full((*c.shape,3),(200,225,240),np.uint8)
for lo,hi,k in((0,1.35,(200,120,40)),(1.35,1.95,(60,160,60)),(1.95,2.7,(40,40,220)),(2.7,3.6,(200,40,200)),(3.6,99,(0,0,0))):
    m=sk&(dt>=lo)&(dt<hi); col[cv2.dilate(m.astype(np.uint8),np.ones((3,3)))>0]=k
np.save('cls_col.npy',col)
for n,(x,y,W,H) in {'a':(5400,2600,1600,1000),'b':(8300,4400,1000,900),'c':(3600,3900,1600,1000)}.items(): cv2.imwrite(f'k_{n}.png',col[y:y+H,x:x+W])
