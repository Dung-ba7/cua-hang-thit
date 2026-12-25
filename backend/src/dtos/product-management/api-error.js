// Hình dạng lỗi API của feature: { code, message, fieldErrors?, details? } (PLAN §5, SPEC §6).

// Mã lỗi nghiệp vụ → trạng thái HTTP và thông báo tiếng Việt mặc định.
const ERROR_RESPONSES = Object.freeze({
  AUTHORIZATION_DENIED: { status: 403, message: 'Bạn không có quyền thực hiện thao tác này' },
  PRODUCT_CODE_EXISTS: { status: 409, message: 'Mã SKU đã được dùng cho một sản phẩm khác' },
  PRODUCT_NAME_EXISTS: { status: 409, message: 'Tên sản phẩm đã được dùng cho một sản phẩm khác' },
  PRODUCT_NOT_FOUND: { status: 404, message: 'Không tìm thấy sản phẩm' },
  CATEGORY_NOT_FOUND: { status: 404, message: 'Danh mục không tồn tại hoặc đã ngừng dùng' },
  CATEGORY_NAME_EXISTS: { status: 409, message: 'Tên danh mục đã được dùng cho một danh mục khác' },
  CATEGORY_IN_USE: { status: 409, message: 'Danh mục còn sản phẩm đang tồn tại' },
  PRODUCT_IN_USE: { status: 409, message: 'Sản phẩm đang được tham chiếu' },
  PRODUCT_NOT_AVAILABLE: { status: 409, message: 'Sản phẩm không ở trạng thái phù hợp với thao tác này' },
  INVALID_PRICE: { status: 400, message: 'Giá bán không hợp lệ' },
  INVALID_IMAGE: { status: 400, message: 'Hình ảnh đại diện không hợp lệ' },
  INVALID_DOCUMENT: { status: 400, message: 'Tài liệu kiểm định không hợp lệ' },
  INVALID_INPUT: { status: 400, message: 'Dữ liệu nhập không hợp lệ' },
  DEPENDENCY_UNAVAILABLE: { status: 503, message: 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau.' },
});

// Tạo lỗi để ném trong tầng Presentation (middleware, controller) hoặc để kiểm thử hợp đồng.
// `status` chỉ dùng để phân biệt 401 (chưa có phiên hợp lệ) với 403 (sai quyền, sai CSRF).
export function apiError(code, { message, fieldErrors, details, status } = {}) {
  return Object.assign(new Error(message ?? ERROR_RESPONSES[code].message), { code, fieldErrors, details, status });
}

// Chuyển lỗi thành { status, body }. Lỗi ngoài danh sách mã nghiệp vụ trả thông báo chung,
// không kèm thông báo gốc, stack hay chi tiết kết nối để không lộ thông tin nội bộ.
export function errorResponse(error) {
  if (typeof error === 'object' && error !== null && Object.hasOwn(ERROR_RESPONSES, error.code)) {
    const known = ERROR_RESPONSES[error.code];
    if (error.code === 'DEPENDENCY_UNAVAILABLE') {
      return { status: known.status, body: { code: error.code, message: known.message } };
    }
    const body = { code: error.code, message: error.message || known.message };
    if (error.fieldErrors?.length) body.fieldErrors = error.fieldErrors;
    if (error.details) body.details = error.details;
    // Lỗi theo trường luôn là lỗi nhập liệu, kể cả mã vốn dính với đối tượng không tìm thấy.
    return { status: body.fieldErrors ? 400 : error.status ?? known.status, body };
  }
  if (error?.type === 'entity.too.large') {
    return { status: 413, body: { code: 'REQUEST_TOO_LARGE', message: 'Dữ liệu gửi lên quá dung lượng cho phép' } };
  }
  if (error?.type === 'entity.parse.failed' || error?.type === 'charset.unsupported' ||
      error?.type === 'encoding.unsupported' || error?.type === 'request.size.invalid' ||
      (error instanceof URIError && error.status === 400)) {
    return { status: 400, body: { code: 'INVALID_INPUT', message: 'Nội dung yêu cầu không đúng định dạng' } };
  }
  return { status: 500, body: { code: 'UNEXPECTED_ERROR', message: 'Hệ thống gặp lỗi khi xử lý yêu cầu. Vui lòng thử lại.' } };
}
