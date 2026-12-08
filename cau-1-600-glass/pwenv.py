"""Cấu hình Playwright dùng chung, chạy trên Windows/macOS/Linux với Chrome đã cài sẵn."""
import json, os, pathlib
ROOT = pathlib.Path(__file__).resolve().parent
URL = (ROOT / 'index.html').as_uri()
SHOTS = ROOT / 'shots'
ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']

def launch(p, gpu=False, **kw):
    return p.chromium.launch(channel='chrome', args=[] if gpu else ARGS, **kw)

def seed(page, theme='light', cls='B', **extra):
    """Đặt sẵn chủ đề + hạng trong localStorage (chỉ khi trang chưa có dữ liệu)."""
    s = {'theme': theme, 'hq': 1, 'show3d': 1, 'fs': 1, 'cls': cls, 'reg': 'now', **extra}
    db = {'ans': {}, 'wrong': {}, 'saved': {}, 'hist': [], 'exams': {}, 'days': {}, 'set': s, 'last': 0}
    page.add_init_script("try{if(!localStorage.getItem('gplx3d_v2'))localStorage.setItem('gplx3d_v2'," + json.dumps(json.dumps(db)) + ")}catch(e){}")

def errors(page):
    e = []
    page.on('pageerror', lambda x: e.append(str(x)))
    page.on('console', lambda m: e.append(m.text) if m.type == 'error' else None)
    return e
