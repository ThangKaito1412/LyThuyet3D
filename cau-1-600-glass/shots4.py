"""Chụp các màn hình chính: python shots4.py [tên_thư_mục] [--gpu]
Kết quả nằm trong shots/<tên_thư_mục>/<thiết_bị>_<chủ_đề>_<màn>.png"""
import sys
from playwright.sync_api import sync_playwright
import pwenv
gpu = '--gpu' in sys.argv
a = [x for x in sys.argv[1:] if not x.startswith('--')]
out = pwenv.SHOTS / (a[0] if a else 'ui'); out.mkdir(parents=True, exist_ok=True)
DEV = {'pc': dict(viewport={'width': 1440, 'height': 900}),
       'dt': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)}
with sync_playwright() as p:
    b = pwenv.launch(p, gpu); allerr = []
    for dev, ctx in DEV.items():
        for th in ('light', 'dark'):
            c = b.new_context(**ctx); pg = c.new_page(); err = pwenv.errors(pg); pwenv.seed(pg, th)
            def s(n, w=900): pg.wait_for_timeout(w); pg.screenshot(path=str(out / f'{dev}_{th}_{n}.png'))
            pg.goto(pwenv.URL); s('home', 1600)
            for v in ('learn', 'exams', 'me'):
                pg.click(f'[data-act=tab][data-v={v}] >> visible=true'); s(v)
            pg.goto(pwenv.URL + '#c305'); pg.reload(); s('q', 1800)
            pg.click('.opt >> nth=0'); s('q_tl', 1200)
            allerr += [f'{dev}/{th}: {e}' for e in err]; c.close()
    print('errors', allerr[:8]); b.close()
