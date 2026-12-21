import numpy as np,pickle,shapely,math
from shapely.geometry import Polygon,LineString,Point
from graph import *; import towns as TW
D=pickle.load(open('v_all.pkl','rb')); L=D['lines']; ln=lambda p:float(np.hypot(*np.diff(p,axis=0).T).sum())
CP=[(Polygon(p).buffer(0),w) for p,w in TW.CUT]; rcut=shapely.union_all([p for p,w in CP if 'r' in w]); tcut=shapely.union_all([p for p,w in CP if 't' in w]); bcut=shapely.union_all([p for p,w in CP if 'b' in w])
def cut(ps,z,mn):
    o=[]
    for p in ps:
        g=LineString(p)
        if not g.intersects(z): o.append(p); continue
        d=g.difference(z)
        for q in (d.geoms if hasattr(d,'geoms') else [d]):
            if q.length>mn: o.append(np.array(q.coords))
    return o
for k in('major','minor','track'): L[k]=cut(L[k],rcut,12)
L['trail']=cut(L['trail'],tcut,25)
# marks left floating in open water (boats)
wa=[Polygon(r).buffer(0) for r in D['water']]; wu=shapely.Polygon()
for a in sorted(wa,key=lambda a:-a.area): wu=wu.symmetric_difference(a)
import os; MORE=pickle.load(open('v_more.pkl','rb')) if os.path.exists('v_more.pkl') else dict(water=[],drop=[])   # w4.py makes it from this script's first result
# border dashes, islets and creek marks that looked like buildings
OTHER=[(4691,5065),(4705,5078),(1504,6948),(9675,5076),(8209,5225),(4690,5896),(4427,3220),(4375,3224),(4390,3228),(4615,3385),(4621,3404),(7490,3213),(5668,4176)]
MORE['drop']=MORE['drop']+OTHER
L['dry']=L['dry']+[smooth(resample(np.array(q,float),2.),4.) for q in [[(4349,3206),(4367,3219),(4389,3230),(4428,3219),(4450,3237),(4463,3258)]]]
for S in MORE['water']:   # Lake Isabella, ponds and swamp channels
    a=Polygon(S[0]).buffer(0)
    for q in S[1:]: a=a.difference(Polygon(q).buffer(0))
    wu=wu.union(a)
# RIVERFIX: the loop on Little Creek River, and two places where a river was cut
chan=lambda q,w:LineString(smooth(resample(np.array(q,float),2.),3.,step=1.5)).buffer(w)
wu=wu.difference(Polygon([(4645,3235),(4700,3235),(4775,3270),(4775,3326),(4740,3326),(4740,3350),(4660,3350)])).difference(shapely.box(4538,3203,4570,3224))
wu=wu.union(chan([(4638,3259),(4648,3252),(4657,3249),(4665,3255),(4670,3266),(4680,3272),(4696,3273),(4713,3277),(4719,3288),(4714,3298),(4704,3298),(4694,3290),(4685,3292),(4679,3303),(4680,3321),(4691,3333),(4707,3336),(4722,3328),(4727,3313),(4730,3297),(4742,3286),(4751,3292),(4756,3303),(4752,3315),(4752,3326),(4759,3340)],3.9))
wu=wu.union(chan([(6734,2219),(6722,2232),(6711,2247)],7)).union(chan([(4460,4606),(4473,4619)],4))
# BRIDGES: water carries on under a bridge
wu=shapely.union_all([wu,chan([(4742,5855),(4741,5875),(4738,5890),(4736,5912)],8),chan([(8716,4046),(8727,4057),(8740,4066),(8756,4074)],9),Polygon([(8785,4056),(8822,4058),(8822,4098),(8785,4100)]),chan([(4453,4586),(4461,4600),(4469,4616),(4477,4632)],6.5)])
for b in[(8690,4025,8840,4115),(4700,5840,4770,5925)]:   # soften the corners of these patches only
    k=shapely.box(*b); t=wu.intersection(k.buffer(30)).buffer(5).buffer(-10).buffer(5); wu=wu.difference(k).union(t.intersection(k).buffer(.05))
D['water']=[np.array(q.coords)[:-1] for a in (wu.geoms if wu.geom_type=='MultiPolygon' else [wu]) for q in (a.exterior,*a.interiors) if Polygon(q).area>60]
D['build']=[b for b in D['build'] if not any(math.hypot(np.mean(np.asarray(b)[:,0])-c[0],np.mean(np.asarray(b)[:,1])-c[1])<8 for c in MORE['drop'])]
for k in L: L[k]=[p for p in L[k] if not(np.abs(p[:,0]-6349).max()<9 and 3700<p[:,1].min() and p[:,1].max()<3830)]   # survey cross
shapely.prepare(wu)
for k in('major','minor','track'): L[k]=[p for p in L[k] if not(ln(p)<220 and LineString(p).intersection(wu).length>.6*ln(p))]
hs=lambda q,s=3.:smooth(resample(np.array(q,float),2.),s,step=1.5)
L['major']+=[hs(q) for q in TW.MAJOR]; L['minor']+=[hs(q) for q in TW.MINOR]; L['track']+=[hs(q,1.5) for q in TW.TRACK]; L['trail']+=[hs(q,4.) for q in TW.TRAIL]
L['minor'].append(hs([(4722,5896),(4734,5894),(4744,5897),(4754,5905),(4766,5916),(4777,5920),(4785,5914),(4788,5900),(4788,5876)],2.5))
# roads that end a few pixels short of another road get joined to it
allr=[(k,i) for k in('major','minor') for i in range(len(L[k]))]; pts=np.vstack([resample(L[k][i],3.) for k,i in allr]); own=np.concatenate([[j]*len(resample(L[k][i],3.)) for j,(k,i) in enumerate(allr)])
from scipy.spatial import cKDTree
t=cKDTree(pts); nj=0
for j,(k,i) in enumerate(allr):
    for e in(0,1):
        p=L[k][i]; z=p[0] if e==0 else p[-1]; n=[a for a in t.query_ball_point(z,15) if own[a]!=j]
        if not n: continue
        a=min(n,key=lambda a:np.hypot(*(pts[a]-z))); d=np.hypot(*(pts[a]-z))
        if d>1.: L[k][i]=np.vstack([pts[a][None],p]) if e==0 else np.vstack([p,pts[a][None]]); nj+=1
# close the last gaps: a road that points straight at another one a short way ahead
A=[(k,p) for k in('major','minor','rail') for p in L[k]]; P=[resample(p,2.) for _,p in A]; ow=np.concatenate([[i]*len(p) for i,p in enumerate(P)]); X=np.vstack(P); t2=cKDTree(X); ng=0
for i,(k,p) in enumerate(A):
    if k=='rail' or np.hypot(*(p[0]-p[-1]))<3: continue
    for e in(0,-1):
        z=p[e]; v=p[0]-p[min(8,len(p)-1)] if e==0 else p[-1]-p[-min(9,len(p))]; v=v/(np.hypot(*v)+1e-9); o=[a for a in t2.query_ball_point(z,27) if ow[a]!=i]
        if not o or min(np.hypot(*(X[a]-z)) for a in o)<2: continue
        q=[a for a in o if (X[a]-z)@v>.85*np.hypot(*(X[a]-z))]
        if q and not any(math.hypot(z[0]-c[0],z[1]-c[1])<30 for c,_ in D['ring']): L[k].append(np.array([z,X[min(q,key=lambda a:np.hypot(*(X[a]-z)))]])); ng+=1
print('gaps closed',ng)
# one line where two meet end to end, smoothed across the joint
nm=0
for k in('major','minor'):
    go=True
    while go:
        go=False; ends=np.array([p[e] for q in('major','minor','rail') for p in L[q] for e in(0,-1)]); et=cKDTree(ends); mine=[(i,e) for i,p in enumerate(L[k]) for e in(0,-1)]; mt=cKDTree(np.array([L[k][i][e] for i,e in mine])); used=set(); new=[]
        body=np.vstack([p[6:-6] for q in('major','minor') for p in L[q] if len(p)>14]); bt=cKDTree(body)
        for a,(i,e) in enumerate(mine):
            z=L[k][i][e]; near=[b for b in mt.query_ball_point(z,4.5) if mine[b][0]!=i]
            if i in used or len(near)!=1 or len(et.query_ball_point(z,7))!=2 or mine[near[0]][0] in used: continue
            j,f=mine[near[0]]; P=L[k][i] if e==-1 else L[k][i][::-1]; Q=L[k][j] if f==0 else L[k][j][::-1]
            if len(P)<4 or len(Q)<4: continue
            va=P[-1]-P[max(-9,-len(P))]; vb=Q[min(8,len(Q)-1)]-Q[0]
            if va@vb<.35*np.hypot(*va)*np.hypot(*vb): continue
            m=resample(np.vstack([P[:-3],Q[3:]]),2.); c=len(resample(P[:-3],2.)); s=smooth(m,5.,step=1.5) if len(m)>8 else m
            new.append(s); used|={i,j}; nm+=1; go=True
        L[k]=[p for i,p in enumerate(L[k]) if i not in used]+new
print('joints smoothed',nm)
# dotted trails, rebuilt from the printed dashes
import trails
dry=shapely.union_all([LineString(p) for p in L['dry']]).buffer(14); hand=shapely.union_all([LineString(q) for q in TW.TRAIL]).buffer(9)
sd=Polygon([(8440,4640),(9020,4640),(9120,5000),(9000,5230),(8400,5230)]); bl=shapely.union_all([Polygon(b).buffer(2) for b in D['build']])
old=L['trail']; hid=(np.load('erase.npy')>0); F6=(np.load('f.npy')>0).astype(np.uint8)
fort=shapely.box(6638,2368,6696,2424); near=lambda p,q:shapely.union_all([LineString(a) for a in q]).buffer(10)
net=trails.network(F6,hid,[p for k in('major','minor','track','rail') for p in L[k]]+[np.array(q,float) for q in TW.TRAIL],shapely.union_all([dry,hand,sd,bl,tcut,fort]))
cov=near(None,net); keep=[]
for p in old:
    g=LineString(p).difference(cov)
    for h in (g.geoms if hasattr(g,'geoms') else [g]):
        if not h.is_empty and h.length>30: keep.append(np.array(h.coords))
L['trail']=net+keep; print('trails',len(old),'->',len(net),'+',len(keep),'length',round(sum(map(ln,old))),'->',round(sum(map(ln,L['trail']))))
# buildings: a road never runs through one
RN=shapely.union_all([LineString(p) for k in('major','minor','rail') for p in L[k]]); shapely.prepare(RN); RB=RN.buffer(6.5); hand=[np.array(b) for b in TW.BUILD]; HU=shapely.union_all([Polygon(b).buffer(2) for b in hand]+[Polygon(p) for p in TW.PIER]); out=[]; drop=0
for b in D['build']:
    g=Polygon(b).buffer(0)
    if g.is_empty: continue
    if bcut.contains(g.centroid) or g.intersection(HU).area>.25*g.area: drop+=1; continue
    q=g.buffer(-1.2); near=g.exterior.intersection(RB).length/g.exterior.length; hull=g.area/g.convex_hull.area; cx,cy=g.centroid.coords[0]
    if len(b)==3 or (g.area>330 and near>.42 and not(8440<cx<9070 and 4690<cy<5190)) or near>.8 or (hull<.72 and cx>8280 and g.distance(wu.boundary)<40 and not(8440<cx<9070 and 4690<cy<5060)): drop+=1; continue
    if not q.is_empty and q.intersection(RN).length>.35*math.sqrt(g.area): drop+=1; continue
    if g.area<900 and g.intersection(wu).area>.6*g.area: drop+=1; continue
    out.append(b)
def tepee(b):
    c=np.asarray(b).mean(0)
    if not(6700<c[0]<6880 and 1600<c[1]<1800) or Polygon(b).area>95: return b
    return np.array([(c[0]+3.6*math.cos(a),c[1]+3.6*math.sin(a)) for a in np.linspace(0,2*math.pi,17)[:-1]])
D['build']=[tepee(b) for b in out]+hand; D['pier']=D['pier']+[np.array(p) for p in TW.PIER]
# stations: the round marks on the railway
f=np.load('fdt.npy',mmap_mode='r'); st=[]
for q in L['rail']:
    s=resample(q,2.); v=np.array([f[max(0,int(y)-6):int(y)+7,max(0,int(x)-6):int(x)+7].max() for x,y in s]); i=0
    while i<len(v):
        if v[i]>7.2:
            j=i
            while j<len(v) and v[j]>7.2: j+=1
            pk=np.nonzero(v[i:j]>.97*v[i:j].max())[0]; k=i+int((pk[0]+pk[-1])//2); st.append((*s[k].round(),round(float(v[k]),1))); i=j
        i+=1
print({k:len(v) for k,v in L.items()},'joined',nj,'buildings',len(D['build']),'dropped',drop); 
# keep the real stations: a round mark about 10 px in radius (junctions and lettering read smaller), one per place
SX=[(5347,4307),(5153,3389),(6890,2205),(9012,3184),(8867,5105),(7480,4973),(6047,4084),(6196,3196),(6795,3169),(7758,3358),(9078,2573),(1539,6970),(2354,6605),(2906,6133),(4046,5980)]
D['station']=[min(((a,b) for a,b,_ in st),key=lambda q:math.hypot(q[0]-s[0],q[1]-s[1])) for s in SX]
# tidy blocks: crowded places redrawn as plain footprints
class MP:
    def __init__(s,q): s.q=Polygon(q)
    def contains_point(s,c): return s.q.contains(shapely.Point(*c))
def block(q,cells):   # q: street corners tl,tr,br,bl; cells in 0..1 across and down
    q=np.array(q,float); f=lambda u,v:(1-v)*((1-u)*q[0]+u*q[1])+v*((1-u)*q[3]+u*q[2]); return [np.array([f(a,b),f(c,b),f(c,d),f(a,d)]) for a,b,c,d in cells]
R=lambda x0,y0,x1,y1:np.array([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],float)
TIDY=[([(8850,4789),(8928,4786),(8940,4848),(8850,4814)],[R(8855,4794,8878,4807),R(8882,4793,8905,4804),R(8909,4793,8924,4806),np.array([(8882,4808),(8903,4808),(8903,4824),(8882,4816)],float),np.array([(8907,4810),(8926,4810),(8930,4834),(8907,4826)],float)]),
 ([(8929,4765),(8976,4754),(8989,4847),(8941,4852)],block([(8929,4765),(8976,4754),(8989,4847),(8941,4852)],[(.18,.11,.47,.25),(.54,.11,.83,.25),(.18,.31,.42,.50),(.49,.31,.83,.43),(.49,.49,.83,.61),(.18,.56,.42,.72),(.49,.67,.83,.76),(.18,.78,.42,.89),(.49,.81,.83,.89)])),
 ([(8440,5071),(8580,5071),(8580,5153),(8440,5153)],[R(8447,5075,8486,5091),R(8447,5095,8475,5113),R(8491,5098,8512,5112),R(8518,5097,8541,5107),R(8446,5130,8483,5147),R(8497,5131,8526,5147),R(8532,5131,8550,5139)]),
 ([(8985,2468),(9060,2468),(9060,2503),(8985,2503)],[np.array([(8993,2470),(9052,2492),(9049,2500),(8990,2478)],float)])]
for q,new in TIDY:
    q=MP(q); D['build']=[b for b in D['build'] if not q.contains_point(np.asarray(b,float).mean(0))]+new
# Gaptooth Breach: the mine track's double mark is just one road
g=[i for i,p in enumerate(L['minor']) if np.hypot(*(p[-1]-(837,6627)))<4 or np.hypot(*(p[0]-(837,6627)))<4]
L['minor']=[p for i,p in enumerate(L['minor']) if i in g or not(len(p)<40 and np.hypot(*(p[0]-(821,6624)))<4 and np.hypot(*(p[-1]-(846,6644)))<4)]
for i in g:
    p=L['minor'][i]
    if len(p)>100: p=p if np.hypot(*(p[-1]-(837,6627)))<4 else p[::-1]; p=p[np.hypot(*(p-(832,6622)).T)>16]; L['minor'][i]=smooth(np.vstack([p,[(832,6629),(846,6644)]]),4.)
# the two railways north of Saint Denis run side by side, then merge
for i,p in enumerate(L['rail']):
    k=np.where(np.hypot(*(p-(8804,4104)).T)<14)[0]
    if not len(k): continue
    if len(p)-k[-1]<4 or k[0]<4:
        q=p if len(p)-k[-1]<4 else p[::-1]; m=np.where(q[:,1]<4080)[0][-1]; L['rail'][i]=np.vstack([q[:m],hs([q[m],(8800,4110),(8799,4132),(8798,4150)],2.)])
    else:
        a=np.where((np.hypot(*(p-(8818,4082)).T)<4))[0][0]; b=np.where((np.hypot(*(p-(8798,4155)).T)<4))[0][0]; s=1 if a<b else -1; mid=hs([p[a],(8812,4100),(8805,4120),(8800,4138),p[b]],2.)[::s]; lo,hi=min(a,b),max(a,b); L['rail'][i]=np.vstack([p[:lo],mid,p[hi+1:]])
n0=len(L['trail']); L['trail']=trails.single(L['trail'],[p for k in('major','minor','track') for p in L[k]]); print('doubled trails cut',n0,'->',len(L['trail']))
pickle.dump(D,open('v_fin.pkl','wb'))
