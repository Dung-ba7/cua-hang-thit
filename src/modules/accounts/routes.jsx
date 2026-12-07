import StaffList from './pages/StaffList'
import StaffDetail from './pages/StaffDetail'
import AuditLog from './pages/AuditLog'

// Routes của module "accounts". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: 'staff', element: <StaffList /> },
    { path: 'staff/:id', element: <StaffDetail /> },
    { path: 'audit-log', element: <AuditLog /> },
  ],
}
