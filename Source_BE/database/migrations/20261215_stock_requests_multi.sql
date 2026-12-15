/*
  Nâng cấp Phiếu nhập kho từ 1 sản phẩm lên nhiều sản phẩm (Header - Detail):
  - Bảng dbo.StockRequestItems lưu chi tiết từng dòng sản phẩm của phiếu;
  - Tách các cột sản phẩm/lô khỏi dbo.StockRequests (Header);
  - Tạo TVP dbo.StockRequestItemInput;
  - Cập nhật sp_StockRequest_Create, sp_StockRequest_Approve, sp_StockRequest_Reject, sp_StockRequest_Cancel.
*/

IF OBJECT_ID(N'dbo.StockRequestItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.StockRequestItems (
        RequestItemId INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_StockRequestItems PRIMARY KEY,
        RequestId     INT  NOT NULL
            CONSTRAINT FK_StockReqItems_Request REFERENCES dbo.StockRequests(RequestId) ON DELETE CASCADE,
        LineNum       SMALLINT NOT NULL,
        ProductId     INT  NOT NULL
            CONSTRAINT FK_StockReqItems_Product REFERENCES dbo.Products(ProductId),
        Qty           INT  NOT NULL,
        ExpiryDate    DATE NOT NULL,
        BatchId       INT  NULL
            CONSTRAINT FK_StockReqItems_Batch REFERENCES dbo.StockBatches(BatchId),
        CONSTRAINT CK_StockReqItems_Qty  CHECK (Qty > 0),
        CONSTRAINT UQ_StockReqItems_Line UNIQUE (RequestId, LineNum)
    );

    CREATE INDEX IX_StockReqItems_Request
        ON dbo.StockRequestItems(RequestId, LineNum);
END
GO

-- Di trú dữ liệu cũ (nếu có) và gỡ các cột chi tiết khỏi bảng Header dbo.StockRequests
IF COL_LENGTH(N'dbo.StockRequests', N'ProductId') IS NOT NULL
BEGIN
    INSERT INTO dbo.StockRequestItems (RequestId, LineNum, ProductId, Qty, ExpiryDate, BatchId)
    SELECT RequestId, 1, ProductId, Qty, ExpiryDate, BatchId
    FROM dbo.StockRequests r
    WHERE NOT EXISTS (SELECT 1 FROM dbo.StockRequestItems i WHERE i.RequestId = r.RequestId);

    IF OBJECT_ID(N'dbo.FK_StockReq_Product', N'F') IS NOT NULL
        ALTER TABLE dbo.StockRequests DROP CONSTRAINT FK_StockReq_Product;
    IF OBJECT_ID(N'dbo.FK_StockReq_Batch', N'F') IS NOT NULL
        ALTER TABLE dbo.StockRequests DROP CONSTRAINT FK_StockReq_Batch;
    IF OBJECT_ID(N'dbo.CK_StockReq_Qty', N'C') IS NOT NULL
        ALTER TABLE dbo.StockRequests DROP CONSTRAINT CK_StockReq_Qty;

    ALTER TABLE dbo.StockRequests DROP COLUMN ProductId, Qty, ExpiryDate, BatchId;
END
GO

IF TYPE_ID(N'dbo.StockRequestItemInput') IS NULL
    CREATE TYPE dbo.StockRequestItemInput AS TABLE (
        LineNum    SMALLINT NOT NULL PRIMARY KEY,
        ProductId  INT      NOT NULL,
        Qty        INT      NOT NULL,
        ExpiryDate DATE     NULL
    );
GO

-- Tạo phiếu nhập kho nhiều sản phẩm (Staff hoặc Chủ tiệm); tồn kho chưa thay đổi cho tới khi được duyệt.
CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_Create
    @Items     dbo.StockRequestItemInput READONLY,
    @ActorId   INT,
    @Note      NVARCHAR(200) = NULL,
    @RequestId INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @today DATE = CAST(SYSDATETIME() AS DATE),
            @reqCode VARCHAR(20),
            @actorName NVARCHAR(120),
            @cnt INT;

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') NOT IN ('owner', 'staff')
        THROW 51001, N'Bạn không có quyền tạo phiếu nhập kho.', 1;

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

        INSERT INTO dbo.StockRequests (Note, RequestedBy)
        VALUES (NULLIF(LTRIM(RTRIM(@Note)), N''), @ActorId);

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

-- Chủ tiệm duyệt phiếu nhập kho nhiều sản phẩm: duyệt từng dòng gọi sp_Stock_Receive trong 1 transaction.
CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_Approve
    @RequestId INT,
    @ActorId   INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @note NVARCHAR(200),
            @status VARCHAR(12),
            @reqBy INT,
            @reqCode VARCHAR(20),
            @cnt INT;

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner'
        THROW 51001, N'Chỉ Chủ tiệm mới được duyệt phiếu nhập kho.', 1;

    SELECT @note = Note,
           @status = Status,
           @reqBy = RequestedBy,
           @reqCode = RequestCode
    FROM dbo.StockRequests
    WHERE RequestId = @RequestId;

    IF @status IS NULL
        THROW 51610, N'Không tìm thấy phiếu nhập kho.', 1;
    IF @status <> 'pending'
        THROW 51611, N'Phiếu nhập kho đã được xử lý trước đó.', 1;

    DECLARE @lines TABLE (
        Seq           INT IDENTITY(1,1) PRIMARY KEY,
        RequestItemId INT,
        ProductId     INT,
        Qty           INT,
        ExpiryDate    DATE
    );

    INSERT INTO @lines (RequestItemId, ProductId, Qty, ExpiryDate)
    SELECT RequestItemId, ProductId, Qty, ExpiryDate
    FROM dbo.StockRequestItems
    WHERE RequestId = @RequestId
    ORDER BY LineNum;

    SELECT @cnt = COUNT(*) FROM @lines;
    IF @cnt = 0
        THROW 51613, N'Phiếu nhập kho không có sản phẩm nào.', 1;

    DECLARE @batchNote NVARCHAR(200) = CASE
        WHEN @note IS NULL THEN CONCAT(N'Theo phiếu ', @reqCode)
        ELSE LEFT(CONCAT(@reqCode, N': ', @note), 200)
    END;

    BEGIN TRY
        BEGIN TRAN;

        UPDATE dbo.StockRequests
        SET Status = 'approved',
            ReviewedBy = @ActorId,
            ReviewedAt = SYSDATETIME()
        WHERE RequestId = @RequestId AND Status = 'pending';

        IF @@ROWCOUNT = 0
            THROW 51611, N'Phiếu nhập kho vừa được xử lý, vui lòng tải lại.', 1;

        DECLARE @i INT = 1,
                @itemId INT,
                @prod INT,
                @qty INT,
                @exp DATE,
                @newBatchId INT;

        WHILE @i <= @cnt
        BEGIN
            SELECT @itemId = RequestItemId, @prod = ProductId, @qty = Qty, @exp = ExpiryDate
            FROM @lines WHERE Seq = @i;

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

            SET @i += 1;
        END

        IF @reqBy <> @ActorId
        BEGIN
            INSERT INTO dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
            VALUES (
                @reqBy,
                'system',
                CONCAT(N'Đã duyệt phiếu ', @reqCode),
                CONCAT(N'Phiếu nhập ', @cnt, N' mặt hàng đã được cộng vào kho.'),
                '/app/inventory?tab=requests'
            );
        END

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- Chủ tiệm từ chối phiếu nhập kho (bắt buộc nhập lý do); tồn kho không thay đổi.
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
        THROW 51001, N'Chỉ Chủ tiệm mới được từ chối phiếu nhập kho.', 1;

    IF @cleanReason = N''
        THROW 51612, N'Vui lòng nhập lý do từ chối phiếu nhập kho.', 1;

    SELECT @status = Status,
           @reqBy = RequestedBy,
           @reqCode = RequestCode
    FROM dbo.StockRequests
    WHERE RequestId = @RequestId;

    IF @status IS NULL
        THROW 51610, N'Không tìm thấy phiếu nhập kho.', 1;
    IF @status <> 'pending'
        THROW 51611, N'Phiếu nhập kho đã được xử lý trước đó.', 1;

    BEGIN TRY
        BEGIN TRAN;

        UPDATE dbo.StockRequests
        SET Status = 'rejected',
            ReviewedBy = @ActorId,
            ReviewedAt = SYSDATETIME(),
            RejectReason = @cleanReason
        WHERE RequestId = @RequestId AND Status = 'pending';

        IF @@ROWCOUNT = 0
            THROW 51611, N'Phiếu nhập kho vừa được xử lý, vui lòng tải lại.', 1;

        IF @reqBy <> @ActorId
        BEGIN
            INSERT INTO dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
            VALUES (
                @reqBy,
                'system',
                CONCAT(N'Từ chối phiếu ', @reqCode),
                CONCAT(N'Lý do: ', @cleanReason),
                '/app/inventory?tab=requests'
            );
        END

        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        THROW;
    END CATCH
END
GO

-- Người tạo (hoặc Chủ tiệm) tự hủy phiếu khi đang ở trạng thái chờ duyệt.
CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_Cancel
    @RequestId INT,
    @ActorId   INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @status VARCHAR(12),
            @reqBy INT,
            @role VARCHAR(20) = ISNULL(dbo.fn_ActorRole(@ActorId), '');

    IF @role NOT IN ('owner', 'staff')
        THROW 51001, N'Bạn không có quyền hủy phiếu nhập kho.', 1;

    SELECT @status = Status, @reqBy = RequestedBy
    FROM dbo.StockRequests
    WHERE RequestId = @RequestId;

    IF @status IS NULL
        THROW 51610, N'Không tìm thấy phiếu nhập kho.', 1;
    IF @reqBy <> @ActorId AND @role <> 'owner'
        THROW 51001, N'Bạn chỉ có thể hủy phiếu do mình tạo.', 1;
    IF @status <> 'pending'
        THROW 51611, N'Chỉ hủy được phiếu đang chờ duyệt.', 1;

    UPDATE dbo.StockRequests
    SET Status = 'cancelled'
    WHERE RequestId = @RequestId AND Status = 'pending';

    IF @@ROWCOUNT = 0
        THROW 51611, N'Phiếu nhập kho vừa được xử lý, vui lòng tải lại.', 1;
END
GO
