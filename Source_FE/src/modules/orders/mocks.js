// Mock riêng của module đơn hàng — mở rộng từ @/mocks/data.
// Dòng đơn theo mô hình mới: { productId, qty } (+ optionId, prep với hàng 'cut'); giá cố định theo quy cách.
import { orders as baseOrders, products, customerOf, productOf, staffOf, orderTotal, lineLabel, stockUsage } from '@/mocks/data'
import { weight } from '@/lib/format'
import { batchOf, formatStock, planPicks } from '@/modules/inventory/store'

export { orderTotal }

/** Chính sách cửa hàng: thời gian giao tối đa cho hàng tươi (phút) */
export const POLICY = { freshDeliveryMaxMin: 60 }

// Một nguồn trạng thái duy nhất cho màn Đơn hàng: bộ lọc và Kanban luôn đồng nhất.
export const ORDER_WORKFLOW = ['new', 'preparing', 'ready', 'delivering', 'completed']
export const FLOW = ORDER_WORKFLOW

export const PAY_METHODS = {
  cash: 'Tiền mặt',
  vietqr: 'VietQR',
  bank: 'Chuyển khoản',
  momo: 'Ví MoMo',
  cod: 'COD',
  debt: 'Công nợ',
}

export const FULFILLMENT = { delivery: 'Giao hàng', pickup: 'Nhận tại tiệm' }

// Khách hàng từ DB (o.customer / o.guest) hoặc dữ liệu mẫu
export const orderCustomer = (o) => {
  const dbCust = o?.customer?.name ? o.customer : null
  const base = dbCust ?? customerOf(o?.customerId) ?? o?.guest ?? { name: 'Khách lẻ', phone: '—' }
  const note = o?.note ?? o?.customerNote ?? o?.customerAccountNote ?? base.note ?? null
  return { ...base, note }
}

/** Các dòng còn hiệu lực (bỏ dòng đã gỡ `removed`) */
export const activeLines = (o) => o.lines.filter((l) => !l.removed)

/**
 * Gắn nguồn lấy hàng cho các dòng: dòng đã có `picks` (trừ tồn lúc tạo đơn) giữ nguyên; dòng cũ chưa có
 * → gợi ý FEFO từ tồn hiện tại (`suggested: true`), các dòng dùng chung phần đã giữ để không lấy trùng.
 */
export const withPicks = (lines, stockState) => {
  const taken = {}
  return lines.map((l) => (l.picks ? l : { ...l, picks: planPicks(l, stockState, taken), suggested: true }))
}

/** Trạng thái còn đang soạn — chỉ khi đó mới gợi ý lần nhập cho dòng cũ chưa có picks */
const PICKING = ['new', 'preparing']

/** Dòng còn hiệu lực của đơn kèm nguồn lấy hàng (gợi ý FEFO chỉ khi đơn chưa soạn xong) */
export const orderPickLines = (order, stockState) => (PICKING.includes(order.status) ? withPicks(activeLines(order), stockState) : activeLines(order))

/**
 * Món cần soạn của một dòng: hàng cut/pack là chính dòng đó; combo tách thành từng thành phần (kèm `combo`).
 * amount = gram (hàng cắt) hoặc số cái (hàng sơ chế sẵn) — cùng đơn vị với tồn kho.
 * picks = phần lấy theo lần nhập của món (lọc từ `line.picks` theo sản phẩm), suggested = chỉ là gợi ý.
 */
export const pickItems = (line) => {
  const p = productOf(line.productId)
  if (!p) return []
  const picksOf = (productId) => line.picks?.filter((x) => x.productId === productId)
  const base = { suggested: !!line.suggested, deal: line.deal }
  if (p.type !== 'combo') return [{ ...base, productId: p.id, label: lineLabel({ ...line, deal: undefined }), amount: stockUsage(line)[0]?.amount ?? 0, picks: picksOf(p.id) }]
  const n = line.qty ?? 1
  return p.components.map((c) => ({ ...base, productId: c.productId, label: productOf(c.productId)?.name ?? c.productId, amount: (c.grams ?? c.qty ?? 1) * n, combo: p, picks: picksOf(c.productId) }))
}

/** Gộp picks theo lần nhập: [{ batchId, amount, receivedAt, expiry }] — batchId null = phần thiếu hàng */
export const pickSources = (picks = []) =>
  picks.reduce((out, p) => {
    const g = out.find((x) => x.batchId === p.batchId)
    if (g) g.amount += p.amount
    else {
      const b = p.batchId ? batchOf(p.batchId) : null
      out.push({
        batchId: p.batchId,
        amount: p.amount,
        receivedAt: p.receivedAt ?? b?.receivedAt ?? null,
        expiry: p.expiry ?? b?.expiry ?? null,
      })
    }
    return out
  }, [])

/** Phần thiếu hàng (batchId null) của danh sách picks */
export const shortAmount = (picks = []) => picks.filter((p) => !p.batchId).reduce((s, p) => s + p.amount, 0)

/** 'YYYY-MM-DD' → 'dd/mm' */
export const shortDate = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '—')

/** Lượng hiển thị: dưới 1 kg ghi gram ("500 g"), còn lại theo đơn vị tồn ("1,5 kg", "2 gói") */
export const pickAmount = (product, amount) => (product?.unit === 'kg' && amount < 1000 ? weight(amount) : formatStock(product, amount))

/** Thành phần combo dạng chữ: "Bắp bò 300 g · Bò thái lát lẩu (khay) ×1" (theo 1 set) */
export const comboParts = (product) =>
  product.components
    .map((c) => {
      const name = productOf(c.productId)?.name ?? c.productId
      return c.grams != null ? `${name} ${weight(c.grams)}` : `${name} ×${c.qty ?? 1}`
    })
    .join(' · ')

/** Khối lượng (gram) một dòng: hàng cắt theo gram quy cách, hàng sơ chế sẵn theo packWeight, combo cộng thành phần */
const lineWeight = (line) =>
  stockUsage(line).reduce((s, u) => {
    const p = productOf(u.productId)
    return s + (p?.type === 'cut' ? u.amount : u.amount * (p?.packWeight ?? 0))
  }, 0)
export const totalWeight = (o) => activeLines(o).reduce((s, l) => s + lineWeight(l), 0)
/** Số tiền khách đã thanh toán trước */
export const paidAmount = (o) => o.paid ?? 0
/** Số COD shipper phải thu / đã thu tiền mặt khi giao */
export const codAmount = (o) => {
  if (o?.delivery === 'delivered') {
    if (typeof o.codCollectedAmount === 'number') return o.codCollected ? o.codCollectedAmount : 0
    return o.payMethod === 'cod' && o.codCollected ? Math.max(0, orderTotal(o) - paidAmount(o)) : 0
  }
  return o?.payMethod === 'cod' ? Math.max(0, orderTotal(o) - paidAmount(o)) : 0
}

// ===== Dữ liệu đơn mở rộng =====
const T = (hm) => `2026-12-03T${hm}:00`

const guest = (name, phone) => ({ name, phone, group: 'new' })

const extraOrders = [
  { id: 'DH-24120316', channel: 'web', guest: guest('Trương Mỹ Dung', '0907 223 114'), createdAt: T('06:12'), slot: '14:00 – 15:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: 'Khu ĐH FPT, Khu CNC Hòa Lạc', distanceKm: 1.2,
    lines: [{ productId: 'p09', optionId: '500', qty: 1, prep: 'Chặt miếng' }, { productId: 'p16', qty: 1 }] },
  { id: 'DH-24120317', channel: 'web', guest: guest('Ngô Thị Hạnh', '0916 554 210'), createdAt: T('06:30'), slot: '14:00 – 15:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: 'Thôn 3, Thạch Hòa, Hòa Lạc', distanceKm: 0.9,
    lines: [
      { productId: 'p01', optionId: '500', qty: 1, prep: 'Thái lát', deal: { pct: 25 }, picks: [{ batchId: 'NK-0112-01', productId: 'p01', amount: 500 }] },
      { productId: 'p14', qty: 1 },
    ] },
  { id: 'DH-24120318', channel: 'web', guest: guest('Lâm Quốc Bảo', '0932 118 765'), createdAt: T('06:48'), slot: '15:00 – 16:00', fulfillment: 'delivery', status: 'ready', payment: 'paid', payMethod: 'vietqr', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: 'Thôn 4, Tân Xã, Hòa Lạc', distanceKm: 2.4,
    lines: [{ productId: 'p19', qty: 1 }] },
  { id: 'DH-24120319', channel: 'web', guest: guest('Hồ Thị Thu', '0985 330 441'), createdAt: T('07:05'), slot: '15:00 – 16:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: 'Chợ Hòa Lạc, Thạch Hòa, Hòa Lạc', distanceKm: 1.8,
    lines: [{ productId: 'p03', optionId: '500', qty: 1, prep: 'Chặt khúc' }, { productId: 'p15', qty: 2 }] },
  { id: 'DH-24120320', channel: 'web', guest: guest('Phan Minh Khôi', '0903 447 812'), createdAt: T('07:15'), slot: '16:00 – 17:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'assigned', shipperId: 'u6', fee: 15000, address: 'Xóm Mới, Thạch Hòa, Hòa Lạc', distanceKm: 2.9,
    lines: [{ productId: 'p10', optionId: '1000', qty: 1, prep: 'Thái lát' }] },
  { id: 'DH-24120321', channel: 'web', guest: guest('Kiều Anh Thư', '0938 201 556'), createdAt: T('07:50'), slot: '16:00 – 17:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'unassigned', shipperId: null, fee: 15000, address: 'Thôn 1, Thạch Hòa, Hòa Lạc', distanceKm: 1.1,
    lines: [{ productId: 'p02', optionId: '500', qty: 1, prep: 'Thái lát' }, { productId: 'p04', qty: 2 }] },
  { id: 'DH-24120326', channel: 'web', guest: guest('Đặng Quốc Huy', '0938 991 220'), createdAt: T('07:55'), slot: '16:00 – 17:00', fulfillment: 'delivery', status: 'ready', payment: 'cod_pending', payMethod: 'cod', delivery: 'unassigned', shipperId: null, fee: 15000, address: 'Thôn 4, Tân Xã, Hòa Lạc', distanceKm: 1.7,
    lines: [{ productId: 'p01', optionId: '500', qty: 1, prep: 'Thái lát' }] },
  { id: 'DH-24120322', channel: 'web', guest: guest('Mạc Văn Lực', '0917 650 332'), createdAt: T('08:05'), slot: '16:00 – 17:00', fulfillment: 'delivery', status: 'preparing', payment: 'unpaid', payMethod: 'cod', delivery: 'unassigned', shipperId: null, fee: 30000, address: 'Thôn 5, Phú Cát, Quốc Oai', distanceKm: 6.8,
    lines: [{ productId: 'p06', optionId: '1000', qty: 1, prep: 'Nguyên miếng' }] },
  { id: 'DH-24120323', channel: 'web', guest: { name: 'Nhà hàng Lẩu Bò Hòa Lạc', phone: '024 3820 4411', group: 'wholesale' }, createdAt: T('06:40'), slot: '09:00 – 10:00', fulfillment: 'delivery', status: 'delivering', payment: 'paid', payMethod: 'bank', delivery: 'delivering', shipperId: 'u7', fee: 0, address: 'Ngã tư Hòa Lạc, Quốc lộ 21A, Hòa Lạc', distanceKm: 3.6, pickedAt: T('08:25'), startedAt: T('08:30'),
    lines: [{ productId: 'p14', qty: 6 }, { productId: 'p06', optionId: '1000', qty: 2, prep: 'Thái lát' }] },
  { id: 'DH-24120324', channel: 'web', guest: guest('Tô Hải Yến', '0909 884 120'), createdAt: T('07:32'), slot: '11:00 – 12:00', fulfillment: 'delivery', status: 'preparing', payment: 'paid', payMethod: 'vietqr', delivery: 'unassigned', shipperId: null, fee: 15000, address: 'Khu CNC Hòa Lạc, Thạch Thất', distanceKm: 1.5,
    lines: [
      { productId: 'p17', qty: 1 },
      { productId: 'p01', optionId: '500', qty: 1, prep: 'Thái miếng' },
    ] },
  { id: 'DH-24120325', channel: 'web', guest: guest('Lý Thanh Tâm', '0921 334 908'), createdAt: T('08:15'), slot: '10:00 – 11:00', fulfillment: 'pickup', status: 'preparing', payment: 'paid', payMethod: 'vietqr', delivery: 'none', shipperId: null, fee: 0, address: null,
    lines: [{ productId: 'p05', optionId: '500', qty: 1, prep: 'Thái lát' }, { productId: 'p08', qty: 2 }] },
  { id: 'DH-24120305', channel: 'web', guest: guest('Vũ Thị Ngọc', '0919 662 018'), createdAt: '2026-12-02T19:40:00', slot: '07:00 – 08:00', fulfillment: 'delivery', status: 'completed', payment: 'paid', payMethod: 'cod', delivery: 'delivered', shipperId: 'u6', fee: 15000, address: 'Thôn 2, Bình Yên, Hòa Lạc', distanceKm: 1.6, pickedAt: T('07:10'), startedAt: T('07:15'), deliveredAt: T('07:48'), codCollected: true, handoverId: 'BG-0013',
    lines: [{ productId: 'p01', optionId: '500', qty: 1, prep: 'Thái lát' }, { productId: 'p09', optionId: '1000', qty: 1, prep: 'Chặt miếng' }] },
  { id: 'DH-24120306', channel: 'web', guest: guest('Đinh Công Trứ', '0977 120 556'), createdAt: '2026-12-02T21:05:00', slot: '08:00 – 09:00', fulfillment: 'delivery', status: 'completed', payment: 'paid', payMethod: 'cod', delivery: 'delivered', shipperId: 'u6', fee: 15000, address: 'Thôn 3, Hạ Bằng, Thạch Thất', distanceKm: 2.1, pickedAt: T('08:02'), startedAt: T('08:05'), deliveredAt: T('08:35'), codCollected: true, handoverId: null,
    lines: [{ productId: 'p03', optionId: '1000', qty: 1, prep: 'Chặt khúc' }, { productId: 'p12', optionId: '300', qty: 1, prep: 'Thái lát' }] },
]

// Bổ sung thông tin cho đơn gốc
const OVERRIDES = {
  'DH-24120315': { payMethod: 'cod', distanceKm: 0.8 },
  'DH-24120314': { payMethod: 'vietqr', distanceKm: 1.3 },
  'DH-24120313': { payMethod: 'cod', distanceKm: 2.2, pickedAt: T('08:58'), startedAt: T('09:05') },
  'DH-24120312': { payMethod: 'debt', distanceKm: 1.4, pickedAt: T('07:40'), startedAt: T('07:45'), deliveredAt: T('08:12') },
  'DH-24120311': { payMethod: 'vietqr' },
  'DH-24120310': { payMethod: 'cod', distanceKm: 0.6 },
  'DH-24120309': { payMethod: 'cod', distanceKm: 2.6, pickedAt: T('07:55'), startedAt: T('08:00') },
  'DH-24120308': { payMethod: 'debt', distanceKm: 4.7, slot: '13:00 – 14:00' },
  'DH-24120207': { payMethod: 'vietqr' },
}

const by = (id) => staffOf(id)?.name ?? 'Hệ thống'

function buildHistory(o) {
  const h = []
  const c = new Date(o.createdAt)
  const at = (min) => new Date(c.getTime() + min * 60000).toISOString()
  h.push({ at: o.createdAt, title: 'Tạo đơn', description: 'Khách đặt trên website', by: 'Khách hàng', tone: 'neutral' })
  if (o.status === 'cancelled') {
    h.push({ at: at(40), title: 'Hủy đơn', description: o.cancelReason, by: by('u2'), tone: 'danger' })
    return h
  }
  const idx = FLOW.indexOf(o.status)
  const reached = (s) => idx >= FLOW.indexOf(s) || ['failed', 'returned'].includes(o.status)
  if (reached('preparing')) h.push({ at: at(8), title: 'Xác nhận & bắt đầu chuẩn bị', description: 'Đã liên hệ khách, chốt khung giờ', by: by('u2'), tone: 'warning' })
  if (reached('ready')) h.push({ at: o.pickedAt ? new Date(new Date(o.pickedAt).getTime() - 15 * 60000).toISOString() : at(45), title: 'Soạn xong & sẵn sàng', description: 'Đã soạn đủ hàng, đóng gói', by: by('u3'), tone: 'fresh' })
  if (o.shipperId) h.push({ at: o.pickedAt ?? at(50), title: 'Phân công giao hàng', description: `Shipper: ${by(o.shipperId)}`, by: by('u2'), tone: 'info' })
  if (o.startedAt) h.push({ at: o.startedAt, title: 'Shipper bắt đầu giao', by: by(o.shipperId), tone: 'info' })
  if (o.status === 'completed') h.push({ at: o.deliveredAt ?? at(90), title: o.fulfillment === 'pickup' ? 'Khách đã nhận hàng' : 'Giao thành công', description: o.payMethod === 'cod' ? 'Đã thu COD' : undefined, by: o.shipperId ? by(o.shipperId) : by('u3'), tone: 'fresh' })
  if (o.status === 'failed') h.push({ at: T('08:42'), title: 'Giao thất bại', description: o.failReason, by: by(o.shipperId), tone: 'danger' })
  return h
}

function enrich(o) {
  const x = { ...o, ...(OVERRIDES[o.id] ?? {}) }
  x.payMethod ??= 'cod'
  // Số tiền khách đã thanh toán trước (chuyển khoản / ví); COD thu khi giao
  x.paid = (x.payment === 'paid' && x.payMethod !== 'cod') || x.payment === 'refunded' ? orderTotal(x) : 0
  if (x.status === 'completed' && x.payMethod === 'cod' && x.codCollected == null) x.codCollected = true
  x.history = buildHistory(x)
  x.notes = x.notes ?? []
  return x
}

export const seedOrders = [...baseOrders, ...extraOrders]
  .map(enrich)
  .map((o) => {
    if (o.id === 'DH-24120315') o.notes = [{ at: T('08:10'), by: 'Lê Thị Hòa', text: 'Khách quen — thái thăn bò thật mỏng, chia 2 túi.' }]
    if (o.id === 'DH-24120312') o.notes = [{ at: T('06:15'), by: 'Lê Thị Hòa', text: 'Khách sỉ, công nợ 7 ngày. Xuất hóa đơn cuối tuần.' }]
    if (o.id === 'DH-24120309') o.notes = [{ at: T('08:45'), by: 'Võ Minh Tuấn', text: 'Đã gọi 3 lần không nghe máy. Hàng mang về tủ mát lúc 08:50.' }]
    return o
  })
  .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

export const SLOTS = ['05:00 – 06:00', '06:00 – 07:00', '07:00 – 08:00', '08:00 – 09:00', '09:00 – 10:00', '10:00 – 11:00', '11:00 – 12:00', '13:00 – 14:00', '14:00 – 15:00', '15:00 – 16:00', '16:00 – 17:00', '17:00 – 18:00', '18:00 – 19:00']

const slotMinutes = (slot) => {
  const m = String(slot ?? '').match(/(\d{1,2})\s*:\s*(\d{2})(?:\s*[–-]\s*(\d{1,2})\s*:\s*(\d{2}))?/)
  if (!m) return [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]
  const start = Number(m[1]) * 60 + Number(m[2])
  const end = m[3] != null ? Number(m[3]) * 60 + Number(m[4]) : start
  return [start, end]
}

/** Sắp xếp khung giờ từ nhỏ tới lớn theo giờ bắt đầu, rồi giờ kết thúc */
export function compareSlot(a, b) {
  const [sa, ea] = slotMinutes(a)
  const [sb, eb] = slotMinutes(b)
  return sa - sb || ea - eb || String(a ?? '').localeCompare(String(b ?? ''))
}

export const sellableProducts = products.filter((p) => p.status === 'selling')
