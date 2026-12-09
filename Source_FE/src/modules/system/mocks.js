// Mock riêng của module thông báo & hệ thống — dựng từ @/mocks/data.
import { orders, productOf, staffOf, customerOf } from '@/mocks/data'

export const NOTIF_CATEGORIES = [
  { id: 'order_new', label: 'Đơn mới', tone: 'info' },
  { id: 'delivery', label: 'Giao hàng', tone: 'info' },
  { id: 'low_stock', label: 'Hết / sắp hết hàng', tone: 'warning' },
  { id: 'cod', label: 'Tiền COD', tone: 'danger' },
]

// Cảnh báo hệ thống — chỉ Quản trị hệ thống nhận (thiết bị, tài khoản)
export const SYS_NOTIF_CATEGORIES = [
  { id: 'device', label: 'Thiết bị', tone: 'warning' },
  { id: 'account', label: 'Tài khoản nhân viên', tone: 'info' },
]

export const SYS_NOTIFICATIONS = [
  { id: 's1', cat: 'device', at: '2026-12-03T08:41:00', title: 'Cân điện tử Yaohua XK3190 mất kết nối', body: 'Bàn sơ chế · COM4 không phản hồi', to: '/app/store', read: false },
  { id: 's8', cat: 'account', at: '2026-12-02T09:10:00', title: 'Lời mời tài khoản chưa kích hoạt', body: 'Trương Quốc Việt · gửi 02/12 · hết hạn sau 7 ngày', to: '/app/staff', read: true },
]

const o = (id) => orders.find((x) => x.id === id)

export const NOTIFICATIONS = [
  { id: 'n1', cat: 'low_stock', at: '2026-12-03T07:55:00', title: `${productOf('p02').name} đã hết hàng`, body: 'Tồn 0 g · sản phẩm vẫn đang mở bán trên website, cần nhập thêm hoặc tạm ẩn', to: '/app/inventory', read: false },
  { id: 'n2', cat: 'order_new', at: '2026-12-03T07:42:00', title: `Đơn website mới ${o('DH-24120315').id}`, body: `${customerOf('c1').name} · giao 17:00 – 18:00 · 3 sản phẩm`, to: '/app/orders/DH-24120315', read: false },
  { id: 'n4', cat: 'low_stock', at: '2026-12-03T07:00:00', title: '3 sản phẩm sắp hết hàng', body: `${productOf('p10').name} 2,6 kg · ${productOf('p12').name} 2,1 kg · ${productOf('p15').name} 16 phần`, to: '/app/inventory', read: false },
  { id: 'n5', cat: 'delivery', at: '2026-12-03T06:58:00', title: 'DH-24120313 đang giao', body: `${staffOf('u6').name} đã lấy hàng · dự kiến tới 09:25`, to: '/app/dispatch', read: true },
  { id: 'n6', cat: 'low_stock', at: '2026-12-03T06:30:00', title: 'Gầu bò đã hết hàng', body: 'Tồn khả dụng 0 g · 2 khách đang chờ hàng về', to: '/app/products', read: true },
  { id: 'n7', cat: 'delivery', at: '2026-12-03T06:20:00', title: '4 đơn sẵn sàng chờ gán shipper', body: 'Khung 14:00 – 17:00 · DH-24120316, DH-24120317, DH-24120319, DH-24120320', to: '/app/dispatch', read: true },
  { id: 'n8', cat: 'cod', at: '2026-12-02T21:00:00', title: 'Võ Minh Tuấn còn 1.245.000 ₫ COD chưa nộp', body: '4 đơn giao chiều 02/12 · quá hạn nộp 12 giờ', to: '/app/cod', read: false },
  { id: 'n9', cat: 'order_new', at: '2026-12-02T20:45:00', title: 'Đơn điện thoại mới DH-24120309', body: `${customerOf('c8').name} · giao 08:00 – 09:00 ngày 03/12`, to: '/app/orders/DH-24120309', read: true },
  { id: 'n10', cat: 'cod', at: '2026-12-02T19:10:00', title: 'Huỳnh Gia Bảo đã nộp đủ COD', body: 'BG-0011 · 1.845.000 ₫ · Phạm Thị Lan xác nhận đã nhận', to: '/app/cod', read: true },
  { id: 'n11', cat: 'delivery', at: '2026-12-02T20:15:00', title: 'DH-24120309 giao thất bại', body: o('DH-24120309').failReason, to: '/app/orders/DH-24120309', read: true },
  { id: 'n12', cat: 'order_new', at: '2026-12-03T05:30:00', title: 'Đơn website mới DH-24120310', body: `${customerOf('c7').name} · giao 18:00 – 19:00`, to: '/app/orders/DH-24120310', read: true },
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
  delivery: { app: true, push: false, email: false, sms: false, zalo: false },
  low_stock: { app: true, push: false, email: true, sms: false, zalo: false },
  cod: { app: true, push: true, email: false, sms: false, zalo: true },
}

export const RECIPIENTS = {
  order_new: ['Chủ tiệm', 'Staff'],
  delivery: ['Chủ tiệm', 'Staff'],
  low_stock: ['Chủ tiệm', 'Staff'],
  cod: ['Chủ tiệm'],
}
