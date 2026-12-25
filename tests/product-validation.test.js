import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MAX_PRICE,
  normalizePrice,
  normalizeProductFields,
  normalizeSuspendReason,
  productCodeKey,
  productNameKey,
} from '../backend/src/models/product-management/product.js';
import {
  comparisonKey,
  normalizeOptionalText,
  normalizePositiveInteger,
  normalizeRequiredText,
  parseInteger,
} from '../backend/src/models/product-management/field-rules.js';

const VALID_PRODUCT = Object.freeze({
  code: 'BO-NAM',
  name: 'Thịt bò nạm',
  categoryId: 2,
  productType: 'thịt cắt',
  unit: 'kg',
  storageType: 'mát',
  price: 35000,
  description: 'Thịt bò nạm tươi',
  origin: 'Đà Lạt',
  storageInstructions: 'Bảo quản lạnh 0–4°C',
});

const SKU_MESSAGE = 'Mã SKU phải dài 3–50 ký tự và chỉ gồm chữ cái tiếng Anh, chữ số, gạch nối hoặc gạch dưới';
const inputError = (field, message) => ({ field, code: 'INVALID_INPUT', message });

test('field rules trim text, enforce length boundaries and parse integers', () => {
  const rules = { field: 'note', label: 'Ghi chú', max: 5 };

  assert.deepEqual(normalizeRequiredText('  ngon  ', rules), { value: 'ngon', error: null });
  assert.deepEqual(normalizeRequiredText('12345', rules), { value: '12345', error: null });
  assert.deepEqual(normalizeRequiredText('123456', rules), { value: null, error: inputError('note', 'Ghi chú không được quá 5 ký tự') });
  assert.deepEqual(normalizeRequiredText('   ', rules), { value: null, error: inputError('note', 'Ghi chú không được để trống') });
  assert.deepEqual(normalizeRequiredText(42, rules), { value: null, error: inputError('note', 'Ghi chú không hợp lệ') });

  assert.deepEqual(normalizeOptionalText(undefined, rules), { value: null, error: null });
  assert.deepEqual(normalizeOptionalText(null, rules), { value: null, error: null });
  assert.deepEqual(normalizeOptionalText('  ', rules), { value: null, error: null });
  assert.deepEqual(normalizeOptionalText(' 12345 ', rules), { value: '12345', error: null });
  assert.deepEqual(normalizeOptionalText('123456', rules), { value: null, error: inputError('note', 'Ghi chú không được quá 5 ký tự') });
  assert.deepEqual(normalizeOptionalText(true, rules), { value: null, error: inputError('note', 'Ghi chú không hợp lệ') });

  assert.equal(parseInteger('12'), 12);
  assert.equal(parseInteger('007'), 7);
  assert.equal(parseInteger(12), 12);
  for (const invalid of [12.5, '1.5', '-1', 'abc', '', ' 12 ', NaN, Infinity, true, null, '9'.repeat(400)]) {
    assert.equal(parseInteger(invalid), null, `${String(invalid)} is not an integer`);
  }

  const idRules = { field: 'id', label: 'Mã' };
  assert.deepEqual(normalizePositiveInteger('3', idRules), { value: 3, error: null });
  assert.deepEqual(normalizePositiveInteger('0', idRules), { value: null, error: inputError('id', 'Mã không hợp lệ') });
  assert.deepEqual(normalizePositiveInteger(-2, idRules), { value: null, error: inputError('id', 'Mã không hợp lệ') });

  assert.equal(comparisonKey('  thịt bò nạm '), 'THỊT BÒ NẠM');
});

test('product fields are normalized and unknown input keys are dropped', () => {
  const result = normalizeProductFields({
    ...VALID_PRODUCT,
    code: '  bo-nam ',
    name: '  Thịt bò nạm  ',
    categoryId: '2',
    unit: ' kg ',
    price: '35000',
    status: 'đang bán',
    createdBy: 99,
  });

  assert.deepEqual(result, { value: { ...VALID_PRODUCT, code: 'bo-nam' }, errors: [] });
});

test('product without a price is valid for a Staff-created draft', () => {
  const { price, ...unpriced } = VALID_PRODUCT;
  const expected = { value: { ...unpriced, price: null }, errors: [] };

  assert.deepEqual(normalizeProductFields(unpriced), expected);
  assert.deepEqual(normalizeProductFields({ ...unpriced, price: '' }), expected);
});

test('tray-only product types require the khay unit', () => {
  for (const productType of ['hàng sơ chế sẵn', 'set/combo']) {
    assert.deepEqual(normalizeProductFields({ ...VALID_PRODUCT, productType, unit: 'kg' }), {
      value: null,
      errors: [inputError('unit', `Sản phẩm loại ${productType} phải dùng đơn vị khay`)],
    });
    assert.deepEqual(normalizeProductFields({ ...VALID_PRODUCT, productType, unit: 'khay' }).errors, []);
  }
  assert.deepEqual(normalizeProductFields({ ...VALID_PRODUCT, unit: 'khay' }).errors, []);
});

test('field values outside the validation rules are rejected one field at a time', () => {
  const cases = [
    ['code', 'AB', SKU_MESSAGE],
    ['code', 'A'.repeat(51), SKU_MESSAGE],
    ['code', 'BO NAM', SKU_MESSAGE],
    ['code', 'BO-NAM!', SKU_MESSAGE],
    ['code', '   ', 'Mã SKU không được để trống'],
    ['code', 42, 'Mã SKU không được để trống'],
    ['name', 'a'.repeat(201), 'Tên sản phẩm không được quá 200 ký tự'],
    ['name', ' ', 'Tên sản phẩm không được để trống'],
    ['categoryId', '0', 'Danh mục không hợp lệ'],
    ['categoryId', '2a', 'Danh mục không hợp lệ'],
    ['productType', 'thịt tươi', 'Loại sản phẩm không hợp lệ'],
    ['productType', undefined, 'Loại sản phẩm không hợp lệ'],
    ['unit', 'gram', 'Đơn vị không hợp lệ'],
    ['storageType', 'Đông lạnh', 'Kiểu bảo quản không hợp lệ'],
    ['description', 'a'.repeat(2001), 'Mô tả không được quá 2000 ký tự'],
    ['description', 5, 'Mô tả không hợp lệ'],
    ['origin', 'a'.repeat(501), 'Nguồn gốc không được quá 500 ký tự'],
    ['storageInstructions', 'a'.repeat(1001), 'Hướng dẫn bảo quản không được quá 1000 ký tự'],
  ];

  for (const [field, badValue, message] of cases) {
    assert.deepEqual(
      normalizeProductFields({ ...VALID_PRODUCT, [field]: badValue }),
      { value: null, errors: [inputError(field, message)] },
      `${field}: ${String(badValue)}`,
    );
  }
});

test('field values exactly at the allowed limits are accepted', () => {
  const atLimits = normalizeProductFields({
    ...VALID_PRODUCT,
    code: 'A-b_9',
    name: 'a'.repeat(200),
    description: 'a'.repeat(2000),
    origin: 'a'.repeat(500),
    storageInstructions: 'a'.repeat(1000),
  });
  assert.deepEqual(atLimits.errors, []);
  assert.deepEqual(normalizeProductFields({ ...VALID_PRODUCT, code: 'A'.repeat(50) }).errors, []);
});

test('all field errors are reported together and no value is produced', () => {
  assert.deepEqual(
    normalizeProductFields({
      code: 'A B',
      name: '',
      categoryId: 0,
      productType: 'khác',
      unit: 'túi',
      storageType: 'khác',
      price: 'abc',
      description: '',
      origin: '',
      storageInstructions: '',
    }),
    {
      value: null,
      errors: [
        inputError('code', SKU_MESSAGE),
        inputError('name', 'Tên sản phẩm không được để trống'),
        inputError('categoryId', 'Danh mục không hợp lệ'),
        inputError('productType', 'Loại sản phẩm không hợp lệ'),
        inputError('unit', 'Đơn vị không hợp lệ'),
        inputError('storageType', 'Kiểu bảo quản không hợp lệ'),
        { field: 'price', code: 'INVALID_PRICE', message: 'Giá bán phải là số nguyên lớn hơn 0' },
        inputError('description', 'Mô tả không được để trống'),
        inputError('origin', 'Nguồn gốc không được để trống'),
        inputError('storageInstructions', 'Hướng dẫn bảo quản không được để trống'),
      ],
    },
  );
});

test('SKU and name comparison keys ignore case and surrounding whitespace', () => {
  assert.equal(productCodeKey('bo-nam'), productCodeKey('  BO-NAM '));
  assert.equal(productNameKey('Thịt bò nạm'), productNameKey('thịt BÒ NẠM'));
  assert.equal(productNameKey('đậu'), productNameKey('ĐẬU'));
  assert.notEqual(productNameKey('Thịt bò'), productNameKey('Thịt bo'));
  assert.notEqual(productCodeKey('BO-NAM'), productCodeKey('BO-NAM-2'));
});

test('price must be a positive integer of at most nine digits', () => {
  const priceError = (message) => ({ value: null, error: { field: 'price', code: 'INVALID_PRICE', message } });

  assert.deepEqual(normalizePrice(MAX_PRICE), { value: MAX_PRICE, error: null });
  assert.deepEqual(normalizePrice(String(MAX_PRICE)), { value: MAX_PRICE, error: null });
  assert.deepEqual(normalizePrice('9'.repeat(10)), priceError('Giá bán không được quá 9 chữ số'));
  assert.deepEqual(normalizePrice(1e21), priceError('Giá bán không được quá 9 chữ số'));
  assert.deepEqual(normalizePrice('0'), priceError('Giá bán phải là số nguyên lớn hơn 0'));
  assert.deepEqual(normalizePrice(-5), priceError('Giá bán phải là số nguyên lớn hơn 0'));
  assert.deepEqual(normalizePrice('12.5'), priceError('Giá bán phải là số nguyên lớn hơn 0'));
  assert.deepEqual(normalizePrice(12.5), priceError('Giá bán phải là số nguyên lớn hơn 0'));
  assert.deepEqual(normalizePrice(undefined), { value: null, error: null });
  assert.deepEqual(normalizePrice('  '), { value: null, error: null });
  assert.deepEqual(normalizePrice(null, { required: true }), priceError('Giá bán là bắt buộc'));
});

test('suspend reason is optional and limited to 500 characters', () => {
  assert.deepEqual(normalizeSuspendReason(undefined), { value: null, error: null });
  assert.deepEqual(normalizeSuspendReason('  '), { value: null, error: null });
  assert.deepEqual(normalizeSuspendReason('  Hết hàng tạm thời  '), { value: 'Hết hàng tạm thời', error: null });
  assert.deepEqual(normalizeSuspendReason('a'.repeat(500)), { value: 'a'.repeat(500), error: null });
  assert.deepEqual(normalizeSuspendReason('a'.repeat(501)), { value: null, error: inputError('reason', 'Lý do tạm ngừng bán không được quá 500 ký tự') });
  assert.deepEqual(normalizeSuspendReason(7), { value: null, error: inputError('reason', 'Lý do tạm ngừng bán không hợp lệ') });
});
