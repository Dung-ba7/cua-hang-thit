import PromotionsList from './pages/PromotionsList'
import PromotionBuilder from './pages/PromotionBuilder'

// Routes của module "promotions". Path tương đối theo surface (app=/app).
export default {
  app: [
    { path: 'promotions', element: <PromotionsList /> },
    { path: 'promotions/new', element: <PromotionBuilder /> },
  ],
}
