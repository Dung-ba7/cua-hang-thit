// Mock riêng của module giao hàng — dựa trên @/mocks/data và kho đơn dùng chung của module orders.
import { staff } from '@/mocks/data'
import { createStore, useStore } from '@/modules/orders/store'
import { codAmount, POLICY } from '@/modules/orders/mocks'

export const ME = 'u6' // shipper đang đăng nhập app (Võ Minh Tuấn)

const SHIPPER_EXTRA = {
  u6: { vehicle: 'Honda Wave · 59X2-123.45', shift: 'Ca ngày 07:00 – 19:00', checkIn: '2026-12-03T07:02:00', zone: 'Q.3 Bắc', color: '#1570EF', onShift: true, capacity: 8 },
  u7: { vehicle: 'Yamaha Sirius · 59K1-678.90', shift: 'Ca ngày 06:00 – 18:00', checkIn: '2026-12-03T05:55:00', zone: 'Q.3 Nam · Q.1', color: '#0E9F6E', onShift: true, capacity: 8 },
}
export const shippers = [
  ...staff.filter((s) => s.role === 'shipper').map((s) => ({ ...s, ...SHIPPER_EXTRA[s.id] })),
  { id: 'sx1', name: 'Lý Văn Đạt', phone: '0938 456 120', role: 'shipper', vehicle: 'Honda Vision · 59H1-246.80', shift: 'Ca chiều 13:00 – 21:00', zone: 'Q.3 · Bình Thạnh', color: '#DC6803', onShift: false, capacity: 6 },
]
export const shipperOf = (id) => shippers.find((s) => s.id === id)

/** Khu vực lấy từ phần cuối địa chỉ */
export const areaOf = (address = '') => address.split(',').map((s) => s.trim()).pop() || '—'
export const inZone = (o) => (o.distanceKm ?? 0) <= POLICY.serviceRadiusKm

/** Giờ kết thúc khung giờ ("14:00 – 15:00" → Date hôm nay 15:00) */
export const slotEnd = (slot) => {
  const end = slot?.split('–')[1]?.trim()
  return end ? new Date(`2026-12-03T${end}:00`) : null
}

// Biên bản bàn giao COD
const seedHandovers = [
  { id: 'BG-0011', shipperId: 'u7', createdAt: '2026-12-02T18:55:00', confirmedAt: '2026-12-02T19:10:00', orderIds: ['DH-24120218', 'DH-24120221', 'DH-24120224'], expected: 1845000, received: 1845000, receivedBy: 'Phạm Thị Lan', shiftId: 'CA-1202-02', status: 'confirmed' },
  { id: 'BG-0012', shipperId: 'u6', createdAt: '2026-12-02T19:20:00', confirmedAt: '2026-12-02T19:30:00', orderIds: ['DH-24120219', 'DH-24120220', 'DH-24120222', 'DH-24120225'], expected: 2120000, received: 2100000, receivedBy: 'Phạm Thị Lan', shiftId: 'CA-1202-02', status: 'confirmed', note: 'Thiếu 20.000 ₫ — shipper bù ngày 03/12' },
  { id: 'BG-0013', shipperId: 'u6', createdAt: '2026-12-03T08:45:00', confirmedAt: '2026-12-03T08:50:00', orderIds: ['DH-24120305'], expected: null, received: null, receivedBy: 'Phạm Thị Lan', shiftId: 'CA-1203-01', status: 'confirmed' },
]

export const handoversStore = createStore(seedHandovers)
export const useHandovers = () => useStore(handoversStore)
export const addHandover = (h) => handoversStore.set((l) => [h, ...l])
export const updateHandover = (id, patch) => handoversStore.set((l) => l.map((h) => (h.id === id ? { ...h, ...patch } : h)))
export const nextHandoverId = () => {
  const n = Math.max(...handoversStore.get().map((h) => Number(h.id.slice(3))))
  return `BG-${String(n + 1).padStart(4, '0')}`
}

/** Tổng hợp COD của một shipper trong ngày */
export function codSummary(shipperId, orders, handovers) {
  const mine = orders.filter((o) => o.shipperId === shipperId && o.payMethod === 'cod' && !['cancelled'].includes(o.status))
  const due = mine.reduce((s, o) => s + codAmount(o), 0)
  const collectedOrders = mine.filter((o) => o.delivery === 'delivered' && o.codCollected)
  const collected = collectedOrders.reduce((s, o) => s + codAmount(o), 0)
  const today = handovers.filter((h) => h.shipperId === shipperId && h.createdAt.startsWith('2026-12-03'))
  const submitted = today.filter((h) => h.status === 'confirmed').reduce((s, h) => s + handoverReceived(h, orders), 0)
  const pendingHandover = today.filter((h) => h.status === 'pending').reduce((s, h) => s + handoverExpected(h, orders), 0)
  const unsubmittedOrders = collectedOrders.filter((o) => !o.handoverId || today.find((h) => h.id === o.handoverId)?.status === 'pending')
  return { due, collected, submitted, pendingHandover, held: Math.max(0, collected - submitted), orders: mine, collectedOrders, unsubmittedOrders, handovers: today }
}

export const handoverExpected = (h, orders) => h.expected ?? h.orderIds.reduce((s, id) => s + codAmount(orders.find((o) => o.id === id) ?? { lines: [] }), 0)
export const handoverReceived = (h, orders) => h.received ?? handoverExpected(h, orders)
