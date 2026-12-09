import OrdersPage from './pages/OrdersPage'
import OrderDetailPage from './pages/OrderDetailPage'
import FulfillPage from './pages/FulfillPage'

// Routes của module "orders". Path tương đối theo surface (app=/app).
// path '' = trang index của surface.
export default {
  app: [
    { path: 'orders', element: <OrdersPage /> },
    { path: 'orders/:id', element: <OrderDetailPage /> },
    { path: 'orders/:id/fulfill', element: <FulfillPage /> },
  ],
}
