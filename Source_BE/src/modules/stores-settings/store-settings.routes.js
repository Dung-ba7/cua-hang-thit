// API cấu hình cửa hàng & khu vực giao — gắn tại /api/store-settings.
//   GET   /api/store-settings            xem cấu hình (Quản trị, Chủ tiệm, Staff)
//   PUT   /api/store-settings            sửa thông tin cửa hàng (Quản trị)
//   POST  /api/store-settings/zones      thêm khu vực giao (Quản trị)
//   PUT   /api/store-settings/zones/:id  sửa khu vực — mã không đổi, không có API xóa (Quản trị)
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { idParams, updateSchema, zoneCreateSchema, zoneUpdateSchema } from './store-settings.schema.js'
import * as service from './store-settings.service.js'

const router = Router()
const viewer = requireRole('admin', 'owner', 'staff')
const admin = requireRole('admin')

router.use(requireAuth)

router.get('/', viewer, async (req, res) => {
  res.json(await service.getStoreSettings())
})

router.put('/', admin, validate({ body: updateSchema }), async (req, res) => {
  res.json(await service.updateStoreSettings(req.valid.body))
})

router.post('/zones', admin, validate({ body: zoneCreateSchema }), async (req, res) => {
  res.status(201).json(await service.createZone(req.valid.body))
})

router.put('/zones/:id', admin, validate({ params: idParams, body: zoneUpdateSchema }), async (req, res) => {
  res.json(await service.updateZone(req.valid.params.id, req.valid.body))
})

export default router
