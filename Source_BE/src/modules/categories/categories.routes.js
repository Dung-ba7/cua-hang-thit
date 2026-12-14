// API danh mục — gắn tại /api/categories. Quản trị hệ thống sửa; Chủ tiệm, Staff chỉ xem.
//   GET    /api/categories              cây danh mục (danh sách phẳng, con ngay sau cha)
//   POST   /api/categories              thêm { name, parentId? }
//   PUT    /api/categories/:id          sửa { name?, parentId?, active? }
//   POST   /api/categories/:id/move     đổi thứ tự { dir: 'up' | 'down' }
//   DELETE /api/categories/:id          xóa danh mục trống
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { createSchema, idParams, moveSchema, updateSchema } from './categories.schema.js'
import * as service from './categories.service.js'

const router = Router()
const viewer = requireRole('admin', 'owner', 'staff')
const admin = requireRole('admin')

router.use(requireAuth)

router.get('/', viewer, async (req, res) => {
  res.json(await service.listCategories())
})

router.post('/', admin, validate({ body: createSchema }), async (req, res) => {
  res.status(201).json(await service.createCategory(req.valid.body))
})

router.put('/:id', admin, validate({ params: idParams, body: updateSchema }), async (req, res) => {
  res.json(await service.updateCategory(req.valid.params.id, req.valid.body))
})

router.post('/:id/move', admin, validate({ params: idParams, body: moveSchema }), async (req, res) => {
  res.json(await service.moveCategory(req.valid.params.id, req.valid.body.dir))
})

router.delete('/:id', admin, validate({ params: idParams }), async (req, res) => {
  await service.deleteCategory(req.valid.params.id)
  res.status(204).end()
})

export default router
