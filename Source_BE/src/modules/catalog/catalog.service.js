import { knex } from '../../db/knex.js'
import { HttpError } from '../../utils/httpError.js'
import { dealOptionPrice, dealPrice } from '../../utils/price.js'
import { PREP_OPTIONS } from '../../utils/prep.js'

const number = (value) => Number(value ?? 0)

// Queries only project public columns. Stock, tiers and web prices are resolved by SQL.
async function readSnapshot(db) {
  const [clock, categoryRows, storageRows, productRows, optionRows, componentRows, offerRows, stores] = [
    await db.raw("SELECT CONVERT(varchar(33), SYSDATETIMEOFFSET(), 127) AS asOf"),
    await db('Categories').select('CategoryId', 'ParentId', 'CategoryCode', 'CategoryName', 'ImageUrl', 'SortOrder', 'IsActive'),
    await db('StorageTypes').select('StorageTypeId', 'TypeCode', 'TypeName', 'TempRange', 'Guide', 'ShelfLifeDays'),
    await db('Products as p').join('vw_ProductAvailability as a', 'a.ProductId', 'p.ProductId')
      .whereNot('p.Status', 'paused').select(
        'p.ProductId', 'p.Sku', 'p.ProductName', 'p.CategoryId', 'p.StorageTypeId', 'p.ProductType', 'p.Unit',
        'p.BasePrice', 'p.PackWeightGram', 'p.Serves', 'p.Origin', 'p.Description', 'p.ImageUrl', 'p.Status',
        'a.SellableQty', db.raw("dbo.fn_ListPrice(p.ProductId, NULL, 'web') AS WebPrice"),
      ),
    await db('ProductOptions as o').where('o.IsActive', true).select(
      'o.OptionId', 'o.ProductId', 'o.Grams', 'o.OptionLabel',
      db.raw("dbo.fn_ListPrice(o.ProductId, o.OptionId, 'web') AS WebPrice"),
    ).orderBy('o.Grams'),
    await db('ComboComponents').select('ComboId', 'ComponentId', 'Grams', 'Qty'),
    await db('vw_DealOffers').select('ProductId', 'DealPct', 'DealQty',
      db.raw('CONVERT(char(10), NearestExpiry, 23) AS Expiry'),
      db.raw('DATEDIFF(DAY, CAST(SYSDATETIME() AS date), NearestExpiry) AS DaysLeft')),
    await db('Stores').orderBy('StoreId').limit(1).select('StoreName', 'Address', 'Phone', 'OpenTime', 'CloseTime'),
  ]
  return assembleCatalog({ asOf: clock[0].asOf, categoryRows, storageRows, productRows, optionRows, componentRows, offerRows, store: stores[0] })
}

// Share simultaneous public reads; discard immediately on completion, including failures.
// This avoids opening eight SQL connections per browser refresh/filter request.
let pendingRead
export function readCatalog(db = knex) {
  if (db !== knex) return readSnapshot(db)
  if (!pendingRead) pendingRead = readSnapshot(db).finally(() => { pendingRead = null })
  return pendingRead
}

// Separate mapping from I/O so stock units, parent categories and offer eligibility can be tested.
export function assembleCatalog({ asOf, categoryRows, storageRows, productRows, optionRows, componentRows, offerRows, store }) {
  const categoryById = new Map(categoryRows.map((row) => [row.CategoryId, row]))
  const rootOf = (row) => row.ParentId ? categoryById.get(row.ParentId) : row
  const activeCategory = (row) => row?.IsActive && rootOf(row)?.IsActive
  const categories = categoryRows.filter((row) => !row.ParentId && row.IsActive)
    .sort((a, b) => a.SortOrder - b.SortOrder || a.CategoryId - b.CategoryId)
    .map((row) => ({ id: row.CategoryId, code: row.CategoryCode, name: row.CategoryName, imageUrl: row.ImageUrl ?? null }))
  const storageTypes = storageRows.map((row) => ({
    id: row.TypeCode, name: row.TypeName, temp: row.TempRange, guide: row.Guide, shelfLifeDays: row.ShelfLifeDays,
  }))
  const storageById = new Map(storageRows.map((row) => [row.StorageTypeId, row.TypeCode]))
  const products = productRows.filter((row) => row.Status !== 'paused' && activeCategory(categoryById.get(row.CategoryId)))
    .map((row) => ({
      id: row.ProductId, sku: row.Sku, name: row.ProductName,
      category: rootOf(categoryById.get(row.CategoryId)).CategoryCode,
      type: row.ProductType, unit: row.Unit, price: number(row.WebPrice), status: row.Status,
      packWeight: row.PackWeightGram, serves: row.Serves, prep: row.ProductType === 'cut' ? PREP_OPTIONS : [],
      storage: storageById.get(row.StorageTypeId), origin: row.Origin, description: row.Description, imageUrl: row.ImageUrl,
      options: optionRows.filter((o) => o.ProductId === row.ProductId).map((o) => ({ id: o.OptionId, grams: o.Grams, label: o.OptionLabel, price: number(o.WebPrice) })),
      components: componentRows.filter((c) => c.ComboId === row.ProductId).map((c) => ({ productId: c.ComponentId, ...(c.Grams != null ? { grams: c.Grams } : { qty: c.Qty }) })),
    }))
  const productById = new Map(products.map((p) => [p.id, p]))
  const regular = Object.fromEntries(productRows.filter((r) => productById.has(r.ProductId)).map((r) => [r.ProductId, number(r.SellableQty)]))
  const deals = offerRows.flatMap((row) => {
    const p = productById.get(row.ProductId)
    const qty = number(row.DealQty)
    if (!p || p.status !== 'selling' || p.type === 'combo' || qty <= 0 || row.DaysLeft < 0) return []
    const options = p.options.filter((o) => o.grams <= qty).sort((a, b) => a.price - b.price || a.grams - b.grams)
    if (p.type === 'cut' && !options.length) return []
    const option = options[0]
    const base = p.type === 'cut' ? option.price : p.price
    return [{ productId: p.id, pct: row.DealPct, qty, expiry: row.Expiry, daysLeft: row.DaysLeft,
      stockUnit: p.type === 'cut' ? 'gram' : 'count',
      price: { base, sale: p.type === 'cut' ? dealOptionPrice(p.price, option.grams, row.DealPct) : dealPrice(p.price, row.DealPct), optionId: p.type === 'cut' ? option.id : null,
        label: p.type === 'cut' ? option.label : `${p.unit}${p.packWeight ? ` ${p.packWeight}g` : ''}` },
    }]
  }).sort((a, b) => a.daysLeft - b.daysLeft || b.pct - a.pct || a.productId - b.productId)
  return { asOf, categories, storageTypes, products, regular, deals,
    store: store ? { name: store.StoreName, address: store.Address, phone: store.Phone } : null }
}

export function selectDeals(catalog, { dm } = {}) {
  const productById = new Map(catalog.products.map((p) => [p.id, p]))
  const categories = catalog.categories.map((c) => ({ ...c,
    offerCount: catalog.deals.filter((d) => productById.get(d.productId).category === c.code).length,
  })).filter((c) => c.offerCount > 0)
  const offers = catalog.deals.filter((d) => !dm || productById.get(d.productId).category === dm)
    .map((d) => {
      const p = productById.get(d.productId)
      return { ...d, sku: p.sku, name: p.name, type: p.type, unit: p.unit, packWeightGram: p.packWeight,
        categoryCode: p.category, imageUrl: p.imageUrl }
    })
  return { asOf: catalog.asOf, categories, offers, total: catalog.deals.length }
}

export async function getDealOffers(query) {
  return selectDeals(await readCatalog(), query)
}

export async function getProduct(id) {
  const catalog = await readCatalog()
  const product = catalog.products.find((p) => p.id === id)
  if (!product) throw new HttpError(404, 'Không tìm thấy sản phẩm hoặc sản phẩm đã ngừng bán')
  return { asOf: catalog.asOf, product, deals: catalog.deals.filter((d) => d.productId === id), regularQty: catalog.regular[id] ?? 0 }
}
