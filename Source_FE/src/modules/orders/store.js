// Kho trạng thái đơn hàng dùng chung giữa các trang Back-office — đồng bộ trực tiếp từ Backend (/api/orders).
import { useEffect, useSyncExternalStore } from 'react'
import { api, tokenStore } from '@/lib/api'
import { nowIso } from '@/lib/clock'
import { seedOrders } from './mocks'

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

/** Tải danh sách đơn thật từ GET /api/orders */
export async function reloadOrders() {
  if (!tokenStore.get()) return ordersStore.get()
  if (inflight) return inflight

  ordersMetaStore.set((s) => ({ ...s, loading: true, error: null }))
  inflight = api
    .get('/orders')
    .then((res) => {
      const items = Array.isArray(res?.items) ? res.items : []
      ordersStore.set(items)
      ordersMetaStore.set({ loaded: true, loading: false, error: null })
      return items
    })
    .catch((err) => {
      // Nếu mất kết nối BE lần đầu, fallback về seedOrders để không trắng trang các module khác (dispatch/shipper)
      if (!ordersMetaStore.get().loaded && ordersStore.get().length === 0) {
        ordersStore.set(seedOrders)
      }
      ordersMetaStore.set((s) => ({ ...s, loading: false, error: err?.message || 'Không tải được đơn hàng' }))
      throw err
    })
    .finally(() => {
      inflight = null
    })
  return inflight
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
  const detail = await api.get(`/orders/${encodeURIComponent(code)}`)
  return upsertOne(detail)
}

export async function confirmOrderApi(code) {
  const updated = await api.post(`/orders/${encodeURIComponent(code)}/confirm`)
  return upsertOne(updated)
}

export async function startPickingApi(code) {
  const updated = await api.post(`/orders/${encodeURIComponent(code)}/start-picking`)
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

export async function cancelOrderApi(code, { reason, note }) {
  const updated = await api.post(`/orders/${encodeURIComponent(code)}/cancel`, { reason, note })
  return upsertOne(updated)
}

export function useOrders() {
  const list = useStore(ordersStore)
  useEffect(() => {
    if (!ordersMetaStore.get().loaded && !ordersMetaStore.get().loading && tokenStore.get()) {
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
