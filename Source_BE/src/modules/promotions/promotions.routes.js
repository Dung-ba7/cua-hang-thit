// API quản lý Khuyến mãi — gắn tại /api/promotions
//   GET    /api/promotions               danh sách chương trình, thống kê KPI & danh mục áp dụng
//   POST   /api/promotions               tạo khuyến mãi mới (nháp hoặc kích hoạt)
//   POST   /api/promotions/:id/duplicate nhân bản chương trình thành bản nháp
//   PATCH  /api/promotions/:id/status    kích hoạt / tạm dừng / chạy lại / kết thúc sớm
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { createPromotionSchema, idParamSchema, updateStatusSchema } from './promotions.schema.js'
import {
  createPromotion,
  duplicatePromotion,
  listPromotions,
  updatePromotionStatus,
} from './promotions.service.js'

const router = Router()

router.get('/', requireAuth, requireRole('owner', 'staff'), async (req, res) => {
  res.json(await listPromotions())
})

router.post(
  '/',
  requireAuth,
  requireRole('owner'),
  validate({ body: createPromotionSchema }),
  async (req, res) => {
    res.status(201).json(await createPromotion(req.user.id, req.valid.body))
  },
)

router.post(
  '/:id/duplicate',
  requireAuth,
  requireRole('owner'),
  validate({ params: idParamSchema }),
  async (req, res) => {
    res.status(201).json(await duplicatePromotion(req.valid.params.id, req.user.id))
  },
)

router.patch(
  '/:id/status',
  requireAuth,
  requireRole('owner'),
  validate({ params: idParamSchema, body: updateStatusSchema }),
  async (req, res) => {
    res.json(await updatePromotionStatus(req.valid.params.id, req.valid.body))
  },
)

export default router
