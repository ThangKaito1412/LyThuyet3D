# Cách dùng bộ này trên Google AI Studio

## Dán và đính kèm
1. Tạo cuộc trò chuyện mới, chọn mô hình bạn muốn dùng.
2. Đính kèm: `du-lieu/luat-sahinh.json`, `du-lieu/loi-thoai.json`, 2 file trong `tailieu/`, các ảnh `hinh/hinh07` đến `hinh17`, `tham-khao/MO_TA.md`, 8 ảnh `tham-khao/so-do-tren-cao/`, các ảnh `tham-khao/khung-hinh/`, và 4 video của bạn (để mô hình xem và nghe). Nếu bị giới hạn số tệp: giữ `MO_TA.md`, sơ đồ 01, ảnh 03–05, cả nhóm A, rồi B01, B02, B08, D01, D05; giữ nguyên tên tệp.
3. Mở `PROMPT_SaHinh.md`, chép **toàn bộ** và dán vào, gửi.
4. Xong mỗi giai đoạn: chạy thử, ổn rồi mới gõ `làm giai đoạn 2` (rồi 3, 4…). Chưa ổn thì mô tả lỗi kèm ảnh chụp màn hình.

Nếu mô hình bắt đầu quên yêu cầu, mở cuộc trò chuyện mới, đính kèm lại và thêm dòng: `Đã xong đến giai đoạn N, làm tiếp giai đoạn N+1`, kèm mã hiện có.

## Ba hướng xây dựng
| Hướng | Ưu | Nhược |
|---|---|---|
| **1. Web Three.js (đang dùng trong prompt)** | Ghép thẳng vào app, chạy trên điện thoại, không phải cài | Hình không đạt mức Euro Truck |
| 2. Babylon.js hoặc PlayCanvas | Có sẵn nhiều công cụ game | Phải học thư viện khác, không dùng lại mã 3D hiện có |
| 3. Unity hoặc Godot | Đẹp nhất | Bản web nặng, điện thoại yếu khó chạy, tách rời app, cần người biết engine |

**Nên chọn hướng 1.** Xe chạy theo mô hình động học tự viết (không dùng engine vật lý tổng quát): ở tốc độ dưới 24 km/h cách này sát thật, ổn định và chấm vạch chính xác.

## Cần biết trước
- **Mức hình ảnh:** web trên điện thoại không đạt được độ như bản mod Euro Truck trong video. Muốn xe đẹp hơn thì mua hoặc tải mô hình GLB có giấy phép rồi thay vào (prompt đã chừa chỗ).
- **Ảnh trong `tham-khao/`** lấy từ video và trang web của người khác, chỉ để làm mẫu cho AI. Không đưa vào app. Ảnh đã được đưa lên GitHub theo yêu cầu; nên để kho ở chế độ Private.
- **Quy định:** nội dung thi trong hình theo Thông tư 108/2026 áp dụng từ **01/03/2027**; trước đó theo Thông tư 12/2025. Bản Thông tư 12 mình chỉ đối chiếu qua trang luatvietnam, không có PDF gốc.
- **Chỗ văn bản chưa rõ** (nhờ thầy xác nhận): khoảng dừng ở ngã tư 0,5 hay 1,0 m; xe số tự động chấm bài đổi số ra sao; sân thi thật đi qua ngã tư mấy lượt và theo hướng nào.
- **Kích thước xe** trong file luật là đề xuất đạt mức tối thiểu của quy chuẩn, không phải xe của trung tâm nào.
- **Giọng nói:** không tìm được bản ghi chính thức của sân thi. Thư mục `am-thanh/` là giọng máy (nữ đọc giám khảo, nam làm thầy), tạo bằng dịch vụ không chính thức nên quyền dùng thương mại không được bảo đảm. Mình chưa nghe thử. Sửa câu trong `du-lieu/loi-thoai.json` rồi chạy `tao-giong.py --lai` để tạo lại.
- **Kỹ thuật lái** trong lời thầy dạy là gợi ý chung, nhờ thầy duyệt trước khi cho học viên dùng.

## Nguồn
- [Thông tư 108/2026/TT-BCA](https://vanban.chinhphu.vn/?pageid=27160&docid=218725&classid=1&orggroupid=4)
- [QCVN 15:2026/BCA](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/7/1.-qcvn-15-2026.pdf)
- [Thông tư 12/2025/TT-BCA (luatvietnam)](https://luatvietnam.vn/giao-thong/thong-tu-12-2025-tt-bca-quy-dinh-sat-hach-cap-giay-phep-lai-xe-cap-su-dung-giay-phep-lai-xe-quoc-te-392101-d1.html)
- Tham khảo trải nghiệm: [LaixeHub](https://laixehub.com/mo-phong-sa-hinh), [Sa hình ô tô – drive.namtran](https://drive.namtran.io.vn/)
