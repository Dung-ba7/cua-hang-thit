# Implementation Plan: Product Management

**Branch**: `002-product-management` | **Ngày**: 2026-12-25 | **Spec**: [spec.md](spec.md)  
**STATUS**: APPROVED  
**INPUT**: Đặc tả tính năng tại `spec.md` trong thư mục feature hiện tại (FEATURE_DIR từ script — thư mục specs của dự án được cấu hình tại `specs_directory` trong `.specify/init-options.json`)

## 1. Summary

Triển khai danh mục nội bộ dùng chung cho Kho và Bán hàng: quản lý hồ sơ sản phẩm, danh mục một cấp, giá bán, trạng thái kinh doanh và lịch sử thay đổi. `Staff` là vai trò nhân viên dùng chung cho kho và cửa hàng, được tạo danh mục và tạo/sửa hồ sơ sản phẩm. Quyền đặt giá, mở/tạm ngừng bán, xóa sản phẩm, đổi tên/ngừng dùng/dùng lại/xóa danh mục và xem lịch sử vẫn thuộc quản lý. Đọc tồn khả dụng và giá vốn từ Kho, không ghi tồn, không xử lý đặt hàng trong tính năng này.

## 2. Technical Context

**Nền tảng dự án**: Kế thừa từ `AGENTS.md`, constitution và các project constraints liên quan. Dùng Constitution v1.7.1 làm chuẩn thiết kế. Kế thừa nền SQL Server và pool `mssql` của dự án, cấu hình qua biến môi trường theo `README.md`.

**Dependency mới**: Không thêm dependency runtime. `istanbul-lib-instrument` và `istanbul-lib-coverage` chỉ dùng lúc kiểm thử để đo statements/branches/functions/lines cho JS/JSX, kể cả tệp chưa được chạy. `node:test` và báo cáo Node có sẵn không đo đủ JSX và statements; không thêm runner test khác.

**Ảnh hưởng đến lưu trữ dữ liệu**: Migration T-SQL có phiên bản cho `category`, `product`, `product_document` và `product_change_log`; seed bảy danh mục mặc định idempotent. Không lưu giá vốn, tồn hoặc trạng thái hiển thị suy ra. Ảnh và giấy tờ có định danh lưu trữ ổn định, không dùng đường dẫn nhận trực tiếp từ người dùng.

**Tích hợp bên ngoài (External Integration)**: `None` — chỉ tích hợp các module nội bộ `001`, `003`, `004`.

**Ảnh hưởng đến kiểm thử**: Unit test cho use case, phép quy đổi, ngưỡng mua và quy tắc giá. Kiểm thử API Product trên SQL Server với phiên và cổng liên module được cung cấp bởi fixture; fixture không được dùng ngoài test. Kiểm chứng trên phiên và dữ liệu thật của các module vẫn là điều kiện tích hợp cuối. Dùng AC-001–AC-029 làm bộ truy vết hành vi.

**Ràng buộc hiệu năng / kỹ thuật**:
- P95 ≤ 1 giây cho danh sách sản phẩm, ≤ 2 giây cho thao tác ghi và danh mục, ≤ 2 giây cho lịch sử; đo với quy mô mục tiêu 2.000 sản phẩm, 200 danh mục và 100.000 bản ghi. Danh sách sản phẩm và lịch sử mặc định 20 dòng/trang. Không đọc tồn theo từng dòng HTTP hoặc tải nhị phân trong danh sách.
- Giữ lượng theo `kg` chính xác đến gam và lượng `khay` là số nguyên; giá theo `100g` hoặc theo `khay`, là số đồng nguyên. Dùng số nguyên gam để so sánh các ngưỡng; không dùng số đã làm tròn ở giao diện để tính nghiệp vụ. Dùng ngày Việt Nam để phân nhóm hạn dùng.
- Kiểm tra nội dung thực tế và giới hạn trước khi lưu: ảnh JPG/PNG/WebP tối đa 5 MB; đúng một tệp cho từng nhóm kiểm định JPG/PNG/PDF, tối đa 10 MB/tệp. Chỉ tải ảnh/tệp được thay thế khi chỉnh sửa, không nhận giá trị rỗng để xóa tệp.

**Quyết định kỹ thuật riêng của tính năng**:
- Truy vấn lô theo lô SKU (batch), lấy tồn có thể bán từ `001` sau khi loại phần đã giữ và các lô không đủ điều kiện. Phân tách tồn cận hạn và tồn còn lại; tính giá vốn từ giá mua của lô nhập đã duyệt gần nhất, quy đổi `đ/kg` sang `đ/100g` rồi làm tròn theo BR-012. Thiếu dữ liệu giá vốn hiển thị “Chưa có”, không mặc định bằng 0.
- Tính trạng thái hiển thị từ trạng thái lưu và tổng tồn so với mức gói nhỏ nhất của `004` (`100g` mặc định) hoặc `1 khay`. Thứ tự ưu tiên nội bộ dựa trên nhóm tồn cận hạn theo UC01-02; không dùng nhóm này để khẳng định một ưu đãi đang hiệu lực trên website.
- Dùng hợp đồng nội bộ thay vì endpoint công khai giữa các module. Khi kiểm tra `special_offer` trong UC04-06, nhận ảnh chụp dữ liệu tồn và ngưỡng mua trước rồi truyền vào hàm đánh giá của `004`; tránh `002 → 004 → 002`. Không suy diễn bản ghi lịch còn hiệu lực chỉ theo ngày hoặc giả định phụ thuộc lỗi nghĩa là không có ưu đãi.
- Khi cập nhật hồ sơ, so sánh danh mục được gửi với ID đang lưu. Chỉ kiểm tra danh mục đang dùng khi tạo sản phẩm hoặc chuyển sang danh mục khác; giữ nguyên liên kết hiện tại kể cả khi danh mục đó đã ngừng dùng (UC03-07, VR-003, AC-006).

## 3. Constitution Check

### Pre-Design Gate

- `I, ARCH-001–005`: PASS — dùng ba tầng theo vị trí chuẩn; schema có migration, không mở rộng kiến trúc.
- `II, DATA-001`: PASS — chỉ đọc số liệu đã được Kho tổng hợp; không tự phân bổ hay ghi giảm tồn.
- `III`: PASS — giữ đơn vị bán rõ ràng, không sửa đơn đã xác nhận.
- `IV, SEC-001, ARCH-006`: PASS — dùng session của `003`, phân quyền thực thi ở máy chủ, bảo vệ CSRF cho API ghi từ trình duyệt.
- `V, TEST-001–003, AI-002`: PASS — kế hoạch bao gồm kiểm thử, nhật ký và quy tắc cập nhật hồ sơ khi giữ nguyên danh mục đã ngừng dùng đã được chốt trong spec.

### Post-Design Re-check

- `I, ARCH-001–005, API-001, ENG-002`: PASS ở mức thiết kế — trách nhiệm, đường dẫn dự kiến, migration và hợp đồng HTTP nằm trong §§4–8; controller không gọi DB trực tiếp.
- `II, III, DATA-001`: PASS ở mức thiết kế — nguồn tồn duy nhất là `001`; không sửa tồn hoặc đơn đã xác nhận; kiểm tra tham chiếu và điều kiện giá tại thời điểm ghi.
- `IV, V, ARCH-006, TEST-001–003`: PASS ở mức thiết kế — session một nguồn, CSRF, phân quyền từng thao tác, nhật ký bất biến và kịch bản rollback. `npm run quality:product` chạy kiểm tra cú pháp backend, build, test SQL Server, test trình duyệt và benchmark; báo cáo riêng frontend/backend và trả lỗi nếu không đạt 100% `statements`, `branches`, `functions`, `lines` theo TEST-003. Handoff thật và kết quả coverage được theo dõi ở T036/T037.
- `AI-002`: PASS ở mức thiết kế — quy tắc danh mục trong §2 đã được đồng bộ với spec và tiêu chí nghiệm thu; không phát hiện vi phạm cần ngoại lệ.

## 4. Architectural Approach

React hiển thị bộ lọc, danh sách/chi tiết, biểu mẫu, danh mục và lịch sử nội bộ; Express nhận yêu cầu, kiểm tra session/CSRF và định dạng, rồi gọi use case. Business Logic sở hữu chính sách vai trò, chuẩn hóa, bất biến, cách tính hiển thị và hợp đồng với các module khác. Repository chịu trách nhiệm ràng buộc duy nhất, truy vấn phân trang, ánh xạ tài liệu và transaction; chỉ mã khởi tạo nối triển khai cụ thể.

- **Ranh giới phiên**: Product không triển khai đăng nhập, lưu phiên, cấp hoặc xác minh mã CSRF. Ứng dụng chủ truyền `resolveSession(request)` vào `createApp({ productManagement })`; nó cung cấp `{userId, role, csrfVerified}` sau khi xác minh phiên/CSRF. Product từ chối khi thiếu phiên hoặc sai quyền/CSRF; không lấy danh tính trực tiếp từ header hoặc body của client. Giao diện nhận `actor` và `getCsrfToken` từ ứng dụng chủ.
- **Quyền**: quản lý và `Staff` được xem/tìm/lọc sản phẩm, xem và tạo danh mục, tạo/sửa hồ sơ sản phẩm. `Staff` không được gửi giá hoặc trạng thái; máy chủ dùng một chính sách quyền duy nhất cho `Staff`, không phân nhánh theo công việc ở kho hay cửa hàng. Chỉ quản lý được đặt giá, mở/ngừng bán, xóa sản phẩm, đổi tên/ngừng dùng/dùng lại/xóa danh mục và xem lịch sử. Khách không gọi API nội bộ; giao diện khách nhận dữ liệu qua `004` và không nhận giá vốn, lịch sử hay dữ liệu người sửa.
- **Mô hình**: liên kết sản phẩm với danh mục bằng ID; đổi tên danh mục không viết lại sản phẩm. Ràng buộc duy nhất cho SKU/tên sản phẩm/tên danh mục theo cách so sánh trong spec; history giữ product ID và bản chụp SKU/tên/giá trị trước-sau để tồn tại sau xóa. Sản phẩm chưa đặt giá lưu `null` và tạm ngừng; `hết hàng` không phải trạng thái lưu. Không tạo nhật ký danh mục.
- **Tính nguyên tử**: nguyên tử hóa bản ghi sản phẩm, metadata của tài liệu và lịch sử; lưu tệp đã xác thực trước khi công bố tham chiếu, bỏ tệp mới nếu giao dịch thất bại, không xóa tệp cũ trước commit. Khi lịch sử cần tham chiếu tệp cũ, giữ định danh ổn định; không cho truy cập trực tiếp đường dẫn lưu trữ. Migration phải có phương án khôi phục hoặc giảm rủi ro theo ARCH-004; không dùng rollback phá hủy dữ liệu đã nhập như mặc định.
- **Đồng thời**: ràng buộc lưu trữ quyết định trùng tên/SKU; phối hợp đọc-ghi giữa `001`/`002`/`004` qua cùng ranh giới nhất quán cho những bất biến chung (lô/đơn tham chiếu, gán danh mục, điều kiện giá). Không chỉ kiểm tra rồi ghi độc lập: kiểm chứng cạnh tranh giữa tạo tham chiếu với xóa/đổi thuộc tính sản phẩm, giữa gán danh mục với xóa/ngừng dùng, và giữa đổi giá thường với sửa ưu đãi/tồn. Cơ chế transaction cụ thể kế thừa nền tảng lưu trữ dự án, không yêu cầu dịch vụ mới.

## 5. Components

| Thành phần | Trách nhiệm | Interface / Input-Output | File |
|---|---|---|---|
| Giao diện danh mục nội bộ | Danh sách, chi tiết, form, thao tác theo quyền, lịch sử; hủy không gửi thao tác ghi | Bộ lọc, biểu mẫu và file → API nội bộ → dữ liệu hiển thị/lỗi theo trường | `frontend/src/pages/ProductManagementPage.jsx`, `frontend/src/services/product-management.api.js` (dự kiến) |
| HTTP Product Management | Kiểm tra phiên/CSRF, định dạng JSON/multipart, chuyển lỗi sang JSON | Yêu cầu HTTP → DTO và ngữ cảnh vai trò → kết quả API dưới đây | `backend/src/routes/product-management-routes.js`, `backend/src/controllers/product-management-controllers.js`, `backend/src/dtos/product-management/` (dự kiến) |
| Use case Product Management | Quyền, hợp lệ, trạng thái, quy đổi, bảo toàn tham chiếu và cung cấp dữ liệu nội bộ có phạm vi | Lệnh/truy vấn theo vai trò → dữ liệu sản phẩm/danh mục/lịch sử; chỉ công bố dữ liệu cần thiết cho `001`/`004` | `backend/src/services/product-management-services.js`, `backend/src/models/product-management/` (dự kiến) |
| Repository Product Management | CRUD, truy vấn theo lô, ràng buộc và ghi nguyên tử | Hợp đồng truy vấn/ghi của Business Logic → kết quả hoặc lỗi lưu trữ được ánh xạ | `backend/src/repositories/product-management-repositories.js` (dự kiến) |

Hợp đồng HTTP dự kiến, tiền tố `/api/internal`. `QL` = quản lý; `Staff` = vai trò nhân viên dùng chung. Mọi route yêu cầu phiên hợp lệ; mọi route ghi từ trình duyệt yêu cầu CSRF. Kiểu phản hồi thành công mặc định là JSON; `id` là định danh nội bộ bất biến, không thay thế SKU trong nghiệp vụ kho.

| Phương thức và đường dẫn | Input | Kết quả thành công | Quyền | Mã lỗi nghiệp vụ riêng |
|---|---|---|---|---|
| `GET /products`, `GET /products/:id` | Danh sách: `categoryId`, `status`, `productType`, `storageType`, `q`, `page`; chi tiết: `id` | `200 {items,total,page,pageSize}` hoặc `200 {product}` | QL, Staff | `PRODUCT_NOT_FOUND` (chi tiết) |
| `POST /products` | `multipart/form-data`: `code`, `name`, `categoryId`, `productType`, `unit`, `storageType`, `description`, `origin`, `storageInstructions`, `image`, `vetCertificate`, `foodSafetyCertificate`; tùy chọn `price`/`status` chỉ QL theo UC02 | `201 {product}` | QL, Staff | `PRODUCT_CODE_EXISTS`, `PRODUCT_NAME_EXISTS`, `CATEGORY_NOT_FOUND`, `INVALID_PRICE`, `INVALID_IMAGE`, `INVALID_DOCUMENT` |
| `PATCH /products/:id` | Multipart các trường hồ sơ được sửa và tệp thay thế; không gửi `code`, `price`, `status` | `200 {product,changed}` | QL, Staff | `PRODUCT_NOT_FOUND`, `PRODUCT_NAME_EXISTS`, `CATEGORY_NOT_FOUND`, `PRODUCT_IN_USE`, `INVALID_IMAGE`, `INVALID_DOCUMENT` |
| `PATCH /products/:id/price` | `{price}` | `200 {product,changed}` | QL | `PRODUCT_NOT_FOUND`, `INVALID_PRICE`, `PRODUCT_IN_USE` |
| `PATCH /products/:id/status` | `{status,reason?}` (`reason` dùng khi tạm ngừng) | `200 {product}` | QL | `PRODUCT_NOT_FOUND`, `PRODUCT_NOT_AVAILABLE` |
| `DELETE /products/:id` | `id` | `204` | QL | `PRODUCT_NOT_FOUND`, `PRODUCT_IN_USE` |
| `GET /categories`, `POST /categories` | GET không có body; POST `{name}` | `200 {items}` hoặc `201 {category}` | QL, Staff | `CATEGORY_NAME_EXISTS` (POST) |
| `PATCH /categories/:id`, `PATCH /categories/:id/status`, `DELETE /categories/:id` | `{name}`, `{status}` hoặc `id` | `200 {category}` hoặc `204` (xóa) | QL | `CATEGORY_NOT_FOUND`, `CATEGORY_NAME_EXISTS`, `CATEGORY_IN_USE` |
| `GET /product-change-logs` | `productId`, `changeType`, `from`, `to`, `page` (tùy chọn) | `200 {items,total,page,pageSize}` | QL | Không thêm lỗi nghiệp vụ riêng |
| `GET /products/:id/image`, `GET /products/:id/documents/:type` | `id`; `type` là loại tài liệu kiểm định | `200` nội dung nhị phân theo MIME kiểm soát; tệp kiểm định tải xuống | QL, Staff | `PRODUCT_NOT_FOUND`, `INVALID_INPUT` |

`product` trên danh sách gồm SKU, ảnh đại diện, tên, danh mục, loại, đơn vị, kiểu bảo quản, giá bán/giá vốn, hai nhóm tồn và trạng thái hiển thị; chi tiết thêm mô tả, nguồn gốc, hướng dẫn bảo quản, metadata/định danh đọc hai tệp và thông tin cập nhật gần nhất. `category` gồm `id,name,status`. Mục lịch sử gồm định danh và ảnh chụp SKU/tên sản phẩm, thời điểm, người thực hiện, loại, thay đổi trước-sau và lý do nếu có. Đọc nội dung tài liệu qua cơ chế phục vụ tài nguyên có kiểm soát: ứng dụng nội bộ áp dụng quyền xem sản phẩm; khi phục vụ khách, `004` kiểm tra điều kiện hiển thị trước khi cung cấp tài liệu. Không trả đường dẫn lưu trữ nội bộ hoặc dữ liệu quản trị cho khách.

Lỗi chung: `{code,message,fieldErrors?,details?}`; `400` cho lỗi đầu vào, giá, ảnh và tài liệu; `401` khi không có phiên hợp lệ và `403` khi sai quyền/CSRF (dùng `AUTHORIZATION_DENIED`); `404` cho đối tượng không tìm thấy (`CATEGORY_NOT_FOUND` có thể chỉ danh mục không hợp lệ khi gán); `409` cho xung đột trùng tên/SKU, tham chiếu hoặc trạng thái. Gom lỗi theo trường theo §6 của spec; giữ mã chính và chi tiết có ích như số sản phẩm còn tham chiếu. Lỗi ngoài dự kiến trả thông báo chung, không lộ chi tiết nội bộ, không để lại bản ghi một phần. `503 DEPENDENCY_UNAVAILABLE` khi phụ thuộc bắt buộc chưa được nối hoặc không trả kết quả hợp lệ; không giả định tồn bằng 0, không có giá tốt hay không có tham chiếu.

## 6. Data Flow

1. `Chọn danh mục/lọc/tìm → kiểm tra phiên/quyền → đọc hồ sơ + tổng hợp Kho theo tập SKU + ngưỡng 004 → suy ra trạng thái → lọc/sắp xếp → phân trang → JSON`. Áp dụng đồng thời mọi bộ lọc, ưu tiên nhóm có tồn cận hạn rồi theo tên; dùng định danh ổn định nếu cần chốt thứ tự phân trang. Không phân trang trước khi áp dụng thứ tự/lọc phụ thuộc tồn.
2. `Tạo danh mục → kiểm tra vai trò → chuẩn hóa và kiểm tra tên → lưu đang dùng`. Danh mục xuất hiện ngay trong danh sách và được dùng để tạo hồ sơ. `Tạo/sửa sản phẩm → kiểm tra vai trò và trường gửi → kiểm tra danh mục/tài liệu/tham chiếu → commit sản phẩm + tài liệu + lịch sử`. Hủy, cập nhật không đổi hoặc dữ liệu không hợp lệ không sinh lịch sử.
3. `Đổi giá/mở bán/tạm ngừng/xóa → kiểm tra quyền và điều kiện tương ứng → ghi một giao dịch gồm thay đổi + nhật ký`. Với UC04-06, đọc tổng tồn có thể bán, mức mua tối thiểu và ưu đãi hiệu lực tại thời điểm ghi; giữ giá cũ và không ghi nhật ký khi bị chặn. Xóa hoặc đổi loại/đơn vị xét cả lô đã hủy và các đơn tham chiếu. Mở bán không cần nhập tồn ở `002`; đặt giá lần đầu cho sản phẩm tạm ngừng không tự mở bán.
4. `001 → 002`: tra cứu SKU, tên, loại, đơn vị và kiểu bảo quản để nhập kho; `002 → 001`: nhận tồn khả dụng hai nhóm, giá mua gần nhất đã duyệt và thông tin tồn tại tham chiếu lô theo định danh. `004 → 002`: nhận bản xem dữ liệu bán hàng, giá và thông tin kiểm định; `002 → 004`: nhận ngưỡng mua, kiểm tra tham chiếu đơn và đánh giá ưu đãi hiệu lực, không sửa đơn hoặc ưu đãi. Nguồn lịch sử và trạng thái quản trị vẫn là `002`.

Xác minh theo cụm: `UC01/AC-021,027` cho lọc/phân trang và biên ngưỡng; `UC02–03/AC-001–008,023–026,028` cho validation/tệp, hủy và khóa thuộc tính; `UC04–06/AC-009–014,029` cho giá, trạng thái, xóa và lịch sử; `UC07/AC-015–020` cho quyền tạo danh mục của quản lý và `Staff`, quyền quản trị bị từ chối đối với `Staff` và kiểm tra trùng tên; `UC08/AC-022` cho truy vết và lọc. Kiểm thử phản hồi lỗi không làm thay đổi dữ liệu, lỗi ghi rollback cả lịch sử và không lộ dữ liệu nội bộ cho khách.

## 7. Dependencies

### Implementation Order

1. Định nghĩa cổng tích hợp phía Product; việc xây dựng Xác thực, Kho và Bán hàng nằm ngoài phạm vi. Ứng dụng chủ cung cấp phiên với một vai trò `Staff`, không ánh xạ vai trò cũ trong `002`. SQL Server và kho tệp được truyền vào cùng các cổng dưới đây.
2. Xây mô hình, migration, seed danh mục và ranh giới transaction; dùng hợp đồng đã định nghĩa để phát triển danh mục và hồ sơ mà không cần chờ UI Kho/Bán hàng.
3. Tích hợp các luồng đọc tồn, kiểm tra tham chiếu, cập nhật giá/trạng thái và lịch sử; nối API với giao diện nội bộ và dữ liệu bàn giao cho `001`/`004`.
4. Kiểm chứng tích hợp bằng nguồn dữ liệu thật, bao gồm trạng thái sau khi duyệt nhập, thay đổi giá khi có ưu đãi, tải tệp và khả năng đáp ứng NFR/coverage trước khi merge.

### External Dependencies

- Không thêm dịch vụ hoặc nhà cung cấp mới. Tích hợp tại `createApp({ productManagement: { pool, storage, resolveSession, warehouse, orders } })`.
- Kho: `warehouse.getProductsSnapshot(skus, tx?)` trả `Map` theo SKU, mỗi dòng có `expiringStockQuantity`, `freshStockQuantity` (gam hoặc khay), `costPrice` (đồng/kg hoặc đồng/khay, `null` nếu chưa có). `warehouse.hasProductReference({productId,code}, tx)` trả boolean, tính cả lô đã hủy.
- Bán hàng: `orders.getMinimumWeightGrams(tx?)` trả ngưỡng dương; `orders.hasProductReference({productId,code}, tx)` trả boolean; `orders.getActiveOffer({productId,code,stock,minimumWeightGrams}, tx)` trả giá còn hiệu lực hoặc `null` rõ ràng. Các cổng ghi nhận `tx` phải giữ cùng ranh giới nhất quán với thao tác của Product.
- Product cung cấp `findForWarehouse(code)` và `readForOrders(id)` cho module phía máy chủ. Không mở các cổng này cho khách qua HTTP; `004` chịu trách nhiệm kiểm tra điều kiện hiển thị khi cung cấp sản phẩm và tài liệu ra ngoài.

## 8. Project Structure

### Documentation (this feature)

```text
specs/002-product-management/
├── spec.md              # Đặc tả đầu vào
├── plan.md              # File hiện tại ($speckit-plan output)
└── tasks.md             # Tạo sau bởi $speckit-tasks
```

### Source Code (affected paths only)

Tái sử dụng `backend/src/config/database.js` và runner T-SQL hiện có; migration tính năng đặt tại `backend/migrations/` và test tại `tests/`.

**Quyết định về cấu trúc**: Khi triển khai, sử dụng vị trí đích và quy tắc đặt tên kế thừa từ ARCH-005/ENG-002, theo bảng thành phần §5.

## 9. Risks & Mitigations

| Rủi ro | Khả năng | Ảnh hưởng | Cách giảm thiểu |
|---|---|---|---|
| SKU, tồn khả dụng hoặc ưu đãi bị đọc theo hai cách giữa các module | Medium | Hiển thị sai hoặc lọt điều kiện đổi giá | Một hợp đồng trên mỗi nguồn; kiểm thử tích hợp cả phần đã giữ, cận hạn, hết hạn và ngưỡng gói đã cấu hình; không tự đặt số liệu thay khi phụ thuộc lỗi |
| Đọc điều kiện rồi ghi độc lập trong khi lô/đơn/ưu đãi thay đổi | Medium | Xóa hoặc sửa dữ liệu đang được tham chiếu; ghi giá trái quy tắc | Giữ ranh giới nhất quán theo §4 và kiểm thử cạnh tranh |
| Tệp thay thế được công bố sớm hoặc được đọc bằng URL ngoài phân quyền | Medium | Hồ sơ hiển thị sai sau lỗi, hoặc tài liệu nội bộ bị lộ | Kiểm tra trước khi lưu, công bố tham chiếu sau commit, và kiểm tra quyền ở đường đọc tệp của từng kênh |
| Đọc tồn từng SKU trong danh sách hoặc tải toàn bộ lịch sử vào ứng dụng | Medium | Không đạt P95 theo NFR-001/NFR-003 | Truy vấn theo lô, phân trang lịch sử trong lưu trữ, tách metadata và nội dung tệp; đo với tập dữ liệu mục tiêu |

## 10. Questions for Human

- `None`

## 11. Complexity Tracking

> CHỈ điền khi Constitution Check có violation đã được giải thích và chấp nhận.

N/A — không đề xuất ngoại lệ Constitution.
