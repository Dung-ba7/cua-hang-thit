import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apiError } from '../backend/src/dtos/product-management/api-error.js';
import {
  PRODUCT_MULTIPART_LIMIT,
  parseChangeLogQuery,
  parseJsonFields,
  parseProductListQuery,
  parseProductMultipart,
} from '../backend/src/dtos/product-management/request.js';

const fieldError = (field, message, code = 'INVALID_INPUT') => ({ field, code, message });

async function buildMultipart(fill) {
  const form = new FormData();
  fill(form);
  const request = new Response(form);
  return { body: Buffer.from(await request.arrayBuffer()), contentType: request.headers.get('content-type') };
}

const png = () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
const pdf = (byte) => new Blob([new Uint8Array([byte])], { type: 'application/pdf' });

test('product list query accepts the documented filters and defaults to the first page', () => {
  const noFilter = { value: { categoryId: null, status: null, productType: null, storageType: null, search: '', page: 1 }, error: null };

  assert.deepEqual(parseProductListQuery(), noFilter);
  assert.deepEqual(parseProductListQuery({ categoryId: '', status: '', productType: '', storageType: '', q: '', page: '' }), noFilter);
  assert.deepEqual(
    parseProductListQuery({ categoryId: '2', status: 'hết hàng', productType: 'thịt cắt', storageType: 'mát', q: '  bò  ', page: '3' }),
    { value: { categoryId: 2, status: 'hết hàng', productType: 'thịt cắt', storageType: 'mát', search: 'bò', page: 3 }, error: null },
  );
});

test('product list query reports every unknown or malformed filter', () => {
  assert.deepEqual(
    parseProductListQuery({ categoryId: '2a', status: 'ẩn', productType: ['thịt cắt', 'set/combo'], storageType: 'lạnh', q: 'x'.repeat(201), page: '0' }),
    {
      value: null,
      error: apiError('INVALID_INPUT', {
        fieldErrors: [
          fieldError('categoryId', 'Danh mục không hợp lệ'),
          fieldError('status', 'Trạng thái không hợp lệ'),
          fieldError('productType', 'Loại sản phẩm không hợp lệ'),
          fieldError('storageType', 'Kiểu bảo quản không hợp lệ'),
          fieldError('q', 'Từ khóa tìm kiếm không được quá 200 ký tự'),
          fieldError('page', 'Trang không hợp lệ'),
        ],
      }),
    },
  );
  assert.deepEqual(parseProductListQuery({ q: 5 }).error.fieldErrors, [fieldError('q', 'Từ khóa tìm kiếm không hợp lệ')]);
});

test('change log query parses day ranges in Vietnam time and rejects impossible ranges', () => {
  const parsed = parseChangeLogQuery({ productId: '7', changeType: 'đổi giá', from: '2026-12-25', to: '2026-12-26', page: '2' });
  assert.equal(parsed.error, null);
  assert.deepEqual(parsed.value, {
    productId: 7,
    changeType: 'đổi giá',
    from: new Date('2026-12-25T00:00:00+07:00'),
    before: new Date('2026-12-27T00:00:00+07:00'),
    page: 2,
  });
  assert.deepEqual(parseChangeLogQuery().value, { productId: null, changeType: null, from: null, before: null, page: 1 });

  assert.deepEqual(
    parseChangeLogQuery({ from: '2026-02-30', to: 20261225, changeType: 'xóa ' }),
    {
      value: null,
      error: apiError('INVALID_INPUT', {
        fieldErrors: [
          fieldError('from', 'Thời điểm bắt đầu phải là ngày có thật theo dạng YYYY-MM-DD'),
          fieldError('to', 'Thời điểm kết thúc phải là ngày có thật theo dạng YYYY-MM-DD'),
          fieldError('changeType', 'Loại thay đổi không hợp lệ'),
        ],
      }),
    },
  );
  assert.deepEqual(
    parseChangeLogQuery({ from: '2026-12-27', to: '2026-12-26' }),
    {
      value: null,
      error: apiError('INVALID_INPUT', { fieldErrors: [fieldError('to', 'Thời điểm kết thúc phải sau hoặc bằng thời điểm bắt đầu')] }),
    },
  );
  assert.deepEqual(
    parseChangeLogQuery({ productId: 'abc', page: '-1' }).error,
    apiError('INVALID_INPUT', { fieldErrors: [fieldError('productId', 'Sản phẩm không hợp lệ'), fieldError('page', 'Trang không hợp lệ')] }),
  );
});

test('JSON bodies must be objects and only the listed fields are kept', () => {
  const notAnObject = { value: null, error: apiError('INVALID_INPUT', { message: 'Nội dung yêu cầu phải là một đối tượng JSON' }) };

  for (const body of [null, [], 'text', 42, undefined]) {
    assert.deepEqual(parseJsonFields(body, ['price']), notAnObject, String(body));
  }
  assert.deepEqual(parseJsonFields({ price: '35000', status: 'đang bán' }, ['price']), { value: { price: '35000' }, error: null });
  assert.deepEqual(parseJsonFields({ status: 'tạm ngừng' }, ['price', 'reason']), { value: {}, error: null });
});

test('product multipart request yields text fields and one file per group', async () => {
  const request = await buildMultipart((form) => {
    form.append('code', 'BO-NAM');
    form.append('name', '  Thịt bò nạm  ');
    form.append('categoryId', '2');
    form.append('image', png(), 'bo-nam.png');
    form.append('vetCertificate', pdf(1), 'kiem-dich.pdf');
    form.append('foodSafetyCertificate', pdf(2), 'attp.pdf');
    form.append('status', 'đang bán');
  });

  assert.deepEqual(await parseProductMultipart(request.body, request.contentType), {
    value: {
      fields: { code: 'BO-NAM', name: '  Thịt bò nạm  ', categoryId: '2', status: 'đang bán' },
      files: {
        image: { fileName: 'bo-nam.png', mimeType: 'image/png', bytes: new Uint8Array([137, 80, 78, 71]) },
        vetCertificate: { fileName: 'kiem-dich.pdf', mimeType: 'application/pdf', bytes: new Uint8Array([1]) },
        foodSafetyCertificate: { fileName: 'attp.pdf', mimeType: 'application/pdf', bytes: new Uint8Array([2]) },
      },
    },
    error: null,
  });
  assert.equal(PRODUCT_MULTIPART_LIMIT, '26mb');
});

test('product multipart request rejects duplicate files and unsupported file fields', async () => {
  const duplicated = await buildMultipart((form) => {
    form.append('image', png(), 'a.png');
    form.append('image', png(), 'b.png');
    form.append('vetCertificate', pdf(1), 'a.pdf');
    form.append('vetCertificate', pdf(2), 'b.pdf');
  });
  assert.deepEqual(await parseProductMultipart(duplicated.body, duplicated.contentType), {
    value: null,
    error: apiError('INVALID_IMAGE', {
      fieldErrors: [
        { field: 'image', code: 'INVALID_IMAGE', message: 'Chỉ được gửi một hình ảnh đại diện' },
        { field: 'vetCertificate', code: 'INVALID_DOCUMENT', message: 'Mỗi nhóm tài liệu chỉ được gửi một tệp' },
      ],
    }),
  });

  const unsupported = await buildMultipart((form) => {
    form.append('avatar', png(), 'avatar.png');
    form.append('code', 'BO-NAM');
  });
  assert.deepEqual(await parseProductMultipart(unsupported.body, unsupported.contentType), {
    value: null,
    error: apiError('INVALID_INPUT', { fieldErrors: [fieldError('avatar', 'Trường tệp này không được hỗ trợ')] }),
  });
});

test('product multipart request rejects wrong content types and malformed bodies', async () => {
  const request = await buildMultipart((form) => form.append('code', 'BO-NAM'));
  const wrongType = { value: null, error: apiError('INVALID_INPUT', { message: 'Yêu cầu phải gửi dưới dạng multipart/form-data' }) };

  assert.deepEqual(await parseProductMultipart(request.body, 'application/json'), wrongType);
  assert.deepEqual(await parseProductMultipart(request.body, undefined), wrongType);
  const malformed = { value: null, error: apiError('INVALID_INPUT', { message: 'Nội dung multipart không hợp lệ' }) };
  assert.deepEqual(await parseProductMultipart(undefined, request.contentType), malformed);
  assert.deepEqual(await parseProductMultipart(Buffer.from('definitely not a multipart body'), request.contentType), malformed);
});
