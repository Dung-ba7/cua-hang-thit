import { knex } from '../../db/knex.js'
import { callSp, sql } from '../../db/sp.js'
import { HttpError } from '../../utils/httpError.js'
import { getOrderDetailByCode, listAllOrders } from '../orders/orders.service.js'

async function orderIdFor(code) {
  const row = await knex('Orders').where({ OrderCode: code }).first('OrderId', 'OrderCode')
  if (!row) throw new HttpError(404, `Không tìm thấy đơn ${code}`)
  return row
}

export async function listDeliveryOrders(user) {
  // Staff không được thấy thông tin giao của shipper — chỉ Chủ tiệm và Shipper nhận đủ
  const orders = await listAllOrders({ includeShipper: user.role !== 'staff' })
  if (user.role === 'shipper') return orders.filter((o) => o.shipperId === user.id)
  return orders
}

export async function listShippers() {
  const rows = await knex('StaffAccounts as s')
    .where({ 's.RoleCode': 'shipper', 's.Status': 'active' })
    .orderBy([{ column: 's.IsOnDuty', order: 'desc' }, { column: 's.FullName', order: 'asc' }])
    .select('s.StaffId', 's.FullName', 's.Phone', 's.Vehicle', 's.IsOnDuty')
  return rows.map((s) => ({ id: s.StaffId, name: s.FullName, phone: s.Phone, vehicle: s.Vehicle, onDuty: Boolean(s.IsOnDuty) }))
}

export async function assignOrders(orderCodes, shipperId, actorId) {
  const items = []
  for (const code of [...new Set(orderCodes)]) {
    const order = await orderIdFor(code)
    await callSp('sp_Delivery_Assign', { input: { OrderId: [sql.Int, order.OrderId], ShipperId: [sql.Int, shipperId], ActorId: [sql.Int, actorId] } })
    items.push(await getOrderDetailByCode(code))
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
  const proof = body.proofPhotoUrl || (body.hasProof === false ? '' : `/uploads/proof/${order.OrderCode.toLowerCase()}.jpg`)
  await callSp('sp_Delivery_Complete', { input: {
    OrderId: [sql.Int, order.OrderId], ShipperId: [sql.Int, shipperId], ProofPhotoUrl: [sql.VarChar(300), proof],
    CodMethod: [sql.VarChar(10), body.codMethod ?? null], CodConfirmed: [sql.Bit, body.codConfirmed ?? false],
  } })
  return getOrderDetailByCode(code)
}

export async function failDelivery(code, shipperId, body) {
  const order = await orderIdFor(code)
  await callSp('sp_Delivery_Fail', { input: {
    OrderId: [sql.Int, order.OrderId], ShipperId: [sql.Int, shipperId], Result: [sql.VarChar(12), body.retryable ? 'failed' : 'refused'], Reason: [sql.NVarChar(200), body.reason],
  } })
  return getOrderDetailByCode(code)
}

export async function setDuty(shipperId, onDuty) {
  await callSp('sp_Shipper_SetDuty', { input: { ShipperId: [sql.Int, shipperId], OnDuty: [sql.Bit, onDuty] } })
  return { onDuty }
}

export async function submitCod(shipperId, orderCodes) {
  for (const code of [...new Set(orderCodes)]) await orderIdFor(code)
  const { output } = await callSp('sp_Cod_Submit', { input: { ShipperId: [sql.Int, shipperId] }, output: { HandoverId: sql.Int } })
  return getHandover(output.HandoverId)
}

export async function getHandover(id) {
  const row = await knex('CodHandovers as h').join('StaffAccounts as s', 's.StaffId', 'h.ShipperId').leftJoin('StaffAccounts as r', 'r.StaffId', 'h.ReceivedBy')
    .where('h.HandoverId', id).first('h.*', 's.FullName as ShipperName', 'r.FullName as ReceiverName')
  if (!row) throw new HttpError(404, 'Không tìm thấy biên bản COD')
  const orders = await knex('Orders').where({ CodHandoverId: id }).select('OrderCode', 'Total')
  const orderCodes = orders.map((o) => o.OrderCode)
  return { id: row.HandoverId, code: row.HandoverCode ?? `BG-${String(row.HandoverId).padStart(4, '0')}`, shipperId: row.ShipperId, shipperName: row.ShipperName, expected: Number(row.ExpectedAmount), received: row.ReceivedAmount == null ? null : Number(row.ReceivedAmount), diffReason: row.DiffReason, status: row.Status, receiverName: row.ReceiverName, createdAt: row.CreatedAt, confirmedAt: row.ConfirmedAt, orderCodes, orderIds: orderCodes }
}

export async function listHandovers(user) {
  const q = knex('CodHandovers').orderBy('CreatedAt', 'desc').select('HandoverId')
  if (user.role === 'shipper') q.where({ ShipperId: user.id })
  const rows = await q
  return Promise.all(rows.map((r) => getHandover(r.HandoverId)))
}

export async function confirmCod(id, actorId, body) {
  await callSp('sp_Cod_Confirm', { input: { HandoverId: [sql.Int, id], ActorId: [sql.Int, actorId], ReceivedAmount: [sql.Decimal(12, 0), body.receivedAmount], DiffReason: [sql.NVarChar(200), body.diffReason ?? null] } })
  return getHandover(id)
}
