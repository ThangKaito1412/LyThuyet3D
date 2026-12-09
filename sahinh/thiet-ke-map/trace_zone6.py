"""Tach vien co / be tong cua bai 6 (chu S) tu anh mau -> zone6_trace.json (toa do anh goc 640x480)."""
import cv2, json, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
im = cv2.imread('../tham-khao/so-do-tren-cao/01_so-do-11-bai-danh-so.jpg')
X0, Y0, X1, Y1, K = 280, 34, 612, 188, 6
crop = cv2.resize(im[Y0:Y1, X0:X1], None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
b, g, r = [crop[:, :, i].astype(int) for i in range(3)]
green = (g > r + 8) & (g > b + 30)
yellow = (r > 170) & (g > 150) & (b < 175) & (r - b > 45)
grass = (green | yellow).astype(np.uint8) * 255
mean = (r+g+b)/3
gray = ((mean > 100) & (mean < 178) & (abs(r-g) < 22) & (b >= r - 8)).astype(np.uint8) * 255
# nhan trang nam tren co (6.Chu S, 8.Xe lua): coi la co
def fill_rect(m, x0, y0, x1, y1):
    cv2.rectangle(m, (int((x0-X0)*K), int((y0-Y0)*K)), (int((x1-X0)*K), int((y1-Y0)*K)), 255, -1)
fill_rect(grass, 345, 48, 410, 76); fill_rect(grass, 535, 48, 603, 76); fill_rect(grass, 292, 158, 326, 178)
fill_rect(grass, 495, 44.5, 599, 78); fill_rect(grass, 495, 52, 607, 78)
cv2.circle(grass, (int((599-X0)*K), int((52.5-Y0)*K)), int(8*K), 255, -1)
def clean(m, close, open_, blur):
    k = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k(close)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k(open_))
    m = cv2.GaussianBlur(m, (0, 0), blur); return (m > 127).astype(np.uint8) * 255
grass[:int((40.8-Y0)*K), :] = 0   # bo net dut vach trang cua duong 9
grass = clean(grass, 37, 15, 9)
# dau vach B, C, E: ve lai tron deu
for xc, top in [(289.75, 50.8), (310.5, 50.8), (452.1, 50.8)]:
    hw = 2.75
    cv2.rectangle(grass, (int((xc-hw-1.5-X0)*K), int((top-3-Y0)*K)), (int((xc+hw+1.5-X0)*K), int((top+9-Y0)*K)), 0, -1)
    cv2.circle(grass, (int((xc-X0)*K), int((top+hw-Y0)*K)), int(hw*K), 255, -1)
    cv2.rectangle(grass, (int((xc-hw-X0)*K), int((top+hw-Y0)*K)), (int((xc+hw-X0)*K), int((top+10-Y0)*K)), 255, -1)
grass = clean(grass, 5, 5, 5)
# be tong: ve cac dai quanh duong tim cu, chi giu pixel sang (be tong), khong phai co
import build_map as bm
band = np.zeros(grass.shape, np.uint8)
for (c, w), (cx, cy, cw, ch) in zip([(bm.c1, bm.W1), (bm.c2, bm.W2), (bm.c3, bm.W3), (bm.c4, bm.W4)],
                                    [(313.75, 60, 107.5, 80), (293.75, 125, 72.5, 40), (457, 60, 149, 70), (430, 100, 121, 66)]):
    one = np.zeros(grass.shape, np.uint8)
    pts = np.array([[(x - X0) * K, (y - Y0) * K] for x, y in bm.sample(c)], np.int32)
    cv2.polylines(one, [pts], False, 255, int((w + 6) * K))
    clip = np.zeros(grass.shape, np.uint8)
    cv2.rectangle(clip, (int((cx - X0) * K), int((cy - Y0) * K)), (int((cx + cw - X0) * K), int((cy + ch - Y0) * K)), 255, -1)
    band = cv2.bitwise_or(band, cv2.bitwise_and(one, clip))
bright = ((r + g + b) / 3 > 100).astype(np.uint8) * 255
gray = cv2.bitwise_and(cv2.bitwise_and(band, bright), cv2.bitwise_not(grass))
gray = clean(gray, 51, 25, 5)
from scipy.ndimage import gaussian_filter1d
def contours(m, minarea, sigma=5, step=5):
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); out = []
    for c in cs:
        if cv2.contourArea(c) < minarea * K * K: continue
        p = c[:, 0, :].astype(float)
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(np.vstack([p, p[:1]]), axis=0).T))]
        n = max(int(d[-1] / 3), 40); t = np.linspace(0, d[-1], n, endpoint=False)
        x = np.interp(t, d, np.r_[p[:, 0], p[0, 0]]); y = np.interp(t, d, np.r_[p[:, 1], p[0, 1]])
        x = gaussian_filter1d(x, sigma, mode='wrap'); y = gaussian_filter1d(y, sigma, mode='wrap')
        out.append([[round(X0 + a / K, 2), round(Y0 + b / K, 2)] for a, b in zip(x[::step], y[::step])])
    return out
res = {"grass": contours(grass, 150), "concrete": contours(gray, 40, sigma=8, step=6)}
json.dump(res, open('zone6_trace.json', 'w'))
cv2.imwrite('trace_debug.png', cv2.hconcat([crop, cv2.cvtColor(grass, cv2.COLOR_GRAY2BGR), cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)]))
print(len(res["grass"]), len(res["concrete"]), [len(c) for c in res["grass"]])
