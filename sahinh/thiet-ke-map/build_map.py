"""Tao lai so do 11 bai sa hinh theo anh mau (file doc lap, khong dung toi he thong sa hinh).
Chay: python build_map.py -> so-do-11-bai.svg + so-do-11-bai.model.json
Toa do goc: px anh mau 640x480. Moi vung chi tiet (7, 6, 4) duoc ve theo toa do phong 3x cua vung do
roi dat vao anh bang translate+scale(1/3)."""
import json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))

W, H = 640, 480
ROAD, GRASS, EDGE, CONC = "#3b424d", "#5b9a3c", "#e6c84a", "#80868f"

def rpoly(pts, default_r=0):
    """Da giac bo goc: pts = [(x,y[,r])]. Tra ve path d."""
    n = len(pts); out = []
    P = [(p[0], p[1], p[2] if len(p) > 2 else default_r) for p in pts]
    def toward(a, b, d):
        dx, dy = b[0]-a[0], b[1]-a[1]; L = (dx*dx+dy*dy) ** .5 or 1
        d = min(d, L/2); return (a[0]+dx/L*d, a[1]+dy/L*d)
    for i, p in enumerate(P):
        a, b = P[i-1], P[(i+1) % n]
        s = toward(p, a, p[2]); e = toward(p, b, p[2])
        out.append(("M" if i == 0 else "L") + f"{s[0]:.1f},{s[1]:.1f}")
        if p[2]: out.append(f"Q{p[0]},{p[1]} {e[0]:.1f},{e[1]:.1f}")
        else: out.append(f"L{p[0]},{p[1]}")
    return " ".join(out) + " Z"

def rr(x, y, w, h, r):
    return rpoly([(x, y, r), (x+w, y, r), (x+w, y+h, r), (x, y+h, r)])

parts = []           # (layer, svg) de ghi ra
model = {"size": [W, H], "regions": {}}

def region(name, ox, oy, k, grass, grays, roads, extra="", edge=7, extra_roads=()):
    """Ve vung theo toa do phong k lan. grass: list path d; grays: list (x,y,w,h); roads: list (d,width)."""
    g = [f'<g id="{name}" transform="translate({ox},{oy}) scale({1/k:.5f})">']
    for it in grays:
        if isinstance(it, str): g.append(f'<path d="{it}" fill="{CONC}"/>')
        else: g.append(f'<rect x="{it[0]}" y="{it[1]}" width="{it[2]}" height="{it[3]}" fill="{CONC}"/>')
    for i, (c, w, (cx, cy, cw, ch)) in enumerate(extra_roads):
        g.append(f'<clipPath id="{name}_cp{i}"><rect x="{cx}" y="{cy}" width="{cw}" height="{ch}"/></clipPath>')
        g.append(f'<g clip-path="url(#{name}_cp{i})"><path d="{path_d(c)}" fill="none" stroke="{CONC}" stroke-width="{w}" stroke-linecap="butt"/></g>')
    for d in grass:   # vien vang = stroke rong ve truoc, roi to co de chi con vien ngoai cua hop nhat
        g.append(f'<path d="{d}" fill="none" stroke="{EDGE}" stroke-width="{edge}" stroke-linejoin="round"/>')
    for d in grass:
        g.append(f'<path d="{d}" fill="{GRASS}"/>')
    for d, w in roads:  # duong xam de len co (co vien vang)
        g.append(f'<path d="{d}" fill="none" stroke="{EDGE}" stroke-width="{w+7}" stroke-linecap="butt" stroke-linejoin="round"/>')
        g.append(f'<path d="{d}" fill="none" stroke="{CONC}" stroke-width="{w}" stroke-linecap="butt" stroke-linejoin="round"/>')
    g.append(extra); g.append('</g>')
    model["regions"][name] = {"scale": k, "origin": [ox, oy], "grass": grass, "concrete": grays, "roads": roads}
    return "\n".join(g)

# ---------------- VUNG 7 (toa do phong 3x, goc 0,0) ----------------
P7 = rpoly([
    (125,130,20),(160,130,20),(160,380,15),(245,385,15),
    (248,310,0),(305,310,0),(305,283,0),(248,283,0),
    (248,130,28),(295,130,0),(295,160,0),(450,160,0),(450,130,0),(510,130,28),
    (515,455,0),(650,455,0),(650,335,0),(745,335,0),(745,297,0),(650,297,0),
    (650,130,28),(775,130,28),(775,500,40),
    (505,500,0),(500,466,0),(300,466,0),(290,500,0),(155,500,35),(125,500,35)])
G7 = [(165,200,80,180),(240,283,65,24),(295,128,155,32),(300,466,200,38),(517,165,133,290),(650,297,95,38)]
S7 = ''.join(f'<text x="{x}" y="{y}" fill="#fff" font-size="40" font-weight="700" text-anchor="middle">{t}</text>'
             for t, x, y in [("7",390,150),("7",225,285),("7",360,470),("7",700,315)])
S7 += ''.join(f'<text x="{x}" y="{y}" fill="#fff" font-size="26" font-weight="600" text-anchor="middle">{t}</text>'
              for t, x, y in [("B",215,115),("D",343,115),("C",595,115),("E",388,530),("9",428,55)])
S7 += '<g fill="none" stroke="#fff" stroke-width="3" opacity=".75"><path d="M75,570 V120 Q75,50 150,50 H760 Q815,50 815,110 V560" /><path d="M150,80 H700" stroke-dasharray="14 10"/><path d="M165,545 H700" stroke-dasharray="14 10"/><path d="M75,585 H760" /></g>'

# ---------------- VUNG 6 + 8 (toa do anh goc; doi tu 2 anh cat 4x goc (280,30) va 5x goc (440,30)) ----------------
def spline(pts, t=0.5):
    """Duong cong tron kin qua cac diem (Catmull-Rom -> Bezier)."""
    n = len(pts); d = f"M{pts[0][0]:.1f},{pts[0][1]:.1f}"
    for i in range(n):
        p0, p1, p2, p3 = pts[i-1], pts[i], pts[(i+1) % n], pts[(i+2) % n]
        c1 = (p1[0]+(p2[0]-p0[0])*t/3*2/2, p1[1]+(p2[1]-p0[1])*t/3*2/2)
        c2 = (p2[0]-(p3[0]-p1[0])*t/3*2/2, p2[1]-(p3[1]-p1[1])*t/3*2/2)
        d += f" C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}"
    return d + " Z"
A  = lambda pts: [(280+x/4, 30+y/4) for x, y in pts]
Bc = lambda pts: [(440+x/5, 30+y/5) for x, y in pts]

def sample(c, per=12, t=0.5):
    """Lay mau duong cong Catmull-Rom (ho) qua cac diem tim duong."""
    out = []; n = len(c)
    P = [c[0]] + c + [c[-1]]
    for i in range(1, n):
        p0, p1, p2, p3 = P[i-1], P[i], P[i+1], P[i+2]
        for k in range(per):
            u = k/per; u2, u3 = u*u, u*u*u
            out.append(tuple(0.5*((2*p1[j]) + (-p0[j]+p2[j])*u + (2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*u2 + (-p0[j]+3*p1[j]-3*p2[j]+p3[j])*u3) for j in (0, 1)))
    out.append(c[-1]); return out

def offset(c, w, side, step=4):
    """Mep tren/duoi cua duong rong w quanh tim c (c di tu trai sang phai)."""
    sm = sample(c); res = []
    for i in range(0, len(sm), step):
        a_, b_ = sm[max(i-1, 0)], sm[min(i+1, len(sm)-1)]
        dx, dy = b_[0]-a_[0], b_[1]-a_[1]; L = (dx*dx+dy*dy) ** .5 or 1
        nx, ny = dy/L, -dx/L          # phap tuyen phia "tren" khi di sang phai
        k = w/2 if side == "up" else -w/2
        res.append((sm[i][0]+nx*k, sm[i][1]+ny*k))
    return res

def path_d(c):
    sm = sample(c); return "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in sm)

# tim duong 4 doan chu S (toa do anh goc) va be rong chung
c1 = A([(95,218),(135,218),(170,245),(210,267),(260,295),(320,284),(400,242),(450,240),(500,268),(550,292),(566,305),(572,330)]); W1 = 24
c2 = A([(25,445),(55,445),(100,458),(150,478),(200,466),(255,444),(300,462),(346,482),(380,482)]);                                 W2 = 22
c3 = Bc([(50,275),(85,275),(140,318),(200,340),(280,388),(380,388),(450,357),(520,316),(600,298),(680,321),(740,355),(830,430),(850,470)]); W3 = 24
c4 = [(430,140)] + Bc([(60,582),(130,613),(200,582),(250,557),(300,545),(370,548),(430,575),(480,625),(497,690)]);  W4 = 25

def rev(l): return list(reversed(l))
def upto(l, xmax): return [p for p in l if p[0] <= xmax]
def from_(l, xmin): return [p for p in l if p[0] >= xmin]

up1, lo1 = offset(c1, W1, "up"), offset(c1, W1, "lo")
up2, lo2 = offset(c2, W2, "up"), offset(c2, W2, "lo")
up3, lo3 = offset(c3, W3, "up"), offset(c3, W3, "lo")
up4, lo4 = offset(c4, W4, "up"), offset(c4, W4, "lo")

G6 = [
    spline(A([(30,100),(40,84),(50,100),(51,300),(52,440)]) + from_(upto(lo2, 344.5), 293.75) + A([(287,494),(293,540),(276,590),(230,605),(100,603),(52,582),(32,530),(30,300)])),
    spline(A([(112,100),(122,84),(132,100),(133,205)]) + from_(upto(lo1, 401.5), 313.75) + A([(491,400),(491,520),(480,582),(440,606),(392,600),(358,560),(351,500)]) + rev(from_(upto(up2, 366), 293.75)) + A([(112,380),(112,200)])),
    spline(A([(210,120),(222,76),(260,57),(450,55),(545,58),(578,85),(590,170),(591,300),(592,470)]) + from_(upto(lo4, 524), 431) + A([(985,495),(997,545),(975,590),(930,604),(800,605),(620,605),(585,595),(568,570),(565,330)]) + rev(from_(upto(up1, 421.25), 333.5)) + A([(212,200)])),
    spline(Bc([(50,100),(62,88),(75,100),(78,240)]) + from_(upto(lo3, 578), 456) + Bc([(705,450),(703,700),(690,745),(630,762),(575,745),(555,690)]) + rev(from_(upto(up4, 550), 452)) + Bc([(52,480),(50,300)])),
    spline(Bc([(195,130),(215,80),(260,66),(700,68),(790,75),(830,110),(836,300),(838,500),(840,745),(828,758),(818,745),(816,520),(812,440)]) + rev(from_(upto(up3, 607), 457)) + Bc([(196,230)])),
]
# nen xam duoi cung: cac duong ve bang net rong deu, cat theo khung de khong tran ra hanh lang toi
ROADS6 = [(c1, W1, (313.75,60,107.5,80)), (c2, W2, (293.75,125,72.5,40)), (c3, W3, (457,60,149,70)), (c4, W4, (430,100,121,66))]
import os
def _poly(pts):  # duong cong tron kin qua cac diem da do
    return spline([tuple(p) for p in pts], 0.5)
if os.path.exists('zone6_trace.json') and not os.environ.get('NO_TRACE'):
    _t = json.load(open('zone6_trace.json'))
    G6 = [_poly(c) for c in _t['grass']]
    GR6 = [_poly(c) for c in _t['concrete']]
    ROADS6 = []
else:
    GR6 = []
S6 = ''
for x, y in [(280+90/4,30+245/4),(280+310/4,30+300/4),(280+630/4,30+210/4),(440+370/5,30+390/5)]:
    S6 += f'<text x="{x:.1f}" y="{y+6:.1f}" fill="#fff" font-size="19" font-weight="700" text-anchor="middle">6</text>'
for t, x, y in [("B",88,70),("C",176,70),("D",635,70),("E",755,70)]:
    S6 += f'<text x="{280+x/4:.1f}" y="{30+y/4+4:.1f}" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">{t}</text>'
S6 += '<text x="560" y="25" fill="#fff" font-size="12" text-anchor="middle">9</text>'
S6 += '<g fill="none" stroke="#fff" stroke-width="1.2" opacity=".75"><path d="M285,24 H600 Q630,24 630,50 V170 Q630,190 610,190 H300"/><path d="M290,38 H540" stroke-dasharray="6 5"/></g>'
S6 += '<g stroke="#ddd" stroke-width="1.5"><path d="M610,82 H636 M610,87 H636"/><path d="M610,82 V87 M616,82 V87 M622,82 V87 M628,82 V87 M634,82 V87" stroke-width="1"/></g>'
S6 += '<rect x="611" y="94" width="26" height="38" fill="#3b424d" stroke="#fff" stroke-width="2.5"/><text x="624" y="120" fill="#fff" font-size="17" font-weight="700" text-anchor="middle">8</text>'
roads6 = []

# ---------------- VUNG 4 (toa do phong 3x, goc 260,200) ----------------
G4 = [
    rpoly([(110,30,30),(1020,30,40),(1020,110,40),(375,110,0),(375,345,0),(110,345,30)]),           # khoi 5 Nga tu + dai tren
    rpoly([(125,420,10),(450,420,0),(450,185,10),(1000,185,40),(1000,255,40),(500,255,0),(500,440,10),(125,440,10)]),  # Z1
    rpoly([(125,505,10),(565,505,0),(565,325,10),(1000,325,40),(1000,360,40),(620,360,0),(620,525,10),(125,525,10)]),  # Z2
    rpoly([(125,590,10),(680,590,0),(680,420,0),(1000,420,40),(1000,505,40),(730,505,0),(730,610,10),(125,610,10)]),  # Z3
    rpoly([(780,560,45),(1045,560,45),(1045,750,45),(-24,756,0),(-24,655,0),(780,655,0)]),
    rpoly([(-648,255,48),(-66,255,54),(-24,300,54),(-24,756,0),(-285,756,0),(-285,396,0),(-516,396,0),(-516,720,0),(-558,756,48),(-600,756,48),(-648,720,48)]),              # khoi 3 / doc cau
]
GR4 = [(255,350,170,60),(385,120,180,290),(420,445,120,58),(500,265,140,240),(540,520,150,65),(620,365,130,215),(695,585,90,68),(730,515,75,72)]
S4 = ''.join(f'<text x="{x}" y="{y}" fill="#fff" font-size="44" font-weight="700" text-anchor="middle">4</text>'
             for x, y in [(493,160),(615,300),(700,400)])
S4 += ''.join(f'<text x="{x}" y="{y}" fill="#fff" font-size="26" font-weight="600" text-anchor="middle">{t}</text>'
              for t, x, y in [("E",1033,155),("C",1033,298),("D",1033,405),("B",1033,535)])
S4 += '<g stroke="#e6e6e6" stroke-width="5" opacity=".9"><path d="M590,126 H710 M590,138 H710 M670,273 H760 M670,285 H760 M780,371 H860 M780,383 H860 M830,518 H885 M830,530 H885"/></g>'
S4 += '<g fill="none" stroke="#fff" stroke-width="3" opacity=".7"><path d="M1090,120 V690 Q1090,790 1000,800 H100" stroke-dasharray="14 10"/></g>'
S4 += '<g stroke="#ddd" stroke-width="4" opacity=".8"><path d="M1010,40 L1130,130 M1030,30 L1130,100 M1050,30 L1130,70 M1000,55 L1130,160"/></g>'

# ---------------- cac vung nho: 10, 11, 3 va nen ----------------
def build():
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W*2}" height="{H*2}" font-family="Segoe UI,Arial,sans-serif">',
         f'<rect width="{W}" height="{H}" fill="{ROAD}"/>',
         f'<rect x="8" y="6" width="{W-12}" height="{H-12}" fill="none" stroke="{EDGE}" stroke-width="2.5"/>',
         f'<rect x="8" y="6" width="9" height="{H-12}" fill="{GRASS}" stroke="{EDGE}" stroke-width="1.5"/>',
         '<g fill="none" stroke="#fff" stroke-width="1.2" opacity=".6"><rect x="24" y="24" width="590" height="432" rx="14" stroke-dasharray="6 5"/>'
         '<path d="M170,185 H640"/><path d="M24,285 H160 Q175,285 175,300"/></g>']
    o.append(region("zone7", 0, 0, 3, [P7], G7, [], S7))
    # co chi 5-10 phan chia: vung 10 ghep ngang
    z10 = [rpoly([(41,207.5),(62,207.5),(62,217.5),(129,217.5),(129,207.5),(146,207.5),(146,217.5),(212,217.5),(212,207.5),
                  (259,207.5,47),(259,255,47),(41,255)])]
    o.append('<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
             '<rect width="8" height="8" fill="#555c66"/><rect width="3.5" height="8" fill="#e8e8e8"/></pattern></defs>')
    o.append('<rect x="14" y="207.5" width="27" height="47.5" fill="url(#hatch)"/>')
    o.append(region("zone10", 0, 0, 1, z10, [(62,207,67,11),(146,207,66,11)], [],
        '<text x="96" y="214.5" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">10</text>'
        '<text x="180" y="214.5" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">10</text>'
        '<rect x="230" y="213" width="6" height="9" rx="2" fill="#222"/><circle cx="233" cy="217" r="1.6" fill="#e33"/>'
        '<path d="M42,267 H250" stroke="#fff" stroke-width="1.2" stroke-dasharray="6 5" opacity=".8" fill="none"/>', edge=3.2))
    o.append(region("zone6", 0, 0, 1, G6, GR6, roads6, S6, edge=3.2, extra_roads=ROADS6))
    # khoi 11: co chu L + bai do xe xam co vach
    o.append(region("zone4", 260, 200, 3, G4, GR4, [], S4))
    o.append(region("zone11", 0, 0, 1, [], [(90,332,74,120)], [],
        '<g><rect x="92" y="316" width="7" height="13" rx="2" fill="#e8c24a"/><rect x="108" y="316" width="7" height="13" rx="2" fill="#222"/>'
        '<rect x="122" y="316" width="7" height="13" rx="2" fill="#c0392b"/><rect x="136" y="316" width="7" height="13" rx="2" fill="#ddd"/></g>'))

    hook = lambda x, y: f'<path d="M{x},{y} h5.5 v3.6 M{x+4.1},{y+2.2} l1.4,1.6 l1.4,-1.6" fill="none" stroke="#e8e8e8" stroke-width="1.1"/>'
    jmark = lambda x, y: f'<path d="M{x},{y} v5 h-4.5 M{x-2.9},{y+3.4} l-1.6,1.6 l1.6,1.6" fill="none" stroke="#e8e8e8" stroke-width="1.1"/>'
    mk = ['<g id="markings">']
    for x, y in [(55,31),(122,32),(190,32),(230,34),(293,31),(316,31),(397,31),(422,31)]: mk.append(hook(x, y))
    for x, y in [(359,170),(407,170),(538,170),(590,171)]: mk.append(jmark(x, y))
    for x, y in [(624,255),(624,297),(624,332),(624,380)]: mk.append(hook(x, y))
    # vach duong hang duoi: tim dut + vach doc dau bai 3 + vach di bo bai 2
    mk.append('<path d="M24,466 H616" stroke="#fff" stroke-width="1" stroke-dasharray="8 6" opacity=".7" fill="none"/>')
    for x in (363, 417, 465, 527): mk.append(f'<path d="M{x},454 V477" stroke="#fff" stroke-width="1.2" opacity=".85"/>')
    mk.append(''.join(f'<rect x="{300+k*5.5:.1f}" y="455" width="3" height="21" fill="#fff" opacity=".85"/>' for k in range(5)))
    # vach di bo 4 phia ngã tư (trai/phai) va vach dung
    mk.append(''.join(f'<rect x="246" y="{178+k*5.6:.1f}" width="8" height="3.2" fill="#fff"/><rect x="290" y="{178+k*5.6:.1f}" width="8" height="3.2" fill="#fff"/>' for k in range(6)))
    mk.append('<path d="M250,166 H292 M250,222 H292" stroke="#fff" stroke-width="1.6" opacity=".9"/>')
    mk.append('</g>')
    o.append("".join(mk))
    # nga tu + vach di bo
    o.append(f'<rect x="254" y="176" width="36" height="36" fill="{ROAD}" stroke="#fff" stroke-width="1.6"/>')
    o.append(''.join(f'<rect x="{256+k*5.6:.1f}" y="168" width="3.2" height="8" fill="#fff"/>' for k in range(6)))
    o.append(''.join(f'<rect x="{256+k*5.6:.1f}" y="212" width="3.2" height="8" fill="#fff"/>' for k in range(6)))
    labels = [(1,"Xuất phát",135,462),(2,"Dừng vạch đi bộ",300,462),(3,"Dốc cầu",405,462),(4,"Hàng đỉnh, chữ Z",450,305),
              (5,"Ngã tư",272,196),(6,"Chữ S",376,60),(7,"Đỗ xe",100,58),(8,"Xe lửa",569,62),(9,"Tăng tốc",340,12),
              (10,"Ghép xe ngang",137,236),(11,"Kết thúc",95,300)]
    for n, t, x, y in labels:
        s = f"{n}. {t}"; tw = 6.4*len(s)+10
        o.append(f'<rect x="{x-tw/2:.0f}" y="{y-9}" width="{tw:.0f}" height="18" fill="#fff" stroke="#222" stroke-width="1"/>'
                 f'<text x="{x}" y="{y+4}" text-anchor="middle" font-size="11" font-weight="700" fill="#222">{s}</text>')
    model["stations"] = [{"order": n, "name": t, "anchor": [x, y]} for n, t, x, y in labels]
    o.append('</svg>'); return "\n".join(o)

open("so-do-11-bai.svg", "w", encoding="utf-8").write(build())
json.dump(model, open("so-do-11-bai.model.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok")
