import { knex } from '../../db/knex.js'
import { decodeDataUrl, putImage } from '../../db/minio.js'
import { callSp, sql } from '../../db/sp.js'
import { HttpError } from '../../utils/httpError.js'
import { getProfile } from '../auth/auth.service.js'
import { getOrderDetailByCode, listAllOrders } from '../orders/orders.service.js'

async function orderIdFor(code) {
  const row = await knex('Orders').where({ OrderCode: code }).first('OrderId', 'OrderCode')
  if (!row) throw new HttpError(404, `Không tìm thấy đơn ${code}`)
  return row
}

export async function listDeliveryOrders(user) {
  // Lọc theo vai: shipper chỉ thấy ĐƠN CỦA MÌNH (truyền shipperId); staff không được kèm thông tin shipper; chủ tiệm thấy đủ.
  // [Sửa nhanh] Cho staff xem luôn thông tin shipper.
  //   Trước: return listAllOrders({ includeShipper: user.role !== 'staff', fulfillment: 'delivery' })
  //   Sau:   return listAllOrders({ includeShipper: true, fulfillment: 'delivery' })
  if (user.role === 'shipper') {
    return listAllOrders({ includeShipper: true, shipperId: user.id, fulfillment: 'delivery' })
  }
  return listAllOrders({ includeShipper: user.role !== 'staff', fulfillment: 'delivery' })
}

export async function getDeliveryOrderDetail(code, user) {
  // [Sửa nhanh] Cho staff thấy thông tin shipper.
  //   Trước: getOrderDetailByCode(code, { includeShipper: user.role !== 'staff' })
  //   Sau:   getOrderDetailByCode(code, { includeShipper: true })
  const order = await getOrderDetailByCode(code, { includeShipper: user.role !== 'staff' })
  // Chốt bảo mật: shipper chỉ được mở đơn phân công cho chính mình, đơn người khác là chặn 403.
  // [Sửa nhanh] Đổi lời báo lỗi 403.
  //   Trước: throw new HttpError(403, 'Đơn hàng này không được phân công cho bạn')
  //   Sau:   throw new HttpError(403, 'Bạn chỉ được xem đơn của mình')
  if (user.role === 'shipper' && order.shipperId !== user.id) {
    throw new HttpError(403, 'Đơn hàng này không được phân công cho bạn')
  }
  return order
}

export async function getShipperProfile(shipperId) {
  const [profile, [statsRow], pendingCod, notifications] = await Promise.all([
    getProfile(shipperId),
    knex.raw(
      `DECLARE @today DATE = CAST(SYSDATETIME() AS DATE);
       SELECT
         COUNT(CASE WHEN a.Result = 'delivered' AND CAST(a.FinishedAt AS DATE) = @today THEN 1 END) AS deliveredToday,
         COUNT(CASE WHEN a.Result IN ('failed', 'refused') AND CAST(a.FinishedAt AS DATE) = @today THEN 1 END) AS failedToday,
         COUNT(CASE WHEN a.Result = 'delivered' THEN 1 END) AS deliveredTotal,
         COUNT(CASE WHEN a.Result IN ('failed', 'refused') THEN 1 END) AS failedTotal,
         AVG(CASE WHEN a.Result = 'delivered' AND a.PickedAt IS NOT NULL AND a.FinishedAt IS NOT NULL
                  THEN DATEDIFF(MINUTE, a.PickedAt, a.FinishedAt) * 1.0 END) AS avgDeliveryMin
       FROM dbo.DeliveryAttempts a
       WHERE a.ShipperId = ?`,
      [shipperId],
    ),
    knex('vw_ShipperCodPending').where({ ShipperId: shipperId }).first('Orders', 'CashHeld'),
    knex('Notifications as n')
      .leftJoin('Orders as o', knex.raw("n.LinkUrl = CONCAT('/shipper/orders/', o.OrderId)"))
      .where('n.RecipientId', shipperId)
      .orderBy('n.CreatedAt', 'desc')
      .limit(20)
      .select(
        'n.NotificationId',
        'n.Category',
        'n.Title',
        'n.Body',
        knex.raw("CASE WHEN o.OrderCode IS NOT NULL THEN CONCAT('/shipper/orders/', o.OrderCode) ELSE n.LinkUrl END AS LinkUrl"),
        'n.IsRead',
        'n.CreatedAt',
      ),
  ])

  const deliveredToday = Number(statsRow?.deliveredToday ?? 0)
  const failedToday = Number(statsRow?.failedToday ?? 0)
  const deliveredTotal = Number(statsRow?.deliveredTotal ?? 0)
  const failedTotal = Number(statsRow?.failedTotal ?? 0)
  const totalFinished = deliveredTotal + failedTotal

  return {
    profile,
    store: profile.store,
    stats: {
      deliveredToday,
      failedToday,
      deliveredTotal,
      failedTotal,
      successRate: totalFinished ? Math.round((deliveredTotal / totalFinished) * 100) : 100,
      avgDeliveryMin: statsRow?.avgDeliveryMin != null ? Math.round(Number(statsRow.avgDeliveryMin)) : null,
      codHeld: Number(pendingCod?.CashHeld ?? 0),
      codPendingOrders: Number(pendingCod?.Orders ?? 0),
    },
    notifications: notifications.map((n) => ({
      id: n.NotificationId,
      category: n.Category,
      title: n.Title,
      body: n.Body,
      linkUrl: n.LinkUrl,
      isRead: Boolean(n.IsRead),
      createdAt: n.CreatedAt,
    })),
  }
}

export async function listShippers() {
  const rows = await knex('StaffAccounts as s')
    .where({ 's.RoleCode': 'shipper', 's.Status': 'active' })
    .orderBy([{ column: 's.IsOnDuty', order: 'desc' }, { column: 's.FullName', order: 'asc' }])
    .select('s.StaffId', 's.FullName', 's.Phone', 's.Vehicle', 's.IsOnDuty')
  return rows.map((s) => ({ id: s.StaffId, name: s.FullName, phone: s.Phone, vehicle: s.Vehicle, onDuty: Boolean(s.IsOnDuty) }))
}

export async function assignOrders(orderCodes, shipperId, actorId) {
  // Gán từng đơn một (mỗi SP tự có transaction riêng). Chết ngay ở đơn đầu thì mấy đơn gán xong trước đó
  // bị giấu mất, nên gom lỗi lại báo một thể cho chủ tiệm biết đơn nào không gán được.
  const items = []
  const failures = []
  for (const code of [...new Set(orderCodes)]) {
    try {
      const order = await orderIdFor(code)
      await callSp('sp_Delivery_Assign', { input: { OrderId: [sql.Int, order.OrderId], ShipperId: [sql.Int, shipperId], ActorId: [sql.Int, actorId] } })
      items.push(await getOrderDetailByCode(code))
    } catch (err) {
      failures.push({ code, err })
    }
  }
  if (failures.length) {
    // Chỉ 1 đơn mà fail sạch thì trả luôn lỗi gốc cho FE (còn đủ status/code).
    if (failures.length === 1 && items.length === 0) throw failures[0].err
    const detail = failures.map((f) => `${f.code} (${f.err.message})`).join('; ')
    const prefix = items.length ? `Đã phân công ${items.length}/${items.length + failures.length} đơn. ` : ''
    throw new HttpError(items.length ? 409 : 400, `${prefix}Không phân công được: ${detail}`)
  }
  return items
}

export async function unassignOrder(code, actorId) {
  const order = await orderIdFor(code)
  await callSp('sp_Delivery_Unassign', { input: { OrderId: [sql.Int, order.OrderId], ActorId: [sql.Int, actorId] } })
  return getOrderDetailByCode(code)
}

export async function startDelivery(code, shipperId) {
  const order = await orderIdFor(code)
  await callSp('sp_Delivery_Start', { input: { OrderId: [sql.Int, order.OrderId], ShipperId: [sql.Int, shipperId] } })
  return getOrderDetailByCode(code)
}

export async function completeDelivery(code, shipperId, body) {
  const order = await orderIdFor(code)
  // Ưu tiên ảnh vừa chụp (data URL base64) → upload lên MinIO lấy URL thật.
  // Nếu không có ảnh base64 thì chấp nhận proofPhotoUrl đã có sẵn.
  let proof = ''
  if (body.proofPhoto) {
    const decoded = decodeDataUrl(body.proofPhoto)
    if (!decoded) throw new HttpError(400, 'Ảnh bằng chứng không hợp lệ')
    // [Sửa nhanh] Đổi cỡ ảnh tối đa (CHỐT THẬT ở server; nhớ chỉnh khớp file.size ở FE + body limit ở app.js).
    //   Trước: if (decoded.buffer.length > 20_000_000) throw new HttpError(400, 'Ảnh bằng chứng quá lớn (tối đa 20MB)')
    //   Sau:   if (decoded.buffer.length > 5_000_000)  throw new HttpError(400, 'Ảnh bằng chứng quá lớn (tối đa 5MB)')
    if (decoded.buffer.length > 20_000_000) throw new HttpError(400, 'Ảnh bằng chứng quá lớn (tối đa 20MB)')
    // [Sửa nhanh] Chỉ nhận JPEG/PNG: thêm dòng
    //   if (!['image/jpeg','image/png'].includes(decoded.contentType)) throw new HttpError(400, 'Chỉ nhận ảnh JPEG/PNG')
    const objectName = `proof/${order.OrderCode.toLowerCase()}-${Date.now()}`
    proof = await putImage(objectName, decoded.buffer, decoded.contentType)
  } else if (body.proofPhotoUrl) {
    // [Sửa nhanh] Bắt buộc ảnh VỪA CHỤP (không nhận URL cũ): xóa nguyên nhánh else if này đi.
    proof = body.proofPhotoUrl
  }
  // [Sửa nhanh] Ảnh bằng chứng đang BẮT BUỘC. Muốn cho hoàn tất không cần ảnh thì bỏ dòng throw dưới (không khuyến khích).
  if (!proof) throw new HttpError(400, 'Cần chụp ảnh bằng chứng giao hàng')
  await callSp('sp_Delivery_Complete', {
    input: {
      OrderId: [sql.Int, order.OrderId], ShipperId: [sql.Int, shipperId], ProofPhotoUrl: [sql.VarChar(300), proof],
      CodMethod: [sql.VarChar(10), body.codMethod ?? null], CodConfirmed: [sql.Bit, body.codConfirmed ?? false],
    }
  })
  return getOrderDetailByCode(code)
}

export async function failDelivery(code, shipperId, body) {
  const order = await orderIdFor(code)
  // retryable=true → 'failed' (đơn chờ giao lại); false → 'refused' (khách từ chối, đơn hoàn về + tự hoàn tiền trong SP).
  // Luật "giao hụt tối đa 2 lần" nằm ở sp_Delivery_Assign, không phải ở đây.
  await callSp('sp_Delivery_Fail', {
    input: {
      OrderId: [sql.Int, order.OrderId], ShipperId: [sql.Int, shipperId], Result: [sql.VarChar(12), body.retryable ? 'failed' : 'refused'], Reason: [sql.NVarChar(200), body.reason],
    }
  })
  return getOrderDetailByCode(code)
}

export async function setDuty(shipperId, onDuty) {
  await callSp('sp_Shipper_SetDuty', { input: { ShipperId: [sql.Int, shipperId], OnDuty: [sql.Bit, onDuty] } })
  return { onDuty }
}

export async function submitCod(shipperId) {
  // sp_Cod_Submit tự gom toàn bộ COD đang giữ của shipper, không cần truyền danh sách đơn.
  const { output } = await callSp('sp_Cod_Submit', { input: { ShipperId: [sql.Int, shipperId] }, output: { HandoverId: sql.Int } })
  return getHandover(output.HandoverId)
}

// Query gốc cho biên bản COD, kèm tên shipper và tên người nhận.
const handoverQuery = () =>
  knex('CodHandovers as h')
    .join('StaffAccounts as s', 's.StaffId', 'h.ShipperId')
    .leftJoin('StaffAccounts as r', 'r.StaffId', 'h.ReceivedBy')
    .select('h.*', 's.FullName as ShipperName', 'r.FullName as ReceiverName')

// Một dòng biên bản + danh sách mã đơn → DTO trả cho FE.
function mapHandover(row, orderCodes) {
  return {
    id: row.HandoverId,
    code: row.HandoverCode ?? `BG-${String(row.HandoverId).padStart(4, '0')}`,
    shipperId: row.ShipperId,
    shipperName: row.ShipperName,
    expected: Number(row.ExpectedAmount),
    received: row.ReceivedAmount == null ? null : Number(row.ReceivedAmount),
    diffReason: row.DiffReason,
    status: row.Status,
    receiverName: row.ReceiverName,
    receivedBy: row.ReceiverName,
    createdAt: row.CreatedAt,
    confirmedAt: row.ConfirmedAt,
    orderCodes,
    orderIds: orderCodes,
  }
}

export async function getHandover(id) {
  const row = await handoverQuery().where('h.HandoverId', id).first()
  if (!row) throw new HttpError(404, 'Không tìm thấy biên bản COD')
  const orders = await knex('Orders').where({ CodHandoverId: id }).select('OrderCode')
  return mapHandover(row, orders.map((o) => o.OrderCode))
}

export async function listHandovers(user) {
  const q = handoverQuery().orderBy('h.CreatedAt', 'desc')
  if (user.role === 'shipper') q.where('h.ShipperId', user.id)
  const rows = await q
  if (!rows.length) return []
  // Lấy mã đơn của mọi biên bản trong 1 query rồi gom theo HandoverId — tránh N+1 (trước mỗi biên bản 2 query).
  const orders = await knex('Orders').whereIn('CodHandoverId', rows.map((r) => r.HandoverId)).select('OrderCode', 'CodHandoverId')
  const codesByHandover = new Map()
  for (const o of orders) {
    const list = codesByHandover.get(o.CodHandoverId)
    if (list) list.push(o.OrderCode)
    else codesByHandover.set(o.CodHandoverId, [o.OrderCode])
  }
  return rows.map((r) => mapHandover(r, codesByHandover.get(r.HandoverId) ?? []))
}

export async function confirmCod(id, actorId, body) {
  await callSp('sp_Cod_Confirm', { input: { HandoverId: [sql.Int, id], ActorId: [sql.Int, actorId], ReceivedAmount: [sql.Decimal(12, 0), body.receivedAmount], DiffReason: [sql.NVarChar(200), body.diffReason ?? null] } })
  return getHandover(id)
}
