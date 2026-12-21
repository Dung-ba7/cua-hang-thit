// API sản phẩm — gắn tại /api/products. Chủ tiệm thêm / sửa; Quản trị hệ thống, Staff chỉ xem.
// Giá vốn (cost) chỉ có trong dữ liệu trả cho Chủ tiệm.
//   GET   /api/products                 danh sách (?q=&categoryId=&storageTypeId=&type=&status=), kèm quy cách, thành phần, tồn
//   GET   /api/products/:key            chi tiết — key là mã số hoặc SKU
//   POST  /api/products                 thêm sản phẩm (tự thêm dòng giá vào các bảng giá đang áp dụng)
//   PUT   /api/products/:key            sửa (không đổi được loại sản phẩm)
//   POST  /api/products/status          đổi trạng thái hàng loạt { ids[], status }
//   POST  /api/products/documents       tải tài liệu công khai (PDF hoặc ảnh, tối đa 5 MiB)
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { createDocumentUpload } from './products.documents.js'
import { bulkStatusSchema, createSchema, keyParams, listQuery, updateSchema } from './products.schema.js'
import * as service from './products.service.js'

const router = Router()
const viewer = requireRole('admin', 'owner', 'staff')
const owner = requireRole('owner')

router.use(requireAuth)

router.get('/', viewer, validate({ query: listQuery }), async (req, res) => {
  res.json(await service.listProducts(req.valid.query, req.user))
})

router.post('/status', owner, validate({ body: bulkStatusSchema }), async (req, res) => {
  res.json(await service.setStatus(req.valid.body.ids, req.valid.body.status))
})

router.post('/documents', owner, ...createDocumentUpload())

router.get('/:key', viewer, validate({ params: keyParams }), async (req, res) => {
  res.json(await service.getProduct(req.valid.params.key, req.user))
})

router.post('/', owner, validate({ body: createSchema }), async (req, res) => {
  res.status(201).json(await service.createProduct(req.valid.body, req.user))
})

router.put('/:key', owner, validate({ params: keyParams, body: updateSchema }), async (req, res) => {
  res.json(await service.updateProduct(req.valid.params.key, req.valid.body, req.user))
})

export default router
