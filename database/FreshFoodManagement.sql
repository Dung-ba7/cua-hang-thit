/* ============================================================================
   Database : FreshFoodManagement (Fresh Meat Store Management System - FMSMS)
   DBMS     : Microsoft SQL Server (T-SQL)
   Scope    : Phase 1 - Authentication, RBAC (5 Roles), User Profile,
              Forgot/Reset Password
   Password : PBKDF2WithHmacSHA256 (65,536 iterations, 16-byte random salt)
              Format: pbkdf2_sha256$<iterations>$<base64_salt>$<base64_hash>
              (Tương thích trực tiếp với com.freshfood.util.PasswordUtil)
   ============================================================================ */

-- 1. Tạo Database nếu chưa tồn tại
IF DB_ID(N'FreshFoodManagement') IS NULL
BEGIN
    CREATE DATABASE [FreshFoodManagement];
END
GO

USE [FreshFoodManagement];
GO

-- 2. Xóa bảng cũ theo thứ tự khóa ngoại (nếu chạy lại script từ đầu)
IF OBJECT_ID(N'dbo.PasswordResetTokens', N'U') IS NOT NULL
    DROP TABLE dbo.PasswordResetTokens;
GO

IF OBJECT_ID(N'dbo.Users', N'U') IS NOT NULL
    DROP TABLE dbo.Users;
GO

IF OBJECT_ID(N'dbo.Roles', N'U') IS NOT NULL
    DROP TABLE dbo.Roles;
GO

-- ============================================================================
-- 3. Bảng Roles (5 vai trò phân quyền)
-- ============================================================================
CREATE TABLE dbo.Roles (
    role_id     INT IDENTITY(1,1) NOT NULL,
    role_code   VARCHAR(30)       NOT NULL,
    role_name   NVARCHAR(100)     NOT NULL,
    description NVARCHAR(255)     NULL,
    CONSTRAINT PK_Roles PRIMARY KEY CLUSTERED (role_id),
    CONSTRAINT UQ_Roles_RoleCode UNIQUE (role_code)
);
GO

-- ============================================================================
-- 4. Bảng Users (Đăng nhập bằng Email, Hồ sơ cá nhân, Phân quyền)
-- ============================================================================
CREATE TABLE dbo.Users (
    user_id       INT IDENTITY(1,1) NOT NULL,
    email         VARCHAR(100)      NOT NULL,
    password_hash VARCHAR(255)      NOT NULL,
    full_name     NVARCHAR(100)     NOT NULL,
    phone         VARCHAR(20)       NULL,
    address       NVARCHAR(255)     NULL,
    avatar_url    VARCHAR(255)      NULL,
    role_id       INT               NOT NULL,
    is_active     BIT               NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT (1),
    created_at    DATETIME2(0)      NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT (SYSDATETIME()),
    updated_at    DATETIME2(0)      NULL,
    last_login_at DATETIME2(0)      NULL,

    CONSTRAINT PK_Users PRIMARY KEY CLUSTERED (user_id),
    CONSTRAINT UQ_Users_Email UNIQUE (email),
    CONSTRAINT FK_Users_Roles FOREIGN KEY (role_id) REFERENCES dbo.Roles (role_id),
    CONSTRAINT CK_Users_Email_NotEmpty CHECK (LEN(LTRIM(RTRIM(email))) > 0),
    CONSTRAINT CK_Users_FullName_NotEmpty CHECK (LEN(LTRIM(RTRIM(full_name))) > 0),
    CONSTRAINT CK_Users_Phone_NotBlank CHECK (phone IS NULL OR LEN(LTRIM(RTRIM(phone))) > 0)
);
GO

-- Filtered Unique Index cho số điện thoại:
-- Cho phép nhiều user mới đăng ký chưa có SĐT (phone IS NULL),
-- nhưng hễ đã nhập SĐT trong Update Profile thì tuyệt đối không được trùng nhau.
CREATE UNIQUE NONCLUSTERED INDEX UQ_Users_Phone
    ON dbo.Users (phone)
    WHERE phone IS NOT NULL;
GO

CREATE NONCLUSTERED INDEX IX_Users_RoleId
    ON dbo.Users (role_id);
GO

-- ============================================================================
-- 5. Bảng PasswordResetTokens (Phục vụ Forgot Password & Reset Password)
-- ============================================================================
CREATE TABLE dbo.PasswordResetTokens (
    token_id   INT IDENTITY(1,1) NOT NULL,
    user_id    INT               NOT NULL,
    token_hash VARCHAR(255)      NOT NULL,
    expires_at DATETIME2(0)      NOT NULL,
    used_at    DATETIME2(0)      NULL,
    created_at DATETIME2(0)      NOT NULL CONSTRAINT DF_PasswordResetTokens_CreatedAt DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_PasswordResetTokens PRIMARY KEY CLUSTERED (token_id),
    CONSTRAINT UQ_PasswordResetTokens_TokenHash UNIQUE (token_hash),
    CONSTRAINT FK_PasswordResetTokens_Users FOREIGN KEY (user_id)
        REFERENCES dbo.Users (user_id) ON DELETE CASCADE
);
GO

CREATE NONCLUSTERED INDEX IX_PasswordResetTokens_UserId
    ON dbo.PasswordResetTokens (user_id);
GO

-- ============================================================================
-- 6. Dữ liệu mẫu: 5 Roles
-- ============================================================================
INSERT INTO dbo.Roles (role_code, role_name, description)
VALUES
    ('ADMIN',           N'Quản trị viên',          N'Quản lý tài khoản và phân quyền người dùng trong hệ thống'),
    ('MANAGER',         N'Quản lý cửa hàng',       N'Quản lý hoạt động bán hàng, doanh thu, sản phẩm và nhân sự'),
    ('CUSTOMER',        N'Khách hàng',             N'Xem sản phẩm, đặt hàng trực tuyến và quản lý hồ sơ cá nhân'),
    ('WAREHOUSE_STAFF', N'Nhân viên quản lý kho',  N'Quản lý nhập xuất lô thịt, tồn kho và hạn sử dụng sản phẩm'),
    ('DELIVERY_STAFF',  N'Nhân viên giao hàng',    N'Nhận đơn giao hàng và cập nhật trạng thái vận chuyển');
GO

-- ============================================================================
-- 7. Dữ liệu mẫu: 5 Tài khoản đại diện cho 5 Roles
--    Mật khẩu gốc để đăng nhập test (đã mã hóa PBKDF2WithHmacSHA256):
--      1. admin@freshfood.vn      -> Admin@123
--      2. manager@freshfood.vn    -> Manager@123
--      3. customer@freshfood.vn   -> Customer@123
--      4. warehouse@freshfood.vn  -> Warehouse@123
--      5. delivery@freshfood.vn   -> Delivery@123
-- ============================================================================
INSERT INTO dbo.Users (email, password_hash, full_name, phone, address, role_id, is_active)
VALUES
    (
        'admin@freshfood.vn',
        'pbkdf2_sha256$65536$5LiEN7gwoBT/UGSDyUOJow==$lrHvFL8qUWo4lz5RpTz4IJQW11Kuv1Qk45Pbh9JPoxw=',
        N'Nguyễn Thế Duy',
        '0901000001',
        N'Khu Công nghệ cao Hòa Lạc, Thạch Thất, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'ADMIN'),
        1
    ),
    (
        'manager@freshfood.vn',
        'pbkdf2_sha256$65536$YRbtBaWCa57zffVkHwOsVw==$0XLCRD4q6jEiCtnka+6o2tgm8JCqGqPnADIVJlJZDic=',
        N'Phạm Tuấn Dũng',
        '0901000002',
        N'123 Đường Láng, Đống Đa, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'MANAGER'),
        1
    ),
    (
        'customer@freshfood.vn',
        'pbkdf2_sha256$65536$apd+gCAy9iJu43qeHrTbYA==$Yxsa4Y60g+s1OsoZ/6JbQyOrNnlVwt9CcrXQZL5tYQo=',
        N'Nguyễn Văn A',
        '0912345678',
        N'45 Cầu Giấy, Quận Cầu Giấy, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'CUSTOMER'),
        1
    ),
    (
        'warehouse@freshfood.vn',
        'pbkdf2_sha256$65536$XAAkuE8zj2T3Tp69TpKX4A==$NqPdYGq8IfMZheUgGhOANHMVv9bvKT40mymbmUIhcs4=',
        N'Mai Đoàn Trung Kiên',
        '0901000004',
        N'88 Nguyễn Trãi, Thanh Xuân, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'WAREHOUSE_STAFF'),
        1
    ),
    (
        'delivery@freshfood.vn',
        'pbkdf2_sha256$65536$ySJ51mLle/zcNTrTj7v+Aw==$xXPrYbHm+IMhkbAIMTRip0pSISiW58wT4gjdbip/7yA=',
        N'Trần Minh Hoàng',
        '0901000005',
        N'12 Phạm Văn Đồng, Bắc Từ Liêm, Hà Nội',
        (SELECT role_id FROM dbo.Roles WHERE role_code = 'DELIVERY_STAFF'),
        1
    );
GO

-- 8. Kiểm tra nhanh dữ liệu sau khi khởi tạo
SELECT
    u.user_id,
    u.email,
    u.full_name,
    u.phone,
    u.address,
    r.role_code,
    r.role_name,
    u.is_active,
    u.created_at
FROM dbo.Users u
INNER JOIN dbo.Roles r ON u.role_id = r.role_id
ORDER BY u.user_id;
GO
