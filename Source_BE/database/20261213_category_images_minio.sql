-- Bổ sung URL ảnh danh mục cho database đã được tạo từ bản schema cũ.
IF COL_LENGTH('dbo.Categories', 'ImageUrl') IS NULL
BEGIN
    ALTER TABLE dbo.Categories ADD ImageUrl NVARCHAR(500) NULL;
END;
