# continuous creeks: least-cost centre lines through the water evidence
import numpy as np,cv2,pickle,time
from skimage.graph import route_through_array
from graph import *
t=time.time(); j=np.load('wm1.npy',mmap_mode='r'); ev=np.load('ev.npy',mmap_mode='r'); f=np.load('f.npy',mmap_mode='r'); er=np.load('erase.npy',mmap_mode='r'); fdt=np.load('fdt.npy',mmap_mode='r')
A=lambda x,y:((x+1050)/.3,(y+230)/.3); B=lambda x,y:((x+1050)/.3,(y+1100)/.3); C=lambda x,y:(x/.3,(y+1550)/.3)
R={'spider_w':[A(426,40),A(445,68),A(490,95),A(490,200),A(475,243)],'spider_e':[A(568,90),A(566,180),A(550,197),A(515,222),A(497,247),A(470,252)],
'deadboot':[A(343,246),A(346,268),A(370,322)],'beartooth':[A(410,440),A(437,440),A(460,480),A(480,520),A(520,580),A(565,645),A(566,680),A(583,757)],
'whinyard':[A(787,390),A(804,416),A(845,466)],'little':[A(133,560),A(134,600),A(150,662),A(200,705),A(240,735),A(270,750),A(330,742),A(375,770),A(410,797),A(440,820),A(522,846)],
'kamassa1':[A(1702,205),A(1688,230),A(1650,260),A(1610,325),A(1575,370)],'kamassa2':[A(1505,630),A(1545,650),A(1545,680),A(1530,700)],
'montana0':[A(57,868),A(92,960),A(110,992)],'montana1':[A(222,1035),A(243,1045),A(262,1080),A(280,1110)],
'hawks':[A(283,920),A(310,968),A(345,1000),A(370,1018),A(430,1065),A(490,1085),A(520,1113),A(550,1140)],
'aurora':[B(160,440),B(178,480),B(205,530),B(228,583),B(250,592)],
'heart':[A(1165,738),A(1190,743),A(1205,742)],
'gap5':[(6868,1930),(6872,1950),(6872,1976)],'gap6':[(6842,2112),(6828,2140),(6815,2175)],'gap1':[(5912,2862),(5858,2926)],'gap2':[(5466,3276),(5406,3340),(5378,3396)],'gap3':[(5770,3618),(5800,3604)],'gap4':[(8534,3420),(8580,3430)],
'ringneck':[(7443,4258),(7447,4282),(7443,4310),(7483,4278),(7510,4300),(7538,4350),(7585,4395),(7630,4440),(7670,4480),(7740,4500)]}
out=[]
for name,pts in R.items():
    P=[]
    for a,b in zip(pts[:-1],pts[1:]):
        x0=int(min(a[0],b[0]))-90; y0=int(min(a[1],b[1]))-90; x1=int(max(a[0],b[0]))+90; y1=int(max(a[1],b[1]))+90
        J=np.asarray(j[y0:y1,x0:x1]); E=np.asarray(ev[y0:y1,x0:x1]); F=np.asarray(f[y0:y1,x0:x1]); D=np.asarray(fdt[y0:y1,x0:x1]).astype(np.float32); er_=np.asarray(er[y0:y1,x0:x1])
        cost=np.full(J.shape,26.,np.float32); cost[(F>0)&(D<1.95)]=9; e=E.astype(np.float32); e[er_>0]=0; e=cv2.GaussianBlur(e,(0,0),1.); cost=np.minimum(cost,np.where(e>110,3.5,99)); 
        d=cv2.distanceTransform(J,cv2.DIST_L2,5); cost=np.where(J>0,1+2.2/(d+.6),cost)
        def snap(p):
            px,py=int(p[0])-x0,int(p[1])-y0; r=26; w=cost[max(0,py-r):py+r,max(0,px-r):px+r]; k=np.unravel_index(np.argmin(w+.03*np.hypot(*(np.indices(w.shape)-r))),w.shape); return (k[0]+max(0,py-r),k[1]+max(0,px-r))
        s=(int(P[-1][1])-y0,int(P[-1][0])-x0) if P else snap(a)
        path,_=route_through_array(cost,s,snap(b),fully_connected=True,geometric=True); path=np.array(path); w=d[path[:,0],path[:,1]]
        P+= [(x+x0,y+y0,r) for (y,x),r in zip(path,w)][1 if P else 0:]
    P=np.array(P,float); out.append((name,P)); print(name,len(P),'in water',round((P[:,2]>0).mean(),2))
pickle.dump(out,open('v_creeks.pkl','wb')); print(round(time.time()-t,1))
