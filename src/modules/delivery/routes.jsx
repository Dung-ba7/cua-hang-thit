import DispatchPage from './pages/DispatchPage'
import CodPage from './pages/CodPage'
import ShipperHomePage from './pages/ShipperHomePage'
import ShipperOrderPage from './pages/ShipperOrderPage'
import ShipperMapPage from './pages/ShipperMapPage'
import ShipperCodPage from './pages/ShipperCodPage'
import ShipperAccountPage from './pages/ShipperAccountPage'

// Routes của module "delivery". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: 'dispatch', element: <DispatchPage /> },
    { path: 'cod', element: <CodPage /> },
  ],
  shipper: [
    { path: '', element: <ShipperHomePage /> },
    { path: 'orders/:id', element: <ShipperOrderPage /> },
    { path: 'map', element: <ShipperMapPage /> },
    { path: 'cod', element: <ShipperCodPage /> },
    { path: 'account', element: <ShipperAccountPage /> },
  ],
}
