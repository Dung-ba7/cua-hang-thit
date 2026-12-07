// Mock riêng của module đơn hàng — mở rộng từ @/mocks/data.
import { orders as baseOrders, lots, products, customerOf, productOf, lotOf, staffOf, lineAmount } from '@/mocks/data'
import { daysLeft } from '@/lib/format'

/** Chính sách cửa hàng: ngưỡng chênh lệch cân khách đã chấp nhận (±%) */
export const POLICY = { weightTolerance: 5, serviceRadiusKm: 5, freshDeliveryMaxMin: 60 }

export const FLOW = ['new', 'confirmed', 'preparing', 'awaiting_customer', 'ready', 'delivering', 'completed']

export const PAY_METHODS = {
  cash: 'Tiền mặt',
  vietqr: 'VietQR',
  bank: 'Chuyển khoản',
  card: 'Thẻ',
  momo: 'Ví MoMo',
  cod: 'COD',
  debt: 'Công nợ',
}

export const FULFILLMENT = { delivery: 'Giao hàng', pickup: 'Nhận tại tiệm', counter: 'Mua tại quầy' }

// Lô bổ sung trong ngày (chưa có trong dữ liệu chung)
export const extraLots = [
  { id: 'L-1203-08', productId: 'p11', supplierId: 's3', supplierLot: 'LA-5530', receivedAt: '2026-12-03', producedAt: '2026-12-03', expiry: '2026-12-05', qty: 9600, reserved: 1500, location: 'Kho mát A3', storage: 'chilled', status: 'active' },
  { id: 'L-1203-09', productId: 'p02', supplierId: 's5', supplierLot: 'BD-4418', receivedAt: '2026-12-03', producedAt: '2026-12-02', expiry: '2026-12-06', qty: 14200, reserved: 6000, location: 'Kho mát A2', storage: 'chilled', status: 'active' },
]
export const findLot = (id) => (id ? lotOf(id) ?? extraLots.find((l) => l.id === id) : null)
const allLots = [...lots, ...extraLots]

const BLOCK_REASON = { expired: 'Lô đã hết hạn', locked: 'Lô bị khóa', recalled: 'Lô đang thu hồi', quarantine: 'Lô đang cách ly' }

/** Danh sách lô của sản phẩm theo FEFO (HSD tăng dần), kèm lý do bị chặn */
export function lotsForProduct(productId) {
  return allLots
    .filter((l) => l.productId === productId)
    .map((l) => {
      const left = daysLeft(l.expiry)
      const blocked = BLOCK_REASON[l.status] ?? (left < 0 ? 'Lô đã hết hạn' : null)
      return { ...l, available: Math.max(0, l.qty - l.reserved), blocked: blocked ? (l.lockReason ? `${blocked}: ${l.lockReason}` : blocked) : null }
    })
    .sort((a, b) => new Date(a.expiry) - new Date(b.expiry))
}

// Khách vãng lai (đơn điện thoại / mạng xã hội chưa có hồ sơ)
export const orderCustomer = (o) => customerOf(o.customerId) ?? o.guest ?? { name: 'Khách lẻ', phone: '—' }

export const isKg = (line) => productOf(line.productId)?.unit === 'kg'

/** Phần lô của một dòng: [{ lotId, weight }] với hàng cân; [{ lotId, qty }] với hàng đếm */
export function linePortions(line) {
  if (line.portions) return line.portions
  if (isKg(line)) return line.actualWeight != null ? [{ lotId: line.lotId, weight: line.actualWeight }] : []
  return line.lotId ? [{ lotId: line.lotId, qty: line.qty ?? 1 }] : []
}

/** Tạm tính theo trọng lượng/số lượng khách đặt */
export function provisionalLine(line) {
  const p = productOf(line.productId)
  if (!p) return 0
  if (p.unit === 'kg') return Math.round(((line.orderedWeight ?? line.actualWeight ?? 0) / 1000) * p.price)
  return (line.qty ?? 1) * p.price
}
export const provisionalTotal = (o) => o.lines.filter((l) => !l.substituteFor).reduce((s, l) => s + provisionalLine(l), 0) + (o.fee ?? 0)
/** Tổng theo cân thực tế (bỏ dòng đã loại) */
export const finalTotal = (o) => o.lines.filter((l) => !l.removed).reduce((s, l) => s + lineAmount(l), 0) + (o.fee ?? 0)
export const isFinal = (o) => o.lines.filter((l) => !l.removed).every((l) => !isKg(l) || l.actualWeight != null)
export const totalWeight = (o) => o.lines.filter((l) => !l.removed).reduce((s, l) => s + (l.actualWeight ?? l.orderedWeight ?? (productOf(l.productId)?.packWeight ?? 0) * (l.qty ?? 1)), 0)
/** Đã thu trước (tạm thu / đã thanh toán) */
export const paidAmount = (o) => o.deposit ?? 0
/** Số COD shipper phải thu */
export const codAmount = (o) => (o.payMethod === 'cod' ? Math.max(0, finalTotal(o) - paidAmount(o)) : 0)

// ===== Dữ liệu đơn mở rộng =====
const T = (hm) => `2026-12-03T${hm}:00`

const guest = (name, phone) => ({ name, phone, group: 'new' })

const extraOrders = [
  { id: 'DH-24120316', channel: 'social', guest: guest('Trương Mỹ Dung', '0907 223 114'), createdAt: T('06:12'), slot: '14:00 – 15:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: '45 Bà Huyện Thanh Quan, P.6, Q.3', distanceKm: 1.2,
    lines: [{ productId: 'p09', orderedWeight: 500, actualWeight: 520, lotId: 'L-1203-03', prep: 'Chặt miếng' }, { productId: 'p16', qty: 1 }] },
  { id: 'DH-24120317', channel: 'phone', guest: guest('Ngô Thị Hạnh', '0916 554 210'), createdAt: T('06:30'), slot: '14:00 – 15:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: '18 Tú Xương, P.7, Q.3', distanceKm: 0.9,
    lines: [
      { productId: 'p01', orderedWeight: 800, actualWeight: 790, lotId: 'L-1202-04', prep: 'Thái lát', portions: [{ lotId: 'L-1202-04', weight: 500 }, { lotId: 'L-1203-01', weight: 290 }] },
      { productId: 'p14', qty: 1, lotId: 'SC-1203-02' },
    ] },
  { id: 'DH-24120318', channel: 'social', guest: guest('Lâm Quốc Bảo', '0932 118 765'), createdAt: T('06:48'), slot: '15:00 – 16:00', fulfillment: 'delivery', status: 'ready', payment: 'paid', payMethod: 'vietqr', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: '64 Trần Quang Diệu, P.14, Q.3', distanceKm: 2.4,
    lines: [{ productId: 'p05', orderedWeight: 400, actualWeight: 410, lotId: 'L-1202-01', prep: 'Cắt steak' }] },
  { id: 'DH-24120319', channel: 'phone', guest: guest('Hồ Thị Thu', '0985 330 441'), createdAt: T('07:05'), slot: '15:00 – 16:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: '9 Nguyễn Thông, P.9, Q.3', distanceKm: 1.8,
    lines: [{ productId: 'p03', orderedWeight: 600, actualWeight: 620, lotId: 'L-1203-02', prep: 'Chặt khúc' }, { productId: 'p15', qty: 2, lotId: 'SC-1203-03' }] },
  { id: 'DH-24120320', channel: 'social', guest: guest('Phan Minh Khôi', '0903 447 812'), createdAt: T('07:15'), slot: '16:00 – 17:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: '120 Lê Văn Sỹ, P.13, Q.3', distanceKm: 2.9,
    lines: [{ productId: 'p10', orderedWeight: 1000, actualWeight: 1030, lotId: 'L-1202-06', prep: 'Thái lát' }] },
  { id: 'DH-24120321', channel: 'social', guest: guest('Kiều Anh Thư', '0938 201 556'), createdAt: T('07:50'), slot: '16:00 – 17:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'unassigned', shipperId: null, fee: 15000, address: '27 Bà Huyện Thanh Quan, P.6, Q.3', distanceKm: 1.1,
    lines: [{ productId: 'p02', orderedWeight: 500, actualWeight: 515, lotId: 'L-1203-09', prep: 'Thái lát' }, { productId: 'p04', qty: 2, lotId: 'SC-1203-01' }] },
  { id: 'DH-24120322', channel: 'phone', guest: guest('Mạc Văn Lực', '0917 650 332'), createdAt: T('08:05'), slot: '16:00 – 17:00', fulfillment: 'delivery', status: 'confirmed', payment: 'unpaid', payMethod: 'cod', delivery: 'unassigned', shipperId: null, fee: 30000, address: '210 Xô Viết Nghệ Tĩnh, P.21, Bình Thạnh', distanceKm: 6.8,
    lines: [{ productId: 'p06', orderedWeight: 1000, actualWeight: null, lotId: null, prep: 'Nguyên miếng' }] },
  { id: 'DH-24120323', channel: 'phone', guest: { name: 'Nhà hàng Lẩu Bò Sài Gòn', phone: '028 3820 4411', group: 'wholesale' }, createdAt: T('06:40'), slot: '09:00 – 10:00', fulfillment: 'delivery', status: 'delivering', payment: 'paid', payMethod: 'bank', delivery: 'delivering', shipperId: 'u7', fee: 0, address: '55 Nguyễn Thị Minh Khai, P.Bến Thành, Q.1', distanceKm: 3.6, pickedAt: T('08:25'), startedAt: T('08:30'),
    lines: [{ productId: 'p14', qty: 6, lotId: 'SC-1203-02' }, { productId: 'p06', orderedWeight: 2000, actualWeight: 2040, lotId: 'L-1203-05', prep: 'Thái lát' }] },
  { id: 'DH-24120324', channel: 'social', guest: guest('Tô Hải Yến', '0909 884 120'), createdAt: T('07:32'), slot: '11:00 – 12:00', fulfillment: 'delivery', status: 'awaiting_customer', payment: 'deposit', payMethod: 'vietqr', delivery: 'unassigned', shipperId: null, fee: 15000, address: '14 Phạm Ngọc Thạch, P.6, Q.3', distanceKm: 1.5,
    lines: [
      { productId: 'p07', orderedWeight: 300, actualWeight: null, lotId: null, prep: 'Thái lát', removed: true, note: 'Hết hàng' },
      { productId: 'p06', orderedWeight: 300, actualWeight: 320, lotId: 'L-1203-05', prep: 'Thái lát', substituteFor: 'p07' },
      { productId: 'p01', orderedWeight: 500, actualWeight: 505, lotId: 'L-1203-01', prep: 'Thái miếng' },
    ],
    confirmation: { type: 'substitution', sentAt: T('09:05'), channel: 'Zalo', attempts: 1, message: 'Gầu bò hết hàng — đề xuất thay bằng Bắp bò 320 g' } },
  { id: 'DH-24120325', channel: 'social', guest: guest('Lý Thanh Tâm', '0921 334 908'), createdAt: T('08:15'), slot: '10:00 – 11:00', fulfillment: 'pickup', status: 'confirmed', payment: 'deposit', payMethod: 'vietqr', delivery: 'none', shipperId: null, fee: 0, address: null,
    lines: [{ productId: 'p05', orderedWeight: 500, actualWeight: null, lotId: null, prep: 'Thái lát' }, { productId: 'p08', qty: 2, lotId: null }] },
  { id: 'DH-24120305', channel: 'phone', guest: guest('Vũ Thị Ngọc', '0919 662 018'), createdAt: '2026-12-02T19:40:00', slot: '07:00 – 08:00', fulfillment: 'delivery', status: 'completed', payment: 'paid', payMethod: 'cod', delivery: 'delivered', shipperId: 'u6', fee: 15000, address: '31 Rạch Bùng Binh, P.9, Q.3', distanceKm: 1.6, pickedAt: T('07:10'), startedAt: T('07:15'), deliveredAt: T('07:48'), codCollected: true, handoverId: 'BG-0013',
    lines: [{ productId: 'p01', orderedWeight: 500, actualWeight: 510, lotId: 'L-1203-01', prep: 'Thái lát' }, { productId: 'p09', orderedWeight: 1000, actualWeight: 990, lotId: 'L-1203-03', prep: 'Chặt miếng' }] },
  { id: 'DH-24120306', channel: 'social', guest: guest('Đinh Công Trứ', '0977 120 556'), createdAt: '2026-12-02T21:05:00', slot: '08:00 – 09:00', fulfillment: 'delivery', status: 'completed', payment: 'paid', payMethod: 'cod', delivery: 'delivered', shipperId: 'u6', fee: 15000, address: '76 Võ Thị Sáu, P.Võ Thị Sáu, Q.3', distanceKm: 2.1, pickedAt: T('08:02'), startedAt: T('08:05'), deliveredAt: T('08:35'), codCollected: true, handoverId: null,
    lines: [{ productId: 'p03', orderedWeight: 1000, actualWeight: 1040, lotId: 'L-1203-02', prep: 'Chặt khúc' }, { productId: 'p12', orderedWeight: 300, actualWeight: 310, lotId: 'L-1203-07', prep: 'Thái lát' }] },
  { id: 'HD-POS-008813', channel: 'pos', customerId: 'c2', createdAt: T('09:02'), slot: null, fulfillment: 'counter', status: 'completed', payment: 'paid', payMethod: 'vietqr', delivery: 'none', shipperId: null, fee: 0, address: null,
    lines: [{ productId: 'p03', orderedWeight: null, actualWeight: 640, lotId: 'L-1203-02' }, { productId: 'p16', qty: 2 }] },
]

// Bổ sung thông tin cho đơn gốc
const OVERRIDES = {
  'DH-24120315': { payMethod: 'cod', distanceKm: 0.8 },
  'DH-24120314': { payMethod: 'vietqr', distanceKm: 1.3, confirmation: { type: 'weight', sentAt: T('08:50'), channel: 'SMS', attempts: 2, message: 'Sườn non cân thực tế 1,12 kg (+12%) so với 1 kg đã đặt' } },
  'DH-24120313': { payMethod: 'cod', distanceKm: 2.2, pickedAt: T('08:58'), startedAt: T('09:05') },
  'DH-24120312': { payMethod: 'debt', distanceKm: 1.4, pickedAt: T('07:40'), startedAt: T('07:45'), deliveredAt: T('08:12') },
  'DH-24120311': { payMethod: 'vietqr' },
  'DH-24120310': { payMethod: 'cod', distanceKm: 0.6 },
  'DH-24120309': { payMethod: 'cod', distanceKm: 2.6, pickedAt: T('07:55'), startedAt: T('08:00') },
  'DH-24120308': { payMethod: 'debt', distanceKm: 4.7, slot: '13:00 – 14:00' },
  'HD-POS-008812': { payMethod: 'cash' },
  'DH-24120207': { payMethod: 'vietqr' },
}

const by = (id) => staffOf(id)?.name ?? 'Hệ thống'

function buildHistory(o) {
  const h = []
  const c = new Date(o.createdAt)
  const at = (min) => new Date(c.getTime() + min * 60000).toISOString()
  const chan = { pos: 'Bán tại quầy', phone: 'Nhận đơn qua điện thoại', social: 'Nhận đơn qua Zalo / Facebook' }[o.channel]
  h.push({ at: o.createdAt, title: 'Tạo đơn', description: chan, by: by('u3'), tone: 'neutral' })
  if (o.status === 'cancelled') {
    h.push({ at: at(40), title: 'Hủy đơn', description: o.cancelReason, by: by('u2'), tone: 'danger' })
    return h
  }
  if (o.channel === 'pos') {
    h.push({ at: at(2), title: 'Thanh toán & hoàn tất', description: 'In hóa đơn tại quầy', by: by('u3'), tone: 'fresh' })
    return h
  }
  const idx = FLOW.indexOf(o.status)
  const reached = (s) => idx >= FLOW.indexOf(s) || ['failed', 'returned'].includes(o.status)
  if (reached('confirmed')) h.push({ at: at(8), title: 'Xác nhận & giữ tồn', description: 'Đã giữ hàng theo lô FEFO', by: by('u2'), tone: 'info' })
  if (reached('preparing')) h.push({ at: at(20), title: 'Bắt đầu soạn hàng', description: 'Phân công: Phạm Thị Lan', by: by('u2'), tone: 'warning' })
  if (o.status === 'awaiting_customer') h.push({ at: o.confirmation?.sentAt ?? at(30), title: 'Gửi yêu cầu khách xác nhận', description: o.confirmation?.message, by: by('u3'), tone: 'warning' })
  if (reached('ready')) h.push({ at: o.pickedAt ? new Date(new Date(o.pickedAt).getTime() - 15 * 60000).toISOString() : at(45), title: 'Chốt tiền & sẵn sàng', description: 'Đã cân, in tem QR, đóng gói', by: by('u3'), tone: 'fresh' })
  if (o.shipperId) h.push({ at: o.pickedAt ?? at(50), title: 'Phân công giao hàng', description: `Shipper: ${by(o.shipperId)}`, by: by('u2'), tone: 'info' })
  if (o.startedAt) h.push({ at: o.startedAt, title: 'Shipper bắt đầu giao', by: by(o.shipperId), tone: 'info' })
  if (o.status === 'completed') h.push({ at: o.deliveredAt ?? at(90), title: o.fulfillment === 'pickup' ? 'Khách đã nhận hàng' : 'Giao thành công', description: o.payMethod === 'cod' ? 'Đã thu COD' : undefined, by: o.shipperId ? by(o.shipperId) : by('u3'), tone: 'fresh' })
  if (o.status === 'failed') h.push({ at: T('08:42'), title: 'Giao thất bại', description: o.failReason, by: by(o.shipperId), tone: 'danger' })
  return h
}

function enrich(o) {
  const x = { ...o, ...(OVERRIDES[o.id] ?? {}) }
  x.payMethod ??= 'cod'
  // Tạm thu / đã thanh toán
  if (x.payment === 'deposit') x.deposit = provisionalTotal(x)
  else if (x.payment === 'paid' && x.payMethod !== 'cod') x.deposit = finalTotal(x)
  else if (x.payment === 'refunded') x.deposit = provisionalTotal(x)
  else x.deposit = 0
  if (x.status === 'completed' && x.payMethod === 'cod' && x.codCollected == null) x.codCollected = true
  x.history = buildHistory(x)
  x.notes = x.notes ?? []
  return x
}

export const seedOrders = [...baseOrders, ...extraOrders]
  .map(enrich)
  .map((o) => {
    if (o.id === 'DH-24120315') o.notes = [{ at: T('08:10'), by: 'Lê Thị Hòa', text: 'Khách quen — thái thăn bò thật mỏng, chia 2 túi.' }]
    if (o.id === 'DH-24120312') o.notes = [{ at: T('06:15'), by: 'Lê Thị Hòa', text: 'Khách sỉ, công nợ 7 ngày. Xuất hóa đơn cuối tuần.' }]
    if (o.id === 'DH-24120309') o.notes = [{ at: T('08:45'), by: 'Võ Minh Tuấn', text: 'Đã gọi 3 lần không nghe máy. Hàng mang về tủ mát lúc 08:50.' }]
    return o
  })
  .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

export const SLOTS = ['06:00 – 07:00', '07:00 – 08:00', '08:00 – 09:00', '09:00 – 10:00', '10:00 – 11:00', '11:00 – 12:00', '13:00 – 14:00', '14:00 – 15:00', '15:00 – 16:00', '16:00 – 17:00', '17:00 – 18:00', '18:00 – 19:00']

export const sellableProducts = products.filter((p) => p.status === 'selling')

/** Mã tem gói (dùng cho QR /t/<code>) */
export const packCode = (orderId, i) => `G${orderId.replace(/\D/g, '').slice(-6)}${String(i + 1).padStart(2, '0')}`
