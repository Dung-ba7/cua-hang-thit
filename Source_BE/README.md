# FreshMeat — API (Source_BE)

Node.js (JavaScript, không TypeScript) + Express + Knex + SQL Server. Nghiệp vụ chính nằm trong stored procedure của database; API kiểm tra dữ liệu vào, gọi thủ tục / truy vấn và trả JSON cho web quản trị (`Source_FE`).

## Chạy

1. Tạo database: mở `database/FreshMeat_full.sql` trong SSMS và chạy (F5). Script tạo database `FreshMeat` kèm dữ liệu mẫu — chạy lại sẽ **xóa và tạo lại** toàn bộ.
2. Sao chép `.env.example` thành `.env`, điền tài khoản SQL Server (`DB_USER`, `DB_PASSWORD`) và cổng / instance.
3. Cài và chạy:

   ```bash
   npm install
   npm run dev
   ```

   Mở http://localhost:4000/api/health — thấy `"ok": true` là đã kết nối được database.

Yêu cầu SQL Server: bật **SQL Server and Windows Authentication mode**, có tài khoản SQL (ví dụ `sa`) và bật **TCP/IP** (SQL Server Configuration Manager → Protocols). Bản Express thường chạy dưới tên instance `SQLEXPRESS`: khi đó đặt `DB_INSTANCE=SQLEXPRESS` (cần dịch vụ SQL Server Browser) hoặc đặt cổng TCP cố định rồi dùng `DB_PORT`.

## Tài khoản mẫu

Mật khẩu chung: `FreshMeat@123`. Đăng nhập bằng số điện thoại hoặc email.

| Vai trò | Họ tên | SĐT | Email |
|---|---|---|---|
| Quản trị hệ thống | Lý Minh Khang | 0903000999 | admin@freshmeat.vn |
| Chủ tiệm | Trần Văn Phúc | 0903000111 | phuc@freshmeat.vn |
| Staff | Lê Thị Hòa | 0903000222 | hoa@freshmeat.vn |
| Shipper | Võ Minh Tuấn | 0903000666 | tuan@freshmeat.vn |

Nhập sai mật khẩu 5 lần liên tiếp, tài khoản bị khóa 15 phút.

## Cấu trúc

```
src/
  server.js            điểm khởi động
  app.js               tạo Express: middleware chung → các module → xử lý lỗi
  config.js            đọc .env
  db/
    knex.js            Knex — truy vấn thường (danh sách, chi tiết, thêm / sửa đơn giản)
    sp.js              callSp() — gọi stored procedure (tham số bảng, tham số OUTPUT)
  middlewares/
    auth.js            requireAuth (JWT), requireRole('admin', 'owner', …)
    validate.js        kiểm tra dữ liệu vào bằng zod
    error.js           đổi lỗi thành JSON { code, message, details? }
  utils/httpError.js   throw new HttpError(404, '…')
  modules/
    index.js           danh sách module, mỗi module gắn tại /api/<path>
    auth/
      auth.routes.js   khai báo API
      auth.service.js  nghiệp vụ
      auth.schema.js   kiểm tra dữ liệu vào
database/
  FreshMeat_full.sql   tạo database + dữ liệu mẫu
```

Thêm một module: tạo `src/modules/<tên>/` với 3 file `<tên>.routes.js`, `<tên>.service.js`, `<tên>.schema.js`, rồi thêm một dòng vào `src/modules/index.js`.

## Lỗi trả về

Mọi lỗi có dạng `{ "code": số, "message": "câu tiếng Việt", "details"?: … }`.

| Nguồn | code | HTTP |
|---|---|---|
| Dữ liệu vào sai (zod) | 400 | 400 |
| Chưa đăng nhập / token hết hạn | 401 | 401 |
| Không có quyền | 51001 | 403 |
| Sai SĐT / mật khẩu | 51100 | 401 |
| Tài khoản ngừng hoạt động | 51101 | 403 |
| Tài khoản tạm khóa | 51102 | 423 |
| Lỗi nghiệp vụ khác do thủ tục báo (51xxx) | 51xxx | 400 |
| Vi phạm ràng buộc / trùng dữ liệu | 547, 2601, 2627 | 409 |

## API

| Method | Đường dẫn | Đăng nhập | Mô tả |
|---|---|---|---|
| GET | `/api/health` | — | Kiểm tra API và database |
| POST | `/api/auth/login` | — | `{ login, password, remember? }` → `{ token, user }` |
| GET | `/api/auth/me` | ✓ | Tài khoản đang đăng nhập |
| POST | `/api/auth/change-password` | ✓ | `{ currentPassword, newPassword }` (mới ≥ 8 ký tự) |
| GET | `/api/auth/support` | — | Tên, SĐT, địa chỉ cửa hàng (trang Quên mật khẩu) |

Gửi token trong header: `Authorization: Bearer <token>`.
