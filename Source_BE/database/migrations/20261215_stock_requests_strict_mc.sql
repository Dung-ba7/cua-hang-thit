/*
  Siết chuẩn Maker - Checker thuần túy cho luồng Yêu cầu kho:
  - Chỉ Staff (Maker) được tạo phiếu nhập kho, đề xuất điều chỉnh/hủy và hủy phiếu của mình;
  - Chỉ Chủ tiệm (Checker) được duyệt hoặc từ chối, và không bao giờ tự duyệt phiếu của chính mình (RequestedBy <> @ActorId).
*/

CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_Create
    @Items        dbo.StockRequestItemInput READONLY,
    @ActorId      INT,
    @Note         NVARCHAR(200) = NULL,
    @SupplierName NVARCHAR(120) = NULL,
    @RequestId    INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @today DATE = CAST(SYSDATETIME() AS DATE),
            @reqCode VARCHAR(20),
            @actorName NVARCHAR(120),
            @cnt INT;

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'staff'
        THROW 51001, N'Chỉ Staff mới được tạo phiếu nhập kho.', 1;

    SELECT @cnt = COUNT(*) FROM @Items;
    IF @cnt = 0
        THROW 51613, N'Phiếu nhập kho phải có ít nhất 1 sản phẩm.', 1;

    DECLARE @L TABLE (
        LineNum    SMALLINT PRIMARY KEY,
        ProductId  INT,
        Qty        INT,
        ExpiryDate DATE,
        ProdType   VARCHAR(10)
    );

    INSERT INTO @L (LineNum, ProductId, Qty, ExpiryDate, ProdType)
    SELECT i.LineNum,
           i.ProductId,
           i.Qty,
           ISNULL(i.ExpiryDate, DATEADD(DAY, s.ShelfLifeDays, @today)),
           p.ProductType
    FROM @Items i
    LEFT JOIN dbo.Products p ON p.ProductId = i.ProductId
    LEFT JOIN dbo.StorageTypes s ON s.StorageTypeId = p.StorageTypeId;

    IF EXISTS (SELECT 1 FROM @L WHERE ProdType IS NULL)
        THROW 51600, N'Có sản phẩm không tồn tại trong hệ thống.', 1;
    IF EXISTS (SELECT 1 FROM @L WHERE ProdType = 'combo')
        THROW 51601, N'Set / combo không nhập kho riêng — hãy nhập từng thành phần.', 1;
    IF EXISTS (SELECT 1 FROM @L WHERE Qty IS NULL OR Qty <= 0)
        THROW 51602, N'Số lượng nhập của từng sản phẩm phải lớn hơn 0.', 1;
    IF EXISTS (SELECT 1 FROM @L WHERE ExpiryDate < @today)
        THROW 51603, N'Hạn sử dụng đã qua — không nhận hàng quá hạn.', 1;

    SELECT @actorName = FullName FROM dbo.StaffAccounts WHERE StaffId = @ActorId;

    BEGIN TRY
        BEGIN TRAN;

        INSERT INTO dbo.StockRequests (RequestType, SupplierName, Note, RequestedBy)
        VALUES ('in', NULLIF(LTRIM(RTRIM(@SupplierName)), N''), NULLIF(LTRIM(RTRIM(@Note)), N''), @ActorId);

        SET @RequestId = SCOPE_IDENTITY();
        SELECT @reqCode = RequestCode FROM dbo.StockRequests WHERE RequestId = @RequestId;

        INSERT INTO dbo.StockRequestItems (RequestId, LineNum, ProductId, Qty, ExpiryDate)
        SELECT @RequestId, LineNum, ProductId, Qty, ExpiryDate
        FROM @L
        ORDER BY LineNum;

        INSERT INTO dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        SELECT StaffId,
               'system',
               CONCAT(N'Phiếu nhập kho mới ', @reqCode),
               CONCAT(@actorName, N' đề xuất nhập ', @cnt, N' mặt hàng'),
               '/app/inventory?tab=requests'
        FROM dbo.StaffAccounts
        WHERE Status = 'active' AND RoleCode = 'owner' AND StaffId <> @ActorId;

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_CreateBatchAction
    @RequestType VARCHAR(10),
    @Items       dbo.StockRequestBatchActionInput READONLY,
    @ActorId     INT,
    @Note        NVARCHAR(200) = NULL,
    @RequestId   INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @today DATE = CAST(SYSDATETIME() AS DATE),
            @reqCode VARCHAR(20),
            @actorName NVARCHAR(120),
            @cnt INT,
            @cleanNote NVARCHAR(200) = NULLIF(LTRIM(RTRIM(@Note)), N'');

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'staff'
        THROW 51001, N'Chỉ Staff mới được tạo yêu cầu điều chỉnh / xuất hủy.', 1;

    IF @RequestType NOT IN ('adjust', 'expire')
        THROW 51614, N'Loại yêu cầu không hợp lệ.', 1;

    SELECT @cnt = COUNT(*) FROM @Items;
    IF @cnt = 0
        THROW 51613, N'Yêu cầu phải có ít nhất 1 lần nhập.', 1;

    DECLARE @L TABLE (
        LineNum    SMALLINT PRIMARY KEY,
        BatchId    INT,
        ProductId  INT,
        CurQty     INT,
        NewQty     INT,
        ExpiryDate DATE,
        DaysLeft   INT,
        Reason     NVARCHAR(100),
        Found      BIT
    );

    INSERT INTO @L (LineNum, BatchId, ProductId, CurQty, NewQty, ExpiryDate, DaysLeft, Reason, Found)
    SELECT i.LineNum,
           i.BatchId,
           b.ProductId,
           b.RemainingQty,
           CASE WHEN @RequestType = 'expire' THEN 0 ELSE i.NewQty END,
           b.ExpiryDate,
           DATEDIFF(DAY, @today, b.ExpiryDate),
           NULLIF(LTRIM(RTRIM(i.Reason)), N''),
           CASE WHEN b.BatchId IS NOT NULL AND b.Status = 'active' THEN 1 ELSE 0 END
    FROM @Items i
    LEFT JOIN dbo.StockBatches b ON b.BatchId = i.BatchId;

    IF EXISTS (SELECT 1 FROM @L WHERE Found = 0)
        THROW 51604, N'Không tìm thấy lần nhập hoặc lần nhập đã hủy.', 1;

    IF @RequestType = 'adjust'
    BEGIN
        IF EXISTS (SELECT 1 FROM @L WHERE NewQty IS NULL OR NewQty < 0)
            THROW 51605, N'Số lượng mới không được âm.', 1;
        IF EXISTS (SELECT 1 FROM @L WHERE NewQty = CurQty)
            THROW 51606, N'Số lượng mới bằng số hiện tại — không có gì thay đổi.', 1;
        IF EXISTS (SELECT 1 FROM @L WHERE ISNULL(Reason, N'') NOT IN (N'Kiểm kê lệch', N'Hư hỏng', N'Hao hụt khi cắt', N'Nhập sai số lượng', N'Khác'))
            THROW 51607, N'Lý do điều chỉnh không hợp lệ.', 1;
        IF EXISTS (SELECT 1 FROM @L WHERE Reason = N'Khác') AND @cleanNote IS NULL
            THROW 51608, N'Lý do "Khác" cần ghi rõ nội dung.', 1;
    END
    ELSE
    BEGIN
        IF EXISTS (SELECT 1 FROM @L WHERE DaysLeft >= 0)
            THROW 51609, N'Có lần nhập chưa hết hạn — dùng "Điều chỉnh" nếu hàng hư hỏng.', 1;
    END

    SELECT @actorName = FullName FROM dbo.StaffAccounts WHERE StaffId = @ActorId;

    BEGIN TRY
        BEGIN TRAN;

        INSERT INTO dbo.StockRequests (RequestType, Note, RequestedBy)
        VALUES (@RequestType, @cleanNote, @ActorId);

        SET @RequestId = SCOPE_IDENTITY();
        SELECT @reqCode = RequestCode FROM dbo.StockRequests WHERE RequestId = @RequestId;

        INSERT INTO dbo.StockRequestItems (RequestId, LineNum, ProductId, Qty, ExpiryDate, BatchId, CurrentQtySnapshot, Reason)
        SELECT @RequestId,
               LineNum,
               ProductId,
               NewQty,
               ExpiryDate,
               BatchId,
               CurQty,
               ISNULL(Reason, N'Hủy hàng hết hạn')
        FROM @L
        ORDER BY LineNum;

        INSERT INTO dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        SELECT StaffId,
               'system',
               CONCAT(CASE @RequestType WHEN 'adjust' THEN N'Yêu cầu điều chỉnh ' ELSE N'Yêu cầu hủy hết hạn ' END, @reqCode),
               CONCAT(@actorName, N' gửi đề xuất xử lý ', @cnt, N' lần nhập'),
               '/app/inventory?tab=requests'
        FROM dbo.StaffAccounts
        WHERE Status = 'active' AND RoleCode = 'owner' AND StaffId <> @ActorId;

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_Approve
    @RequestId INT,
    @ActorId   INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @reqType VARCHAR(10),
            @supplier NVARCHAR(120),
            @note NVARCHAR(200),
            @status VARCHAR(12),
            @reqBy INT,
            @reqCode VARCHAR(20),
            @cnt INT;

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner'
        THROW 51001, N'Chỉ Chủ tiệm mới được duyệt yêu cầu kho.', 1;

    SELECT @reqType = RequestType,
           @supplier = SupplierName,
           @note = Note,
           @status = Status,
           @reqBy = RequestedBy,
           @reqCode = RequestCode
    FROM dbo.StockRequests
    WHERE RequestId = @RequestId;

    IF @status IS NULL
        THROW 51610, N'Không tìm thấy phiếu yêu cầu kho.', 1;
    IF @reqBy = @ActorId
        THROW 51001, N'Không thể tự duyệt phiếu do chính mình tạo.', 1;
    IF @status <> 'pending'
        THROW 51611, N'Phiếu yêu cầu đã được xử lý trước đó.', 1;

    DECLARE @lines TABLE (
        Seq           INT IDENTITY(1,1) PRIMARY KEY,
        RequestItemId INT,
        ProductId     INT,
        BatchId       INT,
        Qty           INT,
        ExpiryDate    DATE,
        Reason        NVARCHAR(100)
    );

    INSERT INTO @lines (RequestItemId, ProductId, BatchId, Qty, ExpiryDate, Reason)
    SELECT RequestItemId, ProductId, BatchId, Qty, ExpiryDate, Reason
    FROM dbo.StockRequestItems
    WHERE RequestId = @RequestId
    ORDER BY LineNum;

    SELECT @cnt = COUNT(*) FROM @lines;
    IF @cnt = 0
        THROW 51613, N'Phiếu yêu cầu không có dòng nào.', 1;

    DECLARE @batchNote NVARCHAR(200) = LEFT(
        CONCAT(
            @reqCode,
            CASE WHEN @supplier IS NOT NULL THEN CONCAT(N' · ', @supplier) ELSE N'' END,
            CASE WHEN @note IS NOT NULL THEN CONCAT(N' · ', @note) ELSE N'' END
        ),
        200
    );

    BEGIN TRY
        BEGIN TRAN;

        UPDATE dbo.StockRequests
        SET Status = 'approved',
            ReviewedBy = @ActorId,
            ReviewedAt = SYSDATETIME()
        WHERE RequestId = @RequestId AND Status = 'pending';

        IF @@ROWCOUNT = 0
            THROW 51611, N'Phiếu yêu cầu vừa được xử lý, vui lòng tải lại.', 1;

        DECLARE @i INT = 1,
                @itemId INT,
                @prod INT,
                @batchId INT,
                @qty INT,
                @exp DATE,
                @reason NVARCHAR(100),
                @newBatchId INT;

        WHILE @i <= @cnt
        BEGIN
            SELECT @itemId = RequestItemId,
                   @prod = ProductId,
                   @batchId = BatchId,
                   @qty = Qty,
                   @exp = ExpiryDate,
                   @reason = Reason
            FROM @lines WHERE Seq = @i;

            IF @reqType = 'in'
            BEGIN
                SET @newBatchId = NULL;
                EXEC dbo.sp_Stock_Receive
                    @ProductId = @prod,
                    @Qty = @qty,
                    @ActorId = @ActorId,
                    @ExpiryDate = @exp,
                    @Note = @batchNote,
                    @BatchId = @newBatchId OUTPUT;

                UPDATE dbo.StockRequestItems
                SET BatchId = @newBatchId
                WHERE RequestItemId = @itemId;
            END
            ELSE IF @reqType = 'adjust'
            BEGIN
                DECLARE @adjNote NVARCHAR(140) = LEFT(
                    CONCAT(@reqCode, CASE WHEN @note IS NOT NULL THEN CONCAT(N': ', @note) ELSE N'' END),
                    140
                );
                EXEC dbo.sp_Stock_Adjust
                    @BatchId = @batchId,
                    @NewQty = @qty,
                    @Reason = @reason,
                    @ActorId = @ActorId,
                    @Note = @adjNote;
            END
            ELSE IF @reqType = 'expire'
            BEGIN
                EXEC dbo.sp_Stock_DiscardExpired
                    @BatchId = @batchId,
                    @ActorId = @ActorId;
            END

            SET @i += 1;
        END

        INSERT INTO dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        VALUES (
            @reqBy,
            'system',
            CONCAT(N'Đã duyệt phiếu ', @reqCode),
            CONCAT(N'Yêu cầu kho ', @reqCode, N' đã được Chủ tiệm duyệt và cập nhật.'),
            '/app/inventory?tab=requests'
        );

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_Reject
    @RequestId INT,
    @ActorId   INT,
    @Reason    NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @status VARCHAR(12),
            @reqBy INT,
            @reqCode VARCHAR(20),
            @cleanReason NVARCHAR(200) = LTRIM(RTRIM(ISNULL(@Reason, N'')));

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner'
        THROW 51001, N'Chỉ Chủ tiệm mới được từ chối phiếu yêu cầu kho.', 1;

    IF @cleanReason = N''
        THROW 51612, N'Vui lòng nhập lý do từ chối phiếu yêu cầu kho.', 1;

    SELECT @status = Status,
           @reqBy = RequestedBy,
           @reqCode = RequestCode
    FROM dbo.StockRequests
    WHERE RequestId = @RequestId;

    IF @status IS NULL
        THROW 51610, N'Không tìm thấy phiếu yêu cầu kho.', 1;
    IF @reqBy = @ActorId
        THROW 51001, N'Không thể tự từ chối phiếu do chính mình tạo.', 1;
    IF @status <> 'pending'
        THROW 51611, N'Phiếu yêu cầu đã được xử lý trước đó.', 1;

    BEGIN TRY
        BEGIN TRAN;

        UPDATE dbo.StockRequests
        SET Status = 'rejected',
            ReviewedBy = @ActorId,
            ReviewedAt = SYSDATETIME(),
            RejectReason = @cleanReason
        WHERE RequestId = @RequestId AND Status = 'pending';

        IF @@ROWCOUNT = 0
            THROW 51611, N'Phiếu yêu cầu vừa được xử lý, vui lòng tải lại.', 1;

        INSERT INTO dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        VALUES (
            @reqBy,
            'system',
            CONCAT(N'Từ chối phiếu ', @reqCode),
            CONCAT(N'Lý do: ', @cleanReason),
            '/app/inventory?tab=requests'
        );

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_Cancel
    @RequestId INT,
    @ActorId   INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @status VARCHAR(12),
            @reqBy INT;

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'staff'
        THROW 51001, N'Chỉ Staff mới được hủy phiếu của mình.', 1;

    SELECT @status = Status, @reqBy = RequestedBy
    FROM dbo.StockRequests
    WHERE RequestId = @RequestId;

    IF @status IS NULL
        THROW 51610, N'Không tìm thấy phiếu yêu cầu kho.', 1;
    IF @reqBy <> @ActorId
        THROW 51001, N'Bạn chỉ có thể hủy phiếu do mình tạo.', 1;
    IF @status <> 'pending'
        THROW 51611, N'Chỉ hủy được phiếu đang chờ duyệt.', 1;

    UPDATE dbo.StockRequests
    SET Status = 'cancelled'
    WHERE RequestId = @RequestId AND Status = 'pending';

    IF @@ROWCOUNT = 0
        THROW 51611, N'Phiếu yêu cầu vừa được xử lý, vui lòng tải lại.', 1;
END
GO
