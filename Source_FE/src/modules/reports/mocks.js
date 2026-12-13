// Mock riêng của module báo cáo — dựng từ @/mocks/data, số liệu xác định (seeded) để demo ổn định.
import { orders, products, staff, productOf, staffOf, TODAY } from '@/mocks/data'

/** PRNG xác định theo seed */
export function seeded(seed) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + n)
  return d
}
const ddmm = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

// ===== Dashboard hôm nay =====
export const NOW_HOUR = 9
export const HOURS = Array.from({ length: 15 }, (_, i) => i + 6) // 6h → 20h

/** Doanh thu theo giờ hôm nay (đến 9h) theo kênh + trung bình 7 ngày cùng giờ */
export function revenueByHour() {
  const webShape = [0.6, 1.1, 1, 0.8, 0.6, 0.7, 0.5, 0.35, 0.4, 0.6, 1, 1.3, 1.1, 0.7, 0.3]
  const socialShape = [0.3, 0.55, 0.7, 0.6, 0.5, 0.55, 0.35, 0.3, 0.4, 0.6, 0.95, 1.2, 0.9, 0.45, 0.15]
  const phoneShape = [0.4, 0.6, 0.5, 0.35, 0.25, 0.3, 0.2, 0.15, 0.2, 0.3, 0.45, 0.5, 0.4, 0.2, 0.1]
  const r = seeded(31)
  return HOURS.map((h, i) => {
    const avg = Math.round(webShape[i] * 1.4e6 + socialShape[i] * 1.2e6 + phoneShape[i] * 0.8e6)
    const done = h <= NOW_HOUR
    const part = h === NOW_HOUR ? 0.35 : 1
    const at = (shape, base) => (done ? Math.round(shape[i] * base * (0.85 + r() * 0.3) * part) : null)
    return { hour: `${h}h`, web: at(webShape, 1.5e6), social: at(socialShape, 1.3e6), phone: at(phoneShape, 0.85e6), avg }
  })
}

export function todayKpis() {
  const rows = revenueByHour()
  const revenue = rows.reduce((s, r) => s + (r.web ?? 0) + (r.social ?? 0) + (r.phone ?? 0), 0)
  const ordersCount = 52
  return {
    revenue,
    revenueDelta: 8.4,
    orders: ordersCount,
    ordersDelta: 5.1,
    aov: Math.round(revenue / Math.max(1, ordersCount)),
    aovDelta: 3.2,
    grossProfit: Math.round(revenue * 0.284),
    grossMargin: 28.4,
    deliveredRate: 95.8,
    deliveredDelta: 1.2,
    delivered: 23,
  }
}

export function channelSplit() {
  return [
    { key: 'web', name: 'Website', value: Math.round(5.12e6), color: '#B42318' },
    { key: 'social', name: 'Zalo / Facebook', value: Math.round(3.3e6), color: '#1570EF' },
    { key: 'phone', name: 'Điện thoại', value: Math.round(2.45e6), color: '#0BA5EC' },
  ]
}

/** Đơn vị đếm của hàng không bán theo kg */
export const UNIT_LABEL = { tray: 'khay', pack: 'gói', portion: 'phần', set: 'set' }

export const TOP_TODAY = [
  { productId: 'p01', sold: 14200, revenue: 2343000 },
  { productId: 'p05', sold: 4300, revenue: 1806000 },
  { productId: 'p03', sold: 6100, revenue: 1281000 },
  { productId: 'p09', sold: 7400, revenue: 999000 },
  { productId: 'p14', sold: 9, revenue: 801000 },
  { productId: 'p17', sold: 3, revenue: 897000 },
  { productId: 'p02', sold: 4800, revenue: 696000 },
].map((t) => {
  const product = productOf(t.productId)
  return { ...t, product, units: product.type !== 'cut' }
})

export const PIPELINE = [
  { status: 'new', count: 3 },
  { status: 'confirmed', count: 4 },
  { status: 'preparing', count: 6 },
  { status: 'ready', count: 3 },
  { status: 'delivering', count: 5 },
  { status: 'completed', count: 23 },
]

/** Sản phẩm đang bán có tồn riêng (bỏ combo): hết hàng / sắp hết (hàng cắt < 3 kg, sơ chế sẵn < 20) */
const selling = products.filter((p) => p.status === 'selling' && p.type !== 'combo')
export const OUT_OF_STOCK = selling.filter((p) => p.stock === 0)
export const LOW_STOCK = selling.filter((p) => p.stock > 0 && p.stock < (p.type === 'cut' ? 3000 : 20))

export const DASHBOARD_ALERTS = [
  { id: 'a1', tone: 'danger', kind: 'Hết hàng', title: `${OUT_OF_STOCK.length} sản phẩm đang bán đã hết hàng`, meta: OUT_OF_STOCK.map((p) => p.name).join(' · '), to: '/app/inventory', cta: 'Xem tồn kho' },
  { id: 'a2', tone: 'warning', kind: 'Sắp hết hàng', title: `${LOW_STOCK.length} sản phẩm sắp hết hàng`, meta: LOW_STOCK.map((p) => p.name).join(' · '), to: '/app/inventory', cta: 'Xem tồn kho' },
  { id: 'a4', tone: 'danger', kind: 'COD chưa nộp', title: 'Shipper Võ Minh Tuấn còn 1.245.000 ₫ COD', meta: 'Quá hạn nộp 14 giờ', to: '/app/cod', cta: 'Xem tiền COD' },
  { id: 'a5', tone: 'warning', kind: 'Giao thất bại', title: 'DH-24120309 giao không thành công', meta: 'Khách vắng nhà, gọi không nghe máy · cần xếp giao lại', to: '/app/dispatch', cta: 'Điều phối' },
  { id: 'a6', tone: 'info', kind: 'Đơn mới', title: '3 đơn mới chờ xác nhận', meta: 'Website · Zalo / Facebook · Điện thoại', to: '/app/orders?status=new', cta: 'Xem đơn' },
]

export const RECENT_ORDERS = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 7)

// ===== Báo cáo doanh thu =====
/** Chuỗi ngày theo kênh */
export function dailySales(days, to = TODAY) {
  const r = seeded(days * 7 + 3)
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(to, i - days + 1)
    const wk = d.getDay()
    const boost = wk === 0 || wk === 6 ? 1.28 : wk === 5 ? 1.1 : 1
    const web = Math.round((9.5e6 + r() * 3e6) * boost)
    const social = Math.round((5.2e6 + r() * 2.4e6) * boost)
    const phone = Math.round((3.1e6 + r() * 1.6e6))
    const total = web + social + phone
    const ordersN = Math.round((58 + r() * 22) * boost)
    return { day: ddmm(d), weekday: WEEKDAY[wk], web, social, phone, total, orders: ordersN, aov: Math.round(total / ordersN) }
  })
}

/** Theo giờ (khi chọn 1 ngày) */
export function hourlySales() {
  const r = seeded(77)
  const shape = [0.9, 1.7, 1.5, 1.05, 0.8, 1, 0.7, 0.45, 0.5, 0.7, 1.2, 1.6, 1.4, 0.85, 0.4]
  return HOURS.map((h, i) => {
    const web = Math.round(shape[i] * 0.8e6 * (0.85 + r() * 0.3))
    const social = Math.round(shape[i] * 0.48e6 * (0.85 + r() * 0.3))
    const phone = Math.round(shape[i] * 0.3e6)
    const ordersN = Math.max(1, Math.round(shape[i] * 5))
    const total = web + social + phone
    return { day: `${h}h`, web, social, phone, total, orders: ordersN, aov: Math.round(total / ordersN) }
  })
}

/** Đơn do nhân viên tiếp nhận / xử lý (đơn điện thoại, Zalo / Facebook và xác nhận đơn website) */
export const salesByStaff = (total) => {
  const sellers = staff.filter((s) => ['staff', 'owner'].includes(s.role) && s.status === 'active')
  const shares = [0.29, 0.24, 0.21, 0.16, 0.1]
  return sellers.map((s, i) => ({ id: s.id, name: s.name, role: s.role, revenue: Math.round(total * (shares[i] ?? 0.05)), bills: Math.round(420 * (shares[i] ?? 0.05)) }))
}

export const bestSellers = (k = 1) =>
  [
    ['p01', 182400, 30096000],
    ['p05', 61200, 25704000],
    ['p03', 88300, 18543000],
    ['p09', 104600, 14121000],
    ['p14', 142, 12638000],
    ['p02', 71800, 10411000],
    ['p17', 38, 11362000],
    ['p06', 33100, 9433500],
    ['p10', 86500, 8477000],
    ['p15', 118, 7670000],
    ['p04', 152, 7296000],
  ].map(([id, sold, revenue]) => {
    const p = productOf(id)
    return { id, product: p, sold: Math.round(sold * k), revenue: Math.round(revenue * k), units: p.type !== 'cut', margin: Math.round((1 - p.cost / p.price) * 1000) / 10 }
  })

export function peakHeatmap() {
  const r = seeded(19)
  const rows = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
  const shape = [5, 11, 9, 6, 4, 5, 4, 2, 3, 4, 8, 12, 10, 5, 2]
  const values = rows.map((_, d) => shape.map((v) => Math.round(v * (d >= 5 ? 1.35 : d === 4 ? 1.1 : 1) * (0.75 + r() * 0.5) * 4)))
  return { rows, cols: HOURS.map((h) => `${h}h`), values }
}

// ===== Giao hàng =====
export function deliveryDaily(days) {
  const r = seeded(days + 91)
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(TODAY, i - days + 1)
    const total = Math.round((34 + r() * 14))
    const failed = Math.round(total * (0.02 + r() * 0.04))
    const cancelled = Math.round(total * (0.01 + r() * 0.03))
    const late = Math.round(total * (0.05 + r() * 0.07))
    return { day: ddmm(d), success: total - failed - cancelled - late, late, failed, cancelled, total }
  })
}

export const SHIPPER_STATS = [
  { shipperId: 'u6', orders: 186, success: 173, late: 11, failed: 9, avgMin: 31, km: 412, cod: 1245000 },
  { shipperId: 'u7', orders: 214, success: 205, late: 8, failed: 6, avgMin: 27, km: 468, cod: 648000 },
  { shipperId: null, name: 'Đối tác Ahamove', orders: 58, success: 55, late: 5, failed: 2, avgMin: 38, km: 196, cod: 0 },
].map((s) => ({ ...s, name: s.name ?? staffOf(s.shipperId)?.name, rate: Math.round((s.success / s.orders) * 1000) / 10 }))

export const FAIL_REASONS = [
  { reason: 'Khách vắng nhà / không nghe máy', count: 9 },
  { reason: 'Sai địa chỉ', count: 4 },
  { reason: 'Khách từ chối nhận', count: 2 },
  { reason: 'Hàng không đạt (nhiệt độ)', count: 1 },
  { reason: 'Khác', count: 1 },
]
