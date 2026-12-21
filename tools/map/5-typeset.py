import numpy as np,cv2,pickle,math,sys
exec(open('g2.py').read().split("lib=collections")[0])
lib=pickle.load(open('lib.pkl','rb')); T0=0
ink=(lab>0).astype(np.uint8); ell=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
# town letters: clean components picked by index
TOWN={'V':2311,'A':2312,'L':2313,'E':2318,'N':2478,'T':6442,'R':2477,'H':2476,'O':6300,'B':1281,'S':4740,'D':6448,'K':4681 and 4680,'C':4679,'W':4681,'M':6443,'I':6296,'Y':3666}
def norm(m,base): return m
lib['town']={}
for c,i in TOWN.items():
    if c=='O': continue
    x,y,m=gmask([i]); lib['town'][c]=(m,-m.shape[0]+3)
def opened(x0,y0,x1,y1,r,grow,src_=None):
    a=ink[y0:y1,x0:x1]; core=(cv2.distanceTransform(a,cv2.DIST_L2,5)>r).astype(np.uint8); return cv2.dilate(core,ell(grow))*a
def soft(x0,y0,m):
    y1,x1=y0+m.shape[0],x0+m.shape[1]; g=np.clip((190-v[y0:y1,x0:x1].astype(float))/180,0,1); near=cv2.dilate(m,np.ones((3,3),np.uint8)); return (np.maximum(g*near,m*(g>.45))*255).astype(np.uint8)
# O, U, G for towns come from opened shapes
def pick(q,x0,y0,x1,y1,idx):
    a,b=map(int,src(q,x0,y0)); c,d=map(int,src(q,x1,y1)); m=opened(a,b,c,d,4.6,5); n,l,s,_=cv2.connectedComponentsWithStats(m); o=sorted([i for i in range(1,n) if s[i,4]>200],key=lambda i:s[i,0])
    i=o[idx]; x,y,w,h=s[i,:4]; mm=(l==i).astype(np.uint8)[max(0,y-3):y+h+3,max(0,x-3):x+w+3]; return soft(a+max(0,x-3),b+max(0,y-3),mm)
lib['town']['O']=(pick('q8',424,547,660,577,8),-42); lib['town']['U']=(pick('q7',736,753,1011,781,1),-42); lib['town']['G']=(pick('q2',1366,986,1613,1018,8),-42)
def bestcomp(q,x,y,r=26):
    X,Y=src(q,x,y); c=[(abs(cen[i][0]-X)+abs(cen[i][1]-Y),i) for i in np.unique(lab[int(Y)-r:int(Y)+r,int(X)-r:int(X)+r]) if i]; c=[z for z in c if z[0]<r and st[z[1],2]<200 and hw[z[1]]>2.4]; return min(c)[1] if c else None
i=bestcomp('q2',404,1057); lib['region']['D']=(gmask([i])[2],0); i=bestcomp('q1',1917,1182); lib['region']['M']=(gmask([i])[2],0)
i=bestcomp('q1',1866,1182); lib['region']['U']=(gmask([i])[2],0)
extra={'land':{},'place':{}}
for sty,ch,q,x,y in [('place','H','q2',188,560),('place','U','q2',334,831),('place','B','q2',288,831),('place','Y','q8',0,0)]:
    if ch in 'UBH' : 
        z={'U':('q2',345,832),'B':('q2',285,832),'H':('q6',966,691)}[ch]; i=bestcomp(*z,r=16)
        if i: lib[sty][ch]=(gmask([i])[2],-23)
i=bestcomp('q6',1204,352,16); print('Y',i); 
if i: lib['place']['Y']=(gmask([i])[2],-23)
i=bestcomp('q6',1181,352,16); print('K',i)
jj=gmask([bestcomp('q7',1537,603,20)])[2]; jj=np.pad(jj,8); jj=cv2.warpAffine(jj,cv2.getRotationMatrix2D((jj.shape[1]/2,jj.shape[0]/2),62,1),(jj.shape[1],jj.shape[0])); yy,xx=np.nonzero(jj>60); lib['land']['J']=(jj[yy.min()-2:yy.max()+3,xx.min()-2:xx.max()+3],-23)
lib['land']['Q']=(gmask([bestcomp('q8',1757,214,14)])[2],-23)
lib['place']["'"]=lib['land']["'"]
print({k:''.join(sorted(lib[k])) for k in ('town','place','land','region')})
ANG={"BARD'S CROSSING":-28,'OWANJILA':83}
GAP={'town':(3,20),'place':(1,10),'land':(1,10)}; SP={'town':(18,50),'place':(9,26),'land':(9,24)}
def rot(img,a,center=None,out=None):
    h,w=img.shape; c=center or (w/2,h/2); M=cv2.getRotationMatrix2D(c,a,1); return cv2.warpAffine(img,M,(w,h) if out is None else out,flags=cv2.INTER_LINEAR)
def dp_line(img,text,style,yr):
    """img: soft ink (float 0..1) of one horizontal line; place each char, returns [(ch,x,y,mask)]"""
    chars=[]; sp=False
    for c in text:
        if c==' ': sp=True; continue
        chars.append((c,sp)); sp=False
    W=img.shape[1]; S=[];Y=[];w=[]
    for c,_ in chars:
        m=lib[style][c][0].astype(np.float32)/255; ring=np.clip(cv2.dilate(m,ell(3))-cv2.dilate(m,ell(1)),0,1)
        k=m/m.sum()-.45*ring/ring.sum()
        r=cv2.matchTemplate(img,k,cv2.TM_CCORR); r=r[yr[0]:min(yr[1],r.shape[0])]
        s=np.full(W,-9.,float); y=np.zeros(W,int); s[:r.shape[1]]=r.max(0); y[:r.shape[1]]=r.argmax(0)+yr[0]; S.append(s);Y.append(y);w.append(m.shape[1]-6)
    D=S[0].copy(); back=[]
    for i in range(1,len(chars)):
        lo,hi=SP[style] if chars[i][1] else GAP[style]; nd=np.full(W,-1e9); bk=np.zeros(W,int)
        for x in range(W):
            a=x-w[i-1]-hi; b=x-w[i-1]-lo
            if b<0: continue
            a=max(a,0); j=a+int(np.argmax(D[a:b+1])); nd[x]=D[j]+S[i][x]; bk[x]=j
        D=nd; back.append(bk)
    x=int(np.argmax(D)); tot=D[x]/len(chars); xs=[x]
    for bk in reversed(back): x=bk[x]; xs.append(x)
    xs=xs[::-1]; return tot,[(c,xs[i],Y[i][xs[i]],lib[style][c][0]) for i,(c,_) in enumerate(chars)]
SET={'Cairn|Lake':0,'Donner|Falls':0,'MOUNT SHANN':0,'RIO DEL LOBO|ROCK':0,'OWANJILA':-83,'BACCHUS BRIDGE':-33}
FILL={'Barrow|Lagoon':[('w',5485,2300,0)],'Stillwater|Creek':[('k',4650,5957,33)],'Hawks':[('k',4468,3894,-80)],'Whinyard':[('n',6145,2143,-55),('y',6159,2162,-55)],'GRANITE':[('E',6218,2221,22)]}
extraE=[]
lib['water'].update(pickle.load(open('wx.pkl','rb')))
def typeset(t,k,q,b):
    cx,cy=src(q,(b[0]+b[2])/2,(b[1]+b[3])/2); lines=t.split('|'); LH=28; out=[]; miss=[c for c in t if c not in ' |' and c not in lib[k]]
    if miss: print('MISSING',t,miss)
    H=LH*(len(lines)-1)
    for li,ln in enumerate(lines):
        x=0; pl=[]
        for c in ln:
            if c==' ': x+=13; continue
            if c in miss: x+=14; continue
            m,dy=lib[k][c]; pl.append((x,dy,m)); x+=m.shape[1]-6+(2.6 if k=='water' else 4.5)
        for px,dy,m in pl:
            X=px-x/2; Y=dy+11+li*LH-H/2; a=SET[t]
            if a:
                r=math.radians(-a); mx,my=X+m.shape[1]/2,Y+m.shape[0]/2; rx=mx*math.cos(r)-my*math.sin(r); ry=mx*math.sin(r)+my*math.cos(r); S=max(m.shape)+14; can=np.zeros((S,S),np.uint8); oy,ox=(S-m.shape[0])//2,(S-m.shape[1])//2; can[oy:oy+m.shape[0],ox:ox+m.shape[1]]=m; m=rot(can,a); X,Y=rx-S/2,ry-S/2
            out.append((int(round(cx+X)),int(round(cy+Y)),m))
    return out
labels=[]; erase=np.zeros_like(ink); full=np.clip((190-v.astype(np.float32))/180,0,1)
for t,k,q,*b in BOXED:
    x0,y0=map(int,src(q,b[0],b[1])); x1,y1=map(int,src(q,b[2],b[3])); G=[]; score=None
    if t not in BAD and k!='town':
        for ln,gs in group(comps(t,k,q,*b),t,k): G+= [gmask(g) for g in gs]
    elif k=='water' or t in ("QUAKER'S|COVE",'TRADING POST'):
        base=comps(t,k,q,*b); G=[gmask([i]) for i in base]; pad=8 if k=='water' else 5
        x0-=pad;y0-=pad;x1+=pad;y1+=pad
        sub=ink[y0:y1,x0:x1]*(~np.isin(lab[y0:y1,x0:x1],base)); r=1.9 if k=='water' else 2.2
        core=(cv2.distanceTransform(sub,cv2.DIST_L2,5)>r).astype(np.uint8); m=cv2.dilate(core,ell(2))*sub; n,l,s,_=cv2.connectedComponentsWithStats(m)
        for i in range(1,n):
            x,y,w,h,a=s[i]
            if a<40 or w>75 or h>75 or x<=2 or y<=2 or x+w>=m.shape[1]-2 or y+h>=m.shape[0]-2: continue
            mm=np.pad((l==i).astype(np.uint8)[y:y+h,x:x+w],3); G.append((x0+x-3,y0+y-3,soft(x0+x-3,y0+y-3,mm)))
    else:
        ang=ANG.get(t,0); lines=t.split('|'); P=14
        if ang:
            cx,cy=(x0+x1)/2,(y0+y1)/2; R=int(math.hypot(x1-x0,y1-y0)/2)+30; c=full[int(cy)-R:int(cy)+R,int(cx)-R:int(cx)+R].copy(); rr=rot(c,ang); band=rr[R-32:R+32]
            score,pl=dp_line(band,t,k,(0,64))
            for ch,x,y,m in pl:
                can=np.zeros((2*R,2*R),np.uint8); yy=y+R-32; can[yy:yy+m.shape[0],x:x+m.shape[1]]=m; can=rot(can,-ang); ys,xs=np.nonzero(can>20); a,bb=ys.min(),xs.min(); G.append((int(cx)-R+int(bb),int(cy)-R+int(a),can[a:ys.max()+1,bb:xs.max()+1]))
        else:
            H=y1-y0; sc=[]
            for li,ln in enumerate(lines):
                a=y0-6+int(li*H/len(lines)); bb=y0+6+int((li+1)*H/len(lines)); img=full[a:bb,x0-P:x1+P]
                s,pl=dp_line(img,ln,k,(0,99)); sc.append(s); G+=[(x0-P+x,a+y,m) for ch,x,y,m in pl]
            score=min(sc)
    if k in('water','lake'):
        KEEP=[]
        for g in G:
            mk=(g[2]>127).astype(np.uint8); d=cv2.distanceTransform(mk,cv2.DIST_L2,5).max()
            if d>(6.2 if k=='water' else 13) or (k=="water" and d>4.8 and mk.sum()>.87*cv2.minAreaRect(cv2.findNonZero(mk))[1][0]*cv2.minAreaRect(cv2.findNonZero(mk))[1][1]): continue
            KEEP.append(g)
        G=KEEP
    if score is not None: print(f'{t:24} match {score:.2f}')
    if t in SET:
        x0,y0=map(int,src(q,b[0],b[1])); x1,y1=map(int,src(q,b[2],b[3])); ids=[i for i in np.unique(lab[y0:y1,x0:x1]) if i and st[i,2]<=46 and st[i,3]<=46 and st[i,4]>=40 and (hw[i]<4.6)]; extraE.extend(gmask([i]) for i in ids); print(t,len(ids)); G=typeset(t,k,q,b)
    for key,fs in FILL.items():
        if t==key or t.startswith(key+' '):
            for c,X,Y,a in fs:
                m=lib[k].get(c)
                if m is None: print('no',k,c); continue
                m=m[0]; S=max(m.shape)+14; can=np.zeros((S,S),np.uint8); oy,ox=(S-m.shape[0])//2,(S-m.shape[1])//2; can[oy:oy+m.shape[0],ox:ox+m.shape[1]]=m; G.append((X-S//2,Y-S//2,rot(can,a)))
    labels.append(dict(text=t,kind=k,glyphs=G))
for t,k,pts in SPREAD:
    G=[]; chars=t.replace(' ',''); P=[src(q,x,y) for q,x,y in pts]
    for n,(ch,(q,x,y)) in enumerate(zip(chars,pts)):
        X,Y=map(int,src(q,x,y)); i=bestcomp(q,x,y,45 if k=='state' else 22); lim=(115,115) if k=='state' else (48,48)
        clean=i is not None and st[i,2]<=lim[0] and st[i,3]<=lim[1] and st[i,4]>(900 if k=='state' else 90)
        if ch=="'": 
            if i: G.append(gmask([i])); 
            continue
        if clean: G.append(gmask([i])); continue
        if k=='state':
            R=78; m=opened(X-R,Y-R,X+R,Y+R,3.7,5); nn,l,s,c=cv2.connectedComponentsWithStats(m); j=min(range(1,nn),key=lambda j:math.hypot(c[j][0]-R,c[j][1]-R)-s[j,4]/60)
            xx,yy,w,h=s[j,:4]; mm=np.pad((l==j).astype(np.uint8)[yy:yy+h,xx:xx+w],3); G.append((X-R+xx-3,Y-R+yy-3,soft(X-R+xx-3,Y-R+yy-3,mm))); print('state',t,ch,w,h)
        else:
            a=max(0,n-1); b=min(len(P)-1,n+1); ang=-math.degrees(math.atan2(P[b][1]-P[a][1],P[b][0]-P[a][0])); m=lib['region'][ch][0]; best=None
            can0=np.zeros((90,90),np.uint8); oy,ox=45-m.shape[0]//2,45-m.shape[1]//2; can0[oy:oy+m.shape[0],ox:ox+m.shape[1]]=m; reg=full[Y-75:Y+75,X-75:X+75]
            for da in range(-8,9,2):
                can=rot(can0,ang+da); f=can.astype(np.float32)/255; ring=np.clip(cv2.dilate(f,ell(3))-cv2.dilate(f,ell(1)),0,1); r=cv2.matchTemplate(reg,f/f.sum()-.45*ring/ring.sum(),cv2.TM_CCORR)[12:49,12:49]; s=r.max(); p=np.unravel_index(r.argmax(),r.shape)
                if best is None or s>best[0]: best=(s,can,p)
            s,can,p=best; G.append((X-75+12+int(p[1]),Y-75+12+int(p[0]),can)); print('region',t,ch,round(float(s),2))
    labels.append(dict(text=t,kind=k,glyphs=G,spread=True))
def center(t,X,Y):
    global src
    keep=src; SET[t]=0; src=lambda q,x,y:(x,y); G=typeset(t,'place','',(X,Y,X,Y)); src=keep; labels.append(dict(text=t,kind='place',glyphs=G,fresh=True))
HAND=[('COLTER',5196,1494,(5140,1455,5250,1535)),('EWING|BASIN',4575,2595,(4495,2525,4660,2665)),('ADLER|RANCH',5815,1312,(5762,1284,5868,1345)),('MILLESANI|CLAIM',5120,2790,(5020,2740,5215,2830))]
for t,X,Y,(x0,y0,x1,y1) in HAND:
    for i in np.unique(lab[y0:y1,x0:x1]):
        if i and x0<=cen[i][0]<=x1 and y0<=cen[i][1]<=y1 and st[i,2]<150 and st[i,3]<110: extraE.append(gmask([i]))
    center(t,X,Y)
for L in labels:
    if L.get('fresh'): continue
    for x,y,m in L['glyphs']:
        mm=cv2.dilate((m>90).astype(np.uint8),ell(2)); erase[y:y+m.shape[0],x:x+m.shape[1]]|=mm
for x,y,m in extraE:
    mm=cv2.dilate((m>90).astype(np.uint8),ell(2)); erase[y:y+m.shape[0],x:x+m.shape[1]]|=mm
pickle.dump(labels,open('labels.pkl','wb')); np.save('erase.npy',erase)
red=np.zeros((9417,10000,3),np.uint8)+255; red[ink>0]=(190,190,190)
for L in labels:
    for x,y,m in L['glyphs']:
        r=red[y:y+m.shape[0],x:x+m.shape[1]]; a=(m/255.)[...,None]; r[:]=(r*(1-a)+np.array((20,20,200))*a).astype(np.uint8)
cv2.imwrite('g3.png',red)
print(sum(len(L['glyphs']) for L in labels),'glyphs')
