// Nghiệp vụ danh mục sản phẩm (cây 2 cấp). Trigger trg_Categories_TwoLevels chặn cấp 3 (lỗi 51130).
import { knex } from '../../db/knex.js'
import { HttpError } from '../../utils/httpError.js'
import { slugOf, uniqueCode } from '../../utils/slug.js'

const toDto = (r) => ({
  id: r.CategoryId,
  code: r.CategoryCode,
  parentId: r.ParentId,
  name: r.CategoryName,
  imageUrl: r.ImageUrl,
  sortOrder: r.SortOrder,
  active: r.IsActive,
  ownCount: r.OwnCount, // sản phẩm gán thẳng vào danh mục
})

/** Danh sách phẳng, đã sắp: gốc theo thứ tự, con ngay sau cha. productCount của gốc gồm cả sản phẩm ở danh mục con. */
export async function listCategories() {
  const rows = await knex('Categories as c')
    .select('c.*', knex.raw('(SELECT COUNT(*) FROM Products p WHERE p.CategoryId = c.CategoryId) AS OwnCount'))
    .orderBy([{ column: 'c.SortOrder' }, { column: 'c.CategoryId' }])
  const list = rows.map(toDto)
  const roots = list.filter((c) => !c.parentId)
  return roots.flatMap((r) => {
    const kids = list.filter((c) => c.parentId === r.id)
    return [{ ...r, productCount: r.ownCount + kids.reduce((s, k) => s + k.ownCount, 0) }, ...kids.map((k) => ({ ...k, productCount: k.ownCount }))]
  })
}
async function findRow(id, trx = knex) {
  const row = await trx('Categories').where({ CategoryId: id }).first()
  if (!row) throw new HttpError(404, 'Không tìm thấy danh mục')
  return row
}

const getOne = async (id) => (await listCategories()).find((c) => c.id === id)

/** Danh mục cha phải là danh mục gốc đang có */
async function checkParent(parentId, trx) {
  if (!parentId) return
  const parent = await trx('Categories').where({ CategoryId: parentId }).first()
  if (!parent) throw new HttpError(400, 'Danh mục cha không tồn tại')
  if (parent.ParentId) throw new HttpError(400, 'Danh mục chỉ có tối đa 2 cấp — chọn danh mục gốc làm danh mục cha', 51130)
}

async function checkNameFree(name, parentId, exceptId, trx) {
  const q = trx('Categories').where({ CategoryName: name })
  if (parentId) q.where({ ParentId: parentId })
  else q.whereNull('ParentId')
  if (exceptId) q.whereNot({ CategoryId: exceptId })
  if (await q.first('CategoryId')) throw new HttpError(409, `Đã có danh mục “${name}” cùng cấp`)
}

const nextSort = async (parentId, trx) => {
  const q = trx('Categories').max('SortOrder as m')
  if (parentId) q.where({ ParentId: parentId })
  else q.whereNull('ParentId')
  return ((await q.first()).m ?? 0) + 1
}

export async function createCategory({ name, parentId, imageUrl }) {
  const id = await knex.transaction(async (trx) => {
    await checkParent(parentId, trx)
    await checkNameFree(name, parentId, null, trx)
    const taken = new Set((await trx('Categories').pluck('CategoryCode')).map((c) => c.toLowerCase()))
    const [row] = await trx('Categories')
      .insert({
        ParentId: parentId ?? null,
        CategoryCode: uniqueCode(slugOf(name), taken),
        CategoryName: name,
        ImageUrl: imageUrl ?? null,
        SortOrder: await nextSort(parentId, trx),
      })
      // bảng có trigger: OUTPUT phải đi qua bảng tạm
      .returning('CategoryId', { includeTriggerModifications: true })
    return row.CategoryId
  })
  return getOne(id)
}

export async function updateCategory(id, body) {
  await knex.transaction(async (trx) => {
    const row = await findRow(id, trx)
    const patch = {}
    const parentChanged = body.parentId !== undefined && (body.parentId ?? null) !== row.ParentId
    const parentId = parentChanged ? (body.parentId ?? null) : row.ParentId
    if (parentChanged) {
      if (parentId === id) throw new HttpError(400, 'Danh mục không thể là cha của chính nó')
      await checkParent(parentId, trx)
      if (parentId && (await trx('Categories').where({ ParentId: id }).first('CategoryId')))
        throw new HttpError(400, 'Danh mục đang có danh mục con — không thể chuyển thành danh mục con', 51130)
      patch.ParentId = parentId
      patch.SortOrder = await nextSort(parentId, trx)
    }
    if (body.name !== undefined || parentChanged) await checkNameFree(body.name ?? row.CategoryName, parentId, id, trx)
    if (body.name !== undefined) patch.CategoryName = body.name
    if (body.imageUrl !== undefined) patch.ImageUrl = body.imageUrl
    if (body.active !== undefined) patch.IsActive = body.active
    if (Object.keys(patch).length) await trx('Categories').where({ CategoryId: id }).update(patch)
  })
  return getOne(id)
}

/** Đổi chỗ với danh mục cùng cấp liền trên / liền dưới */
export async function moveCategory(id, dir) {
  await knex.transaction(async (trx) => {
    const row = await findRow(id, trx)
    const q = trx('Categories').orderBy([{ column: 'SortOrder' }, { column: 'CategoryId' }])
    if (row.ParentId) q.where({ ParentId: row.ParentId })
    else q.whereNull('ParentId')
    const siblings = await q.select('CategoryId')
    const i = siblings.findIndex((s) => s.CategoryId === id)
    const j = dir === 'up' ? i - 1 : i + 1
    if (j < 0 || j >= siblings.length) return
    ;[siblings[i], siblings[j]] = [siblings[j], siblings[i]]
    // đánh lại thứ tự 1..n để không bị trùng SortOrder
    for (const [k, s] of siblings.entries()) await trx('Categories').where({ CategoryId: s.CategoryId }).update({ SortOrder: k + 1 })
  })
  return listCategories()
}

/** Chỉ xóa được danh mục trống: không còn sản phẩm, không còn danh mục con */
export async function deleteCategory(id) {
  await knex.transaction(async (trx) => {
    const row = await findRow(id, trx)
    const { n } = await trx('Products').where({ CategoryId: id }).count('* as n').first()
    if (n > 0) throw new HttpError(409, `“${row.CategoryName}” còn ${n} sản phẩm — chuyển sản phẩm sang danh mục khác trước khi xóa`)
    if (await trx('Categories').where({ ParentId: id }).first('CategoryId'))
      throw new HttpError(409, `“${row.CategoryName}” còn danh mục con — xóa danh mục con trước`)
    await trx('Categories').where({ CategoryId: id }).del()
  })
}
