# storefront-v01-home — Trang chủ & chính sách

Phiên bản 1/7 của website khách hàng FreshMeat (tách từ `storefront/`).

## Bản này thêm

Khung website (header có tìm kiếm, thanh danh mục, footer, nút Zalo), bộ component UI, dữ liệu mẫu; trang chủ (/) và trang chính sách (/chinh-sach).

## Đã có trong bản

1. `storefront-v01-home` — Trang chủ & chính sách

## Chạy thử

```bash
npm install
npm run dev      # http://localhost:5174
```

Link tới trang của bản sau (ví dụ "Tra cứu đơn", "Đăng nhập", "Giỏ hàng" trên header) sẽ ra trang
"Không tìm thấy trang" cho tới khi chép đè bản có trang đó.

## Nâng cấp

Giải nén `storefront-v02-products.zip`, chép đè toàn bộ nội dung thư mục `storefront-v02-products` vào thư mục này (giữ `node_modules`),
rồi tắt `npm run dev` (Ctrl+C), chạy lại và tải lại trình duyệt.
