// Kho trạng thái cục bộ dùng chung giữa các trang (không cần Provider).
// Dùng cho đơn hàng: các trang đơn / chi tiết đơn / soạn hàng / điều phối / shipper cùng đọc-ghi.
import { useSyncExternalStore } from 'react'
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

// Đồng hồ demo dùng chung ở @/lib/clock; re-export để các module đang import từ đây vẫn chạy.
export { nowDate, minutesSince } from '@/lib/clock'
export { nowIso }

export const ordersStore = createStore(seedOrders)
export const useOrders = () => useStore(ordersStore)
export const useOrder = (id) => useOrders().find((o) => o.id === id)

/**
 * Cập nhật đơn. patch: object hoặc fn(order) => object. log: { title, description?, tone? } ghi vào lịch sử.
 */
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
    .map((o) => /^DH-241203(\d+)$/.exec(o.id)?.[1])
    .filter(Boolean)
    .map(Number)
  return `DH-241203${String(Math.max(25, ...nums) + 1).padStart(2, '0')}`
}
