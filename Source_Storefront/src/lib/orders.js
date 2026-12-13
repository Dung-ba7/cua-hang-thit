// Đơn hàng phía khách: đồng bộ với Backend (/api/storefront/orders) và giữ cache localStorage để hiển thị tức thì.
import { useEffect } from 'react'
import { api } from '@/lib/api'
import { refreshCatalog, lineAmount } from '@/lib/catalog'
import { createStore, useStore } from '@/lib/store'
import { nowIso } from '@/lib/clock'
import { normalizePhone } from '@/lib/format'
import { seedOrders } from '@/mocks/customers'

export const ordersStore = createStore({ orders: seedOrders }, { persist: 'fm.shop.orders' })

export const useOrders = () => useStore(ordersStore).orders

function upsertOrder(order) {
  if (!order?.id) return order
  ordersStore.set((s) => {
    const exists = s.orders.some((o) => o.id === order.id)
    const next = exists ? s.orders.map((o) => (o.id === order.id ? { ...o, ...order } : o)) : [order, ...s.orders]
    return { ...s, orders: next }
  })
  return order
}

function upsertManyOrders(list = []) {
  if (!list.length) return
  ordersStore.set((s) => {
    const byId = new Map(list.map((o) => [o.id, o]))
    const updated = s.orders.map((o) => (byId.has(o.id) ? { ...o, ...byId.get(o.id) } : o))
    const existingIds = new Set(updated.map((o) => o.id))
    const added = list.filter((o) => !existingIds.has(o.id))
    return { ...s, orders: [...added, ...updated] }
  })
}

/** Tổng tiền hàng của đơn */
export const orderSubtotal = (o) =>
  typeof o?.subtotal === 'number'
    ? o.subtotal
    : (o?.lines ?? []).reduce((s, l) => s + (typeof l.lineTotal === 'number' ? l.lineTotal : lineAmount(l)), 0)

/** Khách phải trả = hàng + phí giao − giảm giá */
export const orderTotal = (o) =>
  typeof o?.total === 'number' ? o.total : Math.max(0, orderSubtotal(o) + (o?.fee ?? 0) - (o?.discount ?? 0))

export const getOrder = (id) => ordersStore.get().orders.find((o) => o.id === id)

/** Tra cứu đơn cục bộ */
export const findOrder = (id, phone) => {
  const o = getOrder(String(id ?? '').trim().toUpperCase())
  return o && normalizePhone(o.customer.phone) === normalizePhone(phone) ? o : null
}

/** Tra cứu đơn qua Backend (fallback sang cache cục bộ cho đơn mẫu cũ) */
export async function lookupOrderApi(code, phone) {
  const normCode = String(code ?? '').trim().toUpperCase()
  const normPhone = normalizePhone(phone)
  try {
    const order = await api.get(`/storefront/orders/${encodeURIComponent(normCode)}?phone=${encodeURIComponent(normPhone)}`)
    return upsertOrder(order)
  } catch (err) {
    if (err?.status === 404) {
      return findOrder(normCode, normPhone)
    }
    throw err
  }
}

/** Tải chi tiết một đơn từ Backend (ví dụ tại trang Đặt hàng thành công) */
export async function fetchOrderByCode(code) {
  const normCode = String(code ?? '').trim().toUpperCase()
  if (!normCode) return null
  try {
    const order = await api.get(`/storefront/orders/${encodeURIComponent(normCode)}`)
    return upsertOrder(order)
  } catch {
    return getOrder(normCode) ?? null
  }
}

/** Hook tự động đồng bộ danh sách đơn của SĐT khách đang đăng nhập từ Backend */
export function useSyncCustomerOrders(phone) {
  useEffect(() => {
    const clean = normalizePhone(phone)
    if (!/^0\d{9}$/.test(clean)) return
    let cancelled = false
    api
      .get(`/storefront/orders?phone=${encodeURIComponent(clean)}`)
      .then((res) => {
        if (!cancelled && Array.isArray(res?.items)) upsertManyOrders(res.items)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [phone])
}

/** Đơn của một SĐT, mới nhất trước */
export const ordersOf = (orders, phone) =>
  orders.filter((o) => normalizePhone(o.customer.phone) === normalizePhone(phone)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

/** Đặt đơn hàng thật xuống SQL Server qua POST /api/storefront/orders (sp_Order_Place) */
export async function placeStorefrontOrder(payload) {
  const created = await api.post('/storefront/orders', payload)
  upsertOrder(created)
  // Làm mới tồn kho Storefront ngay sau khi sp_Order_Place trừ kho FEFO
  refreshCatalog().catch(() => {})
  return created
}

/** Khách tự hủy — chỉ khi đơn còn 'new' (chưa xác nhận) */
export const canCancel = (o) => o?.status === 'new'

export async function cancelOrder(id, reason = 'Khách hủy', note = null) {
  const cur = getOrder(id)
  if (cur && !cur.orderId && id.startsWith('DH-')) {
    // Đơn mẫu cũ trong localStorage
    ordersStore.set((s) => ({
      ...s,
      orders: s.orders.map((o) =>
        o.id === id && canCancel(o)
          ? { ...o, status: 'cancelled', cancelReason: reason, payment: o.payment === 'paid' ? 'refunded' : o.payment, history: [...(o.history ?? []), { at: nowIso(), title: 'Đã hủy đơn', description: reason }] }
          : o,
      ),
    }))
    return getOrder(id)
  }
  const updated = await api.post(`/storefront/orders/${encodeURIComponent(id)}/cancel`, {
    phone: cur?.customer?.phone ?? '',
    reason,
    note,
  })
  upsertOrder(updated)
  refreshCatalog().catch(() => {})
  return updated
}

/** Mô phỏng: khách báo đã chuyển khoản / thanh toán ví → đơn ghi nhận đã thanh toán */
export function markPaid(id, method = 'VietQR') {
  ordersStore.set((s) => ({
    ...s,
    orders: s.orders.map((o) => (o.id === id && o.payment === 'unpaid' ? { ...o, payment: 'paid', history: [...(o.history ?? []), { at: nowIso(), title: `Đã thanh toán ${method}` }] } : o)),
  }))
}
