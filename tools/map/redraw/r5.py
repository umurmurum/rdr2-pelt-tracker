import numpy as np,cv2,pickle,time,math,shapely
from scipy.spatial import cKDTree
from shapely.geometry import Polygon,LineString,Point
from r4 import roads,thin,trails,dash,rest,RT,W,C,CITY,smooth,frac,city,H,Wd
from city import MAJOR,RING,PIER,u
from graph import *
t=time.time(); B,Sx=pickle.load(open('v_build.pkl','rb')); SUB=[(4495,2525,4665,2665),(5140,1455,5255,1520),(5762,1150,5900,1345),(5020,2740,5215,2830)]
def insub(p): c=np.asarray(p).mean(0); return any(a<=c[0]<=x and b<=c[1]<=y for a,b,x,y in SUB)
wat=np.zeros((H,Wd),np.uint8); cv2.fillPoly(wat,[np.round(r).astype(np.int32) for r in W],1)
bmask=np.zeros((H,Wd),np.uint8); cv2.fillPoly(bmask,[np.round(b[0]).astype(np.int32) for b in B+Sx],1); bmask=cv2.dilate(bmask,np.ones((5,5),np.uint8))
ln=lambda p:float(np.hypot(*np.diff(p,axis=0).T).sum())
ALL=[q for (k,n),(q,r,_) in RT.items() if k=='rail']
ev=np.load('ev.npy',mmap_mode='r'); CP=Polygon([(8478,4900),(8478,4752),(8560,4700),(8778,4690),(9010,4694),(9062,4860),(9050,5060),(8960,5160),(8430,5190),(8420,5050),(8420,5016),(8520,5030),(8520,4960)])
shore=np.zeros((H,Wd),np.uint8); cv2.polylines(shore,[np.round(z).astype(np.int32) for z in W],True,1,21)
def wet(p):
    q=p.astype(int)[::3]; return np.mean([np.percentile(ev[max(0,y-4):y+5,max(0,x-4):x+5],80)>150 for x,y in q])
R0=[]
for c in roads:
    g=LineString(c['p']) if len(c['p'])>1 else None
    if g is None or not g.intersects(CP): R0.append(c); continue
    d=g.difference(CP)
    for z in (d.geoms if hasattr(d,'geoms') else [d]):
        if z.length>14: R0.append({**c,'p':np.array(z.coords),'L':z.length,'closed':False})
R=[c for c in R0 if not(c['closed'] and c['L']<130) and not(c['L']<190 and frac(shore,c['p'])>.6 and (c['p'].mean(0)[0]>6800)) and not insub(c['p']) and not(c['L']<110 and frac(bmask,c['p'])>.35)]
# --- keep only strokes that join the network, or are long enough to stand alone
def ends(p): return (p[0],p[-1])
while True:
    pts=[];own=[]
    for i,c in enumerate(R): q=resample(c['p'],4.); pts.append(q); own+=[i]*len(q)
    for q in ALL: q=resample(q,4.); pts.append(q); own+=[-1]*len(q)
    T=cKDTree(np.vstack(pts)); own=np.array(own); keep=[]
    for i,c in enumerate(R):
        if c['closed'] and c['L']>120: keep.append(c); continue
        con=[any(own[k]!=i for k in T.query_ball_point(e,16)) for e in ends(c['p'])]; wt=frac(wat,c['p']); L=c['L']
        if not any(con) and (L<170 or wt>.5): continue
        if not all(con) and (L<30 or (wt>.6 and L<150)): continue
        keep.append(c)
    if len(keep)==len(R): break
    R=keep
print('network',len(R))
# --- smooth, then join loose ends
lines=[dict(p=smooth(c['p']+.5,6.5,c['closed']),r=c['r'],closed=c['closed']) for c in R]
rails=[smooth(q+.5,11) for q in ALL]
def tang(p,e,k=10): q=p if e==0 else p[::-1]; v=q[0]-q[min(k,len(q)-1)]; return v/(np.hypot(*v)+1e-9)
J=0
for rnd in range(2):
    pts=[];own=[]
    for i,c in enumerate(lines): pts.append(c['p']); own+=[(i,k) for k in range(len(c['p']))]
    T=cKDTree(np.vstack(pts)); P=np.vstack(pts); free=[]
    for i,c in enumerate(lines):
        if c['closed']: continue
        for e in (0,1):
            z=c['p'][0 if e==0 else -1]; near=[k for k in T.query_ball_point(z,17) if own[k][0]!=i]
            if near:
                k=min(near,key=lambda k:np.hypot(*(P[k]-z))); d=np.hypot(*(P[k]-z))
                if d>.4: c['p']=np.vstack([P[k][None],c['p']]) if e==0 else np.vstack([c['p'],P[k][None]])
            else: free.append((i,e,z,tang(c['p'],e)))
    cand=[]
    for x in range(len(free)):
        i,e,z,v=free[x]
        for y in range(x+1,len(free)):
            j,g,w,uu=free[y]
            if i==j: continue
            d=w-z; L=np.hypot(*d)
            if L>75: continue
            n=d/L
            if v@n>.72 and -(uu@n)>.72: cand.append((L,x,y))
        for k in T.query_ball_point(z,46):
            j=own[k][0]
            if j==i: continue
            d=P[k]-z; L=np.hypot(*d)
            if v@(d/L)>.93: cand.append((L*1.4+8,x,(j,k)))
    used=set()
    for L,x,y in sorted(cand,key=lambda a:a[0]):
        if x in used or (isinstance(y,int) and y in used): continue
        i,e,z,v=free[x]; used.add(x); w=free[y][2] if isinstance(y,int) else P[y[1]]
        if isinstance(y,int): used.add(y)
        k=np.hypot(*(w-z))*.35; uu=free[y][3] if isinstance(y,int) else None; a=np.linspace(0,1,12)[1:,None]; p1=z+v*k; p2=w+uu*k if uu is not None else w-(w-z)*.3
        bz=(1-a)**3*z+3*(1-a)**2*a*p1+3*(1-a)*a*a*p2+a**3*w; c=lines[i]; c['p']=np.vstack([bz[::-1],c['p']]) if e==0 else np.vstack([c['p'],bz]); J+=1
print('gaps closed',J)
out={k:[] for k in('major','minor','track','trail','rail','state','county','dry')}
for c in lines: out['major' if c['r']>=2.5 else 'minor'].append(c['p'])
for q in MAJOR: out['major'].append(smooth(resample(np.array(q),2.),3.,step=1.5))
for q in rails: out['rail'].append(q)
for (k,n),(q,r,_) in RT.items():
    if k=='border': out['state' if r>4.8 else 'county'].append(smooth(q+.5,10))
for c in thin:
    p=c['p']
    if c['closed'] or c['L']<48 or frac(city,p)>.05 or insub(p) or frac(bmask,p)>.3 or frac(wat,p)>.3: continue
    e=p[-1]-p[0]
    if np.hypot(*e)<.25*c['L'] and c['L']<220: continue
    if wet(p)>.45: continue
    out['track'].append(smooth(p+.5,6))
# --- trails: join pieces end to end, across lettering too
TR=[smooth(q+.5,7) for q in trails if frac(city,q)<.1 and not insub(q)]
for rnd in range(3):
    E=[(i,e,(p[0] if e==0 else p[-1]),tang(p,e,12)) for i,p in enumerate(TR) for e in(0,1)]; T=cKDTree([x[2] for x in E]); cand=[]
    for a,(i,e,z,v) in enumerate(E):
        for b in T.query_ball_point(z,62):
            if b<=a or E[b][0]==i: continue
            d=E[b][2]-z; L=np.hypot(*d)+1e-6; n=d/L; s1,s2=v@n,-(E[b][3]@n)
            if L<9 or (s1>.6 and s2>.6): cand.append((L*(1+2*(2-s1-s2)),a,b))
    used=set();mer={}
    for _,a,b in sorted(cand):
        i,j=E[a][0],E[b][0]
        if i in used or j in used: continue
        used|={i,j}; p=TR[i] if E[a][1]==1 else TR[i][::-1]; q=TR[j] if E[b][1]==0 else TR[j][::-1]; mer[i]=smooth(np.vstack([p,q]),7); mer[j]=None
    if not mer: break
    TR=[mer.get(i,p) for i,p in enumerate(TR)]; TR=[p for p in TR if p is not None]
allp=np.vstack([resample(p,4.) for k in('major','minor','track') for p in out[k]]+[resample(p,4.) for p in TR]); T=cKDTree(allp)
for p in TR:
    if ln(p)<52: continue
    for e in(0,1):
        z=p[0] if e==0 else p[-1]; v=tang(p,e,12); k=[k for k in T.query_ball_point(z,34) if v@((allp[k]-z)/(np.hypot(*(allp[k]-z))+1e-6))>.8 and np.hypot(*(allp[k]-z))>2]
        if k: w=allp[min(k,key=lambda k:np.hypot(*(allp[k]-z)))]; p=np.vstack([w[None],p]) if e==0 else np.vstack([p,w[None]])
    out['trail'].append(p)
out['dry']=[smooth(resample(np.array(q,float),3.),9) for q in ([(7574,3573),(7560,3582),(7530,3586),(7501,3583),(7472,3604),(7480,3625),(7491,3646),(7470,3655),(7455,3642),(7432,3632),(7415,3652),(7415,3689),(7390,3690),(7366,3679),(7332,3689),(7306,3718),(7303,3765),(7319,3798),(7352,3808),(7385,3815),(7403,3845),(7403,3868),(7385,3886),(7345,3884),(7307,3895),(7283,3931),(7260,3962),(7233,4017),(7205,4043),(7173,4048),(7159,4070),(7163,4093),(7143,4117)],)]
# --- buildings
u8=lambda *q:[(8420+x/2.8,4600+y/2.8) for x,y in q]
rect=lambda x0,y0,x1,y1:u8((x0,y0),(x1,y0),(x1,y1),(x0,y1))
def oct_(x,y,r,n=16): return u8(*[(x+r*math.cos(a),y+r*math.sin(a)) for a in np.linspace(0,2*math.pi,n+1)[:-1]+math.pi/n])
HAND=[oct_(390,458,46,8),oct_(390,246,20),u8((508,440),(537,440),(537,488),(560,498),(560,522),(537,530),(533,545),(516,545),(512,530),(496,522),(496,498),(508,488)),rect(672,702,735,745),rect(672,745,735,800),rect(772,712,880,760),rect(560,742,614,800),rect(425,745,545,752)[:0],
rect(972,806,1008,846),u8((965,870),(1010,862),(1036,905),(975,930)),u8((1198,700),(1238,700),(1245,760),(1200,770)),u8((1205,790),(1250,790),(1240,850),(1205,850)),u8((1330,770),(1385,800),(1370,855),(1310,840)),u8((1262,810),(1300,820),(1290,860),(1255,860)),u8((1456,716),(1576,716),(1576,775),(1456,775)),u8((1415,905),(1475,850),(1545,895),(1488,960)),
u8((1062,1105),(1120,1050),(1150,1085),(1092,1140)),u8((1150,925),(1180,908),(1212,1000),(1180,1010)),u8((680,1132),(805,1128),(822,1146),(805,1170),(675,1172)),rect(778,1206,800,1240),rect(190,834,236,850),rect(1200,940,1200,940)[:0],u8((990,1130),(1010,1112),(1040,1150),(1020,1168)),rect(858,430,886,545),rect(800,1340,812,1352)[:0]]
HAND=[np.array(h) for h in HAND if len(h)>2]
SL=shapely.union_all([LineString(q) for q in MAJOR]); sb=SL.buffer(2.6); bl=[]; RN=shapely.union_all([LineString(p) for k in('major','minor','track') for p in out[k]]).buffer(5.5); BD=shapely.union_all([LineString(p) for k in('state','county') for p in out[k]]).buffer(17); DY=LineString(out['dry'][0]).buffer(22); WU=shapely.union_all([Polygon(z).buffer(0) for z in W[:0]]) if False else None
pier=[np.array(p) for p in PIER]; PU=shapely.union_all([Polygon(p) for p in pier]).buffer(0)
for b,a,isc,sol in B:
    g=Polygon(b).buffer(0)
    if insub(b): continue
    ov=g.exterior.intersection(RN).length/max(1,g.length)
    if ov>(.5 if a>420 else .8) or g.intersects(BD) or g.intersects(DY): continue
    if not isc and sol<.86 and frac(shore,b)>.3: continue
    if any(math.hypot(b.mean(0)[0]-z[0],b.mean(0)[1]-z[1])<q+7 for z,q in RING): continue
    if isc:
        if g.intersection(SL).length>4: continue
        (cx,cy),(bw,bh),_=cv2.minAreaRect(b.astype(np.float32)); 
        if min(bw,bh)<4.2 or (min(bw,bh)<9 and max(bw,bh)>42): continue
        if 8800<cx<8920 and 4715<cy<4782: continue
        if g.intersection(PU).area>.1*g.area and g.area>.55*PU.intersection(g.buffer(3)).area: continue
        g=g.difference(sb)
        if g.geom_type!='Polygon' or g.area<16: continue
    bl.append(np.array(g.exterior.coords)[:-1])
bl+=HAND
for p,a in Sx:
    c=p.mean(0)
    if insub(p) or a<30 or BD.contains(Point(*c)) or DY.contains(Point(*c)): continue
    if cv2.pointPolygonTest(np.array(CITY,np.float32),(float(c[0]),float(c[1])),False)>0 and 8800<c[0]<8920 and 4715<c[1]<4782: continue
    bl.append(p)
# solids and outlines of the same house: keep the larger; clear roads and rails that a footprint would touch
bl.sort(key=lambda b:-Polygon(b).area); G=[Polygon(b).buffer(0) for b in bl]; tr=shapely.STRtree(G); ok=[]; gone=set()
for i,g in enumerate(G):
    if i in gone or g.is_empty: continue
    for j in tr.query(g):
        if j>i and G[j].intersection(g).area>.25*G[j].area: gone.add(j)
    ok.append(i)
mask=np.zeros((H,Wd),np.uint8); cv2.polylines(mask,[np.round(p).astype(np.int32) for k in('major','rail') for p in out[k]],False,1,5); cv2.polylines(mask,[np.round(p).astype(np.int32) for p in out['minor']],False,1,3)
F=[]
for i in ok:
    b=bl[i]; m=np.zeros((60,60),np.uint8); c=b.mean(0); 
    if G[i].area<900:
        x0,y0=int(c[0])-30,int(c[1])-30; cv2.fillPoly(m,[np.round(b-(x0,y0)).astype(np.int32)],1); ov=(m&mask[y0:y0+60,x0:x0+60]).sum()/max(1,m.sum())
        if ov>.3: continue
    F.append(b)
# cemetery: fenced plot with tidy rows
cem=np.array(u8((1088,352),(1282,352),(1300,328),(1388,328),(1388,482),(1350,494),(1108,516),(1096,480),(1073,380))); cp=Polygon(cem).buffer(-4.5); grave=[]
for y in np.arange(4712,4790,6.2):
    for x in np.arange(8800,8920,5.2):
        if cp.contains(Point(x,y)) and abs(x-8857)>3.4 and abs(y-4746)>3.6: grave.append(np.array([(x-1.1,y-1.8),(x+1.1,y-1.8),(x+1.1,y+1.8),(x-1.1,y+1.8)]))
print({k:(len(v),int(sum(map(ln,v)))) for k,v in out.items()},'buildings',len(F),'graves',len(grave),round(time.time()-t,1))
pickle.dump(dict(lines=out,build=F,pier=pier,cem=cem,grave=grave,ring=RING,water=W),open('v_all.pkl','wb'))
