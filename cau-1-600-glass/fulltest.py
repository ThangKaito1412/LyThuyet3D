"""Duyệt 600 câu bằng nhiều tiến trình song song: python fulltest.py [từ] [đến] [số_tiến_trình]
Chỉ bắt lỗi JavaScript/console, sai số câu, thiếu đáp án, lộ đáp án sớm; KHÔNG so hình ảnh."""
import sys, time
from concurrent.futures import ProcessPoolExecutor, as_completed
from playwright.sync_api import sync_playwright
import pwenv

def run(nums):
    errs = []
    with sync_playwright() as p:
        b = pwenv.launch(p, gpu=True); pg = b.new_page(viewport={'width': 420, 'height': 900}); now = [0]
        pg.on('pageerror', lambda e: errs.append(f'câu {now[0]}: {e}'))
        pg.on('console', lambda m: errs.append(f'câu {now[0]}: {m.text}') if m.type == 'error' else None)
        pg.goto(pwenv.URL + '#c1')
        for n in nums:
            now[0] = n; pg.goto(f'{pwenv.URL}#c{n}'); pg.reload(); pg.wait_for_timeout(200)
            try: pg.wait_for_function("!document.querySelector('#stage').classList.contains('wait')", timeout=8000)
            except Exception: errs.append(f'câu {n}: kẹt ở màn đang tải'); continue
            t = pg.evaluate("document.querySelector('.qmeta .pill').textContent")
            if t != f'Câu {n}': errs.append(f'câu {n}: hiển thị "{t}"')
            for tv in (0.1, 3, 6, 9, 11.9): pg.evaluate(f'window.__T({tv})'); pg.wait_for_timeout(60)
            if pg.evaluate("document.querySelectorAll('.opt').length") < 2: errs.append(f'câu {n}: thiếu đáp án')
            if pg.evaluate("document.querySelectorAll('.ex,.fb').length"): errs.append(f'câu {n}: lộ giải thích khi chưa chọn')
        b.close()
    return len(nums), errs

if __name__ == '__main__':
    a = [int(x) for x in sys.argv[1:]]; lo, hi, w = (a + [1, 600, 4][len(a):])[:3]
    allq = list(range(lo, hi + 1)); chunks = [allq[i:i + 25] for i in range(0, len(allq), 25)]
    t0 = time.time(); done = 0; errs = []
    with ProcessPoolExecutor(w) as ex:
        for f in as_completed([ex.submit(run, c) for c in chunks]):
            n, e = f.result(); done += n; errs += e
            print(f'{done}/{len(allq)} câu, {len(errs)} lỗi, {time.time() - t0:.0f} giây', flush=True)
    print('KẾT QUẢ:', 'tất cả đạt' if not errs else f'{len(errs)} lỗi'); [print('  ', e) for e in errs[:30]]
    sys.exit(bool(errs))
