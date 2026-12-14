// Tích hợp cổng thanh toán PayOS REST API v2 (không cần thêm thư viện ngoài, dùng fetch + node:crypto chuẩn của Node >= 20).
// Quy ước mã đơn:
//   - Database dùng OrderCode = 'DH' + 9 chữ số (VD: 'DH261210011').
//   - PayOS yêu cầu orderCode là số nguyên dương -> tách 9 chữ số cuối (261210011).
//   - Thủ tục dbo.sp_Payment_GatewayCallback đã hỗ trợ tự ghép lại 'DH' + 9 số.
import crypto from 'node:crypto'
import { config } from '../config.js'
import { HttpError } from './httpError.js'

export function isPayosConfigured() {
  const { clientId, apiKey, checksumKey } = config.payos
  return Boolean(clientId && apiKey && checksumKey)
}

/** 'DH261210011' -> 261210011 */
export function orderCodeToPayosNumber(orderCode) {
  const clean = String(orderCode ?? '').trim().toUpperCase()
  const m = /^DH(\d{9})$/.exec(clean)
  if (!m) throw new HttpError(400, `Mã đơn "${orderCode}" không đúng định dạng DH + 9 chữ số để tạo link PayOS`)
  return Number(m[1])
}

/** 261210011 | '261210011' | 'DH261210011' -> 'DH261210011' */
export function normalizeOrderCode(orderCodeOrNum) {
  const raw = String(orderCodeOrNum ?? '').trim().toUpperCase()
  if (/^\d{9}$/.test(raw)) return `DH${raw}`
  return raw
}

/** Ký HMAC-SHA256 cho POST /v2/payment-requests theo đúng 5 trường chuẩn của PayOS */
export function signPayosPaymentRequest({ amount, cancelUrl, description, orderCode, returnUrl }) {
  const dataStr = `amount=${amount}&cancelUrl=${cancelUrl}&description=${description}&orderCode=${orderCode}&returnUrl=${returnUrl}`
  return crypto.createHmac('sha256', config.payos.checksumKey).update(dataStr).digest('hex')
}

function serializeWebhookValue(val) {
  if (val === null || val === undefined || val === 'undefined' || val === 'null') return ''
  if (Array.isArray(val)) {
    return JSON.stringify(
      val.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? Object.keys(item)
              .sort()
              .reduce((acc, k) => ({ ...acc, [k]: item[k] }), {})
          : item,
      ),
    )
  }
  if (typeof val === 'object') {
    const sorted = Object.keys(val)
      .sort()
      .reduce((acc, k) => ({ ...acc, [k]: val[k] }), {})
    return JSON.stringify(sorted)
  }
  return String(val)
}

/** Kiểm tra chữ ký HMAC-SHA256 của Webhook PayOS gửi về (chống giả mạo & timing attack) */
export function verifyPayosWebhookSignature(payload) {
  if (!isPayosConfigured()) throw new HttpError(503, 'Chưa cấu hình PAYOS_CHECKSUM_KEY trên máy chủ')
  const data = payload?.data
  const signature = payload?.signature
  if (!data || typeof data !== 'object' || typeof signature !== 'string' || !signature) return false

  const dataStr = Object.keys(data)
    .sort()
    .map((key) => `${key}=${serializeWebhookValue(data[key])}`)
    .join('&')

  const expected = crypto.createHmac('sha256', config.payos.checksumKey).update(dataStr).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(signature, 'utf8')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

/** Gọi PayOS tạo link & mã VietQR cho đơn hàng */
export async function createPayosPaymentLink({ orderCode, amount, buyerName, buyerPhone }) {
  if (!isPayosConfigured()) {
    throw new HttpError(503, 'Máy chủ chưa cấu hình khóa kết nối PayOS')
  }

  const payosOrderCode = orderCodeToPayosNumber(orderCode)
  const intAmount = Math.round(Number(amount))
  const description = String(orderCode).slice(0, 25)
  const defaultUrl = `${config.payos.storefrontUrl}/dat-hang-thanh-cong/${encodeURIComponent(orderCode)}`
  const returnUrl = config.payos.returnUrl || `${defaultUrl}?payos=paid`
  const cancelUrl = config.payos.cancelUrl || `${defaultUrl}?payos=cancelled`

  const signature = signPayosPaymentRequest({
    amount: intAmount,
    cancelUrl,
    description,
    orderCode: payosOrderCode,
    returnUrl,
  })

  const res = await fetch(`${config.payos.baseUrl}/v2/payment-requests`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-client-id': config.payos.clientId,
      'x-api-key': config.payos.apiKey,
    },
    body: JSON.stringify({
      orderCode: payosOrderCode,
      amount: intAmount,
      description,
      buyerName: buyerName || undefined,
      buyerPhone: buyerPhone || undefined,
      cancelUrl,
      returnUrl,
      signature,
    }),
  })

  const json = await res.json().catch(() => null)
  if (!res.ok || !json || json.code !== '00' || !json.data) {
    throw new HttpError(502, json?.desc || 'Không tạo được mã thanh toán PayOS')
  }

  const d = json.data
  return {
    mode: 'payos',
    paymentLinkId: d.paymentLinkId,
    payosOrderCode: d.orderCode,
    checkoutUrl: d.checkoutUrl,
    qrCode: d.qrCode,
    bin: d.bin,
    accountNumber: d.accountNumber,
    accountName: d.accountName,
    amount: d.amount,
    description: d.description,
    status: d.status,
  }
}

/** Tra cứu thông tin link thanh toán trực tiếp từ PayOS theo mã đơn */
export async function getPayosPaymentLinkInfo(orderCodeOrNum) {
  if (!isPayosConfigured()) {
    throw new HttpError(503, 'Máy chủ chưa cấu hình khóa kết nối PayOS')
  }
  const id = typeof orderCodeOrNum === 'number' ? orderCodeOrNum : orderCodeToPayosNumber(normalizeOrderCode(orderCodeOrNum))

  const res = await fetch(`${config.payos.baseUrl}/v2/payment-requests/${id}`, {
    method: 'GET',
    headers: {
      'x-client-id': config.payos.clientId,
      'x-api-key': config.payos.apiKey,
    },
  })

  const json = await res.json().catch(() => null)
  if (!res.ok || !json || json.code !== '00' || !json.data) {
    throw new HttpError(502, json?.desc || 'Không truy vấn được trạng thái giao dịch từ PayOS')
  }
  return json.data
}
