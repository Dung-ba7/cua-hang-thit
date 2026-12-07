import OrdersPage from './pages/OrdersPage'
import OrderDetailPage from './pages/OrderDetailPage'
import FulfillPage from './pages/FulfillPage'
import WeightConfirmationsPage from './pages/WeightConfirmationsPage'

// Routes của module "orders". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: 'orders', element: <OrdersPage /> },
    { path: 'orders/:id', element: <OrderDetailPage /> },
    { path: 'orders/:id/fulfill', element: <FulfillPage /> },
    { path: 'weight-confirmations', element: <WeightConfirmationsPage /> },
  ],
}
