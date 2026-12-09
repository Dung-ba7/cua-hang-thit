// Kho trạng thái cục bộ dùng chung giữa các trang của module (giữ thay đổi khi chuyển trang).
import { useSyncExternalStore } from 'react'
import { initialCustomers, initialFeedback } from '../mocks'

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

const customerStore = createStore(initialCustomers)
const feedbackStore = createStore(initialFeedback)

export function useCustomers() {
  const list = useSyncExternalStore(customerStore.subscribe, customerStore.get, customerStore.get)
  return [list, customerStore.set]
}

export function useFeedback() {
  const list = useSyncExternalStore(feedbackStore.subscribe, feedbackStore.get, feedbackStore.get)
  const update = (id, patch) => feedbackStore.set((s) => s.map((f) => (f.id === id ? { ...f, ...(typeof patch === 'function' ? patch(f) : patch) } : f)))
  return [list, update]
}
