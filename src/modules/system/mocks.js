// Mock riêng của module thông báo & hệ thống — dựng từ @/mocks/data.
import { orders, lots, productOf, staffOf, customerOf, store } from '@/mocks/data'

export const NOTIF_CATEGORIES = [
  { id: 'order_new', label: 'Đơn mới', tone: 'info' },
  { id: 'weight_diff', label: 'Chênh lệch cần xác nhận', tone: 'warning' },
  { id: 'delivery', label: 'Giao hàng', tone: 'info' },
  { id: 'low_stock', label: 'Tồn thấp', tone: 'warning' },
  { id: 'near_expiry', label: 'Gần hết hạn', tone: 'warning' },
  { id: 'lot_lock', label: 'Lô khóa / thu hồi', tone: 'danger' },
  { id: 'cod', label: 'COD chưa nộp', tone: 'danger' },
  { id: 'shift', label: 'Ca chưa đóng / chênh lệch', tone: 'warning' },
]

// Cảnh báo hệ thống — chỉ Chủ tiệm nhận (thiết bị, tài khoản)
export const SYS_NOTIF_CATEGORIES = [
  { id: 'device', label: 'Thiết bị', tone: 'warning' },
  { id: 'account', label: 'Tài khoản nhân viên', tone: 'info' },
]

export const SYS_NOTIFICATIONS = [
  { id: 's1', cat: 'device', at: '2026-12-03T08:41:00', title: 'Máy in hóa đơn Epson TM-T82 mất kết nối', body: 'Quầy 2 · USB001 không phản hồi', to: '/app/store', read: false },
  { id: 's8', cat: 'account', at: '2026-12-02T09:10:00', title: 'Lời mời tài khoản chưa kích hoạt', body: 'Trương Quốc Việt · gửi 02/12 · hết hạn sau 7 ngày', to: '/app/staff', read: true },
]

const o = (id) => orders.find((x) => x.id === id)

export const NOTIFICATIONS = [
  { id: 'n1', cat: 'lot_lock', at: '2026-12-03T07:55:00', title: 'Lô L-1201-07 (Nạc vai heo) đang thu hồi', body: '14 đơn đã bán từ lô này. Trang QR đã tự hiển thị cảnh báo thu hồi.', to: '/app/recalls', read: false },
  { id: 'n2', cat: 'order_new', at: '2026-12-03T07:42:00', title: `Đơn Zalo mới ${o('DH-24120315').id}`, body: `${customerOf('c1').name} · giao 17:00 – 18:00 · 3 sản phẩm`, to: '/app/orders/DH-24120315', read: false },
  { id: 'n3', cat: 'weight_diff', at: '2026-12-03T07:40:00', title: 'DH-24120314 chờ khách xác nhận chênh lệch +12%', body: 'Sườn non heo đặt 1,00 kg → cân 1,12 kg. Đã gửi Zalo cho khách lúc 07:40.', to: '/app/weight-confirmations', read: false },
  { id: 'n4', cat: 'near_expiry', at: '2026-12-03T07:00:00', title: '2 lô hết hạn trong 24 giờ', body: `L-1202-04 ${productOf('p01').name} · L-1202-06 ${productOf('p10').name}`, to: '/app/inventory', read: false },
  { id: 'n5', cat: 'delivery', at: '2026-12-03T06:58:00', title: 'DH-24120313 đang giao', body: `${staffOf('u6').name} đã lấy hàng · dự kiến tới 09:25`, to: '/app/dispatch', read: true },
  { id: 'n6', cat: 'low_stock', at: '2026-12-03T06:30:00', title: 'Gầu bò đã hết hàng', body: 'Tồn khả dụng 0 g · 2 khách đang chờ hàng về', to: '/app/products', read: true },
  { id: 'n7', cat: 'lot_lock', at: '2026-12-03T06:20:00', title: 'Lô L-1203-07 (Gan heo) bị khóa', body: lots.find((l) => l.id === 'L-1203-07').lockReason, to: '/app/inventory', read: true },
  { id: 'n8', cat: 'cod', at: '2026-12-02T21:00:00', title: 'Võ Minh Tuấn còn 1.245.000 ₫ COD chưa nộp', body: '4 đơn giao chiều 02/12 · quá hạn nộp 12 giờ', to: '/app/cod', read: false },
  { id: 'n9', cat: 'shift', at: '2026-12-02T20:45:00', title: 'Ca chiều 02/12 · Quầy 2 chưa đóng', body: 'Nguyễn Văn Bình mở ca lúc 13:00, chưa kết ca', to: '/app/shifts', read: false },
  { id: 'n10', cat: 'shift', at: '2026-12-03T05:30:00', title: 'Ca sáng Quầy 1 lệch −20.000 ₫ cần duyệt', body: 'Phạm Thị Lan · lý do: thối nhầm tiền lẻ', to: '/app/shifts', read: true },
  { id: 'n11', cat: 'delivery', at: '2026-12-02T20:15:00', title: 'DH-24120309 giao thất bại', body: o('DH-24120309').failReason, to: '/app/orders/DH-24120309', read: true },
  { id: 'n12', cat: 'order_new', at: '2026-12-03T05:30:00', title: 'Đơn điện thoại mới DH-24120310', body: `${customerOf('c7').name} · giao 18:00 – 19:00`, to: '/app/orders/DH-24120310', read: true },
]

export const CHANNELS = [
  { id: 'app', label: 'Trong ứng dụng' },
  { id: 'push', label: 'Thông báo đẩy' },
  { id: 'email', label: 'Email' },
  { id: 'sms', label: 'SMS' },
  { id: 'zalo', label: 'Zalo' },
]

export const CHANNEL_DEFAULTS = {
  order_new: { app: true, push: true, email: false, sms: false, zalo: false },
  weight_diff: { app: true, push: true, email: false, sms: false, zalo: true },
  delivery: { app: true, push: false, email: false, sms: false, zalo: false },
  low_stock: { app: true, push: false, email: true, sms: false, zalo: false },
  near_expiry: { app: true, push: true, email: true, sms: false, zalo: false },
  lot_lock: { app: true, push: true, email: true, sms: true, zalo: true },
  cod: { app: true, push: true, email: false, sms: false, zalo: true },
  shift: { app: true, push: true, email: true, sms: false, zalo: false },
}

export const RECIPIENTS = {
  order_new: ['Chủ tiệm', 'Staff'],
  weight_diff: ['Chủ tiệm', 'Staff'],
  delivery: ['Chủ tiệm', 'Staff'],
  low_stock: ['Chủ tiệm', 'Staff'],
  near_expiry: ['Chủ tiệm', 'Staff'],
  lot_lock: ['Chủ tiệm', 'Staff'],
  cod: ['Chủ tiệm'],
  shift: ['Chủ tiệm'],
}
