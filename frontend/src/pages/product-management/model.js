import { ProductApiError } from '../../services/product-management.api.js';

export const MANAGER_ROLE = 'quản lý';
export const hasProductAccess = (actor) => actor?.role === 'Staff' || actor?.role === MANAGER_ROLE;

export const PRODUCT_TYPES = ['thịt cắt', 'hàng sơ chế sẵn', 'set/combo'];
export const STORAGE_TYPES = ['mát', 'cấp đông', 'tươi'];
export const PRODUCT_STATUSES = ['đang bán', 'hết hàng', 'tạm ngừng'];
export const CHANGE_TYPES = ['tạo', 'cập nhật', 'đổi giá', 'đổi trạng thái', 'xóa'];
export const CATEGORY_ACTIVE = 'đang dùng';
export const CATEGORY_INACTIVE = 'ngừng dùng';
export const DOCUMENT_LABELS = {
  'kiểm dịch thú y': 'Giấy kiểm dịch thú y',
  'an toàn thực phẩm': 'Giấy chứng nhận an toàn thực phẩm',
};
export const FILE_FIELDS = {
  image: { label: 'Ảnh đại diện', accept: '.jpg,.jpeg,.png,.webp', maxMb: 5 },
  vetCertificate: { label: DOCUMENT_LABELS['kiểm dịch thú y'], accept: '.jpg,.jpeg,.png,.pdf', maxMb: 10 },
  foodSafetyCertificate: { label: DOCUMENT_LABELS['an toàn thực phẩm'], accept: '.jpg,.jpeg,.png,.pdf', maxMb: 10 },
};
export const FIELD_LABELS = {
  code: 'Mã SKU', name: 'Tên sản phẩm', categoryId: 'Danh mục', productType: 'Loại sản phẩm', unit: 'Đơn vị',
  storageType: 'Kiểu bảo quản', description: 'Mô tả', origin: 'Nguồn gốc', storageInstructions: 'Hướng dẫn bảo quản',
  price: 'Giá bán', status: 'Trạng thái', reason: 'Lý do', imageKey: FILE_FIELDS.image.label,
  ...Object.fromEntries(Object.entries(FILE_FIELDS).map(([field, rule]) => [field, rule.label])),
};

export const trayOnly = (type) => type === 'hàng sơ chế sẵn' || type === 'set/combo';
export const priceUnit = (unit) => unit === 'khay' ? 'khay' : '100g';
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });

export function formatPrice(price, unit, missing = 'Chưa có giá') {
  return price == null ? missing : `${number.format(price)} đ${unit ? `/${priceUnit(unit)}` : ''}`;
}

export function formatQuantity(value, unit) {
  if (value == null) return '—';
  if (unit === 'g') return value < 1000 ? `${number.format(value)} g` : `${number.format(value / 1000)} kg`;
  return `${number.format(value)} ${unit}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? '—' : dateTime.format(date);
}

export function assignmentCategories(categories, current) {
  const options = categories.filter((category) => category.status === CATEGORY_ACTIVE || String(category.id) === String(current?.id));
  if (current && !options.some((category) => String(category.id) === String(current.id))) options.unshift(current);
  return options;
}

const PROFILE_FIELDS = ['name', 'categoryId', 'productType', 'unit', 'storageType', 'description', 'origin', 'storageInstructions'];

export function productMultipart(input, { product, isManager = false } = {}) {
  const form = new FormData();
  const errors = [];
  const current = product && { ...product, categoryId: product.category.id };
  for (const key of product ? PROFILE_FIELDS : ['code', ...PROFILE_FIELDS]) {
    const value = input.get(key)?.trim() ?? '';
    if (!value) errors.push({ field: key, message: `${FIELD_LABELS[key]} không được để trống` });
    if (!current || String(current[key]) !== value) form.set(key, value);
  }
  for (const [key, rule] of Object.entries(FILE_FIELDS)) {
    const file = input.get(key);
    if (!file?.name) {
      if (!product) errors.push({ field: key, message: `Vui lòng chọn ${rule.label.toLocaleLowerCase('vi-VN')}` });
    } else if (file.size === 0 || file.size > rule.maxMb * 1024 ** 2) {
      errors.push({ field: key, message: `Tệp phải có nội dung và không quá ${rule.maxMb} MB` });
    } else {
      form.set(key, file);
    }
  }
  if (!product && isManager && input.get('price')) {
    form.set('price', input.get('price'));
    if (input.get('status') === 'tạm ngừng') form.set('status', 'tạm ngừng');
  }
  if (errors.length) throw new ProductApiError(400, { code: 'INVALID_INPUT', message: 'Vui lòng kiểm tra biểu mẫu.', fieldErrors: errors });
  return form;
}

export function nextSaleStatus(displayStatus) {
  // A sold-out product is still open for sale; only stock drives the display status.
  return displayStatus === 'tạm ngừng' ? 'đang bán' : 'tạm ngừng';
}

export function saleActionLabel(displayStatus) {
  return nextSaleStatus(displayStatus) === 'đang bán' ? 'Mở bán' : 'Tạm ngừng bán';
}
