// Phân quyền theo vai trò (SPEC §3.6, tài liệu §18).
// Hệ thống dùng cho MỘT cửa hàng, có 4 vai trò:
// - Quản trị hệ thống (admin): chỉ lo cấu hình — thông tin & cấu hình cửa hàng, kiểu bảo quản (kèm quy tắc giá tốt
//   cận hạn), danh mục, tài khoản nhân viên. Không xem doanh thu / đơn hàng.
// - Chủ tiệm: điều hành kinh doanh — đơn, tồn, giá, khuyến mãi, tài chính, báo cáo; xem (không sửa) phần cấu hình.
// - Staff: thao tác hằng ngày. Shipper: chỉ dùng app giao hàng.

export const ROLES = {
  admin: { label: 'Quản trị hệ thống', short: 'Admin', home: '/app/store' },
  owner: { label: 'Chủ tiệm', short: 'Chủ tiệm', home: '/app' },
  staff: { label: 'Staff', short: 'Staff', home: '/app' },
  shipper: { label: 'Shipper', short: 'Shipper', home: '/shipper' },
}

export const PERMISSIONS = {
  'cost.view': 'Xem giá vốn / lợi nhuận',
  'price.edit': 'Sửa giá bán',
  'product.edit': 'Thêm / sửa sản phẩm',
  'promo.edit': 'Tạo / sửa khuyến mãi',
  'order.cancel': 'Hủy đơn hàng',
  'refund.create': 'Hoàn tiền',
  'customer.view': 'Xem dữ liệu khách hàng',
  'stock.adjust': 'Điều chỉnh kho',
  'staff.manage': 'Quản lý tài khoản nhân viên',
  'store.config': 'Cấu hình cửa hàng',
  'catalog.config': 'Cấu hình danh mục & kiểu bảo quản',
}

export const ROLE_PERMS = {
  admin: ['store.config', 'staff.manage', 'catalog.config'],
  owner: ['cost.view', 'price.edit', 'product.edit', 'promo.edit', 'order.cancel', 'refund.create', 'customer.view', 'stock.adjust'],
  staff: ['customer.view'],
  shipper: [],
}

export const can = (role, perm) => ROLE_PERMS[role]?.includes(perm) ?? false
