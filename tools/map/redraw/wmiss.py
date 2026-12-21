import pickle,numpy as np,cv2,sys
D=pickle.load(open(sys.argv[1] if len(sys.argv)>1 else 'v_fin.pkl','rb')); print({k:(type(v).__name__,len(v)) for k,v in D.items()})
M=np.load('map.npy',mmap_mode='r'); print(M.shape,M.dtype)
s=np.ascontiguousarray(M[::4,::4]).astype(np.uint8); s=cv2.medianBlur(s,5); hsv=cv2.cvtColor(s,cv2.COLOR_BGR2HSV)
for n,(x,y) in dict(isabella=(4760,2240),flatiron=(6500,4700),pond=(7698,3065),land=(6300,3900),glacier=(4920,960),cairn=(5460,1730)).items(): print(n,hsv[y//4,x//4],s[y//4,x//4])
sat=hsv[...,1]; w=(sat<62)&(hsv[...,2]>95)&(hsv[...,2]<190)
d=np.zeros(w.shape,np.uint8); rings=[np.round(np.asarray(r)/4*16).astype(np.int32) for r in D['water']]
cv2.fillPoly(d,rings,1,shift=4)
np.save('w_col.npy',w)
mis=cv2.morphologyEx((w&(d==0)).astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); n,l,st,c=cv2.connectedComponentsWithStats(mis)
print('source water not drawn:'); 
for i in sorted(range(1,n),key=lambda i:-st[i][4])[:40]:
    if st[i][4]>40: print(st[i][4]*16,(st[i][:4]*4).tolist())
ext=cv2.morphologyEx(((d>0)&~w).astype(np.uint8),cv2.MORPH_OPEN,np.ones((7,7),np.uint8)); n,l,st,c=cv2.connectedComponentsWithStats(ext); print('drawn but not water:')
for i in sorted(range(1,n),key=lambda i:-st[i][4])[:14]: print(st[i][4]*16,(st[i][:4]*4).tolist())
