# ink + water outlines -> smoothed, simplified, clipped into tiles, packed
import numpy as np,cv2,gzip,json,time,math,pickle,shapely
from shapely.geometry import Polygon,box
from shapely import STRtree
from skimage.measure import find_contours
t0=time.time(); g3=cv2.GaussianBlur
m=np.load('map.npy'); v=m.max(2); clean=np.load('clean.npy'); lab=np.load('lab.npy'); H,W=clean.shape
def smooth(p,sig):
    """gaussian along the closed outline with a counter step so strokes don't thin out"""
    q=p[:-1]
    if len(q)<8: return p
    from scipy.ndimage import gaussian_filter1d as gf
    a=gf(q,sig,axis=0,mode='wrap'); b=gf(a,sig,axis=0,mode='wrap'); a=a+(a-b); return np.vstack([a,a[:1]])
def rings(field,lv,sig,tol,minA):
    out=[]
    for c in find_contours(field,lv):
        if len(c)<5 or not np.allclose(c[0],c[-1]): continue
        p=smooth(c[:,::-1]+.5,sig); A=.5*np.sum(p[:-1,0]*p[1:,1]-p[1:,0]*p[:-1,1])
        if abs(A)<minA: continue
        r=cv2.approxPolyDP((p[:-1]*16).astype(np.int32),tol*16,True)[:,0]/16. if False else np.asarray(shapely.simplify(shapely.LineString(p),tol).coords)
        if len(r)<4: continue
        out.append(r)
    return out
def pad(f): f=f.copy(); f[0]=f[-1]=0; f[:,0]=f[:,-1]=0; return f
import sys
ell=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
if sys.argv[1]=='ink':
    # ink: original softness where the ink is original, hard where mended
    soft=np.clip((200-v.astype(np.float32))/170,0,1); near=cv2.dilate(clean,np.ones((3,3),np.uint8)); orig=(lab>0)
    f=soft*near; f[orig&(clean==0)]=0; f=np.where((clean>0)&~orig,1,f); f=np.maximum(f,clean*.62); f=g3(f,(0,0),.75)
    ell=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
    from skimage.morphology import skeletonize
    hard=(f>.45).astype(np.uint8); sk=skeletonize(clean>0); dt=cv2.distanceTransform(clean,cv2.DIST_L2,5); S=sk.astype(np.float32); hwid=g3(dt*S,(0,0),8)/np.maximum(g3(S,(0,0),8),1e-4); sd=(slice(4500,5500),slice(8650,9750)); q=g3((dt*S)[sd],(0,0),3)/np.maximum(g3(S[sd],(0,0),3),1e-4); hwid[sd]=q-.45
    cls=(hwid>1.72)&sk; n,l,s,_=cv2.connectedComponentsWithStats(cls.astype(np.uint8),connectivity=8); tiny=s[:,4]<9; tiny[0]=False; cls&=~tiny[l]; cls|=sk&(dt>3.1)
    _,L=cv2.distanceTransformWithLabels((~sk).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(L.max()+1,np.uint8); lut[L[sk]]=cls[sk]; major=lut[L]*cv2.dilate(hard,ell(1))
    major=cv2.morphologyEx(major,cv2.MORPH_CLOSE,ell(6))*cv2.dilate(hard,ell(1)); hand=(slice(2556,2640),slice(4495,4668)); wipe=(major[hand]==0)&(hwid[hand]<9); f[hand]=np.where(wipe,0,f[hand])
    bold=rings(pad(np.where(major>0,f,0)),.5,1.4,.3,9); thin=np.where(cv2.erode(major,ell(1))>0,0,f); thin=np.where((major>0)&(thin>0),thin,thin)
    fine=rings(pad(thin),.5,1.0,.28,6)
    print('bold',len(bold),sum(map(len,bold)),'fine',len(fine),sum(map(len,fine)),round(time.time()-t0,1))

    pickle.dump((bold,fine),open('r_ink.pkl','wb'))
else:
    # water: cooler hue than the paper
    b,r=m[...,0].astype(np.float32),m[...,2].astype(np.float32); ok=(v>105).astype(np.uint8)*(lab==0); ok=cv2.erode(ok,np.ones((3,3),np.uint8)).astype(np.float32); den=g3(ok,(0,0),1.6); ratio=g3((r/np.maximum(b,1))*ok,(0,0),1.6)/np.maximum(den,1e-3)
    known=(den>.10); cls=(ratio<1.285)
    _,L=cv2.distanceTransformWithLabels((~known).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(L.max()+1,np.uint8); lut[L[known]]=cls[known]; wm=lut[L]
    wm=cv2.morphologyEx(wm,cv2.MORPH_OPEN,ell(1))
    n,l,s,_=cv2.connectedComponentsWithStats(wm); keep=s[:,4]>320; keep[0]=False
    # trust thin patches only where they are creeks: away from erased lettering, Saint Denis blocks and the Wapiti sketch
    er=cv2.dilate(np.load('erase.npy'),ell(5)); strong=np.where(den>.1,g3((r/np.maximum(b,1))*ok,(0,0),3)/np.maximum(g3(ok,(0,0),3),1e-3),9)<1.27; strong=cv2.erode(strong.astype(np.uint8),ell(4)); sure=np.bincount(l.ravel(),strong.ravel(),n); inr=np.bincount(l.ravel(),er.ravel(),n)/np.maximum(s[:,4],1); solid=s[:,4]/np.maximum(s[:,2]*s[:,3],1)
    keep&=(sure>60)|((inr<.12)&(np.hypot(s[:,2],s[:,3])>70))
    wm=keep[l].astype(np.uint8); wm[1620:1830,6680:6868]=0; cv2.fillPoly(wm,[(np.array([(1135,1040),(1200,905),(1400,940),(1560,920),(1740,950),(1800,1050),(1838,1170),(1800,1235),(1640,1400),(1400,1430),(1340,1290),(1130,1180)])/1.3+(7600,4000)).astype(np.int32)],0); inv=1-wm; n,l,s,_=cv2.connectedComponentsWithStats(inv); hol=s[:,4]<90; hol[0]=False; wm[hol[l]]=1
    np.save('water.npy',wm); wf=g3(wm.astype(np.float32),(0,0),1.4); water=rings(pad(wf),.5,1.5,.45,120)
    print('water rings',len(water),'pts',sum(map(len,water)),round(time.time()-t0,1))

    pickle.dump(water,open('r_water.pkl','wb'))
