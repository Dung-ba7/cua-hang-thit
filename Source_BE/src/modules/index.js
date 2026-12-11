// Danh sách module của API. Thêm module mới: tạo thư mục modules/<tên>/ rồi thêm một dòng vào đây.
import auth from './auth/auth.routes.js'
import payments from './payments/payments.routes.js'
import storefront from './storefront/storefront.routes.js'

export default [
  { path: '/auth', router: auth },
  { path: '/storefront', router: storefront },
  { path: '/payments', router: payments },
]
