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

- Items marked incomplete require spec updates before `$speckit-clarify` or `$speckit-plan`
- Bản 0.4.0 (ngày 2026-12-25) đồng bộ hoàn toàn với `001-warehouse-management v2.12.0` (trên nền `v2.11.0` của Nhật Anh):
  - Tách gán/gỡ shipper ở trạng thái `"sẵn sàng"` khỏi thời điểm chuyển sang `"đang giao"`: đơn giao tận nhà chỉ chuyển sang `"đang giao"` trong cùng thao tác khi kho xác nhận bàn giao hàng thực tế cho đúng shipper đang gán (`UC15-06`, `UC15-09`, `UC15-13` ↔ `001 UC05-17`); sau khi đã sang `"đang giao"` thì không cho gỡ shipper nữa.
  - Đơn nhận tại cửa hàng yêu cầu kho đã bàn giao hàng cho nhân viên cửa hàng (`"đã xuất kho"` theo `001 UC05-16`) trước khi xác nhận khách đã nhận hàng sang `"hoàn tất"` (`UC16-01`).
  - Hóa đơn mở xem trước `"Preview"` được khi `"sẵn sàng"`, nhưng chỉ cho xác nhận phát hành `"Issued"` sau khi phiếu xuất kho đã `"đã xuất kho"` (`UC13-02`, `UC13-03`, `UC13-07`, `UC13-08` ↔ `001 UC05-11`) để hóa đơn bất biến luôn khớp 100% lô thực xuất cuối cùng.
- Bản 0.3.0 đã chốt toàn bộ 6 hạng mục mở rộng, 3 điểm làm rõ và vá toàn bộ 6 nhóm lỗi logic phản biện liên module: 23 use case (UC01–UC23), 129 yêu cầu EARS, 22 quy tắc nghiệp vụ, 26 quy tắc kiểm tra, 17 NFR, 19 mã lỗi, 48 acceptance criteria; 0 marker `[NEEDS CLARIFICATION]`.
- Các điểm đã được người sở hữu spec chốt và đưa vào phạm vi 004:
  - Quản lý giá tốt (chỉ áp dụng cho sản phẩm cận date HSD `expiring_stock_quantity > 0`, thống nhất nhãn "Giá tốt") và mã giảm giá (không giới hạn lượt dùng); Nhân viên cửa hàng xem chỉ đọc (UC17, UC18).
  - Quản lý danh mục shipper (UC19; chặn ngừng hoạt động khi còn đơn "đang giao"); màn hình giao hàng cho shipper giữ ngoài phạm vi cho thành viên khác phụ trách.
  - Cấu hình cửa hàng gọn trên một màn hình: thông tin cửa hàng, VAT (`0%`), phí giao hàng (`0 đ`), mức đơn miễn phí giao hàng (mặc định `150.000 đ`), danh sách mức khối lượng gói bán theo `kg` (mặc định `100g, 500g, 1kg`), và 12 khung giờ nhận hàng mặc định cách nhau 1 tiếng từ 6:00–18:00 không chồng chéo (UC20).
  - Guest xem sản phẩm và thêm giỏ tạm; bắt buộc đăng nhập tài khoản khách hàng (qua `003-authentication`) mới được đặt hàng và xem lịch sử đơn (UC06, UC07, UC08).
  - Đặt hàng giữ/trừ ngay tồn bán khả dụng (chờ thanh toán VietQR/PayOS tối đa 10 phút, làm mới QR mỗi 5 phút, có nút demo xác nhận thanh toán; quá hạn/thất bại/hủy đơn cộng hoàn lại tồn); giữ nguyên tiền theo số đặt khi thực xuất chênh lệch trong dung sai ±5% (UC07, BR-020).
  - Hủy đơn (Khách khi "mới"; Quản lý khi "mới"/"đang chuẩn bị" trước khi kho xuất; Nhân viên không được hủy), trả toàn bộ đơn trong 24 giờ để Quản lý duyệt và xác nhận "Đã hoàn tiền" (UC21, UC22, UC23).
  - `Prepare Items` chỉ chuyển sang `"sẵn sàng"` sau khi kho `001` hoàn tất đóng hàng lập phiếu xuất (`"chờ xuất"`/`"đã xuất kho"`); giới hạn đặt `"Giá tốt"` theo đúng `expiring_stock_available` (ví dụ 100g cận date chỉ đặt tối đa 100g ở Giá tốt); khung giờ đặt trước ít nhất 60 phút so với `start_time`; thực thi hết hạn 10 phút thanh toán ở máy chủ; gộp giỏ tối đa 99/dòng và 50 dòng khi đăng nhập; xác nhận duyệt trả hàng sau khi đã thực nhận lại hàng trả.
- Các điểm liên đới đã được đồng bộ sang `001-warehouse-management v2.12.0`, `002-product-management v0.3.0` và `003-authentication v1.1.0`.
- "Feature meets measurable outcomes" được đánh giá ở mức spec: AC-001 đến AC-048 có đầu vào và kết quả xác định; chỉ xác nhận được sau khi triển khai.
- Đã kiểm tra bằng lệnh: thứ tự heading khớp spec-template; 0 marker `[NEEDS CLARIFICATION]`; không có bảng pipe và chú thích HTML; mọi tham chiếu BR, UC, VR, ERR, AC đều liên tục và hợp lệ.
