import assert from 'node:assert/strict'
import test from 'node:test'
import modules from '../src/modules/index.js'
import { createSchema as categoryCreateSchema, updateSchema as categoryUpdateSchema } from '../src/modules/categories/categories.schema.js'
import { bulkStatusSchema, createSchema as productCreateSchema } from '../src/modules/products/products.schema.js'
import { pricesSchema } from '../src/modules/price-lists/price-lists.schema.js'
import { createSchema as storageCreateSchema } from '../src/modules/storage-types/storage-types.schema.js'

test('registry giữ route hiện có và bổ sung đủ API quản trị catalog', () => {
  const paths = modules.map((module) => module.path)
  for (const path of ['/catalog', '/shop', '/storefront', '/categories', '/storage-types', '/products', '/price-lists']) {
    assert.ok(paths.includes(path), `Thiếu route ${path}`)
  }
})

test('category schema nhận URL ảnh và cho phép xóa ảnh bằng chuỗi rỗng', () => {
  assert.equal(categoryCreateSchema.parse({ name: 'Thịt bò', imageUrl: 'https://cdn.example/beef.jpg' }).imageUrl, 'https://cdn.example/beef.jpg')
  assert.equal(categoryUpdateSchema.parse({ imageUrl: '' }).imageUrl, null)
  assert.equal(categoryCreateSchema.safeParse({ name: 'Thịt bò', imageUrl: 'not-a-url' }).success, false)
})

test('product schema chuẩn hóa payload tạo sản phẩm và bulk status', () => {
  const product = productCreateSchema.parse({
    sku: 'bo-than-500',
    name: 'Thăn bò 500 g',
    type: 'pack',
    categoryId: 1,
    storageTypeId: 1,
    unit: 'pack',
    packWeight: 500,
    price: 180000,
    cost: 120000,
  })
  assert.equal(product.status, 'selling')
  assert.deepEqual(product.options, [])
  assert.deepEqual(bulkStatusSchema.parse({ ids: ['1', 2], status: 'paused' }).ids, [1, 2])
})

test('storage type schema sắp tier xa hạn trước gần hạn', () => {
  const storage = storageCreateSchema.parse({
    name: 'Mát',
    temp: '0-4°C',
    shelfLifeDays: 7,
    guide: 'Giữ lạnh',
    tiers: [{ days: 0, pct: 40 }, { days: 2, pct: 25 }],
  })
  assert.deepEqual(storage.tiers.map((tier) => tier.days), [2, 0])
})

test('đổi giá bắt buộc có lý do và chuẩn hóa số tiền', () => {
  assert.equal(pricesSchema.safeParse({ items: [{ id: 1, price: 120000 }] }).success, false)
  const payload = pricesSchema.parse({
    items: [{ id: '1', price: '120000' }],
    reason: 'Giá nhập thay đổi',
  })
  assert.deepEqual(payload.items, [{ id: 1, price: 120000 }])
})
