-- Hỗ trợ đổi Gmail khách hàng: thêm purpose 'customer-email-change' và mốc thời gian đổi thông tin bảo mật.
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_EmailAuthCodes_Purpose' AND parent_object_id = OBJECT_ID(N'dbo.EmailAuthCodes'))
BEGIN
    ALTER TABLE dbo.EmailAuthCodes DROP CONSTRAINT CK_EmailAuthCodes_Purpose;
END
GO

ALTER TABLE dbo.EmailAuthCodes ADD CONSTRAINT CK_EmailAuthCodes_Purpose
    CHECK (Purpose IN ('customer-login', 'staff-password-reset', 'customer-email-change'));
GO

IF COL_LENGTH('dbo.Customers', 'EmailUpdatedAt') IS NULL
    ALTER TABLE dbo.Customers ADD EmailUpdatedAt DATETIME2(0) NULL;
GO

IF COL_LENGTH('dbo.Customers', 'PhoneUpdatedAt') IS NULL
    ALTER TABLE dbo.Customers ADD PhoneUpdatedAt DATETIME2(0) NULL;
GO
