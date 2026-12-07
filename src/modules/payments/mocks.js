// Mock riêng của module thanh toán — số tiền suy ra từ đơn của module orders (dựa trên @/mocks/data).
import { seedOrders, finalTotal, provisionalTotal, isFinal, codAmount } from '@/modules/orders/mocks'

export { PAY_METHODS } from '@/modules/orders/mocks'

export const TXN_STATUS = {
  success: { label: 'Thành công', tone: 'fresh' },
  failed: { label: 'Lỗi', tone: 'danger' },
  pending: { label: 'Chờ', tone: 'warning' },
}
export const REFUND_STATUS = {
  pending: { label: 'Chờ duyệt', tone: 'warning' },
  approved: { label: 'Đã duyệt', tone: 'info' },
  done: { label: 'Đã hoàn', tone: 'fresh' },
  rejected: { label: 'Từ chối', tone: 'neutral' },
}

const O = (id) => seedOrders.find((o) => o.id === id)
const total = (id) => {
  const o = O(id)
  return o ? (isFinal(o) ? finalTotal(o) : provisionalTotal(o)) : 0
}
const deposit = (id) => provisionalTotal(O(id))
const T = (hm, d = '03') => `2026-12-${d}T${hm}:00`

export const seedTransactions = [
  { id: 'GD-1203-0034', at: T('09:02'), orderId: 'HD-POS-008813', kind: 'Thu tiền', method: 'vietqr', amount: total('HD-POS-008813'), status: 'success', gatewayRef: 'VQR-FT26337090215', source: 'POS · Quầy 1', shiftId: 'CA-1203-01', duplicates: 1 },
  { id: 'GD-1203-0033', at: T('08:58'), orderId: null, ref: 'HD-POS-008810', kind: 'Thu tiền', method: 'card', amount: 386000, status: 'success', gatewayRef: 'POS-VCB-889102', source: 'POS · Quầy 1', shiftId: 'CA-1203-01' },
  { id: 'GD-1203-0032', at: T('08:50'), orderId: null, ref: 'BG-0013', kind: 'Nộp COD', method: 'cod', amount: codAmount(O('DH-24120305')), status: 'success', gatewayRef: 'BG-0013', source: 'Quầy · Võ Minh Tuấn', shiftId: 'CA-1203-01' },
  { id: 'GD-1203-0031', at: T('08:41'), orderId: 'HD-POS-008812', kind: 'Thu tiền', method: 'cash', amount: total('HD-POS-008812'), status: 'success', gatewayRef: null, source: 'POS · Quầy 1', shiftId: 'CA-1203-01' },
  { id: 'GD-1203-0030', at: T('08:16'), orderId: 'DH-24120325', kind: 'Tạm thu', method: 'vietqr', amount: deposit('DH-24120325'), status: 'success', gatewayRef: 'VQR-FT26337081602', source: 'QR gửi khách', shiftId: null },
  { id: 'GD-1203-0029', at: T('07:44'), orderId: 'DH-24120310', kind: 'Tạm thu', method: 'momo', amount: deposit('DH-24120310'), status: 'pending', gatewayRef: 'MOMO-4471029934', source: 'QR gửi khách', shiftId: null, error: 'Chờ cổng MoMo trả kết quả (IPN)' },
  { id: 'GD-1203-0028', at: T('07:33'), orderId: 'DH-24120324', kind: 'Tạm thu', method: 'vietqr', amount: deposit('DH-24120324'), status: 'success', gatewayRef: 'VQR-FT26337073318', source: 'QR gửi khách', shiftId: null },
  { id: 'GD-1203-0027', at: T('07:21'), orderId: 'DH-24120314', kind: 'Tạm thu', method: 'vietqr', amount: deposit('DH-24120314'), status: 'success', gatewayRef: 'VQR-FT26337072140', source: 'QR gửi khách', shiftId: null, duplicates: 2 },
  { id: 'GD-1203-0026', at: T('06:49'), orderId: 'DH-24120318', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120318'), status: 'success', gatewayRef: 'VQR-FT26337064977', source: 'QR gửi khách', shiftId: null },
  { id: 'GD-1203-0025', at: T('06:41'), orderId: 'DH-24120323', kind: 'Thu tiền', method: 'bank', amount: total('DH-24120323'), status: 'success', gatewayRef: 'VCB-0312-778120', source: 'Chuyển khoản', shiftId: null },
  { id: 'GD-1203-0024', at: T('05:49'), orderId: 'DH-24120311', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120311'), status: 'success', gatewayRef: 'VQR-FT26337054955', source: 'QR gửi khách', shiftId: null },
  { id: 'GD-1203-0023', at: T('05:47'), orderId: 'DH-24120311', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120311'), status: 'failed', gatewayRef: 'VQR-FT26337054701', source: 'QR gửi khách', shiftId: null, error: 'Hết thời gian chờ quét mã (15 phút)' },
  { id: 'GD-1203-0022', at: T('05:40'), orderId: null, ref: 'HD-POS-008809', kind: 'Thu tiền', method: 'card', amount: 245000, status: 'failed', gatewayRef: 'POS-VCB-889087', source: 'POS · Quầy 1', shiftId: 'CA-1203-01', error: 'Thẻ bị từ chối (51 — không đủ số dư)' },
  { id: 'GD-1202-0098', at: T('09:04', '02'), orderId: 'DH-24120207', kind: 'Tạm thu', method: 'vietqr', amount: deposit('DH-24120207'), status: 'success', gatewayRef: 'VQR-FT26336090412', source: 'QR gửi khách', shiftId: null },
  { id: 'GD-1202-0097', at: T('19:30', '02'), orderId: null, ref: 'BG-0012', kind: 'Nộp COD', method: 'cod', amount: 2100000, status: 'success', gatewayRef: 'BG-0012', source: 'Quầy · Võ Minh Tuấn', shiftId: 'CA-1202-02' },
  { id: 'GD-1202-0096', at: T('19:10', '02'), orderId: null, ref: 'BG-0011', kind: 'Nộp COD', method: 'cod', amount: 1845000, status: 'success', gatewayRef: 'BG-0011', source: 'Quầy · Huỳnh Gia Bảo', shiftId: 'CA-1202-02' },
]

export const seedRefunds = [
  { id: 'RF-0009', at: T('10:20', '02'), orderId: 'DH-24120207', txnId: 'GD-1202-0098', type: 'full', amount: deposit('DH-24120207'), method: 'vietqr', reason: 'Hủy đơn — khách đổi lịch', requestedBy: 'Lê Thị Hòa', approver: 'Trần Văn Phúc', status: 'done', doneAt: T('10:45', '02'), gatewayRef: 'RF-VQR-26336104511' },
  { id: 'RF-0010', at: T('08:55'), orderId: 'HD-POS-008812', txnId: 'GD-1203-0031', type: 'partial', amount: 48000, method: 'cash', reason: 'Khách trả 1 gói thịt xay (bao bì rách)', requestedBy: 'Phạm Thị Lan', approver: 'Trần Văn Phúc', status: 'done', doneAt: T('08:57') },
  { id: 'RF-0011', at: T('09:12'), orderId: 'DH-24120314', txnId: 'GD-1203-0027', type: 'partial', amount: 25200, method: 'vietqr', reason: 'Hoàn chênh lệch nếu khách chỉ lấy đúng 1 kg sườn', requestedBy: 'Phạm Thị Lan', approver: null, status: 'pending' },
  { id: 'RF-0008', at: T('16:05', '01'), orderId: 'DH-24120118', txnId: 'GD-1201-0077', type: 'partial', amount: 120000, method: 'bank', reason: 'Khách phản ánh thịt có mùi — chưa đủ bằng chứng', requestedBy: 'Phạm Thị Lan', approver: 'Trần Văn Phúc', status: 'rejected', note: 'Đề nghị khách gửi ảnh và mã QR gói' },
]

export const APPROVERS = ['Trần Văn Phúc (Chủ tiệm)']

// ===== Đối soát =====
export const reconDays = [
  { key: '2026-12-03', label: '03/12/2026 (hôm nay)', expected: 18420000, actual: 18420000, status: 'open', note: 'Đang trong ngày — số liệu tạm' },
  { key: '2026-12-02', label: '02/12/2026', expected: 24860000, actual: 24840000, status: 'reconciled', note: 'Lệch −20.000 ₫ COD (BG-0012) — đã duyệt' },
  { key: '2026-12-01', label: '01/12/2026', expected: 22315000, actual: 22265000, status: 'pending', note: 'VietQR thiếu 1 giao dịch 50.000 ₫ trên sao kê' },
  { key: '2026-11-30', label: '30/11/2026', expected: 27940000, actual: 27940000, status: 'reconciled' },
  { key: '2026-11-29', label: '29/11/2026', expected: 31205000, actual: 31205000, status: 'reconciled' },
  { key: '2026-11-28', label: '28/11/2026', expected: 19870000, actual: 19870000, status: 'reconciled' },
]
export const reconShifts = [
  { key: 'CA-1203-01', label: 'CA-1203-01 · Sáng 03/12', who: 'Phạm Thị Lan', expected: 6250000, actual: null, status: 'open', note: 'Ca đang mở' },
  { key: 'CA-1202-02', label: 'CA-1202-02 · Chiều 02/12', who: 'Phạm Thị Lan', expected: 9840000, actual: 9820000, status: 'reconciled', note: 'Thiếu 20.000 ₫ — đã duyệt bởi Trần Văn Phúc' },
  { key: 'CA-1202-01', label: 'CA-1202-01 · Sáng 02/12', who: 'Nguyễn Văn Bình', expected: 7215000, actual: 7215000, status: 'pending' },
  { key: 'CA-1201-02', label: 'CA-1201-02 · Chiều 01/12', who: 'Nguyễn Văn Bình', expected: 8930000, actual: 8980000, status: 'pending', note: 'Thừa 50.000 ₫ chưa rõ nguồn' },
  { key: 'CA-1201-01', label: 'CA-1201-01 · Sáng 01/12', who: 'Phạm Thị Lan', expected: 6420000, actual: 6420000, status: 'reconciled' },
]
// Theo phương thức (hôm nay): hệ thống ghi nhận vs nguồn đối chiếu
export const reconMethodsSeed = [
  { key: 'cash', source: 'Két tiền mặt (đếm giữa ca)', actual: null },
  { key: 'vietqr', source: 'Sao kê VietQR / ngân hàng', actualDelta: 0 },
  { key: 'bank', source: 'Sao kê Vietcombank', actualDelta: 0 },
  { key: 'card', source: 'Quyết toán máy POS', actualDelta: 0 },
  { key: 'momo', source: 'Báo cáo cổng MoMo', actualDelta: 0 },
  { key: 'cod', source: 'Biên bản nộp COD tại quầy', actualDelta: 0 },
]
