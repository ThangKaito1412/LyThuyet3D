"""Kiểm tra giao diện: ảnh nền, hover, vuốt, chế độ tắt chuyển động, tràn ngang và độ tương phản chữ.
Chạy: python uitest.py            (cần Chrome + pip install playwright pillow; dùng card đồ họa thật)"""
import io
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
import pwenv

PC = dict(viewport={'width': 1440, 'height': 900})
DT = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
bad = []
def check(name, ok, info=''):
    print(('ĐẠT  ' if ok else 'LỖI  ') + name, info)
    if not ok: bad.append(name)

def grab(pg): return Image.open(io.BytesIO(pg.screenshot(scale='css'))).convert('RGB')
def diff(a, b): return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3

def swipe(pg, x0, x1, y=640, n=10, release=True):
    c = pg.context.new_cdp_session(pg)
    c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y}]})
    for i in range(1, n + 1):
        c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * i / n, 'y': y + i % 2}]}); pg.wait_for_timeout(16)
    if release: c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    return c

JS_TEXT = """() => { const out=[]; const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(w.nextNode()){const t=w.currentNode; if(!t.textContent.trim())continue; const e=t.parentElement; if(e.closest('#stage,script,style,#drawer:not(.on),#modal:not(.on),#zoom,#toast,svg'))continue;
  const r=document.createRange(); r.selectNodeContents(t); const b=r.getBoundingClientRect(); if(b.width<4||b.height<6||b.top<0||b.bottom>innerHeight||b.left<0||b.right>innerWidth)continue;
  /* bỏ qua chữ bị thanh cố định che một phần */ const fix=x=>x&&x.closest('#tabs,.qbar,#rail'); if([[b.left+1,b.top+1],[b.right-1,b.bottom-1],[b.left+b.width/2,b.top+b.height/2],[b.left+b.width/2,b.bottom+3]].some(([x,y])=>fix(document.elementFromPoint(x,y))!==fix(e)))continue;
  const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2); if(!hit||!(e===hit||e.contains(hit)||hit.contains(e)))continue;
  const c=getComputedStyle(e).color.match(/[\\d.]+/g).map(Number); out.push([t.textContent.trim().slice(0,34),c.slice(0,3),[b.left,b.top,b.right,b.bottom],parseFloat(getComputedStyle(e).fontSize),+getComputedStyle(e).fontWeight]);}
 return out; }"""
def lum(c):
    f = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    return .2126 * f(c[0] / 255) + .7152 * f(c[1] / 255) + .0722 * f(c[2] / 255)
def contrast(pg):
    """tỉ lệ tương phản của từng dòng chữ với nền kính thật phía sau (lấy mức thấp thứ 10%)"""
    items = pg.evaluate(JS_TEXT)
    pg.add_style_tag(content='.__nt *{color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important;transition:none!important}.__nt svg.i{opacity:0}')
    pg.evaluate("document.body.classList.add('__nt')"); pg.wait_for_timeout(80); im = grab(pg); pg.evaluate("document.body.classList.remove('__nt')")
    res = []
    for txt, col, b, fs, fw in items:
        c = im.crop([int(b[0]), int(b[1]), max(int(b[0]) + 1, int(b[2])), max(int(b[1]) + 1, int(b[3]))]); c.thumbnail((60, 20)); L = lum(col)
        px = sorted((max(L, lum(q)) + .05) / (min(L, lum(q)) + .05) for q in (c.getpixel((x, y)) for x in range(c.width) for y in range(c.height)))
        need = 3 if fs >= 24 or (fs >= 18.6 and fw >= 700) else 4.5
        res.append((round(px[len(px) // 10], 2), need, txt))
    return [x for x in sorted(res) if x[0] < x[1]], len(res)

with sync_playwright() as p:
    b = pwenv.launch(p, gpu=True); allerr = []

    # ---- PC: ảnh nền, hover ----
    c = b.new_context(**PC); pg = c.new_page(); e = pwenv.errors(pg); pwenv.seed(pg, 'light'); pg.goto(pwenv.URL); pg.wait_for_timeout(1800)
    check('Có ảnh nền, không còn nền động', pg.evaluate("getComputedStyle(document.querySelector('#bg'),'::before').backgroundImage.startsWith('url')&&!document.querySelector('#bgc')"))
    a1 = grab(pg); pg.wait_for_timeout(1500); a2 = grab(pg)
    check('Nền đứng yên', diff(a1, a2) < .05, f'chênh {diff(a1, a2):.3f}')
    pg.mouse.click(1425, 880); pg.wait_for_timeout(250); a3 = grab(pg); check('Bấm vào nền không còn gợn nước', diff(a1, a3) < .05, f'{diff(a1, a3):.3f}')
    fps = pg.evaluate("new Promise(r=>{let n=0,t0=performance.now();(function f(){n++;performance.now()-t0<2000?requestAnimationFrame(f):r(n/2)})()})")
    check('Độ mượt trang chủ (máy này)', fps > 40, f'{fps:.0f} hình/giây')
    for name, sel in [('thẻ trang chủ', '.tile.s2 >> nth=1'), ('thẻ nhóm', '.cc >> nth=2'), ('nút chính', '.btn.pri'), ('mục menu', '.nv >> nth=2'), ('khung hero', '.hero')]:
        pg.mouse.move(5, 895); pg.wait_for_timeout(500); el = pg.locator(sel).first; bx = el.bounding_box()
        pg.mouse.move(bx['x'] + bx['width'] * .75, bx['y'] + bx['height'] * .3, steps=5); pg.wait_for_timeout(600)
        tr = el.evaluate("x=>[getComputedStyle(x).transform,getComputedStyle(x,'::before').opacity]")
        check(f'Hover {name}', tr[0] != 'none' and float(tr[1]) > .9, tr[0][:40])
    pg.screenshot(path=str(pwenv.SHOTS / 'hover.png')); pg.mouse.move(5, 895)
    for v in ('learn', 'exams', 'notebook', 'me', 'home'):
        pg.click(f'[data-act=tab][data-v={v}] >> visible=true'); pg.wait_for_timeout(300)
    pg.goto(pwenv.URL + '#c305'); pg.reload(); pg.wait_for_timeout(1500)
    o = pg.locator('.opt').nth(1); o.hover(); pg.wait_for_timeout(600)
    check('Hover đáp án', o.evaluate("x=>getComputedStyle(x).transform") != 'none')
    check('Chưa chọn thì không lộ giải thích', pg.evaluate("document.querySelectorAll('.ex,.fb').length") == 0 and not pg.evaluate('window.__REV'))
    o.click(); pg.wait_for_timeout(500); check('Chọn xong mới hiện giải thích', pg.evaluate("document.querySelectorAll('.ex').length") >= 2)
    fps = pg.evaluate("new Promise(r=>{let n=0,t0=performance.now();(function f(){n++;performance.now()-t0<2000?requestAnimationFrame(f):r(n/2)})()})")
    check('Độ mượt màn câu hỏi có 3D (máy này)', fps > 25, f'{fps:.0f} hình/giây')
    allerr += e; c.close()

    # ---- điện thoại: vuốt ----
    c = b.new_context(**DT); pg = c.new_page(); e = pwenv.errors(pg); pwenv.seed(pg, 'light'); pg.goto(pwenv.URL); pg.wait_for_timeout(1200)
    tab = lambda: pg.evaluate("location.hash")
    swipe(pg, 320, 90, 400); pg.wait_for_timeout(900); check('Vuốt trái: Trang chủ → Ôn tập', tab() == '#/learn', tab())
    swipe(pg, 80, 320, 300); pg.wait_for_timeout(900); check('Vuốt phải: Ôn tập → Trang chủ', tab() == '#/home', tab())
    swipe(pg, 80, 320, 400); pg.wait_for_timeout(900); check('Vuốt ở mục đầu thì bật lại', tab() == '#/home' and pg.evaluate("document.querySelector('#screen').style.transform") == '')
    pg.goto(pwenv.URL + '#c305'); pg.reload(); pg.wait_for_timeout(1500); num = lambda: pg.evaluate("document.querySelector('.qmeta .pill').textContent")
    cd = swipe(pg, 330, 190, 620, release=False); pg.wait_for_timeout(120)
    check('Thẻ câu hỏi đi theo ngón tay', 'translateX(-' in pg.evaluate("document.querySelector('#qcol').style.transform"), pg.evaluate("document.querySelector('#qcol').style.transform"))
    pg.screenshot(path=str(pwenv.SHOTS / 'vuot.png')); cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(1000)
    check('Vuốt trái: sang câu sau', num() == 'Câu 306', num())
    bar = pg.evaluate("(r=>[r.left,innerHeight-r.bottom])(document.querySelector('.qbar').getBoundingClientRect())"); check('Thanh Trước/Tiếp đứng yên đúng chỗ', abs(bar[0] - 12) < 2 and abs(bar[1] - 12) < 2, bar)
    swipe(pg, 70, 320, 620); pg.wait_for_timeout(1000); check('Vuốt phải: về câu trước', num() == 'Câu 305', num())
    swipe(pg, 320, 80, 250); pg.wait_for_timeout(900); check('Vuốt trên mô hình 3D chỉ xoay, không đổi câu', num() == 'Câu 305', num())
    allerr += e; c.close()

    # ---- tắt chuyển động ----
    c = b.new_context(**PC, reduced_motion='reduce'); pg = c.new_page(); e = pwenv.errors(pg); pwenv.seed(pg, 'light'); pg.goto(pwenv.URL); pg.wait_for_timeout(1500)
    check('Máy tắt hiệu ứng → app tắt chuyển động', pg.evaluate("document.documentElement.dataset.fx") == 'off')
    pg.click('[data-act=tab][data-v=me] >> visible=true'); pg.click('[data-act=sfx][data-v=on]'); pg.wait_for_timeout(600)
    check('Bật lại được trong Cá nhân', pg.evaluate("document.documentElement.dataset.fx") == 'on')
    allerr += e; c.close()

    # ---- tràn ngang + tương phản chữ ----
    for dev, ctx in (('PC', PC), ('ĐT', DT)):
        for th in ('light', 'dark'):
            c = b.new_context(**ctx); pg = c.new_page(); e = pwenv.errors(pg); pwenv.seed(pg, th); pg.goto(pwenv.URL); low = []; n = 0
            for v in ('home', 'learn', 'exams', 'notebook', 'me', 'cls', 'q', 'q_tl'):
                if v == 'cls': pg.evaluate("document.querySelector('[data-act=clsedit]').click()")
                elif v == 'q': pg.goto(pwenv.URL + '#c305'); pg.reload()
                elif v == 'q_tl': pg.click('.opt >> nth=0')
                else: pg.click(f'[data-act=tab][data-v={v}] >> visible=true')
                pg.wait_for_timeout(1700)
                ov = pg.evaluate('document.documentElement.scrollWidth-innerWidth')
                if ov > 0: check(f'Tràn ngang {dev} {th} {v}', False, ov)
                l, k = contrast(pg); low += [(v,) + x for x in l]; n += k
            check(f'Tương phản chữ {dev} {th}', not low, f'{n} dòng chữ, {len(low)} dòng thấp'); [print('      ', x) for x in low[:14]]
            allerr += e; c.close()
    check('Không có lỗi JavaScript', not allerr, allerr[:5]); b.close()
print('\nKẾT QUẢ:', 'tất cả đạt' if not bad else f'{len(bad)} mục lỗi: {bad}')
