// Nghiệp vụ giỏ hàng: tính tiền từng dòng (giá thường / giá tốt) và đối chiếu tồn kho. Chỉ đọc, không giữ chỗ tồn.
// Quy tắc GIỐNG sp_Order_Place để bước đặt hàng không lệch:
//   - giá niêm yết = dbo.fn_ListPrice(kênh web); giá tốt = dbo.fn_DealPrice (utils/price.js tính lại cùng công thức:
//     hàng cắt dùng giá / 100g và chỉ làm tròn tới đồng ở cuối; hàng khác vẫn làm tròn 500đ)
//   - tồn lấy từ dbo.vw_BatchStatus: dòng thường chỉ lấy lô 'regular' (DealPct 0), dòng giá tốt chỉ lấy lô 'deal' đúng mức pct
//   - thịt cắt trừ theo gram (quy cách × số lượng), hàng đóng sẵn trừ theo cái, combo bung thành phần (không bán giá tốt)
//   - các dòng cùng nguồn tồn trong giỏ cộng dồn nhu cầu
// quoteCart() cũng dùng lại được ở bước Thanh toán để kiểm tra trước khi gọi sp_Order_Place.
import { knex } from '../../db/knex.js'
import { dealOptionPrice, dealPrice } from '../../utils/price.js'

const MAX_QTY = 99

const pad = (n) => String(n).padStart(2, '0')
const toDateStr = (d) => {
  if (!d) return null
  if (typeof d === 'string') return d.slice(0, 10)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const stockKey = (productId, pct) => `${productId}@${pct}`

/** Lượng tồn mà MỘT đơn vị của dòng sẽ lấy: [{ productId, pct, amount }] */
function perUnitUsage(line) {
  if (line.product.ProductType === 'cut') return [{ productId: line.product.ProductId, pct: line.dealPct, amount: line.option.Grams }]
  if (line.product.ProductType === 'combo') return line.components.map((c) => ({ productId: c.ComponentId, pct: 0, amount: c.Grams ?? c.Qty }))
  return [{ productId: line.product.ProductId, pct: line.dealPct, amount: 1 }]
}

export async function quoteCart(inputLines) {
  const store = await knex('Stores').where('Status', 'active').orderBy('StoreId').first('FreeShipFrom')
  const freeShipFrom = Number(store?.FreeShipFrom ?? 0)

  if (!inputLines.length) {
    return {
      lines: [],
      totals: { subtotal: 0, saving: 0, freeShipFrom, freeShipGap: freeShipFrom, itemCount: 0 },
      shortages: [],
      canCheckout: false,
    }
  }

  // ---- 1. tra cứu sản phẩm (theo ProductId hoặc Sku), quy cách, thành phần combo ----
  const skus = [...new Set(inputLines.map((l) => l.sku).filter(Boolean))]
  const pids = [...new Set(inputLines.map((l) => l.productId).filter(Boolean))]

  const prodQuery = knex('Products').select('ProductId', 'Sku', 'ProductName', 'ProductType', 'Unit', 'Status')
  if (skus.length && pids.length) prodQuery.whereIn('Sku', skus).orWhereIn('ProductId', pids)
  else if (skus.length) prodQuery.whereIn('Sku', skus)
  else prodQuery.whereIn('ProductId', pids)

  const products = await prodQuery
  const bySku = new Map(products.map((p) => [p.Sku, p]))
  const byId = new Map(products.map((p) => [p.ProductId, p]))
  const productIds = products.map((p) => p.ProductId)

  const [options, comboRows] = productIds.length
    ? await Promise.all([
        knex('ProductOptions').whereIn('ProductId', productIds).where('IsActive', 1).select('OptionId', 'ProductId', 'Grams', 'OptionLabel'),
        knex('ComboComponents').whereIn('ComboId', productIds).select('ComboId', 'ComponentId', 'Grams', 'Qty'),
      ])
    : [[], []]

  const resolveOption = (pid, { optionId, grams }) => {
    if (optionId) {
      const byOptId = options.find((o) => o.ProductId === pid && o.OptionId === optionId)
      if (byOptId) return byOptId
    }
    if (grams) {
      const byGrams = options.find((o) => o.ProductId === pid && o.Grams === grams)
      if (byGrams) return byGrams
    }
    return undefined
  }
  const componentsOf = (comboId) => comboRows.filter((c) => c.ComboId === comboId)

  // ---- 2. xác định từng dòng hợp lệ hay không ----
  const lines = inputLines.map((l, i) => {
    const base = { key: l.key || `L${i + 1}`, input: l, dealPct: l.dealPct ?? 0, qty: l.qty }
    const product = (l.productId ? byId.get(l.productId) : undefined) ?? (l.sku ? bySku.get(l.sku) : undefined)
    if (!product) return { ...base, error: 'Sản phẩm không còn trong danh mục — vui lòng xóa khỏi giỏ.' }
    if (product.Status === 'paused') return { ...base, product, error: 'Sản phẩm này hiện không bán — vui lòng xóa khỏi giỏ.' }
    if (product.ProductType === 'combo' && base.dealPct > 0) return { ...base, product, error: 'Set / combo không bán theo giá tốt — vui lòng xóa dòng này.' }
    let option = null
    if (product.ProductType === 'cut') {
      option = resolveOption(product.ProductId, l)
      if (!option) return { ...base, product, error: 'Quy cách đã chọn không còn bán — vui lòng chọn lại.' }
    }
    const components = product.ProductType === 'combo' ? componentsOf(product.ProductId) : []
    return { ...base, product, option, components }
  })
  const valid = lines.filter((l) => !l.error)

  // ---- 3. giá niêm yết (fn_ListPrice) ----
  // Thêm giá / 100g chưa giảm cho dòng giá tốt của hàng cắt.
  const priceKeys = [
    ...new Set([
      ...valid.map((l) => `${l.product.ProductId}:${l.option?.OptionId ?? ''}`),
      ...valid.filter((l) => l.option && l.dealPct).map((l) => `${l.product.ProductId}:`),
    ]),
  ]
  const priceMap = new Map()
  await Promise.all(
    priceKeys.map(async (k) => {
      const [pid, oid] = k.split(':')
      const rows = await knex.raw('SELECT dbo.fn_ListPrice(CAST(? AS INT), CAST(? AS INT), ?) AS price', [Number(pid), oid ? Number(oid) : null, 'web'])
      priceMap.set(k, Number(rows[0]?.price ?? 0))
    }),
  )

  // ---- 4. tồn kho (lô thường / lô giá tốt) ----
  const stockIds = new Set()
  for (const l of valid) for (const u of perUnitUsage(l)) stockIds.add(u.productId)
  const availRows = stockIds.size
    ? await knex('vw_BatchStatus')
        .whereIn('BatchState', ['regular', 'deal'])
        .whereIn('ProductId', [...stockIds])
        .groupBy('ProductId', 'DealPct')
        .select('ProductId', 'DealPct', knex.raw('SUM(RemainingQty) AS qty'), knex.raw('MIN(ExpiryDate) AS nearestExpiry'), knex.raw('MIN(DaysLeft) AS daysLeft'))
    : []
  const avail = new Map(availRows.map((r) => [stockKey(r.ProductId, Number(r.DealPct)), r]))
  const have = (productId, pct) => Number(avail.get(stockKey(productId, pct))?.qty ?? 0)

  // nhu cầu cộng dồn toàn giỏ (dòng hết hàng / không bán không tính)
  const used = new Map()
  const counted = valid.filter((l) => l.product.Status !== 'out')
  for (const l of counted) {
    for (const u of perUnitUsage(l)) {
      const k = stockKey(u.productId, u.pct)
      used.set(k, (used.get(k) ?? 0) + u.amount * l.qty)
    }
  }

  // ---- 5. kết quả từng dòng ----
  let subtotal = 0
  let saving = 0
  const out = lines.map((l) => {
    const res = {
      key: l.key,
      productId: l.product?.ProductId ?? l.input.productId ?? null,
      sku: l.product?.Sku ?? l.input.sku ?? null,
      productName: l.product?.ProductName ?? null,
      productType: l.product?.ProductType ?? null,
      unit: l.product?.Unit ?? null,
      optionId: l.option?.OptionId ?? null,
      optionLabel: l.option?.OptionLabel ?? null,
      qty: l.qty,
      dealPct: l.dealPct || null,
      dealExpiry: null,
      dealDaysLeft: null,
      basePrice: 0,
      unitPrice: 0,
      lineAmount: 0,
      lineBaseAmount: 0,
      maxQty: 0,
      status: 'unavailable',
      message: l.error ?? null,
    }
    if (l.error) return res

    const listPrice = priceMap.get(`${l.product.ProductId}:${l.option?.OptionId ?? ''}`) ?? 0
    // cùng quy tắc với sp_Order_Place (dbo.fn_DealPrice)
    const unitPrice = l.dealPct
      ? l.option
        ? dealOptionPrice(priceMap.get(`${l.product.ProductId}:`) ?? 0, l.option.Grams, l.dealPct)
        : dealPrice(listPrice, l.dealPct)
      : listPrice
    res.basePrice = listPrice
    res.unitPrice = unitPrice
    res.lineAmount = unitPrice * l.qty
    res.lineBaseAmount = listPrice * l.qty
    subtotal += res.lineAmount
    saving += res.lineBaseAmount - res.lineAmount

    if (l.dealPct) {
      const info = avail.get(stockKey(l.product.ProductId, l.dealPct))
      res.dealExpiry = toDateStr(info?.nearestExpiry)
      res.dealDaysLeft = info ? Number(info.daysLeft) : null
    }

    // số lượng tối đa của dòng = min trên từng nguồn tồn (đã trừ phần các dòng khác trong giỏ dùng)
    let max = MAX_QTY
    if (l.product.Status === 'out') max = 0
    else {
      for (const u of perUnitUsage(l)) {
        const k = stockKey(u.productId, u.pct)
        const usedByOthers = (used.get(k) ?? 0) - u.amount * l.qty
        max = Math.min(max, Math.floor(Math.max(0, have(u.productId, u.pct) - usedByOthers) / (u.amount || 1)))
      }
    }
    res.maxQty = max

    if (l.qty <= max) {
      res.status = 'ok'
    } else if (max <= 0) {
      const dealGone = l.dealPct > 0 && have(l.product.ProductId, l.dealPct) === 0
      res.status = dealGone ? 'deal_gone' : 'out'
      res.message = dealGone
        ? `Suất giá tốt −${l.dealPct}% đã hết hoặc đã đổi mức giảm — vui lòng xóa dòng này hoặc chọn lại.`
        : 'Sản phẩm này hiện đã hết — vui lòng xóa khỏi giỏ.'
    } else {
      res.status = 'over'
      res.message = `Chỉ còn đủ cho ${max} — vui lòng giảm số lượng.`
    }
    return res
  })

  const shortages = out
    .filter((l) => l.status !== 'ok')
    .map((l) => ({ key: l.key, sku: l.sku, productName: l.productName, dealPct: l.dealPct, status: l.status, maxQty: l.maxQty }))

  return {
    lines: out,
    totals: {
      subtotal,
      saving,
      freeShipFrom,
      freeShipGap: Math.max(0, freeShipFrom - subtotal),
      itemCount: out.reduce((s, l) => s + l.qty, 0),
    },
    shortages,
    canCheckout: out.length > 0 && shortages.length === 0,
  }
}
