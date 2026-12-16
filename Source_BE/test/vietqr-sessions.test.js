import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildMockQrPayload, createQrSessionId, verifyMockQrPayload } from '../src/utils/mockQr.js'
import { confirmQrPaymentSchema, failQrPaymentSchema } from '../src/modules/storefront/storefront.schema.js'

const sampleOrder = {
  orderCode: 'DH261216001',
  total: 1010000,
  receiverName: 'Nguyễn Hoàng Minh',
  receiverPhone: '0912345678',
  fulfillment: 'delivery',
  slotDate: '2026-12-17',
  slotLabel: '05:00 – 06:00',
  store: {
    bankName: 'Vietcombank',
    bankAccount: '0071001234567',
    bin: '970436',
  },
  lines: [
    { productName: 'Muối tiêu chanh', qty: 1 },
    { productName: 'Thịt heo xay', qty: 1 },
    { productName: 'Set lẩu gà lá é 3 người', qty: 1 },
  ],
}

test('buildMockQrPayload nhúng đầy đủ thông tin đơn hàng và ký HMAC-SHA256 hợp lệ', () => {
  const sid = createQrSessionId(sampleOrder.orderCode, 1)
  const { data, qrCode } = buildMockQrPayload({
    order: sampleOrder,
    sessionId: sid,
    attemptNo: 1,
    issuedAt: '2026-12-16T19:50:00',
    expiresAt: '2026-12-16T19:55:00',
  })

  assert.equal(data.orderCode, 'DH261216001')
  assert.equal(data.amount, 1010000)
  assert.equal(data.receiver, 'Nguyễn Hoàng Minh')
  assert.equal(data.phone, '0912345678')
  assert.equal(data.attempt, 1)
  assert.ok(data.items.includes('3 SP'))
  assert.ok(data.sig && data.sig.length === 64)

  const check = verifyMockQrPayload(qrCode)
  assert.equal(check.valid, true)
  assert.equal(check.data.sid, sid)
})

test('đổi mã QR mới tạo ra sid, exp, sig và chuỗi QR khác hẳn mã cũ', () => {
  const sid1 = createQrSessionId(sampleOrder.orderCode, 1)
  const sid2 = createQrSessionId(sampleOrder.orderCode, 2)
  const qr1 = buildMockQrPayload({
    order: sampleOrder,
    sessionId: sid1,
    attemptNo: 1,
    issuedAt: '2026-12-16T19:50:00',
    expiresAt: '2026-12-16T19:55:00',
  })
  const qr2 = buildMockQrPayload({
    order: sampleOrder,
    sessionId: sid2,
    attemptNo: 2,
    issuedAt: '2026-12-16T19:55:00',
    expiresAt: '2026-12-16T20:00:00',
  })

  assert.notEqual(qr1.data.sid, qr2.data.sid)
  assert.notEqual(qr1.data.sig, qr2.data.sig)
  assert.notEqual(qr1.qrCode, qr2.qrCode)
  assert.equal(qr2.data.orderCode, qr1.data.orderCode)
  assert.equal(qr2.data.amount, qr1.data.amount)
})

test('verifyMockQrPayload từ chối khi dữ liệu đơn trong QR bị chỉnh sửa', () => {
  const sid = createQrSessionId(sampleOrder.orderCode, 1)
  const { data } = buildMockQrPayload({
    order: sampleOrder,
    sessionId: sid,
    attemptNo: 1,
    issuedAt: '2026-12-16T19:50:00',
    expiresAt: '2026-12-16T19:55:00',
  })

  const tampered = JSON.stringify({ ...data, amount: 1000 })
  const check = verifyMockQrPayload(tampered)
  assert.equal(check.valid, false)
})

test('schema xác nhận và giả lập thất bại chấp nhận payload rỗng hoặc có sessionId', () => {
  assert.deepEqual(confirmQrPaymentSchema.parse(undefined), {})
  assert.equal(confirmQrPaymentSchema.parse({ sessionId: 'QRDH261216001-01-AABBCC' }).sessionId, 'QRDH261216001-01-AABBCC')
  assert.deepEqual(failQrPaymentSchema.parse(undefined), {})
  assert.equal(failQrPaymentSchema.parse({ reason: 'Bank timeout' }).reason, 'Bank timeout')
})
