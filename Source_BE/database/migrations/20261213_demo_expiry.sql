-- Chỉ chạy trên bản demo FreshMeat đã nạp ngày 10/12/2026, không chạy trên kho thật.
-- Đối chiếu BatchId, SKU, lượng nhập, HSD gốc và ghi chú để không đụng các lô nhập sau.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @target DATE = '20261215', @asOf DATE = '20261213';
DECLARE @demo TABLE (BatchId INT PRIMARY KEY, Sku VARCHAR(30), InitialQty INT, OriginalExpiry DATE);
INSERT @demo VALUES
 (1, 'HEO-BACHI', 15000, '20261212'), (2, 'HEO-BACHI', 5000, '20261211'), (3, 'HEO-BACHI', 2600, '20261210'),
 (6, 'HEO-XAY', 20, '20261212'), (7, 'HEO-XAY', 4, '20261211'),
 (8, 'BO-THAN', 8000, '20261212'), (9, 'BO-THAN', 1800, '20261210'),
 (13, 'GA-DUI', 10400, '20261212'), (15, 'GA-NGUYEN', 6000, '20261212'),
 (16, 'NT-GAN', 2100, '20261211'), (17, 'SC-BOLAT', 30, '20261212'), (18, 'SC-SUONRAM', 16, '20261212');

IF EXISTS (
    SELECT 1 FROM @demo d
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.StockBatches b JOIN dbo.Products p ON p.ProductId = b.ProductId
        WHERE b.BatchId = d.BatchId AND p.Sku = d.Sku AND b.InitialQty = d.InitialQty
          AND b.Note = N'Nhập đầu kỳ' AND b.ExpiryDate IN (d.OriginalExpiry, @target)
    )
)
    THROW 50001, N'Dữ liệu lô không khớp bản demo ngày 10/12/2026.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.StockBatches b JOIN dbo.Products p ON p.ProductId = b.ProductId
               WHERE b.BatchId = 21 AND p.Sku = 'HEO-SUON' AND b.Note = N'Nhập đầu kỳ' AND b.ExpiryDate = '20261209' AND b.RemainingQty > 0)
   OR NOT EXISTS (SELECT 1 FROM dbo.StockBatches b JOIN dbo.Products p ON p.ProductId = b.ProductId
                  WHERE b.BatchId = 20 AND p.Sku = 'GA-UC' AND b.Note = N'Nhập đầu kỳ' AND b.ExpiryDate = '20261209' AND b.RemainingQty > 0)
   OR NOT EXISTS (SELECT 1 FROM dbo.Products WHERE Sku = 'NT-LONG' AND Status = 'paused')
   OR EXISTS (SELECT 1 FROM dbo.StockBatches b JOIN dbo.Products p ON p.ProductId = b.ProductId
              WHERE p.Sku IN ('HEO-SUON', 'GA-UC', 'NT-LONG') AND b.Status = 'active' AND b.RemainingQty > 0
                AND b.ExpiryDate >= @asOf)
    THROW 50002, N'Ba sản phẩm tạm ngừng không khớp mẫu hết hạn hoặc đang có lô còn hạn.', 1;

UPDATE b SET ExpiryDate = @target
FROM dbo.StockBatches b JOIN @demo d ON d.BatchId = b.BatchId
WHERE b.Status = 'active' AND b.RemainingQty > 0 AND b.ExpiryDate = d.OriginalExpiry;

DECLARE @seedLot TABLE (BatchId INT, ProductId INT, ReceivedBy INT, ReceivedAt DATETIME2(0));
INSERT dbo.StockBatches (ProductId, ReceivedAt, ExpiryDate, InitialQty, RemainingQty, ReceivedBy, Note)
OUTPUT inserted.BatchId, inserted.ProductId, inserted.ReceivedBy, inserted.ReceivedAt INTO @seedLot
SELECT p.ProductId, b.ReceivedAt, b.ExpiryDate, 1000, 1000, b.ReceivedBy, N'Lô mẫu hết hạn — tạm ngừng bán'
FROM dbo.Products p CROSS JOIN dbo.StockBatches b
WHERE p.Sku = 'NT-LONG' AND b.BatchId = 20
  AND NOT EXISTS (SELECT 1 FROM dbo.StockBatches existing WHERE existing.ProductId = p.ProductId);

INSERT dbo.StockMovements (ProductId, BatchId, MoveType, Quantity, Reason, CreatedBy, CreatedAt)
SELECT ProductId, BatchId, 'in', 1000, N'Lô mẫu hết hạn — tạm ngừng bán', ReceivedBy, ReceivedAt FROM @seedLot;

UPDATE dbo.Products SET Status = 'paused'
WHERE Sku IN ('HEO-SUON', 'GA-UC') AND Status <> 'paused';

COMMIT TRANSACTION;
