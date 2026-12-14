// Tồn kho theo LẦN NHẬP (mỗi lần nhập có hạn sử dụng) + lịch sử biến động + quy tắc giá tốt cận hạn.
// Giữ thay đổi trong phiên demo (không cần Provider).
//
// - Chỉ hàng 'cut' (gram) và 'pack' (đếm cái) có tồn; combo không có tồn riêng (dùng comboAvailable từ @/mocks/data).
// - Mỗi lần nhập có một trong 3 tình trạng (batchStatus): 'regular' giá thường · 'deal' giá tốt cận hạn · 'expired' hết hạn.
// - Bán: trừ lần nhập có hạn gần nhất trước (FEFO). Dòng đơn thường chỉ lấy phần giá thường; dòng `deal` chỉ lấy
//   phần giá tốt cùng mức %. Combo chỉ dùng phần giá thường. Hàng hết hạn không bao giờ được trừ vào đơn.
//
// Module khác dùng:
//   catalog  → useStock(), useStockSummary(), formatStock(), stockLevel(), useClearanceRules(), setProductClearance(), tiersFor(),
//              useStorageTypes() (chọn kiểu bảo quản cho sản phẩm)
//   orders   → consumeStock() (trả về dòng có `picks`), restoreStock(), useDealOffers(), planPicks(), batchOf()
//   stores   → useStorageTypes() (hiển thị quy tắc giá tốt)
//   reports  → useStockSummary(), useStockMovements()
// Kiểu bảo quản (tên, nhiệt độ, hạn gợi ý, hướng dẫn, quy tắc giá tốt) cũng nằm ở store này vì quy tắc giá tốt
// quyết định tình trạng từng lần nhập. Trang quản lý: pages/StorageTypes.jsx (/app/storage-types).
import { useMemo, useSyncExternalStore } from 'react'
import { discountForDays } from '@freshmeat/clearance'
import { addDays, daysLeft, nowIso, todayIso } from '@/lib/clock'
import { number } from '@/lib/format'
import { STORAGE_TYPES, productOf, products, stockUsage } from '@/mocks/data'
import { LOW_STOCK, UNIT_NAMES, initialBatches, initialMovements } from './mocks'

function createStore(initial) {
  let state = initial
  const subs = new Set()
  return {
    get: () => state,
    set: (fn) => {
      state = typeof fn === 'function' ? fn(state) : fn
      subs.forEach((s) => s())
    },
    subscribe: (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
  }
}

export const stockStore = createStore({
  batches: initialBatches,
  movements: initialMovements,
  /** Kiểu bảo quản — mỗi kiểu mang quy tắc giá tốt chung `tiers` (xem STORAGE_TYPES trong @/mocks/data) */
  storageTypes: STORAGE_TYPES,
  /** Ghi đè theo sản phẩm: { [productId]: { mode: 'custom', tiers } | { mode: 'none' } } */
  productRules: Object.fromEntries(products.filter((p) => p.clearance).map((p) => [p.id, p.clearance])),
})

const useStockState = () => useSyncExternalStore(stockStore.subscribe, stockStore.get, stockStore.get)

// ===== Quy tắc giá tốt =====

/** Các mức giảm áp cho sản phẩm (đã sắp theo days tăng dần). [] = không giảm giá cận hạn. */
export const tiersFor = (product, state = stockStore.get()) => {
  if (!product) return []
  const own = state.productRules[product.id]
  const tiers = own?.mode === 'none' ? [] : own?.mode === 'custom' ? own.tiers : (storageTypeOf(product.storage, state)?.tiers ?? [])
  return [...tiers].sort((a, b) => a.days - b.days)
}

/** Kiểu bảo quản theo id */
export const storageTypeOf = (id, state = stockStore.get()) => state.storageTypes.find((t) => t.id === id)

/** Nguồn quy tắc của sản phẩm: 'store' (quy tắc chung) | 'custom' | 'none' */
export const ruleSourceOf = (productId, state = stockStore.get()) => state.productRules[productId]?.mode ?? 'store'

/**
 * Tình trạng một lần nhập: { kind: 'regular' | 'deal' | 'expired', daysLeft, pct?, paused? }
 * paused = đã tới ngưỡng giảm nhưng nhân viên tắt giảm giá (vẫn bán giá thường).
 */
export const batchStatus = (batch, state = stockStore.get()) => {
  const left = daysLeft(batch.expiry)
  if (left < 0) return { kind: 'expired', daysLeft: left }
  const pct = discountForDays(left, tiersFor(productOf(batch.productId), state))
  if (!pct) return { kind: 'regular', daysLeft: left }
  if (batch.noDiscount) return { kind: 'regular', daysLeft: left, paused: true, pct }
  return { kind: 'deal', daysLeft: left, pct }
}

const byExpiry = (a, b) => a.expiry.localeCompare(b.expiry) || a.receivedAt.localeCompare(b.receivedAt)

/** Lần nhập còn hàng kèm tình trạng, hạn gần nhất trước. productId bỏ trống = tất cả. */
export const listBatches = (state, productId) =>
  state.batches
    .filter((b) => b.qty > 0 && (!productId || b.productId === productId))
    .sort(byExpiry)
    .map((b) => ({ ...b, status: batchStatus(b, state) }))

/**
 * Tổng hợp theo sản phẩm: { [productId]: { regular, deal, expired, total, nearestExpiry, deals: [{ pct, qty, expiry }] } }
 * nearestExpiry = hạn gần nhất trong phần còn bán được (giá thường + giá tốt).
 */
export const summarize = (state) => {
  const out = Object.fromEntries(
    products.filter((p) => p.type !== 'combo').map((p) => [p.id, { regular: 0, deal: 0, expired: 0, total: 0, nearestExpiry: null, deals: [] }]),
  )
  listBatches(state).forEach((b) => {
    const s = out[b.productId]
    if (!s) return
    s.total += b.qty
    s[b.status.kind] += b.qty
    if (b.status.kind !== 'expired' && (!s.nearestExpiry || b.expiry < s.nearestExpiry)) s.nearestExpiry = b.expiry
    if (b.status.kind === 'deal') {
      const d = s.deals.find((x) => x.pct === b.status.pct)
      if (d) d.qty += b.qty
      else s.deals.push({ pct: b.status.pct, qty: b.qty, expiry: b.expiry })
    }
  })
  return out
}

// ===== Hooks =====

/** { [productId]: tồn GIÁ THƯỜNG còn bán được } — gram (hàng cắt) / số cái (sơ chế sẵn). Dùng cho combo và đơn thường. */
export const useStock = () => {
  const summary = useStockSummary()
  return useMemo(() => Object.fromEntries(Object.entries(summary).map(([id, s]) => [id, s.regular])), [summary])
}

/** Tổng hợp tồn theo sản phẩm — xem summarize() */
export const useStockSummary = () => {
  const state = useStockState()
  return useMemo(() => summarize(state), [state])
}

/** Lần nhập còn hàng (kèm `status`), hạn gần nhất trước */
export const useBatches = (productId) => {
  const state = useStockState()
  return useMemo(() => listBatches(state, productId), [state, productId])
}

/** Lịch sử biến động (nhập / điều chỉnh / bán theo đơn / hoàn do hủy / hủy hết hạn), mới nhất trước */
export const useStockMovements = () => useStockState().movements

/** { productRules } — quy tắc riêng theo sản phẩm (quy tắc chung nằm trong từng kiểu bảo quản) */
export const useClearanceRules = () => {
  const s = useStockState()
  return useMemo(() => ({ productRules: s.productRules }), [s.productRules])
}

/** Danh sách kiểu bảo quản (cả đang ngừng dùng — lọc `active` khi cho chọn) */
export const useStorageTypes = () => useStockState().storageTypes

/**
 * Các suất "giá tốt" đang bán: [{ productId, pct, qty, expiry }] — mỗi sản phẩm × mức giảm một suất.
 * qty cùng đơn vị tồn; expiry = hạn gần nhất của phần đó.
 */
export const useDealOffers = () => {
  const summary = useStockSummary()
  return useMemo(
    () => Object.entries(summary).flatMap(([productId, s]) => s.deals.map((d) => ({ productId, ...d }))).sort((a, b) => a.expiry.localeCompare(b.expiry)),
    [summary],
  )
}

/** Lần nhập theo id (kể cả đã hết hàng) */
export const batchOf = (id, state = stockStore.get()) => state.batches.find((b) => b.id === id)

// ===== Ghi biến động =====

let seq = 0
const nextId = (prefix) => `${prefix}-${Date.now().toString(36)}-${++seq}`

/** Áp các thay đổi theo lần nhập: changes = [{ batchId, productId, delta, deal? }] → cập nhật qty + ghi lịch sử */
const record = (changes, type, reason, by, extra = {}) => {
  const list = changes.filter((c) => c.delta)
  if (!list.length) return
  const at = nowIso()
  stockStore.set((s) => {
    const batches = s.batches.map((b) => {
      const d = list.filter((c) => c.batchId === b.id).reduce((sum, c) => sum + c.delta, 0)
      return d ? { ...b, qty: Math.max(0, b.qty + d) } : b
    })
    const moves = list.map((c) => ({ id: nextId('MV'), at, productId: c.productId, batchId: c.batchId, type, delta: c.delta, deal: c.deal, reason, by, ...extra }))
    return { ...s, batches, movements: [...moves.reverse(), ...s.movements] }
  })
}

/** Hạn sử dụng gợi ý cho lần nhập mới của sản phẩm */
export const defaultExpiry = (product) => addDays(todayIso(), storageTypeOf(product?.storage)?.shelfLifeDays ?? 3)

/** Nhập thêm `qty` (> 0) thành một lần nhập mới, hạn `expiry` ('YYYY-MM-DD') */
export const addStock = (productId, qty, { expiry, reason = '', by }) => {
  // Mã lần nhập: NK-<ngày><tháng>-<số thứ tự trong ngày>, VD NK-0312-07
  const prefix = `NK-${todayIso().slice(8, 10)}${todayIso().slice(5, 7)}-`
  const n = Math.max(0, ...stockStore.get().batches.filter((b) => b.id.startsWith(prefix)).map((b) => Number(b.id.slice(prefix.length)) || 0)) + 1
  const id = `${prefix}${String(n).padStart(2, '0')}`
  const batch = { id, productId, receivedAt: nowIso(), expiry: expiry || defaultExpiry(productOf(productId)), qty: 0, initial: qty }
  stockStore.set((s) => ({ ...s, batches: [...s.batches, batch] }))
  record([{ batchId: id, productId, delta: qty }], 'in', reason, by)
  return id
}

/** Đặt lại số còn của một lần nhập (≥ 0), bắt buộc lý do */
export const adjustBatch = (batchId, newQty, { reason, by }) => {
  const b = batchOf(batchId)
  if (b) record([{ batchId, productId: b.productId, delta: newQty - b.qty }], 'adjust', reason, by)
}

/** Hủy toàn bộ phần còn lại của một lần nhập (thường là hàng hết hạn) */
export const discardBatch = (batchId, { reason = 'Quá hạn sử dụng', by }) => {
  const b = batchOf(batchId)
  if (b?.qty) record([{ batchId, productId: b.productId, delta: -b.qty }], 'expire', `Hủy do hết hạn — ${reason}`, by)
}

/** Hủy mọi lần nhập đã hết hạn; trả về số lần nhập đã hủy */
export const discardAllExpired = ({ by }) => {
  const expired = listBatches(stockStore.get()).filter((b) => b.status.kind === 'expired')
  expired.forEach((b) => discardBatch(b.id, { by }))
  return expired.length
}

/** Bật / tắt giảm giá cận hạn cho một lần nhập (tắt = bán giá thường dù đã tới ngưỡng) */
export const setBatchNoDiscount = (batchId, noDiscount) =>
  stockStore.set((s) => ({ ...s, batches: s.batches.map((b) => (b.id === batchId ? { ...b, noDiscount } : b)) }))

/** Thêm mới (id chưa có) hoặc cập nhật một kiểu bảo quản */
export const saveStorageType = (type) =>
  stockStore.set((s) => ({
    ...s,
    storageTypes: s.storageTypes.some((t) => t.id === type.id) ? s.storageTypes.map((t) => (t.id === type.id ? { ...t, ...type } : t)) : [...s.storageTypes, type],
  }))

/** Thay toàn bộ kiểu bảo quản bằng danh sách lấy từ API (id = mã kiểu: chilled, frozen…) để các trang tồn kho dùng chung */
export const setStorageTypes = (list) => stockStore.set((s) => ({ ...s, storageTypes: list }))

/** Xóa kiểu bảo quản — chỉ gọi khi không sản phẩm nào dùng (xem productsUsing) */
export const deleteStorageType = (id) => stockStore.set((s) => ({ ...s, storageTypes: s.storageTypes.filter((t) => t.id !== id) }))

/** Sản phẩm đang dùng kiểu bảo quản `id` */
export const productsUsing = (id) => products.filter((p) => p.storage === id)

/** value: { mode: 'custom', tiers } | { mode: 'none' } | null (= theo quy tắc chung) */
export const setProductClearance = (productId, value) =>
  stockStore.set((s) => {
    const productRules = { ...s.productRules }
    if (!value || value.mode === 'store') delete productRules[productId]
    else productRules[productId] = value
    return { ...s, productRules }
  })

// ===== Bán theo đơn =====

/** Phần tồn một dòng được phép lấy: dòng `deal` → lần nhập giá tốt cùng %, còn lại → lần nhập giá thường */
const poolFor = (state, productId, deal) =>
  listBatches(state, productId).filter((b) => (deal ? b.status.kind === 'deal' && b.status.pct === deal.pct : b.status.kind === 'regular'))

/**
 * Chia lượng cần của một dòng vào các lần nhập theo FEFO (không ghi gì).
 * Trả về picks: [{ batchId, productId, amount }] — batchId null = phần thiếu hàng.
 * `taken` (tùy chọn) = { batchId: lượng đã giữ cho dòng trước } để nhiều dòng không lấy trùng.
 */
export const planPicks = (line, state = stockStore.get(), taken = {}) =>
  stockUsage(line).flatMap((u) => {
    let need = u.amount
    const picks = []
    for (const b of poolFor(state, u.productId, line.deal)) {
      if (need <= 0) break
      const free = b.qty - (taken[b.id] ?? 0)
      if (free <= 0) continue
      const amount = Math.min(free, need)
      taken[b.id] = (taken[b.id] ?? 0) + amount
      picks.push({ batchId: b.id, productId: u.productId, amount })
      need -= amount
    }
    if (need > 0) picks.push({ batchId: null, productId: u.productId, amount: need })
    return picks
  })

/**
 * Trừ tồn cho các dòng đơn theo FEFO. Trả về các dòng đã gắn `picks` — lưu vào đơn để soạn hàng
 * và để hủy đơn hoàn đúng lần nhập. Mỗi phần lấy ghi một biến động 'order'.
 */
export const consumeStock = (lines, { reason = '', by }) => {
  const state = stockStore.get()
  const taken = {}
  const result = lines.map((l) => ({ ...l, picks: planPicks(l, state, taken) }))
  record(
    result.flatMap((l) => l.picks.filter((p) => p.batchId).map((p) => ({ batchId: p.batchId, productId: p.productId, delta: -p.amount, deal: l.deal?.pct }))),
    'order',
    reason,
    by,
  )
  return result
}

/**
 * Cộng trả tồn khi hủy đơn. Dòng có `picks` → trả về đúng lần nhập đã lấy; dòng cũ không có picks →
 * trả vào lần nhập còn hạn xa nhất của sản phẩm (không có thì tạo lần nhập mới với hạn mặc định).
 */
export const restoreStock = (lines, { reason = '', by }) => {
  const changes = []
  lines.forEach((l) => {
    if (l.picks) {
      l.picks.filter((p) => p.batchId).forEach((p) => changes.push({ batchId: p.batchId, productId: p.productId, delta: p.amount, deal: l.deal?.pct }))
      return
    }
    stockUsage(l).forEach((u) => {
      const target = listBatches(stockStore.get(), u.productId)
        .filter((b) => b.status.kind !== 'expired')
        .at(-1)
      const batchId = target?.id ?? addStock(u.productId, 0, { reason: 'Hoàn hàng', by })
      changes.push({ batchId, productId: u.productId, delta: u.amount })
    })
  })
  record(changes, 'return', reason, by)
}

// ===== Hiển thị =====

/** "22,6 kg" cho hàng cắt (gram → kg), "24 gói" cho hàng đếm, "5 set" cho combo */
export const formatStock = (product, qty) =>
  product?.unit === 'kg' ? `${number(qty / 1000, qty % 1000 ? (qty % 100 ? 2 : 1) : 0)} kg` : `${number(qty)} ${UNIT_NAMES[product?.unit] ?? ''}`

/** 'out' | 'low' | 'ok' */
export const stockLevel = (product, qty) => {
  if (qty <= 0) return 'out'
  return qty < (product?.unit === 'kg' ? LOW_STOCK.kg : LOW_STOCK.count) ? 'low' : 'ok'
}

/** "còn 1 ngày", "hết hạn hôm nay", "quá hạn 2 ngày" */
export const expiryText = (left) => (left < 0 ? `quá hạn ${-left} ngày` : left === 0 ? 'hết hạn hôm nay' : `còn ${left} ngày`)

export { BATCH_STATUS, EXPIRE_REASONS, STOCK_LEVEL } from './mocks'
