import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, test } from 'node:test'
import { createApp } from '../src/app.js'
import { knex } from '../src/db/knex.js'
import { assembleCatalog, readCatalog, selectDeals } from '../src/modules/catalog/catalog.service.js'
import { dealsQuerySchema, productParamsSchema } from '../src/modules/catalog/catalog.schema.js'

const category = (CategoryId, CategoryCode, extra = {}) => ({
  CategoryId, CategoryCode, CategoryName: CategoryCode, SortOrder: CategoryId, IsActive: true, ParentId: null, ...extra,
})
const product = (ProductId, ProductType = 'pack', extra = {}) => ({
  ProductId, ProductType, Sku: `TEST-${ProductId}`, ProductName: `Product ${ProductId}`,
  CategoryId: 1, StorageTypeId: 1, Unit: ProductType === 'cut' ? 'kg' : ProductType === 'combo' ? 'set' : 'pack',
  WebPrice: ProductType === 'cut' ? '40324' : '29500', BasePrice: '90000', CostPrice: '12345', SellableQty: 12, Status: 'selling',
  Description: 'Public description', ImageUrl: null, ...extra,
})
const offer = (ProductId, extra = {}) => ({
  ProductId, DealPct: 25, DealQty: 6, Expiry: '2030-04-12', DaysLeft: 1, ...extra,
})
const fixture = (extra = {}) => ({
  asOf: '2030-04-11T10:00:00+07:00',
  categoryRows: [category(1, 'heo'), category(2, 'bo'), category(3, 'bo-nhap', { ParentId: 2 })],
  storageRows: [{ StorageTypeId: 1, TypeCode: 'chilled', TypeName: 'Chilled', TempRange: '0-4', Guide: 'Keep cold', ShelfLifeDays: 3 }],
  productRows: [product(10, 'cut', { CategoryId: 3 }), product(11)],
  optionRows: [
    { ProductId: 10, OptionId: 101, Grams: 65, OptionLabel: '65g', WebPrice: '26211' },
    { ProductId: 10, OptionId: 102, Grams: 1000, OptionLabel: '1kg', WebPrice: '403240' },
  ],
  componentRows: [],
  offerRows: [offer(10, { DealQty: 700 }), offer(10, { DealQty: 300, DealPct: 40, DaysLeft: 0, Expiry: '2030-04-11' }), offer(11)],
  store: { StoreName: 'Test store', Address: 'Public address', Phone: '0240000000', BankAccount: 'must-not-leak' },
  ...extra,
})

test('public catalog keeps real IDs, SQL web prices and stock units, without internal costs', () => {
  const catalog = assembleCatalog(fixture())
  const cut = catalog.products.find((p) => p.id === 10)
  assert.equal(cut.category, 'bo', 'child category products belong to the parent filter')
  assert.equal(cut.price, 40324, 'web price per 100g takes precedence over product base price')
  assert.equal(cut.unit, 'kg', 'stock unit is independent of the price basis')
  assert.deepEqual(cut.prep, ['Nguyên tảng', 'Thái miếng'], 'cách sơ chế cố định cho hàng cắt, không còn nhập theo sản phẩm')
  assert.equal(cut.options[0].id, 101)
  assert.equal(cut.options[0].price, 26211)
  const cutOffer = catalog.deals.find((d) => d.productId === 10 && d.pct === 25)
  assert.equal(cutOffer.qty, 700, '700 grams must remain grams, rather than seven portions')
  assert.equal(cutOffer.stockUnit, 'gram')
  assert.deepEqual(cutOffer.price, { base: 26211, sale: 19658, optionId: 101, label: '65g' })
  const pack = catalog.deals.find((d) => d.productId === 11)
  assert.equal(pack.stockUnit, 'count')
  assert.equal(pack.price.base, 29500)
  assert.equal(pack.price.sale, 22000, 'packed deals still round to the nearest 500 VND')
  const json = JSON.stringify(catalog)
  for (const forbidden of ['CostPrice', 'costPrice', '12345', 'BankAccount', 'must-not-leak']) assert.ok(!json.includes(forbidden), forbidden)
})

test('different discounts stay separate and expire-today offers sort before later offers', () => {
  const catalog = assembleCatalog(fixture())
  assert.deepEqual(catalog.deals.map((d) => [d.productId, d.pct]), [[10, 40], [10, 25], [11, 25]])
  assert.equal(catalog.deals[0].daysLeft, 0)
  assert.equal(catalog.deals[0].expiry, '2030-04-11')
  assert.equal(catalog.deals[0].price.sale, 15726, 'rounding the regular option first would give 15,727 VND')
})

test('filtering includes child categories and preserves facets for other available categories', () => {
  const catalog = assembleCatalog(fixture())
  const all = selectDeals(catalog)
  const beef = selectDeals(catalog, { dm: 'bo' })
  assert.equal(beef.offers.length, 2)
  assert.equal(beef.total, 3)
  assert.ok(beef.offers.every((d) => d.productId === 10 && d.categoryCode === 'bo'))
  assert.deepEqual(beef.categories, all.categories)
  assert.deepEqual(beef.categories.map((c) => [c.code, c.offerCount]), [['heo', 1], ['bo', 2]])
  assert.deepEqual(selectDeals(catalog, { dm: 'missing' }).offers, [])
  assert.deepEqual(selectDeals(catalog, { dm: 'missing' }).categories, all.categories)
})

test('unavailable products and expired, empty, unsupported or insufficient offers are excluded', () => {
  const inputs = fixture({
    productRows: [
      product(1), product(2), product(3, 'pack', { Status: 'paused' }), product(4, 'pack', { Status: 'out' }),
      product(5, 'combo'), product(6, 'cut'), product(7, 'cut'), product(8, 'cut'),
    ],
    optionRows: [{ ProductId: 6, OptionId: 600, Grams: 300, OptionLabel: '300g', WebPrice: 120972 },
      { ProductId: 7, OptionId: 700, Grams: 300, OptionLabel: '300g', WebPrice: 120972 }],
    offerRows: [offer(1, { DaysLeft: -1 }), offer(2, { DealQty: 0 }), offer(3), offer(4), offer(5),
      offer(6, { DealQty: 299 }), offer(7, { DealQty: 300 }), offer(8), offer(999)],
  })
  const catalog = assembleCatalog(inputs)
  assert.deepEqual(catalog.deals.map((d) => d.productId), [7], 'exactly one minimum portion is available')
  assert.ok(!catalog.products.some((p) => p.id === 3), 'paused products must not be publicly listed')
})

test('inactive categories, including an inactive parent, hide their products', () => {
  const catalog = assembleCatalog(fixture({
    categoryRows: [category(1, 'inactive', { IsActive: false }), category(2, 'active-child', { ParentId: 1 }),
      category(3, 'active'), category(4, 'inactive-child', { ParentId: 3, IsActive: false })],
    productRows: [product(1, 'pack', { CategoryId: 1 }), product(2, 'pack', { CategoryId: 2 }),
      product(3, 'pack', { CategoryId: 3 }), product(4, 'pack', { CategoryId: 4 })],
    offerRows: [offer(1), offer(2), offer(3), offer(4)],
  }))
  assert.deepEqual(catalog.products.map((p) => p.id), [3])
  assert.deepEqual(catalog.deals.map((d) => d.productId), [3])
})

test('an empty catalog returns empty offers and facets', () => {
  const catalog = assembleCatalog(fixture({ productRows: [], offerRows: [] }))
  assert.deepEqual(selectDeals(catalog), { asOf: catalog.asOf, categories: [], offers: [], total: 0 })
})

test('query and product validation reject malformed or overflowing inputs', () => {
  assert.deepEqual(dealsQuerySchema.parse({ dm: ' BO ' }), { dm: 'bo' })
  for (const dm of ["' OR 1=1", '', 'a'.repeat(21), ['bo'], '-bo', 'bo--nhap']) {
    assert.equal(dealsQuerySchema.safeParse({ dm }).success, false)
  }
  assert.equal(dealsQuerySchema.safeParse({ unrecognized: 'bo' }).success, false)
  assert.equal(productParamsSchema.parse({ id: '2147483647' }).id, 2147483647)
  for (const id of ['p01', '0', '-1', '1.5', '1e2', '2147483648', '9007199254740993']) {
    assert.equal(productParamsSchema.safeParse({ id }).success, false, id)
  }
})

test('HTTP catalog contracts use the configured SQL database without writes or staff authentication', {
  skip: process.env.CATALOG_DB_TESTS !== '1',
}, async () => {
  const before = await knex('StockBatches').select('BatchId', 'RemainingQty').orderBy('BatchId')
  const catalog = await readCatalog()
  const sqlQueries = []
  const track = (query) => sqlQueries.push(query.sql)
  const server = createApp().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  const get = async (path, expectedStatus = 200) => {
    const response = await fetch(base + path)
    assert.equal(response.status, expectedStatus, path)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return response.json()
  }
  knex.on('query', track)
  try {
    const all = await get('/api/catalog/deals')
    assert.ok(Number.isFinite(Date.parse(all.asOf)))
    assert.equal(all.total, all.offers.length)
    for (const d of all.offers) {
      assert.equal(typeof d.productId, 'number')
      assert.ok(d.qty > 0 && d.daysLeft >= 0)
      assert.match(d.expiry, /^\d{4}-\d{2}-\d{2}$/)
      assert.ok(['cut', 'pack'].includes(d.type))
    }
    const snapshot = await get('/api/catalog/products')
    assert.ok(Array.isArray(snapshot.products))
    assert.ok(Array.isArray(snapshot.storageTypes))
    assert.ok(!/CostPrice|PasswordHash|PasswordSalt|BankAccount/.test(JSON.stringify(snapshot)))
    for (const c of all.categories) {
      const filtered = await get(`/api/catalog/deals?dm=${encodeURIComponent(c.code)}`)
      assert.deepEqual(filtered.categories, all.categories)
      assert.ok(filtered.offers.every((offer) => offer.categoryCode === c.code))
      assert.equal(filtered.offers.length, c.offerCount)
    }
    assert.deepEqual((await get('/api/catalog/deals?dm=not-a-real-category')).offers, [])
    for (const path of ['/api/catalog/deals?dm=%27', '/api/catalog/deals?dm=bo&dm=heo',
      '/api/catalog/deals?extra=1', '/api/catalog/products/p01', '/api/catalog/products/2147483648']) {
      const invalid = await get(path, 400)
      assert.equal(invalid.code, 400)
      assert.equal(typeof invalid.message, 'string')
    }
    const ids = new Set(catalog.products.map((p) => p.id))
    const missingId = Array.from({ length: ids.size + 1 }, (_, i) => i + 1).find((id) => !ids.has(id))
    assert.equal((await get(`/api/catalog/products/${missingId}`, 404)).code, 404)
    if (catalog.products.length) {
      const p = catalog.products[0]
      const detail = await get(`/api/catalog/products/${p.id}`)
      assert.deepEqual(detail.product, p)
      assert.equal(detail.regularQty, catalog.regular[p.id])
      assert.ok(detail.deals.every((d) => d.productId === p.id))
    }
    const batchDates = await knex('vw_BatchStatus')
      .whereIn('BatchState', ['regular', 'deal'])
      .select('ProductId', 'DealPct', knex.raw('CONVERT(char(10), ReceivedAt, 23) AS ReceivedDate'))
      .orderBy(['ExpiryDate', 'ReceivedAt', 'BatchId'])
    const candidates = [
      catalog.products.find((p) => batchDates.some((b) => b.ProductId === p.id && b.DealPct > 0)),
      catalog.products.find((p) => p.type !== 'combo' && batchDates.some((b) => b.ProductId === p.id && b.DealPct === 0)),
      catalog.products.find((p) => p.type === 'combo'),
    ]
    for (const p of new Set(candidates.filter(Boolean))) {
      const { product } = await get(`/api/shop/products/${p.id}`)
      const expected = {}
      if (p.type !== 'combo') {
        for (const b of batchDates.filter((row) => row.ProductId === p.id)) {
          expected[b.DealPct] ??= b.ReceivedDate
        }
      }
      assert.deepEqual(product.receivedDates, expected, 'public detail shows the first sellable batch date per price variant')
      const documents = await knex('Products').where({ ProductId: p.id }).first('OriginVeterinaryDocumentUrl', 'FoodSafetyCertificateUrl')
      assert.equal(product.originVeterinaryDocumentUrl, documents.OriginVeterinaryDocumentUrl)
      assert.equal(product.foodSafetyCertificateUrl, documents.FoodSafetyCertificateUrl)
    }
    assert.ok(sqlQueries.length > 0)
    assert.ok(sqlQueries.every((sql) => /^\s*select\b/i.test(sql)), 'catalog requests must issue only SELECT statements')
    const afterStock = await knex('StockBatches').select('BatchId', 'RemainingQty').orderBy('BatchId')
    assert.deepEqual(afterStock, before, 'viewing/filtering catalog must not reserve or decrement stock')
  } finally {
    knex.off('query', track)
    server.closeAllConnections()
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})

after(async () => { await knex.destroy() })
