// Bản web-v02-dashboard: menu chỉ gồm các trang đã có ở bản này. File này được ghi đè ở các bản sau.
import {
  LayoutDashboard,
} from 'lucide-react'

// Sidebar theo vai trò.
// Mỗi vai trò có menu riêng; một trang chỉ vào được khi nằm trong menu của vai trò đó.
// `also`: các route con/liên quan được phép theo mục này (đường dẫn không nằm dưới `to`).

const I = {
  dashboard: { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
}

export const NAV_BY_ROLE = {
  // Quản trị hệ thống: chỉ phần cấu hình
  admin: [],
  // Chủ tiệm: kinh doanh; nhóm "Cửa hàng" chỉ xem (sửa do Quản trị hệ thống)
  owner: [
    { group: 'Tổng quan', items: [I.dashboard] },
  ],
  staff: [
    { group: 'Tổng quan', items: [I.dashboard] },
  ],
  shipper: [],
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
