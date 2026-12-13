// API giỏ hàng của khách (Storefront) — gắn tại /api/storefront/cart. Không cần đăng nhập, chỉ đọc, không ghi DB.
//   POST /api/storefront/cart/quote   tính tiền từng dòng + đối chiếu tồn kho → { lines, totals, shortages, canCheckout }
import { Router } from 'express'
import { validate } from '../../middlewares/validate.js'
import { quoteSchema } from './cart.schema.js'
import { quoteCart } from './cart.service.js'

const router = Router()

router.post('/quote', validate({ body: quoteSchema }), async (req, res) => {
  res.json(await quoteCart(req.valid.body.lines))
})

export default router
