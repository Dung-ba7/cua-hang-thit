import { useEffect } from 'react'
import { api, tokenStore } from '@/lib/api'
import { createStore, ordersStore, reloadOrders, useStore } from '@/modules/orders/store'

export const deliveryStore = createStore({ shippers: [], handovers: [], loading: false, loaded: false, error: null })

const updateOrder = (order) => ordersStore.set((list) => list.map((o) => (o.id === order.id ? { ...o, ...order } : o)))

export async function reloadDelivery() {
  if (!tokenStore.get()) return deliveryStore.get()
  deliveryStore.set((s) => ({ ...s, loading: true, error: null }))
  try {
    let role = null
    try { role = JSON.parse(localStorage.getItem('fm.profile') ?? sessionStorage.getItem('fm.profile') ?? 'null')?.role } catch { /* ignore */ }
    const requests = [api.get('/delivery/cod/handovers')]
    if (role !== 'shipper') requests.push(api.get('/delivery/shippers'))
    const [handoverRes, shipperRes] = await Promise.all(requests)
    const colors = ['#0F766E', '#2563EB', '#EA580C', '#7C3AED']
    const shippers = shipperRes?.items?.map((s, i) => ({ ...s, color: colors[i % colors.length], workHours: 'Theo ca' })) ?? deliveryStore.get().shippers
    const state = { shippers, handovers: handoverRes?.items ?? [], loading: false, loaded: true, error: null }
    deliveryStore.set(state)
    return state
  } catch (err) {
    deliveryStore.set((s) => ({ ...s, loading: false, loaded: true, error: err?.message || 'Không tải được dữ liệu giao nhận' }))
    throw err
  }
}

export function useDelivery() {
  const state = useStore(deliveryStore)
  useEffect(() => {
    if (!state.loaded && !state.loading && tokenStore.get()) reloadDelivery().catch(() => {})
  }, [state.loaded, state.loading])
  return state
}

export async function assignOrdersApi(orderCodes, shipperId) {
  const res = await api.post('/delivery/assign', { orderCodes, shipperId: Number(shipperId) })
  res.items.forEach(updateOrder)
  return res.items
}
export async function unassignOrderApi(code) { const order = await api.post(`/delivery/orders/${encodeURIComponent(code)}/unassign`); updateOrder(order); return order }
export async function startDeliveryApi(code) { const order = await api.post(`/delivery/orders/${encodeURIComponent(code)}/start`); updateOrder(order); return order }
export async function completeDeliveryApi(code, body) { const order = await api.post(`/delivery/orders/${encodeURIComponent(code)}/complete`, body); updateOrder(order); return order }
export async function failDeliveryApi(code, body) { const order = await api.post(`/delivery/orders/${encodeURIComponent(code)}/fail`, body); updateOrder(order); return order }
export async function setDutyApi(onDuty) { const result = await api.patch('/delivery/duty', { onDuty }); await reloadOrders(); return result }
export async function submitCodApi(orderCodes) { const result = await api.post('/delivery/cod/submit', { orderCodes }); await Promise.all([reloadOrders(), reloadDelivery()]); return result }
export async function confirmCodApi(id, receivedAmount, diffReason) { const result = await api.post(`/delivery/cod/handovers/${id}/confirm`, { receivedAmount, diffReason }); await Promise.all([reloadOrders(), reloadDelivery()]); return result }
