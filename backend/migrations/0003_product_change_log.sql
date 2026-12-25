-- Nhật ký thay đổi sản phẩm (§5 `product_change_log`; BR-005, UC08-04–05, NFR-005).
-- Bản ghi được giữ kể cả sau khi sản phẩm bị xóa (UC08-04), nên bảng không có khóa ngoại sang
-- dbo.product và lưu bản chụp mã SKU, tên sản phẩm tại thời điểm thay đổi.
-- Chỉ thêm, không sửa, không xóa (UC08-05): trigger từ chối UPDATE và DELETE ở mức bảng.
-- Phục hồi: DROP TABLE dbo.product_change_log rồi xóa dòng '0003_product_change_log.sql' trong
-- dbo.schema_migrations để chạy lại. Chỉ làm khi chưa có dữ liệu cần giữ: nhật ký đã ghi không
-- thể tạo lại từ đâu khác ngoài bản sao lưu.
CREATE TABLE dbo.product_change_log (
  id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_product_change_log PRIMARY KEY,
  product_id int NOT NULL,
  product_code varchar(50) NOT NULL,
  product_name nvarchar(200) NOT NULL,
  change_type nvarchar(20) NOT NULL,
  -- Mảng JSON các cặp {trường, trước, sau}, gồm cả thay đổi tệp kiểm định.
  changes nvarchar(max) NOT NULL,
  reason nvarchar(500) NULL,
  actor_id int NOT NULL,
  created_at datetime2(7) NOT NULL CONSTRAINT DF_product_change_log_created_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT CK_product_change_log_type CHECK (change_type IN (N'tạo', N'cập nhật', N'đổi giá', N'đổi trạng thái', N'xóa')),
  CONSTRAINT CK_product_change_log_changes_json CHECK (ISJSON(changes) = 1)
);

-- Truy vấn UC08: mới nhất trước, lọc theo sản phẩm, loại thay đổi và khoảng thời gian, phân trang.
CREATE INDEX IX_product_change_log_created
  ON dbo.product_change_log (created_at DESC, id DESC)
  INCLUDE (product_id, product_code, product_name, change_type);
CREATE INDEX IX_product_change_log_product
  ON dbo.product_change_log (product_id, created_at DESC, id DESC)
  INCLUDE (change_type);

-- CREATE TRIGGER phải là câu lệnh đầu của batch nên chạy qua EXEC.
EXEC(N'CREATE TRIGGER dbo.product_change_log_append_only
ON dbo.product_change_log
INSTEAD OF UPDATE, DELETE
AS
BEGIN
  SET NOCOUNT ON;
  THROW 51000, N''Nhật ký thay đổi sản phẩm chỉ được thêm, không được sửa hay xóa.'', 1;
END;');
