// Kho trạng thái cục bộ dùng chung giữa các trang (không cần Provider).
// Dùng cho đơn hàng: các trang đơn / soạn hàng / xác nhận chênh lệch / điều phối / shipper cùng đọc-ghi.
import { useSyncExternalStore } from 'react'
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

// Đồng hồ demo: "bây giờ" bắt đầu lúc 09:30 ngày 03/12/2026 và chạy theo thời gian thật.
const BASE = new Date('2026-12-03T09:30:00').getTime()
const LOADED = Date.now()
export const nowDate = () => new Date(BASE + (Date.now() - LOADED))
const pad = (n) => String(n).padStart(2, '0')
/** Thời điểm hiện tại dạng giờ địa phương (không 'Z') để so ngày ổn định theo múi giờ */
export const nowIso = () => {
  const d = nowDate()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
/** Số phút từ thời điểm iso đến "bây giờ" */
export const minutesSince = (iso) => Math.max(0, Math.round((nowDate().getTime() - new Date(iso).getTime()) / 60000))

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
