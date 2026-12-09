// Kho trạng thái nhỏ dùng chung (không cần Provider) + tùy chọn lưu localStorage.
import { useSyncExternalStore } from 'react'

export function createStore(initial, { persist } = {}) {
  let state = initial
  if (persist) {
    try {
      const raw = localStorage.getItem(persist)
      if (raw) state = JSON.parse(raw)
    } catch {
      /* bỏ qua dữ liệu hỏng */
    }
  }
  const subs = new Set()
  return {
    get: () => state,
    set: (fn) => {
      state = typeof fn === 'function' ? fn(state) : fn
      if (persist) {
        try {
          localStorage.setItem(persist, JSON.stringify(state))
        } catch {
          /* bỏ qua */
        }
      }
      subs.forEach((s) => s())
    },
    subscribe: (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
  }
}

export const useStore = (store) => useSyncExternalStore(store.subscribe, store.get, store.get)
