import TraceSearch from './pages/TraceSearch'
import Labels from './pages/Labels'
import Recalls from './pages/Recalls'
import RecallDetail from './pages/RecallDetail'
import PublicTrace from './pages/PublicTrace'

// Routes của module "traceability". Path tương đối theo surface (app=/app, public=/).
export default {
  app: [
    { path: 'trace', element: <TraceSearch /> },
    { path: 'labels', element: <Labels /> },
    { path: 'recalls', element: <Recalls /> },
    { path: 'recalls/:id', element: <RecallDetail /> },
  ],
  public: [{ path: 't/:code', element: <PublicTrace /> }],
}
