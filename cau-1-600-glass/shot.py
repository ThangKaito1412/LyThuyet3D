import sys
from playwright.sync_api import sync_playwright
args=sys.argv[1:]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':420,'height':900})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    for a in args:
        n,t=a.split('@')
        pg.goto(f'file:///home/claude/b50/index.html#c{n}'); pg.reload(); pg.wait_for_timeout(900)
        pg.evaluate(f"window.__T({t})"); pg.wait_for_timeout(600)
        pg.locator('#view').screenshot(path=f'/tmp/b{n}_{t}.png')
    print('errors',errs[:6]); b.close()
