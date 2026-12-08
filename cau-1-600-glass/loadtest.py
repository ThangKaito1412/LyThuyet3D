"""Đo thời gian mở bản offline.html (một file) trên mạng chậm (máy chủ cục bộ, nén gzip như GitHub Pages).
Chạy: python loadtest.py [KB/giây, mặc định 215]"""
import gzip, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import pwenv
KBS = int(sys.argv[1]) if len(sys.argv) > 1 else 215
BODY = gzip.compress((pwenv.ROOT / 'offline.html').read_bytes())

class H(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] != '/': self.send_response(204); self.end_headers(); return
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Encoding', 'gzip'); self.send_header('Content-Length', str(len(BODY))); self.end_headers()
        t0, step = time.time(), 8192
        try:
            for i in range(0, len(BODY), step):
                self.wfile.write(BODY[i:i + step]); self.wfile.flush()
                w = (i + step) / (KBS * 1024) - (time.time() - t0)
                if w > 0: time.sleep(w)
        except OSError: pass
    def log_message(self, *a): pass

srv = ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'; bad = []
def check(n, ok, info=''):
    print('ĐẠT ' if ok else 'LỖI ', n, info, flush=True)
    if not ok: bad.append(n)

MOB = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
WAIT = "document.querySelector('#stage').classList.contains('wait')"
print(f'Mạng {KBS} KB/giây, file nén {len(BODY) // 1024} KB')
with sync_playwright() as p:
    b = pwenv.launch(p, gpu=True)
    def page(path='', **kw):
        pg = b.new_context(**MOB).new_page(); e = pwenv.errors(pg); pwenv.seed(pg, 'light', **kw); t = time.time()
        pg.goto(url + path, wait_until='commit'); return pg, e, t
    pg, e1, t = page()
    pg.wait_for_selector('#boot', timeout=20000); print(f'     Hiện "Đang mở ứng dụng" sau {time.time() - t:.1f} giây'); pg.screenshot(path=str(pwenv.SHOTS / 'dangmo.png'))
    pg.wait_for_selector('.hero', timeout=120000); a = time.time() - t
    check('App mở được khi còn đang tải', pg.evaluate("document.readyState") == 'loading', f'sau {a:.1f} giây')
    pg.wait_for_function("getComputedStyle(document.querySelector('#bg'),'::before').backgroundImage.startsWith('url')", timeout=120000)
    print(f'     Ảnh nền hiện sau {time.time() - t:.1f} giây')
    pg.click('[data-act=tab][data-v=learn] >> visible=true'); check('Bấm được ngay khi còn đang tải', pg.evaluate('location.hash') == '#/learn' and pg.evaluate("document.readyState") == 'loading'); pg.close()

    pg, e2, t = page('#c305'); pg.wait_for_selector('.opt', timeout=120000)
    check('Câu biển báo chờ dữ liệu, không hiện cảnh thiếu biển', pg.evaluate(WAIT), f'mở câu 305 sau {time.time() - t:.1f} giây'); pg.screenshot(path=str(pwenv.SHOTS / 'dangtai.png'))
    pg.wait_for_function('!' + WAIT, timeout=120000); pg.wait_for_timeout(700)
    check('Cảnh 3D tự hiện khi đủ dữ liệu', pg.evaluate("window.__SIGN.length>300"), f'sau {time.time() - t:.1f} giây'); pg.screenshot(path=str(pwenv.SHOTS / 'taixong.png')); pg.close()

    pg, e3, t = page('#c590', show3d=0); pg.wait_for_selector('.opt', timeout=120000)
    check('Câu có ảnh đề: chờ ảnh, không bỏ mất ảnh', pg.evaluate(WAIT), f'mở câu 590 sau {time.time() - t:.1f} giây')
    pg.wait_for_function('!' + WAIT, timeout=180000); pg.wait_for_timeout(500)
    check('Ảnh đề tự hiện', pg.evaluate("document.querySelector('#qimg').naturalWidth>50"), f'sau {time.time() - t:.1f} giây')
    pg.wait_for_load_state('load', timeout=180000)
    check('Đủ 318 ảnh đề', pg.evaluate('Object.keys(window.__IMG).length===window.__IMGN.length&&window.__IMGN.length===318'), f'tải hết sau {time.time() - t:.1f} giây')
    check('Không có lỗi JavaScript', not (e1 + e2 + e3), (e1 + e2 + e3)[:4]); b.close()
print('KẾT QUẢ:', 'tất cả đạt' if not bad else bad); sys.exit(bool(bad))
