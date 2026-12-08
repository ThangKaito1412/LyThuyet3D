# CLAUDE.md — Ôn thi lý thuyết GPLX 600 câu (3D, giao diện glass)

Tài liệu bàn giao cho phiên Claude Code tiếp theo. Toàn bộ ngữ cảnh của cuộc trò chuyện trên claude.ai (26–30/11/2026) nằm ở đây. Người dùng nói tiếng Việt: trả lời bằng tiếng Việt, ngắn gọn, nêu rõ phần chưa chắc chắn, đề xuất bước tiếp theo.

## 1. Dự án là gì
Web app một trang (single HTML ~14 MB, chạy offline) để ôn 600 câu lý thuyết thi bằng lái xe Việt Nam. Mỗi câu có mô hình 3D dựng bằng Three.js (thủ tục, không dùng file model) mô phỏng tình huống của câu hỏi. Giao diện kính (glassmorphism) cho PC, iOS, Android. Đã làm xong cả 600 câu.
Bản đang chạy (artifact claude.ai): https://claude.ai/artifact/N6VN2UTjc1Mwaf6AQAuNgf (slug `aad41c16-fc64-4ace-adeb-a98789cf38c0`).

## 2. Build & test
- `npm install`, rồi `npm run build` (= `node build.mjs`) tạo hai bản: **`index.html`** là bản web cho GitHub Pages (~390 KB nén; ảnh đề `img/<n>.jpg`, ảnh biển báo `assets/signs.js`, ảnh nền `assets/bg/` nằm ngoài và chỉ tải khi cần, nên phải đi kèm các thư mục này); **`offline.html`** là bản một file ~14 MB chứa đủ mọi thứ (app trước, ảnh sau). Cả hai dùng chung mã: có `window.__WEB` là bản web. `fetchData()` tải dữ liệu, `setStage()` gắn lớp `wait`/`fail`; vào thi thì tải trước ảnh của cả đề. Mảng `IM` của `signdata.js` được tách lúc build thành `window.__SIGN`. `assets/signs.js`, `index.html` và `offline.html` là file sinh ra, không sửa tay.
- **CẢNH BÁO: không chạy `gen50.py`** khi chưa sửa. Bảng chia chương (`cat`) trong file đó đã cũ, chạy lại sẽ ghi đè `src/data50.js`, làm 59 câu sai chương và đổi cơ cấu đề thi. `src/data50.js` trong git mới là bản đúng (khớp các khoảng bên dưới). Chạy trên Windows cần thêm `PYTHONUTF8=1`.
- `python3 gen50.py` sinh `src/data50.js` (mảng `QS`, cả 600 câu) và `imgs.js` từ `data/questions*.json` + thư mục `img/`. Phân chương (`cat`) theo số câu chính thức: 1–180, 181–205, 206–263, 264–300, 301–485, 486–600.
- Kiểm thử bằng Playwright + Chrome đã cài sẵn (`pip install playwright pillow`, không cần tải trình duyệt), cấu hình chung ở `pwenv.py`, ảnh lưu vào `shots/` (không đưa lên git): `loadtest.py [KB/s]` (mở app trên mạng chậm), `uitest.py` (ảnh nền, hover, vuốt, tắt chuyển động, tràn ngang, tương phản chữ ≥ 4.5), `shots4.py <thư_mục> --gpu` (chụp các màn chính, sáng/tối, PC/điện thoại), `lbl.py` (in nhãn), `fulltest.py [từ] [đến] [số tiến trình]` (duyệt 600 câu song song qua `#c<n>`; chỉ bắt lỗi JS, sai số câu, thiếu đáp án, KHÔNG so hình ảnh). Các script cũ `shot.py`, `shots2.py`, `shots3.py`, `allshots.py`, `cropsigns*.py`, `gen_sign.py` còn đường dẫn Linux. `rev.py`, `ord.py` không có trong bản bàn giao.
- Mở thử một câu: `index.html#c123`.

## 3. Kiến trúc `src/main.js`
- Router nhỏ `R={v,p}`: home, learn, cat, exams, notebook, me, result, cls (chọn hạng), q (màn câu hỏi). Phiên làm bài `S` (mode `study|exam|review`, list, pos, idx, picks, exam, result, stm).
- Một phần tử `stage` dùng chung (canvas Three.js + ảnh đề `#qimg`), gắn vào `#stageHost` ở màn câu hỏi. Vòng lặp vẽ chỉ chạy khi `stageOn`. `setStage()` quyết định chế độ `3d | img | off`.
- Nền là ảnh tĩnh `assets/bg/` (ngang/dọc × sáng/tối). Người dùng yêu cầu (30/11/2026) KHÔNG dùng nền động và KHÔNG có gợn nước khi chạm; vẫn giữ hover, vuốt. Mã nền WebGL cũ còn trong commit `466bdba` (`src/bg.js`).
- `src/fx.js`: hover (vệt sáng `--mx/--my`, nghiêng `--rx/--ry`, class `hv`), chạm (class `tap`), thẻ hiện dần khi cuộn, vuốt ngang để đổi tab/câu hỏi. Cài đặt `set.fx` = `auto|on|off` (Cá nhân → Chuyển động).
- Lưu ý kính: KHÔNG đặt `opacity`/`filter`/`mask` hay `backdrop-filter` lên phần tử cha của `.g`, vì kính con sẽ không nhìn xuyên được nền. KHÔNG đặt `transform` lên `#screen` ở màn câu hỏi (làm lệch `.qbar` cố định); khi vuốt chỉ di chuyển `#qcol`.
- `window.__REV` điều khiển chống lộ đáp án: trước khi trả lời, nhãn sprite trong cảnh bị ẩn (`spoil`, hàm `frame`).
- Lưu trữ localStorage `gplx3d_v2`: `{ans, wrong, saved, hist, exams, days, set:{theme,hq,show3d,fs,cls,reg}, last}`.
- Cảnh 3D: `src/sc_*.js`, `kit.js`, `env_*.js`, `kd_p.js`, `all.js` (đăng ký) (mỗi câu `SCENES[n](group)` trả `{cam, dur, update, ...}`), dữ liệu biển ở `src/signdata.js` (ảnh biển gốc trong `signs*/`).
- `src/subsets.js`: danh sách số câu của bộ 250 (hạng A1/A) và 300 (B1), tập điểm liệt `CRIT_A` (20), `CRIT_B1` (30).

## 4. Quy chế đề thi (nguồn: Công văn 2262/CSGT-P5, TT 12/2025/TT-BCA, TT 108/2026/TT-BCA)
- Bộ câu hỏi: A1/A = 250, B1 = 300, các hạng còn lại = 600. Điểm liệt: A1/A 20, B1 30, còn lại 60. Mỗi đề đúng 1 câu điểm liệt; sai là trượt.
- Trước 01/03/2027 (`CLS[...].now` = [số câu, phút, điểm đạt, nhóm cơ cấu]): A1 25/19/21, A 25/19/23, B1 25/19/23, B 30/20/27, C1 35/22/32, C 40/24/36, D1/D2/D và các hạng rơ moóc 45/26/41.
- Từ 01/03/2027 (`y27`): A1/A 40/27/36, B1/B 50/33/45, C1 60/40/54, C 70/47/63, D1/D2/D 80/53/72, BE/C1E/CE/D1E/D2E/DE 90/60/81.
- Cơ cấu theo nhóm (bảng `COMP`): ví dụ hạng B = 1 điểm liệt + 8 quy tắc + 1 văn hóa + 1 kỹ thuật + 1 cấu tạo + 9 biển báo + 9 sa hình.
- **Chưa chắc chắn, cần đối chiếu**: (a) số câu/phút/điểm đạt trước 2027 của B, C1, C, D lấy từ trang thứ cấp; (b) phân bổ theo nhóm nội dung từ 2027 chỉ là ước tính tỉ lệ (`compFor`), chưa có số chính thức; (c) việc đặt câu điểm liệt lên đầu đề là theo cách các trang thi thử làm.
- **Thứ tự đề (người dùng yêu cầu, đã làm)**: câu điểm liệt đầu tiên → chương 1–4 (lý thuyết, tăng dần theo số câu) → biển báo (tăng dần) → sa hình (tăng dần). Không xáo trộn. Hàm `buildExam`/`buildCustom`.

## 5. Tính năng theo yêu cầu người dùng (đã hoàn thành)
- Chọn hạng ban đầu (A1…DE) và chế độ trước/sau 01/03/2027; đổi lại ở Trang chủ/Ôn tập/Cá nhân. Đề thi, số câu, ngân hàng câu (250/300/600) đổi theo hạng.
- Đề ngẫu nhiên: xong có nút "Tạo bộ đề mới" bám cơ cấu thật.
- Ôn tập: nhóm "Ôn nhanh" ghim trước, sau đó "Theo nhóm nội dung" (ẩn nhóm rỗng của hạng đó).
- Nút bật/tắt 3D ngay khi học (`data-act="t3d"`).
- Thi thử KHÔNG có 3D, không hiện đáp án; chỉ khi "Xem lại câu sai" mới có 3D + giải thích.
- Gợi ý/mẹo/giải thích chỉ hiện sau khi chọn đáp án.
- Giao diện kính (05/12/2026, người dùng đổi ý so với 30/11): **kính mờ** – nền phía sau phải bị làm mờ, không nhìn xuyên thấy chi tiết (`--bl` 24px, `--blr` 28px, nền khung vẫn trong vừa phải, không đục hẳn). Điện thoại: làm mờ sẵn ảnh nền `#bg::before` (filter) thay vì backdrop-filter từng khung để cuộn mượt. Viền ánh cầu vồng, hover, vuốt, sáng/tối giữ nguyên.
- Hộp thoại/ngăn kéo (`#mbx`, `#dpn`) trên điện thoại vẫn dùng blur THẬT + nền đục .86 (nếu không sẽ nhìn xuyên thấy chữ phía sau).
- Nút Back (05/12/2026): mỗi lớp phủ (hộp thoại, ngăn kéo, phóng to sân khấu `#fs`, xem ảnh phóng to) đẩy một mục lịch sử qua `ovOpen(close)`; Back đóng lớp trên cùng thay vì rời trang; tự đóng thì gọi `ovDone(close)` (chỉ `history.back()` khi URL và `state.ov` chưa đổi). Vào thẳng bằng `#c123`/đường dẫn sâu: `replaceState` trang chủ rồi `pushState` trang đích nên Back về trang chủ của app.
- Trang Cá nhân: hồ sơ đăng nhập (`sync.js` thẻ `.g.hoso`), đổi mật khẩu dạng `.pwf`, danh sách `mlist` (Cài app, Đổi mật khẩu, Đăng xuất…). PWA: `assets/app/` (manifest + icon; `tools\CapNhatLyThuyet.ps1` bên ThayChauDayLai chép cả thư mục này).
- Gộp từ `D:\600LT` (06/12/2026, người dùng tự làm trên AI Studio từ gốc commit `66e3d6e`): tab **Lý thuyết** (`src/theory3d.js` 11 chuyên đề 3D + câu ôn nhanh, màn `theory`/`theory1`, tiến độ ở `DB.theory`), biển báo thật `src/realsign.js`, sửa nhiều cảnh (`sc_*`, `env_o`, `kit`, `themes`), nhóm **"Câu hay sai"** (`FREQ_WRONG` trong `subsets.js`, 174 câu) thay ô "Câu chưa học". Ảnh `assets/cam-nho-lon-v2.png` được tải ngoài nên phải đi kèm bản web (script chép đã thêm ảnh trong `assets/`). Kho 600LT lưu LF, kho này CRLF.
- Gộp đợt 2 từ `D:\600LT` (07/12/2026): giao diện mới (viên sáng trượt, ô tìm nhanh ở Trang chủ/Lý thuyết), mô hình 3D mới (`src/pbr.js` bầu trời, ánh sáng, xe), nút **nghe câu hỏi** + tự đọc + chọn giọng. Nút nghe gọi `POST /api/tts` nên CHỈ chạy khi có máy chủ: trên Thầy Châu là dịch vụ `D:\ThayChauDayLai\deploy\vps\giong-doc` (3 giọng: Nam Minh mặc định, Thảo Vy, Hoài My – không ép giọng, lưu đệm; `server.js` ở thư mục gốc là bản AI Studio, chưa chắc còn chạy). Sửa riêng ở kho này, `D:\600LT` chưa có: một trình phát dùng chung được mở khóa ở cú chạm đầu (`unlockPlayer`) để iPhone phát được. Giọng đọc "Câu N. …" phải giữ đúng dạng `ttsTextForQ` vì máy chủ cắt đoạn và tạo sẵn theo dạng đó (câu "Nghe thử" trong Cài đặt cũng vậy).

## 6. Quy tắc/phản hồi của người dùng cần giữ
- Cảnh 3D phải bám sát ảnh câu hỏi (góc nhìn, số làn, số xe, vị trí). Góc nhìn thứ nhất phải thấy xe của mình. Mũi tên chỉ hướng đỏ không đè nhau.
- Biển báo đúng như biển thật theo luật hiện hành, cắm trên cột dưới đất (không treo giàn), không bị che, không treo lệch. Mỗi câu biển báo có cảnh riêng đúng tình huống + xe chạy tương ứng.
- Chỉ dùng ổ D khi người dùng yêu cầu: bản đầy đủ nằm ở `D:\LyThuyet600_3D\cau-1-600-glass`. Các thư mục cũ cau-1-50/100/150/200 đã lỗi thời (chỉ xóa khi người dùng đồng ý); `on-131-cau` là dự án khác, không đụng.

## 7. Việc tồn đọng / gợi ý
- Đối chiếu số liệu đề trước 2027 (B/C1/C/D) và phân bổ nhóm sau 2027 với nguồn chính thức.
- Sửa bảng chia chương trong `gen50.py` cho khớp `src/data50.js` (hỏi người dùng trước).
- Bản web tải ảnh khi cần (30/11/2026) đã làm nhưng CHƯA chạy kiểm tra, theo yêu cầu commit nhanh của người dùng. `loadtest.py` hiện chỉ đo `offline.html`.
- Hỏi người dùng trước khi xóa thư mục cũ trên ổ D.
