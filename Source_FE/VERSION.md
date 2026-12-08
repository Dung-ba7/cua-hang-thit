# web-v02-dashboard — Dashboard

Phiên bản 2/13 của web quản trị FreshMeat (tách từ `web/`).

## Bản này thêm

Trang tổng quan /app của Chủ tiệm và Staff: KPI hôm nay, biểu đồ doanh thu theo giờ, cảnh báo tồn kho / cận hạn, đơn gần đây.

## Đã có trong bản

1. `web-v01-login` — Đăng nhập
2. `web-v02-dashboard` — Dashboard

## Chạy thử

```bash
npm install
npm run dev      # http://localhost:5173
```

Đăng nhập ở `/login` bằng nút **Đăng nhập nhanh** (Quản trị hệ thống / Chủ tiệm / Staff / Shipper).

Link tới trang của bản sau (ví dụ nút "Xem tất cả", thông báo trên topbar, link trong bảng) sẽ ra trang
"Không tìm thấy trang" cho tới khi chép đè bản có trang đó.

## Nâng cấp

Giải nén `web-v03-store-config.zip`, chép đè toàn bộ nội dung thư mục `web-v03-store-config` vào thư mục này (giữ `node_modules`),
rồi tắt `npm run dev` (Ctrl+C), chạy lại và tải lại trình duyệt.
