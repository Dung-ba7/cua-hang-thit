// Nghiệp vụ kiểu bảo quản: nhiệt độ, hạn sử dụng gợi ý, hướng dẫn, quy tắc giá tốt cận hạn (UC — cấu hình).
import { knex } from '../../db/knex.js'
import { HttpError } from '../../utils/httpError.js'
import { slugOf, uniqueCode } from '../../utils/slug.js'
import { tiersFromRow, tiersToColumns } from '../../utils/tiers.js'

const toDto = (r, products = []) => ({
  id: r.StorageTypeId,
  code: r.TypeCode,
  name: r.TypeName,
  temp: r.TempRange,
  shelfLifeDays: r.ShelfLifeDays,
  guide: r.Guide,
  tiers: tiersFromRow(r, 'Tier'),
  active: r.IsActive,
  productCount: products.length,
  products, // tên các sản phẩm đang dùng
})

export async function listStorageTypes() {
  const [rows, used] = await Promise.all([
    knex('StorageTypes').orderBy('StorageTypeId'),
    knex('Products').select('StorageTypeId', 'ProductName').orderBy('ProductName'),
  ])
  return rows.map((r) => toDto(r, used.filter((p) => p.StorageTypeId === r.StorageTypeId).map((p) => p.ProductName)))
}

async function findRow(id, trx = knex) {
  const row = await trx('StorageTypes').where({ StorageTypeId: id }).first()
  if (!row) throw new HttpError(404, 'Không tìm thấy kiểu bảo quản')
  return row
}

const getOne = async (id) => (await listStorageTypes()).find((t) => t.id === id)

/** Các mức giảm phải còn trước hạn: số ngày < hạn sử dụng gợi ý */
function checkTiers(tiers, shelfLifeDays) {
  if (tiers.some((t) => t.days >= shelfLifeDays))
    throw new HttpError(400, `Số ngày của mức giảm phải nhỏ hơn hạn sử dụng gợi ý (${shelfLifeDays} ngày)`)
}

async function checkNameFree(name, exceptId, trx) {
  const q = trx('StorageTypes').where({ TypeName: name })
  if (exceptId) q.whereNot({ StorageTypeId: exceptId })
  if (await q.first('StorageTypeId')) throw new HttpError(409, `Đã có kiểu bảo quản “${name}”`)
}

export async function createStorageType(body) {
  checkTiers(body.tiers, body.shelfLifeDays)
  const id = await knex.transaction(async (trx) => {
    await checkNameFree(body.name, null, trx)
    const taken = new Set((await trx('StorageTypes').pluck('TypeCode')).map((c) => c.toLowerCase()))
    const [row] = await trx('StorageTypes')
      .insert({
        TypeCode: uniqueCode(slugOf(body.name) || 'st', taken),
        TypeName: body.name,
        TempRange: body.temp ?? null,
        ShelfLifeDays: body.shelfLifeDays,
        Guide: body.guide ?? null,
        ...tiersToColumns(body.tiers, 'Tier'),
        IsActive: body.active ?? true,
      })
      .returning('StorageTypeId')
    return row.StorageTypeId
  })
  return getOne(id)
}

export async function updateStorageType(id, body) {
  await knex.transaction(async (trx) => {
    const row = await findRow(id, trx)
    if (body.name !== undefined) await checkNameFree(body.name, id, trx)
    const shelf = body.shelfLifeDays ?? row.ShelfLifeDays
    checkTiers(body.tiers ?? tiersFromRow(row, 'Tier'), shelf)
    const patch = {}
    if (body.name !== undefined) patch.TypeName = body.name
    if (body.temp !== undefined) patch.TempRange = body.temp
    if (body.shelfLifeDays !== undefined) patch.ShelfLifeDays = body.shelfLifeDays
    if (body.guide !== undefined) patch.Guide = body.guide
    if (body.tiers !== undefined) Object.assign(patch, tiersToColumns(body.tiers, 'Tier'))
    if (body.active !== undefined) patch.IsActive = body.active
    await trx('StorageTypes').where({ StorageTypeId: id }).update(patch)
  })
  return getOne(id)
}

/** Kiểu đang có sản phẩm dùng chỉ ngừng dùng được, không xóa được */
export async function deleteStorageType(id) {
  await knex.transaction(async (trx) => {
    const row = await findRow(id, trx)
    const { n } = await trx('Products').where({ StorageTypeId: id }).count('* as n').first()
    if (n > 0) throw new HttpError(409, `“${row.TypeName}” đang có ${n} sản phẩm dùng — chỉ ngừng dùng được`)
    await trx('StorageTypes').where({ StorageTypeId: id }).del()
  })
}
