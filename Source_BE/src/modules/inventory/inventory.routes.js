// API Quản lý kho (Maker - Checker thuần túy) — gắn tại /api/inventory.
//   GET    /api/inventory/summary                tồn theo sản phẩm & combo
//   GET    /api/inventory/batches                danh sách lô hàng theo FEFO
//   PATCH  /api/inventory/batches/:id/discount   bật/tắt giảm giá cận hạn (Chủ tiệm)
//   GET    /api/inventory/movements              lịch sử biến động kho
//   GET    /api/inventory/requests               danh sách phiếu yêu cầu kho
//   POST   /api/inventory/requests               tạo phiếu nhập kho nhiều SP (Staff)
//   POST   /api/inventory/requests/batch-action  tạo phiếu đề xuất điều chỉnh / hủy hết hạn (Staff)
//   POST   /api/inventory/requests/:id/approve   duyệt phiếu yêu cầu kho (Chủ tiệm)
//   POST   /api/inventory/requests/:id/reject    từ chối phiếu yêu cầu kho (Chủ tiệm)
//   POST   /api/inventory/requests/:id/cancel    hủy phiếu đang chờ duyệt (Staff)
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { HttpError } from '../../utils/httpError.js'
import {
  batchesQuerySchema,
  createBatchActionRequestSchema,
  createStockRequestSchema,
  idParamSchema,
  movementsQuerySchema,
  rejectRequestSchema,
  requestsQuerySchema,
  toggleDiscountSchema,
} from './inventory.schema.js'
import * as service from './inventory.service.js'

const router = Router()
const viewer = requireRole('admin', 'owner', 'staff')
const makerOnly = requireRole('staff')
const checkerOnly = requireRole('owner')

router.use(requireAuth)

router.get('/summary', viewer, async (req, res) => {
  res.json(await service.getInventorySummary())
})

router.get('/batches', viewer, validate({ query: batchesQuerySchema }), async (req, res) => {
  res.json(await service.listBatches(req.valid.query))
})

router.patch('/batches/:id/discount', checkerOnly, validate({ params: idParamSchema, body: toggleDiscountSchema }), async (req, res) => {
  res.json(await service.toggleBatchDiscount(req.valid.params.id, req.valid.body.disabled))
})

router.get('/movements', viewer, validate({ query: movementsQuerySchema }), async (req, res) => {
  res.json(await service.listMovements(req.valid.query))
})

router.get('/requests', viewer, validate({ query: requestsQuerySchema }), async (req, res) => {
  res.json(await service.listStockRequests(req.valid.query))
})

router.post('/requests', makerOnly, validate({ body: createStockRequestSchema }), async (req, res) => {
  res.status(201).json(await service.createStockRequest(req.user.id, req.valid.body))
})

router.post('/requests/batch-action', makerOnly, validate({ body: createBatchActionRequestSchema }), async (req, res) => {
  if (req.user.role === 'staff' && req.valid.body.type === 'adjust') {
    throw new HttpError(403, 'Staff không có quyền tạo yêu cầu điều chỉnh tồn kho')
  }
  res.status(201).json(await service.createBatchActionRequest(req.user.id, req.valid.body))
})

router.post('/requests/:id/approve', checkerOnly, validate({ params: idParamSchema }), async (req, res) => {
  res.json(await service.approveStockRequest(req.valid.params.id, req.user.id))
})

router.post('/requests/:id/reject', checkerOnly, validate({ params: idParamSchema, body: rejectRequestSchema }), async (req, res) => {
  res.json(await service.rejectStockRequest(req.valid.params.id, req.user.id, req.valid.body.reason))
})

router.post('/requests/:id/cancel', makerOnly, validate({ params: idParamSchema }), async (req, res) => {
  res.json(await service.cancelStockRequest(req.valid.params.id, req.user.id))
})

export default router
