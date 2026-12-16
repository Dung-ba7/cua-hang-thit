// API kiểu bảo quản — gắn tại /api/storage-types. Quản trị hệ thống sửa; Chủ tiệm, Staff chỉ xem.
//   GET    /api/storage-types           danh sách (kèm sản phẩm đang dùng)
//   POST   /api/storage-types           thêm { name, temp?, shelfLifeDays, guide?, tiers[] }
//   PUT    /api/storage-types/:id       sửa từng phần (active: false = ngừng dùng)
//   DELETE /api/storage-types/:id       xóa kiểu chưa có sản phẩm dùng
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { createSchema, idParams, updateSchema } from './storage-types.schema.js'
import * as service from './storage-types.service.js'

const router = Router()
const viewer = requireRole('admin', 'owner', 'staff')
const admin = requireRole('admin')

router.use(requireAuth)

router.get('/', viewer, async (req, res) => {
  res.json(await service.listStorageTypes())
})

router.post('/', admin, validate({ body: createSchema }), async (req, res) => {
  res.status(201).json(await service.createStorageType(req.valid.body))
})

router.put('/:id', admin, validate({ params: idParams, body: updateSchema }), async (req, res) => {
  res.json(await service.updateStorageType(req.valid.params.id, req.valid.body))
})

router.delete('/:id', admin, validate({ params: idParams }), async (req, res) => {
  await service.deleteStorageType(req.valid.params.id)
  res.status(204).end()
})

export default router
