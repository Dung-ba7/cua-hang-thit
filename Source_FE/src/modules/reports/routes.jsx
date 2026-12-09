import Dashboard from './pages/Dashboard'
import SalesReport from './pages/SalesReport'

export default {
  app: [
    { path: '', element: <Dashboard /> },
    { path: 'reports/sales', element: <SalesReport /> },
  ],
}
