import numpy as np
from scipy.ndimage import convolve
def trace(sk):
    """skeleton -> nodes and pixel paths between them"""
    sk=np.pad(sk>0,1); H,W=sk.shape; nb=convolve(sk.astype(np.uint8),np.array([[1,1,1],[1,0,1],[1,1,1]],np.uint8),mode='constant')
    D=[1,-1,W,-W,W+1,W-1,-W+1,-W-1]; flat=sk.ravel(); deg=np.where(flat,nb.ravel(),0)
    # crossing number is a better branch test than the plain neighbour count
    idx=np.nonzero(flat)[0]; ring=[-W-1,-W,-W+1,1,W+1,W,W-1,-1]; R=np.stack([flat[idx+o] for o in ring],1).astype(int); cn=(np.abs(R-np.roll(R,-1,1)).sum(1))//2
    from scipy.ndimage import label
    node=np.zeros(H*W,bool); node[idx[(cn>=3)|(deg[idx]>=4)|(deg[idx]==1)|(deg[idx]==0)]]=True
    lab,n=label(node.reshape(H,W),np.ones((3,3))); lab=lab.ravel()
    ids=np.nonzero(lab)[0]; cnt=np.bincount(lab[ids],minlength=n+1); cx=np.bincount(lab[ids],ids%W,n+1)/np.maximum(cnt,1)-1; cy=np.bincount(lab[ids],ids//W,n+1)/np.maximum(cnt,1)-1
    seen=np.zeros(H*W,bool); paths=[]
    def walk(p,q,a):
        path=[p,q]; seen[q]=True
        while True:
            c=path[-1]; nx=None; end=None
            for d in D:
                r=c+d
                if not flat[r] or r==path[-2]: continue
                if lab[r] and not (lab[r]==a and len(path)<4): end=r; break
                if lab[r] or seen[r]: continue
                if nx is None: nx=r
            if end is not None: path.append(end); return path,lab[end]
            if nx is None: return path,(a if len(path)>6 and any(c+d==p or lab[c+d]==a for d in D) else 0)
            seen[nx]=True; path.append(nx)
    for p in ids:
        for d in D:
            q=p+d
            if flat[q] and not lab[q] and not seen[q]: pt,b=walk(p,q,lab[p]); paths.append((lab[p],b,np.array(pt)))
    for p in idx:   # closed loops with no node
        if not seen[p] and not lab[p]:
            seen[p]=True; path=[p]
            while True:
                nx=[path[-1]+d for d in D if flat[path[-1]+d] and not seen[path[-1]+d]]
                if not nx: break
                seen[nx[0]]=True; path.append(nx[0])
            if len(path)>5: path.append(p); paths.append((-1,-1,np.array(path)))
    return np.c_[cx,cy],[(a,b,np.c_[p%W-1,p//W-1].astype(float)) for a,b,p in paths]
def resample(p,step=2.):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    if d[-1]<1e-6: return p[:1]
    n=max(2,int(round(d[-1]/step))+1); t=np.linspace(0,d[-1],n); return np.stack([np.interp(t,d,p[:,k]) for k in range(p.shape[1])],1)
def smooth(p,sig,closed=False,step=1.5,keep=True):
    """gaussian smoothing by arc length with shrink compensation; open ends stay pinned"""
    from scipy.ndimage import gaussian_filter1d as gf
    q=resample(p,step); s=sig/step
    if closed:
        q=q[:-1]
        if len(q)<6: return p
        s=min(s,len(q)/10); a=gf(q,s,axis=0,mode='wrap'); a=a+(a-gf(a,s,axis=0,mode='wrap')); return np.vstack([a,a[:1]])
    if len(q)<4: return q
    s=min(s,len(q)/5); n=len(q); ext=np.vstack([2*q[0]-q[1:][::-1],q,2*q[-1]-q[:-1][::-1]])
    a=gf(ext,s,axis=0); a=a+(a-gf(a,s,axis=0)); r=a[n-1:2*n-1].copy()
    if keep: r[0]=q[0]; r[-1]=q[-1]
    return r
