import pickle,numpy as np,cv2,sys
def draw(name,x,y,w,h,k,D=None):
    D=D or pickle.load(open('v_fin.pkl','rb')); S=2; k*=S; o=np.full((int(h*k),int(w*k),3),(186,216,236),np.uint8); Z=lambda p:np.round((np.asarray(p)-(x,y))*k*16).astype(np.int32); L=D['lines']
    vis=lambda p:not(p[:,0].max()<x-20 or p[:,0].min()>x+w+20 or p[:,1].max()<y-20 or p[:,1].min()>y+h+20)
    cv2.fillPoly(o,[Z(r) for r in D['water']],(172,178,168),cv2.LINE_AA,4); st=lambda p,c,t,cl=False: cv2.polylines(o,[Z(p)],cl,c,max(1,int(round(t*k))),cv2.LINE_AA,4)
    for r in D['water']:
        if vis(r): st(r,(80,90,85),1.6,True)
    for p in D['pier']: cv2.fillPoly(o,[Z(p)],(186,216,236),cv2.LINE_AA,4); st(p,(50,60,80),1.4,True)
    for p in D['build']:
        if vis(p): cv2.fillPoly(o,[Z(p)],(138,172,198),cv2.LINE_AA,4); st(p,(50,60,80),1.4,True)
    st(D['cem'],(50,60,80),1.4,True)
    for p in D['grave']: cv2.fillPoly(o,[Z(p)],(70,85,105),cv2.LINE_AA,4)
    from graph import resample
    def dashed(p,c,t,pat):
        q=resample(p,1.); i=0;j=0
        while i<len(q)-1:
            n=int(pat[j%len(pat)]); 
            if j%2==0: st(q[i:i+n+1],c,t)
            i+=n;j+=1
    for p in L['dry']: dashed(p,(150,160,140),4,(16,9))
    for p in L['trail']:
        if vis(p): dashed(p,(50,70,95),2.2,(7,6))
    for n,t in(('track',2.4),('minor',4),('major',5.6)):
        for p in L[n]:
            if vis(p): st(p,(28,36,48),t)
    for p in L['county']: dashed(p,(40,40,60),6,(24,8,6,8))
    for p in L['state']: dashed(p,(30,30,45),10,(48,10,9,10,9,10))
    for p in L['rail']:
        st(p,(20,24,30),8); 
        q=resample(p,1.)[20::44]
        for a in q: cv2.circle(o,tuple(Z(a)),int(1.8*k*16),(210,230,240),-1,cv2.LINE_AA,4)
    for a in D.get('station',[]): cv2.circle(o,tuple(Z(a[:2])),int(9.5*k*16),(20,24,30),-1,cv2.LINE_AA,4); cv2.circle(o,tuple(Z(a[:2])),int(3*k*16),(210,230,240),-1,cv2.LINE_AA,4)
    for a,r in D['ring']: cv2.circle(o,tuple(Z(a)),int(r*k*16),(186,216,236),-1,cv2.LINE_AA,4); cv2.circle(o,tuple(Z(a)),int(r*k*16),(28,36,48),int(4*k),cv2.LINE_AA,4)
    cv2.imwrite(name,cv2.resize(o,None,fx=1/S,fy=1/S,interpolation=cv2.INTER_AREA))
if __name__=='__main__':
    draw('f_a.png',3400,2300,3600,2700,.5); draw('f_b.png',6700,2500,2700,3100,.6); draw('f_sd.png',8300,4500,800,760,1.6); draw('f_c.png',400,5200,5400,2300,.36); draw('f_d.png',4200,700,2900,2200,.6); draw('f_bw.png',5250,4650,560,560,1.6)
