import assert from 'node:assert/strict'
import test from 'node:test'
import modules from '../src/modules/index.js'
import { createSchema as categoryCreateSchema, updateSchema as categoryUpdateSchema } from '../src/modules/categories/categories.schema.js'
import { bulkStatusSchema, createSchema as productCreateSchema, updateSchema as productUpdateSchema } from '../src/modules/products/products.schema.js'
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

test('product document fields accept public HTTP(S) links, can be cleared, and reject unsafe URLs', () => {
  const links = {
    originVeterinaryDocumentUrl: 'http://localhost:9000/freshmeat/products/documents/origin.pdf',
    foodSafetyCertificateUrl: 'https://cdn.example/certificate.png',
  }
  assert.deepEqual(productUpdateSchema.parse(links), links)
  assert.deepEqual(productUpdateSchema.parse({ foodSafetyCertificateUrl: '  ' }), { foodSafetyCertificateUrl: null })
  for (const url of ['not-a-url', '/file.pdf', 'https://', 'javascript:alert(1)', 'data:application/pdf,abc', 'https://user:password@example.com/file.pdf', `https://example.com/${'a'.repeat(2048)}`]) {
    assert.equal(productUpdateSchema.safeParse({ originVeterinaryDocumentUrl: url }).success, false, url)
  }
})

test('cut product and price-list edits accept positive integer VND per 100g', () => {
  const product = productCreateSchema.parse({
    sku: 'bo-than-cut', name: 'Thăn bò', type: 'cut', unit: 'kg', categoryId: 1, storageTypeId: 1,
    price: 40324, options: [{ grams: 175, label: '175g' }],
  })
  assert.equal(product.price, 40324)
  assert.equal(product.unit, 'kg')
  assert.deepEqual(productUpdateSchema.parse({ price: '40324' }), { price: 40324 })

  const prices = (price) => ({ items: [{ id: 1, price }], reason: 'Giá nhập thay đổi' })
  assert.deepEqual(pricesSchema.parse(prices(40324)).items, [{ id: 1, price: 40324 }])
  for (const price of [40324.1, 0, -1]) {
    assert.equal(productCreateSchema.safeParse({ ...product, price }).success, false)
    assert.equal(productUpdateSchema.safeParse({ price }).success, false)
    assert.equal(pricesSchema.safeParse(prices(price)).success, false)
  }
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
