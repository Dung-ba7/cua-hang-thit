import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import * as service from './delivery.service.js'
import * as schema from './delivery.schema.js'

// ============================================================================
// ĐƯỜNG DẪN API GIAO HÀNG & COD.
// Thứ tự chạy mỗi request: requireAuth (đăng nhập) -> requireRole (đúng vai) -> validate (đúng dữ liệu) -> service.
// [Sửa nhanh] Đổi "ai được gọi" một endpoint: sửa danh sách vai trong requireRole(...) của dòng đó.
// ============================================================================
export const deliveryRouter = Router()
deliveryRouter.use(requireAuth) // mọi endpoint dưới đây bắt buộc đã đăng nhập

// Hồ sơ + thống kê của chính shipper đang đăng nhập
deliveryRouter.get('/me', requireRole('shipper'), async (req, res) => res.json(await service.getShipperProfile(req.user.id)))

// Danh sách / chi tiết đơn giao — lọc theo vai ngay trong service (shipper chỉ thấy đơn của mình)
deliveryRouter.get('/orders', requireRole('owner', 'staff', 'shipper'), async (req, res) => res.json({ items: await service.listDeliveryOrders(req.user) }))
deliveryRouter.get('/orders/:code', requireRole('owner', 'staff', 'shipper'), validate({ params: schema.orderCodeParamSchema }), async (req, res) => res.json(await service.getDeliveryOrderDetail(req.valid.params.code, req.user)))

deliveryRouter.get('/shippers', requireRole('owner', 'staff'), async (_req, res) => res.json({ items: await service.listShippers() }))

// [Sửa nhanh] Cho Staff cũng được phân công (và sửa cả check vai trong sp_Delivery_Assign).
//   Trước: deliveryRouter.post('/assign', requireRole('owner'), ...)
//   Sau:   deliveryRouter.post('/assign', requireRole('owner', 'staff'), ...)
deliveryRouter.post('/assign', requireRole('owner'), validate({ body: schema.assignOrdersSchema }), async (req, res) => res.json({ items: await service.assignOrders(req.valid.body.orderCodes, req.valid.body.shipperId, req.user.id) }))
deliveryRouter.post('/orders/:code/unassign', requireRole('owner'), validate({ params: schema.orderCodeParamSchema }), async (req, res) => res.json(await service.unassignOrder(req.valid.params.code, req.user.id)))

// Ba thao tác khi đi đường — chỉ shipper
deliveryRouter.post('/orders/:code/start', requireRole('shipper'), validate({ params: schema.orderCodeParamSchema }), async (req, res) => res.json(await service.startDelivery(req.valid.params.code, req.user.id)))
deliveryRouter.post('/orders/:code/complete', requireRole('shipper'), validate({ params: schema.orderCodeParamSchema, body: schema.completeDeliverySchema }), async (req, res) => res.json(await service.completeDelivery(req.valid.params.code, req.user.id, req.valid.body)))
deliveryRouter.post('/orders/:code/fail', requireRole('shipper'), validate({ params: schema.orderCodeParamSchema, body: schema.failDeliverySchema }), async (req, res) => res.json(await service.failDelivery(req.valid.params.code, req.user.id, req.valid.body)))

deliveryRouter.patch('/duty', requireRole('shipper'), validate({ body: schema.dutySchema }), async (req, res) => res.json(await service.setDuty(req.user.id, req.valid.body.onDuty)))

// COD: shipper xem + nộp; chủ tiệm xem + đối soát
deliveryRouter.get('/cod/handovers', requireRole('owner', 'shipper'), async (req, res) => res.json({ items: await service.listHandovers(req.user) }))
deliveryRouter.post('/cod/submit', requireRole('shipper'), validate({ body: schema.submitCodSchema }), async (req, res) => res.status(201).json(await service.submitCod(req.user.id)))
deliveryRouter.post('/cod/handovers/:id/confirm', requireRole('owner'), validate({ params: schema.handoverParamSchema, body: schema.confirmCodSchema }), async (req, res) => res.json(await service.confirmCod(req.valid.params.id, req.user.id, req.valid.body)))
