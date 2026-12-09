# Quy ước code — storefront

Storefront nhỏ hơn back-office nên **không chia module**: mỗi trang một file trong `src/pages/`.

```
src/
  main.jsx            BrowserRouter > ToastProvider > App
  App.jsx             khai báo route (đường dẫn tiếng Việt không dấu)
  index.css           theme Tailwind v4 (cùng màu với web/)
  layouts/ShopLayout.jsx   header (tìm kiếm, tài khoản, giỏ), thanh danh mục, footer
  components/
    ui.jsx            UI cơ bản: Button, Badge, Card, Field, Input, Select, ChoiceCard, QtyStepper,
                      Price, ProductImage, EmptyState, Notice, Modal, SectionTitle, Toast
    shop.jsx          khối bán hàng dùng nhiều trang: ProductCard, DealCard, StorageTag, StatusBadge, PaymentBadge
    Logo.jsx
  lib/
    store.js          createStore (+ persist localStorage) / useStore
    clock.js          đồng hồ demo (now = 03/12/2026 09:30, chạy theo thời gian thật)
    format.js         money, weight, date…, expiryLabel, stockText, normalizePhone/isPhone
    cart.js           giỏ hàng, mã giảm giá, cartTotals
    orders.js         đơn của khách: placeOrder, findOrder, cancelOrder, markPaid, orderTotal
    availability.js   useAvailability(): tồn giá thường, suất giá tốt, số set combo, maxQty, shortages
    session.js        đăng nhập OTP mock, hồ sơ, sổ địa chỉ
  mocks/
    catalog.js        cửa hàng, danh mục, kiểu bảo quản, sản phẩm + hàm tính giá (unitPrice, lineAmount, stockUsage…)
    stock.js          ảnh chụp tồn giá thường + suất giá tốt
    shop.js           khu vực giao, khung giờ, thanh toán, mã giảm giá, chính sách
    customers.js      khách mẫu, đơn mẫu, nhãn trạng thái đơn / thanh toán
  pages/              Home, Products, ProductDetail, Deals, Cart, Checkout, OrderSuccess,
                      TrackOrder, OrderDetail, Login, Account, Policy, NotFound
```

## Quy tắc
- Import bằng alias `@/…`. Trang chỉ import từ `components/`, `lib/`, `mocks/` — không import trang khác.
- Thêm trang: tạo `src/pages/<Ten>.jsx`, khai báo route trong `App.jsx`; thêm link ở `ShopLayout` nếu cần.
- UI: dùng thành phần trong `components/ui.jsx` + màu theme (`primary`, `fresh`, `warning`, `danger`, `info`, `cold`, `ink*`, `line`, `canvas`, `cream`). Không tự tạo nút / ô nhập riêng trong trang.
- Khối dùng ở từ 2 trang trở lên → đưa vào `components/shop.jsx`; chỉ dùng một trang → để trong file trang.
- Dữ liệu và trạng thái: chỉ đọc / ghi qua `lib/` (cart, orders, session, availability). Không đọc `localStorage` trực tiếp trong trang.
- Dòng giỏ / dòng đơn cùng dạng với back-office: `{ productId, qty, optionId?, prep?, deal?: { pct, expiry } }`. Tính tiền bằng `unitPrice` / `lineAmount`; tính tồn bằng `stockUsage` / `useAvailability`.
- Hiển thị: tiền `money()`, trọng lượng `weight()`, ngày `date()` / `dateTime()`; chữ tiếng Việt có dấu.
- Khi nối backend: thay phần thân các hàm trong `lib/` (giữ nguyên chữ ký), trang không phải sửa.
