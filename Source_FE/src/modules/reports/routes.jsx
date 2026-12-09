import Dashboard from './pages/Dashboard'
import SalesReport from './pages/SalesReport'
import DeliveryReport from './pages/DeliveryReport'

export default {
  app: [
    { path: '', element: <Dashboard /> },
    { path: 'reports/sales', element: <SalesReport /> },
    { path: 'reports/delivery', element: <DeliveryReport /> },
  ],
}
