import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apiError, errorResponse } from '../backend/src/dtos/product-management/api-error.js';
import { normalizeProductFields } from '../backend/src/models/product-management/product.js';

const UNEXPECTED = {
  status: 500,
  body: { code: 'UNEXPECTED_ERROR', message: 'Hệ thống gặp lỗi khi xử lý yêu cầu. Vui lòng thử lại.' },
};

test('every business error code maps to its HTTP status and default message', () => {
  const expectations = [
    ['AUTHORIZATION_DENIED', 403, 'Bạn không có quyền thực hiện thao tác này'],
    ['PRODUCT_CODE_EXISTS', 409, 'Mã SKU đã được dùng cho một sản phẩm khác'],
    ['PRODUCT_NAME_EXISTS', 409, 'Tên sản phẩm đã được dùng cho một sản phẩm khác'],
    ['PRODUCT_NOT_FOUND', 404, 'Không tìm thấy sản phẩm'],
    ['CATEGORY_NOT_FOUND', 404, 'Danh mục không tồn tại hoặc đã ngừng dùng'],
    ['CATEGORY_NAME_EXISTS', 409, 'Tên danh mục đã được dùng cho một danh mục khác'],
    ['CATEGORY_IN_USE', 409, 'Danh mục còn sản phẩm đang tồn tại'],
    ['PRODUCT_IN_USE', 409, 'Sản phẩm đang được tham chiếu'],
    ['PRODUCT_NOT_AVAILABLE', 409, 'Sản phẩm không ở trạng thái phù hợp với thao tác này'],
    ['INVALID_PRICE', 400, 'Giá bán không hợp lệ'],
    ['INVALID_IMAGE', 400, 'Hình ảnh đại diện không hợp lệ'],
    ['INVALID_DOCUMENT', 400, 'Tài liệu kiểm định không hợp lệ'],
    ['INVALID_INPUT', 400, 'Dữ liệu nhập không hợp lệ'],
    ['DEPENDENCY_UNAVAILABLE', 503, 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau.'],
  ];

  for (const [code, status, message] of expectations) {
    assert.deepEqual(errorResponse(apiError(code)), { status, body: { code, message } }, code);
  }
});

test('a missing session is reported as 401 with the same authorization code', () => {
  // Lỗi nghiệp vụ không kèm thông báo vẫn nhận thông báo mặc định của mã lỗi.
  assert.deepEqual(errorResponse(Object.assign(new Error(), { code: 'PRODUCT_NOT_FOUND' })), {
    status: 404,
    body: { code: 'PRODUCT_NOT_FOUND', message: 'Không tìm thấy sản phẩm' },
  });
  assert.deepEqual(errorResponse(apiError('AUTHORIZATION_DENIED', { status: 401, message: 'Cần đăng nhập để thực hiện thao tác này' })), {
    status: 401,
    body: { code: 'AUTHORIZATION_DENIED', message: 'Cần đăng nhập để thực hiện thao tác này' },
  });
});

test('all rejected fields are returned in one response', () => {
  const { errors } = normalizeProductFields({
    code: 'A B',
    name: 'Thịt bò nạm',
    categoryId: 2,
    productType: 'thịt cắt',
    unit: 'kg',
    storageType: 'mát',
    price: 'abc',
    description: 'Thịt bò nạm tươi',
    origin: 'Đà Lạt',
    storageInstructions: 'Bảo quản lạnh 0–4°C',
  });

  assert.deepEqual(errorResponse(apiError(errors[0].code, { fieldErrors: errors })), {
    status: 400,
    body: {
      code: 'INVALID_INPUT',
      message: 'Dữ liệu nhập không hợp lệ',
      fieldErrors: [
        { field: 'code', code: 'INVALID_INPUT', message: 'Mã SKU phải dài 3–50 ký tự và chỉ gồm chữ cái tiếng Anh, chữ số, gạch nối hoặc gạch dưới' },
        { field: 'price', code: 'INVALID_PRICE', message: 'Giá bán phải là số nguyên lớn hơn 0' },
      ],
    },
  });
  assert.deepEqual(errorResponse(apiError('INVALID_PRICE', { fieldErrors: errors.filter((error) => error.field === 'price') })), {
    status: 400,
    body: {
      code: 'INVALID_PRICE',
      message: 'Giá bán không hợp lệ',
      fieldErrors: [{ field: 'price', code: 'INVALID_PRICE', message: 'Giá bán phải là số nguyên lớn hơn 0' }],
    },
  });
});

test('a category missing on assignment is a field error while a missing target is 404', () => {
  assert.deepEqual(errorResponse(apiError('CATEGORY_NOT_FOUND', { fieldErrors: [{ field: 'categoryId', code: 'CATEGORY_NOT_FOUND', message: 'Danh mục không tồn tại hoặc đã ngừng dùng' }] })), {
    status: 400,
    body: {
      code: 'CATEGORY_NOT_FOUND',
      message: 'Danh mục không tồn tại hoặc đã ngừng dùng',
      fieldErrors: [{ field: 'categoryId', code: 'CATEGORY_NOT_FOUND', message: 'Danh mục không tồn tại hoặc đã ngừng dùng' }],
    },
  });
});

test('specific messages and useful details are kept', () => {
  assert.deepEqual(errorResponse(apiError('PRODUCT_IN_USE', { message: 'Không thể xóa sản phẩm đã có lô trong kho', details: { reason: 'Sản phẩm đã có lô trong kho' } })), {
    status: 409,
    body: { code: 'PRODUCT_IN_USE', message: 'Không thể xóa sản phẩm đã có lô trong kho', details: { reason: 'Sản phẩm đã có lô trong kho' } },
  });
  assert.deepEqual(errorResponse(apiError('CATEGORY_IN_USE', { details: { productCount: 1 } })).body.details, { productCount: 1 });
});

test('unexpected failures return a generic message without technical details', () => {
  const failure = Object.assign(new Error("ELOGIN: Login failed for user 'sa'; SELECT secret FROM tokens"), { number: 18456, sql: 'SELECT secret FROM tokens' });

  assert.deepEqual(errorResponse(failure), UNEXPECTED);
  assert.equal(JSON.stringify(errorResponse(failure)).includes('secret'), false);
  assert.equal(JSON.stringify(errorResponse(failure)).includes('ELOGIN'), false);

  for (const thrown of ['PRODUCT_NOT_FOUND', undefined, null, { code: 'NOT_A_CODE' }, { code: 'constructor' }, Object.assign(new Error('x'), { code: 'toString' })]) {
    assert.deepEqual(errorResponse(thrown), UNEXPECTED, String(thrown));
  }
});

test('oversized and malformed request bodies map to request errors', () => {
  assert.deepEqual(errorResponse(Object.assign(new Error('request entity too large'), { type: 'entity.too.large' })), {
    status: 413,
    body: { code: 'REQUEST_TOO_LARGE', message: 'Dữ liệu gửi lên quá dung lượng cho phép' },
  });
  assert.deepEqual(errorResponse(Object.assign(new SyntaxError('Unexpected token'), { type: 'entity.parse.failed' })), {
    status: 400,
    body: { code: 'INVALID_INPUT', message: 'Nội dung yêu cầu không đúng định dạng' },
  });
  assert.deepEqual(errorResponse(Object.assign(new Error('aborted'), { type: 'request.aborted' })), UNEXPECTED);
});
