-- Chỉ cho snapshot lô mẫu tháng 12/2026 đã xác minh; không dùng cho hàng thật.
-- Chạy qua npm run migrate:demo-expiry-plus-3 để kiểm tra và ghi trong cùng giao dịch.
DECLARE @demo TABLE (BatchId INT PRIMARY KEY, Sku VARCHAR(30), InitialQty INT, PreviousExpiry DATE);
INSERT @demo VALUES
 (1, 'HEO-BACHI', 15000, '20261220'), (2, 'HEO-BACHI', 5000, '20261217'), (3, 'HEO-BACHI', 2600, '20261216'),
 (4, 'HEO-SUON', 10000, '20261212'), (5, 'HEO-SUON', 2600, '20261211'),
 (6, 'HEO-XAY', 20, '20261220'), (7, 'HEO-XAY', 4, '20261217'),
 (8, 'BO-THAN', 8000, '20261220'), (9, 'BO-THAN', 1800, '20261216'), (10, 'BO-BAP', 8800, '20261221'),
 (11, 'BO-DONG', 36, '20270409'), (12, 'BO-DONG', 6, '20261221'),
 (13, 'GA-DUI', 10400, '20261220'), (14, 'GA-UC', 2600, '20261211'), (15, 'GA-NGUYEN', 6000, '20261220'),
 (16, 'NT-GAN', 2100, '20261219'), (17, 'SC-BOLAT', 30, '20261220'), (18, 'SC-SUONRAM', 16, '20261220'),
 (19, 'KH-MUOI', 80, '20271006'), (20, 'GA-UC', 1200, '20261209'), (21, 'HEO-SUON', 800, '20261209'),
 (22, 'NT-LONG', 1000, '20261209');

DECLARE @count INT = (SELECT COUNT(*) FROM @demo), @before INT, @after INT;
SELECT @before = COUNT(CASE WHEN b.ExpiryDate = d.PreviousExpiry THEN 1 END),
       @after = COUNT(CASE WHEN b.ExpiryDate = DATEADD(DAY, 3, d.PreviousExpiry) THEN 1 END)
FROM @demo d
JOIN dbo.StockBatches b WITH (UPDLOCK, HOLDLOCK) ON b.BatchId = d.BatchId AND b.InitialQty = d.InitialQty
JOIN dbo.Products p ON p.ProductId = b.ProductId AND p.Sku = d.Sku
WHERE b.Note = CASE WHEN d.BatchId = 22 THEN N'Lô mẫu hết hạn — tạm ngừng bán' ELSE N'Nhập đầu kỳ' END;

IF @after = @count
BEGIN
    SELECT 0 AS UpdatedBatches;
    RETURN;
END;

IF @before <> @count
    THROW 51000, N'Hạn sử dụng hoặc thông tin lô không khớp snapshot demo. Không cập nhật.', 1;

UPDATE b SET ExpiryDate = DATEADD(DAY, 3, d.PreviousExpiry)
FROM dbo.StockBatches b
JOIN @demo d ON b.BatchId = d.BatchId;

SELECT @@ROWCOUNT AS UpdatedBatches;
