import auth from '@/modules/auth/routes'
import accounts from '@/modules/accounts/routes'
import stores from '@/modules/stores/routes'
import catalog from '@/modules/catalog/routes'
import inventory from '@/modules/inventory/routes'
import reports from '@/modules/reports/routes'

// Đăng ký module có trong bản web-v06-catalog. Thêm module mới: tạo modules/<id>/routes.jsx rồi thêm vào đây.
export const MODULES = { auth, accounts, stores, catalog, inventory, reports }
