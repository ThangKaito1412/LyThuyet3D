import pwenv; pwenv.SHOTS.mkdir(exist_ok=True)
from playwright.sync_api import sync_playwright
import collections
with sync_playwright() as p:
    b=pwenv.launch(p)
    pg=b.new_page(viewport={'width':420,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(pwenv.URL+'#c1'); pg.wait_for_timeout(800)
    cnt=collections.Counter()
    for n in [5,100,150,303,330,420,520,560,590]:
        pg.goto(f'{pwenv.URL}#c{n}'); pg.reload(); pg.wait_for_timeout(500)
        t=pg.evaluate("window.__LBL().filter(x=>x)")
        print(n,t[:12])
    print(errs); b.close()
