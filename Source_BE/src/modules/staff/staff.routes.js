// API tài khoản nội bộ — gắn tại /api/staff. Chỉ Quản trị hệ thống được xem và thao tác.
//   GET   /api/staff                    danh sách (tìm nhanh ?q= theo tên / SĐT / email)
//   POST  /api/staff                    thêm tài khoản (UC26)
//   POST  /api/staff/:id/deactivate     cho nghỉ nhân viên (UC28) — không có API xóa
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { createSchema, deactivateSchema, idParams, listQuerySchema } from './staff.schema.js'
import * as service from './staff.service.js'

const router = Router()
const admin = requireRole('admin')

router.use(requireAuth)

router.get('/', admin, validate({ query: listQuerySchema }), async (req, res) => {
  res.json(await service.listStaff(req.valid.query))
})

router.post('/', admin, validate({ body: createSchema }), async (req, res) => {
  res.status(201).json(await service.createStaff(req.user.id, req.valid.body))
})

router.post('/:id/deactivate', admin, validate({ params: idParams, body: deactivateSchema }), async (req, res) => {
  res.json(await service.deactivateStaff(req.valid.params.id, req.user.id, req.valid.body))
})

export default router
