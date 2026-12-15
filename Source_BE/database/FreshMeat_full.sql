/* FreshMeat — FILE GỘP: 01_schema + 02_logic + 03_seed (chạy một lần trong SSMS / sqlcmd để có database đầy đủ dữ liệu mẫu).
   Sinh tự động — sửa ở các file 01/02/03 rồi gộp lại. Kiểm thử: chạy tiếp 04_tests.sql. */
/* =====================================================================================
   FreshMeat — Cơ sở dữ liệu SQL Server (2019+)
   01_schema.sql : tạo database, bảng, khóa, ràng buộc, chỉ mục.
   Nguồn: ERD mức khái niệm (docs/usecases → tab ERD, 19 thực thể) + 71 use case + quy tắc BR-xx.
   Mỗi thực thể ERD = 1 bảng; thêm 6 bảng chi tiết: DeliveryZones, OtpCodes, ProductOptions,
   ComboComponents, PriceListItems, OrderItems  → 25 bảng.
   Quy ước: tiền = DECIMAL(12,0) (VND, không lẻ); thời gian = DATETIME2(0) giờ Việt Nam;
            tồn hàng cắt tính bằng GRAM, hàng đóng sẵn tính bằng CÁI (INT).
   ===================================================================================== */
SET NOCOUNT ON; SET QUOTED_IDENTIFIER ON; SET ANSI_NULLS ON;
GO
IF DB_ID(N'FreshMeat') IS NOT NULL
BEGIN
    ALTER DATABASE FreshMeat SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE FreshMeat;
END
GO
CREATE DATABASE FreshMeat COLLATE Vietnamese_CI_AS;   -- tìm kiếm không phân biệt hoa thường
GO
USE FreshMeat;
GO

/* ===================================== 1. CỬA HÀNG & TÀI KHOẢN ===================================== */

-- VAI TRÒ (BR-40). Quyền lưu dạng danh sách mã, ứng dụng đọc để khóa / mở chức năng.
CREATE TABLE dbo.Roles (
    RoleCode     VARCHAR(20)   NOT NULL CONSTRAINT PK_Roles PRIMARY KEY,
    RoleName     NVARCHAR(50)  NOT NULL CONSTRAINT UQ_Roles_Name UNIQUE,
    Permissions  VARCHAR(300)  NOT NULL CONSTRAINT DF_Roles_Perm DEFAULT (''),
    CONSTRAINT CK_Roles_Code CHECK (RoleCode IN ('admin', 'owner', 'staff', 'shipper'))
);

-- CỬA HÀNG + cấu hình vận hành (BR-31, BR-33, BR-34, BR-76). Cấu hình kênh thông báo lưu JSON (BR-119).
CREATE TABLE dbo.Stores (
    StoreId            INT IDENTITY(1,1) CONSTRAINT PK_Stores PRIMARY KEY,
    StoreCode          VARCHAR(10)    NOT NULL CONSTRAINT UQ_Stores_Code UNIQUE,
    StoreName          NVARCHAR(120)  NOT NULL,
    Address            NVARCHAR(250)  NOT NULL,
    Phone              VARCHAR(15)    NOT NULL,
    Status             VARCHAR(10)    NOT NULL CONSTRAINT DF_Stores_Status DEFAULT ('active'),
    OpenTime           TIME(0)        NOT NULL,
    CloseTime          TIME(0)        NOT NULL,
    SameDayCutoff      TIME(0)        NOT NULL,                      -- sau giờ này chỉ đặt cho hôm sau
    MinLeadMinutes     SMALLINT       NOT NULL CONSTRAINT DF_Stores_Lead DEFAULT (90),
    MaxAdvanceDays     TINYINT        NOT NULL CONSTRAINT DF_Stores_Adv DEFAULT (1),
    SlotCapacity       SMALLINT       NOT NULL CONSTRAINT DF_Stores_Cap DEFAULT (8),   -- số đơn tối đa / khung giờ
    ServiceRadiusKm    DECIMAL(4,1)   NOT NULL CONSTRAINT DF_Stores_Radius DEFAULT (5),
    FreeShipFrom       DECIMAL(12,0)  NOT NULL CONSTRAINT DF_Stores_Free DEFAULT (500000),
    ReturnWindowHours  SMALLINT       NOT NULL CONSTRAINT DF_Stores_Ret DEFAULT (24),
    BankName           NVARCHAR(60)   NULL,
    BankAccount        VARCHAR(30)    NULL,
    BankHolder         NVARCHAR(120)  NULL,
    NotificationConfig NVARCHAR(MAX)  NULL,
    CONSTRAINT CK_Stores_Status   CHECK (Status IN ('active', 'paused', 'closed')),
    CONSTRAINT CK_Stores_Hours    CHECK (OpenTime < CloseTime AND SameDayCutoff BETWEEN OpenTime AND CloseTime),
    CONSTRAINT CK_Stores_Numbers  CHECK (MinLeadMinutes >= 0 AND MaxAdvanceDays BETWEEN 0 AND 14 AND SlotCapacity >= 1
                                        AND ServiceRadiusKm > 0 AND FreeShipFrom >= 0 AND ReturnWindowHours >= 0),
    CONSTRAINT CK_Stores_Phone    CHECK (Phone NOT LIKE '%[^0-9]%' AND LEN(Phone) BETWEEN 9 AND 11 AND LEFT(Phone, 1) = '0'),
    CONSTRAINT CK_Stores_NotifCfg CHECK (NotificationConfig IS NULL OR ISJSON(NotificationConfig) = 1)
);

-- Khu vực giao & phí (BR-11, BR-32). Gộp vào CỬA HÀNG trên ERD.
CREATE TABLE dbo.DeliveryZones (
    ZoneId     INT IDENTITY(1,1) CONSTRAINT PK_DeliveryZones PRIMARY KEY,
    StoreId    INT            NOT NULL CONSTRAINT FK_Zones_Store REFERENCES dbo.Stores(StoreId),
    ZoneCode   VARCHAR(10)    NOT NULL,
    ZoneName   NVARCHAR(60)   NOT NULL,
    Fee        DECIMAL(12,0)  NOT NULL,
    EtaText    NVARCHAR(30)   NULL,
    IsActive   BIT            NOT NULL CONSTRAINT DF_Zones_Active DEFAULT (1),
    CONSTRAINT UQ_Zones_Code UNIQUE (StoreId, ZoneCode),
    CONSTRAINT CK_Zones_Fee  CHECK (Fee >= 0)
);

-- TÀI KHOẢN NỘI BỘ: Quản trị hệ thống, Chủ tiệm, Nhân viên, Shipper (BR-41, BR-42).
-- Hệ thống một cửa hàng → quan hệ "Làm việc tại" (M–N trên ERD) cài bằng cột StoreId.
CREATE TABLE dbo.StaffAccounts (
    StaffId            INT IDENTITY(1,1) CONSTRAINT PK_StaffAccounts PRIMARY KEY,
    StoreId            INT            NOT NULL CONSTRAINT FK_Staff_Store REFERENCES dbo.Stores(StoreId),
    RoleCode           VARCHAR(20)    NOT NULL CONSTRAINT FK_Staff_Role REFERENCES dbo.Roles(RoleCode),
    FullName           NVARCHAR(100)  NOT NULL,
    Phone              VARCHAR(11)    NOT NULL CONSTRAINT UQ_Staff_Phone UNIQUE,
    Email              VARCHAR(120)   NULL,
    PasswordHash       VARBINARY(64)  NOT NULL,                       -- SHA2_256(salt + mật khẩu)
    PasswordSalt       VARBINARY(16)  NOT NULL,
    MustChangePassword BIT            NOT NULL CONSTRAINT DF_Staff_MustChg DEFAULT (1),
    Status             VARCHAR(10)    NOT NULL CONSTRAINT DF_Staff_Status DEFAULT ('invited'),
    FailedLoginCount   TINYINT        NOT NULL CONSTRAINT DF_Staff_Failed DEFAULT (0),
    LockedUntil        DATETIME2(0)   NULL,                            -- khóa tạm khi nhập sai nhiều lần
    LeftAt             DATE           NULL,
    LeftReason         NVARCHAR(200)  NULL,
    Vehicle            NVARCHAR(60)   NULL,                            -- chỉ shipper
    IsOnDuty           BIT            NOT NULL CONSTRAINT DF_Staff_Duty DEFAULT (0),
    LastLoginAt        DATETIME2(0)   NULL,
    CreatedAt          DATETIME2(0)   NOT NULL CONSTRAINT DF_Staff_Created DEFAULT (SYSDATETIME()),
    CONSTRAINT CK_Staff_Status   CHECK (Status IN ('invited', 'active', 'inactive')),
    CONSTRAINT CK_Staff_Phone    CHECK (Phone NOT LIKE '%[^0-9]%' AND LEN(Phone) = 10 AND LEFT(Phone, 1) = '0'),
    CONSTRAINT CK_Staff_Email    CHECK (Email IS NULL OR Email LIKE '_%@_%._%'),
    CONSTRAINT CK_Staff_Left     CHECK ((Status = 'inactive' AND LeftAt IS NOT NULL AND LeftReason IS NOT NULL)
                                     OR (Status <> 'inactive' AND LeftAt IS NULL)),
    CONSTRAINT CK_Staff_Shipper  CHECK (RoleCode = 'shipper' OR (Vehicle IS NULL AND IsOnDuty = 0))
);
CREATE UNIQUE INDEX UX_Staff_Email ON dbo.StaffAccounts(Email) WHERE Email IS NOT NULL;

-- Mã OTP đăng nhập của khách (BR-08): 6 số, hết hạn 5 phút, tối đa 5 lần nhập sai, gửi lại sau 30 giây.
CREATE TABLE dbo.OtpCodes (
    OtpId       BIGINT IDENTITY(1,1) CONSTRAINT PK_OtpCodes PRIMARY KEY,
    Phone       VARCHAR(11)    NOT NULL,
    CodeHash    VARBINARY(32)  NOT NULL,
    Attempts    TINYINT        NOT NULL CONSTRAINT DF_Otp_Attempts DEFAULT (0),
    CreatedAt   DATETIME2(0)   NOT NULL CONSTRAINT DF_Otp_Created DEFAULT (SYSDATETIME()),
    ExpiresAt   DATETIME2(0)   NOT NULL,
    ConsumedAt  DATETIME2(0)   NULL,
    CONSTRAINT CK_Otp_Expiry   CHECK (ExpiresAt > CreatedAt),
    CONSTRAINT CK_Otp_Attempts CHECK (Attempts <= 5)
);
CREATE INDEX IX_Otp_Phone ON dbo.OtpCodes(Phone, CreatedAt DESC);

-- THÔNG BÁO trong ứng dụng cho tài khoản nội bộ (UC71, BR-118).
CREATE TABLE dbo.Notifications (
    NotificationId BIGINT IDENTITY(1,1) CONSTRAINT PK_Notifications PRIMARY KEY,
    RecipientId    INT            NOT NULL CONSTRAINT FK_Notif_Staff REFERENCES dbo.StaffAccounts(StaffId),
    Category       VARCHAR(20)    NOT NULL,
    Title          NVARCHAR(150)  NOT NULL,
    Body           NVARCHAR(400)  NULL,
    LinkUrl        VARCHAR(200)   NULL,
    IsRead         BIT            NOT NULL CONSTRAINT DF_Notif_Read DEFAULT (0),
    CreatedAt      DATETIME2(0)   NOT NULL CONSTRAINT DF_Notif_Created DEFAULT (SYSDATETIME()),
    CONSTRAINT CK_Notif_Category CHECK (Category IN ('order_new', 'delivery', 'low_stock', 'cod', 'system'))
);
CREATE INDEX IX_Notif_Recipient ON dbo.Notifications(RecipientId, IsRead, CreatedAt DESC);

/* ===================================== 2. SẢN PHẨM & TỒN KHO ===================================== */

-- DANH MỤC: cây hai cấp (BR-39) — trigger trg_Categories_TwoLevels chặn cấp 3.
CREATE TABLE dbo.Categories (
    CategoryId   INT IDENTITY(1,1) CONSTRAINT PK_Categories PRIMARY KEY,
    ParentId     INT            NULL CONSTRAINT FK_Categories_Parent REFERENCES dbo.Categories(CategoryId),
    CategoryCode VARCHAR(20)    NOT NULL CONSTRAINT UQ_Categories_Code UNIQUE,
    CategoryName NVARCHAR(80)   NOT NULL,
    ImageUrl     NVARCHAR(500)  NULL,
    SortOrder    SMALLINT       NOT NULL CONSTRAINT DF_Categories_Sort DEFAULT (0),
    IsActive     BIT            NOT NULL CONSTRAINT DF_Categories_Active DEFAULT (1),
    CONSTRAINT CK_Categories_NotSelf CHECK (ParentId IS NULL OR ParentId <> CategoryId)
);
CREATE UNIQUE INDEX UX_Categories_Name ON dbo.Categories(ParentId, CategoryName);

-- KIỂU BẢO QUẢN + quy tắc giá tốt cận hạn tối đa 2 mức (BR-36, BR-37).
-- Mức 1: còn ≤ Tier1Days ngày → giảm Tier1Pct%; mức 2 (gần hạn hơn): Tier2Days < Tier1Days.
CREATE TABLE dbo.StorageTypes (
    StorageTypeId INT IDENTITY(1,1) CONSTRAINT PK_StorageTypes PRIMARY KEY,
    TypeCode      VARCHAR(20)    NOT NULL CONSTRAINT UQ_StorageTypes_Code UNIQUE,
    TypeName      NVARCHAR(60)   NOT NULL CONSTRAINT UQ_StorageTypes_Name UNIQUE,
    TempRange     NVARCHAR(30)   NULL,
    ShelfLifeDays SMALLINT       NOT NULL,
    Guide         NVARCHAR(300)  NULL,
    Tier1Days     TINYINT        NULL,
    Tier1Pct      TINYINT        NULL,
    Tier2Days     TINYINT        NULL,
    Tier2Pct      TINYINT        NULL,
    IsActive      BIT            NOT NULL CONSTRAINT DF_StorageTypes_Active DEFAULT (1),
    CONSTRAINT CK_Storage_ShelfLife CHECK (ShelfLifeDays >= 1),
    CONSTRAINT CK_Storage_Tier1 CHECK ((Tier1Days IS NULL AND Tier1Pct IS NULL)
                                    OR (Tier1Days IS NOT NULL AND Tier1Pct BETWEEN 1 AND 90 AND Tier1Days < ShelfLifeDays)),
    CONSTRAINT CK_Storage_Tier2 CHECK ((Tier2Days IS NULL AND Tier2Pct IS NULL)
                                    OR (Tier1Days IS NOT NULL AND Tier2Days < Tier1Days AND Tier2Pct BETWEEN 1 AND 90))
);

-- SẢN PHẨM (BR-46, BR-47, BR-50). Loại: cut = thịt cắt theo quy cách (tồn gram), pack = đóng sẵn (tồn cái),
-- combo = set (không tồn riêng). ClearanceMode: default = theo kiểu bảo quản, custom = mức riêng, none = không giảm.
CREATE TABLE dbo.Products (
    ProductId      INT IDENTITY(1,1) CONSTRAINT PK_Products PRIMARY KEY,
    Sku            VARCHAR(30)    NOT NULL CONSTRAINT UQ_Products_Sku UNIQUE,
    ProductName    NVARCHAR(120)  NOT NULL,
    CategoryId     INT            NOT NULL CONSTRAINT FK_Products_Category REFERENCES dbo.Categories(CategoryId),
    StorageTypeId  INT            NOT NULL CONSTRAINT FK_Products_Storage REFERENCES dbo.StorageTypes(StorageTypeId),
    ProductType    VARCHAR(10)    NOT NULL,
    Unit           VARCHAR(10)    NOT NULL,
    BasePrice      DECIMAL(12,0)  NOT NULL,          -- giá bán (thịt cắt: giá tham chiếu / kg)
    CostPrice      DECIMAL(12,0)  NULL,              -- giá vốn, chỉ Chủ tiệm xem (cost.view)
    PackWeightGram INT            NULL,
    Serves         TINYINT        NULL,              -- combo: số người ăn
    PrepOptions    NVARCHAR(200)  NULL,              -- cách sơ chế cho thịt cắt, ngăn cách bởi dấu phẩy
    Origin         NVARCHAR(120)  NULL,
    Description    NVARCHAR(500)  NULL,
    ImageUrl       VARCHAR(300)   NULL,
    Status         VARCHAR(10)    NOT NULL CONSTRAINT DF_Products_Status DEFAULT ('selling'),
    ClearanceMode  VARCHAR(10)    NOT NULL CONSTRAINT DF_Products_Clr DEFAULT ('default'),
    ClrTier1Days   TINYINT        NULL,
    ClrTier1Pct    TINYINT        NULL,
    ClrTier2Days   TINYINT        NULL,
    ClrTier2Pct    TINYINT        NULL,
    CreatedAt      DATETIME2(0)   NOT NULL CONSTRAINT DF_Products_Created DEFAULT (SYSDATETIME()),
    CONSTRAINT UQ_Products_IdType UNIQUE (ProductId, ProductType),   -- đích cho khóa ngoại kèm loại
    CONSTRAINT CK_Products_Sku    CHECK (Sku = UPPER(Sku) AND Sku NOT LIKE '% %'),
    CONSTRAINT CK_Products_Type   CHECK (ProductType IN ('cut', 'pack', 'combo')),
    CONSTRAINT CK_Products_Unit   CHECK ((ProductType = 'cut' AND Unit = 'kg')
                                      OR (ProductType = 'pack' AND Unit IN ('tray', 'pack', 'portion'))
                                      OR (ProductType = 'combo' AND Unit = 'set')),
    CONSTRAINT CK_Products_Price  CHECK (BasePrice > 0 AND (CostPrice IS NULL OR CostPrice >= 0)),
    CONSTRAINT CK_Products_Status CHECK (Status IN ('selling', 'out', 'paused')),
    CONSTRAINT CK_Products_Combo  CHECK (ProductType = 'combo' OR Serves IS NULL),
    CONSTRAINT CK_Products_ClrMode CHECK (ClearanceMode IN ('default', 'custom', 'none')
                                       AND (ProductType <> 'combo' OR ClearanceMode = 'default')),
    CONSTRAINT CK_Products_ClrTiers CHECK (
        (ClearanceMode <> 'custom' AND ClrTier1Days IS NULL AND ClrTier2Days IS NULL)
     OR (ClearanceMode = 'custom' AND ClrTier1Days IS NOT NULL AND ClrTier1Pct BETWEEN 1 AND 90
         AND ((ClrTier2Days IS NULL AND ClrTier2Pct IS NULL) OR (ClrTier2Days < ClrTier1Days AND ClrTier2Pct BETWEEN 1 AND 90))))
);
CREATE INDEX IX_Products_Category ON dbo.Products(CategoryId, Status);

-- Quy cách của thịt cắt (300g / 500g / 1kg…). Khóa ngoại kèm ProductType = 'cut' bảo đảm chỉ thịt cắt có quy cách.
CREATE TABLE dbo.ProductOptions (
    OptionId     INT IDENTITY(1,1) CONSTRAINT PK_ProductOptions PRIMARY KEY,
    ProductId    INT            NOT NULL,
    ProductType  AS CAST('cut' AS VARCHAR(10)) PERSISTED,
    Grams        INT            NOT NULL,
    OptionLabel  NVARCHAR(20)   NOT NULL,
    Price        DECIMAL(12,0)  NOT NULL,          -- giá niêm yết = giá/kg × gram ÷ 1000, làm tròn nghìn (BR-48)
    IsActive     BIT            NOT NULL CONSTRAINT DF_Options_Active DEFAULT (1),
    CONSTRAINT FK_Options_Product FOREIGN KEY (ProductId, ProductType) REFERENCES dbo.Products(ProductId, ProductType),
    CONSTRAINT UQ_Options_Grams UNIQUE (ProductId, Grams),
    CONSTRAINT UQ_Options_IdProduct UNIQUE (OptionId, ProductId),
    CONSTRAINT CK_Options_Values CHECK (Grams BETWEEN 50 AND 10000 AND Price > 0)
);

-- Thành phần set / combo: mỗi dòng trừ theo gram (thịt cắt) hoặc theo cái (đóng sẵn).
CREATE TABLE dbo.ComboComponents (
    ComboId       INT          NOT NULL,
    ComboType     AS CAST('combo' AS VARCHAR(10)) PERSISTED,
    ComponentId   INT          NOT NULL CONSTRAINT FK_Combo_Component REFERENCES dbo.Products(ProductId),
    Grams         INT          NULL,
    Qty           SMALLINT     NULL,
    CONSTRAINT PK_ComboComponents PRIMARY KEY (ComboId, ComponentId),
    CONSTRAINT FK_Combo_Product FOREIGN KEY (ComboId, ComboType) REFERENCES dbo.Products(ProductId, ProductType),
    CONSTRAINT CK_Combo_NotSelf CHECK (ComboId <> ComponentId),
    CONSTRAINT CK_Combo_Amount  CHECK ((Grams > 0 AND Qty IS NULL) OR (Grams IS NULL AND Qty > 0))
);

-- BẢNG GIÁ trên website (BR-51). Cửa hàng chỉ bán lẻ qua website.
CREATE TABLE dbo.PriceLists (
    PriceListId    INT IDENTITY(1,1) CONSTRAINT PK_PriceLists PRIMARY KEY,
    PriceListCode  VARCHAR(20)    NOT NULL CONSTRAINT UQ_PriceLists_Code UNIQUE,
    PriceListName  NVARCHAR(100)  NOT NULL,
    Channel        VARCHAR(10)    NOT NULL CONSTRAINT DF_PriceLists_Channel DEFAULT ('web'), -- web
    Status         VARCHAR(10)    NOT NULL CONSTRAINT DF_PriceLists_Status DEFAULT ('draft'),
    EffectiveFrom  DATE           NOT NULL,
    IsDefault      BIT            NOT NULL CONSTRAINT DF_PriceLists_Default DEFAULT (0),
    CONSTRAINT CK_PriceLists_Channel CHECK (Channel IN ('web')),
    CONSTRAINT CK_PriceLists_Status  CHECK (Status IN ('draft', 'scheduled', 'active', 'archived')),
    CONSTRAINT CK_PriceLists_Default CHECK (IsDefault = 0 OR Status = 'active')
);
CREATE UNIQUE INDEX UX_PriceLists_OneDefault ON dbo.PriceLists(IsDefault) WHERE IsDefault = 1;

-- Dòng giá: một quy cách (thịt cắt) hoặc một sản phẩm. Thay đổi giá lên lịch lưu ngay trên dòng (UC34, BR-52).
CREATE TABLE dbo.PriceListItems (
    PriceListItemId INT IDENTITY(1,1) CONSTRAINT PK_PriceListItems PRIMARY KEY,
    PriceListId     INT            NOT NULL CONSTRAINT FK_PLItems_List REFERENCES dbo.PriceLists(PriceListId),
    ProductId       INT            NOT NULL CONSTRAINT FK_PLItems_Product REFERENCES dbo.Products(ProductId),
    OptionId        INT            NULL,
    Price           DECIMAL(12,0)  NOT NULL,
    ScheduledPrice  DECIMAL(12,0)  NULL,
    ScheduledFrom   DATE           NULL,
    ScheduledReason NVARCHAR(100)  NULL,
    ScheduledBy     INT            NULL CONSTRAINT FK_PLItems_Staff REFERENCES dbo.StaffAccounts(StaffId),
    CONSTRAINT FK_PLItems_Option FOREIGN KEY (OptionId, ProductId) REFERENCES dbo.ProductOptions(OptionId, ProductId),
    CONSTRAINT CK_PLItems_Price CHECK (Price > 0),
    CONSTRAINT CK_PLItems_Schedule CHECK (
        (ScheduledPrice IS NULL AND ScheduledFrom IS NULL AND ScheduledReason IS NULL AND ScheduledBy IS NULL)
     OR (ScheduledPrice > 0 AND ScheduledPrice <> Price AND ScheduledFrom IS NOT NULL AND ScheduledReason IS NOT NULL AND ScheduledBy IS NOT NULL))
);
CREATE UNIQUE INDEX UX_PLItems_Line ON dbo.PriceListItems(PriceListId, ProductId, OptionId);   -- NULL tính như một giá trị

-- LẦN NHẬP: mỗi lần nhập có hạn sử dụng riêng; tồn không âm là chốt chặn cuối chống bán vượt (BR-53, BR-54).
CREATE TABLE dbo.StockBatches (
    BatchId          INT IDENTITY(1,1) CONSTRAINT PK_StockBatches PRIMARY KEY,
    BatchCode        AS ('LN' + RIGHT('00000' + CAST(BatchId AS VARCHAR(10)), 5)) PERSISTED CONSTRAINT UQ_Batches_Code UNIQUE,
    ProductId        INT            NOT NULL CONSTRAINT FK_Batches_Product REFERENCES dbo.Products(ProductId),
    ReceivedAt       DATETIME2(0)   NOT NULL CONSTRAINT DF_Batches_Received DEFAULT (SYSDATETIME()),
    ExpiryDate       DATE           NOT NULL,
    InitialQty       INT            NOT NULL,
    RemainingQty     INT            NOT NULL,
    DiscountDisabled BIT            NOT NULL CONSTRAINT DF_Batches_NoDisc DEFAULT (0),   -- tắt giảm giá cận hạn (BR-59)
    Status           VARCHAR(10)    NOT NULL CONSTRAINT DF_Batches_Status DEFAULT ('active'),
    ReceivedBy       INT            NOT NULL CONSTRAINT FK_Batches_Staff REFERENCES dbo.StaffAccounts(StaffId),
    Note             NVARCHAR(200)  NULL,
    CONSTRAINT CK_Batches_Qty    CHECK (InitialQty > 0 AND RemainingQty >= 0),
    CONSTRAINT CK_Batches_Expiry CHECK (ExpiryDate >= CAST(ReceivedAt AS DATE)),
    CONSTRAINT CK_Batches_Status CHECK (Status IN ('active', 'discarded') AND (Status = 'active' OR RemainingQty = 0))
);
CREATE INDEX IX_Batches_FEFO ON dbo.StockBatches(ProductId, Status, ExpiryDate, ReceivedAt) INCLUDE (RemainingQty, DiscountDisabled);

/* ===================================== 3. KHÁCH HÀNG & CHĂM SÓC ===================================== */

-- KHÁCH HÀNG: số điện thoại là định danh duy nhất (BR-92). IsRegistered = đã đăng nhập storefront bằng OTP.
CREATE TABLE dbo.Customers (
    CustomerId    INT IDENTITY(1,1) CONSTRAINT PK_Customers PRIMARY KEY,
    FullName      NVARCHAR(120)  NOT NULL,
    Phone         VARCHAR(11)    NOT NULL CONSTRAINT UQ_Customers_Phone UNIQUE,
    Email         VARCHAR(120)   NULL,
    CustomerGroup VARCHAR(10)    NOT NULL CONSTRAINT DF_Customers_Group DEFAULT ('new'),
    Note          NVARCHAR(300)  NULL,
    IsRegistered  BIT            NOT NULL CONSTRAINT DF_Customers_Reg DEFAULT (0),
    JoinedAt      DATETIME2(0)   NOT NULL CONSTRAINT DF_Customers_Joined DEFAULT (SYSDATETIME()),
    CONSTRAINT CK_Customers_Phone CHECK (Phone NOT LIKE '%[^0-9]%' AND LEN(Phone) BETWEEN 9 AND 11 AND LEFT(Phone, 1) = '0'),
    CONSTRAINT CK_Customers_Email CHECK (Email IS NULL OR Email LIKE '_%@_%._%'),
    CONSTRAINT CK_Customers_Group CHECK (CustomerGroup IN ('new', 'regular'))
);

-- ĐỊA CHỈ GIAO HÀNG (thực thể yếu của KHÁCH HÀNG). Luôn có tối đa một địa chỉ mặc định (BR-10).
CREATE TABLE dbo.CustomerAddresses (
    AddressId    INT IDENTITY(1,1) CONSTRAINT PK_CustomerAddresses PRIMARY KEY,
    CustomerId   INT            NOT NULL CONSTRAINT FK_Addr_Customer REFERENCES dbo.Customers(CustomerId) ON DELETE CASCADE,
    Label        NVARCHAR(20)   NOT NULL,
    Receiver     NVARCHAR(120)  NOT NULL,
    Phone        VARCHAR(11)    NOT NULL,
    Street       NVARCHAR(200)  NOT NULL,
    ZoneId       INT            NOT NULL CONSTRAINT FK_Addr_Zone REFERENCES dbo.DeliveryZones(ZoneId),
    DistanceKm   DECIMAL(4,1)   NULL,
    IsDefault    BIT            NOT NULL CONSTRAINT DF_Addr_Default DEFAULT (0),
    CONSTRAINT CK_Addr_Label CHECK (Label IN (N'Nhà', N'Công ty', N'Khác')),
    CONSTRAINT CK_Addr_Phone CHECK (Phone NOT LIKE '%[^0-9]%' AND LEN(Phone) = 10 AND LEFT(Phone, 1) = '0')
);
CREATE UNIQUE INDEX UX_Addr_OneDefault ON dbo.CustomerAddresses(CustomerId) WHERE IsDefault = 1;

-- KHUYẾN MÃI (BR-102 → BR-110). Phạm vi rút gọn: một danh mục (hoặc tất cả) + cờ "đơn phải có combo".
CREATE TABLE dbo.Promotions (
    PromotionId      INT IDENTITY(1,1) CONSTRAINT PK_Promotions PRIMARY KEY,
    PromoCode        AS ('KM-' + RIGHT('000' + CAST(PromotionId AS VARCHAR(10)), 3)) PERSISTED CONSTRAINT UQ_Promotions_Code UNIQUE,
    PromoName        NVARCHAR(120)  NOT NULL,
    PromoType        VARCHAR(12)    NOT NULL,
    CouponCode       VARCHAR(12)    NULL,
    ValueType        VARCHAR(10)    NOT NULL,          -- percent | fixed | freeship
    Value            DECIMAL(12,0)  NOT NULL CONSTRAINT DF_Promotions_Value DEFAULT (0),
    MaxDiscount      DECIMAL(12,0)  NULL,
    MinOrder         DECIMAL(12,0)  NOT NULL CONSTRAINT DF_Promotions_Min DEFAULT (0),
    ApplyCategoryId  INT            NULL CONSTRAINT FK_Promotions_Category REFERENCES dbo.Categories(CategoryId),
    RequiresCombo    BIT            NOT NULL CONSTRAINT DF_Promotions_Combo DEFAULT (0),
    Channels         VARCHAR(30)    NOT NULL CONSTRAINT DF_Promotions_Channels DEFAULT ('web'),  -- 'web'
    CustomerGroup    VARCHAR(10)    NULL,              -- NULL = mọi nhóm khách
    StartAt          DATETIME2(0)   NOT NULL,
    EndAt            DATETIME2(0)   NOT NULL,
    UsageLimit       INT            NULL,              -- NULL = không giới hạn
    PerCustomerLimit INT            NULL,
    UsedCount        INT            NOT NULL CONSTRAINT DF_Promotions_Used DEFAULT (0),
    StackRule        VARCHAR(10)    NOT NULL CONSTRAINT DF_Promotions_Stack DEFAULT ('none'),
    Priority         TINYINT        NOT NULL CONSTRAINT DF_Promotions_Prio DEFAULT (3),
    Status           VARCHAR(10)    NOT NULL CONSTRAINT DF_Promotions_Status DEFAULT ('draft'),
    EndedReason      NVARCHAR(200)  NULL,
    CreatedBy        INT            NOT NULL CONSTRAINT FK_Promotions_Staff REFERENCES dbo.StaffAccounts(StaffId),
    CreatedAt        DATETIME2(0)   NOT NULL CONSTRAINT DF_Promotions_Created DEFAULT (SYSDATETIME()),
    CONSTRAINT CK_Promo_Type     CHECK (PromoType IN ('coupon', 'order_value', 'shipping')),
    CONSTRAINT CK_Promo_Coupon   CHECK ((PromoType = 'coupon' AND CouponCode IS NOT NULL) OR PromoType <> 'coupon'),
    CONSTRAINT CK_Promo_CodeFmt  CHECK (CouponCode IS NULL OR (LEN(CouponCode) BETWEEN 4 AND 12 AND CouponCode NOT LIKE '%[^A-Z0-9]%' COLLATE Latin1_General_BIN)),
    CONSTRAINT CK_Promo_Value    CHECK ((ValueType = 'percent' AND Value BETWEEN 1 AND 100)
                                     OR (ValueType = 'fixed' AND Value > 0)
                                     OR (ValueType = 'freeship' AND Value = 0)),
    CONSTRAINT CK_Promo_Min      CHECK (MinOrder >= 0 AND (MaxDiscount IS NULL OR MaxDiscount > 0)),
    CONSTRAINT CK_Promo_Period   CHECK (EndAt > StartAt),
    CONSTRAINT CK_Promo_Limits   CHECK ((UsageLimit IS NULL OR UsageLimit > 0) AND (PerCustomerLimit IS NULL OR PerCustomerLimit > 0)
                                     AND (UsageLimit IS NULL OR PerCustomerLimit IS NULL OR PerCustomerLimit <= UsageLimit)
                                     AND (UsageLimit IS NULL OR UsedCount <= UsageLimit) AND UsedCount >= 0),
    CONSTRAINT CK_Promo_Channels CHECK (Channels = 'web'),
    CONSTRAINT CK_Promo_Group    CHECK (CustomerGroup IS NULL OR CustomerGroup IN ('new', 'regular')),
    CONSTRAINT CK_Promo_Stack    CHECK (StackRule IN ('none', 'shipping', 'all') AND Priority BETWEEN 1 AND 5),
    CONSTRAINT CK_Promo_Status   CHECK (Status IN ('draft', 'scheduled', 'running', 'paused', 'ended'))
);
CREATE UNIQUE INDEX UX_Promotions_Coupon ON dbo.Promotions(CouponCode) WHERE CouponCode IS NOT NULL;

/* ===================================== 4. ĐƠN HÀNG & THANH TOÁN ===================================== */

-- ĐƠN HÀNG: ba trạng thái tách biệt — đơn, thanh toán, giao hàng (BR-60).
-- Khách vãng lai: CustomerId NULL, chỉ lưu tên + SĐT người nhận. RowVer chống ghi đè khi hai người cùng sửa.
CREATE TABLE dbo.Orders (
    OrderId         INT IDENTITY(1,1) CONSTRAINT PK_Orders PRIMARY KEY,
    OrderCode       VARCHAR(20)    NOT NULL CONSTRAINT UQ_Orders_Code UNIQUE,
    StoreId         INT            NOT NULL CONSTRAINT FK_Orders_Store REFERENCES dbo.Stores(StoreId),
    Channel         VARCHAR(10)    NOT NULL CONSTRAINT DF_Orders_Channel DEFAULT ('web'), -- web
    CustomerId      INT            NULL CONSTRAINT FK_Orders_Customer REFERENCES dbo.Customers(CustomerId),
    ReceiverName    NVARCHAR(120)  NOT NULL,
    ReceiverPhone   VARCHAR(11)    NOT NULL,
    Fulfillment     VARCHAR(10)    NOT NULL,          -- delivery | pickup
    AddressText     NVARCHAR(250)  NULL,
    ZoneId          INT            NULL CONSTRAINT FK_Orders_Zone REFERENCES dbo.DeliveryZones(ZoneId),
    DistanceKm      DECIMAL(4,1)   NULL,
    SlotDate        DATE           NOT NULL,
    SlotStart       TIME(0)        NOT NULL,
    SlotEnd         TIME(0)        NOT NULL,
    Status          VARCHAR(12)    NOT NULL CONSTRAINT DF_Orders_Status DEFAULT ('new'),
    PaymentMethod   VARCHAR(10)    NOT NULL,
    PaymentStatus   VARCHAR(15)    NOT NULL,
    DeliveryStatus  VARCHAR(12)    NOT NULL,
    Subtotal        DECIMAL(12,0)  NOT NULL CONSTRAINT DF_Orders_Sub DEFAULT (0),
    ShippingFee     DECIMAL(12,0)  NOT NULL CONSTRAINT DF_Orders_Fee DEFAULT (0),
    Discount        DECIMAL(12,0)  NOT NULL CONSTRAINT DF_Orders_Disc DEFAULT (0),
    Total           AS (Subtotal + ShippingFee - Discount) PERSISTED,
    PaidAmount      DECIMAL(12,0)  NOT NULL CONSTRAINT DF_Orders_Paid DEFAULT (0),
    RefundedAmount  DECIMAL(12,0)  NOT NULL CONSTRAINT DF_Orders_Refunded DEFAULT (0),
    PromotionId     INT            NULL CONSTRAINT FK_Orders_Promotion REFERENCES dbo.Promotions(PromotionId),
    CustomerNote    NVARCHAR(300)  NULL,
    PackingNote     NVARCHAR(300)  NULL,
    CreatedBy       INT            NULL CONSTRAINT FK_Orders_CreatedBy REFERENCES dbo.StaffAccounts(StaffId),
    ConfirmedBy     INT            NULL CONSTRAINT FK_Orders_ConfirmedBy REFERENCES dbo.StaffAccounts(StaffId),
    ShipperId       INT            NULL CONSTRAINT FK_Orders_Shipper REFERENCES dbo.StaffAccounts(StaffId),
    CodHandoverId   INT            NULL,              -- FK thêm sau khi tạo CodHandovers
    CreatedAt       DATETIME2(0)   NOT NULL CONSTRAINT DF_Orders_Created DEFAULT (SYSDATETIME()),
    ConfirmedAt     DATETIME2(0)   NULL,
    ReadyAt         DATETIME2(0)   NULL,
    CompletedAt     DATETIME2(0)   NULL,
    CancelledAt     DATETIME2(0)   NULL,
    CancelReason    NVARCHAR(200)  NULL,
    CancelledBy     NVARCHAR(120)  NULL,
    RowVer          ROWVERSION,
    CONSTRAINT CK_Orders_Channel   CHECK (Channel IN ('web')),
    CONSTRAINT CK_Orders_Phone     CHECK (ReceiverPhone NOT LIKE '%[^0-9]%' AND LEN(ReceiverPhone) BETWEEN 9 AND 11 AND LEFT(ReceiverPhone, 1) = '0'),
    CONSTRAINT CK_Orders_Fulfill   CHECK ((Fulfillment = 'delivery' AND AddressText IS NOT NULL AND ZoneId IS NOT NULL AND DeliveryStatus <> 'none')
                                       OR (Fulfillment = 'pickup' AND DeliveryStatus = 'none' AND ShippingFee = 0)),
    CONSTRAINT CK_Orders_Slot      CHECK (SlotStart < SlotEnd),
    CONSTRAINT CK_Orders_Status    CHECK (Status IN ('pay_pending', 'new', 'preparing', 'ready', 'delivering', 'completed', 'cancelled', 'failed', 'returned')),
    CONSTRAINT CK_Orders_PayMethod CHECK (PaymentMethod IN ('cash', 'vietqr', 'bank', 'cod')),
    CONSTRAINT CK_Orders_PayStatus CHECK (PaymentStatus IN ('unpaid', 'cod_pending', 'paid', 'partial_refund', 'refunded')),
    CONSTRAINT CK_Orders_DelStatus CHECK (DeliveryStatus IN ('none', 'unassigned', 'assigned', 'picked', 'delivering', 'delivered', 'failed')),
    CONSTRAINT CK_Orders_Money     CHECK (Subtotal >= 0 AND ShippingFee >= 0 AND Discount >= 0 AND Discount <= Subtotal + ShippingFee
                                       AND PaidAmount >= 0 AND RefundedAmount >= 0 AND RefundedAmount <= PaidAmount),
    CONSTRAINT CK_Orders_Cancel    CHECK ((Status = 'cancelled' AND CancelledAt IS NOT NULL AND CancelReason IS NOT NULL)
                                       OR (Status <> 'cancelled' AND CancelledAt IS NULL)),
    CONSTRAINT CK_Orders_Done      CHECK (Status <> 'completed' OR CompletedAt IS NOT NULL),
    CONSTRAINT CK_Orders_Shipper   CHECK (DeliveryStatus NOT IN ('assigned', 'picked', 'delivering') OR ShipperId IS NOT NULL)
);
CREATE INDEX IX_Orders_Slot     ON dbo.Orders(StoreId, SlotDate, SlotStart) INCLUDE (Status);
CREATE INDEX IX_Orders_Status   ON dbo.Orders(Status, CreatedAt DESC);
CREATE INDEX IX_Orders_Phone    ON dbo.Orders(ReceiverPhone, CreatedAt DESC);
CREATE INDEX IX_Orders_Customer ON dbo.Orders(CustomerId, CreatedAt DESC) WHERE CustomerId IS NOT NULL;
CREATE INDEX IX_Orders_Shipper  ON dbo.Orders(ShipperId, DeliveryStatus) WHERE ShipperId IS NOT NULL;

-- Dòng đơn. DealPct = dòng "Giá tốt" (hàng cận hạn) chỉ lấy lần nhập đang giảm đúng mức này (BR-59).
CREATE TABLE dbo.OrderItems (
    OrderItemId  INT IDENTITY(1,1) CONSTRAINT PK_OrderItems PRIMARY KEY,
    OrderId      INT            NOT NULL CONSTRAINT FK_Items_Order REFERENCES dbo.Orders(OrderId),
    LineNum      SMALLINT       NOT NULL,
    ProductId    INT            NOT NULL CONSTRAINT FK_Items_Product REFERENCES dbo.Products(ProductId),
    OptionId     INT            NULL,
    PrepNote     NVARCHAR(60)   NULL,
    Quantity     SMALLINT       NOT NULL,
    UnitPrice    DECIMAL(12,0)  NOT NULL,
    DealPct      TINYINT        NULL,
    LineTotal    AS (CAST(UnitPrice * Quantity AS DECIMAL(12,0))) PERSISTED,
    IsPicked     BIT            NOT NULL CONSTRAINT DF_Items_Picked DEFAULT (0),
    IsRemoved    BIT            NOT NULL CONSTRAINT DF_Items_Removed DEFAULT (0),
    CONSTRAINT FK_Items_Option FOREIGN KEY (OptionId, ProductId) REFERENCES dbo.ProductOptions(OptionId, ProductId),
    CONSTRAINT UQ_Items_Line UNIQUE (OrderId, LineNum),
    CONSTRAINT CK_Items_Qty   CHECK (Quantity BETWEEN 1 AND 99),
    CONSTRAINT CK_Items_Price CHECK (UnitPrice >= 0),
    CONSTRAINT CK_Items_Deal  CHECK (DealPct IS NULL OR DealPct BETWEEN 1 AND 90)
);

-- BIẾN ĐỘNG KHO: mọi thay đổi tồn đều ghi một dòng (BR-57). Dòng loại 'order' chính là phần lấy FEFO của dòng đơn
-- (lần nhập + lượng) — khi hủy đơn trả đúng lần nhập đó (BR-72).
CREATE TABLE dbo.StockMovements (
    MovementId   BIGINT IDENTITY(1,1) CONSTRAINT PK_StockMovements PRIMARY KEY,
    ProductId    INT            NOT NULL CONSTRAINT FK_Moves_Product REFERENCES dbo.Products(ProductId),
    BatchId      INT            NULL CONSTRAINT FK_Moves_Batch REFERENCES dbo.StockBatches(BatchId),
    OrderItemId  INT            NULL CONSTRAINT FK_Moves_Item REFERENCES dbo.OrderItems(OrderItemId),
    MoveType     VARCHAR(10)    NOT NULL,
    Quantity     INT            NOT NULL,              -- dương = tăng, âm = giảm (gram hoặc cái)
    Reason       NVARCHAR(200)  NULL,
    CreatedBy    INT            NULL CONSTRAINT FK_Moves_Staff REFERENCES dbo.StaffAccounts(StaffId),
    CreatedAt    DATETIME2(0)   NOT NULL CONSTRAINT DF_Moves_Created DEFAULT (SYSDATETIME()),
    CONSTRAINT CK_Moves_Type  CHECK (MoveType IN ('in', 'order', 'adjust', 'expire', 'return')),
    CONSTRAINT CK_Moves_Sign  CHECK (Quantity <> 0
                                  AND (MoveType NOT IN ('in', 'return') OR Quantity > 0)
                                  AND (MoveType NOT IN ('order', 'expire') OR Quantity < 0)),
    CONSTRAINT CK_Moves_Links CHECK ((MoveType NOT IN ('order', 'return') OR (OrderItemId IS NOT NULL AND BatchId IS NOT NULL))
                                  AND (MoveType NOT IN ('in', 'adjust', 'expire') OR BatchId IS NOT NULL)),
    CONSTRAINT CK_Moves_Reason CHECK (MoveType NOT IN ('adjust', 'expire') OR (Reason IS NOT NULL AND CreatedBy IS NOT NULL))
);
CREATE INDEX IX_Moves_Product ON dbo.StockMovements(ProductId, CreatedAt DESC);
CREATE INDEX IX_Moves_Item    ON dbo.StockMovements(OrderItemId) WHERE OrderItemId IS NOT NULL;

/* ===================================== 5. GIAO HÀNG & COD ===================================== */

-- BIÊN BẢN NỘP COD: shipper nộp tiền mặt đã thu; chênh lệch bắt buộc có lý do (BR-85).
CREATE TABLE dbo.CodHandovers (
    HandoverId      INT IDENTITY(1,1) CONSTRAINT PK_CodHandovers PRIMARY KEY,
    HandoverCode    AS ('NC' + RIGHT('0000' + CAST(HandoverId AS VARCHAR(10)), 4)) PERSISTED CONSTRAINT UQ_Handovers_Code UNIQUE,
    ShipperId       INT            NOT NULL CONSTRAINT FK_Handovers_Shipper REFERENCES dbo.StaffAccounts(StaffId),
    ExpectedAmount  DECIMAL(12,0)  NOT NULL,
    ReceivedAmount  DECIMAL(12,0)  NULL,
    DiffReason      NVARCHAR(200)  NULL,
    Status          VARCHAR(10)    NOT NULL CONSTRAINT DF_Handovers_Status DEFAULT ('pending'),
    ReceivedBy      INT            NULL CONSTRAINT FK_Handovers_Receiver REFERENCES dbo.StaffAccounts(StaffId),
    CreatedAt       DATETIME2(0)   NOT NULL CONSTRAINT DF_Handovers_Created DEFAULT (SYSDATETIME()),
    ConfirmedAt     DATETIME2(0)   NULL,
    CONSTRAINT CK_Handovers_Status CHECK (Status IN ('pending', 'confirmed')),
    CONSTRAINT CK_Handovers_Amount CHECK (ExpectedAmount > 0 AND (ReceivedAmount IS NULL OR ReceivedAmount >= 0)),
    CONSTRAINT CK_Handovers_Confirm CHECK ((Status = 'pending' AND ReceivedAmount IS NULL AND ConfirmedAt IS NULL)
                                        OR (Status = 'confirmed' AND ReceivedAmount IS NOT NULL AND ReceivedBy IS NOT NULL AND ConfirmedAt IS NOT NULL)),
    CONSTRAINT CK_Handovers_Diff CHECK (ReceivedAmount IS NULL OR ReceivedAmount = ExpectedAmount OR DiffReason IS NOT NULL)
);
ALTER TABLE dbo.Orders ADD CONSTRAINT FK_Orders_Handover FOREIGN KEY (CodHandoverId) REFERENCES dbo.CodHandovers(HandoverId);
-- (một đơn chỉ thuộc tối đa một biên bản → không thể nộp COD của cùng một đơn hai lần)

-- LẦN GIAO HÀNG: mỗi lần phân công là một lần giao; giao lại tạo lần mới (BR-73, BR-81 → BR-83).
CREATE TABLE dbo.DeliveryAttempts (
    AttemptId     INT IDENTITY(1,1) CONSTRAINT PK_DeliveryAttempts PRIMARY KEY,
    OrderId       INT            NOT NULL CONSTRAINT FK_Attempts_Order REFERENCES dbo.Orders(OrderId),
    AttemptNo     TINYINT        NOT NULL,
    ShipperId     INT            NOT NULL CONSTRAINT FK_Attempts_Shipper REFERENCES dbo.StaffAccounts(StaffId),
    AssignedBy    INT            NOT NULL CONSTRAINT FK_Attempts_AssignedBy REFERENCES dbo.StaffAccounts(StaffId),
    AssignedAt    DATETIME2(0)   NOT NULL CONSTRAINT DF_Attempts_Assigned DEFAULT (SYSDATETIME()),
    PickedAt      DATETIME2(0)   NULL,
    StartedAt     DATETIME2(0)   NULL,
    FinishedAt    DATETIME2(0)   NULL,
    Result        VARCHAR(12)    NOT NULL CONSTRAINT DF_Attempts_Result DEFAULT ('in_progress'),
    FailReason    NVARCHAR(200)  NULL,
    ProofPhotoUrl VARCHAR(300)   NULL,
    CodMethod     VARCHAR(10)    NULL,              -- cash | transfer
    CodAmount     DECIMAL(12,0)  NOT NULL CONSTRAINT DF_Attempts_Cod DEFAULT (0),   -- tiền mặt shipper đang giữ
    CONSTRAINT UQ_Attempts_No UNIQUE (OrderId, AttemptNo),
    CONSTRAINT CK_Attempts_Result CHECK (Result IN ('in_progress', 'delivered', 'failed', 'refused', 'cancelled')),
    CONSTRAINT CK_Attempts_Steps  CHECK ((StartedAt IS NULL OR PickedAt IS NOT NULL) AND (PickedAt IS NULL OR PickedAt >= AssignedAt)),
    CONSTRAINT CK_Attempts_Done   CHECK (Result <> 'delivered' OR (ProofPhotoUrl IS NOT NULL AND FinishedAt IS NOT NULL AND StartedAt IS NOT NULL)),
    CONSTRAINT CK_Attempts_Fail   CHECK (Result NOT IN ('failed', 'refused') OR (FailReason IS NOT NULL AND FinishedAt IS NOT NULL)),
    CONSTRAINT CK_Attempts_Cod    CHECK ((CodMethod IS NULL OR CodMethod IN ('cash', 'transfer')) AND CodAmount >= 0 AND (CodAmount = 0 OR CodMethod = 'cash'))
);
CREATE UNIQUE INDEX UX_Attempts_OneOpen ON dbo.DeliveryAttempts(OrderId) WHERE Result = 'in_progress';
CREATE INDEX IX_Attempts_Shipper ON dbo.DeliveryAttempts(ShipperId, Result);

-- GIAO DỊCH THANH TOÁN: thu tiền đơn (charge) hoặc nộp COD (cod_deposit). GatewayRef duy nhất → callback lặp không ghi trùng (BR-87).
CREATE TABLE dbo.Payments (
    PaymentId      INT IDENTITY(1,1) CONSTRAINT PK_Payments PRIMARY KEY,
    TxnCode        AS ('GD' + RIGHT('000000' + CAST(PaymentId AS VARCHAR(10)), 6)) PERSISTED CONSTRAINT UQ_Payments_Code UNIQUE,
    Kind           VARCHAR(12)    NOT NULL,
    OrderId        INT            NULL CONSTRAINT FK_Payments_Order REFERENCES dbo.Orders(OrderId),
    HandoverId     INT            NULL CONSTRAINT FK_Payments_Handover REFERENCES dbo.CodHandovers(HandoverId),
    Method         VARCHAR(10)    NOT NULL,
    Amount         DECIMAL(12,0)  NOT NULL,
    Status         VARCHAR(10)    NOT NULL,
    GatewayRef     VARCHAR(40)    NULL,
    DuplicateCount SMALLINT       NOT NULL CONSTRAINT DF_Payments_Dup DEFAULT (0),
    ErrorMessage   NVARCHAR(200)  NULL,
    CreatedAt      DATETIME2(0)   NOT NULL CONSTRAINT DF_Payments_Created DEFAULT (SYSDATETIME()),
    CONSTRAINT CK_Payments_Kind   CHECK ((Kind = 'charge' AND OrderId IS NOT NULL AND HandoverId IS NULL)
                                      OR (Kind = 'cod_deposit' AND HandoverId IS NOT NULL AND OrderId IS NULL AND Method = 'cash')),
    CONSTRAINT CK_Payments_Method CHECK (Method IN ('cash', 'vietqr', 'bank')),
    CONSTRAINT CK_Payments_Amount CHECK (Amount > 0),
    CONSTRAINT CK_Payments_Status CHECK (Status IN ('pending', 'success', 'failed') AND (Status <> 'failed' OR ErrorMessage IS NOT NULL))
);
CREATE UNIQUE INDEX UX_Payments_GatewayRef ON dbo.Payments(GatewayRef) WHERE GatewayRef IS NOT NULL;
CREATE INDEX IX_Payments_Order ON dbo.Payments(OrderId) WHERE OrderId IS NOT NULL;

-- PHẢN ÁNH của khách (BR-95 → BR-99). Khách vãng lai: CustomerId NULL + ContactPhone.
CREATE TABLE dbo.Feedbacks (
    FeedbackId    INT IDENTITY(1,1) CONSTRAINT PK_Feedbacks PRIMARY KEY,
    FeedbackCode  AS ('PA' + RIGHT('0000' + CAST(FeedbackId AS VARCHAR(10)), 4)) PERSISTED CONSTRAINT UQ_Feedbacks_Code UNIQUE,
    CustomerId    INT            NULL CONSTRAINT FK_Feedbacks_Customer REFERENCES dbo.Customers(CustomerId),
    ContactPhone  VARCHAR(11)    NOT NULL,
    OrderId       INT            NULL CONSTRAINT FK_Feedbacks_Order REFERENCES dbo.Orders(OrderId),
    ProductId     INT            NULL CONSTRAINT FK_Feedbacks_Product REFERENCES dbo.Products(ProductId),
    FeedbackType  VARCHAR(10)    NOT NULL,
    Channel       VARCHAR(10)    NOT NULL,
    Priority      VARCHAR(10)    NOT NULL CONSTRAINT DF_Feedbacks_Prio DEFAULT ('normal'),
    Status        VARCHAR(12)    NOT NULL CONSTRAINT DF_Feedbacks_Status DEFAULT ('new'),
    Title         NVARCHAR(150)  NOT NULL,
    Content       NVARCHAR(1000) NOT NULL,
    AssigneeId    INT            NULL CONSTRAINT FK_Feedbacks_Assignee REFERENCES dbo.StaffAccounts(StaffId),
    ReceivedAt    DATETIME2(0)   NOT NULL CONSTRAINT DF_Feedbacks_Received DEFAULT (SYSDATETIME()),
    DueAt         AS (DATEADD(HOUR, CASE WHEN FeedbackType IN ('quality', 'missing') THEN 2 ELSE 4 END, ReceivedAt)) PERSISTED,  -- SLA BR-96
    Resolution    NVARCHAR(60)   NULL,
    ResolutionNote NVARCHAR(300) NULL,
    ResolvedAt    DATETIME2(0)   NULL,
    CONSTRAINT CK_Feedbacks_Type    CHECK (FeedbackType IN ('quality', 'weight', 'missing', 'late')),
    CONSTRAINT CK_Feedbacks_Channel CHECK (Channel IN ('web', 'phone', 'zalo', 'facebook')),
    CONSTRAINT CK_Feedbacks_Prio    CHECK (Priority IN ('low', 'normal', 'high')),
    CONSTRAINT CK_Feedbacks_Status  CHECK (Status IN ('new', 'processing', 'waiting', 'resolved', 'closed')),
    CONSTRAINT CK_Feedbacks_Resolve CHECK ((Status IN ('resolved', 'closed') AND Resolution IS NOT NULL AND ResolvedAt IS NOT NULL)
                                        OR (Status NOT IN ('resolved', 'closed') AND ResolvedAt IS NULL)),
    CONSTRAINT CK_Feedbacks_Assign  CHECK (Status = 'new' OR AssigneeId IS NOT NULL OR Status IN ('resolved', 'closed'))
);
CREATE INDEX IX_Feedbacks_Open ON dbo.Feedbacks(Status, DueAt);

-- YÊU CẦU HOÀN TIỀN: gắn đơn + giao dịch gốc, có thể phát sinh từ phản ánh; Chủ tiệm duyệt (BR-88, BR-89).
CREATE TABLE dbo.Refunds (
    RefundId      INT IDENTITY(1,1) CONSTRAINT PK_Refunds PRIMARY KEY,
    RefundCode    AS ('HT' + RIGHT('0000' + CAST(RefundId AS VARCHAR(10)), 4)) PERSISTED CONSTRAINT UQ_Refunds_Code UNIQUE,
    OrderId       INT            NOT NULL CONSTRAINT FK_Refunds_Order REFERENCES dbo.Orders(OrderId),
    PaymentId     INT            NOT NULL CONSTRAINT FK_Refunds_Payment REFERENCES dbo.Payments(PaymentId),
    FeedbackId    INT            NULL CONSTRAINT FK_Refunds_Feedback REFERENCES dbo.Feedbacks(FeedbackId),
    RefundType    VARCHAR(10)    NOT NULL,
    Amount        DECIMAL(12,0)  NOT NULL,
    Method        VARCHAR(10)    NOT NULL,
    Reason        NVARCHAR(60)   NOT NULL,
    Note          NVARCHAR(300)  NULL,
    Status        VARCHAR(10)    NOT NULL CONSTRAINT DF_Refunds_Status DEFAULT ('pending'),
    RequestedBy   INT            NOT NULL CONSTRAINT FK_Refunds_Requester REFERENCES dbo.StaffAccounts(StaffId),
    RequestedAt   DATETIME2(0)   NOT NULL CONSTRAINT DF_Refunds_Requested DEFAULT (SYSDATETIME()),
    DecidedBy     INT            NULL CONSTRAINT FK_Refunds_Decider REFERENCES dbo.StaffAccounts(StaffId),
    DecidedAt     DATETIME2(0)   NULL,
    RejectReason  NVARCHAR(200)  NULL,
    GatewayRef    VARCHAR(40)    NULL,
    CONSTRAINT CK_Refunds_Type   CHECK (RefundType IN ('full', 'partial')),
    CONSTRAINT CK_Refunds_Amount CHECK (Amount > 0),
    CONSTRAINT CK_Refunds_Method CHECK (Method IN ('cash', 'vietqr', 'bank')),
    CONSTRAINT CK_Refunds_Other  CHECK (Reason <> N'Khác' OR Note IS NOT NULL),
    CONSTRAINT CK_Refunds_Status CHECK ((Status = 'pending' AND DecidedBy IS NULL AND DecidedAt IS NULL)
                                     OR (Status = 'done' AND DecidedBy IS NOT NULL AND DecidedAt IS NOT NULL)
                                     OR (Status = 'rejected' AND DecidedBy IS NOT NULL AND DecidedAt IS NOT NULL AND RejectReason IS NOT NULL))
);
CREATE INDEX IX_Refunds_Payment ON dbo.Refunds(PaymentId, Status);
GO

/* Mô tả bảng (hiện trong SSMS và sơ đồ) */
DECLARE @d TABLE (t SYSNAME, d NVARCHAR(200));
INSERT @d VALUES
 ('Roles', N'Vai trò & danh sách quyền'), ('Stores', N'Cửa hàng & cấu hình vận hành'), ('DeliveryZones', N'Khu vực giao & phí'),
 ('StaffAccounts', N'Tài khoản nội bộ: quản trị, chủ tiệm, nhân viên, shipper'), ('OtpCodes', N'Mã OTP đăng nhập của khách'),
 ('Notifications', N'Thông báo trong ứng dụng'), ('Categories', N'Danh mục sản phẩm (2 cấp)'), ('StorageTypes', N'Kiểu bảo quản & quy tắc giá tốt cận hạn'),
 ('Products', N'Sản phẩm: thịt cắt, đóng sẵn, combo'), ('ProductOptions', N'Quy cách của thịt cắt'), ('ComboComponents', N'Thành phần set / combo'),
 ('PriceLists', N'Bảng giá theo kênh bán'), ('PriceListItems', N'Dòng giá & giá lên lịch'), ('StockBatches', N'Lần nhập (lô) có hạn sử dụng'),
 ('StockMovements', N'Biến động kho, gồm phần lấy FEFO của dòng đơn'), ('Customers', N'Khách hàng'), ('CustomerAddresses', N'Sổ địa chỉ giao hàng'),
 ('Promotions', N'Khuyến mãi / mã giảm giá'), ('Orders', N'Đơn hàng (3 trạng thái: đơn, thanh toán, giao)'), ('OrderItems', N'Dòng đơn'),
 ('Payments', N'Giao dịch thanh toán & nộp COD'), ('Refunds', N'Yêu cầu hoàn tiền'), ('DeliveryAttempts', N'Lần giao hàng'),
 ('CodHandovers', N'Biên bản nộp COD'), ('Feedbacks', N'Phản ánh của khách');
DECLARE @t SYSNAME, @v NVARCHAR(200);
DECLARE c CURSOR LOCAL FAST_FORWARD FOR SELECT t, d FROM @d;
OPEN c; FETCH NEXT FROM c INTO @t, @v;
WHILE @@FETCH_STATUS = 0
BEGIN
    EXEC sys.sp_addextendedproperty @name = N'MS_Description', @value = @v, @level0type = N'SCHEMA', @level0name = N'dbo',
         @level1type = N'TABLE', @level1name = @t;
    FETCH NEXT FROM c INTO @t, @v;
END
CLOSE c; DEALLOCATE c;
GO
PRINT N'01_schema.sql: đã tạo 25 bảng.';
GO

/* =====================================================================================
   FreshMeat — 02_logic.sql : hàm, view, trigger, thủ tục nghiệp vụ.
   Mọi ca không thành công (unhappy case) báo lỗi bằng THROW với mã riêng 51xxx và thông báo tiếng Việt:
     510xx chung / phân quyền · 511xx tài khoản, OTP, khách · 512xx đặt hàng · 513xx xử lý đơn
     514xx giao hàng & COD · 515xx thanh toán & hoàn tiền · 516xx tồn kho
   Ứng dụng gọi thủ tục, bắt lỗi theo mã và hiện thông báo cho người dùng.
   Quy ước: thủ tục ghi dữ liệu dùng SET XACT_ABORT ON + giao dịch → lỗi giữa chừng thì không ghi gì.
   ===================================================================================== */
USE FreshMeat;
GO
SET NOCOUNT ON; SET QUOTED_IDENTIFIER ON; SET ANSI_NULLS ON;
GO

/* ===================================== HÀM & KIỂU DỮ LIỆU ===================================== */

-- Vai trò của tài khoản nội bộ đang hoạt động (NULL nếu không tồn tại / đã nghỉ / chưa kích hoạt).
CREATE OR ALTER FUNCTION dbo.fn_ActorRole (@StaffId INT)
RETURNS VARCHAR(20)
AS
BEGIN
    RETURN (SELECT RoleCode FROM dbo.StaffAccounts WHERE StaffId = @StaffId AND Status = 'active');
END
GO

-- Giá niêm yết theo bảng giá (BR-51): ưu tiên bảng đúng kênh → bảng mặc định → bảng khác đang áp dụng
-- → giá quy cách → giá gốc sản phẩm. @PlChannel: 'web' | 'order'.
CREATE OR ALTER FUNCTION dbo.fn_ListPrice (@ProductId INT, @OptionId INT, @PlChannel VARCHAR(10))
RETURNS DECIMAL(12,0)
AS
BEGIN
    DECLARE @price DECIMAL(12,0);
    SELECT TOP (1) @price = i.Price
    FROM dbo.PriceListItems i
    JOIN dbo.PriceLists l ON l.PriceListId = i.PriceListId
    WHERE l.Status = 'active' AND l.EffectiveFrom <= CAST(SYSDATETIME() AS DATE)
      AND i.ProductId = @ProductId
      AND (i.OptionId = @OptionId OR (i.OptionId IS NULL AND @OptionId IS NULL))
    ORDER BY CASE WHEN l.Channel = @PlChannel THEN 0 ELSE 1 END, l.IsDefault DESC;
    IF @price IS NULL SELECT @price = Price FROM dbo.ProductOptions WHERE OptionId = @OptionId AND ProductId = @ProductId;
    IF @price IS NULL SELECT @price = BasePrice FROM dbo.Products WHERE ProductId = @ProductId;
    RETURN @price;
END
GO

-- Giỏ hàng truyền vào sp_Order_Place. DealPct: dòng "Giá tốt" (hàng cận hạn đang giảm đúng mức này).
IF TYPE_ID(N'dbo.OrderItemInput') IS NULL
    CREATE TYPE dbo.OrderItemInput AS TABLE (
        LineNum   SMALLINT     NOT NULL PRIMARY KEY,
        ProductId INT          NOT NULL,
        OptionId  INT          NULL,
        Quantity  SMALLINT     NOT NULL,
        PrepNote  NVARCHAR(60) NULL,
        DealPct   TINYINT      NULL
    );
GO

/* ===================================== VIEW ===================================== */

-- Trạng thái từng lần nhập + mức giảm cận hạn đang áp dụng (BR-58, UC40).
-- DaysLeft = số ngày tới hạn (0 = hết hạn hôm nay, vẫn bán; âm = đã quá hạn, ngừng bán).
-- Nguồn mức giảm: sản phẩm 'none' → không giảm; 'custom' → mức riêng; 'default' → theo kiểu bảo quản.
CREATE OR ALTER VIEW dbo.vw_BatchStatus
AS
SELECT b.BatchId, b.BatchCode, b.ProductId, p.Sku, p.ProductName, p.ProductType, b.ReceivedAt, b.ExpiryDate,
       b.InitialQty, b.RemainingQty, b.Status, d.DaysLeft, x.DealPct,
       CASE WHEN b.Status = 'discarded' THEN 'discarded'
            WHEN d.DaysLeft < 0 THEN 'expired'
            WHEN b.RemainingQty = 0 THEN 'empty'
            WHEN x.DealPct > 0 THEN 'deal'
            ELSE 'regular' END AS BatchState
FROM dbo.StockBatches b
JOIN dbo.Products p ON p.ProductId = b.ProductId
JOIN dbo.StorageTypes s ON s.StorageTypeId = p.StorageTypeId
CROSS APPLY (SELECT DATEDIFF(DAY, CAST(SYSDATETIME() AS DATE), b.ExpiryDate) AS DaysLeft) d
CROSS APPLY (SELECT CASE p.ClearanceMode WHEN 'custom' THEN p.ClrTier1Days WHEN 'default' THEN s.Tier1Days END AS T1Days,
                    CASE p.ClearanceMode WHEN 'custom' THEN p.ClrTier1Pct  WHEN 'default' THEN s.Tier1Pct  END AS T1Pct,
                    CASE p.ClearanceMode WHEN 'custom' THEN p.ClrTier2Days WHEN 'default' THEN s.Tier2Days END AS T2Days,
                    CASE p.ClearanceMode WHEN 'custom' THEN p.ClrTier2Pct  WHEN 'default' THEN s.Tier2Pct  END AS T2Pct) t
CROSS APPLY (SELECT CAST(CASE WHEN b.Status = 'discarded' OR d.DaysLeft < 0 OR b.DiscountDisabled = 1 THEN 0
                              WHEN t.T2Days IS NOT NULL AND d.DaysLeft <= t.T2Days THEN t.T2Pct
                              WHEN t.T1Days IS NOT NULL AND d.DaysLeft <= t.T1Days THEN t.T1Pct
                              ELSE 0 END AS TINYINT) AS DealPct) x;
GO

-- Tồn bán được theo sản phẩm: thịt cắt (gram), đóng sẵn (cái), combo (số set = min tồn thành phần ÷ định lượng).
-- Hàng thường chỉ tính lần nhập chưa giảm giá; hàng giá tốt tính riêng ở DealQty.
CREATE OR ALTER VIEW dbo.vw_ProductAvailability
AS
WITH s AS (
    SELECT ProductId,
           SUM(CASE WHEN BatchState = 'regular' THEN RemainingQty ELSE 0 END) AS RegularQty,
           SUM(CASE WHEN BatchState = 'deal'    THEN RemainingQty ELSE 0 END) AS DealQty,
           SUM(CASE WHEN BatchState = 'expired' THEN RemainingQty ELSE 0 END) AS ExpiredQty
    FROM dbo.vw_BatchStatus GROUP BY ProductId
)
SELECT p.ProductId, p.Sku, p.ProductName, p.ProductType, p.Unit, p.Status,
       CASE WHEN p.ProductType = 'combo' THEN ISNULL(c.Sets, 0) ELSE ISNULL(s.RegularQty, 0) END AS SellableQty,
       ISNULL(s.DealQty, 0) AS DealQty, ISNULL(s.ExpiredQty, 0) AS ExpiredQty
FROM dbo.Products p
LEFT JOIN s ON s.ProductId = p.ProductId
OUTER APPLY (SELECT MIN(ISNULL(s2.RegularQty, 0) / ISNULL(cc.Grams, cc.Qty)) AS Sets
             FROM dbo.ComboComponents cc LEFT JOIN s s2 ON s2.ProductId = cc.ComponentId
             WHERE cc.ComboId = p.ProductId) c;
GO

-- Hàng giá tốt hôm nay (UC11): mỗi sản phẩm × mức giảm, lượng còn và hạn gần nhất.
CREATE OR ALTER VIEW dbo.vw_DealOffers
AS
SELECT ProductId, Sku, ProductName, ProductType, DealPct, SUM(RemainingQty) AS DealQty, MIN(ExpiryDate) AS NearestExpiry
FROM dbo.vw_BatchStatus
WHERE BatchState = 'deal'
GROUP BY ProductId, Sku, ProductName, ProductType, DealPct;
GO

-- Số đơn giao trong từng khung giờ (BR-34: mỗi khung tối đa Stores.SlotCapacity đơn).
CREATE OR ALTER VIEW dbo.vw_SlotLoad
AS
SELECT o.StoreId, o.SlotDate, o.SlotStart, o.SlotEnd, COUNT(*) AS OrderCount, MAX(s.SlotCapacity) AS Capacity
FROM dbo.Orders o JOIN dbo.Stores s ON s.StoreId = o.StoreId
WHERE o.Status <> 'cancelled' AND o.Fulfillment = 'delivery'
GROUP BY o.StoreId, o.SlotDate, o.SlotStart, o.SlotEnd;
GO

-- Doanh thu theo ngày hoàn tất (UC69): doanh thu thuần = tổng đơn − tiền đã hoàn.
CREATE OR ALTER VIEW dbo.vw_DailySales
AS
SELECT CAST(CompletedAt AS DATE) AS SalesDate, Channel, COUNT(*) AS Orders,
       SUM(Subtotal) AS Goods, SUM(ShippingFee) AS ShippingFee, SUM(Discount) AS Discount,
       SUM(Total) AS Gross, SUM(RefundedAmount) AS Refunded, SUM(Total - RefundedAmount) AS NetRevenue
FROM dbo.Orders
WHERE Status = 'completed'
GROUP BY CAST(CompletedAt AS DATE), Channel;
GO

-- Tiền mặt COD shipper đang giữ, chưa nộp (UC53, UC54).
CREATE OR ALTER VIEW dbo.vw_ShipperCodPending
AS
SELECT a.ShipperId, s.FullName, COUNT(*) AS Orders, SUM(a.CodAmount) AS CashHeld
FROM dbo.DeliveryAttempts a
JOIN dbo.Orders o ON o.OrderId = a.OrderId
JOIN dbo.StaffAccounts s ON s.StaffId = a.ShipperId
WHERE a.Result = 'delivered' AND a.CodAmount > 0 AND o.CodHandoverId IS NULL
GROUP BY a.ShipperId, s.FullName;
GO

/* ===================================== TRIGGER (chốt chặn cuối) ===================================== */

-- Danh mục tối đa 2 cấp (BR-39).
CREATE OR ALTER TRIGGER dbo.trg_Categories_TwoLevels ON dbo.Categories AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.Categories p ON p.CategoryId = i.ParentId WHERE p.ParentId IS NOT NULL)
    OR EXISTS (SELECT 1 FROM inserted i JOIN dbo.Categories c ON c.ParentId = i.CategoryId WHERE i.ParentId IS NOT NULL)
        THROW 51130, N'Danh mục chỉ có tối đa 2 cấp (danh mục cha → danh mục con).', 1;
END
GO

-- Luôn còn ít nhất một Quản trị hệ thống đang hoạt động (BR-43).
CREATE OR ALTER TRIGGER dbo.trg_Staff_KeepAdmin ON dbo.StaffAccounts AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted WHERE RoleCode = 'admin' AND Status = 'active')
       AND NOT EXISTS (SELECT 1 FROM dbo.StaffAccounts WHERE RoleCode = 'admin' AND Status = 'active')
        THROW 51111, N'Hệ thống phải còn ít nhất một tài khoản Quản trị hệ thống đang hoạt động.', 1;
END
GO

-- Set / combo không có tồn riêng (BR-47).
CREATE OR ALTER TRIGGER dbo.trg_Batches_NoCombo ON dbo.StockBatches AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.Products p ON p.ProductId = i.ProductId WHERE p.ProductType = 'combo')
        THROW 51601, N'Set / combo không nhập kho riêng — hãy nhập từng thành phần.', 1;
END
GO

-- Tổng hoàn (đang chờ + đã hoàn) của một giao dịch không vượt số tiền giao dịch (BR-88).
CREATE OR ALTER TRIGGER dbo.trg_Refunds_Limit ON dbo.Refunds AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1
               FROM (SELECT DISTINCT PaymentId FROM inserted) i
               JOIN dbo.Payments p ON p.PaymentId = i.PaymentId
               CROSS APPLY (SELECT SUM(r.Amount) AS Total FROM dbo.Refunds r
                            WHERE r.PaymentId = i.PaymentId AND r.Status IN ('pending', 'done')) t
               WHERE t.Total > p.Amount OR p.Status <> 'success')
        THROW 51520, N'Tổng tiền hoàn vượt quá số tiền của giao dịch gốc (hoặc giao dịch chưa thành công).', 1;
END
GO

/* ===================================== 511xx TÀI KHOẢN NỘI BỘ ===================================== */

-- UC01 Đăng nhập nội bộ: sai 5 lần liên tiếp → khóa 15 phút (BR-44). Cùng một thông báo cho "sai SĐT" và "sai mật khẩu".
CREATE OR ALTER PROCEDURE dbo.sp_Staff_Login
    @Phone VARCHAR(20), @Password NVARCHAR(100), @StaffId INT = NULL OUTPUT, @RoleCode VARCHAR(20) = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @status VARCHAR(10), @hash VARBINARY(64), @salt VARBINARY(16), @locked DATETIME2(0), @fails TINYINT, @m NVARCHAR(400);
    SET @Phone = REPLACE(@Phone, ' ', '');
    SELECT @StaffId = StaffId, @RoleCode = RoleCode, @status = Status, @hash = PasswordHash, @salt = PasswordSalt,
           @locked = LockedUntil, @fails = FailedLoginCount
    FROM dbo.StaffAccounts WHERE Phone = @Phone;

    IF @StaffId IS NULL THROW 51100, N'Số điện thoại hoặc mật khẩu không đúng.', 1;
    IF @status = 'inactive' THROW 51101, N'Tài khoản đã ngừng hoạt động. Liên hệ Quản trị hệ thống.', 1;
    IF @locked > SYSDATETIME()
    BEGIN
        SET @m = CONCAT(N'Tài khoản tạm khóa đến ', FORMAT(@locked, 'HH:mm'), N' do nhập sai mật khẩu nhiều lần.');
        THROW 51102, @m, 1;
    END
    IF HASHBYTES('SHA2_256', @salt + CAST(@Password AS VARBINARY(200))) <> @hash
    BEGIN
        -- ghi nhận lần sai TRƯỚC khi báo lỗi (không nằm trong giao dịch nên không bị hoàn tác)
        UPDATE dbo.StaffAccounts
        SET FailedLoginCount = CASE WHEN @fails + 1 >= 5 THEN 0 ELSE @fails + 1 END,
            LockedUntil      = CASE WHEN @fails + 1 >= 5 THEN DATEADD(MINUTE, 15, SYSDATETIME()) ELSE NULL END
        WHERE StaffId = @StaffId;
        SET @StaffId = NULL;
        THROW 51100, N'Số điện thoại hoặc mật khẩu không đúng.', 1;
    END
    UPDATE dbo.StaffAccounts
    SET FailedLoginCount = 0, LockedUntil = NULL, LastLoginAt = SYSDATETIME(),
        Status = CASE WHEN Status = 'invited' THEN 'active' ELSE Status END
    WHERE StaffId = @StaffId;
END
GO

-- UC26 Thêm nhân viên: chỉ Quản trị hệ thống; mật khẩu tạm ≥ 8 ký tự, buộc đổi khi đăng nhập lần đầu.
CREATE OR ALTER PROCEDURE dbo.sp_Staff_Create
    @ActorId INT, @FullName NVARCHAR(100), @Phone VARCHAR(20), @Email VARCHAR(120) = NULL, @RoleCode VARCHAR(20),
    @TempPassword NVARCHAR(100), @Vehicle NVARCHAR(60) = NULL, @StaffId INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    SET @Phone = REPLACE(@Phone, ' ', '');
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'admin' THROW 51001, N'Bạn không có quyền thực hiện thao tác này.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE RoleCode = @RoleCode) THROW 51106, N'Vai trò không hợp lệ.', 1;
    IF EXISTS (SELECT 1 FROM dbo.StaffAccounts WHERE Phone = @Phone) THROW 51103, N'Số điện thoại đã được dùng cho tài khoản khác.', 1;
    IF @Email IS NOT NULL AND EXISTS (SELECT 1 FROM dbo.StaffAccounts WHERE Email = @Email) THROW 51104, N'Email đã được dùng cho tài khoản khác.', 1;
    IF LEN(ISNULL(@TempPassword, '')) < 8 THROW 51105, N'Mật khẩu tạm phải có ít nhất 8 ký tự.', 1;
    DECLARE @salt VARBINARY(16) = CRYPT_GEN_RANDOM(16);
    INSERT dbo.StaffAccounts (StoreId, RoleCode, FullName, Phone, Email, PasswordHash, PasswordSalt, Vehicle)
    SELECT TOP (1) StoreId, @RoleCode, @FullName, @Phone, @Email,
           HASHBYTES('SHA2_256', @salt + CAST(@TempPassword AS VARBINARY(200))), @salt,
           CASE WHEN @RoleCode = 'shipper' THEN @Vehicle END
    FROM dbo.Stores ORDER BY StoreId;
    SET @StaffId = SCOPE_IDENTITY();
END
GO

-- UC28 Cho nghỉ nhân viên: không tự cho nghỉ mình, bắt buộc lý do, shipper không còn đơn đang giao.
CREATE OR ALTER PROCEDURE dbo.sp_Staff_Deactivate @StaffId INT, @ActorId INT, @Reason NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @status VARCHAR(10), @open INT, @m NVARCHAR(400);
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'admin' THROW 51001, N'Bạn không có quyền thực hiện thao tác này.', 1;
    IF @StaffId = @ActorId THROW 51107, N'Không thể tự cho nghỉ tài khoản của chính mình.', 1;
    IF LTRIM(RTRIM(ISNULL(@Reason, ''))) = '' THROW 51108, N'Vui lòng nhập lý do cho nghỉ.', 1;
    SELECT @status = Status FROM dbo.StaffAccounts WHERE StaffId = @StaffId;
    IF @status IS NULL THROW 51114, N'Không tìm thấy tài khoản nhân viên.', 1;
    IF @status = 'inactive' THROW 51109, N'Tài khoản này đã ngừng hoạt động.', 1;
    SELECT @open = COUNT(*) FROM dbo.DeliveryAttempts WHERE ShipperId = @StaffId AND Result = 'in_progress';
    IF @open > 0
    BEGIN
        SET @m = CONCAT(N'Shipper còn ', @open, N' đơn đang giao — hãy phân công lại trước khi cho nghỉ.');
        THROW 51110, @m, 1;
    END
    UPDATE dbo.StaffAccounts
    SET Status = 'inactive', LeftAt = CAST(SYSDATETIME() AS DATE), LeftReason = @Reason, IsOnDuty = 0
    WHERE StaffId = @StaffId;   -- trg_Staff_KeepAdmin chặn nếu đây là Quản trị cuối cùng
END
GO

-- UC55 Shipper bật / tắt nhận đơn: không tắt khi còn đơn đang giao.
CREATE OR ALTER PROCEDURE dbo.sp_Shipper_SetDuty @ShipperId INT, @OnDuty BIT
AS
BEGIN
    SET NOCOUNT ON;
    IF ISNULL(dbo.fn_ActorRole(@ShipperId), '') <> 'shipper' THROW 51112, N'Chỉ shipper đang làm việc mới bật / tắt nhận đơn.', 1;
    IF @OnDuty = 0 AND EXISTS (SELECT 1 FROM dbo.DeliveryAttempts WHERE ShipperId = @ShipperId AND Result = 'in_progress')
        THROW 51113, N'Còn đơn đang giao — hoàn tất hoặc báo thất bại trước khi tắt nhận đơn.', 1;
    UPDATE dbo.StaffAccounts SET IsOnDuty = @OnDuty WHERE StaffId = @ShipperId;
END
GO

/* ===================================== 511xx KHÁCH HÀNG (OTP, ĐỊA CHỈ) ===================================== */

-- UC04 bước 1: gửi mã OTP. Gửi lại sau 30 giây, tối đa 5 mã / giờ, mã hết hạn sau 5 phút (BR-08).
-- Trả mã ra @Code để demo (thực tế mã chỉ gửi qua SMS).
CREATE OR ALTER PROCEDURE dbo.sp_Customer_RequestOtp @Phone VARCHAR(20), @Code CHAR(6) = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @last DATETIME2(0), @wait INT, @m NVARCHAR(400);
    SET @Phone = REPLACE(@Phone, ' ', '');
    IF @Phone IS NULL OR @Phone LIKE '%[^0-9]%' OR LEN(@Phone) <> 10 OR LEFT(@Phone, 1) <> '0'
        THROW 51120, N'Số điện thoại không hợp lệ (10 chữ số, bắt đầu bằng 0).', 1;
    SELECT @last = MAX(CreatedAt) FROM dbo.OtpCodes WHERE Phone = @Phone;
    SET @wait = 30 - DATEDIFF(SECOND, @last, SYSDATETIME());
    IF @wait > 0
    BEGIN
        SET @m = CONCAT(N'Vui lòng chờ ', @wait, N' giây để gửi lại mã.');
        THROW 51121, @m, 1;
    END
    IF (SELECT COUNT(*) FROM dbo.OtpCodes WHERE Phone = @Phone AND CreatedAt > DATEADD(HOUR, -1, SYSDATETIME())) >= 5
        THROW 51122, N'Đã gửi quá 5 mã trong 1 giờ. Vui lòng thử lại sau.', 1;
    SET @Code = RIGHT('000000' + CAST(ABS(CHECKSUM(NEWID())) % 1000000 AS VARCHAR(6)), 6);
    -- mã cũ chưa dùng hết hiệu lực khi có mã mới
    UPDATE dbo.OtpCodes SET ConsumedAt = SYSDATETIME() WHERE Phone = @Phone AND ConsumedAt IS NULL;
    INSERT dbo.OtpCodes (Phone, CodeHash, ExpiresAt)
    VALUES (@Phone, HASHBYTES('SHA2_256', @Phone + @Code), DATEADD(MINUTE, 5, SYSDATETIME()));
END
GO

-- UC04 bước 2: xác thực OTP. Sai → tăng số lần (giữ lại dù báo lỗi), sai 5 lần → phải xin mã mới.
-- SĐT chưa có hồ sơ → tạo khách mới (bắt buộc họ tên).
CREATE OR ALTER PROCEDURE dbo.sp_Customer_VerifyOtp
    @Phone VARCHAR(20), @Code CHAR(6), @FullName NVARCHAR(120) = NULL, @CustomerId INT = NULL OUTPUT, @IsNew BIT = 0 OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @otp BIGINT, @hash VARBINARY(32), @exp DATETIME2(0), @tries TINYINT, @m NVARCHAR(400);
    SET @Phone = REPLACE(@Phone, ' ', '');
    SELECT TOP (1) @otp = OtpId, @hash = CodeHash, @exp = ExpiresAt, @tries = Attempts
    FROM dbo.OtpCodes WHERE Phone = @Phone AND ConsumedAt IS NULL ORDER BY CreatedAt DESC, OtpId DESC;

    IF @otp IS NULL THROW 51123, N'Chưa yêu cầu mã OTP hoặc mã đã được sử dụng.', 1;
    IF @exp < SYSDATETIME() THROW 51124, N'Mã OTP đã hết hạn, vui lòng yêu cầu mã mới.', 1;
    IF @tries >= 5 THROW 51125, N'Đã nhập sai quá 5 lần, vui lòng yêu cầu mã mới.', 1;
    IF HASHBYTES('SHA2_256', @Phone + @Code) <> @hash
    BEGIN
        UPDATE dbo.OtpCodes SET Attempts = Attempts + 1 WHERE OtpId = @otp;
        SET @m = CONCAT(N'Mã OTP không đúng (còn ', 4 - @tries, N' lần thử).');
        THROW 51126, @m, 1;
    END

    SELECT @CustomerId = CustomerId FROM dbo.Customers WHERE Phone = @Phone;
    IF @CustomerId IS NULL AND LTRIM(RTRIM(ISNULL(@FullName, ''))) = ''
        THROW 51127, N'Khách hàng mới vui lòng nhập họ tên.', 1;   -- mã vẫn còn hiệu lực để nhập lại kèm họ tên

    UPDATE dbo.OtpCodes SET ConsumedAt = SYSDATETIME() WHERE OtpId = @otp;
    IF @CustomerId IS NULL
    BEGIN
        INSERT dbo.Customers (FullName, Phone, IsRegistered) VALUES (LTRIM(RTRIM(@FullName)), @Phone, 1);
        SELECT @CustomerId = SCOPE_IDENTITY(), @IsNew = 1;
    END
    ELSE
        UPDATE dbo.Customers SET IsRegistered = 1 WHERE CustomerId = @CustomerId;
END
GO

-- UC06 Lưu địa chỉ: tối đa 5 địa chỉ; địa chỉ đầu tiên tự thành mặc định; chọn mặc định mới thì bỏ mặc định cũ.
CREATE OR ALTER PROCEDURE dbo.sp_Address_Save
    @CustomerId INT, @AddressId INT = NULL, @Label NVARCHAR(20), @Receiver NVARCHAR(120), @Phone VARCHAR(20),
    @Street NVARCHAR(200), @ZoneId INT, @DistanceKm DECIMAL(4,1) = NULL, @IsDefault BIT = 0, @NewId INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @radius DECIMAL(4,1);
    IF NOT EXISTS (SELECT 1 FROM dbo.Customers WHERE CustomerId = @CustomerId) THROW 51128, N'Không tìm thấy khách hàng.', 1;
    IF @AddressId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.CustomerAddresses WHERE AddressId = @AddressId AND CustomerId = @CustomerId)
        THROW 51128, N'Địa chỉ không thuộc khách hàng này.', 1;
    IF @AddressId IS NULL AND (SELECT COUNT(*) FROM dbo.CustomerAddresses WHERE CustomerId = @CustomerId) >= 5
        THROW 51129, N'Sổ địa chỉ tối đa 5 địa chỉ — hãy xóa bớt trước khi thêm.', 1;
    SELECT @radius = s.ServiceRadiusKm FROM dbo.DeliveryZones z JOIN dbo.Stores s ON s.StoreId = z.StoreId WHERE z.ZoneId = @ZoneId AND z.IsActive = 1;
    IF @radius IS NULL THROW 51211, N'Khu vực này cửa hàng chưa giao tới.', 1;
    IF @DistanceKm > @radius THROW 51212, N'Địa chỉ nằm ngoài bán kính giao hàng của cửa hàng.', 1;

    BEGIN TRY
        BEGIN TRAN;
        IF NOT EXISTS (SELECT 1 FROM dbo.CustomerAddresses WHERE CustomerId = @CustomerId AND (@AddressId IS NULL OR AddressId <> @AddressId))
            SET @IsDefault = 1;
        IF @IsDefault = 1
            UPDATE dbo.CustomerAddresses SET IsDefault = 0 WHERE CustomerId = @CustomerId AND IsDefault = 1;
        IF @AddressId IS NULL
        BEGIN
            INSERT dbo.CustomerAddresses (CustomerId, Label, Receiver, Phone, Street, ZoneId, DistanceKm, IsDefault)
            VALUES (@CustomerId, @Label, @Receiver, REPLACE(@Phone, ' ', ''), @Street, @ZoneId, @DistanceKm, @IsDefault);
            SET @NewId = SCOPE_IDENTITY();
        END
        ELSE
        BEGIN
            UPDATE dbo.CustomerAddresses
            SET Label = @Label, Receiver = @Receiver, Phone = REPLACE(@Phone, ' ', ''), Street = @Street, ZoneId = @ZoneId,
                DistanceKm = @DistanceKm, IsDefault = CASE WHEN @IsDefault = 1 THEN 1 ELSE IsDefault END
            WHERE AddressId = @AddressId;
            SET @NewId = @AddressId;
        END
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

/* ===================================== 512xx ĐẶT HÀNG ===================================== */

-- UC14 Đặt hàng qua website (storefront).
-- Kiểm tra: người nhận, sản phẩm, quy cách, khu vực, khung giờ, hình thức thanh toán, mã khuyến mãi, tồn kho.
-- Trừ kho theo FEFO (hết hạn trước xuất trước) và khóa lần nhập để hai đơn đồng thời không bán vượt tồn (BR-54).
CREATE OR ALTER PROCEDURE dbo.sp_Order_Place
    @Channel VARCHAR(10), @CustomerId INT = NULL, @ReceiverName NVARCHAR(120), @ReceiverPhone VARCHAR(20),
    @Fulfillment VARCHAR(10), @AddressText NVARCHAR(250) = NULL, @ZoneId INT = NULL, @DistanceKm DECIMAL(4,1) = NULL,
    @SlotDate DATE, @SlotStart TIME(0), @SlotEnd TIME(0), @PaymentMethod VARCHAR(10), @CouponCode VARCHAR(12) = NULL,
    @CustomerNote NVARCHAR(300) = NULL, @CreatedBy INT = NULL, @Items dbo.OrderItemInput READONLY,
    @OrderId INT = NULL OUTPUT, @OrderCode VARCHAR(20) = NULL OUTPUT, @Quiet BIT = 0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @now DATETIME2(0) = SYSDATETIME(), @today DATE = CAST(SYSDATETIME() AS DATE), @m NVARCHAR(400);
    DECLARE @StoreId INT, @open TIME(0), @close TIME(0), @cutoff TIME(0), @lead SMALLINT, @adv TINYINT, @cap SMALLINT,
            @radius DECIMAL(4,1), @freeFrom DECIMAL(12,0), @zoneFee DECIMAL(12,0), @group VARCHAR(10) = 'new',
            @plChannel VARCHAR(10);

    SELECT TOP (1) @StoreId = StoreId, @open = OpenTime, @close = CloseTime, @cutoff = SameDayCutoff, @lead = MinLeadMinutes,
           @adv = MaxAdvanceDays, @cap = SlotCapacity, @radius = ServiceRadiusKm, @freeFrom = FreeShipFrom
    FROM dbo.Stores WHERE Status = 'active' ORDER BY StoreId;
    IF @StoreId IS NULL THROW 51200, N'Cửa hàng đang tạm ngưng nhận đơn.', 1;

    /* --- 1. kênh, người đặt, người nhận --- */
    SET @ReceiverPhone = REPLACE(@ReceiverPhone, ' ', '');
    IF @Channel <> 'web' OR @Channel IS NULL THROW 51213, N'Chỉ hỗ trợ đặt hàng qua website.', 1;
    IF LTRIM(RTRIM(ISNULL(@ReceiverName, ''))) = '' THROW 51201, N'Vui lòng nhập họ tên người nhận.', 1;
    IF @ReceiverPhone IS NULL OR @ReceiverPhone LIKE '%[^0-9]%' OR LEN(@ReceiverPhone) <> 10 OR LEFT(@ReceiverPhone, 1) <> '0'
        THROW 51202, N'Số điện thoại người nhận không hợp lệ (10 chữ số, bắt đầu bằng 0).', 1;
    IF @CustomerId IS NOT NULL
    BEGIN
        SELECT @group = CustomerGroup FROM dbo.Customers WHERE CustomerId = @CustomerId;
        IF @@ROWCOUNT = 0 THROW 51204, N'Không tìm thấy khách hàng.', 1;
    END
    SET @plChannel = 'web';

    /* --- 2. giỏ hàng --- */
    IF NOT EXISTS (SELECT 1 FROM @Items) THROW 51205, N'Giỏ hàng đang trống.', 1;
    SELECT TOP (1) @m = CONCAT(N'Sản phẩm "', ISNULL(p.ProductName, CONCAT('#', i.ProductId)), N'" hiện không bán.')
    FROM @Items i LEFT JOIN dbo.Products p ON p.ProductId = i.ProductId
    WHERE p.ProductId IS NULL OR p.Status <> 'selling';
    IF @@ROWCOUNT > 0 THROW 51206, @m, 1;
    IF EXISTS (SELECT 1 FROM @Items WHERE Quantity NOT BETWEEN 1 AND 99) THROW 51207, N'Số lượng mỗi dòng phải từ 1 đến 99.', 1;
    SELECT TOP (1) @m = CONCAT(N'Quy cách của "', p.ProductName, N'" không hợp lệ.')
    FROM @Items i JOIN dbo.Products p ON p.ProductId = i.ProductId
    LEFT JOIN dbo.ProductOptions o ON o.OptionId = i.OptionId AND o.ProductId = i.ProductId AND o.IsActive = 1
    WHERE (p.ProductType = 'cut' AND o.OptionId IS NULL) OR (p.ProductType <> 'cut' AND i.OptionId IS NOT NULL);
    IF @@ROWCOUNT > 0 THROW 51208, @m, 1;
    IF EXISTS (SELECT 1 FROM @Items i JOIN dbo.Products p ON p.ProductId = i.ProductId WHERE i.DealPct IS NOT NULL AND p.ProductType = 'combo')
        THROW 51209, N'Set / combo không bán theo giá tốt cận hạn.', 1;

    /* --- 3. hình thức nhận hàng & khu vực --- */
    IF @Fulfillment = 'delivery'
    BEGIN
        IF LTRIM(RTRIM(ISNULL(@AddressText, ''))) = '' THROW 51210, N'Vui lòng nhập địa chỉ giao hàng.', 1;
        SELECT @zoneFee = Fee FROM dbo.DeliveryZones WHERE ZoneId = @ZoneId AND StoreId = @StoreId AND IsActive = 1;
        IF @zoneFee IS NULL THROW 51211, N'Khu vực này cửa hàng chưa giao tới.', 1;
        IF @DistanceKm > @radius
        BEGIN
            SET @m = CONCAT(N'Địa chỉ cách cửa hàng ', @DistanceKm, N' km, vượt bán kính giao ', @radius, N' km.');
            THROW 51212, @m, 1;
        END
    END
    ELSE IF @Fulfillment = 'pickup'
        SELECT @AddressText = NULL, @ZoneId = NULL, @DistanceKm = NULL, @zoneFee = 0;
    ELSE THROW 51210, N'Hình thức nhận hàng phải là giao tận nơi hoặc nhận tại cửa hàng.', 1;

    /* --- 4. khung giờ (BR-31, BR-33) --- */
    IF @SlotStart IS NULL OR @SlotEnd IS NULL OR @SlotEnd <= @SlotStart OR @SlotStart < @open OR @SlotEnd > @close
    BEGIN
        SET @m = CONCAT(N'Khung giờ phải nằm trong giờ mở cửa ', FORMAT(CAST(@open AS DATETIME), 'HH:mm'), N' – ', FORMAT(CAST(@close AS DATETIME), 'HH:mm'), N'.');
        THROW 51214, @m, 1;
    END
    IF @SlotDate IS NULL OR @SlotDate < @today OR @SlotDate > DATEADD(DAY, @adv, @today)
    BEGIN
        SET @m = CONCAT(N'Chỉ nhận đặt hàng từ hôm nay đến ', @adv, N' ngày tới.');
        THROW 51215, @m, 1;
    END
    IF @SlotDate = @today AND CAST(@now AS TIME(0)) > @cutoff
    BEGIN
        SET @m = CONCAT(N'Đã qua giờ chốt đơn trong ngày (', FORMAT(CAST(@cutoff AS DATETIME), 'HH:mm'), N'), vui lòng chọn ngày mai.');
        THROW 51216, @m, 1;
    END
    IF @SlotDate = @today AND DATEADD(MINUTE, @lead, @now) > DATEADD(SECOND, DATEDIFF(SECOND, '00:00', @SlotStart), CAST(@SlotDate AS DATETIME2(0)))
    BEGIN
        SET @m = CONCAT(N'Cần đặt trước ít nhất ', @lead, N' phút so với giờ bắt đầu khung giao.');
        THROW 51217, @m, 1;
    END

    /* --- 5. hình thức thanh toán --- */
    IF @PaymentMethod IS NULL
       OR (@Channel = 'web' AND @PaymentMethod NOT IN ('cod', 'vietqr'))
       OR (@PaymentMethod = 'cash' AND @Fulfillment <> 'pickup')
       OR (@PaymentMethod = 'cod' AND @Fulfillment <> 'delivery')
       OR @PaymentMethod NOT IN ('cash', 'vietqr', 'bank', 'cod')
        THROW 51218, N'Hình thức thanh toán không phù hợp (COD chỉ cho đơn giao; tiền mặt chỉ khi nhận tại cửa hàng).', 1;

    /* --- 6. tính giá từng dòng --- */
    DECLARE @L TABLE (LineNum SMALLINT PRIMARY KEY, ProductId INT, OptionId INT, ProductType VARCHAR(10), CategoryId INT, ParentCat INT,
                      Quantity SMALLINT, PrepNote NVARCHAR(60), DealPct TINYINT, UnitPrice DECIMAL(12,0), OrderItemId INT NULL);
    INSERT @L (LineNum, ProductId, OptionId, ProductType, CategoryId, ParentCat, Quantity, PrepNote, DealPct, UnitPrice)
    SELECT i.LineNum, i.ProductId, i.OptionId, p.ProductType, p.CategoryId, c.ParentId, i.Quantity, NULLIF(LTRIM(RTRIM(i.PrepNote)), ''), i.DealPct,
           CASE WHEN i.DealPct IS NULL THEN lp.Price
                ELSE ROUND(lp.Price * (100 - i.DealPct) / 100.0, -3) END            -- giá tốt làm tròn nghìn
    FROM @Items i
    JOIN dbo.Products p ON p.ProductId = i.ProductId
    JOIN dbo.Categories c ON c.CategoryId = p.CategoryId
    CROSS APPLY (SELECT dbo.fn_ListPrice(i.ProductId, i.OptionId, @plChannel) AS Price) lp;

    DECLARE @sub DECIMAL(12,0) = (SELECT SUM(UnitPrice * Quantity) FROM @L);
    DECLARE @fee DECIMAL(12,0) = CASE WHEN @Fulfillment = 'pickup' OR @sub >= @freeFrom THEN 0 ELSE @zoneFee END;
    DECLARE @disc DECIMAL(12,0) = 0, @promoId INT, @promoLimit INT;

    /* --- 7. mã khuyến mãi (BR-102 → BR-110) --- */
    IF NULLIF(LTRIM(RTRIM(@CouponCode)), '') IS NOT NULL
    BEGIN
        DECLARE @pStatus VARCHAR(10), @pStart DATETIME2(0), @pEnd DATETIME2(0), @pChannels VARCHAR(30), @pGroup VARCHAR(10),
                @pPerCust INT, @pCombo BIT, @pMin DECIMAL(12,0), @pCat INT, @pVType VARCHAR(10), @pValue DECIMAL(12,0),
                @pMax DECIMAL(12,0), @base DECIMAL(12,0);
        SELECT @promoId = PromotionId, @pStatus = Status, @pStart = StartAt, @pEnd = EndAt, @pChannels = Channels, @pGroup = CustomerGroup,
               @pPerCust = PerCustomerLimit, @pCombo = RequiresCombo, @pMin = MinOrder, @pCat = ApplyCategoryId,
               @pVType = ValueType, @pValue = Value, @pMax = MaxDiscount, @promoLimit = UsageLimit
        FROM dbo.Promotions WHERE CouponCode = UPPER(LTRIM(RTRIM(@CouponCode)));

        IF @promoId IS NULL THROW 51220, N'Mã khuyến mãi không tồn tại.', 1;
        IF @pStatus <> 'running' OR @now < @pStart OR @now >= @pEnd THROW 51221, N'Mã khuyến mãi chưa bắt đầu, đã hết hạn hoặc đang tạm dừng.', 1;
        IF ',' + @pChannels + ',' NOT LIKE '%,' + @Channel + ',%' THROW 51222, N'Mã khuyến mãi không áp dụng cho kênh đặt hàng này.', 1;
        IF @pGroup IS NOT NULL AND @pGroup <> @group THROW 51223, N'Mã khuyến mãi không áp dụng cho nhóm khách hàng của bạn.', 1;
        IF @pPerCust IS NOT NULL AND (SELECT COUNT(*) FROM dbo.Orders WHERE PromotionId = @promoId AND ReceiverPhone = @ReceiverPhone AND Status <> 'cancelled') >= @pPerCust
            THROW 51224, N'Bạn đã dùng hết số lần cho phép của mã này.', 1;
        IF @pCombo = 1 AND NOT EXISTS (SELECT 1 FROM @L WHERE ProductType = 'combo') THROW 51225, N'Mã chỉ áp dụng cho đơn có set / combo.', 1;

        -- chỉ tính trên hàng giá thường (không cộng dồn với giá tốt cận hạn), đúng danh mục nếu mã giới hạn danh mục
        SELECT @base = ISNULL(SUM(UnitPrice * Quantity), 0) FROM @L
        WHERE DealPct IS NULL AND (@pCat IS NULL OR CategoryId = @pCat OR ParentCat = @pCat);
        IF @pVType <> 'freeship' AND @base = 0 THROW 51229, N'Giỏ hàng không có sản phẩm nào được áp dụng mã này.', 1;
        IF @base < @pMin
        BEGIN
            SET @m = CONCAT(N'Đơn cần tối thiểu ', FORMAT(@pMin, 'N0', 'vi-VN'), N' đ hàng giá thường để dùng mã (hiện ', FORMAT(@base, 'N0', 'vi-VN'), N' đ).');
            THROW 51226, @m, 1;
        END
        IF @pVType = 'freeship' AND @fee = 0 THROW 51227, N'Đơn đã được miễn phí giao hàng hoặc nhận tại cửa hàng — không cần mã miễn phí giao.', 1;

        SET @disc = CASE @pVType
                        WHEN 'percent'  THEN FLOOR(@base * @pValue / 100 / 1000) * 1000
                        WHEN 'fixed'    THEN CASE WHEN @pValue > @base THEN @base ELSE @pValue END
                        WHEN 'freeship' THEN @fee END;
        IF @pMax IS NOT NULL AND @disc > @pMax SET @disc = @pMax;
    END

    /* --- 8. ghi đơn trong một giao dịch --- */
    BEGIN TRY
        BEGIN TRAN;

        -- sức chứa khung giờ: khóa các đơn cùng khung để hai người đặt cùng lúc không vượt
        IF @Fulfillment = 'delivery'
           AND (SELECT COUNT(*) FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK)
                WHERE StoreId = @StoreId AND SlotDate = @SlotDate AND SlotStart = @SlotStart AND Fulfillment = 'delivery' AND Status <> 'cancelled') >= @cap
            THROW 51230, N'Khung giờ này đã đủ đơn, vui lòng chọn khung khác.', 1;

        -- lượt dùng mã: tăng có điều kiện → hết lượt thì không tăng được
        IF @promoId IS NOT NULL
        BEGIN
            UPDATE dbo.Promotions SET UsedCount = UsedCount + 1
            WHERE PromotionId = @promoId AND (UsageLimit IS NULL OR UsedCount < UsageLimit);
            IF @@ROWCOUNT = 0 THROW 51228, N'Mã khuyến mãi đã hết lượt sử dụng.', 1;
        END

        -- mã đơn: DH + yyMMdd + số thứ tự 3 chữ số trong ngày (BR-21)
        DECLARE @prefix VARCHAR(10) = 'DH' + FORMAT(@today, 'yyMMdd'), @seq INT;
        SELECT @seq = ISNULL(MAX(CAST(RIGHT(OrderCode, 3) AS INT)), 0) + 1
        FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK) WHERE OrderCode LIKE @prefix + '___';
        SET @OrderCode = @prefix + RIGHT('00' + CAST(@seq AS VARCHAR(3)), 3);

        INSERT dbo.Orders (OrderCode, StoreId, Channel, CustomerId, ReceiverName, ReceiverPhone, Fulfillment, AddressText, ZoneId, DistanceKm, Status,
                           SlotDate, SlotStart, SlotEnd, PaymentMethod, PaymentStatus, DeliveryStatus, Subtotal, ShippingFee, Discount,
                           PromotionId, CustomerNote, CreatedBy)
        VALUES (@OrderCode, @StoreId, @Channel, @CustomerId, LTRIM(RTRIM(@ReceiverName)), @ReceiverPhone, @Fulfillment, @AddressText, @ZoneId, @DistanceKm,
                CASE WHEN @PaymentMethod IN ('vietqr', 'bank') THEN 'pay_pending' ELSE 'new' END,
                @SlotDate, @SlotStart, @SlotEnd, @PaymentMethod,
                CASE @PaymentMethod WHEN 'cod' THEN 'cod_pending' ELSE 'unpaid' END,
                CASE WHEN @Fulfillment = 'delivery' THEN 'unassigned' ELSE 'none' END,
                @sub, @fee, @disc, @promoId, @CustomerNote, CASE WHEN @Channel = 'web' THEN NULL ELSE @CreatedBy END);
        SET @OrderId = SCOPE_IDENTITY();

        DECLARE @ids TABLE (OrderItemId INT, LineNum SMALLINT);
        INSERT dbo.OrderItems (OrderId, LineNum, ProductId, OptionId, PrepNote, Quantity, UnitPrice, DealPct)
        OUTPUT inserted.OrderItemId, inserted.LineNum INTO @ids
        SELECT @OrderId, LineNum, ProductId, OptionId, PrepNote, Quantity, UnitPrice, DealPct FROM @L;
        UPDATE l SET OrderItemId = i.OrderItemId FROM @L l JOIN @ids i ON i.LineNum = l.LineNum;

        -- nhu cầu kho theo đơn vị tồn: thịt cắt = gram, đóng sẵn = cái, combo = bung ra thành phần
        DECLARE @need TABLE (Seq INT IDENTITY, OrderItemId INT, ProductId INT, DealPct TINYINT, Qty INT);
        INSERT @need (OrderItemId, ProductId, DealPct, Qty)
        SELECT l.OrderItemId, l.ProductId, ISNULL(l.DealPct, 0), CASE WHEN l.ProductType = 'cut' THEN o.Grams * l.Quantity ELSE l.Quantity END
        FROM @L l LEFT JOIN dbo.ProductOptions o ON o.OptionId = l.OptionId
        WHERE l.ProductType <> 'combo'
        UNION ALL
        SELECT l.OrderItemId, cc.ComponentId, 0, ISNULL(cc.Grams, cc.Qty) * l.Quantity
        FROM @L l JOIN dbo.ComboComponents cc ON cc.ComboId = l.ProductId
        WHERE l.ProductType = 'combo';

        DECLARE @i INT = 1, @n INT = (SELECT COUNT(*) FROM @need), @item INT, @prod INT, @pct TINYINT, @qty INT, @got INT;
        DECLARE @alloc TABLE (BatchId INT, Take INT);
        WHILE @i <= @n
        BEGIN
            SELECT @item = OrderItemId, @prod = ProductId, @pct = DealPct, @qty = Qty FROM @need WHERE Seq = @i;
            DELETE @alloc;
            -- FEFO: lần nhập hết hạn sớm nhất trước; chỉ lấy lần nhập đúng mức giảm (0 = giá thường)
            WITH c AS (
                SELECT b.BatchId, b.RemainingQty,
                       SUM(b.RemainingQty) OVER (ORDER BY b.ExpiryDate, b.ReceivedAt, b.BatchId ROWS UNBOUNDED PRECEDING) AS Cum
                FROM dbo.StockBatches b WITH (UPDLOCK, HOLDLOCK)
                JOIN dbo.vw_BatchStatus v ON v.BatchId = b.BatchId
                WHERE b.ProductId = @prod AND v.BatchState IN ('regular', 'deal') AND v.DealPct = @pct
            )
            INSERT @alloc (BatchId, Take)
            SELECT BatchId, CASE WHEN Cum <= @qty THEN RemainingQty ELSE @qty - (Cum - RemainingQty) END
            FROM c WHERE Cum - RemainingQty < @qty;

            SELECT @got = ISNULL(SUM(Take), 0) FROM @alloc;
            IF @got < @qty
            BEGIN
                SELECT @m = CONCAT(N'Không đủ hàng "', ProductName, N'"', CASE WHEN @pct > 0 THEN CONCAT(N' giá tốt -', @pct, '%') ELSE '' END,
                                   N': cần ', @qty, CASE ProductType WHEN 'cut' THEN ' g' ELSE '' END,
                                   N', còn ', @got, CASE ProductType WHEN 'cut' THEN ' g' ELSE '' END, N'.')
                FROM dbo.Products WHERE ProductId = @prod;
                THROW 51231, @m, 1;
            END
            UPDATE b SET RemainingQty = b.RemainingQty - a.Take FROM dbo.StockBatches b JOIN @alloc a ON a.BatchId = b.BatchId;
            INSERT dbo.StockMovements (ProductId, BatchId, OrderItemId, MoveType, Quantity, CreatedBy)
            SELECT @prod, BatchId, @item, 'order', -Take, @CreatedBy FROM @alloc;
            SET @i += 1;
        END

        -- Thông báo đơn website mới cho Chủ tiệm & Nhân viên (LinkUrl dùng OrderCode)
        INSERT dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        SELECT StaffId,
               'order_new',
               CONCAT(N'Đơn website mới ', @OrderCode),
               CONCAT(@ReceiverName, N' · ', CASE WHEN @Fulfillment = 'delivery' THEN N'Giao tận nơi' ELSE N'Nhận tại tiệm' END, N' · ', FORMAT(@sub + @fee - @disc, 'N0', 'vi-VN'), N' ₫'),
               CONCAT('/app/orders/', @OrderCode)
        FROM dbo.StaffAccounts
        WHERE Status = 'active' AND RoleCode IN ('owner', 'staff')
          AND @PaymentMethod NOT IN ('vietqr', 'bank');

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        SELECT @OrderId = NULL, @OrderCode = NULL;
        THROW;
    END CATCH

    IF @Quiet = 0
        SELECT OrderId, OrderCode, Subtotal, ShippingFee, Discount, Total, PaymentStatus FROM dbo.Orders WHERE OrderId = @OrderId;
END
GO

/* ===================================== 513xx XỬ LÝ ĐƠN ===================================== */

-- Dùng chung: tạo yêu cầu hoàn tiền tự động (chờ Chủ tiệm duyệt) cho phần khách đã trả mà chưa hoàn.
CREATE OR ALTER PROCEDURE dbo.sp__AutoRefund @OrderId INT, @RequestedBy INT, @Reason NVARCHAR(60), @Amount DECIMAL(12,0) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @payId INT, @method VARCHAR(10), @room DECIMAL(12,0);
    IF @RequestedBy IS NULL
        SELECT TOP (1) @RequestedBy = StaffId FROM dbo.StaffAccounts WHERE RoleCode = 'owner' AND Status = 'active' ORDER BY StaffId;
    -- giao dịch thành công gần nhất còn hoàn được
    SELECT TOP (1) @payId = p.PaymentId, @method = p.Method, @room = p.Amount - ISNULL(r.Used, 0)
    FROM dbo.Payments p
    OUTER APPLY (SELECT SUM(Amount) AS Used FROM dbo.Refunds WHERE PaymentId = p.PaymentId AND Status IN ('pending', 'done')) r
    WHERE p.OrderId = @OrderId AND p.Kind = 'charge' AND p.Status = 'success' AND p.Amount - ISNULL(r.Used, 0) > 0
    ORDER BY p.CreatedAt DESC, p.PaymentId DESC;
    IF @payId IS NULL RETURN;
    IF @Amount IS NULL OR @Amount > @room SET @Amount = @room;
    INSERT dbo.Refunds (OrderId, PaymentId, RefundType, Amount, Method, Reason, RequestedBy)
    SELECT @OrderId, @payId, CASE WHEN @Amount = p.Amount THEN 'full' ELSE 'partial' END, @Amount, @method, @Reason, @RequestedBy
    FROM dbo.Payments p WHERE p.PaymentId = @payId;
END
GO

-- Dùng chung: kiểm tra đơn + người thao tác cho các bước xử lý đơn.
CREATE OR ALTER PROCEDURE dbo.sp__CheckOrderStep
    @OrderId INT, @ActorId INT, @Roles VARCHAR(50), @Expect VARCHAR(12), @ErrNo INT, @RowVer BINARY(8) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @status VARCHAR(12), @rv BINARY(8), @m NVARCHAR(400);
    IF ',' + @Roles + ',' NOT LIKE '%,' + ISNULL(dbo.fn_ActorRole(@ActorId), '?') + ',%'
        THROW 51001, N'Bạn không có quyền thực hiện thao tác này.', 1;
    SELECT @status = Status, @rv = RowVer FROM dbo.Orders WHERE OrderId = @OrderId;
    IF @status IS NULL THROW 51300, N'Không tìm thấy đơn hàng.', 1;
    IF @RowVer IS NOT NULL AND @RowVer <> @rv THROW 51301, N'Đơn vừa được người khác cập nhật, vui lòng tải lại trang.', 1;
    IF @status <> @Expect
    BEGIN
        SET @m = CONCAT(N'Thao tác không hợp lệ với đơn đang ở trạng thái "', @status, N'".');
        THROW @ErrNo, @m, 1;
    END
END
GO

-- UC44 Xác nhận & chuẩn bị hàng: Staff chuyển thẳng new → preparing trong một thao tác.
CREATE OR ALTER PROCEDURE dbo.sp_Order_Confirm @OrderId INT, @ActorId INT, @RowVer BINARY(8) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.sp__CheckOrderStep @OrderId, @ActorId, 'staff', 'new', 51302, @RowVer;
    UPDATE dbo.Orders SET Status = 'preparing', ConfirmedBy = @ActorId, ConfirmedAt = SYSDATETIME()
    WHERE OrderId = @OrderId AND Status = 'new';
    IF @@ROWCOUNT = 0 THROW 51302, N'Đơn vừa được người khác xử lý.', 1;
END
GO

-- Tương thích dữ liệu/script cũ: sau UC44 đơn đã ở preparing nên lời gọi này chỉ kiểm tra quyền/trạng thái.
CREATE OR ALTER PROCEDURE dbo.sp_Order_StartPicking @OrderId INT, @ActorId INT
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.sp__CheckOrderStep @OrderId, @ActorId, 'staff', 'preparing', 51303;
END
GO

-- UC45 Soạn hàng — đánh dấu đã soạn một dòng (chỉ Staff).
CREATE OR ALTER PROCEDURE dbo.sp_Order_MarkItemPicked @OrderItemId INT, @ActorId INT, @Picked BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @orderId INT = (SELECT OrderId FROM dbo.OrderItems WHERE OrderItemId = @OrderItemId);
    IF @orderId IS NULL THROW 51300, N'Không tìm thấy dòng đơn.', 1;
    EXEC dbo.sp__CheckOrderStep @orderId, @ActorId, 'staff', 'preparing', 51304;
    UPDATE dbo.OrderItems SET IsPicked = @Picked WHERE OrderItemId = @OrderItemId;
END
GO

-- UC45 Soạn hàng — hoàn tất (chỉ Staff): mọi dòng đã soạn; đơn trả trước phải nhận đủ tiền; tự báo thông báo cho Manager điều phối giao.
CREATE OR ALTER PROCEDURE dbo.sp_Order_MarkReady @OrderId INT, @ActorId INT, @PackingNote NVARCHAR(300) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @left INT, @m NVARCHAR(400), @code VARCHAR(20), @fulfill VARCHAR(10), @receiver NVARCHAR(120), @staffName NVARCHAR(100);
    EXEC dbo.sp__CheckOrderStep @OrderId, @ActorId, 'staff', 'preparing', 51303;
    SELECT @left = COUNT(*) FROM dbo.OrderItems WHERE OrderId = @OrderId AND IsPicked = 0 AND IsRemoved = 0;
    IF @left > 0
    BEGIN
        SET @m = CONCAT(N'Còn ', @left, N' dòng chưa soạn xong.');
        THROW 51305, @m, 1;
    END
    IF EXISTS (SELECT 1 FROM dbo.Orders WHERE OrderId = @OrderId AND PaymentMethod IN ('vietqr', 'bank') AND PaidAmount < Total)
        THROW 51306, N'Đơn thanh toán trước chưa nhận đủ tiền — chưa thể bàn giao.', 1;

    SELECT @code = OrderCode, @fulfill = Fulfillment, @receiver = ReceiverName FROM dbo.Orders WHERE OrderId = @OrderId;
    SELECT @staffName = FullName FROM dbo.StaffAccounts WHERE StaffId = @ActorId;

    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.Orders
        SET Status = 'ready', ReadyAt = SYSDATETIME(), PackingNote = ISNULL(@PackingNote, PackingNote)
        WHERE OrderId = @OrderId;

        INSERT dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        SELECT StaffId,
               CASE WHEN @fulfill = 'delivery' THEN 'delivery' ELSE 'order_new' END,
               CASE WHEN @fulfill = 'delivery'
                    THEN CONCAT(N'Đơn ', @code, N' đã chuẩn bị xong — chờ điều phối')
                    ELSE CONCAT(N'Đơn ', @code, N' đã chuẩn bị xong — chờ khách nhận') END,
               CONCAT(ISNULL(@staffName, N'Staff'), N' đã chuẩn bị xong cho khách ', @receiver),
               CASE WHEN @fulfill = 'delivery' THEN '/app/dispatch' ELSE CONCAT('/app/orders/', @code) END
        FROM dbo.StaffAccounts
        WHERE Status = 'active' AND RoleCode = 'owner';

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- Khách nhận tại cửa hàng (chỉ Staff bấm "Khách đã nhận hàng"): ready → completed; trả tiền mặt tại quầy phải đủ số còn lại.
CREATE OR ALTER PROCEDURE dbo.sp_Order_CompletePickup @OrderId INT, @ActorId INT, @CashReceived DECIMAL(12,0) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @due DECIMAL(12,0), @method VARCHAR(10), @code VARCHAR(20), @receiver NVARCHAR(120), @m NVARCHAR(400);
    EXEC dbo.sp__CheckOrderStep @OrderId, @ActorId, 'staff', 'ready', 51307;
    SELECT @due = Total - PaidAmount, @method = PaymentMethod, @code = OrderCode, @receiver = ReceiverName
    FROM dbo.Orders WHERE OrderId = @OrderId AND Fulfillment = 'pickup';
    IF @method IS NULL THROW 51307, N'Đơn giao tận nơi — hoàn tất qua shipper.', 1;
    IF @method = 'cash' AND @due > 0 AND ISNULL(@CashReceived, 0) < @due
    BEGIN
        SET @m = CONCAT(N'Khách cần trả ', FORMAT(@due, 'N0', 'vi-VN'), N' đ, số tiền nhận chưa đủ.');
        THROW 51308, @m, 1;
    END
    BEGIN TRY
        BEGIN TRAN;
        IF @method = 'cash' AND @due > 0
        BEGIN
            INSERT dbo.Payments (Kind, OrderId, Method, Amount, Status) VALUES ('charge', @OrderId, 'cash', @due, 'success');
            UPDATE dbo.Orders SET PaidAmount = PaidAmount + @due, PaymentStatus = 'paid' WHERE OrderId = @OrderId;
        END
        UPDATE dbo.Orders SET Status = 'completed', CompletedAt = SYSDATETIME() WHERE OrderId = @OrderId;

        INSERT dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        SELECT StaffId, 'order_new', CONCAT(N'Hoàn tất nhận tại tiệm: ', @code),
               CONCAT(N'Khách ', @receiver, N' đã nhận hàng tại cửa hàng'), CONCAT('/app/orders/', @code)
        FROM dbo.StaffAccounts WHERE Status = 'active' AND RoleCode = 'owner';

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- UC46 (Chủ tiệm) / UC19 (khách, đơn chờ thanh toán hoặc mới, xác minh bằng SĐT) Hủy đơn.
-- Trả hàng về đúng lần nhập đã lấy, hoàn lượt dùng mã, đóng lần giao đang mở, tạo yêu cầu hoàn tiền nếu khách đã trả (BR-72).
CREATE OR ALTER PROCEDURE dbo.sp_Order_Cancel
    @OrderId INT, @ActorId INT = NULL, @CustomerPhone VARCHAR(20) = NULL, @Reason NVARCHAR(100), @Note NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @status VARCHAR(12), @phone VARCHAR(11), @promo INT, @paid DECIMAL(12,0), @by NVARCHAR(120);
    IF @ActorId IS NULL AND @CustomerPhone IS NULL THROW 51310, N'Thiếu thông tin người hủy đơn.', 1;
    IF @ActorId IS NOT NULL AND ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner'
        THROW 51001, N'Chỉ Chủ tiệm mới được hủy đơn.', 1;
    SELECT @status = Status, @phone = ReceiverPhone, @promo = PromotionId, @paid = PaidAmount - RefundedAmount
    FROM dbo.Orders WHERE OrderId = @OrderId;
    IF @status IS NULL THROW 51300, N'Không tìm thấy đơn hàng.', 1;
    IF @ActorId IS NULL AND REPLACE(@CustomerPhone, ' ', '') <> @phone THROW 51311, N'Số điện thoại không khớp với đơn hàng.', 1;
    IF LTRIM(RTRIM(ISNULL(@Reason, ''))) = '' THROW 51313, N'Vui lòng chọn lý do hủy.', 1;
    IF @Reason = N'Khác' AND LTRIM(RTRIM(ISNULL(@Note, ''))) = '' THROW 51314, N'Lý do "Khác" cần ghi rõ nội dung.', 1;
    IF @status IN ('completed', 'cancelled', 'returned') THROW 51315, N'Đơn đã kết thúc, không thể hủy.', 1;
    IF @status = 'delivering' THROW 51316, N'Shipper đang giao đơn này, không thể hủy lúc này.', 1;
    IF @ActorId IS NULL AND @status NOT IN ('pay_pending', 'new')
        THROW 51312, N'Cửa hàng đã xác nhận đơn — vui lòng gọi cửa hàng để được hỗ trợ hủy.', 1;
    SET @by = CASE WHEN @ActorId IS NULL THEN N'Khách hàng' ELSE (SELECT FullName FROM dbo.StaffAccounts WHERE StaffId = @ActorId) END;

    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.Orders
        SET Status = 'cancelled', CancelledAt = SYSDATETIME(), CancelledBy = @by,
            CancelReason = CASE WHEN @Note IS NULL THEN @Reason ELSE CONCAT(@Reason, N': ', @Note) END,
            DeliveryStatus = CASE WHEN DeliveryStatus = 'assigned' THEN 'unassigned' ELSE DeliveryStatus END,
            ShipperId = CASE WHEN DeliveryStatus = 'assigned' THEN NULL ELSE ShipperId END
        WHERE OrderId = @OrderId AND Status = @status;
        IF @@ROWCOUNT = 0 THROW 51301, N'Đơn vừa được người khác cập nhật, vui lòng tải lại trang.', 1;

        UPDATE dbo.DeliveryAttempts SET Result = 'cancelled', FinishedAt = SYSDATETIME()
        WHERE OrderId = @OrderId AND Result = 'in_progress';

        -- trả hàng: phần đã lấy (order) trừ phần đã trả (return), theo từng dòng × lần nhập; bỏ qua lần nhập đã hủy
        DECLARE @ret TABLE (OrderItemId INT, BatchId INT, ProductId INT, Qty INT);
        INSERT @ret
        SELECT m.OrderItemId, m.BatchId, m.ProductId, -SUM(m.Quantity)
        FROM dbo.StockMovements m JOIN dbo.OrderItems i ON i.OrderItemId = m.OrderItemId
        JOIN dbo.StockBatches b ON b.BatchId = m.BatchId AND b.Status = 'active'
        WHERE i.OrderId = @OrderId AND m.MoveType IN ('order', 'return')
        GROUP BY m.OrderItemId, m.BatchId, m.ProductId
        HAVING -SUM(m.Quantity) > 0;
        UPDATE b SET RemainingQty = b.RemainingQty + r.Qty FROM dbo.StockBatches b JOIN @ret r ON r.BatchId = b.BatchId;
        INSERT dbo.StockMovements (ProductId, BatchId, OrderItemId, MoveType, Quantity, Reason, CreatedBy)
        SELECT ProductId, BatchId, OrderItemId, 'return', Qty, N'Hủy đơn', @ActorId FROM @ret;

        IF @promo IS NOT NULL UPDATE dbo.Promotions SET UsedCount = UsedCount - 1 WHERE PromotionId = @promo AND UsedCount > 0;
        IF @paid > 0 EXEC dbo.sp__AutoRefund @OrderId, @ActorId, N'Hủy đơn';
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

/* ===================================== 514xx GIAO HÀNG & COD ===================================== */

-- UC48 Phân công shipper / UC47 Giao lại đơn thất bại. Đổi shipper chỉ khi chưa lấy hàng.
-- Mỗi lần phân công là một lần giao mới; tối đa 2 lần giao thất bại (BR-73, BR-81).
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Assign @OrderId INT, @ShipperId INT, @ActorId INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @status VARCHAR(12), @dstatus VARCHAR(12), @fulfill VARCHAR(10), @cur INT, @fails INT, @m NVARCHAR(400);
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, N'Chỉ Chủ tiệm mới phân công shipper.', 1;
    SELECT @status = Status, @dstatus = DeliveryStatus, @fulfill = Fulfillment, @cur = ShipperId FROM dbo.Orders WHERE OrderId = @OrderId;
    IF @status IS NULL THROW 51300, N'Không tìm thấy đơn hàng.', 1;
    IF @fulfill = 'pickup' THROW 51400, N'Đơn nhận tại cửa hàng, không cần giao.', 1;
    IF @dstatus IN ('picked', 'delivering') THROW 51402, N'Shipper đã nhận hàng đi giao, không thể đổi người giao.', 1;
    IF NOT (@status = 'ready' OR @status = 'failed')
    BEGIN
        SET @m = CONCAT(N'Đơn chưa được Staff chuẩn bị xong (trạng thái "', @status, N'").');
        THROW 51401, @m, 1;
    END
    SELECT @fails = COUNT(*) FROM dbo.DeliveryAttempts WHERE OrderId = @OrderId AND Result = 'failed';
    IF @fails >= 2 THROW 51403, N'Đơn đã giao thất bại 2 lần — liên hệ khách để hủy hoặc chuyển nhận tại cửa hàng.', 1;
    IF ISNULL(dbo.fn_ActorRole(@ShipperId), '') <> 'shipper' THROW 51404, N'Người được chọn không phải shipper đang làm việc.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.StaffAccounts WHERE StaffId = @ShipperId AND IsOnDuty = 1) THROW 51405, N'Shipper đang tắt nhận đơn.', 1;
    IF @dstatus = 'assigned' AND @cur = @ShipperId THROW 51406, N'Đơn đã được phân công cho shipper này.', 1;

    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.DeliveryAttempts SET Result = 'cancelled', FinishedAt = SYSDATETIME()
        WHERE OrderId = @OrderId AND Result = 'in_progress';
        INSERT dbo.DeliveryAttempts (OrderId, AttemptNo, ShipperId, AssignedBy)
        SELECT @OrderId, ISNULL(MAX(AttemptNo), 0) + 1, @ShipperId, @ActorId FROM dbo.DeliveryAttempts WITH (UPDLOCK, HOLDLOCK) WHERE OrderId = @OrderId;
        UPDATE dbo.Orders SET ShipperId = @ShipperId, DeliveryStatus = 'assigned', Status = 'ready' WHERE OrderId = @OrderId;
        INSERT dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        SELECT @ShipperId, 'delivery', CONCAT(N'Đơn mới cần giao: ', OrderCode), CONCAT(ReceiverName, N' · ', AddressText), CONCAT('/shipper/orders/', OrderCode)
        FROM dbo.Orders WHERE OrderId = @OrderId;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- Manager bỏ phân công khi shipper chưa nhận hàng đi giao.
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Unassign @OrderId INT, @ActorId INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @dstatus VARCHAR(12);
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, N'Chỉ Chủ tiệm mới được bỏ phân công shipper.', 1;
    SELECT @dstatus = DeliveryStatus FROM dbo.Orders WHERE OrderId = @OrderId;
    IF @dstatus IS NULL THROW 51300, N'Không tìm thấy đơn hàng.', 1;
    IF @dstatus <> 'assigned' THROW 51402, N'Chỉ bỏ phân công được khi shipper chưa nhận hàng đi giao.', 1;

    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.DeliveryAttempts SET Result = 'cancelled', FinishedAt = SYSDATETIME()
        WHERE OrderId = @OrderId AND Result = 'in_progress';
        UPDATE dbo.Orders SET ShipperId = NULL, DeliveryStatus = 'unassigned' WHERE OrderId = @OrderId;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- Dùng chung: lần giao đang mở của shipper cho đơn này.
CREATE OR ALTER FUNCTION dbo.fn_OpenAttempt (@OrderId INT, @ShipperId INT)
RETURNS INT
AS
BEGIN
    RETURN (SELECT AttemptId FROM dbo.DeliveryAttempts WHERE OrderId = @OrderId AND ShipperId = @ShipperId AND Result = 'in_progress');
END
GO

-- UC49 Shipper lấy hàng tại cửa hàng (giữ tương thích).
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Pickup @OrderId INT, @ShipperId INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @a INT = dbo.fn_OpenAttempt(@OrderId, @ShipperId);
    IF @a IS NULL THROW 51410, N'Đơn này không được phân công cho bạn.', 1;
    IF EXISTS (SELECT 1 FROM dbo.DeliveryAttempts WHERE AttemptId = @a AND PickedAt IS NOT NULL) THROW 51411, N'Bạn đã lấy hàng đơn này rồi.', 1;
    BEGIN TRAN;
    UPDATE dbo.DeliveryAttempts SET PickedAt = SYSDATETIME() WHERE AttemptId = @a;
    UPDATE dbo.Orders SET Status = 'delivering', DeliveryStatus = 'picked' WHERE OrderId = @OrderId;
    COMMIT;
END
GO

-- UC49 Shipper Chạm 1: Nhận hàng & bắt đầu đi giao (gộp gọn 1 chạm từ assigned -> delivering).
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Start @OrderId INT, @ShipperId INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @a INT = dbo.fn_OpenAttempt(@OrderId, @ShipperId), @assignedAt DATETIME2(0), @now DATETIME2(0) = SYSDATETIME();
    IF @a IS NULL THROW 51410, N'Đơn này không được phân công cho bạn.', 1;
    IF EXISTS (SELECT 1 FROM dbo.DeliveryAttempts WHERE AttemptId = @a AND StartedAt IS NOT NULL)
        THROW 51411, N'Đơn đang được giao rồi.', 1;
    SELECT @assignedAt = AssignedAt FROM dbo.DeliveryAttempts WHERE AttemptId = @a;
    IF @now < @assignedAt SET @now = @assignedAt;

    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.DeliveryAttempts
        SET PickedAt = ISNULL(PickedAt, @now),
            StartedAt = @now
        WHERE AttemptId = @a;

        UPDATE dbo.Orders
        SET Status = 'delivering',
            DeliveryStatus = 'delivering'
        WHERE OrderId = @OrderId;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- UC51 Shipper Chạm 2 — Xác nhận giao thành công: bắt buộc ảnh bằng chứng; đơn COD phải chọn cách khách trả và xác nhận đã thu đủ (BR-82, BR-84).
-- Tiền mặt → shipper giữ, chờ nộp (PaymentStatus vẫn cod_pending); chuyển khoản → ghi giao dịch, đơn đã thanh toán. Báo thông báo cho Manager.
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Complete
    @OrderId INT, @ShipperId INT, @ProofPhotoUrl VARCHAR(300), @CodMethod VARCHAR(10) = NULL, @CodConfirmed BIT = 0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @a INT = dbo.fn_OpenAttempt(@OrderId, @ShipperId), @due DECIMAL(12,0), @method VARCHAR(10),
            @code VARCHAR(20), @shipperName NVARCHAR(100), @m NVARCHAR(400);
    IF @a IS NULL THROW 51410, N'Đơn này không được phân công cho bạn.', 1;
    IF EXISTS (SELECT 1 FROM dbo.DeliveryAttempts WHERE AttemptId = @a AND StartedAt IS NULL) THROW 51413, N'Chưa bắt đầu giao đơn này.', 1;
    IF LTRIM(RTRIM(ISNULL(@ProofPhotoUrl, ''))) = '' THROW 51414, N'Cần chụp ảnh bằng chứng giao hàng.', 1;
    SELECT @due = Total - PaidAmount, @method = PaymentMethod, @code = OrderCode FROM dbo.Orders WHERE OrderId = @OrderId;
    SELECT @shipperName = FullName FROM dbo.StaffAccounts WHERE StaffId = @ShipperId;
    IF @method = 'cod' AND @due > 0
    BEGIN
        IF ISNULL(@CodMethod, '') NOT IN ('cash', 'transfer') THROW 51415, N'Chọn cách khách trả tiền: tiền mặt hoặc chuyển khoản.', 1;
        IF @CodConfirmed = 0
        BEGIN
            SET @m = CONCAT(N'Xác nhận đã thu đủ ', FORMAT(@due, 'N0', 'vi-VN'), N' đ trước khi hoàn tất.');
            THROW 51416, @m, 1;
        END
    END
    ELSE SET @CodMethod = NULL;

    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.DeliveryAttempts
        SET Result = 'delivered', FinishedAt = SYSDATETIME(), ProofPhotoUrl = @ProofPhotoUrl, CodMethod = @CodMethod,
            CodAmount = CASE WHEN @CodMethod = 'cash' THEN @due ELSE 0 END
        WHERE AttemptId = @a;
        IF @CodMethod IS NOT NULL
        BEGIN
            INSERT dbo.Payments (Kind, OrderId, Method, Amount, Status)
            VALUES ('charge', @OrderId, CASE @CodMethod WHEN 'cash' THEN 'cash' ELSE 'bank' END, @due, 'success');
            UPDATE dbo.Orders SET PaidAmount = PaidAmount + @due,
                                  PaymentStatus = CASE WHEN @CodMethod = 'cash' THEN 'cod_pending' ELSE 'paid' END
            WHERE OrderId = @OrderId;
        END
        UPDATE dbo.Orders SET Status = 'completed', CompletedAt = SYSDATETIME(), DeliveryStatus = 'delivered' WHERE OrderId = @OrderId;

        INSERT dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        SELECT StaffId,
               'delivery',
               CONCAT(N'Giao thành công ', @code),
               CONCAT(ISNULL(@shipperName, N'Shipper'), N' đã giao hoàn tất',
                      CASE WHEN @CodMethod = 'cash' THEN CONCAT(N' · thu COD ', FORMAT(@due, 'N0', 'vi-VN'), N' ₫')
                           WHEN @CodMethod = 'transfer' THEN N' · khách chuyển khoản'
                           ELSE N'' END),
               CONCAT('/app/orders/', @code)
        FROM dbo.StaffAccounts
        WHERE Status = 'active' AND RoleCode = 'owner';

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- UC52 Báo giao không thành công: 'failed' (không liên lạc được, sai địa chỉ…) → đơn chờ giao lại;
-- 'refused' (khách từ chối nhận) → đơn hoàn về, tạo yêu cầu hoàn tiền nếu khách đã trả trước.
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Fail @OrderId INT, @ShipperId INT, @Result VARCHAR(12), @Reason NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @a INT = dbo.fn_OpenAttempt(@OrderId, @ShipperId), @paid DECIMAL(12,0);
    IF @a IS NULL THROW 51410, N'Đơn này không được phân công cho bạn.', 1;
    IF EXISTS (SELECT 1 FROM dbo.DeliveryAttempts WHERE AttemptId = @a AND PickedAt IS NULL) THROW 51412, N'Chưa nhận hàng tại cửa hàng.', 1;
    IF ISNULL(@Result, '') NOT IN ('failed', 'refused') THROW 51417, N'Kết quả phải là "giao thất bại" hoặc "khách từ chối nhận".', 1;
    IF LTRIM(RTRIM(ISNULL(@Reason, ''))) = '' THROW 51418, N'Vui lòng chọn lý do giao không thành công.', 1;
    SELECT @paid = PaidAmount - RefundedAmount FROM dbo.Orders WHERE OrderId = @OrderId;
    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.DeliveryAttempts SET Result = @Result, FailReason = @Reason, FinishedAt = SYSDATETIME() WHERE AttemptId = @a;
        UPDATE dbo.Orders SET Status = CASE @Result WHEN 'refused' THEN 'returned' ELSE 'failed' END, DeliveryStatus = 'failed'
        WHERE OrderId = @OrderId;
        IF @Result = 'refused' AND @paid > 0 EXEC dbo.sp__AutoRefund @OrderId, NULL, N'Khách từ chối nhận';
        INSERT dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        SELECT s.StaffId, 'delivery', CONCAT(N'Giao không thành công: ', o.OrderCode), @Reason,
               CASE WHEN @Result = 'failed' THEN '/app/dispatch' ELSE CONCAT('/app/orders/', o.OrderCode) END
        FROM dbo.StaffAccounts s CROSS JOIN dbo.Orders o WHERE o.OrderId = @OrderId AND s.RoleCode = 'owner' AND s.Status = 'active';
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- UC53 Shipper nộp COD: gom mọi đơn đã thu tiền mặt chưa nộp vào một biên bản chờ xác nhận.
CREATE OR ALTER PROCEDURE dbo.sp_Cod_Submit @ShipperId INT, @HandoverId INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @sum DECIMAL(12,0);
    IF ISNULL(dbo.fn_ActorRole(@ShipperId), '') <> 'shipper' THROW 51420, N'Chỉ shipper mới nộp tiền COD.', 1;
    IF EXISTS (SELECT 1 FROM dbo.CodHandovers WHERE ShipperId = @ShipperId AND Status = 'pending')
        THROW 51421, N'Bạn đang có biên bản nộp COD chờ cửa hàng xác nhận.', 1;
    BEGIN TRY
        BEGIN TRAN;
        DECLARE @o TABLE (OrderId INT PRIMARY KEY, Amount DECIMAL(12,0));
        INSERT @o
        SELECT o.OrderId, a.CodAmount
        FROM dbo.Orders o WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.DeliveryAttempts a ON a.OrderId = o.OrderId AND a.Result = 'delivered'
        WHERE a.ShipperId = @ShipperId AND a.CodAmount > 0 AND o.CodHandoverId IS NULL;
        SELECT @sum = SUM(Amount) FROM @o;
        IF @sum IS NULL THROW 51422, N'Không có tiền COD nào cần nộp.', 1;
        INSERT dbo.CodHandovers (ShipperId, ExpectedAmount) VALUES (@ShipperId, @sum);
        SET @HandoverId = SCOPE_IDENTITY();
        UPDATE o SET CodHandoverId = @HandoverId FROM dbo.Orders o JOIN @o x ON x.OrderId = o.OrderId;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- UC54 Chủ tiệm nhận & đối soát COD: lệch tiền bắt buộc ghi lý do (BR-85). Xác nhận xong → đơn chuyển "đã thanh toán".
CREATE OR ALTER PROCEDURE dbo.sp_Cod_Confirm @HandoverId INT, @ActorId INT, @ReceivedAmount DECIMAL(12,0), @DiffReason NVARCHAR(200) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @expected DECIMAL(12,0), @m NVARCHAR(400);
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, N'Chỉ Chủ tiệm mới xác nhận tiền COD.', 1;
    SELECT @expected = ExpectedAmount FROM dbo.CodHandovers WHERE HandoverId = @HandoverId AND Status = 'pending';
    IF @expected IS NULL THROW 51423, N'Biên bản không tồn tại hoặc đã được xác nhận.', 1;
    IF @ReceivedAmount IS NULL OR @ReceivedAmount < 0 THROW 51424, N'Số tiền nhận không hợp lệ.', 1;
    IF @ReceivedAmount <> @expected AND LTRIM(RTRIM(ISNULL(@DiffReason, ''))) = ''
    BEGIN
        SET @m = CONCAT(N'Số tiền nhận lệch ', FORMAT(@ReceivedAmount - @expected, 'N0', 'vi-VN'), N' đ so với phải nộp — bắt buộc ghi lý do.');
        THROW 51425, @m, 1;
    END
    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.CodHandovers
        SET Status = 'confirmed', ReceivedAmount = @ReceivedAmount, DiffReason = NULLIF(LTRIM(RTRIM(@DiffReason)), ''),
            ReceivedBy = @ActorId, ConfirmedAt = SYSDATETIME()
        WHERE HandoverId = @HandoverId AND Status = 'pending';
        IF @@ROWCOUNT = 0 THROW 51423, N'Biên bản vừa được người khác xác nhận.', 1;
        UPDATE dbo.Orders SET PaymentStatus = 'paid' WHERE CodHandoverId = @HandoverId AND PaymentStatus = 'cod_pending';
        IF @ReceivedAmount > 0
            INSERT dbo.Payments (Kind, HandoverId, Method, Amount, Status) VALUES ('cod_deposit', @HandoverId, 'cash', @ReceivedAmount, 'success');
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

/* ===================================== 515xx THANH TOÁN & HOÀN TIỀN ===================================== */

-- UC16 Webhook PayOS (cổng thanh toán duy nhất — khách quét VietQR do PayOS tạo).
-- Ứng dụng kiểm chữ ký (checksum) của webhook trước, rồi gọi thủ tục với:
--   @GatewayRef = data.reference (mã giao dịch ngân hàng) · @OrderCode = data.orderCode · @Amount = data.amount · @Success = (code = '00').
-- PayOS yêu cầu orderCode là SỐ: dùng phần số của mã đơn (DH261206011 → 261206011); thủ tục nhận cả hai dạng.
-- Idempotent theo GatewayRef: gửi lặp chỉ tăng DuplicateCount (BR-87). Tiền về cho đơn đã hủy / chuyển thừa → tự tạo yêu cầu hoàn.
CREATE OR ALTER PROCEDURE dbo.sp_Payment_GatewayCallback
    @GatewayRef VARCHAR(40), @OrderCode VARCHAR(20), @Amount DECIMAL(12,0), @Success BIT, @ErrorMessage NVARCHAR(200) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @orderId INT, @status VARCHAR(20), @total DECIMAL(12,0), @paid DECIMAL(12,0), @m NVARCHAR(400);
    IF LTRIM(RTRIM(ISNULL(@GatewayRef, ''))) = '' THROW 51500, N'Thiếu mã tham chiếu giao dịch của cổng thanh toán.', 1;
    SET @OrderCode = UPPER(LTRIM(RTRIM(@OrderCode)));
    IF @OrderCode LIKE '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]' SET @OrderCode = 'DH' + @OrderCode;   -- orderCode số của PayOS
    IF @OrderCode IS NULL OR @OrderCode NOT LIKE 'DH[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
        THROW 51502, N'Mã đơn (orderCode) PayOS gửi về không hợp lệ.', 1;
    IF EXISTS (SELECT 1 FROM dbo.Payments WHERE GatewayRef = @GatewayRef)
    BEGIN
        UPDATE dbo.Payments SET DuplicateCount = DuplicateCount + 1 WHERE GatewayRef = @GatewayRef;
        SELECT 'duplicate' AS Result;
        RETURN;
    END
    SELECT @orderId = OrderId, @status = Status, @total = Total, @paid = PaidAmount FROM dbo.Orders WHERE OrderCode = @OrderCode;
    IF @orderId IS NULL
    BEGIN
        SET @m = CONCAT(N'Không tìm thấy đơn hàng ', @OrderCode, N' cho giao dịch ', @GatewayRef, N'.');
        THROW 51501, @m, 1;
    END
    IF @Amount IS NULL OR @Amount <= 0 THROW 51503, N'Số tiền giao dịch không hợp lệ.', 1;

    BEGIN TRY
        BEGIN TRAN;
        IF @Success = 0
            INSERT dbo.Payments (Kind, OrderId, Method, Amount, Status, GatewayRef, ErrorMessage)
            VALUES ('charge', @orderId, 'vietqr', @Amount, 'failed', @GatewayRef, ISNULL(@ErrorMessage, N'Giao dịch thất bại'));
        ELSE
        BEGIN
            INSERT dbo.Payments (Kind, OrderId, Method, Amount, Status, GatewayRef)
            VALUES ('charge', @orderId, 'vietqr', @Amount, 'success', @GatewayRef);
            UPDATE dbo.Orders
            SET PaidAmount = PaidAmount + @Amount,
                PaymentStatus = CASE WHEN PaidAmount + @Amount >= Total THEN 'paid' ELSE PaymentStatus END,
                Status = CASE WHEN Status = 'pay_pending' AND PaidAmount + @Amount >= Total THEN 'new' ELSE Status END
            WHERE OrderId = @orderId;
            IF @status = 'pay_pending' AND @paid + @Amount >= @total
                INSERT dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
                SELECT s.StaffId, 'order_new', CONCAT(N'Đơn website mới ', o.OrderCode),
                       CONCAT(o.ReceiverName, N' · ', CASE WHEN o.Fulfillment = 'delivery' THEN N'Giao tận nơi' ELSE N'Nhận tại tiệm' END,
                              N' · đã thanh toán ', FORMAT(o.Total, 'N0', 'vi-VN'), N' ₫'),
                       CONCAT('/app/orders/', o.OrderCode)
                FROM dbo.Orders o CROSS JOIN dbo.StaffAccounts s
                WHERE o.OrderId = @orderId AND s.Status = 'active' AND s.RoleCode IN ('owner', 'staff');
            IF @status = 'cancelled'
                EXEC dbo.sp__AutoRefund @orderId, NULL, N'Thanh toán sau khi hủy', @Amount;
            ELSE IF @paid + @Amount > @total
            BEGIN
                DECLARE @excess DECIMAL(12,0) = @paid + @Amount - @total;
                EXEC dbo.sp__AutoRefund @orderId, NULL, N'Chuyển thừa', @excess;
            END
        END
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        -- hai callback cùng mã đến đồng thời: bản sau vấp chỉ mục duy nhất → coi như trùng
        IF ERROR_NUMBER() IN (2601, 2627)
        BEGIN
            UPDATE dbo.Payments SET DuplicateCount = DuplicateCount + 1 WHERE GatewayRef = @GatewayRef;
            SELECT 'duplicate' AS Result;
            RETURN;
        END;
        THROW;
    END CATCH
    SELECT 'recorded' AS Result;
END
GO

-- UC57 / UC64 Tạo yêu cầu hoàn tiền (chỉ Chủ tiệm): không vượt số còn được hoàn của giao dịch gốc.
CREATE OR ALTER PROCEDURE dbo.sp_Refund_Create
    @OrderId INT, @Amount DECIMAL(12,0), @Reason NVARCHAR(60), @ActorId INT, @Note NVARCHAR(300) = NULL,
    @PaymentId INT = NULL, @Method VARCHAR(10) = NULL, @FeedbackId INT = NULL, @RefundId INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @payAmount DECIMAL(12,0), @payMethod VARCHAR(10), @room DECIMAL(12,0), @m NVARCHAR(400);
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, N'Chỉ Chủ tiệm mới tạo yêu cầu hoàn tiền.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE OrderId = @OrderId) THROW 51300, N'Không tìm thấy đơn hàng.', 1;
    IF @PaymentId IS NULL
        SELECT TOP (1) @PaymentId = PaymentId FROM dbo.Payments
        WHERE OrderId = @OrderId AND Kind = 'charge' AND Status = 'success' ORDER BY CreatedAt DESC, PaymentId DESC;
    SELECT @payAmount = Amount, @payMethod = Method FROM dbo.Payments
    WHERE PaymentId = @PaymentId AND OrderId = @OrderId AND Kind = 'charge' AND Status = 'success';
    IF @payAmount IS NULL THROW 51510, N'Đơn chưa có giao dịch thanh toán thành công để hoàn.', 1;
    IF @Amount IS NULL OR @Amount <= 0 THROW 51511, N'Số tiền hoàn phải lớn hơn 0.', 1;
    SELECT @room = @payAmount - ISNULL(SUM(Amount), 0) FROM dbo.Refunds WHERE PaymentId = @PaymentId AND Status IN ('pending', 'done');
    IF @Amount > @room
    BEGIN
        SET @m = CONCAT(N'Số tiền hoàn vượt quá số còn được hoàn của giao dịch (', FORMAT(@room, 'N0', 'vi-VN'), N' đ).');
        THROW 51512, @m, 1;
    END
    IF LTRIM(RTRIM(ISNULL(@Reason, ''))) = '' THROW 51513, N'Vui lòng chọn lý do hoàn tiền.', 1;
    IF @Reason = N'Khác' AND LTRIM(RTRIM(ISNULL(@Note, ''))) = '' THROW 51514, N'Lý do "Khác" cần ghi rõ nội dung.', 1;
    IF @FeedbackId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Feedbacks WHERE FeedbackId = @FeedbackId AND OrderId = @OrderId)
        THROW 51515, N'Phản ánh không thuộc đơn hàng này.', 1;
    INSERT dbo.Refunds (OrderId, PaymentId, FeedbackId, RefundType, Amount, Method, Reason, Note, RequestedBy)
    VALUES (@OrderId, @PaymentId, @FeedbackId, CASE WHEN @Amount = @payAmount THEN 'full' ELSE 'partial' END, @Amount,
            ISNULL(@Method, @payMethod), @Reason, @Note, @ActorId);
    SET @RefundId = SCOPE_IDENTITY();
END
GO

-- UC58 Duyệt / từ chối hoàn tiền: chỉ yêu cầu đang chờ; từ chối bắt buộc lý do; duyệt → cập nhật tiền đã hoàn & trạng thái thanh toán.
CREATE OR ALTER PROCEDURE dbo.sp_Refund_Decide
    @RefundId INT, @ActorId INT, @Approve BIT, @RejectReason NVARCHAR(200) = NULL, @GatewayRef VARCHAR(40) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @status VARCHAR(10), @orderId INT, @amount DECIMAL(12,0);
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, N'Chỉ Chủ tiệm mới duyệt hoàn tiền.', 1;
    SELECT @status = Status, @orderId = OrderId, @amount = Amount FROM dbo.Refunds WHERE RefundId = @RefundId;
    IF @status IS NULL THROW 51516, N'Không tìm thấy yêu cầu hoàn tiền.', 1;
    IF @status <> 'pending' THROW 51517, N'Yêu cầu hoàn tiền đã được xử lý trước đó.', 1;
    IF @Approve = 0 AND LTRIM(RTRIM(ISNULL(@RejectReason, ''))) = '' THROW 51518, N'Vui lòng nhập lý do từ chối.', 1;
    IF @Approve = 1 AND EXISTS (SELECT 1 FROM dbo.Orders WHERE OrderId = @orderId AND RefundedAmount + @amount > PaidAmount)
        THROW 51519, N'Tổng tiền hoàn vượt số tiền khách đã trả cho đơn.', 1;
    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.Refunds
        SET Status = CASE WHEN @Approve = 1 THEN 'done' ELSE 'rejected' END, DecidedBy = @ActorId, DecidedAt = SYSDATETIME(),
            RejectReason = CASE WHEN @Approve = 0 THEN @RejectReason END, GatewayRef = @GatewayRef
        WHERE RefundId = @RefundId AND Status = 'pending';
        IF @@ROWCOUNT = 0 THROW 51517, N'Yêu cầu hoàn tiền vừa được người khác xử lý.', 1;
        IF @Approve = 1
            UPDATE dbo.Orders
            SET RefundedAmount = RefundedAmount + @amount,
                PaymentStatus = CASE WHEN RefundedAmount + @amount >= PaidAmount THEN 'refunded' ELSE 'partial_refund' END
            WHERE OrderId = @orderId;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

/* ===================================== 516xx TỒN KHO ===================================== */

-- UC36 Nhập thêm hàng: không nhập combo; số lượng > 0; hạn mặc định = hôm nay + số ngày bảo quản; không nhận hàng đã quá hạn.
CREATE OR ALTER PROCEDURE dbo.sp_Stock_Receive
    @ProductId INT, @Qty INT, @ActorId INT, @ExpiryDate DATE = NULL, @Note NVARCHAR(200) = NULL, @BatchId INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @type VARCHAR(10), @shelf SMALLINT, @today DATE = CAST(SYSDATETIME() AS DATE);
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') NOT IN ('owner', 'staff') THROW 51001, N'Bạn không có quyền nhập hàng.', 1;
    SELECT @type = p.ProductType, @shelf = s.ShelfLifeDays
    FROM dbo.Products p JOIN dbo.StorageTypes s ON s.StorageTypeId = p.StorageTypeId WHERE p.ProductId = @ProductId;
    IF @type IS NULL THROW 51600, N'Không tìm thấy sản phẩm.', 1;
    IF @type = 'combo' THROW 51601, N'Set / combo không nhập kho riêng — hãy nhập từng thành phần.', 1;
    IF @Qty IS NULL OR @Qty <= 0 THROW 51602, N'Số lượng nhập phải lớn hơn 0.', 1;
    SET @ExpiryDate = ISNULL(@ExpiryDate, DATEADD(DAY, @shelf, @today));
    IF @ExpiryDate < @today THROW 51603, N'Hạn sử dụng đã qua — không nhận hàng quá hạn.', 1;
    BEGIN TRY
        BEGIN TRAN;
        INSERT dbo.StockBatches (ProductId, ExpiryDate, InitialQty, RemainingQty, ReceivedBy, Note)
        VALUES (@ProductId, @ExpiryDate, @Qty, @Qty, @ActorId, @Note);
        SET @BatchId = SCOPE_IDENTITY();
        INSERT dbo.StockMovements (ProductId, BatchId, MoveType, Quantity, Reason, CreatedBy)
        VALUES (@ProductId, @BatchId, 'in', @Qty, @Note, @ActorId);
        UPDATE dbo.Products SET Status = 'selling' WHERE ProductId = @ProductId AND Status = 'out';
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- UC37 Điều chỉnh lần nhập (Chủ tiệm): số mới ≥ 0 và khác số hiện tại; lý do trong danh sách; "Khác" cần ghi chú.
CREATE OR ALTER PROCEDURE dbo.sp_Stock_Adjust @BatchId INT, @NewQty INT, @Reason NVARCHAR(60), @ActorId INT, @Note NVARCHAR(140) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @cur INT, @prod INT;
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, N'Chỉ Chủ tiệm mới điều chỉnh tồn.', 1;
    SELECT @cur = RemainingQty, @prod = ProductId FROM dbo.StockBatches WHERE BatchId = @BatchId AND Status = 'active';
    IF @cur IS NULL THROW 51604, N'Không tìm thấy lần nhập hoặc lần nhập đã hủy.', 1;
    IF @NewQty IS NULL OR @NewQty < 0 THROW 51605, N'Số lượng mới không được âm.', 1;
    IF @NewQty = @cur THROW 51606, N'Số lượng mới bằng số hiện tại — không có gì thay đổi.', 1;
    IF ISNULL(@Reason, '') NOT IN (N'Kiểm kê lệch', N'Hư hỏng', N'Hao hụt khi cắt', N'Nhập sai số lượng', N'Khác')
        THROW 51607, N'Lý do điều chỉnh không hợp lệ.', 1;
    IF @Reason = N'Khác' AND LTRIM(RTRIM(ISNULL(@Note, ''))) = '' THROW 51608, N'Lý do "Khác" cần ghi rõ nội dung.', 1;
    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.StockBatches SET RemainingQty = @NewQty WHERE BatchId = @BatchId AND RemainingQty = @cur;
        IF @@ROWCOUNT = 0 THROW 51301, N'Tồn của lần nhập vừa thay đổi (có đơn mới), vui lòng tải lại.', 1;
        INSERT dbo.StockMovements (ProductId, BatchId, MoveType, Quantity, Reason, CreatedBy)
        VALUES (@prod, @BatchId, 'adjust', @NewQty - @cur, CASE WHEN @Note IS NULL THEN @Reason ELSE CONCAT(@Reason, N': ', @Note) END, @ActorId);
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- UC38 Hủy hàng hết hạn (Chủ tiệm): chỉ lần nhập đã quá hạn; ghi biến động 'expire' và đóng lần nhập.
CREATE OR ALTER PROCEDURE dbo.sp_Stock_DiscardExpired @BatchId INT, @ActorId INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @left INT, @prod INT, @days INT, @m NVARCHAR(400);
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, N'Chỉ Chủ tiệm mới hủy hàng.', 1;
    SELECT @left = RemainingQty, @prod = ProductId, @days = DATEDIFF(DAY, CAST(SYSDATETIME() AS DATE), ExpiryDate)
    FROM dbo.StockBatches WHERE BatchId = @BatchId AND Status = 'active';
    IF @left IS NULL THROW 51604, N'Không tìm thấy lần nhập hoặc lần nhập đã hủy.', 1;
    IF @days >= 0
    BEGIN
        SET @m = CONCAT(N'Lần nhập chưa hết hạn (còn ', @days, N' ngày) — dùng "Điều chỉnh" nếu hàng hư hỏng.');
        THROW 51609, @m, 1;
    END
    BEGIN TRY
        BEGIN TRAN;
        IF @left > 0
            INSERT dbo.StockMovements (ProductId, BatchId, MoveType, Quantity, Reason, CreatedBy)
            VALUES (@prod, @BatchId, 'expire', -@left, N'Hủy hàng hết hạn', @ActorId);
        UPDATE dbo.StockBatches SET RemainingQty = 0, Status = 'discarded' WHERE BatchId = @BatchId;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

/* ===================================== TÁC VỤ NỀN (UC40 Bộ hẹn giờ) ===================================== */

-- Chạy mỗi ngày (SQL Agent / cron): áp giá đã lên lịch, kích hoạt bảng giá, cập nhật trạng thái khuyến mãi,
-- báo hàng sắp hết. Giá tốt cận hạn không cần job — vw_BatchStatus tính theo ngày hiện tại.
CREATE OR ALTER PROCEDURE dbo.sp_Job_Daily
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @today DATE = CAST(SYSDATETIME() AS DATE), @now DATETIME2(0) = SYSDATETIME();
    BEGIN TRAN;
    UPDATE dbo.PriceListItems
    SET Price = ScheduledPrice, ScheduledPrice = NULL, ScheduledFrom = NULL, ScheduledReason = NULL, ScheduledBy = NULL
    WHERE ScheduledFrom <= @today;
    UPDATE dbo.PriceLists SET Status = 'active' WHERE Status = 'scheduled' AND EffectiveFrom <= @today;
    UPDATE dbo.Promotions SET Status = 'running' WHERE Status = 'scheduled' AND StartAt <= @now AND EndAt > @now;
    UPDATE dbo.Promotions SET Status = 'ended', EndedReason = N'Hết thời gian' WHERE Status IN ('scheduled', 'running', 'paused') AND EndAt <= @now;
    UPDATE dbo.Promotions SET Status = 'ended', EndedReason = N'Hết lượt sử dụng' WHERE Status = 'running' AND UsedCount >= UsageLimit;
    UPDATE p SET Status = 'out'
    FROM dbo.Products p JOIN dbo.vw_ProductAvailability a ON a.ProductId = p.ProductId
    WHERE p.Status = 'selling' AND p.ProductType <> 'combo' AND a.SellableQty = 0 AND a.DealQty = 0;
    COMMIT;
END
GO

PRINT N'02_logic.sql: đã tạo hàm, view, trigger và thủ tục nghiệp vụ.';
GO

/* =====================================================================================
   FreshMeat — 03_seed.sql : dữ liệu mẫu theo mock của web/ và storefront/.
   Danh mục, sản phẩm, tài khoản… chèn trực tiếp; ĐƠN HÀNG tạo qua chính các thủ tục ở 02_logic.sql
   (đặt → xác nhận → soạn → giao → COD / hoàn tiền) nên tồn kho, tiền, trạng thái luôn khớp nhau.
   Ngày tháng tính tương đối theo ngày chạy script (hạn sử dụng, khung giờ giao…).
   Mật khẩu mọi tài khoản demo: FreshMeat@123
   ===================================================================================== */
USE FreshMeat;
GO
SET NOCOUNT ON; SET QUOTED_IDENTIFIER ON; SET ANSI_NULLS ON; SET XACT_ABORT ON;
GO

/* ---------- Vai trò, cửa hàng, khu vực giao ---------- */
INSERT dbo.Roles (RoleCode, RoleName, Permissions) VALUES
 ('admin',   N'Quản trị hệ thống', 'store.config,storage.config,category.config,staff.manage,notification.config'),
 ('owner',   N'Chủ tiệm',          'order.*,price.*,stock.*,cost.view,dispatch,cod.confirm,payment.*,refund.*,promotion.*,report.*,config.view'),
 ('staff',   N'Nhân viên',         'order.create,order.confirm,order.fulfill,stock.receive,stock.view,customer.*,feedback.*'),
 ('shipper', N'Shipper',           'delivery.own,cod.submit');

INSERT dbo.Stores (StoreCode, StoreName, Address, Phone, OpenTime, CloseTime, SameDayCutoff, MinLeadMinutes, MaxAdvanceDays,
                   SlotCapacity, ServiceRadiusKm, FreeShipFrom, ReturnWindowHours, BankName, BankAccount, BankHolder, NotificationConfig)
VALUES ('HL', N'FreshMeat Hòa Lạc', N'Km29 Đại lộ Thăng Long, Khu CNC Hòa Lạc, Thạch Thất, Hà Nội', '02439301122', '05:00', '20:00', '15:00', 90, 3,
        8, 4.0, 500000, 24, N'Vietcombank', '0071001234567', N'CONG TY TNHH FRESHMEAT',
        N'{"order_new":["app","zalo"],"delivery":["app"],"low_stock":["app"],"cod":["app"]}');
DECLARE @store INT = SCOPE_IDENTITY();

INSERT dbo.DeliveryZones (StoreId, ZoneCode, ZoneName, Fee, EtaText, IsActive) VALUES
 (@store, 'Z1', N'Vùng 1 — trung tâm (Khu CNC Hòa Lạc, Thạch Hòa, Tân Xã)', 15000, N'30 phút', 1),
 (@store, 'Z2', N'Vùng 2 — lân cận (Bình Yên, Hạ Bằng, Đồng Trúc)',        25000, N'45 phút', 1),
 (@store, 'Z3', N'Vùng 3 — mở rộng (Phú Cát, Tiến Xuân, Đông Xuân)',      35000, N'60 phút', 0);   -- đang tắt

/* ---------- Tài khoản nội bộ (mật khẩu FreshMeat@123, muối cố định theo SĐT cho dữ liệu mẫu) ---------- */
INSERT dbo.StaffAccounts (StoreId, RoleCode, FullName, Phone, Email, PasswordHash, PasswordSalt, MustChangePassword, Status,
                          LeftAt, LeftReason, Vehicle, IsOnDuty)
SELECT @store, v.RoleCode, v.FullName, v.Phone, v.Email,
       HASHBYTES('SHA2_256', CAST(HASHBYTES('MD5', v.Phone) AS VARBINARY(16)) + CAST(N'FreshMeat@123' AS VARBINARY(200))),
       CAST(HASHBYTES('MD5', v.Phone) AS VARBINARY(16)), 0, v.Status,
       CASE WHEN v.Status = 'inactive' THEN DATEADD(DAY, -16, CAST(SYSDATETIME() AS DATE)) END,
       CASE WHEN v.Status = 'inactive' THEN N'Nghỉ việc theo nguyện vọng' END, v.Vehicle, v.OnDuty
FROM (VALUES
 ('admin',   N'Lý Minh Khang',   '0903000999', 'admin@freshmeat.vn', 'active',   NULL,                        0),
 ('owner',   N'Trần Văn Phúc',   '0903000111', 'phuc@freshmeat.vn',  'active',   NULL,                        0),
 ('staff',   N'Lê Thị Hòa',      '0903000222', 'hoa@freshmeat.vn',   'active',   NULL,                        0),
 ('staff',   N'Phạm Thị Lan',    '0903000333', 'lan@freshmeat.vn',   'active',   NULL,                        0),
 ('staff',   N'Nguyễn Văn Bình', '0903000444', 'binh@freshmeat.vn',  'active',   NULL,                        0),
 ('staff',   N'Đỗ Thu Trang',    '0903000555', 'trang@freshmeat.vn', 'active',   NULL,                        0),
 ('shipper', N'Võ Minh Tuấn',    '0903000666', 'tuan@freshmeat.vn',  'active',   N'Honda Wave · 59X2-123.45', 1),
 ('shipper', N'Huỳnh Gia Bảo',   '0903000777', 'bao@freshmeat.vn',   'active',   N'Yamaha Sirius · 59T1-678.90', 1),
 ('staff',   N'Mai Thị Cúc',     '0903000888', 'cuc@freshmeat.vn',   'inactive', NULL,                        0)
) v (RoleCode, FullName, Phone, Email, Status, Vehicle, OnDuty);
GO

/* ---------- Kiểu bảo quản, danh mục ---------- */
INSERT dbo.StorageTypes (TypeCode, TypeName, TempRange, ShelfLifeDays, Guide, Tier1Days, Tier1Pct, Tier2Days, Tier2Pct) VALUES
 ('chilled', N'Hàng mát',    N'0–4°C',          3,   N'Bảo quản 0–4°C, dùng trong 2–3 ngày kể từ ngày mua.',                    2, 25, 0, 40),
 ('frozen',  N'Đông lạnh',   N'≤ -18°C',        180, N'Bảo quản ≤ -18°C. Rã đông trong ngăn mát 8–12 giờ trước khi chế biến.', 2, 25, 0, 40),
 ('ambient', N'Hàng thường', N'Nhiệt độ phòng', 365, N'Nơi khô ráo, thoáng mát.',                                              NULL, NULL, NULL, NULL);

INSERT dbo.Categories (CategoryCode, CategoryName, SortOrder) VALUES
 ('heo', N'Thịt heo', 1), ('bo', N'Thịt bò', 2), ('ga', N'Thịt gà', 3), ('noitang', N'Nội tạng', 4),
 ('soche', N'Sơ chế sẵn', 5), ('khac', N'Sản phẩm khác', 6), ('combo', N'Set lẩu & combo', 7);
INSERT dbo.Categories (ParentId, CategoryCode, CategoryName, SortOrder)
SELECT CategoryId, 'bo-nhap', N'Bò nhập khẩu', 1 FROM dbo.Categories WHERE CategoryCode = 'bo';   -- danh mục cấp 2

/* ---------- Sản phẩm (19) ---------- */
INSERT dbo.Products (Sku, ProductName, CategoryId, StorageTypeId, ProductType, Unit, BasePrice, CostPrice, PackWeightGram, Serves,
                     PrepOptions, Origin, Status, ClearanceMode, ClrTier1Days, ClrTier1Pct, ClrTier2Days, ClrTier2Pct)
SELECT v.Sku, v.Name, c.CategoryId, s.StorageTypeId, v.Type, v.Unit, v.Price, v.Cost, v.PackG, v.Serves, v.Prep, v.Origin, v.Status,
       v.Clr, v.T1d, v.T1p, v.T2d, v.T2p
FROM (VALUES
 ('HEO-BACHI',  N'Ba chỉ heo',               'heo',     'chilled', 'cut',   'kg',      165000, 118000, NULL, NULL, N'Thái lát,Thái miếng,Xay', N'Trang trại Đồng Nai',   'selling', 'default', NULL, NULL, NULL, NULL),
 ('HEO-NAC',    N'Nạc vai heo',              'heo',     'chilled', 'cut',   'kg',      145000, 102000, NULL, NULL, N'Thái lát,Xay',            N'Trang trại Đồng Nai',   'selling', 'default', NULL, NULL, NULL, NULL),
 ('HEO-SUON',   N'Sườn non heo',             'heo',     'chilled', 'cut',   'kg',      210000, 152000, NULL, NULL, N'Chặt khúc,Chặt nhỏ',      N'Trang trại Bình Dương', 'selling', 'default', NULL, NULL, NULL, NULL),
 ('HEO-XAY',    N'Thịt heo xay',             'soche',   'chilled', 'pack',  'pack',     48000,  33000,  300, NULL, NULL,                      N'Sơ chế tại cửa hàng',   'selling', 'default', NULL, NULL, NULL, NULL),
 ('BO-THAN',    N'Thăn bò Úc',               'bo-nhap', 'chilled', 'cut',   'kg',      420000, 318000, NULL, NULL, N'Thái lát,Cắt steak,Xay',  N'Nhập khẩu Úc',          'selling', 'custom',     2,   25,    0,   40),
 ('BO-BAP',     N'Bắp bò',                   'bo',      'chilled', 'cut',   'kg',      285000, 210000, NULL, NULL, N'Nguyên miếng,Thái lát',   N'Trang trại Củ Chi',     'selling', 'default', NULL, NULL, NULL, NULL),
 ('BO-GAU',     N'Gầu bò',                   'bo',      'chilled', 'cut',   'kg',      260000, 190000, NULL, NULL, N'Thái lát',                N'Trang trại Củ Chi',     'out',     'default', NULL, NULL, NULL, NULL),
 ('BO-DONG',    N'Ba chỉ bò Mỹ (đông lạnh)', 'bo-nhap', 'frozen',  'pack',  'tray',    129000,  92000,  500, NULL, NULL,                      N'Nhập khẩu Mỹ',          'selling', 'default', NULL, NULL, NULL, NULL),
 ('GA-DUI',     N'Đùi gà ta',                'ga',      'chilled', 'cut',   'kg',      135000,  96000, NULL, NULL, N'Chặt miếng,Lọc xương',    N'Trại gà Long An',       'selling', 'default', NULL, NULL, NULL, NULL),
 ('GA-UC',      N'Ức gà phi lê',             'ga',      'chilled', 'cut',   'kg',       98000,  68000, NULL, NULL, N'Thái lát,Xay',            N'Trại gà Long An',       'selling', 'default', NULL, NULL, NULL, NULL),
 ('GA-NGUYEN',  N'Gà ta nguyên con',         'ga',      'chilled', 'cut',   'kg',      155000, 112000, NULL, NULL, N'Nguyên con,Chặt miếng',   N'Trại gà Long An',       'selling', 'default', NULL, NULL, NULL, NULL),
 ('NT-GAN',     N'Gan heo',                  'noitang', 'chilled', 'cut',   'kg',       75000,  48000, NULL, NULL, N'Thái lát',                N'Trang trại Đồng Nai',   'selling', 'none',    NULL, NULL, NULL, NULL),
 ('NT-LONG',    N'Lòng non heo',             'noitang', 'chilled', 'cut',   'kg',      120000,  82000, NULL, NULL, NULL,                      N'Trang trại Đồng Nai',   'paused',  'default', NULL, NULL, NULL, NULL),
 ('SC-BOLAT',   N'Bò thái lát lẩu (khay)',   'soche',   'chilled', 'pack',  'tray',     89000,  62000,  250, NULL, NULL,                      N'Sơ chế tại cửa hàng',   'selling', 'default', NULL, NULL, NULL, NULL),
 ('SC-SUONRAM', N'Sườn ram ướp sẵn (phần)',  'soche',   'chilled', 'pack',  'portion',  65000,  41000,  350, NULL, NULL,                      N'Sơ chế tại cửa hàng',   'selling', 'default', NULL, NULL, NULL, NULL),
 ('KH-MUOI',    N'Muối tiêu chanh',          'khac',    'ambient', 'pack',  'pack',     15000,   8000, NULL, NULL, NULL,                      NULL,                     'selling', 'default', NULL, NULL, NULL, NULL),
 ('SET-LAUBO2', N'Set lẩu bò 2 người',       'combo',   'chilled', 'combo', 'set',     299000, 257000, NULL,    2, NULL,                      N'Đóng set tại cửa hàng', 'selling', 'default', NULL, NULL, NULL, NULL),
 ('SET-LAUGA3', N'Set lẩu gà lá é 3 người',  'combo',   'chilled', 'combo', 'set',     199000, 177000, NULL,    3, NULL,                      N'Đóng set tại cửa hàng', 'selling', 'default', NULL, NULL, NULL, NULL),
 ('CB-NUONG4',  N'Combo nướng BBQ 4 người',  'combo',   'chilled', 'combo', 'set',     449000, 355000, NULL,    4, NULL,                      N'Đóng set tại cửa hàng', 'selling', 'default', NULL, NULL, NULL, NULL)
) v (Sku, Name, Cat, Storage, Type, Unit, Price, Cost, PackG, Serves, Prep, Origin, Status, Clr, T1d, T1p, T2d, T2p)
JOIN dbo.Categories c ON c.CategoryCode = v.Cat
JOIN dbo.StorageTypes s ON s.TypeCode = v.Storage;

-- Quy cách thịt cắt: 300 g / 500 g / 1 kg (gà nguyên con 1,2 / 1,5 / 2 kg; nội tạng 300 / 500 g). Giá = giá/kg × gram, làm tròn nghìn.
INSERT dbo.ProductOptions (ProductId, Grams, OptionLabel, Price)
SELECT p.ProductId, g.Grams,
       CASE WHEN g.Grams >= 1000 THEN REPLACE(CAST(CAST(g.Grams / 1000.0 AS DECIMAL(3,1)) AS VARCHAR(5)), '.0', '') + 'kg' ELSE CONCAT(g.Grams, 'g') END,
       ROUND(p.BasePrice * g.Grams / 1000.0, -3)
FROM dbo.Products p
CROSS APPLY (SELECT Grams FROM (VALUES (300), (500), (1000)) x (Grams) WHERE p.Sku NOT IN ('GA-NGUYEN', 'NT-GAN', 'NT-LONG')
             UNION ALL SELECT Grams FROM (VALUES (1200), (1500), (2000)) x (Grams) WHERE p.Sku = 'GA-NGUYEN'
             UNION ALL SELECT Grams FROM (VALUES (300), (500)) x (Grams) WHERE p.Sku IN ('NT-GAN', 'NT-LONG')) g
WHERE p.ProductType = 'cut';
UPDATE dbo.ProductOptions SET OptionLabel = REPLACE(OptionLabel, '.', ',');

-- Thành phần set / combo
INSERT dbo.ComboComponents (ComboId, ComponentId, Grams, Qty)
SELECT c.ProductId, p.ProductId, v.Grams, v.Qty
FROM (VALUES ('SET-LAUBO2', 'BO-BAP', 500, NULL), ('SET-LAUBO2', 'SC-BOLAT', NULL, 2), ('SET-LAUBO2', 'KH-MUOI', NULL, 1),
             ('SET-LAUGA3', 'GA-DUI', 1500, NULL), ('SET-LAUGA3', 'KH-MUOI', NULL, 1),
             ('CB-NUONG4', 'HEO-BACHI', 800, NULL), ('CB-NUONG4', 'BO-THAN', 500, NULL), ('CB-NUONG4', 'SC-SUONRAM', NULL, 2)
     ) v (Combo, Part, Grams, Qty)
JOIN dbo.Products c ON c.Sku = v.Combo JOIN dbo.Products p ON p.Sku = v.Part;
GO

/* ---------- Bảng giá ---------- */
DECLARE @today DATE = CAST(SYSDATETIME() AS DATE);
DECLARE @owner INT = (SELECT StaffId FROM dbo.StaffAccounts WHERE Phone = '0903000111'),
        @hoa   INT = (SELECT StaffId FROM dbo.StaffAccounts WHERE Phone = '0903000222');
INSERT dbo.PriceLists (PriceListCode, PriceListName, Channel, Status, EffectiveFrom, IsDefault) VALUES
 ('BG-LE',  N'Giá bán lẻ trên website',  'web',   'active', DATEADD(DAY, -21, @today), 1),
 ('BG-TET', N'Giá Tết 2027 (dự kiến)',   'web',   'draft',  DATEADD(DAY, 45, @today),  0);

-- dòng giá: mỗi quy cách (thịt cắt) hoặc mỗi sản phẩm
WITH lines AS (
    SELECT p.ProductId, o.OptionId, ISNULL(o.Price, p.BasePrice) AS Price, p.ProductType, p.Status, c.CategoryCode, c2.CategoryCode AS ParentCode
    FROM dbo.Products p
    JOIN dbo.Categories c ON c.CategoryId = p.CategoryId
    LEFT JOIN dbo.Categories c2 ON c2.CategoryId = c.ParentId
    LEFT JOIN dbo.ProductOptions o ON o.ProductId = p.ProductId
)
INSERT dbo.PriceListItems (PriceListId, ProductId, OptionId, Price)
SELECT l.PriceListId, x.ProductId, x.OptionId,
       CASE l.PriceListCode WHEN 'BG-LE' THEN x.Price
                            ELSE ROUND(x.Price * 1.12, -3) END
FROM dbo.PriceLists l
JOIN lines x ON l.PriceListCode = 'BG-LE'
             OR (l.PriceListCode = 'BG-TET' AND ISNULL(x.ParentCode, x.CategoryCode) IN ('heo', 'bo', 'combo'));

-- giá đã lên lịch (UC34)
UPDATE i SET ScheduledPrice = v.NewPrice, ScheduledFrom = DATEADD(DAY, v.InDays, @today), ScheduledReason = v.Reason,
             ScheduledBy = CASE v.ByOwner WHEN 1 THEN @owner ELSE @hoa END
FROM dbo.PriceListItems i
JOIN dbo.PriceLists l ON l.PriceListId = i.PriceListId
JOIN dbo.Products p ON p.ProductId = i.ProductId
LEFT JOIN dbo.ProductOptions o ON o.OptionId = i.OptionId
JOIN (VALUES ('BG-LE',   'HEO-BACHI',  500,  88000,  4, N'Giá nhập tăng',                     1),
             ('BG-LE',   'BO-THAN',    1000, 435000, 9, N'Tỷ giá nhập khẩu',                  1),
             ('BG-LE',   'SET-LAUBO2', NULL, 279000, 2, N'Khuyến mãi',                        1)
     ) v (List, Sku, Grams, NewPrice, InDays, Reason, ByOwner)
  ON v.List = l.PriceListCode AND v.Sku = p.Sku AND (v.Grams = o.Grams OR (v.Grams IS NULL AND o.OptionId IS NULL));
GO

/* ---------- Tồn kho: các lần nhập (hạn tương đối theo hôm nay) ----------
   chilled: hạn +2 ngày = giá thường; +1 ngày = giá tốt 25% (BO-THAN: 15%); hôm nay = 40% (BO-THAN: 20%); −1 = quá hạn (chờ hủy). */
DECLARE @today DATE = CAST(SYSDATETIME() AS DATE);
DECLARE @hoa INT = (SELECT StaffId FROM dbo.StaffAccounts WHERE Phone = '0903000222');
DECLARE @b TABLE (Sku VARCHAR(30), Qty INT, ExpiryIn INT, AgeDays INT, NoDisc BIT);
INSERT @b VALUES
 ('HEO-BACHI', 15000, 2, 1, 0), ('HEO-BACHI', 5000, 1, 2, 0), ('HEO-BACHI', 2600, 0, 3, 0),
 ('HEO-SUON',  10000, 2, 1, 0), ('HEO-SUON',  2600, 1, 2, 0),
 ('HEO-XAY',   20,    2, 1, 0), ('HEO-XAY',   4,    1, 2, 0),
 ('BO-THAN',   8000,  2, 1, 0), ('BO-THAN',   1800, 0, 3, 0),
 ('BO-BAP',    8800,  3, 0, 0),
 ('BO-DONG',   36,    120, 20, 0), ('BO-DONG', 6,   5, 175, 0),
 ('GA-DUI',    10400, 2, 1, 0),
 ('GA-UC',     2600,  1, 2, 1),                      -- cận hạn nhưng Chủ tiệm tắt giảm giá cho lần nhập này
 ('GA-NGUYEN', 6000,  2, 1, 0),
 ('NT-GAN',    2100,  1, 2, 0),                      -- sản phẩm không giảm cận hạn (ClearanceMode = none)
 ('SC-BOLAT',  30,    2, 1, 0),
 ('SC-SUONRAM',16,    2, 1, 0),
 ('KH-MUOI',   80,    300, 65, 0),
 ('GA-UC',     1200, -1, 4, 0),                      -- đã quá hạn, chờ hủy (UC38)
 ('HEO-SUON',  800,  -1, 4, 0);

INSERT dbo.StockBatches (ProductId, ReceivedAt, ExpiryDate, InitialQty, RemainingQty, DiscountDisabled, ReceivedBy, Note)
SELECT p.ProductId, DATEADD(HOUR, 6, CAST(DATEADD(DAY, -b.AgeDays, @today) AS DATETIME2(0))), DATEADD(DAY, b.ExpiryIn, @today),
       b.Qty, b.Qty, b.NoDisc, @hoa, N'Nhập đầu kỳ'
FROM @b b JOIN dbo.Products p ON p.Sku = b.Sku;
INSERT dbo.StockMovements (ProductId, BatchId, MoveType, Quantity, Reason, CreatedBy, CreatedAt)
SELECT ProductId, BatchId, 'in', InitialQty, Note, ReceivedBy, ReceivedAt FROM dbo.StockBatches;
GO

/* ---------- Khách hàng & sổ địa chỉ ---------- */
INSERT dbo.Customers (FullName, Phone, CustomerGroup, Note, IsRegistered, JoinedAt) VALUES
 (N'Nguyễn Hoàng Minh',      '0912345678',  'regular',   N'Thích thái lát mỏng, giao trước 18h', 1, DATEADD(DAY, -320, SYSDATETIME())),
 (N'Trần Thị Mai',           '0987654321',  'regular',   N'Chia túi 300 g',                       1, DATEADD(DAY, -260, SYSDATETIME())),
 (N'Ngô Thị Ba',             '0909111222',  'regular',   N'Hay gọi điện đặt, cần giao sớm',       0, DATEADD(DAY, -400, SYSDATETIME())),
 (N'Lê Quốc Huy',            '0933222444',  'new',       NULL,                                    1, DATEADD(DAY, -3, SYSDATETIME())),
 (N'Phạm Ngọc Ánh',          '0978889900',  'regular',   N'Không hành, không sơ chế',             1, DATEADD(DAY, -150, SYSDATETIME())),
 (N'Hồ Thanh Tùng',          '02439335566', 'regular',   N'Cần hóa đơn VAT',                      0, DATEADD(DAY, -500, SYSDATETIME())),
 (N'Đặng Thùy Linh',         '0938777123',  'new',       NULL,                                    1, DATEADD(DAY, -10, SYSDATETIME())),
 (N'Võ Thanh Sơn',           '0905456789',  'regular',   NULL,                                    1, DATEADD(DAY, -90, SYSDATETIME()));

INSERT dbo.CustomerAddresses (CustomerId, Label, Receiver, Phone, Street, ZoneId, DistanceKm, IsDefault)
SELECT c.CustomerId, v.Label, ISNULL(v.Receiver, c.FullName), ISNULL(v.Phone, c.Phone), v.Street, z.ZoneId, v.Km, v.Def
FROM (VALUES
 ('0912345678', N'Nhà',     NULL,              NULL,         N'Thôn 3, Thạch Hòa, Hòa Lạc',             'Z1', 0.8, 1),
 ('0912345678', N'Công ty', NULL,              NULL,         N'Lô E, Khu CNC Hòa Lạc, Thạch Thất',      'Z2', 2.6, 0),
 ('0987654321', N'Nhà',     NULL,              NULL,         N'Thôn 4, Tân Xã, Hòa Lạc',                'Z1', 1.1, 1),
 ('0909111222', N'Khác',    N'Cô Ba',          NULL,         N'Chợ Hòa Lạc, Thạch Hòa, Hòa Lạc',        'Z1', 1.7, 1),
 ('0933222444', N'Nhà',     NULL,              NULL,         N'Khu ĐH FPT, Khu CNC Hòa Lạc',            'Z2', 2.9, 1),
 ('0978889900', N'Nhà',     NULL,              NULL,         N'Xóm Mới, Thạch Hòa, Hòa Lạc',            'Z1', 1.4, 1),
 ('02439335566',N'Công ty', N'Anh Tùng', '0918002233', N'Khu CNC Hòa Lạc, Thạch Thất',                  'Z2', 3.8, 1),
 ('0938777123', N'Nhà',     NULL,              NULL,         N'Thôn 2, Bình Yên, Hòa Lạc',              'Z1', 0.5, 1),
 ('0905456789', N'Nhà',     NULL,              NULL,         N'Ngã tư Hòa Lạc, Quốc lộ 21A, Hòa Lạc',   'Z1', 1.2, 1)
) v (CPhone, Label, Receiver, Phone, Street, Zone, Km, Def)
JOIN dbo.Customers c ON c.Phone = v.CPhone
JOIN dbo.DeliveryZones z ON z.ZoneCode = v.Zone;
GO

/* ---------- Khuyến mãi ---------- */
DECLARE @now DATETIME2(0) = SYSDATETIME(), @owner INT = (SELECT StaffId FROM dbo.StaffAccounts WHERE Phone = '0903000111');
INSERT dbo.Promotions (PromoName, PromoType, CouponCode, ValueType, Value, MaxDiscount, MinOrder, ApplyCategoryId, RequiresCombo,
                       Channels, CustomerGroup, StartAt, EndAt, UsageLimit, PerCustomerLimit, UsedCount, StackRule, Priority, Status, EndedReason, CreatedBy)
SELECT v.Name, v.PType, v.Code, v.VType, v.Val, v.MaxD, v.MinO, c.CategoryId, v.Combo, v.Channels, v.Grp,
       DATEADD(DAY, v.StartIn, @now), DATEADD(DAY, v.EndIn, @now), v.Lim, v.PerC, v.Used, v.Stack, v.Prio, v.Status, v.Ended, @owner
FROM (VALUES
 (N'Chào khách mới giảm 10%',       'coupon',      'CHAO10',     'percent',  10,    50000, 200000, NULL,  0, 'web', 'new',     -21,  25,  500, 1,    186, 'shipping', 2, 'running',   NULL),
 (N'Đơn từ 500K giảm 30K',          'order_value', NULL,         'fixed',    30000, NULL,  500000, NULL,  0, 'web', NULL,      -5,   25,  NULL, NULL, 97,  'shipping', 3, 'running',   NULL),
 (N'Freeship khu vực Hòa Lạc',      'coupon',      'FREESHIPHL', 'freeship', 0,     20000, 300000, NULL,  0, 'web', NULL,      -35,  56,  1000, 10,   612, 'all',      5, 'running',   NULL),
 (N'Lẩu cuối tuần giảm 50K',        'coupon',      'LAU50',      'fixed',    50000, NULL,  0,      NULL,  1, 'web', NULL,      -2,   12,  200,  2,    41,  'shipping', 2, 'running',   NULL),
 (N'Flash sale bò Úc 20%',          'coupon',      'FLASH20',    'percent',  20,    100000, 0,     'bo',  0, 'web', NULL,      -1,   1,   50,   1,    50,  'none',     1, 'running',   NULL),
 (N'Noel ấm áp — giảm 50K',         'coupon',      'NOEL50',     'fixed',    50000, NULL,  600000, 'bo',  0, 'web', NULL,       14,  21,  300,  1,    0,   'shipping', 2, 'scheduled', NULL),
 (N'Giảm 15% sườn non cuối tuần',   'coupon',      'SUON15',     'percent',  15,    40000, 0,      'heo', 0, 'web', 'regular', -8,   1,   150,  2,    63,  'none',     2, 'paused',    NULL),
 (N'Black Friday thịt bò',          'coupon',      'BF2026',     'percent',  12,    80000, 400000, 'bo',  0, 'web', NULL,      -9,   -6,  400,  1,    400, 'shipping', 1, 'ended',     N'Hết thời gian')
) v (Name, PType, Code, VType, Val, MaxD, MinO, Cat, Combo, Channels, Grp, StartIn, EndIn, Lim, PerC, Used, Stack, Prio, Status, Ended)
LEFT JOIN dbo.Categories c ON c.CategoryCode = v.Cat;
GO

/* ---------- Đơn hàng: tạo & xử lý qua thủ tục ---------- */
DECLARE @owner INT = (SELECT StaffId FROM dbo.StaffAccounts WHERE Phone = '0903000111'),
        @hoa   INT = (SELECT StaffId FROM dbo.StaffAccounts WHERE Phone = '0903000222'),
        @lan   INT = (SELECT StaffId FROM dbo.StaffAccounts WHERE Phone = '0903000333'),
        @tuan  INT = (SELECT StaffId FROM dbo.StaffAccounts WHERE Phone = '0903000666'),
        @bao   INT = (SELECT StaffId FROM dbo.StaffAccounts WHERE Phone = '0903000777'),
        @z1 INT = (SELECT ZoneId FROM dbo.DeliveryZones WHERE ZoneCode = 'Z1'),
        @z2 INT = (SELECT ZoneId FROM dbo.DeliveryZones WHERE ZoneCode = 'Z2'),
        @tmr DATE = DATEADD(DAY, 1, CAST(SYSDATETIME() AS DATE)),
        @o INT, @code VARCHAR(20), @t DECIMAL(12,0), @h INT, @ref VARCHAR(40), @r INT;

-- tra id sản phẩm / quy cách theo SKU + gram
DECLARE @P TABLE (Sku VARCHAR(30), Grams INT NULL, ProductId INT, OptionId INT NULL);
INSERT @P SELECT p.Sku, o.Grams, p.ProductId, o.OptionId FROM dbo.Products p LEFT JOIN dbo.ProductOptions o ON o.ProductId = p.ProductId;

-- Đơn 1: khách vãng lai, web, COD — vẫn ở trạng thái "Mới"
DECLARE @i1 dbo.OrderItemInput;
INSERT @i1 SELECT 1, ProductId, OptionId, 2, N'Thái lát', NULL FROM @P WHERE Sku = 'HEO-BACHI' AND Grams = 500;
INSERT @i1 SELECT 2, ProductId, NULL, 1, NULL, NULL FROM @P WHERE Sku = 'KH-MUOI';
EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Hoàng Thị Yến', @ReceiverPhone = '0907123456', @Fulfillment = 'delivery',
     @AddressText = N'Thôn 1, Thạch Hòa, Hòa Lạc', @ZoneId = @z1, @DistanceKm = 0.6, @SlotDate = @tmr, @SlotStart = '08:00', @SlotEnd = '09:00',
     @PaymentMethod = 'cod', @Quiet = 1, @Items = @i1, @OrderId = @o OUTPUT;

-- Đơn 2: khách quen, VietQR + mã FREESHIPHL → thanh toán → xác nhận → soạn → giao thành công
DECLARE @i2 dbo.OrderItemInput;
INSERT @i2 SELECT 1, ProductId, OptionId, 1, N'Cắt steak', NULL FROM @P WHERE Sku = 'BO-THAN' AND Grams = 500;
INSERT @i2 SELECT 2, ProductId, OptionId, 1, N'Nguyên miếng', NULL FROM @P WHERE Sku = 'BO-BAP' AND Grams = 500;
EXEC dbo.sp_Order_Place @Channel = 'web', @CustomerId = 1, @ReceiverName = N'Nguyễn Hoàng Minh', @ReceiverPhone = '0912345678', @Fulfillment = 'delivery',
     @AddressText = N'Thôn 3, Thạch Hòa, Hòa Lạc', @ZoneId = @z1, @DistanceKm = 0.8, @SlotDate = @tmr, @SlotStart = '09:00', @SlotEnd = '10:00',
     @PaymentMethod = 'vietqr', @CouponCode = 'FREESHIPHL', @Quiet = 1, @Items = @i2, @OrderId = @o OUTPUT, @OrderCode = @code OUTPUT;
SELECT @t = Total FROM dbo.Orders WHERE OrderId = @o;
SET @ref = 'FT' + RIGHT(@code, 9);
EXEC dbo.sp_Payment_GatewayCallback @GatewayRef = @ref, @OrderCode = @code, @Amount = @t, @Success = 1;
EXEC dbo.sp_Payment_GatewayCallback @GatewayRef = @ref, @OrderCode = @code, @Amount = @t, @Success = 1;   -- cổng gửi lặp → chỉ đếm trùng
EXEC dbo.sp_Order_Confirm @o, @hoa;
EXEC dbo.sp_Order_StartPicking @o, @hoa;
UPDATE dbo.OrderItems SET IsPicked = 1 WHERE OrderId = @o;
EXEC dbo.sp_Order_MarkReady @o, @hoa;
EXEC dbo.sp_Delivery_Assign @o, @tuan, @owner;
EXEC dbo.sp_Delivery_Pickup @o, @tuan;
EXEC dbo.sp_Delivery_Start @o, @tuan;
EXEC dbo.sp_Delivery_Complete @o, @tuan, @ProofPhotoUrl = '/uploads/proof/dh2.jpg';
DECLARE @order2 INT = @o;

-- Đơn 3: khách quen đặt qua website cho đám giỗ, trả trước VietQR qua PayOS — đang soạn
DECLARE @i3 dbo.OrderItemInput;
INSERT @i3 SELECT 1, ProductId, OptionId, 3, N'Nguyên miếng', NULL FROM @P WHERE Sku = 'BO-BAP' AND Grams = 1000;
INSERT @i3 SELECT 2, ProductId, OptionId, 2, N'Thái lát', NULL FROM @P WHERE Sku = 'HEO-BACHI' AND Grams = 1000;
EXEC dbo.sp_Order_Place @Channel = 'web', @CustomerId = 3, @ReceiverName = N'Cô Ba', @ReceiverPhone = '0909111222', @Fulfillment = 'delivery',
     @AddressText = N'Chợ Hòa Lạc, Thạch Hòa, Hòa Lạc', @ZoneId = @z1, @DistanceKm = 1.7, @SlotDate = @tmr, @SlotStart = '06:00', @SlotEnd = '07:00',
     @PaymentMethod = 'vietqr', @CustomerNote = N'Giao trước 6h30, nấu đám giỗ', @Quiet = 1, @Items = @i3, @OrderId = @o OUTPUT, @OrderCode = @code OUTPUT;
SELECT @t = Total FROM dbo.Orders WHERE OrderId = @o;
SET @ref = 'FT' + RIGHT(@code, 9);
SET @code = RIGHT(@code, 9);   -- PayOS gửi orderCode dạng số
EXEC dbo.sp_Payment_GatewayCallback @GatewayRef = @ref, @OrderCode = @code, @Amount = @t, @Success = 1;
EXEC dbo.sp_Order_Confirm @o, @hoa;
EXEC dbo.sp_Order_StartPicking @o, @lan;

-- Đơn 4: set lẩu + mã LAU50, COD tiền mặt → shipper nộp COD → Chủ tiệm xác nhận
DECLARE @i4 dbo.OrderItemInput;
INSERT @i4 SELECT 1, ProductId, NULL, 1, NULL, NULL FROM @P WHERE Sku = 'SET-LAUBO2';
INSERT @i4 SELECT 2, ProductId, NULL, 2, NULL, NULL FROM @P WHERE Sku = 'HEO-XAY';
EXEC dbo.sp_Order_Place @Channel = 'web', @CustomerId = 2, @ReceiverName = N'Trần Thị Mai', @ReceiverPhone = '0987654321', @Fulfillment = 'delivery',
     @AddressText = N'Thôn 4, Tân Xã, Hòa Lạc', @ZoneId = @z1, @DistanceKm = 1.1, @SlotDate = @tmr, @SlotStart = '10:00', @SlotEnd = '11:00',
     @PaymentMethod = 'cod', @CouponCode = 'LAU50', @Quiet = 1, @Items = @i4, @OrderId = @o OUTPUT;
EXEC dbo.sp_Order_Confirm @o, @lan;
EXEC dbo.sp_Order_StartPicking @o, @lan;
UPDATE dbo.OrderItems SET IsPicked = 1 WHERE OrderId = @o;
EXEC dbo.sp_Order_MarkReady @o, @lan;
EXEC dbo.sp_Delivery_Assign @o, @bao, @owner;
EXEC dbo.sp_Delivery_Pickup @o, @bao;
EXEC dbo.sp_Delivery_Start @o, @bao;
EXEC dbo.sp_Delivery_Complete @o, @bao, @ProofPhotoUrl = '/uploads/proof/dh4.jpg', @CodMethod = 'cash', @CodConfirmed = 1;
EXEC dbo.sp_Cod_Submit @bao, @h OUTPUT;
SELECT @t = ExpectedAmount FROM dbo.CodHandovers WHERE HandoverId = @h;
EXEC dbo.sp_Cod_Confirm @h, @owner, @t;

-- Đơn 5: khách vãng lai mua hàng giá tốt -25 %, tự hủy khi đơn còn "Mới" → hàng trả về đúng lần nhập
DECLARE @i5 dbo.OrderItemInput;
INSERT @i5 SELECT 1, ProductId, OptionId, 1, N'Thái miếng', 25 FROM @P WHERE Sku = 'HEO-BACHI' AND Grams = 500;
INSERT @i5 SELECT 2, ProductId, NULL, 2, NULL, NULL FROM @P WHERE Sku = 'SC-BOLAT';
EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Phan Văn Lộc', @ReceiverPhone = '0939888777', @Fulfillment = 'pickup',
     @SlotDate = @tmr, @SlotStart = '16:00', @SlotEnd = '19:00', @PaymentMethod = 'vietqr', @Quiet = 1, @Items = @i5, @OrderId = @o OUTPUT;
EXEC dbo.sp_Order_Cancel @o, @CustomerPhone = '0939888777', @Reason = N'Đổi ý, không mua nữa';

-- Đơn 6: khách quen trả VietQR qua PayOS (webhook gửi orderCode dạng số), Chủ tiệm hủy vì hết hàng đúng quy cách → tự tạo yêu cầu hoàn → duyệt
DECLARE @i6 dbo.OrderItemInput;
INSERT @i6 SELECT 1, ProductId, OptionId, 1, N'Chặt khúc', NULL FROM @P WHERE Sku = 'HEO-SUON' AND Grams = 1000;
EXEC dbo.sp_Order_Place @Channel = 'web', @CustomerId = 5, @ReceiverName = N'Phạm Ngọc Ánh', @ReceiverPhone = '0978889900', @Fulfillment = 'delivery',
     @AddressText = N'Xóm Mới, Thạch Hòa, Hòa Lạc', @ZoneId = @z1, @DistanceKm = 1.4, @SlotDate = @tmr, @SlotStart = '16:00', @SlotEnd = '17:00',
     @PaymentMethod = 'vietqr', @Quiet = 1, @Items = @i6, @OrderId = @o OUTPUT, @OrderCode = @code OUTPUT;
SELECT @t = Total FROM dbo.Orders WHERE OrderId = @o;
SET @ref = 'FT' + RIGHT(@code, 9);
DECLARE @payosCode VARCHAR(20) = RIGHT(@code, 9);   -- PayOS: orderCode là số = phần số của mã đơn
EXEC dbo.sp_Payment_GatewayCallback @GatewayRef = @ref, @OrderCode = @payosCode, @Amount = @t, @Success = 1;
EXEC dbo.sp_Order_Confirm @o, @hoa;
EXEC dbo.sp_Order_Cancel @o, @ActorId = @owner, @Reason = N'Hết hàng', @Note = N'Sườn non lô mới chưa về kịp';
SELECT @r = RefundId FROM dbo.Refunds WHERE OrderId = @o;
EXEC dbo.sp_Refund_Decide @r, @owner, @Approve = 1, @GatewayRef = 'HOAN-FT0001';

-- Đơn 7: khách đặt qua website, nhận tại cửa hàng, thanh toán VietQR trước khi nhận
DECLARE @i7 dbo.OrderItemInput;
INSERT @i7 SELECT 1, ProductId, OptionId, 1, N'Chặt miếng', NULL FROM @P WHERE Sku = 'GA-DUI' AND Grams = 1000;
EXEC dbo.sp_Order_Place @Channel = 'web', @CustomerId = 8, @ReceiverName = N'Võ Thanh Sơn', @ReceiverPhone = '0905456789', @Fulfillment = 'pickup',
     @SlotDate = @tmr, @SlotStart = '07:00', @SlotEnd = '09:00', @PaymentMethod = 'vietqr', @Quiet = 1, @Items = @i7, @OrderId = @o OUTPUT, @OrderCode = @code OUTPUT;
SELECT @t = Total FROM dbo.Orders WHERE OrderId = @o;
SET @ref = 'FT' + RIGHT(@code, 9);
EXEC dbo.sp_Payment_GatewayCallback @GatewayRef = @ref, @OrderCode = @code, @Amount = @t, @Success = 1;
EXEC dbo.sp_Order_Confirm @o, @lan;
EXEC dbo.sp_Order_StartPicking @o, @lan;
UPDATE dbo.OrderItems SET IsPicked = 1 WHERE OrderId = @o;
EXEC dbo.sp_Order_MarkReady @o, @lan;
EXEC dbo.sp_Order_CompletePickup @o, @lan;

-- Đơn 8: giao thất bại (không liên lạc được) → chờ Chủ tiệm giao lại
DECLARE @i8 dbo.OrderItemInput;
INSERT @i8 SELECT 1, ProductId, NULL, 2, NULL, NULL FROM @P WHERE Sku = 'BO-DONG';
INSERT @i8 SELECT 2, ProductId, OptionId, 1, N'Thái lát', NULL FROM @P WHERE Sku = 'GA-UC' AND Grams = 500;
EXEC dbo.sp_Order_Place @Channel = 'web', @CustomerId = 4, @ReceiverName = N'Lê Quốc Huy', @ReceiverPhone = '0933222444', @Fulfillment = 'delivery',
     @AddressText = N'Khu ĐH FPT, Khu CNC Hòa Lạc', @ZoneId = @z2, @DistanceKm = 2.9, @SlotDate = @tmr, @SlotStart = '11:00', @SlotEnd = '12:00',
     @PaymentMethod = 'cod', @Quiet = 1, @Items = @i8, @OrderId = @o OUTPUT;
EXEC dbo.sp_Order_Confirm @o, @hoa;
EXEC dbo.sp_Order_StartPicking @o, @hoa;
UPDATE dbo.OrderItems SET IsPicked = 1 WHERE OrderId = @o;
EXEC dbo.sp_Order_MarkReady @o, @hoa;
EXEC dbo.sp_Delivery_Assign @o, @tuan, @owner;
EXEC dbo.sp_Delivery_Pickup @o, @tuan;
EXEC dbo.sp_Delivery_Start @o, @tuan;
EXEC dbo.sp_Delivery_Fail @o, @tuan, @Result = 'failed', @Reason = N'Không liên lạc được khách';

-- Đơn 9: khách mới dùng CHAO10, thanh toán VietQR thất bại → vẫn chờ thanh toán
DECLARE @i9 dbo.OrderItemInput;
INSERT @i9 SELECT 1, ProductId, OptionId, 1, N'Chặt khúc', NULL FROM @P WHERE Sku = 'HEO-SUON' AND Grams = 1000;
INSERT @i9 SELECT 2, ProductId, NULL, 1, NULL, NULL FROM @P WHERE Sku = 'SC-SUONRAM';
EXEC dbo.sp_Order_Place @Channel = 'web', @CustomerId = 7, @ReceiverName = N'Đặng Thùy Linh', @ReceiverPhone = '0938777123', @Fulfillment = 'delivery',
     @AddressText = N'Thôn 2, Bình Yên, Hòa Lạc', @ZoneId = @z1, @DistanceKm = 0.5, @SlotDate = @tmr, @SlotStart = '17:00', @SlotEnd = '18:00',
     @PaymentMethod = 'vietqr', @CouponCode = 'CHAO10', @Quiet = 1, @Items = @i9, @OrderId = @o OUTPUT, @OrderCode = @code OUTPUT;
SELECT @t = Total FROM dbo.Orders WHERE OrderId = @o;
SET @ref = 'FT' + RIGHT(@code, 9);
EXEC dbo.sp_Payment_GatewayCallback @GatewayRef = @ref, @OrderCode = @code, @Amount = @t, @Success = 0, @ErrorMessage = N'Khách hủy thanh toán trên app ngân hàng';

-- Đơn 10: combo nướng, đã xác nhận
DECLARE @i10 dbo.OrderItemInput;
INSERT @i10 SELECT 1, ProductId, NULL, 1, NULL, NULL FROM @P WHERE Sku = 'CB-NUONG4';
EXEC dbo.sp_Order_Place @Channel = 'web', @CustomerId = 1, @ReceiverName = N'Nguyễn Hoàng Minh', @ReceiverPhone = '0912345678', @Fulfillment = 'delivery',
     @AddressText = N'Lô E, Khu CNC Hòa Lạc, Thạch Thất', @ZoneId = @z2, @DistanceKm = 2.6, @SlotDate = @tmr, @SlotStart = '18:00', @SlotEnd = '19:00',
     @PaymentMethod = 'cod', @Quiet = 1, @Items = @i10, @OrderId = @o OUTPUT;
EXEC dbo.sp_Order_Confirm @o, @hoa;

-- Đơn 11–13: dữ liệu mẫu giữ ở trạng thái Mới để Staff thao tác trực tiếp trên Kanban.
DECLARE @i11 dbo.OrderItemInput;
INSERT @i11 SELECT 1, ProductId, OptionId, 1, N'Thái miếng', NULL FROM @P WHERE Sku = 'NT-GAN' AND Grams = 300;
EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Phạm Ngọc Anh', @ReceiverPhone = '0906111222', @Fulfillment = 'delivery',
     @AddressText = N'Thôn 3, Thạch Hòa, Hòa Lạc', @ZoneId = @z1, @DistanceKm = 1.2, @SlotDate = @tmr, @SlotStart = '10:00', @SlotEnd = '11:00',
     @PaymentMethod = 'cod', @CustomerNote = N'[DEMO-NEW-01]', @Quiet = 1, @Items = @i11, @OrderId = @o OUTPUT;

DECLARE @i12 dbo.OrderItemInput;
INSERT @i12 SELECT 1, ProductId, NULL, 2, NULL, NULL FROM @P WHERE Sku = 'KH-MUOI';
EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Trần Minh Châu', @ReceiverPhone = '0906333444', @Fulfillment = 'pickup',
     @SlotDate = @tmr, @SlotStart = '14:00', @SlotEnd = '15:00', @PaymentMethod = 'vietqr',
     @CustomerNote = N'[DEMO-NEW-02]', @Quiet = 1, @Items = @i12, @OrderId = @o OUTPUT, @OrderCode = @code OUTPUT;
SELECT @t = Total FROM dbo.Orders WHERE OrderId = @o;
EXEC dbo.sp_Payment_GatewayCallback @GatewayRef = 'DEMO-NEW-02-PAID', @OrderCode = @code, @Amount = @t, @Success = 1;

DECLARE @i13 dbo.OrderItemInput;
INSERT @i13 SELECT 1, ProductId, NULL, 1, NULL, NULL FROM @P WHERE Sku = 'BO-DONG';
EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Nguyễn Thu Hà', @ReceiverPhone = '0906555666', @Fulfillment = 'delivery',
     @AddressText = N'Khu Đại học FPT, Hòa Lạc', @ZoneId = @z2, @DistanceKm = 2.8, @SlotDate = @tmr, @SlotStart = '16:00', @SlotEnd = '17:00',
     @PaymentMethod = 'cod', @CustomerNote = N'[DEMO-NEW-03]', @Quiet = 1, @Items = @i13, @OrderId = @o OUTPUT;

DECLARE @i14 dbo.OrderItemInput;
INSERT @i14 SELECT 1, ProductId, NULL, 1, NULL, NULL FROM @P WHERE Sku = 'KH-MUOI';
EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Lê Quốc Bảo', @ReceiverPhone = '0906777888', @Fulfillment = 'delivery',
     @AddressText = N'Thôn 2, Bình Yên, Thạch Thất', @ZoneId = @z1, @DistanceKm = 1.8, @SlotDate = @tmr, @SlotStart = '18:00', @SlotEnd = '19:00',
     @PaymentMethod = 'cod', @CustomerNote = N'[DEMO-NEW-04]', @Quiet = 1, @Items = @i14, @OrderId = @o OUTPUT;

/* ---------- Phản ánh ---------- */
INSERT dbo.Feedbacks (CustomerId, ContactPhone, OrderId, ProductId, FeedbackType, Channel, Priority, Status, Title, Content, AssigneeId,
                      ReceivedAt, Resolution, ResolutionNote, ResolvedAt)
SELECT 1, '0912345678', @order2, p.ProductId, 'weight', 'zalo', 'normal', 'processing', N'Thăn bò thiếu cân',
       N'Gói thăn bò 500 g cân lại chỉ khoảng 450 g.', @hoa, DATEADD(MINUTE, -50, SYSDATETIME()), NULL, NULL, NULL
FROM dbo.Products p WHERE p.Sku = 'BO-THAN';
INSERT dbo.Feedbacks (CustomerId, ContactPhone, FeedbackType, Channel, Priority, Status, Title, Content, ReceivedAt, Resolution, ResolutionNote, ResolvedAt, AssigneeId)
VALUES (2, '0987654321', 'late', 'phone', 'low', 'resolved', N'Giao trễ khung giờ', N'Hẹn 10h nhưng 10h40 mới nhận.',
        DATEADD(DAY, -2, SYSDATETIME()), N'Xin lỗi & tặng mã', N'Gửi mã FREESHIPHL cho đơn sau', DATEADD(DAY, -2, DATEADD(HOUR, 1, SYSDATETIME())), @lan),
       (NULL, '0907123456', 'quality', 'web', 'high', 'new', N'Hỏi về nguồn gốc thịt heo', N'Thịt heo có giấy kiểm dịch không?',
        DATEADD(MINUTE, -20, SYSDATETIME()), NULL, NULL, NULL, NULL);

-- hoàn một phần cho phản ánh thiếu cân của đơn 2 (chờ Chủ tiệm duyệt)
DECLARE @fb INT = (SELECT TOP (1) FeedbackId FROM dbo.Feedbacks WHERE OrderId = @order2);
EXEC dbo.sp_Refund_Create @order2, 42000, N'Thiếu cân', @owner, @Note = N'Hoàn phần thiếu 50 g', @FeedbackId = @fb;
GO

PRINT N'03_seed.sql: đã nạp dữ liệu mẫu.';
SELECT OrderCode, Channel, Status, PaymentMethod, PaymentStatus, DeliveryStatus, Total, PaidAmount, RefundedAmount FROM dbo.Orders ORDER BY OrderId;
GO
