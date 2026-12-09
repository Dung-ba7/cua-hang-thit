# FreshMeat — Storefront (khách hàng)

Website bán hàng cho khách của FreshMeat Hòa Lạc: xem sản phẩm, mua hàng "giá tốt" (cận hạn), giỏ hàng, đặt hàng, thanh toán, theo dõi đơn. Dữ liệu mẫu, chưa nối backend — giỏ hàng, đơn và tài khoản lưu trong `localStorage` của trình duyệt.

Back-office (quản trị, nhân viên, shipper) là project riêng ở `../web`. Hai project dùng chung bộ màu và cùng dữ liệu mẫu (sản phẩm, kiểu bảo quản, đơn của khách mẫu), "bây giờ" của demo đều là 09:30 ngày 03/12/2026.

```bash
npm install
npm run dev      # http://localhost:5174
npm run build
npm run lint
```

## Trang
| Route | Trang |
|---|---|
| `/` | Trang chủ: danh mục, giá tốt hôm nay, bán chạy, set lẩu, khu vực giao |
| `/san-pham` | Danh sách sản phẩm — lọc `?dm=` (danh mục), `?loai=` (cut/pack/combo), `?q=` (tìm), `?sap=` (sắp xếp), `?con-hang=1` |
| `/san-pham/:id` | Chi tiết: chọn giá thường / giá tốt (`?gia-tot=25`), quy cách, cách sơ chế, số lượng |
| `/gia-tot` | Hàng cận hạn đang giảm giá |
| `/gio-hang` | Giỏ hàng |
| `/thanh-toan` | Đặt hàng: người nhận, giao tận nơi / nhận tại tiệm, khung giờ, thanh toán, mã giảm giá |
| `/dat-hang-thanh-cong/:id` | Đặt thành công, mã VietQR mô phỏng |
| `/tra-cuu-don` | Tra cứu đơn bằng mã đơn + SĐT (không cần đăng nhập) |
| `/don-hang/:id` | Chi tiết & tiến trình đơn (cần `?sdt=` khớp hoặc đã đăng nhập đúng SĐT); hủy khi đơn chưa xác nhận |
| `/dang-nhap` | Đăng nhập bằng SĐT + OTP (tùy chọn) |
| `/tai-khoan` | Đơn của tôi, sổ địa chỉ, thông tin cá nhân |
| `/chinh-sach` | Giao hàng, đổi trả, hủy đơn, hàng giá tốt |

## Demo
- **Đăng nhập không bắt buộc.** Khách vãng lai đặt hàng bằng tên + SĐT và tra cứu lại bằng mã đơn + SĐT.
- OTP mock: `123456` cho mọi số. Số mới sẽ được tạo tài khoản.
- Khách mẫu: `0912 345 678` (Nguyễn Hoàng Minh — 2 địa chỉ, 3 đơn trong đó `DH-24120315` đang chuẩn bị), `0987 654 321` (Trần Thị Mai).
- Mã giảm giá: `FRESH10`, `FREESHIP`, `LAU50` (không áp cho hàng giá tốt).
- Đặt lại dữ liệu demo: xóa các khóa `fm.shop.*` trong localStorage.

## Quy tắc bán hàng (giống back-office)
- 3 loại sản phẩm: **cắt theo đơn** (chọn quy cách 300g/500g/1kg… + cách sơ chế, giá cố định theo quy cách), **đóng sẵn** (khay/gói/phần), **set / combo** (tồn tính từ thành phần).
- **Giá tốt** = hàng cận hạn được giảm theo quy tắc của cửa hàng; khách chọn riêng như một biến thể, có ghi HSD. Dòng giá thường và combo chỉ lấy hàng giá thường; dòng giá tốt chỉ lấy suất giá tốt cùng mức giảm; hàng đã hết hạn không bán.
- Lượng còn bán = ảnh chụp tồn (`src/mocks/stock.js`) trừ các đơn đặt trong trình duyệt này (chưa hủy).
- Khung giờ: hôm nay chỉ chọn khung bắt đầu sau 90 phút kể từ bây giờ; khung kín bị khóa. Miễn phí giao từ 500.000 ₫.

## Cấu trúc
Xem [CONVENTIONS.md](CONVENTIONS.md).
