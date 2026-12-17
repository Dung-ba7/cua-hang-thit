import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import { createApp } from '../src/app.js'
import { knex } from '../src/db/knex.js'
import { dealOptionPrice, dealPrice } from '../src/utils/price.js'

let server
let baseUrl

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

async function postQuote(body, expectedStatus = 200) {
  const res = await fetch(`${baseUrl}/api/storefront/cart/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  assert.equal(res.status, expectedStatus)
  return res.json()
}

test('1. Giỏ hàng rỗng trả về tạm tính = 0 và chặn canCheckout = false', async () => {
  const data = await postQuote({ lines: [] })
  assert.deepEqual(data.lines, [])
  assert.equal(data.totals.subtotal, 0)
  assert.equal(data.totals.saving, 0)
  assert.equal(data.totals.itemCount, 0)
  assert.ok(data.totals.freeShipFrom > 0)
  assert.equal(data.totals.freeShipGap, data.totals.freeShipFrom)
  assert.equal(data.canCheckout, false)
})

test('2. Tính tiền dòng giá thường & giá tốt, cập nhật tạm tính khi đổi số lượng (hỗ trợ cả productId/optionId và sku/grams)', async () => {
  // Tìm 1 sản phẩm đóng sẵn còn tồn thường và 1 suất giá tốt đang mở trong DB
  const packAvail = await knex('vw_ProductAvailability')
    .where({ ProductType: 'pack', Status: 'selling' })
    .where('SellableQty', '>=', 3)
    .first()
  assert.ok(packAvail, 'Cần ít nhất 1 sản phẩm đóng sẵn còn tồn >= 3 để test')

  const dealOffer = await knex('vw_DealOffers as d')
    .join('Products as p', 'p.ProductId', 'd.ProductId')
    .where('p.Status', 'selling')
    .orderBy('d.DealQty', 'desc')
    .first('d.ProductId', 'd.Sku', 'd.ProductType', 'd.DealPct', 'd.DealQty')
  assert.ok(dealOffer, 'Cần ít nhất 1 suất giá tốt còn hàng trong DB để test')

  let dealOption = null
  if (dealOffer.ProductType === 'cut') {
    dealOption = await knex('ProductOptions')
      .where({ ProductId: dealOffer.ProductId, IsActive: 1 })
      .orderBy('Grams', 'asc')
      .first()
    assert.ok(dealOption && dealOffer.DealQty >= dealOption.Grams)
  }

  // Lần 1: qty = 1 cho từng dòng (1 dòng truyền bằng productId/optionId số, 1 dòng truyền bằng sku)
  const q1 = await postQuote({
    lines: [
      { key: 'reg', productId: packAvail.ProductId, qty: 1 },
      {
        key: 'deal',
        sku: dealOffer.Sku,
        grams: dealOption ? dealOption.Grams : null,
        qty: 1,
        dealPct: Number(dealOffer.DealPct),
      },
    ],
  })

  assert.equal(q1.canCheckout, true)
  const reg1 = q1.lines.find((l) => l.key === 'reg')
  const deal1 = q1.lines.find((l) => l.key === 'deal')
  assert.equal(reg1.status, 'ok')
  assert.equal(deal1.status, 'ok')
  assert.equal(reg1.unitPrice, reg1.basePrice)

  // dbo.fn_DealPrice: hàng cắt dùng giá / 100g chưa giảm; hàng đóng sẵn giảm trên giá bán.
  const pricePer100g = dealOption
    ? Number((await knex.raw("SELECT dbo.fn_ListPrice(CAST(? AS INT), NULL, 'web') AS price", [dealOffer.ProductId]))[0].price)
    : null
  const expectedDealUnit = dealOption
    ? dealOptionPrice(pricePer100g, dealOption.Grams, Number(dealOffer.DealPct))
    : dealPrice(deal1.basePrice, Number(dealOffer.DealPct))
  assert.equal(deal1.unitPrice, expectedDealUnit)
  assert.equal(q1.totals.subtotal, reg1.unitPrice + deal1.unitPrice)
  assert.equal(q1.totals.saving, deal1.basePrice - deal1.unitPrice)

  // Lần 2: Tăng số lượng dòng giá thường từ 1 -> 3 => tạm tính cập nhật đúng
  const q2 = await postQuote({
    lines: [
      { key: 'reg', productId: packAvail.ProductId, qty: 3 },
      {
        key: 'deal',
        productId: dealOffer.ProductId,
        optionId: dealOption ? dealOption.OptionId : null,
        qty: 1,
        dealPct: Number(dealOffer.DealPct),
      },
    ],
  })
  assert.equal(q2.canCheckout, true)
  assert.equal(q2.totals.itemCount, 4)
  assert.equal(q2.totals.subtotal, reg1.unitPrice * 3 + deal1.unitPrice)
})

test('3. Đối chiếu tồn kho & chặn đặt hàng (status = over, canCheckout = false) khi vượt khả năng cung ứng', async () => {
  const packAvail = await knex('vw_ProductAvailability')
    .where({ ProductType: 'pack', Status: 'selling' })
    .where('SellableQty', '>', 0)
    .where('SellableQty', '<', 90)
    .first()
  assert.ok(packAvail)

  const maxAllowed = Number(packAvail.SellableQty)
  const overRes = await postQuote({
    lines: [{ key: 'overLine', sku: packAvail.Sku, qty: maxAllowed + 1 }],
  })

  assert.equal(overRes.canCheckout, false)
  assert.equal(overRes.lines[0].status, 'over')
  assert.equal(overRes.lines[0].maxQty, maxAllowed)
  assert.equal(overRes.shortages.length, 1)
  assert.match(overRes.lines[0].message, /giảm số lượng/i)
})

test('4. Cộng dồn tồn kho dùng chung giữa nhiều dòng (Combo + thành phần lẻ hoặc 2 quy cách cùng sản phẩm)', async () => {
  let targetProductId = null
  let poolQty = 0
  let dealPct = null

  const cutRegular = await knex('vw_ProductAvailability')
    .where({ ProductType: 'cut', Status: 'selling' })
    .where('SellableQty', '>=', 1000)
    .first()

  if (cutRegular) {
    targetProductId = cutRegular.ProductId
    poolQty = Number(cutRegular.SellableQty)
  } else {
    const cutDeal = await knex('vw_DealOffers as d')
      .join('Products as p', 'p.ProductId', 'd.ProductId')
      .where({ 'p.ProductType': 'cut', 'p.Status': 'selling' })
      .where('d.DealQty', '>=', 1000)
      .first('d.ProductId', 'd.DealPct', 'd.DealQty')
    assert.ok(cutDeal)
    targetProductId = cutDeal.ProductId
    poolQty = Number(cutDeal.DealQty)
    dealPct = Number(cutDeal.DealPct)
  }

  const opts = await knex('ProductOptions')
    .where({ ProductId: targetProductId, IsActive: 1 })
    .orderBy('Grams', 'desc')
  assert.ok(opts.length >= 1)

  const bigOpt = opts[0]
  const smallOpt = opts[opts.length - 1]
  const maxBig = Math.floor(poolQty / Number(bigOpt.Grams))
  const dealField = dealPct ? { dealPct } : {}

  // Dòng 1 lấy kịch trần tồn theo quy cách lớn, dòng 2 lấy thêm 2 phần quy cách nhỏ => tổng vượt nguồn tồn chung
  const shared = await postQuote({
    lines: [
      { key: 'l1', productId: targetProductId, optionId: bigOpt.OptionId, qty: maxBig, ...dealField },
      { key: 'l2', productId: targetProductId, optionId: smallOpt.OptionId, qty: 2, ...dealField },
    ],
  })

  const totalNeed = maxBig * Number(bigOpt.Grams) + 2 * Number(smallOpt.Grams)
  if (totalNeed > poolQty) {
    assert.equal(shared.canCheckout, false)
    assert.ok(shared.shortages.length >= 1)
  }
})

test('5. Chặn đầy đủ các dòng hết hàng (out), ngừng bán (paused), hết suất giá tốt (deal_gone), sai dữ liệu (400)', async () => {
  const res = await postQuote({
    lines: [
      { key: 'outProd', sku: 'BO-GAU', grams: 500, qty: 1 },
      { key: 'pausedProd', sku: 'NT-LONG', grams: 300, qty: 1 },
      { key: 'unknownSku', sku: 'SKU-KHONG-TON-TAI', qty: 1 },
      { key: 'badGrams', sku: 'HEO-BACHI', grams: 777, qty: 1 },
      { key: 'comboDeal', sku: 'SET-LAUBO2', qty: 1, dealPct: 20 },
      { key: 'dealGone', sku: 'HEO-BACHI', grams: 500, qty: 1, dealPct: 89 },
    ],
  })

  assert.equal(res.canCheckout, false)
  const byKey = Object.fromEntries(res.lines.map((l) => [l.key, l]))
  assert.equal(byKey.outProd.status, 'out')
  assert.equal(byKey.pausedProd.status, 'unavailable')
  assert.equal(byKey.unknownSku.status, 'unavailable')
  assert.equal(byKey.badGrams.status, 'unavailable')
  assert.equal(byKey.comboDeal.status, 'unavailable')
  assert.equal(byKey.dealGone.status, 'deal_gone')

  // Kiểm tra lỗi dữ liệu đầu vào (Zod 400)
  const errQty = await postQuote({ lines: [{ sku: 'HEO-BACHI', grams: 500, qty: 100 }] }, 400)
  assert.equal(errQty.code, 400)

  const errMissingId = await postQuote({ lines: [{ qty: 1 }] }, 400)
  assert.equal(errMissingId.code, 400)
})

test('6. API quote chỉ đọc (SELECT), không giữ chỗ hay làm thay đổi StockBatches', async () => {
  const beforeBatches = await knex('StockBatches').select('BatchId', 'RemainingQty').orderBy('BatchId')
  const sqlStatements = []
  const onQuery = ({ sql }) => sqlStatements.push(sql)
  knex.on('query', onQuery)
  try {
    await postQuote({
      lines: [{ key: 'checkReadOnly', sku: 'HEO-BACHI', grams: 500, qty: 1 }],
    })
  } finally {
    knex.off('query', onQuery)
  }

  assert.ok(sqlStatements.length > 0)
  assert.ok(
    sqlStatements.every((s) => /^\s*select\b/i.test(s)),
    'Mọi truy vấn của giỏ hàng phải là SELECT (chỉ đọc)',
  )
  const afterBatches = await knex('StockBatches').select('BatchId', 'RemainingQty').orderBy('BatchId')
  assert.deepEqual(afterBatches, beforeBatches)
})

test('7. Tích hợp xuyên suốt: lấy sản phẩm từ /api/shop/catalog rồi gửi sang /api/storefront/cart/quote', async () => {
  const catRes = await fetch(`${baseUrl}/api/shop/catalog`)
  assert.equal(catRes.status, 200)
  const cat = await catRes.json()
  assert.ok(Array.isArray(cat.products) && cat.products.length > 0)

  const cut = cat.products.find((p) => p.type === 'cut' && p.status === 'selling' && p.options?.length > 0)
  const combo = cat.products.find((p) => p.type === 'combo' && p.status === 'selling')
  assert.ok(cut && combo)

  const quote = await postQuote({
    lines: [
      { key: 'shop-cut', productId: Number(cut.id), optionId: Number(cut.options[0].id), qty: 1 },
      { key: 'shop-combo', productId: Number(combo.id), qty: 1 },
    ],
  })

  assert.equal(quote.lines.length, 2)
  assert.equal(quote.lines[0].sku, cut.sku)
  assert.equal(quote.lines[0].unitPrice, cut.options[0].price)
  assert.equal(quote.lines[1].sku, combo.sku)
  assert.equal(quote.lines[1].unitPrice, combo.price)
})

