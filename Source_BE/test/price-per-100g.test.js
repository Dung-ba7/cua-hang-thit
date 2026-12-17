// Kiểm tra bất biến giá trên dữ liệu thật trong SQL Server:
//   hàng cắt có một giá nguyên / 100g; giá từng quy cách làm tròn tới đồng;
//   giá tốt chỉ làm tròn một lần sau khi nhân gram và áp % giảm (dbo.fn_DealPrice);
//   cách sơ chế cố định Nguyên tảng | Thái miếng.
// Chỉ gọi API đọc (/api/shop/catalog, /api/storefront/cart/quote), không ghi DB.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import { createApp } from '../src/app.js'
import { knex } from '../src/db/knex.js'
import { dealOptionPrice, optionPrice } from '../src/utils/price.js'
import { PREP_OPTIONS } from '../src/utils/prep.js'

let server
let baseUrl

/** Giá tốt trong SQL Server — đúng thứ sp_Order_Place dùng khi đặt đơn */
const sqlDealPrice = async (productId, optionId, pct) =>
  Number(
    (await knex.raw('SELECT dbo.fn_DealPrice(CAST(? AS INT), CAST(? AS INT), CAST(? AS INT), ?) AS price', [productId, optionId, pct, 'web']))[0]
      .price,
  )

before(async () => {
  server = createApp().listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) {
    server.closeAllConnections()
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
  }
  await knex.destroy()
})

test('catalog: giá quy cách từ giá / 100g làm tròn tới đồng, sơ chế cố định', async () => {
  const res = await fetch(`${baseUrl}/api/shop/catalog`)
  assert.equal(res.status, 200)
  const { products } = await res.json()
  const cuts = products.filter((p) => p.type === 'cut' && p.options.length)
  assert.ok(cuts.length >= 5, 'dữ liệu mẫu cần có hàng cắt đang bán')

  for (const p of cuts) {
    assert.ok(Number.isInteger(p.price) && p.price > 0, `${p.sku}: giá / 100g là số nguyên dương`)
    assert.equal(p.unit, 'kg')
    for (const o of p.options) {
      assert.equal(o.price, optionPrice(p.price, o.grams), `${p.sku} ${o.label}: từ ${p.price}₫ / 100g`)
    }
    const byGrams = (grams) => p.options.find((o) => o.grams === grams)
    if (byGrams(500) && byGrams(1000))
      assert.equal(byGrams(500).price * 2, byGrams(1000).price, `${p.sku}: 2 × 500g phải bằng đúng 1kg`)
    assert.deepEqual(p.prep, PREP_OPTIONS, `${p.sku}: cách sơ chế cố định`)
  }
})

test('giá tốt: SQL (fn_DealPrice) và JS cùng làm tròn tới đồng sau cùng', async () => {
  const { products } = await (await fetch(`${baseUrl}/api/shop/catalog`)).json()
  let checked = 0
  for (const p of products.filter((x) => x.type === 'cut')) {
    const g500 = p.options.find((o) => o.grams === 500)
    const g1000 = p.options.find((o) => o.grams === 1000)
    if (!g500 || !g1000) continue
    checked++
    for (const pct of [25, 40]) {
      const [sqlHalf, sqlKg] = [await sqlDealPrice(Number(p.id), Number(g500.id), pct), await sqlDealPrice(Number(p.id), Number(g1000.id), pct)]

      assert.equal(sqlHalf, dealOptionPrice(p.price, 500, pct), `${p.sku} −${pct}%: JS phải ra đúng số SQL (500g)`)
      assert.equal(sqlKg, dealOptionPrice(p.price, 1000, pct), `${p.sku} −${pct}%: JS phải ra đúng số SQL (1kg)`)
    }
  }
  assert.ok(checked >= 5, 'cần ít nhất 5 sản phẩm cắt có cả quy cách 500g và 1kg')
})

test('cart quote: giá tốt báo ra = fn_DealPrice của SQL, prep cũ không bị từ chối', async () => {
  const { products } = await (await fetch(`${baseUrl}/api/shop/catalog`)).json()
  const cut = products.find((p) => p.type === 'cut' && p.options.some((o) => o.grams === 500))
  assert.ok(cut, 'cần có sản phẩm cắt với quy cách 500g')
  const option = cut.options.find((o) => o.grams === 500)

  const res = await fetch(`${baseUrl}/api/storefront/cart/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lines: [
        { key: 'regular', productId: Number(cut.id), optionId: option.id, qty: 2, prep: 'Nguyên tảng' },
        { key: 'deal-legacy-prep', productId: Number(cut.id), optionId: option.id, qty: 1, prep: 'Thái lát', dealPct: 25 },
        { key: 'deal-slice', productId: Number(cut.id), optionId: option.id, qty: 1, prep: 'Thái miếng', dealPct: 40 },
      ],
    }),
  })
  assert.equal(res.status, 200, 'giỏ cũ còn lưu cách sơ chế đã bỏ vẫn phải báo giá được')
  const { lines } = await res.json()
  assert.equal(lines.length, 3)
  assert.equal(lines[0].unitPrice, option.price)
  assert.equal(lines[0].lineAmount, option.price * 2)
  assert.equal(lines[1].unitPrice, dealOptionPrice(cut.price, option.grams, 25))
  assert.equal(lines[2].unitPrice, dealOptionPrice(cut.price, option.grams, 40))
  for (const [line, pct] of [[lines[1], 25], [lines[2], 40]]) {
    assert.equal(line.unitPrice, await sqlDealPrice(Number(cut.id), Number(option.id), pct), 'giá báo ở giỏ phải đúng giá sp_Order_Place sẽ tính')
    assert.ok(Number.isInteger(line.unitPrice), 'giá tốt được làm tròn tới đồng')
  }
})
