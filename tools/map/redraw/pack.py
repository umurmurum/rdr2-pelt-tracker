"""Pack the finished lines, shapes and names into map-data.js (simplify, quantise, delta-code, gzip, base64)."""
import numpy as np,pickle,gzip,base64,json,sys,re,math,shapely
from shapely.geometry import Polygon,LineString
OUT=sys.argv[1]; Q=16; D=pickle.load(open('v_fin.pkl','rb')); N=pickle.load(open('v_names.pkl','rb')); L=D['lines']
simp=lambda p,t:np.array(shapely.simplify(LineString(p),t).coords)
def ring(p,t=0):
    g=Polygon(p); g=g if g.is_valid else max(getattr(g.buffer(0),'geoms',[g.buffer(0)]),key=lambda q:q.area); q=np.array(shapely.geometry.polygon.orient(g).exterior.coords)
    return (simp(q,t) if t else q)[:-1]
circ=lambda c,r:np.array([(c[0]+r*math.cos(a),c[1]+r*math.sin(a)) for a in np.linspace(0,2*math.pi,33)[:-1]])
B=[ring(b,.4) for b in D['build']]; B=[b for b in B if Polygon(b).area>14]
lay=dict(water=[ring(r,.05) for r in D['water']],pier=[ring(p) for p in D['pier']],plaza=[circ(c,r) for c,r in D['ring']],build=B,grave=[ring(g) for g in D['grave']],fence=[ring(D['cem'])],
 dry=L['dry'],trail=L['trail'],track=L['track'],minor=L['minor'],major=L['major'],rail=L['rail'],county=L['county'],state=L['state'],stop=[np.array([s]) for s in D['station']])
def var(a):
    a=np.asarray(a,np.int64); o=bytearray()
    for v in ((a<<1)^(a>>63)).tolist():
        while v>127: o.append(v&127|128); v>>=7
        o.append(v)
    return bytes(o)
head={'q':Q*5,'layers':[]}; parts=[]
for n,R in lay.items():
    cnt=[];xs=[];ys=[];last=np.zeros(2,np.int64)
    for p in R:
        if n in('dry','trail','track','minor','major','rail','county','state'): p=simp(p,.05)
        k=np.round(np.asarray(p)*Q).astype(np.int64); k=k[np.r_[True,np.any(np.diff(k,axis=0)!=0,1)]]
        d=np.diff(np.vstack([last,k]),axis=0); last=k[-1]; cnt.append(len(k)); xs+=d[:,0].tolist(); ys+=d[:,1].tolist()
    b=[var(cnt),var(xs),var(ys)]; head['layers'].append([n,*map(len,b)]); parts+=b; print(f'{n}: {len(cnt)} shapes, {len(xs)} points')
slant=math.tan(math.radians(11)); land={g[0] for l in N['names'] if l['kind']=='land' for g in l['g']}
def lean(p):
    o=''
    for c,a in re.findall(r'([MLQCZ])([^MLQCZ]*)',p):
        v=list(map(float,a.split())); 
        for i in range(0,len(v),2): v[i]-=v[i+1]*slant
        o+=c+' '.join(str(round(x)) for x in v)
    return o
def pts(p): v=[float(x) for x in re.findall(r'-?\d+',p)]; return np.array(v).reshape(-1,2)
G=[lean(p) if i in land else p for i,p in enumerate(N['glyphs'])]; head['glyphs']=G; names=[]; INK=[]
for l in N['names']:
    big=l['kind'] in('state','region','lake'); u=5 if big else 1; g=[]; P=[]
    for i,x,y,a,s in l['g']:
        c,z=math.cos(a)*s/1000,math.sin(a)*s/1000; q=pts(G[i]); P.append(np.c_[x+q[:,0]*c-q[:,1]*z,y+q[:,0]*z+q[:,1]*c]); g+=[i,round(x/u*20),round(y/u*20),round(math.degrees(a)*10),round(s/u*10)]
    P=np.vstack(P); INK.append(P); w,h=2*np.abs(P).max(0)/u; names.append([l['text'],l['kind'],round(l['x']/5,1),round(l['y']/5,1),round(float(w),1),round(float(h),1),g])
import spots; Z=spots.place(D,[(l,n,g) for l,n,g in zip(N['names'],names,INK)])
for n,z in zip(names,Z):
    if z: n.append(z)
head['names']=names; h=json.dumps(head,separators=(',',':'),ensure_ascii=True).encode(); raw=len(h).to_bytes(4,'little')+h+b''.join(parts); z=gzip.compress(raw,9,mtime=0)
open(OUT,'w').write('// The five states as clean lines, shapes and type, built by tools/map. Gzip + base64 so it also loads from file://.\nwindow.MAP_DATA="'+base64.b64encode(z).decode()+'";\n'); print('raw',len(raw),'gz',len(z),'file',len(z)*4//3)
