// Test service shipper: chạy logic thật của delivery.service, chỉ thay DB/MinIO/SP bằng mock.
// Nhớ chạy với cờ: node --test --experimental-test-module-mocks (đã để trong script "test").
import test, { beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'
import { HttpError } from '../src/utils/httpError.js'

/* ---------------------------------- Mock + dữ liệu cho từng test ---------------------------------- */
const spCalls = []
const putImageCalls = []
const listAllCalls = []
const getDetailCalls = []

const scene = {}
function resetScene() {
  spCalls.length = 0
  putImageCalls.length = 0
  listAllCalls.length = 0
  getDetailCalls.length = 0
  Object.assign(scene, {
    orders: null, // map OrderCode -> {OrderId, OrderCode}; null = dùng orderRow mặc định
    orderRow: { OrderId: 10, OrderCode: 'DH010' },
    orderDetail: {}, // trộn vào kết quả getOrderDetailByCode
    allOrders: [],
    handoverRow: undefined,
    handoverOrders: [],
    handoverList: [],
    shipperRows: [],
    notifications: [],
    statsRows: [{}],
    pendingCod: {},
    profile: { id: 9, store: { name: 'FreshMeat' } },
    spOutput: {},
    spThrow: null,
    decodeSize: 10,
    putImageUrl: 'http://minio.local/freshmeat/proof/dh010-1.jpg',
    builtCtxs: [],
  })
}
resetScene()

function knexResult(ctx) {
  const t = ctx.table
  if (t === 'Orders') {
    if (ctx.single) {
      const code = ctx.where?.[0]?.OrderCode
      return scene.orders ? scene.orders[code] : scene.orderRow
    }
    return scene.handoverOrders
  }
  if (t === 'vw_ShipperCodPending') return scene.pendingCod
  if (t.startsWith('Notifications')) return scene.notifications
  if (t.startsWith('StaffAccounts')) return scene.shipperRows
  if (t.startsWith('CodHandovers as')) return ctx.single ? scene.handoverRow : scene.handoverList
  return undefined
}

function queryBuilder(table) {
  const ctx = { table, single: false, where: undefined }
  scene.builtCtxs.push(ctx)
  const b = {}
  for (const m of ['andWhere', 'whereIn', 'join', 'leftJoin', 'orderBy', 'limit', 'select']) b[m] = () => b
  b.where = (...a) => { ctx.where = a; return b }
  b.first = () => { ctx.single = true; return b }
  b.then = (onF, onR) => Promise.resolve(knexResult(ctx)).then(onF, onR)
  b.catch = (onR) => Promise.resolve(knexResult(ctx)).catch(onR)
  return b
}
const knex = (table) => queryBuilder(table)
knex.raw = () => Promise.resolve(scene.statsRows)

const sql = { Int: 'Int', Bit: 'Bit', VarChar: (n) => `VarChar(${n})`, NVarChar: (n) => `NVarChar(${n})`, Decimal: (a, b) => `Decimal(${a},${b})` }
async function callSp(name, opts = {}) {
  spCalls.push({ name, input: opts.input, output: opts.output })
  if (scene.spThrow) { const e = scene.spThrow(name, opts.input); if (e) throw e }
  return { output: scene.spOutput ?? {} }
}

function decodeDataUrl(s) {
  if (typeof s !== 'string' || !s.startsWith('data:image/')) return null
  return { buffer: Buffer.alloc(scene.decodeSize), contentType: 'image/jpeg' }
}
async function putImage(objectName, buffer, contentType) {
  putImageCalls.push({ objectName, length: buffer.length, contentType })
  return scene.putImageUrl
}

async function getProfile(id) { return scene.profile ?? { id, store: null } }
async function getOrderDetailByCode(code, opts) { getDetailCalls.push({ code, opts }); return { code, ...scene.orderDetail } }
async function listAllOrders(opts) { listAllCalls.push(opts); return scene.allOrders }

mock.module('../src/db/knex.js', { namedExports: { knex } })
mock.module('../src/db/sp.js', { namedExports: { callSp, sql } })
mock.module('../src/db/minio.js', { namedExports: { decodeDataUrl, putImage } })
mock.module('../src/modules/auth/auth.service.js', { namedExports: { getProfile } })
mock.module('../src/modules/orders/orders.service.js', { namedExports: { getOrderDetailByCode, listAllOrders } })

const service = await import('../src/modules/delivery/delivery.service.js')

beforeEach(resetScene)

/* ===================================== LỌC THEO VAI TRÒ ===================================== */

test('listDeliveryOrders: shipper chỉ thấy đơn của mình, kèm thông tin giao', async () => {
  await service.listDeliveryOrders({ role: 'shipper', id: 7 })
  assert.deepEqual(listAllCalls[0], { includeShipper: true, shipperId: 7, fulfillment: 'delivery' })
})

test('listDeliveryOrders: staff không được kèm thông tin shipper', async () => {
  await service.listDeliveryOrders({ role: 'staff', id: 2 })
  assert.deepEqual(listAllCalls[0], { includeShipper: false, fulfillment: 'delivery' })
})

test('listDeliveryOrders: owner thấy đủ thông tin shipper', async () => {
  await service.listDeliveryOrders({ role: 'owner', id: 1 })
  assert.deepEqual(listAllCalls[0], { includeShipper: true, fulfillment: 'delivery' })
})

/* ===================================== PHÂN QUYỀN XEM ĐƠN ===================================== */

test('getDeliveryOrderDetail: shipper xem đơn của mình → trả về đơn', async () => {
  scene.orderDetail = { shipperId: 7 }
  const order = await service.getDeliveryOrderDetail('DH010', { role: 'shipper', id: 7 })
  assert.equal(order.shipperId, 7)
  assert.equal(getDetailCalls[0].opts.includeShipper, true)
})

test('getDeliveryOrderDetail: shipper xem đơn người khác → 403', async () => {
  scene.orderDetail = { shipperId: 99 }
  await assert.rejects(
    () => service.getDeliveryOrderDetail('DH010', { role: 'shipper', id: 7 }),
    (err) => err instanceof HttpError && err.status === 403,
  )
})

test('getDeliveryOrderDetail: staff không bị chặn 403 và không kèm shipper', async () => {
  scene.orderDetail = { shipperId: 99 }
  await assert.doesNotReject(() => service.getDeliveryOrderDetail('DH010', { role: 'staff', id: 2 }))
  assert.equal(getDetailCalls[0].opts.includeShipper, false)
})

/* ===================================== PHÂN CÔNG (assignOrders) ===================================== */

test('assignOrders: khử trùng lặp mã đơn, chỉ gọi SP một lần cho mỗi đơn', async () => {
  scene.orders = { DH001: { OrderId: 1, OrderCode: 'DH001' }, DH002: { OrderId: 2, OrderCode: 'DH002' } }
  const items = await service.assignOrders(['DH001', 'DH001', 'DH002'], 7, 1)
  assert.equal(spCalls.filter((c) => c.name === 'sp_Delivery_Assign').length, 2)
  assert.equal(items.length, 2)
})

test('assignOrders: lỗi giữa chừng → vẫn giữ đơn đã gán và báo rõ đơn lỗi (409)', async () => {
  scene.orders = {
    DH001: { OrderId: 1, OrderCode: 'DH001' },
    DH002: { OrderId: 2, OrderCode: 'DH002' },
    DH003: { OrderId: 3, OrderCode: 'DH003' },
  }
  scene.spThrow = (_name, input) => (input.OrderId[1] === 2 ? new HttpError(409, 'Shipper tắt nhận đơn') : null)
  await assert.rejects(
    () => service.assignOrders(['DH001', 'DH002', 'DH003'], 7, 1),
    (err) => err.status === 409 && err.message.includes('DH002') && err.message.includes('2/3'),
  )
})

test('assignOrders: một đơn duy nhất lỗi (không tìm thấy) → giữ nguyên lỗi gốc 404', async () => {
  scene.orders = {} // mọi mã → không tìm thấy
  await assert.rejects(
    () => service.assignOrders(['DHX'], 7, 1),
    (err) => err instanceof HttpError && err.status === 404,
  )
})

/* ===================================== HOÀN TẤT GIAO (completeDelivery) ===================================== */

test('complete: ảnh base64 hợp lệ → upload MinIO, SP nhận URL ảnh + COD', async () => {
  const order = await service.completeDelivery('DH010', 7, { proofPhoto: 'data:image/jpeg;base64,Rk0=', codMethod: 'cash', codConfirmed: true })
  assert.equal(putImageCalls.length, 1)
  const sp = spCalls.find((c) => c.name === 'sp_Delivery_Complete')
  assert.equal(sp.input.ProofPhotoUrl[1], scene.putImageUrl)
  assert.equal(sp.input.CodMethod[1], 'cash')
  assert.equal(sp.input.CodConfirmed[1], true)
  assert.equal(order.code, 'DH010')
})

test('complete: ảnh base64 hỏng → 400, không gọi SP', async () => {
  await assert.rejects(
    () => service.completeDelivery('DH010', 7, { proofPhoto: 'rác-không-phải-ảnh' }),
    (err) => err.status === 400 && /không hợp lệ/.test(err.message),
  )
  assert.equal(spCalls.some((c) => c.name === 'sp_Delivery_Complete'), false)
})

test('complete: ảnh quá 8MB → 400', async () => {
  scene.decodeSize = 8_000_001
  await assert.rejects(
    () => service.completeDelivery('DH010', 7, { proofPhoto: 'data:image/jpeg;base64,Rk0=' }),
    (err) => err.status === 400 && /quá lớn/.test(err.message),
  )
})

test('complete: không có ảnh base64 → dùng proofPhotoUrl sẵn có, không upload', async () => {
  const url = '/uploads/proof/cu.jpg'
  await service.completeDelivery('DH010', 7, { proofPhotoUrl: url })
  assert.equal(putImageCalls.length, 0)
  const sp = spCalls.find((c) => c.name === 'sp_Delivery_Complete')
  assert.equal(sp.input.ProofPhotoUrl[1], url)
})

test('complete: không có bằng chứng nào → 400 "Cần chụp ảnh"', async () => {
  await assert.rejects(
    () => service.completeDelivery('DH010', 7, {}),
    (err) => err.status === 400 && /Cần chụp ảnh/.test(err.message),
  )
})

test('complete: có cả base64 lẫn URL → ưu tiên ảnh vừa chụp (upload)', async () => {
  await service.completeDelivery('DH010', 7, { proofPhoto: 'data:image/jpeg;base64,Rk0=', proofPhotoUrl: '/uploads/cu.jpg' })
  assert.equal(putImageCalls.length, 1)
  const sp = spCalls.find((c) => c.name === 'sp_Delivery_Complete')
  assert.equal(sp.input.ProofPhotoUrl[1], scene.putImageUrl)
})

/* ===================================== BÁO THẤT BẠI (failDelivery) ===================================== */

test('fail: retryable = true → Result "failed"', async () => {
  await service.failDelivery('DH010', 7, { reason: 'Không liên lạc được', retryable: true })
  const sp = spCalls.find((c) => c.name === 'sp_Delivery_Fail')
  assert.equal(sp.input.Result[1], 'failed')
  assert.equal(sp.input.Reason[1], 'Không liên lạc được')
})

test('fail: retryable = false → Result "refused"', async () => {
  await service.failDelivery('DH010', 7, { reason: 'Khách từ chối', retryable: false })
  const sp = spCalls.find((c) => c.name === 'sp_Delivery_Fail')
  assert.equal(sp.input.Result[1], 'refused')
})

/* ===================================== START / DUTY ===================================== */

test('startDelivery: gọi sp_Delivery_Start với đúng OrderId/ShipperId', async () => {
  await service.startDelivery('DH010', 7)
  const sp = spCalls.find((c) => c.name === 'sp_Delivery_Start')
  assert.equal(sp.input.OrderId[1], 10)
  assert.equal(sp.input.ShipperId[1], 7)
})

test('setDuty: gọi SP và trả lại trạng thái onDuty', async () => {
  const res = await service.setDuty(7, false)
  assert.deepEqual(res, { onDuty: false })
  const sp = spCalls.find((c) => c.name === 'sp_Shipper_SetDuty')
  assert.equal(sp.input.OnDuty[1], false)
})

/* ===================================== NỘP & ĐỐI SOÁT COD ===================================== */

test('submitCod: kiểm tra từng đơn, gọi SP gom COD, trả biên bản vừa tạo', async () => {
  scene.orders = { DH001: { OrderId: 1, OrderCode: 'DH001' }, DH002: { OrderId: 2, OrderCode: 'DH002' } }
  scene.spOutput = { HandoverId: 55 }
  scene.handoverRow = { HandoverId: 55, HandoverCode: 'NC0055', ShipperId: 7, ShipperName: 'Tuấn', ExpectedAmount: 500000, ReceivedAmount: null, DiffReason: null, Status: 'pending' }
  scene.handoverOrders = [{ OrderCode: 'DH001', Total: 250000 }, { OrderCode: 'DH002', Total: 250000 }]
  const h = await service.submitCod(7, ['DH001', 'DH001', 'DH002'])
  assert.equal(spCalls.filter((c) => c.name === 'sp_Cod_Submit').length, 1)
  assert.equal(h.id, 55)
  assert.equal(h.code, 'NC0055')
  assert.equal(h.expected, 500000)
  assert.deepEqual(h.orderCodes, ['DH001', 'DH002'])
})

test('getHandover: thiếu HandoverCode → sinh mã BG-0001; ReceivedAmount null giữ null', async () => {
  scene.handoverRow = { HandoverId: 1, HandoverCode: null, ShipperId: 7, ShipperName: 'Tuấn', ExpectedAmount: 300000, ReceivedAmount: null, DiffReason: null, Status: 'pending' }
  scene.handoverOrders = [{ OrderCode: 'DH001', Total: 300000 }]
  const h = await service.getHandover(1)
  assert.equal(h.code, 'BG-0001')
  assert.equal(h.received, null)
  assert.equal(h.expected, 300000)
})

test('getHandover: không tìm thấy biên bản → 404', async () => {
  scene.handoverRow = undefined
  await assert.rejects(() => service.getHandover(999), (err) => err.status === 404)
})

test('confirmCod: gọi SP với số tiền + lý do lệch rồi trả biên bản đã xác nhận', async () => {
  scene.handoverRow = { HandoverId: 2, HandoverCode: 'NC0002', ShipperId: 7, ShipperName: 'Tuấn', ExpectedAmount: 500000, ReceivedAmount: 480000, DiffReason: 'Thiếu 20k', Status: 'confirmed' }
  scene.handoverOrders = []
  const h = await service.confirmCod(2, 1, { receivedAmount: 480000, diffReason: 'Thiếu 20k' })
  const sp = spCalls.find((c) => c.name === 'sp_Cod_Confirm')
  assert.equal(sp.input.ReceivedAmount[1], 480000)
  assert.equal(sp.input.DiffReason[1], 'Thiếu 20k')
  assert.equal(h.received, 480000)
})

test('listHandovers: gom đơn 1 lượt (không N+1), shipper chỉ lọc của mình, owner lấy tất cả', async () => {
  const hrow = { HandoverId: 1, HandoverCode: 'NC0001', ShipperId: 7, ShipperName: 'Tuấn', ExpectedAmount: 100000, ReceivedAmount: null, DiffReason: null, Status: 'pending' }
  scene.handoverList = [hrow]
  scene.handoverOrders = [{ OrderCode: 'DH001', CodHandoverId: 1 }]

  const list = await service.listHandovers({ role: 'shipper', id: 7 })
  assert.equal(list.length, 1)
  assert.deepEqual(list[0].orderCodes, ['DH001'])
  let listCtx = scene.builtCtxs.find((c) => c.table === 'CodHandovers as h' && !c.single)
  assert.deepEqual(listCtx.where, ['h.ShipperId', 7])

  resetScene()
  scene.handoverList = [hrow]
  scene.handoverOrders = [{ OrderCode: 'DH001', CodHandoverId: 1 }]
  await service.listHandovers({ role: 'owner', id: 1 })
  listCtx = scene.builtCtxs.find((c) => c.table === 'CodHandovers as h' && !c.single)
  assert.equal(listCtx.where, undefined)
})

/* ===================================== HỒ SƠ SHIPPER (thống kê) ===================================== */

test('getShipperProfile: tính tỉ lệ thành công, làm tròn thời gian giao, COD đang giữ', async () => {
  scene.statsRows = [{ deliveredToday: 2, failedToday: 1, deliveredTotal: 8, failedTotal: 2, avgDeliveryMin: 34.6 }]
  scene.pendingCod = { Orders: 3, CashHeld: 450000 }
  scene.notifications = [{ NotificationId: 1, Category: 'delivery', Title: 't', Body: 'b', LinkUrl: '/shipper/orders/DH001', IsRead: 0, CreatedAt: '2026-12-15T08:00:00' }]
  const res = await service.getShipperProfile(7)
  assert.equal(res.stats.successRate, 80) // 8 / (8+2)
  assert.equal(res.stats.avgDeliveryMin, 35) // làm tròn 34.6
  assert.equal(res.stats.codHeld, 450000)
  assert.equal(res.stats.codPendingOrders, 3)
  assert.equal(res.notifications[0].isRead, false)
})

test('getShipperProfile: chưa giao đơn nào → tỉ lệ 100%, thời gian trung bình null', async () => {
  scene.statsRows = [{ deliveredToday: 0, failedToday: 0, deliveredTotal: 0, failedTotal: 0, avgDeliveryMin: null }]
  scene.pendingCod = undefined
  scene.notifications = []
  const res = await service.getShipperProfile(7)
  assert.equal(res.stats.successRate, 100)
  assert.equal(res.stats.avgDeliveryMin, null)
  assert.equal(res.stats.codHeld, 0)
})
