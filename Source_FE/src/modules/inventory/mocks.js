// Mock riêng module Tồn kho — lần nhập (kèm hạn sử dụng), quy tắc giá tốt cận hạn, loại biến động, lịch sử mẫu.
// Chỉ hàng 'cut' (gram) và 'pack' (đếm cái) có tồn; combo tính từ tồn thành phần.
// "Hôm nay" của demo = 03/12/2026 (xem @/lib/clock).
import { staffOf } from '@/mocks/data'

export const MOVE_TYPES = {
  in: { label: 'Nhập', tone: 'fresh' },
  adjust: { label: 'Điều chỉnh', tone: 'warning' },
  order: { label: 'Bán theo đơn', tone: 'info' },
  return: { label: 'Hoàn do hủy đơn', tone: 'neutral' },
  expire: { label: 'Hủy hết hạn', tone: 'danger' },
}

/** Tình trạng một lần nhập theo hạn sử dụng */
export const BATCH_STATUS = {
  regular: { label: 'Giá thường', tone: 'fresh' },
  deal: { label: 'Giá tốt', tone: 'warning' },
  expired: { label: 'Hết hạn', tone: 'danger' },
}

// Kiểu bảo quản (tên, hạn sử dụng gợi ý, quy tắc giá tốt cận hạn) là dữ liệu dùng chung: STORAGE_TYPES trong @/mocks/data.

export const STOCK_LEVEL = {
  ok: { label: 'Còn hàng', tone: 'fresh' },
  low: { label: 'Sắp hết', tone: 'warning' },
  out: { label: 'Hết hàng', tone: 'danger' },
}

export const ADJUST_REASONS = ['Kiểm đếm thực tế lệch', 'Hàng hư hỏng', 'Hao hụt khi sơ chế', 'Nhập sai số lượng']

export const EXPIRE_REASONS = ['Quá hạn sử dụng', 'Đổi màu / có mùi', 'Rách bao bì']

/** Đơn vị lưu tồn: gram nếu unit 'kg', còn lại đếm theo khay/gói/phần (set = số set combo bán được) */
export const UNIT_NAMES = { kg: 'kg', tray: 'khay', pack: 'gói', portion: 'phần', set: 'set' }

/** Tồn thấp: dưới 3 kg với hàng cân, dưới 10 đơn vị với hàng đếm */
export const LOW_STOCK = { kg: 3000, count: 10 }

// Lần nhập: qty = còn lại (gram với hàng cắt, số cái với hàng sơ chế sẵn); initial = lượng nhập ban đầu.
// expiry = hạn sử dụng 'YYYY-MM-DD'; noDiscount = nhân viên tắt giảm giá cận hạn cho lần nhập này.
// Tổng qty theo sản phẩm khớp với `stock` trong @/mocks/data.
const B = (id, productId, receivedAt, expiry, qty, initial = qty, extra = {}) => ({ id, productId, receivedAt, expiry, qty, initial, ...extra })
export const initialBatches = [
  B('NK-0112-01', 'p01', '2026-12-01T06:00:00', '2026-12-04', 7600, 15000),
  B('NK-0312-01', 'p01', '2026-12-03T06:15:00', '2026-12-06', 15000),
  B('NK-0212-02', 'p03', '2026-12-02T06:20:00', '2026-12-02', 12600, 14000),
  B('NK-0212-03', 'p04', '2026-12-02T15:00:00', '2026-12-04', 6, 20),
  B('NK-0312-03', 'p04', '2026-12-03T06:10:00', '2026-12-05', 18, 20),
  B('NK-3011-01', 'p05', '2026-11-30T06:00:00', '2026-12-03', 1800, 6000),
  B('NK-0212-04', 'p05', '2026-12-02T14:05:00', '2026-12-07', 8000),
  B('NK-0212-01', 'p06', '2026-12-02T06:00:00', '2026-12-05', 8800, 15000),
  B('NK-1510-01', 'p08', '2026-10-15T09:00:00', '2026-12-08', 12, 40),
  B('NK-2011-01', 'p08', '2026-11-20T09:00:00', '2027-05-20', 30, 40),
  B('NK-0312-02', 'p09', '2026-12-03T06:00:00', '2026-12-05', 10400, 12000),
  B('NK-3011-02', 'p10', '2026-11-30T06:00:00', '2026-12-02', 600, 4000),
  B('NK-0212-05', 'p10', '2026-12-02T06:00:00', '2026-12-02', 2000, 4000),
  B('NK-0312-04', 'p11', '2026-12-03T06:00:00', '2026-12-05', 6000, 9000),
  B('NK-0112-02', 'p12', '2026-12-01T06:00:00', '2026-12-03', 2100, 3000),
  B('NK-0112-03', 'p13', '2026-12-01T06:00:00', '2026-12-02', 1000),
  B('NK-0212-06', 'p14', '2026-12-02T06:10:00', '2026-12-04', 10, 20),
  B('NK-0312-05', 'p14', '2026-12-03T06:10:00', '2026-12-05', 20),
  B('NK-0312-06', 'p15', '2026-12-03T06:30:00', '2026-12-05', 16, 20),
  B('NK-0111-01', 'p16', '2026-11-01T08:00:00', '2027-05-01', 30, 60),
  B('NK-0212-07', 'p16', '2026-12-02T06:20:00', '2027-06-01', 50),
]

// delta: gram (unit 'kg') hoặc số đơn vị — dương = tăng, âm = giảm. batchId = lần nhập bị ảnh hưởng (nếu có).
const seed = [
  { id: 'MV-012', at: '2026-12-03T07:05:00', productId: 'p01', batchId: 'NK-0112-01', type: 'order', delta: -500, deal: 25, reason: 'Đơn DH-24120317', staffId: 'u3' },
  { id: 'MV-011', at: '2026-12-03T06:05:00', productId: 'p04', batchId: 'NK-0212-03', type: 'expire', delta: -3, reason: 'Hủy do hết hạn — rách bao bì, đổi màu', staffId: 'u3' },
  { id: 'MV-010', at: '2026-12-03T07:50:00', productId: 'p06', type: 'order', delta: -5000, reason: 'Đơn DH-24120312', staffId: 'u2' },
  { id: 'MV-009', at: '2026-12-03T07:50:00', productId: 'p05', type: 'order', delta: -3000, reason: 'Đơn DH-24120312', staffId: 'u2' },
  { id: 'MV-008', at: '2026-12-03T07:30:00', productId: 'p10', type: 'adjust', delta: -400, reason: 'Hàng hư hỏng', staffId: 'u1' },
  { id: 'MV-007', at: '2026-12-03T06:15:00', productId: 'p01', batchId: 'NK-0312-01', type: 'in', delta: 15000, reason: 'Nhập hàng sáng', staffId: 'u2' },
  { id: 'MV-006', at: '2026-12-03T06:10:00', productId: 'p14', batchId: 'NK-0312-05', type: 'in', delta: 20, reason: 'Sơ chế mẻ sáng', staffId: 'u3' },
  { id: 'MV-005', at: '2026-12-02T21:05:00', productId: 'p09', type: 'return', delta: 1000, reason: 'Hủy đơn DH-24120207 — Khách đổi lịch', staffId: 'u1' },
  { id: 'MV-004', at: '2026-12-02T21:05:00', productId: 'p16', type: 'return', delta: 1, reason: 'Hủy đơn DH-24120207 — Khách đổi lịch', staffId: 'u1' },
  { id: 'MV-003', at: '2026-12-02T20:40:00', productId: 'p08', type: 'adjust', delta: -2, reason: 'Kiểm đếm thực tế lệch', staffId: 'u1' },
  { id: 'MV-002', at: '2026-12-02T14:05:00', productId: 'p05', batchId: 'NK-0212-04', type: 'in', delta: 8000, reason: '', staffId: 'u4' },
  { id: 'MV-001', at: '2026-12-02T06:20:00', productId: 'p16', batchId: 'NK-0212-07', type: 'in', delta: 50, reason: '', staffId: 'u2' },
]

export const initialMovements = seed.map(({ staffId, ...m }) => ({ ...m, by: staffOf(staffId)?.name ?? '—' }))
