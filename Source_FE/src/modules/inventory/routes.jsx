import Inventory from './pages/Inventory'
import StorageTypes from './pages/StorageTypes'

// Routes của module "inventory" — tồn kho theo sản phẩm + kiểu bảo quản (quy tắc giá tốt). Path tương đối theo bề mặt (app=/app).
export default {
  app: [
    { path: 'inventory', element: <Inventory /> },
    { path: 'storage-types', element: <StorageTypes /> },
  ],
}
