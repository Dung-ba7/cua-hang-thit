import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'

// Routes của module "auth". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  auth: [
    { path: 'login', element: <Login /> },
    { path: 'forgot-password', element: <ForgotPassword /> },
  ],
}
