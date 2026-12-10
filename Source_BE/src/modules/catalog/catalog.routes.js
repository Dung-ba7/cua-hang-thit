import { Router } from 'express'
import { validate } from '../../middlewares/validate.js'
import { dealsQuerySchema, productParamsSchema } from './catalog.schema.js'
import { getDealOffers, getProduct, readCatalog } from './catalog.service.js'

const router = Router()
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next() })
router.get('/deals', validate({ query: dealsQuerySchema }), async (req, res) => {
  res.json(await getDealOffers(req.valid.query))
})
router.get('/products', async (req, res) => { res.json(await readCatalog()) })
router.get('/products/:id', validate({ params: productParamsSchema }), async (req, res) => {
  res.json(await getProduct(req.valid.params.id))
})
export default router
