// Danh s?ch module c?a API. Th?m module m?i: t?o th? m?c modules/<t?n>/ r?i th?m m?t d?ng v?o ??y.
import auth from './auth/auth.routes.js'
import categories from './categories/categories.routes.js'
import cart from './cart/cart.routes.js'
import catalog from './catalog/catalog.routes.js'
import customerAuth from './customer-auth/customer-auth.routes.js'
import customers from './customers/customers.routes.js'
import inventory from './inventory/inventory.routes.js'
import { backofficeOrdersRouter, storefrontOrdersRouter } from './orders/orders.routes.js'
import { deliveryRouter } from './delivery/delivery.routes.js'
import { notificationsRouter } from './notifications/notifications.routes.js'
import payments from './payments/payments.routes.js'
import priceLists from './price-lists/price-lists.routes.js'
import products from './products/products.routes.js'
import promotions from './promotions/promotions.routes.js'
import reports from './reports/reports.routes.js'
import shop from './shop/shop.routes.js'
import staff from './staff/staff.routes.js'
import storageTypes from './storage-types/storage-types.routes.js'
import storefront from './storefront/storefront.routes.js'
import storeSettings from './stores-settings/store-settings.routes.js'

export default [
  { path: '/auth', router: auth },
  { path: '/categories', router: categories },
  { path: '/storage-types', router: storageTypes },
  { path: '/products', router: products },
  { path: '/price-lists', router: priceLists },
  { path: '/shop', router: shop },
  { path: '/staff', router: staff },
  { path: '/customers', router: customers },
  { path: '/store-settings', router: storeSettings },
  { path: '/catalog', router: catalog },
  { path: '/inventory', router: inventory },
  { path: '/storefront/auth', router: customerAuth },
  { path: '/storefront/cart', router: cart },
  { path: '/storefront/orders', router: storefrontOrdersRouter },
  { path: '/storefront', router: storefront },
  { path: '/orders', router: backofficeOrdersRouter },
  { path: '/delivery', router: deliveryRouter },
  { path: '/notifications', router: notificationsRouter },
  { path: '/promotions', router: promotions },
  { path: '/reports', router: reports },
  { path: '/payments', router: payments },
]
