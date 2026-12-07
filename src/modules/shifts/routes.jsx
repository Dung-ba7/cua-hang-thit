import ShiftOpen from './pages/ShiftOpen'
import ShiftCurrent from './pages/ShiftCurrent'
import ShiftClose from './pages/ShiftClose'
import ShiftList from './pages/ShiftList'
import ShiftReport from './pages/ShiftReport'

// Routes của module "shifts". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  pos: [
    { path: 'shift/open', element: <ShiftOpen /> },
    { path: 'shift/current', element: <ShiftCurrent /> },
    { path: 'shift/close', element: <ShiftClose /> },
  ],
  app: [
    { path: 'shifts', element: <ShiftList /> },
    { path: 'shifts/:id', element: <ShiftReport /> },
  ],
}
