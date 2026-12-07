import CustomersList from './pages/CustomersList'
import CustomerDetail from './pages/CustomerDetail'
import FeedbackList from './pages/FeedbackList'
import FeedbackDetail from './pages/FeedbackDetail'

// Routes của module "customers". Path tương đối theo surface (app=/app).
export default {
  app: [
    { path: 'customers', element: <CustomersList /> },
    { path: 'customers/:id', element: <CustomerDetail /> },
    { path: 'feedback', element: <FeedbackList /> },
    { path: 'feedback/:id', element: <FeedbackDetail /> },
  ],
}
