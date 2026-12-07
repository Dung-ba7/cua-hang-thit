import ProductList from './pages/ProductList'
import ProductForm from './pages/ProductForm'
import Categories from './pages/Categories'
import PriceLists from './pages/PriceLists'

// Routes của module "catalog". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của surface.
export default {
  app: [
    { path: 'products', element: <ProductList /> },
    { path: 'products/new', element: <ProductForm /> },
    { path: 'products/:id', element: <ProductForm /> },
    { path: 'categories', element: <Categories /> },
    { path: 'price-lists', element: <PriceLists /> },
  ],
}
