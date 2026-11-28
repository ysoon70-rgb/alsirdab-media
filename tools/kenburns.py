# Smooth sub-pixel Ken Burns (no jitter): python3 kenburns.py img.jpg DURATION Z0 Z1 | ffmpeg -f rawvideo -pix_fmt bgr24 -s 1080x1920 -r 30 -i - ...
import cv2,sys,numpy as np
img,D,z0,z1=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4])
W,H,FPS=1080,1920,30
src=cv2.imread(img); h,w=src.shape[:2]
s=max(W/w,H/h)*2  # supersample 2x, cover-fit
src=cv2.resize(src,(round(w*s),round(h*s)),interpolation=cv2.INTER_LANCZOS4)
h,w=src.shape[:2]; cx,cy=w/2,h/2; base=max(W/w,H/h)
n=round(D*FPS); out=sys.stdout.buffer
for f in range(n):
    p=f/max(n-1,1)  # linear zoom
    z=z0+(z1-z0)*p; k=base*z
    M=np.float32([[k,0,W/2-k*cx],[0,k,H/2-k*cy]])
    out.write(cv2.warpAffine(src,M,(W,H),flags=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).tobytes())
