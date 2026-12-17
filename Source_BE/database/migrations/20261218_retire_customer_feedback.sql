-- Bỏ liên kết trong nghiệp vụ hoàn tiền; giữ nguyên các bản ghi cũ và khóa ngoại lịch sử.
CREATE OR ALTER PROCEDURE dbo.sp_Refund_Create
    @OrderId INT, @Amount DECIMAL(12,0), @Reason NVARCHAR(60), @ActorId INT, @Note NVARCHAR(300) = NULL,
    @PaymentId INT = NULL, @Method VARCHAR(10) = NULL, @RefundId INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @payAmount DECIMAL(12,0), @payMethod VARCHAR(10), @room DECIMAL(12,0), @m NVARCHAR(400);
    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner' THROW 51001, N'Chỉ Chủ tiệm mới tạo yêu cầu hoàn tiền.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE OrderId = @OrderId) THROW 51300, N'Không tìm thấy đơn hàng.', 1;
    IF @PaymentId IS NULL
        SELECT TOP (1) @PaymentId = PaymentId FROM dbo.Payments
        WHERE OrderId = @OrderId AND Kind = 'charge' AND Status = 'success' ORDER BY CreatedAt DESC, PaymentId DESC;
    SELECT @payAmount = Amount, @payMethod = Method FROM dbo.Payments
    WHERE PaymentId = @PaymentId AND OrderId = @OrderId AND Kind = 'charge' AND Status = 'success';
    IF @payAmount IS NULL THROW 51510, N'Đơn chưa có giao dịch thanh toán thành công để hoàn.', 1;
    IF @Amount IS NULL OR @Amount <= 0 THROW 51511, N'Số tiền hoàn phải lớn hơn 0.', 1;
    SELECT @room = @payAmount - ISNULL(SUM(Amount), 0) FROM dbo.Refunds WHERE PaymentId = @PaymentId AND Status IN ('pending', 'done');
    IF @Amount > @room
    BEGIN
        SET @m = CONCAT(N'Số tiền hoàn vượt quá số còn được hoàn của giao dịch (', FORMAT(@room, 'N0', 'vi-VN'), N' đ).');
        THROW 51512, @m, 1;
    END
    IF LTRIM(RTRIM(ISNULL(@Reason, ''))) = '' THROW 51513, N'Vui lòng chọn lý do hoàn tiền.', 1;
    IF @Reason = N'Khác' AND LTRIM(RTRIM(ISNULL(@Note, ''))) = '' THROW 51514, N'Lý do "Khác" cần ghi rõ nội dung.', 1;
    INSERT dbo.Refunds (OrderId, PaymentId, RefundType, Amount, Method, Reason, Note, RequestedBy)
    VALUES (@OrderId, @PaymentId, CASE WHEN @Amount = @payAmount THEN 'full' ELSE 'partial' END, @Amount,
            ISNULL(@Method, @payMethod), @Reason, @Note, @ActorId);
    SET @RefundId = SCOPE_IDENTITY();
END
GO

UPDATE r
SET Permissions = CASE WHEN LEN(clean.Value) > 1 THEN SUBSTRING(clean.Value, 2, LEN(clean.Value) - 2) ELSE '' END
FROM dbo.Roles r
CROSS APPLY (VALUES (REPLACE(',' + r.Permissions + ',', ',feedback.*,', ','))) clean(Value)
WHERE ',' + r.Permissions + ',' LIKE '%,feedback.*,%';
GO
