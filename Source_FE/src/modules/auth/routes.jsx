import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'
import ChangePassword from './pages/ChangePassword'

// Routes của module "auth". Path tương đối theo surface (app=/app, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  auth: [
    { path: 'login', element: <Login /> },
    { path: 'forgot-password', element: <ForgotPassword /> },
    { path: 'change-password', element: <ChangePassword /> },
  ],
}
