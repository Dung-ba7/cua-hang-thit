// API báo cáo & tổng quan — gắn tại /api/reports
//   GET /api/reports/dashboard   số liệu màn hình Dashboard theo vai trò (owner | staff | shipper)
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { dashboardQuerySchema } from './reports.schema.js'
import { getDashboard } from './reports.service.js'

const router = Router()

router.get(
  '/dashboard',
  requireAuth,
  requireRole('owner', 'staff', 'shipper'),
  validate({ query: dashboardQuerySchema }),
  async (req, res) => {
    res.json(await getDashboard({ date: req.valid.query.date, role: req.user.role }))
  },
)

export default router
