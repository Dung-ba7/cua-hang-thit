// Mock riêng của module tài khoản & phân quyền — dựng từ @/mocks/data.
import { staff as baseStaff } from '@/mocks/data'

export const ROLE_TONE = { admin: 'info', owner: 'primary', staff: 'neutral', shipper: 'cold' }

export const STAFF_STATUS = {
  active: { label: 'Đang làm', tone: 'fresh' },
  inactive: { label: 'Nghỉ', tone: 'neutral' },
  invited: { label: 'Đã mời', tone: 'warning' },
}

const EXTRA = {
  u1: { joined: '2023-03-01' },
  u2: { joined: '2023-06-15' },
  u3: { joined: '2024-01-10' },
  u4: { joined: '2024-08-02' },
  u5: { joined: '2024-02-20' },
  u6: { joined: '2025-04-11' },
  u7: { joined: '2025-07-01' },
  u8: { joined: '2024-05-05', leftAt: '2026-11-21', leftReason: 'Nghỉ việc theo nguyện vọng' },
}

export const STAFF = [
  ...baseStaff.map((s) => ({ ...s, ...EXTRA[s.id] })),
  { id: 'u10', name: 'Trương Quốc Việt', role: 'staff', phone: '0903 001 010', email: 'viet@freshmeat.vn', stores: ['st1'], status: 'invited', lastLogin: null, joined: '2026-12-02' },
]

/** Phạm vi theo vai trò (§18) */
export const ROLE_SCOPE = {
  admin: 'Cấu hình hệ thống: thông tin & cấu hình cửa hàng (vùng giao, khung giờ, thiết bị, chính sách), kiểu bảo quản và quy tắc giá tốt cận hạn, danh mục sản phẩm, tài khoản nhân viên. Không xem doanh thu, đơn hàng.',
  owner: 'Điều hành kinh doanh: doanh thu, giá vốn, lợi nhuận; giá bán, khuyến mãi; duyệt hoàn tiền, hủy đơn, điều chỉnh tồn; tiền COD. Xem (không sửa) cấu hình cửa hàng và nhân viên.',
  staff: 'Tiếp nhận và xác nhận đơn online, cắt/sơ chế/đóng gói theo quy cách, in tem đơn, chăm sóc khách; điều chỉnh tồn kho khi được cấp quyền.',
  shipper: 'Đơn được phân công; nhận hàng, cập nhật giao, thu COD, bàn giao tiền. Không xem giá vốn.',
}

// ===== Nhật ký thao tác =====
export const AUDIT_ACTIONS = {
  'price.update': 'Sửa giá bán',
  'order.cancel': 'Hủy đơn hàng',
  'refund.create': 'Hoàn tiền',
  'stock.adjust': 'Điều chỉnh kho',
  'staff.update': 'Cập nhật nhân viên',
  'role.update': 'Đổi vai trò',
  'store.config': 'Cấu hình cửa hàng',
  'catalog.config': 'Cấu hình kiểu bảo quản / danh mục',
  'report.export': 'Xuất báo cáo',
  // Tài khoản & thiết lập
  'auth.login_failed': 'Đăng nhập thất bại',
  'account.lock': 'Khóa tài khoản',
  'account.reset': 'Đặt lại mật khẩu',
}

export const AUDIT_LOG = [
  { id: 'AL-10419', at: '2026-12-03T08:12:04', actor: 'u1', action: 'price.update', target: 'Thăn bò Úc (BO-THAN)', reason: 'Giá nhập thịt bò Úc tăng từ 01/12', ip: '27.72.100.8', before: { price: 410000, priceListB: 385000 }, after: { price: 420000, priceListB: 395000 } },
  { id: 'AL-10418', at: '2026-12-03T07:58:47', actor: 'u2', action: 'stock.adjust', target: 'Ba chỉ heo (HEO-BACHI)', reason: 'Kiểm kê đầu ngày lệch do hao hụt rã đông', ip: '192.168.1.20', before: { stock: 22880 }, after: { stock: 22600 } },
  { id: 'AL-10416', at: '2026-12-03T07:05:33', actor: null, actorLabel: 'hoa@freshmeat.vn', action: 'auth.login_failed', target: 'Tài khoản Lê Thị Hòa', reason: 'Sai mật khẩu', ip: '14.232.18.77', before: null, after: null },
  { id: 'AL-10415', at: '2026-12-02T20:31:09', actor: 'u1', action: 'store.config', target: 'FreshMeat Hòa Lạc · Chính sách hủy đơn', reason: 'Điều chỉnh theo phản hồi khách', ip: '27.72.100.8', before: { cancelFreeMinutes: 30, cancelAfterPrepFeePct: 30 }, after: { cancelFreeMinutes: 60, cancelAfterPrepFeePct: 20 } },
  { id: 'AL-10414', at: '2026-12-02T18:20:45', actor: 'u1', action: 'refund.create', target: 'DH-24120207', reason: 'Khách đổi lịch, hủy trước khi chuẩn bị', ip: '192.168.1.10', before: { payment: 'paid', refunded: 0 }, after: { payment: 'refunded', refunded: 254000, method: 'VietQR' } },
  { id: 'AL-10413', at: '2026-12-02T16:02:11', actor: 'u1', action: 'order.cancel', target: 'DH-24120207', reason: 'Khách đổi lịch', ip: '192.168.1.10', before: { status: 'confirmed', payment: 'paid' }, after: { status: 'cancelled', payment: 'paid' } },
  { id: 'AL-10412', at: '2026-12-02T14:47:28', actor: 'u1', action: 'role.update', target: 'Vai trò Staff', reason: 'Siết quyền theo kiểm soát nội bộ — chỉ cấp riêng cho người phụ trách kho', ip: '27.72.100.8', before: { 'stock.adjust': true }, after: { 'stock.adjust': false } },
  { id: 'AL-10410', at: '2026-12-01T09:30:41', actor: 'u1', action: 'staff.update', target: 'Mai Thị Cúc', reason: 'Nghỉ việc theo nguyện vọng', ip: '27.72.100.8', before: { status: 'active' }, after: { status: 'inactive' } },
  { id: 'AL-10409', at: '2026-12-01T08:00:12', actor: 'u1', action: 'report.export', target: 'Báo cáo doanh thu 11/2026', reason: 'Gửi kế toán', ip: '27.72.100.8', before: null, after: { format: 'xlsx', sections: ['trend', 'breakdown', 'best'] } },
]
