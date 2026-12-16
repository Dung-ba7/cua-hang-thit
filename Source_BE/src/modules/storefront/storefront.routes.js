// API Đặt hàng & Thanh toán cho Website khách hàng (Checkout.jsx & OrderSuccess.jsx) — gắn tại /api/storefront
//   GET  /api/storefront/checkout-meta              cấu hình cửa hàng, khu vực giao, khung giờ (kèm tải thực tế), mã giảm giá
//   POST /api/storefront/promos/check               kiểm tra & tính thử mã giảm giá trên dữ liệu thật của DB
//   POST /api/storefront/orders                     tạo đơn hàng qua sp_Order_Place (+ tạo mã VietQR PayOS nếu chọn vietqr)
//   GET  /api/storefront/orders/:orderCode          chi tiết đơn & trạng thái thanh toán cho OrderSuccess.jsx
//   POST /api/storefront/orders/:orderCode/payos-link  lấy / tạo lại mã VietQR PayOS cho đơn chưa thanh toán
//   POST /api/storefront/orders/:orderCode/payos-sync  đối soát chủ động trạng thái thanh toán từ PayOS về DB
import { Router } from 'express'
import { getHomeData } from './storefront.service.js'
import { optionalCustomerAuth } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import {
  checkPromoSchema,
  confirmQrPaymentSchema,
  failQrPaymentSchema,
  orderCodeParamSchema,
  placeOrderSchema,
} from './storefront.schema.js'
import {
  checkPromo,
  createOrRefreshPayosLink,
  getCheckoutMeta,
  getOrderByCode,
  placeStorefrontOrder,
  refreshMockQrSession,
  simulateMockQrFailure,
  syncPayosOrderPayment,
} from './storefront.service.js'

const router = Router()
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next() })

router.get('/home', async (req, res) => {
  res.json(await getHomeData())
})

router.get('/checkout-meta', optionalCustomerAuth, async (req, res) => {
  res.json(await getCheckoutMeta(req.customer))
})

router.post('/promos/check', optionalCustomerAuth, validate({ body: checkPromoSchema }), async (req, res) => {
  res.json(await checkPromo(req.valid.body, req.customer))
})

router.post('/orders', optionalCustomerAuth, validate({ body: placeOrderSchema }), async (req, res) => {
  res.status(201).json(await placeStorefrontOrder(req.valid.body, req.customer))
})

router.get('/orders/:orderCode', validate({ params: orderCodeParamSchema }), async (req, res) => {
  res.json(await getOrderByCode(req.valid.params.orderCode))
})

router.post('/orders/:orderCode/payos-link', validate({ params: orderCodeParamSchema }), async (req, res) => {
  res.json(await createOrRefreshPayosLink(req.valid.params.orderCode))
})

router.post('/orders/:orderCode/payos-sync', validate({ params: orderCodeParamSchema, body: confirmQrPaymentSchema }), async (req, res) => {
  res.json(await syncPayosOrderPayment(req.valid.params.orderCode, req.valid.body))
})

router.post('/orders/:orderCode/qr/refresh', validate({ params: orderCodeParamSchema }), async (req, res) => {
  res.json(await refreshMockQrSession(req.valid.params.orderCode))
})

router.post('/orders/:orderCode/qr/fail', validate({ params: orderCodeParamSchema, body: failQrPaymentSchema }), async (req, res) => {
  res.json(await simulateMockQrFailure(req.valid.params.orderCode, req.valid.body))
})

export default router
