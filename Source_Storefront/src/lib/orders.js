// Đơn hàng phía khách (mock, lưu localStorage). Đơn mẫu cùng dữ liệu back-office; đơn đặt trong trình duyệt có `local: true`.
import { createStore, useStore } from '@/lib/store'
import { nowIso, todayIso } from '@/lib/clock'
import { normalizePhone } from '@/lib/format'
import { seedOrders } from '@/mocks/customers'
import { lineAmount } from '@/lib/catalog'
import { products } from '@/mocks/catalog'

export const ordersStore = createStore({ orders: seedOrders }, { persist: 'fm.shop.orders' })

export const useOrders = () => useStore(ordersStore).orders

/** Tổng tiền hàng của đơn */
export const orderSubtotal = (o) => (typeof o.subtotal === 'number' ? o.subtotal : o.lines.reduce((s, l) => s + lineAmount(l), 0))
/** Khách phải trả = hàng + phí giao − giảm giá */
export const orderTotal = (o) => (typeof o.total === 'number' ? o.total : Math.max(0, orderSubtotal(o) + (o.fee ?? 0) - (o.discount ?? 0)))

export const getOrder = (id) => ordersStore.get().orders.find((o) => o.id === id)
/** Tra cứu đơn: mã đơn + SĐT phải khớp */
export const findOrder = (id, phone) => {
  const o = getOrder(String(id ?? '').trim().toUpperCase())
  return o && normalizePhone(o.customer.phone) === normalizePhone(phone) ? o : null
}
/** Đơn của một SĐT, mới nhất trước */
export const ordersOf = (orders, phone) =>
  orders.filter((o) => normalizePhone(o.customer.phone) === normalizePhone(phone)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

/**
 * Mã đơn mới cùng dạng dữ liệu mẫu back-office: 'DH-24' + mmdd + số thứ tự (vd DH-24120341).
 * Đơn web đánh số từ 41 để không trùng đơn back-office tạo trong demo (bắt đầu từ 26).
 */
const nextId = (orders) => {
  const d = todayIso()
  const prefix = `DH-24${d.slice(5, 7)}${d.slice(8, 10)}`
  const nums = orders.filter((o) => o.id.startsWith(prefix)).map((o) => Number(o.id.slice(prefix.length)))
  return `${prefix}${String(Math.max(40, ...nums) + 1).padStart(2, '0')}`
}

/**
 * Tạo đơn. draft = { customer: { name, phone }, fulfillment, address?, zoneId?, date, slot, payMethod, lines, fee, discount, promo?, note? }
 * Trả về mã đơn. Đơn mới ở trạng thái 'new' (chờ cửa hàng xác nhận).
 */
export function placeOrder(draft) {
  const at = nowIso()
  let id
  ordersStore.set((s) => {
    id = nextId(s.orders)
    const payment = draft.payMethod === 'cod' ? 'cod_pending' : 'unpaid'
    const order = { ...draft, id, createdAt: at, status: 'new', payment, local: true, history: [{ at, title: 'Đặt hàng thành công' }] }
    return { ...s, orders: [order, ...s.orders] }
  })
  return id
}

/** Khách tự hủy — chỉ khi đơn còn 'new' (chưa xác nhận) */
export const canCancel = (o) => o?.status === 'new'
export function cancelOrder(id, reason = 'Khách hủy') {
  ordersStore.set((s) => ({
    ...s,
    orders: s.orders.map((o) =>
      o.id === id && canCancel(o)
        ? { ...o, status: 'cancelled', cancelReason: reason, payment: o.payment === 'paid' ? 'refunded' : o.payment, history: [...o.history, { at: nowIso(), title: 'Đã hủy đơn', description: reason }] }
        : o,
    ),
  }))
}

/** Mô phỏng: khách báo đã chuyển khoản / thanh toán ví → đơn ghi nhận đã thanh toán */
export function markPaid(id, method = 'VietQR') {
  ordersStore.set((s) => ({
    ...s,
    orders: s.orders.map((o) => (o.id === id && o.payment === 'unpaid' ? { ...o, payment: 'paid', history: [...o.history, { at: nowIso(), title: `Đã thanh toán ${method}` }] } : o)),
  }))
}

/**
 * Đồng bộ đơn hàng trả về từ Source_BE vào ordersStore cục bộ để các màn TrackOrder / OrderDetail / Account
 * (khi chưa làm BE riêng) vẫn tra cứu và hiển thị khớp 100% đơn vừa đặt trong SQL Server.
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
