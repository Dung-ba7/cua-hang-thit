import {
  BarChart3, Banknote, Bell, Boxes, ClipboardCheck, ClipboardList, Factory, FileText,
  History, LayoutDashboard, Layers, MessageSquareWarning, Monitor, Package, PackageSearch, Percent, Printer, QrCode,
  Receipt, Scale, Smartphone, Store, Tags, Trash2, Truck, Undo2, Users, UserCog, Wallet, Ban,
} from 'lucide-react'

// Sidebar theo vai trò (EXPERIENCE.md › Information Architecture).
// Mỗi vai trò có menu riêng; một trang chỉ vào được khi nằm trong menu của vai trò đó.
// `also`: các route con/liên quan được phép theo mục này (vd. /app/lots/:id thuộc "Tồn kho").

const I = {
  // Nghiệp vụ
  dashboard: { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  orders: { to: '/app/orders', label: 'Đơn hàng', icon: ClipboardList, badge: 6 },
  weightConfirm: { to: '/app/weight-confirmations', label: 'Xác nhận chênh lệch', icon: Scale, badge: 2 },
  shifts: { to: '/app/shifts', label: 'Ca bán hàng', icon: Receipt },
  pos: { to: '/pos', label: 'Mở POS', icon: Monitor, external: true },
  inventory: { to: '/app/inventory', label: 'Tồn kho theo lô', icon: Boxes, also: ['/app/lots'] },
  processing: { to: '/app/processing', label: 'Sơ chế / phân cắt', icon: Factory },
  waste: { to: '/app/waste', label: 'Hao hụt & hủy', icon: Trash2 },
  stocktake: { to: '/app/stocktake', label: 'Kiểm kê', icon: ClipboardCheck },
  suppliers: { to: '/app/suppliers', label: 'Nhà cung cấp', icon: Store },
  purchaseOrders: { to: '/app/purchase-orders', label: 'Đơn đặt hàng', icon: FileText, also: ['/app/receiving'] },
  receiveOnly: { to: '/app/purchase-orders', label: 'Nhận hàng nhập', icon: FileText, also: ['/app/receiving'] },
  trace: { to: '/app/trace', label: 'Tra cứu lô / gói', icon: PackageSearch },
  labels: { to: '/app/labels', label: 'In tem QR', icon: Printer },
  recalls: { to: '/app/recalls', label: 'Thu hồi lô', icon: Ban, badge: 1, badgeTone: 'danger' },
  dispatch: { to: '/app/dispatch', label: 'Điều phối giao', icon: Truck },
  cod: { to: '/app/cod', label: 'Đối soát COD', icon: Banknote },
  payments: { to: '/app/payments', label: 'Giao dịch', icon: Wallet },
  refunds: { to: '/app/refunds', label: 'Hoàn tiền', icon: Undo2 },
  reconciliation: { to: '/app/reconciliation', label: 'Đối soát', icon: ClipboardCheck },
  products: { to: '/app/products', label: 'Sản phẩm', icon: Package },
  categories: { to: '/app/categories', label: 'Danh mục', icon: Layers },
  priceLists: { to: '/app/price-lists', label: 'Bảng giá', icon: Tags },
  customers: { to: '/app/customers', label: 'Khách hàng', icon: Users },
  feedback: { to: '/app/feedback', label: 'Phản ánh', icon: MessageSquareWarning, badge: 3 },
  promotions: { to: '/app/promotions', label: 'Khuyến mãi', icon: Percent },
  rSales: { to: '/app/reports/sales', label: 'Doanh thu', icon: BarChart3 },
  rInventory: { to: '/app/reports/inventory', label: 'Tồn kho & hao hụt', icon: Boxes },
  rFinance: { to: '/app/reports/finance', label: 'Tài chính', icon: Wallet },
  rDelivery: { to: '/app/reports/delivery', label: 'Giao hàng', icon: Truck },
  rTrace: { to: '/app/reports/traceability', label: 'Truy xuất', icon: QrCode },
  storeConfig: { to: '/app/store', label: 'Thông tin & cấu hình', icon: Store },
  staff: { to: '/app/staff', label: 'Nhân viên', icon: UserCog },
  bizAudit: { to: '/app/audit-log', label: 'Nhật ký thao tác', icon: History },
  notifications: { to: '/app/notifications', label: 'Thông báo', icon: Bell },
  shipperApp: { to: '/shipper', label: 'Ứng dụng giao hàng', icon: Smartphone, external: true },

}

export const NAV_BY_ROLE = {
  owner: [
    { group: 'Tổng quan', items: [I.dashboard] },
    { group: 'Bán hàng', items: [I.orders, I.weightConfirm, I.shifts, I.pos] },
    { group: 'Kho & lô', items: [I.inventory, I.processing, I.waste, I.stocktake] },
    { group: 'Nhập hàng', items: [I.suppliers, I.purchaseOrders] },
    { group: 'Truy xuất', items: [I.trace, I.labels, I.recalls] },
    { group: 'Giao hàng', items: [I.dispatch, I.cod] },
    { group: 'Tài chính', items: [I.payments, I.refunds, I.reconciliation] },
    { group: 'Sản phẩm', items: [I.products, I.categories, I.priceLists] },
    { group: 'Khách hàng', items: [I.customers, I.feedback, I.promotions] },
    { group: 'Báo cáo', items: [I.rSales, I.rInventory, I.rFinance, I.rDelivery, I.rTrace] },
    { group: 'Cửa hàng', items: [I.storeConfig, I.staff, I.bizAudit, I.notifications] },
  ],
  staff: [
    { group: 'Tổng quan', items: [I.dashboard] },
    { group: 'Bán hàng', items: [I.orders, I.weightConfirm, I.pos] },
    { group: 'Kho & lô', items: [I.inventory, I.processing, I.waste, I.stocktake] },
    { group: 'Nhập hàng', items: [I.receiveOnly] },
    { group: 'Truy xuất', items: [I.trace, I.labels] },
    { group: 'Sản phẩm', items: [I.products] },
    { group: 'Khách hàng', items: [I.customers, I.feedback] },
    { group: 'Khác', items: [I.notifications] },
  ],
  shipper: [{ group: 'Giao hàng', items: [I.shipperApp, I.notifications] }],
}

export const visibleNav = (role) => NAV_BY_ROLE[role] ?? []

const under = (path, base) => path === base || path.startsWith(`${base}/`)

/** Mọi route /app được khai báo trong menu của ít nhất một vai trò */
const ALL_APP_ROUTES = Object.values(I).filter((i) => !i.external).flatMap((i) => [i.to, ...(i.also ?? [])])

/** Vai trò có được vào đường dẫn /app này không. Route không thuộc menu nào → để router xử lý (404). */
export function canAccess(role, pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const match = (item) => (item.end ? path === item.to : [item.to, ...(item.also ?? [])].some((b) => (b === '/app' ? path === '/app' : under(path, b))))
  const known = ALL_APP_ROUTES.some((b) => (b === '/app' ? path === '/app' : under(path, b)))
  if (!known) return true
  return visibleNav(role).some((g) => g.items.some((i) => !i.external && match(i)))
}

/** Bề mặt nào vai trò được dùng */
const SURFACE_ROLES = { app: ['owner', 'staff'], pos: ['owner', 'staff'], shipper: ['shipper'] }
export const canUseSurface = (role, surface) => SURFACE_ROLES[surface]?.includes(role) ?? true
