// Kho tạm trong bộ nhớ (giả lập backend) để danh sách và trình tạo khuyến mãi dùng chung.
import { useSyncExternalStore } from 'react'
import { promotions as seed } from '../mocks'

let state = seed
const listeners = new Set()

export const promoStore = {
  get: () => state,
  set: (updater) => {
    state = typeof updater === 'function' ? updater(state) : updater
    listeners.forEach((l) => l())
  },
  subscribe: (l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export function usePromotions() {
  const list = useSyncExternalStore(promoStore.subscribe, promoStore.get, promoStore.get)
  return [list, promoStore.set]
}

export const nextPromoId = () => {
  const max = state.reduce((m, p) => Math.max(m, Number(p.id.replace('KM-', '')) || 0), 0)
  return `KM-${String(max + 1).padStart(3, '0')}`
}
