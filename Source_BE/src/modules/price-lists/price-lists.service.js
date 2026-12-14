// Nghiệp vụ bảng giá theo kênh (web / đơn đặt). Đổi giá có hiệu lực ngay.
// Giá đã lên lịch (cột Scheduled* của PriceListItems) và trạng thái 'scheduled' chưa dùng ở bản này.
import { knex } from '../../db/knex.js'
import { dateOnly } from '../../utils/dates.js'
import { HttpError } from '../../utils/httpError.js'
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

/** Chi tiết + các dòng giá. Giá niêm yết = giá quy cách (thịt cắt) hoặc giá sản phẩm; giá vốn chỉ cho Chủ tiệm. */
export async function getPriceList(id, user) {
  const [head] = (await listQuery().where('l.PriceListId', id)).map(toDto)
  if (!head) throw new HttpError(404, 'Không tìm thấy bảng giá')
  const showCost = user?.role === 'owner'
  const rows = await knex('PriceListItems as i')
    .join('Products as p', 'p.ProductId', 'i.ProductId')
    .leftJoin('ProductOptions as o', 'o.OptionId', 'i.OptionId')
    .where('i.PriceListId', id)
    .orderBy([{ column: 'p.ProductId' }, { column: 'o.Grams' }])
    .select('i.PriceListItemId', 'i.ProductId', 'i.OptionId', 'i.Price', 'p.Sku', 'p.ProductName', 'p.ProductType', 'p.Unit', 'p.Status',
      'p.BasePrice', 'p.CostPrice', 'o.Grams', 'o.OptionLabel', 'o.Price as OptionPrice', 'o.IsActive as OptionActive')
  const items = rows.map((r) => ({
    id: r.PriceListItemId,
    productId: r.ProductId,
    optionId: r.OptionId,
    price: Number(r.Price),
    sku: r.Sku,
    name: r.ProductName,
    type: r.ProductType,
    unit: r.Unit,
    productStatus: r.Status,
    optionLabel: r.OptionLabel,
    grams: r.Grams,
    optionActive: r.OptionId ? r.OptionActive : null,
    basePrice: Number(r.OptionId ? r.OptionPrice : r.BasePrice),
    ...(showCost
      ? { cost: r.CostPrice == null ? null : Math.round(r.OptionId ? (Number(r.CostPrice) * r.Grams) / 1000 : Number(r.CostPrice)) }
      : {}),
  }))
  return { ...head, items }
}

/** Tạo bảng giá nháp: sao chép từ bảng nguồn (hoặc giá niêm yết) rồi tăng / giảm theo % */
export async function createPriceList(body, user) {
  const k = 1 + body.adjustPct / 100
  const calc = (v) => (body.rounding ? roundK(v * k) : Math.max(1, Math.round(v * k)))
  const id = await knex.transaction(async (trx) => {
    let lines
    if (body.sourceId) {
      await findRow(body.sourceId, trx)
      lines = await trx('PriceListItems').where({ PriceListId: body.sourceId }).select('ProductId', 'OptionId', 'Price')
    } else {
      lines = await trx('Products as p')
        .leftJoin('ProductOptions as o', function () {
          this.on('o.ProductId', 'p.ProductId').andOn('o.IsActive', knex.raw('1'))
        })
        .whereNot('p.Status', 'paused')
        .where((w) => w.whereNot('p.ProductType', 'cut').orWhereNotNull('o.OptionId'))
        .select('p.ProductId', 'o.OptionId', knex.raw('ISNULL(o.Price, p.BasePrice) AS Price'))
    }
    const taken = new Set((await trx('PriceLists').pluck('PriceListCode')).map((c) => c.toLowerCase()))
    const code = uniqueCode(`BG-${slugOf(body.name, 13).toUpperCase()}`.replace(/-$/, ''), taken)
    const [{ PriceListId }] = await trx('PriceLists')
      .insert({ PriceListCode: code, PriceListName: body.name, Channel: body.channel, Status: 'draft', EffectiveFrom: body.effectiveFrom, IsDefault: false })
      .returning('PriceListId')
    const rows = lines.map((l) => ({ PriceListId, ProductId: l.ProductId, OptionId: l.OptionId, Price: calc(Number(l.Price)) }))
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
