import { normalizeOptionalText, normalizePositiveInteger } from '../../models/product-management/field-rules.js';
import { PRODUCT_TYPES, STORAGE_TYPES } from '../../models/product-management/product.js';
import { apiError } from './api-error.js';
import { readMultipart } from './multipart-body.js';

// Đọc tham số truy vấn và thân yêu cầu thành dữ liệu có hình dạng rõ ràng cho tầng nghiệp vụ.
// Mỗi hàm trả về { value, error: null } hoặc { value: null, error } với `error` theo hình dạng lỗi API.
// Giá trị nghiệp vụ (độ dài, định dạng mã SKU, giá) do tầng nghiệp vụ kiểm tra theo quy tắc VR.

const DISPLAY_STATUSES = Object.freeze(['đang bán', 'hết hàng', 'tạm ngừng']);
const CHANGE_TYPES = Object.freeze(['tạo', 'cập nhật', 'đổi giá', 'đổi trạng thái', 'xóa']);

const PRODUCT_TEXT_FIELDS = Object.freeze([
  'code', 'name', 'categoryId', 'productType', 'unit', 'storageType',
  'price', 'status', 'description', 'origin', 'storageInstructions',
]);
const PRODUCT_FILE_GROUPS = Object.freeze(['image', 'vetCertificate', 'foodSafetyCertificate']);
const DOCUMENT_TYPES = Object.freeze(['kiểm dịch thú y', 'an toàn thực phẩm']);

// Ảnh tối đa 5 MB và hai tệp kiểm định tối đa 10 MB mỗi tệp, cộng phần văn bản và định dạng multipart.
// Dùng làm giới hạn kích thước thân yêu cầu trước khi đọc multipart.
export const PRODUCT_MULTIPART_LIMIT = '26mb';

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const absent = (value) => value === undefined || value === '';

function finish(value, errors) {
  if (errors.length === 0) return { value, error: null };
  return { value: null, error: apiError(errors[0].code, { fieldErrors: errors }) };
}

function optionalInteger(value, rules, errors) {
  if (absent(value)) return null;
  const result = normalizePositiveInteger(value, rules);
  if (result.error) errors.push(result.error);
  return result.value;
}

function optionalChoice(value, { field, label, options }, errors) {
  if (absent(value)) return null;
  if (options.includes(value)) return value;
  errors.push({ field, code: 'INVALID_INPUT', message: `${label} không hợp lệ` });
  return null;
}

function optionalSearch(value, errors) {
  const result = normalizeOptionalText(value, { field: 'q', label: 'Từ khóa tìm kiếm', max: 200 });
  if (result.error) errors.push(result.error);
  return result.value ?? '';
}

// Ngày theo dạng YYYY-MM-DD tính theo giờ Việt Nam (UTC+7). Trả về null nếu sai định dạng hoặc
// không phải ngày có thật; JavaScript tự dời ngày không hợp lệ nên phải kiểm tra từng thành phần.
function vietnamDayStart(text) {
  const match = typeof text === 'string' ? DAY_PATTERN.exec(text) : null;
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const calendar = new Date(Date.UTC(year, month - 1, day));
  const isRealDay = calendar.getUTCFullYear() === year && calendar.getUTCMonth() === month - 1 && calendar.getUTCDate() === day;
  return isRealDay ? new Date(`${text}T00:00:00+07:00`) : null;
}

function optionalDay(value, { field, label }, errors) {
  if (absent(value)) return null;
  const day = vietnamDayStart(value);
  if (day) return day;
  errors.push({ field, code: 'INVALID_INPUT', message: `${label} phải là ngày có thật theo dạng YYYY-MM-DD` });
  return null;
}

export function parseProductListQuery(query = {}) {
  const errors = [];
  const value = {
    categoryId: optionalInteger(query.categoryId, { field: 'categoryId', label: 'Danh mục' }, errors),
    status: optionalChoice(query.status, { field: 'status', label: 'Trạng thái', options: DISPLAY_STATUSES }, errors),
    productType: optionalChoice(query.productType, { field: 'productType', label: 'Loại sản phẩm', options: PRODUCT_TYPES }, errors),
    storageType: optionalChoice(query.storageType, { field: 'storageType', label: 'Kiểu bảo quản', options: STORAGE_TYPES }, errors),
    search: optionalSearch(query.q, errors),
    page: optionalInteger(query.page, { field: 'page', label: 'Trang' }, errors) ?? 1,
  };
  return finish(value, errors);
}

export function parseChangeLogQuery(query = {}) {
  const errors = [];
  const from = optionalDay(query.from, { field: 'from', label: 'Thời điểm bắt đầu' }, errors);
  const to = optionalDay(query.to, { field: 'to', label: 'Thời điểm kết thúc' }, errors);
  if (from && to && from > to) {
    errors.push({ field: 'to', code: 'INVALID_INPUT', message: 'Thời điểm kết thúc phải sau hoặc bằng thời điểm bắt đầu' });
  }

  const value = {
    productId: optionalInteger(query.productId, { field: 'productId', label: 'Sản phẩm' }, errors),
    changeType: optionalChoice(query.changeType, { field: 'changeType', label: 'Loại thay đổi', options: CHANGE_TYPES }, errors),
    from,
    // Lọc đến hết ngày kết thúc nên dùng cận trên loại trừ: 00:00 của ngày hôm sau, giờ Việt Nam.
    before: to ? new Date(to.getTime() + DAY_IN_MS) : null,
    page: optionalInteger(query.page, { field: 'page', label: 'Trang' }, errors) ?? 1,
  };
  return finish(value, errors);
}

export function parseResourceId(input) {
  const { value, error } = normalizePositiveInteger(input, { field: 'id', label: 'Định danh' });
  if (error) return finish(null, [error]);
  if (!Number.isSafeInteger(value)) {
    return finish(null, [{ field: 'id', code: 'INVALID_INPUT', message: 'Định danh không hợp lệ' }]);
  }
  return finish(value, []);
}

export function parseDocumentType(input) {
  if (DOCUMENT_TYPES.includes(input)) return finish(input, []);
  return finish(null, [{ field: 'type', code: 'INVALID_INPUT', message: 'Loại tài liệu không hợp lệ' }]);
}

// Lấy đúng các trường cho phép từ thân JSON; giá trị giữ nguyên để tầng nghiệp vụ kiểm tra.
export function parseJsonFields(body, fields) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { value: null, error: apiError('INVALID_INPUT', { message: 'Nội dung yêu cầu phải là một đối tượng JSON' }) };
  }
  const value = Object.fromEntries(fields.filter((field) => Object.hasOwn(body, field) && body[field] !== undefined).map((field) => [field, body[field]]));
  return { value, error: null };
}

// Đọc yêu cầu tạo/cập nhật sản phẩm: trường văn bản giữ nguyên dạng chuỗi, mỗi nhóm tệp nhận đúng một tệp.
export async function parseProductMultipart(body, contentType) {
  if (typeof contentType !== 'string' || !/^multipart\/form-data\s*(?:;|$)/i.test(contentType)) {
    return { value: null, error: apiError('INVALID_INPUT', { message: 'Yêu cầu phải gửi dưới dạng multipart/form-data' }) };
  }

  if (!(body instanceof Uint8Array)) {
    return { value: null, error: apiError('INVALID_INPUT', { message: 'Nội dung multipart không hợp lệ' }) };
  }
  let parts;
  try {
    parts = await readMultipart(body, contentType);
  } catch {
    return { value: null, error: apiError('INVALID_INPUT', { message: 'Nội dung multipart không hợp lệ' }) };
  }

  const errors = [];
  const seen = new Set();
  const value = { fields: {}, files: {} };
  for (const [name, part] of parts) {
    const fileGroup = PRODUCT_FILE_GROUPS.includes(name);
    if (seen.has(name)) {
      errors.push(
        name === 'image'
          ? { field: name, code: 'INVALID_IMAGE', message: 'Chỉ được gửi một hình ảnh đại diện' }
          : fileGroup
            ? { field: name, code: 'INVALID_DOCUMENT', message: 'Mỗi nhóm tài liệu chỉ được gửi một tệp' }
            : { field: name, code: 'INVALID_INPUT', message: 'Mỗi trường chỉ được gửi một lần' },
      );
      continue;
    }
    seen.add(name);

    if (fileGroup) {
      // An explicit non-file is invalid, not an omitted replacement. Let the service validate it alongside other fields.
      value.files[name] = typeof part === 'string' ? null : { fileName: part.name, mimeType: part.type, bytes: await part.bytes() };
    } else if (typeof part !== 'string') {
      errors.push({ field: name, code: 'INVALID_INPUT', message: 'Trường tệp này không được hỗ trợ' });
    } else if (PRODUCT_TEXT_FIELDS.includes(name)) {
      value.fields[name] = part;
    }
  }
  return finish(value, errors);
}
