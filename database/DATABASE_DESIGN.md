# Thiết kế Cơ sở dữ liệu — FreshFoodManagement (FMSMS · v3)

Tài liệu mô tả đầy đủ cấu trúc cơ sở dữ liệu trong [FreshFoodManagement.sql](./FreshFoodManagement.sql), đã tinh chỉnh khớp toàn bộ các Use Case giữ lại của hệ thống **Fresh Meat Store Management System (FMSMS)**.

- **Hệ quản trị CSDL:** Microsoft SQL Server (T-SQL)
- **Tên Database:** `FreshFoodManagement`
- **Phạm vi kiến trúc:** **1 cửa hàng duy nhất** (đã bỏ đa chi nhánh `UC03`, `UC06`, `UC36`), **chỉ dùng Email & Web** (đã bỏ toàn bộ SMS Brandname / Zalo ZNS / OTP SMS), **gộp `UC38 + UC41`** (tạm giữ hóa đơn POS vào `Orders.order_status = 'HELD'`), **gộp `STAFF + WAREHOUSE_STAFF`**.
- **Tổng số bảng:** 55 bảng chuẩn hóa 3NF, chia làm 5 nhóm rõ ràng.
- **Mã hóa mật khẩu:** `PBKDF2WithHmacSHA256` (65.536 vòng lặp + salt ngẫu nhiên 16 byte), tương thích trực tiếp với `com.freshfood.util.PasswordUtil`.

---

## 1. Phạm vi Vai trò (6 Roles / Actors)

| Vai trò | Lưu trong `dbo.Roles`? | Phạm vi trách nhiệm chính |
| :--- | :---: | :--- |
| **`ADMIN`** | Có | CRUD tài khoản đăng nhập (`UC07`), đặt lại mật khẩu qua Email (`UC08`), định nghĩa ma trận vai trò & quyền (`UC09`), xem tổng quan hệ thống (`UC05`) |
| **`MANAGER`** *(kiêm Chủ tiệm)* | Có | Cấu hình thông tin/vùng giao/khung giờ/quầy POS (`UC14–16`), quản lý nhân viên (`UC18`), sản phẩm/danh mục/bảng giá/khuyến mãi (`UC23–25`, `UC77`), NCC & công nợ/trả phí nhập kho (`UC26–30`), duyệt hủy/kiểm kê (`UC34–35`), duyệt & điều chỉnh ca (`UC49–51`), hủy đơn/hoàn tiền/đối soát (`UC58`, `UC70`, `UC72–74`), khóa & thu hồi lô (`UC32`, `UC62`), toàn bộ báo cáo (`UC79–84`) |
| **`STAFF`** *(gộp POS + Kho)* | Có | Bán hàng POS & tạm giữ hóa đơn (`UC38+41`), giảm giá/thanh toán/đổi trả tại quầy (`UC39–43`), mở/bàn giao/đóng ca (`UC44`, `UC47–48`), nhận hàng nhập QC & tạo lô (`UC28`), tồn kho FEFO, sơ chế, ghi nhận hao hụt, kiểm kê (`UC31–35`), xử lý đơn tập trung & xác nhận chênh lệch qua Email (`UC52–57`), tra cứu & in tem QR (`UC59–61`), hồ sơ khách hàng (`UC75`) |
| **`SHIPPER`** | Có | Xem đơn được phân công & chỉ đường (`UC66`), cập nhật trạng thái giao kèm ảnh bằng chứng (`UC67`), thu tiền COD (`UC68`), lập biên bản bàn giao COD (`UC69`), quản lý tài khoản shipper (`UC71`) |
| **`CUSTOMER`** | Có | Đăng nhập/đăng ký bằng **Email + Mật khẩu** (`UC90`), View/Update Profile & Đổi mật khẩu, sổ địa chỉ, giỏ hàng, đặt hàng & thanh toán QR (`UC85–88`), theo dõi đơn & xác nhận chênh lệch cân qua Web/Email (`UC89`), hủy/phản ánh đơn (`UC91`) |
| **`GUEST`** *(Khách vãng lai)* | Không cần tài khoản `Users` | Xem danh mục/sản phẩm (`UC85–86`), quét mã QR công khai `/t/:code` & gửi phản ánh (`UC63–64`), đặt hàng online không cần đăng ký (hệ thống tạo bản ghi `Customers` với `user_id = NULL`) |

---

## 2. Sơ đồ quan hệ tổng thể (ERD)

```mermaid
erDiagram
    Roles ||--o{ Users : "phan quyen"
    Roles ||--o{ RolePermissions : "co quyen"
    Permissions ||--o{ RolePermissions : "gan cho"
    Users ||--o{ PasswordResetTokens : "dat lai MK"

    Categories ||--o{ Categories : "danh muc con"
    Categories ||--o{ Products : "phan loai"
    Products ||--o{ ProcessingOptions : "tuy chon so che"
    CustomerGroups ||--o{ PriceLists : "ap dung gia"
    PriceLists ||--o{ PriceListItems : "chi tiet gia"
    Products ||--o{ PriceListItems : "gia ban"
    Products ||--o{ PriceHistory : "lich su gia"

    Suppliers ||--o{ SupplierPrices : "gia nhap"
    Suppliers ||--o{ PurchaseOrders : "dat hang"
    PurchaseOrders ||--o{ PurchaseOrderItems : "dong dat"
    PurchaseOrders ||--o{ GoodsReceipts : "phieu nhan QC"
    GoodsReceipts ||--o{ ProductBatches : "tao lo nhap"
    ProcessingBatches ||--o{ ProductBatches : "tao lo con"
    ProductBatches ||--o{ LotLinks : "pha he cha-con"
    ProductBatches ||--o{ LotDocuments : "chung tu QR"
    ProductBatches ||--o{ QrLabels : "cap tem"
    ProductBatches ||--o{ WasteRecords : "hao hut huy"
    InventoryAudits ||--o{ InventoryAuditItems : "kiem ke lo"
    ProductBatches ||--o{ InventoryAuditItems : "doi chieu"

    CustomerGroups ||--o{ Customers : "nhom khach"
    Users ||--o| Customers : "tai khoan khach"
    Customers ||--o{ CustomerAddresses : "so dia chi"
    Customers ||--o| Carts : "gio hang"
    Carts ||--o{ CartItems : "san pham trong gio"

    PosCounters ||--o{ ShiftReports : "mo ca"
    ShiftReports ||--o{ ShiftEvents : "ban giao / dieu chinh"
    ShiftReports ||--o{ Orders : "don trong ca"
    Customers ||--o{ Orders : "dat hang"
    Promotions ||--o{ Orders : "ap dung KM"
    Orders ||--o{ OrderItems : "dong don"
    OrderItems ||--o{ OrderItemLots : "xuat nhieu lo"
    Orders ||--o{ OrderStatusHistory : "lich su don"
    Orders ||--o{ WeightConfirmations : "xac nhan can"
    Orders ||--o{ StockReservations : "giu ton FEFO"
    Orders ||--o{ Payments : "thanh toan"
    Payments ||--o{ Refunds : "hoan tien"
    Orders ||--o| Deliveries : "giao hang"
    CodHandovers ||--o{ Deliveries : "ban giao COD"
    ProductBatches ||--o{ Recalls : "thu hoi lo"
    Recalls ||--o{ RecallOrders : "don anh huong"
```

---

## 3. Chi tiết từng bảng và thuộc tính

### NHÓM 1: TÀI KHOẢN, PHÂN QUYỀN & CẤU HÌNH CỬA HÀNG (9 bảng)

#### 1.1 `dbo.Roles` — Danh sách vai trò (`UC01`, `UC07`, `UC09`, `UC18`)
- `role_id` (`INT PK`), `role_code` (`VARCHAR(30) UNIQUE`: `ADMIN`, `MANAGER`, `STAFF`, `SHIPPER`, `CUSTOMER`), `role_name` (`NVARCHAR(100)`), `description` (`NVARCHAR(255)`).

#### 1.2 `dbo.Permissions` & 1.3 `dbo.RolePermissions` — Ma trận quyền (`UC09`)
- `Permissions`: `permission_id` (PK), `permission_code` (`UNIQUE`: `cost.view`, `finance.view`, `price.edit`, `discount.override`, `invoice.cancel`, `refund.create`, `stock.adjust`, `trace.edit`, `lot.lock`, `shift.approve`, `shift.adjustClosed`, `customer.view`, `staff.manage`, `store.config`, `platform.accounts`, `platform.roles`), `permission_name`, `module_group`, `is_sensitive` (`BIT` đánh dấu quyền nhạy cảm cần tách riêng), `description`.
- `RolePermissions`: khóa chính ghép `(role_id, permission_id)`. Phân quyền thuần theo vai trò (đã bỏ `UC19` ghi đè quyền lẻ).

#### 1.4 `dbo.Users` — Tài khoản đăng nhập & Profile (`UC01`, `UC02`, `UC07`, `UC08`, `UC18`, `UC71`, `UC90`)
| Cột | Kiểu & Ràng buộc | Ý nghĩa |
| :--- | :--- | :--- |
| `user_id` | `INT IDENTITY PK` | Mã người dùng |
| `email` | `VARCHAR(100) NOT NULL UNIQUE` | Định danh đăng nhập duy nhất (không trùng) |
| `password_hash` | `VARCHAR(255) NOT NULL` | Mật khẩu đã mã hóa `PBKDF2WithHmacSHA256` |
| `full_name` | `NVARCHAR(100) NOT NULL` | Họ và tên (khớp form Đăng ký & View/Update Profile) |
| `phone` | `VARCHAR(20) NULL` + **Filtered `UNIQUE` Index** (`WHERE phone IS NOT NULL`) | Đăng ký không bắt nhập; hễ cập nhật trong Profile thì tuyệt đối không trùng |
| `address`, `avatar_url` | `NVARCHAR(255)`, `VARCHAR(255)` | Thông tin hồ sơ cá nhân |
| `role_id` | `INT FK → Roles` | Vai trò hiện tại |
| `account_status` | `VARCHAR(20)` (`INVITED`/`ACTIVE`/`INACTIVE`) | Trạng thái lời mời / đang làm / nghỉ |
| `is_active` | `BIT DEFAULT 1` | Cờ khóa/mở đăng nhập |
| `hired_date`, `created_at`, `updated_at`, `last_login_at` | `DATE` / `DATETIME2(0)` | Ngày vào làm & mốc hoạt động |

#### 1.5 `dbo.PasswordResetTokens` — Đặt lại mật khẩu qua Email (`UC02`, `UC08`)
- `token_id` (PK), `user_id` (`FK → Users ON DELETE CASCADE`), `token_hash` (`UNIQUE`), `expires_at` (hiệu lực 15 phút), `used_at` (`NULL` nếu chưa dùng), `created_at`.

#### 1.6 `dbo.StoreSettings` — Cấu hình 1 cửa hàng duy nhất (`UC14`, `UC15`)
- Ràng buộc `CHECK (setting_id = 1)` đảm bảo chỉ có đúng 1 cửa hàng.
- Lưu thông tin hiển thị hóa đơn/QR (`store_code`, `store_name`, `address`, `phone`, `email`, `tax_code`, `opening_hours_json`), quy tắc khung giờ (`cutoff_time`, `min_lead_minutes`, `max_advance_days`) và giá trị mặc định chính sách (`weight_tolerance_percent = 5%`, `weight_tolerance_gram = 30g`, `free_cancel_before_min = 60p`, `return_window_hours = 24h`, `auto_approve_shift_diff = 20000`).

#### 1.7 `dbo.DeliveryZones`, 1.8 `dbo.TimeSlots`, 1.9 `dbo.PosCounters` (`UC15`, `UC16`, `UC88`)
- `DeliveryZones`: vùng giao theo khu vực/bán kính (`zone_mode`: `AREA`/`RADIUS`, `areas_text`, `min_km`, `max_km`, `shipping_fee`, `min_order_amount`, `free_ship_threshold`, `estimated_minutes`, `is_active`).
- `TimeSlots`: khung giờ giao hàng / nhận tại tiệm (`fulfillment_type`: `DELIVERY`/`PICKUP`, `start_time`, `end_time`, `max_capacity`).
- `PosCounters`: danh sách quầy POS tại cửa hàng (`counter_name UNIQUE`, `assigned_staff_id`, `device_note`).

---

### NHÓM 2: SẢN PHẨM, BẢNG GIÁ & KHUYẾN MÃI (8 bảng)

#### 2.1 `dbo.Categories` — Cây danh mục 2 cấp (`UC24`, `UC85`)
- `category_id` (PK), `parent_id` (`FK → Categories` tự tham chiếu cho danh mục con), `category_name`, `slug` (`UNIQUE`), `description`, `display_order`, `show_online` (`BIT`), `is_active`.

#### 2.2 `dbo.Products` — Sản phẩm thịt tươi sống (`UC23`, `UC85`, `UC86`)
| Cột chính | Ý nghĩa |
| :--- | :--- |
| `sku` (`UNIQUE`), `product_name`, `category_id` | Định danh & phân loại |
| `sale_mode` (`WEIGHT`/`UNIT`), `unit` (`kg`/`khay`/`gói`...) | Bán theo cân thực tế hay quy cách cố định |
| `unit_price`, `cost_price` | Giá bán niêm yết & giá vốn tham chiếu (`cost_price` chỉ hiển thị với quyền `cost.view`) |
| `ref_weight_gram`, `min_weight_gram`, `weight_step_gram` | Trọng lượng gợi ý, tối thiểu & bước tăng cho khách chọn online |
| `storage_type` (`CHILLED`/`FROZEN`/`AMBIENT`), `origin_info`, `storage_guide` | Bảo quản & nguồn gốc công khai trên web/QR |
| `sell_status` (`SELLING`/`OUT_OF_STOCK`/`STOPPED`) | Đồng bộ trạng thái bán giữa POS và Online |

#### 2.3 `dbo.ProcessingOptions` — Tùy chọn sơ chế (`UC23`, `UC55`, `UC86`)
- `option_id` (PK), `product_id` (`FK ON DELETE CASCADE`), `option_name` *(Thái lát, Xay, Chặt miếng, Lọc xương...)*, `extra_fee`, `is_active`.

#### 2.4 `dbo.CustomerGroups`, 2.5 `dbo.PriceLists`, 2.6 `dbo.PriceListItems`, 2.7 `dbo.PriceHistory` (`UC25`, `UC75`)
- `CustomerGroups`: nhóm `NEW`, `REGULAR`, `WHOLESALE`.
- `PriceLists`: bảng giá theo `channel` (`ALL`/`POS`/`ONLINE`), `customer_group_id`, `effective_from`, `list_status` (`DRAFT`/`SCHEDULED`/`ACTIVE`/`INACTIVE`).
- `PriceListItems`: giá bán từng sản phẩm trong bảng giá (`UNIQUE (price_list_id, product_id)`).
- `PriceHistory`: lịch sử sửa giá (`old_price`, `new_price`, `effective_from`, `reason`, `changed_by`, `changed_at`).

#### 2.8 `dbo.Promotions` — Chương trình khuyến mãi (`UC77`, `UC87`)
- Gộp tất cả loại khuyến mãi (`promo_type`: `COUPON`, `COMBO`, `ORDER_VALUE`, `FREE_SHIP`, `WHOLESALE`, `NEAR_EXPIRY`) với `coupon_code` (Filtered `UNIQUE`), `discount_type`, `discount_value`, `max_discount_amount`, `min_order_amount`, `applicable_channels`, `customer_group_id`, `target_product_id`, `target_batch_id` *(giảm giá hàng gần hạn tự tắt khi lô hết hạn/khóa/thu hồi)*, `combo_items_json`, `start_at`, `end_at`, `usage_limit`, `per_customer_limit`, `used_count`, `combinable_rule`, `priority`, `promo_status`.

---

### NHÓM 3: NHÀ CUNG CẤP, NHẬP KHO, LÔ THỊT FEFO, SƠ CHẾ, HAO HỤT & KIỂM KÊ (14 bảng)

#### 3.1 `dbo.Suppliers` & 3.2 `dbo.SupplierPrices` (`UC26`, `UC27`)
- `Suppliers`: hồ sơ NCC (`supplier_code UNIQUE`, `supplier_name`, `contact_name`, `phone`, `email`, `address`, `payment_term_days`, `certificate_info`, `rating`).
- `SupplierPrices`: giá nhập hiện tại & giá trước (`import_price`, `previous_price`, `min_order_qty`, `UNIQUE (supplier_id, product_id)`).

#### 3.3 `dbo.PurchaseOrders` & 3.4 `dbo.PurchaseOrderItems` (`UC27`, `UC28`)
- `PurchaseOrders`: đơn đặt hàng NCC (`po_code UNIQUE`, `supplier_id`, `expected_delivery_date`, `total_estimated_cost`, `po_status`: `DRAFT`/`SENT`/`RECEIVING`/`COMPLETED`/`CANCELLED`, `cancel_reason`).
- `PurchaseOrderItems`: lượng đặt vs lượng đã thực nhận (`ordered_quantity`, `received_quantity`, `unit_cost`).

#### 3.5 `dbo.GoodsReceipts` — Phiếu nhận hàng, QC & Manager trả phí nhập (`UC28`, `UC30`)
- Ghi nhận nhận hàng thực tế, **4 tiêu chí kiểm tra chất lượng QC** (`measured_temp_c`, `qc_temp_passed`, `qc_sensory_passed`, `qc_packaging_passed`, `qc_docs_passed`, cột tự tính `qc_passed` — không đạt thì lô tự vào Khu cách ly) và trạng thái **Manager trả phí nhập kho** (`total_import_cost`, `payment_status`: `UNPAID`/`PAID`, `paid_by_manager_id`, `paid_at`).

#### 3.6 `dbo.ProcessingBatches`, 3.7 `dbo.ProductBatches`, 3.8 `dbo.LotDocuments`, 3.9 `dbo.LotLinks` (`UC28`, `UC31–33`, `UC59`, `UC63`)
- `ProcessingBatches`: mẻ sơ chế/phân cắt (`processing_code UNIQUE`, `performed_by`, `total_input_qty`, `total_output_qty`, `total_byproduct_qty`, cột tự tính `waste_qty`, `byproducts_json`, `processing_status`).
- `ProductBatches`: lõi quản lý tồn theo lô FEFO (`batch_code UNIQUE` dạng `L-MMDD-xx` hoặc `SC-MMDD-xx`, `source_type`: `IMPORT`/`PROCESSING`, `receipt_id`, `processing_batch_id`, `supplier_lot_code`, `import_quantity`, `remaining_quantity`, `reserved_quantity`, `import_unit_cost`, `manufacture_date`, `expiry_date`, `storage_location`, `quarantine_qr_code`, `batch_status`: `ACTIVE`/`NEAR_EXPIRY`/`DEPLETED`/`EXPIRED`/`LOCKED`/`QUARANTINED`/`RECALLED`/`DISPOSED`, `lock_reason`).
  - **Tồn có thể bán** = `remaining_quantity - reserved_quantity` (bằng 0 khi lô thuộc `EXPIRED`/`LOCKED`/`QUARANTINED`/`RECALLED`/`DISPOSED`).
- `LotDocuments`: chứng từ kiểm dịch/nguồn gốc theo lô, có cờ `is_public_on_qr` quyết định chứng từ nào được công khai trên `/t/:code` (hóa đơn GTGT có giá vốn luôn `0`).
- `LotLinks`: liên kết phả hệ **nhiều lô cha → nhiều lô con** (`parent_batch_id`, `child_batch_id`, `processing_batch_id`, `used_quantity`) phục vụ truy ngược & thu hồi toàn bộ lô con.

#### 3.10 `dbo.SupplierReturns` & 3.11 `dbo.SupplierPayables` (`UC29`, `UC30`)
- `SupplierReturns`: phiếu trả NCC cho hàng lỗi/thiếu (`return_quantity`, `unit_cost`, cột tự tính `return_amount`, `financial_handling`: `OFFSET_PAYABLE`/`REPLACE`/`REFUND`, `return_status`).
- `SupplierPayables`: sổ cái công nợ NCC (`entry_type`: `OPENING`/`IMPORT`/`PAYMENT`/`RETURN_OFFSET`, `amount_change` dương tăng nợ / âm giảm nợ, `payment_method`, `recorded_by`).

#### 3.12 `dbo.WasteRecords` — Hao hụt & hủy hàng (`UC34`)
- `waste_code UNIQUE`, `batch_id`, `quantity`, `unit_cost`, cột tự tính `waste_value`, `reason`, `disposal_method`, `image_url`, `waste_status` (`PENDING`/`APPROVED`/`REJECTED`), `reported_by`, `approved_by`, `approve_reason`. Chỉ trừ tồn lô khi `APPROVED`.

#### 3.13 `dbo.InventoryAudits` & 3.14 `dbo.InventoryAuditItems` — Kiểm kê & điều chỉnh kho (`UC35`)
- `InventoryAudits`: phiên kiểm kê theo phạm vi vị trí (`scope_locations`, `audit_status`: `IN_PROGRESS`/`COMPLETED`/`APPROVED`, `approved_by_manager_id`, `approve_reason`).
- `InventoryAuditItems`: đối chiếu từng lô (`system_quantity`, `actual_quantity`, cột tự tính `discrepancy_quantity = actual - system`, `reason`).

---

### NHÓM 4: KHÁCH HÀNG, GIỎ HÀNG, CA BÁN HÀNG & ĐƠN HÀNG TẬP TRUNG (12 bảng)

#### 4.1 `dbo.Customers` & 4.2 `dbo.CustomerAddresses` (`UC75`, `UC88`, `UC90`)
- `Customers`: định danh bằng `phone UNIQUE`, liên kết tùy chọn `user_id` (Filtered `UNIQUE` → `NULL` cho khách `GUEST` mua không cần tài khoản!), `group_id` (`FK → CustomerGroups`), ghi chú sở thích (`pref_processing_note`, `pref_packing_note`, `pref_delivery_note`), `credit_limit` (cho khách sỉ).
- `CustomerAddresses`: nhiều địa chỉ giao gắn `zone_id` và cờ `is_default`.

#### 4.3 `dbo.Carts` & 4.4 `dbo.CartItems` (`UC86`, `UC87`)
- `Carts`: 1 giỏ hàng/khách (`customer_id UNIQUE`, `coupon_code`, `fulfillment_type`).
- `CartItems`: từng món kèm `quantity`, `processing_option_id`, `packing_note`.

#### 4.5 `dbo.ShiftReports` & 4.6 `dbo.ShiftEvents` — Ca bán hàng & Đối soát doanh thu (`UC44`, `UC47–51`)
- `ShiftReports`:
  - Gắn `counter_id`, `staff_id`, `cashier_id` (người giữ két).
  - Kiểm đếm đầu/cuối ca: `opening_cash`, `opening_denominations_json`, `declared_cash`, `closing_denominations_json`, `cash_to_vault`, `cash_left_for_next`.
  - Công thức két rút gọn (đã bỏ `UC45`/`UC46`):
    - `expected_cash = opening_cash + system_cash_revenue - system_cash_refund` *(cột tự tính `PERSISTED`)*
    - `cash_discrepancy = declared_cash - expected_cash` *(cột tự tính `PERSISTED`, chống Staff khai sai doanh thu thực tế!)*
  - Đối soát điện tử riêng (`system_qr_revenue` vs `verified_qr_revenue`, `system_other_revenue` vs `verified_other_revenue`) và duyệt của Manager (`actual_verified_cash`, `shift_status`: `OPEN`/`PENDING_APPROVAL`/`CLOSED`/`LOCKED`, `approved_by_manager_id`).
- `ShiftEvents`: lưu cả **Bàn giao két giữa ca (`HANDOVER` — `UC47`)** và **Điều chỉnh ca đã đóng (`ADJUSTMENT` — `UC50`)** mà không sửa dữ liệu ca gốc.

#### 4.7 `dbo.Orders`, 4.8 `dbo.OrderItems`, 4.9 `dbo.OrderItemLots`, 4.10 `dbo.OrderStatusHistory`, 4.11 `dbo.WeightConfirmations`, 4.12 `dbo.StockReservations` (`UC38–43`, `UC52–58`, `UC88–91`, `UC93`)
- `Orders`: dùng chung 4 kênh (`POS`, `ONLINE`, `PHONE`, `STAFF_CREATED`), hỗ trợ gộp `UC38 + UC41` bằng `order_status = 'HELD'` + `held_label`, tách **3 trạng thái độc lập** (`order_status`, `payment_status`, `delivery_status`), phân biệt tiền tạm tính (`subtotal_estimated`, `is_price_finalized = 0`) vs tiền chốt (`total_amount`, `is_price_finalized = 1`), lưu chính sách chọn cân (`weight_policy_choice`) & hết hàng (`out_of_stock_choice`).
- `OrderItems`: tách rõ `ordered_quantity` (khách đặt) và `actual_quantity` (cân thực tế), `tare_weight_gram` (trừ bì), `processing_option_id`, `processing_fee`, `returned_quantity`, `is_removed`, `replaced_from_item_id`, cột tự tính `line_total`.
- `OrderItemLots`: cho phép **1 dòng đơn xuất từ nhiều lô thịt khác nhau** và gắn `label_id` tem gói.
- `OrderStatusHistory`: nhật ký mọi mốc chuyển trạng thái đơn.
- `WeightConfirmations`: theo dõi chênh lệch cân/thay thế gửi qua **`EMAIL` / `WEB` / `PHONE_CALL`** *(không SMS/Zalo)* và phản hồi của khách (`PENDING`/`APPROVED`/`REJECTED_REWEIGH`/`REJECTED_REMOVE`/`REJECTED_CANCEL`).
- `StockReservations`: giữ tồn theo lô FEFO có `expires_at` để tác vụ nền `UC93` tự động nhả khi đơn hủy/quá hạn.

---

### NHÓM 5: THANH TOÁN, HOÀN TIỀN, ĐỐI SOÁT, GIAO HÀNG COD, TEM QR & THU HỒI (12 bảng)

#### 5.1 `dbo.Payments`, 5.2 `dbo.Refunds`, 5.3 `dbo.Reconciliations` (`UC40`, `UC43`, `UC72–74`)
- `Payments`: hỗ trợ thanh toán đa phương thức / chia nhiều phương thức (`CASH`, `VIETQR`, `BANK_TRANSFER`, `CARD`, `EWALLET`, `COD`), có `qr_reference` và Filtered `UNIQUE` Index trên `gateway_txn_id` để chống ghi trùng callback cổng thanh toán.
- `Refunds`: hoàn tiền toàn bộ/một phần luôn liên kết `payment_id` gốc, có người yêu cầu (`requested_by`) và người duyệt (`approved_by`).
- `Reconciliations`: đối soát theo `DAY`/`SHIFT`/`METHOD`/`SHIPPER` (`system_amount`, `actual_amount`, cột tự tính `discrepancy`, `reconcile_status`, `discrepancy_reason`).

#### 5.4 `dbo.CodHandovers` & 5.5 `dbo.Deliveries` (`UC65–70`)
- `CodHandovers`: biên bản bàn giao COD giữa Shipper và Manager (`handover_code`, `expected_amount`, `received_amount`, cột tự tính `discrepancy`, `handover_status`: `PENDING`/`RECEIVED`).
- `Deliveries`: điều phối đơn giao 1-1 với `Orders` (`shipper_id`, `handover_id`, `delivery_status`: `PENDING` → `ASSIGNED` → `PICKED_UP` → `DELIVERING` → `DELIVERED` / `FAILED`, `distance_km`, `cod_amount`, `cod_collected`, `cod_method`, `proof_image_url`, `failure_reason`).

#### 5.6 `dbo.QrLabels`, 5.7 `dbo.LabelPrintLogs`, 5.8 `dbo.QrScans` (`UC59–61`, `UC63`, `UC84`)
- `QrLabels`: mã tem theo lô (`LOT`) hoặc theo gói (`PACK` kèm `pack_weight_gram`, `pack_price`), hỗ trợ vô hiệu hóa (`is_voided`, `void_reason`, `voided_by`) mà không mất dấu vết.
- `LabelPrintLogs`: lịch sử in/in lại tem có lý do và kết quả quét thử (`PASSED`/`FAILED`).
- `QrScans`: ghi lượt quét công khai `/t/:code` phục vụ báo cáo truy xuất (`UC84`).

#### 5.9 `dbo.Recalls` & 5.10 `dbo.RecallOrders` (`UC62`, `UC63`, `UC84`)
- `Recalls`: vụ thu hồi lô (`recall_code`, `batch_id`, `severity`, `reason`, `show_public_warning`, `public_warning_text`, `recall_status`, `closure_result`).
- `RecallOrders`: theo dõi từng đơn bị ảnh hưởng (`contact_status`: `NOT_CONTACTED`/`CALLED`/`EMAILED`/`REFUNDED`/`UNREACHABLE` — bỏ SMS, `returned_quantity`, `resolution_action`).

#### 5.11 `dbo.Notifications` & 5.12 `dbo.Feedback` (`UC64`, `UC91`, `UC92`)
- `Notifications`: cảnh báo nội bộ trên web cho tác vụ nền `UC92` (`LOW_STOCK`, `NEAR_EXPIRY`, `RECALL`, `WEIGHT_CONFIRM`, `ORDER`).
- `Feedback`: lưu phản ánh gửi từ trang QR công khai (`UC64`) hoặc trang đơn hàng (`UC91`) gắn `order_id` / `batch_id` / `label_code`.

---

## 4. Tài khoản mẫu sẵn có trong Database

Tất cả mật khẩu đều đã mã hóa bằng `PBKDF2WithHmacSHA256` (khớp `PasswordUtil.verify(...)`):

| Role (`role_code`) | Email đăng nhập | Mật khẩu gốc (test) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@freshfood.vn` | `Admin@123` | Quản trị tài khoản & ma trận quyền |
| `MANAGER` | `manager@freshfood.vn` | `Manager@123` | Kiêm Chủ tiệm (giá, NCC, ca, đối soát, báo cáo) |
| `STAFF` | `staff@freshfood.vn` | `Staff@123` | Gộp bán hàng POS + kho, sơ chế, soạn đơn, tem QR |
| `SHIPPER` | `shipper@freshfood.vn` | `Shipper@123` | Giao hàng & bàn giao COD |
| `CUSTOMER` | `customer@freshfood.vn` | `Customer@123` | Khách hàng đã đăng ký tài khoản |
| *(GUEST)* | *(Không cần đăng nhập)* | — | Mẫu sẵn trong `Customers` (`0988777666`, `user_id = NULL`) |
