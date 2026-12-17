// Khách hàng & đơn mẫu (cùng dữ liệu với back-office). Đăng nhập demo: SĐT bên dưới + OTP 123456.
export const DEMO_OTP = '123456'

export const customers = [
  { id: 'c1', name: 'Nguyễn Hoàng Minh', phone: '0912345678', email: 'minh.nh@gmail.com',
    addresses: [
      { id: 'a1', label: 'Nhà', receiver: 'Nguyễn Hoàng Minh', phone: '0912345678', street: 'Thôn 3, Thạch Hòa', zoneId: 'hl', isDefault: true },
      { id: 'a2', label: 'Công ty', receiver: 'Nguyễn Hoàng Minh', phone: '0912345678', street: 'Lô E, Khu CNC Hòa Lạc', zoneId: 'cnc' },
    ] },
  { id: 'c2', name: 'Trần Thị Mai', phone: '0987654321', email: '',
    addresses: [{ id: 'a1', label: 'Nhà', receiver: 'Trần Thị Mai', phone: '0987654321', street: 'Thôn 4, Tân Xã', zoneId: 'tx', isDefault: true }] },
]

/** Trạng thái đơn theo cách khách hiểu */
export const ORDER_STATUS = {
  pay_pending: { label: 'Chờ thanh toán', tone: 'warning' },
  new: { label: 'Chờ xác nhận', tone: 'info' },
  preparing: { label: 'Đang chuẩn bị', tone: 'warning' },
  ready: { label: 'Đã sẵn sàng', tone: 'fresh' },
  delivering: { label: 'Đang giao', tone: 'info' },
  completed: { label: 'Đã nhận hàng', tone: 'fresh' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
  failed: { label: 'Giao không thành công', tone: 'danger' },
}
/** Các bước hiển thị trên thanh tiến trình (giao hàng / nhận tại tiệm) */
export const ORDER_STEPS = {
  delivery: ['pay_pending', 'new', 'preparing', 'delivering', 'completed'],
  pickup: ['pay_pending', 'new', 'preparing', 'ready', 'completed'],
}
export const PAYMENT_STATUS = {
  unpaid: { label: 'Chưa thanh toán', tone: 'warning' },
  cod_pending: { label: 'Thanh toán khi nhận', tone: 'neutral' },
  paid: { label: 'Đã thanh toán', tone: 'fresh' },
  refunded: { label: 'Đã hoàn tiền', tone: 'neutral' },
}

const h = (at, title, description) => ({ at, title, description })

// Đơn: { id, createdAt, customer: { name, phone }, fulfillment: 'delivery' | 'pickup', address?, zoneId?, date, slot,
//        payMethod, payment, status, lines, fee, discount, promo?, note?, history }
// Đơn mẫu giữ đơn giá lúc đặt, không tính lại theo bảng giá hiện tại.
export const seedOrders = [
  { id: 'DH-24120315', createdAt: '2026-12-03T07:42:00', customer: { name: 'Nguyễn Hoàng Minh', phone: '0912345678' },
    fulfillment: 'delivery', address: 'Thôn 3, Thạch Hòa, Hòa Lạc', zoneId: 'hl', date: '2026-12-03', slot: '17:00 – 18:00',
    payMethod: 'cod', payment: 'cod_pending', status: 'preparing', fee: 15000, discount: 0,
    lines: [
      { productId: 'p05', optionId: '500', qty: 1, prep: 'Thái lát', unitPrice: 210000 },
      { productId: 'p01', optionId: '500', qty: 1, prep: 'Thái miếng', unitPrice: 83000 },
      { productId: 'p14', qty: 2, unitPrice: 89000 },
    ],
    history: [h('2026-12-03T07:42:00', 'Đặt hàng thành công'), h('2026-12-03T07:50:00', 'Cửa hàng đã xác nhận'), h('2026-12-03T09:05:00', 'Đang cắt & đóng gói', 'Thăn bò thái lát, ba chỉ thái miếng')] },
  { id: 'DH-24120207', createdAt: '2026-12-02T09:00:00', customer: { name: 'Nguyễn Hoàng Minh', phone: '0912345678' },
    fulfillment: 'delivery', address: 'Thôn 3, Thạch Hòa, Hòa Lạc', zoneId: 'hl', date: '2026-12-02', slot: '17:00 – 18:00',
    payMethod: 'vietqr', payment: 'refunded', status: 'cancelled', fee: 15000, discount: 0, cancelReason: 'Khách đổi lịch',
    lines: [{ productId: 'p18', qty: 1, unitPrice: 199000 }],
    history: [h('2026-12-02T09:00:00', 'Đặt hàng thành công'), h('2026-12-02T09:03:00', 'Đã thanh toán VietQR'), h('2026-12-02T10:15:00', 'Đã hủy đơn', 'Khách đổi lịch — đã hoàn tiền')] },
  { id: 'DH-24112806', createdAt: '2026-11-28T16:20:00', customer: { name: 'Nguyễn Hoàng Minh', phone: '0912345678' },
    fulfillment: 'delivery', address: 'Thôn 3, Thạch Hòa, Hòa Lạc', zoneId: 'hl', date: '2026-11-28', slot: '18:00 – 19:00',
    payMethod: 'cod', payment: 'paid', status: 'completed', fee: 15000, discount: 30000, promo: 'FRESH10',
    lines: [
      { productId: 'p17', qty: 1, unitPrice: 299000 },
      { productId: 'p03', optionId: '500', qty: 1, prep: 'Chặt khúc', unitPrice: 105000 },
    ],
    history: [h('2026-11-28T16:20:00', 'Đặt hàng thành công'), h('2026-11-28T16:25:00', 'Cửa hàng đã xác nhận'), h('2026-11-28T18:10:00', 'Đang giao'), h('2026-11-28T18:42:00', 'Đã nhận hàng')] },
  { id: 'DH-24120314', createdAt: '2026-12-03T07:20:00', customer: { name: 'Trần Thị Mai', phone: '0987654321' },
    fulfillment: 'delivery', address: 'Thôn 4, Tân Xã, Hòa Lạc', zoneId: 'tx', date: '2026-12-03', slot: '10:00 – 11:00',
    payMethod: 'vietqr', payment: 'paid', status: 'preparing', fee: 15000, discount: 0,
    lines: [
      { productId: 'p03', optionId: '1000', qty: 1, prep: 'Chặt khúc', unitPrice: 210000 },
      { productId: 'p09', optionId: '500', qty: 1, prep: 'Chặt miếng', unitPrice: 68000 },
    ],
    history: [h('2026-12-03T07:20:00', 'Đặt hàng thành công'), h('2026-12-03T07:21:00', 'Đã thanh toán VietQR'), h('2026-12-03T07:30:00', 'Cửa hàng đã xác nhận'), h('2026-12-03T09:10:00', 'Đang cắt & đóng gói')] },
]
