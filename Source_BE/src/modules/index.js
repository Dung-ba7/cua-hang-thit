// Danh sách module của API. Thêm module mới: tạo thư mục modules/<tên>/ rồi thêm một dòng vào đây.
import auth from './auth/auth.routes.js'
import shop from './shop/shop.routes.js'
import catalog from './catalog/catalog.routes.js'
import storefront from './storefront/storefront.routes.js'

export default [
  { path: '/auth', router: auth },
  { path: '/shop', router: shop },
  { path: '/catalog', router: catalog },
  { path: '/storefront', router: storefront },
]
