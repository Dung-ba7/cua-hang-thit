import { useEffect } from 'react'
import { api, tokenStore } from '@/lib/api'
import { createStore, useStore } from '@/modules/orders/store'

export const notificationsStore = createStore({ items: [], unreadCount: 0, loading: false, loaded: false, error: null })
export async function reloadNotifications() {
  if (!tokenStore.get()) return notificationsStore.get()
  notificationsStore.set((s) => ({ ...s, loading: true, error: null }))
  try {
    const res = await api.get('/notifications')
    const next = { items: res.items ?? [], unreadCount: Number(res.unreadCount || 0), loading: false, loaded: true, error: null }
    notificationsStore.set(next)
    return next
  } catch (err) {
    notificationsStore.set((s) => ({ ...s, loading: false, loaded: true, error: err?.message || 'Không tải được thông báo' }))
    throw err
  }
}
export function useNotifications() {
  const state = useStore(notificationsStore)
  useEffect(() => {
    if (!state.loaded && !state.loading && tokenStore.get()) reloadNotifications().catch(() => {})
  }, [state.loaded, state.loading])
  return state
}
export async function markNotificationRead(id) { const res = await api.patch(`/notifications/${id}/read`); notificationsStore.set((s) => ({ ...s, ...res })); return res }
export async function markAllNotificationsRead() { const res = await api.patch('/notifications/read-all'); notificationsStore.set((s) => ({ ...s, ...res })); return res }
