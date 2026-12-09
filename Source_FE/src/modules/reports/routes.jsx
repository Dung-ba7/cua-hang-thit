import Dashboard from './pages/Dashboard'
import SalesReport from './pages/SalesReport'
import DeliveryReport from './pages/DeliveryReport'

// Routes của module "reports". Path tương đối theo surface (app=/app, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: '', element: <Dashboard /> },
    { path: 'reports/sales', element: <SalesReport /> },
    { path: 'reports/delivery', element: <DeliveryReport /> },
  ],
}
