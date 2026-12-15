/*
  Nâng cấp luồng Yêu cầu kho (Maker - Checker đầy đủ):
  - Hỗ trợ 3 loại yêu cầu: 'in' (nhập kho), 'adjust' (điều chỉnh tồn), 'expire' (xuất hủy hết hạn);
  - Bổ sung SupplierName (bên cung cấp dạng text gọn nhẹ, không tạo bảng Suppliers) trên dbo.StockRequests;
  - Bổ sung CurrentQtySnapshot, Reason trên dbo.StockRequestItems;
  - Tạo TVP dbo.StockRequestBatchActionInput & sp_StockRequest_CreateBatchAction;
  - Cập nhật sp_StockRequest_Create và sp_StockRequest_Approve xử lý cả 3 loại.
*/

IF COL_LENGTH(N'dbo.StockRequests', N'RequestType') IS NULL
BEGIN
    ALTER TABLE dbo.StockRequests
        ADD RequestType VARCHAR(10) NOT NULL
            CONSTRAINT DF_StockReq_Type DEFAULT ('in')
            CONSTRAINT CK_StockReq_Type CHECK (RequestType IN ('in', 'adjust', 'expire'));
END
GO

IF COL_LENGTH(N'dbo.StockRequests', N'SupplierName') IS NULL
BEGIN
    ALTER TABLE dbo.StockRequests
        ADD SupplierName NVARCHAR(120) NULL;
END
GO

IF OBJECT_ID(N'dbo.CK_StockReqItems_Qty', N'C') IS NOT NULL
    ALTER TABLE dbo.StockRequestItems DROP CONSTRAINT CK_StockReqItems_Qty;
GO

ALTER TABLE dbo.StockRequestItems
    ADD CONSTRAINT CK_StockReqItems_Qty CHECK (Qty >= 0);
GO

ALTER TABLE dbo.StockRequestItems
    ALTER COLUMN ExpiryDate DATE NULL;
GO

IF COL_LENGTH(N'dbo.StockRequestItems', N'CurrentQtySnapshot') IS NULL
BEGIN
    ALTER TABLE dbo.StockRequestItems
        ADD CurrentQtySnapshot INT NULL,
            Reason             NVARCHAR(100) NULL;
END
GO

IF TYPE_ID(N'dbo.StockRequestBatchActionInput') IS NULL
    CREATE TYPE dbo.StockRequestBatchActionInput AS TABLE (
        LineNum SMALLINT      NOT NULL PRIMARY KEY,
        BatchId INT           NOT NULL,
        NewQty  INT           NULL,
        Reason  NVARCHAR(100) NULL
    );
GO

-- Tạo phiếu nhập kho nhiều sản phẩm (kèm tên bên cung cấp)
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

-- Staff tạo phiếu đề xuất Điều chỉnh ('adjust') hoặc Hủy hết hạn ('expire') gửi Chủ tiệm duyệt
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

    IF ISNULL(dbo.fn_ActorRole(@ActorId), '') NOT IN ('owner', 'staff')
        THROW 51001, N'Bạn không có quyền tạo yêu cầu kho.', 1;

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
    ELSE -- 'expire'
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

-- Chủ tiệm duyệt phiếu yêu cầu kho ('in' | 'adjust' | 'expire')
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

        IF @reqBy <> @ActorId
        BEGIN
            INSERT INTO dbo.Notifications (RecipientId, Category, Title, Body, LinkUrl)
            VALUES (
                @reqBy,
                'system',
                CONCAT(N'Đã duyệt phiếu ', @reqCode),
                CONCAT(N'Yêu cầu kho ', @reqCode, N' đã được Chủ tiệm duyệt và cập nhật.'),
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
