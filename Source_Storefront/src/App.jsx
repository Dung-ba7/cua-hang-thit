import { Route, Routes } from 'react-router-dom'
import ShopLayout from '@/layouts/ShopLayout'
import Home from '@/pages/Home'
import Products from '@/pages/Products'
import ProductDetail from '@/pages/ProductDetail'
import Deals from '@/pages/Deals'
import Cart from '@/pages/Cart'
import Checkout from '@/pages/Checkout'
import OrderSuccess from '@/pages/OrderSuccess'
import Policy from '@/pages/Policy'
import NotFound from '@/pages/NotFound'

// Bản storefront-v05-checkout: chỉ khai báo các trang đã có ở bản này; link tới trang của bản sau ra "Không tìm thấy trang".
// File này được ghi đè ở các bản sau.
// Đường dẫn tiếng Việt không dấu. Thêm trang: tạo file trong pages/ rồi khai báo ở đây.
export default function App() {
  return (
    <Routes>
      <Route element={<ShopLayout />}>
        <Route index element={<Home />} />
        <Route path="san-pham" element={<Products />} />
        <Route path="san-pham/:id" element={<ProductDetail />} />
        <Route path="gia-tot" element={<Deals />} />
        <Route path="gio-hang" element={<Cart />} />
        <Route path="thanh-toan" element={<Checkout />} />
        <Route path="dat-hang-thanh-cong/:id" element={<OrderSuccess />} />
        <Route path="chinh-sach" element={<Policy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
