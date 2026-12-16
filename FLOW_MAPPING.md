# Bản đồ Luồng Xử Lý & Mapping Database — FreshMeat

> **Cập nhật schema 2026-12-16:** `Feedbacks` và `Refunds.FeedbackId` đã bị loại bỏ. Các đoạn mapping phản ánh bên dưới là ghi chép lịch sử của giao diện mock, không còn mô tả database hiện tại. `OtpCodes` và `Notifications` vẫn được giữ.

> **Tài liệu sống (Living Document):** File này ghi nhận toàn bộ mapping **Màn hình → Button/Hành động → Frontend → Backend (`Source_BE`) → Database (`FreshMeat_full.sql`)** và luồng **PayOS / VietQR**. Mỗi khi tạo hoặc sửa module Backend mới trong `Source_BE/src/modules/`, tài liệu này cần được cập nhật đồng bộ ngay.

- **Cập nhật lần cuối:** 2026-12-10 (Đã nối hoàn chỉnh `FE → BE → SQL Server` cho `Checkout.jsx` & `OrderSuccess.jsx` + luồng PayOS / giả lập ghi DB)
- **Phạm vi kiểm tra thực tế trong code:**
  - `Source_BE/`: Hiện có **12 endpoint** (`GET /api/health`, 4 endpoint trong `auth`, 6 endpoint trong `storefront` cho Checkout & OrderSuccess, và 1 endpoint Webhook PayOS trong `payments`). Đã bổ sung tích hợp PayOS REST API v2 tại `Source_BE/src/utils/payos.js` kèm chế độ `PAYOS_SIMULATE=true` ghi giao dịch giả lập vào SQL Server khi chưa cấu hình khóa PayOS thật.
  - `Source_BE/database/FreshMeat_full.sql`: Schema cơ sở hiện có **24 bảng** sau khi bỏ `Feedbacks`.
  - `Source_FE/`: Đã nối API Backend cho module `auth` (`Login`, `ForgotPassword`, `ChangePassword`, `SessionProvider`). Các module khác đang chạy state/store cục bộ (mock).
  - `Source_Storefront/`: **Đã nối API Backend xuống SQL Server cho `Checkout.jsx` và `OrderSuccess.jsx`** (qua `Source_Storefront/src/lib/api.js` + proxy `/api` trong `Source_Storefront/vite.config.js`, đồng thời đồng bộ sang `ordersStore` qua `upsertServerOrder` để `TrackOrder`/`OrderDetail`/`Account` vẫn xem được đơn mới đặt). Các màn còn lại đang dùng `localStorage`.

---

## Quy ước trạng thái trong tài liệu

| Ký hiệu | Ý nghĩa | Mô tả |
|---|---|---|
| `✅ FULL` | Đã nối `FE → BE → DB` | Button gọi API thật, đi qua Express route/middleware/service và đọc/ghi SQL Server. |
| `🔵 BE READY` | Đã có `BE → DB/PayOS`, chờ nối FE | Endpoint Backend + Stored Procedure/DB + PayOS đã code và test E2E xong; giao diện FE đang chờ thay lời gọi mock sang `api()`. |
| `🟡 MOCK + CÓ DB` | Chưa có BE API, đã có DB/SP | Button hiện chỉ chạy `useState` / mock store / `localStorage`, **chưa có API trong `Source_BE`**, nhưng **đã có sẵn bảng và/hoặc Stored Procedure trong `FreshMeat_full.sql`**. |
| `⚪ FE ONLY` | Thuần giao diện / điều hướng | Chuyển trang (`navigate`/`Link`), lọc client, bật/tắt modal, hoặc mock toast chưa có nghiệp vụ DB riêng. |

---

## Mục lục nhanh theo tiến độ Backend

| Hạng mục | Trạng thái hiện tại | Bảng DB chính |
|---|---|---|
| 1. `auth` (Back-office login, me, change-password, support) | ✅ **Đã có BE & nối FE** (`5` endpoints) | `StaffAccounts`, `Stores`, `Roles` |
| 2. Luồng **PayOS / VietQR** (tạo link, đối soát, webhook) | ✅ **Đã nối `Storefront ↔ BE ↔ DB`** (`payos.js`, `/api/payments/payos-webhook`, `/payos-link`, `/payos-sync` + `PAYOS_SIMULATE`) | `Orders`, `Payments`, `Refunds`, `Stores` |
| 3. `stores` (Cấu hình cửa hàng, vùng giao, khung giờ) | 🟡 Chưa có BE | `Stores`, `DeliveryZones` |
| 4. `accounts` (Quản lý nhân viên) | 🟡 Chưa có BE | `StaffAccounts`, `Roles`, `DeliveryAttempts` |
| 5. `inventory` (Tồn kho FEFO, lô hàng, yêu cầu kho Maker–Checker, kiểu bảo quản) | ✅ **Đã có BE & nối FE** (`10` endpoints `/api/inventory/*` + `/api/storage-types`) | `StockBatches`, `StockMovements`, `StockRequests`, `StockRequestItems`, `StorageTypes`, `Products`, `Notifications` |
| 6. `catalog` (Sản phẩm, danh mục, bảng giá) | 🟡 Chưa có BE | `Categories`, `Products`, `ProductOptions`, `ComboComponents`, `PriceLists`, `PriceListItems` |
| 7. `orders` (Đơn hàng, soạn hàng) | 🟡 Chưa có BE | `Orders`, `OrderItems`, `StockBatches`, `StockMovements`, `Promotions`, `Notifications`, `Payments`, `Refunds` |
| 8. `delivery` (Điều phối, COD, App Shipper) | ✅ **Đã nối `FE ↔ BE ↔ DB`** (`/api/delivery/*` + `/api/notifications/*`) | `Orders`, `OrderItems`, `DeliveryAttempts`, `CodHandovers`, `StaffAccounts`, `Stores`, `DeliveryZones`, `Payments`, `Notifications`, `Refunds` |
| 9. `payments` (Giao dịch & hoàn tiền) | 🟡 Chưa có BE | `Payments`, `Refunds`, `Orders`, `Feedbacks` |
| 10. `customers` (Khách hàng & phản ánh) | 🟡 Chưa có BE | `Customers`, `CustomerAddresses`, `Orders`, `Feedbacks`, `Refunds` |
| 11. `promotions` (Khuyến mãi & mã giảm giá) | 🟡 Chưa có BE | `Promotions`, `Categories` |
| 12. `reports` (Dashboard gộp doanh thu Website theo ngày, giao hàng) | ✅ `GET /api/reports/dashboard` cho KPI/vận hành; phần gộp `Doanh thu theo ngày`, `Phân tích doanh thu`, `Sản phẩm bán chạy` & `DeliveryReport` đang dùng mock | `Orders`, `OrderItems`, `DeliveryAttempts`, `StaffAccounts`, `Products`, `Feedbacks`, `vw_DailySales`, `vw_ProductAvailability`, `vw_BatchStatus` |
| 13. `system` (Trung tâm thông báo) | 🟡 Chưa có BE | `Notifications`, `Stores` (`NotificationConfig`) |
| 14. `Source_Storefront` (Website khách hàng) | ✅ **Đã nối `FE → BE → DB` cho `Checkout` & `OrderSuccess`** (`6` endpoints `/api/storefront/*`); các màn khác đang dùng `localStorage` | `Products`, `ProductOptions`, `ComboComponents`, `PriceLists`, `PriceListItems`, `StorageTypes`, `Customers`, `CustomerAddresses`, `OtpCodes`, `Promotions`, `Orders`, `OrderItems`, `Payments`, `DeliveryZones`, `Stores`, `vw_ProductAvailability`, `vw_DealOffers`, `vw_SlotLoad` |

---

## 1. Kiến trúc tổng thể Backend & Database hiện có

### 1.1. Backend (`Source_BE/`)
- **Entry & Wiring:** `Source_BE/src/server.js` → `Source_BE/src/app.js` (CORS `config.corsOrigins`, `express.json({ limit: '1mb' })`, mount `/api` qua `Source_BE/src/modules/index.js`, `notFound` & `errorHandler`).
- **Kết nối DB:**
  - `Source_BE/src/db/knex.js`: Knex (`mssql`) cho truy vấn SQL/Knex trực tiếp.
  - `Source_BE/src/db/sp.js`: `callSp(name, { input, output })` gọi `dbo.<name>` qua `mssql` `request.execute()`.
- **Middlewares:** `requireAuth`, `requireRole` (nội bộ `StaffAccounts`, chặn chéo token `customer`), `optionalCustomerAuth` & `requireCustomerAuth` (khách hàng `Customers`) trong `Source_BE/src/middlewares/auth.js`; `validate` (`Source_BE/src/middlewares/validate.js`); `errorHandler` (`Source_BE/src/middlewares/error.js`).
- **Tích hợp cổng thanh toán:** `Source_BE/src/utils/payos.js` (`createPayosPaymentLink`, `getPayosPaymentLinkInfo`, `verifyPayosWebhookSignature`, `orderCodeToPayosNumber`, chế độ fallback thông tin ngân hàng `Stores` khi chưa điền khóa PayOS trong `.env`).
- **Endpoints đang tồn tại (12):**
  1. `GET /api/health` (`app.js` L16–19) → `SELECT DB_NAME() AS db, SYSDATETIME() AS now`
  2. `POST /api/auth/login` (`auth.routes.js` → `auth.service.js` `login`) → `StaffAccounts` + `dbo.sp_Staff_Login` + `getProfile` (`StaffAccounts` JOIN `Stores`)
  3. `GET /api/auth/me` (`auth.routes.js` → `requireAuth` + `getProfile`)
  4. `POST /api/auth/change-password` (`auth.routes.js` → `requireAuth` + `changePassword`) → `UPDATE dbo.StaffAccounts`
  5. `GET /api/auth/support` (`auth.routes.js` → `getSupportContact`) → `Stores` (`StoreName`, `Phone`, `Address`)
  6. `GET /api/storefront/checkout-meta` (`storefront.routes.js` → `optionalCustomerAuth` + `getCheckoutMeta`) → `Stores`, `DeliveryZones`, `vw_SlotLoad`, `Promotions`, `CustomerAddresses`
  7. `POST /api/storefront/promos/check` (`storefront.routes.js` → `optionalCustomerAuth` + `validate(checkPromoSchema)` + `checkPromo`) → `Products`, `Categories`, `ProductOptions`, `fn_ListPrice`, `Promotions`, `Orders`
  8. `POST /api/storefront/orders` (`storefront.routes.js` → `optionalCustomerAuth` + `validate(placeOrderSchema)` + `placeStorefrontOrder`) → TVP `dbo.OrderItemInput` → `dbo.sp_Order_Place` (+ `dbo.sp_Address_Save` nếu lưu địa chỉ + `createPayosPaymentLink` nếu `vietqr`)
  9. `GET /api/storefront/orders/:orderCode` (`storefront.routes.js` → `getOrderByCode`) → `Orders` JOIN `Stores`/`DeliveryZones`/`Promotions`, `OrderItems` JOIN `Products`/`ProductOptions`, `Payments`
  10. `POST /api/storefront/orders/:orderCode/payos-link` (`storefront.routes.js` → `createOrRefreshPayosLink`) → lấy/tạo lại QR & link thanh toán PayOS
  11. `POST /api/storefront/orders/:orderCode/payos-sync` (`storefront.routes.js` → `syncPayosOrderPayment`) → gọi `GET /v2/payment-requests/:id` từ PayOS & ghi nhận qua `dbo.sp_Payment_GatewayCallback`
  12. `POST /api/payments/payos-webhook` (`payments.routes.js` → `validate(payosWebhookSchema)` + `handlePayosWebhook`) → xác thực chữ ký HMAC-SHA256 + xử lý ping test Dashboard + gọi `dbo.sp_Payment_GatewayCallback`

### 1.2. Database (`Source_BE/database/FreshMeat_full.sql`)
- **24 Bảng trong schema cơ sở:** `Roles`, `Stores`, `DeliveryZones`, `StaffAccounts`, `OtpCodes`, `Notifications`, `Categories`, `StorageTypes`, `Products`, `ProductOptions`, `ComboComponents`, `PriceLists`, `PriceListItems`, `StockBatches`, `Customers`, `CustomerAddresses`, `Promotions`, `Orders`, `OrderItems`, `StockMovements`, `CodHandovers`, `DeliveryAttempts`, `Payments`, `Refunds`.
- **6 Views:** `vw_BatchStatus`, `vw_ProductAvailability`, `vw_DealOffers`, `vw_SlotLoad`, `vw_DailySales`, `vw_ShipperCodPending`.
- **4 Triggers:** `trg_Categories_TwoLevels`, `trg_Staff_KeepAdmin`, `trg_Batches_NoCombo`, `trg_Refunds_Limit`.
- **30 Stored Procedures:** `sp_Staff_Login`, `sp_Staff_Create`, `sp_Staff_Deactivate`, `sp_Shipper_SetDuty`, `sp_Customer_RequestOtp`, `sp_Customer_VerifyOtp`, `sp_Address_Save`, `sp_Order_Place`, `sp__AutoRefund`, `sp__CheckOrderStep`, `sp_Order_Confirm`, `sp_Order_StartPicking`, `sp_Order_MarkItemPicked`, `sp_Order_MarkReady`, `sp_Order_CompletePickup`, `sp_Order_Cancel`, `sp_Delivery_Assign`, `sp_Delivery_Pickup`, `sp_Delivery_Start`, `sp_Delivery_Complete`, `sp_Delivery_Fail`, `sp_Cod_Submit`, `sp_Cod_Confirm`, `sp_Payment_GatewayCallback`, `sp_Refund_Create`, `sp_Refund_Decide`, `sp_Stock_Receive`, `sp_Stock_Adjust`, `sp_Stock_DiscardExpired`, `sp_Job_Daily`.

---

## 2. Luồng PayOS / VietQR (Toàn trình Thanh toán & Hoàn tiền)

### 2.1. Trạng thái hiện tại trong code
- **Trong `Source_Storefront`:** **ĐÃ NỐI `Source_BE`!**
  - Ở `Checkout.jsx`: tải khu vực, khung giờ còn chỗ & mã giảm giá thật từ `GET /api/storefront/checkout-meta`; nút **"Áp dụng"** gọi `POST /api/storefront/promos/check`; nút **"Đặt hàng"** gọi `POST /api/storefront/orders` lưu đơn thật vào SQL Server (`dbo.sp_Order_Place`).
  - Ở `OrderSuccess.jsx`: tải đơn thật từ `GET /api/storefront/orders/:id`, tự polling mỗi 4 giây nếu bật PayOS thật, hiển thị mã VietQR PayOS (`payment.qrCode`) hoặc QR dự phòng khi chưa điền key PayOS; nút **"Tôi đã chuyển khoản"** gọi `POST /api/storefront/orders/:id/payos-sync` (nếu chưa điền key PayOS và `PAYOS_SIMULATE=true`, BE sinh `SIM-FT...` chạy thẳng `dbo.sp_Payment_GatewayCallback` ghi vào `dbo.Payments` & đổi `dbo.Orders.PaymentStatus = 'paid'` trong SQL Server!).
- **Trong `Source_FE`:** Không gọi PayOS SDK/API.
  - `PaymentsPage.jsx` (L228) nút **"Kiểm tra lại với cổng"** chỉ chạy `recheck(open)` cập nhật `txnStore` in-memory; nút **"Gửi lại link thanh toán"** (L233) chỉ hiện `toast`.
  - `RefundsPage.jsx` chỉ cập nhật `refundStore` in-memory.
- **Trong `Source_BE`:** **ĐÃ TRIỂN KHAI & TEST E2E THÀNH CÔNG!**
  - `Source_BE/src/utils/payos.js`: ký HMAC-SHA256 tạo link `POST /v2/payment-requests`, tra cứu `GET /v2/payment-requests/:id`, xác thực webhook HMAC-SHA256 (`timingSafeEqual`), tách 9 số cuối của `OrderCode`, và fallback về thông tin ngân hàng trong `dbo.Stores` khi chưa cấu hình `PAYOS_*` trong `.env`.
  - `Source_BE/src/modules/storefront/storefront.service.js`: `placeStorefrontOrder`, `createOrRefreshPayosLink`, `syncPayosOrderPayment`.
  - `Source_BE/src/modules/payments/payments.service.js`: `handlePayosWebhook` & `recordGatewayCallback` nối thẳng vào `dbo.sp_Payment_GatewayCallback`.
- **Trong `FreshMeat_full.sql`:** **Đã thiết kế sẵn toàn bộ logic DB cho PayOS!**

### 2.2. Luồng chuẩn khi nối PayOS (Frontend ↔ Backend ↔ PayOS ↔ Database)
1. **Tạo đơn & tạo link/QR PayOS (`POST /api/orders` hoặc `POST /api/payments/payos-link`):**
   - FE (`Checkout.jsx` nút **"Đặt hàng"** hoặc `CreateOrderModal.jsx` nút **"Tạo đơn"**) gửi thông tin đơn với `@PaymentMethod = 'vietqr'`.
   - BE gọi `dbo.sp_Order_Place` → sinh `@OrderId` và `@OrderCode` dạng `DH` + 9 chữ số (VD: `DH261206011`). Bảng chịu tác động: `Orders` (`PaymentStatus = 'unpaid'`), `OrderItems`, `StockBatches` (trừ FEFO), `StockMovements` (`'order'`), `Promotions`, `Notifications`.
   - Vì PayOS yêu cầu `orderCode` dạng **số nguyên**, BE tách 9 chữ số cuối của `OrderCode` (VD: `261206011`) gửi sang PayOS API (`createPaymentLink`) để nhận `qrCode` / `checkoutUrl`.
2. **Nhận Webhook từ PayOS (`POST /api/payments/payos-webhook`):**
   - Khi khách quét VietQR chuyển tiền xong, PayOS gọi webhook về BE kèm `data.reference`, `data.orderCode` (9 số), `data.amount`, `code = '00'`, và `signature`.
   - BE **bắt buộc xác thực chữ ký HMAC-SHA256 (`checksumKey` PayOS)** trước, sau đó gọi `dbo.sp_Payment_GatewayCallback` (`FreshMeat_full.sql` L1720–1780):
     - Tự nối `'DH'` nếu `@OrderCode` là 9 chữ số (`[0-9]{9}`).
     - Chống ghi trùng idempotent qua `UX_Payments_GatewayRef`: nếu `@GatewayRef` đã tồn tại → tăng `Payments.DuplicateCount`, trả `'duplicate'`.
     - Ghi dòng mới vào `dbo.Payments` (`Kind='charge'`, `Method='vietqr'`, `Status='success'|'failed'`, `GatewayRef`, `ErrorMessage`).
     - Nếu thành công: cộng `Orders.PaidAmount`; nếu đủ `Total` → đổi `Orders.PaymentStatus = 'paid'`.
     - **Xử lý ngoại lệ tự động:** nếu đơn đã `Status = 'cancelled'` trước khi tiền về (`'Thanh toán sau khi hủy'`) hoặc khách chuyển dư (`'Chuyển thừa'`), SP tự gọi `dbo.sp__AutoRefund` chèn bản ghi vào `dbo.Refunds` (`Status = 'pending'`) chờ Chủ tiệm duyệt.
3. **Ràng buộc lúc soạn hàng (`OrdersPage` / `FulfillPage` → `dbo.sp_Order_MarkReady` L1377–1394):**
   - Với đơn `PaymentMethod IN ('vietqr', 'bank')`, SP chặn không cho đánh dấu `'ready'` nếu `PaidAmount < Total` (`THROW 51306`).
4. **Hủy đơn / Giao bị từ chối / Hoàn tiền (`dbo.sp_Order_Cancel`, `dbo.sp_Delivery_Fail`, `dbo.sp_Refund_Create`, `dbo.sp_Refund_Decide`):**
   - Hủy đơn hoặc khách từ chối nhận khi đã thu VietQR: `sp_Order_Cancel` / `sp_Delivery_Fail` tự gọi `sp__AutoRefund` tạo yêu cầu hoàn tiền trong `dbo.Refunds`.
   - Chủ tiệm duyệt/từ chối trên `RefundsPage.jsx`: BE gọi `dbo.sp_Refund_Decide` cập nhật `dbo.Refunds` (`Status='done'|'rejected'`, `GatewayRef` mã chuyển khoản hoàn) và `dbo.Orders` (`RefundedAmount`, `PaymentStatus = 'refunded'|'partial_refund'`). Trigger `dbo.trg_Refunds_Limit` chặn hoàn vượt quá `Payments.Amount`.

---

## 3. Chi tiết từng Màn hình & Button — Back-office & Shipper (`Source_FE/`)

### 3.0. Khung chung (`AppLayout.jsx` & `session.jsx`)
- **File:** `Source_FE/src/layouts/AppLayout.jsx`, `Source_FE/src/lib/session.jsx`, `Source_FE/src/lib/api.js`
- **Bảng DB liên quan:** `StaffAccounts`, `Stores`, `Notifications` (chuông thông báo dự kiến), `Orders`/`Customers` (tìm kiếm nhanh).

| Thành phần / Button | Trạng thái | Luồng Frontend (File · Dòng · Handler) | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| Tìm kiếm nhanh topbar (`Enter`) | ⚪ FE ONLY | `AppLayout.jsx` L84–90, L131 `submitSearch` | — | — | Nếu bắt đầu bằng `DH-` → `navigate('/app/orders/' + v)`, ngược lại → `/app/customers?q=...` |
| Chuông thông báo | 🟡 MOCK + CÓ DB | `AppLayout.jsx` L137 `setNotifOpen` | Chưa có (`GET /api/notifications`) | `Notifications` | Đọc mảng tĩnh `BUSINESS_NOTIFS` (`AppLayout.jsx` L11–18), link `Xem tất cả` → `/app/notifications` |
| Menu user → `Đổi mật khẩu` | ⚪ FE ONLY | `AppLayout.jsx` L181 `<Link>` | — | — | Điều hướng `/change-password` |
| Menu user → `Đăng xuất` | 🟡 MOCK + CÓ DB | `AppLayout.jsx` L182 → `session.jsx` L42–46 `logout()` | Không gọi BE | — | Xóa `fm.token` (`localStorage`/`sessionStorage`) & `fm.profile`, về `/login` (JWT stateless tự hết hạn) |
| Khởi tạo phiên (F5 trang) | ✅ FULL | `session.jsx` L49–61 `useEffect` | `GET /api/auth/me` (`auth.routes.js` L18) | `StaffAccounts` JOIN `Stores` | Đọc `fm.token`, gọi BE xác thực JWT & lấy profile + thông tin cửa hàng |

---

### 3.1. Module `auth`

#### Màn hình 1: Đăng nhập (`/login`)
- **File:** `Source_FE/src/modules/auth/pages/Login.jsx`
- **Bảng / SP DB liên quan:** `StaffAccounts`, `Stores`, `dbo.sp_Staff_Login`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Đăng nhập** (submit form) | ✅ FULL | `Login.jsx` L27 `submit()` → L35 `signIn()` → `session.jsx` L89 `login()` → `api.post('/auth/login')` | `POST /api/auth/login` (`auth.routes.js` L14 → `validate(loginSchema)` → `auth.service.js` `login` L44–60) | `StaffAccounts` (tra `Phone` nếu nhập `Email`), `dbo.sp_Staff_Login` (kiểm tra `SHA2_256` + đếm sai 5 lần khóa 15 phút), `StaffAccounts` JOIN `Stores` (`getProfile`) | **Chạy thông suốt FE → BE → SQL Server**, lưu JWT vào `fm.token` và điều hướng về `ROLES[role].home` |
| **Đăng nhập nhanh** (các nút tài khoản demo) | ✅ FULL | `Login.jsx` L58 `quickLogin(acc)` → `signIn(acc.phone, DEMO_PASSWORD)` | `POST /api/auth/login` | `dbo.sp_Staff_Login`, `StaffAccounts`, `Stores` | Gọi API đăng nhập thật bằng SĐT mẫu + mật khẩu `FreshMeat@123` |
| **Quên mật khẩu?** | ⚪ FE ONLY | `Login.jsx` L100 `<Link>` | — | — | Chuyển sang `/forgot-password` |
| **Hiện / Ẩn mật khẩu**, **Ghi nhớ đăng nhập** | ⚪ FE ONLY | `Login.jsx` L104, L110 | — | — | Cập nhật `useState` cục bộ (`remember` gửi kèm vào body `POST /api/auth/login`) |

#### Màn hình 2: Quên mật khẩu (`/forgot-password`)
- **File:** `Source_FE/src/modules/auth/pages/ForgotPassword.jsx`
- **Bảng DB liên quan:** `Stores`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| Tự tải khi mở trang | ✅ FULL | `ForgotPassword.jsx` L13–15 `useEffect` → `api.get('/auth/support')` | `GET /api/auth/support` (`auth.routes.js` L26 → `auth.service.js` `getSupportContact` L84–87) | `Stores` (`StoreName`, `Phone`, `Address`) | Lấy SĐT hỗ trợ cửa hàng thật từ SQL Server (`02439301122`) |
| **Về đăng nhập** | ⚪ FE ONLY | `ForgotPassword.jsx` L20, L32 | — | — | Điều hướng `/login` |

#### Màn hình 3: Đổi mật khẩu (`/change-password`)
- **File:** `Source_FE/src/modules/auth/pages/ChangePassword.jsx`
- **Bảng DB liên quan:** `StaffAccounts`, `Stores`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Lưu mật khẩu mới** (submit) | ✅ FULL | `ChangePassword.jsx` L28 `submit()` → `session.jsx` L99 `changePassword()` → `api.post('/auth/change-password')` | `POST /api/auth/change-password` (`auth.routes.js` L22 → `requireAuth` → `validate(changePasswordSchema)` → `auth.service.js` `changePassword` L66–81) | `StaffAccounts` (tạo salt `CRYPT_GEN_RANDOM(16)`, cập nhật `PasswordHash`, `MustChangePassword = 0`), `getProfile` | **Chạy thông suốt FE → BE → SQL Server** |
| **Đăng xuất** / **Quay lại** | ⚪ FE ONLY | `ChangePassword.jsx` L75, L77 | — | — | `session.logout()` (xóa local) hoặc `navigate(-1)` |

---

### 3.2. Module `stores`

#### Màn hình 4: Thông tin & cấu hình cửa hàng (`/app/store`)
- **File:** `Source_FE/src/modules/stores/pages/StoreDetail.jsx` và `components/{InfoTab,ZonesTab,SlotsTab,DevicesTab,PolicyTab}.jsx`
- **Bảng / View DB liên quan:** `Stores`, `DeliveryZones`, `vw_SlotLoad`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Áp dụng giờ Thứ 2 cho cả tuần**, **Mở/Nghỉ** (`InfoTab`) | ⚪ FE ONLY | `InfoTab.jsx` L31 `copyMonday`, L37 | — | — | Chỉ sửa state `cfg` trong `StoreDetail` |
| **Lưu thông tin** (`InfoTab`) | 🟡 MOCK + CÓ DB | `InfoTab.jsx` L52 → `StoreDetail.jsx` L28 `commit()` | Chưa có (`PATCH /api/stores`) | `Stores` (`StoreName`, `Address`, `Phone`, `OpenTime`, `CloseTime`) | Chỉ cập nhật state `saved` cục bộ + `toast`, F5 mất |
| **Thêm vùng**, **Xóa vùng**, chuyển **Theo bán kính/khu vực**, **Lưu vùng giao** (`ZonesTab`) | 🟡 MOCK + CÓ DB | `ZonesTab.jsx` L106, L113, L158, L168 → `commit()` | Chưa có (`PUT /api/stores/zones`) | `DeliveryZones`, `Stores.ServiceRadiusKm` | Chỉ cập nhật state `saved` cục bộ + `toast`, F5 mất |
| **Thêm/Xóa khung giờ**, **+/- sức chứa**, **Lưu khung giờ** (`SlotsTab`) | 🟡 MOCK + CÓ DB | `SlotsTab.jsx` L7, L11, L40, L66, L108 → `commit()` | Chưa có (`PATCH /api/stores/slots`) | `Stores` (`SameDayCutoff`, `MinLeadMinutes`, `MaxAdvanceDays`, `SlotCapacity`) | Chỉ cập nhật state `saved` cục bộ + `toast` (lưu ý DB chỉ lưu `SlotCapacity` chung chứ chưa có bảng slot riêng) |
| **Thêm thiết bị**, **Kiểm tra**, **Gỡ thiết bị** (`DevicesTab`) | ⚪ FE ONLY | `DevicesTab.jsx` L33, L49, L50, L66 | — | Chưa có bảng `Devices` trong DB | Chạy mock state `cfg.devices` + `setTimeout` 900ms |
| **Lưu chính sách** → Modal **Lưu & ghi nhật ký** (`PolicyTab`) | 🟡 MOCK + CÓ DB | `PolicyTab.jsx` L92 → `StoreDetail.jsx` L99 `ReasonModal` → `commit()` | Chưa có (`PATCH /api/stores/policy`) | `Stores` (`FreeShipFrom`, `ReturnWindowHours`) | Chỉ cập nhật state `saved` + `toast` (chưa có bảng AuditLog trong DB) |

---

### 3.3. Module `accounts`

#### Màn hình 5: Nhân viên (`/app/staff`)
- **File:** `Source_FE/src/modules/accounts/pages/StaffList.jsx`, `components/shared.jsx`
- **Bảng / SP DB liên quan:** `StaffAccounts`, `Roles`, `dbo.sp_Staff_Create`, `dbo.sp_Staff_Deactivate`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Xuất danh sách** | ⚪ FE ONLY | `StaffList.jsx` L67 | — | — | Chỉ hiện `toast('Đã xuất danh sách nhân viên (.xlsx)')` |
| **Thêm nhân viên** → Modal **Gửi lời mời** | 🟡 MOCK + CÓ DB | `StaffList.jsx` L68 → `InviteModal` (`shared.jsx` L52) → `addStaff()` (L35) | Chưa có (`POST /api/staff`) | `dbo.sp_Staff_Create` → `StaffAccounts`, `Roles`, `Stores` | Chỉ thêm vào `staffState` + `auditState` in-memory |
| **Gửi lại lời mời** | ⚪ FE ONLY | `StaffList.jsx` L124 | — | — | Chỉ hiện `toast` |
| **Kích hoạt lại** | 🟡 MOCK + CÓ DB | `StaffList.jsx` L126 → `reactivate()` (L51) | Chưa có (`PATCH /api/staff/:id/status`) | `StaffAccounts.Status = 'active'` | Chỉ sửa `staffState` in-memory + `toast` |
| **Cho nghỉ nhân viên** → `ReasonModal` **Cho nghỉ** | 🟡 MOCK + CÓ DB | `StaffList.jsx` L128 → `ReasonModal` (L145) → `confirmDeactivate()` (L43) | Chưa có (`POST /api/staff/:id/deactivate`) | `dbo.sp_Staff_Deactivate` → `StaffAccounts` (trigger `trg_Staff_KeepAdmin` chặn tắt admin cuối) | Chỉ sửa `staffState` in-memory + `toast` |

#### Màn hình 6: Chi tiết nhân viên (`/app/staff/:id`)
- **File:** `Source_FE/src/modules/accounts/pages/StaffDetail.jsx`
- **Bảng / SP DB liên quan:** `StaffAccounts`, `Roles`, `dbo.sp_Staff_Deactivate`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Đặt lại mật khẩu** → `ConfirmDialog` **Đặt lại** | 🟡 MOCK + CÓ DB | `StaffDetail.jsx` L134 → `ConfirmDialog` (L179) | Chưa có (`POST /api/staff/:id/reset-password`) | `StaffAccounts` (`PasswordSalt`, `PasswordHash`, `MustChangePassword = 1`) | Chỉ ghi `auditState` in-memory + `toast` mật khẩu giả `fm...` |
| **Kích hoạt lại** / **Cho nghỉ** | 🟡 MOCK + CÓ DB | `StaffDetail.jsx` L136, L138 → `ReasonModal` (L192) | Chưa có | `dbo.sp_Staff_Deactivate` / `StaffAccounts` | Chỉ sửa `staffState` in-memory |
| **Lưu thay đổi** (`ProfileTab`) / **Lưu vai trò** (`RoleTab`) | 🟡 MOCK + CÓ DB | `StaffDetail.jsx` L28 `saveProfile` (L115), L62 `saveRole` (L120) | Chưa có (`PATCH /api/staff/:id`) | `StaffAccounts` (`FullName`, `Phone`, `Email`, `Vehicle`, `RoleCode`) | Chỉ sửa `staffState` in-memory + `toast` |

---

### 3.4. Module `inventory`

#### Màn hình 7: Tồn kho (`/app/inventory`)
- **File:** `Source_FE/src/modules/inventory/pages/Inventory.jsx`, `Source_FE/src/modules/inventory/api.js`
- **Bảng / View / SP DB liên quan:** `StockBatches`, `StockMovements`, `StockRequests`, `StockRequestItems`, `Products`, `StorageTypes`, `Notifications`, `vw_BatchStatus`, `vw_ProductAvailability`, `dbo.StockRequestItemInput`, `dbo.StockRequestBatchActionInput`, `dbo.sp_Stock_Receive`, `dbo.sp_Stock_Adjust`, `dbo.sp_Stock_DiscardExpired`, `dbo.sp_StockRequest_Create`, `dbo.sp_StockRequest_CreateBatchAction`, `dbo.sp_StockRequest_Approve`, `dbo.sp_StockRequest_Reject`, `dbo.sp_StockRequest_Cancel`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Tải tồn kho / Lô / Biến động / Yêu cầu** | ✅ FULL | `Inventory.jsx` → `loadAll()` → `inventoryApi.*` | `GET /api/inventory/summary`, `/batches`, `/movements`, `/requests` | `vw_ProductAvailability`, `vw_BatchStatus`, `StockMovements`, `StockRequests`, `StockRequestItems` | Đã nối thật FE ↔ BE ↔ DB |
| **Tạo phiếu nhập kho** (Staff — Maker) | ✅ FULL | `Inventory.jsx` → `MultiRequestModal` → `inventoryApi.createRequest()` | `POST /api/inventory/requests` | `dbo.sp_StockRequest_Create` → `StockRequests` (`'in'`, `'pending'`), `StockRequestItems`, `Notifications` | Đã nối thật FE ↔ BE ↔ DB |
| **Đề xuất điều chỉnh / Xuất hủy** (Staff — Maker) | ✅ FULL | `Inventory.jsx` → `AdjustBatchModal` / `ConfirmDialog` → `inventoryApi.createBatchActionRequest()` | `POST /api/inventory/requests/batch-action` | `dbo.sp_StockRequest_CreateBatchAction` → `StockRequests` (`'adjust'|'expire'`), `StockRequestItems` | Đã nối thật FE ↔ BE ↔ DB |
| **Duyệt / Từ chối yêu cầu kho** (Chủ tiệm — Checker) | ✅ FULL | `Inventory.jsx` (tab `Yêu cầu kho` / `RequestDetailModal`) → `approveRequest()` / `rejectRequest()` | `POST /api/inventory/requests/:id/approve` / `reject` | `dbo.sp_StockRequest_Approve` (gọi `sp_Stock_Receive`/`Adjust`/`DiscardExpired`) / `Reject` | Đã nối thật FE ↔ BE ↔ DB |
| **Hủy phiếu chờ duyệt** (Staff — Maker) | ✅ FULL | `Inventory.jsx` → `ConfirmDialog` → `inventoryApi.cancelRequest()` | `POST /api/inventory/requests/:id/cancel` | `dbo.sp_StockRequest_Cancel` → `StockRequests` (`'cancelled'`) | Đã nối thật FE ↔ BE ↔ DB |
| **Bật/Tắt giảm giá** (Chủ tiệm — Checker) | ✅ FULL | `Inventory.jsx` → `BatchActions` → `inventoryApi.toggleDiscount()` | `PATCH /api/inventory/batches/:id/discount` | `StockBatches.DiscountDisabled` | Đã nối thật FE ↔ BE ↔ DB |

#### Màn hình 8: Kiểu bảo quản (`/app/storage-types`)
- **File:** `Source_FE/src/modules/inventory/pages/StorageTypes.jsx`, `components/StorageTypeModal.jsx`
- **Bảng DB liên quan:** `StorageTypes`, `Products`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Thêm kiểu bảo quản** / **Sửa** → `StorageTypeModal` **Lưu** | 🟡 MOCK + CÓ DB | `StorageTypes.jsx` L115, L89 → `StorageTypeModal` → `onSave()` (L28) → `saveStorageType()` (`stockStore`) | Chưa có (`POST/PUT /api/storage-types`) | `StorageTypes` (`TypeCode`, `TypeName`, `TempRange`, `ShelfLifeDays`, `Guide`, `Tier1*`, `Tier2*`) | Chỉ sửa `stockStore` in-memory |
| **Ngừng dùng / Dùng lại** | 🟡 MOCK + CÓ DB | `StorageTypes.jsx` L90 → `toggleActive()` (L33) | Chưa có (`PATCH /api/storage-types/:id`) | `StorageTypes.IsActive` | Chỉ sửa `stockStore` in-memory |
| **Xóa** → `ConfirmDialog` **Xóa** | 🟡 MOCK + CÓ DB | `StorageTypes.jsx` L91 → `ConfirmDialog` (L148) → `deleteStorageType()` | Chưa có (`DELETE /api/storage-types/:id`) | `StorageTypes` (chặn xóa nếu còn `Products` tham chiếu FK) | Chỉ sửa `stockStore` in-memory |

---

### 3.5. Module `catalog`

#### Màn hình 9: Danh sách sản phẩm (`/app/products`)
- **File:** `Source_FE/src/modules/catalog/pages/ProductList.jsx`
- **Bảng / View DB liên quan:** `Products`, `Categories`, `StorageTypes`, `vw_ProductAvailability`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Nhập Excel**, **Xuất** | ⚪ FE ONLY | `ProductList.jsx` L201, L204 | — | — | Chỉ hiện `toast` mô phỏng |
| **Thêm sản phẩm** / click dòng | ⚪ FE ONLY | `ProductList.jsx` L207, L277 | — | — | Điều hướng `/app/products/new` hoặc `/app/products/:id` |
| **Mở bán** / **Tạm ngừng** (hàng loạt) | 🟡 MOCK + CÓ DB | `ProductList.jsx` L244, L247 → `bulkSet()` (L73) | Chưa có (`PATCH /api/products/bulk-status`) | `Products.Status` (`'selling' | 'paused'`) | Chỉ sửa `useState` cục bộ, F5 mất |

#### Màn hình 10: Thêm / Sửa sản phẩm (`/app/products/new`, `/app/products/:id`)
- **File:** `Source_FE/src/modules/catalog/pages/ProductForm.jsx`
- **Bảng DB liên quan:** `Products`, `ProductOptions`, `ComboComponents`, `Categories`, `StorageTypes`, `PriceListItems`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Tạo sản phẩm** / **Lưu thay đổi** | 🟡 MOCK + CÓ DB | `ProductForm.jsx` L245 → `save()` (L167–201) | Chưa có (`POST/PUT /api/products`) | `Products`, `ProductOptions` (nếu `cut`), `ComboComponents` (nếu `combo`) | Chỉ validate & gọi `setProductClearance` vào `stockStore` khi sửa; **không lưu sản phẩm mới/sửa vào store** |
| **Đang bán / Hết hàng / Tạm ngừng**, **Tính giá từ giá/kg**, **Thêm/Xóa quy cách / sơ chế / thành phần combo** | ⚪ FE ONLY | `ProductForm.jsx` L280, L511, L553, L564, L594, L614, L876, L882 | — | `Products`, `ProductOptions`, `ComboComponents` | Chỉ sửa `useState` trong form |

#### Màn hình 11: Danh mục (`/app/categories`)
- **File:** `Source_FE/src/modules/catalog/pages/Categories.jsx`
- **Bảng / Trigger DB liên quan:** `Categories`, `dbo.trg_Categories_TwoLevels`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Thêm danh mục** / **Thêm danh mục con** / **Sửa** → `CategoryModal` | 🟡 MOCK + CÓ DB | `Categories.jsx` L126, L105, L106 → `CategoryModal` (L214) → `saveModal()` (L56) | Chưa có (`POST/PUT /api/categories`) | `Categories` (`trg_Categories_TwoLevels` giới hạn 2 cấp) | Chỉ sửa `useState(tree)` cục bộ |
| **Lên** / **Xuống** | 🟡 MOCK + CÓ DB | `Categories.jsx` L103, L104 → `move()` | Chưa có (`PATCH /api/categories/reorder`) | `Categories.SortOrder` | Chỉ sửa `useState(tree)` cục bộ |
| **Xóa** → `ConfirmDialog` | 🟡 MOCK + CÓ DB | `Categories.jsx` L107 → `ConfirmDialog` (L196) | Chưa có (`DELETE /api/categories/:id`) | `Categories` | Chỉ sửa `useState(tree)` cục bộ |

#### Màn hình 12: Bảng giá (`/app/price-lists`)
- **File:** `Source_FE/src/modules/catalog/pages/PriceLists.jsx`
- **Bảng / SP DB liên quan:** `PriceLists`, `PriceListItems`, `dbo.sp_Job_Daily`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Tạo bảng giá** → `CreateListModal` | 🟡 MOCK + CÓ DB | `PriceLists.jsx` L101 → `CreateListModal` (L470) | Chưa có (`POST /api/price-lists`) | `PriceLists`, `PriceListItems` | Chỉ sửa `useState(lists)` cục bộ |
| **Kích hoạt** → `ConfirmDialog` | 🟡 MOCK + CÓ DB | `PriceLists.jsx` L177 → `ConfirmDialog` (L389) | Chưa có (`POST /api/price-lists/:id/activate`) | `PriceLists.Status = 'active'` | Chỉ sửa `useState(lists)` cục bộ |
| **Điều chỉnh theo %** → `BulkAdjustModal` **Tính giá mới** | ⚪ FE ONLY | `PriceLists.jsx` L181 → `BulkAdjustModal` (L418) | — | — | Tính nháp vào `draft` trên UI |
| **Sao chép** | 🟡 MOCK + CÓ DB | `PriceLists.jsx` L184 | Chưa có | `PriceLists`, `PriceListItems` | Nhân bản vào `useState(lists)` |
| **Lưu giá / Lên lịch giá mới** → `ReasonModal` | 🟡 MOCK + CÓ DB | `PriceLists.jsx` L301 → `ReasonModal` (L352) → `commit()` (L65) | Chưa có (`PUT /api/price-lists/:id/items`) | `PriceListItems` (`Price`, `ScheduledPrice`, `ScheduledFrom`, `ScheduledReason`, `ScheduledBy`) | Chỉ sửa `lists` / `scheduled` cục bộ |
| **Áp dụng ngay** / **Hủy giá đã lên lịch** | 🟡 MOCK + CÓ DB | `PriceLists.jsx` L340 `applyNow()`, L343 → `ConfirmDialog` (L401) | Chưa có | `PriceListItems` (và `sp_Job_Daily` chạy theo ngày) | Chỉ sửa `useState` cục bộ |

---

### 3.6. Module `orders`

#### Màn hình 13: Đơn hàng (`/app/orders`)
- **File:** `Source_FE/src/modules/orders/pages/OrdersPage.jsx`, `components/CreateOrderModal.jsx`, `components/OrderBits.jsx`, `store.js`
- **Bảng / SP DB liên quan:** `Orders`, `OrderItems`, `Customers`, `Products`, `ProductOptions`, `ComboComponents`, `DeliveryZones`, `Promotions`, `StockBatches`, `StockMovements`, `Notifications`, `dbo.sp_Order_Place`, `dbo.sp_Order_Confirm`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Ghi nhận đơn đặt** → `CreateOrderModal` **Tạo đơn** | 🟡 MOCK + CÓ DB | `OrdersPage.jsx` L126 → `CreateOrderModal.jsx` L147 `submit()` (L98) → `consumeStock()` (`inventory/store.js`) + `addOrder()` (`orders/store.js`) | Chưa có (`POST /api/orders`) | `dbo.sp_Order_Place` → `Orders`, `OrderItems`, `StockBatches` (FEFO), `StockMovements` (`'order'`), `Promotions`, `Notifications` | Trừ tồn ở `stockStore` & thêm đơn vào `ordersStore` in-memory, điều hướng `/app/orders/:id` |
| **Xác nhận (hàng loạt)** | 🟡 MOCK + CÓ DB | `OrdersPage.jsx` L166 → `bulkConfirm()` (L61) → `updateOrder()` | Chưa có (`POST /api/orders/:id/confirm`) | `dbo.sp_Order_Confirm` → `Orders.Status = 'confirmed'` | Chỉ sửa `ordersStore` in-memory |
| **In phiếu soạn** → `PrintModal` **In** | ⚪ FE ONLY | `OrdersPage.jsx` L169 → `PrintModal` (`OrderBits.jsx` L52) → L71 `toast` | — | — | Hiển thị bản xem trước & `toast` |
| Đổi **Kanban / Bảng**, click thẻ/dòng | ⚪ FE ONLY | `OrdersPage.jsx` L145, L185, L245 | — | — | Đổi view cục bộ hoặc điều hướng `/app/orders/:id` |

#### Màn hình 14: Chi tiết đơn hàng (`/app/orders/:id`)
- **File:** `Source_FE/src/modules/orders/pages/OrderDetailPage.jsx`
- **Bảng / SP DB liên quan:** `Orders`, `OrderItems`, `StockBatches`, `StockMovements`, `Promotions`, `Payments`, `Refunds`, `DeliveryAttempts`, `dbo.sp_Order_Confirm`, `dbo.sp_Order_Cancel`, `dbo.sp__AutoRefund`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Xác nhận đơn** | 🟡 MOCK + CÓ DB | `OrderDetailPage.jsx` L139 → `confirm()` (L38) → `updateOrder()` | Chưa có (`POST /api/orders/:id/confirm`) | `dbo.sp_Order_Confirm` → `Orders.Status = 'confirmed'` | Chỉ sửa `ordersStore` in-memory |
| **Soạn hàng** | ⚪ FE ONLY | `OrderDetailPage.jsx` L144 | — | — | Điều hướng `/app/orders/:id/fulfill` |
| **In hóa đơn** / **Phiếu soạn** | ⚪ FE ONLY | `OrderDetailPage.jsx` L153, L156 → `PrintModal` | — | — | Xem trước & `toast` |
| **Hủy** → `ReasonModal` **Hủy đơn** | 🟡 MOCK + CÓ DB | `OrderDetailPage.jsx` L160 → `ReasonModal` (L311) → `cancel()` (L42) → `updateOrder()` + `restoreStock()` | Chưa có (`POST /api/orders/:id/cancel`) | `dbo.sp_Order_Cancel` → `Orders`, `DeliveryAttempts`, `StockBatches`, `StockMovements` (`'return'`), `Promotions`, `dbo.sp__AutoRefund` (`Refunds`) | Sửa `ordersStore` & hoàn tồn vào `stockStore` in-memory |
| **Giao lại** / **Giao dịch** / **Tạo hoàn tiền** | ⚪ FE ONLY | `OrderDetailPage.jsx` L169, L298, L302 | — | — | Điều hướng `/app/dispatch`, `/app/payments`, `/app/refunds` |
| **Thêm** (ghi chú nội bộ) | 🟡 MOCK + CÓ DB | `OrderDetailPage.jsx` L226 → `addNote()` (L53) → `updateOrder()` | Chưa có (`POST /api/orders/:id/notes`) | `Orders.InternalNote` | Chỉ sửa `ordersStore` in-memory |

#### Màn hình 15: Soạn hàng (`/app/orders/:id/fulfill`)
- **File:** `Source_FE/src/modules/orders/pages/FulfillPage.jsx`
- **Bảng / SP DB liên quan:** `Orders`, `OrderItems`, `dbo.sp_Order_StartPicking`, `dbo.sp_Order_MarkItemPicked`, `dbo.sp_Order_MarkReady`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| Tự chuyển `preparing` khi mở trang | 🟡 MOCK + CÓ DB | `FulfillPage.jsx` L30–32 `useEffect` → `updateOrder()` | Chưa có (`POST /api/orders/:id/start-picking`) | `dbo.sp_Order_StartPicking` → `Orders.Status = 'preparing'` | Chỉ sửa `ordersStore` in-memory |
| Checkbox **Đã soạn** từng món | 🟡 MOCK + CÓ DB | `FulfillPage.jsx` L135 → `toggle()` (`useState`) | Chưa có (`PATCH /api/orders/items/:itemId/pick`) | `dbo.sp_Order_MarkItemPicked` → `OrderItems.IsPicked` | Chỉ lưu `useState` cục bộ trên trang |
| **Sẵn sàng** | 🟡 MOCK + CÓ DB | `FulfillPage.jsx` L160 → `markReady()` (L52) → `updateOrder()` | Chưa có (`POST /api/orders/:id/ready`) | `dbo.sp_Order_MarkReady` (kiểm tra đã thanh toán đủ nếu là `vietqr`/`bank` PayOS!) → `Orders.Status = 'ready'` | Chỉ sửa `ordersStore` in-memory & về `/app/orders/:id` |

---

### 3.7. Module `delivery` (Quản lý + App Shipper)

#### Màn hình 16: Điều phối giao hàng (`/app/dispatch`)
- **File:** `Source_FE/src/modules/delivery/pages/DispatchPage.jsx`
- **Bảng / SP DB liên quan:** `Orders`, `DeliveryAttempts`, `StaffAccounts`, `Notifications`, `dbo.sp_Delivery_Assign`, `dbo.sp_Delivery_Unassign`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Gán** (từng đơn) / **Gán N đơn đã chọn vào đây** | ✅ FULL | `DispatchPage.jsx` → `assign()` → `assignOrdersApi()` → `refreshOrders()` | `POST /api/delivery/assign` (`delivery.routes.js` → `delivery.service.js`) | `dbo.sp_Delivery_Assign` → `Orders`, `DeliveryAttempts`, `Notifications` | Chạy thật end-to-end FE -> BE -> DB; `orders.service.js` map lịch sử phân công có guard theo role |
| **Ghép tuyến** → `RouteModal` **Gán tuyến** | ✅ FULL | `DispatchPage.jsx` → `RouteModal` → `onAssign()` → `assignOrdersApi()` | `POST /api/delivery/assign` (nhận `orderCodes[]` theo tuyến) | `dbo.sp_Delivery_Assign` (lặp cho danh sách đơn) | Chạy thật end-to-end FE -> BE -> DB *(nút `Tự động` đang disabled trên UI)* |
| **Bỏ phân công** | ✅ FULL | `DispatchPage.jsx` → `onUnassign()` → `unassignOrderApi()` | `POST /api/delivery/orders/:code/unassign` (`delivery.routes.js` → `delivery.service.js`) | `dbo.sp_Delivery_Unassign` → `Orders` (`ShipperId=NULL`, `Status='ready'`), `DeliveryAttempts` | Chạy thật end-to-end FE -> BE -> DB |
| **Danh sách shipper & đơn giao** | ✅ FULL | `DispatchPage.jsx` mount → `fetchShippersApi()` + `refreshDeliveryOrders()` | `GET /api/delivery/shippers`, `GET /api/delivery/orders` | `StaffAccounts` (`Role='shipper'`), `Orders` (`Fulfillment='delivery'`), `DeliveryAttempts` | Chạy thật end-to-end FE -> BE -> DB |

#### Màn hình 17: Tiền COD (`/app/cod`)
- **File:** `Source_FE/src/modules/delivery/pages/CodPage.jsx`
- **Bảng / View / SP DB liên quan:** `CodHandovers`, `Orders`, `DeliveryAttempts`, `Payments`, `vw_ShipperCodPending`, `dbo.sp_Cod_Confirm`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Tải danh sách phiên nộp COD** | ✅ FULL | `CodPage.jsx` mount → `fetchHandoversApi()` + `fetchShippersApi()` | `GET /api/delivery/cod/handovers`, `GET /api/delivery/shippers` | `CodHandovers`, `StaffAccounts`, `vw_ShipperCodPending` | Chạy thật end-to-end FE -> BE -> DB |
| **Xác nhận nhận tiền** / **Nhận** → `ReceiveModal` **Xác nhận đã nhận tiền** | ✅ FULL | `CodPage.jsx` → `ReceiveModal` → `confirm()` → `confirmHandoverApi()` | `POST /api/delivery/cod/handovers/:id/confirm` (`delivery.routes.js` → `delivery.service.js`) | `dbo.sp_Cod_Confirm` → `CodHandovers` (`Status='confirmed'`, `ReceivedAmount`, `DiffReason`), `Orders`, `Payments` (`'cod_deposit'`) | Chạy thật end-to-end FE -> BE -> DB |

#### Màn hình 18–21: App Shipper (`/shipper`, `/shipper/orders/:id`, `/shipper/cod`, `/shipper/account`)
- **Files:** `ShipperHomePage.jsx`, `ShipperOrderPage.jsx`, `ShipperCodPage.jsx`, `ShipperAccountPage.jsx`, `delivery/store.js`, `delivery/utils.js`
- **Bảng / View / SP DB liên quan:** `Orders`, `OrderItems`, `Products`, `ProductOptions`, `ComboComponents`, `DeliveryZones`, `Customers`, `DeliveryAttempts`, `CodHandovers`, `StaffAccounts`, `Stores`, `Payments`, `Notifications`, `Refunds`, `vw_ShipperCodPending`, `dbo.sp_Delivery_Start`, `dbo.sp_Delivery_Complete`, `dbo.sp_Delivery_Fail`, `dbo.sp_Cod_Submit`, `dbo.sp_Shipper_SetDuty`

| Màn / Button | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| `ShipperHomePage` — Tải danh sách đơn, hồ sơ shipper, cửa hàng, thông báo & nút **Làm mới** | ✅ FULL | `ShipperHomePage.jsx` → `useOrders()`, `useDelivery()`, `reloadOrders()`, `reloadDelivery()` | `GET /api/delivery/orders`, `GET /api/delivery/me`, `GET /api/delivery/cod/handovers` | `Orders`, `DeliveryAttempts`, `StaffAccounts`, `Stores`, `CodHandovers`, `Notifications`, `DeliveryZones`, `Customers` | Hiển thị dữ liệu thật từ SQL Server (`Orders`, `Vehicle`, `IsOnDuty`, `LastLoginAt`, `Store`, `COD`, thông báo) |
| `ShipperOrderPage` — Tải chi tiết đơn & **Nhận hàng & bắt đầu đi giao** | ✅ FULL | `ShipperOrderPage.jsx` → `useOrder(id)` (`fetchOrderDetailApi`) / `startDeliveryApi()` | `GET /api/delivery/orders/:code`, `POST /api/delivery/orders/:code/start` | `dbo.sp_Delivery_Start` → `DeliveryAttempts.PickedAt/StartedAt`, `Orders`, `OrderItems`, `Products`, `ComboComponents`, `DeliveryZones`, `Customers` | Cập nhật thật vào SQL Server & đồng bộ lại `ordersStore` |
| `ShipperOrderPage` — **Giao thành công** → `SuccessSheet` **Hoàn tất giao hàng** | ✅ FULL | `ShipperOrderPage.jsx` → `SuccessSheet` → `completeDeliveryApi()` | `POST /api/delivery/orders/:code/complete` | `dbo.sp_Delivery_Complete` → `DeliveryAttempts`, `Orders` (`completed`/`delivered`), `Payments`, `Notifications` | Cập nhật thật vào SQL Server *(ảnh bằng chứng `PhotoProof` đang dùng đường dẫn placeholder `/uploads/proof/...`)* |
| `ShipperOrderPage` — **Không giao được** → `FailSheet` **Xác nhận** | ✅ FULL | `ShipperOrderPage.jsx` → `FailSheet` → `failDeliveryApi()` | `POST /api/delivery/orders/:code/fail` | `dbo.sp_Delivery_Fail` → `DeliveryAttempts`, `Orders`, `Notifications`, `sp__AutoRefund` (khi `refused`) | Cập nhật thật vào SQL Server |
| `ShipperCodPage` — Ví COD, lịch sử bàn giao & **Nộp COD về cửa hàng** | ✅ FULL | `ShipperCodPage.jsx` → `codSummary()` + `submitCodApi()` | `GET /api/delivery/cod/handovers`, `POST /api/delivery/cod/submit` | `dbo.sp_Cod_Submit` → `CodHandovers`, `Orders.CodHandoverId`, `DeliveryAttempts.CodAmount` | Tạo biên bản bàn giao + QR thật từ SQL Server |
| `ShipperAccountPage` — Hồ sơ, thông số giao hàng, **Thông báo từ cửa hàng**, Switch **Sẵn sàng nhận đơn**, **Đổi mật khẩu** | ✅ FULL | `ShipperAccountPage.jsx` → `useDelivery()`, `setDutyApi()`, `markDeliveryNotificationReadApi()`, `<Link to="/change-password">` | `GET /api/delivery/me`, `PATCH /api/delivery/duty`, `PATCH /api/notifications/...`, `POST /api/auth/change-password` | `StaffAccounts`, `Stores`, `DeliveryAttempts`, `vw_ShipperCodPending`, `Notifications` | Tải thống kê giao hàng, xe, ca mở cửa, SĐT cửa hàng, thông báo & cập nhật `IsOnDuty` trực tiếp trong SQL Server |

---

### 3.8. Module `payments`

#### Màn hình 23: Giao dịch thanh toán (`/app/payments`)
- **File:** `Source_FE/src/modules/payments/pages/PaymentsPage.jsx`, `store.js`
- **Bảng / SP DB liên quan:** `Payments`, `Orders`, `dbo.sp_Payment_GatewayCallback`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Hoàn tiền** (header) / **Tạo hoàn tiền** (trong Drawer) | ⚪ FE ONLY | `PaymentsPage.jsx` L143, L238 | — | — | Điều hướng `/app/refunds` hoặc `/app/refunds?txn=...` |
| Click dòng → `Drawer` **Kiểm tra lại với cổng** | 🟡 MOCK + CÓ DB | `PaymentsPage.jsx` L194 → L228 `recheck(open)` (L130) → `updateTxn()` (`txnStore`) | Chưa có (`POST /api/payments/:id/recheck` gọi PayOS `getPaymentLinkInformation`) | `Payments`, `dbo.sp_Payment_GatewayCallback` | Chỉ đổi trạng thái giao dịch trong `txnStore` in-memory |
| `Drawer` **Gửi lại link thanh toán** | 🟡 MOCK + CÓ DB | `PaymentsPage.jsx` L233 | Chưa có | `Orders`, `Payments` | Chỉ hiện `toast` |

#### Màn hình 24: Hoàn tiền (`/app/refunds`)
- **File:** `Source_FE/src/modules/payments/pages/RefundsPage.jsx`, `store.js`
- **Bảng / Trigger / SP DB liên quan:** `Refunds`, `Payments`, `Orders`, `Feedbacks`, `dbo.trg_Refunds_Limit`, `dbo.sp_Refund_Create`, `dbo.sp_Refund_Decide`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Tạo hoàn tiền** → `CreateRefundModal` → `ReasonModal` **Tạo yêu cầu hoàn** | 🟡 MOCK + CÓ DB | `RefundsPage.jsx` L108 → L183 → L254 `create()` (L162) → `addRefund()` (`refundStore`) | Chưa có (`POST /api/refunds`) | `dbo.sp_Refund_Create` → `Refunds` (`trg_Refunds_Limit` kiểm tra hạn mức) | Chỉ thêm vào `refundStore` in-memory |
| **Duyệt** (trên dòng) | 🟡 MOCK + CÓ DB | `RefundsPage.jsx` L90 → `approve(r)` (L36) → `updateRefund()` | Chưa có (`POST /api/refunds/:id/decide`) | `dbo.sp_Refund_Decide` (`@Approve=1`) → `Refunds`, `Orders` (`RefundedAmount`, `PaymentStatus`) | Chỉ sửa `refundStore` in-memory |
| **Từ chối** → `ReasonModal` **Từ chối hoàn tiền** | 🟡 MOCK + CÓ DB | `RefundsPage.jsx` L93 → `ReasonModal` (L141) → `doReject()` (L40) → `updateRefund()` | Chưa có (`POST /api/refunds/:id/decide`) | `dbo.sp_Refund_Decide` (`@Approve=0`) → `Refunds` | Chỉ sửa `refundStore` in-memory |

---

### 3.9. Module `customers`

#### Màn hình 25: Khách hàng (`/app/customers`)
- **File:** `Source_FE/src/modules/customers/pages/CustomersList.jsx`, `components/store.js`
- **Bảng DB liên quan:** `Customers`, `CustomerAddresses`, `Orders`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Xuất Excel** | ⚪ FE ONLY | `CustomersList.jsx` L91 | — | — | Chỉ hiện `toast` |
| **Thêm khách** → `AddCustomerModal` **Lưu khách** | 🟡 MOCK + CÓ DB | `CustomersList.jsx` L94 → `AddCustomerModal` (L163) → `submit()` (L179) → `customerStore` | Chưa có (`POST /api/customers`) | `Customers`, `CustomerAddresses` | Chỉ thêm vào `customerStore` in-memory |
| Click dòng | ⚪ FE ONLY | `CustomersList.jsx` L136 | — | — | Điều hướng `/app/customers/:id` |

#### Màn hình 26: Hồ sơ khách hàng (`/app/customers/:id`)
- **File:** `Source_FE/src/modules/customers/pages/CustomerDetail.jsx`
- **Bảng / SP DB liên quan:** `Customers`, `CustomerAddresses`, `Orders`, `Feedbacks`, `dbo.sp_Address_Save`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Sửa** → `EditCustomerModal` **Lưu** | 🟡 MOCK + CÓ DB | `CustomerDetail.jsx` L79 → `EditCustomerModal` (L292) | Chưa có (`PATCH /api/customers/:id`) | `Customers` | Chỉ sửa `customerStore` in-memory |
| **Tạo đơn** | ⚪ FE ONLY *(bug route)* | `CustomerDetail.jsx` L80–82 `<Link to="/app/orders/new?customer=...">` | — | — | **Lưu ý:** route `/app/orders/new` chưa khai báo trong `orders/routes.jsx` → vào `NotFound` |
| **Gọi**, **Nhắc thanh toán** | ⚪ FE ONLY | `CustomerDetail.jsx` L78, L123 | — | — | Chỉ hiện `toast` |
| **Mặc định** / **Xóa** / **Thêm** (địa chỉ) & **Lưu ghi chú** (`OverviewTab`) | 🟡 MOCK + CÓ DB | `CustomerDetail.jsx` L192, L193, L201, L231 | Chưa có (`POST/DELETE /api/customers/:id/addresses`) | `dbo.sp_Address_Save` → `CustomerAddresses`, `Customers.Note` | Chỉ sửa `useState` cục bộ trên trang |

#### Màn hình 27: Phản ánh khách hàng (`/app/feedback`)
- **File:** `Source_FE/src/modules/customers/pages/FeedbackList.jsx`
- **Bảng DB liên quan:** `Feedbacks`, `Customers`, `Orders`, `StaffAccounts`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| Đổi **Người xử lý** trực tiếp trên bảng | 🟡 MOCK + CÓ DB | `FeedbackList.jsx` L127–137 → `update(f.id, ...)` (`feedbackStore`) | Chưa có (`PATCH /api/feedbacks/:id`) | `Feedbacks.AssigneeId` | Chỉ sửa `feedbackStore` in-memory |
| Click dòng | ⚪ FE ONLY | `FeedbackList.jsx` L181 | — | — | Điều hướng `/app/feedback/:id` |

#### Màn hình 28: Chi tiết phản ánh (`/app/feedback/:id`)
- **File:** `Source_FE/src/modules/customers/pages/FeedbackDetail.jsx`
- **Bảng / SP DB liên quan:** `Feedbacks`, `Refunds`, `dbo.sp_Refund_Create`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| Đổi trạng thái / **Người xử lý** / **Gửi khách** / **Lưu ghi chú** | 🟡 MOCK + CÓ DB | `FeedbackDetail.jsx` L87, L150, L162 → `addThread()` (`feedbackStore`) | Chưa có (`PATCH /api/feedbacks/:id`) | `Feedbacks` (`Status`, `AssigneeId`, `ResolutionNote`) | Chỉ sửa `feedbackStore` in-memory |
| **Đổi trả** → `ExchangeModal` **Tạo phiếu** | 🟡 MOCK + CÓ DB | `FeedbackDetail.jsx` L180 → `ExchangeModal` (L310) | Chưa có | `Feedbacks`, `Orders`/`StockMovements` | Chỉ ghi comment vào `feedbackStore` |
| **Hoàn tiền** → `ReasonModal` **Xác nhận hoàn tiền** | 🟡 MOCK + CÓ DB *(lệch)* | `FeedbackDetail.jsx` L181 → `ReasonModal` (L254) | Chưa có (`POST /api/refunds` kèm `FeedbackId`) | `dbo.sp_Refund_Create` → `Refunds` | Chỉ ghi thread vào `feedbackStore`, **chưa ghi sang `payments/store.js`** |
| **Đóng phản ánh** → `CloseModal` | 🟡 MOCK + CÓ DB | `FeedbackDetail.jsx` L196 → `CloseModal` (L338) | Chưa có (`POST /api/feedbacks/:id/close`) | `Feedbacks` (`Status='closed'`, `Resolution`, `ResolvedAt`) | Chỉ sửa `feedbackStore` in-memory |

---

### 3.10. Module `promotions`

#### Màn hình 29: Khuyến mãi (`/app/promotions`)
- **File:** `Source_FE/src/modules/promotions/pages/PromotionsList.jsx`, `components/store.js`
- **Bảng DB liên quan:** `Promotions`, `Categories`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Tạo khuyến mãi** | ⚪ FE ONLY | `PromotionsList.jsx` L141, L176 | — | — | Điều hướng `/app/promotions/new` |
| **Tạm dừng / Chạy lại** / **Kích hoạt** / **Nhân bản** | 🟡 MOCK + CÓ DB | `PromotionsList.jsx` L115, L123, L195, L199, L204 → `promoStore` | Chưa có (`POST/PATCH /api/promotions`) | `Promotions` | Chỉ sửa `promoStore` in-memory |
| **Kết thúc sớm** → `ReasonModal` **Kết thúc** | 🟡 MOCK + CÓ DB | `PromotionsList.jsx` L191 → `ReasonModal` (L215) | Chưa có (`POST /api/promotions/:id/end`) | `Promotions` (`Status='ended'`, `EndedReason`) | Chỉ sửa `promoStore` in-memory |

#### Màn hình 30: Tạo khuyến mãi (`/app/promotions/new`)
- **File:** `Source_FE/src/modules/promotions/pages/PromotionBuilder.jsx`
- **Bảng DB liên quan:** `Promotions`, `Categories`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Tạo mã**, **Thêm/Xóa dòng**, toggle chip | ⚪ FE ONLY | `PromotionBuilder.jsx` L260, L312, L321, L341 | — | — | Sửa state form cục bộ |
| **Lưu nháp** / **Kích hoạt** | 🟡 MOCK + CÓ DB | `PromotionBuilder.jsx` L209, L210, L476 → `save()` → `promoStore.set` | Chưa có (`POST /api/promotions`) | `Promotions` | Lưu vào `promoStore` in-memory & về `/app/promotions` |

---

### 3.11. Module `reports`

#### Màn hình 31–32: Dashboard (`/app`, đã gộp phần Doanh thu & xóa `/app/reports/sales`), Báo cáo giao hàng (`/app/reports/delivery`)
- **Files:** `Dashboard.jsx`, `DeliveryReport.jsx`, `ReportFilters.jsx`, `mocks.js` (đã xóa `SalesReport.jsx`)
- **Bảng / View DB liên quan:** `Orders`, `OrderItems`, `DeliveryAttempts`, `StaffAccounts`, `Products`, `Feedbacks`, `vw_DailySales`, `vw_ProductAvailability`, `vw_BatchStatus`

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| Tải dữ liệu tổng quan Dashboard (`/app`) | 🟢 LIVE BE + DB | `Dashboard.jsx` (`load` / `useEffect`) → `api.get('/reports/dashboard')` | `GET /api/reports/dashboard` (`reports.service.js`) | `Orders`, `OrderItems`, `StockBatches`, `StockMovements`, `DeliveryAttempts`, `Products`, `StorageTypes`, `Customers` | Lấy số liệu hôm nay thật từ SQL Server (lọc hiển thị doanh thu Website, bỏ Lãi gộp ước tính, Cơ cấu kênh bán, Doanh thu theo giờ) |
| **Doanh thu theo ngày**, **Giá trị đơn TB**, **Phân tích doanh thu** (chỉ giữ Website + Nhân viên), **Sản phẩm bán chạy** & `DeliveryReport` | 🟡 MOCK + CÓ DB | `Dashboard.jsx`, `DeliveryReport.jsx`, `ReportFilterBar` → `reports/mocks.js` (`dailySales`, `salesByStaff`, `bestSellers`, `deliveryDaily`) | Chưa tách API riêng cho khoảng ngày gộp trên Dashboard / Delivery | `vw_DailySales`, `Orders`, `OrderItems`, `DeliveryAttempts` | Đọc dữ liệu mock đã lọc đồng nhất kênh Website trong `reports/mocks.js` |
| **Khuyến mãi** (trong card **Doanh thu theo ngày**) | ⚪ FE ONLY | `Dashboard.jsx` (`onClick={() => navigate('/app/promotions')}`) | — | — | Điều hướng router nội bộ sang `/app/promotions` |
| **Xuất báo cáo** → Modal **Xuất file** | ⚪ FE ONLY | `ReportFilters.jsx` L78–154 | — | — | Chạy `setTimeout` 700ms giả lập & hiện `toast` |
| **Làm mới**, **Mở ứng dụng giao hàng**, các link widget | ⚪ FE ONLY | `Dashboard.jsx` | — | — | Gọi lại `GET /api/reports/dashboard` hoặc điều hướng router nội bộ |

---

### 3.12. Module `system`

#### Màn hình 34: Thông báo (`/app/notifications`)
- **File:** `Source_FE/src/modules/system/pages/Notifications.jsx`, `mocks.js`
- **Bảng DB liên quan:** `Notifications`, `Stores` (`NotificationConfig`)

| Button / Hành động | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| **Đánh dấu tất cả đã đọc**, **Đánh dấu đã/chưa đọc**, click dòng thông báo | 🟡 MOCK + CÓ DB | `Notifications.jsx` L63, L75, L172 | Chưa có (`PATCH /api/notifications/...`) | `Notifications.IsRead` | Chỉ sửa `useState(items)` cục bộ (hoặc navigate `n.to`) |
| **Lưu cài đặt** (tab `Cài đặt kênh`) | 🟡 MOCK + CÓ DB | `Notifications.jsx` L146 | Chưa có (`PUT /api/notifications/settings`) | `Stores.NotificationConfig` | Chỉ hiện `toast`, không lưu state |

---

## 4. Chi tiết từng Màn hình & Button — Website Khách hàng (`Source_Storefront/`)

> **Lưu ý chung:** Toàn bộ `Source_Storefront/` hiện chưa gọi `Source_BE` (`fetch`) và chưa tích hợp PayOS thật. Dữ liệu được lưu vào `localStorage` của trình duyệt qua 4 key: `fm.shop.cart`, `fm.shop.orders`, `fm.shop.accounts`, `fm.shop.session`.

### 4.1. Khung chung & Thẻ sản phẩm (`ShopLayout.jsx`, `components/shop.jsx`)
- **Bảng / View DB liên quan khi nối BE:** `Stores`, `Categories`, `Products`, `vw_ProductAvailability`, `vw_DealOffers`

| Thành phần / Button | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| Form tìm kiếm (`ShopLayout`) | ⚪ FE ONLY | `ShopLayout.jsx` L23–34 | Chưa có (`GET /api/storefront/products?q=`) | `Products` | Điều hướng `/san-pham?q=...` |
| Link **Tra cứu đơn**, **Đăng nhập / Tài khoản**, **Giỏ hàng**, **Giá tốt hôm nay**, danh mục | ⚪ FE ONLY | `ShopLayout.jsx` L65–87 | — | — | Điều hướng SPA; badge giỏ hàng đọc từ `fm.shop.cart` |
| **Thêm** trên `ProductCard` / `DealCard` | ⚪ FE ONLY | `shop.jsx` L39 `quickAdd()`, L89 `add()` → `addToCart()` (`lib/cart.js`) | — | — | Lưu giỏ hàng vào `localStorage` (`fm.shop.cart`) + `toast` |
| **Chọn** trên `ProductCard` / `DealCard` | ⚪ FE ONLY | `shop.jsx` L68, L109 | — | — | Điều hướng `/san-pham/:id` |

### 4.2. Trang công khai & Giỏ hàng (`Home`, `Products`, `ProductDetail`, `Deals`, `Cart`, `Policy`)
- **Files:** `Home.jsx`, `Products.jsx`, `ProductDetail.jsx`, `Deals.jsx`, `Cart.jsx`, `Policy.jsx`
- **Bảng / View DB liên quan khi nối BE:** `Products`, `ProductOptions`, `ComboComponents`, `Categories`, `StorageTypes`, `PriceLists`, `PriceListItems`, `vw_ProductAvailability`, `vw_DealOffers`

| Màn / Button | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| `Home` — **Mua thịt ngay**, **Giá tốt hôm nay**, **Xem tất cả**, **Bắt đầu chọn thịt** | ⚪ FE ONLY | `Home.jsx` L55, L56, L115, L128, L141, L195 | Chưa có (`GET /api/storefront/home`) | `Categories`, `Products`, `vw_ProductAvailability`, `vw_DealOffers` | Đọc mock `catalog.js` & `availability.js`, điều hướng router |
| `Products` / `Deals` — Lọc danh mục, loại, còn hàng, sắp xếp, **Xóa lọc** | ⚪ FE ONLY | `Products.jsx` L49–55, `Deals.jsx` L37 | Chưa có (`GET /api/storefront/products`) | `Products`, `vw_ProductAvailability`, `vw_DealOffers` | Đổi URL search params (`setParams`) & lọc client |
| `ProductDetail` — Chọn `Giá thường`/`Giá tốt`, `Quy cách`, `Cách sơ chế`, `QtyStepper`, **Thêm vào giỏ** / **Mua ngay** | ⚪ FE ONLY | `ProductDetail.jsx` L88–100, L264, L265 → `addToCart()` | Chưa có (`GET /api/storefront/products/:id`) | `Products`, `ProductOptions`, `ComboComponents`, `PriceListItems`, `vw_ProductAvailability`, `vw_DealOffers` | Ghi vào `fm.shop.cart` (`Mua ngay` thêm bước điều hướng `/gio-hang`) |
| `Cart` — `QtyStepper`, **Xóa khỏi giỏ**, **Tiến hành đặt hàng** | ⚪ FE ONLY | `Cart.jsx` L38, L61, L167 → `setQty()`, `removeLine()` | — | — | Cập nhật `fm.shop.cart` hoặc chuyển sang `/thanh-toan` |

### 4.3. Đặt hàng & Thanh toán VietQR (`Checkout.jsx`, `OrderSuccess.jsx`)
- **Files:** `Source_Storefront/src/pages/Checkout.jsx`, `Source_Storefront/src/pages/OrderSuccess.jsx`, `Source_Storefront/src/lib/api.js`, `Source_Storefront/src/lib/orders.js` (`upsertServerOrder`)
- **Bảng / View / SP DB liên quan:** `Orders`, `OrderItems`, `Customers`, `CustomerAddresses`, `DeliveryZones`, `Promotions`, `StockBatches`, `StockMovements`, `Payments`, `Notifications`, `Stores`, `vw_SlotLoad`, `dbo.sp_Order_Place`, `dbo.sp_Address_Save`, `dbo.sp_Payment_GatewayCallback`

| Màn / Button | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| `Checkout` — Tải khu vực, khung giờ & mã giảm giá khi mở trang | ✅ FULL | `Checkout.jsx` L92–113 `useEffect` → `api.get('/storefront/checkout-meta')` | `GET /api/storefront/checkout-meta` (`storefront.routes.js` → `getCheckoutMeta`) | `Stores`, `DeliveryZones`, `vw_SlotLoad`, `Promotions`, `CustomerAddresses` | **Chạy thông suốt FE → BE → SQL Server** (lấy đúng tải khung giờ thực tế & giờ hệ thống SQL) |
| `Checkout` — **Áp dụng** mã giảm giá / chọn nhanh mã / tự kiểm lại khi đổi khu vực | ✅ FULL | `Checkout.jsx` L131–158 `useEffect` & L218 `applyPromo()` → `api.post('/storefront/promos/check')` | `POST /api/storefront/promos/check` (`storefront.routes.js` → `checkPromo`) | `Promotions`, `Products`, `Categories`, `ProductOptions`, `fn_ListPrice`, `Orders` | **Chạy thông suốt FE → BE → SQL Server**, trả mức giảm thật hoặc báo đúng lỗi tiếng Việt `51220–51229` |
| `Checkout` — **Đặt hàng** (submit form) | ✅ FULL | `Checkout.jsx` L245–292 `submit()` → `api.post('/storefront/orders')` + `upsertServerOrder()` + `clearCart()` | `POST /api/storefront/orders` (`storefront.routes.js` → `placeStorefrontOrder`) | TVP `dbo.OrderItemInput` → `dbo.sp_Order_Place` (`Orders`, `OrderItems`, `StockBatches` FEFO, `StockMovements`, `Promotions`, `Notifications`), `dbo.sp_Address_Save` | **Chạy thông suốt FE → BE → SQL Server**, sinh mã đơn `DH...`, trừ kho FEFO, tạo QR PayOS/dự phòng và sang `/dat-hang-thanh-cong/:orderCode` |
| `OrderSuccess` — Tải chi tiết đơn, F5 trang & tự polling 4s | ✅ FULL | `OrderSuccess.jsx` L55–116 `fetchOrder()` → `api.get('/storefront/orders/:id')` & `api.post('.../payos-link')` | `GET /api/storefront/orders/:orderCode` & `POST /api/storefront/orders/:orderCode/payos-link` | `Orders`, `OrderItems`, `Products`, `ProductOptions`, `DeliveryZones`, `Promotions`, `Stores`, `Payments` | **Chạy thông suốt FE → BE → SQL Server** (F5 vẫn giữ nguyên đơn từ DB, tương thích ngược cả đơn mẫu cũ `localStorage`) |
| `OrderSuccess` — Các nút **Sao chép** (mã đơn, STK, số tiền, nội dung CK) | ⚪ FE ONLY | `OrderSuccess.jsx` L18 `CopyButton` | — | — | Copy vào clipboard + `toast` |
| `OrderSuccess` — **Tôi đã chuyển khoản** / Webhook PayOS tự động | ✅ FULL | `OrderSuccess.jsx` L207–234 `handleConfirmPayment()` → `api.post('/storefront/orders/:id/payos-sync')` + `upsertServerOrder()` | `POST /api/storefront/orders/:orderCode/payos-sync` (`syncPayosOrderPayment`) & `POST /api/payments/payos-webhook` (`handlePayosWebhook`) | `dbo.sp_Payment_GatewayCallback` → `Payments` (`Method='vietqr'`, `GatewayRef`, `DuplicateCount`), `Orders` (`PaidAmount`, `PaymentStatus='paid'`), `dbo.sp__AutoRefund` (`Refunds`) | **Chạy thông suốt FE → BE → SQL Server** (khi chưa điền key PayOS thì ghi giao dịch `SIM-FT...` vào `dbo.Payments` & đổi `paid`; khi điền key PayOS thì đối soát trực tiếp từ PayOS API & Webhook) |
| `OrderSuccess` — **Theo dõi đơn**, **Tiếp tục mua sắm** | ⚪ FE ONLY | `OrderSuccess.jsx` L342, L343 | — | — | Điều hướng `/don-hang/:id?sdt=...` (đã đồng bộ sẵn qua `upsertServerOrder`) hoặc `/san-pham` |

### 4.4. Tra cứu đơn, Chi tiết đơn & Tài khoản khách (`TrackOrder`, `OrderDetail`, `Login`, `Account`)
- **Files:** `TrackOrder.jsx`, `OrderDetail.jsx`, `Login.jsx`, `Account.jsx`
- **Bảng / SP DB liên quan:** `Customers`, `CustomerAddresses`, `OtpCodes`, `Orders`, `OrderItems`, `Payments`, `Refunds`, `StockBatches`, `StockMovements`, `dbo.sp_Customer_RequestOtp`, `dbo.sp_Customer_VerifyOtp`, `dbo.sp_Address_Save`, `dbo.sp_Order_Cancel`, `dbo.sp__AutoRefund`

| Màn / Button | Trạng thái | Luồng Frontend | Backend API | Database | Chạy đến đâu trong code hiện tại |
|---|---|---|---|---|---|
| `TrackOrder` — **Tra cứu** / nút điền mẫu | 🟡 MOCK + CÓ DB | `TrackOrder.jsx` L19–26 `submit()`, L51 → `findOrder(code, phone)` (`lib/orders.js`) | Chưa có (`GET /api/storefront/orders/track`) | `Orders`, `Customers` | Tìm trong `fm.shop.orders` & điều hướng `/don-hang/:id?sdt=...` |
| `OrderDetail` — **Xem đơn hàng** (`VerifyPhone` sub-screen) | 🟡 MOCK + CÓ DB | `OrderDetail.jsx` L22–27 `submit()` → `findOrder(id, phone)` | Chưa có | `Orders` | Kiểm tra SĐT khớp đơn trong `fm.shop.orders` |
| `OrderDetail` — **Thanh toán ngay** | ⚪ FE ONLY | `OrderDetail.jsx` L255 | — | — | Điều hướng `/dat-hang-thanh-cong/:id` (trang QR) |
| `OrderDetail` — **Đặt lại** | ⚪ FE ONLY | `OrderDetail.jsx` L140–153 `reorder()` → `addToCart()` | — | — | Thêm lại các dòng hàng thường vào `fm.shop.cart` & sang `/gio-hang` |
| `OrderDetail` — **Hủy đơn** → `CancelModal` **Xác nhận hủy** | 🟡 MOCK + CÓ DB | `OrderDetail.jsx` L261 → `CancelModal` (L77) → `confirm()` (L81) → `cancelOrder()` (`lib/orders.js` L56) | Chưa có (`POST /api/storefront/orders/:id/cancel`) | `dbo.sp_Order_Cancel` → `Orders`, `StockBatches`, `StockMovements` (`'return'`), `Promotions`, `dbo.sp__AutoRefund` (`Refunds`) | Sửa `status='cancelled'` (và `payment='refunded'` nếu đã trả) trong `fm.shop.orders` |
| `Login` — **Nhận mã OTP**, **Gửi lại mã** | 🟡 MOCK + CÓ DB | `Login.jsx` L43 `sendOtp()`, L125 → `requestOtp()` (`lib/session.js`) | Chưa có (`POST /api/storefront/auth/otp`) | `dbo.sp_Customer_RequestOtp` → `OtpCodes` | Kiểm tra định dạng SĐT & bắt đầu đếm ngược 30s (OTP luôn là `123456`) |
| `Login` — **Xác nhận** OTP (hoặc tự submit 6 số) | 🟡 MOCK + CÓ DB | `Login.jsx` L52 `verify()` → `verifyOtp()` (`lib/session.js`) | Chưa có (`POST /api/storefront/auth/verify`) | `dbo.sp_Customer_VerifyOtp` → `OtpCodes`, `Customers` | So khớp `DEMO_OTP === '123456'`, ghi `fm.shop.accounts` & `fm.shop.session` |
| `Login` — **Tiếp tục** (nhập tên khách mới) | 🟡 MOCK + CÓ DB | `Login.jsx` L61 `saveName()` → `updateProfile()` | Chưa có (`PATCH /api/storefront/account`) | `Customers.FullName` | Lưu tên vào `fm.shop.accounts` |
| `Account` — **Đăng xuất**, **Lưu thay đổi** (`ProfileTab`) | 🟡 MOCK + CÓ DB | `Account.jsx` L262 `signOut()`, L221 `save()` → `logout()` / `updateProfile()` | Chưa có | `Customers` | Cập nhật `fm.shop.session` / `fm.shop.accounts` |
| `Account` — **Thêm/Sửa địa chỉ** (`AddressModal` **Lưu địa chỉ**), **Đặt mặc định**, **Xóa** | 🟡 MOCK + CÓ DB | `Account.jsx` L93, L183, L185, L204 → `saveAddress()`, `setDefaultAddress()`, `deleteAddress()` | Chưa có (`POST/DELETE /api/storefront/addresses`) | `dbo.sp_Address_Save` → `CustomerAddresses` | Lưu vào `fm.shop.accounts` (`localStorage`) |

---

## 5. Danh sách điểm lệch cần lưu ý khi làm Backend (Checklist kỹ thuật)
1. **Dữ liệu Storefront vs Back-office chưa đồng bộ bảng giá & sản phẩm live:** `Source_Storefront` đang giữ bản mock riêng ở `mocks/catalog.js`, `mocks/stock.js`, `mocks/customers.js`. Khi nối BE, cả 2 app đều phải đọc chung `FreshMeat` DB.
2. **Nút bị gãy / chưa nối route trên FE:**
   - `CustomerDetail.jsx` (L80): nút **Tạo đơn** trỏ `/app/orders/new?customer=...` nhưng `orders/routes.jsx` không có route này.
   - `ShipperAccountPage.jsx` (L81): nút **Đổi mật khẩu / mã PIN** mới chỉ hiện `toast`, chưa điều hướng tới `/change-password`.
   - `FeedbackDetail.jsx` (L262): modal **Hoàn tiền** chỉ ghi comment vào `feedbackStore`, không tạo yêu cầu hoàn trong `payments/store.js`.
3. **PayOS Webhook (`sp_Payment_GatewayCallback`):** PayOS chỉ nhận `orderCode` kiểu số nguyên, nên BE khi tạo payment link phải truyền **9 chữ số cuối** của `Orders.OrderCode` (bỏ tiền tố `'DH'`); SP đã hỗ trợ tự ghép lại `'DH'` khi nhận callback.
4. **Cột `CustomerAddresses.Receiver` trong seed DB (`FreshMeat_full.sql` L2171):** Giá trị literal dài nhất trong `VALUES` là `N'Anh Tùng'` (8 ký tự) nên `ISNULL(v.Receiver, c.FullName)` ép kiểu kết quả thành `NVARCHAR(8)` khi nạp seed (lưu ý nếu tạo địa chỉ mới qua `sp_Address_Save` thì bình thường vì tham số `@Receiver NVARCHAR(120)`).
