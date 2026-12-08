# web-v01-login — Đăng nhập

Phiên bản 1/13 của web quản trị FreshMeat (tách từ `web/`).

## Bản này thêm

Khung ứng dụng (layout back-office, layout shipper, design system, dữ liệu mẫu) + trang Đăng nhập, Quên mật khẩu, nút Đăng nhập nhanh theo vai trò.

## Đã có trong bản

1. `web-v01-login` — Đăng nhập

## Chạy thử

```bash
npm install
npm run dev      # http://localhost:5173
```

Đăng nhập ở `/login` bằng nút **Đăng nhập nhanh** (Quản trị hệ thống / Chủ tiệm / Staff / Shipper).

Link tới trang của bản sau (ví dụ nút "Xem tất cả", thông báo trên topbar, link trong bảng) sẽ ra trang
"Không tìm thấy trang" cho tới khi chép đè bản có trang đó.

## Nâng cấp

Giải nén `web-v02-dashboard.zip`, chép đè toàn bộ nội dung thư mục `web-v02-dashboard` vào thư mục này (giữ `node_modules`),
rồi tắt `npm run dev` (Ctrl+C), chạy lại và tải lại trình duyệt.
