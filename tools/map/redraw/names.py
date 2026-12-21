"""Every name on the map, set in real type. Uses the catalogue in labels.py; the paths below give the direction of angled and curved names."""
import sys,json,subprocess,math,numpy as np,pickle
sys.dont_write_bytecode=True
from labels import BOXED,SPREAD,src
from graph import resample,smooth
import os; LO=os.environ.get('MAP_FONTS','fonts').rstrip('/')+'/'; WS=LO+'WorkSans-VariableFont_wght.ttf'   # a folder with the font files, see README
FONTS=[dict(id='state',path=LO+'DejaVuSerif-Bold.ttf'),dict(id='town',path=WS,wght=800),dict(id='place',path=WS,wght=700),dict(id='land',path=LO+'LeagueGothic-Regular.otf'),dict(id='water',path=LO+'LinLibertine_RBI_G.ttf')]
# size (screen px at normal zoom), tracking (em), line height (em), slant (degrees)
STYLE=dict(town=(23,.05,1.05,0),place=(14.5,.07,1.12,0),land=(17,.1,1.0,11),water=(18,.035,.98,0))
CAP=dict(state=62,region=25,lake=50)            # capital height in map.jpg px; these letters scale with the map
ANG=[('Spider Gorge',(5155,1325),(5158,1230),(5168,1125)),('Spider Gorge',(4775,1895),(4840,1850),(4920,1750)),('Deadboot Creek',(4632,1672),(4665,1770),(4720,1875)),('Beartooth Beck',(4975,2318),(5005,2400),(5045,2480),(5090,2565),(5140,2630)),
('Dakota River',(5865,2835),(5915,2770),(6015,2705)),('Dakota River',(5290,3718),(5302,3620),(5322,3525)),('Dakota River',(5628,4062),(5715,3985),(5850,3885)),('Whinyard Strait',(6110,2085),(6190,2200),(6262,2300)),('GRANITE PASS',(6148,2262),(6210,2226),(6295,2195)),
('BACCHUS BRIDGE',(6758,2092),(6840,2128),(6920,2200)),('ROANOKE VALLEY',(8562,2138),(8635,2045),(8732,1955)),('Kamassa River',(8450,2605),(8474,2700),(8484,2805)),('Kamassa River',(8412,3552),(8450,3612),(8515,3645),(8612,3645)),('Kamassa River',(8165,4322),(8180,4385),(8184,4450)),('Kamassa River',(7782,4670),(7810,4750),(7845,4830),(7895,4890)),
('TWIN STACK PASS',(6588,3568),(6690,3490),(6785,3422)),('Little Creek River',(4205,3178),(4290,3255),(4400,3298),(4520,3298),(4650,3265)),('Hawks Eye Creek',(4452,3825),(4470,3905),(4515,3960),(4600,4010)),('OWANJILA DAM',(4232,4085),(4240,4190),(4275,4285)),("BARD'S CROSSING",(5618,4335),(5715,4283),(5818,4220)),
('Upper Montana River',(4472,4515),(4498,4615),(4560,4710),(4640,4812)),('Upper Montana River',(5188,4625),(5345,4603),(5495,4632)),('Lower Montana River',(4030,5212),(4095,5305),(4155,5400),(4200,5510)),('Lower Montana River',(4448,5690),(4540,5765),(4640,5800),(4755,5785)),
('Dewberry Creek',(7205,4082),(7288,3982),(7358,3885)),('Ringneck Creek',(7516,4273),(7582,4365),(7660,4445)),("JORGE'S GAP",(2468,6264),(2540,6330),(2595,6408)),('Sea of Coronado',(200,6900),(290,7015),(375,7130),(490,7250))]
LAKE=[('FLAT IRON',[(x,5100) for x in(5869,5959,6056,6159,6315,6405,6509,6622)]),('LAKE',[(x,5278) for x in(6132,6228,6333,6433)]),
('LANNAHECHEE',[(7700+(x-970)/.54,6000+(y-279)/.54) for x,y in((968,280),(1018,265),(1070,247),(1125,223),(1178,203),(1228,178),(1276,150),(1322,122),(1370,94),(1418,65),(1462,36))]),
('RIVER',[(9100+(x-631)/1.28,4900+(y-108)/1.28) for x,y in((570,478),(645,392),(712,298),(783,195),(845,90))]),
('SAN LUIS RIVER',[(900+(x-66)/.555,7400+(y-611)/.555) for x,y in((30,600),(72,603),(118,613),(188,645),(230,662),(262,683),(293,700),(357,725),(398,737),(438,744),(482,746),(524,740))]),
('SAN LUIS RIVER',[(3800+(x-609)/.55,6700+(y-639)/.55) for x,y in((593,720),(635,712),(680,706),(755,700),(797,691),(835,678),(866,662),(925,622),(962,612),(1003,607),(1046,604),(1089,597))])]
HAND=[('COLTER','place',(5196,1494)),('EWING|BASIN','place',(4575,2595)),('ADLER|RANCH','place',(5815,1312)),('MILLESANI|CLAIM','place',(5120,2790))]
FULL={'FLAT IRON':'Flat Iron Lake','LAKE':'Flat Iron Lake','LANNAHECHEE':'Lannahechee River','RIVER':'Lannahechee River','GRIZZLIES':'Grizzlies East','EAST':'Grizzlies East','CUMBERLAND':'Cumberland Forest','FOREST':'Cumberland Forest','BLUEWATER':'Bluewater Marsh','MARSH':'Bluewater Marsh',"MACFARLANE'S RANCH":"MacFarlane's Ranch",'VAN HORN TRADING POST':'Van Horn'}
def nice(t): t=t.replace('|',' ').replace(' Of ',' of '); return FULL.get(t) or (t if t!=t.upper() else ' '.join(w[:1]+w[1:].lower() for w in t.split()))
# ---- collect
L=[]; skip=set(w for a in ANG for w in(a[0],*a[0].split())); one={a[0] for a in ANG}
for t,k,q,*b in BOXED:
    (x0,y0),(x1,y1)=src(q,*b[:2]),src(q,*b[2:]); c=((x0+x1)/2,(y0+y1)/2)
    if k=='lake': continue
    if k=='region': L.append(dict(t=t,k=k,box=(x0,x1,c[1]))); continue
    tall=(y1-y0)>45 and '|' not in t
    if t in one or (k in('water','land') and t in("Beartooth","Beck","Whinyard","Strait","Little","Creek","River","Hawks","Eye","Dakota","Kamassa","Upper","Montana River","OWANJILA","DAM")): continue
    if t=="O'Creagh's": t="O'Creagh's|Run"; c=src('q2',949,953)
    if t=='Run' or t=='TRADING POST': continue
    if t=='VAN HORN': t='VAN HORN|TRADING POST'; c=src('q4',1795,255)
    L.append(dict(t=t,k=k,c=c)); 
    if tall: print('tall, no path:',t)
for t,*p in ANG: L.append(dict(t=t,k='land' if t==t.upper() else 'water',path=np.array(p,float)))
for t,k,c in HAND: L.append(dict(t=t,k=k,c=c))
for t,k,p in SPREAD: L.append(dict(t=t,k=k,pts=np.array([src(*q) for q in p])))
for t,p in LAKE: L.append(dict(t=t,k='lake',pts=np.array(p)))
fid=dict(state='state',region='state',lake='water'); job=[]
def ask(f,s): job.append([f,s]); return len(job)-1
for l in L:
    f=l['f']=fid.get(l['k'],l['k'])
    l['q']=[ask('place' if (l['t'].startswith('VAN HORN') and i) else f,s) for i,s in enumerate(l['t'].split('|'))]
json.dump(dict(fonts=FONTS,text=job),open('jobs.json','w')); subprocess.run(['./glyphs','jobs.json','out.json'],check=True); R=json.load(open('out.json')); GI={g:i for i,g in enumerate(sorted(g for g,p in R['glyphs'].items() if p))}
cap=R['caps']; print({k:round(v) for k,v in cap.items()},'glyphs',len(GI),'names',len(L))
def run(j,size,track):
    """glyphs of one line with tracking: [id, x, advance, left, right] in final units; total width"""
    f,s=job[j]; o=[];x=0
    for i,(g,px,ad,ix,bl,br) in enumerate(R['lines'][j]):
        n=R['lines'][j][i+1][1] if i+1<len(R['lines'][j]) else px+ad
        o.append([g,x,(n-px)*size/1000,bl*size/1000,br*size/1000]); x+=(n-px)*size/1000+track*size
    return o,x-track*size
def along(P):
    P=smooth(resample(P,4.),25); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
    def at(s):
        if s<0: v=P[0]-P[4]; v/=np.hypot(*v); return P[0]+v*-s*1.,math.atan2(-v[1],-v[0])
        if s>d[-1]: v=P[-1]-P[-5]; v/=np.hypot(*v); return P[-1]+v*(s-d[-1]),math.atan2(v[1],v[0])
        p=np.array([np.interp(s,d,P[:,0]),np.interp(s,d,P[:,1])]); a=np.array([np.interp(max(0,s-14),d,P[:,k]) for k in(0,1)]); b=np.array([np.interp(min(d[-1],s+14),d,P[:,k]) for k in(0,1)]); return p,math.atan2(b[1]-a[1],b[0]-a[0])
    return at,d[-1]
out=[]
for l in L:
    k=l['k']; G=[]
    if k in STYLE:
        size,tr,lh,sl=STYLE[k]
        if 'path' in l:
            P=l['path']*.5; g,w=run(l['q'][0],size,tr); at,T=along(P); off=(T-w)/2; h=cap[l['f']]*size/1000/2; c=at(T/2)[0]
            for q,x,ad,bl,br in g:
                if q not in GI: continue
                m=(bl+br)/2; p,a=at(off+x+m); p=p-c; ca,sa=math.cos(a),math.sin(a); G.append((GI[q],p[0]-m*ca-h*sa,p[1]-m*sa+h*ca,a,size))
            c=c/.5
        else:
            c=l['c']; n=len(l['q']); lines=[]
            for i,j in enumerate(l['q']):
                sz,t2=(size,tr) if job[j][0]==k else STYLE[job[j][0]][:2]; lines.append((run(j,sz,t2),sz,job[j][0]))
            hs=[cap[f]*z/1000 for _,z,f in lines]; gap=(lh-cap[k]/1000)*size if n>1 else 0
            if l['t'].startswith('VAN HORN'): gap=5.5
            H=sum(hs)+gap*(n-1); y=-H/2
            for ((g,w),z,f),h in zip(lines,hs):
                y+=h
                for q,x,ad,bl,br in g:
                    if q in GI: G.append((GI[q],x-w/2,y,0,z))
                y+=gap
    else:
        size=CAP[k]*1000/cap[l['f']]; h=CAP[k]/2; j=l['q'][0]; g,w=run(j,size,0); s=job[j][1]; words=[];cur=[]
        for q,ch in zip(g,s):
            if ch==' ': words.append(cur);cur=[]
            else: cur.append(q)
        words.append(cur)
        if 'box' in l:   # straight, spread to the printed width: even gaps, words set apart by 2.4 gaps
            x0,x1,y=l['box']; ink=sum(q[4]-q[3] for W_ in words for q in W_); ng=sum(len(W_)-1 for W_ in words)+2.4*(len(words)-1); gp=(x1-x0-ink)/ng; x=x0; c=((x0+x1)/2,y)
            for W_ in words:
                for q in W_: G.append((GI[q[0]],x-q[3]-c[0],h,0,size)); x+=q[4]-q[3]+gp
                x+=1.4*gp
        else:            # along a smooth curve through the printed letter centres, with even gaps inside each word
            pts=l['pts']; n=len(pts); d=np.r_[0,np.cumsum(np.hypot(*np.diff(pts,axis=0).T))]; deg=min(4,max(1,n//3)); fx,fy=np.polyfit(d,pts[:,0],deg),np.polyfit(d,pts[:,1],deg); u=np.linspace(-60,d[-1]+60,400); C=np.c_[np.polyval(fx,u),np.polyval(fy,u)]; D=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))]
            pos=lambda p:D[np.hypot(*(C-p).T).argmin()]; i=0; c=tuple((pts.min(0)+pts.max(0))/2); res=[]
            for W_ in words:
                a,b=pos(pts[i]),pos(pts[i+len(W_)-1]); hw=[(q[4]-q[3])/2 for q in W_]; tot=b-a; ink=sum(hw)*2-hw[0]-hw[-1]; gp=(tot-ink)/max(1,len(W_)-1); s_=a
                for z,q in enumerate(W_):
                    if z: s_+=hw[z-1]+hw[z]+gp
                    p=np.array([np.interp(s_,D,C[:,0]),np.interp(s_,D,C[:,1])]); e=np.array([np.interp(s_+20,D,C[:,0])-np.interp(s_-20,D,C[:,0]),np.interp(s_+20,D,C[:,1])-np.interp(s_-20,D,C[:,1])]); an=math.atan2(e[1],e[0]); m=(q[3]+q[4])/2; ca,sa=math.cos(an),math.sin(an)
                    G.append((GI[q[0]],p[0]-c[0]-m*ca-h*sa,p[1]-c[1]-m*sa+h*ca,an,size)); res.append(np.hypot(*(p-pts[i+z])))
                i+=len(W_)
            if max(res)>14: print('off centre',l['t'],round(max(res),1))
    out.append(dict(text=nice(l['t']),raw=l['t'],kind=k,x=c[0],y=c[1],g=G,slant=STYLE[k][3] if k in STYLE else 0))
pickle.dump(dict(glyphs=[R['glyphs'][g] for g in GI],names=out),open('v_names.pkl','wb'))
