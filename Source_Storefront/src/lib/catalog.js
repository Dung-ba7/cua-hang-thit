import { createStore } from './store'
import { get } from './api'
import * as legacy from '../mocks/catalog'

export { CATEGORY_STYLE, TYPE_LABEL, UNIT_NAMES, dealPrice } from '../mocks/catalog'

// These live bindings contain only API products. Legacy records are used solely to display saved demo lines.
export let products = []
export let visibleProducts = []
export let categories = []
export let STORAGE_TYPES = []
export let PRODUCT_INFO = {}
export let store = legacy.store
export const catalogStore = createStore({ status: 'idle', error: null, asOf: null, regular: {}, deals: [] })

const icons = { heo: '🐖', bo: '🐄', ga: '🐔', noitang: '🫀', soche: '🔪', khac: '🧂', combo: '🍲' }
const storageStyles = {
  chilled: { icon: 'thermometer', tone: 'info' }, frozen: { icon: 'snowflake', tone: 'cold' }, ambient: { icon: 'package', tone: 'neutral' },
}

export function installCatalog(data) {
  products = data.products.map((p) => ({ ...p, id: String(p.id),
    options: p.options.map((o) => ({ ...o, id: String(o.id) })),
    components: p.components.map((c) => ({ ...c, productId: String(c.productId) })),
  }))
  visibleProducts = products.filter((p) => p.status !== 'paused')
  categories = data.categories.map((c) => ({ ...c, dbId: c.id, id: c.code, icon: icons[c.code] ?? '🥩' }))
  STORAGE_TYPES = data.storageTypes.map((s) => ({ ...s, ...storageStyles[s.id] }))
  PRODUCT_INFO = Object.fromEntries(products.map((p) => [p.id, { desc: p.description, tags: [] }]))
  store = { ...legacy.store, ...data.store }
  const deals = data.deals.map((d) => ({ ...d, productId: String(d.productId),
    price: { ...d.price, optionId: d.price.optionId == null ? null : String(d.price.optionId) } }))
  catalogStore.set({ status: 'ready', error: null, asOf: data.asOf, regular: data.regular, deals })
}

let pending
export function refreshCatalog() {
  if (pending) return pending
  catalogStore.set((s) => ({ ...s, status: s.asOf ? 'refreshing' : 'loading', error: null }))
  pending = get('/catalog/products').then(installCatalog).catch((error) => {
    catalogStore.set((s) => ({ ...s, status: 'error', error }))
    throw error
  }).finally(() => { pending = null })
  return pending
}

export const productOf = (id) => products.find((p) => p.id === String(id))
export const categoryOf = (id) => categories.find((c) => c.id === id)
export const storageTypeOf = (id) => STORAGE_TYPES.find((s) => s.id === id)
export const optionOf = (p, id) => p?.options.find((o) => o.id === String(id))
export const fromPrice = (p) => {
  if (p.type !== 'cut') return p.price
  const feasible = p.options.filter((o) => o.grams <= (catalogStore.get().regular[p.id] ?? 0))
  const options = feasible.length ? feasible : p.options
  return options.length ? Math.min(...options.map((o) => o.price)) : null
}
export const unitPrice = (line) => {
  if (Number.isFinite(line.unitPriceSnapshot)) return line.unitPriceSnapshot
  const p = productOf(line.productId)
  if (!p) return legacy.unitPrice(line)
  const base = p.type === 'cut' ? optionOf(p, line.optionId)?.price : p.price
  if (base == null) return null
  return line.deal ? legacy.dealPrice(base, line.deal.pct) : base
}
export const lineAmount = (line) => unitPrice(line) * (line.qty ?? 1)
export const lineBaseAmount = (line) => unitPrice({ ...line, deal: undefined }) * (line.qty ?? 1)
export const lineLabel = (line) => {
  if (line.labelSnapshot) return line.labelSnapshot
  const p = productOf(line.productId)
  return p ? [p.name, optionOf(p, line.optionId)?.label, line.prep].filter(Boolean).join(' · ') : legacy.lineLabel(line)
}
export const stockUsage = (line) => {
  const p = productOf(line.productId)
  if (!p) return []
  const qty = line.qty ?? 1
  if (p.type === 'cut') return [{ productId: p.id, amount: (optionOf(p, line.optionId)?.grams ?? 0) * qty }]
  if (p.type === 'combo') return p.components.map((c) => ({ productId: c.productId, amount: (c.grams ?? c.qty ?? 1) * qty }))
  return [{ productId: p.id, amount: qty }]
}
export const comboRetail = (p) => Math.round(p.components.reduce((sum, c) => {
  const component = productOf(c.productId)
  return sum + (component ? c.grams != null ? component.price * c.grams / 1000 : component.price * (c.qty ?? 1) : 0)
}, 0) / 1000) * 1000
export const comboParts = (p) => p.components.map((c) => `${productOf(c.productId)?.name ?? c.productId} ×${c.grams ?? c.qty}`).join(' · ')
