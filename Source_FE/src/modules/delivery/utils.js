import { codAmount } from '@/modules/orders/mocks'

export const areaOf = (address = '') => {
  const seg = (address ?? '').split(',').map((s) => s.trim()).filter(Boolean).pop() || ''
  if (!seg) return '—'
  // Tránh sót dấu ')' lẻ khi tách địa chỉ có cụm "(A, B, C)"
  return (seg.includes('(') ? seg : seg.replace(/\)+$/, '')).trim() || '—'
}
export const slotEnd = (slot = '') => slot.split('–')[1]?.trim() ?? slot

export function codSummary(shipperId, orders, handovers) {
  const mine = orders.filter((o) => Number(o.shipperId) === Number(shipperId) && o.payMethod === 'cod' && o.status !== 'cancelled')
  const due = mine.reduce((sum, order) => sum + codAmount(order), 0)
  const collectedOrders = mine.filter((o) => o.delivery === 'delivered' && o.codCollected)
  const collected = collectedOrders.reduce((sum, order) => sum + codAmount(order), 0)
  const myHandovers = handovers.filter((h) => Number(h.shipperId) === Number(shipperId))
  const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
  const todayHandovers = myHandovers.filter((h) => String(h.confirmedAt ?? h.createdAt).slice(0, 10) === dateKey)
  const confirmedAll = myHandovers.filter((h) => h.status === 'confirmed')
  const confirmedToday = todayHandovers.filter((h) => h.status === 'confirmed')
  const pendingAll = myHandovers.filter((h) => h.status === 'pending')
  const submitted = confirmedToday.reduce((sum, h) => sum + handoverReceived(h, orders), 0)
  const submittedAll = confirmedAll.reduce((sum, h) => sum + handoverReceived(h, orders), 0)
  const pendingHandover = pendingAll.reduce((sum, h) => sum + handoverExpected(h, orders), 0)
  const unsubmittedOrders = collectedOrders.filter((o) => !o.handoverId)
  const unsubmittedAmount = unsubmittedOrders.reduce((sum, o) => sum + codAmount(o), 0)
  const held = unsubmittedAmount + pendingHandover
  return {
    due,
    collected,
    submitted,
    submittedAll,
    pendingHandover,
    held,
    orders: mine,
    collectedOrders,
    unsubmittedOrders,
    handovers: myHandovers,
  }
}

export const handoverExpected = (handover, orders) => handover.expected ?? (handover.orderIds ?? handover.orderCodes ?? []).reduce((sum, id) => sum + codAmount(orders.find((o) => o.id === id) ?? { lines: [] }), 0)
export const handoverReceived = (handover, orders) => handover.received ?? handoverExpected(handover, orders)
