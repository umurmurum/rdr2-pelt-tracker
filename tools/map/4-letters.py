import numpy as np,cv2,pickle,collections
from labels import *
lab=np.load('lab.npy'); st=np.load('st.npy'); cen=np.load('cen.npy'); hw=np.load('hw.npy'); v=np.load('map.npy').max(2)
LIM={'town':(60,60,3),'place':(45,45,1.4),'land':(45,45,1.4),'water':(70,70,2.45),'lake':(130,130,3.6),'region':(60,60,2.2)}
BAD={'Heartland|Overflow','Southfield|Flats','Cotorra|Springs','TRADING POST','Kamassa','Whinyard','Donner|Falls','Brandywine|Drop',"O'Creagh's",'Elysian|Pool','Cumberland|Falls','Lake|Isabella','Manteca|Falls','Stillwater|Creek',"BARD'S CROSSING",'OWANJILA',
 'BACCHUS|STATION','ANNESBURG','STRAWBERRY','BLACKWATER','ARMADILLO','RHODES','SAINT DENIS','TUMBLEWEED','VALENTINE','VAN HORN','WALLACE|STATION','EMERALD|RANCH','EMERALD|STATION','LAKAY','SISIKA|PENITENTIARY','CALIGA|HALL','BRAITHWAITE|MANOR','RATHSKELLER|FORK','FORT|MERCER','PLAINVIEW','THIEVES|LANDING',"MACFARLANE'S|RANCH","QUAKER'S|COVE",'RIO DEL LOBO|ROCK','Aurora|Basin'}
def comps(t,k,q,x0,y0,x1,y1):
    if k in('water',): x0-=3;y0-=3;x1+=3;y1+=3
    a,b=src(q,x0,y0); c,d=src(q,x1,y1); w,h,m=LIM[k]
    return [i for i in range(1,len(st)) if a<=st[i,0] and st[i,0]+st[i,2]<=c and b<=st[i,1] and st[i,1]+st[i,3]<=d and st[i,2]<=w and st[i,3]<=h and (hw[i]>=m) and st[i,4]>=(8 if k!='lake' else 300)]
def gmask(ids,pad=3):
    x0=min(st[i,0] for i in ids)-pad; y0=min(st[i,1] for i in ids)-pad; x1=max(st[i,0]+st[i,2] for i in ids)+pad; y1=max(st[i,1]+st[i,3] for i in ids)+pad
    m=np.isin(lab[y0:y1,x0:x1],ids).astype(np.uint8)
    # soft coverage from the photo itself, limited to the glyph's surroundings
    near=cv2.dilate(m,np.ones((3,3),np.uint8)); g=np.clip((190-v[y0:y1,x0:x1].astype(float))/180,0,1)*near
    g=np.maximum(g,m*(g>.45)); return (x0,y0,(g*255).astype(np.uint8))
def group(ids,text,k):
    """split into lines then left to right; merge i dots / quotes that sit above a stem"""
    lines=text.split('|'); ys=np.array([st[i,1]+st[i,3]/2 for i in ids]); out=[]
    if len(lines)==2:
        mid=(ys.min()+ys.max())/2; parts=[[i for i,y in zip(ids,ys) if y<mid],[i for i,y in zip(ids,ys) if y>=mid]]
    else: parts=[ids]
    for ln,p in zip(lines,parts):
        p=sorted(p,key=lambda i:st[i,0]+st[i,2]/2); gs=[]
        for i in p:
            if gs and k=='water':
                a=gs[-1]; ax0=min(st[j,0] for j in a); ax1=max(st[j,0]+st[j,2] for j in a); ov=min(ax1,st[i,0]+st[i,2])-max(ax0,st[i,0])
                small=st[i,4]<70 or sum(st[j,4] for j in a)<70
                if small and ov>-3 and "'" not in ln: a.append(i); continue
            gs.append([i])
        out.append((ln.replace(' ',''),gs))
    return out
lib=collections.defaultdict(lambda: collections.defaultdict(list)); ok=0
for t,k,q,*b in BOXED:
    ids=comps(t,k,q,*b)
    if t in BAD or k=='lake': continue
    wq=(b[2]-b[0]); hq=(b[3]-b[1]); lines=t.count('|')+1
    if hq/lines>27: continue   # only straight horizontal lines feed the library
    for ln,gs in group(ids,t,k):
        if len(gs)!=len(ln): continue
        ok+=1; base=np.median([max(st[j,1]+st[j,3] for j in g) for g in gs])
        for ch,g in zip(ln,gs):
            x0,y0,m=gmask(g); lib[k][ch].append((m,y0-base))
for k in lib: print(k,''.join(sorted(lib[k])),{c:len(x) for c,x in lib[k].items()})
# median pick: the sample closest to the mean of its peers
L2={}
for k in lib:
    L2[k]={}
    for c,s in lib[k].items():
        mh=max(x[0].shape[0] for x in s); mw=max(x[0].shape[1] for x in s); P=[np.pad(x[0].astype(float),((0,mh-x[0].shape[0]),(0,mw-x[0].shape[1]))) for x in s]; md=np.median(P,0) if len(P)>2 else P[0]; i=int(np.argmin([np.abs(p-md).sum() for p in P])); L2[k][c]=s[i]
pickle.dump(L2,open('lib.pkl','wb'))
rows=[]
for k in L2:
    r=np.full((60,2000),0,np.uint8); x=4
    for c in sorted(L2[k]):
        m,dy=L2[k][c]; y=int(46+dy); r[max(0,y):y+m.shape[0],x:x+m.shape[1]]=m[max(0,-y):][:60-max(0,y)]; x+=m.shape[1]+6
    rows.append(r)
cv2.imwrite('lib.png',255-np.vstack(rows))
