# Học lý thuyết 600 câu lái xe B – mô hình 3D

Gồm 2 dự án (cùng dùng Three.js + esbuild, build ra 1 file index.html):

- `cau-1-50/`  – web học câu 1–50 (mô hình 3D mới, đẹp hơn). **Dự án chính để phát triển tiếp.**
- `on-131-cau/` – bản ôn 131 câu đã làm trước đó (mã nguồn tham khảo; ảnh câu hỏi/`imgs.js` không kèm theo vì nặng, có thể sinh lại bằng `gen/gen.py` từ bộ dữ liệu rinaheart/tdytools-gplx).

## Build cau-1-50
```
cd cau-1-50
npm install
python gen50.py     # (tuỳ chọn) sinh lại src/data50.js + imgs.js từ data/questions50.json
npm run build       # -> index.html
```
Mở `index.html` bằng trình duyệt (Chrome/Edge).

## Cấu trúc cau-1-50
- `src/kit.js`   thư viện mô hình: xe, người, CSGT, đường, biển báo, nhãn chú thích…
- `src/sc_a.js … sc_e.js`  các cảnh: a = câu 1–10, b = 11–20, c = 21–30, d = 31–40, e = 41–50
- `src/all.js`   gom cảnh; `src/main.js` giao diện + bộ máy 3D; `src/data50.js` câu hỏi/lời giải (sinh bởi gen50.py, nội dung viết trong gen50.py)
- `template.html` giao diện; `img/` ảnh câu 36, 37.

## Thêm câu mới (51–100…)
1. Thêm lời giải/mẹo vào dict `X` trong `gen50.py` (đổi dataset sang 100 câu).
2. Viết cảnh mới `S[n] = g => ({ cam:[...], dur, update(t){} })` trong file `sc_f.js`, import vào `all.js`.
