"""Doi so do SVG (so-do-11-bai.svg / .model.json) sang toa do THE GIOI (met) cho phan he sa hinh 3D.

Chay:  python export_world_layout.py   ->  map-world.json

Quy uoc (trung voi sahinh-app/src/course/types.ts):
  - x the gioi = (u - 320) * SCALE      (Dong = +X)
  - z the gioi = (v - 240) * SCALE      (Nam  = +Z, tuc la xuong duoi trong anh SVG)
  - yaw: 0 = +Z (Nam), +PI/2 = +X (Dong), PI = -Z (Bac), -PI/2 = -X (Tay)
  - (u, v) la toa do SVG 640 x 480.
Moi so lieu "ĐỀ XUẤT" (duong, tuyen, trạm) la suy ra tu hinh mau; phan co/be tong lay chinh xac tu model.json.
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SCALE = 0.2                      # 1 don vi SVG = 0.2 m  -> san 128 m x 96 m
W, H = 640, 480

PI = math.pi
EAST, SOUTH, WEST, NORTH = PI / 2, 0.0, -PI / 2, PI


def wx(u): return round((u - W / 2) * SCALE, 3)
def wz(v): return round((v - H / 2) * SCALE, 3)
def wp(p): return [wx(p[0]), wz(p[1])]
def wm(v): return round(v * SCALE, 3)   # do dai/be rong don vi SVG -> met


# ---------- 1. Lay mau duong cong tu path d cua model.json ----------
def sample_path(d, per=8):
    """Doc path (M L Q C Z, toa do tuyet doi) -> danh sach diem."""
    tok = d.replace(",", " ").replace("M", " M ").replace("L", " L ").replace("Q", " Q ").replace("C", " C ").replace("Z", " Z ").split()
    out, i, cur, cmd = [], 0, None, None
    while i < len(tok):
        t = tok[i]
        if t in "MLQCZ":
            cmd = t; i += 1
            if cmd == "Z": break
            continue
        if cmd in "ML":
            cur = (float(tok[i]), float(tok[i + 1])); i += 2; out.append(cur)
        elif cmd == "Q":
            c = (float(tok[i]), float(tok[i + 1])); e = (float(tok[i + 2]), float(tok[i + 3])); i += 4
            for k in range(1, per + 1):
                u = k / per
                out.append(((1 - u) ** 2 * cur[0] + 2 * (1 - u) * u * c[0] + u * u * e[0],
                            (1 - u) ** 2 * cur[1] + 2 * (1 - u) * u * c[1] + u * u * e[1]))
            cur = e
        elif cmd == "C":
            c1 = (float(tok[i]), float(tok[i + 1])); c2 = (float(tok[i + 2]), float(tok[i + 3]))
            e = (float(tok[i + 4]), float(tok[i + 5])); i += 6
            for k in range(1, per + 1):
                u = k / per; a = (1 - u) ** 3; b = 3 * (1 - u) ** 2 * u; c = 3 * (1 - u) * u * u; dd = u ** 3
                out.append((a * cur[0] + b * c1[0] + c * c2[0] + dd * e[0], a * cur[1] + b * c1[1] + c * c2[1] + dd * e[1]))
            cur = e
    return out


def region_to_svg(region, pts):
    ox, oy = region["origin"]; k = region["scale"]
    return [(ox + x / k, oy + y / k) for x, y in pts]


def _rdp(pts, tol):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy) or 1e-9
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * (pts[i][0] - x1) - dx * (pts[i][1] - y1)) / L
        if d > dmax: dmax, idx = d, i
    if dmax <= tol: return [pts[0], pts[-1]]
    return _rdp(pts[:idx + 1], tol)[:-1] + _rdp(pts[idx:], tol)


def simplify(pts, tol=0.2):
    """Douglas-Peucker cho da giac kin (tol theo don vi SVG, 0.2 = 4 cm)."""
    dedup = [pts[0]] + [p for i, p in enumerate(pts[1:], 1) if math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-6]
    if len(dedup) > 3 and math.hypot(dedup[0][0] - dedup[-1][0], dedup[0][1] - dedup[-1][1]) < 1e-6: dedup.pop()
    k = max(range(len(dedup)), key=lambda i: math.hypot(dedup[i][0] - dedup[0][0], dedup[i][1] - dedup[0][1]))
    return _rdp(dedup[:k + 1], tol)[:-1] + _rdp(dedup[k:] + [dedup[0]], tol)[:-1]


model = json.load(open(os.path.join(HERE, "so-do-11-bai.model.json"), encoding="utf-8"))
grass, concrete_poly, concrete_rect = [], [], []
for name, reg in model["regions"].items():
    for i, d in enumerate(reg["grass"]):
        pts = simplify(region_to_svg(reg, sample_path(d)))
        grass.append({"id": f"{name}_co{i + 1}", "zone": name, "outer": [wp(p) for p in pts], "holes": []})
    for i, item in enumerate(reg["concrete"]):
        if isinstance(item, str):
            pts = simplify(region_to_svg(reg, sample_path(item)))
            concrete_poly.append({"id": f"{name}_betong{i + 1}", "zone": name, "outer": [wp(p) for p in pts]})
        else:
            x, y, w, h = item; ox, oy = reg["origin"]; k = reg["scale"]
            u0, v0, u1, v1 = ox + x / k, oy + y / k, ox + (x + w) / k, oy + (y + h) / k
            concrete_rect.append({"id": f"{name}_pad{i + 1}", "zone": name,
                                  "bounds": {"minX": wx(u0), "maxX": wx(u1), "minZ": wz(v0), "maxZ": wz(v1)}})

# ---------- 2. Mang duong chinh (DE XUAT, don vi SVG) ----------
ROADS = [
    # id, ten, tim (u,v), be rong (don vi SVG)
    ("duong_duoi",      "Đường hàng dưới: Bài 1-2-3",            [(24, 464), (612, 464)], 22),
    ("duong_phai_duoi", "Đường biên phải dưới (lên Bài 4)",       [(612, 464), (612, 232)], 30),
    ("duong_ngang",     "Trục Đông–Tây qua ngã tư",               [(24, 192), (628, 192)], 30),
    ("duong_doc_giua",  "Trục Bắc–Nam qua ngã tư (giữa 11 và 4)", [(273, 30), (273, 464)], 32),
    ("duong_bien_tren", "Đường Bài 9 – tăng tốc (mép Bắc)",       [(24, 30), (628, 30)], 24),
    ("duong_bien_trai", "Đường biên trái (nối 9 -> 10 -> 11)",    [(29, 30), (29, 464)], 24),
    ("duong_bien_phai", "Đường biên phải trên (Bài 8 đường sắt)", [(622, 30), (622, 192)], 20),
]
# Hanh lang toi giua cac mang co cua Bai 6 (noi cac doan chu S)
CORRIDORS6 = [
    ("hl_B_C",   "Hành lang giữa vạch B và C",           [(300, 47), (300, 142)], 15),
    ("hl_C_T1",  "Hành lang giữa vạch C và thùy chữ S",  [(322, 47), (322, 84)], 18),
    ("hl_trai",  "Hành lang giữa khối giữa-trái và dải phải", [(411, 100), (411, 176)], 18),
    ("hl_D",     "Hành lang D (giữa trái và phải)",      [(438, 47), (438, 176)], 22),
    ("hl_E_T2",  "Hành lang giữa vạch E và thùy Xe lửa", [(466, 47), (466, 85)], 22),
    ("hl_giua",  "Hành lang giữa-phải",                  [(538, 160), (538, 176)], 24),
    ("hl_phai",  "Hành lang cuối đường chữ S phải",      [(592, 118), (592, 176)], 22),
    ("hl_359",   "Hành lang cuối đoạn chữ S dưới-trái",  [(359, 150), (359, 176)], 14),
]
# Tim 4 doan duong chu S: lay tu trace/centerline (build_map.c1..c4) -> don vi SVG
import importlib.util
spec = importlib.util.spec_from_file_location("build_map", os.path.join(HERE, "build_map.py"))
bm = importlib.util.module_from_spec(spec); spec.loader.exec_module(bm)
S_ROADS = [
    ("s_duoi_trai",  "Đoạn chữ S dưới-trái (c2)",  bm.sample(bm.c2, 6), bm.W2),
    ("s_tren_trai",  "Đoạn chữ S trên-trái (c1)",  bm.sample(bm.c1, 6), bm.W1),
    ("s_duoi_phai",  "Đoạn chữ S dưới-phải (c4)",  bm.sample(bm.c4, 6), bm.W4),
    ("s_tren_phai",  "Đoạn chữ S trên-phải (c3)",  bm.sample(bm.c3, 6), bm.W3),
]

# ---------- 3. 11 bai (khop thu tu thu_tu_chay_tren_san.de_xuat_B trong luat-sahinh.json) ----------
# bounds = (u0, v0, u1, v1); entry/exit = (u, v, yaw)
STATIONS = [
    (1,  "xuat_phat",          "Xuất phát",              (24, 452, 250, 476),  (40, 464, EAST),  (250, 464, EAST)),
    (2,  "nguoi_di_bo",        "Dừng nhường người đi bộ", (285, 452, 340, 478), (270, 464, EAST), (350, 464, EAST)),
    (3,  "doc",                "Dừng & khởi hành ngang dốc", (355, 452, 535, 478), (345, 464, EAST), (535, 464, EAST)),
    (4,  "vet_banh_vuong_goc", "Vệt bánh xe & vuông góc",  (296, 210, 628, 420), (612, 383, WEST), (274, 383, WEST)),
    (5,  "nga_tu",             "Ngã tư đèn tín hiệu",     (254, 176, 290, 212), (274, 212, NORTH), (274, 176, NORTH)),
    (6,  "quanh_co",           "Quanh co chữ S",          (288, 43, 610, 175),  (273, 30, EAST),  (411, 176, WEST)),
    (7,  "ghep_doc",           "Ghép xe dọc",             (42, 43, 258, 167),   (273, 192, WEST), (150, 192, WEST)),
    (8,  "duong_sat",          "Qua đường sắt",           (606, 70, 636, 110),  (622, 192, NORTH), (622, 60, NORTH)),
    (9,  "doi_so",             "Đổi số đường bằng",       (24, 18, 628, 42),    (622, 30, WEST),  (29, 30, WEST)),
    (10, "ghep_ngang",         "Ghép xe ngang",           (41, 207, 259, 255),  (29, 192, SOUTH), (200, 192, EAST)),
    (11, "ket_thuc",           "Kết thúc",                (44, 285, 252, 452),  (273, 212, SOUTH), (95, 464, WEST)),
]
# 4 luot qua nga tu (khop builder.ts: 1 Nam->Bac thang, 2 Dong->Tay thang, 3 Bac->Dong re trai, 4 Tay->Nam re phai)
INTERSECTION = {
    "center": (272, 194), "road_width": 36,
    "passes": [
        {"pass": 1, "after": "vet_banh_vuong_goc", "from": "S", "maneuver": "straight", "entry": (274, 230, NORTH), "exit": (274, 158, NORTH)},
        {"pass": 2, "after": "quanh_co",            "from": "E", "maneuver": "straight", "entry": (320, 192, WEST),  "exit": (224, 192, WEST)},
        {"pass": 3, "after": "ghep_doc",            "from": "N", "maneuver": "left",     "entry": (273, 150, SOUTH), "exit": (320, 192, EAST)},
        {"pass": 4, "after": "ghep_ngang",          "from": "W", "maneuver": "right",    "entry": (224, 192, EAST),  "exit": (274, 230, SOUTH)},
    ],
}

# ---------- 4. Tuyen tham chieu DE XUAT (u, v, ma_bai) ----------
ROUTE = [
    (40, 464, 1), (250, 464, 1), (292, 464, 2), (345, 464, 3), (362, 464, 3), (417, 464, 3), (465, 464, 3), (527, 464, 3), (612, 464, None),
    (612, 383, 4), (300, 383, 4), (274, 383, 4), (274, 232, 4),
    (274, 194, 5), (274, 100, None), (274, 30, None),
    # Bai 6: dai tren -> hanh lang B-C -> chu S duoi-trai -> hanh lang 359 -> duong ngang -> hl 538 -> chu S duoi-phai -> hl D -> bien tren -> hl C-T1 -> chu S tren-trai -> hl 411
    (300, 30, 6), (300, 142, 6), (366, 150, 6), (359, 176, 6), (538, 190, 6), (538, 160, 6), (440, 140, 6), (438, 47, 6),
    (322, 30, 6), (322, 84, 6), (421, 105, 6), (411, 176, 6), (411, 192, 6),
    (272, 192, 5), (200, 192, 7), (150, 192, 7), (100, 192, 7),   # luot 2 qua nga tu (Dong->Tay) sang Bai 7
    (273, 150, 5), (320, 192, 5), (622, 192, 8), (622, 85, 8), (622, 30, 9), (29, 30, 9),
    (29, 192, 10), (200, 192, 10), (274, 194, 5), (274, 232, 11), (274, 464, None), (95, 464, 11),
]


def poly_world(pts): return [wp(p) for p in pts]


roads_out = [{"id": i, "ten": n, "tim": poly_world(p), "rong_m": wm(w)} for i, n, p, w in ROADS + CORRIDORS6]
s_out = [{"id": i, "ten": n, "tim": poly_world(p), "rong_m": wm(w)} for i, n, p, w in S_ROADS]
st_out = []
for order, sid, name, b, en, ex in STATIONS:
    st_out.append({
        "order": order, "id": sid, "ten": name,
        "bounds": {"minX": wx(b[0]), "maxX": wx(b[2]), "minZ": wz(b[1]), "maxZ": wz(b[3])},
        "entryPose": {"x": wx(en[0]), "z": wz(en[1]), "yaw": round(en[2], 4)},
        "exitPose": {"x": wx(ex[0]), "z": wz(ex[1]), "yaw": round(ex[2], 4)},
        "svgBounds": list(b),
    })
inter = {
    "center": wp(INTERSECTION["center"]), "roadWidth": wm(INTERSECTION["road_width"]),
    "passes": [{"passIndex": p["pass"], "orderAfterStation": p["after"], "from": p["from"], "maneuver": p["maneuver"],
                "entryPose": {"x": wx(p["entry"][0]), "z": wz(p["entry"][1]), "yaw": round(p["entry"][2], 4)},
                "exitPose": {"x": wx(p["exit"][0]), "z": wz(p["exit"][1]), "yaw": round(p["exit"][2], 4)}} for p in INTERSECTION["passes"]],
}
route = [{"p": wp((u, v)), "bai": b} for u, v, b in ROUTE]

# ---------- 5. Cac chi tiet vach / bo tri (don vi SVG -> met) ----------
RAMP = {  # Bai 3: duong dai o hang duoi (cac vach doc tai u = 363, 417, 465, 527)
    "chan_doc_u": 363, "dinh_tu_u": 417, "dinh_den_u": 465, "het_doc_u": 527, "tim_v": 464,
}
ramp = {"startCenter": wp((RAMP["chan_doc_u"], RAMP["tim_v"])), "forward": [1, 0], "yaw": round(EAST, 4),
        "upLength": wm(RAMP["dinh_tu_u"] - RAMP["chan_doc_u"]), "crestLength": wm(RAMP["dinh_den_u"] - RAMP["dinh_tu_u"]),
        "downLength": wm(RAMP["het_doc_u"] - RAMP["dinh_den_u"]), "roadWidth": wm(22)}
crosswalk2 = {"center": wp((312, 465)), "yaw": round(EAST, 4), "roadWidth": wm(22), "depth": wm(28)}
rail = {"center": wp((623, 85)), "yaw": round(NORTH, 4), "roadWidth": wm(20), "railGauge": wm(6)}
lane_letters = [  # B, C, D, E: o ben phai Bai 4 (chu cai) va dau cac lan Bai 6, 7
    {"ma": "E", "p": wp((628, 252))}, {"ma": "C", "p": wp((628, 299))}, {"ma": "D", "p": wp((628, 335))}, {"ma": "B", "p": wp((628, 378))},
    {"ma": "B", "p": wp((289, 40))}, {"ma": "C", "p": wp((310, 40))}, {"ma": "D", "p": wp((408, 40))}, {"ma": "E", "p": wp((452, 40))},
    {"ma": "B", "p": wp((40, 36))}, {"ma": "D", "p": wp((120, 36))}, {"ma": "C", "p": wp((190, 36))}, {"ma": "E", "p": wp((130, 172))},
]
wheel_tracks = [  # vet banh xe Bai 4 (cap vach doi tren cac bac xam), u0,u1,v theo toa do SVG
    {"lan": "E", "u0": 457, "u1": 497, "v": 242}, {"lan": "C", "u0": 483, "u1": 513, "v": 291},
    {"lan": "D", "u0": 520, "u1": 547, "v": 324}, {"lan": "B", "u0": 537, "u1": 555, "v": 373},
]
wheel_out = [{"lan": w["lan"], "a": wp((w["u0"], w["v"])), "b": wp((w["u1"], w["v"])), "cach_doi_m": wm(4)} for w in wheel_tracks]

fence = {"minX": wx(8), "maxX": wx(632), "minZ": wz(6), "maxZ": wz(474)}
out = {
    "_doc": "Sinh boi export_world_layout.py. Don vi: met. x: Dong(+), z: Nam(+). yaw: 0=+Z, PI/2=+X, PI=-Z, -PI/2=-X.",
    "scale_m_per_svg_unit": SCALE, "svg_size": [W, H],
    "origin_svg": [W / 2, H / 2],
    "fenceBounds": fence,
    "worldBounds": {k: (v - 4 if k.startswith("min") else v + 4) for k, v in fence.items()},
    "grassPolygons": grass,
    "concretePolygons": concrete_poly,
    "concretePads": concrete_rect,
    "roads": roads_out,
    "sRoads": s_out,
    "stations": st_out,
    "intersection": inter,
    "referenceRoute": route,
    "ramp": ramp, "crosswalkBai2": crosswalk2, "railCrossing": rail,
    "laneLetters": lane_letters, "wheelTracks": wheel_out,
}
with open(os.path.join(HERE, "map-world.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print("ok:", len(grass), "co,", len(concrete_poly), "be tong,", len(roads_out), "duong,", len(st_out), "bai ->", os.path.getsize(os.path.join(HERE, "map-world.json")) // 1024, "KB")
