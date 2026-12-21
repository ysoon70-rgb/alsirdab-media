import sys,base64,subprocess
sys.path.insert(0,'/tmp'); import t as T
from playwright.sync_api import sync_playwright
def route(r):
    u=r.request.url
    if 'f.test' in u: return r.fulfill(path='/home/claude/red/'+u.split('f.test/')[1])
    return T.route(r)
def main(mode,*a):
    with sync_playwright() as p:
        b=p.chromium.launch(); g=b.new_page(viewport={'width':1080,'height':1920}); g.on('pageerror',lambda e:print('ERR',e)); g.route('**/*',route)
        g.goto('http://f.test/film.html'); g.evaluate('ready')
        if mode=='still':
            from PIL import Image; import io
            ts=[float(q) for q in a[0].split(',')]; n=len(ts); C=8; R=-(-n//C)
            s=Image.new('RGB',(C*248,R*440))
            for i,t in enumerate(ts):
                im=Image.open(io.BytesIO(base64.b64decode(g.evaluate('t=>shot(t)',t).split(',')[1]))); s.paste(im.resize((244,434)),(i%C*248,i//C*440))
            s.save('/tmp/st.jpg',quality=90)
        else:
            f0,f1,o=int(a[0]),int(a[1]),a[2]
            ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-threads','1','-pix_fmt','yuv420p','-vf','scale=in_range=pc:out_range=tv','-color_range','tv',o],stdin=subprocess.PIPE)
            for f in range(f0,f1): ff.stdin.write(base64.b64decode(g.evaluate('t=>shot(t)',f/30).split(',')[1]))
            ff.stdin.close(); print(o,ff.wait())
        b.close()
main(*sys.argv[1:])
