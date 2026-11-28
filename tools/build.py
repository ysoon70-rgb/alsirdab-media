import subprocess, os
starts=[0,6.12,20.62,33.86,40.29,54.01,62.99,75.2,87.08,96.2,105.17]; T=110.0
N=len(starts); durs=[round((starts[i+1] if i<N-1 else T)-starts[i],3) for i in range(N)]
bright={1:-0.06,11:-0.08}
for i in range(1,N+1):
    D=durs[i-1]; b=bright.get(i,-0.03)
    z0,z1=(1.0,1.07) if i%2 else (1.07,1.0)
    bg=f"seg/bg{i:02d}.mp4"
    kb=subprocess.Popen(["python3",os.path.join(os.path.dirname(os.path.abspath(__file__)),"kenburns.py"),f"img/{i:02d}.jpg",str(D),str(z0),str(z1)],stdout=subprocess.PIPE)
    subprocess.run(["ffmpeg","-y","-v","error","-f","rawvideo","-pix_fmt","bgr24","-s","1080x1920","-r","30","-i","-","-c:v","libx264","-crf","12","-preset","veryfast","-pix_fmt","yuv420p",bg],stdin=kb.stdout,check=True); kb.wait()
    fc=(f"[0:v]eq=brightness={b}:saturation=0.8:contrast=1.08,"
        f"vignette=PI/4.5,noise=alls=7:allf=t,format=rgba[bg];[1:v]format=rgba[sh];[bg][sh]overlay=0:0[b1];"
        f"[2:v]format=rgba,fade=t=in:st=0.15:d=0.4:alpha=1[top];"
        f"[b1][top]overlay=x=0:y='if(lt(t,0.15),30,if(lt(t,0.55),30-30*(t-0.15)/0.4,0))'[b2];"
        f"[3:v]format=rgba,fade=t=in:st=0.4:d=0.35:alpha=1[cap];[b2][cap]overlay=0:0,fade=t=in:st=0:d=0.25,format=yuv420p[v]")
    if i==N: fc=fc.replace("format=yuv420p[v]",f"fade=t=out:st={D-0.8}:d=0.8,format=yuv420p[v]")
    tmp=f"seg/{i:02d}.tmp.mp4"
    cmd=["ffmpeg","-y","-v","error"]
    cmd+=["-i",bg]
    for src in ("ov/shade.png",f"ov/{i:02d}_top.png",f"ov/{i:02d}_cap.png"):
        cmd+=["-loop","1","-framerate","30","-t",str(D),"-i",src]
    cmd+=["-filter_complex",fc,"-map","[v]","-t",str(D),"-r","30","-c:v","libx264","-crf","20","-preset","veryfast","-pix_fmt","yuv420p",tmp]
    subprocess.run(cmd,check=True); os.replace(tmp,f"seg/{i:02d}.mp4")
open("seg/list.txt","w").write("".join(f"file '{i:02d}.mp4'\n" for i in range(1,N+1)))
subprocess.run(["ffmpeg","-y","-v","error","-f","concat","-safe","0","-i","seg/list.txt","-c","copy","video_only.mp4"],check=True)
