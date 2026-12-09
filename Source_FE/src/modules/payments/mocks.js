// Mock riêng của module thanh toán — số tiền suy ra từ đơn của module orders (dựa trên @/mocks/data).
import { orderTotal } from '@/mocks/data'
import { seedOrders, codAmount } from '@/modules/orders/mocks'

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
// Giá cố định theo quy cách — khách trả trước online thì thu đủ tổng đơn
const total = (id) => {
  const o = O(id)
  return o ? orderTotal(o) : 0
}
const T = (hm, d = '03') => `2026-12-${d}T${hm}:00`

export const seedTransactions = [
  { id: 'GD-1203-0032', at: T('08:50'), orderId: null, ref: 'BG-0013', kind: 'Nộp COD', method: 'cod', amount: codAmount(O('DH-24120305')), status: 'success', gatewayRef: 'BG-0013', source: 'Shipper nộp · Võ Minh Tuấn' },
  { id: 'GD-1203-0030', at: T('08:16'), orderId: 'DH-24120325', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120325'), status: 'success', gatewayRef: 'VQR-FT26337081602', source: 'QR gửi khách' },
  { id: 'GD-1203-0029', at: T('07:44'), orderId: 'DH-24120310', kind: 'Thu tiền', method: 'momo', amount: total('DH-24120310'), status: 'pending', gatewayRef: 'MOMO-4471029934', source: 'QR gửi khách', error: 'Chờ cổng MoMo trả kết quả (IPN)' },
  { id: 'GD-1203-0028', at: T('07:33'), orderId: 'DH-24120324', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120324'), status: 'success', gatewayRef: 'VQR-FT26337073318', source: 'QR gửi khách' },
  { id: 'GD-1203-0027', at: T('07:21'), orderId: 'DH-24120314', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120314'), status: 'success', gatewayRef: 'VQR-FT26337072140', source: 'QR gửi khách', duplicates: 2 },
  { id: 'GD-1203-0026', at: T('06:49'), orderId: 'DH-24120318', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120318'), status: 'success', gatewayRef: 'VQR-FT26337064977', source: 'QR gửi khách', duplicates: 1 },
  { id: 'GD-1203-0025', at: T('06:41'), orderId: 'DH-24120323', kind: 'Thu tiền', method: 'bank', amount: total('DH-24120323'), status: 'success', gatewayRef: 'VCB-0312-778120', source: 'Chuyển khoản' },
  { id: 'GD-1203-0024', at: T('05:49'), orderId: 'DH-24120311', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120311'), status: 'success', gatewayRef: 'VQR-FT26337054955', source: 'QR gửi khách' },
  { id: 'GD-1203-0023', at: T('05:47'), orderId: 'DH-24120311', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120311'), status: 'failed', gatewayRef: 'VQR-FT26337054701', source: 'QR gửi khách', error: 'Hết thời gian chờ quét mã (15 phút)' },
  { id: 'GD-1202-0098', at: T('09:04', '02'), orderId: 'DH-24120207', kind: 'Thu tiền', method: 'vietqr', amount: total('DH-24120207'), status: 'success', gatewayRef: 'VQR-FT26336090412', source: 'QR gửi khách' },
  { id: 'GD-1202-0097', at: T('19:30', '02'), orderId: null, ref: 'BG-0012', kind: 'Nộp COD', method: 'cod', amount: 2100000, status: 'success', gatewayRef: 'BG-0012', source: 'Shipper nộp · Võ Minh Tuấn' },
  { id: 'GD-1202-0096', at: T('19:10', '02'), orderId: null, ref: 'BG-0011', kind: 'Nộp COD', method: 'cod', amount: 1845000, status: 'success', gatewayRef: 'BG-0011', source: 'Shipper nộp · Huỳnh Gia Bảo' },
]

export const seedRefunds = [
  { id: 'RF-0009', at: T('10:20', '02'), orderId: 'DH-24120207', txnId: 'GD-1202-0098', type: 'full', amount: total('DH-24120207'), method: 'vietqr', reason: 'Hủy đơn — khách đổi lịch', requestedBy: 'Lê Thị Hòa', approver: 'Trần Văn Phúc', status: 'done', doneAt: T('10:45', '02'), gatewayRef: 'RF-VQR-26336104511' },
  { id: 'RF-0010', at: T('08:55'), orderId: 'DH-24120318', txnId: 'GD-1203-0026', type: 'partial', amount: 48000, method: 'vietqr', reason: 'Khách báo 1 gói thịt xay rách bao bì khi nhận', requestedBy: 'Phạm Thị Lan', approver: 'Trần Văn Phúc', status: 'done', doneAt: T('08:57'), gatewayRef: 'RF-VQR-26337085702' },
  { id: 'RF-0008', at: T('16:05', '01'), orderId: 'DH-24120118', txnId: 'GD-1201-0077', type: 'partial', amount: 120000, method: 'bank', reason: 'Khách phản ánh thịt có mùi — chưa đủ bằng chứng', requestedBy: 'Phạm Thị Lan', approver: 'Trần Văn Phúc', status: 'rejected', note: 'Đề nghị khách gửi ảnh sản phẩm và mã đơn' },
]

export const APPROVERS = ['Trần Văn Phúc (Chủ tiệm)']
