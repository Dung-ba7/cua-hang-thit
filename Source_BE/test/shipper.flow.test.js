// Test shipper phần không đụng DB — chạy thẳng bằng `node --test`.
// Gồm validate schema đầu vào, giải mã ảnh bằng chứng (decodeDataUrl) và mapper dữ liệu giao.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assignOrdersSchema,
  completeDeliverySchema,
  confirmCodSchema,
  dutySchema,
  failDeliverySchema,
  handoverParamSchema,
  orderCodeParamSchema,
  submitCodSchema,
} from '../src/modules/delivery/delivery.schema.js'
import { decodeDataUrl } from '../src/db/minio.js'
import { mapOrderDeliveryFields } from '../src/modules/orders/orders.service.js'

/* ===================================== SCHEMA — PHÂN CÔNG ===================================== */

test('assign: loại shipperId 0 hoặc âm, ép chuỗi số, chuẩn hoá mã đơn', () => {
  assert.equal(assignOrdersSchema.safeParse({ orderCodes: ['DH001'], shipperId: 0 }).success, false)
  assert.equal(assignOrdersSchema.safeParse({ orderCodes: ['DH001'], shipperId: -3 }).success, false)
  const ok = assignOrdersSchema.parse({ orderCodes: ['  DH001  ', 'DH002'], shipperId: '7' })
  assert.deepEqual(ok, { orderCodes: ['DH001', 'DH002'], shipperId: 7 })
})

test('assign: mã đơn rỗng hoặc quá 20 ký tự đều bị loại', () => {
  assert.equal(assignOrdersSchema.safeParse({ orderCodes: [''], shipperId: 1 }).success, false)
  assert.equal(assignOrdersSchema.safeParse({ orderCodes: ['x'.repeat(21)], shipperId: 1 }).success, false)
})

/* ===================================== SCHEMA — HOÀN TẤT GIAO ===================================== */

test('complete: chấp nhận cả cash lẫn transfer, cho codMethod = null', () => {
  assert.equal(completeDeliverySchema.safeParse({ proofPhotoUrl: '/p.jpg', codMethod: 'transfer', codConfirmed: true }).success, true)
  assert.equal(completeDeliverySchema.safeParse({ codMethod: null }).success, true)
  assert.equal(completeDeliverySchema.safeParse({}).success, true)
})

test('complete: proofPhotoUrl quá 300 ký tự và proofPhoto quá giới hạn base64 bị loại', () => {
  assert.equal(completeDeliverySchema.safeParse({ proofPhotoUrl: 'x'.repeat(301) }).success, false)
  assert.equal(completeDeliverySchema.safeParse({ proofPhoto: 'x'.repeat(28_000_001) }).success, false)
})

/* ===================================== SCHEMA — BÁO THẤT BẠI ===================================== */

test('fail: retryable = false giữ nguyên (nhánh khách từ chối), lý do tối đa 200 ký tự', () => {
  assert.deepEqual(failDeliverySchema.parse({ reason: 'Khách từ chối nhận', retryable: false }), {
    reason: 'Khách từ chối nhận',
    retryable: false,
  })
  assert.equal(failDeliverySchema.safeParse({ reason: 'abc' }).success, true) // đúng 3 ký tự
  assert.equal(failDeliverySchema.safeParse({ reason: 'x'.repeat(201) }).success, false)
})

test('duty: thiếu trường onDuty bị loại', () => {
  assert.equal(dutySchema.safeParse({}).success, false)
})

/* ===================================== SCHEMA — COD ===================================== */

test('submit COD: mã đơn quá 20 ký tự bị loại', () => {
  assert.equal(submitCodSchema.safeParse({ orderCodes: ['x'.repeat(21)] }).success, false)
})

test('confirm COD: ép chuỗi số về number, cho diffReason = null', () => {
  assert.equal(confirmCodSchema.parse({ receivedAmount: '250000' }).receivedAmount, 250000)
  assert.equal(confirmCodSchema.safeParse({ receivedAmount: 0, diffReason: null }).success, true)
})

/* ===================================== SCHEMA — PARAM ===================================== */

test('param mã đơn: trim, bắt buộc, tối đa 20 ký tự', () => {
  assert.equal(orderCodeParamSchema.parse({ code: '  DH001 ' }).code, 'DH001')
  assert.equal(orderCodeParamSchema.safeParse({ code: '' }).success, false)
  assert.equal(orderCodeParamSchema.safeParse({ code: 'x'.repeat(21) }).success, false)
})

test('param biên bản: ép số nguyên dương, loại 0 / âm / không phải số nguyên', () => {
  assert.equal(handoverParamSchema.parse({ id: '5' }).id, 5)
  assert.equal(handoverParamSchema.safeParse({ id: 0 }).success, false)
  assert.equal(handoverParamSchema.safeParse({ id: -1 }).success, false)
  assert.equal(handoverParamSchema.safeParse({ id: 1.5 }).success, false)
})

/* ===================================== ẢNH BẰNG CHỨNG (decodeDataUrl) ===================================== */
// completeDelivery dựa vào cái này: trả null là ảnh lỗi → 400.

test('decodeDataUrl: data URL JPEG hợp lệ trả về buffer + contentType', () => {
  // "FM" => base64 "Rk0="
  const res = decodeDataUrl('data:image/jpeg;base64,Rk0=')
  assert.ok(res)
  assert.equal(res.contentType, 'image/jpeg')
  assert.equal(res.buffer.toString(), 'FM')
})

test('decodeDataUrl: chấp nhận PNG và tự cắt khoảng trắng đầu/cuối', () => {
  const res = decodeDataUrl('   data:image/png;base64,Rk0=   ')
  assert.ok(res)
  assert.equal(res.contentType, 'image/png')
})

test('decodeDataUrl: trả null cho chuỗi không phải data URL ảnh', () => {
  assert.equal(decodeDataUrl('not-a-data-url'), null)
  assert.equal(decodeDataUrl('data:text/plain;base64,Rk0='), null)
})

test('decodeDataUrl: trả null khi không phải chuỗi hoặc base64 rỗng', () => {
  assert.equal(decodeDataUrl(null), null)
  assert.equal(decodeDataUrl(undefined), null)
  assert.equal(decodeDataUrl(123), null)
  assert.equal(decodeDataUrl('data:image/jpeg;base64,'), null) // không khớp regex (.+)
})

/* ===================================== MAPPER DỮ LIỆU GIAO ===================================== */

test('mapper: lần giao thất bại → deliveredAt null, giữ failReason, không tính COD', () => {
  const attempt = {
    assignedAt: '2026-12-15T08:00:00',
    pickedAt: '2026-12-15T08:05:00',
    startedAt: '2026-12-15T08:05:00',
    finishedAt: '2026-12-15T08:40:00',
    result: 'failed',
    failReason: 'Khách không nghe máy',
    proofPhotoUrl: null,
    codMethod: null,
    codAmount: 0,
  }
  const m = mapOrderDeliveryFields({ ShipperId: 7 }, attempt)
  assert.equal(m.deliveredAt, null)
  assert.equal(m.failReason, 'Khách không nghe máy')
  assert.equal(m.proof, false)
  assert.equal(m.codCollected, false)
  assert.equal(m.codCollectedAmount, 0)
})

test('mapper: giao thành công bằng chuyển khoản → không giữ tiền mặt (codAmount 0)', () => {
  const attempt = {
    result: 'delivered',
    finishedAt: '2026-12-15T09:00:00',
    proofPhotoUrl: '/uploads/proof/dh009.jpg',
    codMethod: 'transfer',
    codAmount: 0,
  }
  const m = mapOrderDeliveryFields({ ShipperId: 3, CodHandoverId: null }, attempt)
  assert.equal(m.deliveredAt, '2026-12-15T09:00:00')
  assert.equal(m.codMethod, 'transfer')
  assert.equal(m.codCollected, false)
  assert.equal(m.codCollectedAmount, 0)
  assert.equal(m.proof, true)
  assert.equal(m.handoverId, null)
})

test('mapper: không có lần giao nào → toàn bộ trường giao về mặc định', () => {
  const m = mapOrderDeliveryFields({ ShipperId: null }, null)
  assert.equal(m.shipperId, null)
  assert.equal(m.deliveryAttempt, null)
  assert.equal(m.assignedAt, null)
  assert.equal(m.proof, false)
  assert.equal(m.codCollected, false)
  assert.equal(m.handoverId, null)
})
