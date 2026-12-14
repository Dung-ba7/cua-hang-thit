/*
  Bổ sung hạ tầng cho API quản trị catalog:
  - lưu lịch sử đổi giá;
  - bảo đảm hàm chọn giá có thứ tự xác định;
  - thêm index phục vụ tra giá và lọc sản phẩm.
  Migration chỉ bổ sung, không xóa bảng hay dữ liệu hiện có.
*/

IF OBJECT_ID(N'dbo.PriceChangeLogs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PriceChangeLogs (
        PriceChangeLogId BIGINT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_PriceChangeLogs PRIMARY KEY,
        PriceListId      INT NOT NULL
            CONSTRAINT FK_PriceChangeLogs_PriceLists
            REFERENCES dbo.PriceLists(PriceListId),
        PriceListItemId  INT NULL
            CONSTRAINT FK_PriceChangeLogs_PriceListItems
            REFERENCES dbo.PriceListItems(PriceListItemId)
            ON DELETE SET NULL,
        OldPrice         DECIMAL(12,0) NOT NULL,
        NewPrice         DECIMAL(12,0) NOT NULL,
        Reason           NVARCHAR(100) NOT NULL,
        ChangedBy        INT NULL
            CONSTRAINT FK_PriceChangeLogs_Staff
            REFERENCES dbo.StaffAccounts(StaffId),
        ChangedAt        DATETIME2(0) NOT NULL
            CONSTRAINT DF_PriceChangeLogs_ChangedAt DEFAULT SYSDATETIME()
    );

    CREATE INDEX IX_PriceChangeLogs_ListTime
        ON dbo.PriceChangeLogs(PriceListId, ChangedAt DESC);
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.PriceListItems')
      AND name = N'IX_PLItems_ProductOption'
)
    CREATE INDEX IX_PLItems_ProductOption
        ON dbo.PriceListItems(ProductId, OptionId, PriceListId)
        INCLUDE (Price);
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.PriceLists')
      AND name = N'IX_PriceLists_Resolve'
)
    CREATE INDEX IX_PriceLists_Resolve
        ON dbo.PriceLists(Channel, Status, EffectiveFrom DESC, PriceListId DESC)
        INCLUDE (IsDefault);
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.Products')
      AND name = N'IX_Products_Storage'
)
    CREATE INDEX IX_Products_Storage
        ON dbo.Products(StorageTypeId, Status);
GO

CREATE OR ALTER FUNCTION dbo.fn_ListPrice (
    @ProductId INT,
    @OptionId INT,
    @PlChannel VARCHAR(10)
)
RETURNS DECIMAL(12,0)
AS
BEGIN
    DECLARE @price DECIMAL(12,0);

    SELECT TOP (1) @price = i.Price
    FROM dbo.PriceListItems i
    JOIN dbo.PriceLists l ON l.PriceListId = i.PriceListId
    WHERE l.Status = 'active'
      AND l.EffectiveFrom <= CAST(SYSDATETIME() AS DATE)
      AND i.ProductId = @ProductId
      AND (i.OptionId = @OptionId OR (i.OptionId IS NULL AND @OptionId IS NULL))
    ORDER BY
        CASE WHEN l.Channel = @PlChannel THEN 0 ELSE 1 END,
        l.IsDefault DESC,
        l.EffectiveFrom DESC,
        l.PriceListId DESC;

    IF @price IS NULL
        SELECT @price = Price
        FROM dbo.ProductOptions
        WHERE OptionId = @OptionId AND ProductId = @ProductId;

    IF @price IS NULL
        SELECT @price = BasePrice
        FROM dbo.Products
        WHERE ProductId = @ProductId;

    RETURN @price;
END
GO
