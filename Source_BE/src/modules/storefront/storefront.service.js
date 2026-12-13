// Nghiệp vụ API công khai cho Website khách hàng (Storefront — chưa cần đăng nhập).
// Nguồn dữ liệu: Stores, DeliveryZones, Categories, Products, ProductOptions, ComboComponents,
// vw_ProductAvailability, vw_DealOffers, OrderItems và hàm fn_ListPrice(..., 'web').
// Tuyệt đối không select hay trả về Products.CostPrice (giá vốn).
import { knex } from '../../db/knex.js'

const LOW = { kg: 3000, count: 5, set: 3 }

const roundThousand = (v) => Math.round(Number(v) / 1000) * 1000

const dealPrice = (price, pct) => roundThousand((Number(price) * (100 - Number(pct))) / 100)

function formatPhonePretty(phone = '') {
  const digits = String(phone).replace(/\D/g, '')
  if (digits.length === 11 && /^02[48]/.test(digits)) return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`
  if (digits.length === 10) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  if (digits.length === 11) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  return phone
}

function computeStockState(product, options, sellableQty) {
  if (product.status === 'paused' || product.status === 'out') return 'out'
  if (product.type === 'combo') {
    if (sellableQty <= 0) return 'out'
    return sellableQty <= LOW.set ? 'low' : 'ok'
  }
  if (product.type === 'cut') {
    const minGrams = options.length ? Math.min(...options.map((o) => o.grams)) : 1
    if (sellableQty < minGrams) return product.deals.some((deal) => deal.qty >= minGrams) ? 'dealOnly' : 'out'
    return sellableQty < LOW.kg ? 'low' : 'ok'
  }
  if (sellableQty < 1) return product.deals.some((deal) => deal.qty >= 1) ? 'dealOnly' : 'out'
  return sellableQty < LOW.count ? 'low' : 'ok'
}

let pendingHome = null

/** Lấy toàn bộ dữ liệu trang chủ Storefront (/): cửa hàng, danh mục, giá tốt, bán chạy, combo, vùng giao */
export function getHomeData() {
  if (!pendingHome) {
    pendingHome = readHomeData().finally(() => {
      pendingHome = null
    })
  }
  return pendingHome
}

async function readHomeData() {
  const storeRow = await knex('Stores')
    .orderBy('StoreId')
    .first(
      'StoreId',
      'StoreCode',
      'StoreName',
      'Address',
      'Phone',
      knex.raw('CONVERT(VARCHAR(5), OpenTime, 108) AS OpenTime'),
      knex.raw('CONVERT(VARCHAR(5), CloseTime, 108) AS CloseTime'),
      'FreeShipFrom',
      'ServiceRadiusKm',
    )
  const zoneRows = await knex('DeliveryZones')
    .where('IsActive', 1)
    .orderBy('ZoneId')
    .select('ZoneId', 'ZoneCode', 'ZoneName', 'Fee', 'EtaText')
  const categoryRows = await knex('Categories')
    .where('IsActive', 1)
    .orderBy('SortOrder')
    .orderBy('CategoryId')
    .select('CategoryId', 'ParentId', 'CategoryCode', 'CategoryName', 'ImageUrl', 'SortOrder')
  const productRows = await knex('Products as p')
    .join('Categories as c', 'c.CategoryId', 'p.CategoryId')
    .leftJoin('Categories as parent', 'parent.CategoryId', 'c.ParentId')
    .join('StorageTypes as s', 's.StorageTypeId', 'p.StorageTypeId')
    .leftJoin('vw_ProductAvailability as va', 'va.ProductId', 'p.ProductId')
    .whereNot('p.Status', 'paused')
    .orderBy('p.ProductId')
    .select(
      'p.ProductId',
      'p.Sku',
      'p.ProductName',
      'p.ProductType',
      'p.Unit',
      knex.raw("dbo.fn_ListPrice(p.ProductId, NULL, 'web') AS WebPrice"),
      'p.PackWeightGram',
      'p.Serves',
      'p.PrepOptions',
      'p.Origin',
      'p.Description',
      'p.ImageUrl',
      'p.Status',
      knex.raw('COALESCE(parent.CategoryCode, c.CategoryCode) AS RootCategoryCode'),
      's.TypeCode AS StorageCode',
      knex.raw('ISNULL(va.SellableQty, 0) AS SellableQty'),
      knex.raw('ISNULL(va.DealQty, 0) AS DealQty'),
    )
  const optionRows = await knex('ProductOptions as o')
    .where('o.IsActive', 1)
    .orderBy('o.ProductId')
    .orderBy('o.Grams')
    .select(
      'o.OptionId',
      'o.ProductId',
      'o.Grams',
      'o.OptionLabel',
      knex.raw("dbo.fn_ListPrice(o.ProductId, o.OptionId, 'web') AS WebPrice"),
    )
  const comboRows = await knex('ComboComponents as cc')
    .join('Products as comp', 'comp.ProductId', 'cc.ComponentId')
    .select(
      'cc.ComboId',
      'cc.ComponentId',
      'comp.Sku AS ComponentSku',
      'comp.ProductName AS ComponentName',
      'cc.Grams',
      'cc.Qty',
      knex.raw("dbo.fn_ListPrice(comp.ProductId, NULL, 'web') AS ComponentWebPrice"),
    )
  const soldRows = await knex('OrderItems as oi')
    .join('Orders as o', 'o.OrderId', 'oi.OrderId')
    .whereNot('o.Status', 'cancelled')
    .where('oi.IsRemoved', 0)
    .groupBy('oi.ProductId')
    .select('oi.ProductId', knex.raw('SUM(oi.Quantity) AS SoldQty'))
  const dealRows = await knex('vw_DealOffers as d')
    .join('Products as p', 'p.ProductId', 'd.ProductId')
    .whereNot('p.Status', 'paused')
    .select(
      'd.ProductId',
      'd.Sku',
      'd.DealPct',
      'd.DealQty',
      knex.raw('CONVERT(VARCHAR(10), d.NearestExpiry, 23) AS ExpiryDate'),
      knex.raw('DATEDIFF(DAY, CAST(SYSDATETIME() AS DATE), d.NearestExpiry) AS DaysLeft'),
    )

  // Gom options & components & deals theo ProductId
  const optionsByProduct = new Map()
  for (const o of optionRows) {
    const list = optionsByProduct.get(o.ProductId) ?? []
    list.push({
      id: String(o.Grams),
      optionId: o.OptionId,
      label: o.OptionLabel,
      grams: Number(o.Grams),
      price: Number(o.WebPrice),
    })
    optionsByProduct.set(o.ProductId, list)
  }

  const componentsByCombo = new Map()
  for (const c of comboRows) {
    const list = componentsByCombo.get(c.ComboId) ?? []
    list.push({
      productId: c.ComponentId,
      sku: c.ComponentSku,
      name: c.ComponentName,
      grams: c.Grams != null ? Number(c.Grams) : undefined,
      qty: c.Qty != null ? Number(c.Qty) : undefined,
      unitPrice: Number(c.ComponentWebPrice),
    })
    componentsByCombo.set(c.ComboId, list)
  }

  const dealsByProduct = new Map()
  for (const d of dealRows) {
    const list = dealsByProduct.get(d.ProductId) ?? []
    list.push({
      pct: Number(d.DealPct),
      qty: Number(d.DealQty),
      expiry: d.ExpiryDate,
      daysLeft: Number(d.DaysLeft),
    })
    dealsByProduct.set(d.ProductId, list)
  }

  const soldByProduct = new Map(soldRows.map((r) => [r.ProductId, Number(r.SoldQty)]))

  const products = productRows.map((p) => {
    const options = optionsByProduct.get(p.ProductId) ?? []
    const components = componentsByCombo.get(p.ProductId) ?? []
    const sellableQty = Number(p.SellableQty)
    const price = Number(p.WebPrice)
    const fromPrice = p.ProductType === 'cut' && options.length ? Math.min(...options.map((o) => o.price)) : price
    const comboRetail =
      p.ProductType === 'combo' && components.length
        ? roundThousand(
            components.reduce(
              (sum, c) => sum + (c.grams != null ? (c.unitPrice * c.grams) / 1000 : c.unitPrice * (c.qty ?? 1)),
              0,
            ),
          )
        : undefined
    const prodDeals = dealsByProduct.get(p.ProductId) ?? []
    const product = {
      dbId: p.ProductId,
      sku: p.Sku,
      name: p.ProductName,
      category: p.RootCategoryCode,
      type: p.ProductType,
      unit: p.Unit,
      price,
      fromPrice,
      comboRetail,
      packWeight: p.PackWeightGram != null ? Number(p.PackWeightGram) : undefined,
      serves: p.Serves != null ? Number(p.Serves) : undefined,
      storage: p.StorageCode,
      origin: p.Origin ?? '—',
      desc: p.Description ?? undefined,
      imageUrl: p.ImageUrl ?? undefined,
      prep: p.PrepOptions ? p.PrepOptions.split(',').map((s) => s.trim()).filter(Boolean) : [],
      options,
      components: components.map(({ sku: cSku, name: cName, grams, qty }) => ({
        sku: cSku,
        name: cName,
        ...(grams != null ? { grams } : { qty }),
      })),
      status: p.Status,
      sellableQty,
      dealQty: Number(p.DealQty),
      deals: prodDeals,
      soldQty: soldByProduct.get(p.ProductId) ?? 0,
    }
    product.stockState = computeStockState(product, options, sellableQty)
    return product
  })

  const productById = new Map(products.map((p) => [p.dbId, p]))

  // Đếm sản phẩm hiển thị cho 7 danh mục cha
  const countByRootCat = new Map()
  for (const p of products) {
    countByRootCat.set(p.category, (countByRootCat.get(p.category) ?? 0) + 1)
  }

  const categories = categoryRows
    .filter((c) => c.ParentId == null)
    .map((c) => ({
      id: c.CategoryCode,
      name: c.CategoryName,
      imageUrl: c.ImageUrl,
      productCount: countByRootCat.get(c.CategoryCode) ?? 0,
    }))

  // Giá tốt hôm nay: sắp xếp theo hạn gần nhất → % giảm cao nhất
  const deals = dealRows
    .map((d) => {
      const p = productById.get(d.ProductId)
      if (!p) return null
      const pct = Number(d.DealPct)
      return {
        productId: p.dbId,
        sku: p.sku,
        pct,
        qty: Number(d.DealQty),
        expiry: d.ExpiryDate,
        daysLeft: Number(d.DaysLeft),
        basePrice: p.fromPrice,
        dealPrice: dealPrice(p.fromPrice, pct),
        product: p,
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.daysLeft - b.daysLeft || b.pct - a.pct)

  // Bán chạy (top 8 không phải combo): ưu tiên còn hàng (selling, stockState !== 'out') + lượng đã bán cao nhất
  const best = products
    .filter((p) => p.type !== 'combo')
    .sort(
      (a, b) =>
        (a.stockState === 'out' ? 1 : 0) - (b.stockState === 'out' ? 1 : 0) ||
        b.soldQty - a.soldQty ||
        a.dbId - b.dbId,
    )
    .slice(0, 8)

  const combos = products.filter((p) => p.type === 'combo')

  const phoneFormatted = formatPhonePretty(storeRow?.Phone ?? '')
  const store = {
    code: storeRow?.StoreCode ?? 'HL',
    name: storeRow?.StoreName ?? 'FreshMeat Hòa Lạc',
    address: storeRow?.Address ?? '',
    phone: phoneFormatted,
    hotline: phoneFormatted || '0903 000 111',
    hours: storeRow ? `${storeRow.OpenTime} – ${storeRow.CloseTime}` : '06:00 – 20:00',
    zalo: 'zalo.me/freshmeathoalac',
    serviceRadiusKm: Number(storeRow?.ServiceRadiusKm ?? 5),
  }

  const zones = zoneRows.map((z) => ({
    id: z.ZoneCode.toLowerCase(),
    zoneId: z.ZoneId,
    code: z.ZoneCode,
    name: z.ZoneName,
    fee: Number(z.Fee),
    eta: z.EtaText ?? '45–60 phút',
  }))

  return {
    store,
    freeShipFrom: Number(storeRow?.FreeShipFrom ?? 500000),
    categories,
    deals,
    best,
    combos,
    zones,
  }
}
