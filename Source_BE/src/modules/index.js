// Danh sách module của API. Thêm module mới: tạo thư mục modules/<tên>/ rồi thêm một dòng vào đây.
import auth from './auth/auth.routes.js'
import cart from './cart/cart.routes.js'
import catalog from './catalog/catalog.routes.js'
import { backofficeOrdersRouter, storefrontOrdersRouter } from './orders/orders.routes.js'
import promotions from './promotions/promotions.routes.js'
import reports from './reports/reports.routes.js'
import shop from './shop/shop.routes.js'
import storefront from './storefront/storefront.routes.js'

export default [
  { path: '/auth', router: auth },
  { path: '/shop', router: shop },
  { path: '/catalog', router: catalog },
  { path: '/storefront/cart', router: cart },
  { path: '/storefront/orders', router: storefrontOrdersRouter },
  { path: '/storefront', router: storefront },
  { path: '/orders', router: backofficeOrdersRouter },
  { path: '/promotions', router: promotions },
  { path: '/reports', router: reports },
]
