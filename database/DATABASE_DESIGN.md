# Thiết kế Cơ sở dữ liệu — FreshFoodManagement (FMSMS · v4)

Tài liệu mô tả cấu trúc cơ sở dữ liệu tối ưu trong [FreshFoodManagement.sql](./FreshFoodManagement.sql), đáp ứng đầy đủ các chức năng cốt lõi của hệ thống **Fresh Meat Store Management System (FMSMS)** nhưng tinh gọn chỉ còn **24 bảng chuẩn hóa** để cả nhóm dễ triển khai DAO/Service/JSP.

- **Hệ quản trị CSDL:** Microsoft SQL Server (T-SQL)
- **Tên Database:** `FreshFoodManagement`
- **Phạm vi kiến trúc:** **1 cửa hàng duy nhất**, **chỉ dùng Email & Web** (không SMS/Zalo ZNS), **6 vai trò** (`ADMIN`, `MANAGER` kiêm Chủ tiệm, `STAFF` gộp POS + Kho, `SHIPPER`, `CUSTOMER`, `GUEST`).
- **Tổng số bảng:** **24 bảng cốt lõi** chia làm 5 phân hệ rõ ràng.
- **Mã hóa mật khẩu:** `PBKDF2WithHmacSHA256` (65.536 vòng lặp + salt ngẫu nhiên 16 byte), tương thích 100% với `PasswordUtil.java` và `UserDAO.java`.

---

## 1. Phạm vi 6 Vai trò (Actors / Roles)

| Vai trò | Lưu trong `dbo.Roles`? | Phạm vi trách nhiệm chính |
| :--- | :---: | :--- |
| **`ADMIN`** | Có | CRUD tài khoản đăng nhập, đặt lại mật khẩu qua Email, quản lý danh sách vai trò & quyền |
| **`MANAGER`** *(kiêm Chủ tiệm)* | Có | Cấu hình cửa hàng (`StoreSettings`), quản lý nhân viên, sản phẩm/danh mục/giá/khuyến mãi, NCC & trả phí nhập kho, duyệt điều chỉnh kho/ca/hoàn tiền/COD, khóa & thu hồi lô, báo cáo |
| **`STAFF`** *(gộp POS + Kho)* | Có | Bán hàng POS & tạm giữ hóa đơn (`HELD`), mở/bàn giao/chốt ca, nhận hàng QC & tạo lô FEFO, sơ chế lô con, báo cáo hao hụt/kiểm kê, xử lý đơn & xác nhận chênh lệch cân qua Email, in tem QR |
| **`SHIPPER`** | Có | Nhận đơn giao, cập nhật trạng thái giao kèm ảnh bằng chứng, thu tiền COD & bàn giao COD |
| **`CUSTOMER`** | Có | Đăng nhập/đăng ký bằng **Email + Mật khẩu**, View/Update Profile & Đổi mật khẩu, giỏ hàng, đặt hàng & thanh toán QR, xác nhận chênh lệch cân qua Web/Email, phản ánh đơn |
| **`GUEST`** *(Khách vãng lai)* | Không cần tài khoản `Users` | Xem danh mục/sản phẩm, quét mã QR công khai `/t/:code` & gửi phản ánh, đặt hàng online không cần đăng ký (lưu trong `Customers` với `user_id = NULL`) |

---

## 2. Sơ đồ quan hệ tổng thể (24 Bảng)

> Xem thêm sơ đồ ERD chuẩn Chen (không thuộc tính, không khóa chính): [FreshFoodManagement_ERD.drawio](./FreshFoodManagement_ERD.drawio) · [FreshFoodManagement_ERD.png](./FreshFoodManagement_ERD.png) · [FreshFoodManagement_ERD.svg](./FreshFoodManagement_ERD.svg)

```mermaid
erDiagram
    Roles ||--o{ Users : "phan quyen"
    Users ||--o{ PasswordResetTokens : "dat lai MK"
    Users ||--o| StoreSettings : "cau hinh"

    Categories ||--o{ Categories : "danh muc con"
    Categories ||--o{ Products : "phan loai"
    Products ||--o{ PriceHistory : "lich su gia"
    Products ||--o{ Promotions : "ap dung KM"

    Suppliers ||--o{ PurchaseOrders : "dat hang"
    PurchaseOrders ||--o{ PurchaseOrderItems : "chi tiet PO"
    Products ||--o{ PurchaseOrderItems : "san pham dat"
    Suppliers ||--o{ GoodsReceipts : "giao hang"
    PurchaseOrders ||--o{ GoodsReceipts : "phieu nhan QC"
    GoodsReceipts ||--o{ ProductBatches : "tao lo nhap"
    Products ||--o{ ProductBatches : "ton theo lo"
    ProductBatches ||--o{ ProductBatches : "so che lo con"
    ProductBatches ||--o{ StockAdjustments : "hao hut / kiem ke / tra NCC"

    Users ||--o| Customers : "tai khoan khach"
    Customers ||--o{ CartItems : "gio hang"
    Products ||--o{ CartItems : "mon trong gio"
    Users ||--o{ ShiftReports : "mo va chot ca"
    ShiftReports ||--o{ Orders : "don trong ca"
    Customers ||--o{ Orders : "dat hang"
    Promotions ||--o{ Orders : "ap dung ma"
    Orders ||--o{ OrderItems : "chi tiet don"
    Products ||--o{ OrderItems : "san pham ban"
    ProductBatches ||--o{ OrderItems : "xuat lo FEFO"

    Orders ||--o{ Payments : "thanh toan / hoan tien"
    Payments ||--o{ Payments : "hoan tu giao dich goc"
    Orders ||--o| Deliveries : "giao hang COD"
    ProductBatches ||--o{ QrLabels : "tem QR lo / goi"
    OrderItems ||--o{ QrLabels : "dan tem goi"
    ProductBatches ||--o{ Recalls : "thu hoi lo"
    Orders ||--o{ Feedback : "phan anh don"
    ProductBatches ||--o{ Feedback : "phan anh QR"
```

---

## 3. Chi tiết 24 Bảng theo 5 Phân hệ

### Nhóm 1: Tài khoản, Phân quyền & Cửa hàng (4 bảng)
1. **`dbo.Roles`** — 5 vai trò đăng nhập (`ADMIN`, `MANAGER`, `STAFF`, `SHIPPER`, `CUSTOMER`) kèm `permissions_json` lưu gọn quyền hạn từng vai trò.
2. **`dbo.Users`** — Tài khoản đăng nhập (`email UNIQUE`, `password_hash`, `full_name`, `phone` Filtered `UNIQUE`, `address`, `avatar_url`, `role_id`, `account_status`, `is_active`, `hired_date`, `created_at`, `updated_at`, `last_login_at`).
3. **`dbo.PasswordResetTokens`** — Mã đặt lại mật khẩu qua Email có thời hạn (`token_hash UNIQUE`, `expires_at`, `used_at`).
4. **`dbo.StoreSettings`** — Bảng đơn dòng (`CHECK (setting_id = 1)`) lưu thông tin cửa hàng, giờ mở cửa, vùng giao, khung giờ, danh sách quầy POS và ngưỡng chính sách (`weight_tolerance_percent`, `auto_approve_shift_diff`).

### Nhóm 2: Danh mục, Sản phẩm & Khuyến mãi (4 bảng)
5. **`dbo.Categories`** — Cây danh mục 2 cấp (`parent_id` tự tham chiếu, `slug UNIQUE`).
6. **`dbo.Products`** — Sản phẩm bán theo cân (`WEIGHT`) hoặc quy cách (`UNIT`), giá bán lẻ/sỉ/vốn, thông số trọng lượng online và `processing_options_json` (Thái lát, Xay, Chặt miếng...).
7. **`dbo.PriceHistory`** — Lịch sử sửa giá bán (`old_price`, `new_price`, `effective_from`, `reason`, `changed_by`).
8. **`dbo.Promotions`** — Mã giảm giá (`coupon_code` Filtered `UNIQUE`), combo, miễn ship, giảm hàng gần hạn (`promo_type`, `discount_type`, `applicable_channels`).

### Nhóm 3: Nhà cung cấp, Nhập kho, Lô thịt FEFO & Điều chỉnh kho (6 bảng)
9. **`dbo.Suppliers`** — Hồ sơ NCC, hạn thanh toán, chứng nhận và đánh giá.
10. **`dbo.PurchaseOrders`** — Đơn đặt hàng NCC (`po_code UNIQUE`, `po_status`).
11. **`dbo.PurchaseOrderItems`** — Chi tiết sản phẩm đặt vs thực nhận trong PO.
12. **`dbo.GoodsReceipts`** — Phiếu nhận hàng, **4 tiêu chí kiểm tra QC** (`qc_passed` tự tính `PERSISTED`) và trạng thái **Manager thanh toán công nợ nhập kho** (`paid_amount`, `payment_status`, `paid_by_manager_id`).
13. **`dbo.ProductBatches`** — Lõi tồn kho FEFO (`batch_code UNIQUE`, `source_type = 'IMPORT'|'PROCESSING'`, `parent_batch_id` tự tham chiếu truy vết lô cha–con sơ chế, `remaining_quantity`, `reserved_quantity`, `expiry_date`, `certificate_url`, `is_cert_public_qr`, `batch_status`).
14. **`dbo.StockAdjustments`** — Bảng điều chỉnh kho thống nhất có Manager duyệt cho 3 nghiệp vụ: Hao hụt/hủy (`WASTE`), Kiểm kê kho (`AUDIT`), và Trả hàng NCC (`SUPPLIER_RETURN`).

### Nhóm 4: Khách hàng, Giỏ hàng, Ca bán hàng & Đơn hàng (5 bảng)
15. **`dbo.Customers`** — Hồ sơ khách hàng (`phone UNIQUE`, `user_id` Filtered `UNIQUE` cho phép `NULL` với `GUEST`, phân nhóm `NEW`/`REGULAR`/`WHOLESALE`, sở thích sơ chế/đóng gói).
16. **`dbo.CartItems`** — Giỏ hàng online trực tiếp theo khách & sản phẩm kèm tùy chọn sơ chế.
17. **`dbo.ShiftReports`** — Mở ca, bàn giao, chốt ca & Manager đối soát doanh thu (`expected_cash` & `cash_discrepancy` tự tính `PERSISTED` chống khai sai tiền mặt).
18. **`dbo.Orders`** — Đơn hàng tập trung 4 kênh (`POS`, `ONLINE`, `PHONE`, `STAFF_CREATED`), hỗ trợ tạm giữ hóa đơn (`order_status = 'HELD'`), 3 trạng thái tách biệt (`order_status`, `payment_status`, `delivery_status`) và xác nhận chênh lệch cân qua Email (`weight_confirm_status`).
19. **`dbo.OrderItems`** — Chi tiết dòng đơn gắn `product_id` và `batch_id` (xuất theo lô FEFO), tách `ordered_quantity` vs `actual_quantity` và tự tính `line_total`.

### Nhóm 5: Thanh toán & Hoàn tiền, Giao hàng COD, Tem QR, Thu hồi & Phản ánh (5 bảng)
20. **`dbo.Payments`** — Thanh toán đa phương thức (`CASH`, `VIETQR`, `BANK_TRANSFER`, `CARD`, `EWALLET`, `COD`) + chống trùng webhook (`gateway_txn_id` Filtered `UNIQUE`) và lưu luôn giao dịch hoàn tiền (`transaction_type = 'REFUND'`, `parent_payment_id` trỏ giao dịch gốc).
21. **`dbo.Deliveries`** — Điều phối shipper 1-1 với đơn, tiến độ giao, ảnh bằng chứng, thu tiền COD & xác nhận bàn giao COD cho Manager (`cod_handover_status`, `cod_received_by`).
22. **`dbo.QrLabels`** — Tem QR theo lô (`LOT`) hoặc gói (`PACK`), theo dõi số lần in (`print_count`), lượt quét công khai (`scan_count`) và trạng thái vô hiệu (`is_voided`).
23. **`dbo.Recalls`** — Khởi tạo & đóng vụ thu hồi lô (`batch_id`), bật cảnh báo đỏ trên trang QR `/t/:code`.
24. **`dbo.Feedback`** — Phản ánh khách hàng từ trang QR công khai (`QR_PAGE`) hoặc đơn hàng (`ONLINE_ORDER`).

---

## 4. Tài khoản mẫu sẵn có trong Database

Tất cả mật khẩu đều đã mã hóa bằng `PBKDF2WithHmacSHA256` (khớp `PasswordUtil.verify(...)`):

| Role (`role_code`) | Email đăng nhập | Mật khẩu gốc (test) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@gmail.com` | `Admin@123` | Quản trị tài khoản & vai trò |
| `MANAGER` | `manager@gmail.com` | `Manager@123` | Kiêm Chủ tiệm (giá, NCC, ca, đối soát, báo cáo) |
| `STAFF` | `staff@gmail.com` | `Staff@123` | Gộp bán hàng POS + kho FEFO, sơ chế, soạn đơn, tem QR |
| `SHIPPER` | `shipper@gmail.com` | `Shipper@123` | Giao hàng & bàn giao COD |
| `CUSTOMER` | `customer@gmail.com` | `Customer@123` | Khách hàng đã đăng ký tài khoản |
| *(GUEST)* | *(Không cần đăng nhập)* | — | Mẫu sẵn trong `Customers` (`0988777666`, `user_id = NULL`) |
