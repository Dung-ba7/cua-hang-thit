import { useMemo } from 'react'
import { useStore } from '@/lib/store'
import { catalogStore, productOf, stockUsage, optionOf } from '@/lib/catalog'

const dealKey = (productId, pct) => `${productId}@${pct}`

export function usageOf(lines, acc = { regular: {}, deal: {} }) {
  for (const line of lines) for (const usage of stockUsage(line)) {
    const target = line.deal ? acc.deal : acc.regular
    const key = line.deal ? dealKey(usage.productId, line.deal.pct) : usage.productId
    target[key] = (target[key] ?? 0) + usage.amount
  }
  return acc
}

// SQL already subtracts placed orders. Subtract only the current cart, never local demo orders.
export function createAvailability({ regular, deals }) {
  const dealOf = (id, pct) => deals.find((d) => d.productId === String(id) && d.pct === pct)
  const dealsOf = (id) => deals.filter((d) => d.productId === String(id))
  const comboSets = (p) => p.components.length
    ? Math.min(...p.components.map((c) => Math.floor((regular[c.productId] ?? 0) / (c.grams ?? c.qty ?? 1)))) : 0
  const stockState = (p) => {
    if (p.status !== 'selling') return 'out'
    const n = p.type === 'combo' ? comboSets(p) : regular[p.id] ?? 0
    const min = p.type === 'cut' ? Math.min(...p.options.map((o) => o.grams)) : 1
    return n < min ? 'out' : n < (p.type === 'cut' ? 3000 : p.type === 'combo' ? 3 : 5) ? 'low' : 'ok'
  }
  const maxQty = (line, otherLines = []) => {
    const p = productOf(line.productId)
    if (!p || p.status !== 'selling' || (p.type === 'cut' && !optionOf(p, line.optionId)) || (line.prep && !p.prep.includes(line.prep))) return 0
    if (line.deal && (!dealOf(p.id, line.deal.pct) || (line.deal.expiry && dealOf(p.id, line.deal.pct).expiry !== line.deal.expiry))) return 0
    const used = usageOf(otherLines.filter((other) => !other.deal || dealOf(other.productId, other.deal.pct)?.expiry === other.deal.expiry))
    const per = stockUsage({ ...line, qty: 1 })
    if (!per.length || per.some((u) => u.amount <= 0 || !productOf(u.productId))) return 0
    return Math.max(0, Math.min(99, ...per.map((u) => {
      const have = line.deal
        ? (dealOf(u.productId, line.deal.pct)?.qty ?? 0) - (used.deal[dealKey(u.productId, line.deal.pct)] ?? 0)
        : (regular[u.productId] ?? 0) - (used.regular[u.productId] ?? 0)
      return Math.floor(Math.max(0, have) / u.amount)
    })))
  }
  const shortages = (lines) => lines.flatMap((line) => {
    const max = maxQty(line, lines.filter((l) => l !== line))
    return line.qty > max || !Number.isInteger(line.qty) || line.qty < 1
      ? [{ productId: line.productId, deal: line.deal?.pct, need: line.qty, have: max }] : []
  })
  return { regular, deals, dealOf, dealsOf, comboSets, stockState, maxQty, shortages }
}

export const getAvailability = () => createAvailability(catalogStore.get())
export function useAvailability() {
  const state = useStore(catalogStore)
  return useMemo(() => createAvailability(state), [state])
}
export const optionAvailable = (av, p, optionId, deal) => av.maxQty({ productId: p.id, optionId, qty: 1, deal }) > 0
