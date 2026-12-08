# Học lý thuyết lái xe hạng B – 600 câu, mô hình 3D (giao diện glass)

Ứng dụng web chạy trên PC, iOS, Android: mở `index.html` (bản web) hoặc `offline.html` (một file, ~14 MB, dùng không cần mạng).

## Xây dựng lại
Yêu cầu: Node.js 18+ (Python 3 chỉ cần khi chạy kiểm thử).
1. Giải nén `assets/img.zip` và `assets/signs.zip` vào thư mục này (tạo ra `img/`, `signs/`, `signs2/`, `signs3/`, `signs4/`).
2. `npm install`   (cài esbuild + three)
3. `npm run build`   (tạo `index.html` và `offline.html`)

- `index.html`: bản web, tải ảnh khi cần; phải đi kèm `img/` và `assets/`. Đây là bản GitHub Pages dùng.
- `offline.html`: bản một file ~14 MB, chép sang máy khác dùng được ngay không cần mạng.

> Không chạy `gen50.py`: bảng chia chương trong file này đã cũ, sẽ ghi đè sai `src/data50.js` và làm lệch cơ cấu đề thi.

## Cấu trúc
- `template.html` – CSS glass + khung giao diện (rail PC, tab bar mobile, ngăn kéo danh sách câu).
- `assets/bg/` – ảnh nền; `src/fx.js` – hiệu ứng hover, chạm, cuộn và vuốt.
- `src/main.js` – giao diện, bộ đề thi thử, sổ tay, thống kê, engine 3D dùng chung.
- `src/sc_*.js`, `kit.js`, `env_*.js` – cảnh 3D theo từng câu (`SCENES[n]`); `sc_p.js` là cảnh 501–600 (+ khung "xe của bạn").
- `data/questions*.json` – ngân hàng câu hỏi; `x2…x12.py` – lời giải/mẹo/điểm quan sát từng đợt 50 câu.
- `fulltest.py` (kiểm tra toàn bộ 600 câu bằng Playwright), `shots2.py`/`shots3.py` (chụp giao diện).

## Quy ước
- Tiến độ lưu ở `localStorage` khóa `gplx3d_v2`.
- Đề thi thử: 30 câu / 20 phút / đạt ≥ 27, sai câu điểm liệt = trượt (hãy đối chiếu quy định mới nhất).
- Đáp án, mẹo, giải thích và nhãn trong cảnh 3D chỉ hiện sau khi chọn đáp án (ở chế độ thi thì chỉ hiện sau khi nộp bài).

## Lưu ý
- Kiểm thử (cần Chrome và `pip install playwright pillow`): `python uitest.py` (giao diện), `python loadtest.py` (mạng chậm), `python fulltest.py` (600 câu), `python shots4.py ui --gpu` (chụp màn hình), `python lbl.py` (in nhãn). Các script cũ `shot.py`, `shots2.py`, `shots3.py`, `allshots.py` vẫn dùng đường dẫn Linux. Không cần chúng để build.
- `signs*.zip` chỉ là ảnh nguồn để cắt biển báo (`cropsigns*.py`, `gen_sign*.py`); biển đã được sinh sẵn trong `src/signdata.js`.
