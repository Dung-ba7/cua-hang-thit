-- Mã xác minh email (Gmail OTP): chỉ lưu mã đã băm HMAC, không lưu bản rõ.
-- Giới hạn ghi trong code: 5 mã/giờ theo email, 30 mã/giờ theo IP, gửi lại sau 30 giây, mã hết hạn 5 phút.
IF OBJECT_ID(N'dbo.EmailAuthCodes', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.EmailAuthCodes (
        ChallengeId  CHAR(36)      NOT NULL CONSTRAINT PK_EmailAuthCodes PRIMARY KEY,
        Purpose      VARCHAR(30)   NOT NULL,
        Email        VARCHAR(120)  NOT NULL,
        IpKey        CHAR(64)      NOT NULL,           -- HMAC của IP, không lưu IP bản rõ
        CodeHash     VARBINARY(32) NOT NULL,
        Attempts     TINYINT       NOT NULL CONSTRAINT DF_EmailAuthCodes_Attempts DEFAULT (0),
        CreatedAt    DATETIME2(0)  NOT NULL CONSTRAINT DF_EmailAuthCodes_Created DEFAULT (SYSUTCDATETIME()),
        ExpiresAt    DATETIME2(0)  NOT NULL,
        ConsumedAt   DATETIME2(0)  NULL,
        CONSTRAINT CK_EmailAuthCodes_Purpose   CHECK (Purpose IN ('customer-login', 'staff-password-reset')),
        CONSTRAINT CK_EmailAuthCodes_Expiry    CHECK (ExpiresAt > CreatedAt),
        CONSTRAINT CK_EmailAuthCodes_Attempts  CHECK (Attempts <= 5)
    );
    CREATE INDEX IX_EmailAuthCodes_Address ON dbo.EmailAuthCodes(Purpose, Email, CreatedAt DESC);
    CREATE INDEX IX_EmailAuthCodes_Ip ON dbo.EmailAuthCodes(IpKey, CreatedAt);
    CREATE INDEX IX_EmailAuthCodes_Expiry ON dbo.EmailAuthCodes(ExpiresAt);
END
GO

-- Email chỉ được coi là đã xác minh khi khách từng đăng nhập thành công bằng mã gửi tới email đó.
IF COL_LENGTH('dbo.Customers', 'EmailVerifiedAt') IS NULL
    ALTER TABLE dbo.Customers ADD EmailVerifiedAt DATETIME2(0) NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Customers_VerifiedEmail' AND object_id = OBJECT_ID(N'dbo.Customers'))
    CREATE UNIQUE INDEX UX_Customers_VerifiedEmail ON dbo.Customers(Email)
    WHERE Email IS NOT NULL AND EmailVerifiedAt IS NOT NULL;
GO
