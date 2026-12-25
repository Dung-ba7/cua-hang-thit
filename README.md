# Freshmeat

Nền ứng dụng phát triển và kiểm thử cho cửa hàng Freshmeat. Các đặc tả nghiệp vụ nằm trong `specs/`. Giao diện và API nội bộ Product Management có sẵn để ứng dụng chủ tích hợp.

## Chạy tại máy phát triển

Dùng **Node.js 24.24.0** (xem `.nvmrc` và `package.json`) và một instance **Microsoft SQL Server**. Tạo database `Freshmeat` bằng SSMS hoặc `sqlcmd`, rồi tạo `.env` dựa trên [`.env.example`](.env.example):

- **SQL Server Express cục bộ trên Windows:** giữ `SQLSERVER_DRIVER=msnodesqlv8` để dùng Windows Authentication qua ODBC Driver 18. Ví dụ trong `.env.example` dùng instance `SQLEXPRESS` và Shared Memory (`lpc:`); đổi tên database/instance nếu khác.
- **SQL Server qua TCP với SQL Authentication:** dùng `SQLSERVER_DRIVER=tedious` và đặt `SQLSERVER_CONNECTION_STRING` theo cấu hình máy chủ: `Server=<host>,1433;Database=Freshmeat;User Id=<login>;Password=<password>;Encrypt=true;TrustServerCertificate=false;`. Không commit thông tin đăng nhập. `TrustServerCertificate=yes` trong ví dụ Windows chỉ dành cho máy phát triển cục bộ dùng chứng chỉ tự ký.

Sau khi cấu hình:

```sh
npm ci
npm run db:migrate
npm test
npm run build
```

Mở hai terminal tại thư mục gốc:

```sh
npm run dev:backend
```

```sh
npm run dev:frontend
```

Backend dùng `http://127.0.0.1:3000`; mở URL mà Vite in ra (mặc định `http://127.0.0.1:5173`). Vite chuyển tiếp `/api` tới backend.

| Endpoint | Yêu cầu | Phản hồi | Quyền |
|---|---|---|---|
| `GET /api/health` | Không có body | `200 {"status":"ok"}`; chỉ báo tiến trình HTTP đang phản hồi, không kiểm tra cơ sở dữ liệu | Không cần phiên; không trả dữ liệu nghiệp vụ |

## F001 — Khởi tạo nền ứng dụng trong repo này

**Kết quả: hoàn thành.** Đây là việc chuẩn bị riêng để bàn giao nền cho `T001` trong [danh sách task Product Management](specs/002-product-management/tasks.md), không bổ sung chức năng nghiệp vụ hoặc đổi điều kiện hoàn thành của `T001`.

- `frontend/` dùng React 19 và Vite. Vite cung cấp dev server, proxy và build; Express 5 ở `backend/`. Phiên bản cài được khóa trong `package-lock.json`.
- `backend/src/config/database.js` mở pool qua `mssql`; `tedious` là driver mặc định cho TCP, còn `msnodesqlv8` là phụ thuộc tùy chọn cho Windows Authentication. Migration T-SQL có phiên bản tại `backend/migrations/`; mỗi file dùng transaction và khóa để không chạy lặp khi hai tiến trình cùng migrate. Migration hiện có: `0001_category.sql` tạo bảng `dbo.category` và 7 danh mục mặc định; `0002_product.sql` tạo bảng `dbo.product` (SKU/tên duy nhất không phân biệt hoa thường, chưa có giá thì không mở bán được, hàng sơ chế sẵn và set/combo bắt buộc dùng `khay`) và `dbo.product_document` (tối đa một tệp mỗi loại tài liệu); `0003_product_change_log.sql` tạo bảng `dbo.product_change_log` (bản chụp SKU/tên, chỉ được thêm, giữ lại sau khi xóa sản phẩm); cách phục hồi ghi trong [backend/migrations/README.md](backend/migrations/README.md).
- `backend/src/config/file-storage.js` lưu byte theo định danh sinh bởi máy chủ, không phục vụ tệp trực tiếp qua HTTP. Kiểm định nội dung tệp, quyền đọc và phối hợp với giao dịch metadata thuộc tính năng sử dụng nó.
- `backend/src/dtos/product-management/` định nghĩa hình dạng dữ liệu vào/ra của API nội bộ và ánh xạ lỗi `{code, message, fieldErrors?, details?}`. Route Product giới hạn kích thước yêu cầu trước khi đọc multipart bằng `Response.formData` (không cần thư viện ngoài).
- Tệp cục bộ mặc định nằm trong `.data/files/`; có thể đặt `FRESHMEAT_DATA_DIR` qua môi trường của tiến trình sử dụng kho tệp. Kết quả build nằm trong `frontend/dist/`.
- `npm test` chạy các test nền. Để chạy thêm test tích hợp SQL Server, đặt `SQLSERVER_TEST_CONNECTION_STRING` trỏ tới database test **rỗng**, tên có chữ `test` (ví dụ `FreshmeatTest`), và đặt `SQLSERVER_TEST_DRIVER` nếu khác driver ứng dụng. Test tạo/xóa bảng tạm cho nó trong database test; không trỏ vào database ứng dụng. Các file test chạy tuần tự (`--test-concurrency=1`) vì dùng chung database test này; helper chung ở `tests/helpers/sqlserver-test-database.js`.

## Tích hợp Product Management

- Ứng dụng chủ nối `createApp({ productManagement: { pool, storage, resolveSession, warehouse, orders } })`. `resolveSession(request)` cung cấp danh tính và kết quả CSRF đã xác minh ở máy chủ. Phía React, ứng dụng chủ truyền `actor` với `role` và ID nguyên dương (`userId`, hoặc `id` để tương thích), cùng `getCsrfToken` cho `App`. Product làm mới giao diện khi danh tính này đổi; quyền vẫn được kiểm tra ở máy chủ. Repo không cung cấp login, phiên giả hoặc cách tự khai vai trò để truy cập. Chạy standalone mặc định sẽ hiển thị màn hình yêu cầu phiên và API nội bộ trả `401`.
- Hợp đồng các cổng ở [plan.md](specs/002-product-management/plan.md). Product từ chối với `503` khi thiếu dữ liệu phụ thuộc bắt buộc; không thay dữ liệu Kho/Bán hàng bằng số liệu giả. Test tích hợp dùng SQL Server thật và fixture chỉ trong `tests/`.
- Để đo P95 tại máy phát triển, đặt thêm `PRODUCT_PERFORMANCE_TEST=1` cùng cấu hình database test rỗng, rồi chạy `node --env-file-if-exists=.env --test --test-concurrency=1 tests/product-management-performance.test.js`. Benchmark dùng 2.000 sản phẩm, 200 danh mục và 100.000 bản ghi lịch sử; không đo hiệu năng của các module phụ thuộc thật.
- Để chạy test trình duyệt, đặt `PRODUCT_BROWSER_TEST=1` rồi chạy `node --env-file-if-exists=.env --test tests/product-management-browser.test.js`. Bộ test tự tìm Chrome/Chromium/Edge; có thể đặt `PRODUCT_BROWSER_PATH` nếu cần.
- `npm run quality:product` chạy kiểm tra cú pháp backend, build, toàn bộ test, test trình duyệt và benchmark. Cần database test rỗng và Chromium; lệnh ghi báo cáo riêng cho frontend/backend vào `coverage/product/` và trả mã lỗi nếu chưa đạt 100% coverage ở bất kỳ chỉ số nào. Lệnh này không thay cho kiểm chứng với các module thật ở `T036`.

### Kiểm thử bàn giao thật (`T036`)

Chỉ chạy với database test rỗng có chữ `test` trong tên và ứng dụng chủ đã triển khai các module phụ thuộc. Đặt `SQLSERVER_TEST_CONNECTION_STRING`, `PRODUCT_HANDOFF_TEST=1` và `PRODUCT_HANDOFF_PROVIDER_MODULE` (đường dẫn tuyệt đối tới provider của ứng dụng chủ), rồi chạy:

```sh
node --env-file-if-exists=.env --test tests/product-management-handoff.test.js
```

Provider export `openProductHandoff({ pool })`. Nó khởi tạo Xác thực, Kho và Bán hàng **thật** trên pool test đã chạy migration Product và trả về:

| Hợp đồng | Trách nhiệm của provider |
|---|---|
| `resolveSession`, `warehouse`, `orders` | Dùng xác thực và cổng thật của ứng dụng chủ, theo hợp đồng trong Product PLAN. Giữ khóa và giao dịch dùng chung khi tạo hoặc kiểm tra tham chiếu. |
| `headers.staff`, `headers.manager` | Header của phiên test hợp lệ, bao gồm thông tin CSRF cho yêu cầu ghi. Không ghi cookie hoặc mã CSRF vào repo. |
| `approveIntake({ productId, code })` | Tạo và duyệt phiếu nhập thật, để lại cả tồn cận hạn lẫn tồn mới và đủ hàng cho bước xác nhận đơn. Trả `true` nếu đã duyệt hoặc `false` nếu SKU bị xóa trước khi có tham chiếu; lỗi khác phải được ném ra. |
| `readOrderProduct({ productId, code })`, `confirmOrder({ productId, code })` | Đi qua luồng Bán hàng thật: đọc `{ code, price, status }` và xác nhận đơn ở giá thường cho SKU test, trả mã đơn. |
| `readConfirmedOrderPrice({ orderId, productId, code })`, `activateOffer({ productId, code, price })` | Đọc giá đã chốt từ dòng đơn và kích hoạt mức giá tốt thật cho SKU đủ điều kiện. |
| `dispose()` | Dọn phần schema/dữ liệu test do provider tạo trước khi runner dọn các bảng Product. Nếu khởi tạo thất bại, provider phải tự dọn phần đã tạo. |

Không cấu hình provider mặc định: bộ test sẽ bỏ qua nếu chưa bật, và báo lỗi nếu bật mà không có provider. Fixture dùng trong các test Product thông thường không được dùng để đánh dấu `T036` hoàn thành.
