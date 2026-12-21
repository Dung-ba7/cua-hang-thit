import StaffList from './pages/StaffList'
import StaffDetail from './pages/StaffDetail'
import CustomerList from './pages/CustomerList'

// Routes của module "accounts". Path tương đối theo surface (app=/app, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: 'staff', element: <StaffList /> },
    { path: 'staff/:id', element: <StaffDetail /> },
    { path: 'customers', element: <CustomerList /> },
  ],
}
