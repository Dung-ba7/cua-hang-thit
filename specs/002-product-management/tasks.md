---
description: "Dependency-ordered task list template for feature implementation"
---

# Tasks: Product Management

**Input**: Approved design artifacts trong thư mục feature hiện tại (FEATURE_DIR — thư mục specs của dự án được cấu hình tại `specs_directory` trong `.specify/init-options.json`)

**Required**:
- `spec.md`
- `plan.md`

**Optional**:
- `research.md`
- `data-model.md`
- `contracts/`
- `quickstart.md`

## Legend

Phần này dùng để reviewer đọc `tasks.md` mà không cần biết trước quy ước của Spec Kit.

- `- [ ]`: Task chưa hoàn thành.
- `- [x]`: Task đã hoàn thành.
- `T001`, `T002`, ...: ID tuần tự của task.
- `[P]`: Task **có thể chạy song song an toàn** với task khác khi các `Deps` của nó đã hoàn tất. `[P]` không có nghĩa là bắt buộc phải chạy song song.
- `[US1]`, `[US2]`, ...: Task được liên kết với User Story tương ứng để traceability. Ký hiệu này là optional.
- `Files`: File hoặc thư mục dự kiến được tạo/sửa bởi task.
- `Est`: Estimated effort của task. Mỗi task phải `<= 4h`.
- `Deps`: Direct dependencies. Task chỉ được bắt đầu khi các task được liệt kê ở đây đã hoàn thành.
- `Deps: -`: Task không có dependency trước đó và có thể bắt đầu ngay nếu không bị chặn bởi điều kiện khác.
- `Spec refs`: Requirement/section trong SPEC mà task triển khai, ví dụ `FR-001`, `BR-002`, `VR-001`, `DR-001`, `AC-001`.
- `N/A (PLAN: <section/component>)`: Task mang tính kỹ thuật không có direct SPEC requirement nhưng được yêu cầu bởi PLAN.
- `Done when`: Điều kiện kiểm chứng để xác nhận task thực sự hoàn thành.
- `A -> B`: `B` phụ thuộc vào `A`; `A` phải hoàn thành trước `B`.
- `Critical Path`: Chuỗi dependency quyết định thời gian hoàn thành sớm nhất của toàn feature; chậm một task trên chuỗi này sẽ làm chậm toàn feature.
- `Parallel Group`: Nhóm task có thể chạy concurrent sau khi điều kiện bắt đầu của nhóm được đáp ứng.

## Task Format

Đường dẫn mã lấy theo vị trí đích của PLAN. Vị trí migration và test chưa có trong repo; dùng cấu trúc dự án được bàn giao ở T001. Các task ước lượng dưới đây không bao gồm việc triển khai trọn các module `001`, `003` hoặc `004`.

## Tasks

- [x] T001 Xác nhận nền ứng dụng và môi trường kiểm thử theo Constitution
  - Files: `backend/src/app.js`, `frontend/src/`; cấu hình migration/test của nền dự án khi được bàn giao
  - Est: 2h
  - Deps: -
  - Spec refs: N/A (PLAN: §§3, 8; điều kiện nền tảng)
  - Done when: môi trường bàn giao chạy được frontend/backend và test; xác định vị trí migration, test, cơ chế giao dịch và lưu tệp hiện có, không tạo dự án hay chọn stack thay nhóm phụ trách.


- [x] T003 Định nghĩa cổng dữ liệu và tham chiếu Kho ở phía Product
  - Files: `specs/002-product-management/plan.md`, `backend/src/services/product-management-services.js`
  - Est: 2h
  - Deps: T001
  - Spec refs: §1 Existing System Context, UC01, UC03-06, UC06-01, BR-012
  - Done when: Product nhận ảnh chụp tồn và giá vốn theo tập SKU, tra tham chiếu lô kể cả lô hủy và cung cấp tra cứu SKU. Kiểm thử bằng cổng thay thế; dữ liệu Kho thật kiểm chứng tại T036.

- [x] T004 Định nghĩa cổng giá và tham chiếu Bán hàng ở phía Product
  - Files: `specs/002-product-management/plan.md`, `backend/src/services/product-management-services.js`
  - Est: 2h
  - Deps: T001
  - Spec refs: UC01-05, UC04-04, UC04-06, UC06-01, BR-010, AC-029
  - Done when: Product nhận ngưỡng gói, đánh giá ưu đãi từ ảnh chụp tồn, tra tham chiếu đơn và cung cấp bản xem sản phẩm cho Bán hàng mà không vòng gọi. Kiểm thử bằng cổng thay thế; Bán hàng thật kiểm chứng tại T036.

- [x] T005 Tạo migration danh mục và seed bảy danh mục mặc định
  - Files: vị trí migration đã xác nhận ở T001
  - Est: 3h
  - Deps: T001
  - Spec refs: UC07-09, BR-009, VR-014, §5 `category`, AC-018
  - Done when: migration có phiên bản và phương án khôi phục, tên chuẩn hóa duy nhất, seed chạy lặp không nhân đôi hoặc ghi đè danh mục do người dùng đổi.

- [x] T006 Tạo migration hồ sơ sản phẩm và tài liệu
  - Files: vị trí migration đã xác nhận ở T001
  - Est: 4h
  - Deps: T005
  - Spec refs: BR-001–003, BR-011, BR-013, §5 `product` và `product_document`
  - Done when: schema lưu SKU/tên duy nhất theo spec, quan hệ danh mục, giá nullable, trạng thái kinh doanh và metadata tối đa một tài liệu mỗi loại; migration có phương án khôi phục và không lưu chỉ số dẫn xuất từ kho.

- [x] T007 Tạo migration nhật ký sản phẩm bất biến
  - Files: vị trí migration đã xác nhận ở T001
  - Est: 3h
  - Deps: T006
  - Spec refs: UC08-04–05, BR-005, NFR-005, §5 `product_change_log`
  - Done when: schema lưu ảnh chụp SKU/tên, tác nhân, thời gian, thay đổi và lý do, nhật ký còn sau khi xóa sản phẩm và hỗ trợ truy vấn theo bộ lọc/thứ tự của UC08.

- [x] T008 [P] Xây dựng quy tắc chuẩn hóa và kiểm tra trường nghiệp vụ
  - Files: `backend/src/models/product-management/`
  - Est: 4h
  - Deps: T001
  - Spec refs: BR-001–004, BR-011, VR-001–010, VR-013–014
  - Done when: unit test bao phủ độ dài, ký tự SKU, tên không phân biệt hoa thường, loại/đơn vị, giá nguyên dương và các biên không hợp lệ; lỗi trường có thể gom mà không ghi dữ liệu.

- [x] T009 [P] Định nghĩa DTO JSON, multipart và ánh xạ lỗi HTTP
  - Files: `backend/src/dtos/product-management/`
  - Est: 4h
  - Deps: T001
  - Spec refs: NFR-006, NFR-014, ERR-001–013, §6 Error Requirements
  - Done when: kiểm thử hợp đồng xác nhận đầu vào, DTO danh sách/chi tiết/nhật ký, schema lỗi và phản hồi nhiều lỗi trường theo PLAN §5; không truyền đường dẫn nội bộ hoặc lỗi kỹ thuật ra ngoài.

- [x] T010 Áp dụng chính sách phân quyền phía Product
  - Files: `backend/src/app.js`, `backend/src/routes/product-management-routes.js`, `backend/src/services/product-management-services.js`
  - Est: 3h
  - Deps: T009
  - Spec refs: §2 Authorization Rules, UC01-08, UC07-08, UC08-06, NFR-004, AC-015–018
  - Done when: Product chỉ nhận danh tính và kết quả CSRF đã được xác minh từ ứng dụng chủ. Test `Staff`, quản lý, khách, phiên không hợp lệ và yêu cầu ghi thiếu CSRF; không tạo phiên hoặc dùng danh tính do client khai.

- [x] T011 Triển khai repository danh mục và bảo vệ quan hệ khi xóa
  - Files: `backend/src/repositories/product-management-repositories.js`
  - Est: 4h
  - Deps: T006
  - Spec refs: UC07-02–07, BR-009, VR-015, ERR-006–007
  - Done when: repository hỗ trợ truy vấn/sắp xếp danh mục, ghi, đổi trạng thái và xóa có đếm tham chiếu; kiểm thử cạnh tranh cho thấy không thể xóa hoặc ngừng dùng rồi vẫn gán thành công từ dữ liệu kiểm tra cũ.

- [x] T012 Triển khai use case danh mục và quy tắc trùng tên
  - Files: `backend/src/services/product-management-services.js`
  - Est: 4h
  - Deps: T008, T010, T011
  - Spec refs: UC07, AC-015, AC-018–020, ERR-005–007
  - Done when: Staff và quản lý tạo được danh mục đang dùng; chỉ quản lý được đổi tên, ngừng dùng, dùng lại, xóa; lỗi trùng tên và danh mục còn sản phẩm có kết quả đúng, kể cả sản phẩm tạm ngừng.

- [x] T013 Mở API xem, tạo và quản trị danh mục
  - Files: `backend/src/routes/product-management-routes.js`, `backend/src/controllers/product-management-controllers.js`
  - Est: 3h
  - Deps: T012
  - Spec refs: UC07, AC-017–020, NFR-002
  - Done when: test HTTP bao phủ các route danh mục và kết quả `200/201/204`, lỗi quyền, xung đột và mã không tìm thấy theo PLAN §5; controller không truy cập repository trực tiếp.

- [x] T014 Lưu hồ sơ và lịch sử trong cùng giao dịch
  - Files: `backend/src/repositories/product-management-repositories.js`
  - Est: 4h
  - Deps: T007, T011
  - Spec refs: BR-005, NFR-007–009, §6 Error Requirements
  - Done when: hồ sơ, metadata tệp và nhật ký cùng commit hoặc rollback; test lỗi ngay trước commit giữ nguyên dữ liệu và lịch sử; thao tác không đổi không lưu thêm nhật ký.

- [x] T015 Kiểm định ảnh và hai nhóm tài liệu trước khi công bố
  - Files: `backend/src/models/product-management/`, `backend/src/repositories/product-management-repositories.js`
  - Est: 4h
  - Deps: T008, T014
  - Spec refs: UC02-09, UC03-08, VR-011–012, NFR-006–009, AC-023, AC-025
  - Done when: file sai nội dung/định dạng, quá dung lượng, thừa hoặc xóa trống bị chặn; thay riêng từng file vẫn giữ các file còn lại; rollback không công bố file mới hay làm mất file cũ.

- [x] T016 Tạo hồ sơ sản phẩm theo quyền và trạng thái ban đầu
  - Files: `backend/src/services/product-management-services.js`
  - Est: 4h
  - Deps: T012, T015
  - Spec refs: UC02, BR-002–005, AC-001–005, AC-024–026
  - Done when: Staff tạo được hồ sơ đầy đủ chưa có giá và tạm ngừng, không gửi được giá/trạng thái; quản lý tạo đúng các tổ hợp có/không giá; SKU/tên/danh mục không hợp lệ bị từ chối và chỉ lần tạo thành công sinh lịch sử.

- [x] T017 Kết nối kiểm tra tham chiếu sản phẩm từ Kho và Bán hàng
  - Files: `backend/src/repositories/product-management-repositories.js`, `backend/src/app.js`
  - Est: 4h
  - Deps: T003, T004, T015
  - Spec refs: UC03-06, UC06-01–02, BR-007–008, AC-008, AC-013–014
  - Done when: Product khóa dòng sản phẩm và truyền cùng giao dịch khi kiểm tra tham chiếu, từ chối khi cổng thiếu/không hợp lệ hoặc còn tham chiếu. Kiểm thử khóa và giao dịch phía Product; tranh chấp với luồng tạo lô/đơn thật thuộc T036.

- [x] T018 Cập nhật hồ sơ và giữ liên kết danh mục ngừng dùng khi không đổi
  - Files: `backend/src/services/product-management-services.js`
  - Est: 4h
  - Deps: T016, T017
  - Spec refs: UC03, VR-003, AC-006–008, AC-025, AC-028
  - Done when: quản lý/Staff sửa trường hợp lệ và thay tệp riêng lẻ; không đổi SKU hay thuộc tính bị khóa; giữ ID danh mục ngừng dùng khi không chuyển danh mục, còn chuyển sang danh mục ngừng dùng bị từ chối; ghi đúng giá trị trước/sau.

- [x] T019 Mở API tạo và cập nhật hồ sơ multipart
  - Files: `backend/src/routes/product-management-routes.js`, `backend/src/controllers/product-management-controllers.js`
  - Est: 3h
  - Deps: T013, T018
  - Spec refs: UC02–03, ERR-002–005, ERR-008, ERR-010–013, AC-024–025
  - Done when: test HTTP xác nhận tạo/sửa hợp lệ và lỗi quyền/tệp/trùng/không tồn tại, trả đúng kết quả, không ghi hồ sơ hoặc lịch sử khi bị từ chối.

- [x] T020 Xóa sản phẩm chưa từng được tham chiếu
  - Files: `backend/src/services/product-management-services.js`
  - Est: 3h
  - Deps: T018
  - Spec refs: UC06, BR-008, VR-016, AC-013–014
  - Done when: chỉ quản lý xóa được sản phẩm không tham chiếu; mã và tên được dùng lại, lịch sử vẫn tra được; lô hủy hoặc đơn tham chiếu cũng chặn xóa.

- [x] T021 Lấy ảnh chụp tồn và giá vốn theo tập SKU
  - Files: `backend/src/repositories/product-management-repositories.js`, `backend/src/app.js`
  - Est: 4h
  - Deps: T017
  - Spec refs: UC01-01, BR-012, AC-027, §5 chỉ số chỉ đọc
  - Done when: Product đọc tồn hai nhóm và giá vốn qua cổng Kho theo tập SKU; lỗi tích hợp không được xem như tồn bằng 0. Kiểm chứng dữ liệu giữ chỗ, tình trạng lô và giá nhập nguồn thật tại T036.

- [x] T022 Tính trạng thái hiển thị và quy đổi số lượng, giá vốn
  - Files: `backend/src/models/product-management/`
  - Est: 3h
  - Deps: T008, T021
  - Spec refs: UC01-01, UC01-05, BR-001, BR-006, BR-012, NFR-012, AC-027
  - Done when: test biên dưới/bằng/trên mức mua của 004, `1 khay`, `1 kg`, làm tròn nửa đồng và ngày gần hạn; tạm ngừng ưu tiên trước suy ra hết hàng.

- [x] T023 Truy vấn danh sách và chi tiết với bộ lọc, thứ tự, phân trang
  - Files: `backend/src/services/product-management-services.js`, `backend/src/repositories/product-management-repositories.js`
  - Est: 4h
  - Deps: T020, T022
  - Spec refs: UC01, AC-016, AC-021, AC-027, NFR-001
  - Done when: tìm và lọc đồng thời, phân trang sau khi lọc/sắp xếp theo tồn cận hạn rồi tên, mặc định 20 dòng; chi tiết đầy đủ và không truy vấn từng SKU riêng lẻ.

- [x] T024 Kiểm tra giá tốt hiệu lực trên ảnh chụp nhất quán
  - Files: `backend/src/repositories/product-management-repositories.js`, `backend/src/app.js`
  - Est: 4h
  - Deps: T023
  - Spec refs: UC04-06, BR-004, VR-007, AC-029
  - Done when: Product gửi ảnh chụp tồn/ngưỡng mua qua cổng ưu đãi trong giao dịch ghi giá, không vòng gọi và không coi lỗi phụ thuộc là không có ưu đãi. Chạy kiểm thử phối hợp đồng thời trên module thật tại T036.

- [x] T025 Khởi tạo và cập nhật giá bán có nhật ký
  - Files: `backend/src/services/product-management-services.js`
  - Est: 4h
  - Deps: T024
  - Spec refs: UC04, BR-004–005, AC-004, AC-009–010, AC-029
  - Done when: chỉ quản lý ghi giá hợp lệ; giá không đổi không thêm nhật ký; giá thường thấp hơn hoặc bằng giá tốt bị chặn nếu còn tồn bán được; không đổi đơn cũ và không tự mở bán sau khi đặt giá lần đầu.

- [x] T026 Mở bán và tạm ngừng bán có nhật ký
  - Files: `backend/src/services/product-management-services.js`
  - Est: 3h
  - Deps: T025
  - Spec refs: UC05, BR-006, VR-013, AC-011–012, AC-024
  - Done when: chỉ quản lý đổi trạng thái; chưa có giá hoặc đã ở trạng thái đích thì bị chặn, ghi lý do nếu có, không ghi vào Kho hay sửa đơn đã xác nhận.

- [x] T027 Truy vấn nhật ký sản phẩm bằng bộ lọc
  - Files: `backend/src/services/product-management-services.js`, `backend/src/repositories/product-management-repositories.js`
  - Est: 4h
  - Deps: T026
  - Spec refs: UC08, NFR-003, NFR-005, AC-022
  - Done when: chỉ quản lý xem được, đủ trường và ảnh chụp sau xóa, lọc kết hợp sản phẩm/loại/thời gian, mặc định 20 mục mới nhất và không có thao tác sửa/xóa.

- [x] T028 Mở API tra cứu và các thao tác quản trị sản phẩm
  - Files: `backend/src/routes/product-management-routes.js`, `backend/src/controllers/product-management-controllers.js`
  - Est: 4h
  - Deps: T019, T027
  - Spec refs: UC01, UC04–06, UC08, ERR-001, ERR-004, ERR-008–010
  - Done when: các route GET sản phẩm/lịch sử, PATCH giá/trạng thái và DELETE hoạt động theo hợp đồng; test HTTP xác nhận các mã lỗi và Staff không gọi được thao tác chỉ dành cho quản lý.

- [x] T029 Cung cấp dữ liệu và tài liệu có kiểm soát cho các kênh đọc
  - Files: `backend/src/services/product-management-services.js`, `backend/src/controllers/product-management-controllers.js`, `backend/src/app.js`
  - Est: 4h
  - Deps: T028
  - Spec refs: §1 Context, §2 Authorization Rules, UC01-07, NFR-004, AC-017
  - Done when: các cổng máy chủ phía Product có bản tra SKU và bản xem Bán hàng không có giá vốn/lịch sử; HTTP đọc tài liệu nội bộ yêu cầu quyền, không có URL lưu trữ công khai. Bàn giao tài liệu cho khách qua module Bán hàng thật ngoài phạm vi triển khai Product.

- [x] T030 [P] Kết nối client danh mục và hồ sơ sản phẩm
  - Files: `frontend/src/services/product-management.api.js`
  - Est: 4h
  - Deps: T019
  - Spec refs: UC01–03, UC07, §6 Error Requirements
  - Done when: client truyền phiên/CSRF qua cơ chế chung, mã hóa query và multipart đúng, ánh xạ lỗi theo trường; không thêm trường giá/trạng thái cho Staff.

- [x] T031 [P] Xây biểu mẫu hồ sơ sản phẩm có hỗ trợ hủy
  - Files: `frontend/src/components/ProductForm.jsx`
  - Est: 4h
  - Deps: T019
  - Spec refs: UC02–03, VR-004–012, AC-024–026, AC-028
  - Done when: test component xác nhận trường và giấy tờ bắt buộc, thay tệp riêng, giữ danh mục hiện tại đã ngừng dùng, điều khiển giá theo quyền và hủy không gửi yêu cầu ghi.

- [x] T032 Nối danh sách, bộ lọc, chi tiết và biểu mẫu hồ sơ
  - Files: `frontend/src/pages/ProductManagementPage.jsx`
  - Est: 4h
  - Deps: T029, T030, T031
  - Spec refs: UC01–03, AC-006, AC-016, AC-021, AC-027–028, NFR-012
  - Done when: đổi bộ lọc tìm đúng dữ liệu và trang, hiển thị giá/đơn vị/trạng thái/tài liệu, mở và lưu form theo quyền; lỗi trường xuất hiện đúng chỗ và hủy không thay đổi danh sách.

- [x] T033 Nối giao diện danh mục và giới hạn thao tác theo vai trò
  - Files: `frontend/src/pages/ProductManagementPage.jsx`, `frontend/src/components/ProductCategoryPanel.jsx`
  - Est: 4h
  - Deps: T032
  - Spec refs: UC07, AC-015, AC-018–020
  - Done when: Staff xem và tạo danh mục, quản lý dùng được các thao tác còn lại; danh mục mới có thể được chọn khi tạo hồ sơ và lỗi đang được dùng hiển thị rõ.

- [x] T034 Bổ sung client cho giá, trạng thái, xóa và lịch sử
  - Files: `frontend/src/services/product-management.api.js`
  - Est: 3h
  - Deps: T028, T030
  - Spec refs: UC04–06, UC08, ERR-008–010
  - Done when: kiểm thử client xác nhận PATCH/DELETE có CSRF, đọc lịch sử dùng đúng bộ lọc và lỗi API được chuyển về giao diện đúng cấu trúc.

- [x] T035 Nối thao tác quản lý và bảng lịch sử thay đổi
  - Files: `frontend/src/pages/ProductManagementPage.jsx`, `frontend/src/components/ProductChangeLog.jsx`
  - Est: 4h
  - Deps: T033, T034
  - Spec refs: UC04–06, UC08, AC-009–015, AC-022, AC-029, NFR-013–014
  - Done when: quản lý thao tác được trên giá/trạng thái/xóa, lọc lịch sử và xem người thực hiện, thời điểm Việt Nam, trước/sau; Staff không thấy các điều khiển chỉ dành cho quản lý.

- [ ] T036 Kiểm chứng liên module trên dữ liệu thực của môi trường test
  - Files: bộ integration test đã xác nhận ở T001
  - Est: 4h
  - Deps: T035
  - Spec refs: AC-008–014, AC-024, AC-027, AC-029, NFR-007–009
  - Done when: test tích hợp xác minh luồng sau khi duyệt nhập, mở bán, trao dữ liệu cho Bán hàng, giữ nguyên đơn đã xác nhận, kiểm tra giá tốt và xử lý lỗi/đồng thời bất biến; không đổi quyền Kho/Bán hàng ngoài hợp đồng.

- [ ] T037 Đo hiệu năng và kiểm chứng cổng chất lượng của feature
  - Files: bộ test và cấu hình quality gate đã xác nhận ở T001
  - Est: 4h
  - Deps: T036
  - Spec refs: NFR-001–003, NFR-010, NFR-011, NFR-014; PLAN §3
  - Done when: có báo cáo P95 ở 2.000 sản phẩm, 200 danh mục và 100.000 dòng lịch sử, đối chiếu ngưỡng NFR; build/lint/test đạt và coverage frontend/backend từng chỉ số đạt TEST-003. Nếu có kiểm tra thất bại, giữ task chưa hoàn thành và báo cáo điều kiện đang chặn merge.

## Dependencies & Execution Order

- Bỏ T002 (triển khai/bàn giao Xác thực nằm ngoài phạm vi Product); giữ ID cũ để không mất truy vết. T003/T004 chỉ định nghĩa các cổng phía Product. Phiên, Kho và Bán hàng thật vẫn cần được ứng dụng chủ cung cấp; fixture không thay thế kiểm chứng `T036`.
- T005 → T006 → T007 → T014 → T015 chuẩn bị lưu hồ sơ, tài liệu và nhật ký. T010–T012 mở quyền/danh mục; cập nhật sản phẩm T018 cần cả hồ sơ tạo được và kiểm tra tham chiếu T017.
- T017 → T021 → T022 và T018 → T020 hội tụ ở truy vấn T023. T024–T028 hoàn thiện giá, trạng thái, lịch sử và API quản trị trước khi nối các luồng giao diện.
- T030/T031 → T032 → T033 và T034 cùng hội tụ ở T035; T036/T037 là kiểm chứng cuối.

### Critical Path

Chuỗi dài nhất theo estimate và dependency đã khai báo, chưa tính thời gian chờ bàn giao: `T001 → T005 → T006 → T011 → T014 → T015 → T016 → T018 → T020 → T023 → T024 → T025 → T026 → T027 → T028 → T029 → T032 → T033 → T035 → T036 → T037` (79h).

## Parallel Opportunities

- Sau T001: `T008` và `T009` có thể chạy song song, sửa model nghiệp vụ và DTO riêng biệt.
- Sau T019: `T030` và `T031` có thể chạy song song, một task sửa API client, một task sửa component biểu mẫu theo hợp đồng đã chốt.

## Traceability Check

### PLAN Coverage

- Giao diện nội bộ → T030–T035.
- HTTP, phân quyền phía Product, DTO và ánh xạ lỗi → T009–T010, T013, T019, T028–T029.
- Use case, ràng buộc và dữ liệu liên module → T003–T004, T008, T012, T016–T018, T020–T027, T029.
- Repository, migration, lưu tệp và giao dịch → T005–T007, T011, T014–T015, T017, T021, T023–T024, T027.
- Nền ứng dụng, kiểm chứng, coverage và hiệu năng → T001, T036–T037.

### SPEC Coverage

- UC01 / BR-001,006,012 / AC-016,021,027 → T003, T021–T023, T028, T032.
- UC02–03 / BR-002–005,007,011,013 / VR-001–012 / AC-001–008,023–026,028 → T006, T008, T014–T019, T030–T032.
- UC04 / BR-004,010 / VR-007 / AC-009–010,029 → T004, T024–T025, T028, T034–T037.
- UC05–06 / BR-006,008,010 / VR-013,016 / AC-011–014 → T017, T020, T026, T028, T034–T036.
- UC07 / BR-009 / VR-014–015 / AC-015,017–020 → T005, T008, T010–T013, T030, T033.
- UC08 / BR-005 / AC-022 → T007, T014, T027–T028, T034–T035.
- §2, §5, ERR-001–013 và NFR-001–014 → T005–T010, T011, T013–T015, T017–T029, T032, T035–T037; không có thao tác ghi kho, đơn hàng, ưu đãi hoặc lịch sử danh mục ngoài phạm vi §8.

### Uncovered Items

- **T036:** Đã có bộ kiểm thử bàn giao `tests/product-management-handoff.test.js` cho nhập kho, mở bán, giá tốt, giữ giá của đơn đã xác nhận và tranh chấp giữa duyệt nhập/xóa sản phẩm. Bài kiểm thử chưa chạy được với module thật vì chưa có provider của ứng dụng chủ; hướng dẫn cấu hình trong `README.md`.
- **T037:** Cổng cục bộ `npm run quality:product` đã đạt: build, kiểm tra cú pháp, benchmark P95 và 127 test; 1 test bàn giao thật bỏ qua vì chưa có provider. Frontend và backend đều đạt 100% `statements`, `branches`, `functions`, `lines` theo TEST-003. Báo cáo chi tiết nằm tại `coverage/product/`. Giữ task chưa đánh dấu vì phụ thuộc `T036`.

## Execution Notes

- Ưu tiên `1 task = 1 focused agent session`.
- Chỉ execute task khi toàn bộ `Deps` đã complete.
- `[P]` chỉ biểu thị safe concurrency, không phải yêu cầu phải chạy song song.
- Không sửa SPEC hoặc PLAN trong lúc implementation chỉ để task dễ thực hiện hơn.
- Nếu implementation phát hiện spec/plan gap, dừng và report.
- Commit sau mỗi task hoặc logical group khi phù hợp.
