// Phân quyền theo vai trò (SPEC §3.6, tài liệu §18).
// Hệ thống dùng cho MỘT cửa hàng, chỉ có 3 vai trò: Chủ tiệm, Staff, Shipper.
// Chủ tiệm toàn quyền (kể cả cấu hình cửa hàng, quản lý nhân viên); Staff thao tác hằng ngày;
// Shipper chỉ dùng app giao hàng.

export const ROLES = {
  owner: { label: 'Chủ tiệm', short: 'Chủ tiệm', home: '/app' },
  staff: { label: 'Staff', short: 'Staff', home: '/app' },
  shipper: { label: 'Shipper', short: 'Shipper', home: '/shipper' },
}

export const PERMISSIONS = {
  'cost.view': 'Xem giá vốn / lợi nhuận',
  'finance.view': 'Xem báo cáo tài chính',
  'price.edit': 'Sửa giá bán',
  'discount.override': 'Giảm giá vượt mức',
  'invoice.cancel': 'Hủy hóa đơn',
  'refund.create': 'Hoàn tiền',
  'customer.view': 'Xem dữ liệu khách hàng',
  'stock.adjust': 'Điều chỉnh kho',
  'trace.edit': 'Sửa nguồn gốc / hạn sử dụng',
  'lot.lock': 'Khóa / thu hồi lô',
  'shift.approve': 'Duyệt chênh lệch ca',
  'shift.adjustClosed': 'Điều chỉnh ca đã đóng',
  'staff.manage': 'Quản lý nhân viên',
  'store.config': 'Cấu hình cửa hàng',
}

export const ROLE_PERMS = {
  owner: Object.keys(PERMISSIONS),
  staff: ['customer.view'],
  shipper: [],
}

export const can = (role, perm) => ROLE_PERMS[role]?.includes(perm) ?? false
