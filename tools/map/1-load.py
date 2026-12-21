import numpy as np, cv2, time, sys
t=time.time()
im=cv2.imread(sys.argv[1])
np.save('map.npy',im)
g=im.max(axis=2)
print(im.shape, np.percentile(g,[0.5,1,2,5,10,50,99]))
b,gg,r=im[...,0].astype(np.int16),im[...,1].astype(np.int16),im[...,2].astype(np.int16)
sat=r-b
print('sat', np.histogram(sat[::4,::4],bins=np.arange(-20,100,5)))
hist=np.histogram(g[::3,::3],bins=np.arange(0,260,10)); print(hist[0])
print(time.time()-t)
