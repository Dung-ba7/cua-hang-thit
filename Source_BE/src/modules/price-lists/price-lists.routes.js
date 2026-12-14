// API bảng giá — gắn tại /api/price-lists. Chủ tiệm sửa; Quản trị hệ thống, Staff chỉ xem.
//   GET  /api/price-lists                 danh sách bảng giá
//   GET  /api/price-lists/:id             chi tiết + các dòng giá (giá vốn chỉ cho Chủ tiệm)
//   POST /api/price-lists                 tạo bảng nháp { name, channel, effectiveFrom, sourceId?, adjustPct?, rounding? }
//   PUT  /api/price-lists/:id/prices      sửa giá, áp dụng ngay { items: [{ id, price }], reason? }
//   POST /api/price-lists/:id/activate    kích hoạt bảng nháp (áp dụng từ hôm nay)
//   POST /api/price-lists/:id/default     đặt làm bảng mặc định
//   POST /api/price-lists/:id/archive     ngừng dùng
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { createSchema, idParams, pricesSchema } from './price-lists.schema.js'
import * as service from './price-lists.service.js'

const router = Router()
const viewer = requireRole('admin', 'owner', 'staff')
const owner = requireRole('owner')

router.use(requireAuth)

router.get('/', viewer, async (req, res) => {
  res.json(await service.listPriceLists())
})

router.get('/:id', viewer, validate({ params: idParams }), async (req, res) => {
  res.json(await service.getPriceList(req.valid.params.id, req.user))
})

router.post('/', owner, validate({ body: createSchema }), async (req, res) => {
  res.status(201).json(await service.createPriceList(req.valid.body, req.user))
})

router.put('/:id/prices', owner, validate({ params: idParams, body: pricesSchema }), async (req, res) => {
  res.json(await service.updatePrices(req.valid.params.id, req.valid.body, req.user))
})

for (const action of ['activate', 'default', 'archive']) {
  const fn = { activate: service.activate, default: service.setDefault, archive: service.archive }[action]
  router.post(`/:id/${action}`, owner, validate({ params: idParams }), async (req, res) => {
    res.json(await fn(req.valid.params.id, req.user))
  })
}

export default router
