# PROMPT: DỰNG LẠI MAP SA HÌNH 3D THEO SƠ ĐỒ SVG

Bạn là kỹ sư game mô phỏng lái xe (Three.js, TypeScript). Trả lời và viết chú thích bằng **tiếng Việt**.

## Nhiệm vụ
Thay bố cục sân của phân hệ `sahinh-app` bằng bố cục dựng từ sơ đồ SVG. Bố cục mới phải **bám sát** `sahinh/thiet-ke-map/so-do-11-bai.svg` (hình dạng cỏ, đường chữ S, các làn bài 4, bãi đỗ bài 7/10/11, ngã tư, đường biên).

## Tệp đính kèm (đọc hết trước khi làm)
1. `sahinh/thiet-ke-map/so-do-11-bai.svg` – hình chuẩn (640 × 480, 1 đơn vị = 0,2 m).
2. `sahinh/thiet-ke-map/map-world.json` – dữ liệu đã đổi sang mét (+X Đông, +Z Nam, yaw 0 = +Z).
3. `sahinh/thiet-ke-map/HUONG_DAN_MAP_SVG.md` – hệ tọa độ, bảng 11 bài, mạng đường, bảng ánh xạ sang `CourseLayout`, việc còn lại.
4. `sahinh-app/src/course/svgMap.ts` – mô-đun đọc `map-world.json` (`loadSvgMap`, `svgRoadSurfaces`, `svgGrassPolygons`, `svgReferenceLoop`).
5. `sahinh-app/src/course/types.ts`, `builder.ts` – kiểu `CourseLayout` và bố cục cũ (tham khảo cách sinh cổng, vạch dừng, ô đỗ, biển báo).
6. `sahinh/du-lieu/luat-sahinh.json` – kích thước chuẩn và thứ tự bài. Ưu tiên khi mâu thuẫn: văn bản QCVN > `luat-sahinh.json` > SVG.

## Việc cần làm
1. Tạo `sahinh-app/src/course/buildFromSvg.ts` với `buildCourseFromSvg(cls, options?)` trả đúng kiểu `CourseLayout`.
2. Lấy từ `loadSvgMap()` các phần đã có: đường, đa giác cỏ, nền bê tông, khung từng bài, tư thế vào/ra, ngã tư (4 lượt), dốc, đường sắt, vệt bánh xe, chữ làn B/C/D/E, tuyến tham chiếu, hàng rào.
3. **Tự sinh** các phần chưa có theo `luat-sahinh.json` và tư thế vào/ra: cổng vào/ra mỗi bài, vạch dừng, vạch canh dừng, ô đỗ ghép dọc/ngang (4 góc), biển báo, vùng nguy hiểm, đèn ngã tư, bó vỉa theo viền cỏ, cao độ dốc (`ground`).
4. Thêm cách chọn bố cục (ví dụ `options.layout = 'svg' | 'qcvn'`). **Mặc định giữ `'qcvn'`**, không sửa `builder.ts`.
5. Nếu cần vẽ cỏ/bê tông không chữ nhật, mở rộng kiểu trong `types.ts` và `courseMesh.ts`/`ground.ts` theo hướng tương thích ngược.
6. Cho `mapModal.ts` vẽ trực tiếp từ `CourseLayout` mới để minimap tự giống SVG.
7. Thêm kiểm thử `tests/` cho bố cục mới và chạy lại `phase1..5` + `svgmap`.

## Ràng buộc bắt buộc
- Giữ nguyên **thứ tự 11 bài** (xuất phát, người đi bộ, dốc, vệt bánh/vuông góc, ngã tư, quanh co, ghép dọc, đường sắt, đổi số, ghép ngang, kết thúc) và **4 lượt ngã tư** (1 Nam→Bắc thẳng; 2 Đông→Tây thẳng; 3 Bắc→Đông rẽ trái; 4 Tây→Nam rẽ phải).
- Không để cỏ hoặc đất lấn ra đường ngã tư; hành lang giữa bài 11 và bài 4 rộng ≥ 6 m.
- Đường chữ S rộng đều ≥ 3,5 m; mép cỏ ôm sát mép đường.
- Không làm hỏng chức năng sa hình hiện có (xe, chấm điểm, giọng nói, HUD). Không sửa tay file sinh trong `cau-1-600-glass/sahinh/`; build bằng `node build.mjs`.
- Không bịa quy định. Chỗ thiếu dữ liệu thì để thành tùy chọn cấu hình và ghi rõ giả định.

## Cách làm việc
1. Lượt đầu: tóm tắt những gì hiểu được, chỗ thiếu hoặc mâu thuẫn, và danh sách file sẽ tạo/sửa. Chờ tôi xác nhận.
2. Xuất **file đầy đủ**, không để TODO hay "phần còn lại giữ nguyên".
3. Cuối mỗi bước ghi: file đã tạo/sửa, lệnh chạy, bảng tự kiểm (đạt / chưa đạt / chưa kiểm được). Không nói "đã chạy tốt" nếu chưa chạy.
4. Làm theo giai đoạn, xong mỗi giai đoạn dừng chờ tôi gõ "làm tiếp":
   - GĐ1: `buildFromSvg.ts` với phần có sẵn + minimap vẽ từ layout mới.
   - GĐ2: cổng, vạch dừng, ô đỗ, bó vỉa, dốc.
   - GĐ3: biển báo, đèn ngã tư, vùng nguy hiểm, tuyến tự lái.
   - GĐ4: kiểm thử và đối chiếu từng bài với `hinh/hinh07..17.png`.
