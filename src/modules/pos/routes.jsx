import PosSale from './pages/PosSale'
import HeldBills from './pages/HeldBills'
import Returns from './pages/Returns'

// Routes của module "pos". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  pos: [
    { path: '', element: <PosSale /> },
    { path: 'held', element: <HeldBills /> },
    { path: 'returns', element: <Returns /> },
  ],
}
