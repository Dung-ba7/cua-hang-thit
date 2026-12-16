// Kho trạng thái đơn hàng dùng chung giữa các trang Back-office — đồng bộ trực tiếp từ Backend (/api/orders).
import { useEffect, useSyncExternalStore } from 'react'
import { api, tokenStore } from '@/lib/api'
import { nowIso } from '@/lib/clock'

export function createStore(initial) {
  let state = initial
  const listeners = new Set()
  return {
    get: () => state,
    set: (fn) => {
      state = typeof fn === 'function' ? fn(state) : fn
      listeners.forEach((l) => l())
    },
    subscribe: (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
  }
}

export const useStore = (store) => useSyncExternalStore(store.subscribe, store.get, store.get)

export { nowDate, minutesSince } from '@/lib/clock'
export { nowIso }

export const ordersStore = createStore([])
export const ordersMetaStore = createStore({ loaded: false, loading: false, error: null })

let inflight = null
let inflightToken = null
let loadedToken = null

/** Tải danh sách đơn thật từ GET /api/orders */
export async function reloadOrders() {
  const token = tokenStore.get()
  if (!token) {
    loadedToken = null
    ordersStore.set([])
    ordersMetaStore.set({ loaded: false, loading: false, error: null })
    return []
  }
  if (inflight && inflightToken === token) return inflight

  if (loadedToken && loadedToken !== token) {
    ordersStore.set([])
  }
  ordersMetaStore.set((s) => ({ ...s, loading: true, error: null }))
  let role = null
  try {
    role = JSON.parse(localStorage.getItem('fm.profile') ?? sessionStorage.getItem('fm.profile') ?? 'null')?.role
  } catch { /* ignore corrupted cache */ }
  const reqToken = token
  inflightToken = reqToken
  const req = api
    .get(role === 'shipper' ? '/delivery/orders' : '/orders')
    .then((res) => {
      if (tokenStore.get() !== reqToken) return ordersStore.get()
      const items = Array.isArray(res?.items) ? res.items : []
      loadedToken = reqToken
      ordersStore.set(items)
      ordersMetaStore.set({ loaded: true, loading: false, error: null })
      return items
    })
    .catch((err) => {
      if (tokenStore.get() === reqToken) {
        ordersMetaStore.set((s) => ({ ...s, loading: false, error: err?.message || 'Không tải được đơn hàng' }))
      }
      throw err
    })
    .finally(() => {
      if (inflight === req) {
        inflight = null
        inflightToken = null
      }
    })
  inflight = req
  return req
}

function upsertOne(updated) {
  if (!updated?.id) return updated
  ordersStore.set((list) => {
    const exists = list.some((o) => o.id === updated.id)
    return exists ? list.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)) : [updated, ...list]
  })
  return updated
}

export async function fetchOrderDetailApi(code) {
  if (!code || !tokenStore.get()) return null
  let role = null
  try {
    role = JSON.parse(localStorage.getItem('fm.profile') ?? sessionStorage.getItem('fm.profile') ?? 'null')?.role
  } catch { /* ignore */ }
  const detail = await api.get(`${role === 'shipper' ? '/delivery' : ''}/orders/${encodeURIComponent(code)}`)
  return upsertOne(detail)
}

export async function confirmOrderApi(code) {
  const updated = await api.post(`/orders/${encodeURIComponent(code)}/confirm`)
  return upsertOne(updated)
}

export async function markItemPickedApi(orderItemId, picked = true) {
  const updated = await api.post(`/orders/items/${orderItemId}/picked`, { picked })
  return upsertOne(updated)
}

export async function markOrderReadyApi(code, packingNote) {
  const updated = await api.post(`/orders/${encodeURIComponent(code)}/ready`, { packingNote })
  return upsertOne(updated)
}

export async function completePickupApi(code, cashReceived = null) {
  const updated = await api.post(`/orders/${encodeURIComponent(code)}/complete-pickup`, { cashReceived })
  return upsertOne(updated)
}

export async function cancelOrderApi(code, { reason, note }) {
  const updated = await api.post(`/orders/${encodeURIComponent(code)}/cancel`, { reason, note })
  return upsertOne(updated)
}

// ---------- Hóa đơn bán hàng (chỉ Staff) ----------

/** Hóa đơn gần nhất của đơn, null nếu chưa xuất */
export async function fetchInvoiceApi(code) {
  if (!code || !tokenStore.get()) return null
  const { invoice } = await api.get(`/orders/${encodeURIComponent(code)}/invoice`)
  return invoice
}

/** Xuất hóa đơn; đơn đã xuất thì trả về hóa đơn đó (không cấp số mới) */
export async function issueInvoiceApi(code) {
  return api.post(`/orders/${encodeURIComponent(code)}/invoice`)
}

/** Ghi một lượt in, trả về hóa đơn kèm số lần in */
export async function logInvoicePrintApi(code) {
  return api.post(`/orders/${encodeURIComponent(code)}/invoice/print`)
}

export function useOrders() {
  const list = useStore(ordersStore)
  useEffect(() => {
    const token = tokenStore.get()
    if (!token) {
      if (ordersStore.get().length > 0 || loadedToken) {
        loadedToken = null
        ordersStore.set([])
        ordersMetaStore.set({ loaded: false, loading: false, error: null })
      }
      return
    }
    if ((!ordersMetaStore.get().loaded || loadedToken !== token) && !ordersMetaStore.get().loading) {
      reloadOrders().catch(() => {})
    }
  }, [])
  return list
}

export function useOrdersMeta() {
  return useStore(ordersMetaStore)
}

export function useOrder(id) {
  const list = useOrders()
  const hit = list.find((o) => o.id === id)
  useEffect(() => {
    if (id && !hit && tokenStore.get()) {
      fetchOrderDetailApi(id).catch(() => {})
    }
  }, [id, hit])
  return hit
}

/** Giữ hàm cục bộ cho ghi chú nội bộ hoặc các trang chưa nối BE (dispatch/shipper) */
export function updateOrder(id, patch, log, by = 'Trần Văn Phúc') {
  ordersStore.set((list) =>
    list.map((o) => {
      if (o.id !== id) return o
      const p = typeof patch === 'function' ? patch(o) : patch
      const history = log ? [...(o.history ?? []), { at: nowIso(), by, tone: 'info', ...log }] : o.history
      return { ...o, ...p, history }
    }),
  )
}

export function addOrder(order) {
  ordersStore.set((list) => [order, ...list])
}

export function nextOrderId() {
  const nums = ordersStore
    .get()
    .map((o) => /^DH-?2\d+(\d{2,3})$/.exec(o.id)?.[1])
    .filter(Boolean)
    .map(Number)
  return `DH-241203${String(Math.max(25, ...nums) + 1).padStart(2, '0')}`
}
