// Tác vụ nền tự động hủy các đơn VietQR ở trạng thái 'pay_pending' quá hạn thanh toán (mặc định 20 phút).
import { expireUnpaidOrders } from '../modules/storefront/storefront.service.js'

const CHECK_INTERVAL_MS = 60 * 1000

export async function runVietqrExpirySweep() {
  const cancelled = await expireUnpaidOrders()
  if (cancelled.length > 0) {
    const codes = cancelled.map((r) => r.OrderCode).join(', ')
    console.log(`[VietqrExpiryJob] Đã tự hủy ${cancelled.length} đơn quá hạn thanh toán: ${codes}`)
  }
  return cancelled
}

export function startVietqrExpiryScheduler() {
  runVietqrExpirySweep().catch((err) =>
    console.error('[VietqrExpiryJob] Lỗi chạy lúc khởi động:', err.message),
  )

  const timer = setInterval(() => {
    runVietqrExpirySweep().catch((err) =>
      console.error('[VietqrExpiryJob] Lỗi chạy định kỳ:', err.message),
    )
  }, CHECK_INTERVAL_MS)
  timer.unref?.()
}
