-- Chạy bằng npm run migrate:price-per-100g để các batch cùng một giao dịch.
-- Yêu cầu DB đang dùng bảng giá theo kg và sp_Order_Place gọi dbo.fn_DealPrice.
IF EXISTS (
    SELECT 1 FROM dbo.PriceListItems i
    JOIN dbo.Products p ON p.ProductId = i.ProductId
    WHERE p.ProductType = 'cut' AND i.OptionId IS NOT NULL
)
    THROW 51000, N'Còn dòng giá theo quy cách; cần chạy migrate:price-per-kg trước.', 1;

IF CHARINDEX(N'dbo.fn_DealPrice(i.ProductId, i.OptionId, i.DealPct, @plChannel)',
             ISNULL(OBJECT_DEFINITION(OBJECT_ID(N'dbo.sp_Order_Place')), N'')) = 0
    THROW 51000, N'sp_Order_Place chưa gọi fn_DealPrice; cần chạy migrate:price-per-kg-deal trước.', 1;

-- Giá/kg cũ hợp lệ là bội số 1.000. Không âm thầm mất độ chính xác nếu có dữ liệu ngoài quy tắc.
IF EXISTS (SELECT 1 FROM dbo.Products WHERE ProductType = 'cut' AND BasePrice % 10 <> 0)
   OR EXISTS (
       SELECT 1 FROM dbo.PriceListItems i
       JOIN dbo.Products p ON p.ProductId = i.ProductId
       WHERE p.ProductType = 'cut' AND (i.Price % 10 <> 0 OR i.ScheduledPrice % 10 <> 0)
   )
    THROW 51000, N'Có giá/kg cũ không chia hết cho 10. Kiểm tra giá trước khi đổi đơn vị.', 1;

UPDATE dbo.Products SET BasePrice = BasePrice / 10 WHERE ProductType = 'cut';

UPDATE i SET Price = i.Price / 10, ScheduledPrice = i.ScheduledPrice / 10
FROM dbo.PriceListItems i
JOIN dbo.Products p ON p.ProductId = i.ProductId
WHERE p.ProductType = 'cut' AND i.OptionId IS NULL;

UPDATE o SET Price = ROUND(p.BasePrice * o.Grams / 100.0, 0)
FROM dbo.ProductOptions o
JOIN dbo.Products p ON p.ProductId = o.ProductId
WHERE p.ProductType = 'cut';
GO

CREATE OR ALTER FUNCTION dbo.fn_ListPrice (@ProductId INT, @OptionId INT, @PlChannel VARCHAR(10))
RETURNS DECIMAL(12,0)
AS
BEGIN
    DECLARE @price DECIMAL(12,0), @grams INT;

    IF @OptionId IS NOT NULL
    BEGIN
        SELECT @grams = Grams FROM dbo.ProductOptions WHERE OptionId = @OptionId AND ProductId = @ProductId;
        IF @grams IS NOT NULL
            RETURN ROUND(dbo.fn_ListPrice(@ProductId, NULL, @PlChannel) * @grams / 100.0, 0);
    END

    SELECT TOP (1) @price = i.Price
    FROM dbo.PriceListItems i
    JOIN dbo.PriceLists l ON l.PriceListId = i.PriceListId
    WHERE l.Status = 'active' AND l.EffectiveFrom <= CAST(SYSDATETIME() AS DATE)
      AND i.ProductId = @ProductId AND i.OptionId IS NULL
    ORDER BY CASE WHEN l.Channel = @PlChannel THEN 0 ELSE 1 END,
             l.IsDefault DESC, l.EffectiveFrom DESC, l.PriceListId DESC;

    IF @price IS NULL
        SELECT @price = BasePrice FROM dbo.Products WHERE ProductId = @ProductId;

    RETURN @price;
END
GO

CREATE OR ALTER FUNCTION dbo.fn_DealPrice (@ProductId INT, @OptionId INT, @DealPct INT, @PlChannel VARCHAR(10))
RETURNS DECIMAL(12,0)
AS
BEGIN
    DECLARE @grams INT;
    IF @OptionId IS NOT NULL
        SELECT @grams = Grams FROM dbo.ProductOptions WHERE OptionId = @OptionId AND ProductId = @ProductId;

    IF @grams IS NOT NULL
        RETURN ROUND(dbo.fn_ListPrice(@ProductId, NULL, @PlChannel) * @grams * (100 - @DealPct) / 10000.0, 0);

    RETURN dbo.fn_RoundPrice(dbo.fn_ListPrice(@ProductId, @OptionId, @PlChannel) * (100 - @DealPct) / 100.0);
END
GO

EXEC sys.sp_addextendedproperty @name = N'FreshMeatCutPricePer100g', @value = 1;
GO
