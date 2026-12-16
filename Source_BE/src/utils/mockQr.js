// Tạo & xác thực payload cho mã VietQR giả lập: chứa đầy đủ thông tin đơn hàng + phiên QR có thời hạn & chữ ký HMAC-SHA256.
import crypto from 'node:crypto'
import { config } from '../config.js'

const VIETCOMBANK_BIN = '970436'

/** Tạo mã phiên QR duy nhất (tối đa 40 ký tự để vừa cột dbo.Payments.GatewayRef) */
export function createQrSessionId(orderCode, attemptNo) {
  const cleanCode = String(orderCode ?? '').trim().toUpperCase()
  const seq = String(Number(attemptNo) || 1).padStart(2, '0')
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase()
  return `QR${cleanCode}-${seq}-${rand}`
}

function summarizeLines(lines = []) {
  const count = lines.length
  const preview = lines
    .slice(0, 3)
    .map((l) => `${l.productName || l.label} x${l.qty}`)
    .join(', ')
  const suffix = count > 3 ? ` (+${count - 3})` : ''
  const raw = `${count} SP: ${preview}${suffix}`
  return raw.length > 140 ? `${raw.slice(0, 137)}...` : raw
}

function canonicalPayloadString(data) {
  return Object.keys(data)
    .filter((k) => k !== 'sig')
    .sort()
    .map((k) => `${k}=${typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : String(data[k] ?? '')}`)
    .join('&')
}

export function signMockQrData(data) {
  const canonical = canonicalPayloadString(data)
  return crypto.createHmac('sha256', config.vietqr.secret).update(canonical).digest('hex')
}

/**
 * Đóng gói thông tin đơn hàng + thông tin phiên QR (sid, attempt, iat, exp) và ký HMAC-SHA256.
 * Mỗi lần đổi mã QR, sid/iat/exp/sig thay đổi nên chuỗi QR mới khác hoàn toàn mã cũ.
 */
export function buildMockQrPayload({ order, sessionId, attemptNo, issuedAt, expiresAt }) {
  const bankAccount = String(order.store?.bankAccount ?? '').replace(/\s/g, '')
  const data = {
    v: 1,
    sid: sessionId,
    attempt: Number(attemptNo),
    orderCode: order.orderCode,
    amount: Math.round(Number(order.total)),
    receiver: order.receiverName,
    phone: order.receiverPhone,
    fulfillment: order.fulfillment,
    slot: `${order.slotDate} ${order.slotLabel}`,
    items: summarizeLines(order.lines),
    bank: `${order.store?.bankName ?? 'Vietcombank'}|${order.store?.bin ?? VIETCOMBANK_BIN}|${bankAccount}`,
    iat: issuedAt,
    exp: expiresAt,
  }
  const sig = signMockQrData(data)
  return {
    data: { ...data, sig },
    qrCode: JSON.stringify({ ...data, sig }),
  }
}

/** Xác minh chữ ký HMAC-SHA256 của chuỗi QR giả lập */
export function verifyMockQrPayload(qrCodeRaw) {
  let parsed
  try {
    parsed = typeof qrCodeRaw === 'string' ? JSON.parse(qrCodeRaw) : qrCodeRaw
  } catch {
    return { valid: false, reason: 'Dữ liệu mã QR không đúng định dạng JSON' }
  }
  if (!parsed || typeof parsed !== 'object' || typeof parsed.sig !== 'string' || !parsed.sid || !parsed.orderCode) {
    return { valid: false, reason: 'Mã QR thiếu thông tin phiên hoặc chữ ký xác thực' }
  }
  const expected = signMockQrData(parsed)
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(parsed.sig, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Chữ ký HMAC-SHA256 của mã QR không hợp lệ' }
  }
  return { valid: true, data: parsed }
}
