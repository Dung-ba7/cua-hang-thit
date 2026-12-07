// Mock riêng module Nhập hàng & NCC (M05). Dẫn xuất từ @/mocks/data.
// Trọng lượng = gram (hàng bán theo kg), số lượng = đơn vị (khay/gói) cho hàng đóng gói. Tiền = VND.
import { productOf, suppliers, lots } from '@/mocks/data'

export const PO_STATUS = {
  draft: { label: 'Nháp', tone: 'neutral' },
  sent: { label: 'Đã gửi', tone: 'info' },
  receiving: { label: 'Đang nhận', tone: 'warning' },
  completed: { label: 'Hoàn tất', tone: 'fresh' },
  cancelled: { label: 'Hủy', tone: 'neutral' },
}

export const RETURN_REASONS = ['Thiếu trọng lượng', 'Sai quy cách', 'Hàng lỗi / cảm quan không đạt', 'Nhiệt độ khi nhận không đạt', 'Thiếu giấy tờ nguồn gốc', 'Hết hạn / cận hạn']

export const STORAGE_LOCATIONS = ['Kho mát A1', 'Kho mát A2', 'Kho mát A3', 'Kho mát B1', 'Kho đông C1', 'Khu cách ly']

/** Hàng bán theo cân? (đo bằng gram) */
export const isWeighed = (productId) => productOf(productId)?.unit === 'kg'

/** Thành tiền một dòng nhập theo lượng (gram hoặc số đơn vị) */
export const lineValue = (productId, qty, unitCost) => {
  if (qty == null) return 0
  return isWeighed(productId) ? Math.round((qty / 1000) * unitCost) : qty * unitCost
}

export const poOrderedTotal = (po) => po.lines.reduce((s, l) => s + lineValue(l.productId, l.ordered, l.unitCost), 0)
export const poReceivedTotal = (po) => po.lines.reduce((s, l) => s + lineValue(l.productId, l.received ?? 0, l.unitCost), 0)

// Bảng giá nhập theo NCC (giá / kg hoặc / đơn vị)
export const supplierPrices = [
  { supplierId: 's1', productId: 'p01', price: 118000, minOrder: 10000, updatedAt: '2026-11-25', prev: 115000 },
  { supplierId: 's1', productId: 'p02', price: 102000, minOrder: 10000, updatedAt: '2026-11-25', prev: 102000 },
  { supplierId: 's1', productId: 'p12', price: 48000, minOrder: 2000, updatedAt: '2026-11-10', prev: 50000 },
  { supplierId: 's1', productId: 'p13', price: 82000, minOrder: 2000, updatedAt: '2026-11-10', prev: 80000 },
  { supplierId: 's2', productId: 'p06', price: 210000, minOrder: 5000, updatedAt: '2026-11-28', prev: 205000 },
  { supplierId: 's2', productId: 'p07', price: 190000, minOrder: 3000, updatedAt: '2026-11-28', prev: 190000 },
  { supplierId: 's3', productId: 'p09', price: 96000, minOrder: 5000, updatedAt: '2026-12-01', prev: 94000 },
  { supplierId: 's3', productId: 'p10', price: 68000, minOrder: 5000, updatedAt: '2026-12-01', prev: 68000 },
  { supplierId: 's3', productId: 'p11', price: 112000, minOrder: 6000, updatedAt: '2026-12-01', prev: 110000 },
  { supplierId: 's4', productId: 'p05', price: 318000, minOrder: 5000, updatedAt: '2026-11-15', prev: 325000 },
  { supplierId: 's4', productId: 'p08', price: 92000, minOrder: 20, updatedAt: '2026-11-15', prev: 92000 },
  { supplierId: 's5', productId: 'p03', price: 152000, minOrder: 5000, updatedAt: '2026-11-20', prev: 148000 },
  { supplierId: 's5', productId: 'p01', price: 120000, minOrder: 10000, updatedAt: '2026-11-20', prev: 120000 },
]

export const pricesOf = (supplierId) => supplierPrices.filter((p) => p.supplierId === supplierId)
export const priceOf = (supplierId, productId) => supplierPrices.find((p) => p.supplierId === supplierId && p.productId === productId)?.price ?? productOf(productId)?.cost ?? 0

// Đơn đặt hàng NCC. ordered/received: gram (hàng cân) hoặc số đơn vị.
export const purchaseOrders = [
  {
    id: 'PO-2412-021', supplierId: 's3', createdAt: '2026-12-02T15:10:00', expectedAt: '2026-12-03T10:00:00', status: 'sent', createdBy: 'Lê Thị Hòa', note: 'Giao trước 10h, xe lạnh',
    lines: [
      { productId: 'p09', ordered: 12000, received: null, unitCost: 96000 },
      { productId: 'p10', ordered: 8000, received: null, unitCost: 68000 },
      { productId: 'p11', ordered: 9000, received: null, unitCost: 112000 },
    ],
  },
  {
    id: 'PO-2412-020', supplierId: 's1', createdAt: '2026-12-02T14:00:00', expectedAt: '2026-12-03T06:00:00', status: 'receiving', createdBy: 'Lê Thị Hòa', note: '',
    lines: [
      { productId: 'p01', ordered: 20000, received: 18400, unitCost: 118000, lotId: 'L-1203-01' },
      { productId: 'p12', ordered: 2000, received: 2100, unitCost: 48000, lotId: 'L-1203-07' },
      { productId: 'p02', ordered: 10000, received: null, unitCost: 102000 },
    ],
  },
  {
    id: 'PO-2412-019', supplierId: 's2', createdAt: '2026-12-02T09:30:00', expectedAt: '2026-12-03T06:30:00', status: 'completed', createdBy: 'Trần Văn Phúc', note: '', receivedAt: '2026-12-03T06:40:00',
    lines: [{ productId: 'p06', ordered: 8000, received: 7600, unitCost: 210000, lotId: 'L-1203-05' }],
  },
  {
    id: 'PO-2412-018', supplierId: 's5', createdAt: '2026-12-02T09:00:00', expectedAt: '2026-12-03T06:00:00', status: 'completed', createdBy: 'Lê Thị Hòa', note: '', receivedAt: '2026-12-03T06:15:00',
    lines: [{ productId: 'p03', ordered: 12000, received: 12600, unitCost: 152000, lotId: 'L-1203-02' }],
  },
  {
    id: 'PO-2412-017', supplierId: 's4', createdAt: '2026-12-01T10:00:00', expectedAt: '2026-12-05T09:00:00', status: 'draft', createdBy: 'Lê Thị Hòa', note: 'Chờ báo giá tháng 12',
    lines: [
      { productId: 'p05', ordered: 10000, received: null, unitCost: 318000 },
      { productId: 'p08', ordered: 40, received: null, unitCost: 92000 },
    ],
  },
  {
    id: 'PO-2412-016', supplierId: 's3', createdAt: '2026-12-01T15:00:00', expectedAt: '2026-12-02T07:00:00', status: 'completed', createdBy: 'Lê Thị Hòa', note: '', receivedAt: '2026-12-02T07:10:00',
    lines: [{ productId: 'p10', ordered: 3000, received: 2600, unitCost: 68000, lotId: 'L-1202-06' }],
  },
  {
    id: 'PO-2411-015', supplierId: 's1', createdAt: '2026-11-30T16:00:00', expectedAt: '2026-12-01T06:00:00', status: 'completed', createdBy: 'Trần Văn Phúc', note: '', receivedAt: '2026-12-01T06:20:00',
    lines: [{ productId: 'p02', ordered: 5000, received: 3100, unitCost: 102000, lotId: 'L-1201-07' }],
  },
  {
    id: 'PO-2411-014', supplierId: 's4', createdAt: '2026-11-25T10:00:00', expectedAt: '2026-11-28T09:00:00', status: 'completed', createdBy: 'Đỗ Thu Trang', note: '', receivedAt: '2026-11-28T09:30:00',
    lines: [{ productId: 'p05', ordered: 10000, received: 9800, unitCost: 318000, lotId: 'L-1202-01' }],
  },
  {
    id: 'PO-2411-013', supplierId: 's2', createdAt: '2026-11-27T08:00:00', expectedAt: '2026-11-28T06:00:00', status: 'cancelled', createdBy: 'Lê Thị Hòa', note: '', cancelReason: 'NCC báo hết hàng gầu bò',
    lines: [{ productId: 'p07', ordered: 4000, received: null, unitCost: 190000 }],
  },
]

export const poOf = (id) => purchaseOrders.find((p) => p.id === id)

// Sổ công nợ NCC: invoice (tăng nợ), payment (giảm), return (giảm)
export const ledgerEntries = [
  { id: 'CN-01', supplierId: 's1', date: '2026-11-20', type: 'invoice', ref: 'PO-2411-010', amount: 32400000, note: 'Nhập heo tuần 47' },
  { id: 'CN-02', supplierId: 's1', date: '2026-11-25', type: 'payment', ref: 'PC-1125-02', amount: -30000000, note: 'Chuyển khoản VCB' },
  { id: 'CN-03', supplierId: 's1', date: '2026-12-01', type: 'invoice', ref: 'PO-2411-015', amount: 316200, note: 'Nạc vai heo (thiếu, đã thu hồi)' },
  { id: 'CN-05', supplierId: 's1', date: '2026-12-03', type: 'invoice', ref: 'PO-2412-020', amount: 2272000, note: 'Ba chỉ + gan heo (nhận một phần)' },
  { id: 'CN-06', supplierId: 's2', date: '2026-11-28', type: 'payment', ref: 'PC-1128-01', amount: -8000000, note: 'Tiền mặt' },
  { id: 'CN-07', supplierId: 's2', date: '2026-12-03', type: 'invoice', ref: 'PO-2412-019', amount: 1596000, note: 'Bắp bò' },
  { id: 'CN-08', supplierId: 's3', date: '2026-12-02', type: 'invoice', ref: 'PO-2412-016', amount: 176800, note: 'Ức gà phi lê' },
  { id: 'CN-09', supplierId: 's3', date: '2026-12-02', type: 'payment', ref: 'PC-1202-03', amount: -176800, note: 'Chuyển khoản ACB' },
  { id: 'CN-10', supplierId: 's4', date: '2026-11-28', type: 'invoice', ref: 'PO-2411-014', amount: 3116400, note: 'Thăn bò Úc' },
  { id: 'CN-11', supplierId: 's4', date: '2026-11-30', type: 'payment', ref: 'PC-1130-01', amount: -20000000, note: 'Chuyển khoản Techcombank' },
  { id: 'CN-12', supplierId: 's5', date: '2026-12-03', type: 'invoice', ref: 'PO-2412-018', amount: 1915200, note: 'Sườn non heo' },
]

export const LEDGER_TYPE = {
  opening: { label: 'Số dư đầu kỳ', tone: 'neutral' },
  invoice: { label: 'Nhập hàng', tone: 'warning' },
  payment: { label: 'Thanh toán', tone: 'fresh' },
}

/** Sổ cái NCC có dòng số dư đầu kỳ sao cho số dư cuối = supplier.debt */
export const ledgerOf = (supplierId) => {
  const sup = suppliers.find((s) => s.id === supplierId)
  const entries = ledgerEntries.filter((e) => e.supplierId === supplierId)
  const sum = entries.reduce((s, e) => s + e.amount, 0)
  return [{ id: `OP-${supplierId}`, supplierId, date: '2026-11-01', type: 'opening', ref: '—', amount: (sup?.debt ?? 0) - sum, note: 'Chuyển từ kỳ trước' }, ...entries]
}

/** Lịch sử nhập của NCC (các PO) */
export const posOfSupplier = (supplierId) => purchaseOrders.filter((p) => p.supplierId === supplierId)

/** Mã lô nội bộ kế tiếp cho ngày 03/12 */
export const nextLotCode = (offset = 0) => {
  const used = lots.filter((l) => l.id.startsWith('L-1203-')).map((l) => Number(l.id.slice(-2)))
  const n = Math.max(0, ...used) + 1 + offset
  return `L-1203-${String(n).padStart(2, '0')}`
}

/** Hạn sử dụng mặc định theo loại bảo quản */
export const defaultShelfDays = (storage) => (storage === 'frozen' ? 180 : storage === 'chilled' ? 3 : 30)

export const addDays = (iso, days) => {
  const d = new Date(iso)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export const QC_ITEMS = [
  { id: 'temp', label: 'Nhiệt độ khi nhận', hint: 'Hàng mát ≤ 4°C, đông lạnh ≤ −18°C' },
  { id: 'sensory', label: 'Cảm quan', hint: 'Màu, mùi, độ đàn hồi, không nhớt' },
  { id: 'packaging', label: 'Bao bì / niêm phong', hint: 'Nguyên vẹn, không rách, có nhãn' },
  { id: 'docs', label: 'Giấy tờ', hint: 'Giấy kiểm dịch, phiếu xuất kho NCC, C/O nếu nhập khẩu' },
]
