import numpy as np,cv2,pickle,time,math
t=time.time()
f=np.load('f.npy'); D=np.load('fdt.npy').astype(np.float32); W=pickle.load(open('v_water.pkl','rb')); H,Wd=f.shape
wat=np.zeros((H,Wd),np.uint8); cv2.fillPoly(wat,[np.round(r).astype(np.int32) for r in W],1); lab=np.load('erase.npy')>0
def rectify(cn,force=.80,eps=2.3,minedge=3.2):
    """turn a wobbly outline into a squared building footprint"""
    c=cn.reshape(-1,2).astype(np.float32); A=abs(cv2.contourArea(c)); (cx,cy),(w,h),an=cv2.minAreaRect(c)
    if A<1 or w*h<1: return None
    if A/(w*h)>force or A<70: 
        k=math.sqrt(min(1,max(.72,A/(w*h)))); return cv2.boxPoints(((cx,cy),(max(w*k,2.5),max(h*k,2.5)),an))
    # round tanks and gazebos
    per=cv2.arcLength(c,True)
    if 4*math.pi*A/per**2>.86 and .8<w/h<1.25: r=math.sqrt(A/math.pi); a=np.linspace(0,2*math.pi,17)[:-1]; return np.c_[cx+r*np.cos(a),cy+r*np.sin(a)].astype(np.float32)
    p=cv2.approxPolyDP(c,eps,True)[:,0].astype(float)
    if len(p)<4: return p
    e=np.roll(p,-1,0)-p; L=np.hypot(*e.T); th=np.arctan2(e[:,1],e[:,0]); z=(L*np.exp(4j*th)).sum(); base=np.angle(z)/4
    R=np.array([[math.cos(base),math.sin(base)],[-math.sin(base),math.cos(base)]]); q=p@R.T; e=np.roll(q,-1,0)-q; kind=[]
    for d,l in zip(e,L):
        a=abs(math.degrees(math.atan2(d[1],d[0])))%180; kind.append(0 if min(a,180-a)<24 else 1 if abs(a-90)<24 else 2)
    seg=[]  # (kind, position) or free edge
    n=len(q)
    for i in range(n):
        a,b=q[i],q[(i+1)%n]; seg.append([kind[i],(a[1]+b[1])/2 if kind[i]==0 else (a[0]+b[0])/2,L[i],a,b])
    # join neighbours that lie along the same direction
    ch=True
    while ch and len(seg)>4:
        ch=False
        for i in range(len(seg)):
            j=(i+1)%len(seg); s,u=seg[i],seg[j]
            if s[0]==u[0]!=2 : seg[i]=[s[0],(s[1]*s[2]+u[1]*u[2])/(s[2]+u[2]),s[2]+u[2],s[3],u[4]]; del seg[j]; ch=True; break
    out=[]
    for i in range(len(seg)):
        s,u=seg[i-1],seg[i]
        if {s[0],u[0]}=={0,1}: out.append((s[1],u[1]) if s[0]==1 else (u[1],s[1]))
        elif s[0]==0: out.append((u[3][0],s[1]))
        elif s[0]==1: out.append((s[1],u[3][1]))
        elif u[0]==0: out.append((u[3][0],u[1]))
        elif u[0]==1: out.append((u[1],u[3][1]))
        else: out.append(tuple(u[3]))
    o=np.array(out)@R; 
    if len(o)<4 or not (.6<abs(cv2.contourArea(o.astype(np.float32)))/A<1.5): return p.astype(np.float32)
    return o.astype(np.float32)
CITY=np.array([(8480,4900),(8480,4770),(8560,4700),(9010,4700),(9060,4860),(9050,5060),(8960,5160),(8430,5190),(8420,5050),(8520,5040),(8520,4960)]); city=np.zeros((H,Wd),np.uint8); cv2.fillPoly(city,[CITY.astype(np.int32)],1)
if __name__=='__main__':
    inv=1-f; n,l,s,c=cv2.connectedComponentsWithStats(inv,connectivity=4); B=[]
    for i in range(1,n):
        x,y,w,h,a=s[i]
        if a<14 or a>7000 or max(w,h)>150: continue
        X0,Y0=x-6,y-6; sl=(slice(Y0,y+h+6),slice(X0,x+w+6)); m=(l[sl]==i).astype(np.uint8)
        if m.shape[0]<8: continue
        ring=(cv2.dilate(m,np.ones((7,7),np.uint8))-m)*f[sl]; v=D[sl][(ring>0)]; 
        if not len(v): continue
        inwater=wat[sl][m>0].mean(); near=wat[sl].mean(); isc=city[int(c[i][1]),int(c[i][0])]; thick=np.percentile(v,80)
        if inwater>.5: continue
        if near>.42 and not isc: continue      # islets
        if thick>(9 if isc else 2.3) or (not isc and (np.median(v)>1.85 or a>1900)) or (isc and a>2300): continue       # ground between roads
        if lab[sl][m>0].mean()>.35: continue
        mm=cv2.dilate(np.pad(m,3),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3))); cn,_=cv2.findContours(cv2.resize(mm,None,fx=4,fy=4,interpolation=cv2.INTER_NEAREST),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); cn=max(cn,key=cv2.contourArea)/4.
        hull=cv2.contourArea(cv2.convexHull(cn.astype(np.float32))); sol=cv2.contourArea(cn.astype(np.float32))/max(hull,1)
        if sol<(.62 if isc else .55): continue
        r=rectify(cn)
        if r is None: continue
        B.append((r+(X0-3,Y0-3),float(a),bool(isc),float(sol)))
    print('buildings',len(B),sum(b[2] for b in B),round(time.time()-t,1))
    # small solid marks
    n,l,s,c=cv2.connectedComponentsWithStats(f,connectivity=8); S=[]
    for i in range(1,n):
        x,y,w,h,a=s[i]
        if a<26 or a>420 or max(w,h)>34: continue
        sl=(slice(y,y+h),slice(x,x+w)); m=(l[sl]==i).astype(np.uint8)
        if cv2.distanceTransform(np.pad(m,1),cv2.DIST_L2,3).max()<2.1: continue
        if wat[max(0,y-3):y+h+3,max(0,x-3):x+w+3].mean()>.25 or lab[sl].mean()>.05: continue
        cn,_=cv2.findContours(np.pad(m,1),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); cn=max(cn,key=len); (cx,cy),(bw,bh),an=cv2.minAreaRect(cn); 
        if a/((bw+1)*(bh+1))<.62: continue
        q=a/((bw+1)*(bh+1)); cc=(cx-1+x+.5,cy-1+y+.5)
        if 6640<cc[0]<6900 and 1560<cc[1]<1840 and q<.85 and .75<(bw+1)/(bh+1)<1.33 and a>40: rr=math.sqrt(a/math.pi); an_=np.linspace(0,2*math.pi,15)[:-1]; S.append((np.c_[cc[0]+rr*np.cos(an_),cc[1]+rr*np.sin(an_)].astype(np.float32),float(a))); continue
        S.append((cv2.boxPoints(((cx-1+x+.5,cy-1+y+.5),(bw+1,bh+1),an)),float(a)))
    print('solids',len(S),round(time.time()-t,1)); pickle.dump((B,S),open('v_build.pkl','wb'))
