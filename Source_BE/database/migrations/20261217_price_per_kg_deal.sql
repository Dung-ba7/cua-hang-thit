/*
  Giá tốt cận hạn của thịt cắt cũng giữ đúng tỉ lệ quy cách: 2 × 500g = 1kg (BR-48).
  Cần chạy sau 20261217_price_per_kg.sql (dùng dbo.fn_RoundPrice).
  - Hàng cắt: giảm trên GIÁ/KG rồi làm tròn nghìn (giá/kg luôn chẵn nghìn) → mới tính từng quy cách (làm tròn 500đ).
    Giảm thẳng trên giá quy cách rồi làm tròn 500đ sẽ làm 2 × 500g lệch 1kg tới 500₫.
  - Hàng đóng sẵn / combo: giảm trên giá bán, làm tròn 500đ.
  Toàn bộ gom trong dbo.fn_DealPrice; sp_Order_Place gọi hàm này thay vì tự nhân phần trăm.
  Mã giảm giá đơn hàng không đổi: vẫn áp trên tổng tiền dòng ở bước sau (sau khi đã có giá tốt).
  Chạy: npm run migrate:price-per-kg-deal
*/
CREATE OR ALTER FUNCTION dbo.fn_DealPrice (@ProductId INT, @OptionId INT, @DealPct INT, @PlChannel VARCHAR(10))
RETURNS DECIMAL(12,0)
AS
BEGIN
    DECLARE @grams INT;
    IF @OptionId IS NOT NULL
        SELECT @grams = Grams FROM dbo.ProductOptions WHERE OptionId = @OptionId AND ProductId = @ProductId;

    -- Thịt cắt: giá/kg sau giảm (làm tròn nghìn) × gram ÷ 1000, làm tròn 500đ
    IF @grams IS NOT NULL
    BEGIN
        DECLARE @dealPerKg DECIMAL(12,0) =
            ROUND(dbo.fn_ListPrice(@ProductId, NULL, @PlChannel) * (100 - @DealPct) / 100.0, -3);
        RETURN dbo.fn_RoundPrice(@dealPerKg * @grams / 1000.0);
    END

    -- Hàng đóng sẵn / combo: giá bán × (100 − pct)%, làm tròn 500đ
    RETURN dbo.fn_RoundPrice(dbo.fn_ListPrice(@ProductId, @OptionId, @PlChannel) * (100 - @DealPct) / 100.0);
END
GO

-- sp_Order_Place: dòng "giá tốt" tính qua dbo.fn_DealPrice (sửa ngay trên định nghĩa đang có trong DB)
DECLARE @def NVARCHAR(MAX) = OBJECT_DEFINITION(OBJECT_ID(N'dbo.sp_Order_Place'));
IF @def IS NULL THROW 51000, N'Không đọc được định nghĩa dbo.sp_Order_Place.', 1;
IF @def NOT LIKE N'%dbo.fn_DealPrice(i.ProductId, i.OptionId, i.DealPct, @plChannel)%'
BEGIN
    IF @def NOT LIKE N'%dbo.fn_RoundPrice(lp.Price * (100 - i.DealPct) / 100.0)%'
        THROW 51000, N'sp_Order_Place không còn đoạn dbo.fn_RoundPrice(lp.Price * (100 - i.DealPct) / 100.0) — chạy migrate:price-per-kg trước, hoặc kiểm tra thủ công.', 1;
    SET @def = REPLACE(@def, N'dbo.fn_RoundPrice(lp.Price * (100 - i.DealPct) / 100.0)', N'dbo.fn_DealPrice(i.ProductId, i.OptionId, i.DealPct, @plChannel)');
    -- OBJECT_DEFINITION trả về chữ CREATE → đổi thành CREATE OR ALTER để chạy lại trên proc đã có
    DECLARE @createAt INT = CHARINDEX(N'CREATE', @def);
    IF SUBSTRING(@def, @createAt + 6, 9) <> N' OR ALTER'
        SET @def = STUFF(@def, @createAt, 6, N'CREATE OR ALTER');
    EXEC sp_executesql @def;
END
GO
