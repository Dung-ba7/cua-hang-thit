import Dashboard from './pages/Dashboard'
import SalesReport from './pages/SalesReport'
import InventoryReport from './pages/InventoryReport'
import FinanceReport from './pages/FinanceReport'
import DeliveryReport from './pages/DeliveryReport'
import TraceabilityReport from './pages/TraceabilityReport'

// Routes của module "reports". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: '', element: <Dashboard /> },
    { path: 'reports/sales', element: <SalesReport /> },
    { path: 'reports/inventory', element: <InventoryReport /> },
    { path: 'reports/finance', element: <FinanceReport /> },
    { path: 'reports/delivery', element: <DeliveryReport /> },
    { path: 'reports/traceability', element: <TraceabilityReport /> },
  ],
}
