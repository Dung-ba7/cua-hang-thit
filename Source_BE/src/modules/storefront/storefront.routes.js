// API công khai cho Website khách hàng (Storefront) — gắn tại /api/storefront
//   GET /api/storefront/home   dữ liệu trang chủ (cửa hàng, danh mục, giá tốt, bán chạy, combo, vùng giao)
import { Router } from 'express'
import { getHomeData } from './storefront.service.js'

const router = Router()
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next() })

router.get('/home', async (req, res) => {
  res.json(await getHomeData())
})

export default router
