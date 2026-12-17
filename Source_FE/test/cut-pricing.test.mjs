import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, ws: false } })
after(() => vite.close())
const { dealOptionPrice, dealPrice, lineAmount, optionPrice, productOf, stockUsage, unitPrice } = await vite.ssrLoadModule('/src/mocks/data.js')
const { componentRetail, initialPriceLists, isPositiveVnd, parseVnd } = await vite.ssrLoadModule('/src/modules/catalog/mocks.js')
const { toProduct } = await vite.ssrLoadModule('/src/modules/catalog/api.js')

test('giá thịt cắt là số nguyên dương theo 100 g; danh sách tính lại giá quy cách', () => {
  const price = 40324
  assert.ok(isPositiveVnd(price))
  assert.equal(parseVnd('40.324'), price)
  assert.equal(parseVnd('40324'), price)
  assert.ok(Number.isNaN(parseVnd('40.32')))
  for (const invalid of [0, -price, 40324.5, NaN, Infinity]) assert.ok(!isPositiveVnd(invalid))
  assert.equal(optionPrice(price, 125), 50405)
  assert.equal(optionPrice(price, 333), 134279)
  const cut = toProduct({ type: 'cut', unit: 'kg', price, options: [{ grams: 333, active: true }, { grams: 500, active: false }] })
  assert.equal(cut.price, price)
  assert.equal(cut.unit, 'kg')
  assert.equal(cut.options.length, 2)
  assert.deepEqual(cut.activeOptions.map((o) => o.price), [134279])
})

test('giá tốt của thịt cắt chỉ làm tròn một lần; hàng đóng sẵn và combo vẫn làm tròn 500 ₫', () => {
  assert.equal(dealOptionPrice(40324, 100, 17), 33469)
  assert.equal(dealOptionPrice(40324, 1000, 17), 334689)
  assert.equal(optionPrice(dealOptionPrice(40324, 100, 17), 1000), 334690)
  assert.equal(dealPrice(48000, 17), 40000)
  assert.equal(dealPrice(299000, 17), 248000)
})

test('giá mẫu, giá thành phần combo và đơn hàng dùng cùng giá quy cách, không đổi lượng tồn', () => {
  const cut = { productId: 'p01', optionId: '500', qty: 2 }
  assert.equal(productOf(cut.productId).price, 16500)
  assert.equal(initialPriceLists()[0].items.find((i) => i.productId === cut.productId).price, 16500)
  assert.equal(productOf('p04').price, 48000)
  assert.equal(productOf('p17').price, 299000)
  assert.equal(componentRetail({ productId: cut.productId, grams: 500 }), 82500)
  assert.equal(unitPrice(cut), 82500)
  assert.equal(unitPrice({ ...cut, deal: { pct: 25 } }), 61875)
  assert.equal(unitPrice({ ...cut, deal: { pct: 25 }, unitPrice: 62000 }), 62000)
  assert.equal(lineAmount({ ...cut, unitPrice: 62000, lineTotal: 123999 }), 123999)
  assert.equal(stockUsage(cut)[0].amount, 1000)
})
