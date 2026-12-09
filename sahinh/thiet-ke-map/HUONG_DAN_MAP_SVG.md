# Thiết kế lại map sa hình theo sơ đồ SVG

Gói này mô tả **cách dựng sân sát hạch 11 bài** theo `so-do-11-bai.svg` để phân hệ `sahinh-app` (hoặc AI Studio) dựng đúng bố cục mà không phải đoán từ ảnh.

> Phạm vi: gói chỉ **thêm dữ liệu và mô-đun đọc dữ liệu**. `sahinh-app/src/course/builder.ts` (bố cục cũ theo công thức QCVN) **chưa bị thay**. Phần nối vào 3D/luật chấm xem mục 9.

## 1. Các file trong gói

| File | Vai trò |
|---|---|
| `so-do-11-bai.svg` | **Hình chuẩn** của sân (640 × 480 đơn vị). Mở bằng trình duyệt để xem. |
| `so-do-11-bai.model.json` | Mô hình sinh ra cùng SVG: đường viền cỏ, nền bê tông, vị trí nhãn từng bài (toạ độ theo vùng). |
| `map-world.json` | **Dữ liệu dùng cho 3D**: toàn bộ đã đổi sang **mét**, đúng hệ trục của `types.ts`. Đây là file hệ thống nên đọc. |
| `build_map.py` | Sinh `so-do-11-bai.svg` + `.model.json` (hình học từng vùng 7, 6, 4, 10, 11). |
| `trace_zone6.py`, `zone6_trace.json` | Tách viền cỏ / đường bê tông chữ S (bài 6) từ ảnh mẫu `tham-khao/so-do-tren-cao/01_…jpg`, rồi làm mượt. |
| `export_world_layout.py` | Đổi SVG → mét, thêm mạng đường, 11 bài, 4 lượt ngã tư, tuyến đề xuất → `map-world.json`. |
| `../../sahinh-app/src/course/svgMap.ts` | Mô-đun TypeScript đọc `map-world.json`, trả `SvgMapLayout` và các hàm đổi sang kiểu `CourseLayout`. |
| `../../sahinh-app/tests/svgmap.test.mjs` | Kiểm tra dữ liệu (đủ 11 bài, trong rào, chữ S ≥ 3,5 m, tuyến qua đủ bài…). |

Sinh lại sau khi sửa:

```powershell
python build_map.py             # vẽ lại SVG + model.json
python trace_zone6.py           # (chỉ khi đổi ảnh mẫu bài 6)
python build_map.py             # vẽ lại SVG sau khi trace
python export_world_layout.py   # sinh map-world.json (mét)
node ..\..\sahinh-app\tests\svgmap.test.mjs
```

## 2. Hệ toạ độ và tỉ lệ

- SVG: gốc ở góc trên-trái, `u` sang phải, `v` xuống dưới, kích thước 640 × 480.
- **Tỉ lệ: 1 đơn vị SVG = 0,2 m** → sân 128 × 96 m (rào trong: 124,8 × 93,6 m).
- Đổi sang thế giới (khớp `src/course/types.ts`):
  - `x = (u − 320) × 0,2`  (Đông = +X)
  - `z = (v − 240) × 0,2`  (Nam = +Z, tức hướng xuống trong SVG)
  - `yaw`: 0 = +Z (Nam), π/2 = +X (Đông), π = −Z (Bắc), −π/2 = −X (Tây).
- Tâm sân (320, 240) ↔ gốc (0, 0).
- Chọn 0,2 m/đơn vị vì ngã tư 36 đơn vị = 7,2 m ≈ đường 2 chiều 8 m trong `luat-sahinh.json`, và đường chữ S 22–25 đơn vị = 4,4–5 m (≥ 3,5 m làn tối thiểu). Đổi tỉ lệ bằng hằng số `SCALE` trong `export_world_layout.py`.

## 3. Bố cục 11 bài (SVG → vị trí)

Thứ tự bài khớp `thu_tu_chay_tren_san.de_xuat_B` trong `luat-sahinh.json`.

| # | `id` | Vị trí trên SVG (u, v) | Ghi chú dựng |
|---|---|---|---|
| 1 | `xuat_phat` | hàng dưới, u 24–250, v ≈ 464 | xe xuất phát hướng Đông |
| 2 | `nguoi_di_bo` | u ≈ 285–340 | vạch đi bộ ở u 300–322 (5 vạch dọc) |
| 3 | `doc` | u 355–535 | các vạch dọc tại u = 363 (chân dốc), 417 (đỉnh bắt đầu), 465 (đỉnh kết thúc), 527 (hết dốc) → `ramp` |
| 4 | `vet_banh_vuong_goc` | u 296–628, v 210–420 (góc Đông Nam) | 3 dải cỏ chữ Z + 4 làn E, C, D, B (chữ ở u = 628), bậc xám nối làn |
| 5 | `nga_tu` | (272, 194) hộp 36 × 36 | vạch đi bộ 4 phía, 4 lượt đi qua |
| 6 | `quanh_co` | u 288–610, v 43–175 (Đông Bắc) | 4 đoạn đường bê tông chữ S giữa các mảng cỏ |
| 7 | `ghep_doc` | u 42–258, v 43–167 (Tây Bắc) | 2 bãi bê tông lớn + ô đỗ B, D, C, E |
| 8 | `duong_sat` | (623, 85) | đường ray ngang đường biên phải |
| 9 | `doi_so` | u 24–628, v 18–42 | đường mép Bắc, đi từ phải sang trái |
| 10 | `ghep_ngang` | u 41–259, v 207–255 | cỏ hình viên thuốc, 2 ô đỗ bê tông lõm ở mép trên, vùng vạch chéo bên trái |
| 11 | `ket_thuc` | u 44–252, v 285–452 | bãi bê tông xám + 4 xe chờ; khối cỏ nối liền dải cỏ bài 3 |

Toạ độ mét, tư thế vào/ra và khung từng bài nằm trong `map-world.json → stations[]`.

## 4. Mạng đường (`map-world.json → roads[], sRoads[]`)

Mỗi đường = tim (danh sách điểm mét) + bề rộng. Dùng thẳng thành `RoadSurface` (`svgRoadSurfaces()`).

| Đường | Tim (SVG) | Rộng |
|---|---|---|
| Hàng dưới (1-2-3) | v = 464, u 24 → 612 | 22 đv = 4,4 m |
| Biên phải dưới | u = 612, v 464 → 232 | 6 m |
| Trục Đông–Tây qua ngã tư | v = 192, u 24 → 628 | 6 m |
| Trục Bắc–Nam (giữa bài 11 và bài 4) | u = 273, v 30 → 464 | 6,4 m |
| Bài 9 (mép Bắc) | v = 30, u 24 → 628 | 4,8 m |
| Biên trái | u = 29, v 30 → 464 | 4,8 m |
| Biên phải trên (đường sắt) | u = 622, v 30 → 192 | 4 m |
| 8 hành lang tối giữa các mảng cỏ bài 6 | xem `roads[]` (`hl_*`) | 3–4,4 m |
| 4 đoạn chữ S (`sRoads[]`) | tim lấy mẫu từ `build_map.c1..c4`, rộng 22–26 đv | 4,4–5,2 m |

Lưu ý bề rộng: hành lang giữa bài 11 và bài 4 đã nới (khe cỏ ≈ 40 đv = 8 m) để xe ra ngã tư không bị hẹp.

## 5. Cỏ và bê tông

- `grassPolygons[]` (13 đa giác): viền ngoài của từng mảng cỏ, **mép vạch vàng**. Nhóm: `zone7` (khối đỗ xe), `zone10` (ghép ngang), `zone6_co1..5` (chữ S), `zone4_co1..6` (khối bài 5, 3 chữ Z, dải bài 3, khối bài 11). Dùng cho `CourseLayout.grassPolygons` (`svgGrassPolygons()`), mỗi đa giác không có lỗ.
- `concretePolygons[]` (4): đường xám chữ S (bê tông). `concretePads[]` (17): hình chữ nhật (bãi bài 7, bãi 11, ô đỗ bài 10, bậc xám bài 4).
- Viền vàng nổi (bó vỉa) chạy theo `outer` của từng đa giác cỏ.
- **Bài 11 và dải bài 3 là một mảng cỏ liền** (đã gộp để không có khe cắt).

## 6. Vạch và ký hiệu

- **Vệt bánh xe hạng B (bài 4)**: `wheelTracks[]` – cặp vạch đôi cách 0,8 m ở 4 làn E, C, D, B (trên các bậc xám). Làn B ở bậc xám cuối.
- Chữ làn B, C, D, E: `laneLetters[]` (bên phải bài 4 và phía trên khu 6, 7).
- Ngã tư: vạch đi bộ 4 phía, vạch dừng trắng phía Bắc và Nam.
- Hàng dưới: tim đứt trắng v = 466; vạch dọc tại u = 363/417/465/527; 5 vạch đi bộ bài 2.
- Móc quẹo (¬) ở đầu làn B, C, D, E; mũi tên J ở cuối các hành lang chữ S; vùng vạch chéo ở trái bài 10 và góc phải ngã tư.

## 6b. Chi tiết hình học đã bám ảnh mẫu

- Mép cỏ và đường chữ S bài 6 **tách trực tiếp từ ảnh mẫu** (không vẽ tay), làm mượt bằng Gaussian trên đường viền.
- Đầu các vạch B, C, E bài 6 là dải hẹp đầu tròn, rộng 5,5 đv.
- Thùy cỏ phải bài 7 kết thúc **trên** mép ngã tư (v ≤ 167 < 176) để không lấn vào ngã tư.

## 7. Tuyến tham chiếu và 4 lượt ngã tư

`referenceRoute[]` – mỗi điểm có mã bài (`null` = đoạn nối). **Đề xuất, cần duyệt**, vì phần đi qua bài 6 và các làn bài 4 chưa có trong luật:

1. Hàng dưới Đông: bài 1 → 2 → 3 → rẽ lên biên phải.
2. Bài 4: vào làn B, chạy về Tây rồi lên hành lang giữa bài 11 và bài 4.
3. Ngã tư **lượt 1** (Nam → Bắc, thẳng) → hành lang Bắc → đường bài 9.
4. Bài 6: hành lang B–C → chữ S dưới-trái → hành lang → chữ S dưới-phải → hành lang D → chữ S trên-trái → trở về đường ngang.
5. Ngã tư **lượt 2** (Đông → Tây, thẳng) → bài 7.
6. Ngã tư **lượt 3** (Bắc → Đông, **rẽ trái**) → biên phải → bài 8 (đường sắt) → bài 9 (đổi số).
7. Bài 10 (ghép ngang) → ngã tư **lượt 4** (Tây → Nam, **rẽ phải**) → bài 11 kết thúc.

Đoạn chữ S thứ tư (`s_tren_phai`) để dự phòng (hạng lớn / làm lại). Tư thế vào–ra từng lượt: `intersection.passes[]`.

## 8. Ánh xạ sang `CourseLayout`

| Trường `CourseLayout` | Lấy từ | Trạng thái |
|---|---|---|
| `roadSurfaces` | `svgRoadSurfaces()` | có sẵn |
| `grassPolygons` | `svgGrassPolygons()` | có sẵn |
| `concretePads` | `concretePads[]` (+ `concretePolygons[]`) | có sẵn (chữ nhật), đa giác cần mở rộng kiểu |
| `fenceBounds`, `worldBounds` | `fenceBounds`, `worldBounds` | có sẵn |
| `referenceLoop` | `svgReferenceLoop()` | có sẵn (đề xuất) |
| `stations[].bounds / entryPose / exitPose` | `stations[]` | có sẵn |
| `intersection.center / roadWidth / passes[].entry/exitPose` | `intersection` | có sẵn |
| `ramp` | `ramp` | có sẵn (chân, đỉnh, hết dốc) |
| `railCrossing` | `railCrossing` | có sẵn |
| `wheelTrackZone`, vạch vệt bánh | `wheelTracks[]` | có sẵn vị trí |
| `entryGate / exitGate / stopLines / stopGuides / parkingZones / signs / hazardZones` | — | **chưa có**, phải sinh từ tư thế vào–ra và công thức QCVN trong `luat-sahinh.json` |
| `ground` (cao độ dốc) | `ramp` | cần dựng lại từ `ramp` |

## 9. Việc còn lại để thay hẳn `builder.ts`

1. Thêm `buildCourseFromSvg(cls)` trả `CourseLayout`, lấy phần "có sẵn" ở bảng trên từ `loadSvgMap()` và sinh phần "chưa có".
2. Mở kiểu `ConcretePadSpec` (đa giác) và `GrassIslandSpec` nếu muốn bê tông/cỏ không chữ nhật; `courseMesh.ts` / `ground.ts` đang đọc đa giác cỏ nên dùng được ngay.
3. Chạy lại `tests/phase1..5` và đối chiếu từng bài với `hinh/hinh07..17.png` vì kích thước chuẩn (Bqc, Rn, Lg, Rg…) tính theo xe.
4. Chuyển `mapModal.ts` sang vẽ trực tiếp từ `CourseLayout` mới (sẽ tự giống SVG).

## 10. Prompt mẫu (AI Studio)

> Đính kèm `sahinh/thiet-ke-map/` (cả `so-do-11-bai.svg`, `map-world.json`, `HUONG_DAN_MAP_SVG.md`), `du-lieu/luat-sahinh.json` và `sahinh-app/src/course/types.ts`, `svgMap.ts`. Hãy viết `sahinh-app/src/course/buildFromSvg.ts` với hàm `buildCourseFromSvg(cls)` trả `CourseLayout`, dựng phần "có sẵn" từ `loadSvgMap()` và sinh cổng, vạch dừng, ô đỗ, biển báo, vùng nguy hiểm theo mục 8. Không sửa `builder.ts`. Giữ nguyên thứ tự 11 bài và 4 lượt ngã tư.
