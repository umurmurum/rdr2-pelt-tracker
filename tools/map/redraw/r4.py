import numpy as np,cv2,pickle,time,math,collections
from scipy.spatial import cKDTree
from graph import *
t=time.time(); nodes,C=pickle.load(open('v_chain.pkl','rb')); RT=pickle.load(open('v_routes.pkl','rb')); W=pickle.load(open('v_water.pkl','rb')); H,Wd=9417,10000
routed=np.zeros((H,Wd),np.uint8)
for (k,n),(q,r,_) in RT.items(): cv2.polylines(routed,[q.astype(np.int32)],False,1,11 if k=='rail' else (13 if r>4.4 else 9))
shore=np.zeros((H,Wd),np.uint8); cv2.polylines(shore,[np.round(r).astype(np.int32) for r in W],True,1,15)
CITY=np.array([(8480,4900),(8480,4770),(8560,4700),(9010,4700),(9060,4860),(9050,5060),(8960,5160),(8430,5190),(8420,5050),(8520,5040),(8520,4960)]); city=np.zeros((H,Wd),np.uint8); cv2.fillPoly(city,[CITY.astype(np.int32)],1)
def frac(m,p): q=p.astype(int); return m[q[:,1].clip(0,H-1),q[:,0].clip(0,Wd-1)].mean()
roads=[];dash=[];thin=[];rest=[];urban=[]
for c in C:
    p=c['p']; L=c['L']; r=c['r']
    if len(p)<2: continue
    if frac(routed,p)>.62: continue
    # cut away the parts that run on a railway or border at either end
    s=frac(shore,p)
    if frac(city,p)>.6: urban.append(c); continue
    if r<1.85 and s>.55: continue
    if r<1.85:
        if L<26 and not c['closed']: dash.append(c)
        else: thin.append(c)
        continue
    if L>=34 or (c['na'] and c['nb'] and L>12): 
        if r<3.0 and s>.8 and L<150: rest.append(c); continue
        roads.append(c)
    else: rest.append(c)
print('roads',len(roads),'dash',len(dash),'thin',len(thin),'urban',len(urban),'rest',len(rest))
# ---- trails: chain the dashes
E=[];own=[]
for i,c in enumerate(dash):
    p=c['p']
    if c['L']<3.5: continue
    v=p[-1]-p[0]; v=v/(np.hypot(*v)+1e-9); E+= [p[0],p[-1]]; own+=[(i,0,-v),(i,1,v)]
E=np.array(E); T=cKDTree(E); cand=[]
for k,(i,e,v) in enumerate(own):
    for m in T.query_ball_point(E[k],19):
        j,g,u=own[m]
        if m<=k or i==j: continue
        d=E[m]-E[k]; L=np.hypot(*d); 
        if L<1: d=v; L=1
        n=d/L; a=v@n; b=-(u@n)
        if L>4 and (a<.35 or b<.35) or -(v@u)<.15: continue
        cand.append((L*(1+1.5*(2-a-b)),k,m))
lk={}
for _,k,m in sorted(cand):
    if k in lk or m in lk: continue
    lk[k]=m; lk[m]=k
key={(i,e):k for k,(i,e,_) in enumerate(own)}; seen=set(); trails=[]
for (i,e) in list(key):
    if i in seen: continue
    cur=(i,0);g=0; vis={i}
    while key[cur] in lk:
        o=own[lk[key[cur]]]
        if o[0] in vis: break
        vis.add(o[0]); cur=(o[0],1-o[1])
    pts=[];n=0;k=cur; loop=set()
    while True:
        if k[0] in loop: break
        loop.add(k[0]); seen.add(k[0]); p=dash[k[0]]['p']; pts.append(p if k[1]==0 else p[::-1]); n+=1
        z=lk.get(key[(k[0],1-k[1])])
        if z is None: break
        k=(own[z][0],own[z][1])
    q=np.vstack(pts); L=np.hypot(*np.diff(q,axis=0).T).sum()
    if n>=4 and L>45: trails.append(q)
    else: rest+= [dash[a] for a in loop]
print('trails',len(trails),round(sum(np.hypot(*np.diff(q,axis=0).T).sum() for q in trails)))
pickle.dump(dict(roads=roads,thin=thin,trails=trails,urban=urban,rest=rest,routes=RT),open('v_lines.pkl','wb')); print(round(time.time()-t,1))
def draw(name,x,y,w,h,k):
    o=np.full((int(h*k),int(w*k),3),(186,216,236),np.uint8); Z=lambda p:[np.round((np.asarray(p)-(x,y))*k*16).astype(np.int32)]
    cv2.fillPoly(o,[Z(r)[0] for r in W],(172,178,168),cv2.LINE_AA,4)
    for q in trails: cv2.polylines(o,Z(smooth(q,6)),False,(40,130,40),1,cv2.LINE_AA,4)
    for c in roads: cv2.polylines(o,Z(smooth(c['p'],6,c['closed'])),False,(20,20,60) if c['r']<2.55 else (0,0,0),1 if c['r']<2.55 else 2,cv2.LINE_AA,4)
    for c in thin: cv2.polylines(o,Z(c['p']),False,(200,60,0),1,cv2.LINE_AA,4)
    for c in rest: cv2.polylines(o,Z(c['p']),False,(200,0,200),1,cv2.LINE_AA,4)
    for (kk,n),(q,r,_) in RT.items(): cv2.polylines(o,Z(smooth(q,8)),False,(30,30,220) if kk=='rail' else (180,90,20),2,cv2.LINE_AA,4)
    cv2.imwrite(name,o)
if __name__=='__main__':
    draw('l_a.png',3400,2300,3600,2700,.5); draw('l_b.png',6700,2500,2700,3100,.6); draw('l_c.png',500,5300,5400,2300,.36)
