// Nghiệp vụ Tồn kho (FEFO theo lô), Biến động kho và Phiếu nhập kho (Staff tạo -> Chủ tiệm duyệt).
import sql from 'mssql'
import { knex } from '../../db/knex.js'
import { callSp } from '../../db/sp.js'
import { HttpError } from '../../utils/httpError.js'

const isoDate = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : null)

const toBatchDto = (r) => ({
  id: r.BatchId,
  code: r.BatchCode,
  productId: r.ProductId,
  sku: r.Sku,
  productName: r.ProductName,
  productType: r.ProductType,
  receivedAt: r.ReceivedAt,
  expiryDate: isoDate(r.ExpiryDate),
  initialQty: r.InitialQty,
  remainingQty: r.RemainingQty,
  status: r.Status,
  state: r.BatchState,
  daysLeft: r.DaysLeft,
  dealPct: r.DealPct,
  discountDisabled: Boolean(r.DiscountDisabled),
  note: r.Note ?? null,
  receivedBy: r.ReceivedBy,
  receivedByName: r.ReceivedByName ?? null,
})

const toRequestItemDto = (i) => ({
  id: i.RequestItemId,
  lineNum: i.LineNum,
  productId: i.ProductId,
  sku: i.Sku,
  productName: i.ProductName,
  productType: i.ProductType,
  unit: i.Unit,
  qty: i.Qty,
  currentQtySnapshot: i.CurrentQtySnapshot ?? null,
  reason: i.Reason ?? null,
  expiryDate: isoDate(i.ExpiryDate),
  batchId: i.BatchId ?? null,
  batchCode: i.BatchCode ?? null,
})

const toRequestDto = (r, items = []) => ({
  id: r.RequestId,
  code: r.RequestCode,
  type: r.RequestType ?? 'in',
  supplierName: r.SupplierName ?? null,
  note: r.Note ?? null,
  status: r.Status,
  requestedBy: r.RequestedBy,
  requestedByName: r.RequestedByName,
  requestedAt: r.RequestedAt,
  reviewedBy: r.ReviewedBy ?? null,
  reviewedByName: r.ReviewedByName ?? null,
  reviewedAt: r.ReviewedAt ?? null,
  rejectReason: r.RejectReason ?? null,
  itemCount: items.length,
  items,
})

export async function getInventorySummary() {
  const [items, nearestRows, comboRows] = await Promise.all([
    knex('vw_ProductAvailability as a')
      .join('Products as p', 'p.ProductId', 'a.ProductId')
      .join('Categories as c', 'c.CategoryId', 'p.CategoryId')
      .join('StorageTypes as s', 's.StorageTypeId', 'p.StorageTypeId')
      .select(
        'a.ProductId',
        'a.Sku',
        'a.ProductName',
        'a.ProductType',
        'a.Unit',
        'a.Status',
        'a.SellableQty',
        'a.DealQty',
        'a.ExpiredQty',
        'p.BasePrice',
        'p.ImageUrl',
        'p.CategoryId',
        'c.CategoryName',
        'p.StorageTypeId',
        's.TypeCode as StorageCode',
        's.TypeName as StorageName',
        's.TempRange',
      )
      .orderBy('p.ProductName'),
    knex('vw_BatchStatus')
      .whereIn('BatchState', ['regular', 'deal'])
      .groupBy('ProductId')
      .select('ProductId')
      .min('ExpiryDate as NearestExpiry'),
    knex('ComboComponents as cc')
      .join('Products as cp', 'cp.ProductId', 'cc.ComponentId')
      .select('cc.ComboId', 'cc.ComponentId', 'cp.ProductName', 'cp.ProductType', 'cp.Unit', 'cc.Grams', 'cc.Qty'),
  ])

  const nearestMap = new Map(nearestRows.map((r) => [r.ProductId, isoDate(r.NearestExpiry)]))
  const comboMap = new Map()
  for (const c of comboRows) {
    if (!comboMap.has(c.ComboId)) comboMap.set(c.ComboId, [])
    comboMap.get(c.ComboId).push({
      productId: c.ComponentId,
      productName: c.ProductName,
      productType: c.ProductType,
      unit: c.Unit,
      grams: c.Grams,
      qty: c.Qty,
    })
  }

  return {
    items: items.map((r) => ({
      productId: r.ProductId,
      sku: r.Sku,
      name: r.ProductName,
      type: r.ProductType,
      unit: r.Unit,
      status: r.Status,
      basePrice: Number(r.BasePrice),
      imageUrl: r.ImageUrl ?? null,
      categoryId: r.CategoryId,
      categoryName: r.CategoryName,
      storageTypeId: r.StorageTypeId,
      storageCode: r.StorageCode,
      storageName: r.StorageName,
      tempRange: r.TempRange ?? null,
      sellableQty: r.SellableQty,
      dealQty: r.DealQty,
      expiredQty: r.ExpiredQty,
      nearestExpiry: nearestMap.get(r.ProductId) ?? null,
      components: comboMap.get(r.ProductId) ?? [],
    })),
  }
}

export async function listBatches({ productId, state } = {}) {
  const q = knex('vw_BatchStatus as v')
    .join('StockBatches as b', 'b.BatchId', 'v.BatchId')
    .leftJoin('StaffAccounts as s', 's.StaffId', 'b.ReceivedBy')
    .select('v.*', 'b.DiscountDisabled', 'b.Note', 'b.ReceivedBy', 's.FullName as ReceivedByName')
    .orderBy([
      { column: 'v.ExpiryDate', order: 'asc' },
      { column: 'v.ReceivedAt', order: 'asc' },
      { column: 'v.BatchId', order: 'asc' },
    ])

  if (productId) q.where('v.ProductId', productId)
  if (state && state !== 'all') q.where('v.BatchState', state)
  else if (!state) q.whereNotIn('v.BatchState', ['empty', 'discarded'])

  const rows = await q
  return { items: rows.map(toBatchDto) }
}

async function getBatchById(id) {
  const row = await knex('vw_BatchStatus as v')
    .join('StockBatches as b', 'b.BatchId', 'v.BatchId')
    .leftJoin('StaffAccounts as s', 's.StaffId', 'b.ReceivedBy')
    .where('v.BatchId', id)
    .select('v.*', 'b.DiscountDisabled', 'b.Note', 'b.ReceivedBy', 's.FullName as ReceivedByName')
    .first()
  if (!row) throw new HttpError(404, 'Không tìm thấy lần nhập')
  return toBatchDto(row)
}

export async function toggleBatchDiscount(batchId, disabled) {
  const updated = await knex('StockBatches')
    .where({ BatchId: batchId, Status: 'active' })
    .update({ DiscountDisabled: disabled ? 1 : 0 })
  if (!updated) throw new HttpError(404, 'Không tìm thấy lần nhập hoặc lần nhập đã hủy')
  return getBatchById(batchId)
}

export async function listMovements({ type, productId, limit = 100 } = {}) {
  const q = knex('StockMovements as m')
    .join('Products as p', 'p.ProductId', 'm.ProductId')
    .leftJoin('StockBatches as b', 'b.BatchId', 'm.BatchId')
    .leftJoin('StaffAccounts as s', 's.StaffId', 'm.CreatedBy')
    .leftJoin('OrderItems as oi', 'oi.OrderItemId', 'm.OrderItemId')
    .leftJoin('Orders as o', 'o.OrderId', 'oi.OrderId')
    .select(
      'm.MovementId',
      'm.ProductId',
      'p.Sku',
      'p.ProductName',
      'p.ProductType',
      'p.Unit',
      'm.BatchId',
      'b.BatchCode',
      'm.OrderItemId',
      'o.OrderCode',
      'm.MoveType',
      'm.Quantity',
      'm.Reason',
      'm.CreatedBy',
      's.FullName as CreatedByName',
      'm.CreatedAt',
    )
    .orderBy('m.MovementId', 'desc')
    .limit(limit)

  if (type && type !== 'all') q.where('m.MoveType', type)
  if (productId) q.where('m.ProductId', productId)

  const rows = await q
  return {
    items: rows.map((r) => ({
      id: Number(r.MovementId),
      productId: r.ProductId,
      sku: r.Sku,
      productName: r.ProductName,
      productType: r.ProductType,
      unit: r.Unit,
      batchId: r.BatchId ?? null,
      batchCode: r.BatchCode ?? null,
      orderItemId: r.OrderItemId ?? null,
      orderCode: r.OrderCode ?? null,
      type: r.MoveType,
      qty: r.Quantity,
      reason: r.Reason ?? null,
      createdBy: r.CreatedBy ?? null,
      createdByName: r.CreatedByName ?? null,
      at: r.CreatedAt,
    })),
  }
}

// ===== Phiếu nhập kho nhiều sản phẩm (Staff tạo -> Chủ tiệm Approve / Decline) =====

const baseRequestsQuery = () =>
  knex('StockRequests as r')
    .join('StaffAccounts as reqStaff', 'reqStaff.StaffId', 'r.RequestedBy')
    .leftJoin('StaffAccounts as revStaff', 'revStaff.StaffId', 'r.ReviewedBy')
    .select('r.*', 'reqStaff.FullName as RequestedByName', 'revStaff.FullName as ReviewedByName')

async function fetchItemsMap(requestIds) {
  const map = new Map()
  if (!requestIds.length) return map
  const rows = await knex('StockRequestItems as i')
    .join('Products as p', 'p.ProductId', 'i.ProductId')
    .leftJoin('StockBatches as b', 'b.BatchId', 'i.BatchId')
    .whereIn('i.RequestId', requestIds)
    .select('i.*', 'p.Sku', 'p.ProductName', 'p.ProductType', 'p.Unit', 'b.BatchCode')
    .orderBy('i.LineNum', 'asc')

  for (const row of rows) {
    if (!map.has(row.RequestId)) map.set(row.RequestId, [])
    map.get(row.RequestId).push(toRequestItemDto(row))
  }
  return map
}

async function getRequestById(id) {
  const row = await baseRequestsQuery().where('r.RequestId', id).first()
  if (!row) throw new HttpError(404, 'Không tìm thấy phiếu nhập kho')
  const itemsMap = await fetchItemsMap([row.RequestId])
  return toRequestDto(row, itemsMap.get(row.RequestId) ?? [])
}

export async function listStockRequests({ status, type, from, to, search } = {}) {
  const q = baseRequestsQuery().orderBy('r.RequestId', 'desc')
  if (status && status !== 'all') q.where('r.Status', status)
  if (type && type !== 'all') q.where('r.RequestType', type)
  if (from) q.where('r.RequestedAt', '>=', `${from} 00:00:00`)
  if (to) q.where('r.RequestedAt', '<=', `${to} 23:59:59`)
  if (search) {
    const like = `%${search}%`
    q.where(function () {
      this.where('r.RequestCode', 'like', like)
        .orWhere('r.SupplierName', 'like', like)
        .orWhere('r.Note', 'like', like)
        .orWhereExists(function () {
          this.select(knex.raw('1'))
            .from('StockRequestItems as sri')
            .join('Products as p', 'p.ProductId', 'sri.ProductId')
            .whereRaw('sri.RequestId = r.RequestId')
            .andWhere(function () {
              this.where('p.ProductName', 'like', like).orWhere('p.Sku', 'like', like)
            })
        })
    })
  }

  const [rows, countRow] = await Promise.all([
    q,
    knex('StockRequests').where({ Status: 'pending' }).count('* as n').first(),
  ])
  const itemsMap = await fetchItemsMap(rows.map((r) => r.RequestId))

  return {
    items: rows.map((r) => toRequestDto(r, itemsMap.get(r.RequestId) ?? [])),
    pendingCount: Number(countRow?.n ?? 0),
  }
}

export async function createStockRequest(actorId, { supplierName, note, items }) {
  const tvp = new sql.Table('dbo.StockRequestItemInput')
  tvp.columns.add('LineNum', sql.SmallInt, { nullable: false })
  tvp.columns.add('ProductId', sql.Int, { nullable: false })
  tvp.columns.add('Qty', sql.Int, { nullable: false })
  tvp.columns.add('ExpiryDate', sql.Date, { nullable: true })

  items.forEach((item, idx) => {
    tvp.rows.add(idx + 1, item.productId, item.qty, item.expiryDate ? new Date(`${item.expiryDate}T12:00:00`) : null)
  })

  const { output } = await callSp('sp_StockRequest_Create', {
    input: {
      Items: tvp,
      ActorId: [sql.Int, actorId],
      Note: [sql.NVarChar(200), note ?? null],
      SupplierName: [sql.NVarChar(120), supplierName ?? null],
    },
    output: { RequestId: sql.Int },
  })
  return getRequestById(output.RequestId)
}

export async function createBatchActionRequest(actorId, { type, note, items }) {
  if (type === 'expire') {
    const batchIds = [...new Set(items.map((i) => i.batchId))]
    const dup = await knex('StockRequestItems as i')
      .join('StockRequests as r', 'r.RequestId', 'i.RequestId')
      .join('StockBatches as b', 'b.BatchId', 'i.BatchId')
      .where('r.Status', 'pending')
      .where('r.RequestType', 'expire')
      .whereIn('i.BatchId', batchIds)
      .select('b.BatchCode', 'r.RequestCode')
      .first()
    if (dup) {
      throw new HttpError(409, `Lần nhập ${dup.BatchCode} đã có phiếu xuất hủy ${dup.RequestCode} đang chờ duyệt`)
    }
  }

  const tvp = new sql.Table('dbo.StockRequestBatchActionInput')
  tvp.columns.add('LineNum', sql.SmallInt, { nullable: false })
  tvp.columns.add('BatchId', sql.Int, { nullable: false })
  tvp.columns.add('NewQty', sql.Int, { nullable: true })
  tvp.columns.add('Reason', sql.NVarChar(100), { nullable: true })

  items.forEach((item, idx) => {
    tvp.rows.add(idx + 1, item.batchId, item.newQty ?? null, item.reason ?? null)
  })

  const { output } = await callSp('sp_StockRequest_CreateBatchAction', {
    input: {
      RequestType: [sql.VarChar(10), type],
      Items: tvp,
      ActorId: [sql.Int, actorId],
      Note: [sql.NVarChar(200), note ?? null],
    },
    output: { RequestId: sql.Int },
  })
  return getRequestById(output.RequestId)
}

export async function approveStockRequest(requestId, actorId) {
  await callSp('sp_StockRequest_Approve', {
    input: {
      RequestId: [sql.Int, requestId],
      ActorId: [sql.Int, actorId],
    },
  })

  // Tự động hủy các phiếu xuất hủy trùng lặp còn pending nếu toàn bộ lô trong phiếu đó đã bị hủy
  const stalePending = await knex('StockRequests as r')
    .where({ 'r.Status': 'pending', 'r.RequestType': 'expire' })
    .whereNotExists(
      knex('StockRequestItems as i')
        .join('StockBatches as b', 'b.BatchId', 'i.BatchId')
        .whereRaw('i.RequestId = r.RequestId')
        .where('b.Status', 'active'),
    )
    .select('r.RequestId')
  if (stalePending.length > 0) {
    await knex('StockRequests')
      .whereIn('RequestId', stalePending.map((r) => r.RequestId))
      .update({ Status: 'cancelled' })
  }

  return getRequestById(requestId)
}

export async function rejectStockRequest(requestId, actorId, reason) {
  await callSp('sp_StockRequest_Reject', {
    input: {
      RequestId: [sql.Int, requestId],
      ActorId: [sql.Int, actorId],
      Reason: [sql.NVarChar(200), reason],
    },
  })
  return getRequestById(requestId)
}

export async function cancelStockRequest(requestId, actorId) {
  await callSp('sp_StockRequest_Cancel', {
    input: {
      RequestId: [sql.Int, requestId],
      ActorId: [sql.Int, actorId],
    },
  })
  return getRequestById(requestId)
}
