import Inventory from './pages/Inventory'
import LotDetail from './pages/LotDetail'
import ProcessingList from './pages/ProcessingList'
import ProcessingNew from './pages/ProcessingNew'
import Waste from './pages/Waste'
import Stocktake from './pages/Stocktake'

// Routes của module "inventory". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: 'inventory', element: <Inventory /> },
    { path: 'lots/:id', element: <LotDetail /> },
    { path: 'processing', element: <ProcessingList /> },
    { path: 'processing/new', element: <ProcessingNew /> },
    { path: 'waste', element: <Waste /> },
    { path: 'stocktake', element: <Stocktake /> },
  ],
}
