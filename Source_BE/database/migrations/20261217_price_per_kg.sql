/*
  Một giá/kg cho thịt cắt + làm tròn 500đ cho mọi giá bán tính ra (BR-48).
  - dbo.fn_RoundPrice: làm tròn bội số 500đ.
  - dbo.fn_ListPrice: giá quy cách của thịt cắt không lưu riêng nữa mà được tính từ giá/kg:
    fn_RoundPrice(giá/kg × gram ÷ 1000). Giá/kg = dòng giá của sản phẩm (OptionId NULL) trong bảng giá
    đang áp dụng, không có thì lấy Products.BasePrice.
  - Dữ liệu: mỗi bảng giá chỉ giữ MỘT dòng giá/kg cho mỗi sản phẩm cắt. Dòng 1kg được đổi thành dòng giá/kg
    (giữ nguyên PriceListItemId, lịch sử đổi giá và giá đã lên lịch); các dòng theo quy cách khác bị xóa.
  - Giá tốt cận hạn trong sp_Order_Place cũng làm tròn theo fn_RoundPrice.
  - Cách sơ chế của hàng cắt cố định (Nguyên tảng | Thái miếng) → xóa Products.PrepOptions nhập tay.
  Dòng giá cũ được sao lưu sang dbo.zz_PriceListItems_Bak_20261217 trước khi đổi.
  Chạy: npm run migrate:price-per-kg
*/
SET XACT_ABORT ON;
GO

CREATE OR ALTER FUNCTION dbo.fn_RoundPrice (@Value DECIMAL(18,2))
RETURNS DECIMAL(12,0)
AS
BEGIN
    RETURN ROUND(@Value / 500.0, 0) * 500;
END
GO

CREATE OR ALTER FUNCTION dbo.fn_ListPrice (@ProductId INT, @OptionId INT, @PlChannel VARCHAR(10))
RETURNS DECIMAL(12,0)
AS
BEGIN
    DECLARE @price DECIMAL(12,0), @grams INT;

    -- Thịt cắt: giá quy cách = giá/kg × gram ÷ 1000, làm tròn 500đ (BR-48); giá/kg của chính sản phẩm đó.
    IF @OptionId IS NOT NULL
    BEGIN
        SELECT @grams = Grams FROM dbo.ProductOptions WHERE OptionId = @OptionId AND ProductId = @ProductId;
        IF @grams IS NOT NULL
            RETURN dbo.fn_RoundPrice(dbo.fn_ListPrice(@ProductId, NULL, @PlChannel) * @grams / 1000.0);
    END

    -- Giá của sản phẩm (hàng cắt: giá/kg): ưu tiên bảng đúng kênh → bảng mặc định → bảng khác đang áp dụng
    -- → giá gốc sản phẩm.
    SELECT TOP (1) @price = i.Price
    FROM dbo.PriceListItems i
    JOIN dbo.PriceLists l ON l.PriceListId = i.PriceListId
    WHERE l.Status = 'active' AND l.EffectiveFrom <= CAST(SYSDATETIME() AS DATE)
      AND i.ProductId = @ProductId AND i.OptionId IS NULL
    ORDER BY
        CASE WHEN l.Channel = @PlChannel THEN 0 ELSE 1 END,
        l.IsDefault DESC,
        l.EffectiveFrom DESC,
        l.PriceListId DESC;

    IF @price IS NULL
        SELECT @price = BasePrice
        FROM dbo.Products
        WHERE ProductId = @ProductId;

    RETURN @price;
END
GO

BEGIN TRAN;

IF OBJECT_ID(N'dbo.zz_PriceListItems_Bak_20261217', N'U') IS NULL
    SELECT * INTO dbo.zz_PriceListItems_Bak_20261217 FROM dbo.PriceListItems;

-- 1. Dòng 1kg (nếu có) của từng (bảng giá × sản phẩm cắt)
IF OBJECT_ID(N'tempdb..#src') IS NOT NULL DROP TABLE #src;
SELECT i.PriceListId, p.ProductId, p.BasePrice, l.Status,
       KgLineId = MAX(CASE WHEN o.Grams = 1000 THEN i.PriceListItemId END),
       KgPrice  = MAX(CASE WHEN o.Grams = 1000 THEN i.Price END)
INTO #src
FROM dbo.PriceListItems i
JOIN dbo.PriceLists l ON l.PriceListId = i.PriceListId
JOIN dbo.Products p ON p.ProductId = i.ProductId AND p.ProductType = 'cut'
JOIN dbo.ProductOptions o ON o.OptionId = i.OptionId
GROUP BY i.PriceListId, p.ProductId, p.BasePrice, l.Status;

-- 2. Giá/kg: lấy giá dòng 1kg; bảng đang áp dụng mà không có dòng 1kg → giá/kg đang niêm yết (BasePrice);
--    bảng nháp / ngừng dùng → quy đổi từ dòng nặng nhất, làm tròn nghìn.
IF OBJECT_ID(N'tempdb..#perKg') IS NOT NULL DROP TABLE #perKg;
SELECT s.PriceListId, s.ProductId, s.KgLineId,
       PerKg = COALESCE(
           s.KgPrice,
           CASE WHEN s.Status = 'active' THEN s.BasePrice
                ELSE ROUND((SELECT TOP (1) i.Price * 1000.0 / o.Grams
                            FROM dbo.PriceListItems i
                            JOIN dbo.ProductOptions o ON o.OptionId = i.OptionId
                            WHERE i.PriceListId = s.PriceListId AND i.ProductId = s.ProductId
                            ORDER BY o.Grams DESC), -3) END)
INTO #perKg
FROM #src s;

-- 3. Dòng 1kg → dòng giá/kg (giữ PriceListItemId nên lịch sử đổi giá và giá đã lên lịch không mất)
UPDATE i
SET OptionId = NULL
FROM dbo.PriceListItems i
JOIN #perKg k ON k.KgLineId = i.PriceListItemId
WHERE NOT EXISTS (SELECT 1 FROM dbo.PriceListItems n
                  WHERE n.PriceListId = i.PriceListId AND n.ProductId = i.ProductId AND n.OptionId IS NULL);

-- 4. Sản phẩm chưa có dòng giá/kg → thêm mới
INSERT dbo.PriceListItems (PriceListId, ProductId, OptionId, Price)
SELECT k.PriceListId, k.ProductId, NULL, k.PerKg
FROM #perKg k
WHERE NOT EXISTS (SELECT 1 FROM dbo.PriceListItems n
                  WHERE n.PriceListId = k.PriceListId AND n.ProductId = k.ProductId AND n.OptionId IS NULL);

-- 5. Xóa các dòng giá theo quy cách của hàng cắt (giá quy cách giờ được tính từ giá/kg)
DELETE i
FROM dbo.PriceListItems i
JOIN dbo.Products p ON p.ProductId = i.ProductId AND p.ProductType = 'cut'
WHERE i.OptionId IS NOT NULL;

-- 6. ProductOptions.Price không còn dùng để bán (chỉ còn là giá niêm yết tham khảo) → tính lại cùng quy tắc
UPDATE o
SET Price = dbo.fn_RoundPrice(p.BasePrice * o.Grams / 1000.0)
FROM dbo.ProductOptions o
JOIN dbo.Products p ON p.ProductId = o.ProductId;

-- 7. Cách sơ chế cố định toàn hệ thống (Nguyên tảng | Thái miếng) → bỏ danh sách nhập tay theo sản phẩm
UPDATE dbo.Products SET PrepOptions = NULL WHERE PrepOptions IS NOT NULL;

DROP TABLE #perKg;
DROP TABLE #src;

COMMIT;
GO

-- Giá tốt cận hạn trong sp_Order_Place làm tròn theo cùng quy tắc (sửa ngay trên định nghĩa đang có trong DB)
DECLARE @def NVARCHAR(MAX) = OBJECT_DEFINITION(OBJECT_ID(N'dbo.sp_Order_Place'));
IF @def IS NULL THROW 51000, N'Không đọc được định nghĩa dbo.sp_Order_Place.', 1;
IF @def NOT LIKE N'%fn_RoundPrice(lp.Price * (100 - i.DealPct) / 100.0)%'
BEGIN
    IF @def NOT LIKE N'%ROUND(lp.Price * (100 - i.DealPct) / 100.0, -3)%'
        THROW 51000, N'sp_Order_Place không còn đoạn ROUND(lp.Price * (100 - i.DealPct) / 100.0, -3) — kiểm tra thủ công.', 1;
    SET @def = REPLACE(@def, N'ROUND(lp.Price * (100 - i.DealPct) / 100.0, -3)', N'dbo.fn_RoundPrice(lp.Price * (100 - i.DealPct) / 100.0)');
    -- OBJECT_DEFINITION trả về chữ CREATE → đổi thành CREATE OR ALTER để chạy lại trên proc đã có
    DECLARE @createAt INT = CHARINDEX(N'CREATE', @def);
    IF SUBSTRING(@def, @createAt + 6, 9) <> N' OR ALTER'
        SET @def = STUFF(@def, @createAt, 6, N'CREATE OR ALTER');
    EXEC sp_executesql @def;
END
GO
