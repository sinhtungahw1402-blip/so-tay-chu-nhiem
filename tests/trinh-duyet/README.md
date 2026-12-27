Bài thử trên trình duyệt (Playwright, dữ liệu giả). Đường dẫn trong file trỏ tới máy đã viết, sửa lại trước khi chạy.

- `rl.cjs`: nâng cấp từ bản cũ, điểm, xếp loại, Excel, bảng xếp hạng.
- `sync.cjs`: hai máy đồng bộ qua giả lập Firestore (`cloud-firestore-emulator`, cổng 8811). Cần bản dựng với `VITE_SYNC_HOST=http://127.0.0.1:8811 VITE_SYNC_PROJECT=demo-scn`.
- `real.cjs`: bản rút gọn chạy với Firebase thật. Mỗi lần chạy để lại một ô dữ liệu giả không tự xóa được.
- `z3.cjs`, `z3.entry.ts`: kịch bản gửi Zalo trên trang Zalo giả.
