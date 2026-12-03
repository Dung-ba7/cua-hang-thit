/* ============================================================================
   Database : FreshFoodManagement (Fresh Meat Store Management System - FMSMS)
   DBMS     : Microsoft SQL Server (T-SQL)
   Scope    : Core Schema v2 - 6 Roles & Initial Business Modules
              1. Admin           : CRUD tài khoản, phân quyền (Roles, Users)
              2. Manager         : Trả phí nhập kho, đối soát doanh thu chốt ca
              3. Staff           : Bán hàng POS, thanh toán, chốt ca, kiểm kê tiền
              4. Warehouse Staff : Nhập kho, xác nhận số lượng theo lô, kiểm kê kho
              5. Shipper         : Xác nhận giao hàng
              6. Customer        : Giỏ hàng, mua hàng, thanh toán quét QR, Profile
   Password : PBKDF2WithHmacSHA256 (65,536 iterations, 16-byte random salt)
              Tương thích trực tiếp với com.freshfood.util.PasswordUtil
   ============================================================================ */

-- 1. Tạo Database nếu chưa tồn tại
IF DB_ID(N'FreshFoodManagement') IS NULL
BEGIN
    CREATE DATABASE [FreshFoodManagement];
END
GO

USE [FreshFoodManagement];
GO

-- 2. Xóa bảng cũ theo đúng thứ tự phụ thuộc khóa ngoại (để chạy lại script sạch)
IF OBJECT_ID(N'dbo.Deliveries', N'U') IS NOT NULL           DROP TABLE dbo.Deliveries;
IF OBJECT_ID(N'dbo.Payments', N'U') IS NOT NULL             DROP TABLE dbo.Payments;
IF OBJECT_ID(N'dbo.OrderItems', N'U') IS NOT NULL           DROP TABLE dbo.OrderItems;
IF OBJECT_ID(N'dbo.Orders', N'U') IS NOT NULL               DROP TABLE dbo.Orders;
IF OBJECT_ID(N'dbo.ShiftReports', N'U') IS NOT NULL         DROP TABLE dbo.ShiftReports;
IF OBJECT_ID(N'dbo.CartItems', N'U') IS NOT NULL            DROP TABLE dbo.CartItems;
IF OBJECT_ID(N'dbo.Carts', N'U') IS NOT NULL                DROP TABLE dbo.Carts;
IF OBJECT_ID(N'dbo.InventoryAuditItems', N'U') IS NOT NULL  DROP TABLE dbo.InventoryAuditItems;
IF OBJECT_ID(N'dbo.InventoryAudits', N'U') IS NOT NULL      DROP TABLE dbo.InventoryAudits;
IF OBJECT_ID(N'dbo.ProductBatches', N'U') IS NOT NULL       DROP TABLE dbo.ProductBatches;
IF OBJECT_ID(N'dbo.ImportReceipts', N'U') IS NOT NULL       DROP TABLE dbo.ImportReceipts;
IF OBJECT_ID(N'dbo.Products', N'U') IS NOT NULL             DROP TABLE dbo.Products;
IF OBJECT_ID(N'dbo.Categories', N'U') IS NOT NULL           DROP TABLE dbo.Categories;
IF OBJECT_ID(N'dbo.Suppliers', N'U') IS NOT NULL            DROP TABLE dbo.Suppliers;
IF OBJECT_ID(N'dbo.PasswordResetTokens', N'U') IS NOT NULL  DROP TABLE dbo.PasswordResetTokens;
IF OBJECT_ID(N'dbo.Users', N'U') IS NOT NULL                DROP TABLE dbo.Users;
IF OBJECT_ID(N'dbo.Roles', N'U') IS NOT NULL                DROP TABLE dbo.Roles;
GO

/* ============================================================================
   NHÓM 1: TÀI KHOẢN & PHÂN QUYỀN (ADMIN, AUTH, PROFILE)
   ============================================================================ */

-- 1.1 Bảng Roles (6 vai trò)
CREATE TABLE dbo.Roles (
    role_id     INT IDENTITY(1,1) NOT NULL,
    role_code   VARCHAR(30)       NOT NULL,
    role_name   NVARCHAR(100)     NOT NULL,
    description NVARCHAR(255)     NULL,

    CONSTRAINT PK_Roles PRIMARY KEY CLUSTERED (role_id),
    CONSTRAINT UQ_Roles_RoleCode UNIQUE (role_code)
);
GO

-- 1.2 Bảng Users (Đăng nhập bằng Email, Hồ sơ cá nhân, Admin CRUD & Phân quyền)
CREATE TABLE dbo.Users (
    user_id       INT IDENTITY(1,1) NOT NULL,
    email         VARCHAR(100)      NOT NULL,
    password_hash VARCHAR(255)      NOT NULL,
    full_name     NVARCHAR(100)     NOT NULL,
    phone         VARCHAR(20)       NULL,
    address       NVARCHAR(255)     NULL,
    avatar_url    VARCHAR(255)      NULL,
    role_id       INT               NOT NULL,
    is_active     BIT               NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT (1),
    created_at    DATETIME2(0)      NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT (SYSDATETIME()),
    updated_at    DATETIME2(0)      NULL,
    last_login_at DATETIME2(0)      NULL,

    CONSTRAINT PK_Users PRIMARY KEY CLUSTERED (user_id),
    CONSTRAINT UQ_Users_Email UNIQUE (email),
    CONSTRAINT FK_Users_Roles FOREIGN KEY (role_id) REFERENCES dbo.Roles (role_id),
    CONSTRAINT CK_Users_Email_NotEmpty CHECK (LEN(LTRIM(RTRIM(email))) > 0),
    CONSTRAINT CK_Users_FullName_NotEmpty CHECK (LEN(LTRIM(RTRIM(full_name))) > 0),
    CONSTRAINT CK_Users_Phone_NotBlank CHECK (phone IS NULL OR LEN(LTRIM(RTRIM(phone))) > 0)
);
GO

-- Filtered Unique Index: Cho phép nhiều user mới đăng ký chưa có SĐT (NULL),
-- nhưng hễ đã nhập SĐT thì tuyệt đối không được trùng nhau.
CREATE UNIQUE NONCLUSTERED INDEX UQ_Users_Phone
    ON dbo.Users (phone)
    WHERE phone IS NOT NULL;
GO

CREATE NONCLUSTERED INDEX IX_Users_RoleId
    ON dbo.Users (role_id);
GO

-- 1.3 Bảng PasswordResetTokens (Forgot Password & Reset Password)
CREATE TABLE dbo.PasswordResetTokens (
    token_id   INT IDENTITY(1,1) NOT NULL,
    user_id    INT               NOT NULL,
    token_hash VARCHAR(255)      NOT NULL,
    expires_at DATETIME2(0)      NOT NULL,
    used_at    DATETIME2(0)      NULL,
    created_at DATETIME2(0)      NOT NULL CONSTRAINT DF_PasswordResetTokens_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_PasswordResetTokens PRIMARY KEY CLUSTERED (token_id),
    CONSTRAINT UQ_PasswordResetTokens_TokenHash UNIQUE (token_hash),
    CONSTRAINT FK_PasswordResetTokens_Users FOREIGN KEY (user_id)
        REFERENCES dbo.Users (user_id) ON DELETE CASCADE
);
GO

CREATE NONCLUSTERED INDEX IX_PasswordResetTokens_UserId
    ON dbo.PasswordResetTokens (user_id);
GO

/* ============================================================================
   NHÓM 2: SẢN PHẨM, NHÀ CUNG CẤP, NHẬP KHO THEO LÔ & KIỂM KÊ
           (WAREHOUSE STAFF + MANAGER TRẢ PHÍ NHẬP KHO)
   ============================================================================ */

-- 2.1 Bảng Categories (Danh mục thịt tươi sống)
CREATE TABLE dbo.Categories (
    category_id   INT IDENTITY(1,1) NOT NULL,
    category_name NVARCHAR(100)     NOT NULL,
    description   NVARCHAR(255)     NULL,
    is_active     BIT               NOT NULL CONSTRAINT DF_Categories_IsActive DEFAULT (1),
    created_at    DATETIME2(0)      NOT NULL CONSTRAINT DF_Categories_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Categories PRIMARY KEY CLUSTERED (category_id),
    CONSTRAINT UQ_Categories_Name UNIQUE (category_name)
);
GO

-- 2.2 Bảng Products (Sản phẩm thịt bán theo kg / khay / gói)
CREATE TABLE dbo.Products (
    product_id   INT IDENTITY(1,1) NOT NULL,
    category_id  INT               NOT NULL,
    sku          VARCHAR(40)       NOT NULL,
    product_name NVARCHAR(150)     NOT NULL,
    unit         NVARCHAR(30)      NOT NULL CONSTRAINT DF_Products_Unit DEFAULT (N'kg'),
    unit_price   DECIMAL(18,2)     NOT NULL,
    image_url    VARCHAR(255)      NULL,
    description  NVARCHAR(500)     NULL,
    is_active    BIT               NOT NULL CONSTRAINT DF_Products_IsActive DEFAULT (1),
    created_at   DATETIME2(0)      NOT NULL CONSTRAINT DF_Products_CreatedAt DEFAULT (SYSDATETIME()),
    updated_at   DATETIME2(0)      NULL,

    CONSTRAINT PK_Products PRIMARY KEY CLUSTERED (product_id),
    CONSTRAINT UQ_Products_Sku UNIQUE (sku),
    CONSTRAINT FK_Products_Categories FOREIGN KEY (category_id) REFERENCES dbo.Categories (category_id),
    CONSTRAINT CK_Products_UnitPrice CHECK (unit_price >= 0)
);
GO

CREATE NONCLUSTERED INDEX IX_Products_CategoryId
    ON dbo.Products (category_id);
GO

-- 2.3 Bảng Suppliers (Nhà cung cấp / Lò giết mổ)
CREATE TABLE dbo.Suppliers (
    supplier_id   INT IDENTITY(1,1) NOT NULL,
    supplier_name NVARCHAR(150)     NOT NULL,
    contact_name  NVARCHAR(100)     NULL,
    phone         VARCHAR(20)       NULL,
    email         VARCHAR(100)      NULL,
    address       NVARCHAR(255)     NULL,
    is_active     BIT               NOT NULL CONSTRAINT DF_Suppliers_IsActive DEFAULT (1),
    created_at    DATETIME2(0)      NOT NULL CONSTRAINT DF_Suppliers_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Suppliers PRIMARY KEY CLUSTERED (supplier_id)
);
GO

-- 2.4 Bảng ImportReceipts (Phiếu nhập kho - Warehouse Staff lập & xác nhận, Manager thanh toán phí nhập kho)
CREATE TABLE dbo.ImportReceipts (
    receipt_id         INT IDENTITY(1,1) NOT NULL,
    receipt_code       VARCHAR(30)       NOT NULL,
    supplier_id        INT               NOT NULL,
    warehouse_staff_id INT               NOT NULL,
    import_date        DATETIME2(0)      NOT NULL CONSTRAINT DF_ImportReceipts_ImportDate DEFAULT (SYSDATETIME()),
    total_cost         DECIMAL(18,2)     NOT NULL CONSTRAINT DF_ImportReceipts_TotalCost DEFAULT (0),
    receipt_status     VARCHAR(20)       NOT NULL CONSTRAINT DF_ImportReceipts_Status DEFAULT ('DRAFT'),
    payment_status     VARCHAR(20)       NOT NULL CONSTRAINT DF_ImportReceipts_PaymentStatus DEFAULT ('UNPAID'),
    paid_by_manager_id INT               NULL,
    paid_at            DATETIME2(0)      NULL,
    note               NVARCHAR(500)     NULL,

    CONSTRAINT PK_ImportReceipts PRIMARY KEY CLUSTERED (receipt_id),
    CONSTRAINT UQ_ImportReceipts_Code UNIQUE (receipt_code),
    CONSTRAINT FK_ImportReceipts_Suppliers FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers (supplier_id),
    CONSTRAINT FK_ImportReceipts_WarehouseStaff FOREIGN KEY (warehouse_staff_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_ImportReceipts_Manager FOREIGN KEY (paid_by_manager_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_ImportReceipts_TotalCost CHECK (total_cost >= 0),
    CONSTRAINT CK_ImportReceipts_Status CHECK (receipt_status IN ('DRAFT', 'CONFIRMED', 'CANCELLED')),
    CONSTRAINT CK_ImportReceipts_PaymentStatus CHECK (payment_status IN ('UNPAID', 'PAID'))
);
GO

CREATE NONCLUSTERED INDEX IX_ImportReceipts_PaymentStatus
    ON dbo.ImportReceipts (payment_status, import_date);
GO

-- 2.5 Bảng ProductBatches (Quản lý nhập kho & tồn kho theo LÔ + Hạn sử dụng + QR kiểm dịch)
CREATE TABLE dbo.ProductBatches (
    batch_id           INT IDENTITY(1,1) NOT NULL,
    batch_code         VARCHAR(40)       NOT NULL,
    receipt_id         INT               NOT NULL,
    product_id         INT               NOT NULL,
    import_quantity    DECIMAL(10,3)     NOT NULL,
    remaining_quantity DECIMAL(10,3)     NOT NULL,
    import_unit_cost   DECIMAL(18,2)     NOT NULL,
    manufacture_date   DATE              NOT NULL,
    expiry_date        DATE              NOT NULL,
    quarantine_qr_code VARCHAR(255)      NULL,
    batch_status       VARCHAR(20)       NOT NULL CONSTRAINT DF_ProductBatches_Status DEFAULT ('ACTIVE'),
    created_at         DATETIME2(0)      NOT NULL CONSTRAINT DF_ProductBatches_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_ProductBatches PRIMARY KEY CLUSTERED (batch_id),
    CONSTRAINT UQ_ProductBatches_Code UNIQUE (batch_code),
    CONSTRAINT FK_ProductBatches_ImportReceipts FOREIGN KEY (receipt_id) REFERENCES dbo.ImportReceipts (receipt_id),
    CONSTRAINT FK_ProductBatches_Products FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT CK_ProductBatches_ImportQty CHECK (import_quantity > 0),
    CONSTRAINT CK_ProductBatches_RemainingQty CHECK (remaining_quantity >= 0),
    CONSTRAINT CK_ProductBatches_UnitCost CHECK (import_unit_cost >= 0),
    CONSTRAINT CK_ProductBatches_Dates CHECK (expiry_date >= manufacture_date),
    CONSTRAINT CK_ProductBatches_Status CHECK (batch_status IN ('ACTIVE', 'DEPLETED', 'EXPIRED', 'DISPOSED'))
);
GO

CREATE NONCLUSTERED INDEX IX_ProductBatches_ProductExpiry
    ON dbo.ProductBatches (product_id, expiry_date, batch_status);
GO

-- 2.6 Bảng InventoryAudits (Phiếu kiểm kê số lượng kho của Warehouse Staff)
CREATE TABLE dbo.InventoryAudits (
    audit_id               INT IDENTITY(1,1) NOT NULL,
    audit_code             VARCHAR(30)       NOT NULL,
    warehouse_staff_id     INT               NOT NULL,
    audit_date             DATETIME2(0)      NOT NULL CONSTRAINT DF_InventoryAudits_Date DEFAULT (SYSDATETIME()),
    audit_status           VARCHAR(20)       NOT NULL CONSTRAINT DF_InventoryAudits_Status DEFAULT ('IN_PROGRESS'),
    reviewed_by_manager_id INT               NULL,
    reviewed_at            DATETIME2(0)      NULL,
    note                   NVARCHAR(500)     NULL,

    CONSTRAINT PK_InventoryAudits PRIMARY KEY CLUSTERED (audit_id),
    CONSTRAINT UQ_InventoryAudits_Code UNIQUE (audit_code),
    CONSTRAINT FK_InventoryAudits_WarehouseStaff FOREIGN KEY (warehouse_staff_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_InventoryAudits_Manager FOREIGN KEY (reviewed_by_manager_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_InventoryAudits_Status CHECK (audit_status IN ('IN_PROGRESS', 'COMPLETED', 'APPROVED'))
);
GO

-- 2.7 Bảng InventoryAuditItems (Chi tiết kiểm kê từng lô: tồn sổ sách vs tồn thực tế)
CREATE TABLE dbo.InventoryAuditItems (
    audit_item_id        INT IDENTITY(1,1) NOT NULL,
    audit_id             INT               NOT NULL,
    batch_id             INT               NOT NULL,
    system_quantity      DECIMAL(10,3)     NOT NULL,
    actual_quantity      DECIMAL(10,3)     NOT NULL,
    discrepancy_quantity AS (actual_quantity - system_quantity) PERSISTED,
    reason               NVARCHAR(255)     NULL,

    CONSTRAINT PK_InventoryAuditItems PRIMARY KEY CLUSTERED (audit_item_id),
    CONSTRAINT FK_InventoryAuditItems_Audits FOREIGN KEY (audit_id)
        REFERENCES dbo.InventoryAudits (audit_id) ON DELETE CASCADE,
    CONSTRAINT FK_InventoryAuditItems_Batches FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT UQ_InventoryAuditItems_AuditBatch UNIQUE (audit_id, batch_id),
    CONSTRAINT CK_InventoryAuditItems_SystemQty CHECK (system_quantity >= 0),
    CONSTRAINT CK_InventoryAuditItems_ActualQty CHECK (actual_quantity >= 0)
);
GO

/* ============================================================================
   NHÓM 3: GIỎ HÀNG, CHỐT CA & ĐỐI SOÁT DOANH THU, ĐƠN HÀNG, THANH TOÁN QR, GIAO HÀNG
           (CUSTOMER + STAFF + MANAGER + SHIPPER)
   ============================================================================ */

-- 3.1 Bảng Carts (Giỏ hàng của Customer)
CREATE TABLE dbo.Carts (
    cart_id     INT IDENTITY(1,1) NOT NULL,
    customer_id INT               NOT NULL,
    updated_at  DATETIME2(0)      NOT NULL CONSTRAINT DF_Carts_UpdatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Carts PRIMARY KEY CLUSTERED (cart_id),
    CONSTRAINT UQ_Carts_CustomerId UNIQUE (customer_id),
    CONSTRAINT FK_Carts_Customer FOREIGN KEY (customer_id) REFERENCES dbo.Users (user_id)
);
GO

-- 3.2 Bảng CartItems (Chi tiết sản phẩm trong giỏ hàng)
CREATE TABLE dbo.CartItems (
    cart_item_id INT IDENTITY(1,1) NOT NULL,
    cart_id      INT               NOT NULL,
    product_id   INT               NOT NULL,
    quantity     DECIMAL(10,3)     NOT NULL,
    added_at     DATETIME2(0)      NOT NULL CONSTRAINT DF_CartItems_AddedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_CartItems PRIMARY KEY CLUSTERED (cart_item_id),
    CONSTRAINT FK_CartItems_Carts FOREIGN KEY (cart_id)
        REFERENCES dbo.Carts (cart_id) ON DELETE CASCADE,
    CONSTRAINT FK_CartItems_Products FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT UQ_CartItems_CartProduct UNIQUE (cart_id, product_id),
    CONSTRAINT CK_CartItems_Quantity CHECK (quantity > 0)
);
GO

-- 3.3 Bảng ShiftReports (Staff chốt ca & kiểm kê tiền; Manager đối soát doanh thu thực tế vs hệ thống)
CREATE TABLE dbo.ShiftReports (
    shift_id                 INT IDENTITY(1,1) NOT NULL,
    shift_code               VARCHAR(30)       NOT NULL,
    staff_id                 INT               NOT NULL,
    opened_at                DATETIME2(0)      NOT NULL CONSTRAINT DF_ShiftReports_OpenedAt DEFAULT (SYSDATETIME()),
    closed_at                DATETIME2(0)      NULL,
    opening_cash             DECIMAL(18,2)     NOT NULL CONSTRAINT DF_ShiftReports_OpeningCash DEFAULT (0),
    system_cash_revenue      DECIMAL(18,2)     NOT NULL CONSTRAINT DF_ShiftReports_SystemCash DEFAULT (0),
    system_qr_revenue        DECIMAL(18,2)     NOT NULL CONSTRAINT DF_ShiftReports_SystemQr DEFAULT (0),
    declared_cash            DECIMAL(18,2)     NULL,
    actual_verified_cash     DECIMAL(18,2)     NULL,
    cash_discrepancy         AS (
        CASE
            WHEN declared_cash IS NULL THEN NULL
            ELSE declared_cash - (opening_cash + system_cash_revenue)
        END
    ) PERSISTED,
    reconciliation_status    VARCHAR(20)       NOT NULL CONSTRAINT DF_ShiftReports_Status DEFAULT ('OPEN'),
    reconciled_by_manager_id INT               NULL,
    reconciled_at            DATETIME2(0)      NULL,
    staff_note               NVARCHAR(500)     NULL,
    manager_note             NVARCHAR(500)     NULL,

    CONSTRAINT PK_ShiftReports PRIMARY KEY CLUSTERED (shift_id),
    CONSTRAINT UQ_ShiftReports_Code UNIQUE (shift_code),
    CONSTRAINT FK_ShiftReports_Staff FOREIGN KEY (staff_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_ShiftReports_Manager FOREIGN KEY (reconciled_by_manager_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_ShiftReports_OpeningCash CHECK (opening_cash >= 0),
    CONSTRAINT CK_ShiftReports_SystemCash CHECK (system_cash_revenue >= 0),
    CONSTRAINT CK_ShiftReports_SystemQr CHECK (system_qr_revenue >= 0),
    CONSTRAINT CK_ShiftReports_DeclaredCash CHECK (declared_cash IS NULL OR declared_cash >= 0),
    CONSTRAINT CK_ShiftReports_VerifiedCash CHECK (actual_verified_cash IS NULL OR actual_verified_cash >= 0),
    CONSTRAINT CK_ShiftReports_Status CHECK (reconciliation_status IN ('OPEN', 'SUBMITTED', 'MATCHED', 'DISCREPANCY', 'RESOLVED'))
);
GO

CREATE NONCLUSTERED INDEX IX_ShiftReports_StaffStatus
    ON dbo.ShiftReports (staff_id, reconciliation_status);
GO

-- 3.4 Bảng Orders (Đơn hàng Online của Customer & Đơn POS tại quầy của Staff)
CREATE TABLE dbo.Orders (
    order_id         INT IDENTITY(1,1) NOT NULL,
    order_code       VARCHAR(30)       NOT NULL,
    customer_id      INT               NULL,
    staff_id         INT               NULL,
    shift_id         INT               NULL,
    order_type       VARCHAR(20)       NOT NULL CONSTRAINT DF_Orders_Type DEFAULT ('ONLINE'),
    total_amount     DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Orders_Total DEFAULT (0),
    order_status     VARCHAR(20)       NOT NULL CONSTRAINT DF_Orders_Status DEFAULT ('PENDING'),
    receiver_name    NVARCHAR(100)     NULL,
    receiver_phone   VARCHAR(20)       NULL,
    shipping_address NVARCHAR(255)     NULL,
    note             NVARCHAR(500)     NULL,
    created_at       DATETIME2(0)      NOT NULL CONSTRAINT DF_Orders_CreatedAt DEFAULT (SYSDATETIME()),
    updated_at       DATETIME2(0)      NULL,

    CONSTRAINT PK_Orders PRIMARY KEY CLUSTERED (order_id),
    CONSTRAINT UQ_Orders_Code UNIQUE (order_code),
    CONSTRAINT FK_Orders_Customer FOREIGN KEY (customer_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Orders_Staff FOREIGN KEY (staff_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Orders_Shift FOREIGN KEY (shift_id) REFERENCES dbo.ShiftReports (shift_id),
    CONSTRAINT CK_Orders_Total CHECK (total_amount >= 0),
    CONSTRAINT CK_Orders_Type CHECK (order_type IN ('ONLINE', 'POS')),
    CONSTRAINT CK_Orders_Status CHECK (order_status IN ('PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPING', 'COMPLETED', 'CANCELLED'))
);
GO

CREATE NONCLUSTERED INDEX IX_Orders_CustomerCreated
    ON dbo.Orders (customer_id, created_at DESC);
GO

CREATE NONCLUSTERED INDEX IX_Orders_ShiftId
    ON dbo.Orders (shift_id);
GO

-- 3.5 Bảng OrderItems (Chi tiết đơn hàng - liên kết lô hàng để truy xuất & trừ tồn)
CREATE TABLE dbo.OrderItems (
    order_item_id INT IDENTITY(1,1) NOT NULL,
    order_id      INT               NOT NULL,
    product_id    INT               NOT NULL,
    batch_id      INT               NULL,
    quantity      DECIMAL(10,3)     NOT NULL,
    unit_price    DECIMAL(18,2)     NOT NULL,
    line_total    AS (CAST(quantity * unit_price AS DECIMAL(18,2))) PERSISTED,

    CONSTRAINT PK_OrderItems PRIMARY KEY CLUSTERED (order_item_id),
    CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (order_id)
        REFERENCES dbo.Orders (order_id) ON DELETE CASCADE,
    CONSTRAINT FK_OrderItems_Products FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT FK_OrderItems_Batches FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT CK_OrderItems_Quantity CHECK (quantity > 0),
    CONSTRAINT CK_OrderItems_UnitPrice CHECK (unit_price >= 0)
);
GO

-- 3.6 Bảng Payments (Thanh toán Quét QR cho Customer & Tiền mặt / QR tại quầy cho Staff)
CREATE TABLE dbo.Payments (
    payment_id           INT IDENTITY(1,1) NOT NULL,
    order_id             INT               NOT NULL,
    payment_method       VARCHAR(20)       NOT NULL,
    amount               DECIMAL(18,2)     NOT NULL,
    payment_status       VARCHAR(20)       NOT NULL CONSTRAINT DF_Payments_Status DEFAULT ('PENDING'),
    qr_reference         VARCHAR(100)      NULL,
    transaction_code     VARCHAR(100)      NULL,
    paid_at              DATETIME2(0)      NULL,
    confirmed_by_user_id INT               NULL,
    created_at           DATETIME2(0)      NOT NULL CONSTRAINT DF_Payments_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Payments PRIMARY KEY CLUSTERED (payment_id),
    CONSTRAINT FK_Payments_Orders FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_Payments_ConfirmedBy FOREIGN KEY (confirmed_by_user_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Payments_Method CHECK (payment_method IN ('QR_TRANSFER', 'CASH')),
    CONSTRAINT CK_Payments_Status CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
    CONSTRAINT CK_Payments_Amount CHECK (amount >= 0)
);
GO

CREATE NONCLUSTERED INDEX IX_Payments_OrderStatus
    ON dbo.Payments (order_id, payment_status);
GO

-- 3.7 Bảng Deliveries (Giao hàng & Xác nhận giao hàng của Shipper)
CREATE TABLE dbo.Deliveries (
    delivery_id     INT IDENTITY(1,1) NOT NULL,
    order_id        INT               NOT NULL,
    shipper_id      INT               NULL,
    delivery_status VARCHAR(20)       NOT NULL CONSTRAINT DF_Deliveries_Status DEFAULT ('PENDING'),
    assigned_at     DATETIME2(0)      NULL,
    delivered_at    DATETIME2(0)      NULL,
    proof_image_url VARCHAR(255)      NULL,
    delivery_note   NVARCHAR(500)     NULL,

    CONSTRAINT PK_Deliveries PRIMARY KEY CLUSTERED (delivery_id),
    CONSTRAINT UQ_Deliveries_OrderId UNIQUE (order_id),
    CONSTRAINT FK_Deliveries_Orders FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_Deliveries_Shipper FOREIGN KEY (shipper_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Deliveries_Status CHECK (delivery_status IN ('PENDING', 'ASSIGNED', 'DELIVERING', 'DELIVERED', 'FAILED'))
);
GO

CREATE NONCLUSTERED INDEX IX_Deliveries_ShipperStatus
    ON dbo.Deliveries (shipper_id, delivery_status);
GO

/* ============================================================================
   DỮ LIỆU MẪU (SEED DATA) CHO ĐẦY ĐỦ 6 ROLES & LUỒNG NGHIỆP VỤ CƠ BẢN
   ============================================================================ */

-- 4.1 Seed 6 Roles
INSERT INTO dbo.Roles (role_code, role_name, description)
VALUES
    ('ADMIN',           N'Quản trị viên',            N'CRUD tài khoản và phân quyền người dùng'),
    ('MANAGER',         N'Quản lý cửa hàng',         N'Nắm giữ thu nhập, trả phí nhập kho và đối soát doanh thu chốt ca'),
    ('STAFF',           N'Nhân viên bán hàng',       N'Thanh toán tại quầy, kiểm kê tiền và chốt ca làm việc'),
    ('WAREHOUSE_STAFF', N'Nhân viên quản lý kho',    N'Nhập kho, xác nhận số lượng theo lô và kiểm kê số lượng tồn kho'),
    ('SHIPPER',         N'Nhân viên giao hàng',      N'Nhận đơn và xác nhận giao hàng cho khách'),
    ('CUSTOMER',        N'Khách hàng',               N'Thêm vào giỏ hàng, mua hàng, thanh toán quét QR và quản lý hồ sơ');
GO

-- 4.2 Seed 6 Tài khoản mẫu (Mật khẩu đã mã hóa PBKDF2WithHmacSHA256)
--     1. admin@freshfood.vn      -> Admin@123
--     2. manager@freshfood.vn    -> Manager@123
--     3. staff@freshfood.vn      -> Staff@123
--     4. warehouse@freshfood.vn  -> Warehouse@123
--     5. shipper@freshfood.vn    -> Shipper@123
--     6. customer@freshfood.vn   -> Customer@123
INSERT INTO dbo.Users (email, password_hash, full_name, phone, address, role_id, is_active)
VALUES
    (
        'admin@freshfood.vn',
        'pbkdf2_sha256$65536$5LiEN7gwoBT/UGSDyUOJow==$lrHvFL8qUWo4lz5RpTz4IJQW11Kuv1Qk45Pbh9JPoxw=',
        N'Nguyễn Thế Duy',
        '0901000001',
        N'Khu Công nghệ cao Hòa Lạc, Thạch Thất, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'ADMIN'),
        1
    ),
    (
        'manager@freshfood.vn',
        'pbkdf2_sha256$65536$YRbtBaWCa57zffVkHwOsVw==$0XLCRD4q6jEiCtnka+6o2tgm8JCqGqPnADIVJlJZDic=',
        N'Phạm Tuấn Dũng',
        '0901000002',
        N'123 Đường Láng, Đống Đa, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'MANAGER'),
        1
    ),
    (
        'staff@freshfood.vn',
        'pbkdf2_sha256$65536$H5kr+CbsIEVQdgbnjQXrfQ==$qbH0O2gD3uZRhzTa0rncosGORi99NN7/c7curuHeK+c=',
        N'Lê Thu Hà',
        '0901000003',
        N'56 Trần Duy Hưng, Cầu Giấy, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'STAFF'),
        1
    ),
    (
        'warehouse@freshfood.vn',
        'pbkdf2_sha256$65536$XAAkuE8zj2T3Tp69TpKX4A==$NqPdYGq8IfMZheUgGhOANHMVv9bvKT40mymbmUIhcs4=',
        N'Mai Đoàn Trung Kiên',
        '0901000004',
        N'88 Nguyễn Trãi, Thanh Xuân, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'WAREHOUSE_STAFF'),
        1
    ),
    (
        'shipper@freshfood.vn',
        'pbkdf2_sha256$65536$esUyOCi1IdjQERbIQXfiMw==$poW/ktLrSq/FFYwc6OtMKi7sQIpdHCvpCyucqBtZx2s=',
        N'Trần Minh Hoàng',
        '0901000005',
        N'12 Phạm Văn Đồng, Bắc Từ Liêm, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'SHIPPER'),
        1
    ),
    (
        'customer@freshfood.vn',
        'pbkdf2_sha256$65536$apd+gCAy9iJu43qeHrTbYA==$Yxsa4Y60g+s1OsoZ/6JbQyOrNnlVwt9CcrXQZL5tYQo=',
        N'Nguyễn Văn A',
        '0912345678',
        N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'CUSTOMER'),
        1
    );
GO

-- 4.3 Seed Danh mục, Sản phẩm & Nhà cung cấp
INSERT INTO dbo.Categories (category_name, description)
VALUES
    (N'Thịt lợn mát',    N'Thịt lợn sạch bảo quản mát theo tiêu chuẩn kiểm dịch'),
    (N'Thịt bò tươi',    N'Thịt bò nội và bò nhập khẩu tươi ngon'),
    (N'Thịt gia cầm',    N'Thịt gà, vịt sơ chế sạch đóng khay');
GO

INSERT INTO dbo.Products (category_id, sku, product_name, unit, unit_price, description)
VALUES
    ((SELECT category_id FROM dbo.Categories WHERE category_name = N'Thịt lợn mát'), 'PORK-BC-01', N'Ba chỉ lợn mát',    N'kg', 165000, N'Ba chỉ rọi rút sườn tươi mát'),
    ((SELECT category_id FROM dbo.Categories WHERE category_name = N'Thịt lợn mát'), 'PORK-SN-02', N'Sườn non lợn mát',  N'kg', 195000, N'Sườn non ít mỡ, thích hợp nướng hoặc sốt'),
    ((SELECT category_id FROM dbo.Categories WHERE category_name = N'Thịt bò tươi'), 'BEEF-TN-01', N'Thăn nội bò tươi',  N'kg', 340000, N'Thăn nội bò mềm ngọt'),
    ((SELECT category_id FROM dbo.Categories WHERE category_name = N'Thịt gia cầm'), 'CHIK-UC-01', N'Ức gà phi lê tươi', N'kg',  95000, N'Ức gà bỏ da đóng khay sạch');
GO

INSERT INTO dbo.Suppliers (supplier_name, contact_name, phone, email, address)
VALUES
    (N'Công ty CP Chăn nuôi MeatFresh', N'Nguyễn Văn Hùng', '02438889999', 'sales@meatfresh.vn', N'KCN Quang Minh, Mê Linh, Hà Nội'),
    (N'Trang trại Bò sạch Ba Vì',      N'Trần Quốc Bảo',   '02437776666', 'bavi@freshbeef.vn',  N'Xã Vân Hòa, Ba Vì, Hà Nội');
GO

-- 4.4 Seed Phiếu nhập kho & Lô thịt (Warehouse Staff xác nhận + Manager thanh toán)
INSERT INTO dbo.ImportReceipts
    (receipt_code, supplier_id, warehouse_staff_id, total_cost, receipt_status, payment_status, paid_by_manager_id, paid_at, note)
VALUES
    (
        'PN-20261203-001',
        (SELECT supplier_id FROM dbo.Suppliers WHERE supplier_name = N'Công ty CP Chăn nuôi MeatFresh'),
        (SELECT user_id FROM dbo.Users WHERE email = 'warehouse@freshfood.vn'),
        8000000,
        'CONFIRMED',
        'PAID',
        (SELECT user_id FROM dbo.Users WHERE email = 'manager@freshfood.vn'),
        SYSDATETIME(),
        N'Đã kiểm đếm đủ khối lượng theo lô và Manager đã thanh toán chuyển khoản'
    ),
    (
        'PN-20261203-002',
        (SELECT supplier_id FROM dbo.Suppliers WHERE supplier_name = N'Trang trại Bò sạch Ba Vì'),
        (SELECT user_id FROM dbo.Users WHERE email = 'warehouse@freshfood.vn'),
        5200000,
        'CONFIRMED',
        'UNPAID',
        NULL,
        NULL,
        N'Đã xác nhận nhập kho — chờ Manager duyệt thanh toán phí nhập kho'
    );
GO

INSERT INTO dbo.ProductBatches
    (batch_code, receipt_id, product_id, import_quantity, remaining_quantity, import_unit_cost, manufacture_date, expiry_date, quarantine_qr_code, batch_status)
VALUES
    (
        'LOT-PORK-20261203-01',
        (SELECT receipt_id FROM dbo.ImportReceipts WHERE receipt_code = 'PN-20261203-001'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'),
        40.000, 38.500, 125000, '2026-12-03', '2026-12-06', 'QR-KD-20261203-001', 'ACTIVE'
    ),
    (
        'LOT-PORK-20261203-02',
        (SELECT receipt_id FROM dbo.ImportReceipts WHERE receipt_code = 'PN-20261203-001'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-SN-02'),
        20.000, 19.000, 150000, '2026-12-03', '2026-12-06', 'QR-KD-20261203-002', 'ACTIVE'
    ),
    (
        'LOT-BEEF-20261203-01',
        (SELECT receipt_id FROM dbo.ImportReceipts WHERE receipt_code = 'PN-20261203-002'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'BEEF-TN-01'),
        20.000, 19.500, 260000, '2026-12-03', '2026-12-07', 'QR-KD-20261203-003', 'ACTIVE'
    );
GO

-- 4.5 Seed Phiếu kiểm kê kho (Warehouse Staff kiểm kê)
INSERT INTO dbo.InventoryAudits (audit_code, warehouse_staff_id, audit_status, reviewed_by_manager_id, reviewed_at, note)
VALUES
    (
        'KK-20261203-001',
        (SELECT user_id FROM dbo.Users WHERE email = 'warehouse@freshfood.vn'),
        'COMPLETED',
        NULL,
        NULL,
        N'Kiểm kê cuối buổi sáng — ba chỉ hao hụt nhẹ do rỉ nước tự nhiên'
    );
GO

INSERT INTO dbo.InventoryAuditItems (audit_id, batch_id, system_quantity, actual_quantity, reason)
VALUES
    (
        (SELECT audit_id FROM dbo.InventoryAudits WHERE audit_code = 'KK-20261203-001'),
        (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'LOT-PORK-20261203-01'),
        38.500, 38.300, N'Hao hụt tự nhiên 0.2kg trong tủ mát'
    ),
    (
        (SELECT audit_id FROM dbo.InventoryAudits WHERE audit_code = 'KK-20261203-001'),
        (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'LOT-BEEF-20261203-01'),
        19.500, 19.500, N'Khớp sổ sách'
    );
GO

-- 4.6 Seed Chốt ca & Đối soát doanh thu (Staff chốt ca + Manager đối soát)
INSERT INTO dbo.ShiftReports
    (shift_code, staff_id, closed_at, opening_cash, system_cash_revenue, system_qr_revenue, declared_cash, actual_verified_cash, reconciliation_status, reconciled_by_manager_id, reconciled_at, staff_note, manager_note)
VALUES
    (
        'CA-20261203-SANG',
        (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn'),
        SYSDATETIME(),
        1000000,
        360000,
        442500,
        1360000,
        1360000,
        'MATCHED',
        (SELECT user_id FROM dbo.Users WHERE email = 'manager@freshfood.vn'),
        SYSDATETIME(),
        N'Đã kiểm kê tiền két đầy đủ cuối ca sáng',
        N'Doanh thu tiền mặt và chuyển khoản QR khớp 100% với hệ thống'
    );
GO

-- 4.7 Seed Giỏ hàng của Customer
INSERT INTO dbo.Carts (customer_id)
VALUES ((SELECT user_id FROM dbo.Users WHERE email = 'customer@freshfood.vn'));
GO

INSERT INTO dbo.CartItems (cart_id, product_id, quantity)
VALUES
    (
        (SELECT c.cart_id FROM dbo.Carts c INNER JOIN dbo.Users u ON c.customer_id = u.user_id WHERE u.email = 'customer@freshfood.vn'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'CHIK-UC-01'),
        1.500
    );
GO

-- 4.8 Seed Đơn hàng mẫu (1 Online trả QR có Shipper giao + 1 POS tiền mặt gắn vào ca Staff)
INSERT INTO dbo.Orders
    (order_code, customer_id, staff_id, shift_id, order_type, total_amount, order_status, receiver_name, receiver_phone, shipping_address, note)
VALUES
    (
        'ORD-20261203-001',
        (SELECT user_id FROM dbo.Users WHERE email = 'customer@freshfood.vn'),
        NULL,
        (SELECT shift_id FROM dbo.ShiftReports WHERE shift_code = 'CA-20261203-SANG'),
        'ONLINE',
        442500,
        'SHIPPING',
        N'Nguyễn Văn A',
        '0912345678',
        N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội',
        N'Giao trước 11h30, thái mỏng ba chỉ giúp shop'
    ),
    (
        'ORD-20261203-002',
        NULL,
        (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn'),
        (SELECT shift_id FROM dbo.ShiftReports WHERE shift_code = 'CA-20261203-SANG'),
        'POS',
        360000,
        'COMPLETED',
        N'Khách mua trực tiếp tại quầy',
        NULL,
        NULL,
        N'Thanh toán tiền mặt tại quầy'
    );
GO

INSERT INTO dbo.OrderItems (order_id, product_id, batch_id, quantity, unit_price)
VALUES
    (
        (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20261203-001'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'),
        (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'LOT-PORK-20261203-01'),
        1.500, 165000
    ),
    (
        (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20261203-001'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-SN-02'),
        (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'LOT-PORK-20261203-02'),
        1.000, 195000
    ),
    (
        (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20261203-002'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'BEEF-TN-01'),
        (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'LOT-BEEF-20261203-01'),
        0.500, 340000
    ),
    (
        (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20261203-002'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'CHIK-UC-01'),
        NULL,
        2.000, 95000
    );
GO

-- Cập nhật lại total_amount chuẩn theo tổng line_total
UPDATE o
SET o.total_amount = s.calc_total
FROM dbo.Orders o
INNER JOIN (
    SELECT order_id, SUM(line_total) AS calc_total
    FROM dbo.OrderItems
    GROUP BY order_id
) s ON o.order_id = s.order_id;
GO

-- 4.9 Seed Thanh toán (QR cho đơn Online & Tiền mặt cho đơn POS)
INSERT INTO dbo.Payments (order_id, payment_method, amount, payment_status, qr_reference, transaction_code, paid_at, confirmed_by_user_id)
VALUES
    (
        (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20261203-001'),
        'QR_TRANSFER',
        (SELECT total_amount FROM dbo.Orders WHERE order_code = 'ORD-20261203-001'),
        'PAID',
        'FFM-ORD-20261203-001',
        'VCB202612030915001',
        SYSDATETIME(),
        NULL
    ),
    (
        (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20261203-002'),
        'CASH',
        (SELECT total_amount FROM dbo.Orders WHERE order_code = 'ORD-20261203-002'),
        'PAID',
        NULL,
        NULL,
        SYSDATETIME(),
        (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn')
    );
GO

-- 4.10 Seed Giao hàng của Shipper cho đơn Online
INSERT INTO dbo.Deliveries (order_id, shipper_id, delivery_status, assigned_at, delivery_note)
VALUES
    (
        (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20261203-001'),
        (SELECT user_id FROM dbo.Users WHERE email = 'shipper@freshfood.vn'),
        'DELIVERING',
        SYSDATETIME(),
        N'Shipper đã nhận hàng từ cửa hàng, đang giao tới Cầu Giấy'
    );
GO

-- ============================================================================
-- 5. Kiểm tra nhanh các bảng & dữ liệu mẫu sau khi chạy script
-- ============================================================================
SELECT u.user_id, u.email, u.full_name, u.phone, r.role_code, r.role_name, u.is_active
FROM dbo.Users u
INNER JOIN dbo.Roles r ON u.role_id = r.role_id
ORDER BY u.user_id;

SELECT name AS table_name
FROM sys.tables
ORDER BY name;
GO
