# Database migrations

Tên file T-SQL dùng dạng `0001_description.sql`. Tăng số thứ tự khi thêm migration và không sửa một migration đã áp dụng. `npm run db:migrate` chạy từng file trong transaction SQL Server có khóa đồng bộ và ghi nhận file đã chạy vào `dbo.schema_migrations`. Migration là một batch T-SQL: không dùng `GO`, `USE` hoặc tự mở/đóng transaction. Khi thay đổi schema, ghi phương án phục hồi hoặc giảm rủi ro mất dữ liệu theo Constitution; sao lưu dữ liệu cần giữ trước thay đổi không thể đảo ngược.

## Phục hồi đã khai báo

- `0001_category.sql`: khi chưa có sản phẩm tham chiếu, phục hồi bằng `DROP TABLE dbo.category` rồi xóa dòng `0001_category.sql` trong `dbo.schema_migrations` để chạy lại. Migration ghi phiên bản thành công nên việc chạy lại chỉ chèn tên danh mục còn thiếu.
- `0002_product.sql`: khi chưa có dữ liệu cần giữ, phục hồi bằng `DROP TABLE dbo.product_document`, `DROP TABLE dbo.product` rồi xóa dòng `0002_product.sql` trong `dbo.schema_migrations` để chạy lại. Xóa `dbo.product` trước `dbo.category` vì `product` tham chiếu danh mục.
- `0003_product_change_log.sql`: chỉ thực hiện phục hồi khi chưa có dữ liệu cần giữ, vì nhật ký đã ghi không thể tạo lại ngoài bản sao lưu. Phục hồi bằng `DROP TABLE dbo.product_change_log` rồi xóa dòng `0003_product_change_log.sql` trong `dbo.schema_migrations` để chạy lại.

## Nhật ký thay đổi chỉ được thêm

Bảng `dbo.product_change_log` có trigger `product_change_log_append_only` từ chối `UPDATE` và `DELETE`. Trigger không chặn `TRUNCATE TABLE`; tài khoản ứng dụng vì thế chỉ nên có quyền `SELECT` và `INSERT` trên bảng này, không cấp quyền `ALTER`.
