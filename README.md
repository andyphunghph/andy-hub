# Andy Hub (web)

Trang web cá nhân đọc và ghi thẳng vào vault Obsidian trong Dropbox (vault do Remotely Save đồng bộ).
Giao diện theo trang chủ Obsidian "Kế hoạch tập trung". Không có máy chủ: dữ liệu nằm trong Dropbox,
kết nối Dropbox chỉ lưu trong trình duyệt của từng máy.

- Trang chạy: thư mục `docs/` (GitHub Pages › Deploy from branch › `main` › `/docs`).
- Màn hình: Hôm nay · Ghi chú · Bài học · Thói quen · Thư viện · Tệp (mọi file .md) · Cài đặt.
- File trong vault: `10 Lưu trữ/Kế hoạch ngày/YYYY-MM-DD.md`, `10 Lưu trữ/Ghi chú.md`, `10 Lưu trữ/Bài học/`, `Habits/`, `Books/`.

## Sửa mã
```
npm ci
npm run dev            # chạy thử
npm test               # kiểm thử lớp dữ liệu
npm run build:single   # gói 1 file: dist-single/index.html → chép vào docs/index.html
```
