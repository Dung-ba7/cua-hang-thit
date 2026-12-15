/*
  Chuẩn hóa nghiệp vụ chỉ đặt hàng qua Website (bỏ ĐT / Zalo / Facebook):
  - Chuyển dữ liệu hiện có ở Orders, Promotions, PriceLists về kênh 'web'.
  - Khóa constraint CK_Orders_Channel, CK_PriceLists_Channel, CK_Promo_Channels chỉ cho phép 'web'.
  - Cập nhật sp_Order_Place chỉ nhận @Channel = 'web'.
*/

-- 1. Chuẩn hóa Orders về kênh 'web'
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Orders_ByStaff' AND parent_object_id = OBJECT_ID(N'dbo.Orders'))
    ALTER TABLE dbo.Orders DROP CONSTRAINT CK_Orders_ByStaff;

IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Orders_Channel' AND parent_object_id = OBJECT_ID(N'dbo.Orders'))
    ALTER TABLE dbo.Orders DROP CONSTRAINT CK_Orders_Channel;

UPDATE dbo.Orders
SET Channel = 'web', CreatedBy = NULL
WHERE Channel <> 'web' OR CreatedBy IS NOT NULL;

ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_Channel CHECK (Channel IN ('web'));
GO

-- 2. Chuẩn hóa PriceLists về kênh 'web' (ngừng dùng bảng giá kênh 'order' nếu có)
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_PriceLists_Channel' AND parent_object_id = OBJECT_ID(N'dbo.PriceLists'))
    ALTER TABLE dbo.PriceLists DROP CONSTRAINT CK_PriceLists_Channel;

UPDATE dbo.PriceLists
SET Status = CASE WHEN IsDefault = 1 THEN Status ELSE 'archived' END,
    Channel = 'web'
WHERE Channel <> 'web';

ALTER TABLE dbo.PriceLists ADD CONSTRAINT CK_PriceLists_Channel CHECK (Channel IN ('web'));
GO

-- 3. Chuẩn hóa Promotions về kênh 'web'
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Promo_Channels' AND parent_object_id = OBJECT_ID(N'dbo.Promotions'))
    ALTER TABLE dbo.Promotions DROP CONSTRAINT CK_Promo_Channels;

UPDATE dbo.Promotions
SET Channels = 'web'
WHERE Channels <> 'web';

ALTER TABLE dbo.Promotions ADD CONSTRAINT CK_Promo_Channels CHECK (Channels = 'web');
GO

-- 4. Cập nhật sp_Order_Place: chỉ cho phép @Channel = 'web'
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
                ELSE ROUND(lp.Price * (100 - i.DealPct) / 100.0, -3) END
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

        IF @Fulfillment = 'delivery'
           AND (SELECT COUNT(*) FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK)
                WHERE StoreId = @StoreId AND SlotDate = @SlotDate AND SlotStart = @SlotStart AND Fulfillment = 'delivery' AND Status <> 'cancelled') >= @cap
            THROW 51230, N'Khung giờ này đã đủ đơn, vui lòng chọn khung khác.', 1;

        IF @promoId IS NOT NULL
        BEGIN
            UPDATE dbo.Promotions SET UsedCount = UsedCount + 1
            WHERE PromotionId = @promoId AND (UsageLimit IS NULL OR UsedCount < UsageLimit);
            IF @@ROWCOUNT = 0 THROW 51228, N'Mã khuyến mãi đã hết lượt sử dụng.', 1;
        END

        DECLARE @prefix VARCHAR(10) = 'DH' + FORMAT(@today, 'yyMMdd'), @seq INT;
        SELECT @seq = ISNULL(MAX(CAST(RIGHT(OrderCode, 3) AS INT)), 0) + 1
        FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK) WHERE OrderCode LIKE @prefix + '___';
        SET @OrderCode = @prefix + RIGHT('00' + CAST(@seq AS VARCHAR(3)), 3);

        INSERT dbo.Orders (OrderCode, StoreId, Channel, CustomerId, ReceiverName, ReceiverPhone, Fulfillment, AddressText, ZoneId, DistanceKm,
                           SlotDate, SlotStart, SlotEnd, PaymentMethod, PaymentStatus, DeliveryStatus, Subtotal, ShippingFee, Discount,
                           PromotionId, CustomerNote, CreatedBy)
        VALUES (@OrderCode, @StoreId, 'web', @CustomerId, LTRIM(RTRIM(@ReceiverName)), @ReceiverPhone, @Fulfillment, @AddressText, @ZoneId, @DistanceKm,
                @SlotDate, @SlotStart, @SlotEnd, @PaymentMethod,
                CASE @PaymentMethod WHEN 'cod' THEN 'cod_pending' ELSE 'unpaid' END,
                CASE WHEN @Fulfillment = 'delivery' THEN 'unassigned' ELSE 'none' END,
                @sub, @fee, @disc, @promoId, @CustomerNote, NULL);
        SET @OrderId = SCOPE_IDENTITY();

        DECLARE @ids TABLE (OrderItemId INT, LineNum SMALLINT);
        INSERT dbo.OrderItems (OrderId, LineNum, ProductId, OptionId, PrepNote, Quantity, UnitPrice, DealPct)
        OUTPUT inserted.OrderItemId, inserted.LineNum INTO @ids
        SELECT @OrderId, LineNum, ProductId, OptionId, PrepNote, Quantity, UnitPrice, DealPct FROM @L;
        UPDATE l SET OrderItemId = i.OrderItemId FROM @L l JOIN @ids i ON i.LineNum = l.LineNum;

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
                SELECT @m = CONCAT(N'"', ProductName, N'" không đủ tồn kho (cần ', @qty, N', còn ', @got, N').')
                FROM dbo.Products WHERE ProductId = @prod;
                THROW 51231, @m, 1;
            END

            UPDATE b SET RemainingQty = b.RemainingQty - a.Take
            FROM dbo.StockBatches b JOIN @alloc a ON a.BatchId = b.BatchId;

            INSERT dbo.StockMovements (ProductId, BatchId, MoveType, Quantity, OrderItemId, CreatedBy)
            SELECT @prod, BatchId, 'order', -Take, @item, NULL FROM @alloc;

            SET @i += 1;
        END

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO
