import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selectShopProducts } from '../src/modules/shop/shop.filters.js'
import { listProductsQuerySchema } from '../src/modules/shop/shop.schema.js'

const product = (id, category, type, extra = {}) => ({
  id: String(id), sku: `SKU-${id}`, name: `Sản phẩm ${id}`, category, type,
  status: 'selling', stockState: 'ok', sellableQty: 10, fromPrice: id * 10000, deals: [], ...extra,
})
const snapshot = {
  categories: [{ id: 'heo' }, { id: 'bo', children: [{ id: 'bo-nhap' }] }, { id: 'soche' }, { id: 'combo' }, { id: 'empty' }],
  products: [product(1, 'heo', 'cut'), product(2, 'bo', 'pack', { subCategory: { id: 'bo-nhap' }, name: 'Bò thái lát' }),
    product(3, 'soche', 'pack', { status: 'paused' }), product(4, 'soche', 'pack', { stockState: 'out', sellableQty: 0 }),
    product(5, 'combo', 'combo')],
  availability: { deals: [{ productId: '2', pct: 20 }, { productId: '3', pct: 15 }, { productId: '5', pct: 10 }] },
}

test('legacy combo + prepared type drops incompatible category and echoes actual filters', () => {
  const result = selectShopProducts(snapshot, { dm: 'combo', loai: 'pack' })
  assert.equal(result.filters.dm, '')
  assert.equal(result.filters.loai, 'pack')
  assert.equal(result.total, 3)
  assert.ok(result.items.every((item) => item.type === 'pack'))
  assert.equal(result.categoryCounts.combo, 0)
  assert.deepEqual(result.categoryTypes.combo, ['combo'])
})

test('compatible category + type stays combined, with parent and child counts', () => {
  const result = selectShopProducts(snapshot, { dm: 'bo-nhap', loai: 'pack' })
  assert.equal(result.filters.dm, 'bo-nhap')
  assert.deepEqual(result.items.map((item) => item.id), ['2'])
  assert.equal(result.categoryCounts.bo, 1)
  assert.equal(result.categoryCounts['bo-nhap'], 1)
  assert.equal(result.typeCounts.pack, 1)
  assert.deepEqual(result.categoryDeals.map((deal) => deal.productId), ['2'])
})

test('zero search/stock results never broaden a compatible category', () => {
  for (const extra of [{ q: 'khong-co' }, { inStock: true }]) {
    const result = selectShopProducts(snapshot, { dm: 'soche', loai: 'pack', ...extra })
    assert.equal(result.filters.dm, 'soche')
    assert.equal(result.total, 0)
    assert.deepEqual(result.categoryDeals, [])
  }
  assert.equal(selectShopProducts(snapshot, { dm: 'empty', loai: 'pack' }).total, 0)
})

test('stock flag excludes paused and out-of-stock, search handles accents, stable price sorting', () => {
  assert.deepEqual(selectShopProducts(snapshot, { inStock: true }).items.map((item) => item.id), ['1', '2', '5'])
  assert.deepEqual(selectShopProducts(snapshot, { q: 'bo thai lat' }).items.map((item) => item.id), ['2'])
  assert.deepEqual(selectShopProducts(snapshot, { sap: 'gia-giam' }).items.map((item) => item.id), ['5', '2', '1', '4', '3'])
})

test('unknown categories fail explicitly rather than return every product', () => {
  assert.throws(() => selectShopProducts(snapshot, { dm: 'missing' }), { status: 400, code: 'INVALID_CATEGORY' })
})

test('default sorting promotes deal badges and keeps unavailable products last across categories', () => {
  const input = { ...snapshot, products: [
    product(1, 'bo', 'pack', { tags: ['Cao cấp'] }),
    product(2, 'bo', 'pack', { stockState: 'out', deals: [{ pct: 40 }] }),
    product(3, 'bo', 'pack', { deals: [{ pct: 40 }] }),
    product(4, 'bo', 'pack', { status: 'paused', deals: [{ pct: 25 }] }),
    product(5, 'bo', 'pack', { stockState: 'dealOnly', sellableQty: 0, deals: [{ pct: 25 }] }),
    product(6, 'bo', 'pack', { tags: ['Bán chạy'] }),
    product(7, 'bo', 'pack'),
  ] }
  for (const filters of [{}, { dm: 'bo' }, { loai: 'pack' }, { dm: 'bo', loai: 'pack' }]) {
    assert.deepEqual(selectShopProducts(input, filters).items.map((item) => item.id), ['3', '5', '6', '1', '7', '2', '4'])
  }
  assert.deepEqual(selectShopProducts(input, { inStock: true }).items.map((item) => item.id), ['3', '5', '6', '1', '7'])
})

test('explicit price sorting respects prices while unavailable products remain last', () => {
  const input = { ...snapshot, products: [
    product(1, 'bo', 'cut', { deals: [{ pct: 20 }], fromPrice: 30000 }),
    product(2, 'bo', 'cut', { fromPrice: 10000 }),
    product(3, 'bo', 'cut', { stockState: 'out', fromPrice: 1000 }),
  ] }
  assert.deepEqual(selectShopProducts(input, { sap: 'gia-tang' }).items.map((item) => item.id), ['2', '1', '3'])
  assert.deepEqual(selectShopProducts(input, { sap: 'gia-giam' }).items.map((item) => item.id), ['1', '2', '3'])
})

test('query validation normalizes codes and rejects malformed flags, arrays and conflicting aliases', () => {
  assert.equal(listProductsQuerySchema.parse({ dm: ' BO ', 'con-hang': '1' }).dm, 'bo')
  assert.equal(listProductsQuerySchema.parse({ conHang: 'false' }).inStock, false)
  for (const query of [{ 'con-hang': 'abc' }, { conHang: ['true'] }, { loai: 'bad' }, { dm: '../' },
    { dm: ['bo', 'heo'] }, { conHang: '1', 'con-hang': '0' }, { unknown: 'value' }]) {
    assert.equal(listProductsQuerySchema.safeParse(query).success, false, JSON.stringify(query))
  }
})
