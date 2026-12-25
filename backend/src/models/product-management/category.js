import { comparisonKey, normalizeRequiredText } from './field-rules.js';

// Tên danh mục được so trùng không phân biệt hoa thường (VR-014); giá trị lưu giữ nguyên cách nhập.
export function categoryNameKey(name) {
  return comparisonKey(name);
}

export function normalizeCategoryName(value) {
  return normalizeRequiredText(value, { field: 'name', label: 'Tên danh mục', max: 100 });
}
