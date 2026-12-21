"""Where each name sits at each zoom. Names keep their size on screen while the map shrinks under them, so one fixed anchor would
end up on top of a river or road. For 15 zoom steps this picks the nearest clear spot, keeping the moves between steps small."""
import numpy as np,cv2,math,re
ZOOM=[.4*1.6**(i/2) for i in range(15)]; STEP=6; REACH=60
size=lambda s:min(1.12,max(.6,.94+.13*math.log2(s)))*min(1,max(.75,.62+s))   # same as layoutLabels in map.js
def place(D,names):
    K=.4; W,H=4000,3768; sh=lambda p:np.round(np.asarray(p,float)*K*16).astype(np.int32)
    def lines(ks,w):
        m=np.zeros((H,W),np.uint8); [cv2.polylines(m,[sh(p)],False,255,w,cv2.LINE_AA,4) for k in ks for p in D['lines'][k]]; return m
    water=np.zeros((H,W),np.uint8); cv2.fillPoly(water,[sh(r) for r in D['water']],255,cv2.LINE_AA,4)
    cv2.polylines(water,[sh(r) for r in D['water']],True,255,2,cv2.LINE_AA,4)
    gap=cv2.distanceTransform((water<90).astype(np.uint8),cv2.DIST_L2,5)/2   # distance to water in map units
    build=np.zeros((H,W),np.uint8); [cv2.fillPoly(build,[sh(b)],255,cv2.LINE_AA,4) for b in D['build']]
    R=[water,lines(['major'],3),lines(['minor','track'],2),lines(['rail'],3),build]
    c=np.arange(-REACH,REACH+1,STEP); C=np.array([(x,y) for x in c for y in c if math.hypot(x,y)<=REACH],float); d=np.hypot(*C.T); move=np.hypot(*(C[:,None]-C[None]).transpose(2,0,1)); out=[]; before=after=0
    for l,n,ink in names:
        if l['kind'] in('state','region','lake'): out.append(None); continue
        P=ink[::max(1,len(ink)//160)]; X0=np.array([l['x'],l['y']])/5
        still=re.search(r'Lake|Lagoon|Pond|Run|Basin|Pool|Owanjila|Sea |Overflow|Flats',l['text']) or (l['kind']!='water' and water[int(X0[1]*2),int(X0[0]*2)])
        w=np.array([0 if still else 9,2.2,1.6,3,.8 if l['kind']=='town' else 1.6]); cost=[]
        for s in ZOOM:
            q=(X0+(C[:,None]+P[None]*size(s))/s)*2; x=np.clip(q[...,0].astype(int),0,W-1); y=np.clip(q[...,1].astype(int),0,H-1)
            cost.append(w[0]*np.minimum(1,np.clip(1.25-gap[y,x]*s/6,0,1).mean(1)*4)+sum(k*np.minimum(1,(m[y,x]/255).mean(1)*2.5) for k,m in zip(w[1:],R[1:]))+.9*(d/REACH)**1.5)
        zero=int(np.argmin(d)); T=move/STEP*.07; best=cost[0]; back=[]
        for k in cost[1:]:
            t=best[:,None]+T; b=t.argmin(0); back.append(b); best=t[b,np.arange(len(C))]+k
        i=int(best.argmin()); path=[i]
        for b in back[::-1]: i=int(b[i]); path.append(i)
        path=path[::-1]; wet=[]
        for s,j in zip(ZOOM,path):
            q=(X0+(C[j]+P*size(s))/s)*2; wet.append(float((water[np.clip(q[:,1].astype(int),0,H-1),np.clip(q[:,0].astype(int),0,W-1)]>90).mean()))
        if not still and max(wet)>.015: print('  on water',l['text'],[round(v,2) for v in wet])
        before+=sum(k[zero] for k in cost); after+=sum(k[j] for k,j in zip(cost,path)); z=[int(v) for j in path for v in C[j]]; out.append(z if any(z) else None)
    print('names moved',sum(o is not None for o in out),'clutter score',round(before),'->',round(after)); return out
