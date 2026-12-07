import Notifications from './pages/Notifications'

// Routes của module "system". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: 'notifications', element: <Notifications /> },
  ],
}
