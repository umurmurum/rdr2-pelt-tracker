import cv2,numpy as np,time
t=time.time()
im=np.load('map.npy'); v=im.max(2)
ink=(v<95).astype(np.uint8)
n,lab,st,cen=cv2.connectedComponentsWithStats(ink,connectivity=8)
print('comps',n,'ink px',ink.sum()); a=st[:,4]
print('areas pct',np.percentile(a,[10,50,75,90,95,99])); print([(k,int((a>=k).sum())) for k in (4,8,12,20,40,100,400,2000,10000)])
np.save('lab.npy',lab.astype(np.int32)); np.save('st.npy',st); np.save('cen.npy',cen)
s=im[...,2].astype(int)-im[...,0].astype(int)
cv2.imwrite('ink_small.png',cv2.resize(255-ink*255,(2000,1883),interpolation=cv2.INTER_AREA))
print(time.time()-t)
