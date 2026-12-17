-- Hai đường dẫn công khai tùy chọn; không thay đổi sản phẩm đã có.
IF COL_LENGTH('dbo.Products', 'OriginVeterinaryDocumentUrl') IS NULL
    ALTER TABLE dbo.Products ADD OriginVeterinaryDocumentUrl NVARCHAR(2048) NULL;

IF COL_LENGTH('dbo.Products', 'FoodSafetyCertificateUrl') IS NULL
    ALTER TABLE dbo.Products ADD FoodSafetyCertificateUrl NVARCHAR(2048) NULL;
