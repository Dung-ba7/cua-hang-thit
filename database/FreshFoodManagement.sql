/* ============================================================================
   Database : FreshFoodManagement (Fresh Meat Store Management System - FMSMS)
   DBMS     : Microsoft SQL Server (T-SQL)
   Version  : v4 — Optimized Lean Schema (24 Core Tables · Single-Store · Email-only)
   Scope    :
     - 6 Roles / Actors:
         1. ADMIN    : CRUD tài khoản, đặt lại mật khẩu qua Email, phân quyền vai trò
         2. MANAGER  : Kiêm Chủ tiệm (cấu hình cửa hàng, giá, khuyến mãi, NCC & trả phí
                       nhập kho, duyệt điều chỉnh kho/ca/hoàn tiền/COD, thu hồi lô, báo cáo)
         3. STAFF    : Gộp Bán hàng POS (+ tạm giữ hóa đơn 'HELD'), Ca bán hàng,
                       Nhận hàng nhập QC, Kho theo lô FEFO, Sơ chế, Kiểm kê, Tem QR, Xử lý đơn
         4. SHIPPER  : Nhận đơn giao lân cận, cập nhật trạng thái & bằng chứng, thu & bàn giao COD
         5. CUSTOMER : Đăng nhập Email+MK, Profile, Giỏ hàng, Đặt mua, Thanh toán QR,
                       Xác nhận chênh lệch cân qua Web/Email, Phản ánh đơn
         6. GUEST    : Khách vãng lai không cần tài khoản (xem hàng, quét QR /t/:code,
                       gửi phản ánh, đặt hàng tạo bản ghi Customers với user_id = NULL)
     - Mã hóa mật khẩu: PBKDF2WithHmacSHA256 (65,536 iterations, 16-byte random salt)
       Tương thích trực tiếp với com.freshfood.util.PasswordUtil & UserDAO.java
   ============================================================================ */

-- 1. Tạo Database nếu chưa tồn tại
IF DB_ID(N'FreshFoodManagement') IS NULL
BEGIN
    CREATE DATABASE [FreshFoodManagement];
END
GO

USE [FreshFoodManagement];
GO

-- 2. Xóa 24 bảng theo đúng thứ tự ngược khóa ngoại (an toàn khi chạy lại từ đầu)
IF OBJECT_ID(N'dbo.Feedback', N'U') IS NOT NULL            DROP TABLE dbo.Feedback;
IF OBJECT_ID(N'dbo.Recalls', N'U') IS NOT NULL             DROP TABLE dbo.Recalls;
IF OBJECT_ID(N'dbo.QrLabels', N'U') IS NOT NULL            DROP TABLE dbo.QrLabels;
IF OBJECT_ID(N'dbo.Deliveries', N'U') IS NOT NULL          DROP TABLE dbo.Deliveries;
IF OBJECT_ID(N'dbo.Payments', N'U') IS NOT NULL            DROP TABLE dbo.Payments;
IF OBJECT_ID(N'dbo.OrderItems', N'U') IS NOT NULL          DROP TABLE dbo.OrderItems;
IF OBJECT_ID(N'dbo.Orders', N'U') IS NOT NULL              DROP TABLE dbo.Orders;
IF OBJECT_ID(N'dbo.ShiftReports', N'U') IS NOT NULL        DROP TABLE dbo.ShiftReports;
IF OBJECT_ID(N'dbo.CartItems', N'U') IS NOT NULL           DROP TABLE dbo.CartItems;
IF OBJECT_ID(N'dbo.Customers', N'U') IS NOT NULL           DROP TABLE dbo.Customers;
IF OBJECT_ID(N'dbo.StockAdjustments', N'U') IS NOT NULL    DROP TABLE dbo.StockAdjustments;
IF OBJECT_ID(N'dbo.ProductBatches', N'U') IS NOT NULL      DROP TABLE dbo.ProductBatches;
IF OBJECT_ID(N'dbo.GoodsReceipts', N'U') IS NOT NULL       DROP TABLE dbo.GoodsReceipts;
IF OBJECT_ID(N'dbo.PurchaseOrderItems', N'U') IS NOT NULL  DROP TABLE dbo.PurchaseOrderItems;
IF OBJECT_ID(N'dbo.PurchaseOrders', N'U') IS NOT NULL      DROP TABLE dbo.PurchaseOrders;
IF OBJECT_ID(N'dbo.Suppliers', N'U') IS NOT NULL           DROP TABLE dbo.Suppliers;
IF OBJECT_ID(N'dbo.Promotions', N'U') IS NOT NULL          DROP TABLE dbo.Promotions;
IF OBJECT_ID(N'dbo.PriceHistory', N'U') IS NOT NULL        DROP TABLE dbo.PriceHistory;
IF OBJECT_ID(N'dbo.Products', N'U') IS NOT NULL            DROP TABLE dbo.Products;
IF OBJECT_ID(N'dbo.Categories', N'U') IS NOT NULL          DROP TABLE dbo.Categories;
IF OBJECT_ID(N'dbo.StoreSettings', N'U') IS NOT NULL       DROP TABLE dbo.StoreSettings;
IF OBJECT_ID(N'dbo.PasswordResetTokens', N'U') IS NOT NULL DROP TABLE dbo.PasswordResetTokens;
IF OBJECT_ID(N'dbo.Users', N'U') IS NOT NULL               DROP TABLE dbo.Users;
IF OBJECT_ID(N'dbo.Roles', N'U') IS NOT NULL               DROP TABLE dbo.Roles;
GO

/* ============================================================================
   NHÓM 1: TÀI KHOẢN, PHÂN QUYỀN & CẤU HÌNH CỬA HÀNG (4 BẢNG)
   ============================================================================ */

-- 1.1 Bảng Roles (5 vai trò đăng nhập + danh sách quyền JSON gọn nhẹ; GUEST không cần đăng nhập)
CREATE TABLE dbo.Roles (
    role_id          INT IDENTITY(1,1) NOT NULL,
    role_code        VARCHAR(30)       NOT NULL,
    role_name        NVARCHAR(100)     NOT NULL,
    permissions_json NVARCHAR(MAX)     NULL,
    description      NVARCHAR(255)     NULL,

    CONSTRAINT PK_Roles PRIMARY KEY CLUSTERED (role_id),
    CONSTRAINT UQ_Roles_RoleCode UNIQUE (role_code)
);
GO

-- 1.2 Bảng Users (Tài khoản đăng nhập Email + Mật khẩu mã hóa, Profile, Quản lý nhân sự)
CREATE TABLE dbo.Users (
    user_id        INT IDENTITY(1,1) NOT NULL,
    email          VARCHAR(100)      NOT NULL,
    password_hash  VARCHAR(255)      NOT NULL,
    full_name      NVARCHAR(100)     NOT NULL,
    phone          VARCHAR(20)       NULL,
    address        NVARCHAR(255)     NULL,
    avatar_url     VARCHAR(255)      NULL,
    role_id        INT               NOT NULL,
    account_status VARCHAR(20)       NOT NULL CONSTRAINT DF_Users_Status DEFAULT ('ACTIVE'),
    is_active      BIT               NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT (1),
    hired_date     DATE              NULL,
    created_at     DATETIME2(0)      NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT (SYSDATETIME()),
    updated_at     DATETIME2(0)      NULL,
    last_login_at  DATETIME2(0)      NULL,

    CONSTRAINT PK_Users PRIMARY KEY CLUSTERED (user_id),
    CONSTRAINT UQ_Users_Email UNIQUE (email),
    CONSTRAINT FK_Users_Roles FOREIGN KEY (role_id) REFERENCES dbo.Roles (role_id),
    CONSTRAINT CK_Users_Email_NotEmpty CHECK (LEN(LTRIM(RTRIM(email))) > 0),
    CONSTRAINT CK_Users_FullName_NotEmpty CHECK (LEN(LTRIM(RTRIM(full_name))) > 0),
    CONSTRAINT CK_Users_Phone_NotBlank CHECK (phone IS NULL OR LEN(LTRIM(RTRIM(phone))) > 0),
    CONSTRAINT CK_Users_AccountStatus CHECK (account_status IN ('INVITED', 'ACTIVE', 'INACTIVE'))
);
GO

CREATE UNIQUE NONCLUSTERED INDEX UQ_Users_Phone
    ON dbo.Users (phone)
    WHERE phone IS NOT NULL;
GO

CREATE NONCLUSTERED INDEX IX_Users_RoleId
    ON dbo.Users (role_id);
GO

-- 1.3 Bảng PasswordResetTokens (Quên & đặt lại mật khẩu qua Email)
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

-- 1.4 Bảng StoreSettings (Cấu hình 1 cửa hàng duy nhất: thông tin, vùng giao, khung giờ, quầy POS)
CREATE TABLE dbo.StoreSettings (
    setting_id               INT           NOT NULL CONSTRAINT DF_StoreSettings_Id DEFAULT (1),
    store_code               VARCHAR(10)   NOT NULL,
    store_name               NVARCHAR(150) NOT NULL,
    address                  NVARCHAR(255) NOT NULL,
    phone                    VARCHAR(20)   NOT NULL,
    email                    VARCHAR(100)  NULL,
    tax_code                 VARCHAR(30)   NULL,
    opening_hours_json       NVARCHAR(MAX) NULL,
    delivery_zones_json      NVARCHAR(MAX) NULL,
    time_slots_json          NVARCHAR(MAX) NULL,
    pos_counters_json        NVARCHAR(MAX) NULL,
    weight_tolerance_percent DECIMAL(5,2)  NOT NULL CONSTRAINT DF_StoreSettings_TolPct DEFAULT (5.00),
    weight_tolerance_gram    INT           NOT NULL CONSTRAINT DF_StoreSettings_TolGram DEFAULT (30),
    auto_approve_shift_diff  DECIMAL(18,2) NOT NULL CONSTRAINT DF_StoreSettings_ShiftDiff DEFAULT (20000),
    updated_by               INT           NULL,
    updated_at               DATETIME2(0)  NOT NULL CONSTRAINT DF_StoreSettings_UpdatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_StoreSettings PRIMARY KEY CLUSTERED (setting_id),
    CONSTRAINT CK_StoreSettings_SingleRow CHECK (setting_id = 1),
    CONSTRAINT FK_StoreSettings_UpdatedBy FOREIGN KEY (updated_by) REFERENCES dbo.Users (user_id)
);
GO

/* ============================================================================
   NHÓM 2: DANH MỤC, SẢN PHẨM, LỊCH SỬ GIÁ & KHUYẾN MÃI (4 BẢNG)
   ============================================================================ */

-- 2.1 Bảng Categories (Cây danh mục 2 cấp tự tham chiếu)
CREATE TABLE dbo.Categories (
    category_id   INT IDENTITY(1,1) NOT NULL,
    parent_id     INT               NULL,
    category_name NVARCHAR(100)     NOT NULL,
    slug          VARCHAR(120)      NOT NULL,
    description   NVARCHAR(255)     NULL,
    display_order INT               NOT NULL CONSTRAINT DF_Categories_Order DEFAULT (0),
    show_online   BIT               NOT NULL CONSTRAINT DF_Categories_Online DEFAULT (1),
    is_active     BIT               NOT NULL CONSTRAINT DF_Categories_Active DEFAULT (1),
    created_at    DATETIME2(0)      NOT NULL CONSTRAINT DF_Categories_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Categories PRIMARY KEY CLUSTERED (category_id),
    CONSTRAINT UQ_Categories_Slug UNIQUE (slug),
    CONSTRAINT FK_Categories_Parent FOREIGN KEY (parent_id) REFERENCES dbo.Categories (category_id)
);
GO

-- 2.2 Bảng Products (Sản phẩm thịt tươi bán theo cân hoặc quy cách + tùy chọn sơ chế)
CREATE TABLE dbo.Products (
    product_id              INT IDENTITY(1,1) NOT NULL,
    category_id             INT               NOT NULL,
    sku                     VARCHAR(40)       NOT NULL,
    product_name            NVARCHAR(150)     NOT NULL,
    sale_mode               VARCHAR(20)       NOT NULL CONSTRAINT DF_Products_SaleMode DEFAULT ('WEIGHT'),
    unit                    NVARCHAR(30)      NOT NULL CONSTRAINT DF_Products_Unit DEFAULT (N'kg'),
    unit_price              DECIMAL(18,2)     NOT NULL,
    wholesale_price         DECIMAL(18,2)     NULL,
    cost_price              DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Products_CostPrice DEFAULT (0),
    ref_weight_gram         INT               NULL,
    min_weight_gram         INT               NULL,
    weight_step_gram        INT               NULL,
    processing_options_json NVARCHAR(MAX)     NULL,
    storage_type            VARCHAR(20)       NOT NULL CONSTRAINT DF_Products_Storage DEFAULT ('CHILLED'),
    origin_info             NVARCHAR(255)     NULL,
    storage_guide           NVARCHAR(255)     NULL,
    image_url               VARCHAR(255)      NULL,
    description             NVARCHAR(500)     NULL,
    sell_status             VARCHAR(20)       NOT NULL CONSTRAINT DF_Products_SellStatus DEFAULT ('SELLING'),
    created_at              DATETIME2(0)      NOT NULL CONSTRAINT DF_Products_CreatedAt DEFAULT (SYSDATETIME()),
    updated_at              DATETIME2(0)      NULL,

    CONSTRAINT PK_Products PRIMARY KEY CLUSTERED (product_id),
    CONSTRAINT UQ_Products_Sku UNIQUE (sku),
    CONSTRAINT FK_Products_Categories FOREIGN KEY (category_id) REFERENCES dbo.Categories (category_id),
    CONSTRAINT CK_Products_SaleMode CHECK (sale_mode IN ('WEIGHT', 'UNIT')),
    CONSTRAINT CK_Products_Storage CHECK (storage_type IN ('CHILLED', 'FROZEN', 'AMBIENT')),
    CONSTRAINT CK_Products_SellStatus CHECK (sell_status IN ('SELLING', 'OUT_OF_STOCK', 'STOPPED')),
    CONSTRAINT CK_Products_Prices CHECK (unit_price >= 0 AND cost_price >= 0 AND (wholesale_price IS NULL OR wholesale_price >= 0))
);
GO

CREATE NONCLUSTERED INDEX IX_Products_CategoryStatus
    ON dbo.Products (category_id, sell_status);
GO

-- 2.3 Bảng PriceHistory (Lịch sử thay đổi giá bán có lý do & người sửa)
CREATE TABLE dbo.PriceHistory (
    price_history_id INT IDENTITY(1,1) NOT NULL,
    product_id       INT               NOT NULL,
    old_price        DECIMAL(18,2)     NOT NULL,
    new_price        DECIMAL(18,2)     NOT NULL,
    effective_from   DATE              NOT NULL,
    reason           NVARCHAR(255)     NOT NULL,
    changed_by       INT               NOT NULL,
    changed_at       DATETIME2(0)      NOT NULL CONSTRAINT DF_PriceHistory_ChangedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_PriceHistory PRIMARY KEY CLUSTERED (price_history_id),
    CONSTRAINT FK_PriceHistory_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT FK_PriceHistory_ChangedBy FOREIGN KEY (changed_by) REFERENCES dbo.Users (user_id)
);
GO

-- 2.4 Bảng Promotions (Mã giảm giá, combo, miễn ship, giảm hàng gần hạn)
CREATE TABLE dbo.Promotions (
    promotion_id        INT IDENTITY(1,1) NOT NULL,
    promo_code          VARCHAR(30)       NOT NULL,
    coupon_code         VARCHAR(30)       NULL,
    promo_name          NVARCHAR(150)     NOT NULL,
    promo_type          VARCHAR(20)       NOT NULL,
    discount_type       VARCHAR(20)       NOT NULL,
    discount_value      DECIMAL(18,2)     NOT NULL,
    max_discount_amount DECIMAL(18,2)     NULL,
    min_order_amount    DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Promotions_MinOrder DEFAULT (0),
    applicable_channels VARCHAR(20)       NOT NULL CONSTRAINT DF_Promotions_Channels DEFAULT ('ALL'),
    target_product_id   INT               NULL,
    start_at            DATETIME2(0)      NOT NULL,
    end_at              DATETIME2(0)      NOT NULL,
    usage_limit         INT               NULL,
    used_count          INT               NOT NULL CONSTRAINT DF_Promotions_Used DEFAULT (0),
    promo_status        VARCHAR(20)       NOT NULL CONSTRAINT DF_Promotions_Status DEFAULT ('ACTIVE'),
    created_by          INT               NULL,
    created_at          DATETIME2(0)      NOT NULL CONSTRAINT DF_Promotions_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Promotions PRIMARY KEY CLUSTERED (promotion_id),
    CONSTRAINT UQ_Promotions_PromoCode UNIQUE (promo_code),
    CONSTRAINT FK_Promotions_Product FOREIGN KEY (target_product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT FK_Promotions_CreatedBy FOREIGN KEY (created_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Promotions_Type CHECK (promo_type IN ('COUPON', 'COMBO', 'ORDER_VALUE', 'FREE_SHIP', 'WHOLESALE', 'NEAR_EXPIRY')),
    CONSTRAINT CK_Promotions_DiscType CHECK (discount_type IN ('PERCENT', 'FIXED')),
    CONSTRAINT CK_Promotions_Channels CHECK (applicable_channels IN ('ALL', 'POS', 'ONLINE')),
    CONSTRAINT CK_Promotions_Status CHECK (promo_status IN ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'EXPIRED')),
    CONSTRAINT CK_Promotions_Dates CHECK (end_at > start_at)
);
GO

CREATE UNIQUE NONCLUSTERED INDEX UQ_Promotions_CouponCode
    ON dbo.Promotions (coupon_code)
    WHERE coupon_code IS NOT NULL;
GO

/* ============================================================================
   NHÓM 3: NHÀ CUNG CẤP, NHẬP KHO, LÔ THỊT FEFO & ĐIỀU CHỈNH KHO (6 BẢNG)
   ============================================================================ */

-- 3.1 Bảng Suppliers (Nhà cung cấp & đánh giá chất lượng)
CREATE TABLE dbo.Suppliers (
    supplier_id       INT IDENTITY(1,1) NOT NULL,
    supplier_code     VARCHAR(30)       NOT NULL,
    supplier_name     NVARCHAR(150)     NOT NULL,
    contact_name      NVARCHAR(100)     NULL,
    phone             VARCHAR(20)       NOT NULL,
    email             VARCHAR(100)      NULL,
    address           NVARCHAR(255)     NULL,
    payment_term_days INT               NOT NULL CONSTRAINT DF_Suppliers_Term DEFAULT (7),
    certificate_info  NVARCHAR(255)     NULL,
    rating            DECIMAL(3,2)      NULL,
    is_active         BIT               NOT NULL CONSTRAINT DF_Suppliers_Active DEFAULT (1),
    created_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_Suppliers_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Suppliers PRIMARY KEY CLUSTERED (supplier_id),
    CONSTRAINT UQ_Suppliers_Code UNIQUE (supplier_code),
    CONSTRAINT CK_Suppliers_Rating CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5))
);
GO

-- 3.2 Bảng PurchaseOrders (Đơn đặt hàng nhà cung cấp)
CREATE TABLE dbo.PurchaseOrders (
    po_id                  INT IDENTITY(1,1) NOT NULL,
    po_code                VARCHAR(30)       NOT NULL,
    supplier_id            INT               NOT NULL,
    created_by             INT               NOT NULL,
    expected_delivery_date DATE              NOT NULL,
    total_estimated_cost   DECIMAL(18,2)     NOT NULL CONSTRAINT DF_PurchaseOrders_Total DEFAULT (0),
    po_status              VARCHAR(20)       NOT NULL CONSTRAINT DF_PurchaseOrders_Status DEFAULT ('DRAFT'),
    note                   NVARCHAR(500)     NULL,
    created_at             DATETIME2(0)      NOT NULL CONSTRAINT DF_PurchaseOrders_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_PurchaseOrders PRIMARY KEY CLUSTERED (po_id),
    CONSTRAINT UQ_PurchaseOrders_Code UNIQUE (po_code),
    CONSTRAINT FK_PurchaseOrders_Supplier FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers (supplier_id),
    CONSTRAINT FK_PurchaseOrders_CreatedBy FOREIGN KEY (created_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_PurchaseOrders_Status CHECK (po_status IN ('DRAFT', 'SENT', 'RECEIVING', 'COMPLETED', 'CANCELLED'))
);
GO

-- 3.3 Bảng PurchaseOrderItems (Chi tiết sản phẩm đặt hàng NCC)
CREATE TABLE dbo.PurchaseOrderItems (
    po_item_id        INT IDENTITY(1,1) NOT NULL,
    po_id             INT               NOT NULL,
    product_id        INT               NOT NULL,
    ordered_quantity  DECIMAL(10,3)     NOT NULL,
    received_quantity DECIMAL(10,3)     NOT NULL CONSTRAINT DF_POItems_Received DEFAULT (0),
    unit_cost         DECIMAL(18,2)     NOT NULL,

    CONSTRAINT PK_PurchaseOrderItems PRIMARY KEY CLUSTERED (po_item_id),
    CONSTRAINT FK_POItems_PO FOREIGN KEY (po_id)
        REFERENCES dbo.PurchaseOrders (po_id) ON DELETE CASCADE,
    CONSTRAINT FK_POItems_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT UQ_POItems_POProduct UNIQUE (po_id, product_id),
    CONSTRAINT CK_POItems_Qty CHECK (ordered_quantity > 0 AND received_quantity >= 0),
    CONSTRAINT CK_POItems_Cost CHECK (unit_cost >= 0)
);
GO

-- 3.4 Bảng GoodsReceipts (Phiếu nhận hàng + Kiểm tra QC + Manager thanh toán công nợ nhập kho)
CREATE TABLE dbo.GoodsReceipts (
    receipt_id          INT IDENTITY(1,1) NOT NULL,
    receipt_code        VARCHAR(30)       NOT NULL,
    po_id               INT               NULL,
    supplier_id         INT               NOT NULL,
    received_by         INT               NOT NULL,
    received_at         DATETIME2(0)      NOT NULL CONSTRAINT DF_GoodsReceipts_At DEFAULT (SYSDATETIME()),
    measured_temp_c     DECIMAL(5,2)      NULL,
    qc_temp_passed      BIT               NOT NULL CONSTRAINT DF_GoodsReceipts_QcTemp DEFAULT (1),
    qc_sensory_passed   BIT               NOT NULL CONSTRAINT DF_GoodsReceipts_QcSensory DEFAULT (1),
    qc_packaging_passed BIT               NOT NULL CONSTRAINT DF_GoodsReceipts_QcPack DEFAULT (1),
    qc_docs_passed      BIT               NOT NULL CONSTRAINT DF_GoodsReceipts_QcDocs DEFAULT (1),
    qc_passed           AS (CASE WHEN qc_temp_passed = 1 AND qc_sensory_passed = 1 AND qc_packaging_passed = 1 AND qc_docs_passed = 1 THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END) PERSISTED,
    qc_note             NVARCHAR(500)     NULL,
    total_import_cost   DECIMAL(18,2)     NOT NULL CONSTRAINT DF_GoodsReceipts_Total DEFAULT (0),
    paid_amount         DECIMAL(18,2)     NOT NULL CONSTRAINT DF_GoodsReceipts_PaidAmt DEFAULT (0),
    payment_status      VARCHAR(20)       NOT NULL CONSTRAINT DF_GoodsReceipts_PayStatus DEFAULT ('UNPAID'),
    payment_method      VARCHAR(30)       NULL,
    paid_by_manager_id  INT               NULL,
    paid_at             DATETIME2(0)      NULL,
    note                NVARCHAR(500)     NULL,

    CONSTRAINT PK_GoodsReceipts PRIMARY KEY CLUSTERED (receipt_id),
    CONSTRAINT UQ_GoodsReceipts_Code UNIQUE (receipt_code),
    CONSTRAINT FK_GoodsReceipts_PO FOREIGN KEY (po_id) REFERENCES dbo.PurchaseOrders (po_id),
    CONSTRAINT FK_GoodsReceipts_Supplier FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers (supplier_id),
    CONSTRAINT FK_GoodsReceipts_ReceivedBy FOREIGN KEY (received_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_GoodsReceipts_Manager FOREIGN KEY (paid_by_manager_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_GoodsReceipts_PayStatus CHECK (payment_status IN ('UNPAID', 'PARTIAL', 'PAID')),
    CONSTRAINT CK_GoodsReceipts_Total CHECK (total_import_cost >= 0 AND paid_amount >= 0)
);
GO

-- 3.5 Bảng ProductBatches (Lõi tồn kho FEFO, hỗ trợ lô cha → lô con sơ chế & chứng từ QR công khai)
CREATE TABLE dbo.ProductBatches (
    batch_id            INT IDENTITY(1,1) NOT NULL,
    batch_code          VARCHAR(40)       NOT NULL,
    source_type         VARCHAR(20)       NOT NULL CONSTRAINT DF_Batches_Source DEFAULT ('IMPORT'),
    receipt_id          INT               NULL,
    parent_batch_id     INT               NULL,
    product_id          INT               NOT NULL,
    supplier_lot_code   VARCHAR(60)       NULL,
    import_quantity     DECIMAL(10,3)     NOT NULL,
    remaining_quantity  DECIMAL(10,3)     NOT NULL,
    reserved_quantity   DECIMAL(10,3)     NOT NULL CONSTRAINT DF_Batches_Reserved DEFAULT (0),
    import_unit_cost    DECIMAL(18,2)     NOT NULL,
    manufacture_date    DATE              NOT NULL,
    expiry_date         DATE              NOT NULL,
    storage_location    NVARCHAR(80)      NOT NULL CONSTRAINT DF_Batches_Loc DEFAULT (N'Kho mát A1'),
    certificate_url     VARCHAR(255)      NULL,
    is_cert_public_qr   BIT               NOT NULL CONSTRAINT DF_Batches_CertPublic DEFAULT (1),
    batch_status        VARCHAR(20)       NOT NULL CONSTRAINT DF_Batches_Status DEFAULT ('ACTIVE'),
    lock_reason         NVARCHAR(255)     NULL,
    processed_by        INT               NULL,
    created_at          DATETIME2(0)      NOT NULL CONSTRAINT DF_Batches_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_ProductBatches PRIMARY KEY CLUSTERED (batch_id),
    CONSTRAINT UQ_ProductBatches_Code UNIQUE (batch_code),
    CONSTRAINT FK_Batches_Receipt FOREIGN KEY (receipt_id) REFERENCES dbo.GoodsReceipts (receipt_id),
    CONSTRAINT FK_Batches_Parent FOREIGN KEY (parent_batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_Batches_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT FK_Batches_ProcessedBy FOREIGN KEY (processed_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Batches_Source CHECK (source_type IN ('IMPORT', 'PROCESSING')),
    CONSTRAINT CK_Batches_Qty CHECK (import_quantity > 0 AND remaining_quantity >= 0 AND reserved_quantity >= 0),
    CONSTRAINT CK_Batches_Dates CHECK (expiry_date >= manufacture_date),
    CONSTRAINT CK_Batches_Status CHECK (batch_status IN ('ACTIVE', 'NEAR_EXPIRY', 'DEPLETED', 'EXPIRED', 'LOCKED', 'QUARANTINED', 'RECALLED', 'DISPOSED'))
);
GO

CREATE NONCLUSTERED INDEX IX_ProductBatches_Fefo
    ON dbo.ProductBatches (product_id, expiry_date, batch_status);
GO

-- 3.6 Bảng StockAdjustments (Gộp Hao hụt/Hủy hàng WASTE, Kiểm kê AUDIT & Trả NCC SUPPLIER_RETURN có Manager duyệt)
CREATE TABLE dbo.StockAdjustments (
    adjustment_id    INT IDENTITY(1,1) NOT NULL,
    adjustment_code  VARCHAR(30)       NOT NULL,
    adjustment_type  VARCHAR(20)       NOT NULL,
    batch_id         INT               NOT NULL,
    system_quantity  DECIMAL(10,3)     NULL,
    actual_quantity  DECIMAL(10,3)     NULL,
    quantity_change  DECIMAL(10,3)     NOT NULL,
    unit_cost        DECIMAL(18,2)     NOT NULL CONSTRAINT DF_StockAdj_Cost DEFAULT (0),
    total_value      AS (CAST(ABS(quantity_change) * unit_cost AS DECIMAL(18,2))) PERSISTED,
    reason           NVARCHAR(255)     NOT NULL,
    image_url        VARCHAR(255)      NULL,
    adjust_status    VARCHAR(20)       NOT NULL CONSTRAINT DF_StockAdj_Status DEFAULT ('PENDING'),
    reported_by      INT               NOT NULL,
    approved_by      INT               NULL,
    approve_note     NVARCHAR(255)     NULL,
    created_at       DATETIME2(0)      NOT NULL CONSTRAINT DF_StockAdj_CreatedAt DEFAULT (SYSDATETIME()),
    approved_at      DATETIME2(0)      NULL,

    CONSTRAINT PK_StockAdjustments PRIMARY KEY CLUSTERED (adjustment_id),
    CONSTRAINT UQ_StockAdjustments_Code UNIQUE (adjustment_code),
    CONSTRAINT FK_StockAdj_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_StockAdj_ReportedBy FOREIGN KEY (reported_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_StockAdj_ApprovedBy FOREIGN KEY (approved_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_StockAdj_Type CHECK (adjustment_type IN ('WASTE', 'AUDIT', 'SUPPLIER_RETURN')),
    CONSTRAINT CK_StockAdj_Status CHECK (adjust_status IN ('PENDING', 'APPROVED', 'REJECTED'))
);
GO

/* ============================================================================
   NHÓM 4: KHÁCH HÀNG, GIỎ HÀNG, CA BÁN HÀNG & ĐƠN HÀNG TẬP TRUNG (5 BẢNG)
   ============================================================================ */

-- 4.1 Bảng Customers (Hồ sơ khách hàng — hỗ trợ cả CUSTOMER có tài khoản lẫn GUEST user_id = NULL)
CREATE TABLE dbo.Customers (
    customer_id          INT IDENTITY(1,1) NOT NULL,
    user_id              INT               NULL,
    customer_group       VARCHAR(20)       NOT NULL CONSTRAINT DF_Customers_Group DEFAULT ('REGULAR'),
    full_name            NVARCHAR(100)     NOT NULL,
    phone                VARCHAR(20)       NOT NULL,
    email                VARCHAR(100)      NULL,
    default_address      NVARCHAR(255)     NULL,
    pref_processing_note NVARCHAR(255)     NULL,
    pref_packing_note    NVARCHAR(255)     NULL,
    credit_limit         DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Customers_CreditLimit DEFAULT (0),
    created_at           DATETIME2(0)      NOT NULL CONSTRAINT DF_Customers_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Customers PRIMARY KEY CLUSTERED (customer_id),
    CONSTRAINT UQ_Customers_Phone UNIQUE (phone),
    CONSTRAINT FK_Customers_User FOREIGN KEY (user_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Customers_Group CHECK (customer_group IN ('NEW', 'REGULAR', 'WHOLESALE'))
);
GO

CREATE UNIQUE NONCLUSTERED INDEX UQ_Customers_UserId
    ON dbo.Customers (user_id)
    WHERE user_id IS NOT NULL;
GO

-- 4.2 Bảng CartItems (Giỏ hàng Online của khách hàng)
CREATE TABLE dbo.CartItems (
    cart_item_id      INT IDENTITY(1,1) NOT NULL,
    customer_id       INT               NOT NULL,
    product_id        INT               NOT NULL,
    quantity          DECIMAL(10,3)     NOT NULL,
    processing_option NVARCHAR(100)     NULL,
    packing_note      NVARCHAR(200)     NULL,
    updated_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_CartItems_UpdatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_CartItems PRIMARY KEY CLUSTERED (cart_item_id),
    CONSTRAINT FK_CartItems_Customer FOREIGN KEY (customer_id)
        REFERENCES dbo.Customers (customer_id) ON DELETE CASCADE,
    CONSTRAINT FK_CartItems_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT CK_CartItems_Qty CHECK (quantity > 0)
);
GO

-- 4.3 Bảng ShiftReports (Mở ca, bàn giao ca, chốt ca & Manager đối soát doanh thu chống gian lận)
CREATE TABLE dbo.ShiftReports (
    shift_id                 INT IDENTITY(1,1) NOT NULL,
    shift_code               VARCHAR(30)       NOT NULL,
    counter_name             NVARCHAR(80)      NOT NULL CONSTRAINT DF_Shifts_Counter DEFAULT (N'Quầy 1 (Chính)'),
    staff_id                 INT               NOT NULL,
    opened_at                DATETIME2(0)      NOT NULL CONSTRAINT DF_Shifts_OpenedAt DEFAULT (SYSDATETIME()),
    closed_at                DATETIME2(0)      NULL,
    opening_cash             DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Shifts_OpeningCash DEFAULT (0),
    system_cash_revenue      DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Shifts_SysCash DEFAULT (0),
    system_cash_refund       DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Shifts_SysRefund DEFAULT (0),
    system_qr_revenue        DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Shifts_SysQr DEFAULT (0),
    expected_cash            AS (opening_cash + system_cash_revenue - system_cash_refund) PERSISTED,
    declared_cash            DECIMAL(18,2)     NULL,
    cash_discrepancy         AS (
        CASE
            WHEN declared_cash IS NULL THEN NULL
            ELSE declared_cash - (opening_cash + system_cash_revenue - system_cash_refund)
        END
    ) PERSISTED,
    actual_verified_cash     DECIMAL(18,2)     NULL,
    verified_qr_revenue      DECIMAL(18,2)     NULL,
    shift_status             VARCHAR(20)       NOT NULL CONSTRAINT DF_Shifts_Status DEFAULT ('OPEN'),
    approved_by_manager_id   INT               NULL,
    approved_at              DATETIME2(0)      NULL,
    handover_note            NVARCHAR(500)     NULL,
    manager_note             NVARCHAR(500)     NULL,

    CONSTRAINT PK_ShiftReports PRIMARY KEY CLUSTERED (shift_id),
    CONSTRAINT UQ_ShiftReports_Code UNIQUE (shift_code),
    CONSTRAINT FK_Shifts_Staff FOREIGN KEY (staff_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Shifts_Manager FOREIGN KEY (approved_by_manager_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Shifts_Status CHECK (shift_status IN ('OPEN', 'PENDING_APPROVAL', 'CLOSED', 'LOCKED'))
);
GO

-- 4.4 Bảng Orders (Đơn hàng tập trung POS + Online + Phone, hỗ trợ tạm giữ 'HELD' & xác nhận cân qua Email)
CREATE TABLE dbo.Orders (
    order_id              INT IDENTITY(1,1) NOT NULL,
    order_code            VARCHAR(30)       NOT NULL,
    order_channel         VARCHAR(20)       NOT NULL CONSTRAINT DF_Orders_Channel DEFAULT ('ONLINE'),
    customer_id           INT               NULL,
    staff_id              INT               NULL,
    shift_id              INT               NULL,
    promotion_id          INT               NULL,
    fulfillment_type      VARCHAR(20)       NOT NULL CONSTRAINT DF_Orders_Fulfill DEFAULT ('DELIVERY'),
    delivery_slot         NVARCHAR(60)      NULL,
    delivery_date         DATE              NULL,
    order_status          VARCHAR(25)       NOT NULL CONSTRAINT DF_Orders_OrderStatus DEFAULT ('NEW'),
    payment_status        VARCHAR(25)       NOT NULL CONSTRAINT DF_Orders_PayStatus DEFAULT ('UNPAID'),
    delivery_status       VARCHAR(25)       NOT NULL CONSTRAINT DF_Orders_DelStatus DEFAULT ('NOT_APPLICABLE'),
    subtotal_estimated    DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Orders_SubEst DEFAULT (0),
    discount_amount       DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Orders_Disc DEFAULT (0),
    shipping_fee          DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Orders_ShipFee DEFAULT (0),
    total_amount          DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Orders_Total DEFAULT (0),
    is_price_finalized    BIT               NOT NULL CONSTRAINT DF_Orders_Finalized DEFAULT (0),
    weight_confirm_status VARCHAR(25)       NOT NULL CONSTRAINT DF_Orders_WtStatus DEFAULT ('NOT_REQUIRED'),
    weight_confirm_note   NVARCHAR(500)     NULL,
    held_label            NVARCHAR(100)     NULL,
    receiver_name         NVARCHAR(100)     NULL,
    receiver_phone        VARCHAR(20)       NULL,
    receiver_email        VARCHAR(100)      NULL,
    shipping_address      NVARCHAR(255)     NULL,
    customer_note         NVARCHAR(500)     NULL,
    cancel_reason         NVARCHAR(255)     NULL,
    created_at            DATETIME2(0)      NOT NULL CONSTRAINT DF_Orders_CreatedAt DEFAULT (SYSDATETIME()),
    updated_at            DATETIME2(0)      NULL,

    CONSTRAINT PK_Orders PRIMARY KEY CLUSTERED (order_id),
    CONSTRAINT UQ_Orders_Code UNIQUE (order_code),
    CONSTRAINT FK_Orders_Customer FOREIGN KEY (customer_id) REFERENCES dbo.Customers (customer_id),
    CONSTRAINT FK_Orders_Staff FOREIGN KEY (staff_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Orders_Shift FOREIGN KEY (shift_id) REFERENCES dbo.ShiftReports (shift_id),
    CONSTRAINT FK_Orders_Promo FOREIGN KEY (promotion_id) REFERENCES dbo.Promotions (promotion_id),
    CONSTRAINT CK_Orders_Channel CHECK (order_channel IN ('POS', 'ONLINE', 'PHONE', 'STAFF_CREATED')),
    CONSTRAINT CK_Orders_Fulfill CHECK (fulfillment_type IN ('DELIVERY', 'PICKUP', 'AT_COUNTER')),
    CONSTRAINT CK_Orders_OrderStatus CHECK (order_status IN ('HELD', 'NEW', 'CONFIRMED', 'PREPARING', 'WAITING_CONFIRM', 'READY', 'SHIPPING', 'COMPLETED', 'CANCELLED', 'DELIVERY_FAILED', 'RETURNED')),
    CONSTRAINT CK_Orders_PayStatus CHECK (payment_status IN ('UNPAID', 'PREPAID', 'COD_PENDING', 'PAID', 'PARTIAL_REFUND', 'REFUNDED')),
    CONSTRAINT CK_Orders_DelStatus CHECK (delivery_status IN ('NOT_APPLICABLE', 'UNASSIGNED', 'ASSIGNED', 'PICKED_UP', 'DELIVERING', 'DELIVERED', 'FAILED')),
    CONSTRAINT CK_Orders_WtStatus CHECK (weight_confirm_status IN ('NOT_REQUIRED', 'PENDING_EMAIL', 'APPROVED', 'REJECTED'))
);
GO

CREATE NONCLUSTERED INDEX IX_Orders_StatusCreated
    ON dbo.Orders (order_status, created_at DESC);
GO

CREATE NONCLUSTERED INDEX IX_Orders_ShiftId
    ON dbo.Orders (shift_id);
GO

-- 4.5 Bảng OrderItems (Chi tiết dòng đơn gắn lô FEFO, trọng lượng đặt vs cân thực tế & sơ chế)
CREATE TABLE dbo.OrderItems (
    order_item_id     INT IDENTITY(1,1) NOT NULL,
    order_id          INT               NOT NULL,
    product_id        INT               NOT NULL,
    batch_id          INT               NULL,
    processing_option NVARCHAR(100)     NULL,
    processing_fee    DECIMAL(18,2)     NOT NULL CONSTRAINT DF_OrderItems_ProcFee DEFAULT (0),
    packing_note      NVARCHAR(200)     NULL,
    ordered_quantity  DECIMAL(10,3)     NOT NULL,
    actual_quantity   DECIMAL(10,3)     NULL,
    unit_price        DECIMAL(18,2)     NOT NULL,
    returned_quantity DECIMAL(10,3)     NOT NULL CONSTRAINT DF_OrderItems_RetQty DEFAULT (0),
    line_total        AS (CAST(ISNULL(actual_quantity, ordered_quantity) * unit_price + processing_fee AS DECIMAL(18,2))) PERSISTED,

    CONSTRAINT PK_OrderItems PRIMARY KEY CLUSTERED (order_item_id),
    CONSTRAINT FK_OrderItems_Order FOREIGN KEY (order_id)
        REFERENCES dbo.Orders (order_id) ON DELETE CASCADE,
    CONSTRAINT FK_OrderItems_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT FK_OrderItems_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT CK_OrderItems_Qty CHECK (ordered_quantity > 0 AND (actual_quantity IS NULL OR actual_quantity >= 0) AND returned_quantity >= 0)
);
GO

/* ============================================================================
   NHÓM 5: THANH TOÁN & HOÀN TIỀN, GIAO HÀNG COD, TEM QR, THU HỒI & PHẢN ÁNH (5 BẢNG)
   ============================================================================ */

-- 5.1 Bảng Payments (Thanh toán đa phương thức + Hoàn tiền tự tham chiếu giao dịch gốc)
CREATE TABLE dbo.Payments (
    payment_id        INT IDENTITY(1,1) NOT NULL,
    payment_code      VARCHAR(30)       NOT NULL,
    order_id          INT               NOT NULL,
    shift_id          INT               NULL,
    parent_payment_id INT               NULL,
    transaction_type  VARCHAR(20)       NOT NULL CONSTRAINT DF_Payments_Type DEFAULT ('SALE'),
    payment_method    VARCHAR(20)       NOT NULL,
    amount            DECIMAL(18,2)     NOT NULL,
    cash_received     DECIMAL(18,2)     NULL,
    cash_change       DECIMAL(18,2)     NULL,
    payment_status    VARCHAR(20)       NOT NULL CONSTRAINT DF_Payments_Status DEFAULT ('PENDING'),
    qr_reference      VARCHAR(100)      NULL,
    gateway_txn_id    VARCHAR(100)      NULL,
    reason            NVARCHAR(255)     NULL,
    handled_by        INT               NULL,
    approved_by       INT               NULL,
    paid_at           DATETIME2(0)      NULL,
    created_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_Payments_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Payments PRIMARY KEY CLUSTERED (payment_id),
    CONSTRAINT UQ_Payments_Code UNIQUE (payment_code),
    CONSTRAINT FK_Payments_Order FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_Payments_Shift FOREIGN KEY (shift_id) REFERENCES dbo.ShiftReports (shift_id),
    CONSTRAINT FK_Payments_Parent FOREIGN KEY (parent_payment_id) REFERENCES dbo.Payments (payment_id),
    CONSTRAINT FK_Payments_HandledBy FOREIGN KEY (handled_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Payments_ApprovedBy FOREIGN KEY (approved_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Payments_Type CHECK (transaction_type IN ('SALE', 'PREPAYMENT', 'REFUND')),
    CONSTRAINT CK_Payments_Method CHECK (payment_method IN ('CASH', 'VIETQR', 'BANK_TRANSFER', 'CARD', 'EWALLET', 'COD')),
    CONSTRAINT CK_Payments_Status CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'APPROVED', 'COMPLETED', 'REJECTED')),
    CONSTRAINT CK_Payments_Amount CHECK (amount >= 0)
);
GO

CREATE UNIQUE NONCLUSTERED INDEX UQ_Payments_GatewayTxn
    ON dbo.Payments (gateway_txn_id)
    WHERE gateway_txn_id IS NOT NULL;
GO

-- 5.2 Bảng Deliveries (Điều phối shipper, tiến độ giao, ảnh bằng chứng, thu & bàn giao COD)
CREATE TABLE dbo.Deliveries (
    delivery_id         INT IDENTITY(1,1) NOT NULL,
    order_id            INT               NOT NULL,
    shipper_id          INT               NULL,
    delivery_status     VARCHAR(20)       NOT NULL CONSTRAINT DF_Deliveries_Status DEFAULT ('PENDING'),
    distance_km         DECIMAL(6,2)      NULL,
    cod_amount          DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Deliveries_CodAmt DEFAULT (0),
    cod_collected       BIT               NOT NULL CONSTRAINT DF_Deliveries_CodCol DEFAULT (0),
    cod_method          VARCHAR(20)       NULL,
    cod_handover_status VARCHAR(20)       NOT NULL CONSTRAINT DF_Deliveries_Handover DEFAULT ('NOT_APPLICABLE'),
    cod_received_by     INT               NULL,
    cod_handover_at     DATETIME2(0)      NULL,
    assigned_at         DATETIME2(0)      NULL,
    delivered_at        DATETIME2(0)      NULL,
    proof_image_url     VARCHAR(255)      NULL,
    failure_reason      NVARCHAR(255)     NULL,
    delivery_note       NVARCHAR(500)     NULL,

    CONSTRAINT PK_Deliveries PRIMARY KEY CLUSTERED (delivery_id),
    CONSTRAINT UQ_Deliveries_OrderId UNIQUE (order_id),
    CONSTRAINT FK_Deliveries_Order FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_Deliveries_Shipper FOREIGN KEY (shipper_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Deliveries_CodManager FOREIGN KEY (cod_received_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Deliveries_Status CHECK (delivery_status IN ('PENDING', 'ASSIGNED', 'PICKED_UP', 'DELIVERING', 'DELIVERED', 'FAILED')),
    CONSTRAINT CK_Deliveries_CodMethod CHECK (cod_method IS NULL OR cod_method IN ('CASH', 'VIETQR')),
    CONSTRAINT CK_Deliveries_Handover CHECK (cod_handover_status IN ('NOT_APPLICABLE', 'PENDING', 'RECEIVED'))
);
GO

-- 5.3 Bảng QrLabels (Tem QR truy xuất nguồn gốc theo lô/gói + bộ đếm in & lượt quét công khai)
CREATE TABLE dbo.QrLabels (
    label_id         INT IDENTITY(1,1) NOT NULL,
    label_code       VARCHAR(40)       NOT NULL,
    label_mode       VARCHAR(10)       NOT NULL CONSTRAINT DF_QrLabels_Mode DEFAULT ('LOT'),
    batch_id         INT               NOT NULL,
    order_item_id    INT               NULL,
    pack_weight_gram INT               NULL,
    pack_price       DECIMAL(18,2)     NULL,
    packed_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_QrLabels_PackedAt DEFAULT (SYSDATETIME()),
    expiry_date      DATE              NOT NULL,
    print_count      INT               NOT NULL CONSTRAINT DF_QrLabels_PrintCount DEFAULT (1),
    scan_count       INT               NOT NULL CONSTRAINT DF_QrLabels_ScanCount DEFAULT (0),
    is_voided        BIT               NOT NULL CONSTRAINT DF_QrLabels_Voided DEFAULT (0),
    void_reason      NVARCHAR(255)     NULL,
    printed_by       INT               NULL,

    CONSTRAINT PK_QrLabels PRIMARY KEY CLUSTERED (label_id),
    CONSTRAINT UQ_QrLabels_Code UNIQUE (label_code),
    CONSTRAINT FK_QrLabels_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_QrLabels_OrderItem FOREIGN KEY (order_item_id) REFERENCES dbo.OrderItems (order_item_id),
    CONSTRAINT FK_QrLabels_PrintedBy FOREIGN KEY (printed_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_QrLabels_Mode CHECK (label_mode IN ('LOT', 'PACK'))
);
GO

-- 5.4 Bảng Recalls (Thu hồi lô thực phẩm & cảnh báo công khai trên trang QR /t/:code)
CREATE TABLE dbo.Recalls (
    recall_id           INT IDENTITY(1,1) NOT NULL,
    recall_code         VARCHAR(30)       NOT NULL,
    batch_id            INT               NOT NULL,
    severity            VARCHAR(20)       NOT NULL CONSTRAINT DF_Recalls_Severity DEFAULT ('HIGH'),
    reason              NVARCHAR(255)     NOT NULL,
    show_public_warning BIT               NOT NULL CONSTRAINT DF_Recalls_Warn DEFAULT (1),
    public_warning_text NVARCHAR(500)     NULL,
    recall_status       VARCHAR(20)       NOT NULL CONSTRAINT DF_Recalls_Status DEFAULT ('OPEN'),
    resolution_summary  NVARCHAR(500)     NULL,
    opened_by           INT               NOT NULL,
    opened_at           DATETIME2(0)      NOT NULL CONSTRAINT DF_Recalls_OpenedAt DEFAULT (SYSDATETIME()),
    closed_by           INT               NULL,
    closed_at           DATETIME2(0)      NULL,

    CONSTRAINT PK_Recalls PRIMARY KEY CLUSTERED (recall_id),
    CONSTRAINT UQ_Recalls_Code UNIQUE (recall_code),
    CONSTRAINT FK_Recalls_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_Recalls_OpenedBy FOREIGN KEY (opened_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Recalls_ClosedBy FOREIGN KEY (closed_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Recalls_Severity CHECK (severity IN ('HIGH', 'MEDIUM', 'LOW')),
    CONSTRAINT CK_Recalls_Status CHECK (recall_status IN ('OPEN', 'CLOSED'))
);
GO

-- 5.5 Bảng Feedback (Phản ánh / đánh giá gửi từ trang QR công khai hoặc trang đơn hàng)
CREATE TABLE dbo.Feedback (
    feedback_id   INT IDENTITY(1,1) NOT NULL,
    feedback_code VARCHAR(30)       NOT NULL,
    source_channel VARCHAR(20)      NOT NULL,
    customer_id   INT               NULL,
    order_id      INT               NULL,
    batch_id      INT               NULL,
    label_code    VARCHAR(40)       NULL,
    issue_type    NVARCHAR(100)     NOT NULL,
    description   NVARCHAR(1000)    NULL,
    contact_phone VARCHAR(20)       NOT NULL,
    image_url     VARCHAR(255)      NULL,
    created_at    DATETIME2(0)      NOT NULL CONSTRAINT DF_Feedback_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Feedback PRIMARY KEY CLUSTERED (feedback_id),
    CONSTRAINT UQ_Feedback_Code UNIQUE (feedback_code),
    CONSTRAINT FK_Feedback_Customer FOREIGN KEY (customer_id) REFERENCES dbo.Customers (customer_id),
    CONSTRAINT FK_Feedback_Order FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_Feedback_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT CK_Feedback_Source CHECK (source_channel IN ('QR_PAGE', 'ONLINE_ORDER'))
);
GO

/* ============================================================================
   DỮ LIỆU MẪU (SEED DATA) — KHỚP 100% 6 ROLES & EMAIL @gmail.com
   ============================================================================ */

-- 6.1 Seed 5 Roles đăng nhập (GUEST là tác nhân công khai không cần đăng nhập)
INSERT INTO dbo.Roles (role_code, role_name, permissions_json, description)
VALUES
    ('ADMIN',    N'Quản trị viên',      N'["platform.accounts","platform.roles"]', N'CRUD tài khoản, đặt lại mật khẩu qua Email và định nghĩa vai trò'),
    ('MANAGER',  N'Quản lý cửa hàng',   N'["store.config","staff.manage","price.edit","cost.view","finance.view","invoice.cancel","refund.create","stock.adjust","lot.lock","shift.approve","customer.view"]', N'Kiêm Chủ tiệm: cấu hình cửa hàng, giá, khuyến mãi, NCC, đối soát ca & COD, thu hồi lô, báo cáo'),
    ('STAFF',    N'Nhân viên cửa hàng', N'["pos.sell","shift.operate","inventory.manage","order.process","qr.print","customer.view"]', N'Gộp bán hàng POS (có tạm giữ hóa đơn), chốt ca, nhận hàng QC, kho FEFO, sơ chế, kiểm kê, tem QR'),
    ('SHIPPER',  N'Nhân viên giao hàng',N'["delivery.view","delivery.update","cod.collect"]', N'Nhận đơn giao lân cận, cập nhật trạng thái & bằng chứng, thu & bàn giao COD'),
    ('CUSTOMER', N'Khách hàng',         N'["shop.browse","cart.manage","order.place","profile.manage"]', N'Đăng nhập Email/MK, quản lý hồ sơ, giỏ hàng, đặt mua, thanh toán QR và xác nhận chênh lệch cân');
GO

-- 6.2 Seed 5 Tài khoản mẫu (PBKDF2WithHmacSHA256 khớp PasswordUtil.java)
--     1. admin@gmail.com    -> Admin@123
--     2. manager@gmail.com  -> Manager@123
--     3. staff@gmail.com    -> Staff@123
--     4. shipper@gmail.com  -> Shipper@123
--     5. customer@gmail.com -> Customer@123
INSERT INTO dbo.Users (email, password_hash, full_name, phone, address, role_id, account_status, is_active, hired_date)
VALUES
    ('admin@gmail.com',    'pbkdf2_sha256$65536$5LiEN7gwoBT/UGSDyUOJow==$lrHvFL8qUWo4lz5RpTz4IJQW11Kuv1Qk45Pbh9JPoxw=', N'Nguyễn Thế Duy',      '0901000001', N'Khu CNC Hòa Lạc, Thạch Thất, Hà Nội', (SELECT role_id FROM dbo.Roles WHERE role_code = 'ADMIN'),    'ACTIVE', 1, '2026-01-01'),
    ('manager@gmail.com',  'pbkdf2_sha256$65536$YRbtBaWCa57zffVkHwOsVw==$0XLCRD4q6jEiCtnka+6o2tgm8JCqGqPnADIVJlJZDic=', N'Phạm Tuấn Dũng',      '0901000002', N'123 Đường Láng, Đống Đa, Hà Nội',     (SELECT role_id FROM dbo.Roles WHERE role_code = 'MANAGER'),  'ACTIVE', 1, '2026-01-01'),
    ('staff@gmail.com',    'pbkdf2_sha256$65536$H5kr+CbsIEVQdgbnjQXrfQ==$qbH0O2gD3uZRhzTa0rncosGORi99NN7/c7curuHeK+c=', N'Mai Đoàn Trung Kiên', '0901000003', N'88 Nguyễn Trãi, Thanh Xuân, Hà Nội',  (SELECT role_id FROM dbo.Roles WHERE role_code = 'STAFF'),    'ACTIVE', 1, '2026-02-01'),
    ('shipper@gmail.com',  'pbkdf2_sha256$65536$esUyOCi1IdjQERbIQXfiMw==$poW/ktLrSq/FFYwc6OtMKi7sQIpdHCvpCyucqBtZx2s=', N'Trần Minh Hoàng',     '0901000005', N'12 Phạm Văn Đồng, Bắc Từ Liêm, HN',   (SELECT role_id FROM dbo.Roles WHERE role_code = 'SHIPPER'),  'ACTIVE', 1, '2026-02-15'),
    ('customer@gmail.com', 'pbkdf2_sha256$65536$apd+gCAy9iJu43qeHrTbYA==$Yxsa4Y60g+s1OsoZ/6JbQyOrNnlVwt9CcrXQZL5tYQo=', N'Nguyễn Văn A',        '0912345678', N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội',  (SELECT role_id FROM dbo.Roles WHERE role_code = 'CUSTOMER'), 'ACTIVE', 1, NULL);
GO

-- 6.3 Seed Cấu hình cửa hàng duy nhất
INSERT INTO dbo.StoreSettings (
    setting_id, store_code, store_name, address, phone, email, tax_code,
    opening_hours_json, delivery_zones_json, time_slots_json, pos_counters_json, updated_by
)
VALUES (
    1, 'FFM1', N'FreshFood — Cửa hàng thịt tươi sạch',
    N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội', '02439998888', 'contact.freshfood@gmail.com', '0109998888',
    N'{"mon-fri":"06:00-21:00","sat-sun":"06:00-21:30"}',
    N'[{"name":"Nội vùng (<=3km)","fee":15000,"freeShip":500000},{"name":"Lân cận (3-5km)","fee":25000,"freeShip":700000}]',
    N'["08:00-10:00","10:00-12:00","15:00-17:00","17:00-19:00"]',
    N'["Quầy 1 (Chính)","Quầy 2 (Phụ)"]',
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@gmail.com')
);
GO

-- 6.4 Seed Danh mục & Sản phẩm thịt tươi sạch
INSERT INTO dbo.Categories (parent_id, category_name, slug, description, display_order)
VALUES
    (NULL, N'Thịt heo sạch',  'thit-heo-sach',  N'Thịt heo thảo mộc chuẩn VietGAP giết mổ trong ngày', 1),
    (NULL, N'Thịt bò tươi',   'thit-bo-tuoi',   N'Thịt bò Úc và bò tơ nhập khẩu chính ngạch',         2),
    (NULL, N'Thịt gia cầm',   'thit-gia-cam',   N'Gà ta thả vườn, ức gà phi lê tươi sạch',            3);
GO

INSERT INTO dbo.Products (
    category_id, sku, product_name, sale_mode, unit, unit_price, wholesale_price, cost_price,
    ref_weight_gram, min_weight_gram, weight_step_gram, processing_options_json,
    storage_type, origin_info, storage_guide, image_url, description
)
VALUES
    (
        (SELECT category_id FROM dbo.Categories WHERE slug = 'thit-heo-sach'),
        'HEO-BR-001', N'Ba rọi heo sạch VietGAP', 'WEIGHT', N'kg', 165000, 152000, 128000,
        500, 300, 100, N'[{"name":"Để nguyên miếng","fee":0},{"name":"Thái lát mỏng","fee":5000},{"name":"Cắt kho tàu","fee":5000}]',
        'CHILLED', N'Trang trại CP Hòa Bình · VietGAP', N'Bảo quản ngăn mát 0–4°C dùng trong 3 ngày',
        'assets/images/products/ba-roi-heo.jpg', N'Ba rọi nạc mỡ cân đối, thịt thơm mềm tự nhiên.'
    ),
    (
        (SELECT category_id FROM dbo.Categories WHERE slug = 'thit-heo-sach'),
        'HEO-SN-002', N'Sườn non heo tươi', 'WEIGHT', N'kg', 195000, 180000, 152000,
        500, 300, 100, N'[{"name":"Chặt miếng vừa ăn","fee":5000},{"name":"Để nguyên dẻ","fee":0}]',
        'CHILLED', N'Trang trại CP Hòa Bình · VietGAP', N'Bảo quản ngăn mát 0–4°C dùng trong 3 ngày',
        'assets/images/products/suon-non.jpg', N'Sườn non nhiều thịt, sụn giòn thích hợp rim, nướng.'
    ),
    (
        (SELECT category_id FROM dbo.Categories WHERE slug = 'thit-bo-tuoi'),
        'BO-TL-001', N'Thăn lưng bò Úc tươi', 'WEIGHT', N'kg', 340000, 315000, 265000,
        500, 250, 100, N'[{"name":"Cắt steak 2cm","fee":10000},{"name":"Thái lát lẩu/nướng","fee":10000}]',
        'CHILLED', N'Nhập khẩu Úc · Kiểm dịch thú y đầy đủ', N'Bảo quản mát 0–2°C hoặc cấp đông -18°C',
        'assets/images/products/than-bo-uc.jpg', N'Vân mỡ cẩm thạch đẹp, mềm ngọt chuẩn bít tết.'
    ),
    (
        (SELECT category_id FROM dbo.Categories WHERE slug = 'thit-gia-cam'),
        'GA-UC-001', N'Ức gà phi lê tươi sạch', 'UNIT', N'khay 500g', 55000, 49000, 38000,
        500, 500, 500, N'[{"name":"Đóng khay nguyên miếng","fee":0},{"name":"Xay nhuyễn","fee":5000}]',
        'CHILLED', N'Nông trại Ba Vì · Chuẩn an toàn thực phẩm', N'Bảo quản mát 0–4°C dùng trong 2 ngày',
        'assets/images/products/uc-ga.jpg', N'Ức gà ít béo, giàu đạm, đóng khay sạch sẽ.'
    );
GO

INSERT INTO dbo.PriceHistory (product_id, old_price, new_price, effective_from, reason, changed_by)
VALUES (
    (SELECT product_id FROM dbo.Products WHERE sku = 'HEO-BR-001'),
    160000, 165000, '2026-04-01', N'Cập nhật giá nhập heo hơi đầu tháng 4',
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@gmail.com')
);
GO

INSERT INTO dbo.Promotions (
    promo_code, coupon_code, promo_name, promo_type, discount_type, discount_value,
    max_discount_amount, min_order_amount, applicable_channels, start_at, end_at, usage_limit, promo_status, created_by
)
VALUES (
    'KM-WELCOME', 'FRESH10', N'Giảm 10% đơn online đầu tiên', 'COUPON', 'PERCENT', 10,
    50000, 200000, 'ONLINE', '2026-01-01 00:00:00', '2026-12-31 23:59:59', 500, 'ACTIVE',
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@gmail.com')
);
GO

-- 6.5 Seed Nhà cung cấp, Đơn nhập, Phiếu nhận QC & Lô thịt FEFO
INSERT INTO dbo.Suppliers (supplier_code, supplier_name, contact_name, phone, email, address, payment_term_days, certificate_info, rating)
VALUES
    ('NCC-CP01', N'Công ty TNHH Thực phẩm Sạch Hòa Bình', N'Lê Văn Hùng', '0987654321', 'ncc.hoabinh@gmail.com', N'KCN Lương Sơn, Hòa Bình', 7, N'VietGAP · Giấy kiểm dịch thú y số KD-2026-01', 4.80),
    ('NCC-AU02', N'Công ty Nhập khẩu Bò Úc An Thịnh',     N'Ngô Thị Lan', '0987111222', 'ncc.anthinh@gmail.com', N'Long Biên, Hà Nội',       14, N'Chứng nhận xuất xứ Úc · Hải quan 2026',       4.70);
GO

INSERT INTO dbo.PurchaseOrders (po_code, supplier_id, created_by, expected_delivery_date, total_estimated_cost, po_status, note)
VALUES (
    'PO-20260401-01',
    (SELECT supplier_id FROM dbo.Suppliers WHERE supplier_code = 'NCC-CP01'),
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@gmail.com'),
    '2026-04-02', 6400000, 'COMPLETED', N'Đơn nhập thịt heo sáng đầu tuần'
);
GO

INSERT INTO dbo.PurchaseOrderItems (po_id, product_id, ordered_quantity, received_quantity, unit_cost)
VALUES
    ((SELECT po_id FROM dbo.PurchaseOrders WHERE po_code = 'PO-20260401-01'), (SELECT product_id FROM dbo.Products WHERE sku = 'HEO-BR-001'), 30.000, 30.000, 128000),
    ((SELECT po_id FROM dbo.PurchaseOrders WHERE po_code = 'PO-20260401-01'), (SELECT product_id FROM dbo.Products WHERE sku = 'HEO-SN-002'), 16.842, 16.842, 152000);
GO

INSERT INTO dbo.GoodsReceipts (
    receipt_code, po_id, supplier_id, received_by, measured_temp_c,
    total_import_cost, paid_amount, payment_status, payment_method, paid_by_manager_id, paid_at, qc_note
)
VALUES (
    'GR-20260402-01',
    (SELECT po_id FROM dbo.PurchaseOrders WHERE po_code = 'PO-20260401-01'),
    (SELECT supplier_id FROM dbo.Suppliers WHERE supplier_code = 'NCC-CP01'),
    (SELECT user_id FROM dbo.Users WHERE email = 'staff@gmail.com'),
    2.40, 6400000, 6400000, 'PAID', 'BANK_TRANSFER',
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@gmail.com'),
    SYSDATETIME(), N'Nhiệt độ xe lạnh đạt 2.4°C, cảm quan & tem kiểm dịch đầy đủ'
);
GO

INSERT INTO dbo.ProductBatches (
    batch_code, source_type, receipt_id, product_id, supplier_lot_code,
    import_quantity, remaining_quantity, import_unit_cost,
    manufacture_date, expiry_date, storage_location, certificate_url, is_cert_public_qr, batch_status
)
VALUES
    (
        'L-0402-01', 'IMPORT',
        (SELECT receipt_id FROM dbo.GoodsReceipts WHERE receipt_code = 'GR-20260402-01'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'HEO-BR-001'),
        'CP-HB-260402A', 30.000, 28.500, 128000,
        '2026-04-02', '2026-04-05', N'Tủ mát A1', 'assets/docs/kd-l0402-01.pdf', 1, 'ACTIVE'
    ),
    (
        'L-0402-02', 'IMPORT',
        (SELECT receipt_id FROM dbo.GoodsReceipts WHERE receipt_code = 'GR-20260402-01'),
        (SELECT product_id FROM dbo.Products WHERE sku = 'HEO-SN-002'),
        'CP-HB-260402B', 16.842, 16.000, 152000,
        '2026-04-02', '2026-04-05', N'Tủ mát A2', 'assets/docs/kd-l0402-02.pdf', 1, 'ACTIVE'
    );
GO

-- 6.6 Seed Khách hàng (1 CUSTOMER đăng nhập + 1 GUEST không tài khoản), Ca bán hàng & Đơn hàng mẫu
INSERT INTO dbo.Customers (user_id, customer_group, full_name, phone, email, default_address, pref_processing_note, pref_packing_note)
VALUES
    (
        (SELECT user_id FROM dbo.Users WHERE email = 'customer@gmail.com'),
        'REGULAR', N'Nguyễn Văn A', '0912345678', 'customer@gmail.com',
        N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội', N'Thái lát vừa ăn', N'Hút chân không chia 2 túi'
    ),
    (
        NULL,
        'NEW', N'Trần Thị Khách Vãng Lai', '0988777666', 'guest.demo@gmail.com',
        N'102 Xuân Thủy, Cầu Giấy, Hà Nội', NULL, N'Gọi trước 10 phút khi giao'
    );
GO

INSERT INTO dbo.ShiftReports (
    shift_code, counter_name, staff_id, opening_cash, system_cash_revenue, system_qr_revenue, shift_status
)
VALUES (
    'CA-20260402-S1', N'Quầy 1 (Chính)',
    (SELECT user_id FROM dbo.Users WHERE email = 'staff@gmail.com'),
    2000000, 252500, 0, 'OPEN'
);
GO

INSERT INTO dbo.Orders (
    order_code, order_channel, customer_id, staff_id, shift_id, fulfillment_type,
    delivery_slot, delivery_date, order_status, payment_status, delivery_status,
    subtotal_estimated, discount_amount, shipping_fee, total_amount, is_price_finalized,
    receiver_name, receiver_phone, receiver_email, shipping_address
)
VALUES (
    'ORD-20260402-001', 'ONLINE',
    (SELECT customer_id FROM dbo.Customers WHERE phone = '0912345678'),
    (SELECT user_id FROM dbo.Users WHERE email = 'staff@gmail.com'),
    (SELECT shift_id FROM dbo.ShiftReports WHERE shift_code = 'CA-20260402-S1'),
    'DELIVERY', N'10:00-12:00', '2026-04-02',
    'COMPLETED', 'PAID', 'DELIVERED',
    252500, 0, 15000, 267500, 1,
    N'Nguyễn Văn A', '0912345678', 'customer@gmail.com', N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội'
);
GO

INSERT INTO dbo.OrderItems (
    order_id, product_id, batch_id, processing_option, processing_fee,
    ordered_quantity, actual_quantity, unit_price
)
VALUES (
    (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20260402-001'),
    (SELECT product_id FROM dbo.Products WHERE sku = 'HEO-BR-001'),
    (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'L-0402-01'),
    N'Thái lát mỏng', 5000, 1.500, 1.500, 165000
);
GO

INSERT INTO dbo.Payments (
    payment_code, order_id, shift_id, transaction_type, payment_method,
    amount, payment_status, handled_by, paid_at
)
VALUES (
    'PAY-20260402-001',
    (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20260402-001'),
    (SELECT shift_id FROM dbo.ShiftReports WHERE shift_code = 'CA-20260402-S1'),
    'SALE', 'COD', 267500, 'PAID',
    (SELECT user_id FROM dbo.Users WHERE email = 'shipper@gmail.com'),
    SYSDATETIME()
);
GO

INSERT INTO dbo.Deliveries (
    order_id, shipper_id, delivery_status, distance_km, cod_amount, cod_collected,
    cod_method, cod_handover_status, cod_received_by, cod_handover_at, assigned_at, delivered_at
)
VALUES (
    (SELECT order_id FROM dbo.Orders WHERE order_code = 'ORD-20260402-001'),
    (SELECT user_id FROM dbo.Users WHERE email = 'shipper@gmail.com'),
    'DELIVERED', 1.80, 267500, 1, 'CASH', 'RECEIVED',
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@gmail.com'),
    SYSDATETIME(), SYSDATETIME(), SYSDATETIME()
);
GO

INSERT INTO dbo.QrLabels (
    label_code, label_mode, batch_id, order_item_id, pack_weight_gram, pack_price,
    expiry_date, print_count, scan_count, printed_by
)
VALUES (
    'QR-L040201-P01', 'PACK',
    (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'L-0402-01'),
    (SELECT TOP 1 order_item_id FROM dbo.OrderItems),
    1500, 252500, '2026-04-05', 1, 3,
    (SELECT user_id FROM dbo.Users WHERE email = 'staff@gmail.com')
);
GO
