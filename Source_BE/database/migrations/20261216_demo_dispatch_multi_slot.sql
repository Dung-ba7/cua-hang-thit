-- Bổ sung 3 đơn giao hàng đã sẵn sàng (chưa phân công) dùng chung khung giờ 10:00–11:00 và 18:00–19:00
-- để test điều phối & gán nhanh cả khung (khi mỗi khung có >= 2 đơn).

DECLARE @demoDate DATE = DATEADD(DAY, 1, CAST(SYSDATETIME() AS DATE));
DECLARE @z1 INT = (SELECT TOP (1) ZoneId FROM dbo.DeliveryZones WHERE ZoneCode = 'Z1' AND IsActive = 1);
DECLARE @z2 INT = ISNULL((SELECT TOP (1) ZoneId FROM dbo.DeliveryZones WHERE ZoneCode = 'Z2' AND IsActive = 1), @z1);
DECLARE @staffId INT = (SELECT TOP (1) StaffId FROM dbo.StaffAccounts WHERE RoleCode = 'staff' AND Status = 'active' ORDER BY StaffId);

DECLARE @pBeef INT = (SELECT ProductId FROM dbo.Products WHERE Sku = 'BO-DONG');
DECLARE @pSalt INT = (SELECT ProductId FROM dbo.Products WHERE Sku = 'KH-MUOI');

DECLARE @items dbo.OrderItemInput;
DECLARE @oid INT, @ocode VARCHAR(20), @itemId INT;

-- 1. Khung 10:00 – 11:00 (Thạch Hòa, Hòa Lạc)
IF @pBeef IS NOT NULL AND @staffId IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE CustomerNote = N'[DEMO-READY-01]')
BEGIN
    DELETE FROM @items;
    INSERT @items VALUES (1, @pBeef, NULL, 1, NULL, NULL);
    EXEC dbo.sp_Order_Place
         @Channel = 'web', @ReceiverName = N'Nguyễn Minh Đức', @ReceiverPhone = '0912333111', @Fulfillment = 'delivery',
         @AddressText = N'Thôn 2, Thạch Hòa, Hòa Lạc', @ZoneId = @z1, @DistanceKm = 1.4,
         @SlotDate = @demoDate, @SlotStart = '10:00', @SlotEnd = '11:00', @PaymentMethod = 'cod',
         @CustomerNote = N'[DEMO-READY-01]', @Quiet = 1, @Items = @items, @OrderId = @oid OUTPUT, @OrderCode = @ocode OUTPUT;
    EXEC dbo.sp_Order_Confirm @OrderId = @oid, @ActorId = @staffId;
    SELECT TOP (1) @itemId = OrderItemId FROM dbo.OrderItems WHERE OrderId = @oid;
    EXEC dbo.sp_Order_MarkItemPicked @OrderItemId = @itemId, @ActorId = @staffId, @Picked = 1;
    EXEC dbo.sp_Order_MarkReady @OrderId = @oid, @ActorId = @staffId, @PackingNote = NULL;
END

-- 2. Khung 10:00 – 11:00 (Tân Xã, Hòa Lạc)
IF @pBeef IS NOT NULL AND @pSalt IS NOT NULL AND @staffId IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE CustomerNote = N'[DEMO-READY-02]')
BEGIN
    DELETE FROM @items;
    INSERT @items VALUES (1, @pBeef, NULL, 1, NULL, NULL);
    INSERT @items VALUES (2, @pSalt, NULL, 2, NULL, NULL);
    EXEC dbo.sp_Order_Place
         @Channel = 'web', @ReceiverName = N'Hoàng Lan Anh', @ReceiverPhone = '0912444222', @Fulfillment = 'delivery',
         @AddressText = N'Thôn 4, Tân Xã, Hòa Lạc', @ZoneId = @z1, @DistanceKm = 1.9,
         @SlotDate = @demoDate, @SlotStart = '10:00', @SlotEnd = '11:00', @PaymentMethod = 'cod',
         @CustomerNote = N'[DEMO-READY-02]', @Quiet = 1, @Items = @items, @OrderId = @oid OUTPUT, @OrderCode = @ocode OUTPUT;
    EXEC dbo.sp_Order_Confirm @OrderId = @oid, @ActorId = @staffId;
    UPDATE dbo.OrderItems SET IsPicked = 1 WHERE OrderId = @oid;
    EXEC dbo.sp_Order_MarkReady @OrderId = @oid, @ActorId = @staffId, @PackingNote = NULL;
END

-- 3. Khung 18:00 – 19:00 (Bình Yên, Thạch Thất)
IF @pBeef IS NOT NULL AND @staffId IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE CustomerNote = N'[DEMO-READY-03]')
BEGIN
    DELETE FROM @items;
    INSERT @items VALUES (1, @pBeef, NULL, 2, NULL, NULL);
    EXEC dbo.sp_Order_Place
         @Channel = 'web', @ReceiverName = N'Bùi Tuấn Kiệt', @ReceiverPhone = '0912555333', @Fulfillment = 'delivery',
         @AddressText = N'Thôn 2, Bình Yên, Thạch Thất', @ZoneId = @z2, @DistanceKm = 2.5,
         @SlotDate = @demoDate, @SlotStart = '18:00', @SlotEnd = '19:00', @PaymentMethod = 'cod',
         @CustomerNote = N'[DEMO-READY-03]', @Quiet = 1, @Items = @items, @OrderId = @oid OUTPUT, @OrderCode = @ocode OUTPUT;
    EXEC dbo.sp_Order_Confirm @OrderId = @oid, @ActorId = @staffId;
    SELECT TOP (1) @itemId = OrderItemId FROM dbo.OrderItems WHERE OrderId = @oid;
    EXEC dbo.sp_Order_MarkItemPicked @OrderItemId = @itemId, @ActorId = @staffId, @Picked = 1;
    EXEC dbo.sp_Order_MarkReady @OrderId = @oid, @ActorId = @staffId, @PackingNote = NULL;
END
GO
