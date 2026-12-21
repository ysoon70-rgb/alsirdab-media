import cv2,numpy as np,json,re
rng=np.random.default_rng(12);G=cv2.GaussianBlur
def N(h,w,s,a):
    k=max(1,int(s/3));q=cv2.resize(G(rng.random((h//k+2,w//k+2)).astype(np.float32),(0,0),s/k),(w,h),interpolation=cv2.INTER_CUBIC);return (q-q.mean())/q.std()*a
def sepia(im,c=1.15,b=0):
    g=cv2.createCLAHE(2,(6,6)).apply(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)).astype(np.float32);g=np.clip((g-128)*c+128+b,6,245);return g[...,None]*np.array([.66,.86,1.])
def burnt(n,im,W,H,cx=.5,cy=.5,z=1,col=False,c=1.15,b=0):
    h,w=im.shape[:2];s=max(W/w,H/h)*z;im=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC);h,w=im.shape[:2];x=int((w-W)*cx);y=int((h-H)*cy);im=im[y:y+H,x:x+W];im=im.astype(np.float32) if col else sepia(im,c,b)
    p=40;H2,W2=H+2*p,W+2*p;Y,X=np.mgrid[:H2,:W2].astype(np.float32);d=np.minimum(np.minimum(X-p,W+p-X),np.minimum(Y-p,H+p-Y))
    im=cv2.copyMakeBorder(im,p,p,p,p,cv2.BORDER_REPLICATE);e=d+N(H2,W2,34,13)+N(H2,W2,9,5)+N(H2,W2,2,1.6)-10
    bn=np.clip(e/34,0,1)[...,None];im=im*(.08+.92*bn**.8)+np.array([20,60,120])*np.exp(-((e-24)/9)**2)[...,None]*.6
    st=np.clip(N(H2,W2,60,.12)+1,.7,1.2)[...,None];cv2.imwrite(n+'.png',np.dstack([np.clip(im*st,0,255),np.clip(e,0,1)*255]).astype(np.uint8))
R=cv2.imread
# مكينة سنجر
m=R('m1.jpg');y0,y1,x0,x1=1000,1625,520,1475;c=m[y0:y1,x0:x1];g=cv2.cvtColor(c,cv2.COLOR_BGR2GRAY);sat=cv2.cvtColor(c,cv2.COLOR_BGR2HSV)[...,1]
mk=((g<150)).astype(np.uint8);mk[588:]=0
mk=cv2.morphologyEx(mk,cv2.MORPH_CLOSE,np.ones((13,13)));n,l,st,_=cv2.connectedComponentsWithStats(mk);mk=(l==1+np.argmax(st[1:,4])).astype(np.uint8)*255
s=1.35;c=cv2.resize(c,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC);mk=G(cv2.resize(mk,(c.shape[1],c.shape[0])),(0,0),1.6);p=50
c=cv2.convertScaleAbs(c,alpha=1.3,beta=10);c=cv2.copyMakeBorder(c,p,p,p,p,cv2.BORDER_REPLICATE);mk=cv2.copyMakeBorder(mk,p,p,p,p,cv2.BORDER_CONSTANT)
dist=cv2.distanceTransform((mk<127).astype(np.uint8),cv2.DIST_L2,5);out=np.clip((13+N(*dist.shape,14,2.2)-dist)*1.2,0,1);a=(mk/255.)[...,None]
cv2.imwrite('mach.png',np.dstack([c*a+np.array([150,196,218])*(1-a),out*255]).astype(np.uint8))
burnt('m2p',R('m2.jpg'),860,1120,.5,.62,1.12,False,1.2,12);burnt('needle',R('m2.jpg'),900,900,.42,.86,1.75,False,1.25,18)
mkt=R('market.jpg')
for a,b,c,d in((1500,1700,180,540),(1400,1560,1080,1330)): mkt[a:b,c:d]=G(mkt[a:b,c:d],(0,0),22)
burnt('marketp',mkt,880,900,.4,.75,1.15,False,1.35,40);burnt('tubep',R('tube.jpg'),820,1000,.42,.28,1.3,False,1.2,-18)
burnt('hallp',R('hall.jpg'),1080,1500,.5,.45,1,False,1.3,18)
def paper(n,W,H,base,v=1.):
    im=np.full((H,W,3),255,np.float32);p=(np.array(base,np.float32)+(N(H,W,120,9)+N(H,W,26,5)+N(H,W,2,3.5)+N(H,W,1,2.5))[...,None]*v)
    for _ in range(3):
        x,y,r=rng.integers(0,W),rng.integers(0,H),rng.integers(90,170);Y,X=np.mgrid[:H,:W];q=np.hypot(X-x,Y-y)+N(H,W,20,4);p-=(np.exp(-((q-r)/5)**2)*20+(q<r)*5)[...,None]*np.array([1.2,1,.7])
    burnt(n,p,W,H,.5,.5,1,True)
paper('old',900,1150,(150,196,222));paper('card',900,460,(158,205,230));paper('slip',620,420,(150,198,224))
# طاولة خشب مظلمة
H,W=2100,1260;t=np.zeros((H,W),np.float32)
for s,a in((1,3),(3,5),(9,7)): t+=cv2.resize(N(H//1,W//14,s,a),(W,H),interpolation=cv2.INTER_CUBIC)*.6
wv=N(H,W,90,16);X,Y=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32));t=cv2.remap(t,X+wv,Y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
t=t+N(H,W,1,2)+N(H,W,160,6)
for x in range(0,W,315): t[:, max(0,x-3):x+3]-=26
cv2.imwrite('table.jpg',np.clip(np.array([34,48,66],np.float32)+t[...,None]*np.array([.7,.9,1.1]),0,255).astype(np.uint8),[1,92])
w=json.load(open('words.json'));w=w.get('words',w) if isinstance(w,dict) else w;o=[];b=False
for q in w:
    s=q['text'].strip()
    if q.get('type')!='word' or not s: continue
    if s.startswith('['): b=True
    if not b:
        k=re.sub('[\u064b-\u0652]','',s);o.append([round(q['start'],2),round(q['end'],2),k])
    if s.endswith(']'): b=False
ph=[];cur=[]
for q in o:
    cur.append(q);n=len(cur)
    if re.search('[…،.:؟]$',q[2]) and (n>2 or q[2][-1] in '.؟…') or n>=7: ph.append(cur);cur=[]
if cur: ph.append(cur)
open('words.js','w').write('window.PH='+json.dumps([[[a,b,re.sub('[…،.:]+$','',c)] for a,b,c in p] for p in ph],ensure_ascii=False));print(len(o),len(ph));print([' '.join(c[2] for c in p) for p in ph])
