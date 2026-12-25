# Specification Quality Checklist: 001-warehouse-management

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-23
**Last Reviewed**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed
- [x] Functional requirements are grouped into UC sections appropriate to the feature complexity
- [x] Security, authorization, validation, and error behavior are explicit when relevant

## Template Structure

- [x] All spec-template section headings present, unchanged, in order
- [x] No extra top-level sections beyond the template
- [x] Placeholders filled in place (template text not rewritten)

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- Items marked incomplete are inputs to clarification; resolve them before `$speckit-plan` and approval.
- Bản 2.0.0 viết lại theo danh sách 9 nhóm user story của người sở hữu spec, thay thế phạm vi của bản 1.0.0 (nhập kho, xuất kho thủ công, điều chỉnh tồn). Mỗi nhóm user story ứng với một use case, ghi ở mục 1.
- Bản 2.0.0 không giữ các quyết định sau của bản 1.0.0 vì user story mới định nghĩa khác: xuất kho gắn với đơn hàng đã xác nhận thay vì phiếu xuất thủ công; điều chỉnh tồn chỉ qua phiếu kiểm kê có duyệt; hủy phiếu nhập kho thay bằng duyệt và từ chối phiếu.
- Bản 2.1.0 cập nhật theo ba quyết định đã chốt: lượng từ chối khi nhập không được tính vào tồn bán được; hàng trả phải xác minh nguồn và giới hạn theo lượng thực xuất mới được nhập lại để bán; kiểm kê chốt số theo sổ khi bắt đầu đếm từng lô và đếm lại nếu tồn biến động trong lúc đếm.
- Bản 2.2.0 chốt thời điểm xuất kho là lúc bàn giao thật: đơn giao tận nhà chỉ sang "đang giao" khi kho bàn giao cho đúng shipper; đơn nhận tại cửa hàng được kho bàn giao cho nhân viên cửa hàng có danh tính và vẫn "sẵn sàng" đến khi khách nhận hàng. 004-order-management v0.1.0 chưa đồng bộ quy tắc này; cần chủ sở hữu 004 xác nhận trước khi thiết kế tích hợp.
- Bản 2.3.0 làm rõ lô và lượng trên phiếu "chờ xuất" là dự kiến; chỉ phiếu "đã xuất kho" sau bàn giao mới cung cấp dữ liệu thực xuất cuối cùng. Việc phát hành hóa đơn thuộc 004-order-management; 004 v0.1.0 vẫn cho phát hành trước khi kho chốt và cần chủ sở hữu 004 xử lý.
- Bản 2.4.0 tách người lập và người quyết định: nhân viên kho lập năm loại chứng từ có duyệt và phiếu hàng trả; quản lý duyệt, từ chối hoặc quyết định xử lý, không lập các chứng từ đó. Cần hai người dùng khác nhau để vận hành luồng này.
- Bản 2.4.1 đánh dấu bốn vấn đề logic nội bộ mới phát hiện để chốt lần lượt: vòng đời lô từ phiếu nhập nháp (UC03), kiểm tra lại tồn khi duyệt tiêu hủy (UC08), lô đang giữ bị hết hạn (UC05/UC08), và lượng hỏng khi cách ly rồi cho bán lại (UC04/UC08). AC-027 còn có lỗi diễn đạt: sau lần tạo yêu cầu tiêu hủy bị từ chối, không có yêu cầu để sửa; sẽ chỉnh cùng vấn đề 2.
- Bản 2.5.0 chốt vấn đề 1: phiếu nhập "nháp" chỉ giữ thông tin lô trên dòng; gửi duyệt hợp lệ mới tạo lô "chờ duyệt" cùng thao tác khóa phiếu. Kiểm tra mã lô trên dữ liệu mới nhất để hai phiếu gửi gần đồng thời không cùng giữ một mã.
- Bản 2.6.0 chốt vấn đề 2: kiểm tra lại tổng lượng tiêu hủy theo từng lô trên tồn chưa giữ mới nhất khi duyệt; nếu thiếu ở bất kỳ lô nào thì không duyệt một phần, không đổi tồn hoặc sổ kho. AC-027 đã sửa bước tạo lại yêu cầu sau lần tạo thất bại.
- Bản 2.7.0 chốt vấn đề 3: khi kho xác định lô đang giữ đã hết hạn, xử lý ngay tất cả yêu cầu bị ảnh hưởng theo UC05-14, kể cả trước bước bàn giao; bước này không giảm tồn hiện có, còn tiêu hủy phải qua yêu cầu được duyệt.
- Bản 2.8.0 chốt vấn đề 4: lượng hỏng ban đầu và bổ sung có bản ghi riêng theo lần cách ly; yêu cầu tiêu hủy không được vượt tổng lượng hỏng; chỉ cho bán lại khi lượng tiêu hủy đã duyệt bằng đúng tổng lượng hỏng đã ghi và phần còn lại đạt kiểm tra.
- Bản 2.8.1 đánh dấu ba điểm nội bộ mới phát hiện, chưa sửa quy tắc hoặc AC: dữ liệu lô trên dòng phiếu nhập nháp (UC03/Data Model), hạn sử dụng của lô hàng trả (UC06/VR-011/AC-024), và khu vực ngừng dùng khi phiếu nhập đang chờ duyệt (UC01/UC03).
- Bản 2.9.0 chốt điểm 1 của bản 2.8.1: dòng phiếu nhập lưu thông tin lô khi còn nháp; gửi duyệt hợp lệ mới tạo lô từ dữ liệu dòng. AC-050 kiểm tra việc lưu, mở lại, sửa nháp và dữ liệu lô sau gửi duyệt.
- Bản 2.10.0 chốt điểm 2 của bản 2.8.1: dòng hàng trả xác định được lô gốc luôn lấy hạn sử dụng từ lô gốc (và mặc định khu vực của lô gốc nếu không chọn khác), không cho phép ghi hạn dùng khác lô gốc; chỉ dòng không có lô gốc mới bắt buộc nhập hạn sử dụng và khu vực lưu trữ. AC-056 kiểm tra việc từ chối ghi sai hạn lô gốc và kiểm tra lại hạn khi quyết định nhập lại hoặc cách ly.
- Bản 2.11.0 chốt điểm 3 của bản 2.8.1 theo Phương án A: UC03-09 kiểm tra lại trên dữ liệu mới nhất rằng khu vực lưu trữ của mọi dòng có số lượng được nhận lớn hơn 0 vẫn đang "đang dùng"; nếu đã "ngừng dùng" thì từ chối duyệt với `STORAGE_AREA_NOT_AVAILABLE` để quản lý từ chối phiếu qua UC03-10 và nhân viên lập phiếu mới chọn khu vực đang dùng. Bổ sung AC-057.
- Bản 2.12.0 (ngày 2026-12-25) đồng bộ hợp đồng liên module với `002-product-management v0.3.0`, `003-authentication v1.1.0` và `004-order-management v0.4.0`: làm rõ `UC05-02` với đơn đã hủy hoặc đơn chuyển khoản chưa thanh toán; bổ sung `UC05-19` và `AC-058` để hủy đồng bộ yêu cầu xuất kho chưa bàn giao xuất kho và giải phóng giữ lô khi đơn bán hàng bị hủy trước lúc xuất kho; ghi nhận `004 v0.4.0` đã đồng bộ thời điểm chuyển đơn sang `"đang giao"` khi bàn giao (`UC05-17`) và phát hành hóa đơn sau khi kho chốt `"đã xuất kho"` (`UC05-11`).
- Đã chốt 3 điểm của bản nháp:
  - Kho theo dõi theo đơn vị của từng sản phẩm (kg hoặc đơn vị đếm), thống nhất với 002-product-management.
  - Không xuất một phần đơn hàng; khi thiếu hàng, yêu cầu chờ đủ hàng hoặc bị từ chối.
  - Dung sai số lượng thực đóng do quản lý tự cấu hình ở UC01.
- Các điểm còn là giả định, cần người sở hữu spec xác nhận khi review:
  - Dung sai áp dụng cho cả kho, mặc định 5% khi chưa cấu hình, và chỉ áp dụng cho sản phẩm theo kg; sản phẩm theo đơn vị đếm phải đóng đúng số lượng đặt.
  - Bên xử lý chênh lệch tiền khi số lượng thực xuất khác số lượng đặt chưa được chốt; spec đang ghi nghiệp vụ bán hàng xử lý.
  - Sức chứa khu vực lưu trữ tính bằng kg và chỉ tính sản phẩm theo kg.
- AC-001 đến AC-058 là tiêu chí nghiệm thu hoàn chỉnh; bốn vấn đề logic nội bộ, ba điểm của bản 2.8.1 cùng hợp đồng liên module với `002`, `003`, `004` đều đã được chốt. Không còn `[NEEDS CLARIFICATION]` trong 001; các giả định ở mục trên cần người sở hữu spec xác nhận khi review chuyển trạng thái APPROVE.
