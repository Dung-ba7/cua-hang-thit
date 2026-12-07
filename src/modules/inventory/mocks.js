// Mock riêng module Kho & sơ chế — dẫn xuất từ @/mocks/data.
import { lots as baseLots, orders, productOf, staffOf, supplierOf } from '@/mocks/data'

export const LOCATIONS = ['Kho mát A1', 'Kho mát A2', 'Kho mát A3', 'Kho mát B1', 'Kho đông C1', 'Tủ trưng bày 1', 'Tủ trưng bày 2', 'Khu cách ly']

export const STORAGE_OPTIONS = [
  { value: 'chilled', label: 'Mát 0–4°C' },
  { value: 'frozen', label: 'Đông lạnh' },
  { value: 'ambient', label: 'Thường' },
]

/** Trạng thái lô không được bán / không được dùng làm đầu vào */
export const BLOCKED = ['expired', 'locked', 'recalled', 'quarantine']
export const BLOCK_REASON = {
  expired: 'Lô đã hết hạn',
  locked: 'Lô đang bị khóa',
  recalled: 'Lô đang thu hồi',
  quarantine: 'Lô đang cách ly',
}

// Lô con bổ sung (lịch sử sơ chế các ngày trước) để minh họa phả hệ nhiều cấp.
const extraLots = [
  { id: 'SC-1202-03', productId: 'p14', supplierId: null, receivedAt: '2026-12-02', producedAt: '2026-12-02', expiry: '2026-12-03', qty: 4, reserved: 0, location: 'Tủ trưng bày 2', storage: 'chilled', status: 'near_expiry', parent: ['L-1202-01'], unitCount: true },
  { id: 'SC-1201-02', productId: 'p04', supplierId: null, receivedAt: '2026-12-01', producedAt: '2026-12-01', expiry: '2026-12-02', qty: 0, reserved: 0, location: 'Khu cách ly', storage: 'chilled', status: 'recalled', parent: ['L-1201-07'], unitCount: true },
]

export const allLots = [...baseLots, ...extraLots]
export const findLot = (id) => allLots.find((l) => l.id === id)
export const childrenOf = (id) => allLots.filter((l) => l.parent?.includes(id))

const UNIT_NAMES = { tray: 'khay', pack: 'gói', portion: 'phần', kg: 'kg' }
export const unitName = (unit) => UNIT_NAMES[unit] ?? ''

/** Số lượng hiển thị của lô: lô đếm theo đơn vị → "24 gói", lô theo cân → gram */
export const isCountLot = (lot) => !!lot?.unitCount

/** Giá trị vốn của một lượng thuộc lô */
export const valueOf = (lot, amount = lot.qty) => {
  const p = productOf(lot.productId)
  if (!p) return 0
  return isCountLot(lot) ? amount * p.cost : Math.round((amount / 1000) * p.cost)
}

export const available = (lot) => (BLOCKED.includes(lot.status) ? 0 : Math.max(0, lot.qty - lot.reserved))

// ---------- Mẻ sơ chế ----------
// inputs: [{ lotId, qty (g) }], outputs: [{ lotId, productId, count, weight (g) }], byproducts: [{ name, weight, handling }]
export const processingBatches = [
  { id: 'PB-1203-03', createdAt: '2026-12-03T06:20:00', staffId: 'u3', note: 'Ướp sườn ram theo công thức chuẩn', inputs: [{ lotId: 'L-1203-02', qty: 6000 }], outputs: [{ lotId: 'SC-1203-03', productId: 'p15', count: 16, weight: 5600 }], byproducts: [{ name: 'Xương vụn', weight: 180, handling: 'Hủy' }] },
  { id: 'PB-1203-02', createdAt: '2026-12-03T05:50:00', staffId: 'u4', note: '', inputs: [{ lotId: 'L-1202-01', qty: 8200 }], outputs: [{ lotId: 'SC-1203-02', productId: 'p14', count: 30, weight: 7500 }], byproducts: [{ name: 'Gân & mỡ bò', weight: 420, handling: 'Bán phụ phẩm' }] },
  { id: 'PB-1203-01', createdAt: '2026-12-03T05:30:00', staffId: 'u3', note: 'Xay trộn 2 lô ba chỉ, ưu tiên lô gần hạn', inputs: [{ lotId: 'L-1202-04', qty: 3200 }, { lotId: 'L-1203-01', qty: 4500 }], outputs: [{ lotId: 'SC-1203-01', productId: 'p04', count: 24, weight: 7200 }], byproducts: [{ name: 'Mỡ vụn', weight: 220, handling: 'Bán phụ phẩm' }] },
  { id: 'PB-1202-05', createdAt: '2026-12-02T15:00:00', staffId: 'u4', note: 'Thái lát lẩu ca chiều', inputs: [{ lotId: 'L-1202-01', qty: 1100 }], outputs: [{ lotId: 'SC-1202-03', productId: 'p14', count: 4, weight: 1000 }], byproducts: [] },
  { id: 'PB-1201-02', createdAt: '2026-12-01T16:00:00', staffId: 'u3', note: '', inputs: [{ lotId: 'L-1201-07', qty: 1500 }], outputs: [{ lotId: 'SC-1201-02', productId: 'p04', count: 4, weight: 1200 }], byproducts: [{ name: 'Mỡ vụn', weight: 150, handling: 'Bán phụ phẩm' }] },
]

export const batchTotals = (b) => {
  const input = b.inputs.reduce((s, i) => s + (Number(i.qty) || 0), 0)
  const output = b.outputs.reduce((s, o) => s + (Number(o.weight) || 0), 0)
  const byproduct = b.byproducts.reduce((s, o) => s + (Number(o.weight) || 0), 0)
  const loss = Math.max(0, input - output - byproduct)
  return { input, output, byproduct, loss, lossPct: input ? (loss / input) * 100 : 0, yieldPct: input ? (output / input) * 100 : 0 }
}

/** Mẻ đã tạo ra lô này (nếu là lô con) */
export const batchProducing = (lotId) => processingBatches.find((b) => b.outputs.some((o) => o.lotId === lotId))

// ---------- Hao hụt & hủy ----------
export const WASTE_REASONS = ['Hết hạn sử dụng', 'Hư hỏng / biến chất', 'Hao hụt sơ chế', 'Bao bì rách / rò rỉ', 'Thu hồi lô', 'Rơi vỡ / nhiễm bẩn', 'Mất nhiệt độ bảo quản']
export const WASTE_METHODS = ['Tiêu hủy', 'Chuyển thức ăn chăn nuôi', 'Bán phụ phẩm']
export const WASTE_STATUS = {
  pending: { label: 'Chờ duyệt', tone: 'warning' },
  approved: { label: 'Đã duyệt', tone: 'fresh' },
  rejected: { label: 'Từ chối', tone: 'neutral' },
}

export const wasteLogs = [
  { id: 'HH-1203-02', createdAt: '2026-12-03T08:05:00', lotId: 'SC-1202-03', qty: 2, reason: 'Hết hạn sử dụng', method: 'Tiêu hủy', staffId: 'u3', status: 'pending', note: 'Khay lẩu sơ chế hôm qua, hết hạn hôm nay' },
  { id: 'HH-1203-01', createdAt: '2026-12-03T07:10:00', lotId: 'L-1130-03', qty: 1200, reason: 'Hết hạn sử dụng', method: 'Tiêu hủy', staffId: 'u2', status: 'pending', note: 'Hết hạn 02/12, đã tách khỏi kệ bán' },
  { id: 'HH-1202-03', createdAt: '2026-12-02T19:30:00', lotId: 'L-1202-06', qty: 350, reason: 'Hư hỏng / biến chất', method: 'Tiêu hủy', staffId: 'u4', status: 'approved', approvedBy: 'u1', note: 'Đổi màu mép miếng' },
  { id: 'HH-1202-02', createdAt: '2026-12-02T15:40:00', lotId: 'L-1202-01', qty: 100, reason: 'Hao hụt sơ chế', method: 'Tiêu hủy', staffId: 'u4', status: 'approved', approvedBy: 'u1', note: 'Mẻ PB-1202-05 vượt ngưỡng 8%' },
  { id: 'HH-1202-01', createdAt: '2026-12-02T09:15:00', lotId: 'L-1120-02', qty: 1, reason: 'Bao bì rách / rò rỉ', method: 'Tiêu hủy', staffId: 'u3', status: 'approved', approvedBy: 'u1', note: '' },
  { id: 'HH-1201-03', createdAt: '2026-12-01T20:00:00', lotId: 'L-1201-07', qty: 400, reason: 'Thu hồi lô', method: 'Tiêu hủy', staffId: 'u2', status: 'approved', approvedBy: 'u1', note: 'Theo thông báo thu hồi của NCC' },
  { id: 'HH-1130-02', createdAt: '2026-11-30T18:20:00', lotId: 'L-1202-01', qty: 180, reason: 'Rơi vỡ / nhiễm bẩn', method: 'Tiêu hủy', staffId: 'u4', status: 'rejected', note: 'Ghi nhầm lô' },
]

// ---------- Lịch sử xuất nhập của lô ----------
export const MOVE_TYPES = {
  receive: { label: 'Nhập kho', tone: 'fresh' },
  process_in: { label: 'Nhập từ sơ chế', tone: 'fresh' },
  sale: { label: 'Xuất bán', tone: 'info' },
  process_out: { label: 'Xuất sơ chế', tone: 'warning' },
  waste: { label: 'Hủy / hao hụt', tone: 'danger' },
  adjust: { label: 'Điều chỉnh', tone: 'warning' },
  relocate: { label: 'Chuyển vị trí', tone: 'info' },
  lock: { label: 'Khóa / thu hồi', tone: 'danger' },
}

const manualMoves = [
  { lotId: 'L-1203-01', at: '2026-12-03T06:40:00', type: 'relocate', qty: 0, ref: null, staffId: 'u2', note: 'Kho mát A1 → Tủ trưng bày 1 (1,5 kg trưng bày)' },
  { lotId: 'L-1202-01', at: '2026-12-01T21:00:00', type: 'adjust', qty: -60, ref: 'KK-1126-01', staffId: 'u2', note: 'Kiểm kê lệch do rã đông' },
  { lotId: 'L-1201-07', at: '2026-12-02T10:15:00', type: 'lock', qty: 0, ref: 'TH-1202-01', staffId: 'u1', note: 'Thu hồi theo phản ánh mùi lạ' },
  { lotId: 'L-1203-07', at: '2026-12-03T07:20:00', type: 'lock', qty: 0, ref: null, staffId: 'u2', note: 'Chờ kết quả kiểm tra cảm quan' },
]

export function movementsOf(lotId) {
  const lot = findLot(lotId)
  if (!lot) return []
  const moves = []
  // Xuất bán
  orders.forEach((o) =>
    o.lines.forEach((l) => {
      if (l.lotId !== lotId) return
      const q = isCountLot(lot) ? l.qty ?? 1 : l.actualWeight ?? l.orderedWeight ?? 0
      moves.push({ at: o.createdAt, type: 'sale', qty: -q, ref: o.id, staffId: o.channel === 'pos' ? 'u3' : 'u4', note: o.channel === 'pos' ? 'Bán tại quầy' : 'Xuất cho đơn đặt' })
    }),
  )
  // Sơ chế
  processingBatches.forEach((b) => {
    b.inputs.forEach((i) => i.lotId === lotId && moves.push({ at: b.createdAt, type: 'process_out', qty: -i.qty, ref: b.id, staffId: b.staffId, note: 'Đầu vào mẻ sơ chế' }))
  })
  // Hủy
  wasteLogs.forEach((w) => w.lotId === lotId && w.status === 'approved' && moves.push({ at: w.createdAt, type: 'waste', qty: -w.qty, ref: w.id, staffId: w.staffId, note: w.reason }))
  manualMoves.filter((m) => m.lotId === lotId).forEach((m) => moves.push(m))
  // Nhập ban đầu = tồn hiện tại − tổng biến động
  const net = moves.reduce((s, m) => s + m.qty, 0)
  const producing = batchProducing(lotId)
  const opening = lot.qty - net
  moves.push(
    producing
      ? { at: producing.createdAt, type: 'process_in', qty: opening, ref: producing.id, staffId: producing.staffId, note: 'Lô đầu ra của mẻ sơ chế' }
      : { at: `${lot.receivedAt}T05:30:00`, type: 'receive', qty: opening, ref: lot.supplierId ? `PN-${lot.receivedAt.slice(5, 7)}${lot.receivedAt.slice(8, 10)}-${lot.supplierLot?.slice(-2)}` : null, staffId: 'u2', note: lot.supplierId ? `Nhập từ ${supplierOf(lot.supplierId)?.name}` : '' },
  )
  moves.sort((a, b) => b.at.localeCompare(a.at))
  // Số dư sau mỗi biến động
  let bal = lot.qty
  return moves.map((m) => {
    const row = { ...m, balance: bal }
    bal -= m.qty
    return row
  })
}

export const ordersUsing = (lotId) => orders.filter((o) => o.lines.some((l) => l.lotId === lotId))

// ---------- Kiểm kê ----------
const countedSeed = { 'L-1203-01': 18350, 'L-1202-04': 4200, 'L-1203-02': 12480, 'L-1202-01': 9800, 'L-1130-03': 1150, 'L-1203-03': 10400, 'L-1202-06': 2540 }
export const stocktakeSession = {
  id: 'KK-1203-01',
  storeId: 'st1',
  scope: 'Kho mát A1–A3, B1',
  startedAt: '2026-12-03T06:00:00',
  staffId: 'u2',
  lines: baseLots
    .filter((l) => /^Kho mát/.test(l.location))
    .map((l) => ({ lotId: l.id, system: l.qty, counted: countedSeed[l.id] ?? null })),
}

export const STOCKTAKE_STATUS = {
  counting: { label: 'Đang đếm', tone: 'warning' },
  approved: { label: 'Đã duyệt', tone: 'fresh' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
}

export const stocktakeHistory = [
  { id: 'KK-1126-01', date: '2026-11-26T21:00:00', scope: 'Toàn bộ kho Q3', lines: 18, variance: -1240, value: -186000, status: 'approved', staffId: 'u2', approver: 'u1' },
  { id: 'KK-1119-01', date: '2026-11-19T21:00:00', scope: 'Toàn bộ kho Q3', lines: 16, variance: -820, value: -121500, status: 'approved', staffId: 'u2', approver: 'u1' },
  { id: 'KK-1115-02', date: '2026-11-15T14:00:00', scope: 'Kho đông C1', lines: 3, variance: 0, value: 0, status: 'cancelled', staffId: 'u3', approver: null },
]

export { productOf, staffOf, supplierOf }
