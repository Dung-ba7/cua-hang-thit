import Dashboard from './pages/Dashboard'

// Routes của module "reports" ở bản web-v11-promotions: mới có Dashboard (/app).
// Báo cáo doanh thu / giao hàng có từ bản web-v12-reports (file này được ghi đè).
export default {
  app: [
    { path: '', element: <Dashboard /> },
  ],
}
