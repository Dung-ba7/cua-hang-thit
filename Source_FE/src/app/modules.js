import auth from '@/modules/auth/routes'
import accounts from '@/modules/accounts/routes'
import catalog from '@/modules/catalog/routes'

// Chỉ đăng ký module đã có routes.jsx. Thêm import và đăng ký khi module mới được tạo.
export const MODULES = { auth, accounts, catalog }
