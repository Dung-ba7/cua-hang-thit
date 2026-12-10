// Đơn hàng phía khách (mock, lưu localStorage). Đơn mẫu cùng dữ liệu back-office; đơn đặt trong trình duyệt có `local: true`.
import { createStore, useStore } from '@/lib/store'
import { nowIso, todayIso } from '@/lib/clock'
import { normalizePhone } from '@/lib/format'
import { seedOrders } from '@/mocks/customers'
import { lineAmount, unitPrice, lineLabel } from '@/lib/catalog'

export const ordersStore = createStore({ orders: seedOrders }, { persist: 'fm.shop.orders' })

export const useOrders = () => useStore(ordersStore).orders

/** Tổng tiền hàng của đơn */
export const orderSubtotal = (o) => o.lines.reduce((s, l) => s + lineAmount(l), 0)
/** Khách phải trả = hàng + phí giao − giảm giá */
export const orderTotal = (o) => Math.max(0, orderSubtotal(o) + (o.fee ?? 0) - (o.discount ?? 0))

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
    const lines = draft.lines.map((line) => ({ ...line, unitPriceSnapshot: unitPrice(line), labelSnapshot: lineLabel(line) }))
    const order = { ...draft, lines, id, createdAt: at, status: 'new', payment, local: true, history: [{ at, title: 'Đặt hàng thành công' }] }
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
