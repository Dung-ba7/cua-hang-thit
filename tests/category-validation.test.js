import assert from 'node:assert/strict';
import { test } from 'node:test';

import { categoryNameKey, normalizeCategoryName } from '../backend/src/models/product-management/category.js';

test('category name is required, trimmed and limited to 100 characters', () => {
  const nameError = (message) => ({ value: null, error: { field: 'name', code: 'INVALID_INPUT', message } });

  assert.deepEqual(normalizeCategoryName('  Thịt bò Úc  '), { value: 'Thịt bò Úc', error: null });
  assert.deepEqual(normalizeCategoryName('a'.repeat(100)), { value: 'a'.repeat(100), error: null });
  assert.deepEqual(normalizeCategoryName('a'.repeat(101)), nameError('Tên danh mục không được quá 100 ký tự'));
  assert.deepEqual(normalizeCategoryName('   '), nameError('Tên danh mục không được để trống'));
  assert.deepEqual(normalizeCategoryName(undefined), nameError('Tên danh mục không hợp lệ'));
});

test('category name comparison key ignores case and surrounding whitespace', () => {
  assert.equal(categoryNameKey('thịt heo'), categoryNameKey('  THỊT HEO '));
  assert.notEqual(categoryNameKey('Thịt heo'), categoryNameKey('Thịt bò'));
});
