// API bán hàng phía khách (Storefront) — gắn tại /api/shop
//   GET /api/shop/catalog        thông tin cửa hàng, danh mục, kiểu bảo quản, sản phẩm & tồn khả dụng
//   GET /api/shop/products       danh sách sản phẩm đã lọc (?dm=&loai=&q=&sap=&con-hang=1) + đếm theo danh mục + suất giá tốt
//   GET /api/shop/products/:id   chi tiết một sản phẩm theo ProductId hoặc SKU
import { Router } from 'express'
import { validate } from '../../middlewares/validate.js'
import { listProductsQuerySchema, productIdParamSchema } from './shop.schema.js'
import { getShopCatalog, getShopProductById, listShopProducts } from './shop.service.js'

const router = Router()

router.get('/catalog', async (req, res) => {
  res.json(await getShopCatalog())
})

router.get('/products', validate({ query: listProductsQuerySchema }), async (req, res) => {
  res.json(await listShopProducts(req.valid.query))
})

router.get('/products/:id', validate({ params: productIdParamSchema }), async (req, res) => {
  res.json(await getShopProductById(req.valid.params.id))
})

export default router
