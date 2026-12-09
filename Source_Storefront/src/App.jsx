import { Route, Routes } from 'react-router-dom'
import ShopLayout from '@/layouts/ShopLayout'
import Home from '@/pages/Home'
import Policy from '@/pages/Policy'
import NotFound from '@/pages/NotFound'

// Bản storefront-v01-home: chỉ khai báo các trang đã có ở bản này; link tới trang của bản sau ra "Không tìm thấy trang".
// File này được ghi đè ở các bản sau.
// Đường dẫn tiếng Việt không dấu. Thêm trang: tạo file trong pages/ rồi khai báo ở đây.
export default function App() {
  return (
    <Routes>
      <Route element={<ShopLayout />}>
        <Route index element={<Home />} />
        <Route path="chinh-sach" element={<Policy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
