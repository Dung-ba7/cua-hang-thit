/*
  Bổ sung luồng Phiếu nhập kho (Maker - Checker):
  - Bảng dbo.StockRequests: lưu phiếu yêu cầu nhập kho do Staff/Owner tạo ở trạng thái pending;
  - 4 thủ tục: sp_StockRequest_Create, sp_StockRequest_Approve, sp_StockRequest_Reject, sp_StockRequest_Cancel.
  Migration chỉ bổ sung, không xóa bảng hay dữ liệu hiện có.
*/

IF OBJECT_ID(N'dbo.StockRequests', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.StockRequests (
        RequestId    INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_StockRequests PRIMARY KEY,
        RequestCode  AS ('PNK' + RIGHT('00000' + CAST(RequestId AS VARCHAR(10)), 5)) PERSISTED
            CONSTRAINT UQ_StockRequests_Code UNIQUE,
        ProductId    INT           NOT NULL
            CONSTRAINT FK_StockReq_Product REFERENCES dbo.Products(ProductId),
        Qty          INT           NOT NULL,
        ExpiryDate   DATE          NOT NULL,
        Note         NVARCHAR(200) NULL,
        Status       VARCHAR(12)   NOT NULL
            CONSTRAINT DF_StockReq_Status DEFAULT ('pending'),
        RequestedBy  INT           NOT NULL
            CONSTRAINT FK_StockReq_ReqBy REFERENCES dbo.StaffAccounts(StaffId),
        RequestedAt  DATETIME2(0)  NOT NULL
            CONSTRAINT DF_StockReq_ReqAt DEFAULT (SYSDATETIME()),
        ReviewedBy   INT           NULL
            CONSTRAINT FK_StockReq_RevBy REFERENCES dbo.StaffAccounts(StaffId),
        ReviewedAt   DATETIME2(0)  NULL,
        RejectReason NVARCHAR(200) NULL,
        BatchId      INT           NULL
            CONSTRAINT FK_StockReq_Batch REFERENCES dbo.StockBatches(BatchId),
        CONSTRAINT CK_StockReq_Qty    CHECK (Qty > 0),
        CONSTRAINT CK_StockReq_Status CHECK (Status IN ('pending', 'approved', 'rejected', 'cancelled')),
        CONSTRAINT CK_StockReq_Review CHECK (
            (Status IN ('pending', 'cancelled') AND ReviewedBy IS NULL AND ReviewedAt IS NULL)
         OR (Status IN ('approved', 'rejected') AND ReviewedBy IS NOT NULL AND ReviewedAt IS NOT NULL)
        ),
        CONSTRAINT CK_StockReq_Reject CHECK (Status <> 'rejected' OR LTRIM(RTRIM(ISNULL(RejectReason, ''))) <> '')
    );

    CREATE INDEX IX_StockRequests_Status_Time
        ON dbo.StockRequests(Status, RequestedAt DESC);

    CREATE INDEX IX_StockRequests_ReqBy
        ON dbo.StockRequests(RequestedBy, RequestedAt DESC);
END
GO

-- Tạo phiếu yêu cầu nhập kho (Staff hoặc Chủ tiệm); tồn kho chưa thay đổi cho tới khi được duyệt.
CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_Create
    @ProductId  INT,
    @Qty        INT,
    @ActorId    INT,
    @ExpiryDate DATE = NULL,
    @Note       NVARCHAR(200) = NULL,
    @RequestId  INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @type VARCHAR(10),
            @shelf SMALLINT,
            @prodName NVARCHAR(120),
            @today DATE = CAST(SYSDATETIME() AS DATE),
            @reqCode VARCHAR(20),
            @actorName NVARCHAR(120);

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') NOT IN ('owner', 'staff')
        THROW 51001, N'Bạn không có quyền tạo phiếu nhập kho.', 1;

    SELECT @type = p.ProductType, @shelf = s.ShelfLifeDays, @prodName = p.ProductName
    FROM dbo.Products p
    JOIN dbo.StorageTypes s ON s.StorageTypeId = p.StorageTypeId
    WHERE p.ProductId = @ProductId;

    IF @type IS NULL
        THROW 51600, N'Không tìm thấy sản phẩm.', 1;
    IF @type = 'combo'
        THROW 51601, N'Set / combo không nhập kho riêng — hãy nhập từng thành phần.', 1;
    IF @Qty IS NULL OR @Qty <= 0
        THROW 51602, N'Số lượng nhập phải lớn hơn 0.', 1;

    SET @ExpiryDate = ISNULL(@ExpiryDate, DATEADD(DAY, @shelf, @today));
    IF @ExpiryDate < @today
        THROW 51603, N'Hạn sử dụng đã qua — không nhận hàng quá hạn.', 1;

    SELECT @actorName = FullName FROM dbo.StaffAccounts WHERE StaffId = @ActorId;

    BEGIN TRY
        BEGIN TRAN;

        INSERT INTO dbo.StockRequests (ProductId, Qty, ExpiryDate, Note, RequestedBy)
        VALUES (@ProductId, @Qty, @ExpiryDate, NULLIF(LTRIM(RTRIM(@Note)), N''), @ActorId);

        SET @RequestId = SCOPE_IDENTITY();
        SELECT @reqCode = RequestCode FROM dbo.StockRequests WHERE RequestId = @RequestId;

        INSERT INTO dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
        SELECT StaffId,
               'system',
               CONCAT(N'Phiếu nhập kho mới ', @reqCode),
               CONCAT(@actorName, N' đề xuất nhập ', @prodName),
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

-- Chủ tiệm duyệt phiếu nhập kho: chuyển trạng thái 'approved' và gọi sp_Stock_Receive để sinh lô kho thật.
CREATE OR ALTER PROCEDURE dbo.sp_StockRequest_Approve
    @RequestId INT,
    @ActorId   INT,
    @BatchId   INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @prod INT,
            @qty INT,
            @exp DATE,
            @note NVARCHAR(200),
            @status VARCHAR(12),
            @reqBy INT,
            @reqCode VARCHAR(20),
            @prodName NVARCHAR(120);

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner'
        THROW 51001, N'Chỉ Chủ tiệm mới được duyệt phiếu nhập kho.', 1;

    SELECT @prod = r.ProductId,
           @qty = r.Qty,
           @exp = r.ExpiryDate,
           @note = r.Note,
           @status = r.Status,
           @reqBy = r.RequestedBy,
           @reqCode = r.RequestCode,
           @prodName = p.ProductName
    FROM dbo.StockRequests r
    JOIN dbo.Products p ON p.ProductId = r.ProductId
    WHERE r.RequestId = @RequestId;

    IF @status IS NULL
        THROW 51610, N'Không tìm thấy phiếu nhập kho.', 1;
    IF @status <> 'pending'
        THROW 51611, N'Phiếu nhập kho đã được xử lý trước đó.', 1;

    BEGIN TRY
        BEGIN TRAN;

        UPDATE dbo.StockRequests
        SET Status = 'approved',
            ReviewedBy = @ActorId,
            ReviewedAt = SYSDATETIME()
        WHERE RequestId = @RequestId AND Status = 'pending';

        IF @@ROWCOUNT = 0
            THROW 51611, N'Phiếu nhập kho vừa được xử lý, vui lòng tải lại.', 1;

        DECLARE @batchNote NVARCHAR(200) = CASE
            WHEN @note IS NULL THEN CONCAT(N'Theo phiếu ', @reqCode)
            ELSE LEFT(CONCAT(@reqCode, N': ', @note), 200)
        END;

        EXEC dbo.sp_Stock_Receive
            @ProductId = @prod,
            @Qty = @qty,
            @ActorId = @ActorId,
            @ExpiryDate = @exp,
            @Note = @batchNote,
            @BatchId = @BatchId OUTPUT;

        UPDATE dbo.StockRequests
        SET BatchId = @BatchId
        WHERE RequestId = @RequestId;

        IF @reqBy <> @ActorId
        BEGIN
            INSERT INTO dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
            VALUES (
                @reqBy,
                'system',
                CONCAT(N'Đã duyệt phiếu ', @reqCode),
                CONCAT(N'Phiếu nhập ', @prodName, N' đã được nhập vào kho.'),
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
            @prodName NVARCHAR(120),
            @cleanReason NVARCHAR(200) = LTRIM(RTRIM(ISNULL(@Reason, N'')));

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') <> 'owner'
        THROW 51001, N'Chỉ Chủ tiệm mới được từ chối phiếu nhập kho.', 1;

    IF @cleanReason = N''
        THROW 51612, N'Vui lòng nhập lý do từ chối phiếu nhập kho.', 1;

    SELECT @status = r.Status,
           @reqBy = r.RequestedBy,
           @reqCode = r.RequestCode,
           @prodName = p.ProductName
    FROM dbo.StockRequests r
    JOIN dbo.Products p ON p.ProductId = r.ProductId
    WHERE r.RequestId = @RequestId;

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
                CONCAT(@prodName, N' — Lý do: ', @cleanReason),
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
