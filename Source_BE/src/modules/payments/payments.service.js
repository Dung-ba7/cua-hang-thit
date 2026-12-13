// Nghiệp vụ cổng thanh toán PayOS & đối soát giao dịch qua dbo.sp_Payment_GatewayCallback (UC16, BR-87).
import { callSp, sql } from '../../db/sp.js'
import { HttpError } from '../../utils/httpError.js'
import { verifyPayosWebhookSignature } from '../../utils/payos.js'

/**
 * Ghi nhận kết quả giao dịch từ cổng thanh toán vào database qua dbo.sp_Payment_GatewayCallback.
 * Thủ tục tự xử lý:
 *  - Ghép tiền tố 'DH' nếu orderCode là 9 chữ số của PayOS.
 *  - Chống trùng lặp (idempotent) theo GatewayRef (tăng DuplicateCount nếu gửi lặp).
 *  - Cộng PaidAmount, chuyển PaymentStatus = 'paid' khi đủ tiền.
 *  - Tự tạo yêu cầu hoàn tiền (sp__AutoRefund) nếu đơn đã hủy hoặc khách chuyển thừa.
 */
export async function recordGatewayCallback({ gatewayRef, orderCode, amount, success, errorMessage = null }) {
  const { rows } = await callSp('sp_Payment_GatewayCallback', {
    input: {
      GatewayRef: [sql.VarChar(40), String(gatewayRef).trim()],
      OrderCode: [sql.VarChar(20), String(orderCode).trim()],
      Amount: [sql.Decimal(12, 0), Math.round(Number(amount))],
      Success: [sql.Bit, success ? 1 : 0],
      ErrorMessage: [sql.NVarChar(200), errorMessage],
    },
  })
  return { result: rows[0]?.Result ?? 'recorded' }
}

/**
 * Xử lý Webhook do máy chủ PayOS gọi sang:
 *  1. Kiểm tra chữ ký HMAC-SHA256 bằng PAYOS_CHECKSUM_KEY.
 *  2. Hỗ trợ gói tin ping kiểm tra kết nối của PayOS Dashboard (ví dụ orderCode = 123).
 *  3. Gọi sp_Payment_GatewayCallback cập nhật Payments & Orders.
 */
export async function handlePayosWebhook(payload) {
  if (!verifyPayosWebhookSignature(payload)) {
    throw new HttpError(400, 'Chữ ký webhook PayOS không hợp lệ')
  }

  const d = payload.data
  const rawOrderCode = String(d.orderCode ?? '').trim()

  // PayOS Dashboard khi bấm "Xác nhận Webhook URL" sẽ gửi gói tin mẫu (VD: orderCode = 123, không phải 9 số của đơn thật)
  if (!/^(DH)?\d{9}$/i.test(rawOrderCode)) {
    return { ok: true, result: 'webhook_verified' }
  }

  const gatewayRef = String(d.reference || d.paymentLinkId || `PAYOS-${rawOrderCode}`).trim()
  const isSuccess =
    (payload.code === undefined || payload.code === '00') &&
    (d.code === undefined || d.code === null || d.code === '00') &&
    payload.success !== false

  const errorMessage = isSuccess ? null : String(d.desc || payload.desc || 'Giao dịch PayOS không thành công').slice(0, 200)

  const { result } = await recordGatewayCallback({
    gatewayRef,
    orderCode: rawOrderCode,
    amount: d.amount,
    success: isSuccess,
    errorMessage,
  })

  return { ok: true, result }
}
