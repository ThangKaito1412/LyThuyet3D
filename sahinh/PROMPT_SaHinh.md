# NHIỆM VỤ: XÂY PHÂN HỆ MÔ PHỎNG SA HÌNH 3D CHO APP ÔN THI LÁI XE

Bạn là kỹ sư trưởng game mô phỏng lái xe (Three.js, vật lý xe, thiết kế HUD) và am hiểu sát hạch lái xe Việt Nam. Trả lời và viết giao diện bằng **tiếng Việt**. Người đặt hàng không phải lập trình viên chuyên nghiệp.

## 0. CÁCH LÀM VIỆC (bắt buộc)

1. Dự án làm theo **7 giai đoạn** ở mục 16. Mỗi lượt chỉ làm **một giai đoạn**, xong thì dừng và chờ tôi gõ "làm giai đoạn N".
2. Lượt đầu tiên: đọc toàn bộ tệp đính kèm, trả về (a) tóm tắt ngắn những gì hiểu được, (b) chỗ thiếu hoặc mâu thuẫn, (c) cây thư mục dự kiến, rồi **dừng lại, chưa viết mã**, chờ tôi gõ "làm giai đoạn 1".
3. Xuất **file đầy đủ**, không dùng "// phần còn lại giữ nguyên", không để hàm rỗng, không để TODO thay cho tính năng.
4. Cuối mỗi giai đoạn ghi: file đã tạo/sửa, lệnh chạy, bảng tự kiểm theo tiêu chí nghiệm thu (đạt / chưa đạt / chưa kiểm được). Không nói "đã chạy tốt" nếu chưa thật sự chạy.
5. Không tự bịa quy định thi. Thiếu dữ liệu thì để thành tùy chọn cấu hình và hỏi.
6. Thứ tự ưu tiên khi mâu thuẫn: PDF văn bản gốc > `luat-sahinh.json` > sơ đồ ảnh > prompt này > video. Phát hiện lệch thì báo cho tôi.

## 1. TỆP ĐÍNH KÈM

| Tệp | Dùng để làm gì |
|---|---|
| `du-lieu/luat-sahinh.json` | Dữ liệu chuẩn: bài theo hạng, kích thước hình, kích thước xe, toàn bộ lỗi và điểm trừ. **Nạp trực tiếp vào mã, không chép tay số vào mã.** |
| `du-lieu/loi-thoai.json` | Mọi câu nói của giám khảo, thông báo lỗi, điểm và thầy dạy |
| `tailieu/QCVN15-2026-BCA.pdf` | Quy chuẩn sân và xe sát hạch (mục 2.1.15 và 2.3.4) |
| `tailieu/TT108-2026-PhuLucIII-trong-hinh.pdf` | Trình tự thi trong hình, lỗi trừ điểm (bản quét) |
| `hinh/hinh07..17.png` | Sơ đồ từng bài sát hạch trích từ quy chuẩn |
| `tham-khao/MO_TA.md` | Mô tả từng ảnh tham khảo: ảnh nào học cái gì, không lấy cái gì. **Đọc trước khi xem ảnh.** Kho mã chỉ có file này, ảnh do tôi đính kèm riêng; thiếu ảnh thì dựa vào mô tả, không đoán thêm |
| `tham-khao/so-do-tren-cao/01..08` | Sơ đồ toàn sân và ảnh flycam sân thật: bố cục, mặt đường, vạch, công trình |
| `tham-khao/khung-hinh/A..D` | Khung hình từ video. **Nhóm A là chuẩn hình ảnh và góc máy**; B, C, D cho HUD và cách hướng dẫn |
| Video tham khảo (nếu tôi đính kèm) | Chuyển động xe, camera. Nếu có tiếng, nghe cách đọc thông báo và hiệu lệnh |

Âm thanh đã tạo sẵn ở `am-thanh/<nhom>/<id>.mp3` với `<nhom>` = `giam_khao`, `loi`, `thay_day`, `diem` và `<id>` trùng khóa trong `loi-thoai.json`.

## 2. DỰ ÁN HIỆN CÓ (không được làm hỏng)

- App ôn 600 câu lý thuyết: thư mục `cau-1-600-glass/`, JavaScript thuần + Three.js ^0.187 + esbuild. `node build.mjs` sinh `index.html` và `offline.html`. **Không sửa tay hai file sinh ra. Không chạy `gen50.py`.**
- `server.js` (Express) phục vụ `/`, `/img`, `/assets`, `/api/tts`; đường khác đi vào trang dự phòng.
- Hồ sơ người học trong `localStorage` khóa `gplx3d_v2`: hạng ở `set.cls` (A1, A, B1, B, C1, C, D1, D2, D, BE, C1E, CE, D1E, D2E, DE), bộ quy định ở `set.reg` (`now` = trước 01/03/2027, `y27` = từ 01/03/2027).
- `src/kit.js` đã có mô hình xe, đường, biển báo thủ tục; được tham khảo, không bắt buộc dùng.

### Phân hệ mới
- Mã nguồn: `sahinh-app/` (TypeScript, Three.js, esbuild; HUD bằng DOM + CSS, **không dùng React**).
- Bản build: `cau-1-600-glass/sahinh/` (trang riêng `index.html`, tải tài nguyên khi cần).
- Ghép vào app chỉ gồm: một nút "Sa hình 3D" ở trang chủ của app, và trong `server.js` thêm phục vụ tĩnh `/sahinh` đặt trước phần xử lý dự phòng.
- Trang sa hình đọc `gplx3d_v2` để chọn sẵn hạng; chỉ ghi dữ liệu riêng vào khóa `sahinh_v1`.
- Phạm vi hạng: **B (số tự động và số sàn), C1, C, D1, D2, D**. Hạng khác hiện thông báo "chưa hỗ trợ sa hình".

## 3. SẢN PHẨM MUỐN CÓ

Cảm giác như game lái xe nghiêm túc (kiểu Euro Truck Simulator thu nhỏ vào sân sát hạch): xe có khối lượng, vô lăng quay thật, gương soi được thật, sân giống sân Việt Nam, loa báo lỗi như đang thi. Người chưa từng lái xe vào là hiểu được cấu trúc từng bài.

Đặt chất lượng theo thứ tự: **(1) chấm điểm đúng, (2) xe chạy giống thật, (3) hướng dẫn dễ hiểu, (4) hình đẹp.** Không đánh đổi (1) và (2) lấy (4).

Mục tiêu hiệu năng: 60 khung/giây trên máy tính phổ thông, tối thiểu 30 khung/giây trên điện thoại Android tầm trung; dưới 300 lệnh vẽ; tải lần đầu dưới 15 MB; chạy được khi mất mạng sau lần tải đầu.

## 4. KIẾN TRÚC MÃ

```
sahinh-app/src/
  core/        vòng lặp bước cố định, sự kiện, lưu cài đặt, phát lại
  input/       bàn phím, cảm ứng, gamepad/vô lăng USB
  vehicle/     thông số theo hạng, vật lý, truyền động, mô hình 3D, buồng lái
  course/      sinh sân từ luat-sahinh.json + kích thước xe (dữ liệu hình học thuần)
  rules/       cảm biến, máy trạng thái từng bài, bảng điểm  (KHÔNG import three.js)
  instructor/  đường mẫu, tự lái, hướng dẫn từng bước
  audio/       hàng đợi giọng nói, tiếng máy, xi-nhan
  view/        cảnh, vật liệu, cây cối, nhà, ánh sáng, camera, gương
  ui/          menu, HUD, bảng kết quả, cài đặt
tests/         chạy bằng node: vật lý, hình học, chấm điểm, tự lái
```

Nguyên tắc quan trọng nhất: **một nguồn hình học duy nhất.** `course/` sinh ra các đường vạch, mép bó vỉa, vạch dừng, vùng bài dưới dạng số liệu; `view/` vẽ đúng theo số đó và `rules/` chấm đúng theo số đó. Không bao giờ vẽ một đằng chấm một nẻo.

Đơn vị: mét, giây, radian; mặt đất là mặt phẳng XZ, Y hướng lên; riêng dốc là độ cao theo vị trí.

## 5. SÂN SÁT HẠCH

### 5.1 Sinh sân theo hạng
Kích thước hình tính từ xe của hạng đang chọn theo công thức trong `hinh_hoc` (a, b, B1, Rqv). Đổi hạng là sân tự dựng lại. Mỗi bài là một khối có tư thế vào, tư thế ra, vạch vào bài, vạch kết thúc bài; nối với nhau bằng đường một chiều rộng tối thiểu 3,5 m; không chồng lấn, xe không phải chạy lại đoạn đã đi (trừ ngã tư). Thứ tự bài trên sân là cấu hình (`thu_tu_chay_tren_san`).

### 5.2 Chi tiết phải đúng
- Vạch giới hạn trắng rộng 0,1 m, cách bó vỉa ít nhất 0,1 m. Bó vỉa cao 0,15 m sơn đỏ trắng xen kẽ.
- Chữ sơn trên đường: XUẤT PHÁT, KẾT THÚC; mũi tên chỉ hướng; biển xanh ghi tên bài ở đầu mỗi bài ("Bài 3 · Dừng và khởi hành ngang dốc").
- Biển báo đúng hình dạng theo `hinh_hoc.*.bien`.
- Bài dốc: dốc lên 15 m độ dốc 10%, vạch dừng cách chân dốc ít nhất 6 m, đỉnh phẳng 10 m, dốc xuống theo `gia_dinh.doc_xuong`; có lan can.
- Bài vệt bánh xe: hai vạch song song bên phải, rộng B1 + 0,2 m, dài a; sau đó hai góc vuông ngược chiều.
- Bài quanh co: chữ S đúng hình 12.
- Ghép dọc, ghép ngang: đúng hình 13, 14, 15, có biển Nơi đỗ xe.
- Ngã tư: đèn 3 màu có đếm ngược, chu kỳ cấu hình được; vạch đi bộ; mỗi lượt đi qua ghi rõ hướng phải đi bằng bảng chỉ hướng.
- Đường sắt: hai ray và tà vẹt, vạch dừng cách ray ngoài cùng 5 m.
- Đổi số: đoạn thẳng tối thiểu 100 m với 3 biển cách nhau 25 m; mốc thứ 2 có thêm biển tốc độ tối thiểu, mốc thứ 3 có thêm biển tốc độ tối đa (`hinh_hoc.doi_so.bien_toc_do`, hình 17).
- Tình huống nguy hiểm: 3 đến 5 vị trí ngoài các bài; mỗi lần thi kích hoạt ngẫu nhiên (có hạt giống để phát lại được).

### 5.3 Chế độ xem sơ đồ
Có màn hình nhìn thẳng từ trên xuống toàn sân: tên bài, đường chạy mẫu, bật được kích thước (m). Bấm vào một bài để bay camera tới đó hoặc luyện riêng bài đó.

## 6. XE THEO HẠNG

Dùng `xe.<hạng>.de_xuat`. Mỗi hạng một mô hình khác nhau, đúng tỉ lệ:

| Hạng | Hình dáng | Hộp số |
|---|---|---|
| B | sedan trắng 5 chỗ | tự động P-R-N-D và số sàn 5 cấp |
| C1 | xe tải nhẹ có thùng, bánh sau đôi | số sàn |
| C | xe tải thùng lớn, cabin cao | số sàn |
| D1 | xe khách 16 chỗ | số sàn |
| D2 | xe khách 29 chỗ | số sàn |
| D | xe khách trên 40 chỗ | số sàn |

Chi tiết ngoại thất: sơn bóng phản chiếu môi trường, kính, đèn pha, đèn hậu, đèn phanh, đèn lùi, xi-nhan nhấp nháy, gương gập đúng vị trí, biển "XE SÁT HẠCH", cụm đèn trên nóc 3 màu (xanh, vàng, đỏ) đổi đúng theo `den_tren_noc`; trong cabin có thêm đèn 2 màu xanh, đỏ theo `den_trong_xe` (thấy được ở góc ghế lái và trên HUD). Bánh quay theo quãng đường, bánh trước lái theo góc thật. Không dùng logo, tên hãng hay mẫu xe đăng ký.

Mô hình dựng bằng mã hoặc GLB giấy phép CC0. Chừa sẵn khả năng thay bằng GLB đẹp hơn với tên nút: `body`, `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR`, `steering_wheel`, `mirror_L`, `mirror_R`, `mirror_C`, `lamp_roof_green`, `lamp_roof_yellow`, `lamp_roof_red`.

### Buồng lái
Vô lăng quay đúng góc (tối đa ±540°); đồng hồ tốc độ có kim; đồng hồ vòng tua có vùng đỏ từ 4000; tay số, đèn xi-nhan, đèn phanh tay, đèn dây an toàn; cần số và phanh tay chuyển động; màn hình giữa táp-lô hiện đúng các mục trong `man_hinh_tren_xe`; gương trái, phải, trong **soi hình thật** (render-to-texture, giảm độ phân giải và tần số trên máy yếu).

## 7. VẬT LÝ XE (tự viết, không dùng engine va chạm tổng quát)

Bước cố định **120 Hz**, tách khỏi tốc độ vẽ; cùng chuỗi phím thì ra cùng kết quả.

### 7.1 Lái
Mô hình hai bánh (kinematic bicycle) với điểm gốc ở giữa trục sau, cộng góc Ackermann cho từng bánh trước:
```
L = trục cơ sở, t = vết bánh trước
R_sau_min = sqrt(Rqv² − L²) − t/2
δ_max = atan(L / R_sau_min)
δ = (góc vô lăng / 540°) × δ_max      // vô lăng đổi tối đa 360°/giây bằng phím
ω = v / L × tan(δ)
```
Phải đạt: đánh hết lái chạy một vòng, bánh trước phía ngoài vẽ đường tròn bán kính Rqv (sai số ≤ 2%). Xe dài phải thể hiện đúng đuôi quét và bánh sau cắt góc trong. Tính vị trí 4 bánh mỗi bước (bánh đôi tính bề rộng cả cặp).

Ở tốc độ trong sân không cần mô phỏng trượt. Thân xe nghiêng và chúi nhẹ chỉ để nhìn, không ảnh hưởng chấm điểm.

### 7.2 Truyền động và dọc trục
`m·a = F_động_cơ − F_phanh − F_lăn − F_cản_gió − m·g·sinθ`

- Động cơ: vòng không tải 800 (xăng) hoặc 650 (diesel), đường cong mô men đơn giản, quán tính vòng tua.
- Số sàn: côn có hành trình, **điểm bám côn** (khoảng 35–60% hành trình nhả) truyền mô men tăng dần, thân xe rung nhẹ; vòng tua tụt dưới ngưỡng khi côn đang đóng thì **chết máy**; nhả côn đột ngột khi đứng yên cũng chết máy. Sang số phải đạp côn.
- Số tự động: P, R, N, D; đạp phanh mới vào được số từ P; nhả phanh ở D hoặc R thì xe bò khoảng 5–7 km/h; tự lên xuống số.
- Dốc 10%: nhả phanh mà chưa đủ lực kéo thì **tụt dốc thật** (số sàn), phanh tay giữ được xe.
- Phanh: đạp theo mức; phanh gấp có chúi đầu.
- Thông số khởi điểm (tinh chỉnh cho dễ lái, để trong một file): B 1100 kg, 140 Nm, tỉ số 3,55/1,9/1,31/0,97/0,8, lùi 3,25, cầu 4,1, bán kính bánh 0,30 m. C1 4000 kg, 300 Nm, 0,38 m. C 11000 kg (khối lượng toàn bộ, tối thiểu theo quy chuẩn), 1100 Nm, 0,50 m. D1 2500 kg, 330 Nm, 0,34 m. D2 4500 kg, 420 Nm, 0,39 m. D 11000 kg, 1100 Nm, 0,50 m. Tự chọn tỉ số cho xe tải, xe khách sao cho bài đổi số đạt được ở 1100–2000 vòng/phút.

## 8. CẢM BIẾN VÀ CHẤM ĐIỂM (phần quan trọng nhất)

### 8.1 Cảm biến
- **Đè vạch:** mỗi bánh có vệt tiếp xúc là hình chữ nhật (rộng = bề rộng lốp hoặc cặp lốp, dài 0,18 m). Vạch là đoạn hoặc cung rộng 0,1 m. Vệt tiếp xúc chồm vào dải sơn dù 1 mm là đè. Chỉ **bánh xe** tính; thân xe nhô qua vạch không tính.
- Một lần chạm liên tục tính một lần; phải rời vạch ít nhất 2 cm mới tính lần mới. Giữ trên vạch thì cứ quá 5 giây trừ tiếp.
- **Lên vỉa hè:** vệt bánh cắt mép bó vỉa thì đình chỉ, xe nảy lên.
- **Vạch dừng:** khoảng cách = từ điểm trước nhất của cản trước (chiếu xuống đất) đến mép gần của vạch, đo theo hướng đường. 0 đến 0,5 m là đạt; âm (chồm vạch) là quá; lớn hơn là chưa đến. "Dừng" theo `gia_dinh.coi_la_dung_khi`.
- **Vệt bánh xe:** kiểm bánh trước và bánh sau bên lái phụ đi trọn qua dải.
- **Ghép xe:** đúng khi hình chiếu cả thân xe nằm trong ô; đạt thì phát tiếng báo ghép đúng.
- **Tụt dốc:** quãng lùi lớn nhất kể từ lúc dừng, quá 0,5 m là đình chỉ.
- Ghi nhận thêm: dây an toàn, xi-nhan (bật lúc nào, tắt ở đâu), vòng tua, tốc độ, số đang gài, chết máy, đèn ngã tư, đèn báo nguy hiểm.

### 8.2 Máy chấm điểm
- Mỗi bài một máy trạng thái: `chua_vao → dang_thi → xong`, vào và ra bằng vạch của bài.
- Mỗi lỗi lấy `id`, điểm, cách lặp từ `luat-sahinh.json > loi`. Mỗi lỗi ghi vào nhật ký: thời điểm, bài, `id`, điểm trừ, vị trí và tư thế xe.
- Lỗi được báo trong tối đa 3 giây. Xong bài đọc: kết thúc bài, số điểm còn lại, tên bài tiếp theo. Đình chỉ báo ngay.
- Thang 100, đạt từ 80. Thời gian tối đa và tốc độ tối đa theo `hang`.
- Tình huống nguy hiểm: còi và đèn đỏ + vàng; chấm 3 mốc (phanh dừng trong 3 giây, bật đèn khẩn trong 5 giây, tắt trước khi đi tiếp).

### 8.3 Phải có kiểm thử tự động
Mỗi `id` lỗi có ít nhất một kịch bản làm phát sinh đúng lỗi đó và một kịch bản sát ngưỡng không phát sinh (ví dụ dừng cách vạch 0,49 m đạt, 0,51 m bị trừ; bánh cách vạch 1 mm không trừ, chồm 1 mm trừ).

## 9. BỐN CHẾ ĐỘ

### 9.1 Xem mẫu (người dùng không điều khiển)
Xe tự chạy đúng đường mẫu. Tạm dừng, tua theo bước, tốc độ 0,5× / 1× / 2×, đổi góc nhìn thoải mái. Góc dưới hiện vô lăng, ga, phanh, côn, tay số, xi-nhan **đúng như xe đang làm** để học theo. Giọng thầy giải thích từng bước. Trên mặt đường hiện vệt bánh dự kiến và điểm đánh lái.

### 9.2 Tập có thầy (từng bước, như có người ngồi bên)
- Mỗi bài chia thành các bước: `{ mục tiêu, điều kiện đạt (cổng tư thế + dung sai, hoặc thao tác), câu nói, gợi ý hiển thị }`.
- Thầy nói một bước, **chờ người học làm xong mới sang bước tiếp**; không giới hạn thời gian.
- Gợi ý: vùng xanh trên đường, mũi tên, **vô lăng mờ chỉ góc cần đánh**, nút cần bấm nhấp nháy.
- Sắp đè vạch (còn dưới 10 cm theo hướng đang đi) thì thầy nhắc, xe không tự phanh.
- Làm sai: nói ngắn lỗi gì, vì sao, cho "Làm lại bước" (quay về trạng thái đầu bước) hoặc "Thầy làm mẫu bước này".
- Có mức gợi ý: Đầy đủ / Vừa / Chỉ nhắc khi sai.

### 9.3 Luyện tự do
Chọn bất kỳ bài, đặt xe ngay đầu bài, làm lại một phím. Cảm biến chạy, hiện lỗi tức thì, có thể bật vệt dự đoán quỹ đạo bánh.

### 9.4 Thi thử
Đủ bài theo hạng, đúng thứ tự sân, hiệu lệnh và đèn trên nóc, đồng hồ tổng, tình huống nguy hiểm ngẫu nhiên, **không có gợi ý**. Kết thúc: đạt/không đạt, điểm, thời gian, danh sách lỗi (bấm vào xem lại đúng đoạn đó), đường đã chạy so với đường mẫu, nút "Làm lại" và "Luyện bài sai".

### 9.5 Đường mẫu và tự lái
Đường mẫu **tính từ hình học sân và kích thước xe** (đoạn thẳng, cung, lùi), không ghi cứng tọa độ, để đổi hạng vẫn đúng. Điều khiển bám đường bằng chính mô hình vật lý ở mục 7, không dịch chuyển xe giả. **Tiêu chí bắt buộc: mọi hạng, mọi bài, xe tự lái đạt 100 điểm** khi chạy qua máy chấm ở mục 8.

## 10. GÓC NHÌN

| Phím | Góc | Ghi chú |
|---|---|---|
| 1 | Ghế lái | quay đầu 360° bằng kéo chuột/vuốt; phím nhìn nhanh trái, phải, sau |
| 2 | Sau xe | mặc định; bám mềm, tự nhìn về hướng lùi khi vào số R |
| 3 | Từ trên xuống | xoay theo xe hoặc cố định hướng bắc, phóng to thu nhỏ |
| 4 | Chéo trên cao | như camera sân, thấy cả bài |
| 5 | Tự do | quay quanh xe |

Thêm ô phụ bật tắt được: gương trái, gương phải, gương chiếu hậu trong, camera bánh sau (khi lùi), bản đồ nhỏ.

### Camera kiểu Euro Truck (xem ảnh nhóm A)
- **Sau xe:** cao hơn nóc khoảng 0,8 m, lùi sau 6–7 m (xe tải, xe khách lùi theo chiều dài), góc nhìn dọc khoảng 50°. Xe nằm ở nửa dưới, chân trời khoảng 1/4 từ trên. Kéo chuột/vuốt để xoay quanh xe, lăn chuột/chụm tay để gần xa; buông ra thì từ từ về chỗ cũ khi xe chạy.
- **Bám mềm:** vị trí và hướng nhìn đuổi theo xe có độ trễ nhỏ, không giật, không rung; khi bẻ lái hơi lệch sang phía trong cua. Không cho camera xuyên đất, nhà, cây.
- **Ghế lái:** mắt đúng vị trí người ngồi lái bên trái; đầu quay mượt, nhìn được qua kính lái, hai cửa, kính sau; nhìn nhanh trái/phải bằng giữ phím, thả ra thì về thẳng. Thân xe chúi khi phanh, ngả nhẹ khi cua và nghiêng theo dốc.
- Chuyển góc máy trong khoảng 0,3 giây, không nhảy cắt.

## 11. HUD VÀ ĐIỀU KHIỂN

Giao diện theo tinh thần **Euro Truck Simulator 2**: cảnh 3D chiếm trọn màn hình, HUD ít, tối, trong mờ, gom vào góc; phải trông như game mô phỏng, không như trang web.

### Bảng dẫn đường (một khối duy nhất ở góc dưới phải trên máy tính)
Nền tối trong mờ, bo tròn, thu gọn/ẩn được bằng một phím:
1. Hàng trên: giờ làm bài / giờ tối đa, điểm.
2. Giữa: bản đồ nhỏ kiểu GPS, xoay theo hướng xe, tô đường phải đi, đánh dấu bài kế tiếp và khoảng cách còn lại (m).
3. Dưới: tốc độ chữ lớn, biển tốc độ tối đa, tay số, vòng tua dạng thanh.
4. Hàng đèn báo: xi-nhan, đèn khẩn, phanh tay, dây an toàn, nổ máy.
5. Chuyển trang trong bảng (Tab): bản đồ · nhiệm vụ của bài (các điều kiện, đạt cái nào đánh dấu) · lỗi đã mắc.

Phần còn lại:
- **Góc trên:** gương trái ở góc trái, gương phải ở góc phải, gương trong ở giữa trên (khi không ở ghế lái); mỗi ô bật tắt riêng.
- **Giữa trên:** thông báo giám khảo và lỗi, hiện 3 giây rồi mờ đi; đèn ngã tư đếm giây.
- **Góc trên trái, dưới gương:** tên bài `Bài 4 · Vệt bánh xe` và tạm dừng.
- Không che vùng giữa và mép đường sát xe.

### Menu và màn chờ
Menu chính đặt trên cảnh 3D sống (xe đỗ trên sân, camera quay chậm), các thẻ lớn: Xem mẫu, Tập có thầy, Luyện tự do, Thi thử, Chọn xe, Cài đặt. Màn chọn xe: xoay xem xe của từng hạng. Mỗi lượt thi mở đầu bằng cảnh bay ngắn qua sân (bỏ qua được).

### Điều khiển
Trên máy tính, các cụm dưới đây chỉ hiện khi dùng chuột; dùng bàn phím, gamepad hoặc vô lăng thì ẩn. Trên điện thoại, bảng dẫn đường thu lại còn bản đồ nhỏ và tốc độ ở phía trên bên phải, hai góc dưới dành cho điều khiển.
- **Dưới trái:** vô lăng ảo (hiện số vòng đã đánh), nút xi-nhan trái, đèn khẩn cấp, xi-nhan phải, dây an toàn.
- **Dưới phải:** côn (số sàn), phanh, ga dạng bàn đạp kéo theo mức; cần số; phanh tay; nút nổ máy.
- **Chế độ "Dễ" cho người mới:** chỉ 4 nút (trái, phải, đi, phanh/lùi), tự động số.
- Điện thoại ưu tiên màn ngang, cảm ứng đa điểm, vùng bấm tối thiểu 48 px, tôn trọng vùng an toàn; màn dọc thì nhắc xoay.
- Bàn phím: W/↑ ga, S/↓ phanh, A/D hoặc ←/→ lái, Shift côn, E/Q lên/xuống số, R lùi, Space phanh tay, Z/C xi-nhan, X đèn khẩn, B dây an toàn, F nổ máy, 1–5 góc máy, Esc tạm dừng. Đổi được trong cài đặt.
- Gamepad và vô lăng USB qua Gamepad API, có màn gán trục.

### Phong cách giao diện
Hiện đại, thoáng, bo tròn, chữ số rõ như đồng hồ xe; **không viền màu quanh thẻ** (nhấn bằng chấm màu hoặc biểu tượng nền nhạt); ít chữ giải thích; tương phản đủ đọc ngoài nắng; thông báo nổi ngắn, không che đường.

## 12. ÂM THANH
- Hàng đợi giọng nói có ưu tiên: đình chỉ > tình huống nguy hiểm > lỗi > hiệu lệnh bài > thầy dạy. Không chồng tiếng; thầy dạy bị ngắt khi giám khảo nói.
- Thiếu file mp3 thì dùng `speechSynthesis` tiếng Việt, vẫn hiện chữ.
- Tiếng máy tổng hợp bằng WebAudio theo vòng tua và tải, tiếng xi-nhan, phanh tay, còi báo, tiếng "tít" khi lỗi, tiếng báo ghép đúng.
- Chỉ phát sau thao tác đầu tiên của người dùng (quy định của trình duyệt).

## 13. CÀI ĐẶT
- **Không trừ điểm** (tập thoải mái: vẫn báo lỗi bằng chữ và tiếng nhẹ, điểm giữ 100).
- Không đình chỉ (lỗi đình chỉ chỉ cảnh báo, thi tiếp).
- Tắt tình huống nguy hiểm; tắt giới hạn thời gian.
- Bộ quy định: tự theo ngày / trước 01/03/2027 / từ 01/03/2027 (đọc `set.reg`).
- Hộp số (hạng B), mức gợi ý, góc máy mặc định, ô gương, vệt dự đoán, vị trí cụm điều khiển, độ nhạy lái, tự trả lái.
- Âm lượng riêng cho giọng, máy, hiệu ứng; tốc độ giọng.
- Đồ họa: Thấp / Vừa / Cao / Tự động theo khung hình; thời tiết: nắng, âm u, chiều tà, đêm.
- Các giả định ở `gia_dinh` (ví dụ khoảng dừng ngã tư 0,5 hay 1,0 m).

Khi đang bật "Không trừ điểm" hoặc "Không đình chỉ", bảng kết quả ghi rõ "Kết quả luyện tập".

## 14. HÌNH ẢNH VÀ BỐI CẢNH
- Vật liệu PBR: nhựa đường có hạt và vết lốp, vạch sơn hơi mòn, cỏ, bê tông bó vỉa.
- Bầu trời HDRI, một nguồn nắng đổ bóng mềm, sương xa nhẹ.
- Quanh sân: hàng rào, cột đèn, cây (dừa, bàng, bụi hoa) vẽ gộp (instancing), nhà điều hành, phòng chờ có bảng điểm, dãy nhà thấp tầng, biển lớn "Chúc các bạn lái xe an toàn", cọc chuẩn, người đi bộ ở bài 2.
- Không để cây hay vật cản trên dải phân cách che hình bài.
- Theo ảnh sân thật (`so-do-tren-cao/03..06`): bó vỉa đỏ trắng, vạch vàng phân hướng, mũi tên kèm chữ hạng sơn trên đường, biển xanh "P" ở ô ghép, nhà điều hành hai tầng giữa sân, xe sát hạch xếp hàng chờ, cột đèn, cọc dây, cây non trên đảo cỏ; xa là ruộng, hàng cây, cột điện.
- Mức hình ảnh hướng tới (ảnh nhóm A): tone mapping ACES, phản chiếu môi trường trên sơn và kính, bóng tiếp đất dưới xe, khử răng cưa; chất lượng Cao thêm mặt đường ướt khi trời âm u. Tự hạ dần trên máy yếu.
- Chỉ dùng tài nguyên **CC0** (Poly Haven, ambientCG, Kenney, Quaternius) tải về đóng gói cùng app; ghi `CREDITS.md`.
- **Không sao chép mã, mô hình, âm thanh, hình ảnh của LaixeHub, drive.namtran.io.vn, Lái Xe Dễ Hiểu, Euro Truck Simulator hay bất kỳ bản mod nào.** Các sản phẩm đó chỉ để tham khảo ý tưởng trải nghiệm.

## 15. LƯU TRỮ
`sahinh_v1`: cài đặt, lịch sử 30 lượt thi gần nhất (hạng, điểm, thời gian, lỗi), bài đã qua trong chế độ tập có thầy, thống kê lỗi hay mắc. Dữ liệu phát lại lưu dạng chuỗi điều khiển, không lưu từng khung hình.

## 16. BẢY GIAI ĐOẠN VÀ TIÊU CHÍ NGHIỆM THU

**GĐ1 – Khung và xe hạng B trên sân phẳng.** Cấu trúc thư mục, build, vòng lặp 120 Hz, vật lý lái và truyền động (AT, MT), bàn phím + cảm ứng, góc máy 2, 3, 4, HUD tối thiểu.
*Đạt khi:* kiểm thử bán kính quay vòng sai ≤ 2%; chết máy khi nhả côn nhanh; tụt dốc và phanh tay đúng; chạy được trên điện thoại.

**GĐ2 – Sân hạng B đủ 11 bài.** Sinh hình học từ JSON, đường nối, vạch, bó vỉa, dốc, biển, đèn, màn xem sơ đồ có kích thước.
*Đạt khi:* kiểm thử đo kích thước từng hình khớp công thức; không khối nào chồng nhau; lái tay đi hết vòng được.

**GĐ3 – Cảm biến, chấm điểm, thi thử.** Toàn bộ lỗi, giọng nói, đèn nóc, tình huống nguy hiểm, bảng kết quả.
*Đạt khi:* kiểm thử mục 8.3 đạt hết; liệt kê bảng `id lỗi → tên kiểm thử`.

**GĐ4 – Đường mẫu, Xem mẫu, Tập có thầy, Luyện tự do.**
*Đạt khi:* tự lái hạng B đạt 100/100 ở mọi bài trong kiểm thử tự động; người mới làm theo thầy qua được từng bài.

**GĐ5 – Độ chân thật.** Buồng lái, gương thật, bối cảnh, ánh sáng, âm thanh, chất lượng đồ họa.
*Đạt khi:* đạt mục tiêu hiệu năng mục 3; nêu số khung hình và số lệnh vẽ đo được.

**GĐ6 – Hạng C1, C, D1, D2, D.** Xe, thông số, sân tự dựng lại, đường mẫu.
*Đạt khi:* tự lái đạt 100/100 mọi bài của cả 5 hạng. Bài nào hình học không cho phép thì báo rõ, không nới vạch.

**GĐ7 – Ghép vào app và hoàn thiện.** Nút vào, đọc hạng, cài đặt, lịch sử, chạy offline, màn hình nhỏ, hướng dẫn sử dụng ngắn.
*Đạt khi:* app lý thuyết cũ chạy y nguyên; mở sa hình từ app trên máy tính và điện thoại.

## 17. ĐIỀU KHÔNG ĐƯỢC LÀM
- Không "chấm điểm" bằng hộp va chạm thô hay khoảng cách tâm xe.
- Không kéo xe chạy theo đường cong định sẵn trong chế độ tự lái.
- Không ghi cứng tọa độ riêng cho từng hạng.
- Không phụ thuộc máy chủ ngoài lúc chạy (trừ khi người dùng bấm tính năng cần mạng).
- Không thay đổi dữ liệu, tiến độ, giao diện phần lý thuyết ngoài nút vào.
- Không bỏ lỗi nào trong `luat-sahinh.json`.
