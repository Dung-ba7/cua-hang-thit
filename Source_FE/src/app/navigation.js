import {
  BarChart3, Banknote, Bell, Boxes, ClipboardList, LayoutDashboard, Layers, MessageSquareWarning,
  Package, Percent, Smartphone, Store, Tags, Thermometer, Truck, Undo2, Users, UserCog, Wallet,
} from 'lucide-react'

// Sidebar theo vai trò.
// Mỗi vai trò có menu riêng; một trang chỉ vào được khi nằm trong menu của vai trò đó.
// `also`: các route con/liên quan được phép theo mục này (đường dẫn không nằm dưới `to`).

const I = {
  dashboard: { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  orders: { to: '/app/orders', label: 'Đơn hàng', icon: ClipboardList, badge: 6 },
  inventory: { to: '/app/inventory', label: 'Tồn kho', icon: Boxes },
  dispatch: { to: '/app/dispatch', label: 'Điều phối giao', icon: Truck },
  cod: { to: '/app/cod', label: 'Tiền COD', icon: Banknote },
  payments: { to: '/app/payments', label: 'Giao dịch', icon: Wallet },
  refunds: { to: '/app/refunds', label: 'Hoàn tiền', icon: Undo2 },
  products: { to: '/app/products', label: 'Sản phẩm', icon: Package },
  categories: { to: '/app/categories', label: 'Danh mục', icon: Layers },
  priceLists: { to: '/app/price-lists', label: 'Bảng giá', icon: Tags },
  customers: { to: '/app/customers', label: 'Khách hàng', icon: Users },
  feedback: { to: '/app/feedback', label: 'Phản ánh', icon: MessageSquareWarning, badge: 3 },
  promotions: { to: '/app/promotions', label: 'Khuyến mãi', icon: Percent },
  rSales: { to: '/app/reports/sales', label: 'Doanh thu', icon: BarChart3 },
  rDelivery: { to: '/app/reports/delivery', label: 'Giao hàng', icon: Truck },
  storeConfig: { to: '/app/store', label: 'Thông tin & cấu hình', icon: Store },
  storageTypes: { to: '/app/storage-types', label: 'Kiểu bảo quản', icon: Thermometer },
  staff: { to: '/app/staff', label: 'Nhân viên', icon: UserCog },
  notifications: { to: '/app/notifications', label: 'Thông báo', icon: Bell },
  shipperApp: { to: '/shipper', label: 'Ứng dụng giao hàng', icon: Smartphone, external: true },
}

export const NAV_BY_ROLE = {
  // Quản trị hệ thống: chỉ phần cấu hình
  admin: [
    { group: 'Cấu hình', items: [I.storeConfig, I.storageTypes, I.categories] },
    { group: 'Tài khoản', items: [I.staff] },
    { group: 'Khác', items: [I.notifications] },
  ],
  // Chủ tiệm: kinh doanh; nhóm "Cửa hàng" chỉ xem (sửa do Quản trị hệ thống)
  owner: [
    { group: 'Tổng quan', items: [I.dashboard] },
    { group: 'Bán hàng', items: [I.orders, I.inventory] },
    { group: 'Giao hàng', items: [I.dispatch, I.cod] },
    { group: 'Tài chính', items: [I.payments, I.refunds] },
    { group: 'Sản phẩm', items: [I.products, I.categories, I.priceLists] },
    { group: 'Khách hàng', items: [I.customers, I.feedback, I.promotions] },
    { group: 'Báo cáo', items: [I.rSales, I.rDelivery] },
    { group: 'Cửa hàng', items: [I.storeConfig, I.storageTypes, I.staff, I.notifications] },
  ],
  staff: [
    { group: 'Tổng quan', items: [I.dashboard] },
    { group: 'Bán hàng', items: [I.orders, I.inventory] },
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
const SURFACE_ROLES = { app: ['admin', 'owner', 'staff'], shipper: ['shipper'] }
export const canUseSurface = (role, surface) => SURFACE_ROLES[surface]?.includes(role) ?? true
