import auth from '@/modules/auth/routes'
import accounts from '@/modules/accounts/routes'
import stores from '@/modules/stores/routes'
import catalog from '@/modules/catalog/routes'
import inventory from '@/modules/inventory/routes'
import orders from '@/modules/orders/routes'
import delivery from '@/modules/delivery/routes'
import payments from '@/modules/payments/routes'
import customers from '@/modules/customers/routes'
import promotions from '@/modules/promotions/routes'
import reports from '@/modules/reports/routes'
import system from '@/modules/system/routes'

// Đăng ký tất cả module. Thêm module mới: tạo modules/<id>/routes.jsx rồi thêm vào đây.
export const MODULES = { auth, accounts, stores, catalog, inventory, orders, delivery, payments, customers, promotions, reports, system }
