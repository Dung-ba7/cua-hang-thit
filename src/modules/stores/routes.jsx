import StoreDetail from './pages/StoreDetail'

// Routes của module "stores". Path tương đối theo surface (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// Hệ thống dùng cho MỘT cửa hàng: chỉ có trang "Thông tin & cấu hình" tại /app/store.
export default {
  app: [{ path: 'store', element: <StoreDetail /> }],
}
