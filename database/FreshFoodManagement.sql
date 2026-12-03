/* ============================================================================
   Database : FreshFoodManagement (Fresh Meat Store Management System - FMSMS)
   DBMS     : Microsoft SQL Server (T-SQL)
   Scope    : Full Schema v3 — Aligned with Kept Use Cases (Single-Store, Email-only)
              - 6 Roles / Actors:
                  1. ADMIN    : CRUD tài khoản, đặt lại mật khẩu, ma trận quyền
                  2. MANAGER  : Kiêm Chủ tiệm (cấu hình cửa hàng, bảng giá, khuyến mãi,
                                trả phí/công nợ NCC, duyệt ca/hoàn tiền/đối soát, thu hồi lô, báo cáo)
                  3. STAFF    : Gộp Bán hàng POS (+ tạm giữ hóa đơn UC38+41), Ca bán hàng,
                                Nhận hàng nhập, Kho theo lô FEFO, Sơ chế, Kiểm kê, Tem QR, Xử lý đơn
                  4. SHIPPER  : Nhận đơn giao, cập nhật trạng thái, thu & bàn giao COD
                  5. CUSTOMER : Đăng nhập Email+MK, Profile, Giỏ hàng, Đặt mua, Thanh toán QR,
                                Xác nhận chênh lệch cân qua Web/Email
                  6. GUEST    : Khách vãng lai không cần đăng nhập (xem hàng, quét QR /t/:code,
                                đặt hàng tạo hồ sơ Customers với user_id = NULL)
              - Đã lược bỏ: đa chi nhánh (UC03/06/36), 2FA/phiên/tích hợp/sao lưu/audit log
                (UC04/08-2FA/10/11/12/13/20/95), cấu hình chính sách/mẫu in/thông báo (UC17/21/22/94),
                quyền riêng lẻ (UC19), kiểm tra hàng trả (UC37), thu chi lẻ & nộp COD tại POS
                (UC45/46), xử lý ticket CSKH (UC76), điểm thưởng GĐ2 (UC78), toàn bộ SMS/Zalo ZNS.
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

-- 2. Xóa bảng cũ theo đúng thứ tự ngược khóa ngoại (an toàn khi chạy lại từ đầu)
IF OBJECT_ID(N'dbo.Feedback', N'U') IS NOT NULL               DROP TABLE dbo.Feedback;
IF OBJECT_ID(N'dbo.Notifications', N'U') IS NOT NULL          DROP TABLE dbo.Notifications;
IF OBJECT_ID(N'dbo.RecallOrders', N'U') IS NOT NULL           DROP TABLE dbo.RecallOrders;
IF OBJECT_ID(N'dbo.Recalls', N'U') IS NOT NULL                DROP TABLE dbo.Recalls;
IF OBJECT_ID(N'dbo.QrScans', N'U') IS NOT NULL                DROP TABLE dbo.QrScans;
IF OBJECT_ID(N'dbo.LabelPrintLogs', N'U') IS NOT NULL         DROP TABLE dbo.LabelPrintLogs;
IF OBJECT_ID(N'dbo.Deliveries', N'U') IS NOT NULL             DROP TABLE dbo.Deliveries;
IF OBJECT_ID(N'dbo.CodHandovers', N'U') IS NOT NULL           DROP TABLE dbo.CodHandovers;
IF OBJECT_ID(N'dbo.Reconciliations', N'U') IS NOT NULL        DROP TABLE dbo.Reconciliations;
IF OBJECT_ID(N'dbo.Refunds', N'U') IS NOT NULL                DROP TABLE dbo.Refunds;
IF OBJECT_ID(N'dbo.Payments', N'U') IS NOT NULL               DROP TABLE dbo.Payments;
IF OBJECT_ID(N'dbo.StockReservations', N'U') IS NOT NULL      DROP TABLE dbo.StockReservations;
IF OBJECT_ID(N'dbo.WeightConfirmations', N'U') IS NOT NULL    DROP TABLE dbo.WeightConfirmations;
IF OBJECT_ID(N'dbo.OrderStatusHistory', N'U') IS NOT NULL     DROP TABLE dbo.OrderStatusHistory;
IF OBJECT_ID(N'dbo.OrderItemLots', N'U') IS NOT NULL          DROP TABLE dbo.OrderItemLots;
IF OBJECT_ID(N'dbo.OrderItems', N'U') IS NOT NULL             DROP TABLE dbo.OrderItems;
IF OBJECT_ID(N'dbo.Orders', N'U') IS NOT NULL                 DROP TABLE dbo.Orders;
IF OBJECT_ID(N'dbo.ShiftEvents', N'U') IS NOT NULL            DROP TABLE dbo.ShiftEvents;
IF OBJECT_ID(N'dbo.ShiftReports', N'U') IS NOT NULL           DROP TABLE dbo.ShiftReports;
IF OBJECT_ID(N'dbo.CartItems', N'U') IS NOT NULL              DROP TABLE dbo.CartItems;
IF OBJECT_ID(N'dbo.Carts', N'U') IS NOT NULL                  DROP TABLE dbo.Carts;
IF OBJECT_ID(N'dbo.CustomerAddresses', N'U') IS NOT NULL      DROP TABLE dbo.CustomerAddresses;
IF OBJECT_ID(N'dbo.Customers', N'U') IS NOT NULL              DROP TABLE dbo.Customers;
IF OBJECT_ID(N'dbo.Promotions', N'U') IS NOT NULL             DROP TABLE dbo.Promotions;
IF OBJECT_ID(N'dbo.QrLabels', N'U') IS NOT NULL               DROP TABLE dbo.QrLabels;
IF OBJECT_ID(N'dbo.InventoryAuditItems', N'U') IS NOT NULL    DROP TABLE dbo.InventoryAuditItems;
IF OBJECT_ID(N'dbo.InventoryAudits', N'U') IS NOT NULL        DROP TABLE dbo.InventoryAudits;
IF OBJECT_ID(N'dbo.WasteRecords', N'U') IS NOT NULL           DROP TABLE dbo.WasteRecords;
IF OBJECT_ID(N'dbo.LotLinks', N'U') IS NOT NULL               DROP TABLE dbo.LotLinks;
IF OBJECT_ID(N'dbo.LotDocuments', N'U') IS NOT NULL           DROP TABLE dbo.LotDocuments;
IF OBJECT_ID(N'dbo.SupplierPayables', N'U') IS NOT NULL       DROP TABLE dbo.SupplierPayables;
IF OBJECT_ID(N'dbo.SupplierReturns', N'U') IS NOT NULL        DROP TABLE dbo.SupplierReturns;
IF OBJECT_ID(N'dbo.ProductBatches', N'U') IS NOT NULL         DROP TABLE dbo.ProductBatches;
IF OBJECT_ID(N'dbo.ProcessingBatches', N'U') IS NOT NULL      DROP TABLE dbo.ProcessingBatches;
IF OBJECT_ID(N'dbo.GoodsReceipts', N'U') IS NOT NULL          DROP TABLE dbo.GoodsReceipts;
IF OBJECT_ID(N'dbo.PurchaseOrderItems', N'U') IS NOT NULL     DROP TABLE dbo.PurchaseOrderItems;
IF OBJECT_ID(N'dbo.PurchaseOrders', N'U') IS NOT NULL         DROP TABLE dbo.PurchaseOrders;
IF OBJECT_ID(N'dbo.SupplierPrices', N'U') IS NOT NULL         DROP TABLE dbo.SupplierPrices;
IF OBJECT_ID(N'dbo.Suppliers', N'U') IS NOT NULL              DROP TABLE dbo.Suppliers;
IF OBJECT_ID(N'dbo.PriceHistory', N'U') IS NOT NULL           DROP TABLE dbo.PriceHistory;
IF OBJECT_ID(N'dbo.PriceListItems', N'U') IS NOT NULL         DROP TABLE dbo.PriceListItems;
IF OBJECT_ID(N'dbo.PriceLists', N'U') IS NOT NULL             DROP TABLE dbo.PriceLists;
IF OBJECT_ID(N'dbo.CustomerGroups', N'U') IS NOT NULL         DROP TABLE dbo.CustomerGroups;
IF OBJECT_ID(N'dbo.ProcessingOptions', N'U') IS NOT NULL      DROP TABLE dbo.ProcessingOptions;
IF OBJECT_ID(N'dbo.Products', N'U') IS NOT NULL               DROP TABLE dbo.Products;
IF OBJECT_ID(N'dbo.Categories', N'U') IS NOT NULL             DROP TABLE dbo.Categories;
IF OBJECT_ID(N'dbo.PosCounters', N'U') IS NOT NULL            DROP TABLE dbo.PosCounters;
IF OBJECT_ID(N'dbo.TimeSlots', N'U') IS NOT NULL              DROP TABLE dbo.TimeSlots;
IF OBJECT_ID(N'dbo.DeliveryZones', N'U') IS NOT NULL          DROP TABLE dbo.DeliveryZones;
IF OBJECT_ID(N'dbo.StoreSettings', N'U') IS NOT NULL          DROP TABLE dbo.StoreSettings;
IF OBJECT_ID(N'dbo.PasswordResetTokens', N'U') IS NOT NULL    DROP TABLE dbo.PasswordResetTokens;
IF OBJECT_ID(N'dbo.Users', N'U') IS NOT NULL                  DROP TABLE dbo.Users;
IF OBJECT_ID(N'dbo.RolePermissions', N'U') IS NOT NULL        DROP TABLE dbo.RolePermissions;
IF OBJECT_ID(N'dbo.Permissions', N'U') IS NOT NULL            DROP TABLE dbo.Permissions;
IF OBJECT_ID(N'dbo.Roles', N'U') IS NOT NULL                  DROP TABLE dbo.Roles;
GO

/* ============================================================================
   NHÓM 1: TÀI KHOẢN, PHÂN QUYỀN & CẤU HÌNH CỬA HÀNG (UC01, UC02, UC05, UC07–09, UC14–16, UC18)
   ============================================================================ */

-- 1.1 Bảng Roles (5 vai trò có tài khoản đăng nhập; GUEST là tác nhân không đăng nhập)
CREATE TABLE dbo.Roles (
    role_id     INT IDENTITY(1,1) NOT NULL,
    role_code   VARCHAR(30)       NOT NULL,
    role_name   NVARCHAR(100)     NOT NULL,
    description NVARCHAR(255)     NULL,

    CONSTRAINT PK_Roles PRIMARY KEY CLUSTERED (role_id),
    CONSTRAINT UQ_Roles_RoleCode UNIQUE (role_code)
);
GO

-- 1.2 Bảng Permissions (Danh mục quyền trong ma trận phân quyền - UC09)
CREATE TABLE dbo.Permissions (
    permission_id   INT IDENTITY(1,1) NOT NULL,
    permission_code VARCHAR(50)       NOT NULL,
    permission_name NVARCHAR(120)     NOT NULL,
    module_group    NVARCHAR(60)      NOT NULL,
    is_sensitive    BIT               NOT NULL CONSTRAINT DF_Permissions_Sensitive DEFAULT (0),
    description     NVARCHAR(255)     NULL,

    CONSTRAINT PK_Permissions PRIMARY KEY CLUSTERED (permission_id),
    CONSTRAINT UQ_Permissions_Code UNIQUE (permission_code)
);
GO

-- 1.3 Bảng RolePermissions (Ma trận Vai trò - Quyền - UC09)
CREATE TABLE dbo.RolePermissions (
    role_id       INT NOT NULL,
    permission_id INT NOT NULL,

    CONSTRAINT PK_RolePermissions PRIMARY KEY CLUSTERED (role_id, permission_id),
    CONSTRAINT FK_RolePermissions_Roles FOREIGN KEY (role_id)
        REFERENCES dbo.Roles (role_id) ON DELETE CASCADE,
    CONSTRAINT FK_RolePermissions_Permissions FOREIGN KEY (permission_id)
        REFERENCES dbo.Permissions (permission_id) ON DELETE CASCADE
);
GO

-- 1.4 Bảng Users (Tài khoản đăng nhập bằng Email + Mật khẩu mã hóa, Profile, Quản lý nhân sự)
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

-- 1.5 Bảng PasswordResetTokens (Quên & đặt lại mật khẩu qua Email - UC02, UC08)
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

-- 1.6 Bảng StoreSettings (Thông tin & giờ mở cửa 1 cửa hàng duy nhất - UC14, UC15)
CREATE TABLE dbo.StoreSettings (
    setting_id               INT           NOT NULL CONSTRAINT DF_StoreSettings_Id DEFAULT (1),
    store_code               VARCHAR(10)   NOT NULL,
    store_name               NVARCHAR(150) NOT NULL,
    address                  NVARCHAR(255) NOT NULL,
    phone                    VARCHAR(20)   NOT NULL,
    email                    VARCHAR(100)  NULL,
    tax_code                 VARCHAR(30)   NULL,
    opening_hours_json       NVARCHAR(MAX) NULL,
    cutoff_time              TIME(0)       NOT NULL CONSTRAINT DF_StoreSettings_Cutoff DEFAULT ('18:00:00'),
    min_lead_minutes         INT           NOT NULL CONSTRAINT DF_StoreSettings_Lead DEFAULT (60),
    max_advance_days         INT           NOT NULL CONSTRAINT DF_StoreSettings_Advance DEFAULT (3),
    weight_tolerance_percent DECIMAL(5,2)  NOT NULL CONSTRAINT DF_StoreSettings_TolPct DEFAULT (5.00),
    weight_tolerance_gram    INT           NOT NULL CONSTRAINT DF_StoreSettings_TolGram DEFAULT (30),
    free_cancel_before_min   INT           NOT NULL CONSTRAINT DF_StoreSettings_CancelMin DEFAULT (60),
    return_window_hours      INT           NOT NULL CONSTRAINT DF_StoreSettings_ReturnHrs DEFAULT (24),
    auto_approve_shift_diff  DECIMAL(18,2) NOT NULL CONSTRAINT DF_StoreSettings_ShiftDiff DEFAULT (20000),
    updated_by               INT           NULL,
    updated_at               DATETIME2(0)  NOT NULL CONSTRAINT DF_StoreSettings_UpdatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_StoreSettings PRIMARY KEY CLUSTERED (setting_id),
    CONSTRAINT CK_StoreSettings_SingleRow CHECK (setting_id = 1),
    CONSTRAINT FK_StoreSettings_UpdatedBy FOREIGN KEY (updated_by) REFERENCES dbo.Users (user_id)
);
GO

-- 1.7 Bảng DeliveryZones (Vùng giao hàng & phí giao - UC15, UC85, UC88)
CREATE TABLE dbo.DeliveryZones (
    zone_id             INT IDENTITY(1,1) NOT NULL,
    zone_name           NVARCHAR(100)     NOT NULL,
    zone_mode           VARCHAR(20)       NOT NULL CONSTRAINT DF_DeliveryZones_Mode DEFAULT ('AREA'),
    areas_text          NVARCHAR(500)     NULL,
    min_km              DECIMAL(6,2)      NULL,
    max_km              DECIMAL(6,2)      NULL,
    shipping_fee        DECIMAL(18,2)     NOT NULL CONSTRAINT DF_DeliveryZones_Fee DEFAULT (15000),
    min_order_amount    DECIMAL(18,2)     NOT NULL CONSTRAINT DF_DeliveryZones_MinOrder DEFAULT (150000),
    free_ship_threshold DECIMAL(18,2)     NULL,
    estimated_minutes   INT               NOT NULL CONSTRAINT DF_DeliveryZones_EstMin DEFAULT (30),
    is_active           BIT               NOT NULL CONSTRAINT DF_DeliveryZones_Active DEFAULT (1),

    CONSTRAINT PK_DeliveryZones PRIMARY KEY CLUSTERED (zone_id),
    CONSTRAINT CK_DeliveryZones_Mode CHECK (zone_mode IN ('AREA', 'RADIUS')),
    CONSTRAINT CK_DeliveryZones_Fee CHECK (shipping_fee >= 0),
    CONSTRAINT CK_DeliveryZones_MinOrder CHECK (min_order_amount >= 0)
);
GO

-- 1.8 Bảng TimeSlots (Khung giờ giao hàng & nhận tại tiệm - UC15, UC88)
CREATE TABLE dbo.TimeSlots (
    slot_id          INT IDENTITY(1,1) NOT NULL,
    fulfillment_type VARCHAR(20)       NOT NULL,
    start_time       TIME(0)           NOT NULL,
    end_time         TIME(0)           NOT NULL,
    max_capacity     INT               NOT NULL CONSTRAINT DF_TimeSlots_Cap DEFAULT (10),
    is_active        BIT               NOT NULL CONSTRAINT DF_TimeSlots_Active DEFAULT (1),

    CONSTRAINT PK_TimeSlots PRIMARY KEY CLUSTERED (slot_id),
    CONSTRAINT CK_TimeSlots_Type CHECK (fulfillment_type IN ('DELIVERY', 'PICKUP')),
    CONSTRAINT CK_TimeSlots_Range CHECK (end_time > start_time),
    CONSTRAINT CK_TimeSlots_Cap CHECK (max_capacity >= 1)
);
GO

-- 1.9 Bảng PosCounters (Quầy bán hàng POS của cửa hàng - UC16, UC38, UC44)
CREATE TABLE dbo.PosCounters (
    counter_id        INT IDENTITY(1,1) NOT NULL,
    counter_name      NVARCHAR(80)      NOT NULL,
    assigned_staff_id INT               NULL,
    device_note       NVARCHAR(255)     NULL,
    is_active         BIT               NOT NULL CONSTRAINT DF_PosCounters_Active DEFAULT (1),

    CONSTRAINT PK_PosCounters PRIMARY KEY CLUSTERED (counter_id),
    CONSTRAINT UQ_PosCounters_Name UNIQUE (counter_name),
    CONSTRAINT FK_PosCounters_Staff FOREIGN KEY (assigned_staff_id) REFERENCES dbo.Users (user_id)
);
GO

/* ============================================================================
   NHÓM 2: SẢN PHẨM, BẢNG GIÁ & KHUYẾN MÃI (UC23–UC25, UC77, UC85–UC87)
   ============================================================================ */

-- 2.1 Bảng Categories (Cây danh mục 2 cấp - UC24)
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

-- 2.2 Bảng Products (Sản phẩm thịt tươi bán theo cân hoặc quy cách cố định - UC23)
CREATE TABLE dbo.Products (
    product_id       INT IDENTITY(1,1) NOT NULL,
    category_id      INT               NOT NULL,
    sku              VARCHAR(40)       NOT NULL,
    product_name     NVARCHAR(150)     NOT NULL,
    sale_mode        VARCHAR(20)       NOT NULL CONSTRAINT DF_Products_SaleMode DEFAULT ('WEIGHT'),
    unit             NVARCHAR(30)      NOT NULL CONSTRAINT DF_Products_Unit DEFAULT (N'kg'),
    unit_price       DECIMAL(18,2)     NOT NULL,
    cost_price       DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Products_CostPrice DEFAULT (0),
    ref_weight_gram  INT               NULL,
    min_weight_gram  INT               NULL,
    weight_step_gram INT               NULL,
    storage_type     VARCHAR(20)       NOT NULL CONSTRAINT DF_Products_Storage DEFAULT ('CHILLED'),
    origin_info      NVARCHAR(255)     NULL,
    storage_guide    NVARCHAR(255)     NULL,
    image_url        VARCHAR(255)      NULL,
    description      NVARCHAR(500)     NULL,
    sell_status      VARCHAR(20)       NOT NULL CONSTRAINT DF_Products_SellStatus DEFAULT ('SELLING'),
    created_at       DATETIME2(0)      NOT NULL CONSTRAINT DF_Products_CreatedAt DEFAULT (SYSDATETIME()),
    updated_at       DATETIME2(0)      NULL,

    CONSTRAINT PK_Products PRIMARY KEY CLUSTERED (product_id),
    CONSTRAINT UQ_Products_Sku UNIQUE (sku),
    CONSTRAINT FK_Products_Categories FOREIGN KEY (category_id) REFERENCES dbo.Categories (category_id),
    CONSTRAINT CK_Products_SaleMode CHECK (sale_mode IN ('WEIGHT', 'UNIT')),
    CONSTRAINT CK_Products_Storage CHECK (storage_type IN ('CHILLED', 'FROZEN', 'AMBIENT')),
    CONSTRAINT CK_Products_SellStatus CHECK (sell_status IN ('SELLING', 'OUT_OF_STOCK', 'STOPPED')),
    CONSTRAINT CK_Products_Prices CHECK (unit_price >= 0 AND cost_price >= 0)
);
GO

CREATE NONCLUSTERED INDEX IX_Products_CategoryStatus
    ON dbo.Products (category_id, sell_status);
GO

-- 2.3 Bảng ProcessingOptions (Tùy chọn sơ chế kèm phụ phí - UC23, UC55, UC86)
CREATE TABLE dbo.ProcessingOptions (
    option_id   INT IDENTITY(1,1) NOT NULL,
    product_id  INT               NOT NULL,
    option_name NVARCHAR(100)     NOT NULL,
    extra_fee   DECIMAL(18,2)     NOT NULL CONSTRAINT DF_ProcessingOptions_Fee DEFAULT (0),
    is_active   BIT               NOT NULL CONSTRAINT DF_ProcessingOptions_Active DEFAULT (1),

    CONSTRAINT PK_ProcessingOptions PRIMARY KEY CLUSTERED (option_id),
    CONSTRAINT FK_ProcessingOptions_Products FOREIGN KEY (product_id)
        REFERENCES dbo.Products (product_id) ON DELETE CASCADE,
    CONSTRAINT CK_ProcessingOptions_Fee CHECK (extra_fee >= 0)
);
GO

-- 2.4 Bảng CustomerGroups (Phân nhóm khách hàng: Khách lẻ, Thường xuyên, Khách sỉ, Mới - UC25, UC75)
CREATE TABLE dbo.CustomerGroups (
    group_id    INT IDENTITY(1,1) NOT NULL,
    group_code  VARCHAR(30)       NOT NULL,
    group_name  NVARCHAR(100)     NOT NULL,
    description NVARCHAR(255)     NULL,

    CONSTRAINT PK_CustomerGroups PRIMARY KEY CLUSTERED (group_id),
    CONSTRAINT UQ_CustomerGroups_Code UNIQUE (group_code)
);
GO

-- 2.5 Bảng PriceLists (Bảng giá theo kênh bán × nhóm khách - UC25)
CREATE TABLE dbo.PriceLists (
    price_list_id     INT IDENTITY(1,1) NOT NULL,
    price_list_code   VARCHAR(30)       NOT NULL,
    price_list_name   NVARCHAR(150)     NOT NULL,
    channel           VARCHAR(20)       NOT NULL CONSTRAINT DF_PriceLists_Channel DEFAULT ('ALL'),
    customer_group_id INT               NULL,
    effective_from    DATE              NOT NULL,
    list_status       VARCHAR(20)       NOT NULL CONSTRAINT DF_PriceLists_Status DEFAULT ('DRAFT'),
    created_by        INT               NULL,
    created_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_PriceLists_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_PriceLists PRIMARY KEY CLUSTERED (price_list_id),
    CONSTRAINT UQ_PriceLists_Code UNIQUE (price_list_code),
    CONSTRAINT FK_PriceLists_Group FOREIGN KEY (customer_group_id) REFERENCES dbo.CustomerGroups (group_id),
    CONSTRAINT FK_PriceLists_CreatedBy FOREIGN KEY (created_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_PriceLists_Channel CHECK (channel IN ('ALL', 'POS', 'ONLINE')),
    CONSTRAINT CK_PriceLists_Status CHECK (list_status IN ('DRAFT', 'SCHEDULED', 'ACTIVE', 'INACTIVE'))
);
GO

-- 2.6 Bảng PriceListItems (Giá từng sản phẩm trong bảng giá - UC25)
CREATE TABLE dbo.PriceListItems (
    price_item_id INT IDENTITY(1,1) NOT NULL,
    price_list_id INT               NOT NULL,
    product_id    INT               NOT NULL,
    selling_price DECIMAL(18,2)     NOT NULL,

    CONSTRAINT PK_PriceListItems PRIMARY KEY CLUSTERED (price_item_id),
    CONSTRAINT FK_PriceListItems_List FOREIGN KEY (price_list_id)
        REFERENCES dbo.PriceLists (price_list_id) ON DELETE CASCADE,
    CONSTRAINT FK_PriceListItems_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT UQ_PriceListItems_ListProduct UNIQUE (price_list_id, product_id),
    CONSTRAINT CK_PriceListItems_Price CHECK (selling_price >= 0)
);
GO

-- 2.7 Bảng PriceHistory (Lịch sử thay đổi giá có lý do & ngày áp dụng - UC25)
CREATE TABLE dbo.PriceHistory (
    price_history_id INT IDENTITY(1,1) NOT NULL,
    product_id       INT               NOT NULL,
    price_list_id    INT               NULL,
    old_price        DECIMAL(18,2)     NOT NULL,
    new_price        DECIMAL(18,2)     NOT NULL,
    effective_from   DATE              NOT NULL,
    reason           NVARCHAR(255)     NOT NULL,
    changed_by       INT               NOT NULL,
    changed_at       DATETIME2(0)      NOT NULL CONSTRAINT DF_PriceHistory_ChangedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_PriceHistory PRIMARY KEY CLUSTERED (price_history_id),
    CONSTRAINT FK_PriceHistory_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT FK_PriceHistory_List FOREIGN KEY (price_list_id) REFERENCES dbo.PriceLists (price_list_id),
    CONSTRAINT FK_PriceHistory_ChangedBy FOREIGN KEY (changed_by) REFERENCES dbo.Users (user_id)
);
GO

/* ============================================================================
   NHÓM 3: NHÀ CUNG CẤP, NHẬP KHO, LÔ THỊT FEFO, SƠ CHẾ, HAO HỤT & KIỂM KÊ
           (UC26–UC35, UC92, UC93)
   ============================================================================ */

-- 3.1 Bảng Suppliers (Nhà cung cấp & đánh giá - UC26)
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
    note              NVARCHAR(500)     NULL,
    is_active         BIT               NOT NULL CONSTRAINT DF_Suppliers_Active DEFAULT (1),
    created_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_Suppliers_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Suppliers PRIMARY KEY CLUSTERED (supplier_id),
    CONSTRAINT UQ_Suppliers_Code UNIQUE (supplier_code),
    CONSTRAINT CK_Suppliers_Rating CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5))
);
GO

-- 3.2 Bảng SupplierPrices (Bảng giá nhập theo NCC - UC26, UC27)
CREATE TABLE dbo.SupplierPrices (
    supplier_price_id INT IDENTITY(1,1) NOT NULL,
    supplier_id       INT               NOT NULL,
    product_id        INT               NOT NULL,
    import_price      DECIMAL(18,2)     NOT NULL,
    previous_price    DECIMAL(18,2)     NULL,
    min_order_qty     DECIMAL(10,3)     NOT NULL CONSTRAINT DF_SupplierPrices_MinQty DEFAULT (1),
    updated_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_SupplierPrices_UpdatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_SupplierPrices PRIMARY KEY CLUSTERED (supplier_price_id),
    CONSTRAINT FK_SupplierPrices_Supplier FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers (supplier_id),
    CONSTRAINT FK_SupplierPrices_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT UQ_SupplierPrices_SupProd UNIQUE (supplier_id, product_id),
    CONSTRAINT CK_SupplierPrices_Price CHECK (import_price >= 0)
);
GO

-- 3.3 Bảng PurchaseOrders (Đơn đặt hàng nhà cung cấp - UC27)
CREATE TABLE dbo.PurchaseOrders (
    po_id                  INT IDENTITY(1,1) NOT NULL,
    po_code                VARCHAR(30)       NOT NULL,
    supplier_id            INT               NOT NULL,
    created_by             INT               NOT NULL,
    expected_delivery_date DATE              NOT NULL,
    total_estimated_cost   DECIMAL(18,2)     NOT NULL CONSTRAINT DF_PurchaseOrders_Total DEFAULT (0),
    po_status              VARCHAR(20)       NOT NULL CONSTRAINT DF_PurchaseOrders_Status DEFAULT ('DRAFT'),
    cancel_reason          NVARCHAR(255)     NULL,
    note                   NVARCHAR(500)     NULL,
    created_at             DATETIME2(0)      NOT NULL CONSTRAINT DF_PurchaseOrders_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_PurchaseOrders PRIMARY KEY CLUSTERED (po_id),
    CONSTRAINT UQ_PurchaseOrders_Code UNIQUE (po_code),
    CONSTRAINT FK_PurchaseOrders_Supplier FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers (supplier_id),
    CONSTRAINT FK_PurchaseOrders_CreatedBy FOREIGN KEY (created_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_PurchaseOrders_Status CHECK (po_status IN ('DRAFT', 'SENT', 'RECEIVING', 'COMPLETED', 'CANCELLED'))
);
GO

-- 3.4 Bảng PurchaseOrderItems (Chi tiết dòng đặt hàng NCC - UC27, UC28)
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

-- 3.5 Bảng GoodsReceipts (Phiếu nhận hàng + Kiểm tra chất lượng QC + Manager trả phí nhập - UC28, UC30)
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
    payment_status      VARCHAR(20)       NOT NULL CONSTRAINT DF_GoodsReceipts_PayStatus DEFAULT ('UNPAID'),
    paid_by_manager_id  INT               NULL,
    paid_at             DATETIME2(0)      NULL,
    note                NVARCHAR(500)     NULL,

    CONSTRAINT PK_GoodsReceipts PRIMARY KEY CLUSTERED (receipt_id),
    CONSTRAINT UQ_GoodsReceipts_Code UNIQUE (receipt_code),
    CONSTRAINT FK_GoodsReceipts_PO FOREIGN KEY (po_id) REFERENCES dbo.PurchaseOrders (po_id),
    CONSTRAINT FK_GoodsReceipts_Supplier FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers (supplier_id),
    CONSTRAINT FK_GoodsReceipts_ReceivedBy FOREIGN KEY (received_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_GoodsReceipts_Manager FOREIGN KEY (paid_by_manager_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_GoodsReceipts_PayStatus CHECK (payment_status IN ('UNPAID', 'PAID')),
    CONSTRAINT CK_GoodsReceipts_Total CHECK (total_import_cost >= 0)
);
GO

-- 3.6 Bảng ProcessingBatches (Mẻ sơ chế / phân cắt thịt - UC33)
CREATE TABLE dbo.ProcessingBatches (
    processing_batch_id INT IDENTITY(1,1) NOT NULL,
    processing_code     VARCHAR(30)       NOT NULL,
    performed_by        INT               NOT NULL,
    created_by          INT               NOT NULL,
    total_input_qty     DECIMAL(10,3)     NOT NULL CONSTRAINT DF_Processing_In DEFAULT (0),
    total_output_qty    DECIMAL(10,3)     NOT NULL CONSTRAINT DF_Processing_Out DEFAULT (0),
    total_byproduct_qty DECIMAL(10,3)     NOT NULL CONSTRAINT DF_Processing_Byprod DEFAULT (0),
    waste_qty           AS (total_input_qty - total_output_qty - total_byproduct_qty) PERSISTED,
    byproducts_json     NVARCHAR(MAX)     NULL,
    processing_status   VARCHAR(20)       NOT NULL CONSTRAINT DF_Processing_Status DEFAULT ('IN_PROGRESS'),
    note                NVARCHAR(500)     NULL,
    created_at          DATETIME2(0)      NOT NULL CONSTRAINT DF_Processing_CreatedAt DEFAULT (SYSDATETIME()),
    completed_at        DATETIME2(0)      NULL,

    CONSTRAINT PK_ProcessingBatches PRIMARY KEY CLUSTERED (processing_batch_id),
    CONSTRAINT UQ_ProcessingBatches_Code UNIQUE (processing_code),
    CONSTRAINT FK_Processing_PerformedBy FOREIGN KEY (performed_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Processing_CreatedBy FOREIGN KEY (created_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Processing_Status CHECK (processing_status IN ('DRAFT', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'))
);
GO

-- 3.7 Bảng ProductBatches (Lô hàng nhập & lô sau sơ chế - lõi FEFO & Truy xuất - UC28, UC31–UC33, UC59)
CREATE TABLE dbo.ProductBatches (
    batch_id            INT IDENTITY(1,1) NOT NULL,
    batch_code          VARCHAR(40)       NOT NULL,
    source_type         VARCHAR(20)       NOT NULL CONSTRAINT DF_Batches_Source DEFAULT ('IMPORT'),
    receipt_id          INT               NULL,
    processing_batch_id INT               NULL,
    product_id          INT               NOT NULL,
    supplier_lot_code   VARCHAR(60)       NULL,
    import_quantity     DECIMAL(10,3)     NOT NULL,
    remaining_quantity  DECIMAL(10,3)     NOT NULL,
    reserved_quantity   DECIMAL(10,3)     NOT NULL CONSTRAINT DF_Batches_Reserved DEFAULT (0),
    import_unit_cost    DECIMAL(18,2)     NOT NULL,
    manufacture_date    DATE              NOT NULL,
    expiry_date         DATE              NOT NULL,
    storage_location    NVARCHAR(80)      NOT NULL CONSTRAINT DF_Batches_Loc DEFAULT (N'Kho mát A1'),
    quarantine_qr_code  VARCHAR(255)      NULL,
    batch_status        VARCHAR(20)       NOT NULL CONSTRAINT DF_Batches_Status DEFAULT ('ACTIVE'),
    lock_reason         NVARCHAR(255)     NULL,
    created_at          DATETIME2(0)      NOT NULL CONSTRAINT DF_Batches_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_ProductBatches PRIMARY KEY CLUSTERED (batch_id),
    CONSTRAINT UQ_ProductBatches_Code UNIQUE (batch_code),
    CONSTRAINT FK_Batches_Receipt FOREIGN KEY (receipt_id) REFERENCES dbo.GoodsReceipts (receipt_id),
    CONSTRAINT FK_Batches_Processing FOREIGN KEY (processing_batch_id) REFERENCES dbo.ProcessingBatches (processing_batch_id),
    CONSTRAINT FK_Batches_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT CK_Batches_Source CHECK (source_type IN ('IMPORT', 'PROCESSING')),
    CONSTRAINT CK_Batches_Qty CHECK (import_quantity > 0 AND remaining_quantity >= 0 AND reserved_quantity >= 0),
    CONSTRAINT CK_Batches_Dates CHECK (expiry_date >= manufacture_date),
    CONSTRAINT CK_Batches_Status CHECK (batch_status IN ('ACTIVE', 'NEAR_EXPIRY', 'DEPLETED', 'EXPIRED', 'LOCKED', 'QUARANTINED', 'RECALLED', 'DISPOSED'))
);
GO

CREATE NONCLUSTERED INDEX IX_ProductBatches_Fefo
    ON dbo.ProductBatches (product_id, expiry_date, batch_status);
GO

-- 3.8 Bảng LotDocuments (Chứng từ nguồn gốc / kiểm dịch theo lô - cờ công khai QR - UC28, UC59, UC63)
CREATE TABLE dbo.LotDocuments (
    doc_id          INT IDENTITY(1,1) NOT NULL,
    batch_id        INT               NOT NULL,
    doc_type        NVARCHAR(80)      NOT NULL,
    doc_number      VARCHAR(80)       NULL,
    issuer          NVARCHAR(150)     NULL,
    file_url        VARCHAR(255)      NOT NULL,
    is_public_on_qr BIT               NOT NULL CONSTRAINT DF_LotDocs_Public DEFAULT (0),
    uploaded_by     INT               NOT NULL,
    uploaded_at     DATETIME2(0)      NOT NULL CONSTRAINT DF_LotDocs_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_LotDocuments PRIMARY KEY CLUSTERED (doc_id),
    CONSTRAINT FK_LotDocs_Batch FOREIGN KEY (batch_id)
        REFERENCES dbo.ProductBatches (batch_id) ON DELETE CASCADE,
    CONSTRAINT FK_LotDocs_UploadedBy FOREIGN KEY (uploaded_by) REFERENCES dbo.Users (user_id)
);
GO

-- 3.9 Bảng LotLinks (Phả hệ lô cha → lô con qua mẻ sơ chế - truy ngược/xuôi - UC32, UC33, UC59, UC62)
CREATE TABLE dbo.LotLinks (
    link_id             INT IDENTITY(1,1) NOT NULL,
    parent_batch_id     INT               NOT NULL,
    child_batch_id      INT               NOT NULL,
    processing_batch_id INT               NULL,
    used_quantity       DECIMAL(10,3)     NOT NULL,

    CONSTRAINT PK_LotLinks PRIMARY KEY CLUSTERED (link_id),
    CONSTRAINT FK_LotLinks_Parent FOREIGN KEY (parent_batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_LotLinks_Child FOREIGN KEY (child_batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_LotLinks_Processing FOREIGN KEY (processing_batch_id) REFERENCES dbo.ProcessingBatches (processing_batch_id),
    CONSTRAINT CK_LotLinks_NotSelf CHECK (parent_batch_id <> child_batch_id),
    CONSTRAINT CK_LotLinks_Qty CHECK (used_quantity > 0)
);
GO

-- 3.10 Bảng SupplierReturns (Phiếu trả hàng nhà cung cấp - UC29)
CREATE TABLE dbo.SupplierReturns (
    return_id          INT IDENTITY(1,1) NOT NULL,
    return_code        VARCHAR(30)       NOT NULL,
    supplier_id        INT               NOT NULL,
    po_id              INT               NULL,
    batch_id           INT               NOT NULL,
    return_quantity    DECIMAL(10,3)     NOT NULL,
    unit_cost          DECIMAL(18,2)     NOT NULL,
    return_amount      AS (CAST(return_quantity * unit_cost AS DECIMAL(18,2))) PERSISTED,
    reason             NVARCHAR(255)     NOT NULL,
    financial_handling VARCHAR(20)       NOT NULL CONSTRAINT DF_SupReturns_Fin DEFAULT ('OFFSET_PAYABLE'),
    return_status      VARCHAR(20)       NOT NULL CONSTRAINT DF_SupReturns_Status DEFAULT ('PENDING'),
    created_by         INT               NOT NULL,
    created_at         DATETIME2(0)      NOT NULL CONSTRAINT DF_SupReturns_CreatedAt DEFAULT (SYSDATETIME()),
    note               NVARCHAR(500)     NULL,

    CONSTRAINT PK_SupplierReturns PRIMARY KEY CLUSTERED (return_id),
    CONSTRAINT UQ_SupplierReturns_Code UNIQUE (return_code),
    CONSTRAINT FK_SupReturns_Supplier FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers (supplier_id),
    CONSTRAINT FK_SupReturns_PO FOREIGN KEY (po_id) REFERENCES dbo.PurchaseOrders (po_id),
    CONSTRAINT FK_SupReturns_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_SupReturns_CreatedBy FOREIGN KEY (created_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_SupReturns_Qty CHECK (return_quantity > 0 AND unit_cost >= 0),
    CONSTRAINT CK_SupReturns_Fin CHECK (financial_handling IN ('OFFSET_PAYABLE', 'REPLACE', 'REFUND')),
    CONSTRAINT CK_SupReturns_Status CHECK (return_status IN ('PENDING', 'RETURNED', 'OFFSET_DONE', 'REJECTED'))
);
GO

-- 3.11 Bảng SupplierPayables (Sổ công nợ & thanh toán NCC của Manager - UC30)
CREATE TABLE dbo.SupplierPayables (
    payable_id     INT IDENTITY(1,1) NOT NULL,
    supplier_id    INT               NOT NULL,
    entry_type     VARCHAR(20)       NOT NULL,
    reference_code VARCHAR(40)       NULL,
    receipt_id     INT               NULL,
    return_id      INT               NULL,
    amount_change  DECIMAL(18,2)     NOT NULL,
    payment_method VARCHAR(30)       NULL,
    note           NVARCHAR(500)     NULL,
    recorded_by    INT               NOT NULL,
    recorded_at    DATETIME2(0)      NOT NULL CONSTRAINT DF_SupPayables_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_SupplierPayables PRIMARY KEY CLUSTERED (payable_id),
    CONSTRAINT FK_SupPayables_Supplier FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers (supplier_id),
    CONSTRAINT FK_SupPayables_Receipt FOREIGN KEY (receipt_id) REFERENCES dbo.GoodsReceipts (receipt_id),
    CONSTRAINT FK_SupPayables_Return FOREIGN KEY (return_id) REFERENCES dbo.SupplierReturns (return_id),
    CONSTRAINT FK_SupPayables_RecordedBy FOREIGN KEY (recorded_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_SupPayables_Type CHECK (entry_type IN ('OPENING', 'IMPORT', 'PAYMENT', 'RETURN_OFFSET'))
);
GO

-- 3.12 Bảng WasteRecords (Phiếu ghi nhận hao hụt & hủy hàng có Manager duyệt - UC34)
CREATE TABLE dbo.WasteRecords (
    waste_id        INT IDENTITY(1,1) NOT NULL,
    waste_code      VARCHAR(30)       NOT NULL,
    batch_id        INT               NOT NULL,
    quantity        DECIMAL(10,3)     NOT NULL,
    unit_cost       DECIMAL(18,2)     NOT NULL,
    waste_value     AS (CAST(quantity * unit_cost AS DECIMAL(18,2))) PERSISTED,
    reason          NVARCHAR(255)     NOT NULL,
    disposal_method NVARCHAR(80)      NOT NULL CONSTRAINT DF_Waste_Method DEFAULT (N'Tiêu hủy'),
    image_url       VARCHAR(255)      NULL,
    waste_status    VARCHAR(20)       NOT NULL CONSTRAINT DF_Waste_Status DEFAULT ('PENDING'),
    reported_by     INT               NOT NULL,
    approved_by     INT               NULL,
    approve_reason  NVARCHAR(255)     NULL,
    created_at      DATETIME2(0)      NOT NULL CONSTRAINT DF_Waste_CreatedAt DEFAULT (SYSDATETIME()),
    approved_at     DATETIME2(0)      NULL,

    CONSTRAINT PK_WasteRecords PRIMARY KEY CLUSTERED (waste_id),
    CONSTRAINT UQ_WasteRecords_Code UNIQUE (waste_code),
    CONSTRAINT FK_Waste_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_Waste_ReportedBy FOREIGN KEY (reported_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Waste_ApprovedBy FOREIGN KEY (approved_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Waste_Qty CHECK (quantity > 0 AND unit_cost >= 0),
    CONSTRAINT CK_Waste_Status CHECK (waste_status IN ('PENDING', 'APPROVED', 'REJECTED'))
);
GO

-- 3.13 Bảng InventoryAudits & InventoryAuditItems (Kiểm kê & điều chỉnh tồn kho - UC35)
CREATE TABLE dbo.InventoryAudits (
    audit_id               INT IDENTITY(1,1) NOT NULL,
    audit_code             VARCHAR(30)       NOT NULL,
    staff_id               INT               NOT NULL,
    scope_locations        NVARCHAR(255)     NULL,
    audit_date             DATETIME2(0)      NOT NULL CONSTRAINT DF_Audits_Date DEFAULT (SYSDATETIME()),
    audit_status           VARCHAR(20)       NOT NULL CONSTRAINT DF_Audits_Status DEFAULT ('IN_PROGRESS'),
    approved_by_manager_id INT               NULL,
    approved_at            DATETIME2(0)      NULL,
    approve_reason         NVARCHAR(255)     NULL,
    note                   NVARCHAR(500)     NULL,

    CONSTRAINT PK_InventoryAudits PRIMARY KEY CLUSTERED (audit_id),
    CONSTRAINT UQ_InventoryAudits_Code UNIQUE (audit_code),
    CONSTRAINT FK_Audits_Staff FOREIGN KEY (staff_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Audits_Manager FOREIGN KEY (approved_by_manager_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Audits_Status CHECK (audit_status IN ('IN_PROGRESS', 'COMPLETED', 'APPROVED'))
);
GO

CREATE TABLE dbo.InventoryAuditItems (
    audit_item_id        INT IDENTITY(1,1) NOT NULL,
    audit_id             INT               NOT NULL,
    batch_id             INT               NOT NULL,
    system_quantity      DECIMAL(10,3)     NOT NULL,
    actual_quantity      DECIMAL(10,3)     NOT NULL,
    discrepancy_quantity AS (actual_quantity - system_quantity) PERSISTED,
    reason               NVARCHAR(255)     NULL,

    CONSTRAINT PK_InventoryAuditItems PRIMARY KEY CLUSTERED (audit_item_id),
    CONSTRAINT FK_AuditItems_Audit FOREIGN KEY (audit_id)
        REFERENCES dbo.InventoryAudits (audit_id) ON DELETE CASCADE,
    CONSTRAINT FK_AuditItems_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT UQ_AuditItems_AuditBatch UNIQUE (audit_id, batch_id),
    CONSTRAINT CK_AuditItems_Qty CHECK (system_quantity >= 0 AND actual_quantity >= 0)
);
GO

/* ============================================================================
   NHÓM 4: TEM QR, KHUYẾN MÃI, KHÁCH HÀNG, GIỎ HÀNG, CA BÁN HÀNG & ĐƠN HÀNG
           (UC38–44, UC47–64, UC75, UC77, UC85–91)
   ============================================================================ */

-- 4.1 Bảng QrLabels (Tem QR theo lô hoặc theo từng gói - UC60, UC61, UC63)
CREATE TABLE dbo.QrLabels (
    label_id         INT IDENTITY(1,1) NOT NULL,
    label_code       VARCHAR(40)       NOT NULL,
    label_mode       VARCHAR(10)       NOT NULL CONSTRAINT DF_QrLabels_Mode DEFAULT ('LOT'),
    batch_id         INT               NOT NULL,
    pack_weight_gram INT               NULL,
    pack_price       DECIMAL(18,2)     NULL,
    packed_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_QrLabels_PackedAt DEFAULT (SYSDATETIME()),
    expiry_date      DATE              NOT NULL,
    is_voided        BIT               NOT NULL CONSTRAINT DF_QrLabels_Voided DEFAULT (0),
    void_reason      NVARCHAR(255)     NULL,
    voided_by        INT               NULL,
    voided_at        DATETIME2(0)      NULL,

    CONSTRAINT PK_QrLabels PRIMARY KEY CLUSTERED (label_id),
    CONSTRAINT UQ_QrLabels_Code UNIQUE (label_code),
    CONSTRAINT FK_QrLabels_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_QrLabels_VoidedBy FOREIGN KEY (voided_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_QrLabels_Mode CHECK (label_mode IN ('LOT', 'PACK'))
);
GO

-- 4.2 Bảng Promotions (Mã giảm giá, combo, miễn ship, giảm hàng gần hạn - UC77, UC87)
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
    customer_group_id   INT               NULL,
    target_product_id   INT               NULL,
    target_batch_id     INT               NULL,
    combo_items_json    NVARCHAR(MAX)     NULL,
    start_at            DATETIME2(0)      NOT NULL,
    end_at              DATETIME2(0)      NOT NULL,
    usage_limit         INT               NULL,
    per_customer_limit  INT               NULL,
    used_count          INT               NOT NULL CONSTRAINT DF_Promotions_Used DEFAULT (0),
    combinable_rule     VARCHAR(30)       NOT NULL CONSTRAINT DF_Promotions_Combine DEFAULT ('NONE'),
    priority            INT               NOT NULL CONSTRAINT DF_Promotions_Priority DEFAULT (3),
    promo_status        VARCHAR(20)       NOT NULL CONSTRAINT DF_Promotions_Status DEFAULT ('DRAFT'),
    created_by          INT               NULL,
    created_at          DATETIME2(0)      NOT NULL CONSTRAINT DF_Promotions_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Promotions PRIMARY KEY CLUSTERED (promotion_id),
    CONSTRAINT UQ_Promotions_PromoCode UNIQUE (promo_code),
    CONSTRAINT FK_Promotions_Group FOREIGN KEY (customer_group_id) REFERENCES dbo.CustomerGroups (group_id),
    CONSTRAINT FK_Promotions_Product FOREIGN KEY (target_product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT FK_Promotions_Batch FOREIGN KEY (target_batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_Promotions_CreatedBy FOREIGN KEY (created_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Promotions_Type CHECK (promo_type IN ('COUPON', 'COMBO', 'ORDER_VALUE', 'FREE_SHIP', 'WHOLESALE', 'NEAR_EXPIRY')),
    CONSTRAINT CK_Promotions_DiscType CHECK (discount_type IN ('PERCENT', 'FIXED', 'COMBO_PRICE')),
    CONSTRAINT CK_Promotions_Channels CHECK (applicable_channels IN ('ALL', 'POS', 'ONLINE')),
    CONSTRAINT CK_Promotions_Status CHECK (promo_status IN ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'EXPIRED')),
    CONSTRAINT CK_Promotions_Dates CHECK (end_at > start_at)
);
GO

CREATE UNIQUE NONCLUSTERED INDEX UQ_Promotions_CouponCode
    ON dbo.Promotions (coupon_code)
    WHERE coupon_code IS NOT NULL;
GO

-- 4.3 Bảng Customers (Hồ sơ khách hàng — hỗ trợ cả CUSTOMER đã đăng ký lẫn GUEST mua không tài khoản - UC75, UC88, UC90)
CREATE TABLE dbo.Customers (
    customer_id          INT IDENTITY(1,1) NOT NULL,
    user_id              INT               NULL,
    group_id             INT               NOT NULL,
    full_name            NVARCHAR(100)     NOT NULL,
    phone                VARCHAR(20)       NOT NULL,
    email                VARCHAR(100)      NULL,
    pref_processing_note NVARCHAR(255)     NULL,
    pref_packing_note    NVARCHAR(255)     NULL,
    pref_delivery_note   NVARCHAR(255)     NULL,
    credit_limit         DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Customers_CreditLimit DEFAULT (0),
    created_at           DATETIME2(0)      NOT NULL CONSTRAINT DF_Customers_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Customers PRIMARY KEY CLUSTERED (customer_id),
    CONSTRAINT UQ_Customers_Phone UNIQUE (phone),
    CONSTRAINT FK_Customers_User FOREIGN KEY (user_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Customers_Group FOREIGN KEY (group_id) REFERENCES dbo.CustomerGroups (group_id)
);
GO

CREATE UNIQUE NONCLUSTERED INDEX UQ_Customers_UserId
    ON dbo.Customers (user_id)
    WHERE user_id IS NOT NULL;
GO

-- 4.4 Bảng CustomerAddresses (Sổ địa chỉ giao hàng nhiều địa chỉ của khách - UC75, UC88, UC90)
CREATE TABLE dbo.CustomerAddresses (
    address_id     INT IDENTITY(1,1) NOT NULL,
    customer_id    INT               NOT NULL,
    label          NVARCHAR(50)      NOT NULL CONSTRAINT DF_CustAddr_Label DEFAULT (N'Nhà riêng'),
    receiver_name  NVARCHAR(100)     NOT NULL,
    receiver_phone VARCHAR(20)       NOT NULL,
    full_address   NVARCHAR(255)     NOT NULL,
    zone_id        INT               NULL,
    is_default     BIT               NOT NULL CONSTRAINT DF_CustAddr_Default DEFAULT (0),

    CONSTRAINT PK_CustomerAddresses PRIMARY KEY CLUSTERED (address_id),
    CONSTRAINT FK_CustAddr_Customer FOREIGN KEY (customer_id)
        REFERENCES dbo.Customers (customer_id) ON DELETE CASCADE,
    CONSTRAINT FK_CustAddr_Zone FOREIGN KEY (zone_id) REFERENCES dbo.DeliveryZones (zone_id)
);
GO

-- 4.5 Bảng Carts & CartItems (Giỏ hàng Online của khách - UC86, UC87)
CREATE TABLE dbo.Carts (
    cart_id          INT IDENTITY(1,1) NOT NULL,
    customer_id      INT               NOT NULL,
    coupon_code      VARCHAR(30)       NULL,
    fulfillment_type VARCHAR(20)       NOT NULL CONSTRAINT DF_Carts_Fulfill DEFAULT ('DELIVERY'),
    updated_at       DATETIME2(0)      NOT NULL CONSTRAINT DF_Carts_UpdatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Carts PRIMARY KEY CLUSTERED (cart_id),
    CONSTRAINT UQ_Carts_CustomerId UNIQUE (customer_id),
    CONSTRAINT FK_Carts_Customer FOREIGN KEY (customer_id) REFERENCES dbo.Customers (customer_id),
    CONSTRAINT CK_Carts_Fulfill CHECK (fulfillment_type IN ('DELIVERY', 'PICKUP'))
);
GO

CREATE TABLE dbo.CartItems (
    cart_item_id         INT IDENTITY(1,1) NOT NULL,
    cart_id              INT               NOT NULL,
    product_id           INT               NOT NULL,
    quantity             DECIMAL(10,3)     NOT NULL,
    processing_option_id INT               NULL,
    packing_note         NVARCHAR(200)     NULL,
    added_at             DATETIME2(0)      NOT NULL CONSTRAINT DF_CartItems_AddedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_CartItems PRIMARY KEY CLUSTERED (cart_item_id),
    CONSTRAINT FK_CartItems_Cart FOREIGN KEY (cart_id)
        REFERENCES dbo.Carts (cart_id) ON DELETE CASCADE,
    CONSTRAINT FK_CartItems_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT FK_CartItems_Option FOREIGN KEY (processing_option_id) REFERENCES dbo.ProcessingOptions (option_id),
    CONSTRAINT CK_CartItems_Qty CHECK (quantity > 0)
);
GO

-- 4.6 Bảng ShiftReports (Mở ca, chốt ca, kiểm kê mệnh giá & Manager đối soát doanh thu - UC44, UC48–UC51)
--     Công thức két sau khi bỏ UC45/UC46: expected_cash = opening_cash + system_cash_revenue - system_cash_refund
CREATE TABLE dbo.ShiftReports (
    shift_id                 INT IDENTITY(1,1) NOT NULL,
    shift_code               VARCHAR(30)       NOT NULL,
    counter_id               INT               NOT NULL,
    staff_id                 INT               NOT NULL,
    cashier_id               INT               NOT NULL,
    opened_at                DATETIME2(0)      NOT NULL CONSTRAINT DF_Shifts_OpenedAt DEFAULT (SYSDATETIME()),
    closed_at                DATETIME2(0)      NULL,
    opening_cash             DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Shifts_OpeningCash DEFAULT (0),
    opening_denominations_json NVARCHAR(MAX)   NULL,
    opening_diff_reason      NVARCHAR(255)     NULL,
    system_cash_revenue      DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Shifts_SysCash DEFAULT (0),
    system_cash_refund       DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Shifts_SysRefund DEFAULT (0),
    system_qr_revenue        DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Shifts_SysQr DEFAULT (0),
    system_other_revenue     DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Shifts_SysOther DEFAULT (0),
    expected_cash            AS (opening_cash + system_cash_revenue - system_cash_refund) PERSISTED,
    declared_cash            DECIMAL(18,2)     NULL,
    closing_denominations_json NVARCHAR(MAX)   NULL,
    cash_discrepancy         AS (
        CASE
            WHEN declared_cash IS NULL THEN NULL
            ELSE declared_cash - (opening_cash + system_cash_revenue - system_cash_refund)
        END
    ) PERSISTED,
    cash_to_vault            DECIMAL(18,2)     NULL,
    cash_left_for_next       DECIMAL(18,2)     NULL,
    verified_qr_revenue      DECIMAL(18,2)     NULL,
    verified_other_revenue   DECIMAL(18,2)     NULL,
    actual_verified_cash     DECIMAL(18,2)     NULL,
    shift_status             VARCHAR(20)       NOT NULL CONSTRAINT DF_Shifts_Status DEFAULT ('OPEN'),
    approved_by_manager_id   INT               NULL,
    approved_at              DATETIME2(0)      NULL,
    staff_note               NVARCHAR(500)     NULL,
    manager_note             NVARCHAR(500)     NULL,

    CONSTRAINT PK_ShiftReports PRIMARY KEY CLUSTERED (shift_id),
    CONSTRAINT UQ_ShiftReports_Code UNIQUE (shift_code),
    CONSTRAINT FK_Shifts_Counter FOREIGN KEY (counter_id) REFERENCES dbo.PosCounters (counter_id),
    CONSTRAINT FK_Shifts_Staff FOREIGN KEY (staff_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Shifts_Cashier FOREIGN KEY (cashier_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Shifts_Manager FOREIGN KEY (approved_by_manager_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Shifts_Status CHECK (shift_status IN ('OPEN', 'PENDING_APPROVAL', 'CLOSED', 'LOCKED'))
);
GO

-- 4.7 Bảng ShiftEvents (Bàn giao két giữa ca UC47 & Bút toán điều chỉnh ca đã đóng UC50)
CREATE TABLE dbo.ShiftEvents (
    event_id          INT IDENTITY(1,1) NOT NULL,
    shift_id          INT               NOT NULL,
    event_type        VARCHAR(20)       NOT NULL,
    from_user_id      INT               NULL,
    to_user_id        INT               NULL,
    adjustment_target VARCHAR(20)       NULL,
    amount            DECIMAL(18,2)     NOT NULL,
    expected_amount   DECIMAL(18,2)     NULL,
    reason            NVARCHAR(500)     NOT NULL,
    performed_by      INT               NOT NULL,
    created_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_ShiftEvents_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_ShiftEvents PRIMARY KEY CLUSTERED (event_id),
    CONSTRAINT FK_ShiftEvents_Shift FOREIGN KEY (shift_id)
        REFERENCES dbo.ShiftReports (shift_id) ON DELETE CASCADE,
    CONSTRAINT FK_ShiftEvents_From FOREIGN KEY (from_user_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_ShiftEvents_To FOREIGN KEY (to_user_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_ShiftEvents_Perf FOREIGN KEY (performed_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_ShiftEvents_Type CHECK (event_type IN ('HANDOVER', 'ADJUSTMENT')),
    CONSTRAINT CK_ShiftEvents_Target CHECK (adjustment_target IS NULL OR adjustment_target IN ('CASH', 'QR_TRANSFER', 'EWALLET', 'STAFF_REPAY'))
);
GO

-- 4.8 Bảng Orders (Đơn hàng tập trung POS + Online + Điện thoại + Gộp Tạm giữ 'HELD' UC38+41)
--     Ba trạng thái tách biệt theo SPEC: order_status, payment_status, delivery_status
CREATE TABLE dbo.Orders (
    order_id             INT IDENTITY(1,1) NOT NULL,
    order_code           VARCHAR(30)       NOT NULL,
    order_channel        VARCHAR(20)       NOT NULL CONSTRAINT DF_Orders_Channel DEFAULT ('ONLINE'),
    customer_id          INT               NULL,
    staff_id             INT               NULL,
    counter_id           INT               NULL,
    shift_id             INT               NULL,
    promotion_id         INT               NULL,
    fulfillment_type     VARCHAR(20)       NOT NULL CONSTRAINT DF_Orders_Fulfill DEFAULT ('DELIVERY'),
    delivery_zone_id     INT               NULL,
    time_slot_id         INT               NULL,
    delivery_date        DATE              NULL,
    order_status         VARCHAR(25)       NOT NULL CONSTRAINT DF_Orders_OrderStatus DEFAULT ('NEW'),
    payment_status       VARCHAR(25)       NOT NULL CONSTRAINT DF_Orders_PayStatus DEFAULT ('UNPAID'),
    delivery_status      VARCHAR(25)       NOT NULL CONSTRAINT DF_Orders_DelStatus DEFAULT ('NOT_APPLICABLE'),
    subtotal_estimated   DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Orders_SubEst DEFAULT (0),
    discount_amount      DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Orders_Disc DEFAULT (0),
    discount_reason      NVARCHAR(255)     NULL,
    discount_approved_by INT               NULL,
    shipping_fee         DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Orders_ShipFee DEFAULT (0),
    total_amount         DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Orders_Total DEFAULT (0),
    is_price_finalized   BIT               NOT NULL CONSTRAINT DF_Orders_Finalized DEFAULT (0),
    weight_policy_choice VARCHAR(20)       NOT NULL CONSTRAINT DF_Orders_WtPolicy DEFAULT ('AUTO_5_PERCENT'),
    out_of_stock_choice  VARCHAR(20)       NOT NULL CONSTRAINT DF_Orders_OosPolicy DEFAULT ('CALL_ME'),
    held_label           NVARCHAR(100)     NULL,
    receiver_name        NVARCHAR(100)     NULL,
    receiver_phone       VARCHAR(20)       NULL,
    receiver_email       VARCHAR(100)      NULL,
    shipping_address     NVARCHAR(255)     NULL,
    customer_note        NVARCHAR(500)     NULL,
    packing_note         NVARCHAR(500)     NULL,
    internal_note        NVARCHAR(500)     NULL,
    cancel_reason        NVARCHAR(255)     NULL,
    created_at           DATETIME2(0)      NOT NULL CONSTRAINT DF_Orders_CreatedAt DEFAULT (SYSDATETIME()),
    updated_at           DATETIME2(0)      NULL,

    CONSTRAINT PK_Orders PRIMARY KEY CLUSTERED (order_id),
    CONSTRAINT UQ_Orders_Code UNIQUE (order_code),
    CONSTRAINT FK_Orders_Customer FOREIGN KEY (customer_id) REFERENCES dbo.Customers (customer_id),
    CONSTRAINT FK_Orders_Staff FOREIGN KEY (staff_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Orders_Counter FOREIGN KEY (counter_id) REFERENCES dbo.PosCounters (counter_id),
    CONSTRAINT FK_Orders_Shift FOREIGN KEY (shift_id) REFERENCES dbo.ShiftReports (shift_id),
    CONSTRAINT FK_Orders_Promo FOREIGN KEY (promotion_id) REFERENCES dbo.Promotions (promotion_id),
    CONSTRAINT FK_Orders_Zone FOREIGN KEY (delivery_zone_id) REFERENCES dbo.DeliveryZones (zone_id),
    CONSTRAINT FK_Orders_Slot FOREIGN KEY (time_slot_id) REFERENCES dbo.TimeSlots (slot_id),
    CONSTRAINT FK_Orders_DiscBy FOREIGN KEY (discount_approved_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Orders_Channel CHECK (order_channel IN ('POS', 'ONLINE', 'PHONE', 'STAFF_CREATED')),
    CONSTRAINT CK_Orders_Fulfill CHECK (fulfillment_type IN ('DELIVERY', 'PICKUP', 'AT_COUNTER')),
    CONSTRAINT CK_Orders_OrderStatus CHECK (order_status IN ('HELD', 'NEW', 'CONFIRMED', 'PREPARING', 'WAITING_CONFIRM', 'READY', 'SHIPPING', 'COMPLETED', 'CANCELLED', 'DELIVERY_FAILED', 'RETURNED')),
    CONSTRAINT CK_Orders_PayStatus CHECK (payment_status IN ('UNPAID', 'PREPAID', 'COD_PENDING', 'PAID', 'BALANCE_DUE', 'PARTIAL_REFUND', 'REFUNDED')),
    CONSTRAINT CK_Orders_DelStatus CHECK (delivery_status IN ('NOT_APPLICABLE', 'UNASSIGNED', 'ASSIGNED', 'PICKED_UP', 'DELIVERING', 'DELIVERED', 'FAILED')),
    CONSTRAINT CK_Orders_WtPolicy CHECK (weight_policy_choice IN ('AUTO_5_PERCENT', 'ALWAYS_ASK')),
    CONSTRAINT CK_Orders_OosPolicy CHECK (out_of_stock_choice IN ('CALL_ME', 'REPLACE_SIMILAR', 'REMOVE_ITEM'))
);
GO

CREATE NONCLUSTERED INDEX IX_Orders_StatusCreated
    ON dbo.Orders (order_status, created_at DESC);
GO

CREATE NONCLUSTERED INDEX IX_Orders_ShiftId
    ON dbo.Orders (shift_id);
GO

-- 4.9 Bảng OrderItems (Chi tiết dòng đơn — tách trọng lượng đặt vs cân thực tế, sơ chế, thay thế - UC38, UC43, UC55, UC57)
CREATE TABLE dbo.OrderItems (
    order_item_id         INT IDENTITY(1,1) NOT NULL,
    order_id              INT               NOT NULL,
    product_id            INT               NOT NULL,
    processing_option_id  INT               NULL,
    processing_fee        DECIMAL(18,2)     NOT NULL CONSTRAINT DF_OrderItems_ProcFee DEFAULT (0),
    packing_note          NVARCHAR(200)     NULL,
    ordered_quantity      DECIMAL(10,3)     NOT NULL,
    actual_quantity       DECIMAL(10,3)     NULL,
    tare_weight_gram      INT               NOT NULL CONSTRAINT DF_OrderItems_Tare DEFAULT (0),
    unit_price            DECIMAL(18,2)     NOT NULL,
    returned_quantity     DECIMAL(10,3)     NOT NULL CONSTRAINT DF_OrderItems_RetQty DEFAULT (0),
    is_prepared           BIT               NOT NULL CONSTRAINT DF_OrderItems_Prep DEFAULT (0),
    is_removed            BIT               NOT NULL CONSTRAINT DF_OrderItems_Removed DEFAULT (0),
    replaced_from_item_id INT               NULL,
    line_total            AS (
        CASE
            WHEN is_removed = 1 THEN CAST(0 AS DECIMAL(18,2))
            ELSE CAST(ISNULL(actual_quantity, ordered_quantity) * unit_price + processing_fee AS DECIMAL(18,2))
        END
    ) PERSISTED,

    CONSTRAINT PK_OrderItems PRIMARY KEY CLUSTERED (order_item_id),
    CONSTRAINT FK_OrderItems_Order FOREIGN KEY (order_id)
        REFERENCES dbo.Orders (order_id) ON DELETE CASCADE,
    CONSTRAINT FK_OrderItems_Product FOREIGN KEY (product_id) REFERENCES dbo.Products (product_id),
    CONSTRAINT FK_OrderItems_Option FOREIGN KEY (processing_option_id) REFERENCES dbo.ProcessingOptions (option_id),
    CONSTRAINT FK_OrderItems_Replaced FOREIGN KEY (replaced_from_item_id) REFERENCES dbo.OrderItems (order_item_id),
    CONSTRAINT CK_OrderItems_Qty CHECK (ordered_quantity > 0 AND (actual_quantity IS NULL OR actual_quantity >= 0) AND returned_quantity >= 0)
);
GO

-- 4.10 Bảng OrderItemLots (1 dòng đơn có thể xuất từ nhiều lô thịt - truy xuất nguồn gốc chính xác - UC55, UC59, UC62)
CREATE TABLE dbo.OrderItemLots (
    item_lot_id   INT IDENTITY(1,1) NOT NULL,
    order_item_id INT               NOT NULL,
    batch_id      INT               NOT NULL,
    label_id      INT               NULL,
    quantity      DECIMAL(10,3)     NOT NULL,

    CONSTRAINT PK_OrderItemLots PRIMARY KEY CLUSTERED (item_lot_id),
    CONSTRAINT FK_OrderItemLots_Item FOREIGN KEY (order_item_id)
        REFERENCES dbo.OrderItems (order_item_id) ON DELETE CASCADE,
    CONSTRAINT FK_OrderItemLots_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_OrderItemLots_Label FOREIGN KEY (label_id) REFERENCES dbo.QrLabels (label_id),
    CONSTRAINT CK_OrderItemLots_Qty CHECK (quantity > 0)
);
GO

-- 4.11 Bảng OrderStatusHistory (Lịch sử luồng xử lý đơn hàng - UC52, UC54, UC58, UC67)
CREATE TABLE dbo.OrderStatusHistory (
    history_id   INT IDENTITY(1,1) NOT NULL,
    order_id     INT               NOT NULL,
    status_title NVARCHAR(120)     NOT NULL,
    description  NVARCHAR(500)     NULL,
    changed_by   INT               NULL,
    created_at   DATETIME2(0)      NOT NULL CONSTRAINT DF_OrderHist_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_OrderStatusHistory PRIMARY KEY CLUSTERED (history_id),
    CONSTRAINT FK_OrderHist_Order FOREIGN KEY (order_id)
        REFERENCES dbo.Orders (order_id) ON DELETE CASCADE,
    CONSTRAINT FK_OrderHist_User FOREIGN KEY (changed_by) REFERENCES dbo.Users (user_id)
);
GO

-- 4.12 Bảng WeightConfirmations (Xác nhận chênh lệch cân / thay thế qua Email & Web - UC56, UC89)
CREATE TABLE dbo.WeightConfirmations (
    confirmation_id  INT IDENTITY(1,1) NOT NULL,
    order_id         INT               NOT NULL,
    confirm_type     VARCHAR(20)       NOT NULL,
    channel          VARCHAR(20)       NOT NULL CONSTRAINT DF_WtConf_Channel DEFAULT ('EMAIL'),
    message_summary  NVARCHAR(500)     NOT NULL,
    estimated_amount DECIMAL(18,2)     NOT NULL,
    proposed_amount  DECIMAL(18,2)     NOT NULL,
    confirm_status   VARCHAR(25)       NOT NULL CONSTRAINT DF_WtConf_Status DEFAULT ('PENDING'),
    sent_count       INT               NOT NULL CONSTRAINT DF_WtConf_SentCount DEFAULT (1),
    sent_at          DATETIME2(0)      NOT NULL CONSTRAINT DF_WtConf_SentAt DEFAULT (SYSDATETIME()),
    responded_at     DATETIME2(0)      NULL,
    handled_by       INT               NULL,
    note             NVARCHAR(500)     NULL,

    CONSTRAINT PK_WeightConfirmations PRIMARY KEY CLUSTERED (confirmation_id),
    CONSTRAINT FK_WtConf_Order FOREIGN KEY (order_id)
        REFERENCES dbo.Orders (order_id) ON DELETE CASCADE,
    CONSTRAINT FK_WtConf_HandledBy FOREIGN KEY (handled_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_WtConf_Type CHECK (confirm_type IN ('WEIGHT_DIFF', 'SUBSTITUTION', 'OUT_OF_STOCK')),
    CONSTRAINT CK_WtConf_Channel CHECK (channel IN ('EMAIL', 'WEB', 'PHONE_CALL')),
    CONSTRAINT CK_WtConf_Status CHECK (confirm_status IN ('PENDING', 'APPROVED', 'REJECTED_REWEIGH', 'REJECTED_REMOVE', 'REJECTED_CANCEL'))
);
GO

-- 4.13 Bảng StockReservations (Giữ tồn theo lô cho đơn đã xác nhận & tự nhả khi quá hạn/hủy - UC54, UC93)
CREATE TABLE dbo.StockReservations (
    reservation_id     INT IDENTITY(1,1) NOT NULL,
    order_id           INT               NOT NULL,
    order_item_id      INT               NOT NULL,
    batch_id           INT               NOT NULL,
    reserved_quantity  DECIMAL(10,3)     NOT NULL,
    reservation_status VARCHAR(20)       NOT NULL CONSTRAINT DF_StockRes_Status DEFAULT ('ACTIVE'),
    expires_at         DATETIME2(0)      NULL,
    created_at         DATETIME2(0)      NOT NULL CONSTRAINT DF_StockRes_At DEFAULT (SYSDATETIME()),
    released_at        DATETIME2(0)      NULL,

    CONSTRAINT PK_StockReservations PRIMARY KEY CLUSTERED (reservation_id),
    CONSTRAINT FK_StockRes_Order FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_StockRes_Item FOREIGN KEY (order_item_id) REFERENCES dbo.OrderItems (order_item_id),
    CONSTRAINT FK_StockRes_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT CK_StockRes_Qty CHECK (reserved_quantity > 0),
    CONSTRAINT CK_StockRes_Status CHECK (reservation_status IN ('ACTIVE', 'CONSUMED', 'RELEASED'))
);
GO

/* ============================================================================
   NHÓM 5: THANH TOÁN, HOÀN TIỀN, ĐỐI SOÁT, GIAO HÀNG COD, TEM QR & THU HỒI
           (UC40, UC43, UC59–UC74, UC91, UC92)
   ============================================================================ */

-- 5.1 Bảng Payments (Thanh toán đa phương thức + chống ghi trùng webhook - UC40, UC72, UC88)
CREATE TABLE dbo.Payments (
    payment_id       INT IDENTITY(1,1) NOT NULL,
    payment_code     VARCHAR(30)       NOT NULL,
    order_id         INT               NOT NULL,
    shift_id         INT               NULL,
    payment_type     VARCHAR(20)       NOT NULL CONSTRAINT DF_Payments_Type DEFAULT ('SALE'),
    payment_method   VARCHAR(20)       NOT NULL,
    amount           DECIMAL(18,2)     NOT NULL,
    cash_received    DECIMAL(18,2)     NULL,
    cash_change      DECIMAL(18,2)     NULL,
    payment_status   VARCHAR(20)       NOT NULL CONSTRAINT DF_Payments_Status DEFAULT ('PENDING'),
    qr_reference     VARCHAR(100)      NULL,
    gateway_txn_id   VARCHAR(100)      NULL,
    error_message    NVARCHAR(255)     NULL,
    paid_at          DATETIME2(0)      NULL,
    confirmed_by     INT               NULL,
    created_at       DATETIME2(0)      NOT NULL CONSTRAINT DF_Payments_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Payments PRIMARY KEY CLUSTERED (payment_id),
    CONSTRAINT UQ_Payments_Code UNIQUE (payment_code),
    CONSTRAINT FK_Payments_Order FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_Payments_Shift FOREIGN KEY (shift_id) REFERENCES dbo.ShiftReports (shift_id),
    CONSTRAINT FK_Payments_ConfirmedBy FOREIGN KEY (confirmed_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Payments_Type CHECK (payment_type IN ('SALE', 'PREPAYMENT')),
    CONSTRAINT CK_Payments_Method CHECK (payment_method IN ('CASH', 'VIETQR', 'BANK_TRANSFER', 'CARD', 'EWALLET', 'COD')),
    CONSTRAINT CK_Payments_Status CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
    CONSTRAINT CK_Payments_Amount CHECK (amount >= 0)
);
GO

CREATE UNIQUE NONCLUSTERED INDEX UQ_Payments_GatewayTxn
    ON dbo.Payments (gateway_txn_id)
    WHERE gateway_txn_id IS NOT NULL;
GO

-- 5.2 Bảng Refunds (Hoàn tiền tại quầy & back-office luôn liên kết giao dịch gốc - UC43, UC73)
CREATE TABLE dbo.Refunds (
    refund_id     INT IDENTITY(1,1) NOT NULL,
    refund_code   VARCHAR(30)       NOT NULL,
    payment_id    INT               NOT NULL,
    order_id      INT               NOT NULL,
    shift_id      INT               NULL,
    refund_type   VARCHAR(20)       NOT NULL CONSTRAINT DF_Refunds_Type DEFAULT ('PARTIAL'),
    refund_method VARCHAR(20)       NOT NULL,
    amount        DECIMAL(18,2)     NOT NULL,
    reason        NVARCHAR(255)     NOT NULL,
    refund_status VARCHAR(20)       NOT NULL CONSTRAINT DF_Refunds_Status DEFAULT ('PENDING'),
    requested_by  INT               NOT NULL,
    approved_by   INT               NULL,
    reject_reason NVARCHAR(255)     NULL,
    created_at    DATETIME2(0)      NOT NULL CONSTRAINT DF_Refunds_CreatedAt DEFAULT (SYSDATETIME()),
    completed_at  DATETIME2(0)      NULL,

    CONSTRAINT PK_Refunds PRIMARY KEY CLUSTERED (refund_id),
    CONSTRAINT UQ_Refunds_Code UNIQUE (refund_code),
    CONSTRAINT FK_Refunds_Payment FOREIGN KEY (payment_id) REFERENCES dbo.Payments (payment_id),
    CONSTRAINT FK_Refunds_Order FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_Refunds_Shift FOREIGN KEY (shift_id) REFERENCES dbo.ShiftReports (shift_id),
    CONSTRAINT FK_Refunds_RequestedBy FOREIGN KEY (requested_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Refunds_ApprovedBy FOREIGN KEY (approved_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Refunds_Type CHECK (refund_type IN ('FULL', 'PARTIAL')),
    CONSTRAINT CK_Refunds_Method CHECK (refund_method IN ('CASH', 'VIETQR', 'BANK_TRANSFER', 'EWALLET')),
    CONSTRAINT CK_Refunds_Status CHECK (refund_status IN ('PENDING', 'APPROVED', 'COMPLETED', 'REJECTED')),
    CONSTRAINT CK_Refunds_Amount CHECK (amount > 0)
);
GO

-- 5.3 Bảng Reconciliations (Đối soát thanh toán theo ngày / ca / phương thức / shipper - UC74)
CREATE TABLE dbo.Reconciliations (
    reconciliation_id  INT IDENTITY(1,1) NOT NULL,
    period_type        VARCHAR(20)       NOT NULL,
    period_date        DATE              NOT NULL,
    target_ref         VARCHAR(60)       NOT NULL,
    system_amount      DECIMAL(18,2)     NOT NULL,
    actual_amount      DECIMAL(18,2)     NOT NULL,
    discrepancy        AS (actual_amount - system_amount) PERSISTED,
    reconcile_status   VARCHAR(20)       NOT NULL CONSTRAINT DF_Reconcile_Status DEFAULT ('UNRECONCILED'),
    discrepancy_reason NVARCHAR(255)     NULL,
    reconciled_by      INT               NULL,
    reconciled_at      DATETIME2(0)      NULL,

    CONSTRAINT PK_Reconciliations PRIMARY KEY CLUSTERED (reconciliation_id),
    CONSTRAINT FK_Reconcile_User FOREIGN KEY (reconciled_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Reconcile_Period CHECK (period_type IN ('DAY', 'SHIFT', 'METHOD', 'SHIPPER')),
    CONSTRAINT CK_Reconcile_Status CHECK (reconcile_status IN ('OPEN', 'UNRECONCILED', 'RECONCILED'))
);
GO

-- 5.4 Bảng CodHandovers (Biên bản bàn giao & đối soát COD shipper - UC69, UC70)
CREATE TABLE dbo.CodHandovers (
    handover_id            INT IDENTITY(1,1) NOT NULL,
    handover_code          VARCHAR(30)       NOT NULL,
    shipper_id             INT               NOT NULL,
    expected_amount        DECIMAL(18,2)     NOT NULL,
    received_amount        DECIMAL(18,2)     NULL,
    discrepancy            AS (CASE WHEN received_amount IS NULL THEN NULL ELSE received_amount - expected_amount END) PERSISTED,
    handover_status        VARCHAR(20)       NOT NULL CONSTRAINT DF_CodHand_Status DEFAULT ('PENDING'),
    discrepancy_reason     NVARCHAR(255)     NULL,
    received_by_manager_id INT               NULL,
    created_at             DATETIME2(0)      NOT NULL CONSTRAINT DF_CodHand_CreatedAt DEFAULT (SYSDATETIME()),
    received_at            DATETIME2(0)      NULL,

    CONSTRAINT PK_CodHandovers PRIMARY KEY CLUSTERED (handover_id),
    CONSTRAINT UQ_CodHandovers_Code UNIQUE (handover_code),
    CONSTRAINT FK_CodHand_Shipper FOREIGN KEY (shipper_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_CodHand_Manager FOREIGN KEY (received_by_manager_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_CodHand_Status CHECK (handover_status IN ('PENDING', 'RECEIVED')),
    CONSTRAINT CK_CodHand_Amt CHECK (expected_amount >= 0)
);
GO

-- 5.5 Bảng Deliveries (Điều phối shipper, tiến độ giao, ảnh bằng chứng & thu COD - UC65–UC68)
CREATE TABLE dbo.Deliveries (
    delivery_id     INT IDENTITY(1,1) NOT NULL,
    order_id        INT               NOT NULL,
    shipper_id      INT               NULL,
    handover_id     INT               NULL,
    delivery_status VARCHAR(20)       NOT NULL CONSTRAINT DF_Deliveries_Status DEFAULT ('PENDING'),
    distance_km     DECIMAL(6,2)      NULL,
    cod_amount      DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Deliveries_CodAmt DEFAULT (0),
    cod_collected   BIT               NOT NULL CONSTRAINT DF_Deliveries_CodCol DEFAULT (0),
    cod_method      VARCHAR(20)       NULL,
    assigned_at     DATETIME2(0)      NULL,
    picked_at       DATETIME2(0)      NULL,
    started_at      DATETIME2(0)      NULL,
    delivered_at    DATETIME2(0)      NULL,
    proof_image_url VARCHAR(255)      NULL,
    failure_reason  NVARCHAR(255)     NULL,
    delivery_note   NVARCHAR(500)     NULL,

    CONSTRAINT PK_Deliveries PRIMARY KEY CLUSTERED (delivery_id),
    CONSTRAINT UQ_Deliveries_OrderId UNIQUE (order_id),
    CONSTRAINT FK_Deliveries_Order FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_Deliveries_Shipper FOREIGN KEY (shipper_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT FK_Deliveries_Handover FOREIGN KEY (handover_id) REFERENCES dbo.CodHandovers (handover_id),
    CONSTRAINT CK_Deliveries_Status CHECK (delivery_status IN ('PENDING', 'ASSIGNED', 'PICKED_UP', 'DELIVERING', 'DELIVERED', 'FAILED')),
    CONSTRAINT CK_Deliveries_CodMethod CHECK (cod_method IS NULL OR cod_method IN ('CASH', 'VIETQR'))
);
GO

-- 5.6 Bảng LabelPrintLogs & QrScans (Lịch sử in tem QR & thống kê lượt quét công khai - UC60, UC61, UC63, UC84)
CREATE TABLE dbo.LabelPrintLogs (
    print_log_id      INT IDENTITY(1,1) NOT NULL,
    label_id          INT               NULL,
    batch_id          INT               NOT NULL,
    label_mode        VARCHAR(10)       NOT NULL,
    print_count       INT               NOT NULL,
    label_size        VARCHAR(20)       NOT NULL CONSTRAINT DF_PrintLog_Size DEFAULT ('50x30mm'),
    is_reprint        BIT               NOT NULL CONSTRAINT DF_PrintLog_Reprint DEFAULT (0),
    reprint_reason    NVARCHAR(255)     NULL,
    scan_check_status VARCHAR(20)       NOT NULL CONSTRAINT DF_PrintLog_Scan DEFAULT ('UNCHECKED'),
    printed_by        INT               NOT NULL,
    printed_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_PrintLog_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_LabelPrintLogs PRIMARY KEY CLUSTERED (print_log_id),
    CONSTRAINT FK_PrintLog_Label FOREIGN KEY (label_id) REFERENCES dbo.QrLabels (label_id),
    CONSTRAINT FK_PrintLog_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT FK_PrintLog_User FOREIGN KEY (printed_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_PrintLog_Count CHECK (print_count > 0),
    CONSTRAINT CK_PrintLog_Scan CHECK (scan_check_status IN ('UNCHECKED', 'PASSED', 'FAILED'))
);
GO

CREATE TABLE dbo.QrScans (
    scan_id            INT IDENTITY(1,1) NOT NULL,
    label_code         VARCHAR(40)       NOT NULL,
    batch_id           INT               NULL,
    client_fingerprint VARCHAR(100)      NULL,
    scanned_at         DATETIME2(0)      NOT NULL CONSTRAINT DF_QrScans_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_QrScans PRIMARY KEY CLUSTERED (scan_id),
    CONSTRAINT FK_QrScans_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id)
);
GO

-- 5.7 Bảng Recalls & RecallOrders (Khởi tạo & xử lý thu hồi lô, liên hệ khách qua Email/điện thoại - UC62, UC63, UC84)
CREATE TABLE dbo.Recalls (
    recall_id           INT IDENTITY(1,1) NOT NULL,
    recall_code         VARCHAR(30)       NOT NULL,
    batch_id            INT               NOT NULL,
    severity            VARCHAR(20)       NOT NULL CONSTRAINT DF_Recalls_Severity DEFAULT ('HIGH'),
    reason              NVARCHAR(255)     NOT NULL,
    detail              NVARCHAR(500)     NULL,
    show_public_warning BIT               NOT NULL CONSTRAINT DF_Recalls_Warn DEFAULT (1),
    public_warning_text NVARCHAR(500)     NULL,
    recall_status       VARCHAR(20)       NOT NULL CONSTRAINT DF_Recalls_Status DEFAULT ('OPEN'),
    closure_result      NVARCHAR(150)     NULL,
    closure_summary     NVARCHAR(500)     NULL,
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

CREATE TABLE dbo.RecallOrders (
    recall_order_id   INT IDENTITY(1,1) NOT NULL,
    recall_id         INT               NOT NULL,
    order_id          INT               NOT NULL,
    contact_status    VARCHAR(20)       NOT NULL CONSTRAINT DF_RecallOrd_Contact DEFAULT ('NOT_CONTACTED'),
    returned_quantity DECIMAL(10,3)     NOT NULL CONSTRAINT DF_RecallOrd_RetQty DEFAULT (0),
    resolution_action VARCHAR(20)       NOT NULL CONSTRAINT DF_RecallOrd_Action DEFAULT ('NONE'),
    updated_by        INT               NULL,
    updated_at        DATETIME2(0)      NULL,

    CONSTRAINT PK_RecallOrders PRIMARY KEY CLUSTERED (recall_order_id),
    CONSTRAINT FK_RecallOrd_Recall FOREIGN KEY (recall_id)
        REFERENCES dbo.Recalls (recall_id) ON DELETE CASCADE,
    CONSTRAINT FK_RecallOrd_Order FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_RecallOrd_User FOREIGN KEY (updated_by) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_RecallOrd_Contact CHECK (contact_status IN ('NOT_CONTACTED', 'CALLED', 'EMAILED', 'REFUNDED', 'UNREACHABLE')),
    CONSTRAINT CK_RecallOrd_Action CHECK (resolution_action IN ('NONE', 'EXCHANGE', 'REFUND'))
);
GO

-- 5.8 Bảng Notifications (Cảnh báo tồn thấp & lô gần hết hạn trên web/email - UC92) & Feedback (gửi từ QR/đơn - UC64, UC91)
CREATE TABLE dbo.Notifications (
    notification_id   INT IDENTITY(1,1) NOT NULL,
    recipient_user_id INT               NULL,
    target_role_code  VARCHAR(30)       NULL,
    category          VARCHAR(30)       NOT NULL,
    title             NVARCHAR(150)     NOT NULL,
    message           NVARCHAR(500)     NOT NULL,
    link_url          VARCHAR(255)      NULL,
    is_read           BIT               NOT NULL CONSTRAINT DF_Notif_Read DEFAULT (0),
    created_at        DATETIME2(0)      NOT NULL CONSTRAINT DF_Notif_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Notifications PRIMARY KEY CLUSTERED (notification_id),
    CONSTRAINT FK_Notif_User FOREIGN KEY (recipient_user_id) REFERENCES dbo.Users (user_id),
    CONSTRAINT CK_Notif_Category CHECK (category IN ('LOW_STOCK', 'NEAR_EXPIRY', 'RECALL', 'WEIGHT_CONFIRM', 'ORDER'))
);
GO

CREATE TABLE dbo.Feedback (
    feedback_id     INT IDENTITY(1,1) NOT NULL,
    feedback_code   VARCHAR(30)       NOT NULL,
    source_channel  VARCHAR(20)       NOT NULL,
    order_id        INT               NULL,
    batch_id        INT               NULL,
    label_code      VARCHAR(40)       NULL,
    issue_type      NVARCHAR(100)     NOT NULL,
    description     NVARCHAR(1000)    NULL,
    contact_phone   VARCHAR(20)       NOT NULL,
    image_urls_json NVARCHAR(MAX)     NULL,
    created_at      DATETIME2(0)      NOT NULL CONSTRAINT DF_Feedback_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Feedback PRIMARY KEY CLUSTERED (feedback_id),
    CONSTRAINT UQ_Feedback_Code UNIQUE (feedback_code),
    CONSTRAINT FK_Feedback_Order FOREIGN KEY (order_id) REFERENCES dbo.Orders (order_id),
    CONSTRAINT FK_Feedback_Batch FOREIGN KEY (batch_id) REFERENCES dbo.ProductBatches (batch_id),
    CONSTRAINT CK_Feedback_Source CHECK (source_channel IN ('QR_PAGE', 'ONLINE_ORDER'))
);
GO

/* ============================================================================
   DỮ LIỆU MẪU (SEED DATA) — KHỚP 100% VỚI 6 ROLES & LUỒNG NGHIỆP VỤ
   ============================================================================ */

-- 6.1 Seed 5 Roles đăng nhập (GUEST là tác nhân công khai không cần đăng nhập)
INSERT INTO dbo.Roles (role_code, role_name, description)
VALUES
    ('ADMIN',    N'Quản trị viên',      N'CRUD tài khoản, đặt lại mật khẩu qua Email và định nghĩa ma trận quyền'),
    ('MANAGER',  N'Quản lý cửa hàng',   N'Kiêm Chủ tiệm: cấu hình cửa hàng, giá, khuyến mãi, trả phí/công nợ NCC, đối soát ca & COD, thu hồi lô, báo cáo'),
    ('STAFF',    N'Nhân viên cửa hàng', N'Gộp bán hàng POS (có giữ hóa đơn), chốt ca, nhận hàng nhập, kho theo lô FEFO, sơ chế, kiểm kê, in tem QR và xử lý đơn'),
    ('SHIPPER',  N'Nhân viên giao hàng',N'Nhận đơn giao lân cận, cập nhật trạng thái giao, chụp bằng chứng, thu & bàn giao COD'),
    ('CUSTOMER', N'Khách hàng',         N'Đăng nhập Email/MK, quản lý hồ sơ & địa chỉ, giỏ hàng, đặt mua, thanh toán QR và xác nhận chênh lệch cân');
GO

-- 6.2 Seed Permissions & Ma trận RolePermissions (UC09)
INSERT INTO dbo.Permissions (permission_code, permission_name, module_group, is_sensitive)
VALUES
    ('platform.accounts',  N'Quản lý tài khoản đăng nhập',   N'Hệ thống',        1),
    ('platform.roles',     N'Định nghĩa vai trò & quyền',    N'Hệ thống',        1),
    ('store.config',       N'Cấu hình kinh doanh cửa hàng',  N'Cửa hàng',        1),
    ('staff.manage',       N'Quản lý nhân viên cửa hàng',    N'Cửa hàng',        0),
    ('cost.view',          N'Xem giá vốn / lợi nhuận',       N'Tài chính',       1),
    ('finance.view',       N'Xem báo cáo tài chính & nợ NCC',N'Tài chính',       1),
    ('price.edit',         N'Sửa giá bán & bảng giá',        N'Sản phẩm & giá',  1),
    ('discount.override',  N'Giảm giá vượt mức & KM',        N'Bán hàng',        1),
    ('invoice.cancel',     N'Hủy hóa đơn / đơn hàng',        N'Bán hàng',        1),
    ('refund.create',      N'Tạo & duyệt hoàn tiền',         N'Thanh toán',      1),
    ('stock.adjust',       N'Duyệt hủy & điều chỉnh kho',    N'Kho & sơ chế',    1),
    ('trace.edit',         N'Sửa chứng từ QR & vô hiệu tem', N'Truy xuất',       1),
    ('lot.lock',           N'Khóa & thu hồi lô',             N'Truy xuất',       1),
    ('shift.approve',      N'Duyệt chênh lệch ca & đối soát',N'Ca bán hàng',     1),
    ('shift.adjustClosed', N'Điều chỉnh ca đã đóng',         N'Ca bán hàng',     1),
    ('customer.view',      N'Xem dữ liệu khách hàng',        N'Khách hàng',      0);
GO

-- Admin: chỉ quyền miền hệ thống
INSERT INTO dbo.RolePermissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM dbo.Roles r
CROSS JOIN dbo.Permissions p
WHERE r.role_code = 'ADMIN' AND p.permission_code IN ('platform.accounts', 'platform.roles');

-- Manager (kiêm Chủ tiệm): toàn bộ quyền miền nghiệp vụ
INSERT INTO dbo.RolePermissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM dbo.Roles r
CROSS JOIN dbo.Permissions p
WHERE r.role_code = 'MANAGER' AND p.permission_code NOT IN ('platform.accounts', 'platform.roles');

-- Staff: quyền xem thông tin khách để bán hàng & soạn đơn
INSERT INTO dbo.RolePermissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM dbo.Roles r
CROSS JOIN dbo.Permissions p
WHERE r.role_code = 'STAFF' AND p.permission_code IN ('customer.view');
GO

-- 6.3 Seed 5 Tài khoản mẫu (Mật khẩu đã mã hóa PBKDF2WithHmacSHA256 khớp PasswordUtil.java)
--     1. admin@freshfood.vn    -> Admin@123
--     2. manager@freshfood.vn  -> Manager@123
--     3. staff@freshfood.vn    -> Staff@123
--     4. shipper@freshfood.vn  -> Shipper@123
--     5. customer@freshfood.vn -> Customer@123
INSERT INTO dbo.Users (email, password_hash, full_name, phone, address, role_id, account_status, is_active, hired_date)
VALUES
    ('admin@freshfood.vn',    'pbkdf2_sha256$65536$5LiEN7gwoBT/UGSDyUOJow==$lrHvFL8qUWo4lz5RpTz4IJQW11Kuv1Qk45Pbh9JPoxw=', N'Nguyễn Thế Duy',     '0901000001', N'Khu CNC Hòa Lạc, Thạch Thất, Hà Nội', (SELECT role_id FROM dbo.Roles WHERE role_code = 'ADMIN'),    'ACTIVE', 1, '2026-01-01'),
    ('manager@freshfood.vn',  'pbkdf2_sha256$65536$YRbtBaWCa57zffVkHwOsVw==$0XLCRD4q6jEiCtnka+6o2tgm8JCqGqPnADIVJlJZDic=', N'Phạm Tuấn Dũng',     '0901000002', N'123 Đường Láng, Đống Đa, Hà Nội',     (SELECT role_id FROM dbo.Roles WHERE role_code = 'MANAGER'),  'ACTIVE', 1, '2026-01-01'),
    ('staff@freshfood.vn',    'pbkdf2_sha256$65536$H5kr+CbsIEVQdgbnjQXrfQ==$qbH0O2gD3uZRhzTa0rncosGORi99NN7/c7curuHeK+c=', N'Mai Đoàn Trung Kiên','0901000003', N'88 Nguyễn Trãi, Thanh Xuân, Hà Nội',  (SELECT role_id FROM dbo.Roles WHERE role_code = 'STAFF'),    'ACTIVE', 1, '2026-02-01'),
    ('shipper@freshfood.vn',  'pbkdf2_sha256$65536$esUyOCi1IdjQERbIQXfiMw==$poW/ktLrSq/FFYwc6OtMKi7sQIpdHCvpCyucqBtZx2s=', N'Trần Minh Hoàng',    '0901000005', N'12 Phạm Văn Đồng, Bắc Từ Liêm, HN',   (SELECT role_id FROM dbo.Roles WHERE role_code = 'SHIPPER'),  'ACTIVE', 1, '2026-02-15'),
    ('customer@freshfood.vn', 'pbkdf2_sha256$65536$apd+gCAy9iJu43qeHrTbYA==$Yxsa4Y60g+s1OsoZ/6JbQyOrNnlVwt9CcrXQZL5tYQo=', N'Nguyễn Văn A',       '0912345678', N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội',  (SELECT role_id FROM dbo.Roles WHERE role_code = 'CUSTOMER'), 'ACTIVE', 1, NULL);
GO

-- 6.4 Seed Cấu hình cửa hàng, Vùng giao, Khung giờ & Quầy POS
INSERT INTO dbo.StoreSettings (setting_id, store_code, store_name, address, phone, email, tax_code, opening_hours_json, updated_by)
VALUES (
    1, 'FFM1', N'FreshFood — Cửa hàng thịt tươi sạch',
    N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội', '02439998888', 'contact@freshfood.vn', '0109998888',
    N'{"mon":"06:00-21:00","tue":"06:00-21:00","wed":"06:00-21:00","thu":"06:00-21:00","fri":"06:00-21:00","sat":"06:00-21:30","sun":"06:00-21:30"}',
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@freshfood.vn')
);
GO

INSERT INTO dbo.DeliveryZones (zone_name, zone_mode, areas_text, min_km, max_km, shipping_fee, min_order_amount, free_ship_threshold, estimated_minutes)
VALUES
    (N'Nội vùng (≤ 3 km)',   'AREA', N'Cầu Giấy, Đống Đa, Ba Đình',      0.00, 3.00, 15000, 150000, 500000, 30),
    (N'Lân cận (3 – 5 km)',  'AREA', N'Thanh Xuân, Tây Hồ, Nam Từ Liêm', 3.00, 5.00, 25000, 200000, 700000, 45);
GO

INSERT INTO dbo.TimeSlots (fulfillment_type, start_time, end_time, max_capacity)
VALUES
    ('DELIVERY', '08:00:00', '10:00:00', 12),
    ('DELIVERY', '10:00:00', '12:00:00', 15),
    ('DELIVERY', '15:00:00', '17:00:00', 15),
    ('DELIVERY', '17:00:00', '19:00:00', 15),
    ('PICKUP',   '07:00:00', '12:00:00', 30),
    ('PICKUP',   '14:00:00', '20:00:00', 30);
GO

INSERT INTO dbo.PosCounters (counter_name, assigned_staff_id, device_note)
VALUES
    (N'Quầy 1 (Chính)', (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn'), N'Máy in nhiệt 80mm + Máy in tem 50x30mm'),
    (N'Quầy 2 (Phụ)',   NULL, N'Quầy dự phòng giờ cao điểm');
GO

-- 6.5 Seed Nhóm khách, Khách hàng (1 CUSTOMER đăng nhập + 1 GUEST không tài khoản) & Địa chỉ
INSERT INTO dbo.CustomerGroups (group_code, group_name, description)
VALUES
    ('NEW',       N'Khách mới',         N'Khách hàng mới mua lần đầu'),
    ('REGULAR',   N'Khách thường xuyên',N'Khách lẻ mua định kỳ'),
    ('WHOLESALE', N'Khách sỉ',          N'Nhà hàng, quán ăn áp dụng bảng giá sỉ');
GO

INSERT INTO dbo.Customers (user_id, group_id, full_name, phone, email, pref_processing_note, pref_packing_note, pref_delivery_note)
VALUES
    (
        (SELECT user_id FROM dbo.Users WHERE email = 'customer@freshfood.vn'),
        (SELECT group_id FROM dbo.CustomerGroups WHERE group_code = 'REGULAR'),
        N'Nguyễn Văn A', '0912345678', 'customer@freshfood.vn',
        N'Thái mỏng ba chỉ', N'Chia túi 500g', N'Gọi trước 10 phút khi tới'
    ),
    (
        NULL, -- Minh họa khách GUEST đặt hàng không cần đăng ký tài khoản
        (SELECT group_id FROM dbo.CustomerGroups WHERE group_code = 'NEW'),
        N'Lê Thị B (Khách vãng lai)', '0988777666', 'lethib@example.com',
        N'Để nguyên miếng', NULL, N'Giao giờ hành chính'
    );
GO

INSERT INTO dbo.CustomerAddresses (customer_id, label, receiver_name, receiver_phone, full_address, zone_id, is_default)
VALUES (
    (SELECT customer_id FROM dbo.Customers WHERE phone = '0912345678'),
    N'Nhà riêng', N'Nguyễn Văn A', '0912345678', N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội',
    (SELECT zone_id FROM dbo.DeliveryZones WHERE zone_name = N'Nội vùng (≤ 3 km)'), 1
);
GO

-- 6.6 Seed Danh mục, Sản phẩm, Tùy chọn sơ chế & Bảng giá
INSERT INTO dbo.Categories (parent_id, category_name, slug, description, display_order)
VALUES
    (NULL, N'Thịt heo mát', N'thit-heo-mat', N'Thịt heo sạch bảo quản 0–4°C', 1),
    (NULL, N'Thịt bò tươi', N'thit-bo-tuoi', N'Thịt bò tươi kiểm dịch',       2),
    (NULL, N'Thịt gia cầm', N'thit-gia-cam', N'Thịt gà, vịt sơ chế sạch',     3);
GO

INSERT INTO dbo.Products (category_id, sku, product_name, sale_mode, unit, unit_price, cost_price, ref_weight_gram, min_weight_gram, weight_step_gram, storage_type, origin_info, storage_guide)
VALUES
    ((SELECT category_id FROM dbo.Categories WHERE slug = 'thit-heo-mat'), 'PORK-BC-01', N'Ba chỉ heo mát',    'WEIGHT', N'kg',   165000, 125000, 500, 300, 100, 'CHILLED', N'Trang trại MeatFresh - Mê Linh', N'Bảo quản ngăn mát 0–4°C, dùng trong 3 ngày'),
    ((SELECT category_id FROM dbo.Categories WHERE slug = 'thit-heo-mat'), 'PORK-SN-02', N'Sườn non heo mát',  'WEIGHT', N'kg',   195000, 150000, 500, 300, 100, 'CHILLED', N'Trang trại MeatFresh - Mê Linh', N'Bảo quản ngăn mát 0–4°C, dùng trong 3 ngày'),
    ((SELECT category_id FROM dbo.Categories WHERE slug = 'thit-bo-tuoi'), 'BEEF-TN-01', N'Thăn nội bò tươi',  'WEIGHT', N'kg',   340000, 260000, 500, 200, 100, 'CHILLED', N'Trang trại Bò sạch Ba Vì',       N'Bảo quản ngăn mát 0–4°C, dùng trong 4 ngày'),
    ((SELECT category_id FROM dbo.Categories WHERE slug = 'thit-gia-cam'), 'CHIK-UC-01', N'Ức gà phi lê khay', 'UNIT',   N'khay',  48000,  34000, 500, NULL, NULL, 'CHILLED', N'Trang trại Gia cầm Hòa Bình',    N'Khay 500g bảo quản mát 0–4°C');
GO

INSERT INTO dbo.ProcessingOptions (product_id, option_name, extra_fee)
VALUES
    ((SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'), N'Để nguyên miếng', 0),
    ((SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'), N'Thái lát nướng',  0),
    ((SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'), N'Xay nhỏ',         0),
    ((SELECT product_id FROM dbo.Products WHERE sku = 'PORK-SN-02'), N'Chặt miếng vừa',  0),
    ((SELECT product_id FROM dbo.Products WHERE sku = 'BEEF-TN-01'), N'Cắt bít tết',     0);
GO

INSERT INTO dbo.PriceLists (price_list_code, price_list_name, channel, customer_group_id, effective_from, list_status, created_by)
VALUES ('BG-STANDARD', N'Bảng giá bán lẻ tiêu chuẩn', 'ALL', NULL, '2026-12-01', 'ACTIVE', (SELECT user_id FROM dbo.Users WHERE email = 'manager@freshfood.vn'));
GO

INSERT INTO dbo.PriceListItems (price_list_id, product_id, selling_price)
SELECT (SELECT price_list_id FROM dbo.PriceLists WHERE price_list_code = 'BG-STANDARD'), product_id, unit_price
FROM dbo.Products;
GO

-- 6.7 Seed Nhà cung cấp, Bảng giá nhập, PO, Phiếu nhận (QC + Thanh toán), Lô & Chứng từ QR
INSERT INTO dbo.Suppliers (supplier_code, supplier_name, contact_name, phone, email, address, payment_term_days, certificate_info, rating)
VALUES
    ('NCC-01', N'Công ty CP Chăn nuôi MeatFresh', N'Nguyễn Văn Hùng', '02438889999', 'sales@meatfresh.vn', N'KCN Quang Minh, Mê Linh, Hà Nội', 7, N'VietGAP · Kiểm dịch thú y Hà Nội', 4.80),
    ('NCC-02', N'Trang trại Bò sạch Ba Vì',       N'Trần Quốc Bảo',   '02437776666', 'bavi@freshbeef.vn',  N'Xã Vân Hòa, Ba Vì, Hà Nội',       7, N'Chứng nhận ATTP số 120/ATTP',      4.70);
GO

INSERT INTO dbo.SupplierPrices (supplier_id, product_id, import_price, previous_price, min_order_qty)
VALUES
    ((SELECT supplier_id FROM dbo.Suppliers WHERE supplier_code = 'NCC-01'), (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'), 125000, 122000, 10.000),
    ((SELECT supplier_id FROM dbo.Suppliers WHERE supplier_code = 'NCC-01'), (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-SN-02'), 150000, 150000, 10.000),
    ((SELECT supplier_id FROM dbo.Suppliers WHERE supplier_code = 'NCC-02'), (SELECT product_id FROM dbo.Products WHERE sku = 'BEEF-TN-01'), 260000, 255000,  5.000);
GO

INSERT INTO dbo.PurchaseOrders (po_code, supplier_id, created_by, expected_delivery_date, total_estimated_cost, po_status, note)
VALUES (
    'PO-2612-001',
    (SELECT supplier_id FROM dbo.Suppliers WHERE supplier_code = 'NCC-01'),
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@freshfood.vn'),
    '2026-12-03', 8000000, 'COMPLETED', N'Giao xe lạnh trước 06:00 kèm giấy kiểm dịch'
);
GO

INSERT INTO dbo.PurchaseOrderItems (po_id, product_id, ordered_quantity, received_quantity, unit_cost)
VALUES
    ((SELECT po_id FROM dbo.PurchaseOrders WHERE po_code = 'PO-2612-001'), (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'), 40.000, 40.000, 125000),
    ((SELECT po_id FROM dbo.PurchaseOrders WHERE po_code = 'PO-2612-001'), (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-SN-02'), 20.000, 20.000, 150000);
GO

INSERT INTO dbo.GoodsReceipts
    (receipt_code, po_id, supplier_id, received_by, measured_temp_c, qc_temp_passed, qc_sensory_passed, qc_packaging_passed, qc_docs_passed, qc_note, total_import_cost, payment_status, paid_by_manager_id, paid_at)
VALUES (
    'PN-2612-001',
    (SELECT po_id FROM dbo.PurchaseOrders WHERE po_code = 'PO-2612-001'),
    (SELECT supplier_id FROM dbo.Suppliers WHERE supplier_code = 'NCC-01'),
    (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn'),
    2.40, 1, 1, 1, 1, N'Thịt tươi đỏ hồng, xe lạnh đạt chuẩn 2.4°C',
    8000000, 'PAID',
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@freshfood.vn'),
    SYSDATETIME()
);
GO

INSERT INTO dbo.ProductBatches
    (batch_code, source_type, receipt_id, product_id, supplier_lot_code, import_quantity, remaining_quantity, reserved_quantity, import_unit_cost, manufacture_date, expiry_date, storage_location, quarantine_qr_code, batch_status)
VALUES
    ('L-1203-01', 'IMPORT', (SELECT receipt_id FROM dbo.GoodsReceipts WHERE receipt_code = 'PN-2612-001'), (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'), 'MF-20261203-A', 40.000, 38.500, 0.000, 125000, '2026-12-03', '2026-12-06', N'Kho mát A1', 'QR-KD-1203-01', 'ACTIVE'),
    ('L-1203-02', 'IMPORT', (SELECT receipt_id FROM dbo.GoodsReceipts WHERE receipt_code = 'PN-2612-001'), (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-SN-02'), 'MF-20261203-B', 20.000, 19.000, 0.000, 150000, '2026-12-03', '2026-12-06', N'Kho mát A2', 'QR-KD-1203-02', 'ACTIVE');
GO

INSERT INTO dbo.LotDocuments (batch_id, doc_type, doc_number, issuer, file_url, is_public_on_qr, uploaded_by)
VALUES (
    (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'L-1203-01'),
    N'Giấy chứng nhận kiểm dịch thú y', 'KD-2026-0881', N'Chi cục Thú y Hà Nội',
    '/uploads/docs/kd-2026-0881.pdf', 1,
    (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn')
);
GO

INSERT INTO dbo.SupplierPayables (supplier_id, entry_type, reference_code, receipt_id, amount_change, payment_method, note, recorded_by)
VALUES
    ((SELECT supplier_id FROM dbo.Suppliers WHERE supplier_code = 'NCC-01'), 'IMPORT',  'PN-2612-001', (SELECT receipt_id FROM dbo.GoodsReceipts WHERE receipt_code = 'PN-2612-001'),  8000000, NULL,            N'Nhập hàng theo PO-2612-001',    (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn')),
    ((SELECT supplier_id FROM dbo.Suppliers WHERE supplier_code = 'NCC-01'), 'PAYMENT', 'PC-2612-001', (SELECT receipt_id FROM dbo.GoodsReceipts WHERE receipt_code = 'PN-2612-001'), -8000000, 'BANK_TRANSFER', N'Manager thanh toán đủ đơn nhập', (SELECT user_id FROM dbo.Users WHERE email = 'manager@freshfood.vn'));
GO

-- 6.8 Seed Tem QR theo lô, Khuyến mãi, Ca bán hàng, Đơn hàng, Thanh toán & Giao hàng
INSERT INTO dbo.QrLabels (label_code, label_mode, batch_id, expiry_date)
VALUES
    ('L-1203-01', 'LOT', (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'L-1203-01'), '2026-12-06'),
    ('L-1203-02', 'LOT', (SELECT batch_id FROM dbo.ProductBatches WHERE batch_code = 'L-1203-02'), '2026-12-06');
GO

INSERT INTO dbo.Promotions
    (promo_code, coupon_code, promo_name, promo_type, discount_type, discount_value, max_discount_amount, min_order_amount, applicable_channels, start_at, end_at, usage_limit, per_customer_limit, promo_status, created_by)
VALUES (
    'KM-001', 'FRESH10', N'Giảm 10% đơn từ 300k', 'COUPON', 'PERCENT', 10, 50000, 300000, 'ALL',
    '2026-12-01 00:00:00', '2026-12-31 23:59:59', 200, 3, 'ACTIVE',
    (SELECT user_id FROM dbo.Users WHERE email = 'manager@freshfood.vn')
);
GO

INSERT INTO dbo.ShiftReports
    (shift_code, counter_id, staff_id, cashier_id, opening_cash, system_cash_revenue, system_cash_refund, system_qr_revenue, shift_status, staff_note)
VALUES (
    'CA-261203-01',
    (SELECT counter_id FROM dbo.PosCounters WHERE counter_name = N'Quầy 1 (Chính)'),
    (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn'),
    (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn'),
    1000000, 165000, 0, 442500, 'OPEN', N'Ca sáng ngày 03/12'
);
GO

INSERT INTO dbo.Orders
    (order_code, order_channel, customer_id, staff_id, counter_id, shift_id, fulfillment_type, delivery_zone_id, time_slot_id, delivery_date, order_status, payment_status, delivery_status, subtotal_estimated, discount_amount, shipping_fee, total_amount, is_price_finalized, receiver_name, receiver_phone, receiver_email, shipping_address, customer_note)
VALUES
    (
        'DH-261203-001', 'ONLINE',
        (SELECT customer_id FROM dbo.Customers WHERE phone = '0912345678'),
        (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn'),
        NULL,
        (SELECT shift_id FROM dbo.ShiftReports WHERE shift_code = 'CA-261203-01'),
        'DELIVERY',
        (SELECT zone_id FROM dbo.DeliveryZones WHERE zone_name = N'Nội vùng (≤ 3 km)'),
        (SELECT TOP 1 slot_id FROM dbo.TimeSlots WHERE fulfillment_type = 'DELIVERY' ORDER BY start_time),
        '2026-12-03', 'SHIPPING', 'PAID', 'DELIVERING',
        442500, 0, 15000, 457500, 1,
        N'Nguyễn Văn A', '0912345678', 'customer@freshfood.vn', N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội',
        N'Thái lát mỏng ba chỉ giúp shop'
    ),
    (
        'HD-POS-261203-001', 'POS',
        NULL,
        (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn'),
        (SELECT counter_id FROM dbo.PosCounters WHERE counter_name = N'Quầy 1 (Chính)'),
        (SELECT shift_id FROM dbo.ShiftReports WHERE shift_code = 'CA-261203-01'),
        'AT_COUNTER', NULL, NULL, '2026-12-03',
        'COMPLETED', 'PAID', 'NOT_APPLICABLE',
        165000, 0, 0, 165000, 1,
        N'Khách lẻ tại quầy', NULL, NULL, NULL, NULL
    );
GO

INSERT INTO dbo.OrderItems (order_id, product_id, processing_option_id, ordered_quantity, actual_quantity, unit_price, is_prepared)
VALUES
    ((SELECT order_id FROM dbo.Orders WHERE order_code = 'DH-261203-001'),     (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'), (SELECT option_id FROM dbo.ProcessingOptions WHERE option_name = N'Thái lát nướng'), 1.500, 1.500, 165000, 1),
    ((SELECT order_id FROM dbo.Orders WHERE order_code = 'DH-261203-001'),     (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-SN-02'), (SELECT option_id FROM dbo.ProcessingOptions WHERE option_name = N'Chặt miếng vừa'), 1.000, 1.000, 195000, 1),
    ((SELECT order_id FROM dbo.Orders WHERE order_code = 'HD-POS-261203-001'), (SELECT product_id FROM dbo.Products WHERE sku = 'PORK-BC-01'), NULL,                                                                               1.000, 1.000, 165000, 1);
GO

INSERT INTO dbo.OrderItemLots (order_item_id, batch_id, label_id, quantity)
SELECT oi.order_item_id, b.batch_id, q.label_id, oi.actual_quantity
FROM dbo.OrderItems oi
INNER JOIN dbo.ProductBatches b ON oi.product_id = b.product_id AND b.batch_code IN ('L-1203-01', 'L-1203-02')
LEFT JOIN dbo.QrLabels q ON q.batch_id = b.batch_id AND q.label_mode = 'LOT';
GO

INSERT INTO dbo.Payments (payment_code, order_id, shift_id, payment_type, payment_method, amount, payment_status, qr_reference, gateway_txn_id, paid_at, confirmed_by)
VALUES
    ('GD-261203-001', (SELECT order_id FROM dbo.Orders WHERE order_code = 'DH-261203-001'),     NULL,                                                                'PREPAYMENT', 'VIETQR', 457500, 'PAID', 'FFM-DH-261203-001', 'VCB202612030915001', SYSDATETIME(), NULL),
    ('GD-261203-002', (SELECT order_id FROM dbo.Orders WHERE order_code = 'HD-POS-261203-001'), (SELECT shift_id FROM dbo.ShiftReports WHERE shift_code = 'CA-261203-01'), 'SALE',       'CASH',   165000, 'PAID', NULL,                NULL,                 SYSDATETIME(), (SELECT user_id FROM dbo.Users WHERE email = 'staff@freshfood.vn'));
GO

INSERT INTO dbo.Deliveries (order_id, shipper_id, delivery_status, distance_km, cod_amount, cod_collected, assigned_at, picked_at, started_at, delivery_note)
VALUES (
    (SELECT order_id FROM dbo.Orders WHERE order_code = 'DH-261203-001'),
    (SELECT user_id FROM dbo.Users WHERE email = 'shipper@freshfood.vn'),
    'DELIVERING', 1.80, 0, 0, SYSDATETIME(), SYSDATETIME(), SYSDATETIME(),
    N'Đơn đã thanh toán VietQR — giao tới 45 Cầu Giấy'
);
GO

-- 6.9 Kiểm tra nhanh danh sách bảng và tài khoản sau khi chạy script
SELECT u.user_id, u.email, u.full_name, u.phone, r.role_code, r.role_name, u.account_status
FROM dbo.Users u
INNER JOIN dbo.Roles r ON u.role_id = r.role_id
ORDER BY u.user_id;

SELECT COUNT(*) AS total_tables FROM sys.tables;
GO
