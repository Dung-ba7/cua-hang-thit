// Mock riêng của module báo cáo — dựng từ @/mocks/data, số liệu xác định (seeded) để demo ổn định.
import { staff, productOf, staffOf, TODAY } from '@/mocks/data'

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
/** Đơn vị đếm của hàng không bán theo kg */
export const UNIT_LABEL = { tray: 'khay', pack: 'gói', portion: 'phần', set: 'set' }

// ===== Doanh thu theo ngày (lọc đồng nhất chỉ tính kênh Website) =====
export function dailySales(days, to = TODAY) {
  const r = seeded(days * 7 + 3)
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(to, i - days + 1)
    const wk = d.getDay()
    const boost = wk === 0 || wk === 6 ? 1.28 : wk === 5 ? 1.1 : 1
    const web = Math.round((9.5e6 + r() * 3e6) * boost)
    const ordersN = Math.max(1, Math.round((32 + r() * 14) * boost))
    return { day: ddmm(d), weekday: WEEKDAY[wk], web, total: web, orders: ordersN, aov: Math.round(web / ordersN) }
  })
}

/** Đơn do nhân viên xác nhận / soạn hàng trên website */
export const salesByStaff = (total) => {
  const sellers = staff.filter((s) => ['staff', 'owner'].includes(s.role) && s.status === 'active')
  const shares = [0.29, 0.24, 0.21, 0.16, 0.1]
  return sellers.map((s, i) => ({ id: s.id, name: s.name, role: s.role, revenue: Math.round(total * (shares[i] ?? 0.05)), bills: Math.round(240 * (shares[i] ?? 0.05)) }))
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
    const cost = p.type === 'cut' ? p.cost / 10 : p.cost
    return { id, product: p, sold: Math.round(sold * k), revenue: Math.round(revenue * k), units: p.type !== 'cut', margin: Math.round((1 - cost / p.price) * 1000) / 10 }
  })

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
