-- Làm mới HSD tương đối theo ngày hiện tại cho các lô mẫu đang mở bán trên bản demo FreshMeat
-- (tránh việc qua nửa đêm 16/12/2026 khiến toàn bộ lô thịt mát hết hạn 15/12 và sp_Job_Daily chuyển sang 'out').
-- Giữ nguyên các sản phẩm mẫu chủ đích hết hàng ('BO-GAU', 'HEO-NAC') và tạm ngừng ('HEO-SUON', 'GA-UC', 'NT-LONG').
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @today DATE = CAST(SYSDATETIME() AS DATE);

DECLARE @refresh TABLE (BatchId INT PRIMARY KEY, Sku VARCHAR(30), OffsetDays INT);
INSERT @refresh (BatchId, Sku, OffsetDays) VALUES
  -- Lô giá thường (DaysLeft > Tier1Days = 2)
  (1,  'HEO-BACHI',  4),
  (6,  'HEO-XAY',    4),
  (8,  'BO-THAN',    4),
  (10, 'BO-BAP',     5),
  (12, 'BO-DONG',    5),
  (13, 'GA-DUI',     4),
  (15, 'GA-NGUYEN',  4),
  (16, 'NT-GAN',     3),
  (17, 'SC-BOLAT',   4),
  (18, 'SC-SUONRAM', 4),
  -- Lô giá tốt cận hạn (DaysLeft = 1 -> giảm 25%; DaysLeft = 0 -> giảm 40%)
  (2,  'HEO-BACHI',  1),
  (3,  'HEO-BACHI',  0),
  (7,  'HEO-XAY',    1),
  (9,  'BO-THAN',    0);

UPDATE b
SET b.ExpiryDate = DATEADD(DAY, r.OffsetDays, @today)
FROM dbo.StockBatches b
JOIN dbo.Products p ON p.ProductId = b.ProductId
JOIN @refresh r ON r.BatchId = b.BatchId AND r.Sku = p.Sku
WHERE b.Note = N'Nhập đầu kỳ'
  AND b.Status = 'active'
  AND b.RemainingQty > 0;

-- Mở bán lại các sản phẩm vừa được làm mới tồn kho (không đụng sản phẩm 'paused' hoặc thực sự hết hàng)
UPDATE p
SET p.Status = 'selling'
FROM dbo.Products p
JOIN dbo.vw_ProductAvailability a ON a.ProductId = p.ProductId
WHERE p.Status = 'out'
  AND (a.SellableQty > 0 OR a.DealQty > 0);

COMMIT TRANSACTION;
