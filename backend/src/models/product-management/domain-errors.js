const MESSAGES = Object.freeze({
  AUTHORIZATION_DENIED: 'Bạn không có quyền thực hiện thao tác này',
  CATEGORY_IN_USE: 'Danh mục còn sản phẩm đang tồn tại',
  CATEGORY_NAME_EXISTS: 'Tên danh mục đã được dùng cho một danh mục khác',
  CATEGORY_NOT_FOUND: 'Danh mục không tồn tại hoặc đã ngừng dùng',
  DEPENDENCY_UNAVAILABLE: 'Chưa thể lấy dữ liệu cần thiết để thực hiện thao tác. Vui lòng thử lại sau.',
  INVALID_DOCUMENT: 'Tài liệu kiểm định không hợp lệ',
  INVALID_IMAGE: 'Hình ảnh đại diện không hợp lệ',
  INVALID_INPUT: 'Dữ liệu nhập không hợp lệ',
  INVALID_PRICE: 'Giá bán không hợp lệ',
  PRODUCT_CODE_EXISTS: 'Mã SKU đã được dùng cho một sản phẩm khác',
  PRODUCT_IN_USE: 'Sản phẩm đang được tham chiếu',
  PRODUCT_NAME_EXISTS: 'Tên sản phẩm đã được dùng cho một sản phẩm khác',
  PRODUCT_NOT_AVAILABLE: 'Sản phẩm không ở trạng thái phù hợp với thao tác này',
  PRODUCT_NOT_FOUND: 'Không tìm thấy sản phẩm',
});

export class ProductManagementError extends Error {
  constructor(code, { message = MESSAGES[code], fieldErrors, details, status } = {}) {
    super(message);
    this.code = code;
    if (fieldErrors) this.fieldErrors = fieldErrors;
    if (details) this.details = details;
    if (status) this.status = status;
  }
}

export function checkFieldErrors(errors) {
  const fieldErrors = errors.filter(Boolean);
  if (fieldErrors.length > 0) throw new ProductManagementError(fieldErrors[0].code, { fieldErrors });
}

export function dependencyUnavailable() {
  return new ProductManagementError('DEPENDENCY_UNAVAILABLE', { status: 503 });
}
