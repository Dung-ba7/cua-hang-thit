/*
  Chuẩn hóa luồng xử lý đơn hàng đầu - cuối (Website -> Staff -> Manager -> Shipper):
  1. Chỉ Staff được Xác nhận đơn, Soạn hàng, Hoàn tất chuẩn bị (ready) và Xác nhận khách nhận tại tiệm (pickup).
  2. Khi Staff hoàn tất chuẩn bị (sp_Order_MarkReady), tự động tạo thông báo cho Manager (owner) để điều phối giao hàng.
  3. Bổ sung sp_Delivery_Unassign để Manager bỏ phân công khi shipper chưa đi giao.
  4. Gộp thao tác Shipper thành 2 chạm:
     - Chạm 1 (sp_Delivery_Start): Nhận hàng & bắt đầu đi giao (tự động ghi PickedAt + StartedAt, chuyển Status = 'delivering', DeliveryStatus = 'delivering').
     - Chạm 2 (sp_Delivery_Complete): Xác nhận giao thành công -> Status = 'completed', DeliveryStatus = 'delivered', báo thông báo hoàn tất cho Manager.
  5. Chuẩn hóa LinkUrl trong dbo.Notifications dùng OrderCode (DH...) thay vì OrderId số nguyên.
*/

-- Chuẩn hóa LinkUrl thông báo cũ (nếu đang trỏ theo OrderId số) sang OrderCode
UPDATE n
SET LinkUrl = CONCAT('/app/orders/', o.OrderCode)
FROM dbo.Notifications n
JOIN dbo.Orders o ON n.LinkUrl = CONCAT('/app/orders/', o.OrderId);

UPDATE n
SET LinkUrl = CONCAT('/shipper/orders/', o.OrderCode)
FROM dbo.Notifications n
JOIN dbo.Orders o ON n.LinkUrl = CONCAT('/shipper/orders/', o.OrderId);
GO

-- Cập nhật sp_Order_Place: ghi thông báo đơn website mới (LinkUrl theo OrderCode)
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

    IF @PaymentMethod IS NULL
       OR (@Channel = 'web' AND @PaymentMethod NOT IN ('cod', 'vietqr'))
       OR (@PaymentMethod = 'cash' AND @Fulfillment <> 'pickup')
       OR (@PaymentMethod = 'cod' AND @Fulfillment <> 'delivery')
       OR @PaymentMethod NOT IN ('cash', 'vietqr', 'bank', 'cod')
        THROW 51218, N'Hình thức thanh toán không phù hợp (COD chỉ cho đơn giao; tiền mặt chỉ khi nhận tại cửa hàng).', 1;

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

        INSERT dbo.Orders (OrderCode, StoreId, Channel, CustomerId, ReceiverName, ReceiverPhone, Fulfillment, AddressText, ZoneId, DistanceKm, Status,
                           SlotDate, SlotStart, SlotEnd, PaymentMethod, PaymentStatus, DeliveryStatus, Subtotal, ShippingFee, Discount,
                           PromotionId, CustomerNote, CreatedBy)
        VALUES (@OrderCode, @StoreId, 'web', @CustomerId, LTRIM(RTRIM(@ReceiverName)), @ReceiverPhone, @Fulfillment, @AddressText, @ZoneId, @DistanceKm,
                CASE WHEN @PaymentMethod IN ('vietqr', 'bank') THEN 'pay_pending' ELSE 'new' END,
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
                SELECT @m = CONCAT(N'Không đủ hàng "', ProductName, N'"', CASE WHEN @pct > 0 THEN CONCAT(N' giá tốt -', @pct, '%') ELSE '' END,
                                   N': cần ', @qty, CASE ProductType WHEN 'cut' THEN ' g' ELSE '' END,
                                   N', còn ', @got, CASE ProductType WHEN 'cut' THEN ' g' ELSE '' END, N'.')
                FROM dbo.Products WHERE ProductId = @prod;
                THROW 51231, @m, 1;
            END

            UPDATE b SET RemainingQty = b.RemainingQty - a.Take
            FROM dbo.StockBatches b JOIN @alloc a ON a.BatchId = b.BatchId;

            INSERT dbo.StockMovements (ProductId, BatchId, MoveType, Quantity, OrderItemId, CreatedBy)
            SELECT @prod, BatchId, 'order', -Take, @item, NULL FROM @alloc;

            SET @i += 1;
        END

        -- Thông báo đơn mới cho Chủ tiệm / Manager (Staff theo dõi qua badge Đơn hàng & Dashboard)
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

-- Cho phép trạng thái chờ thanh toán trước khi seed/callback chạy.
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID('dbo.Orders') AND name = 'CK_Orders_Status')
    ALTER TABLE dbo.Orders DROP CONSTRAINT CK_Orders_Status;
ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_Status
    CHECK (Status IN ('pay_pending', 'new', 'preparing', 'ready', 'delivering', 'completed', 'cancelled', 'failed', 'returned'));
GO

-- Ba đơn demo ở cột Mới. Guard theo CustomerNote để migration chạy lặp không sinh trùng.
DECLARE @demoDate DATE = DATEADD(DAY, 1, CAST(SYSDATETIME() AS DATE));
DECLARE @demoZone INT = (SELECT TOP (1) ZoneId FROM dbo.DeliveryZones WHERE IsActive = 1 ORDER BY Fee, ZoneId);
DECLARE @demoGan INT = (SELECT ProductId FROM dbo.Products WHERE Sku = 'NT-GAN');
DECLARE @demoGan300 INT = (SELECT TOP (1) OptionId FROM dbo.ProductOptions WHERE ProductId = @demoGan AND Grams = 300 AND IsActive = 1);
DECLARE @demoSalt INT = (SELECT ProductId FROM dbo.Products WHERE Sku = 'KH-MUOI');
DECLARE @demoBeef INT = (SELECT ProductId FROM dbo.Products WHERE Sku = 'BO-DONG');
DECLARE @demoItems dbo.OrderItemInput;
DECLARE @demoOrderId INT, @demoOrderCode VARCHAR(20);
DECLARE @demoTotal DECIMAL(12,0);

IF @demoGan IS NOT NULL AND @demoGan300 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE CustomerNote = N'[DEMO-NEW-01]')
BEGIN
    DELETE FROM @demoItems;
    INSERT @demoItems VALUES (1, @demoGan, @demoGan300, 1, N'Thái miếng', NULL);
    EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Phạm Ngọc Anh', @ReceiverPhone = '0906111222', @Fulfillment = 'delivery',
         @AddressText = N'Thôn 3, Thạch Hòa, Hòa Lạc', @ZoneId = @demoZone, @DistanceKm = 1.2,
         @SlotDate = @demoDate, @SlotStart = '10:00', @SlotEnd = '11:00', @PaymentMethod = 'cod',
         @CustomerNote = N'[DEMO-NEW-01]', @Quiet = 1, @Items = @demoItems, @OrderId = @demoOrderId OUTPUT, @OrderCode = @demoOrderCode OUTPUT;
END

IF @demoSalt IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE CustomerNote = N'[DEMO-NEW-02]')
BEGIN
    DELETE FROM @demoItems;
    INSERT @demoItems VALUES (1, @demoSalt, NULL, 2, NULL, NULL);
    EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Trần Minh Châu', @ReceiverPhone = '0906333444', @Fulfillment = 'pickup',
         @SlotDate = @demoDate, @SlotStart = '14:00', @SlotEnd = '15:00', @PaymentMethod = 'vietqr',
         @CustomerNote = N'[DEMO-NEW-02]', @Quiet = 1, @Items = @demoItems, @OrderId = @demoOrderId OUTPUT, @OrderCode = @demoOrderCode OUTPUT;
END

SELECT @demoOrderCode = OrderCode, @demoTotal = Total FROM dbo.Orders WHERE CustomerNote = N'[DEMO-NEW-02]';
IF @demoOrderCode IS NOT NULL
   AND EXISTS (SELECT 1 FROM dbo.Orders WHERE OrderCode = @demoOrderCode AND PaymentStatus <> 'paid')
   AND NOT EXISTS (SELECT 1 FROM dbo.Payments WHERE GatewayRef = 'DEMO-NEW-02-PAID')
    EXEC dbo.sp_Payment_GatewayCallback @GatewayRef = 'DEMO-NEW-02-PAID', @OrderCode = @demoOrderCode, @Amount = @demoTotal, @Success = 1;

IF @demoBeef IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE CustomerNote = N'[DEMO-NEW-03]')
BEGIN
    DELETE FROM @demoItems;
    INSERT @demoItems VALUES (1, @demoBeef, NULL, 1, NULL, NULL);
    EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Nguyễn Thu Hà', @ReceiverPhone = '0906555666', @Fulfillment = 'delivery',
         @AddressText = N'Khu Đại học FPT, Hòa Lạc', @ZoneId = @demoZone, @DistanceKm = 2.8,
         @SlotDate = @demoDate, @SlotStart = '16:00', @SlotEnd = '17:00', @PaymentMethod = 'cod',
         @CustomerNote = N'[DEMO-NEW-03]', @Quiet = 1, @Items = @demoItems, @OrderId = @demoOrderId OUTPUT, @OrderCode = @demoOrderCode OUTPUT;
END

IF @demoSalt IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE CustomerNote = N'[DEMO-NEW-04]')
BEGIN
    DELETE FROM @demoItems;
    INSERT @demoItems VALUES (1, @demoSalt, NULL, 1, NULL, NULL);
    EXEC dbo.sp_Order_Place @Channel = 'web', @ReceiverName = N'Lê Quốc Bảo', @ReceiverPhone = '0906777888', @Fulfillment = 'delivery',
         @AddressText = N'Thôn 2, Bình Yên, Thạch Thất', @ZoneId = @demoZone, @DistanceKm = 1.8,
         @SlotDate = @demoDate, @SlotStart = '18:00', @SlotEnd = '19:00', @PaymentMethod = 'cod',
         @CustomerNote = N'[DEMO-NEW-04]', @Quiet = 1, @Items = @demoItems, @OrderId = @demoOrderId OUTPUT, @OrderCode = @demoOrderCode OUTPUT;
END
GO

-- 1. Chỉ Staff mới được Xác nhận & Chuẩn bị hàng; gộp new → preparing trong một thao tác.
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

CREATE OR ALTER PROCEDURE dbo.sp_Order_StartPicking @OrderId INT, @ActorId INT
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.sp__CheckOrderStep @OrderId, @ActorId, 'staff', 'preparing', 51303;
END
GO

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

-- Gộp trạng thái cũ và đưa đơn chuyển khoản chưa đủ tiền ra khỏi workflow của Staff.
UPDATE dbo.Orders SET Status = 'preparing' WHERE Status = 'confirmed';
UPDATE oi SET IsPicked = 0
FROM dbo.OrderItems oi JOIN dbo.Orders o ON o.OrderId = oi.OrderId
WHERE o.PaymentMethod IN ('vietqr', 'bank') AND o.PaidAmount < o.Total AND o.Status IN ('new', 'preparing');
UPDATE dbo.Orders
SET Status = 'pay_pending', ConfirmedBy = NULL, ConfirmedAt = NULL, ReadyAt = NULL
WHERE PaymentMethod IN ('vietqr', 'bank') AND PaidAmount < Total AND Status IN ('new', 'preparing');
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID('dbo.Orders') AND name = 'CK_Orders_Status')
    ALTER TABLE dbo.Orders DROP CONSTRAINT CK_Orders_Status;
ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_Status
    CHECK (Status IN ('pay_pending', 'new', 'preparing', 'ready', 'delivering', 'completed', 'cancelled', 'failed', 'returned'));
GO

-- VietQR thành công mới kích hoạt đơn cho Staff: pay_pending → new.
CREATE OR ALTER PROCEDURE dbo.sp_Payment_GatewayCallback
    @GatewayRef VARCHAR(40), @OrderCode VARCHAR(20), @Amount DECIMAL(12,0), @Success BIT, @ErrorMessage NVARCHAR(200) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @orderId INT, @status VARCHAR(20), @total DECIMAL(12,0), @paid DECIMAL(12,0), @m NVARCHAR(400);
    IF LTRIM(RTRIM(ISNULL(@GatewayRef, ''))) = '' THROW 51500, N'Thiếu mã tham chiếu giao dịch của cổng thanh toán.', 1;
    SET @OrderCode = UPPER(LTRIM(RTRIM(@OrderCode)));
    IF @OrderCode LIKE '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]' SET @OrderCode = 'DH' + @OrderCode;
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

-- Nâng dữ liệu cũ đã thanh toán thành đơn mới đúng một lần.
DECLARE @activated TABLE (OrderId INT PRIMARY KEY);
UPDATE dbo.Orders
SET Status = 'new'
OUTPUT INSERTED.OrderId INTO @activated(OrderId)
WHERE Status = 'pay_pending' AND PaidAmount >= Total;
INSERT dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
SELECT s.StaffId, 'order_new', CONCAT(N'Đơn website mới ', o.OrderCode),
       CONCAT(o.ReceiverName, N' · ', CASE WHEN o.Fulfillment = 'delivery' THEN N'Giao tận nơi' ELSE N'Nhận tại tiệm' END,
              N' · đã thanh toán ', FORMAT(o.Total, 'N0', 'vi-VN'), N' ₫'),
       CONCAT('/app/orders/', o.OrderCode)
FROM @activated a JOIN dbo.Orders o ON o.OrderId = a.OrderId CROSS JOIN dbo.StaffAccounts s
WHERE s.Status = 'active' AND s.RoleCode IN ('owner', 'staff');
GO

-- Khách có thể hủy đơn đang chờ thanh toán hoặc đơn mới trước khi Staff xác nhận.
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

-- Khi Staff hoàn tất chuẩn bị (ready) -> gửi thông báo cho Manager (owner) để điều phối shipper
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

-- Đơn nhận tại tiệm: chỉ Staff bấm "Khách đã nhận hàng" để kết thúc luồng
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

-- 2. Manager (owner) phân công & bỏ phân công Shipper
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Assign @OrderId INT, @ShipperId INT, @ActorId INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @status VARCHAR(12), @dstatus VARCHAR(12), @fulfill VARCHAR(10), @cur INT, @fails INT, @m NVARCHAR(400);
    -- [Sửa nhanh] Cho Staff cũng được phân công (và sửa requireRole ở route).
    --   Trước: IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, ...
    --   Sau:   IF ISNULL(dbo.fn_ActorRole(@ActorId), '') NOT IN ('owner','staff') THROW 51001, ...
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, N'Chỉ Chủ tiệm mới phân công shipper.', 1;
    SELECT @status = Status, @dstatus = DeliveryStatus, @fulfill = Fulfillment, @cur = ShipperId FROM dbo.Orders WHERE OrderId = @OrderId;
    IF @status IS NULL THROW 51300, N'Không tìm thấy đơn hàng.', 1;
    IF @fulfill = 'pickup' THROW 51400, N'Đơn nhận tại cửa hàng, không cần giao.', 1;
    IF @dstatus IN ('picked', 'delivering') THROW 51402, N'Shipper đã nhận hàng đi giao, không thể đổi người giao.', 1;
    -- [Sửa nhanh] Chỉ cho phân công đơn đã soạn xong, KHÔNG cho đơn 'failed' giao lại.
    --   Trước: IF NOT (@status = 'ready' OR @status = 'failed')
    --   Sau:   IF @status <> 'ready'
    IF NOT (@status = 'ready' OR @status = 'failed')
    BEGIN
        SET @m = CONCAT(N'Đơn chưa được Staff chuẩn bị xong (trạng thái "', @status, N'").');
        THROW 51401, @m, 1;
    END
    -- [Sửa nhanh] Đổi số lần giao hụt tối đa (đang 2 lần).
    --   Trước: IF @fails >= 2 THROW 51403, ...
    --   Sau:   IF @fails >= 3 THROW 51403, ...   (cho 3 lần)
    SELECT @fails = COUNT(*) FROM dbo.DeliveryAttempts WHERE OrderId = @OrderId AND Result = 'failed';
    IF @fails >= 2 THROW 51403, N'Đơn đã giao thất bại 2 lần — liên hệ khách để hủy hoặc chuyển nhận tại cửa hàng.', 1;
    IF ISNULL(dbo.fn_ActorRole(@ShipperId), '') <> 'shipper' THROW 51404, N'Người được chọn không phải shipper đang làm việc.', 1;
    -- Shipper phải đang BẬT nhận đơn. [Sửa nhanh] Bỏ ràng buộc này thì xóa cả dòng IF dưới.
    -- [Sửa nhanh] Giới hạn mỗi shipper giao tối đa N đơn cùng lúc: thêm trước dòng này —
    --   DECLARE @active INT; SELECT @active = COUNT(*) FROM dbo.Orders WHERE ShipperId=@ShipperId AND DeliveryStatus IN ('assigned','picked','delivering');
    --   IF @active >= 5 THROW 51407, N'Shipper đang giao tối đa 5 đơn.', 1;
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

-- 3. Shipper Chạm 1: Nhận hàng & bắt đầu đi giao (gộp gọn 1 bước từ assigned -> delivering)
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Start @OrderId INT, @ShipperId INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @a INT = dbo.fn_OpenAttempt(@OrderId, @ShipperId), @assignedAt DATETIME2(0), @now DATETIME2(0) = SYSDATETIME();
    IF @a IS NULL THROW 51410, N'Đơn này không được phân công cho bạn.', 1;
    IF EXISTS (SELECT 1 FROM dbo.DeliveryAttempts WHERE AttemptId = @a AND StartedAt IS NOT NULL)
        THROW 51411, N'Đơn đang được giao rồi.', 1;
    -- [Sửa nhanh] Bắt shipper phải đang BẬT nhận đơn mới được bắt đầu giao — THÊM dòng:
    --   IF NOT EXISTS (SELECT 1 FROM dbo.StaffAccounts WHERE StaffId = @ShipperId AND IsOnDuty = 1) THROW 51405, N'Bạn đang tắt nhận đơn.', 1;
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

-- 4. Shipper Chạm 2: Xác nhận giao thành công -> Kết thúc luồng (completed) & báo Manager
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Complete
    @OrderId INT, @ShipperId INT, @ProofPhotoUrl VARCHAR(300), @CodMethod VARCHAR(10) = NULL, @CodConfirmed BIT = 0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @a INT = dbo.fn_OpenAttempt(@OrderId, @ShipperId), @due DECIMAL(12,0), @method VARCHAR(10),
            @code VARCHAR(20), @shipperName NVARCHAR(100), @m NVARCHAR(400);
    IF @a IS NULL THROW 51410, N'Đơn này không được phân công cho bạn.', 1;
    IF EXISTS (SELECT 1 FROM dbo.DeliveryAttempts WHERE AttemptId = @a AND StartedAt IS NULL) THROW 51413, N'Chưa bắt đầu giao đơn này.', 1;
    -- Ảnh bằng chứng BẮT BUỘC (chốt thật ở DB). [Sửa nhanh] Bỏ bắt buộc ảnh thì xóa dòng IF 51414 dưới.
    -- [Sửa nhanh] Bắt buộc ghi chú khi hoàn tất (2 bước): (1) ALTER TABLE dbo.DeliveryAttempts ADD CompleteNote NVARCHAR(200) NULL;
    --   (2) thêm tham số @Note NVARCHAR(200)=NULL, rồi: IF LTRIM(RTRIM(ISNULL(@Note,'')))='' THROW 51427, N'Vui lòng ghi chú khi hoàn tất.', 1;
    IF LTRIM(RTRIM(ISNULL(@ProofPhotoUrl, ''))) = '' THROW 51414, N'Cần chụp ảnh bằng chứng giao hàng.', 1;
    SELECT @due = Total - PaidAmount, @method = PaymentMethod, @code = OrderCode FROM dbo.Orders WHERE OrderId = @OrderId;
    SELECT @shipperName = FullName FROM dbo.StaffAccounts WHERE StaffId = @ShipperId;

    -- Đơn trả trước mà chưa đủ tiền thì chưa cho đóng, kẻo giao xong vẫn còn nợ.
    IF @method <> 'cod' AND @due > 0 THROW 51419, N'Đơn chưa thanh toán đủ — không thể hoàn tất giao.', 1;
    IF @method = 'cod' AND @due > 0
    BEGIN
        -- [Sửa nhanh] Thêm cách trả COD 'ewallet' (và sửa cả enum codMethod bên Zod delivery.schema.js).
        --   Trước: IF ISNULL(@CodMethod, '') NOT IN ('cash', 'transfer') THROW 51415, ...
        --   Sau:   IF ISNULL(@CodMethod, '') NOT IN ('cash', 'transfer', 'ewallet') THROW 51415, ...
        IF ISNULL(@CodMethod, '') NOT IN ('cash', 'transfer') THROW 51415, N'Chọn cách khách trả tiền: tiền mặt hoặc chuyển khoản.', 1;
        -- Bắt buộc shipper tick xác nhận đã thu đủ COD (chốt thật ở DB; Zod codConfirmed chỉ là lớp ngoài).
        -- [Sửa nhanh] Bỏ bắt buộc tick xác nhận thì xóa cả khối IF @CodConfirmed = 0 ... END dưới.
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

-- Báo giao không thành công (chuẩn hóa LinkUrl theo OrderCode)
CREATE OR ALTER PROCEDURE dbo.sp_Delivery_Fail @OrderId INT, @ShipperId INT, @Result VARCHAR(12), @Reason NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @a INT = dbo.fn_OpenAttempt(@OrderId, @ShipperId), @paid DECIMAL(12,0);
    IF @a IS NULL THROW 51410, N'Đơn này không được phân công cho bạn.', 1;
    IF EXISTS (SELECT 1 FROM dbo.DeliveryAttempts WHERE AttemptId = @a AND PickedAt IS NULL) THROW 51412, N'Chưa nhận hàng tại cửa hàng.', 1;
    -- 'failed' = giao hụt, đơn chờ giao lại · 'refused' = khách từ chối, đơn hoàn về (+ tự hoàn tiền nếu đã trả trước, xem dưới).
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
