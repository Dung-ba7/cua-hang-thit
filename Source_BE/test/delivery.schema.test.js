import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assignOrdersSchema,
  completeDeliverySchema,
  confirmCodSchema,
  dutySchema,
  failDeliverySchema,
  submitCodSchema,
} from '../src/modules/delivery/delivery.schema.js'
import { completePickupSchema } from '../src/modules/orders/orders.schema.js'
import { mapOrderDeliveryFields } from '../src/modules/orders/orders.service.js'
import { requireRole } from '../src/middlewares/auth.js'

test('phân công yêu cầu ít nhất một mã đơn và shipper hợp lệ', () => {
  assert.equal(assignOrdersSchema.safeParse({ orderCodes: [], shipperId: 1 }).success, false)
  assert.equal(assignOrdersSchema.safeParse({ orderCodes: ['DH001'], shipperId: '7' }).data.shipperId, 7)
})

test('chạm hoàn tất chỉ chấp nhận phương thức COD hỗ trợ', () => {
  assert.equal(completeDeliverySchema.safeParse({ hasProof: true, codMethod: 'cash', codConfirmed: true }).success, true)
  assert.equal(completeDeliverySchema.safeParse({ codMethod: 'card' }).success, false)
})

test('báo giao thất bại bắt buộc lý do rõ ràng', () => {
  assert.equal(failDeliverySchema.safeParse({ reason: 'x' }).success, false)
  assert.deepEqual(failDeliverySchema.parse({ reason: 'Khách không nghe máy' }), { reason: 'Khách không nghe máy', retryable: true })
})

test('trạng thái nhận đơn chỉ nhận boolean', () => {
  assert.equal(dutySchema.safeParse({ onDuty: true }).success, true)
  assert.equal(dutySchema.safeParse({ onDuty: 'true' }).success, false)
})

test('nộp COD bắt buộc danh sách đơn không rỗng', () => {
  assert.equal(submitCodSchema.safeParse({ orderCodes: [] }).success, false)
  assert.equal(submitCodSchema.safeParse({ orderCodes: ['DH001'] }).success, true)
})

test('đối soát COD không cho số tiền âm và giới hạn lý do lệch', () => {
  assert.equal(confirmCodSchema.safeParse({ receivedAmount: -1 }).success, false)
  assert.equal(confirmCodSchema.safeParse({ receivedAmount: 0, diffReason: 'Kiểm đếm thực tế' }).success, true)
  assert.equal(confirmCodSchema.safeParse({ receivedAmount: 0, diffReason: 'x'.repeat(201) }).success, false)
})

test('hoàn tất nhận tại tiệm không cho số tiền mặt âm', () => {
  assert.equal(completePickupSchema.safeParse({ cashReceived: -1 }).success, false)
  assert.equal(completePickupSchema.safeParse({ cashReceived: 250000 }).success, true)
  assert.equal(completePickupSchema.safeParse({}).success, true)
})

test('các thao tác chuẩn bị hàng chỉ cho Staff', () => {
  const guard = requireRole('staff')
  assert.doesNotThrow(() => guard({ user: { role: 'staff' } }, {}, () => {}))
  assert.throws(
    () => guard({ user: { role: 'owner' } }, {}, () => {}),
    (err) => err.status === 403 && err.code === 51001,
  )
})

test('mapper delivery đưa lần giao mới nhất lên root cho frontend', () => {
  const attempt = {
    assignedAt: '2026-12-15T08:00:00',
    pickedAt: '2026-12-15T08:05:00',
    startedAt: '2026-12-15T08:05:00',
    finishedAt: '2026-12-15T08:30:00',
    result: 'delivered',
    failReason: null,
    proofPhotoUrl: '/uploads/proof/dh001.jpg',
    codMethod: 'cash',
    codAmount: 250000,
  }
  assert.deepEqual(mapOrderDeliveryFields({ ShipperId: 7, ShipperName: 'Võ Minh Tuấn', CodHandoverId: 2, HandoverCode: 'NC0002' }, attempt), {
    shipperId: 7,
    shipperName: 'Võ Minh Tuấn',
    deliveryAttempt: attempt,
    assignedAt: '2026-12-15T08:00:00',
    pickedAt: '2026-12-15T08:05:00',
    startedAt: '2026-12-15T08:05:00',
    deliveredAt: '2026-12-15T08:30:00',
    failReason: null,
    proof: true,
    proofPhotoUrl: '/uploads/proof/dh001.jpg',
    codCollected: true,
    codCollectedAmount: 250000,
    codMethod: 'cash',
    codHandoverId: 2,
    handoverId: 2,
    handoverCode: 'NC0002',
  })
})
