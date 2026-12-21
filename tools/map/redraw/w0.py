import numpy as np,cv2,time
t=time.time(); m=np.load('map.npy',mmap_mode='r'); lab=np.load('lab.npy',mmap_mode='r'); g=cv2.GaussianBlur
H,W=m.shape[:2]; ev=np.zeros((H,W),np.uint8)
for y in range(0,H,2400):
    a=max(0,y-20); b=min(H,y+2420); s=np.asarray(m[a:b]); v=s.max(2); ok=((v>100)&(np.asarray(lab[a:b])==0)).astype(np.float32)
    r=s[...,2].astype(np.float32)/np.maximum(s[...,0],1); d=g(ok,(0,0),1.5); q=g(r*ok,(0,0),1.5)/np.maximum(d,1e-3); e=np.clip((1.42-q)/.30,0,1); e[d<.06]=0
    ev[y:min(H,y+2400)]=(e*255)[y-a:y-a+min(2400,H-y)]
np.save('ev.npy',ev); print(time.time()-t)
f=np.load('f.npy',mmap_mode='r')
for n,(x,y,w,h) in {'d':(3500,1400,1600,2000),'c':(3600,3900,1600,1000)}.items():
    o=cv2.cvtColor(255-np.asarray(ev[y:y+h,x:x+w]),cv2.COLOR_GRAY2BGR); o[np.asarray(f[y:y+h,x:x+w])>0]=(60,60,200); k=.7 if h>1100 else 1
    o=np.hstack([cv2.resize(o,None,fx=k,fy=k,interpolation=cv2.INTER_AREA),cv2.resize(np.asarray(m[y:y+h,x:x+w]),None,fx=k,fy=k,interpolation=cv2.INTER_AREA)] if n=='d' else [o]); cv2.imwrite(f'ev_{n}.png',o)
