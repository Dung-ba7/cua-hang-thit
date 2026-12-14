// Danh s?ch module c?a API. Th?m module m?i: t?o th? m?c modules/<t?n>/ r?i th?m m?t d?ng v?o ??y.
import auth from './auth/auth.routes.js'
import categories from './categories/categories.routes.js'
import shop from './shop/shop.routes.js'
import catalog from './catalog/catalog.routes.js'
import storefront from './storefront/storefront.routes.js'
import payments from './payments/payments.routes.js'
import products from './products/products.routes.js'
import storageTypes from './storage-types/storage-types.routes.js'

export default [
  { path: '/auth', router: auth },
  { path: '/categories', router: categories },
  { path: '/storage-types', router: storageTypes },
  { path: '/products', router: products },
  { path: '/shop', router: shop },
  { path: '/catalog', router: catalog },
  { path: '/storefront', router: storefront },
  { path: '/payments', router: payments },
]
