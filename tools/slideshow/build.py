"""Sirdab slideshow builder. Usage: python3 build.py slides.json IMG_DIR OUT_DIR
slides.json: [{"img":"01","k":"kicker","b":"big line","c":"gold line"}, ...] (8 items)
Needs: google-chrome, npm i @fontsource/cairo in /tmp (FONT_DIR env to override)."""
import json, os, subprocess, sys
spec, IMG, OUT = sys.argv[1], os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3])
F = os.environ.get('FONT_DIR', '/tmp/node_modules/@fontsource/cairo/files')
S = json.load(open(spec)); os.makedirs(OUT, exist_ok=True)
css = f"""@font-face{{font-family:C;src:url(file://{F}/cairo-arabic-800-normal.woff2);font-weight:800}}
@font-face{{font-family:C;src:url(file://{F}/cairo-arabic-700-normal.woff2);font-weight:700}}
*{{margin:0;padding:0}}body{{width:1080px;height:1920px;overflow:hidden;background:#000;font-family:C;direction:rtl}}
.bg{{position:absolute;inset:0;background-size:cover;background-position:center}}
.sh{{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,0) 22%,rgba(0,0,0,0) 38%,rgba(0,0,0,.85) 58%,rgba(0,0,0,.92) 78%,rgba(0,0,0,.6) 100%)}}
.brand{{position:absolute;top:120px;width:100%;text-align:center;color:#C9A24F;font-weight:700;font-size:38px;letter-spacing:2px}}
.box{{position:absolute;top:1080px;right:90px;left:90px;text-align:center}}
.k{{display:inline-block;color:#000;background:#C9A24F;font-weight:700;font-size:40px;padding:6px 30px;border-radius:8px;margin-bottom:34px}}
.b{{color:#fff;font-weight:800;font-size:86px;line-height:1.25}}
.c{{color:#C9A24F;font-weight:800;font-size:62px;line-height:1.3;margin-top:26px}}
.n{{position:absolute;top:1640px;width:100%;text-align:center;color:#bbb;font-weight:700;font-size:34px}}"""
for i, s in enumerate(S, 1):
    extra = '<div class="n">تابع <span dir=ltr>@alsirdab.story</span> للقصة الجاية</div>' if i == len(S) else ('<div class="n">اسحب ←</div>' if i == 1 else '')
    img = next(p for p in (f"{IMG}/{s['img']}.jpg", f"{IMG}/{s['img']}.png", f"{IMG}/{s['img']}") if os.path.exists(p))
    h = f'<html><head><meta charset=utf-8><style>{css}</style></head><body><div class=bg style="background-image:url(file://{img})"></div><div class=sh></div><div class=brand>السرداب</div><div class=box><div class=k>{s["k"]}</div><div class=b>{s["b"]}</div><div class=c>{s["c"]}</div></div>{extra}</body></html>'
    hp = f'{OUT}/s{i}.html'; open(hp, 'w').write(h)
    png = f'{OUT}/s{i}.png'
    subprocess.run(['google-chrome', '--headless', '--no-sandbox', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', '--window-size=1080,1920', f'--screenshot={png}', f'file://{hp}'], capture_output=True)
    from PIL import Image
    Image.open(png).convert('RGB').save(f'{OUT}/s{i}.jpg', quality=92); os.remove(png); os.remove(hp)
    print('ok', i)
