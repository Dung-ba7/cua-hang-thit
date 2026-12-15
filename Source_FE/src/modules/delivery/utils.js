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
  const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
  const today = handovers.filter((h) => Number(h.shipperId) === Number(shipperId) && String(h.createdAt).slice(0, 10) === dateKey)
  const submitted = today.filter((h) => h.status === 'confirmed').reduce((sum, h) => sum + handoverReceived(h, orders), 0)
  const pendingHandover = today.filter((h) => h.status === 'pending').reduce((sum, h) => sum + handoverExpected(h, orders), 0)
  const unsubmittedOrders = collectedOrders.filter((o) => !o.handoverId)
  return { due, collected, submitted, pendingHandover, held: Math.max(0, collected - submitted), orders: mine, collectedOrders, unsubmittedOrders, handovers: today }
}

export const handoverExpected = (handover, orders) => handover.expected ?? (handover.orderIds ?? handover.orderCodes ?? []).reduce((sum, id) => sum + codAmount(orders.find((o) => o.id === id) ?? { lines: [] }), 0)
export const handoverReceived = (handover, orders) => handover.received ?? handoverExpected(handover, orders)
