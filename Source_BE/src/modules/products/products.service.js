// Nghiệp vụ sản phẩm: thịt cắt theo quy cách (cut), hàng đóng sẵn (pack), set / combo (combo).
// Giá vốn chỉ trả cho Chủ tiệm (quyền cost.view). Tồn lấy từ vw_ProductAvailability.
import { knex } from '../../db/knex.js'
import { HttpError } from '../../utils/httpError.js'
import { tiersFromRow, tiersToColumns } from '../../utils/tiers.js'
import { PACK_UNITS } from './products.schema.js'

export const canSeeCost = (user) => user?.role === 'owner'

const baseQuery = (db = knex) =>
  db('Products as p')
    .join('Categories as c', 'c.CategoryId', 'p.CategoryId')
    .join('StorageTypes as s', 's.StorageTypeId', 'p.StorageTypeId')
    .leftJoin('vw_ProductAvailability as a', 'a.ProductId', 'p.ProductId')
    .select('p.*', 'c.ParentId as CategoryParentId', 's.TypeCode', 'a.SellableQty', 'a.DealQty', 'a.ExpiredQty')

function toDto(r, { options = [], components = [] }, showCost) {
  return {
    id: r.ProductId,
    sku: r.Sku,
    name: r.ProductName,
    categoryId: r.CategoryId,
    rootCategoryId: r.CategoryParentId ?? r.CategoryId, // danh mục gốc (sản phẩm có thể gán vào danh mục con)
    storageTypeId: r.StorageTypeId,
    storageCode: r.TypeCode,
    type: r.ProductType,
    unit: r.Unit,
    price: Number(r.BasePrice), // thịt cắt: giá tham chiếu / kg
    ...(showCost ? { cost: r.CostPrice == null ? null : Number(r.CostPrice) } : {}),
    packWeight: r.PackWeightGram,
    serves: r.Serves,
    prep: r.PrepOptions ? r.PrepOptions.split(',').map((s) => s.trim()).filter(Boolean) : [],
    origin: r.Origin,
    description: r.Description,
    imageUrl: r.ImageUrl,
    status: r.Status,
    clearance: { mode: r.ClearanceMode, tiers: tiersFromRow(r, 'ClrTier') },
    createdAt: r.CreatedAt,
    options: options.map((o) => ({ id: o.OptionId, grams: o.Grams, label: o.OptionLabel, price: Number(o.Price), active: o.IsActive })),
    components: components.map((c) => ({ productId: c.ComponentId, grams: c.Grams, qty: c.Qty })),
    // thịt cắt: gram; đóng sẵn: cái; combo: số set còn ghép được (chỉ từ hàng giá thường)
    stock: { sellable: r.SellableQty ?? 0, deal: r.DealQty ?? 0, expired: r.ExpiredQty ?? 0 },
  }
}

async function withChildren(rows, showCost, db = knex) {
  const ids = rows.map((r) => r.ProductId)
  if (!ids.length) return []
  const [options, components] = await Promise.all([
    db('ProductOptions').whereIn('ProductId', ids).orderBy('Grams'),
    db('ComboComponents').whereIn('ComboId', ids).select('ComboId', 'ComponentId', 'Grams', 'Qty'),
  ])
  const optionsByProduct = new Map()
  const componentsByCombo = new Map()
  for (const option of options) {
    const list = optionsByProduct.get(option.ProductId) ?? []
    list.push(option)
    optionsByProduct.set(option.ProductId, list)
  }
  for (const component of components) {
    const list = componentsByCombo.get(component.ComboId) ?? []
    list.push(component)
    componentsByCombo.set(component.ComboId, list)
  }
  return rows.map((r) =>
    toDto(
      r,
      {
        options: optionsByProduct.get(r.ProductId) ?? [],
        components: componentsByCombo.get(r.ProductId) ?? [],
      },
      showCost,
    ),
  )
}

export async function listProducts(filters, user) {
  const q = baseQuery().orderBy('p.ProductId')
  if (filters.q) q.where((w) => w.where('p.ProductName', 'like', `%${filters.q}%`).orWhere('p.Sku', 'like', `%${filters.q}%`))
  if (filters.categoryId) q.where((w) => w.where('p.CategoryId', filters.categoryId).orWhere('c.ParentId', filters.categoryId))
  if (filters.storageTypeId) q.where('p.StorageTypeId', filters.storageTypeId)
  if (filters.type) q.where('p.ProductType', filters.type)
  if (filters.status) q.where('p.Status', filters.status)
  return withChildren(await q, canSeeCost(user))
}

/** key = mã số sản phẩm hoặc SKU */
async function findRow(key, trx = knex, { lock = false } = {}) {
  const q = trx('Products')
  if (/^\d+$/.test(String(key))) q.where({ ProductId: Number(key) })
  else q.where({ Sku: String(key).toUpperCase() })
  if (lock) q.forUpdate()
  const row = await q.first()
  if (!row) throw new HttpError(404, 'Không tìm thấy sản phẩm')
  return row
}

export async function getProduct(key, user) {
  const { ProductId } = await findRow(key)
  const [dto] = await withChildren(await baseQuery().where('p.ProductId', ProductId), canSeeCost(user))
  return dto
}

/* ---------------- kiểm tra theo loại ---------------- */

function checkShape(type, d) {
  const bad = (msg) => {
    throw new HttpError(400, msg)
  }
  if (type === 'cut') {
    if (d.unit !== 'kg') bad('Thịt cắt tính theo kg')
    if (!d.options.length) bad('Thịt cắt cần ít nhất 1 quy cách')
    if (!d.options.some((o) => o.active !== false)) bad('Cần ít nhất 1 quy cách đang bán')
    const grams = d.options.map((o) => o.grams)
    if (new Set(grams).size !== grams.length) bad('Hai quy cách trùng trọng lượng')
    if (d.components.length) bad('Chỉ set / combo mới có thành phần')
  } else if (type === 'pack') {
    if (!PACK_UNITS.includes(d.unit)) bad('Hàng đóng sẵn tính theo khay, gói hoặc phần')
    if (d.options.length) bad('Chỉ thịt cắt mới có quy cách')
    if (d.components.length) bad('Chỉ set / combo mới có thành phần')
  } else {
    if (d.unit !== 'set') bad('Set / combo tính theo set')
    if (d.options.length) bad('Chỉ thịt cắt mới có quy cách')
    if (!d.components.length) bad('Set / combo cần ít nhất 1 thành phần')
    if (d.clearance.mode !== 'default') bad('Set / combo không áp giảm giá cận hạn riêng')
  }
  if (d.clearance.mode === 'custom' && !d.clearance.tiers.length) bad('Thêm ít nhất 1 mức giảm, hoặc chọn “Không giảm”')
}

/** Thành phần combo: sản phẩm có thật, không phải combo, không trùng; thịt cắt nhập gram, hàng khác nhập số lượng */
async function checkComponents(comboId, components, trx) {
  if (!components.length) return []
  const ids = components.map((c) => c.productId)
  if (new Set(ids).size !== ids.length) throw new HttpError(400, 'Một sản phẩm chỉ xuất hiện một lần trong set')
  const parts = await trx('Products').whereIn('ProductId', ids).select('ProductId', 'ProductName', 'ProductType')
  for (const c of components) {
    const p = parts.find((x) => x.ProductId === c.productId)
    if (!p) throw new HttpError(400, `Không tìm thấy sản phẩm thành phần #${c.productId}`)
    if (p.ProductId === comboId) throw new HttpError(400, 'Set không thể chứa chính nó')
    if (p.ProductType === 'combo') throw new HttpError(400, `“${p.ProductName}” là set / combo — không lồng set trong set`)
    if (p.ProductType === 'cut' && !(c.grams > 0)) throw new HttpError(400, `Nhập số gram cho “${p.ProductName}”`)
    if (p.ProductType !== 'cut' && !(c.qty > 0)) throw new HttpError(400, `Nhập số lượng cho “${p.ProductName}”`)
  }
  // dòng ghi vào ComboComponents: thịt cắt giữ gram, hàng khác giữ số lượng
  return components.map((c) => {
    const cut = parts.find((x) => x.ProductId === c.productId).ProductType === 'cut'
    return { ComponentId: c.productId, Grams: cut ? c.grams : null, Qty: cut ? null : c.qty }
  })
}
/** Danh mục / kiểu bảo quản phải tồn tại; chọn mới thì phải đang dùng */
async function checkRefs(d, current, trx) {
  const cat = await trx('Categories').where({ CategoryId: d.categoryId }).first()
  if (!cat) throw new HttpError(400, 'Danh mục không tồn tại')
  if (!cat.IsActive && cat.CategoryId !== current?.CategoryId) throw new HttpError(400, `Danh mục “${cat.CategoryName}” đang ẩn`)
  const st = await trx('StorageTypes').where({ StorageTypeId: d.storageTypeId }).first()
  if (!st) throw new HttpError(400, 'Kiểu bảo quản không tồn tại')
  if (!st.IsActive && st.StorageTypeId !== current?.StorageTypeId) throw new HttpError(400, `Kiểu bảo quản “${st.TypeName}” đã ngừng dùng`)
}

async function checkSkuFree(sku, exceptId, trx) {
  const q = trx('Products').where({ Sku: sku })
  if (exceptId) q.whereNot({ ProductId: exceptId })
  if (await q.first('ProductId')) throw new HttpError(409, `Mã SKU “${sku}” đã được dùng`)
}

const productColumns = (d, type) => ({
  Sku: d.sku,
  ProductName: d.name,
  CategoryId: d.categoryId,
  StorageTypeId: d.storageTypeId,
  Unit: d.unit,
  BasePrice: d.price,
  CostPrice: d.cost ?? null,
  PackWeightGram: type === 'pack' ? (d.packWeight ?? null) : null,
  Serves: type === 'combo' ? (d.serves ?? 2) : null,
  PrepOptions: type === 'cut' && d.prep.length ? d.prep.join(',') : null,
  Origin: d.origin ?? null,
  Description: d.description ?? null,
  ImageUrl: d.imageUrl ?? null,
  Status: d.status,
  ClearanceMode: d.clearance.mode,
  ...tiersToColumns(d.clearance.mode === 'custom' ? d.clearance.tiers : [], 'ClrTier'),
})

/** Thêm dòng giá cho sản phẩm / quy cách mới vào các bảng giá đang áp dụng (giá = giá niêm yết) */
async function addPriceLines(trx, productId, lines, { onlyListsWithProduct = false } = {}) {
  if (!lines.length) return
  const q = trx('PriceLists').where({ Status: 'active' })
  if (onlyListsWithProduct) q.whereExists(trx('PriceListItems as i').whereRaw('i.PriceListId = PriceLists.PriceListId').where('i.ProductId', productId))
  const lists = await q.pluck('PriceListId')
  const rows = lists.flatMap((listId) => lines.map((l) => ({ PriceListId: listId, ProductId: productId, OptionId: l.optionId ?? null, Price: l.price })))
  if (rows.length) await trx('PriceListItems').insert(rows)
}

export async function createProduct(body, user) {
  checkShape(body.type, body)
  const id = await knex.transaction(async (trx) => {
    await checkSkuFree(body.sku, null, trx)
    await checkRefs(body, null, trx)
    const parts = await checkComponents(null, body.components, trx)
    const [{ ProductId }] = await trx('Products')
      .insert({ ...productColumns(body, body.type), ProductType: body.type })
      .returning('ProductId')
    const lines = []
    for (const o of body.options) {
      const [{ OptionId }] = await trx('ProductOptions')
        .insert({ ProductId, Grams: o.grams, OptionLabel: o.label, Price: o.price, IsActive: o.active })
        .returning('OptionId')
      lines.push({ optionId: OptionId, price: o.price })
    }
    if (body.type !== 'cut') lines.push({ optionId: null, price: body.price })
    if (parts.length) await trx('ComboComponents').insert(parts.map((c) => ({ ComboId: ProductId, ...c })))
    await addPriceLines(trx, ProductId, lines)
    return ProductId
  })
  return getProduct(id, user)
}

/** Đồng bộ quy cách: id có sẵn → sửa; không id → thêm; thiếu → xóa (đã có trong đơn thì chỉ tắt) */
async function syncOptions(trx, productId, options) {
  const existing = await trx('ProductOptions').where({ ProductId: productId })
  const keep = new Set(options.filter((o) => o.id).map((o) => o.id))
  for (const o of options) if (o.id && !existing.some((e) => e.OptionId === o.id)) throw new HttpError(400, `Quy cách #${o.id} không thuộc sản phẩm này`)

  for (const e of existing.filter((x) => !keep.has(x.OptionId))) {
    const used = await trx('OrderItems').where({ OptionId: e.OptionId }).first('OrderItemId')
    if (used) await trx('ProductOptions').where({ OptionId: e.OptionId }).update({ IsActive: false })
    else {
      await trx('PriceListItems').where({ OptionId: e.OptionId }).del()
      await trx('ProductOptions').where({ OptionId: e.OptionId }).del()
    }
  }
  for (const o of options.filter((x) => x.id))
    await trx('ProductOptions').where({ OptionId: o.id }).update({ Grams: o.grams, OptionLabel: o.label, Price: o.price, IsActive: o.active })
  const added = []
  for (const o of options.filter((x) => !x.id)) {
    const [{ OptionId }] = await trx('ProductOptions')
      .insert({ ProductId: productId, Grams: o.grams, OptionLabel: o.label, Price: o.price, IsActive: o.active })
      .returning('OptionId')
    added.push({ optionId: OptionId, price: o.price })
  }
  await addPriceLines(trx, productId, added, { onlyListsWithProduct: true })
}

export async function updateProduct(key, body, user) {
  let id
  await knex.transaction(async (trx) => {
    const row = await findRow(key, trx, { lock: true })
    id = row.ProductId
    const current = (await withChildren(await baseQuery(trx).where('p.ProductId', id), true, trx))[0]
    const merged = { ...current, ...body }
    // quy cách đã tắt vẫn tính khi kiểm tra trùng trọng lượng
    checkShape(row.ProductType, merged)
    if (body.sku !== undefined) await checkSkuFree(body.sku, id, trx)
    await checkRefs(merged, row, trx)
    const parts = body.components ? await checkComponents(id, body.components, trx) : null

    await trx('Products').where({ ProductId: id }).update(productColumns(merged, row.ProductType))
    if (body.options && row.ProductType === 'cut') await syncOptions(trx, id, body.options)
    if (parts && row.ProductType === 'combo') {
      await trx('ComboComponents').where({ ComboId: id }).del()
      await trx('ComboComponents').insert(parts.map((c) => ({ ComboId: id, ...c })))
    }
  })
  return getProduct(id, user)
}

export async function setStatus(ids, status) {
  return knex.transaction(async (trx) => {
    const rows = await trx('Products').whereIn('ProductId', ids).select('ProductId').forUpdate()
    if (rows.length !== new Set(ids).size) throw new HttpError(404, 'Có sản phẩm không tồn tại')
    const updated = await trx('Products').whereIn('ProductId', ids).update({ Status: status })
    return { updated }
  })
}
