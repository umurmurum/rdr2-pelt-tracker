import numpy as np,cv2,pickle,sys
from view import draw
m=np.load('map.npy',mmap_mode='r'); D=pickle.load(open('v_fin.pkl','rb'))
import os
TMP=f'_t{os.getpid()}.png'
def pad(t,h,w): return np.pad(t,((0,h-t.shape[0]),(0,w-t.shape[1]),(0,0)))
def sbs(out,L,k=1.,cols=2):
    T=[]
    for x,y,w,h in L:
        a=cv2.resize(np.asarray(m[y:y+h,x:x+w]),(int(w*k),int(h*k)),interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC); draw(TMP,x,y,w,h,k,D); b=cv2.imread(TMP)[:a.shape[0],:a.shape[1]]; b=cv2.resize(b,(a.shape[1],a.shape[0]))
        t=np.hstack([a,b]); cv2.putText(t,f'{x},{y}',(6,18),0,.55,(0,0,220),2,cv2.LINE_AA); cv2.rectangle(t,(0,0),(t.shape[1]-1,t.shape[0]-1),(0,0,220),1); T.append(t)
    rows=[np.hstack([pad(t,max(q.shape[0] for q in T[i:i+cols]),t.shape[1]) for t in T[i:i+cols]]) for i in range(0,len(T),cols)]; w=max(r.shape[1] for r in rows); cv2.imwrite(out,np.vstack([pad(r,r.shape[0],w) for r in rows])); os.remove(TMP)
if __name__=='__main__':
    sbs('s1.png',[(7850,2850,440,440),(6650,1780,440,440),(9150,4200,440,440),(7800,5180,440,440),(5700,3150,440,440),(5250,4850,440,440)],1.05)
    sbs('s2.png',[(8900,3150,440,440),(1500,6830,440,440),(7300,4600,440,440),(6700,3500,440,440),(8980,2380,440,440),(4180,2300+0,440,440)],1.05)
    sbs('s3.png',[(3400,6000,440,440),(2650,6060,440,440),(4300,3950,440,440),(1500,5650,440,440),(4950,6500,440,440),(700,6600,440,440)],1.05)
