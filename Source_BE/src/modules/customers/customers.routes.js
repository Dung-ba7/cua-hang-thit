// API quản lý khách hàng (CSKH) — gắn tại /api/customers. Chỉ Quản trị hệ thống được xem và sửa.
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { idParams, listQuerySchema, updateCustomerSchema } from './customers.schema.js'
import * as service from './customers.service.js'

const router = Router()
const admin = requireRole('admin')

router.use(requireAuth, admin)

router.get('/', validate({ query: listQuerySchema }), async (req, res) => {
  res.json(await service.listCustomers(req.valid.query))
})

router.patch('/:id', validate({ params: idParams, body: updateCustomerSchema }), async (req, res) => {
  res.json(await service.updateCustomer(req.valid.params.id, req.valid.body))
})

export default router
