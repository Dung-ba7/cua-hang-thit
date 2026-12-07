// Mock riêng của module tài khoản & phân quyền — dựng từ @/mocks/data.
import { staff as baseStaff } from '@/mocks/data'

export const ROLE_TONE = { manager: 'primary', staff: 'neutral', shipper: 'cold' }

export const STAFF_STATUS = {
  active: { label: 'Đang làm', tone: 'fresh' },
  inactive: { label: 'Nghỉ', tone: 'neutral' },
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
]

/** Phạm vi theo vai trò (§18) */
export const ROLE_SCOPE = {
  manager: 'Toàn quyền cửa hàng: doanh thu, giá vốn, lợi nhuận, công nợ NCC; cấu hình giá/chính sách/khuyến mãi; nhân viên & phân quyền; duyệt nghiệp vụ quan trọng; thiết bị và nhật ký thao tác.',
  staff: 'Tiếp nhận đơn, cân/sơ chế/đóng gói, chọn lô, in tem; nhập hàng/kiểm kho khi được cấp quyền.',
  shipper: 'Đơn được phân công; nhận hàng, cập nhật giao, thu COD, bàn giao tiền. Không xem giá vốn, không sửa nguồn gốc.',
}

// ===== Nhật ký thao tác =====
export const AUDIT_ACTIONS = {
  'price.update': 'Sửa giá bán',
  'discount.override': 'Giảm giá vượt mức',
  'invoice.cancel': 'Hủy hóa đơn',
  'refund.create': 'Hoàn tiền',
  'stock.adjust': 'Điều chỉnh kho',
  'lot.update': 'Sửa hạn sử dụng',
  'lot.lock': 'Khóa / thu hồi lô',
  'staff.update': 'Cập nhật nhân viên',
  'role.update': 'Đổi vai trò',
  'store.config': 'Cấu hình cửa hàng',
  'report.export': 'Xuất báo cáo',
  // Tài khoản & thiết lập
  'auth.login_failed': 'Đăng nhập thất bại',
  'account.lock': 'Khóa tài khoản',
  'account.reset': 'Đặt lại mật khẩu',
}

export const AUDIT_LOG = [
  { id: 'AL-10421', at: '2026-12-03T08:55:12', actor: 'u1', action: 'lot.lock', target: 'Lô L-1201-07', reason: 'NCC báo lô DN-88102 nghi nhiễm khuẩn, khách phản ánh mùi lạ', ip: '27.72.100.8', before: { status: 'active', location: 'Kho mát A1', sellable: true }, after: { status: 'recalled', location: 'Khu cách ly', sellable: false, recallId: 'TH-2612-01' } },
  { id: 'AL-10419', at: '2026-12-03T08:12:04', actor: 'u1', action: 'price.update', target: 'Thăn bò Úc (BO-THAN)', reason: 'NCC tăng giá nhập từ 01/12', ip: '27.72.100.8', before: { price: 410000, priceListB: 385000 }, after: { price: 420000, priceListB: 395000 } },
  { id: 'AL-10418', at: '2026-12-03T07:58:47', actor: 'u2', action: 'stock.adjust', target: 'Lô L-1202-04', reason: 'Kiểm kê đầu ca lệch do hao hụt rã đông', ip: '192.168.1.20', before: { qty: 4480, reserved: 800 }, after: { qty: 4200, reserved: 800 } },
  { id: 'AL-10416', at: '2026-12-03T07:05:33', actor: null, actorLabel: 'hoa@freshmeat.vn', action: 'auth.login_failed', target: 'Tài khoản Lê Thị Hòa', reason: 'Sai mật khẩu', ip: '14.232.18.77', before: null, after: null },
  { id: 'AL-10415', at: '2026-12-02T20:31:09', actor: 'u1', action: 'store.config', target: 'FreshMeat Hòa Lạc · Chính sách cân', reason: 'Điều chỉnh theo phản hồi khách', ip: '27.72.100.8', before: { weightDiffPct: 5, weightDiffGram: 30, autoAccept: 'within_threshold' }, after: { weightDiffPct: 7, weightDiffGram: 50, autoAccept: 'within_threshold' } },
  { id: 'AL-10414', at: '2026-12-02T18:20:45', actor: 'u1', action: 'refund.create', target: 'DH-24120207', reason: 'Khách đổi lịch, hủy trước khi chuẩn bị', ip: '192.168.1.10', before: { payment: 'paid', refunded: 0 }, after: { payment: 'refunded', refunded: 97500, method: 'VietQR' } },
  { id: 'AL-10412', at: '2026-12-02T14:47:28', actor: 'u1', action: 'role.update', target: 'Vai trò Staff', reason: 'Siết quyền theo kiểm soát nội bộ — chỉ cấp riêng cho người phụ trách kho', ip: '27.72.100.8', before: { 'stock.adjust': true }, after: { 'stock.adjust': false } },
  { id: 'AL-10411', at: '2026-12-02T11:15:00', actor: 'u2', action: 'lot.update', target: 'Lô L-1203-07', reason: 'NCC gửi lại phiếu kiểm dịch ghi HSD đúng', ip: '192.168.1.20', before: { expiry: '2026-12-05', producedAt: '2026-12-02' }, after: { expiry: '2026-12-04', producedAt: '2026-12-02' } },
  { id: 'AL-10410', at: '2026-12-01T09:30:41', actor: 'u1', action: 'staff.update', target: 'Mai Thị Cúc', reason: 'Nghỉ việc theo nguyện vọng', ip: '27.72.100.8', before: { status: 'active' }, after: { status: 'inactive' } },
  { id: 'AL-10409', at: '2026-12-01T08:00:12', actor: 'u1', action: 'report.export', target: 'Báo cáo tài chính 11/2026', reason: 'Gửi kế toán', ip: '27.72.100.8', before: null, after: { format: 'xlsx', sections: ['pl', 'cash', 'debt'] } },
]
