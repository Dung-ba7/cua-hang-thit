// Đơn hàng phía khách: đồng bộ với Backend (/api/storefront/orders) và giữ cache localStorage để hiển thị tức thì.
import { useEffect } from 'react'
import { api } from '@/lib/api'
import { refreshCatalog, lineAmount, lineLabel } from '@/lib/catalog'
import { createStore, useStore } from '@/lib/store'
import { nowIso } from '@/lib/clock'
import { normalizePhone } from '@/lib/format'
import { seedOrders } from '@/mocks/customers'
import { products } from '@/mocks/catalog'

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

/** Ưu tiên ảnh chụp lúc đặt; bản lưu cũ của đơn mẫu chưa có đơn giá. */
export function orderLineAmount(line, orderId) {
  if (typeof line.lineTotal === 'number') return line.lineTotal
  if (typeof line.unitPrice === 'number') return line.unitPrice * (line.qty ?? 1)
  const seedLine = seedOrders.find((o) => o.id === orderId)?.lines.find((l) =>
    l.productId === line.productId && l.optionId === line.optionId && l.deal?.pct === line.deal?.pct,
  )
  return seedLine ? seedLine.unitPrice * (line.qty ?? 1) : lineAmount(line)
}

export const orderLineLabel = (line) => line.label || (line.productName
  ? [line.productName, line.optionLabel, line.prep].filter(Boolean).join(' · ')
  : lineLabel(line))

/** Tổng tiền hàng của đơn */
export const orderSubtotal = (o) =>
  typeof o?.subtotal === 'number'
    ? o.subtotal
    : (o?.lines ?? []).reduce((s, l) => s + orderLineAmount(l, o.id), 0)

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
    const res = await api.get(`/storefront/orders/${encodeURIComponent(normCode)}`)
    if (res?.order?.orderCode) {
      upsertServerOrder(res.order)
      return getOrder(normCode) ?? null
    }
    return upsertOrder(res)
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

/**
 * Đồng bộ đơn hàng trả về từ Source_BE (Checkout / OrderSuccess / PayOS) vào ordersStore cục bộ.
 */
export function upsertServerOrder(srv) {
  if (!srv?.orderCode) return
  const history = [{ at: srv.createdAt, title: 'Đặt hàng thành công' }]
  const paidTx = srv.payments?.find((p) => p.status === 'success')
  if (paidTx) history.push({ at: paidTx.createdAt, title: 'Đã thanh toán VietQR', description: paidTx.gatewayRef || undefined })
  if (srv.confirmedAt) history.push({ at: srv.confirmedAt, title: 'Cửa hàng đã xác nhận' })
  if (srv.completedAt) history.push({ at: srv.completedAt, title: 'Đã nhận hàng' })
  if (srv.cancelledAt) history.push({ at: srv.cancelledAt, title: 'Đã hủy đơn', description: srv.cancelReason || undefined })

  const mapped = {
    id: srv.orderCode,
    orderId: srv.id,
    createdAt: srv.createdAt,
    customer: { name: srv.receiverName, phone: normalizePhone(srv.receiverPhone) },
    fulfillment: srv.fulfillment,
    address: srv.addressText ?? undefined,
    zoneId: srv.zoneId ?? undefined,
    date: srv.slotDate,
    slot: srv.slotLabel,
    payMethod: srv.paymentMethod,
    payment: srv.paymentStatus,
    status: srv.status,
    subtotal: srv.subtotal,
    fee: srv.shippingFee,
    discount: srv.discount,
    total: srv.total,
    promo: srv.couponCode ?? undefined,
    note: srv.customerNote ?? undefined,
    cancelReason: srv.cancelReason ?? undefined,
    serverSynced: true,
    lines: (srv.lines ?? []).map((it) => {
      const mockProd = products.find((p) => p.sku === it.sku)
      return {
        productId: mockProd?.id ?? String(it.productId),
        sku: it.sku,
        productName: it.productName,
        optionId: it.grams ? String(it.grams) : undefined,
        optionLabel: it.optionLabel,
        qty: it.qty,
        prep: it.prepNote || undefined,
        deal: it.dealPct ? { pct: it.dealPct } : undefined,
        unitPrice: it.unitPrice,
        lineTotal: it.lineTotal,
        label: it.label,
      }
    }),
    history,
  }

  ordersStore.set((s) => {
    const exists = s.orders.some((o) => o.id === mapped.id)
    return {
      ...s,
      orders: exists ? s.orders.map((o) => (o.id === mapped.id ? { ...o, ...mapped } : o)) : [mapped, ...s.orders],
    }
  })
}
