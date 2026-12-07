// Mock riêng module Khách hàng & Phản ánh — dựa trên @/mocks/data
import { customers, orders, staff } from '@/mocks/data'

export const NOW = new Date('2026-12-03T09:00:00')

export const GROUPS = {
  regular: { label: 'Khách thường xuyên', tone: 'fresh' },
  wholesale: { label: 'Khách sỉ', tone: 'info' },
  new: { label: 'Khách mới', tone: 'warning' },
}

// Lịch sử mua sinh thêm (ngoài orders dùng chung) — đơn đã hoàn tất trước đó
const HISTORY_PRODUCTS = [
  [{ productId: 'p01', orderedWeight: 500, actualWeight: 510 }, { productId: 'p09', orderedWeight: 500, actualWeight: 520 }],
  [{ productId: 'p05', orderedWeight: 300, actualWeight: 310 }],
  [{ productId: 'p03', orderedWeight: 1000, actualWeight: 980 }, { productId: 'p16', qty: 1 }],
  [{ productId: 'p14', qty: 2 }, { productId: 'p04', qty: 1 }],
  [{ productId: 'p06', orderedWeight: 500, actualWeight: 505 }],
]
const DAYS = ['2026-11-29T17:10:00', '2026-11-24T08:30:00', '2026-11-18T16:45:00', '2026-11-10T07:50:00', '2026-11-02T18:05:00']

const genHistory = (c, idx) => {
  const n = Math.min(c.orders > 2 ? 4 : c.orders - (orders.some((o) => o.customerId === c.id) ? 1 : 0), 5)
  return Array.from({ length: Math.max(0, n) }, (_, i) => {
    const lines = HISTORY_PRODUCTS[(i + idx) % HISTORY_PRODUCTS.length].map((l) => (c.group === 'wholesale' && l.orderedWeight ? { ...l, orderedWeight: l.orderedWeight * 8, actualWeight: l.actualWeight * 8 } : l))
    return {
      id: `DH-2411${String(28 - i * 5).padStart(2, '0')}${String(idx + 10 + i).padStart(2, '0')}`,
      channel: i % 2 ? 'pos' : i % 3 ? 'social' : 'phone',
      customerId: c.id,
      createdAt: DAYS[i],
      fulfillment: i % 2 ? 'counter' : 'delivery',
      status: 'completed',
      payment: 'paid',
      fee: i % 2 ? 0 : 15000,
      lines,
    }
  })
}

export const customerOrders = (id) => {
  const c = customers.find((x) => x.id === id)
  if (!c) return []
  const idx = customers.indexOf(c)
  return [...orders.filter((o) => o.customerId === id), ...genHistory(c, idx)].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export const lastOrderAt = (id) => customerOrders(id)[0]?.createdAt ?? null

const EXTRA = {
  c1: { email: 'minh.nh@gmail.com', birthday: '1988-04-12', joined: '2025-03-02', addresses: [{ label: 'Nhà', text: '22 Trần Quốc Thảo, P.7, Q.3', default: true }, { label: 'Công ty', text: '45 Lê Duẩn, Q.1' }], prefs: { prep: 'Thái lát mỏng 2–3 mm cho thăn bò; ba chỉ thái miếng vừa.', pack: 'Chia túi 500 g, hút chân không nếu được.', delivery: 'Giao trước 18h, gọi trước 10 phút.' } },
  c2: { email: 'mai.tran@gmail.com', joined: '2025-06-15', addresses: [{ label: 'Nhà', text: '7 Kỳ Đồng, P.9, Q.3', default: true }], prefs: { prep: 'Sườn chặt khúc 4 cm.', pack: 'Chia túi 300 g.', delivery: 'Để ở bảo vệ nếu vắng.' } },
  c3: { email: 'bunbocoba@gmail.com', joined: '2024-01-08', debt: 18650000, debtLimit: 30000000, priceList: 'Bảng giá B (sỉ)', addresses: [{ label: 'Quán', text: '88 Lý Chính Thắng, Q.3', default: true }, { label: 'Kho', text: '12 Bà Huyện Thanh Quan, Q.3' }], prefs: { prep: 'Bắp bò để nguyên miếng.', pack: 'Thùng xốp đá, ghi tên quán.', delivery: 'Giao 5h30–6h sáng, cửa sau.' } },
  c4: { joined: '2026-12-01', addresses: [{ label: 'Nhà', text: '15 Nguyễn Đình Chiểu, Q.1', default: true }], prefs: { prep: '', pack: '', delivery: '' } },
  c5: { email: 'anh.pham@yahoo.com', joined: '2025-09-20', addresses: [{ label: 'Nhà', text: '102 Cách Mạng Tháng 8, Q.3', default: true }], prefs: { prep: 'Không sơ chế, để nguyên.', pack: 'Không hành, túi giấy.', delivery: '' } },
  c6: { email: 'bep@anphat.vn', joined: '2024-08-11', debt: 24300000, debtLimit: 50000000, priceList: 'Bảng giá B (sỉ)', vat: 'MST 0312 456 789', addresses: [{ label: 'Bếp ăn', text: 'Lô C2, KCN Tân Bình', default: true }], prefs: { prep: 'Gà chặt miếng vừa; nạc vai thái lát.', pack: 'Thùng nhựa có nắp.', delivery: 'Giao 6h sáng, xuất hóa đơn VAT.' } },
  c7: { joined: '2026-11-28', addresses: [{ label: 'Nhà', text: '5 Hồ Xuân Hương, Q.3', default: true }], prefs: { prep: '', pack: '', delivery: '' } },
  c8: { joined: '2026-02-14', addresses: [{ label: 'Nhà', text: '210 Nam Kỳ Khởi Nghĩa, Q.3', default: true }], prefs: { prep: '', pack: '', delivery: 'Hay vắng buổi sáng — giao chiều.' } },
}

export const customerExtra = (id) => EXTRA[id] ?? { addresses: [], prefs: { prep: '', pack: '', delivery: '' } }

export const initialCustomers = customers.map((c) => ({ ...c, lastOrder: lastOrderAt(c.id), joined: EXTRA[c.id]?.joined }))

// ===== Phản ánh =====
export const FB_TYPES = {
  quality: { label: 'Chất lượng', tone: 'danger' },
  weight: { label: 'Sai trọng lượng', tone: 'warning' },
  missing: { label: 'Thiếu hàng', tone: 'warning' },
  late: { label: 'Giao chậm', tone: 'info' },
}
export const FB_STATUS = {
  new: { label: 'Mới', tone: 'info' },
  processing: { label: 'Đang xử lý', tone: 'warning' },
  waiting: { label: 'Chờ khách', tone: 'neutral' },
  resolved: { label: 'Đã giải quyết', tone: 'fresh' },
  closed: { label: 'Đã đóng', tone: 'neutral' },
}
export const FB_CHANNELS = { qr: 'Trang QR', phone: 'Điện thoại', zalo: 'Zalo', facebook: 'Facebook', counter: 'Tại quầy' }

export const ASSIGNEES = staff.filter((s) => ['staff', 'owner'].includes(s.role) && s.status === 'active')

export const initialFeedback = [
  {
    id: 'FB-1203-01', customerId: 'c5', type: 'quality', channel: 'qr', status: 'processing', priority: 'high',
    title: 'Thịt có mùi lạ sau khi mở gói',
    content: 'Mua nạc vai heo xay hôm 01/12, mở gói ra thấy có mùi lạ, màu hơi sẫm. Đã cất tủ mát đúng hướng dẫn.',
    orderId: 'DH-24120313', productId: 'p02', lotId: 'L-1201-07', packCode: 'PK-1201-0015',
    createdAt: '2026-12-03T07:05:00', due: '2026-12-03T11:05:00', assigneeId: 'u2', photos: 2,
    thread: [
      { at: '2026-12-03T07:05:00', by: 'Khách', kind: 'customer', text: 'Gửi phản ánh từ trang truy xuất mã PK-1201-0015 kèm 2 ảnh.' },
      { at: '2026-12-03T07:20:00', by: 'Lê Thị Hòa', kind: 'internal', text: 'Đã tra lô L-1201-07: còn 3,1 kg tồn, có 14 đơn đã bán. Đề xuất khóa lô và mở thu hồi.' },
      { at: '2026-12-03T07:32:00', by: 'Lê Thị Hòa', kind: 'reply', text: 'Cửa hàng xin lỗi chị, chúng tôi đang kiểm tra lô hàng và sẽ liên hệ đổi/hoàn tiền trong hôm nay.' },
    ],
  },
  {
    id: 'FB-1203-02', customerId: 'c2', type: 'weight', channel: 'zalo', status: 'new', priority: 'normal',
    title: 'Sườn non cân lệch nhiều so với đặt',
    content: 'Đặt 1 kg sườn non nhưng báo cân 1,12 kg, chênh hơn 10%. Muốn giữ đúng 1 kg.',
    orderId: 'DH-24120314', productId: 'p03', lotId: 'L-1203-02', packCode: null,
    createdAt: '2026-12-03T07:40:00', due: '2026-12-03T09:40:00', assigneeId: null, photos: 0,
    thread: [{ at: '2026-12-03T07:40:00', by: 'Khách', kind: 'customer', text: 'Nhắn qua Zalo OA.' }],
  },
  {
    id: 'FB-1203-03', customerId: 'c8', type: 'late', channel: 'phone', status: 'waiting', priority: 'normal',
    title: 'Giao hàng trễ, không nhận được hàng',
    content: 'Khung giờ 08:00–09:00 nhưng shipper không tới, gọi lại thì báo giao thất bại.',
    orderId: 'DH-24120309', productId: 'p10', lotId: 'L-1202-06', packCode: null,
    createdAt: '2026-12-03T08:15:00', due: '2026-12-03T12:15:00', assigneeId: 'u3', photos: 0,
    thread: [
      { at: '2026-12-03T08:15:00', by: 'Phạm Thị Lan', kind: 'internal', text: 'Shipper Tuấn ghi nhận khách vắng nhà, gọi không nghe máy.' },
      { at: '2026-12-03T08:25:00', by: 'Phạm Thị Lan', kind: 'reply', text: 'Cửa hàng đề xuất giao lại khung 17:00–18:00, miễn phí ship. Anh xác nhận giúp nhé.' },
    ],
  },
  {
    id: 'FB-1203-04', customerId: 'c1', type: 'missing', channel: 'facebook', status: 'new', priority: 'high',
    title: 'Thiếu 1 khay bò thái lát lẩu',
    content: 'Đơn đặt 2 khay bò thái lát lẩu nhưng chỉ nhận 1 khay.',
    orderId: 'DH-24120315', productId: 'p14', lotId: 'SC-1203-02', packCode: null,
    createdAt: '2026-12-03T06:20:00', due: '2026-12-03T08:20:00', assigneeId: 'u4', photos: 1,
    thread: [{ at: '2026-12-03T06:20:00', by: 'Khách', kind: 'customer', text: 'Nhắn Facebook kèm ảnh túi hàng.' }],
  },
  {
    id: 'FB-1202-07', customerId: 'c3', type: 'weight', channel: 'phone', status: 'resolved', priority: 'normal',
    title: 'Bắp bò thiếu 80 g so với phiếu giao',
    content: 'Phiếu giao ghi 5,08 kg nhưng quán cân lại 5,00 kg.',
    orderId: 'DH-24120312', productId: 'p06', lotId: 'L-1203-05', packCode: null,
    createdAt: '2026-12-02T09:10:00', due: '2026-12-02T13:10:00', assigneeId: 'u2', photos: 1, resolution: 'Hoàn 22.800 ₫ vào công nợ',
    thread: [
      { at: '2026-12-02T09:10:00', by: 'Khách', kind: 'customer', text: 'Gọi hotline.' },
      { at: '2026-12-02T10:00:00', by: 'Trần Văn Phúc', kind: 'internal', text: 'Đối chiếu camera bàn cân: cân 5,08 kg tính cả túi đá. Đồng ý hoàn chênh lệch.' },
      { at: '2026-12-02T10:30:00', by: 'Lê Thị Hòa', kind: 'reply', text: 'Đã trừ 22.800 ₫ vào công nợ tháng này. Xin lỗi quán.' },
    ],
  },
  {
    id: 'FB-1202-05', customerId: 'c4', type: 'quality', channel: 'counter', status: 'closed', priority: 'normal',
    title: 'Thăn bò nhiều gân hơn mong đợi',
    content: 'Thăn bò cắt steak có gân, khách muốn đổi phần khác.',
    orderId: 'DH-24120311', productId: 'p05', lotId: 'L-1202-01', packCode: null,
    createdAt: '2026-12-02T15:30:00', due: '2026-12-02T19:30:00', assigneeId: 'u3', photos: 0, resolution: 'Đổi 1 phần steak mới tại quầy',
    thread: [{ at: '2026-12-02T15:45:00', by: 'Phạm Thị Lan', kind: 'internal', text: 'Đã đổi tại quầy, khách hài lòng.' }],
  },
  {
    id: 'FB-1203-05', customerId: 'c7', type: 'late', channel: 'zalo', status: 'new', priority: 'low',
    title: 'Hỏi lý do đơn chưa được xác nhận',
    content: 'Đặt đơn từ sáng nhưng chưa thấy cửa hàng xác nhận.',
    orderId: 'DH-24120310', productId: 'p11', lotId: null, packCode: null,
    createdAt: '2026-12-03T08:40:00', due: '2026-12-03T16:40:00', assigneeId: null, photos: 0,
    thread: [{ at: '2026-12-03T08:40:00', by: 'Khách', kind: 'customer', text: 'Nhắn Zalo OA.' }],
  },
  {
    id: 'FB-1203-06', customerId: null, guestPhone: '0907 *** 215', type: 'quality', channel: 'qr', status: 'processing', priority: 'high',
    title: 'Gói thịt xay màu thâm',
    content: 'Mua tại quầy, quét QR thấy cảnh báo. Gói thịt xay hơi thâm ở giữa.',
    orderId: 'HD-POS-008812', productId: 'p04', lotId: 'SC-1203-01', packCode: 'PK-1203-0042',
    createdAt: '2026-12-03T08:50:00', due: '2026-12-03T10:50:00', assigneeId: 'u2', photos: 1,
    thread: [{ at: '2026-12-03T08:50:00', by: 'Khách vãng lai', kind: 'customer', text: 'Gửi từ trang truy xuất mã PK-1203-0042.' }],
  },
]

/** Trạng thái SLA: { state: 'overdue'|'near'|'ok'|'done', minutes } */
export const slaOf = (fb) => {
  if (['resolved', 'closed'].includes(fb.status)) return { state: 'done', minutes: 0 }
  const m = Math.round((new Date(fb.due) - NOW) / 60000)
  if (m < 0) return { state: 'overdue', minutes: m }
  if (m <= 60) return { state: 'near', minutes: m }
  return { state: 'ok', minutes: m }
}

export const fmtMinutes = (m) => {
  const a = Math.abs(m)
  const h = Math.floor(a / 60)
  const mm = a % 60
  return h ? `${h} giờ ${mm ? `${mm} phút` : ''}`.trim() : `${mm} phút`
}

export const maskPhone = (p) => (p ? `${p.slice(0, 4)} ••• ${p.slice(-3)}` : '—')
