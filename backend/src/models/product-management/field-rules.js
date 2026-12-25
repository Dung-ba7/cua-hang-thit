// Quy tắc cơ bản cho trường nhập liệu của hồ sơ sản phẩm và danh mục.
// Các hàm là hàm thuần: trả về giá trị đã chuẩn hóa hoặc lỗi theo trường, không truy cập lưu trữ.

export const INVALID_INPUT = 'INVALID_INPUT';

export function fieldError(field, message, code = INVALID_INPUT) {
  return { field, code, message };
}

// Khóa so sánh không phân biệt hoa thường, dùng khi kiểm tra trùng mã SKU, tên sản phẩm, tên danh mục.
export function comparisonKey(value) {
  return value.trim().toUpperCase();
}

// Trả về số nguyên, hoặc null nếu giá trị không phải số nguyên. Chấp nhận số nguyên JavaScript
// hoặc chuỗi chỉ gồm chữ số, vì dữ liệu từ biểu mẫu multipart đến dưới dạng chuỗi.
export function parseInteger(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? value : null;
  }
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return null;
  }
  return Number.isInteger(Number(value)) ? Number(value) : null;
}

export function normalizeRequiredText(value, { field, label, max }) {
  if (typeof value !== 'string') {
    return { value: null, error: fieldError(field, `${label} không hợp lệ`) };
  }
  const text = value.trim();
  if (text === '') {
    return { value: null, error: fieldError(field, `${label} không được để trống`) };
  }
  return withinLength(text, { field, label, max });
}

export function normalizeOptionalText(value, { field, label, max }) {
  if (value === undefined || value === null) {
    return { value: null, error: null };
  }
  if (typeof value !== 'string') {
    return { value: null, error: fieldError(field, `${label} không hợp lệ`) };
  }
  const text = value.trim();
  if (text === '') {
    return { value: null, error: null };
  }
  return withinLength(text, { field, label, max });
}

// Độ dài tính theo đơn vị mã UTF-16, cùng cách trình duyệt đếm cho thuộc tính maxlength của ô nhập.
function withinLength(text, { field, label, max }) {
  if (text.length > max) {
    return { value: null, error: fieldError(field, `${label} không được quá ${max} ký tự`) };
  }
  return { value: text, error: null };
}

export function normalizePositiveInteger(value, { field, label }) {
  const integer = parseInteger(value);
  if (integer === null || integer <= 0) {
    return { value: null, error: fieldError(field, `${label} không hợp lệ`) };
  }
  return { value: integer, error: null };
}
