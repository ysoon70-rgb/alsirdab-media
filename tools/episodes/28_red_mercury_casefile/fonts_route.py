import sys,re,asyncio,glob
from playwright.sync_api import sync_playwright
NM='/tmp/tl/node_modules/'
def css():
    o=''
    for f,n,ws in(('alexandria','Alexandria',(700,900)),('readex-pro','Readex Pro',(400,600)),('unbounded','Unbounded',(600,)),('cairo','Cairo',(700,900)),('aref-ruqaa','Aref Ruqaa',(700,)),('playpen-sans-arabic','Playpen Sans Arabic',(700,))):
        for w in ws:
            for sub,ur in(('arabic','U+0600-06FF,U+FB50-FEFF'),('latin','U+0000-00FF')):
                o+=f"@font-face{{font-family:'{n}';font-weight:{w};src:url(https://fonts.gstatic.com/{f}/files/{f}-{sub}-{w}-normal.woff2);unicode-range:{ur}}}"
    return o
def route(r):
    u=r.request.url
    try:
        if 'googleapis' in u: return r.fulfill(body=css(),content_type='text/css')
        if 'gstatic' in u: return r.fulfill(path=NM+'@fontsource/'+u.split('.com/')[1],headers={'access-control-allow-origin':'*'})
        if 'three.min' in u: return r.fulfill(path=NM+'three/build/three.min.js')
        if 't.test' in u: return r.fulfill(path='/home/claude/thakai/'+(u.split('t.test/')[1].split('#')[0] or 'index.html'))
    except Exception as e: print('miss',u)
    r.abort()
def run(shots):
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for name,(w,h),hsh,js in shots:
            g=b.new_page(viewport={'width':w,'height':h}); g.on('pageerror',lambda e:print(name,'ERR',e)); g.on('console',lambda m:m.type in('error',) and print(name,m.text[:300]))
            g.add_init_script('window.__stop=1'); g.route('**/*',route); g.goto('http://t.test/'+hsh); g.wait_for_timeout(700)
            g.evaluate('__t.step(.03)'); g.wait_for_timeout(300); r=g.evaluate(js) if js else None
            g.wait_for_timeout(1900 if hsh else 1100)
            if hsh or js: g.evaluate('__t.step(.03)')
            if hsh=='#office': g.evaluate('__t.office(1)')
            g.wait_for_timeout(300)
            print(name,r,'overflow',g.evaluate('document.getElementById("page").scrollWidth-innerWidth'),'nogl',g.evaluate('document.body.classList.contains("nogl")')); g.screenshot(path=f'/tmp/{name}.png'); g.close()
        b.close()
