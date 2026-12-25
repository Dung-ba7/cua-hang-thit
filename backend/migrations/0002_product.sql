-- Hồ sơ sản phẩm và tài liệu kiểm định (§5 `product`, `product_document`; BR-001–003, BR-011, BR-013).
-- Chỉ số tồn kho, giá vốn và trạng thái hiển thị suy ra từ 001/004 không được lưu ở đây.
-- Phục hồi: khi chưa có dữ liệu cần giữ, DROP TABLE dbo.product_document, dbo.product rồi xóa dòng
-- '0002_product.sql' trong dbo.schema_migrations để chạy lại. Sản phẩm bị xóa vĩnh viễn theo BR-008
-- nên tài liệu của nó bị xóa theo; lịch sử thay đổi thuộc migration sau và không phụ thuộc khóa ngoại này.
CREATE TABLE dbo.product (
  id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_product PRIMARY KEY,
  code varchar(50) NOT NULL,
  name nvarchar(200) NOT NULL,
  category_id int NOT NULL,
  product_type nvarchar(20) NOT NULL,
  unit nvarchar(10) NOT NULL,
  storage_type nvarchar(10) NOT NULL,
  price int NULL,
  description nvarchar(2000) NOT NULL,
  origin nvarchar(500) NOT NULL,
  storage_instructions nvarchar(1000) NOT NULL,
  image_url nvarchar(400) NOT NULL,
  status nvarchar(20) NOT NULL,
  created_by int NOT NULL,
  created_at datetime2(7) NOT NULL CONSTRAINT DF_product_created_at DEFAULT SYSUTCDATETIME(),
  updated_by int NOT NULL,
  updated_at datetime2(7) NOT NULL,
  CONSTRAINT CK_product_code_format CHECK (
    code NOT LIKE '%[^A-Za-z0-9_-]%' AND LEN(code) BETWEEN 3 AND 50
  ),
  CONSTRAINT CK_product_type CHECK (product_type IN (N'thịt cắt', N'hàng sơ chế sẵn', N'set/combo')),
  -- Hàng sơ chế sẵn và set/combo bắt buộc dùng đơn vị khay (BR-011).
  CONSTRAINT CK_product_unit CHECK (unit IN (N'kg', N'khay') AND (unit = N'khay' OR product_type = N'thịt cắt')),
  CONSTRAINT CK_product_storage_type CHECK (storage_type IN (N'mát', N'cấp đông', N'tươi')),
  CONSTRAINT CK_product_price CHECK (price IS NULL OR price > 0),
  -- Không mở bán khi chưa có giá (BR-006).
  CONSTRAINT CK_product_status_requires_price CHECK (status <> N'đang bán' OR price IS NOT NULL),
  CONSTRAINT CK_product_status CHECK (status IN (N'đang bán', N'tạm ngừng')),
  CONSTRAINT FK_product_category FOREIGN KEY (category_id) REFERENCES dbo.category (id)
);

-- Mã SKU và tên duy nhất không phân biệt hoa thường trên sản phẩm đang tồn tại.
CREATE UNIQUE INDEX UX_product_code ON dbo.product (code);
CREATE UNIQUE INDEX UX_product_name ON dbo.product (name);
CREATE INDEX IX_product_category ON dbo.product (category_id);

-- Mỗi sản phẩm có tối đa một tệp cho mỗi loại tài liệu.
CREATE TABLE dbo.product_document (
  id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_product_document PRIMARY KEY,
  product_id int NOT NULL,
  document_type nvarchar(30) NOT NULL,
  file_name nvarchar(255) NOT NULL,
  file_url nvarchar(400) NOT NULL,
  mime_type nvarchar(30) NOT NULL,
  file_size_bytes int NOT NULL,
  uploaded_by int NOT NULL,
  uploaded_at datetime2(7) NOT NULL CONSTRAINT DF_product_document_uploaded_at DEFAULT SYSUTCDATETIME(),
  CONSTRAINT CK_product_document_type CHECK (document_type IN (N'kiểm dịch thú y', N'an toàn thực phẩm')),
  CONSTRAINT CK_product_document_mime_type CHECK (mime_type IN (N'image/jpeg', N'image/png', N'application/pdf')),
  CONSTRAINT CK_product_document_size CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  CONSTRAINT UX_product_document_type UNIQUE (product_id, document_type),
  CONSTRAINT FK_product_document_product FOREIGN KEY (product_id) REFERENCES dbo.product (id) ON DELETE CASCADE
);
