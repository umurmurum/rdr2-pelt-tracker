# dotted trails: every printed dash is found, linked to its neighbours by direction, and carried on under printed letters
import pickle,numpy as np,cv2,math
from scipy.spatial import cKDTree
from graph import resample,smooth
def dashes(f):
    n,l,s,c=cv2.connectedComponentsWithStats(f); O=[]
    for i in range(1,n):
        x,y,w,h,a=s[i]
        if not(10<=a<=120 and 5<=max(w,h)<=24): continue
        yy,xx=np.nonzero(l[y:y+h,x:x+w]==i); q=np.c_[xx+x,yy+y].astype(float); m=q.mean(0); e,v=np.linalg.eigh(np.cov(q.T)+1e-6*np.eye(2))
        if 12*e[1]<30 or e[1]/e[0]<2.6: continue
        t=(q-m)@v[:,1]; O.append((m+v[:,1]*t.min(),m+v[:,1]*t.max()))
    return np.array(O)
def link(S,hid=None,rounds=((17,.5),(24,.6),(40,.8),(80,.9))):
    n=len(S); ends=S.reshape(-1,2); nb=np.full(2*n,-1); par=list(range(n)); size=[1]*n
    def r(a):
        while par[a]!=a: a=par[a]
        return a
    out=lambda e:(lambda d:d/np.hypot(*d))(ends[e]-ends[e^1])
    U=np.array([out(e) for e in range(2*n)]); T=cKDTree(ends)
    for k,(R,al) in enumerate(rounds):
        C=[]
        for a,b in T.query_pairs(R):
            if nb[a]>=0 or nb[b]>=0 or a//2==b//2: continue
            d=ends[b]-ends[a]; g=np.hypot(*d)
            if g<.1: continue
            if g>26 and (hid is None or np.mean([hid[int(y),int(x)] for x,y in np.linspace(ends[a],ends[b],12)])<.4): continue
            d=d/g; ca,cb=U[a]@d,-(U[b]@d)
            if min(ca,cb)<al: continue
            if k>=2 and min(size[r(a//2)],size[r(b//2)])<3: continue
            C.append((g*(1+1.5*(2-ca-cb)),a,b))
        for _,a,b in sorted(C):
            if nb[a]>=0 or nb[b]>=0 or r(a//2)==r(b//2): continue
            nb[a]=b; nb[b]=a; p,q=r(a//2),r(b//2); par[p]=q; size[q]+=size[p]
    P=[]; seen=set()
    for e in range(2*n):
        if nb[e]>=0 or e//2 in seen: continue
        L=[]; c=e
        while True:
            seen.add(c//2); L+=[ends[c],ends[c^1]]; 
            if nb[c^1]<0: break
            c=nb[c^1]
        P.append(np.array(L))
    return P

def network(f,hid,roads,skip):
    """-> smooth trails. roads: lines a trail may end on. skip: areas and lines whose dashes mean something else"""
    import shapely
    S=dashes(f); c=shapely.points(S.mean(1)); shapely.prepare(skip); S=S[~shapely.intersects(skip,c)]
    P=[p for p in link(S,hid) if len(p)>=4]; P=[resample(p,2.) for p in P]; R=np.vstack([resample(p,2.) for p in roads]); out=[]
    for it in range(2):
        own=np.concatenate([[-1]*len(R)]+[[i]*len(p) for i,p in enumerate(P)]); X=np.vstack([R]+P); T=cKDTree(X); new=[]; hits=[]
        for i,p in enumerate(P):
            h=0
            for e in(0,-1):
                z=p[e]; v=z-p[min(7,len(p)-1)] if e==0 else z-p[-min(8,len(p))]; v=v/(np.hypot(*v)+1e-9); best=None
                for a in T.query_ball_point(z,75):
                    if own[a]==i: continue
                    d=X[a]-z; g=np.hypot(*d); 
                    if g<2.5: best=(0,a); break
                    k=(d@v)/g
                    if not(g<13 or (g<38 and k>.6) or (g<58 and k>.93) or (k>.85 and np.mean([hid[int(y),int(x)] for x,y in np.linspace(z,X[a],10)])>.4)): continue
                    w=g*(1+.8*(1-k))
                    if best is None or w<best[0]: best=(w,a)
                if best:
                    h+=1
                    if best[0]>0: p=np.vstack([X[best[1]][None],p]) if e==0 else np.vstack([p,X[best[1]][None]])
            new.append(p); hits.append(h)
        P=[p for p,h in zip(new,hits) if h or len(p)>28]
    return [smooth(p,5.,step=2.) if len(p)>5 else p for p in P]

def single(trails,roads):
    """cut the parts of a trail that run on top of a road or a longer trail: two sets of dashes on one line look solid"""
    done=[resample(p,2.) for p in roads]; out=[]
    for p in sorted(trails,key=lambda p:-np.hypot(*np.diff(p,axis=0).T).sum()):
        p=resample(np.asarray(p,float),2.); near=cKDTree(np.vstack(done)).query(p,distance_upper_bound=4.5)[0]<4.5
        cut=np.zeros(len(p),bool); i=0
        while i<len(p):
            j=i
            while j<len(p) and near[j]==near[i]: j+=1
            if near[i] and j-i>=8: cut[i+(i>0):j-(j<len(p))]=True
            i=j
        i=0
        while i<len(p):
            j=i
            while j<len(p) and cut[j]==cut[i]: j+=1
            if not cut[i] and j-i>=5: out.append(p[i:j]); done.append(p[i:j])
            i=j
    return out
