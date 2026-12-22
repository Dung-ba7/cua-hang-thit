# Specification Quality Checklist: 004-order-management

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-23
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

- [ ] No [NEEDS CLARIFICATION] markers remain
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

- Items marked incomplete require spec updates before `$speckit-clarify` or `$speckit-plan`
- Bản 0.1.0 viết mới theo danh sách user story của module Order Management: 42 user story (Customer 18, Staff member 11, Manager 13) bố trí thành 16 use case, 91 yêu cầu EARS, 20 quy tắc nghiệp vụ, 19 quy tắc kiểm tra, 17 NFR, 15 mã lỗi, 38 acceptance criteria.
- Còn 3 marker chờ người sở hữu spec chốt:
  - Thanh toán VietQR có tích hợp cổng thanh toán hay xác nhận thủ công — UC07-07.
  - Khách hàng có cần tài khoản để đặt hàng và theo dõi đơn — UC08-01.
  - Đặt hàng có giữ hàng ngay không; xử lý đơn và tiền khi kho báo thiếu hàng hoặc số thực xuất khác số đặt — BR-020.
- Các điểm còn là giả định, cần người sở hữu spec xác nhận khi review:
  - "Staff member" là nhân viên cửa hàng; quản lý làm được mọi thao tác của nhân viên cửa hàng.
  - Giá ưu đãi, mã giảm giá, danh mục shipper, thông tin và cài đặt cửa hàng, khung giờ nhận hàng và trường "nổi bật" của sản phẩm chưa có đặc tả; feature này chỉ đọc.
  - Khối lượng (300g, 500g, 1kg) và cách sơ chế chỉ áp dụng cho sản phẩm bán theo kg. Đây là quy đổi gam sang kg trên dòng đơn, trong khi 001 và 002 đang ghi "không có quy đổi đơn vị".
  - Trong bộ lọc hình thức nhận hàng, "COD" nghĩa là đơn giao tận nhà, bất kể cách thanh toán.
  - Đơn sang "đang giao" ngay khi được gán shipper. UC16 (hoàn tất đơn) và UC07-08 (xác nhận đã nhận tiền) không có trong danh sách user story.
  - Hóa đơn lấy mã lô từ dữ liệu kho; kho chưa ghi nhận thì hiển thị "Chưa có" và vẫn phát hành được.
  - Thuế suất VAT mặc định 0%, phí giao hàng mặc định 0 đ; ba khung giờ nhận hàng mặc định.
- "Requirements are testable and unambiguous" và "Scope is clearly bounded" được đánh giá trên nội dung hiện tại; cần xác nhận lại sau khi chốt 3 điểm trên.
- "Feature meets measurable outcomes" được đánh giá ở mức spec: AC-001 đến AC-038 có đầu vào và kết quả xác định; chỉ xác nhận được sau khi triển khai.
- Đã kiểm tra bằng lệnh: thứ tự heading khớp spec-template; đúng 3 marker; không có bảng pipe và chú thích HTML; mọi tham chiếu BR, UC, VR, ERR, AC đều có định nghĩa.
