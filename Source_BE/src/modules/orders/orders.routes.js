// API Đơn hàng:
// 1) Back-office (/api/orders): Owner theo dõi/hủy; Staff xác nhận, soạn hàng và hoàn tất pickup.
//    Thông tin giao của shipper (trạng thái, tên, COD) chỉ Owner nhận; response cho Staff bị lọc bỏ.
// 2) Storefront (/api/storefront/orders): cấu hình checkout, khách đặt đơn, tra cứu đơn, khách hủy đơn khi còn 'new'
import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import {
  cancelOrderSchema,
  completePickupSchema,
  markPickedSchema,
  markReadySchema,
  orderCodeParamSchema,
} from './orders.schema.js'
import {
  cancelOrderByCode,
  completePickupByCode,
  confirmOrderByCode,
  getInvoiceByCode,
  getOrderDetailByCode,
  issueInvoiceByCode,
  listAllOrders,
  listCustomerOrdersByPhone,
  logInvoicePrintByCode,
  markItemPickedById,
  markOrderReadyByCode,
} from './orders.service.js'

// ---------- Router Back-office (/api/orders) ----------
export const backofficeOrdersRouter = Router()

/** Chỉ Chủ tiệm được nhận thông tin giao của shipper trong response */
const shipperScope = (req) => ({ includeShipper: req.user?.role === 'owner' })

backofficeOrdersRouter.get('/', requireAuth, requireRole('owner', 'staff'), async (req, res) => {
  res.json({ items: await listAllOrders(shipperScope(req)) })
})

backofficeOrdersRouter.get(
  '/:code',
  requireAuth,
  requireRole('owner', 'staff'),
  validate({ params: orderCodeParamSchema }),
  async (req, res) => {
    res.json(await getOrderDetailByCode(req.valid.params.code, shipperScope(req)))
  },
)

backofficeOrdersRouter.post(
  '/:code/confirm',
  requireAuth,
  requireRole('staff'),
  validate({ params: orderCodeParamSchema }),
  async (req, res) => {
    res.json(await confirmOrderByCode(req.valid.params.code, req.user.id, shipperScope(req)))
  },
)

backofficeOrdersRouter.post(
  '/items/:itemId/picked',
  requireAuth,
  requireRole('staff'),
  validate({
    params: z.object({ itemId: z.coerce.number().int().positive() }),
    body: markPickedSchema,
  }),
  async (req, res) => {
    res.json(await markItemPickedById(req.valid.params.itemId, req.user.id, req.valid.body.picked, shipperScope(req)))
  },
)

backofficeOrdersRouter.post(
  '/:code/ready',
  requireAuth,
  requireRole('staff'),
  validate({ params: orderCodeParamSchema, body: markReadySchema }),
  async (req, res) => {
    res.json(await markOrderReadyByCode(req.valid.params.code, req.user.id, req.valid.body.packingNote, shipperScope(req)))
  },
)

backofficeOrdersRouter.post(
  '/:code/complete-pickup',
  requireAuth,
  requireRole('staff'),
  validate({ params: orderCodeParamSchema, body: completePickupSchema }),
  async (req, res) => {
    res.json(await completePickupByCode(req.valid.params.code, req.user.id, req.valid.body.cashReceived, shipperScope(req)))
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

// Hóa đơn bán hàng: chỉ Staff xuất (POST /invoice), xem (GET /invoice) và ghi lượt in (POST /invoice/print).
// Đơn đã có hóa đơn hiệu lực thì POST /invoice trả về hóa đơn đó, không cấp số mới.
backofficeOrdersRouter.get(
  '/:code/invoice',
  requireAuth,
  requireRole('staff'),
  validate({ params: orderCodeParamSchema }),
  async (req, res) => {
    res.json({ invoice: await getInvoiceByCode(req.valid.params.code) })
  },
)

backofficeOrdersRouter.post(
  '/:code/invoice',
  requireAuth,
  requireRole('staff'),
  validate({ params: orderCodeParamSchema }),
  async (req, res) => {
    res.json(await issueInvoiceByCode(req.valid.params.code, req.user.id))
  },
)

backofficeOrdersRouter.post(
  '/:code/invoice/print',
  requireAuth,
  requireRole('staff'),
  validate({ params: orderCodeParamSchema }),
  async (req, res) => {
    res.json(await logInvoicePrintByCode(req.valid.params.code, req.user.id))
  },
)

// ---------- Router Storefront (/api/storefront/orders) ----------
// Lưu ý: POST / và GET /:orderCode (PayOS) do storefront.routes.js xử lý;
// router này phục vụ tra cứu danh sách đơn theo SĐT, tra cứu có xác minh SĐT (?phone=) và khách tự hủy đơn.
export const storefrontOrdersRouter = Router()

storefrontOrdersRouter.get('/', async (req, res) => {
  const phone = req.query.phone ? String(req.query.phone) : ''
  res.json({ items: await listCustomerOrdersByPhone(phone) })
})

storefrontOrdersRouter.get('/:code', validate({ params: orderCodeParamSchema }), async (req, res, next) => {
  if (!req.query.phone) return next('router')
  const phone = String(req.query.phone)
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
