# water the ink tracing missed, found by colour instead: -> v_more.pkl
import pickle,numpy as np,cv2
from shapely.geometry import Polygon,LineString
from graph import resample,smooth
CH=[([(8301,4142),(8298,4171),(8284,4199),(8296,4219),(8280,4234)],5.5),([(8298,4168),(8309,4188),(8326,4202),(8331,4213),(8318,4226)],5),([(8120,5262),(8150,5276),(8176,5288),(8190,5304),(8185,5326),(8160,5341),(8127,5330),(8104,5336),(8090,5360),(8088,5380)],7.5),([(8370,4557),(8398,4597),(8425,4615),(8449,4604),(8467,4576),(8497,4569),(8522,4597),(8516,4622),(8500,4642),(8493,4664)],7),([(4630,2021),(4643,2006),(4658,1995)],6),([(4836,2263),(4860,2257),(4873,2245)],5)]
D=pickle.load(open('v_fin.pkl','rb')); INK=np.load('f.npy',mmap_mode='r'); M=np.load('map.npy',mmap_mode='r')
def cut(x,y,w,h):
    a=cv2.medianBlur(np.ascontiguousarray(M[y:y+h,x:x+w]).astype(np.uint8),5); q=cv2.cvtColor(a,cv2.COLOR_BGR2HSV); ink=cv2.dilate(np.ascontiguousarray(INK[y:y+h,x:x+w]>0).astype(np.uint8),np.ones((3,3),np.uint8)); r=((q[...,1]<60)&(q[...,2]>95)&(q[...,2]<185)).astype(np.uint8)&(1-ink); X,Y=max(0,4717-x),max(0,2233-y); r[Y:max(0,2285-y),X:max(0,4818-x)]=1; return r   # the lake's own name was printed over it
E=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
def shape(x,y,w,h,pick=None,sm=4.):
    p=30; x-=p;y-=p;w+=2*p;h+=2*p; m=cut(x,y,w,h); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,E(2 if w>200 else 1))
    n,l,s,_=cv2.connectedComponentsWithStats(m); k=1+int(np.argmax(s[1:,4])); m=cv2.dilate((l==k).astype(np.uint8),E(3))
    inv=1-m; n,l,s,_=cv2.connectedComponentsWithStats(inv)
    for i in range(1,n):
        if s[i,4]<900: m[l==i]=1
    g=cv2.GaussianBlur(m.astype(np.float32),(0,0),sm); u=8; g=cv2.resize(g,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC)
    c,hh=cv2.findContours((g>.5).astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); R=[]
    for a in c:
        a=a[:,0].astype(np.float32)/2
        if abs(cv2.contourArea(a))<120: continue
        k=9; a=sum(np.roll(a,i,0) for i in range(-k,k+1))/(2*k+1); a=a[::3]; R.append(a+[x,y])
    R.sort(key=lambda a:-abs(cv2.contourArea(a.astype(np.float32)))); return R
B=[(4536,2004,316,368),(6720,1636,72,76),(8296,4176,52,44),(8136,5332,48,24),(6708,1736,32,28),(8500,4592,28,28)]
WET=[(6567, 1979), (7699, 3050), (5266, 5546), (7440, 4721), (8848, 3974), (4839, 5934), (8750, 4210), (7394, 3117), (4604, 3222), (8789, 4370), (704, 8004), (4583, 3207)]; NOT=[(4543, 3229), (8188, 5250), (8391, 5093), (8188, 5299), (8403, 5090), (5584, 5008), (8106, 5341)]   # drawn as buildings, but ponds; or islands and reeds
if __name__=='__main__':
    R=[shape(*b,sm=4. if b[2]>100 else 2.5) for b in [(4536,2004,316,368)]]
    for q,r in CH: R.append([np.array(LineString(smooth(resample(np.array(q,float),2.),4.,step=2.)).buffer(r).exterior.coords)])
    for c in WET:
        b=min((np.asarray(b,float) for b in D['build']),key=lambda b:np.hypot(*(b.mean(0)-c))); lo=b.min(0).astype(int)-6; wh=b.max(0).astype(int)+6-lo
        try: r=shape(*lo.tolist(),*wh.tolist(),sm=1.8)
        except Exception: r=[]
        R.append(r[:1] if r else [b])
    pickle.dump(dict(water=R,drop=WET+NOT+[(8159,5270),(8200,5381),(8440,4617)]),open('v_more.pkl','wb')); print([[(len(r),np.ptp(r,axis=0).round().tolist()) for r in s] for s in R])
