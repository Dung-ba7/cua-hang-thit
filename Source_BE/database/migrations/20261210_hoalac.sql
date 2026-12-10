/* FreshMeat: migrate existing sample data from Quan 3 to Hoa Lac.
   Run against the existing FreshMeat database in SSMS, or use sqlcmd -f 65001 -b.
   Updates data only. Re-running after a successful migration changes zero rows.
   Follow MIGRATION_DB_SQL_TO_HOALAC.md; preserve IDs, fees and business logic. */
USE [FreshMeat];
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @StoreId INT, @StoreCount INT;
    DECLARE @Changes TABLE (Entity VARCHAR(30), Changed INT);

    SELECT @StoreId = MAX(StoreId), @StoreCount = COUNT(*)
    FROM dbo.Stores WITH (UPDLOCK, HOLDLOCK)
    WHERE StoreCode IN ('Q3', 'HL')
      AND StoreName IN (N'FreshMeat Quận 3', N'FreshMeat Hòa Lạc');

    IF @StoreCount <> 1
        THROW 51000, 'Expected exactly one FreshMeat Q3/HL store; no data migrated.', 1;

    UPDATE dbo.Stores
    SET StoreCode = CASE WHEN StoreCode = 'Q3' THEN 'HL' ELSE StoreCode END,
        StoreName = CASE WHEN StoreName = N'FreshMeat Quận 3' THEN N'FreshMeat Hòa Lạc' ELSE StoreName END,
        Address = CASE WHEN Address = N'125 Võ Văn Tần, P.6, Q.3, TP.HCM'
                       THEN N'Km29 Đại lộ Thăng Long, Khu CNC Hòa Lạc, Thạch Thất, Hà Nội' ELSE Address END,
        Phone = CASE WHEN Phone = '02839301122' THEN '02439301122' ELSE Phone END
    WHERE StoreId = @StoreId
      AND (StoreCode = 'Q3' OR StoreName = N'FreshMeat Quận 3'
           OR Address = N'125 Võ Văn Tần, P.6, Q.3, TP.HCM' OR Phone = '02839301122');
    INSERT @Changes VALUES ('Stores', @@ROWCOUNT);

    DECLARE @ZoneNames TABLE (ZoneCode VARCHAR(10) PRIMARY KEY, OldName NVARCHAR(60), NewName NVARCHAR(60));
    INSERT @ZoneNames VALUES
    ('Z1', N'Vùng 1 — nội quận (P.6, P.7, P.9, P.Võ Thị Sáu)', N'Vùng 1 — trung tâm (Khu CNC Hòa Lạc, Thạch Hòa, Tân Xã)'),
    ('Z2', N'Vùng 2 — lân cận (Q.1, Q.10, Phú Nhuận)', N'Vùng 2 — lân cận (Bình Yên, Hạ Bằng, Đồng Trúc)'),
    ('Z3', N'Vùng 3 — mở rộng (Q.5, Tân Bình, Bình Thạnh)', N'Vùng 3 — mở rộng (Phú Cát, Tiến Xuân, Đông Xuân)');

    UPDATE z SET ZoneName = m.NewName
    FROM dbo.DeliveryZones z
    JOIN @ZoneNames m ON m.ZoneCode = z.ZoneCode AND m.OldName = z.ZoneName
    WHERE z.StoreId = @StoreId;
    INSERT @Changes VALUES ('DeliveryZones', @@ROWCOUNT);

    UPDATE dbo.Customers SET Phone = '02439335566'
    WHERE Phone = '02839335566' AND FullName = N'Hồ Thanh Tùng';
    INSERT @Changes VALUES ('Customers', @@ROWCOUNT);

    DECLARE @Addresses TABLE (OldStreet NVARCHAR(250) PRIMARY KEY, NewStreet NVARCHAR(250));
    INSERT @Addresses VALUES
    (N'22 Trần Quốc Thảo, P.Võ Thị Sáu, Q.3', N'Thôn 3, Thạch Hòa, Hòa Lạc'),
    (N'45 Lê Duẩn, P.Bến Nghé, Q.1', N'Lô E, Khu CNC Hòa Lạc, Thạch Thất'),
    (N'7 Kỳ Đồng, P.9, Q.3', N'Thôn 4, Tân Xã, Hòa Lạc'),
    (N'88 Lý Chính Thắng, P.8, Q.3', N'Chợ Hòa Lạc, Thạch Hòa, Hòa Lạc'),
    (N'15 Nguyễn Đình Chiểu, P.Đa Kao, Q.1', N'Khu ĐH FPT, Khu CNC Hòa Lạc'),
    (N'102 Cách Mạng Tháng 8, P.7, Q.3', N'Xóm Mới, Thạch Hòa, Hòa Lạc'),
    (N'KCN Tân Bình, Q.Tân Phú', N'Khu CNC Hòa Lạc, Thạch Thất'),
    (N'5 Hồ Xuân Hương, P.6, Q.3', N'Thôn 2, Bình Yên, Hòa Lạc'),
    (N'210 Nam Kỳ Khởi Nghĩa, P.7, Q.3', N'Ngã tư Hòa Lạc, Quốc lộ 21A, Hòa Lạc'),
    (N'30 Bà Huyện Thanh Quan, P.6, Q.3', N'Thôn 1, Thạch Hòa, Hòa Lạc');

    UPDATE a SET Street = m.NewStreet
    FROM dbo.CustomerAddresses a
    JOIN @Addresses m ON m.OldStreet = a.Street
    JOIN dbo.DeliveryZones z ON z.ZoneId = a.ZoneId
    WHERE z.StoreId = @StoreId;
    INSERT @Changes VALUES ('CustomerAddresses', @@ROWCOUNT);

    UPDATE dbo.Promotions
    SET CouponCode = 'FREESHIPHL',
        PromoName = CASE WHEN PromoName = N'Freeship nội quận 3' THEN N'Freeship khu vực Hòa Lạc' ELSE PromoName END
    WHERE CouponCode = 'FREESHIPQ3';
    INSERT @Changes VALUES ('Promotions', @@ROWCOUNT);

    UPDATE o SET AddressText = m.NewStreet
    FROM dbo.Orders o
    JOIN @Addresses m ON m.OldStreet = o.AddressText
    WHERE o.StoreId = @StoreId;
    INSERT @Changes VALUES ('Orders', @@ROWCOUNT);

    UPDATE dbo.Feedbacks
    SET ResolutionNote = REPLACE(ResolutionNote, N'FREESHIPQ3', N'FREESHIPHL')
    WHERE ResolutionNote LIKE N'%FREESHIPQ3%';
    INSERT @Changes VALUES ('Feedbacks', @@ROWCOUNT);

    COMMIT TRANSACTION;

    SELECT Entity, Changed FROM @Changes;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
