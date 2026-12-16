# Tài liệu Ánh xạ Màn hình — Button — Backend — Database (FreshMeat)

> **Cập nhật schema 2026-12-16:** `Feedbacks` đã bị loại khỏi database; `OtpCodes` và `Notifications` vẫn tồn tại. Các phần mô tả giao diện phản ánh cũ chỉ còn giá trị tham khảo lịch sử.

> **Mục đích:** Tài liệu sống (cập nhật liên tục mỗi khi thêm/sửa Backend `Source_BE` hoặc nối API ở `Source_FE` / `Source_Storefront`). Giúp theo dõi chính xác mỗi màn hình dùng **bảng DB nào**, từng **button chạy tới đâu trong code hiện tại**, và luồng dự kiến qua **Backend → Stored Procedure / SQL → PayOS**.
>
> **Cập nhật lần cuối:** `2026-12-10` (đã triển khai & nối thật API `GET /api/storefront/home` cho màn `Home.jsx` của `Source_Storefront`).

---

## Quy ước trạng thái trong tài liệu

- `[ĐÃ NỐI THẬT FE → BE → DB]`: Button đã gọi API `Source_BE`, truy vấn/chạy thủ tục trên SQL Server `FreshMeat`.
- `[FE MOCK / STORE CỤC BỘ — CHƯA NỐI BE]`: Button mới chạy ở Frontend (`useState`, `ordersStore`, `localStorage`, `useToast()`), chưa gọi HTTP sang `Source_BE`.
- `[ĐÃ CÓ SP TRONG DB — CHƯA CÓ ROUTE BE]`: Stored Procedure tương ứng đã có sẵn trong `Source_BE/database/FreshMeat_full.sql`, nhưng `Source_BE/src/modules/` chưa tạo route/service gọi nó.
- `[CHƯA TÍCH HỢP PAYOS — MÔ PHỎNG VIETQR]`: Hiện chỉ sinh QR tĩnh ở FE; DB đã có thủ tục webhook `sp_Payment_GatewayCallback`, nhưng BE chưa có endpoint tạo link PayOS và nhận webhook PayOS.

---

## 1. Tổng quan Backend & Database hiện có (`Source_BE`)

### 1.1. Các endpoint đã tồn tại trong `Source_BE/src/`
Đăng ký tại `Source_BE/src/app.js` và `Source_BE/src/modules/index.js`:

| Method & URL | File xử lý | Trạng thái | Bảng / SP DB sử dụng |
|---|---|---|---|
| `GET /api/health` | `Source_BE/src/app.js:16-19` | `[ĐÃ NỐI THẬT]` | `knex.raw('SELECT DB_NAME() AS db, SYSDATETIME() AS now')` |
| `POST /api/auth/login` | `Source_BE/src/modules/auth/auth.routes.js:14-16` → `auth.service.js:44-60` | `[ĐÃ NỐI THẬT]` | `StaffAccounts`, `Stores`, `dbo.sp_Staff_Login` |
| `GET /api/auth/me` | `Source_BE/src/modules/auth/auth.routes.js:18-20` → `auth.service.js:12-35` | `[ĐÃ NỐI THẬT]` | `StaffAccounts`, `Stores` |
| `POST /api/auth/change-password` | `Source_BE/src/modules/auth/auth.routes.js:22-24` → `auth.service.js:66-81` | `[ĐÃ NỐI THẬT]` | `StaffAccounts` |
| `GET /api/auth/support` | `Source_BE/src/modules/auth/auth.routes.js:26-28` → `auth.service.js:84-87` | `[ĐÃ NỐI THẬT]` | `Stores` |
| `GET /api/storefront/home` | `Source_BE/src/modules/storefront/storefront.routes.js` → `storefront.service.js:getHomeData` | `[ĐÃ NỐI THẬT]` | `Stores`, `DeliveryZones`, `Categories`, `Products`, `ProductOptions`, `ComboComponents`, `StorageTypes`, `OrderItems`, `Orders`, `vw_ProductAvailability`, `vw_DealOffers`, `fn_ListPrice` |

> **Chưa có trong `Source_BE/src/modules/`:** `orders`, `delivery`, `payments` (bao gồm PayOS), `customers`, `catalog`, `inventory`, `promotions`, `stores`, `accounts`, `reports`, `system`, và các API còn lại của `storefront` (`checkout`, `track-order`, `otp`...).

### 1.2. Toàn bộ 24 bảng trong `FreshMeat_full.sql`
- **Cửa hàng & Tài khoản:** `Roles`, `Stores`, `DeliveryZones`, `StaffAccounts`, `OtpCodes`, `Notifications`
- **Sản phẩm & Bảng giá:** `Categories`, `StorageTypes`, `Products`, `ProductOptions`, `ComboComponents`, `PriceLists`, `PriceListItems`
- **Kho:** `StockBatches`, `StockMovements`
- **Khách hàng & Khuyến mãi:** `Customers`, `CustomerAddresses`, `Promotions`
- **Đơn hàng, Giao hàng, Thanh toán & Hoàn tiền:** `Orders`, `OrderItems`, `DeliveryAttempts`, `CodHandovers`, `Payments`, `Refunds`

---

## 2. Module `auth` (`Source_FE`) — `[ĐÃ NỐI THẬT FE → BE → DB]`

### 2.1. Màn hình `/login` (`Source_FE/src/modules/auth/pages/Login.jsx`)
- **Bảng DB liên quan:** `dbo.StaffAccounts`, `dbo.Stores`, `dbo.Roles`.
- **Nút `Đăng nhập` (`submit` → `signIn`) & các nút `Đăng nhập nhanh` (`quickLogin`):**
  1. **FE (`Login.jsx:27-62`):** Kiểm tra form rỗng → gọi `signIn(login, password)` → gọi `login(login, password, { remember })` từ `useSession()` (`Source_FE/src/lib/session.jsx:89-96`).
  2. **FE API Client (`Source_FE/src/lib/api.js:50-87`):** `api.post('/auth/login', { login, password, remember })` gửi `POST /api/auth/login` (qua Vite proxy trong `vite.config.js` hoặc `VITE_API_URL`).
  3. **BE Route & Validation (`auth.routes.js:14-16`):** Validate body bằng `loginSchema` (`auth.schema.js`) → gọi `login()` (`auth.service.js:44-60`).
  4. **BE Service → DB (`auth.service.js:45-59`):**
     - Nếu nhập email, truy vấn `StaffAccounts` để lấy `Phone`.
     - Gọi `callSp('sp_Staff_Login', ...)` (`FreshMeat_full.sql:837`) để kiểm tra mật khẩu SHA2_256 + muối, tăng đếm sai (sai 5 lần khóa 15 phút — mã lỗi `51102`), kiểm tra trạng thái `inactive` (`51101`) hoặc sai thông tin (`51100`).
     - Gọi `getProfile(output.StaffId)` join `StaffAccounts` + `Stores`, cấp JWT (`issueToken`).
  5. **FE phản hồi (`session.jsx:92-95`, `Login.jsx:48-55`):** Lưu JWT vào `localStorage`/`sessionStorage` (`fm.token`) + profile (`fm.profile`). Nếu `mustChangePassword === true` chuyển `/change-password`, ngược lại điều hướng về trang chính của role (`ROLES[user.role].home`).

### 2.2. Màn hình `/change-password` (`Source_FE/src/modules/auth/pages/ChangePassword.jsx`)
- **Bảng DB liên quan:** `dbo.StaffAccounts`, `dbo.Stores`.
- **Nút `Lưu mật khẩu mới` (`submit`, dòng 28-42):**
  1. **FE:** Validate mật khẩu mới ≥ 8 ký tự, khác mật khẩu cũ, khớp nhập lại → gọi `changePassword(cur, pw)` (`session.jsx:99-104`) → `POST /api/auth/change-password` (kèm `Authorization: Bearer <token>`).
  2. **BE (`auth.routes.js:22-24` → `auth.service.js:66-81`):** `requireAuth` xác thực JWT → chạy SQL `UPDATE dbo.StaffAccounts` tạo `@salt` mới, băm `SHA2_256`, kiểm tra mật khẩu hiện tại khớp mới cho đổi và set `MustChangePassword = 0` → trả lại `getProfile(staffId)`.
  3. **FE:** Cập nhật `fm.profile` và chuyển về `home`.

### 2.3. Màn hình `/forgot-password` (`Source_FE/src/modules/auth/pages/ForgotPassword.jsx`)
- **Bảng DB liên quan:** `dbo.Stores`.
- **Khi mở màn hình (`useEffect`, dòng 13-15):**
  1. **FE:** Gọi `api.get('/auth/support')`.
  2. **BE (`auth.routes.js:26-28` → `auth.service.js:84-87`):** Query `Stores` lấy `StoreName`, `Phone`, `Address`.
  3. **FE:** Hiển thị SĐT cửa hàng để nhân viên liên hệ Admin đặt lại mật khẩu.

---

## 3. Module `orders` (`Source_FE/src/modules/orders/`) — `[FE MOCK — CHƯA NỐI BE]`

> **Tổng trạng thái hiện tại:** Toàn bộ thao tác ở module `orders` chỉ đọc/ghi trên `ordersStore` (`Source_FE/src/modules/orders/store.js`, dữ liệu khởi tạo từ `seedOrders` trong `orders/mocks.js`) và `stockStore` (`inventory/store.js`). Chưa gọi `api.*` trong `lib/api.js` và chưa có `Source_BE/src/modules/orders/`.

### 3.1. Màn `/app/orders` — Danh sách đơn hàng (`OrdersPage.jsx`)
- **Bảng DB sử dụng (khi nối BE):** `Orders`, `OrderItems`, `Customers`, `Products`, `ProductOptions`, `StaffAccounts`, `Payments`.
- **Các luồng button hiện tại:**
  - **Tải danh sách & lọc (`OrdersPage.jsx:16`, `139-160`):**
    - *Hiện tại:* Đọc `useOrders()` từ `ordersStore` trong bộ nhớ RAM trình duyệt, lọc client-side theo kênh, trạng thái, khung giờ, hình thức nhận. **Không gọi BE.**
    - *DB đích:* `SELECT` join `Orders` + `Customers` + `StaffAccounts` (+ tổng hợp `OrderItems`).
  - **Nút `Xác nhận hàng loạt` (`bulkConfirm`, `OrdersPage.jsx:61-65`):**
    - *Hiện tại:* Lặp qua các đơn được chọn đang ở trạng thái `new` → gọi `updateOrder(o.id, { status: 'confirmed' }, ...)` cập nhật state trong `ordersStore` → hiện `toast(...)`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* Gọi `dbo.sp_Order_Confirm` (`FreshMeat_full.sql:1344`) cập nhật bảng `Orders` (kèm kiểm tra `RowVer` chống sửa đè).
  - **Nút `In phiếu` hàng loạt (`bulkPrint`, `OrdersPage.jsx:66-68`):**
    - *Hiện tại:* Mở `PrintModal` (`OrderBits.jsx`) hiển thị bản xem trước từ `ordersStore` và hiện `toast('Đã in...')` khi bấm `In`. **Dừng ở FE.**
  - **Nút `+ Ghi nhận đơn đặt` → Modal `CreateOrderModal.jsx` → Nút `Tạo đơn`:**
    - *Hiện tại:* `CreateOrderModal.jsx:101-120` tự sinh mã `nextOrderId()` (`DH-241203xx`), gọi `addOrder(...)` đẩy vào đầu `ordersStore` (và gọi trừ tồn kho cục bộ nếu có), đóng modal và điều hướng sang `/app/orders/:id`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* Gọi `dbo.sp_Order_Place` (`FreshMeat_full.sql:1048`) → ghi vào `Orders`, `OrderItems`, tự giữ/trừ tồn FEFO trên `StockBatches` + ghi `StockMovements`, kiểm tra mã giảm giá trên `Promotions`, gửi `Notifications`.

### 3.2. Màn `/app/orders/:id` — Chi tiết đơn hàng (`OrderDetailPage.jsx`)
- **Bảng DB sử dụng (khi nối BE):** `Orders`, `OrderItems`, `Customers`, `CustomerAddresses`, `Products`, `ProductOptions`, `ComboComponents`, `StockBatches`, `StockMovements`, `Payments`, `Refunds`, `DeliveryAttempts`, `StaffAccounts`.
- **Các luồng button hiện tại:**
  - **Nút `Xác nhận đơn` (`confirm`, `OrderDetailPage.jsx:38-41`):**
    - *Hiện tại:* Gọi `updateOrder(order.id, { status: 'confirmed' }, ...)` trên `ordersStore` + `toast(...)`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Order_Confirm` (`Orders`).
  - **Nút `Soạn hàng` (`Link` / `navigate` sang `/app/orders/:id/fulfill`):**
    - *Hiện tại:* Chuyển route ở FE sang `FulfillPage.jsx`.
  - **Nút `Hủy đơn` → `ReasonModal` → Xác nhận hủy (`cancel`, `OrderDetailPage.jsx:42-52`):**
    - *Hiện tại:* Kiểm tra quyền ở UI (`can('order.cancel')`), gọi `updateOrder(order.id, { status: 'cancelled', ... })` trên `ordersStore` và `restoreStock(...)` trên `stockStore` (`inventory/store.js`), rồi `toast(...)`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Order_Cancel` (`FreshMeat_full.sql:1430`) → cập nhật `Orders.Status = 'cancelled'`, hoàn lại tồn vào `StockBatches` + ghi `StockMovements`, nếu đơn đã trả tiền trước thì tự gọi `dbo.sp__AutoRefund` (`FreshMeat_full.sql:1302`) tạo bản ghi trong `Refunds`.
  - **Nút `Thêm ghi chú nội bộ` (`addNote`, `OrderDetailPage.jsx:53-58`):**
    - *Hiện tại:* Đẩy object `{ at, by, text }` vào mảng `order.notes` trong `ordersStore` + `toast(...)`. **Dừng ở FE.**
  - **Nút `In hóa đơn` / `In phiếu soạn` (`setPrint`, `OrderBits.jsx:61-80`):**
    - *Hiện tại:* Mở `PrintModal` xem trước và `toast(...)`. **Dừng ở FE.**

### 3.3. Màn `/app/orders/:id/fulfill` — Soạn hàng / Xuất kho (`FulfillPage.jsx`)
- **Bảng DB sử dụng (khi nối BE):** `Orders`, `OrderItems`, `StockBatches`, `StockMovements`, `Products`, `ComboComponents`, `Payments`.
- **Các luồng xử lý hiện tại:**
  - **Khi mở trang (`useEffect`, `FulfillPage.jsx:30-32`):**
    - *Hiện tại:* Nếu `order.status === 'confirmed'`, tự động gọi `updateOrder(order.id, { status: 'preparing' }, ...)` trên `ordersStore`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Order_StartPicking` (`FreshMeat_full.sql:1356`) → cập nhật `Orders.Status = 'preparing'`.
  - **Tick từng món trong checklist (`toggle`, `FulfillPage.jsx:50`):**
    - *Hiện tại:* Chỉ cập nhật state cục bộ `const [done, setDone] = useState([])` trong `FulfillPage`. **Dừng ở FE (tải lại trang sẽ mất tick).**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Order_MarkItemPicked` (`FreshMeat_full.sql:1366`) → cập nhật `OrderItems.IsPicked` & `PickedAt`.
  - **Nút `Hoàn tất soạn` (`markReady`, `FulfillPage.jsx:52-63`):**
    - *Hiện tại:* Cập nhật `ordersStore`: `status: 'ready'`, `packNote`, `payment` (`cod_pending` / `owe` / giữ nguyên) → `toast(...)` → chuyển về `/app/orders/:id`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Order_MarkReady` (`FreshMeat_full.sql:1378`) → kiểm tra toàn bộ `OrderItems` đã soạn xong; **nếu đơn trả trước (VietQR qua PayOS) bắt buộc `PaymentStatus = 'paid'` mới cho đánh dấu `ready`**; cập nhật `Orders.Status = 'ready'`, `PackingNote`.

---

## 4. Module `delivery` (`Source_FE/src/modules/delivery/`) — `[FE MOCK — CHƯA NỐI BE]`

> **Tổng trạng thái hiện tại:** Mọi thao tác chỉ đọc/ghi trên `ordersStore` (`orders/store.js`) và `handoversStore` (`delivery/mocks.js`), dùng dữ liệu shipper tĩnh `shippers` trong `delivery/mocks.js`. Chưa có `Source_BE/src/modules/delivery/`.

### 4.1. Màn `/app/dispatch` — Điều phối giao hàng (`DispatchPage.jsx`)
- **Bảng DB sử dụng (khi nối BE):** `Orders`, `StaffAccounts`, `DeliveryZones`, `DeliveryAttempts`.
- **Các luồng button hiện tại:**
  - **Nút `Phân công` / gán cho shipper (`assign`, `DispatchPage.jsx:44-52`):**
    - *Hiện tại:* Cập nhật từng đơn trong `ordersStore` với `shipperId`, `delivery: 'assigned'` (nếu đơn đang `failed` thì chuyển lại `status: 'ready'`) → `toast(...)`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Delivery_Assign` (`FreshMeat_full.sql:1492`) → kiểm tra shipper hợp lệ/đang làm việc (`StaffAccounts`), cập nhật `Orders.ShipperId`, `DeliveryStatus = 'assigned'`.
  - **Nút `Bỏ phân công` (`unassign`, `DispatchPage.jsx:53-56`):**
    - *Hiện tại:* Cập nhật `ordersStore` set `shipperId: null, delivery: 'unassigned'`. **Dừng ở FE.**
    - *DB đích:* `UPDATE dbo.Orders` (hoặc gọi SP cập nhật gỡ `ShipperId`, reset `DeliveryStatus = 'unassigned'`).
  - **Nút `Ghép tuyến` (`setRouteOpen(true)`, `DispatchPage.jsx:71, 338`):**
    - *Hiện tại:* Mở `Modal` gợi ý nhóm đơn theo khung giờ & khu vực từ `unassigned` ở FE, chỉ xem/đóng (hoặc chọn gán qua `assign`). **Dừng ở FE.**

### 4.2. Màn `/app/cod` — Quản lý & đối soát tiền COD (`CodPage.jsx`)
- **Bảng DB sử dụng (khi nối BE):** `CodHandovers`, `Orders`, `StaffAccounts`, `Payments`.
- **Nút `Xác nhận nhận tiền` → Modal → `Xác nhận đã nhận tiền` (`confirm`, `CodPage.jsx:68, 175-197`):**
  - *Hiện tại:* Nếu chưa có biên bản bàn giao `pending` thì gọi `addHandover(...)`, nếu đã có thì gọi `updateHandover(...)` trên `handoversStore` (`delivery/mocks.js`) + cập nhật `ordersStore` (`handoverId`, `payment: 'paid'`) → `toast(...)`. **Dừng ở FE.**
  - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Cod_Confirm` (`FreshMeat_full.sql:1680`) → cập nhật `CodHandovers` (`Status = 'confirmed'`, `ReceivedAmount`, `DiffAmount`, `DiffReason`, `ConfirmedBy`, `ConfirmedAt`) và đối soát `Orders` / `Payments`.

### 4.3. Màn `/shipper` — Trang chủ Shipper (`ShipperHomePage.jsx`)
- **Bảng DB sử dụng (khi nối BE):** `Orders`, `StaffAccounts`, `CodHandovers`, `Customers`.
- **Hiển thị:** Lọc đơn có `shipperId === ME` (`u6` cố định trong `delivery/mocks.js`) từ `ordersStore`, tính tiền COD đang giữ từ `codSummary`. **Hiện hoàn toàn ở FE.**

### 4.4. Màn `/shipper/orders/:id` — Chi tiết đơn giao Shipper (`ShipperOrderPage.jsx`)
- **Bảng DB sử dụng (khi nối BE):** `Orders`, `OrderItems`, `DeliveryAttempts`, `Payments`, `Customers`.
- **Các luồng button hiện tại:**
  - **Nút `Đã nhận hàng` (`picked`, `ShipperOrderPage.jsx:146-150`):**
    - *Hiện tại:* Cập nhật `ordersStore`: `delivery: 'picked'`, `pickedAt: nowIso()` (chỉ bật khi `order.status === 'ready'`). **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Delivery_Pickup` (`FreshMeat_full.sql:1541`).
  - **Nút `Bắt đầu giao` (`start`, `ShipperOrderPage.jsx:153-157`):**
    - *Hiện tại:* Cập nhật `ordersStore`: `delivery: 'delivering'`, `status: 'delivering'`, `startedAt: nowIso()`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Delivery_Start` (`FreshMeat_full.sql:1556`).
  - **Nút `Giao thành công` → `SuccessSheet` → `Hoàn tất giao hàng` (`submit`, `ShipperOrderPage.jsx:191-202`):**
    - *Hiện tại:* Cập nhật `ordersStore`: `delivery: 'delivered'`, `status: 'completed'`, `payment: 'paid'`, `deliveredAt`, `proof: true`, `codCollected` (hoặc `payMethod: 'vietqr'` nếu khách chuyển khoản tại nơi giao) → quay về `/shipper`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Delivery_Complete` (`FreshMeat_full.sql:1573`) → cập nhật `Orders`, ghi `DeliveryAttempts`, ghi nhận thu COD vào `Payments` (hoặc kiểm tra đã thanh toán VietQR/PayOS nếu khách chuyển khoản).
  - **Nút `Không giao được` → `FailSheet` → `Xác nhận` (`submit`, `ShipperOrderPage.jsx:240-264`):**
    - *Hiện tại:* Cập nhật `ordersStore` (`delivery: 'failed'`, `status: 'failed'`, `failReason`) → `toast(..., 'danger')` → quay về `/shipper`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Delivery_Fail` (`FreshMeat_full.sql:1620`) → cập nhật `Orders` + ghi nhận lý do vào `DeliveryAttempts`.

### 4.5. Các màn Shipper còn lại (`/shipper/map`, `/shipper/cod`, `/shipper/account`)
- **`/shipper/map` (`ShipperMapPage.jsx`):**
  - *Hiện tại:* Đọc `ordersStore`, tính ETA tĩnh bằng `legMinutes()` và vẽ SVG `RouteMap.jsx`. Nút `Chỉ đường cả tuyến` chỉ hiện `toast(...)`. **Dừng ở FE.**
  - *DB đích:* `Orders`, `Stores`, `DeliveryZones`.
- **`/shipper/cod` (`ShipperCodPage.jsx`):**
  - **Nút `Nộp COD về cửa hàng` → `BottomSheet` → `Tạo mã bàn giao` (`createHandover`, dòng 29-36):**
    - *Hiện tại:* Gọi `addHandover(...)` trên `handoversStore` + gắn `handoverId` vào từng đơn trong `ordersStore` + hiện `QRCodeSVG` nội bộ chứa mã biên bản `BG-xxxx`. **Dừng ở FE.**
    - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Cod_Submit` (`FreshMeat_full.sql:1649`) → tạo dòng trong `CodHandovers` (`Status = 'pending'`), gắn `HandoverId` cho các đơn tương ứng.
- **`/shipper/account` (`ShipperAccountPage.jsx`):**
  - **Switch `Sẵn sàng nhận đơn mới` (dòng 63):** Chỉ đổi `useState(available)` + `toast(...)` ở FE. DB đích `[ĐÃ CÓ SP]`: `dbo.sp_Shipper_SetDuty` (`FreshMeat_full.sql:920`, cập nhật `StaffAccounts.IsOnDuty`).
  - **Nút `Đăng xuất` → `ConfirmDialog` (dòng 93-98):** Gọi `logout()` từ `useSession()` (`session.jsx:42-46`) xóa `fm.token` và `fm.profile` khỏi storage, quay về `/login`.

---

## 5. Storefront (`Source_Storefront/`) & Luồng PayOS / VietQR

> **Tổng trạng thái hiện tại:** Toàn bộ `Source_Storefront/` là **Frontend thuần** lưu dữ liệu trong `localStorage` (`src/lib/store.js`, `cart.js`, `orders.js`, `session.js`), **chưa gọi bất kỳ API nào của `Source_BE/` và chưa gọi PayOS**.

### 5.1. Trang chủ `/` (`Home.jsx`) & Chính sách `/chinh-sach` (`Policy.jsx`)
- **Trang chủ `/` (`Source_Storefront/src/pages/Home.jsx`) — `[ĐÃ NỐI THẬT FE → BE → DB]`:**
  - **Bảng / View / Hàm DB sử dụng:** `dbo.Stores`, `dbo.DeliveryZones` (`IsActive = 1`), `dbo.Categories` (gom SP danh mục con vào danh mục cha), `dbo.Products` (loại `paused`, ẩn hoàn toàn `CostPrice`), `dbo.ProductOptions`, `dbo.ComboComponents`, `dbo.StorageTypes`, `dbo.OrderItems` + `dbo.Orders` (xếp hạng bán chạy), `dbo.vw_ProductAvailability`, `dbo.vw_DealOffers`, `dbo.fn_ListPrice(..., 'web')`.
  - **Luồng thực tế trong code hiện tại:**
    1. **Khi mở `/` (`Home.jsx:39-51`):** `useEffect` gọi `api.get('/storefront/home')` (`Source_Storefront/src/lib/api.js`) → Vite proxy `/api` (`Source_Storefront/vite.config.js`) → `Source_BE/src/modules/storefront/storefront.routes.js` → `storefront.service.js:getHomeData()` truy vấn song song 8 query Knex vào SQL Server `FreshMeat` → trả JSON `{ store, freeShipFrom, categories, deals, best, combos, zones }`. Nếu BE chưa chạy, FE tự fallback về dữ liệu mẫu trong `mocks/catalog.js` & `mocks/shop.js`.
    2. **Các nút trên thẻ sản phẩm / thẻ giá tốt (`Source_Storefront/src/components/shop.jsx`):**
       - Nút `Chọn` (hàng cắt) / click ảnh hoặc tên sản phẩm → điều hướng sang `/san-pham/:id` (`ProductDetail.jsx`, hiện vẫn đọc từ `mocks/catalog.js` thông qua `id` được `enrichProduct` ánh xạ theo `Sku`).
       - Nút `Thêm` (hàng đóng sẵn / combo / deal đóng sẵn) → gọi `addToCart(...)` lưu vào `localStorage` (`fm.shop.cart`, `src/lib/cart.js`) + hiện toast. **Chưa lưu giỏ hàng lên BE.**
    3. **Các nút điều hướng khác (`Mua thịt ngay`, `Giá tốt hôm nay`, `Xem tất cả`, card Danh mục):** Điều hướng client-side qua React Router tới `/san-pham`, `/gia-tot`.
- **Chính sách `/chinh-sach` (`Policy.jsx`) — `[FE MOCK — CHƯA NỐI BE]`:**
  - Đọc `POLICIES` tĩnh từ `src/mocks/shop.js` và `store` từ `src/mocks/catalog.js`.

### 5.2. Trang Thanh toán `/thanh-toan` (`Checkout.jsx`)
- **Bảng DB sử dụng (khi nối BE):** `Orders`, `OrderItems`, `Customers`, `CustomerAddresses`, `DeliveryZones`, `Promotions`, `StockBatches`, `StockMovements`, `Notifications`.
- **Nút `Đặt hàng` (`submit`, `Checkout.jsx:123-160`):**
  - *Hiện tại:* Validate tên, SĐT, địa chỉ/khu vực, khung giờ, tồn kho → nếu đang đăng nhập và chọn lưu địa chỉ thì gọi `saveAddress()` (`localStorage`) → gọi `placeOrder(...)` (`Source_Storefront/src/lib/orders.js`) tạo đơn mới lưu vào `localStorage` (`fm.shop.orders`), xóa giỏ hàng (`clearCart()`), và chuyển sang `/dat-hang-thanh-cong/:id`. **Dừng ở FE (`localStorage`).**
  - *DB đích `[ĐÃ CÓ SP]`:* `dbo.sp_Order_Place` (`FreshMeat_full.sql:1048`) (+ `dbo.sp_Address_Save` nếu lưu địa chỉ mới). Nếu khách chọn `payMethod = 'vietqr'`, BE sẽ gọi thêm API PayOS để tạo Payment Link / VietQR thật và trả `checkoutUrl` / `qrCode` về cho FE.

### 5.3. Trang Đặt hàng thành công `/dat-hang-thanh-cong/:id` (`OrderSuccess.jsx`) & Chi tiết PayOS
- **Hiện trạng thực tế trong code (`OrderSuccess.jsx:110-136`):**
  - Khi `order.payMethod === 'vietqr'` và `order.payment === 'unpaid'`:
    - FE **tự vẽ `QRCodeSVG`** (`OrderSuccess.jsx:118`) từ chuỗi tĩnh giả lập:
      `` `VIETQR|${BANK.bin}|${BANK.account}|${total}|${order.id}` `` (lấy từ `BANK` trong `src/mocks/shop.js`, **không** phải mã QR chuẩn PayOS/EMVCo do PayOS cấp).
    - **Nút `Tôi đã chuyển khoản` (`OrderSuccess.jsx:130-135`):** gọi thẳng `markPaid(order.id)` (`src/lib/orders.js`) sửa `payment = 'paid'` trong `localStorage` + `toast(...)`. **Không xác thực giao dịch thật với ngân hàng hay PayOS.**

- **Luồng PayOS chuẩn theo thiết kế Database (`FreshMeat_full.sql:1377, 1715-1780`) — `[CHƯA TÍCH HỢP TRONG BE/FE]`:**
  1. **Tạo QR / Payment Link (`[CHƯA CÓ CODE]`):**
     - User chọn VietQR ở `Checkout.jsx` và bấm `Đặt hàng`.
     - BE gọi `dbo.sp_Order_Place` tạo đơn ở `dbo.Orders` (ví dụ `OrderCode = 'DH261206011'`, `PaymentStatus = 'unpaid'`).
     - BE trích **9 chữ số cuối** của `OrderCode` làm `orderCode` kiểu số nguyên cho PayOS (`DH261206011` → `261206011`, theo quy ước tại `FreshMeat_full.sql:1718, 1728`), gọi PayOS API tạo Payment Link / chuỗi QR thật → trả về FE để hiển thị QR (hoặc redirect sang trang PayOS).
  2. **Webhook từ PayOS về Backend (`[CHƯA CÓ ROUTE BE]` / `[ĐÃ CÓ SP TRONG DB]`):**
     - Khi khách chuyển khoản thành công, máy chủ PayOS gửi `POST` webhook về BE.
     - BE **kiểm tra chữ ký (checksum)** của payload PayOS bằng `CHECKSUM_KEY`.
     - BE gọi Stored Procedure **`dbo.sp_Payment_GatewayCallback`** (`FreshMeat_full.sql:1720-1780`) với 5 tham số:
       - `@GatewayRef = data.reference` (mã giao dịch ngân hàng)
       - `@OrderCode = data.orderCode` (9 chữ số hoặc `DH...` — SP tự chuẩn hóa thêm tiền tố `'DH'`)
       - `@Amount = data.amount`
       - `@Success = (code === '00')`
       - `@ErrorMessage`
  3. **Xử lý bên trong Database (`sp_Payment_GatewayCallback`):**
     - **Chống xử lý trùng (Idempotent, BR-87):** Kiểm tra `dbo.Payments.GatewayRef` (hoặc bắt lỗi unique index `2601`/`2627` khi callback đến đồng thời) → nếu trùng thì tăng `Payments.DuplicateCount + 1` và trả `'duplicate'`.
     - **Giao dịch thất bại (`@Success = 0`):** `INSERT` bản ghi `Kind = 'charge', Method = 'vietqr', Status = 'failed'` vào **`dbo.Payments`**.
     - **Giao dịch thành công (`@Success = 1`):**
       - `INSERT` bản ghi `Kind = 'charge', Method = 'vietqr', Status = 'success'` vào **`dbo.Payments`**.
       - `UPDATE dbo.Orders`: cộng `PaidAmount = PaidAmount + @Amount`; nếu `PaidAmount + @Amount >= Total` thì đổi `PaymentStatus = 'paid'`.
       - **Tự động hoàn tiền khi bất thường:** Nếu đơn đã ở trạng thái `cancelled` (hoặc khách chuyển thừa `paid + @Amount > total`), SP tự động gọi `dbo.sp__AutoRefund` tạo yêu cầu hoàn tiền trong **`dbo.Refunds`**.
  4. **Đồng bộ sang kho/soạn hàng (`sp_Order_MarkReady`):**
     - Với đơn trả trước VietQR qua PayOS, `sp_Order_MarkReady` (`FreshMeat_full.sql:1377`) kiểm tra `PaymentStatus = 'paid'` mới cho nhân viên hoàn tất soạn hàng.

### 5.4. Trang Chi tiết đơn `/don-hang/:id` (`Source_Storefront/src/pages/OrderDetail.jsx`)
- **Nút `Xem đơn hàng` (`VerifyPhone.submit`, dòng 22-27):** Hiện tìm bằng `findOrder(id, phone)` trong `localStorage`.
- **Nút `Hủy đơn` → `CancelModal` → Xác nhận hủy (`confirm`, dòng 81-86):** Hiện gọi `cancelOrder(order.id, text)` trong `localStorage`. DB đích `[ĐÃ CÓ SP]`: `dbo.sp_Order_Cancel` (`Orders`, `StockBatches`, `StockMovements`, `Refunds`).

---

## 6. Lịch sử cập nhật tài liệu (Changelog)

| Ngày | Phạm vi cập nhật | Ghi chú |
|---|---|---|
| `2026-12-10` | Khởi tạo tài liệu từ commit `39864c9` | Ghi nhận thực trạng: `auth` đã nối BE/DB (`sp_Staff_Login`), `orders`/`delivery`/`Source_Storefront` đang chạy mock FE, PayOS mới có SP `sp_Payment_GatewayCallback` trong DB (chưa có route BE). |
| `2026-12-10` | Triển khai & nối API màn `Home.jsx` | Thêm `Source_BE/src/modules/storefront/` (`GET /api/storefront/home`), thêm proxy & `src/lib/api.js` ở `Source_Storefront`, cập nhật `Home.jsx` và `shop.jsx` lấy dữ liệu thật từ SQL Server (giữ fallback mock & tương thích giỏ hàng `localStorage`). |
