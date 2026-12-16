import { useEffect } from 'react'
import { api, tokenStore } from '@/lib/api'
import { createStore, ordersStore, reloadOrders, useStore } from '@/modules/orders/store'

export const deliveryStore = createStore({
  shippers: [],
  handovers: [],
  profile: null,
  storeInfo: null,
  stats: null,
  notifications: [],
  loading: false,
  loaded: false,
  error: null,
})

let loadedToken = null
const updateOrder = (order) => ordersStore.set((list) => list.map((o) => (o.id === order.id ? { ...o, ...order } : o)))

export async function reloadDelivery() {
  const token = tokenStore.get()
  if (!token) {
    loadedToken = null
    deliveryStore.set({
      shippers: [],
      handovers: [],
      profile: null,
      storeInfo: null,
      stats: null,
      notifications: [],
      loading: false,
      loaded: false,
      error: null,
    })
    return deliveryStore.get()
  }
  deliveryStore.set((s) => ({ ...s, loading: true, error: null }))
  try {
    let role = null
    try { role = JSON.parse(localStorage.getItem('fm.profile') ?? sessionStorage.getItem('fm.profile') ?? 'null')?.role } catch { /* ignore */ }
    const isShipper = role === 'shipper'
    const [handoverRes, secondaryRes] = await Promise.all([
      api.get('/delivery/cod/handovers'),
      isShipper ? api.get('/delivery/me') : api.get('/delivery/shippers'),
    ])
    const colors = ['#0F766E', '#2563EB', '#EA580C', '#7C3AED']
    const shippers = !isShipper
      ? (secondaryRes?.items?.map((s, i) => ({ ...s, color: colors[i % colors.length], workHours: 'Theo ca' })) ?? [])
      : (secondaryRes?.profile ? [secondaryRes.profile] : [])
    loadedToken = token
    const state = {
      shippers,
      handovers: handoverRes?.items ?? [],
      profile: isShipper ? (secondaryRes?.profile ?? null) : null,
      storeInfo: isShipper ? (secondaryRes?.store ?? null) : null,
      stats: isShipper ? (secondaryRes?.stats ?? null) : null,
      notifications: isShipper ? (secondaryRes?.notifications ?? []) : [],
      loading: false,
      loaded: true,
      error: null,
    }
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
    const token = tokenStore.get()
    if (!token) {
      if (loadedToken || state.loaded) {
        loadedToken = null
        deliveryStore.set({
          shippers: [],
          handovers: [],
          profile: null,
          storeInfo: null,
          stats: null,
          notifications: [],
          loading: false,
          loaded: false,
          error: null,
        })
      }
      return
    }
    if ((!state.loaded || loadedToken !== token) && !state.loading) {
      reloadDelivery().catch(() => {})
    }
  }, [state.loaded, state.loading])
  return state
}

export async function assignOrdersApi(orderCodes, shipperId) {
  const res = await api.post('/delivery/assign', { orderCodes, shipperId: Number(shipperId) })
  res.items.forEach(updateOrder)
  return res.items
}
export async function unassignOrderApi(code) { const order = await api.post(`/delivery/orders/${encodeURIComponent(code)}/unassign`); updateOrder(order); return order }
export async function startDeliveryApi(code) { const order = await api.post(`/delivery/orders/${encodeURIComponent(code)}/start`); updateOrder(order); await reloadDelivery().catch(() => {}); return order }
export async function completeDeliveryApi(code, body) { const order = await api.post(`/delivery/orders/${encodeURIComponent(code)}/complete`, body); updateOrder(order); await reloadDelivery().catch(() => {}); return order }
export async function failDeliveryApi(code, body) { const order = await api.post(`/delivery/orders/${encodeURIComponent(code)}/fail`, body); updateOrder(order); await reloadDelivery().catch(() => {}); return order }
export async function setDutyApi(onDuty) {
  const result = await api.patch('/delivery/duty', { onDuty })
  deliveryStore.set((s) => ({ ...s, profile: s.profile ? { ...s.profile, onDuty: result.onDuty } : s.profile }))
  await Promise.all([reloadOrders(), reloadDelivery()])
  return result
}
export async function submitCodApi(orderCodes) { const result = await api.post('/delivery/cod/submit', { orderCodes }); await Promise.all([reloadOrders(), reloadDelivery()]); return result }
export async function confirmCodApi(id, receivedAmount, diffReason) { const result = await api.post(`/delivery/cod/handovers/${id}/confirm`, { receivedAmount, diffReason }); await Promise.all([reloadOrders(), reloadDelivery()]); return result }
export async function markDeliveryNotificationReadApi(id) {
  await api.patch(`/notifications/${id}/read`)
  deliveryStore.set((s) => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)) }))
}
export async function markAllDeliveryNotificationsReadApi() {
  await api.patch('/notifications/read-all')
  deliveryStore.set((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, isRead: true })) }))
}
