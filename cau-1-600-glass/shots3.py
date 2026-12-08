import sys
from playwright.sync_api import sync_playwright
mode=sys.argv[1]; th=sys.argv[2] if len(sys.argv)>2 else 'dark'
vp={'m':{'width':390,'height':844},'d':{'width':1440,'height':900}}[mode]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport=vp,is_mobile=(mode=='m'),has_touch=(mode=='m'),color_scheme=th)
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto('file:///home/claude/b50/index.html'); pg.wait_for_timeout(1000)
    def s(n,full=False): pg.wait_for_timeout(500); pg.screenshot(path=f'/tmp/v_{mode}{th[0]}_{n}.png',full_page=full)
    s('home',True)
    pg.click('[data-act=tab][data-v=exams] >> visible=true'); s('exams',True)
    pg.click('[data-act=randexam]'); pg.wait_for_timeout(1500); s('exam')
    pg.click('.opt >> nth=0'); pg.wait_for_timeout(300); s('exam_sel')
    pg.evaluate("document.querySelector('[data-act=grid]').click()"); pg.wait_for_timeout(300); s('drawerx')
    pg.evaluate("document.querySelector('#dpn [data-act=submit]').click()")
    pg.wait_for_timeout(300); s('submitm')
    pg.evaluate("document.querySelector('[data-act=submit2]')?.click()"); pg.wait_for_timeout(800); s('result',True)
    pg.click('[data-act=tab][data-v=notebook] >> visible=true'); s('nb',True)
    pg.click('[data-act=tab][data-v=me] >> visible=true'); s('me',True)
    print('errors',errs[:8]); b.close()
