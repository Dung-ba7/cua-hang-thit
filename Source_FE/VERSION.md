# web-v11-promotions — Khuyến mãi

Phiên bản 11/13 của web quản trị FreshMeat (tách từ `web/`).

## Bản này thêm

Danh sách khuyến mãi và trình tạo khuyến mãi (/app/promotions, /app/promotions/new).

## Đã có trong bản

1. `web-v01-login` — Đăng nhập
2. `web-v02-dashboard` — Dashboard
3. `web-v03-store-config` — Thông tin & cấu hình cửa hàng
4. `web-v04-staff` — Nhân viên
5. `web-v05-inventory` — Tồn kho & kiểu bảo quản
6. `web-v06-catalog` — Sản phẩm, danh mục, bảng giá
7. `web-v07-orders` — Đơn hàng
8. `web-v08-delivery` — Giao hàng & app shipper
9. `web-v09-payments` — Thanh toán & hoàn tiền
10. `web-v10-customers` — Khách hàng & phản ánh
11. `web-v11-promotions` — Khuyến mãi

## Chạy thử

```bash
npm install
npm run dev      # http://localhost:5173
```

Đăng nhập ở `/login` bằng nút **Đăng nhập nhanh** (Quản trị hệ thống / Chủ tiệm / Staff / Shipper).

Link tới trang của bản sau (ví dụ nút "Xem tất cả", thông báo trên topbar, link trong bảng) sẽ ra trang
"Không tìm thấy trang" cho tới khi chép đè bản có trang đó.

## Nâng cấp

Giải nén `web-v12-reports.zip`, chép đè toàn bộ nội dung thư mục `web-v12-reports` vào thư mục này (giữ `node_modules`),
rồi tắt `npm run dev` (Ctrl+C), chạy lại và tải lại trình duyệt.
