// Lượng còn bán được = ảnh chụp tồn (@/mocks/stock) − lượng các đơn đặt trong trình duyệt này đã giữ (chưa hủy).
// Quy tắc giống back-office: dòng giá thường và combo chỉ lấy tồn giá thường; dòng giá tốt chỉ lấy suất giá tốt cùng mức giảm.
// Suất giá tốt đã quá hạn (hết ngày `expiry`) không bán.
import { useMemo } from 'react'
import { useStore } from '@/lib/store'
import { daysLeft } from '@/lib/clock'
import { ordersStore } from '@/lib/orders'
import { REGULAR, DEALS, LOW } from '@/mocks/stock'
import { productOf, stockUsage, optionOf } from '@/mocks/catalog'

const dealKey = (productId, pct) => `${productId}@${pct}`

/** Cộng lượng dùng của các dòng vào { regular: {pid: n}, deal: {'pid@pct': n} } */
export function usageOf(lines, acc = { regular: {}, deal: {} }) {
  for (const l of lines) {
    for (const u of stockUsage(l)) {
      if (l.deal) acc.deal[dealKey(u.productId, l.deal.pct)] = (acc.deal[dealKey(u.productId, l.deal.pct)] ?? 0) + u.amount
      else acc.regular[u.productId] = (acc.regular[u.productId] ?? 0) + u.amount
    }
  }
  return acc
}

/** Tính tồn còn lại từ danh sách đơn */
export function computeAvailability(orders) {
  const used = usageOf(orders.filter((o) => o.local && o.status !== 'cancelled').flatMap((o) => o.lines))
  const regular = Object.fromEntries(Object.entries(REGULAR).map(([pid, n]) => [pid, Math.max(0, n - (used.regular[pid] ?? 0))]))
  const deals = DEALS.filter((d) => daysLeft(d.expiry) >= 0)
    .map((d) => ({ ...d, daysLeft: daysLeft(d.expiry), qty: Math.max(0, d.qty - (used.deal[dealKey(d.productId, d.pct)] ?? 0)) }))
    .filter((d) => d.qty > 0 && productOf(d.productId)?.status !== 'paused')
  return { regular, deals }
}

/**
 * const av = useAvailability()
 * av.regular[pid]            tồn giá thường (gram / cái)
 * av.deals                   [{ productId, pct, qty, expiry, daysLeft }] — suất giá tốt còn bán
 * av.dealsOf(pid)            suất giá tốt của một sản phẩm
 * av.comboSets(product)      số set combo còn làm được
 * av.stockState(product)     'ok' | 'low' | 'out' (giá thường)
 * av.maxQty(line, otherLines) số lượng tối đa của dòng khi giỏ còn các dòng khác (cùng nguồn tồn)
 * av.shortages(lines)        [{ productId, deal?, need, have }] — dòng nào vượt tồn
 */
export function useAvailability() {
  const { orders } = useStore(ordersStore)
  return useMemo(() => {
    const { regular, deals } = computeAvailability(orders)
    const dealOf = (pid, pct) => deals.find((d) => d.productId === pid && d.pct === pct)
    const dealsOf = (pid) => deals.filter((d) => d.productId === pid)
    const comboSets = (p) => Math.min(...p.components.map((c) => Math.floor((regular[c.productId] ?? 0) / (c.grams ?? c.qty ?? 1))))
    const stockState = (p) => {
      if (p.status === 'out') return 'out'
      if (p.type === 'combo') {
        const n = comboSets(p)
        return n <= 0 ? 'out' : n <= LOW.set ? 'low' : 'ok'
      }
      const n = regular[p.id] ?? 0
      const min = p.type === 'cut' ? Math.min(...p.options.map((o) => o.grams)) : 1
      if (n < min) return 'out'
      return n < (p.type === 'cut' ? LOW.kg : LOW.count) ? 'low' : 'ok'
    }
    const shortages = (lines) => {
      const used = usageOf(lines)
      const out = []
      for (const [pid, need] of Object.entries(used.regular)) if (need > (regular[pid] ?? 0)) out.push({ productId: pid, need, have: regular[pid] ?? 0 })
      for (const [k, need] of Object.entries(used.deal)) {
        const [pid, pct] = k.split('@')
        const have = dealOf(pid, Number(pct))?.qty ?? 0
        if (need > have) out.push({ productId: pid, deal: Number(pct), need, have })
      }
      return out
    }
    const maxQty = (line, otherLines = []) => {
      const p = productOf(line.productId)
      if (!p) return 0
      const used = usageOf(otherLines)
      const per = stockUsage({ ...line, qty: 1 })
      let max = 99
      for (const u of per) {
        const have = line.deal ? (dealOf(u.productId, line.deal.pct)?.qty ?? 0) - (used.deal[dealKey(u.productId, line.deal.pct)] ?? 0) : (regular[u.productId] ?? 0) - (used.regular[u.productId] ?? 0)
        max = Math.min(max, Math.floor(Math.max(0, have) / (u.amount || 1)))
      }
      return p.status === 'out' && !line.deal ? 0 : max
    }
    return { regular, deals, dealOf, dealsOf, comboSets, stockState, shortages, maxQty }
  }, [orders])
}

/** Quy cách còn mua được ít nhất 1 (hàng cắt) */
export const optionAvailable = (av, product, optionId, deal) => av.maxQty({ productId: product.id, optionId, qty: 1, deal }, []) > 0 && !!optionOf(product, optionId)
