// Mock riêng của module báo cáo — dựng từ @/mocks/data, số liệu xác định (seeded) để demo ổn định.
import { lots, orders, products, staff, suppliers, productOf, supplierOf, staffOf, TODAY } from '@/mocks/data'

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

/** Doanh thu theo giờ hôm nay (đến 9h) + trung bình 7 ngày cùng giờ */
export function revenueByHour() {
  const posShape = [0.9, 1.6, 1.35, 0.95, 0.7, 0.85, 0.6, 0.4, 0.45, 0.65, 1.1, 1.5, 1.3, 0.8, 0.4]
  const onShape = [0.3, 0.55, 0.7, 0.6, 0.5, 0.55, 0.35, 0.3, 0.4, 0.6, 0.95, 1.2, 0.9, 0.45, 0.15]
  const r = seeded(31)
  return HOURS.map((h, i) => {
    const avg = Math.round((posShape[i] * 1.55e6 + onShape[i] * 1.2e6))
    const done = h <= NOW_HOUR
    const pos = done ? Math.round(posShape[i] * 1.6e6 * (0.85 + r() * 0.3) * (h === NOW_HOUR ? 0.35 : 1)) : null
    const order = done ? Math.round(onShape[i] * 1.3e6 * (0.85 + r() * 0.3) * (h === NOW_HOUR ? 0.35 : 1)) : null
    return { hour: `${h}h`, pos, order, avg }
  })
}

export function todayKpis() {
  const rows = revenueByHour()
  const revenue = rows.reduce((s, r) => s + (r.pos ?? 0) + (r.order ?? 0), 0)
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
    waste: 612000,
    wasteKg: 3.4,
    wasteDelta: -12,
  }
}

export function channelSplit() {
  return [
    { key: 'pos', name: 'Tại quầy', value: Math.round(6.42e6), color: '#B42318' },
    { key: 'social', name: 'Zalo / Facebook', value: Math.round(3.3e6), color: '#1570EF' },
    { key: 'phone', name: 'Điện thoại', value: Math.round(2.45e6), color: '#0BA5EC' },
  ]
}

export const TOP_TODAY = [
  { productId: 'p01', sold: 14200, revenue: 2343000 },
  { productId: 'p05', sold: 4300, revenue: 1806000 },
  { productId: 'p03', sold: 6100, revenue: 1281000 },
  { productId: 'p09', sold: 7400, revenue: 999000 },
  { productId: 'p14', sold: 9, revenue: 801000, units: true },
  { productId: 'p02', sold: 4800, revenue: 696000 },
].map((t) => ({ ...t, product: productOf(t.productId) }))

export const PIPELINE = [
  { status: 'new', count: 3 },
  { status: 'confirmed', count: 4 },
  { status: 'preparing', count: 6 },
  { status: 'awaiting_customer', count: 2 },
  { status: 'ready', count: 3 },
  { status: 'delivering', count: 5 },
  { status: 'completed', count: 23 },
]

export const DASHBOARD_ALERTS = [
  { id: 'a1', tone: 'danger', kind: 'Lô thu hồi', title: 'Lô L-1201-07 · Nạc vai heo đang thu hồi', meta: '14 đơn đã bán · đã liên hệ 9/14 khách', to: '/app/recalls', cta: 'Xem thu hồi' },
  { id: 'a2', tone: 'warning', kind: 'Gần hết hạn', title: '2 lô hết hạn trong 24h', meta: 'L-1202-04 Ba chỉ heo 4,2 kg · L-1202-06 Ức gà 2,6 kg', to: '/app/inventory', cta: 'Xử lý tồn' },
  { id: 'a3', tone: 'warning', kind: 'Chênh lệch cân', title: '2 đơn chờ khách xác nhận chênh lệch', meta: 'DH-24120314 +12% · DH-24120315 +8%', to: '/app/weight-confirmations', cta: 'Xem đơn', perm: null },
  { id: 'a4', tone: 'danger', kind: 'COD chưa nộp', title: 'Shipper Võ Minh Tuấn còn 1.245.000 ₫ COD', meta: 'Quá hạn nộp 14 giờ', to: '/app/cod', cta: 'Đối soát' },
  { id: 'a5', tone: 'warning', kind: 'Ca chưa đóng', title: 'Ca chiều 02/12 · Quầy 2 chưa đóng', meta: 'Nhân viên Đỗ Thu Trang · mở lúc 13:00', to: '/app/shifts', cta: 'Xem ca' },
  { id: 'a6', tone: 'info', kind: 'Lô bị khóa', title: 'Lô L-1203-07 Gan heo bị khóa', meta: 'Chờ kết quả kiểm tra cảm quan', to: '/app/inventory', cta: 'Xem lô' },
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
    const pos = Math.round((12.5e6 + r() * 3.5e6) * boost)
    const social = Math.round((5.2e6 + r() * 2.4e6) * boost)
    const phone = Math.round((3.1e6 + r() * 1.6e6))
    const total = pos + social + phone
    const ordersN = Math.round((88 + r() * 30) * boost)
    return { day: ddmm(d), weekday: WEEKDAY[wk], pos, social, phone, total, orders: ordersN, aov: Math.round(total / ordersN) }
  })
}

/** Theo giờ (khi chọn 1 ngày) */
export function hourlySales() {
  const r = seeded(77)
  const shape = [0.9, 1.7, 1.5, 1.05, 0.8, 1, 0.7, 0.45, 0.5, 0.7, 1.2, 1.6, 1.4, 0.85, 0.4]
  return HOURS.map((h, i) => {
    const pos = Math.round(shape[i] * 1.05e6 * (0.85 + r() * 0.3))
    const social = Math.round(shape[i] * 0.48e6 * (0.85 + r() * 0.3))
    const phone = Math.round(shape[i] * 0.3e6)
    const ordersN = Math.max(1, Math.round(shape[i] * 7))
    const total = pos + social + phone
    return { day: `${h}h`, pos, social, phone, total, orders: ordersN, aov: Math.round(total / ordersN) }
  })
}

export const SHIFTS = [
  { id: 'sang', name: 'Ca sáng (05:30 – 12:00)', share: 0.56 },
  { id: 'chieu', name: 'Ca chiều (12:00 – 20:30)', share: 0.44 },
]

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
    ['p06', 33100, 9433500],
    ['p10', 86500, 8477000],
    ['p15', 118, 7670000],
    ['p04', 152, 7296000],
  ].map(([id, sold, revenue]) => {
    const p = productOf(id)
    return { id, product: p, sold: Math.round(sold * k), revenue: Math.round(revenue * k), units: p.unit !== 'kg', margin: Math.round((1 - p.cost / p.price) * 1000) / 10 }
  })

export function peakHeatmap() {
  const r = seeded(19)
  const rows = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
  const shape = [5, 11, 9, 6, 4, 5, 4, 2, 3, 4, 8, 12, 10, 5, 2]
  const values = rows.map((_, d) => shape.map((v) => Math.round(v * (d >= 5 ? 1.35 : d === 4 ? 1.1 : 1) * (0.75 + r() * 0.5) * 4)))
  return { rows, cols: HOURS.map((h) => `${h}h`), values }
}

// ===== Tồn kho & hao hụt =====
export const inventoryLots = lots.map((l) => {
  const p = productOf(l.productId)
  const unitCost = l.unitCount ? p.cost : p.cost / 1000
  return {
    ...l,
    product: p,
    supplier: supplierOf(l.supplierId),
    available: Math.max(0, l.qty - l.reserved),
    value: Math.round(l.qty * unitCost),
  }
})

export const WASTE = [
  { id: 'w1', date: '2026-12-03', productId: 'p06', lotId: 'L-1130-03', reason: 'Hết hạn', qty: 1200, value: 252000, by: 'u2' },
  { id: 'w2', date: '2026-12-03', productId: 'p01', lotId: 'L-1203-01', reason: 'Hao hụt sơ chế', qty: 640, value: 75520, by: 'u3' },
  { id: 'w3', date: '2026-12-02', productId: 'p10', lotId: 'L-1202-06', reason: 'Biến màu', qty: 400, value: 27200, by: 'u3' },
  { id: 'w4', date: '2026-12-02', productId: 'p02', lotId: 'L-1201-07', reason: 'Thu hồi', qty: 3100, value: 316200, by: 'u2' },
  { id: 'w5', date: '2026-12-01', productId: 'p03', lotId: 'L-1203-02', reason: 'Hao hụt sơ chế', qty: 820, value: 124640, by: 'u4' },
  { id: 'w6', date: '2026-11-30', productId: 'p12', lotId: 'L-1203-07', reason: 'Rã đông/mất nước', qty: 350, value: 16800, by: 'u4' },
  { id: 'w7', date: '2026-11-29', productId: 'p05', lotId: 'L-1202-01', reason: 'Hao hụt sơ chế', qty: 520, value: 165360, by: 'u3' },
].map((w) => ({ ...w, product: productOf(w.productId), staff: staffOf(w.by) }))

export const WASTE_BY_REASON = [
  { reason: 'Hao hụt sơ chế', value: 4820000, kg: 21.4 },
  { reason: 'Hết hạn', value: 2310000, kg: 9.8 },
  { reason: 'Thu hồi', value: 1650000, kg: 7.2 },
  { reason: 'Biến màu', value: 640000, kg: 3.6 },
  { reason: 'Rã đông/mất nước', value: 410000, kg: 4.1 },
]

/** Hiệu suất sau sơ chế: đầu vào (g) → thành phẩm (g), định mức % */
export const YIELD = [
  { productId: 'p01', input: 42000, output: 38220, norm: 92 },
  { productId: 'p03', input: 36000, output: 30960, norm: 88 },
  { productId: 'p05', input: 18500, output: 16280, norm: 90 },
  { productId: 'p06', input: 15000, output: 13650, norm: 92 },
  { productId: 'p09', input: 28000, output: 22680, norm: 85 },
  { productId: 'p11', input: 21000, output: 15330, norm: 75 },
].map((y) => ({ ...y, product: productOf(y.productId), name: productOf(y.productId).name, yield: Math.round((y.output / y.input) * 1000) / 10 }))

// ===== Tài chính =====
export function financeDaily(days) {
  return dailySales(days).map((d, i) => {
    const cogs = Math.round(d.total * (0.7 + ((i * 37) % 7) / 300))
    return { day: d.day, revenue: d.total, cogs, profit: d.total - cogs, margin: Math.round(((d.total - cogs) / d.total) * 1000) / 10 }
  })
}

export const CASHBOOK = [
  { label: 'Tiền mặt đầu kỳ', value: 8000000 },
  { label: 'Thu bán hàng tiền mặt', value: 62450000 },
  { label: 'Thu COD shipper nộp', value: 18760000 },
  { label: 'Chi trong ca (đá, túi, vận chuyển)', value: -2340000 },
  { label: 'Nộp quỹ / ngân hàng', value: -76000000 },
]

export const SHIFT_VARIANCES = [
  { id: 'CA-1203-Q3-S1', counter: 'Quầy 1', staffId: 'u3', date: '2026-12-03', expected: 4820000, counted: 4800000, status: 'pending' },
  { id: 'CA-1202-Q3-S2', counter: 'Quầy 1', staffId: 'u4', date: '2026-12-02', expected: 6150000, counted: 6150000, status: 'ok' },
  { id: 'CA-1202-Q3-S3', counter: 'Quầy 2', staffId: 'u5', date: '2026-12-02', expected: 3980000, counted: 4030000, status: 'approved' },
  { id: 'CA-1201-Q3-S2', counter: 'Quầy 2', staffId: 'u3', date: '2026-12-01', expected: 5560000, counted: 5310000, status: 'approved' },
].map((s) => ({ ...s, staff: staffOf(s.staffId), diff: s.counted == null ? null : s.counted - s.expected }))

export const SUPPLIER_DEBT = suppliers
  .filter((s) => s.debt > 0)
  .map((s, i) => ({ ...s, due: ['2026-12-05', '2026-12-10', '2026-12-04', '2026-12-15', '2026-12-08'][i], overdue: i === 2 }))

export const COD_UNRECONCILED = [
  { shipperId: 'u6', orders: 4, amount: 1245000, oldest: '2026-12-02T19:10:00' },
  { shipperId: 'u7', orders: 2, amount: 648000, oldest: '2026-12-03T08:20:00' },
].map((c) => ({ ...c, shipper: staffOf(c.shipperId) }))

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

// ===== Truy xuất =====
export const LOTS_SOLD = [
  { lotId: 'L-1203-01', sold: 9800, orders: 41, qrScans: 23 },
  { lotId: 'L-1202-04', sold: 11600, orders: 52, qrScans: 31 },
  { lotId: 'L-1203-02', sold: 4100, orders: 18, qrScans: 12 },
  { lotId: 'L-1201-07', sold: 6200, orders: 14, qrScans: 37 },
  { lotId: 'L-1202-01', sold: 8200, orders: 26, qrScans: 19 },
  { lotId: 'L-1203-05', sold: 3400, orders: 9, qrScans: 4 },
  { lotId: 'L-1203-03', sold: 2600, orders: 13, qrScans: 6 },
  { lotId: 'SC-1203-02', sold: 24, orders: 19, qrScans: 15, unitCount: true },
].map((x) => {
  const l = lots.find((y) => y.id === x.lotId)
  return { ...x, lot: l, product: productOf(l.productId), supplier: supplierOf(l.supplierId) }
})

export const RECALLS = [
  { id: 'TH-2612-01', lotId: 'L-1201-07', opened: '2026-12-03T07:55:00', reason: 'Khách phản ánh mùi lạ; NCC báo lô DN-88102 nghi nhiễm khuẩn', ordersAffected: 14, contacted: 9, recoveredKg: 3.1, soldKg: 6.2, refunded: 1245000, status: 'in_progress' },
  { id: 'TH-2611-02', lotId: 'L-1130-03', opened: '2026-11-21T10:20:00', reason: 'Sai nhiệt độ bảo quản khi vận chuyển', ordersAffected: 6, contacted: 6, recoveredKg: 2.4, soldKg: 2.9, refunded: 812000, status: 'closed', result: 'Đã thu hồi 83%, hoàn tiền 6/6 khách, NCC bồi hoàn' },
]

export function qrScansDaily(days) {
  const r = seeded(days * 3 + 11)
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(TODAY, i - days + 1)
    const isToday = i === days - 1
    return { day: ddmm(d), scans: Math.round((28 + r() * 22) * (isToday ? 1.9 : 1)), unique: Math.round((20 + r() * 12) * (isToday ? 1.6 : 1)) }
  })
}

export { products }
