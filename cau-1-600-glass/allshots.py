import sys
from playwright.sync_api import sync_playwright
from PIL import Image
ns=[int(x) for x in sys.argv[1].split(',')]; t=sys.argv[2]; out=sys.argv[3]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':420,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto('file:///home/claude/b50/index.html#c1'); pg.wait_for_timeout(600); ims=[]
    for n in ns:
        pg.goto(f'file:///home/claude/b50/index.html#c{n}'); pg.reload(); pg.wait_for_timeout(450)
        tt=t.split('/')[(ns.index(n))%len(t.split('/'))]
        pg.evaluate(f"window.__T({tt})"); pg.wait_for_timeout(350)
        f=f'/tmp/q{n}.png'; pg.locator('#view').screenshot(path=f); ims.append(Image.open(f).resize((420,300)))
    print('errors',errs[:8]); b.close()
w,h=420,300; cols=2; rows=(len(ims)+1)//2
sh=Image.new('RGB',(w*cols,h*rows))
for i,im in enumerate(ims): sh.paste(im,((i%cols)*w,(i//cols)*h))
sh.save(out)
