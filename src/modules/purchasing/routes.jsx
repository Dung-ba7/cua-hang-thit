import Suppliers from './pages/Suppliers'
import SupplierDetail from './pages/SupplierDetail'
import PurchaseOrders from './pages/PurchaseOrders'
import PurchaseOrderDetail from './pages/PurchaseOrderDetail'
import Receiving from './pages/Receiving'

// Routes của module "purchasing" (M05 — Nhập hàng & NCC). Path tương đối theo surface app=/app.
export default {
  app: [
    { path: 'suppliers', element: <Suppliers /> },
    { path: 'suppliers/:id', element: <SupplierDetail /> },
    { path: 'purchase-orders', element: <PurchaseOrders /> },
    { path: 'purchase-orders/:id', element: <PurchaseOrderDetail /> },
    { path: 'receiving/:id', element: <Receiving /> },
  ],
}
