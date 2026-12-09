import PaymentsPage from './pages/PaymentsPage'
import RefundsPage from './pages/RefundsPage'

// Routes của module "payments". Path tương đối theo surface (app=/app, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: 'payments', element: <PaymentsPage /> },
    { path: 'refunds', element: <RefundsPage /> },
  ],
}
