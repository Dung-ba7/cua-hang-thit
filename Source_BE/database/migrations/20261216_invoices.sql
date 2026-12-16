/*
  Hóa đơn bán hàng (chỉ Staff xuất và in):
  1. Bảng dbo.Invoices: mỗi dòng là một hóa đơn đã xuất của một đơn — giữ số hóa đơn, người xuất, số lần in.
     Nội dung in (khách, dòng hàng, tiền) đọc từ đơn tại thời điểm in, không chụp riêng.
  2. sp_Invoice_Issue: xuất hóa đơn — cấp số HD + yyMMdd + 4 số thứ tự trong ngày; đơn đã có hóa đơn hiệu lực
     thì trả về hóa đơn đó (bấm In nhiều lần không sinh số mới).
  3. sp_Invoice_LogPrint: ghi một lượt in (tăng PrintCount).
  4. sp_Order_Cancel: bổ sung bước vô hiệu hóa hóa đơn (Status = 'voided') khi đơn bị hủy.
  Mã lỗi nghiệp vụ của hóa đơn: 51700–51799 (516xx đã dùng cho nhập kho / yêu cầu kho).
  Migration chỉ bổ sung, không xóa bảng hay dữ liệu hiện có.
*/

IF OBJECT_ID(N'dbo.Invoices', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Invoices (
        InvoiceId     INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_Invoices PRIMARY KEY,
        InvoiceCode   VARCHAR(20)  NOT NULL
            CONSTRAINT UQ_Invoices_Code UNIQUE,                         -- HD + yyMMdd + 4 số, cấp trong sp_Invoice_Issue
        OrderId       INT          NOT NULL
            CONSTRAINT FK_Invoices_Order
            REFERENCES dbo.Orders(OrderId),
        Status        VARCHAR(10)  NOT NULL
            CONSTRAINT DF_Invoices_Status DEFAULT ('issued'),          -- issued = hiệu lực | voided = đã vô hiệu theo đơn hủy
        PrintCount    INT          NOT NULL
            CONSTRAINT DF_Invoices_Print DEFAULT (0),                  -- số lượt Staff bấm In
        LastPrintedAt DATETIME2(0) NULL,
        LastPrintedBy INT          NULL
            CONSTRAINT FK_Invoices_Printer
            REFERENCES dbo.StaffAccounts(StaffId),
        IssuedBy      INT          NOT NULL
            CONSTRAINT FK_Invoices_Staff
            REFERENCES dbo.StaffAccounts(StaffId),
        IssuedAt      DATETIME2(0) NOT NULL
            CONSTRAINT DF_Invoices_Issued DEFAULT (SYSDATETIME()),
        VoidedAt      DATETIME2(0) NULL,
        CONSTRAINT CK_Invoices_Status CHECK (Status IN ('issued', 'voided')),
        CONSTRAINT CK_Invoices_Void CHECK ((Status = 'issued' AND VoidedAt IS NULL)
                                       OR (Status = 'voided' AND VoidedAt IS NOT NULL))
    );
END
GO

-- Một đơn chỉ có một hóa đơn hiệu lực (hóa đơn đã vô hiệu không tính)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Invoices_Active' AND object_id = OBJECT_ID(N'dbo.Invoices'))
    CREATE UNIQUE INDEX UX_Invoices_Active ON dbo.Invoices(OrderId) WHERE Status = 'issued';
GO

-- Xuất hóa đơn của một đơn. Đã có hóa đơn hiệu lực thì trả về hóa đơn đó, không cấp số mới.
-- Chỉ Staff; chỉ xuất sau khi hàng đã soạn xong (sp_Order_MarkReady đã chặn khi còn món chưa soạn hoặc thiếu tiền).
CREATE OR ALTER PROCEDURE dbo.sp_Invoice_Issue
    @OrderId INT, @ActorId INT, @InvoiceId INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'staff'
        THROW 51001, N'Bạn không có quyền thực hiện thao tác này.', 1;

    SET @InvoiceId = (SELECT InvoiceId FROM dbo.Invoices WHERE OrderId = @OrderId AND Status = 'issued');
    IF @InvoiceId IS NOT NULL RETURN;

    DECLARE @status VARCHAR(12) = (SELECT Status FROM dbo.Orders WHERE OrderId = @OrderId);
    IF @status IS NULL THROW 51300, N'Không tìm thấy đơn hàng.', 1;
    IF @status IN ('pay_pending', 'new', 'preparing')
        THROW 51700, N'Đơn chưa soạn xong — chưa xuất được hóa đơn.', 1;
    IF @status NOT IN ('ready', 'delivering', 'completed')
        THROW 51701, N'Đơn đã hủy hoặc đã kết thúc — không xuất được hóa đơn.', 1;

    DECLARE @code VARCHAR(20), @prefix VARCHAR(10) = 'HD' + FORMAT(SYSDATETIME(), 'yyMMdd'), @seq INT;
    BEGIN TRY
        BEGIN TRAN;
            -- Số hóa đơn: HD + yyMMdd + số thứ tự 4 chữ số trong ngày (cùng cách cấp với mã đơn DH, BR-21)
            SELECT @seq = ISNULL(MAX(CAST(RIGHT(InvoiceCode, 4) AS INT)), 0) + 1
            FROM dbo.Invoices WITH (UPDLOCK, HOLDLOCK) WHERE InvoiceCode LIKE @prefix + '____';
            SET @code = @prefix + RIGHT('000' + CAST(@seq AS VARCHAR(4)), 4);

            INSERT dbo.Invoices (InvoiceCode, OrderId, IssuedBy) VALUES (@code, @OrderId, @ActorId);
            SET @InvoiceId = SCOPE_IDENTITY();
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- Ghi một lượt in của hóa đơn đang hiệu lực (chỉ Staff).
CREATE OR ALTER PROCEDURE dbo.sp_Invoice_LogPrint
    @OrderId INT, @ActorId INT, @PrintCount INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'staff'
        THROW 51001, N'Bạn không có quyền thực hiện thao tác này.', 1;

    DECLARE @invoiceId INT = (SELECT InvoiceId FROM dbo.Invoices WHERE OrderId = @OrderId AND Status = 'issued');
    IF @invoiceId IS NULL
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE OrderId = @OrderId)
            THROW 51300, N'Không tìm thấy đơn hàng.', 1;
        IF EXISTS (SELECT 1 FROM dbo.Invoices WHERE OrderId = @OrderId)
            THROW 51703, N'Hóa đơn của đơn này đã vô hiệu vì đơn bị hủy.', 1;
        THROW 51702, N'Đơn này chưa xuất hóa đơn.', 1;
    END

    UPDATE dbo.Invoices
    SET PrintCount = PrintCount + 1, LastPrintedAt = SYSDATETIME(), LastPrintedBy = @ActorId
    WHERE InvoiceId = @invoiceId;
    SET @PrintCount = (SELECT PrintCount FROM dbo.Invoices WHERE InvoiceId = @invoiceId);
END
GO

-- Khách có thể hủy đơn đang chờ thanh toán hoặc đơn mới trước khi Staff xác nhận.
-- [hóa đơn] Bổ sung: đơn đã xuất hóa đơn thì hóa đơn chuyển sang 'voided' trong cùng giao dịch hủy.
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

        -- Đã xuất hóa đơn thì hóa đơn hết hiệu lực theo đơn
        UPDATE dbo.Invoices SET Status = 'voided', VoidedAt = SYSDATETIME() WHERE OrderId = @OrderId AND Status = 'issued';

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
