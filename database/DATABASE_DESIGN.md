# Thiết kế Cơ sở dữ liệu — FreshFoodManagement (FMSMS)

Tài liệu mô tả chi tiết cấu trúc, mối quan hệ và ý nghĩa từng bảng, từng thuộc tính trong file [FreshFoodManagement.sql](./FreshFoodManagement.sql) dành cho hệ thống **Fresh Meat Store Management System (FMSMS)**.

- **Hệ quản trị CSDL:** Microsoft SQL Server (T-SQL)
- **Tên Database:** `FreshFoodManagement`
- **Tổng số bảng:** 17 bảng (chuẩn hóa 3NF, dễ mở rộng cho các giai đoạn sau)
- **Mã hóa mật khẩu:** `PBKDF2WithHmacSHA256` (65.536 vòng lặp + salt ngẫu nhiên 16 byte), tương thích trực tiếp với `com.freshfood.util.PasswordUtil`.

---

## 1. Sơ đồ quan hệ tổng thể (ERD)

```mermaid
erDiagram
    Roles ||--o{ Users : "phan quyen"
    Users ||--o{ PasswordResetTokens : "yeu cau reset"

    Categories ||--o{ Products : "phan loai"
    Suppliers ||--o{ ImportReceipts : "cung cap"
    Users ||--o{ ImportReceipts : "nhap kho / thanh toan"
    ImportReceipts ||--o{ ProductBatches : "chua cac lo"
    Products ||--o{ ProductBatches : "ton theo lo"

    Users ||--o{ InventoryAudits : "kiem ke / duyet"
    InventoryAudits ||--o{ InventoryAuditItems : "chi tiet"
    ProductBatches ||--o{ InventoryAuditItems : "doi chieu lo"

    Users ||--o| Carts : "so huu"
    Carts ||--o{ CartItems : "chua"
    Products ||--o{ CartItems : "san pham"

    Users ||--o{ ShiftReports : "chot ca / doi soat"
    Users ||--o{ Orders : "dat hang / ban hang"
    ShiftReports ||--o{ Orders : "ghi nhan doanh thu ca"
    Orders ||--o{ OrderItems : "chi tiet don"
    Products ||--o{ OrderItems : "san pham mua"
    ProductBatches ||--o{ OrderItems : "xuat tu lo"
    Orders ||--o{ Payments : "thanh toan"
    Orders ||--o| Deliveries : "giao hang"
    Users ||--o{ Deliveries : "shipper phu trach"
```

---

## 2. Phân bổ 6 Vai trò (Roles) theo bảng nghiệp vụ

| `role_code` | Tên vai trò | Nghiệp vụ chính | Các bảng tác động chính |
| :--- | :--- | :--- | :--- |
| `ADMIN` | Quản trị viên | CRUD tài khoản, khóa/mở tài khoản, phân quyền | `Roles`, `Users`, `PasswordResetTokens` |
| `MANAGER` | Quản lý cửa hàng | Nắm giữ thu nhập, trả phí nhập kho, đối soát doanh thu chốt ca tránh khai sai, duyệt kiểm kê kho | `ImportReceipts`, `ShiftReports`, `InventoryAudits` |
| `STAFF` | Nhân viên bán hàng | Bán hàng tại quầy (POS), thanh toán, kiểm kê tiền két, chốt ca | `Orders`, `OrderItems`, `Payments`, `ShiftReports` |
| `WAREHOUSE_STAFF` | Nhân viên quản lý kho | Nhập kho, xác nhận số lượng theo lô, quản lý hạn sử dụng & kiểm kê tồn kho | `Categories`, `Products`, `Suppliers`, `ImportReceipts`, `ProductBatches`, `InventoryAudits`, `InventoryAuditItems` |
| `SHIPPER` | Nhân viên giao hàng | Nhận đơn hàng online và xác nhận trạng thái giao hàng | `Deliveries`, `Orders` |
| `CUSTOMER` | Khách hàng | Đăng ký/đăng nhập, xem/sửa hồ sơ, thêm giỏ hàng, đặt mua và thanh toán quét mã QR | `Users`, `Carts`, `CartItems`, `Orders`, `OrderItems`, `Payments` |

---

## 3. Chi tiết từng bảng và thuộc tính

### NHÓM 1: TÀI KHOẢN & PHÂN QUYỀN

#### 3.1 Bảng `dbo.Roles`
Lưu danh sách cố định các vai trò trong hệ thống để phân quyền tập trung (RBAC), tránh lưu chuỗi vai trò trùng lặp trong bảng `Users`.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `role_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính tự tăng của vai trò |
| `role_code` | `VARCHAR(30)` | `NOT NULL`, `UNIQUE` | Mã vai trò chuẩn dùng để kiểm tra phân quyền trong code Java (`ADMIN`, `MANAGER`, `STAFF`, `WAREHOUSE_STAFF`, `SHIPPER`, `CUSTOMER`) |
| `role_name` | `NVARCHAR(100)` | `NOT NULL` | Tên vai trò hiển thị tiếng Việt trên giao diện |
| `description` | `NVARCHAR(255)` | `NULL` | Mô tả ngắn phạm vi quyền hạn của vai trò |

---

#### 3.2 Bảng `dbo.Users`
Lưu toàn bộ tài khoản người dùng (từ Admin đến Customer), phục vụ Đăng nhập bằng Email, Đăng ký, View/Update Profile, Đổi mật khẩu và Admin quản lý tài khoản.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `user_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính định danh duy nhất người dùng |
| `email` | `VARCHAR(100)` | `NOT NULL`, `UNIQUE`, `CHECK (không rỗng)` | Địa chỉ email dùng làm tài khoản đăng nhập, tuyệt đối không trùng nhau |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Chuỗi mật khẩu đã mã hóa (`PBKDF2WithHmacSHA256`), không bao giờ lưu mật khẩu gốc |
| `full_name` | `NVARCHAR(100)` | `NOT NULL`, `CHECK (không rỗng)` | Họ và tên đầy đủ (ghép từ `Họ + Đệm + Tên` lúc đăng ký; hiển thị/chỉnh sửa trong Profile) |
| `phone` | `VARCHAR(20)` | `NULL`, **Filtered `UNIQUE` Index** (`WHERE phone IS NOT NULL`) | Số điện thoại liên hệ. Cho phép `NULL` lúc đăng ký chưa nhập, nhưng hễ đã nhập trong Profile thì tuyệt đối không được trùng giữa các tài khoản |
| `address` | `NVARCHAR(255)` | `NULL` | Địa chỉ mặc định của người dùng (hiển thị ở Profile và gợi ý địa chỉ giao hàng) |
| `avatar_url` | `VARCHAR(255)` | `NULL` | Đường dẫn ảnh đại diện hiển thị ở màn hình Profile |
| `role_id` | `INT` | `NOT NULL`, `FK → Roles(role_id)` | Vai trò hiện tại của tài khoản (mặc định `CUSTOMER` khi tự đăng ký; Admin thay đổi để phân quyền) |
| `is_active` | `BIT` | `NOT NULL`, `DEFAULT 1` | Trạng thái hoạt động (`1`: đang mở, `0`: bị Admin khóa, không cho đăng nhập) |
| `created_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm tạo tài khoản |
| `updated_at` | `DATETIME2(0)` | `NULL` | Thời điểm cập nhật thông tin tài khoản/hồ sơ gần nhất |
| `last_login_at` | `DATETIME2(0)` | `NULL` | Thời điểm đăng nhập gần nhất |

---

#### 3.3 Bảng `dbo.PasswordResetTokens`
Lưu mã xác thực/token đặt lại mật khẩu cho chức năng **Forgot Password** và **Reset Password**, đảm bảo token có hạn sử dụng và chỉ dùng được một lần.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `token_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính tự tăng |
| `user_id` | `INT` | `NOT NULL`, `FK → Users(user_id) ON DELETE CASCADE` | Tài khoản yêu cầu khôi phục mật khẩu |
| `token_hash` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Giá trị mã OTP/token đã được hash để tránh lộ token nếu đọc trực tiếp DB |
| `expires_at` | `DATETIME2(0)` | `NOT NULL` | Thời điểm hết hạn của token (ví dụ sau 15 phút kể từ lúc tạo) |
| `used_at` | `DATETIME2(0)` | `NULL` | Thời điểm token đã được sử dụng; khác `NULL` nghĩa là token đã vô hiệu hóa |
| `created_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm phát sinh yêu cầu quên mật khẩu |

---

### NHÓM 2: SẢN PHẨM, NHÀ CUNG CẤP, NHẬP KHO THEO LÔ & KIỂM KÊ

#### 3.4 Bảng `dbo.Categories`
Phân loại các nhóm sản phẩm thịt tươi sống để khách hàng lọc và cửa hàng quản lý danh mục.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `category_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính danh mục |
| `category_name` | `NVARCHAR(100)` | `NOT NULL`, `UNIQUE` | Tên danh mục (vd: `Thịt lợn mát`, `Thịt bò tươi`, `Thịt gia cầm`) |
| `description` | `NVARCHAR(255)` | `NULL` | Mô tả danh mục |
| `is_active` | `BIT` | `NOT NULL`, `DEFAULT 1` | Ẩn/hiện danh mục (`1`: đang kinh doanh, `0`: ngừng bán) |
| `created_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm tạo danh mục |

---

#### 3.5 Bảng `dbo.Products`
Danh mục các mặt hàng thịt tươi sống đang bán tại cửa hàng (bán theo `kg`, `khay`, `gói`...).

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `product_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính sản phẩm |
| `category_id` | `INT` | `NOT NULL`, `FK → Categories(category_id)` | Thuộc danh mục sản phẩm nào |
| `sku` | `VARCHAR(40)` | `NOT NULL`, `UNIQUE` | Mã sản phẩm nội bộ (vd: `PORK-BC-01`, `BEEF-TN-01`) |
| `product_name` | `NVARCHAR(150)` | `NOT NULL` | Tên sản phẩm hiển thị bán hàng |
| `unit` | `NVARCHAR(30)` | `NOT NULL`, `DEFAULT N'kg'` | Đơn vị tính (`kg`, `khay`, `gói`...) |
| `unit_price` | `DECIMAL(18,2)` | `NOT NULL`, `CHECK (>= 0)` | Giá bán niêm yết trên 1 đơn vị tính (VNĐ) |
| `image_url` | `VARCHAR(255)` | `NULL` | Đường dẫn ảnh sản phẩm |
| `description` | `NVARCHAR(500)` | `NULL` | Mô tả chi tiết sản phẩm, cách bảo quản/chế biến |
| `is_active` | `BIT` | `NOT NULL`, `DEFAULT 1` | Trạng thái đang bán (`1`) hoặc tạm ngưng (`0`) |
| `created_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Ngày tạo sản phẩm |
| `updated_at` | `DATETIME2(0)` | `NULL` | Ngày cập nhật giá/thông tin gần nhất |

---

#### 3.6 Bảng `dbo.Suppliers`
Lưu thông tin các nhà cung cấp thịt / trang trại / lò mổ để nhập hàng và thanh toán công nợ nhập kho.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `supplier_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính nhà cung cấp |
| `supplier_name` | `NVARCHAR(150)` | `NOT NULL` | Tên công ty / nhà cung cấp |
| `contact_name` | `NVARCHAR(100)` | `NULL` | Tên người đầu mối liên hệ |
| `phone` | `VARCHAR(20)` | `NULL` | Số điện thoại liên hệ |
| `email` | `VARCHAR(100)` | `NULL` | Email nhận hóa đơn / đối chiếu |
| `address` | `NVARCHAR(255)` | `NULL` | Địa chỉ nhà cung cấp |
| `is_active` | `BIT` | `NOT NULL`, `DEFAULT 1` | Trạng thái còn hợp tác (`1`) hay đã ngừng (`0`) |
| `created_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Ngày thêm nhà cung cấp |

---

#### 3.7 Bảng `dbo.ImportReceipts`
Phiếu nhập kho — cầu nối giữa **Warehouse Staff** (lập phiếu & xác nhận đủ số lượng lô hàng nhập) và **Manager** (chịu trách nhiệm trả phí nhập kho).

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `receipt_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính phiếu nhập kho |
| `receipt_code` | `VARCHAR(30)` | `NOT NULL`, `UNIQUE` | Mã phiếu nhập dễ tra cứu (vd: `PN-20261203-001`) |
| `supplier_id` | `INT` | `NOT NULL`, `FK → Suppliers(supplier_id)` | Nhà cung cấp của đợt nhập hàng |
| `warehouse_staff_id` | `INT` | `NOT NULL`, `FK → Users(user_id)` | Nhân viên kho tạo và xác nhận nhận hàng |
| `import_date` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm nhập kho |
| `total_cost` | `DECIMAL(18,2)` | `NOT NULL`, `DEFAULT 0`, `CHECK (>= 0)` | Tổng chi phí nhập kho cần trả cho nhà cung cấp |
| `receipt_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('DRAFT','CONFIRMED','CANCELLED')` | Trạng thái phiếu nhập (`DRAFT`: nháp, `CONFIRMED`: kho đã xác nhận đủ số lượng, `CANCELLED`: hủy) |
| `payment_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('UNPAID','PAID')` | Trạng thái thanh toán phí nhập kho (`UNPAID`: chờ Manager trả, `PAID`: Manager đã trả) |
| `paid_by_manager_id` | `INT` | `NULL`, `FK → Users(user_id)` | Manager xác nhận đã thanh toán tiền nhập hàng |
| `paid_at` | `DATETIME2(0)` | `NULL` | Thời điểm Manager thanh toán phí nhập kho |
| `note` | `NVARCHAR(500)` | `NULL` | Ghi chú nhận hàng / thanh toán |

---

#### 3.8 Bảng `dbo.ProductBatches`
Quản lý tồn kho chi tiết theo **từng lô thịt** (đặc thù của thực phẩm tươi sống: mỗi lô có ngày giết mổ, hạn sử dụng, giá vốn và mã QR kiểm dịch thú y riêng).

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `batch_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính lô hàng |
| `batch_code` | `VARCHAR(40)` | `NOT NULL`, `UNIQUE` | Mã định danh lô hàng (vd: `LOT-PORK-20261203-01`) |
| `receipt_id` | `INT` | `NOT NULL`, `FK → ImportReceipts(receipt_id)` | Thuộc phiếu nhập kho nào |
| `product_id` | `INT` | `NOT NULL`, `FK → Products(product_id)` | Mặt hàng thuộc lô này |
| `import_quantity` | `DECIMAL(10,3)` | `NOT NULL`, `CHECK (> 0)` | Số lượng / khối lượng nhập ban đầu (hỗ trợ lẻ tới gram, vd `12.500 kg`) |
| `remaining_quantity` | `DECIMAL(10,3)` | `NOT NULL`, `CHECK (>= 0)` | Số lượng / khối lượng còn tồn trong lô (giảm dần khi bán hoặc hủy) |
| `import_unit_cost` | `DECIMAL(18,2)` | `NOT NULL`, `CHECK (>= 0)` | Giá vốn nhập của 1 đơn vị trong lô này |
| `manufacture_date` | `DATE` | `NOT NULL` | Ngày giết mổ / đóng gói của lô thịt |
| `expiry_date` | `DATE` | `NOT NULL`, `CHECK (expiry_date >= manufacture_date)` | Hạn sử dụng của lô (phục vụ xuất kho FEFO — lô hết hạn trước bán trước) |
| `quarantine_qr_code` | `VARCHAR(255)` | `NULL` | Mã QR / mã giấy chứng nhận kiểm dịch thú y để truy xuất nguồn gốc |
| `batch_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('ACTIVE','DEPLETED','EXPIRED','DISPOSED')` | Trạng thái lô (`ACTIVE`: còn bán, `DEPLETED`: đã bán hết, `EXPIRED`: hết hạn, `DISPOSED`: đã tiêu hủy) |
| `created_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm ghi nhận lô vào hệ thống |

---

#### 3.9 Bảng `dbo.InventoryAudits`
Phiếu kiểm kê kho định kỳ hoặc đột xuất do **Warehouse Staff** thực hiện để đối chiếu tồn thực tế trong tủ mát với số liệu sổ sách.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `audit_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính phiếu kiểm kê |
| `audit_code` | `VARCHAR(30)` | `NOT NULL`, `UNIQUE` | Mã phiếu kiểm kê (vd: `KK-20261203-001`) |
| `warehouse_staff_id` | `INT` | `NOT NULL`, `FK → Users(user_id)` | Nhân viên kho thực hiện kiểm kê |
| `audit_date` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm kiểm kê |
| `audit_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('IN_PROGRESS','COMPLETED','APPROVED')` | Trạng thái phiếu (`IN_PROGRESS`: đang kiểm, `COMPLETED`: đã nộp, `APPROVED`: Manager đã duyệt) |
| `reviewed_by_manager_id` | `INT` | `NULL`, `FK → Users(user_id)` | Manager xem xét và duyệt chênh lệch hao hụt (nếu có) |
| `reviewed_at` | `DATETIME2(0)` | `NULL` | Thời điểm Manager duyệt phiếu kiểm kê |
| `note` | `NVARCHAR(500)` | `NULL` | Ghi chú chung về đợt kiểm kê |

---

#### 3.10 Bảng `dbo.InventoryAuditItems`
Chi tiết từng lô hàng được cân/đếm trong một phiếu kiểm kê kho.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `audit_item_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính dòng kiểm kê |
| `audit_id` | `INT` | `NOT NULL`, `FK → InventoryAudits(audit_id) ON DELETE CASCADE` | Thuộc phiếu kiểm kê nào |
| `batch_id` | `INT` | `NOT NULL`, `FK → ProductBatches(batch_id)` | Lô hàng được kiểm kê (mỗi lô chỉ xuất hiện 1 lần trong 1 phiếu nhờ `UNIQUE (audit_id, batch_id)`) |
| `system_quantity` | `DECIMAL(10,3)` | `NOT NULL`, `CHECK (>= 0)` | Số lượng tồn ghi nhận trên hệ thống tại thời điểm kiểm kê |
| `actual_quantity` | `DECIMAL(10,3)` | `NOT NULL`, `CHECK (>= 0)` | Số lượng thực tế nhân viên kho cân/đếm được |
| `discrepancy_quantity` | `COMPUTED PERSISTED` | `actual_quantity - system_quantity` | **Cột tự tính:** chênh lệch (`0`: khớp, `< 0`: thiếu/hao hụt, `> 0`: thừa) |
| `reason` | `NVARCHAR(255)` | `NULL` | Giải trình lý do chênh lệch (vd: hao hụt rỉ nước, hư hỏng, cận date...) |

---

### NHÓM 3: GIỎ HÀNG, CHỐT CA & ĐỐI SOÁT DOANH THU, ĐƠN HÀNG, THANH TOÁN QR & GIAO HÀNG

#### 3.11 Bảng `dbo.Carts`
Lưu giỏ hàng hiện tại của từng **Customer** (mỗi khách hàng có duy nhất 1 giỏ hàng).

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `cart_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính giỏ hàng |
| `customer_id` | `INT` | `NOT NULL`, `UNIQUE`, `FK → Users(user_id)` | Chủ sở hữu giỏ hàng |
| `updated_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Lần thay đổi giỏ hàng gần nhất |

---

#### 3.12 Bảng `dbo.CartItems`
Danh sách từng sản phẩm và số lượng/khối lượng nằm trong giỏ hàng của khách.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `cart_item_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính dòng sản phẩm trong giỏ |
| `cart_id` | `INT` | `NOT NULL`, `FK → Carts(cart_id) ON DELETE CASCADE` | Thuộc giỏ hàng nào |
| `product_id` | `INT` | `NOT NULL`, `FK → Products(product_id)` | Sản phẩm được thêm vào giỏ (`UNIQUE (cart_id, product_id)` để gộp số lượng khi thêm trùng món) |
| `quantity` | `DECIMAL(10,3)` | `NOT NULL`, `CHECK (> 0)` | Số lượng / khối lượng muốn mua (vd: `0.500 kg`, `1.500 kg`) |
| `added_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm thêm vào giỏ |

---

#### 3.13 Bảng `dbo.ShiftReports`
Phục vụ **Staff** mở ca, kiểm kê tiền, chốt ca và **Manager** đối soát doanh thu thực tế so với dữ liệu hệ thống để phát hiện sai lệch hoặc gian lận.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `shift_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính ca làm việc |
| `shift_code` | `VARCHAR(30)` | `NOT NULL`, `UNIQUE` | Mã ca làm việc (vd: `CA-20261203-SANG`) |
| `staff_id` | `INT` | `NOT NULL`, `FK → Users(user_id)` | Nhân viên đứng quầy và chốt ca |
| `opened_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm bắt đầu ca |
| `closed_at` | `DATETIME2(0)` | `NULL` | Thời điểm Staff bấm chốt ca (`NULL` khi ca đang mở) |
| `opening_cash` | `DECIMAL(18,2)` | `NOT NULL`, `DEFAULT 0`, `CHECK (>= 0)` | Số tiền lẻ trong két bàn giao đầu ca |
| `system_cash_revenue` | `DECIMAL(18,2)` | `NOT NULL`, `DEFAULT 0`, `CHECK (>= 0)` | Tổng doanh thu **tiền mặt** hệ thống tự tổng hợp từ các đơn đã thanh toán trong ca |
| `system_qr_revenue` | `DECIMAL(18,2)` | `NOT NULL`, `DEFAULT 0`, `CHECK (>= 0)` | Tổng doanh thu **quét QR** hệ thống ghi nhận trong ca |
| `declared_cash` | `DECIMAL(18,2)` | `NULL`, `CHECK (>= 0)` | Tổng tiền mặt thực tế trong két mà Staff đếm và khai báo khi chốt ca |
| `actual_verified_cash` | `DECIMAL(18,2)` | `NULL`, `CHECK (>= 0)` | Số tiền mặt Manager trực tiếp kiểm đếm lại khi đối soát |
| `cash_discrepancy` | `COMPUTED PERSISTED` | `declared_cash - (opening_cash + system_cash_revenue)` | **Cột tự tính:** chênh lệch giữa tiền Staff khai báo và tiền lý thuyết hệ thống (`0`: khớp, `< 0`: hụt két, `> 0`: dư két; `NULL` khi chưa chốt ca) |
| `reconciliation_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('OPEN','SUBMITTED','MATCHED','DISCREPANCY','RESOLVED')` | Trạng thái đối soát (`OPEN`: đang mở ca, `SUBMITTED`: Staff đã chốt chờ duyệt, `MATCHED`: khớp, `DISCREPANCY`: phát hiện lệch doanh thu, `RESOLVED`: đã xử lý xong) |
| `reconciled_by_manager_id` | `INT` | `NULL`, `FK → Users(user_id)` | Manager thực hiện đối soát doanh thu |
| `reconciled_at` | `DATETIME2(0)` | `NULL` | Thời điểm Manager hoàn tất đối soát |
| `staff_note` | `NVARCHAR(500)` | `NULL` | Ghi chú giải trình của Staff khi chốt ca |
| `manager_note` | `NVARCHAR(500)` | `NULL` | Kết luận đối soát của Manager |

---

#### 3.14 Bảng `dbo.Orders`
Lưu đơn hàng dùng chung cho cả 2 kênh: **Customer mua Online** (`order_type = 'ONLINE'`) và **Staff bán trực tiếp tại quầy POS** (`order_type = 'POS'`).

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `order_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính đơn hàng |
| `order_code` | `VARCHAR(30)` | `NOT NULL`, `UNIQUE` | Mã đơn hàng hiển thị cho khách & đối chiếu chuyển khoản QR (vd: `ORD-20261203-001`) |
| `customer_id` | `INT` | `NULL`, `FK → Users(user_id)` | Khách hàng đặt mua (`NULL` nếu khách vãng lai mua tại quầy POS không đăng nhập) |
| `staff_id` | `INT` | `NULL`, `FK → Users(user_id)` | Nhân viên bán hàng tạo/xử lý đơn |
| `shift_id` | `INT` | `NULL`, `FK → ShiftReports(shift_id)` | Gắn đơn hàng vào ca làm việc tương ứng để tổng hợp doanh thu chốt ca |
| `order_type` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('ONLINE','POS')` | Kênh bán (`ONLINE`: khách đặt trên web, `POS`: bán trực tiếp tại quầy) |
| `total_amount` | `DECIMAL(18,2)` | `NOT NULL`, `DEFAULT 0`, `CHECK (>= 0)` | Tổng giá trị đơn hàng (VNĐ) |
| `order_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('PENDING','CONFIRMED','PREPARING','SHIPPING','COMPLETED','CANCELLED')` | Trạng thái vòng đời đơn hàng |
| `receiver_name` | `NVARCHAR(100)` | `NULL` | Tên người nhận hàng |
| `receiver_phone` | `VARCHAR(20)` | `NULL` | SĐT người nhận hàng (Shipper dùng để gọi khi giao) |
| `shipping_address` | `NVARCHAR(255)` | `NULL` | Địa chỉ giao hàng (đối với đơn `ONLINE`) |
| `note` | `NVARCHAR(500)` | `NULL` | Ghi chú của khách (vd: thái lát mỏng, giao giờ hành chính...) |
| `created_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm đặt đơn |
| `updated_at` | `DATETIME2(0)` | `NULL` | Thời điểm cập nhật trạng thái gần nhất |

---

#### 3.15 Bảng `dbo.OrderItems`
Chi tiết từng sản phẩm nằm trong đơn hàng, có liên kết tới lô thịt (`batch_id`) để trừ tồn kho và truy xuất nguồn gốc.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `order_item_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính dòng chi tiết đơn hàng |
| `order_id` | `INT` | `NOT NULL`, `FK → Orders(order_id) ON DELETE CASCADE` | Thuộc đơn hàng nào |
| `product_id` | `INT` | `NOT NULL`, `FK → Products(product_id)` | Mặt hàng khách mua |
| `batch_id` | `INT` | `NULL`, `FK → ProductBatches(batch_id)` | Lô hàng xuất bán cho dòng đơn này (dùng để trừ `remaining_quantity` và truy xuất mã QR kiểm dịch) |
| `quantity` | `DECIMAL(10,3)` | `NOT NULL`, `CHECK (> 0)` | Số lượng / khối lượng mua |
| `unit_price` | `DECIMAL(18,2)` | `NOT NULL`, `CHECK (>= 0)` | Đơn giá chốt tại thời điểm mua (để sau này giá sản phẩm đổi không làm sai lịch sử hóa đơn cũ) |
| `line_total` | `COMPUTED PERSISTED` | `CAST(quantity * unit_price AS DECIMAL(18,2))` | **Cột tự tính:** thành tiền của dòng hàng |

---

#### 3.16 Bảng `dbo.Payments`
Ghi nhận giao dịch thanh toán của đơn hàng — hỗ trợ **Customer quét mã QR** (`QR_TRANSFER`) và **Staff thu tiền mặt / QR tại quầy** (`CASH` / `QR_TRANSFER`).

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `payment_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính giao dịch thanh toán |
| `order_id` | `INT` | `NOT NULL`, `FK → Orders(order_id)` | Đơn hàng được thanh toán |
| `payment_method` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('QR_TRANSFER','CASH')` | Phương thức thanh toán (`QR_TRANSFER`: quét mã QR chuyển khoản, `CASH`: tiền mặt tại quầy) |
| `amount` | `DECIMAL(18,2)` | `NOT NULL`, `CHECK (>= 0)` | Số tiền thanh toán (VNĐ) |
| `payment_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('PENDING','PAID','FAILED','REFUNDED')` | Trạng thái giao dịch (`PENDING`: chờ quét QR, `PAID`: đã thanh toán, `FAILED`: thất bại, `REFUNDED`: đã hoàn tiền) |
| `qr_reference` | `VARCHAR(100)` | `NULL` | Mã nội dung chuyển khoản nhúng trong mã QR (vd: `FFM-ORD-20261203-001`) để tự động khớp đơn |
| `transaction_code` | `VARCHAR(100)` | `NULL` | Mã giao dịch ngân hàng / cổng thanh toán trả về khi chuyển khoản thành công |
| `paid_at` | `DATETIME2(0)` | `NULL` | Thời điểm thanh toán thành công |
| `confirmed_by_user_id` | `INT` | `NULL`, `FK → Users(user_id)` | Nhân viên xác nhận thu tiền (dùng cho thanh toán tiền mặt hoặc xác nhận thủ công) |
| `created_at` | `DATETIME2(0)` | `NOT NULL`, `DEFAULT SYSDATETIME()` | Thời điểm tạo yêu cầu thanh toán |

---

#### 3.17 Bảng `dbo.Deliveries`
Theo dõi tiến trình vận chuyển và xác nhận giao hàng của **Shipper** cho từng đơn đặt hàng online.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa & Cách dùng |
| :--- | :--- | :--- | :--- |
| `delivery_id` | `INT IDENTITY(1,1)` | `PK` | Khóa chính phiếu giao hàng |
| `order_id` | `INT` | `NOT NULL`, `UNIQUE`, `FK → Orders(order_id)` | Liên kết 1-1 với đơn hàng online cần giao |
| `shipper_id` | `INT` | `NULL`, `FK → Users(user_id)` | Tài khoản Shipper nhận giao đơn hàng |
| `delivery_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK ('PENDING','ASSIGNED','DELIVERING','DELIVERED','FAILED')` | Trạng thái giao hàng (`PENDING`: chờ phân công, `ASSIGNED`: đã gán shipper, `DELIVERING`: đang giao, `DELIVERED`: đã giao thành công, `FAILED`: giao thất bại) |
| `assigned_at` | `DATETIME2(0)` | `NULL` | Thời điểm giao đơn cho Shipper |
| `delivered_at` | `DATETIME2(0)` | `NULL` | Thời điểm Shipper bấm xác nhận giao hàng thành công |
| `proof_image_url` | `VARCHAR(255)` | `NULL` | Đường dẫn ảnh chụp bằng chứng giao hàng (nếu có) |
| `delivery_note` | `NVARCHAR(500)` | `NULL` | Ghi chú giao hàng của Shipper (vd: đã gọi khách, lý do giao thất bại...) |

---

## 4. Tóm tắt 3 luồng nghiệp vụ chính qua các bảng

1. **Luồng Nhập kho & Trả phí nhập kho (Warehouse Staff ↔ Manager):**
   - `Warehouse Staff` tạo `ImportReceipts` (`DRAFT`) + khai báo chi tiết từng lô trong `ProductBatches` → kiểm đếm đủ số lượng thì chuyển `receipt_status = 'CONFIRMED'` (`payment_status = 'UNPAID'`).
   - `Manager` xem danh sách phiếu nhập chưa thanh toán → thực hiện trả tiền nhà cung cấp và cập nhật `payment_status = 'PAID'`, `paid_by_manager_id`, `paid_at`.
   - Khi kiểm kê kho định kỳ, `Warehouse Staff` tạo `InventoryAudits` + `InventoryAuditItems`, hệ thống tự tính `discrepancy_quantity` để `Manager` xem và duyệt.

2. **Luồng Mua hàng Online, Quét QR & Giao hàng (Customer ↔ Shipper):**
   - `Customer` thêm sản phẩm vào `Carts` / `CartItems` → đặt hàng tạo `Orders` (`order_type = 'ONLINE'`) + `OrderItems` + `Payments` (`payment_method = 'QR_TRANSFER'`, `qr_reference`).
   - Sau khi `Customer` quét QR thanh toán thành công (`payment_status = 'PAID'`, lưu `transaction_code`), đơn hàng tạo bản ghi trong `Deliveries`.
   - `Shipper` nhận đơn (`ASSIGNED` → `DELIVERING`) và xác nhận hoàn tất (`DELIVERED`, ghi `delivered_at` và `proof_image_url`) → cập nhật `Orders.order_status = 'COMPLETED'`.

3. **Luồng Bán POS, Chốt ca & Đối soát doanh thu (Staff ↔ Manager):**
   - `Staff` mở ca mới trong `ShiftReports` (`reconciliation_status = 'OPEN'`, ghi `opening_cash`).
   - Mọi đơn hàng xử lý trong ca được gắn `Orders.shift_id` cùng giao dịch trong `Payments`.
   - Cuối ca, `Staff` kiểm kê tiền két và nhập `declared_cash` (`SUBMITTED`). Hệ thống tự tính `cash_discrepancy = declared_cash - (opening_cash + system_cash_revenue)`.
   - `Manager` đối soát thực tế, nhập `actual_verified_cash` và chuyển trạng thái `MATCHED` hoặc `DISCREPANCY` để xử lý nếu Staff khai sai doanh thu.

---

## 5. Tài khoản mẫu dùng để kiểm thử

Các tài khoản dưới đây đã được insert sẵn trong [FreshFoodManagement.sql](./FreshFoodManagement.sql):

| Role (`role_code`) | Email | Mật khẩu gốc (test) |
| :--- | :--- | :--- |
| `ADMIN` | `admin@freshfood.vn` | `Admin@123` |
| `MANAGER` | `manager@freshfood.vn` | `Manager@123` |
| `STAFF` | `staff@freshfood.vn` | `Staff@123` |
| `WAREHOUSE_STAFF` | `warehouse@freshfood.vn` | `Warehouse@123` |
| `SHIPPER` | `shipper@freshfood.vn` | `Shipper@123` |
| `CUSTOMER` | `customer@freshfood.vn` | `Customer@123` |
