-- Danh mục sản phẩm một cấp (BR-009). Tên duy nhất không phân biệt hoa thường trên
-- danh mục đang tồn tại (VR-014); "ngừng dùng" vẫn tính là đang tồn tại nên vẫn giữ tên duy nhất.
-- Phục hồi: DROP TABLE dbo.category khi chưa có sản phẩm tham chiếu; xóa phiên bản
-- '0001_category.sql' trong dbo.schema_migrations để chạy lại.
CREATE TABLE dbo.category (
  id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_category PRIMARY KEY,
  name nvarchar(100) NOT NULL CONSTRAINT CK_category_name_length
    CHECK (LEN(name) BETWEEN 1 AND 100),
  status nvarchar(20) NOT NULL CONSTRAINT CK_category_status
    CHECK (status IN (N'đang dùng', N'ngừng dùng')),
  created_at datetime2(7) NOT NULL CONSTRAINT DF_category_created_at
    DEFAULT SYSUTCDATETIME()
);

CREATE UNIQUE INDEX UX_category_name
  ON dbo.category (name);

-- Seed bảy danh mục mặc định (UC07-09), trạng thái "đang dùng".
-- Chỉ chèn danh mục chưa có trong bảng: chạy lặp không nhân đôi; danh mục do người
-- dùng đã đổi tên hoặc chuyển trạng thái không bị ghi đè.
INSERT INTO dbo.category (name, status)
SELECT seed.name, N'đang dùng'
FROM (VALUES
  (N'Thịt heo'), (N'Thịt bò'), (N'Thịt gà'), (N'Nội tạng'),
  (N'Sơ chế sẵn'), (N'Set lẩu và combo'), (N'Sản phẩm khác')
) AS seed(name)
WHERE NOT EXISTS (SELECT 1 FROM dbo.category AS existing WHERE existing.name = seed.name);
