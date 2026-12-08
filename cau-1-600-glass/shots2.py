import sys
from playwright.sync_api import sync_playwright
mode=sys.argv[1] if len(sys.argv)>1 else 'm'
vp={'m':{'width':390,'height':844},'d':{'width':1440,'height':900}}[mode]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport=vp,device_scale_factor=1,is_mobile=(mode=='m'),has_touch=(mode=='m'))
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto('file:///home/claude/b50/index.html'); pg.wait_for_timeout(1200)
    def s(n): pg.wait_for_timeout(500); pg.screenshot(path=f'/tmp/u_{mode}_{n}.png')
    s('home')
    pg.click('[data-act=tab][data-v=learn] >> visible=true'); s('learn')
    pg.click('[data-act=list][data-k=cat5]'); s('cat')
    pg.click('[data-act=opencat] >> nth=2'); pg.wait_for_timeout(1500); s('q0')
    pg.click('.opt >> nth=1'); pg.wait_for_timeout(600); s('q1')
    pg.click('[data-act=grid] >> visible=true'); s('drawer')
    pg.click('[data-act=dclose] >> nth=0',force=True) if False else pg.keyboard.press('Escape')
    print('errors',errs[:8]); b.close()
