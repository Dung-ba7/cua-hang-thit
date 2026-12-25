import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  toCategory,
  toChangeLogEntry,
  toPage,
  toProductDetail,
  toProductListItem,
} from '../backend/src/dtos/product-management/response.js';

const productRow = {
  id: 1,
  code: 'BO-NAM',
  name: 'Thịt bò nạm',
  categoryId: 2,
  categoryName: 'Thịt bò',
  productType: 'thịt cắt',
  unit: 'kg',
  storageType: 'mát',
  price: 35000,
  costPrice: 28000,
  expiringStockQuantity: 1500,
  freshStockQuantity: 8000,
  displayStatus: 'đang bán',
  imageKey: 'image-key',
  description: 'Thịt bò nạm tươi',
  origin: 'Đà Lạt',
  storageInstructions: 'Bảo quản lạnh 0–4°C',
  documents: [
    {
      id: 9,
      productId: 1,
      documentType: 'kiểm dịch thú y',
      fileName: 'kiem-dich.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      storageKey: 'document-key',
      uploadedBy: 3,
      storagePath: 'C:\\app\\.data\\files\\document-key',
    },
  ],
  updatedBy: 4,
  updatedAt: new Date('2026-12-25T03:00:00Z'),
  createdBy: 4,
  createdAt: new Date('2026-12-20T03:00:00Z'),
  imageStoragePath: 'C:\\app\\.data\\files\\image-key',
};

const LIST_ITEM = {
  id: 1,
  code: 'BO-NAM',
  name: 'Thịt bò nạm',
  category: { id: 2, name: 'Thịt bò' },
  productType: 'thịt cắt',
  unit: 'kg',
  storageType: 'mát',
  price: 35000,
  costPrice: 28000,
  stock: { quantityUnit: 'g', expiring: 1500, fresh: 8000 },
  displayStatus: 'đang bán',
  imageKey: 'image-key',
};

test('product list item exposes only the documented fields', () => {
  assert.deepEqual(toProductListItem(productRow), LIST_ITEM);
  assert.equal(JSON.stringify(toProductListItem(productRow)).includes('StoragePath'), false);
  assert.deepEqual(
    toProductListItem({ ...productRow, unit: 'khay', price: null, costPrice: null, expiringStockQuantity: 0, freshStockQuantity: 4, displayStatus: 'đang bán' }),
    { ...LIST_ITEM, unit: 'khay', price: null, costPrice: null, stock: { quantityUnit: 'khay', expiring: 0, fresh: 4 } },
  );
});

test('product detail adds description, documents and last update without storage paths', () => {
  assert.deepEqual(toProductDetail(productRow), {
    ...LIST_ITEM,
    description: 'Thịt bò nạm tươi',
    origin: 'Đà Lạt',
    storageInstructions: 'Bảo quản lạnh 0–4°C',
    documents: [{ type: 'kiểm dịch thú y', fileName: 'kiem-dich.pdf', mimeType: 'application/pdf', sizeBytes: 1024, key: 'document-key' }],
    updatedBy: 4,
    updatedAt: '2026-12-25T03:00:00.000Z',
  });
  const detail = JSON.stringify(toProductDetail({ ...productRow, documents: [] }));
  assert.equal(detail.includes('.data'), false);
  assert.equal(detail.includes('createdBy'), false);
});

test('change log entry carries snapshots, parsed changes and actor', () => {
  assert.deepEqual(
    toChangeLogEntry({
      id: 11,
      productId: 1,
      productCode: 'BO-NAM',
      productName: 'Thịt bò nạm',
      changeType: 'đổi trạng thái',
      changes: '[{"field":"status","before":"đang bán","after":"tạm ngừng"}]',
      reason: 'Tạm nghỉ bán cuối tuần',
      actorId: 2,
      createdAt: new Date('2026-12-25T05:00:00Z'),
    }),
    {
      id: 11,
      productId: 1,
      productCode: 'BO-NAM',
      productName: 'Thịt bò nạm',
      changeType: 'đổi trạng thái',
      actorId: 2,
      createdAt: '2026-12-25T05:00:00.000Z',
      changes: [{ field: 'status', before: 'đang bán', after: 'tạm ngừng' }],
      reason: 'Tạm nghỉ bán cuối tuần',
    },
  );
});

test('category and page responses follow the list contract', () => {
  assert.deepEqual(toCategory({ id: 2, name: 'Thịt bò', status: 'đang dùng', created_at: new Date() }), { id: 2, name: 'Thịt bò', status: 'đang dùng' });
  assert.deepEqual(
    toPage({ items: [{ id: 2, name: 'Thịt bò', status: 'đang dùng' }, { id: 3, name: 'Thịt gà', status: 'ngừng dùng' }], total: 12, page: 1, pageSize: 20 }, toCategory),
    { items: [{ id: 2, name: 'Thịt bò', status: 'đang dùng' }, { id: 3, name: 'Thịt gà', status: 'ngừng dùng' }], total: 12, page: 1, pageSize: 20 },
  );
});
