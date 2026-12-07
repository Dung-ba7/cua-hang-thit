import { useSyncExternalStore } from 'react'

/** Store nhỏ trong bộ nhớ (giữ trạng thái khi chuyển trang trong phiên demo). */
export function createStore(initial) {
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

export function useStore(store) {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}
