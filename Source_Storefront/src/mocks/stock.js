// Tồn demo tính từ từng lô theo cùng quy tắc cận hạn với backend.
import { calendarDaysLeft, discountForDays } from '@freshmeat/clearance'
import { todayIso } from '@/lib/clock'

const batches = [
  ['p01',15000,'2026-12-06'], ['p01',7600,'2026-12-04'],
  ['p04',18,'2026-12-05'], ['p04',6,'2026-12-04'],
  ['p05',8000,'2026-12-06'], ['p05',1800,'2026-12-03'],
  ['p06',8800,'2026-12-05'], ['p08',30,'2027-03-20'], ['p08',12,'2026-12-08'],
  ['p09',10400,'2026-12-05'], ['p11',6000,'2026-12-05'], ['p12',2100,'2026-12-03'],
  ['p14',20,'2026-12-05'], ['p14',10,'2026-12-04'], ['p15',16,'2026-12-05'], ['p16',80,'2027-03-01'],
]

export function mockStockSnapshot(today = todayIso()) {
  const regular = {}
  const offers = new Map()
  for (const [productId, qty, expiry] of batches) {
    const left = calendarDaysLeft(expiry, today)
    if (left < 0) continue
    // Gan heo tắt giảm giá, gia vị không áp dụng giảm cận hạn trong mẫu.
    const pct = ['p12', 'p16'].includes(productId) ? 0 : discountForDays(left)
    if (!pct) regular[productId] = (regular[productId] ?? 0) + qty
    else {
      const key = productId + '@' + pct
      const offer = offers.get(key)
      if (offer) { offer.qty += qty; if (expiry < offer.expiry) offer.expiry = expiry }
      else offers.set(key, { productId, pct, qty, expiry })
    }
  }
  return { regular, deals: [...offers.values()].sort((a, b) => a.expiry.localeCompare(b.expiry)) }
}

export const LOW = { kg: 3000, count: 5, set: 3 }
