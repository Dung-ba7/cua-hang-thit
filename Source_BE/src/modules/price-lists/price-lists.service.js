// Nghiệp vụ bảng giá trên website (kênh web). Đổi giá có hiệu lực ngay.
// Mỗi sản phẩm đúng một dòng giá: hàng cắt là giá / 100g (giá từng quy cách tự tính từ giá này — xem dbo.fn_ListPrice),
// đóng sẵn / combo là giá bán.
// Giá đã lên lịch (cột Scheduled* của PriceListItems) và trạng thái 'scheduled' chưa dùng ở bản này.
import { knex } from '../../db/knex.js'
import { dateOnly } from '../../utils/dates.js'
import { HttpError } from '../../utils/httpError.js'
import { optionPrice } from '../../utils/price.js'
import { slugOf, uniqueCode } from '../../utils/slug.js'

const roundK = (v) => Math.max(1000, Math.round(v / 1000) * 1000)

const toDto = (r) => ({
  id: r.PriceListId,
  code: r.PriceListCode,
  name: r.PriceListName,
  channel: r.Channel,
  status: r.Status,
  effectiveFrom: dateOnly(r.EffectiveFrom),
  isDefault: r.IsDefault,
  lineCount: r.LineCount ?? 0,
  productCount: r.ProductCount ?? 0,
})

const listQuery = () =>
  knex('PriceLists as l').select(
    'l.*',
    knex.raw('(SELECT COUNT(*) FROM PriceListItems i WHERE i.PriceListId = l.PriceListId) AS LineCount'),
    knex.raw('(SELECT COUNT(DISTINCT i.ProductId) FROM PriceListItems i WHERE i.PriceListId = l.PriceListId) AS ProductCount'),
  )

const STATUS_ORDER = { active: 0, scheduled: 1, draft: 2, archived: 3 }

export async function listPriceLists() {
  const rows = (await listQuery()).map(toDto)
  return rows.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || Number(b.isDefault) - Number(a.isDefault) || a.id - b.id)
}

async function findRow(id, trx = knex) {
  const row = await trx('PriceLists').where({ PriceListId: id }).first()
  if (!row) throw new HttpError(404, 'Không tìm thấy bảng giá')
  return row
}

/**
 * Chi tiết + các dòng giá. Với hàng cắt, `options` là giá từng quy cách tự tính từ giá / 100g của dòng,
 * làm tròn tới đồng; giá vốn chỉ cho Chủ tiệm.
 */
export async function getPriceList(id, user) {
  const [head] = (await listQuery().where('l.PriceListId', id)).map(toDto)
  if (!head) throw new HttpError(404, 'Không tìm thấy bảng giá')
  const showCost = user?.role === 'owner'
  const rows = await knex('PriceListItems as i')
    .join('Products as p', 'p.ProductId', 'i.ProductId')
    .where('i.PriceListId', id)
    .whereNull('i.OptionId')
    .orderBy('p.ProductId', 'asc')
    .select('i.PriceListItemId', 'i.ProductId', 'i.Price', 'p.Sku', 'p.ProductName', 'p.ProductType', 'p.Unit', 'p.Status', 'p.BasePrice', 'p.CostPrice')
  const cutIds = rows.filter((r) => r.ProductType === 'cut').map((r) => r.ProductId)
  const optionRows = cutIds.length
    ? await knex('ProductOptions').whereIn('ProductId', cutIds).where('IsActive', 1).orderBy('Grams').select('ProductId', 'Grams', 'OptionLabel')
    : []
  const items = rows.map((r) => ({
    id: r.PriceListItemId,
    productId: r.ProductId,
    price: Number(r.Price),
    sku: r.Sku,
    name: r.ProductName,
    type: r.ProductType,
    unit: r.Unit,
    productStatus: r.Status,
    basePrice: Number(r.BasePrice),
    options: optionRows.filter((o) => o.ProductId === r.ProductId).map((o) => ({ grams: o.Grams, label: o.OptionLabel, price: optionPrice(r.Price, o.Grams) })),
    ...(showCost ? { cost: r.CostPrice == null ? null : Number(r.CostPrice) } : {}),
  }))
  return { ...head, items }
}

/** Tạo bảng giá nháp: sao chép từ bảng nguồn (hoặc giá niêm yết) rồi tăng / giảm theo % */
export async function createPriceList(body, user) {
  const k = 1 + body.adjustPct / 100
  // Giá / 100g chỉ làm tròn tới đồng; tùy chọn làm tròn nghìn áp dụng cho hàng đóng sẵn và combo.
  const calc = (v, type) => (body.rounding && type !== 'cut' ? roundK(v * k) : Math.max(1, Math.round(v * k)))
  const id = await knex.transaction(async (trx) => {
    let lines
    if (body.sourceId) {
      await findRow(body.sourceId, trx)
      lines = await trx('PriceListItems as i')
        .join('Products as p', 'p.ProductId', 'i.ProductId')
        .where('i.PriceListId', body.sourceId)
        .whereNull('i.OptionId')
        .select('p.ProductId', 'p.ProductType', 'i.Price')
    } else {
      lines = await trx('Products as p').whereNot('p.Status', 'paused').select('p.ProductId', 'p.ProductType', knex.raw('p.BasePrice AS Price'))
    }
    const taken = new Set((await trx('PriceLists').pluck('PriceListCode')).map((c) => c.toLowerCase()))
    const code = uniqueCode(`BG-${slugOf(body.name, 13).toUpperCase()}`.replace(/-$/, ''), taken)
    const [{ PriceListId }] = await trx('PriceLists')
      .insert({ PriceListCode: code, PriceListName: body.name, Channel: body.channel, Status: 'draft', EffectiveFrom: body.effectiveFrom, IsDefault: false })
      .returning('PriceListId')
    const rows = lines.map((l) => ({ PriceListId, ProductId: l.ProductId, OptionId: null, Price: calc(Number(l.Price), l.ProductType) }))
    // chèn theo lô để không vượt giới hạn 2100 tham số của SQL Server
    for (let i = 0; i < rows.length; i += 400) await trx('PriceListItems').insert(rows.slice(i, i + 400))
    return PriceListId
  })
  return getPriceList(id, user)
}
/** Sửa giá các dòng — áp dụng ngay */
export async function updatePrices(id, { items, reason }, user) {
  await knex.transaction(async (trx) => {
    const list = await findRow(id, trx)
    if (list.Status === 'archived') throw new HttpError(400, 'Bảng giá đã ngừng dùng — không sửa giá được')
    const ids = items.map((i) => i.id)
    const owned = await trx('PriceListItems')
      .where({ PriceListId: id })
      .whereIn('PriceListItemId', ids)
      .select('PriceListItemId', 'Price', 'ScheduledPrice')
      .forUpdate()
    if (owned.length !== new Set(ids).size) throw new HttpError(400, 'Có dòng giá không thuộc bảng giá này')

    const changes = []
    for (const it of items) {
      const cur = owned.find((o) => o.PriceListItemId === it.id)

      const oldPrice = Number(cur.Price)
      if (oldPrice === it.price) continue
      const patch = { Price: it.price }
      // giá mới trùng giá đã lên lịch → coi như đã áp dụng, bỏ lịch
      if (cur.ScheduledPrice != null && Number(cur.ScheduledPrice) === it.price)
        Object.assign(patch, { ScheduledPrice: null, ScheduledFrom: null, ScheduledReason: null, ScheduledBy: null })
      await trx('PriceListItems').where({ PriceListItemId: it.id }).update(patch)
      changes.push({
        PriceListId: id,
        PriceListItemId: it.id,
        OldPrice: oldPrice,
        NewPrice: it.price,
        Reason: reason,
        ChangedBy: user.id,
      })
    }
    if (changes.length) await trx('PriceChangeLogs').insert(changes)
  })
  return getPriceList(id, user)
}
/** Kích hoạt bảng nháp: áp dụng ngay từ hôm nay (chưa hỗ trợ kích hoạt hẹn ngày) */
export async function activate(id, user) {
  await knex.transaction(async (trx) => {
    const list = await findRow(id, trx)
    if (list.Status === 'active') throw new HttpError(400, 'Bảng giá đang áp dụng rồi')
    if (list.Status === 'archived') throw new HttpError(400, 'Bảng giá đã ngừng dùng')
    const { n } = await trx('PriceListItems').where({ PriceListId: id }).count('* as n').first()
    if (!n) throw new HttpError(400, 'Bảng giá chưa có dòng giá nào')
    await trx('PriceLists').where({ Channel: list.Channel }).select('PriceListId').forUpdate()
    const replacedDefault = Boolean(
      await trx('PriceLists')
        .where({ Channel: list.Channel, Status: 'active', IsDefault: true })
        .whereNot({ PriceListId: id })
        .first('PriceListId'),
    )
    await trx('PriceLists')
      .where({ Channel: list.Channel, Status: 'active' })
      .whereNot({ PriceListId: id })
      .update({ Status: 'archived', IsDefault: false })
    await trx('PriceLists')
      .where({ PriceListId: id })
      .update({
        Status: 'active',
        IsDefault: replacedDefault || list.IsDefault,
        EffectiveFrom: knex.raw(
          'CASE WHEN EffectiveFrom > CAST(SYSDATETIME() AS DATE) THEN CAST(SYSDATETIME() AS DATE) ELSE EffectiveFrom END',
        ),
      })
  })
  return getPriceList(id, user)
}
/** Đặt làm bảng mặc định (chỉ một bảng, phải đang áp dụng) */
export async function setDefault(id, user) {
  await knex.transaction(async (trx) => {
    const list = await findRow(id, trx)
    if (list.Status !== 'active') throw new HttpError(400, 'Chỉ bảng giá đang áp dụng mới đặt làm mặc định được')
    await trx('PriceLists').where({ IsDefault: true }).update({ IsDefault: false })
    await trx('PriceLists').where({ PriceListId: id }).update({ IsDefault: true })
  })
  return getPriceList(id, user)
}
/** Ngừng dùng bảng giá (không áp cho đơn mới). Bảng mặc định phải đổi mặc định trước. */
export async function archive(id, user) {
  await knex.transaction(async (trx) => {
    const list = await findRow(id, trx)
    if (list.IsDefault) throw new HttpError(400, 'Đây là bảng giá mặc định — đặt bảng khác làm mặc định trước')
    if (list.Status === 'archived') throw new HttpError(400, 'Bảng giá đã ngừng dùng rồi')
    await trx('PriceLists').where({ PriceListId: id }).update({ Status: 'archived' })
  })
  return getPriceList(id, user)
}
