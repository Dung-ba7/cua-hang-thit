// Danh s?ch module c?a API. Th?m module m?i: t?o th? m?c modules/<t?n>/ r?i th?m m?t d?ng v?o ??y.
import auth from './auth/auth.routes.js'
import shop from './shop/shop.routes.js'
import catalog from './catalog/catalog.routes.js'
import storefront from './storefront/storefront.routes.js'
import payments from './payments/payments.routes.js'

export default [
  { path: '/auth', router: auth },
  { path: '/shop', router: shop },
  { path: '/catalog', router: catalog },
  { path: '/storefront', router: storefront },
  { path: '/payments', router: payments },
]
