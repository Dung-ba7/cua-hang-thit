-- Đồng bộ nhóm đang bật giảm cận hạn và ghi đè riêng: 1–2 ngày = 25%, hôm nay = 40%.
-- Giữ nguyên kiểu không giảm, sản phẩm ClearanceMode=none và DiscountDisabled của từng lô.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
UPDATE dbo.StorageTypes
SET Tier1Days = 2, Tier1Pct = 25, Tier2Days = 0, Tier2Pct = 40
WHERE Tier1Days IS NOT NULL;
UPDATE dbo.Products
SET ClrTier1Days = 2, ClrTier1Pct = 25, ClrTier2Days = 0, ClrTier2Pct = 40
WHERE ClearanceMode = 'custom';
COMMIT TRANSACTION;
