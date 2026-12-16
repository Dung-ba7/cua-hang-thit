-- Hỗ trợ phiên mã QR giả lập (TTL 5 phút) & tự động hủy đơn VietQR quá hạn thanh toán (15–25 phút).

IF COL_LENGTH('dbo.Payments', 'ExpiresAt') IS NULL
    ALTER TABLE dbo.Payments ADD ExpiresAt DATETIME2(0) NULL;
GO

IF COL_LENGTH('dbo.Payments', 'QrPayload') IS NULL
    ALTER TABLE dbo.Payments ADD QrPayload NVARCHAR(MAX) NULL;
GO

-- Tự động hủy các đơn VietQR ở trạng thái 'pay_pending' quá hạn thanh toán (@TimeoutMinutes), hoàn kho FEFO & hoàn lượt mã giảm giá.
CREATE OR ALTER PROCEDURE dbo.sp_Order_ExpireUnpaid
    @OrderId INT = NULL,
    @TimeoutMinutes INT = 20
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;

    DECLARE @targets TABLE (Seq INT IDENTITY(1,1), OrderId INT, OrderCode VARCHAR(20));
    INSERT @targets (OrderId, OrderCode)
    SELECT OrderId, OrderCode
    FROM dbo.Orders
    WHERE Status = 'pay_pending'
      AND PaymentMethod IN ('vietqr', 'bank')
      AND PaidAmount = 0
      AND (@OrderId IS NULL OR OrderId = @OrderId)
      AND DATEDIFF(SECOND, CreatedAt, SYSDATETIME()) >= @TimeoutMinutes * 60
    ORDER BY OrderId;

    DECLARE @cancelled TABLE (OrderId INT, OrderCode VARCHAR(20));
    DECLARE @i INT = 1, @n INT = (SELECT COUNT(*) FROM @targets);
    DECLARE @oid INT, @ocode VARCHAR(20), @promo INT, @curStatus VARCHAR(12), @curPaid DECIMAL(12,0);

    WHILE @i <= @n
    BEGIN
        SELECT @oid = OrderId, @ocode = OrderCode FROM @targets WHERE Seq = @i;

        BEGIN TRY
            BEGIN TRAN;

            SELECT @curStatus = Status, @curPaid = PaidAmount, @promo = PromotionId
            FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK)
            WHERE OrderId = @oid;

            IF @curStatus = 'pay_pending' AND ISNULL(@curPaid, 0) = 0
            BEGIN
                UPDATE dbo.Payments
                SET Status = 'failed',
                    ErrorMessage = ISNULL(ErrorMessage, N'Đơn hàng quá hạn thanh toán VietQR')
                WHERE OrderId = @oid AND Status = 'pending';

                UPDATE dbo.Orders
                SET Status = 'cancelled',
                    CancelledAt = SYSDATETIME(),
                    CancelledBy = N'Hệ thống',
                    CancelReason = N'Quá hạn thanh toán VietQR'
                WHERE OrderId = @oid AND Status = 'pay_pending';

                IF @@ROWCOUNT > 0
                BEGIN
                    DECLARE @ret TABLE (OrderItemId INT, BatchId INT, ProductId INT, Qty INT);
                    DELETE FROM @ret;

                    INSERT @ret (OrderItemId, BatchId, ProductId, Qty)
                    SELECT m.OrderItemId, m.BatchId, m.ProductId, -SUM(m.Quantity)
                    FROM dbo.StockMovements m
                    JOIN dbo.OrderItems i ON i.OrderItemId = m.OrderItemId
                    JOIN dbo.StockBatches b ON b.BatchId = m.BatchId AND b.Status = 'active'
                    WHERE i.OrderId = @oid AND m.MoveType IN ('order', 'return')
                    GROUP BY m.OrderItemId, m.BatchId, m.ProductId
                    HAVING -SUM(m.Quantity) > 0;

                    UPDATE b
                    SET RemainingQty = b.RemainingQty + r.Qty
                    FROM dbo.StockBatches b
                    JOIN @ret r ON r.BatchId = b.BatchId;

                    INSERT dbo.StockMovements (ProductId, BatchId, OrderItemId, MoveType, Quantity, Reason, CreatedBy)
                    SELECT ProductId, BatchId, OrderItemId, 'return', Qty, N'Quá hạn thanh toán VietQR', NULL
                    FROM @ret;

                    IF @promo IS NOT NULL
                        UPDATE dbo.Promotions
                        SET UsedCount = UsedCount - 1
                        WHERE PromotionId = @promo AND UsedCount > 0;

                    INSERT @cancelled (OrderId, OrderCode) VALUES (@oid, @ocode);
                END
            END

            COMMIT;
        END TRY
        BEGIN CATCH
            IF @@TRANCOUNT > 0 ROLLBACK;
            THROW;
        END CATCH

        SET @i += 1;
    END

    SELECT OrderId, OrderCode FROM @cancelled;
END
GO

-- Xác nhận phiên mã QR giả lập: kiểm tra phiên đang 'pending' và còn trong thời hạn ExpiresAt.
CREATE OR ALTER PROCEDURE dbo.sp_Payment_ConfirmMockSession
    @OrderCode VARCHAR(20),
    @GatewayRef VARCHAR(40)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;

    SET @OrderCode = UPPER(LTRIM(RTRIM(@OrderCode)));
    SET @GatewayRef = LTRIM(RTRIM(@GatewayRef));

    DECLARE @orderId INT, @orderStatus VARCHAR(20), @payStatus VARCHAR(15), @total DECIMAL(12,0), @paid DECIMAL(12,0),
            @payId INT, @sessionStatus VARCHAR(10), @payAmount DECIMAL(12,0), @expiresAt DATETIME2(0);

    BEGIN TRY
        BEGIN TRAN;

        SELECT @orderId = OrderId, @orderStatus = Status, @payStatus = PaymentStatus, @total = Total, @paid = PaidAmount
        FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK)
        WHERE OrderCode = @OrderCode;

        IF @orderId IS NULL THROW 51501, N'Không tìm thấy đơn hàng.', 1;
        IF @orderStatus = 'cancelled' THROW 51510, N'Đơn hàng đã bị hủy, không thể xác nhận thanh toán.', 1;
        IF @payStatus = 'paid'
        BEGIN
            COMMIT;
            SELECT 'already_paid' AS Result;
            RETURN;
        END

        SELECT @payId = PaymentId, @sessionStatus = Status, @payAmount = Amount, @expiresAt = ExpiresAt
        FROM dbo.Payments WITH (UPDLOCK, HOLDLOCK)
        WHERE OrderId = @orderId AND GatewayRef = @GatewayRef;

        IF @payId IS NULL THROW 51511, N'Không tìm thấy phiên mã QR hợp lệ.', 1;
        IF @sessionStatus = 'success'
        BEGIN
            COMMIT;
            SELECT 'already_paid' AS Result;
            RETURN;
        END
        IF @sessionStatus <> 'pending' THROW 51512, N'Mã QR này không còn hiệu lực, vui lòng dùng mã QR mới nhất.', 1;

        IF @expiresAt IS NOT NULL AND SYSDATETIME() > @expiresAt
        BEGIN
            UPDATE dbo.Payments
            SET Status = 'failed',
                ErrorMessage = N'Mã QR đã hết hạn sau 5 phút'
            WHERE PaymentId = @payId;

            COMMIT;
            SELECT 'qr_expired' AS Result;
            RETURN;
        END

        UPDATE dbo.Payments
        SET Status = 'success',
            ErrorMessage = NULL
        WHERE PaymentId = @payId;

        UPDATE dbo.Orders
        SET PaidAmount = PaidAmount + @payAmount,
            PaymentStatus = CASE WHEN PaidAmount + @payAmount >= Total THEN 'paid' ELSE PaymentStatus END,
            Status = CASE WHEN Status = 'pay_pending' AND PaidAmount + @payAmount >= Total THEN 'new' ELSE Status END
        WHERE OrderId = @orderId;

        IF @orderStatus = 'pay_pending' AND @paid + @payAmount >= @total
            INSERT dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
            SELECT s.StaffId, 'order_new', CONCAT(N'Đơn website mới ', o.OrderCode),
                   CONCAT(o.ReceiverName, N' · ', CASE WHEN o.Fulfillment = 'delivery' THEN N'Giao tận nơi' ELSE N'Nhận tại tiệm' END,
                          N' · đã thanh toán ', FORMAT(o.Total, 'N0', 'vi-VN'), N' ₫'),
                   CONCAT('/app/orders/', o.OrderCode)
            FROM dbo.Orders o
            CROSS JOIN dbo.StaffAccounts s
            WHERE o.OrderId = @orderId AND s.Status = 'active' AND s.RoleCode IN ('owner', 'staff');

        COMMIT;
        SELECT 'recorded' AS Result;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO
