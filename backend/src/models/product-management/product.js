import {
  comparisonKey,
  fieldError,
  normalizeOptionalText,
  normalizePositiveInteger,
  normalizeRequiredText,
  parseInteger,
} from './field-rules.js';

export const PRODUCT_TYPES = Object.freeze(['thịt cắt', 'hàng sơ chế sẵn', 'set/combo']);
export const PRODUCT_UNITS = Object.freeze(['kg', 'khay']);
export const STORAGE_TYPES = Object.freeze(['mát', 'cấp đông', 'tươi']);
export const MAX_PRICE = 999_999_999;

// Loại sản phẩm bắt buộc dùng đơn vị khay (BR-011).
const TRAY_ONLY_TYPES = ['hàng sơ chế sẵn', 'set/combo'];

// Mã SKU và tên sản phẩm được so trùng không phân biệt hoa thường (BR-002, BR-003);
// giá trị lưu giữ nguyên cách người dùng nhập.
export function productCodeKey(code) {
  return comparisonKey(code);
}

export function productNameKey(name) {
  return comparisonKey(name);
}

// Giá bán tính theo 100g với sản phẩm kg hoặc theo khay với sản phẩm khay (BR-004, VR-007).
// `required` dùng khi quản lý khởi tạo/đổi giá hoặc mở bán.
export function normalizePrice(value, { required = false } = {}) {
  const absent = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
  if (absent) {
    if (required) {
      return { value: null, error: fieldError('price', 'Giá bán là bắt buộc', 'INVALID_PRICE') };
    }
    return { value: null, error: null };
  }
  const price = parseInteger(value);
  if (price === null || price <= 0) {
    return { value: null, error: fieldError('price', 'Giá bán phải là số nguyên lớn hơn 0', 'INVALID_PRICE') };
  }
  if (price > MAX_PRICE) {
    return { value: null, error: fieldError('price', 'Giá bán không được quá 9 chữ số', 'INVALID_PRICE') };
  }
  return { value: price, error: null };
}

// Lý do tạm ngừng bán: không bắt buộc, tối đa 500 ký tự (VR-013).
export function normalizeSuspendReason(value) {
  return normalizeOptionalText(value, { field: 'reason', label: 'Lý do tạm ngừng bán', max: 500 });
}

function normalizeCode(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return { value: null, error: fieldError('code', 'Mã SKU không được để trống') };
  }
  const code = value.trim();
  if (!/^[A-Za-z0-9_-]{3,50}$/.test(code)) {
    return {
      value: null,
      error: fieldError('code', 'Mã SKU phải dài 3–50 ký tự và chỉ gồm chữ cái tiếng Anh, chữ số, gạch nối hoặc gạch dưới'),
    };
  }
  return { value: code, error: null };
}

function normalizeChoice(value, { field, label, options }) {
  const choice = typeof value === 'string' ? value.trim() : '';
  if (!options.includes(choice)) {
    return { value: null, error: fieldError(field, `${label} không hợp lệ`) };
  }
  return { value: choice, error: null };
}

// Chuẩn hóa và kiểm tra toàn bộ trường văn bản/số của một hồ sơ sản phẩm (VR-001–010).
// Với cập nhật, gọi trên bản đã ghép giữa giá trị hiện tại và giá trị người dùng gửi.
// Trả về `errors` gom mọi trường bị từ chối và `value` là null khi có lỗi; không ghi dữ liệu.
export function normalizeProductFields(input) {
  const errors = [];
  const value = {};
  const accept = (result) => {
    if (result.error) errors.push(result.error);
    return result.value;
  };

  value.code = accept(normalizeCode(input.code));
  value.name = accept(normalizeRequiredText(input.name, { field: 'name', label: 'Tên sản phẩm', max: 200 }));
  value.categoryId = accept(normalizePositiveInteger(input.categoryId, { field: 'categoryId', label: 'Danh mục' }));
  value.productType = accept(normalizeChoice(input.productType, { field: 'productType', label: 'Loại sản phẩm', options: PRODUCT_TYPES }));
  value.unit = accept(normalizeChoice(input.unit, { field: 'unit', label: 'Đơn vị', options: PRODUCT_UNITS }));
  value.storageType = accept(normalizeChoice(input.storageType, { field: 'storageType', label: 'Kiểu bảo quản', options: STORAGE_TYPES }));
  value.price = accept(normalizePrice(input.price));
  value.description = accept(normalizeRequiredText(input.description, { field: 'description', label: 'Mô tả', max: 2000 }));
  value.origin = accept(normalizeRequiredText(input.origin, { field: 'origin', label: 'Nguồn gốc', max: 500 }));
  value.storageInstructions = accept(
    normalizeRequiredText(input.storageInstructions, { field: 'storageInstructions', label: 'Hướng dẫn bảo quản', max: 1000 }),
  );

  if (value.productType !== null && value.unit !== null && value.unit !== 'khay' && TRAY_ONLY_TYPES.includes(value.productType)) {
    errors.push(fieldError('unit', `Sản phẩm loại ${value.productType} phải dùng đơn vị khay`));
  }

  return { value: errors.length === 0 ? value : null, errors };
}
