import { createStore, useStore } from '@/modules/orders/store'
import { seedRefunds, seedTransactions } from './mocks'

export const txnStore = createStore(seedTransactions)
export const refundStore = createStore(seedRefunds)
export const useTransactions = () => useStore(txnStore)
export const useRefunds = () => useStore(refundStore)

export const updateTxn = (id, patch) => txnStore.set((l) => l.map((t) => (t.id === id ? { ...t, ...patch } : t)))
export const addRefund = (r) => refundStore.set((l) => [r, ...l])
export const updateRefund = (id, patch) => refundStore.set((l) => l.map((r) => (r.id === id ? { ...r, ...patch } : r)))
export const nextRefundId = () => `RF-${String(Math.max(...refundStore.get().map((r) => Number(r.id.slice(3)))) + 1).padStart(4, '0')}`

/** Số đã hoàn (đã duyệt/đã hoàn) của một giao dịch */
export const refundedOf = (txnId, refunds) => refunds.filter((r) => r.txnId === txnId && ['approved', 'done', 'pending'].includes(r.status)).reduce((s, r) => s + r.amount, 0)
