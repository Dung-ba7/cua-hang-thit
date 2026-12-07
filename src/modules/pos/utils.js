import { daysLeft } from '@/lib/format'
import { productOf } from '@/mocks/data'
import { nonLotStock, posLotOf, posLots } from './mocks'

/** Thành tiền theo cân: làm tròn đến 100 ₫ */
export const round100 = (v) => Math.round(v / 100) * 100

export const isWeighed = (p) => p?.unit === 'kg'

/** Lý do lô không được bán (null nếu bán được) */
export function lotBlockReason(lot) {
  if (!lot) return 'Không tìm thấy lô'
  if (lot.status === 'recalled') return 'Lô đang thu hồi'
  if (lot.status === 'locked') return `Bị khóa${lot.lockReason ? `: ${lot.lockReason}` : ''}`
  if (lot.status === 'quarantine') return 'Đang cách ly'
  if (lot.status === 'expired' || daysLeft(lot.expiry) < 0) return 'Đã hết hạn sử dụng'
  return null
}

export const lotAvailable = (lot) => Math.max(0, (lot?.qty ?? 0) - (lot?.reserved ?? 0))

/** Lô của sản phẩm sắp theo FEFO (hết hạn trước xuất trước) */
export const lotsFEFO = (productId) => posLots.filter((l) => l.productId === productId).sort((a, b) => a.expiry.localeCompare(b.expiry))

/** Lượng đã dùng trong bill theo lô (g hoặc số đơn vị) */
export function usageByLot(lines, exceptKey) {
  const u = {}
  for (const l of lines) {
    if (l.key === exceptKey) continue
    const k = l.lotId ?? `nolot-${l.productId}`
    u[k] = (u[k] ?? 0) + (l.weight ?? l.qty ?? 0)
  }
  return u
}

/** Lô FEFO đầu tiên bán được và còn hàng */
export function fefoLot(productId, usage = {}) {
  return lotsFEFO(productId).find((l) => !lotBlockReason(l) && lotAvailable(l) - (usage[l.id] ?? 0) > 0)
}

/** Tồn bán được của sản phẩm (g với hàng cân, số đơn vị với hàng đếm) */
export function stockOf(productId, usage = {}) {
  if (nonLotStock[productId] != null) return nonLotStock[productId] - (usage[`nolot-${productId}`] ?? 0)
  return lotsFEFO(productId)
    .filter((l) => !lotBlockReason(l))
    .reduce((s, l) => s + Math.max(0, lotAvailable(l) - (usage[l.id] ?? 0)), 0)
}

export const lineAmount = (line) => {
  const p = productOf(line.productId)
  if (!p) return 0
  const price = line.price ?? p.price
  if (isWeighed(p)) return round100(((line.weight ?? 0) / 1000) * price)
  return (line.qty ?? 1) * price
}

let seq = 0
export const newKey = () => `ln-${Date.now().toString(36)}-${++seq}`

/** Chuẩn hóa dòng (kể cả bill treo cũ chỉ có productId + weight/qty) */
export function normalizeLine(l) {
  const p = productOf(l.productId)
  const out = { key: l.key ?? newKey(), source: l.source ?? 'manual', ...l, price: l.price ?? p?.price ?? 0 }
  if (!out.lotId && nonLotStock[l.productId] == null) out.lotId = fefoLot(l.productId)?.id ?? null
  if (!isWeighed(p) && out.qty == null) out.qty = 1
  out.amount = lineAmount(out)
  return out
}

export function billTotals(bill) {
  const lines = bill.lines.map(normalizeLine)
  const subtotal = lines.reduce((s, l) => s + l.amount, 0)
  let discountAmount = 0
  if (bill.discount) {
    discountAmount = bill.discount.type === 'pct' ? round100((subtotal * bill.discount.value) / 100) : bill.discount.value
    discountAmount = Math.min(discountAmount, subtotal)
  }
  return { lines, subtotal, discountAmount, total: subtotal - discountAmount }
}

export const lotOfLine = (l) => (l.lotId ? posLotOf(l.lotId) : null)

/** Gợi ý mệnh giá khách đưa */
export function cashSuggestions(total) {
  if (total <= 0) return []
  const steps = [10000, 50000, 100000, 200000, 500000]
  const s = new Set([total])
  for (const st of steps) s.add(Math.ceil(total / st) * st)
  return [...s].sort((a, b) => a - b).slice(0, 6)
}
