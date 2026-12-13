// Lượng còn bán được:
// - Khi đã tải dữ liệu thật từ Backend (/api/shop/catalog): lấy trực tiếp từ SQL Server (dbo.vw_ProductAvailability & dbo.vw_DealOffers).
//   Lưu ý: khi đặt đơn thật qua sp_Order_Place, SQL Server đã trừ trực tiếp StockBatches.RemainingQty theo FEFO nên không trừ lặp đơn local.
// - Khi chưa kết nối Backend (fallback): dùng ảnh chụp tồn mẫu (@/mocks/stock) trừ các đơn local trong trình duyệt.
import { useMemo } from 'react'
import { useStore } from '@/lib/store'
import { daysLeft } from '@/lib/clock'
import { ordersStore } from '@/lib/orders'
import { useShopCatalog, productOf, stockUsage, optionOf } from '@/lib/catalog'
import { mockStockSnapshot, LOW } from '@/mocks/stock'

const dealKey = (productId, pct) => `${productId}@${pct}`

/** Chuẩn hóa mã sản phẩm về ID chính thức đang dùng trong catalogStore (tương thích cả '1' và 'p01') */
const canonicalId = (pid) => productOf(pid)?.id ?? String(pid)

/** Cộng lượng dùng của các dòng vào { regular: {pid: n}, deal: {'pid@pct': n} } */
export function usageOf(lines, acc = { regular: {}, deal: {} }) {
  for (const l of lines) {
    for (const u of stockUsage(l)) {
      const pid = canonicalId(u.productId)
      if (l.deal) acc.deal[dealKey(pid, l.deal.pct)] = (acc.deal[dealKey(pid, l.deal.pct)] ?? 0) + u.amount
      else acc.regular[pid] = (acc.regular[pid] ?? 0) + u.amount
    }
  }
  return acc
}

/** Tính tồn còn lại khi chạy chế độ dữ liệu mẫu fallback */
export function computeAvailability(orders) {
  const used = usageOf(orders.filter((o) => o.local && o.status !== 'cancelled').flatMap((o) => o.lines))
  const { regular: REGULAR, deals: DEALS } = mockStockSnapshot()
  const regular = Object.fromEntries(Object.entries(REGULAR).map(([pid, n]) => [pid, Math.max(0, n - (used.regular[pid] ?? 0))]))
  const deals = DEALS.filter((d) => daysLeft(d.expiry) >= 0)
    .map((d) => ({ ...d, daysLeft: daysLeft(d.expiry), qty: Math.max(0, d.qty - (used.deal[dealKey(d.productId, d.pct)] ?? 0)) }))
    .filter((d) => d.qty > 0 && productOf(d.productId)?.status !== 'paused')
  return { regular, deals, low: LOW }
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
  const catalog = useShopCatalog()
  const { orders } = useStore(ordersStore)

  return useMemo(() => {
    const source = catalog.loaded ? catalog.availability : computeAvailability(orders)
    const { regular, deals, low = LOW } = source

    const regularOf = (pid, fallbackQty) => {
      const cid = canonicalId(pid)
      if (regular[cid] !== undefined) return regular[cid]
      if (regular[pid] !== undefined) return regular[pid]
      return typeof fallbackQty === 'number' ? fallbackQty : 0
    }
    const dealOf = (pid, pct) => {
      const cid = canonicalId(pid)
      return deals.find((d) => (d.productId === cid || d.productId === pid) && d.pct === pct)
    }
    const dealsOf = (pid) => {
      const cid = canonicalId(pid)
      return deals.filter((d) => d.productId === cid || d.productId === pid)
    }
    const comboSets = (p) => {
      if (!catalog.loaded && typeof p?.sellableQty === 'number') return p.sellableQty
      if (!p?.components?.length) return typeof p?.sellableQty === 'number' ? p.sellableQty : 0
      return Math.min(...p.components.map((c) => Math.floor(regularOf(c.productId) / (c.grams ?? c.qty ?? 1))))
    }
    const stockState = (p) => {
      if (!p || p.status === 'paused' || p.status === 'out') return 'out'
      if (catalog.loaded && p.stockState) return p.stockState
      if (p.type === 'combo') {
        const n = comboSets(p)
        return n <= 0 ? 'out' : n <= low.set ? 'low' : 'ok'
      }
      const n = regularOf(p.id, p.sellableQty)
      const min = p.type === 'cut' && p.options?.length ? Math.min(...p.options.map((o) => o.grams)) : 1
      if (n < min) return dealsOf(p.id).some((deal) => deal.qty >= min) ? 'dealOnly' : 'out'
      return n < (p.type === 'cut' ? low.kg : low.count) ? 'low' : 'ok'
    }
    const shortages = (lines) => {
      const used = usageOf(lines)
      const out = []
      for (const [pid, need] of Object.entries(used.regular)) {
        const have = regularOf(pid)
        if (need > have) out.push({ productId: pid, need, have })
      }
      for (const [k, need] of Object.entries(used.deal)) {
        const [pid, pct] = k.split('@')
        const have = dealOf(pid, Number(pct))?.qty ?? 0
        if (need > have) out.push({ productId: pid, deal: Number(pct), need, have })
      }
      return out
    }
    const maxQty = (line, otherLines = []) => {
      const p = productOf(line.productId)
      if (!p || p.status === 'paused') return 0
      const used = usageOf(otherLines)
      const per = stockUsage({ ...line, qty: 1 })
      let max = 99
      for (const u of per) {
        const cid = canonicalId(u.productId)
        const compProd = productOf(cid)
        const have = line.deal
          ? (dealOf(cid, line.deal.pct)?.qty ?? 0) - (used.deal[dealKey(cid, line.deal.pct)] ?? 0)
          : regularOf(cid, compProd?.sellableQty ?? p.sellableQty) - (used.regular[cid] ?? 0)
        max = Math.min(max, Math.floor(Math.max(0, have) / (u.amount || 1)))
      }
      return p.status === 'out' && !line.deal ? 0 : max
    }

    return { regular, deals, dealOf, dealsOf, comboSets, stockState, shortages, maxQty }
  }, [catalog.loaded, catalog.availability, orders])
}

/** Quy cách còn mua được ít nhất 1 (hàng cắt) */
export const optionAvailable = (av, product, optionId, deal) =>
  av.maxQty({ productId: product.id, optionId, qty: 1, deal }, []) > 0 && !!optionOf(product, optionId)
