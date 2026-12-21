import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io import wavfile
R=48000;D=90.2;N=int(D*R);g=np.random.default_rng(5);t=np.arange(N)/R
T=lambda d:np.arange(int(d*R))/R
f=lambda a,k,w:sosfilt(butter(2,w,k,fs=R,output='sos'),a)
L=np.zeros(N);Rr=np.zeros(N)
def put(tm,a,v,p=0.):
    i=max(0,int(tm*R));n=min(len(a),N-i);L[i:i+n]+=a[:n]*v*(1-max(0,p));Rr[i:i+n]+=a[:n]*v*(1+min(0,p))
E=lambda pts:np.interp(t,[p[0] for p in pts],[p[1] for p in pts])
# طبقة منخفضة بلا مينور
env=E([(0,.5),(6,.7),(17,.8),(24,.95),(40,.75),(44,.5),(50,.7),(56,.9),(59.9,1),(60.0,.0),(61.3,0),(62.2,.6),(71,.7),(76.9,.35),(80.2,.3),(81.2,.5),(84,.8),(88,.5),(90.2,0)])
for fr,v,dt in((55,.5,.0),(55.3,.4,1),(82.41,.22,2),(110,.16,3),(130.81,.09,4),(164.81,.06,5)):
    w=np.sin(2*np.pi*fr*t+.6*np.sin(2*np.pi*.11*t+dt))*(.75+.25*np.sin(2*np.pi*(.05+.013*dt)*t+dt));L+=w*env*v*.16;Rr+=np.roll(w,int(R*.011*dt))*env*v*.16
air=f(g.normal(size=N),'band',[180,900]);L+=air*env*.012;Rr+=np.roll(air,3000)*env*.012
def pluck(fr,d=1.6): q=T(d);return (np.sin(2*np.pi*fr*q)+.5*np.sin(4*np.pi*fr*q)*np.exp(-q*5)+.2*np.sin(6*np.pi*fr*q)*np.exp(-q*9))*np.exp(-q*3.4)*(1-np.exp(-q*300))
b=60/72;A=[220,261.63,329.63,246.94,220,349.23,329.63,293.66];k=0;tm=7.8
while tm<88:
    quiet=(40.3<tm<45) or (57.3<tm<62) or (76.5<tm<81)
    if not quiet:
        put(tm,pluck(A[k%8]/(2 if k%4==0 else 1)),.035,.5*np.sin(k));
        if k%2==0 and tm>24: put(tm+b*.5,pluck(A[(k+3)%8]),.018,-.5)
    k+=1;tm+=b
def tick():q=T(.045);return (np.sin(2*np.pi*2600*q)+.6*np.sin(2*np.pi*4100*q))*np.exp(-q*140)+.4*g.normal(size=len(q))*np.exp(-q*260)
tm=0.2
while tm<88: 
    if not(59.95<tm<61.5): put(tm,tick(),.03 if tm<6 else .02,.4)
    tm+=b/2 if (17.8<tm<24.2 or 24.3<tm<40) else b
for i in range(16): put(.15+i*.085,tick(),.05,-.3)
def paper(d=.24):q=T(d);e=np.interp(q,np.linspace(0,d,14),np.r_[0,g.random(12)*.8+.2,0]);return f(g.normal(size=len(q)),'band',[700,6500])*e*np.exp(-q*7)+.9*np.sin(2*np.pi*85*q)*np.exp(-q*40)
def pen(d):q=T(d);return f(g.normal(size=len(q)),'band',[2300,6000])*(.55+.45*np.sin(2*np.pi*7*q))*np.sin(np.pi*q/d)**.6
def hit(v=1):q=T(1.5);return np.sin(2*np.pi*(48*q+26*(1-np.exp(-q*22))/22))*np.exp(-q*4)+.4*f(g.normal(size=len(q)),'band',[250,2200])*np.exp(-q*45)
def pinS():q=T(.12);return np.sin(2*np.pi*900*q)*np.exp(-q*60)+.5*g.normal(size=len(q))*np.exp(-q*160)
def coin(fr):q=T(.5);return (np.sin(2*np.pi*fr*q)+.6*np.sin(2*np.pi*fr*2.76*q))*np.exp(-q*11)
def rise(d):q=T(d);return f(g.normal(size=len(q)),'band',[400,3000])*(q/d)**3
def beep(fr,d=.09):q=T(d);return np.sign(np.sin(2*np.pi*fr*q))*np.exp(-q*8)
for x in(1.6,4.05,6.12,7.12,7.95,10.95,11.75,13.85,15.2,17.1,17.9,18,19.3,21.8,23.55,24.3,24.95,25.55,28.3,29.5,32.35,34.6,35.1,36.2,38.4,45.05,46.2,46.35,46.75,50.05,53.2,54.45,57.4,57.85,61.4,64.75,65.1,69.12,69.8,70.45,71.2,73.2,75.3,77,77.95,84.2): put(x,paper(g.uniform(.18,.28)),g.uniform(.10,.15),g.uniform(-.4,.4))
for x,v in((5.25,.34),(6.75,.26),(10.9,.18),(17.1,.2),(23.55,.24),(46.75,.2),(56.75,.26),(59.2,.36),(60.56,.42),(62.7,.26),(75.3,.22),(80.3,.32),(84.2,.24),(85.5,.2)): put(x,hit(),v)
for x in(25.9,26.35,27.3,35.2,51,77.1,77.2,77.3,77.4,78.05): put(x,pinS(),.12,g.uniform(-.4,.4))
for x,d in((20.25,.4),(33.6,.4),(54.8,1.4),(67.4,.5),(74.75,.3),(39.65,.17),(39.82,.17)): put(x,pen(d),.08)
for i in range(26): put(16.6+g.random()*.75,coin(g.choice([2093,2637,3136,3520])),.022,g.uniform(-.6,.6))
for i in range(4): put(21.1+i*.16,beep(880-150*i),.022)
for x,d in((4.6,.65),(58.5,.7),(79.4,.9),(82.4,1)): put(x,rise(d),.05)
M=np.stack([L,Rr],1);wavfile.write('bed.wav',R,(np.clip(M,-1,1)*32767).astype(np.int16));print(np.abs(M).max())
