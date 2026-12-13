// API Đơn hàng:
// 1) Back-office (/api/orders): danh sách, chi tiết, tạo đơn ĐT/Zalo, xác nhận, soạn hàng, hủy đơn (Chủ tiệm)
// 2) Storefront (/api/storefront/orders): cấu hình checkout, khách đặt đơn, tra cứu đơn, khách hủy đơn khi còn 'new'
import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import {
  cancelOrderSchema,
  createBackofficeOrderSchema,
  markPickedSchema,
  markReadySchema,
  orderCodeParamSchema,
  placeStorefrontOrderSchema,
} from './orders.schema.js'
import {
  cancelOrderByCode,
  confirmOrderByCode,
  getCheckoutMeta,
  getOrderDetailByCode,
  listAllOrders,
  listCustomerOrdersByPhone,
  markItemPickedById,
  markOrderReadyByCode,
  placeOrderInDb,
  startPickingByCode,
} from './orders.service.js'

// ---------- Router Back-office (/api/orders) ----------
export const backofficeOrdersRouter = Router()

backofficeOrdersRouter.get('/', requireAuth, requireRole('owner', 'staff', 'shipper'), async (req, res) => {
  res.json({ items: await listAllOrders() })
})

backofficeOrdersRouter.get(
  '/:code',
  requireAuth,
  requireRole('owner', 'staff', 'shipper'),
  validate({ params: orderCodeParamSchema }),
  async (req, res) => {
    res.json(await getOrderDetailByCode(req.valid.params.code))
  },
)

backofficeOrdersRouter.post(
  '/',
  requireAuth,
  requireRole('owner', 'staff'),
  validate({ body: createBackofficeOrderSchema }),
  async (req, res) => {
    const created = await placeOrderInDb(req.valid.body, {
      channel: req.valid.body.channel,
      actorId: req.user.id,
    })
    res.status(201).json(created)
  },
)

backofficeOrdersRouter.post(
  '/:code/confirm',
  requireAuth,
  requireRole('owner', 'staff'),
  validate({ params: orderCodeParamSchema }),
  async (req, res) => {
    res.json(await confirmOrderByCode(req.valid.params.code, req.user.id))
  },
)

backofficeOrdersRouter.post(
  '/:code/start-picking',
  requireAuth,
  requireRole('owner', 'staff'),
  validate({ params: orderCodeParamSchema }),
  async (req, res) => {
    res.json(await startPickingByCode(req.valid.params.code, req.user.id))
  },
)

backofficeOrdersRouter.post(
  '/items/:itemId/picked',
  requireAuth,
  requireRole('owner', 'staff'),
  validate({
    params: z.object({ itemId: z.coerce.number().int().positive() }),
    body: markPickedSchema,
  }),
  async (req, res) => {
    res.json(await markItemPickedById(req.valid.params.itemId, req.user.id, req.valid.body.picked))
  },
)

backofficeOrdersRouter.post(
  '/:code/ready',
  requireAuth,
  requireRole('owner', 'staff'),
  validate({ params: orderCodeParamSchema, body: markReadySchema }),
  async (req, res) => {
    res.json(await markOrderReadyByCode(req.valid.params.code, req.user.id, req.valid.body.packingNote))
  },
)

backofficeOrdersRouter.post(
  '/:code/cancel',
  requireAuth,
  requireRole('owner'),
  validate({ params: orderCodeParamSchema, body: cancelOrderSchema }),
  async (req, res) => {
    res.json(
      await cancelOrderByCode(req.valid.params.code, {
        actorId: req.user.id,
        reason: req.valid.body.reason,
        note: req.valid.body.note,
      }),
    )
  },
)

// ---------- Router Storefront (/api/storefront/orders) ----------
export const storefrontOrdersRouter = Router()

storefrontOrdersRouter.get('/checkout-meta', async (req, res) => {
  res.json(await getCheckoutMeta())
})

storefrontOrdersRouter.get('/', async (req, res) => {
  const phone = req.query.phone ? String(req.query.phone) : ''
  res.json({ items: await listCustomerOrdersByPhone(phone) })
})

storefrontOrdersRouter.post('/', validate({ body: placeStorefrontOrderSchema }), async (req, res) => {
  const created = await placeOrderInDb(req.valid.body, { channel: 'web' })
  res.status(201).json(created)
})

storefrontOrdersRouter.get('/:code', validate({ params: orderCodeParamSchema }), async (req, res) => {
  const phone = req.query.phone ? String(req.query.phone) : undefined
  res.json(await getOrderDetailByCode(req.valid.params.code, { verifyPhone: phone }))
})

storefrontOrdersRouter.post(
  '/:code/cancel',
  validate({ params: orderCodeParamSchema, body: cancelOrderSchema }),
  async (req, res) => {
    res.json(
      await cancelOrderByCode(req.valid.params.code, {
        customerPhone: req.valid.body.phone,
        reason: req.valid.body.reason,
        note: req.valid.body.note,
      }),
    )
  },
)
