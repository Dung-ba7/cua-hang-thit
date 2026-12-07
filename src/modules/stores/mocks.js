// Mock riêng của module cửa hàng — dựng từ @/mocks/data.
import { staff, store as baseStore } from '@/mocks/data'

export const STORE_STATUS = {
  active: { label: 'Đang hoạt động', tone: 'fresh' },
  setup: { label: 'Đang thiết lập', tone: 'warning' },
  paused: { label: 'Tạm ngưng', tone: 'neutral' },
}

export const WEEKDAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']

const hours = (open, close, sunday = [open, close]) =>
  WEEKDAYS.map((d, i) => ({ day: d, open: true, from: i === 6 ? sunday[0] : open, to: i === 6 ? sunday[1] : close }))

// Hệ thống dùng cho MỘT cửa hàng.
export const STORE = { ...baseStore, staffCount: staff.filter((u) => u.status === 'active').length }
/** Giữ dạng mảng 1 phần tử cho các module cũ còn import (vd. system) */
export const STORES = [STORE]

const CFG = {
  email: 'q3@freshmeat.vn',
  taxCode: '0316 551 228-001',
  lat: 10.7769,
  lng: 106.6889,
  weekly: hours('06:00', '20:00', ['06:30', '18:00']),
  zoneMode: 'radius',
  zones: [
    { id: 'z1', name: 'Vùng 1 — nội quận', type: 'radius', from: 0, to: 2, areas: 'P.6, P.7, P.9, P.Võ Thị Sáu', fee: 15000, minOrder: 150000, freeShip: 400000, eta: 30, active: true },
    { id: 'z2', name: 'Vùng 2 — lân cận', type: 'radius', from: 2, to: 4, areas: 'Q.1, Q.10, Phú Nhuận', fee: 25000, minOrder: 250000, freeShip: 600000, eta: 45, active: true },
    { id: 'z3', name: 'Vùng 3 — mở rộng', type: 'radius', from: 4, to: 6, areas: 'Q.5, Tân Bình, Bình Thạnh', fee: 35000, minOrder: 400000, freeShip: 1000000, eta: 60, active: false },
  ],
  cutoff: { sameDayUntil: '15:00', leadMinutes: 90, maxDaysAhead: 3, prepMinutes: 45 },
  deliverySlots: [
    { id: 'd1', from: '08:00', to: '09:00', capacity: 8, booked: 6 },
    { id: 'd2', from: '09:00', to: '10:00', capacity: 8, booked: 3 },
    { id: 'd3', from: '10:00', to: '11:00', capacity: 10, booked: 9 },
    { id: 'd4', from: '11:00', to: '12:00', capacity: 10, booked: 4 },
    { id: 'd5', from: '16:00', to: '17:00', capacity: 10, booked: 5 },
    { id: 'd6', from: '17:00', to: '18:00', capacity: 12, booked: 12 },
    { id: 'd7', from: '18:00', to: '19:00', capacity: 10, booked: 7 },
  ],
  pickupSlots: [
    { id: 'p1', from: '07:00', to: '09:00', capacity: 15, booked: 4 },
    { id: 'p2', from: '11:00', to: '13:00', capacity: 15, booked: 6 },
    { id: 'p3', from: '16:00', to: '19:00', capacity: 20, booked: 11 },
  ],
  counters: [
    { id: 'c1', name: 'Quầy 1', type: 'POS', staff: ['u3'], status: 'open', device: 'iPad Air · POS v2.4' },
    { id: 'c2', name: 'Quầy 2', type: 'POS', staff: ['u4'], status: 'idle', device: 'Android tablet · POS v2.4' },
    { id: 'c3', name: 'Bàn sơ chế', type: 'Sơ chế / đóng gói', staff: ['u3', 'u4'], status: 'open', device: 'Máy tính bàn' },
  ],
  devices: [
    { id: 'dv1', kind: 'scale', name: 'Cân điện tử CAS PR-II', counter: 'c1', conn: 'USB-Serial', address: 'COM3', status: 'online' },
    { id: 'dv2', kind: 'scale', name: 'Cân điện tử Yaohua XK3190', counter: 'c2', conn: 'RS232', address: 'COM4', status: 'online' },
    { id: 'dv3', kind: 'receipt', name: 'Máy in hóa đơn Xprinter XP-80', counter: 'c1', conn: 'LAN', address: '192.168.1.51', status: 'online' },
    { id: 'dv4', kind: 'receipt', name: 'Máy in hóa đơn Epson TM-T82', counter: 'c2', conn: 'USB', address: 'USB001', status: 'offline' },
    { id: 'dv5', kind: 'label', name: 'Máy in tem Zebra ZD230', counter: 'c3', conn: 'LAN', address: '192.168.1.60', status: 'online' },
    { id: 'dv6', kind: 'label', name: 'Máy in tem Xprinter XP-365B', counter: 'c1', conn: 'Bluetooth', address: 'XP-365B-7A21', status: 'warning', note: 'Sắp hết giấy tem' },
  ],
  policy: {
    weightPct: 5,
    weightGram: 30,
    autoAccept: 'within',
    overAction: 'ask',
    chargeOver: false,
    returnHours: 24,
    returnConditions: 'Nhận đổi/trả trong 24 giờ khi sản phẩm có dấu hiệu không đạt chất lượng (mùi, màu, nhớt), còn tem QR và được bảo quản đúng hướng dẫn. Không đổi trả hàng đã chế biến.',
    returnRefund: 'refund_or_exchange',
    cancelFreeMinutes: 60,
    cancelAfterPrepFeePct: 20,
    cancelAfterDispatch: 'not_allowed',
    shiftAutoOk: 20000,
  },
}

/** Cấu hình của cửa hàng (bản sao để chỉnh sửa). Tham số id giữ cho tương thích, luôn trả cấu hình cửa hàng duy nhất. */
// eslint-disable-next-line no-unused-vars
export const configOf = (_id) => structuredClone(CFG)

export const DEVICE_KIND = {
  scale: { label: 'Cân điện tử' },
  receipt: { label: 'Máy in hóa đơn' },
  label: { label: 'Máy in tem' },
}
export const DEVICE_STATUS = {
  online: { label: 'Đã kết nối', tone: 'fresh' },
  offline: { label: 'Mất kết nối', tone: 'danger' },
  warning: { label: 'Cần chú ý', tone: 'warning' },
}
