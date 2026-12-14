// API thanh toán & Webhook PayOS — gắn tại /api/payments
//   POST /api/payments/payos-webhook   nhận thông báo thanh toán tự động từ PayOS (không dùng JWT, xác thực bằng HMAC-SHA256)
import { Router } from 'express'
import { validate } from '../../middlewares/validate.js'
import { payosWebhookSchema } from './payments.schema.js'
import { handlePayosWebhook } from './payments.service.js'

const router = Router()

router.post('/payos-webhook', validate({ body: payosWebhookSchema }), async (req, res) => {
  res.json(await handlePayosWebhook(req.valid.body))
})

export default router
