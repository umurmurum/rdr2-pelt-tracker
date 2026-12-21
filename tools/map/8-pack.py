# clip outlines into tiles, quantise, delta-code, gzip -> ../map-data.js
import numpy as np,pickle,gzip,base64,json,sys,cv2
from skimage.measure import find_contours
import shapely
bold,fine=pickle.load(open('r_ink.pkl','rb')); water=pickle.load(open('r_water.pkl','rb')); L=pickle.load(open('labels.pkl','rb'))
OUT=sys.argv[1]; T=625; Q=8; N=16
def clip(r,x0,y0,x1,y1):
    p=r[:-1] if np.allclose(r[0],r[-1]) else r
    for ax,lim,s in((0,x0,1),(0,x1,-1),(1,y0,1),(1,y1,-1)):
        if len(p)<3: return None
        d=(p[:,ax]-lim)*s; inn=d>=0
        if inn.all(): continue
        if not inn.any(): return None
        o=[]
        for i in range(len(p)):
            a,b=p[i-1],p[i]; da,db=d[i-1],d[i]
            if (da>=0)!=(db>=0): o.append(a+(b-a)*(da/(da-db)))
            if db>=0: o.append(b)
        p=np.array(o)
    return p if len(p)>2 else None
def glyph_rings(x,y,m,tol=.22):
    f=np.pad(m.astype(np.float32)/255,2); f=cv2.GaussianBlur(f,(0,0),.8); out=[]
    for c in find_contours(f,.47):
        if len(c)<6: continue
        q=c[:-1,::-1]; from scipy.ndimage import gaussian_filter1d as gf
        a=gf(q,1.1,axis=0,mode='wrap'); b=gf(a,1.1,axis=0,mode='wrap'); q=a+(a-b); q=np.vstack([q,q[:1]])
        A=.5*np.sum(q[:-1,0]*q[1:,1]-q[1:,0]*q[:-1,1])
        if abs(A)<8: continue
        out.append(np.asarray(shapely.simplify(shapely.LineString(q),tol).coords)[:-1]+(x-2+.5,y-2+.5))
    return out
def var(a):
    a=np.asarray(a,np.int64); z=(a<<1)^(a>>63); o=bytearray()
    for v in z.tolist():
        while v>127: o.append(v&127|128); v>>=7
        o.append(v)
    return bytes(o)
class Stream:
    def __init__(s): s.n=[];s.x=[];s.y=[]
    def ring(s,p,org,q=Q):
        k=np.round((p-org)*q).astype(np.int64); keep=np.any(k!=np.roll(k,1,0),1); k=k[keep]
        if len(k)<3: return 0
        d=np.diff(k,axis=0,prepend=np.zeros((1,2),np.int64)); s.n.append(len(k)); s.x+=d[:,0].tolist(); s.y+=d[:,1].tolist(); return 1
def tiles(R):
    S=Stream(); cnt=[]; bb=np.array([[*r.min(0),*r.max(0)] for r in R])
    for j in range(N):
        for i in range(N):
            x0,y0=i*T,j*T; k=0
            for n in np.nonzero((bb[:,0]<x0+T)&(bb[:,2]>x0)&(bb[:,1]<y0+T)&(bb[:,3]>y0))[0]:
                c=clip(R[n],x0,y0,x0+T,y0+T)
                if c is not None: k+=S.ring(c,(x0,y0))
            cnt.append(k)
    return cnt,S
# names printed in pieces become one label again
JOIN={'Beartooth':2,'Whinyard':2,"O'Creagh's":2,'Little':3,'Hawks':3,'Dakota':2,'Upper':2,'Kamassa':2,'OWANJILA':2,'VAN HORN':2}
M=[];i=0
while i<len(L):
    l=dict(L[i]); n=JOIN.get(l['text'],1)
    if l['text']=='OWANJILA' and l['kind']!='land': n=1
    if n>1 and l['text']=='VAN HORN':
        j=next(k for k,z in enumerate(L) if z['text']=='TRADING POST'); l['glyphs']=l['glyphs']+L[j]['glyphs']; l['text']='VAN HORN TRADING POST'; n=1
    elif n>1: l['text']=' '.join(z['text'] for z in L[i:i+n]); l['glyphs']=[g for z in L[i:i+n] for g in z['glyphs']]
    if L[i]['text']!='TRADING POST': M.append(l)
    i+=n
L=M; print([l['text'] for l in L if ' ' in l['text'] and l['text'].split()[0] in('Beartooth','Whinyard',"O'Creagh's",'Little','Hawks','Dakota','Upper','Kamassa','OWANJILA','VAN')])
FULL={'FLAT IRON':'Flat Iron Lake','LAKE':'Flat Iron Lake','LANNAHECHEE':'Lannahechee River','RIVER':'Lannahechee River','GRIZZLIES':'Grizzlies East','EAST':'Grizzlies East','CUMBERLAND':'Cumberland Forest','FOREST':'Cumberland Forest','BLUEWATER':'Bluewater Marsh','MARSH':'Bluewater Marsh',"MACFARLANE'S RANCH":"MacFarlane's Ranch",'VAN HORN TRADING POST':'Van Horn'}
def nice(t):
    t=t.replace('|',' '); return FULL.get(t) or (t if t!=t.upper() else ' '.join(w[:1]+w[1:].lower() for w in t.split()))
parts=[]; head={'layers':[]}
state=[];region=[];lab=Stream(); meta=[]
for l in L:
    R=[r for g in l['glyphs'] for r in glyph_rings(*g)]
    if not R: print('empty',l['text']); continue
    P=np.vstack(R)
    if l['kind'] in('state',): state+=R
    elif l['kind']=='region' or l.get('spread') : region+=R
    if l['kind']=='lake': region+=R
    c=(P.min(0)+P.max(0))/2; e=[nice(l['text']),l['kind'],round(c[0]/5,1),round(c[1]/5,1)]
    if l['kind'] in('town','place','land','water'):
        k=sum(lab.ring(r,c,8) for r in R); w=P.max(0)-P.min(0); e+=[k,round(float(w[0]),1),round(float(w[1]),1)]
    meta.append(e)
def add(name,cnt,S):
    b=[var(cnt),var(S.n),var(S.x),var(S.y)]; head['layers'].append([name,*map(len,b)]); parts.extend(b); print(name,len(S.n),'rings',len(S.x),'pts')
for n,R in(('water',water),('fine',fine),('bold',bold),('region',region),('state',state)): add(n,*tiles(R))
add('labels',[],lab); head['names']=meta
h=json.dumps(head,separators=(',',':'),ensure_ascii=True).encode(); raw=len(h).to_bytes(4,'little')+h+b''.join(parts); z=gzip.compress(raw,9,mtime=0)
open(OUT,'w').write('// Vector map of the five states, traced from map.jpg by tools/map. Gzip + base64 so it also loads from file://.\nwindow.MAP_DATA="'+base64.b64encode(z).decode()+'";\n'); print('raw',len(raw),'gz',len(z),'js',len(z)*4//3)
