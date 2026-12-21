import numpy as np,cv2,pickle,time,math,collections
from graph import *
t=time.time(); nodes,P=pickle.load(open('v_graph.pkl','rb'))
nodes=nodes.copy(); N=len(nodes); uf=list(range(N))
def fd(i):
    while uf[i]!=i: uf[i]=uf[uf[i]]; i=uf[i]
    return i
def deg():
    d=collections.Counter()
    for q in P:
        if q['a']>0: d[fd(q['a'])]+=1
        if q['b']>0: d[fd(q['b'])]+=1
    return d
for it in range(3):
    d=deg(); keep=[]
    for q in P:
        a,b=(fd(q['a']) if q['a']>0 else q['a']),(fd(q['b']) if q['b']>0 else q['b'])
        if a>0 and b>0 and a!=b and d[a]>2 and d[b]>2 and q['L']<max(7,1.9*q['r']):
            uf[b]=a; nodes[a]=(nodes[a]+nodes[b])/2; continue
        if a==b and a>0 and q['L']<14: continue
        spur=(a>0 and b>0 and min(d[a],d[b])==1 and max(d[a],d[b])>2) or (a==0) != (b==0)
        if spur and q['L']<max(9,2.6*q['r']+3): continue
        keep.append(q)
    P=keep
inc=collections.defaultdict(list)
def ang(p,e,k=9):
    q=p if e==0 else p[::-1]; i=min(len(q)-1,k); s=min(2,i-1) if i>1 else 0; v=q[i]-q[s]; return v/(np.hypot(*v)+1e-9)
for i,q in enumerate(P):
    for e,k in((0,'a'),(1,'b')):
        if q[k]>0: inc[fd(q[k])].append((i,e))
link={}
for n,L in inc.items():
    c=[]
    for x in range(len(L)):
        for y in range(x+1,len(L)):
            (i,e),(j,g)=L[x],L[y]
            if i==j: continue
            u,v=ang(P[i]['p'],e),ang(P[j]['p'],g); co=-(u@v); r1,r2=P[i]['r'],P[j]['r']; ra=max(r1,r2)/max(.5,min(r1,r2))
            if len(L)==2 and ra<1.7 and co>-.2: c.append((-9+ra,x,y))
            elif co>.72 and ra<1.42: c.append(((1-co)*3+(ra-1)*1.6-min(P[i]['L'],P[j]['L'],60)/200,x,y))
    used=set()
    for _,x,y in sorted(c):
        if x in used or y in used: continue
        used|={x,y}; link[L[x]]=L[y]; link[L[y]]=L[x]
seen=set(); C=[]
for i in range(len(P)):
    if i in seen: continue
    # walk to one end
    cur=(i,0); g=0
    while cur in link and g<9999:
        o=link[cur]; cur=(o[0],1-o[1]); g+=1
        if cur[0]==i: break
    path=[]; k,e=cur; closed=False; first=k
    while True:
        seen.add(k); path.append((k,e)); o=link.get((k,1-e))
        if o is None: break
        if o[0]==first or o[0] in [z[0] for z in path[-3:]] or o[0] in seen: closed=o[0]==first; break
        k,e=o
    pts=[]; rs=[]; W=0; D=0
    for z,(k,e) in enumerate(path):
        q=P[k]; p=q['p'] if e==0 else q['p'][::-1]; tr=3 if len(p)>10 else 0
        if z>0: p=p[tr:]
        if z<len(path)-1 or closed: p=p[:len(p)-tr]
        pts.append(p); rs.append((q['r'],q['L'])); W+=q['r']*q['L']; D+=q['d']*q['L']
    L=sum(x[1] for x in rs); k0,e0=path[0]; k1,e1=path[-1]
    na=P[k0]['a' if e0==0 else 'b']; nb=P[k1]['b' if e1==0 else 'a']
    if closed: pts.append(pts[0][:1])
    C.append(dict(p=np.vstack(pts),r=W/max(L,1e-6),d=D/max(L,1e-6),L=L,closed=closed,na=fd(na) if na>0 else 0,nb=fd(nb) if nb>0 else 0,rs=rs))
pickle.dump((nodes,C),open('v_chain.pkl','wb')); print('chains',len(C),round(time.time()-t,1))
R=np.array([c['r'] for c in C]); L=np.array([c['L'] for c in C]); D=np.array([c['d'] for c in C])
for lo,hi in((0,1.3),(1.3,1.6),(1.6,1.95),(1.95,2.55),(2.55,3.4),(3.4,4.6),(4.6,9)): m=(R>=lo)&(R<hi); print(lo,hi,m.sum(),'len',int(L[m].sum()),'long>60',(L[m]>60).sum(),'dots',round(float((D[m]*L[m]).sum()/max(1,L[m].sum())),3))
im=np.full((3766,4000,3),(214,232,242),np.uint8); rng=np.random.default_rng(3)
def cls(c):
    if c['r']>3.3 and c['L']>70 and c['d']>.05: return (0,0,0)
    if c['r']>3.0: return (200,40,200)
    if c['r']>2.5: return (40,40,230)
    if c['r']>1.9: return (30,130,230)
    if c['r']>1.6: return (60,170,60)
    return (220,150,60)
for c in C:
    if c['L']<3: continue
    cv2.polylines(im,[np.round(c['p']*.4*16).astype(np.int32)],False,cls(c),2 if c['r']>1.9 else 1,cv2.LINE_AA,4)
cv2.imwrite('chn_a.png',im[250:2000,1350:3300]); cv2.imwrite('chn_b.png',im[1000:2600,2300:4000]); cv2.imwrite('chn_c.png',im[2100:3150,0:2200])
