// Mock riêng module Truy xuất — dẫn xuất từ @/mocks/data.
import { lots, products, store, orders, productOf, supplierOf, staffOf, customerOf } from '@/mocks/data'
import { daysLeft } from '@/lib/format'
import { createStore, useStore } from './components/store'

export const SHOP = store
export const STAFF_NAME = (id) => staffOf(id)?.name ?? '—'

// Lô đã lưu trữ (không còn trong danh sách lô đang quản lý) — dùng cho vụ thu hồi cũ.
export const ARCHIVED_LOTS = [
  { id: 'L-1118-02', productId: 'p10', supplierId: 's3', supplierLot: 'LA-5302', receivedAt: '2026-11-18', producedAt: '2026-11-18', expiry: '2026-11-21', qty: 0, reserved: 0, location: 'Đã tiêu hủy', storage: 'chilled', status: 'recalled', parent: null },
]

// ---------- Thông tin truy xuất bổ sung theo lô ----------
// public: chỉ các trường đánh dấu công khai mới được hiển thị trên trang QR.
const ROOT_TRACE = {
  'L-1203-01': {
    receipt: 'PN-1203-004', po: 'PO-1202-011', receivedTime: '05:20', receivedBy: 'u3', slaughterAt: '2026-12-02', slaughterHouse: 'Lò mổ Tân Thành, Trảng Bom',
    origin: 'Heo nuôi tại Trảng Bom, Đồng Nai', qc: { time: '05:35', by: 'u2', temp: 2.8, result: 'Đạt', note: 'Màu hồng tươi, đàn hồi tốt, không mùi lạ' }, waste: 230,
    docs: [
      { id: 'd1', name: 'Giấy chứng nhận kiểm dịch vận chuyển', no: 'KD-DN-3381/2026', issuer: 'Chi cục Chăn nuôi & Thú y Đồng Nai', public: true },
      { id: 'd2', name: 'Phiếu kiểm tra cảm quan khi nhận', no: 'QC-1203-004', issuer: 'FreshMeat Q3', public: true },
      { id: 'd3', name: 'Hóa đơn GTGT nhà cung cấp', no: 'HĐ 0012871', issuer: 'Trang trại Heo Sạch Đồng Nai', public: false },
    ],
    internalNote: 'NCC giảm 2.000 ₫/kg theo hợp đồng tháng 12. Xe lạnh 51C-224.18, nhiệt độ thùng 3°C.',
  },
  'L-1202-04': {
    receipt: 'PN-1202-006', po: 'PO-1201-019', receivedTime: '05:40', receivedBy: 'u4', slaughterAt: '2026-12-01', slaughterHouse: 'Lò mổ Tân Thành, Trảng Bom',
    origin: 'Heo nuôi tại Trảng Bom, Đồng Nai', qc: { time: '05:55', by: 'u2', temp: 3.1, result: 'Đạt', note: '' }, waste: 120,
    docs: [
      { id: 'd1', name: 'Giấy chứng nhận kiểm dịch vận chuyển', no: 'KD-DN-3374/2026', issuer: 'Chi cục Chăn nuôi & Thú y Đồng Nai', public: true },
      { id: 'd2', name: 'Hóa đơn GTGT nhà cung cấp', no: 'HĐ 0012850', issuer: 'Trang trại Heo Sạch Đồng Nai', public: false },
    ],
    internalNote: 'Ưu tiên xuất trước (FEFO) — HSD 04/12.',
  },
  'L-1201-07': {
    receipt: 'PN-1201-003', po: 'PO-1130-008', receivedTime: '05:15', receivedBy: 'u3', slaughterAt: '2026-11-30', slaughterHouse: 'Lò mổ Tân Thành, Trảng Bom',
    origin: 'Heo nuôi tại Trảng Bom, Đồng Nai', qc: { time: '05:30', by: 'u3', temp: 5.6, result: 'Đạt có lưu ý', note: 'Nhiệt độ thùng xe 5,6°C (ngưỡng 4°C) — đã ghi nhận với NCC' }, waste: 32,
    docs: [
      { id: 'd1', name: 'Giấy chứng nhận kiểm dịch vận chuyển', no: 'KD-DN-3352/2026', issuer: 'Chi cục Chăn nuôi & Thú y Đồng Nai', public: true },
      { id: 'd2', name: 'Biên bản nhiệt độ xe lạnh', no: 'NĐ-1201-003', issuer: 'FreshMeat Q3', public: false },
      { id: 'd3', name: 'Hóa đơn GTGT nhà cung cấp', no: 'HĐ 0012799', issuer: 'Trang trại Heo Sạch Đồng Nai', public: false },
    ],
    internalNote: 'Nhiệt độ xe vượt ngưỡng khi nhận. NCC cam kết đổi trả nếu phát sinh khiếu nại.',
  },
  'L-1130-03': {
    receipt: 'PN-1130-002', po: 'PO-1129-004', receivedTime: '06:00', receivedBy: 'u4', slaughterAt: null, slaughterHouse: null,
    origin: 'Bò nuôi tại Củ Chi, TP.HCM', qc: { time: '06:10', by: 'u2', temp: 2.5, result: 'Đạt', note: '' }, waste: 0,
    docs: [{ id: 'd1', name: 'Hóa đơn bán hàng HTX', no: 'HĐ 0003120', issuer: 'HTX Bò Củ Chi', public: false }],
    internalNote: 'Còn 1,2 kg hết hạn — chờ lập phiếu hủy.',
  },
  'L-1202-01': {
    receipt: 'PN-1128-001', po: 'PO-1125-002', receivedTime: '07:30', receivedBy: 'u2', slaughterAt: '2026-11-20', slaughterHouse: 'Teys Australia (Est. 0001)',
    origin: 'Bò Úc nhập khẩu (Queensland)', qc: { time: '07:45', by: 'u2', temp: 1.9, result: 'Đạt', note: '' }, waste: 160,
    docs: [
      { id: 'd1', name: 'Giấy chứng nhận vệ sinh thú y (Health Certificate)', no: 'AU-HC-77821', issuer: 'Department of Agriculture, Australia', public: true },
      { id: 'd2', name: 'Tờ khai hải quan nhập khẩu', no: '105822164530', issuer: 'Chi cục HQ Cát Lái', public: false },
    ],
    internalNote: '',
  },
}

const DEFAULT_ROOT = (lot) => ({
  receipt: `PN-${lot.receivedAt.slice(5, 7)}${lot.receivedAt.slice(8, 10)}-0${lot.id.slice(-1)}`, po: null, receivedTime: '06:00', receivedBy: 'u3', slaughterAt: null, slaughterHouse: null,
  origin: productOf(lot.productId)?.origin, qc: { time: '06:15', by: 'u2', temp: 3.0, result: 'Đạt', note: '' }, waste: 0, docs: [], internalNote: '',
})

const PROCESS_TRACE = {
  'SC-1203-01': { processedTime: '06:40', packedTime: '07:10', by: 'u4', method: 'Lọc da, xay 2 lần, đóng khay 300 g hút chân không', inputs: [{ lotId: 'L-1202-04', weight: 4800 }, { lotId: 'L-1203-01', weight: 4600 }], produced: 30, loss: 280, internalNote: 'Trộn 2 lô cùng NCC theo quy trình QT-SC-02.' },
  'SC-1203-02': { processedTime: '07:00', packedTime: '07:25', by: 'u3', method: 'Thái lát 2 mm, xếp khay 250 g', inputs: [{ lotId: 'L-1202-01', weight: 7800 }], produced: 30, loss: 300, internalNote: '' },
  'SC-1203-03': { processedTime: '07:20', packedTime: '07:45', by: 'u4', method: 'Chặt miếng, ướp sốt ram, chia phần 350 g', inputs: [{ lotId: 'L-1203-02', weight: 5800 }], produced: 16, loss: 200, internalNote: 'Sốt ướp mẻ S-1203.' },
}

// ---------- Mã gói (QR theo gói) ----------
export const PACKS = [
  { id: 'PK-1203-0041', lotId: 'SC-1203-01', productId: 'p04', weight: 305, packedAt: '2026-12-03T07:12:00', expiry: '2026-12-04', status: 'sold' },
  { id: 'PK-1203-0042', lotId: 'SC-1203-01', productId: 'p04', weight: 312, packedAt: '2026-12-03T07:14:00', expiry: '2026-12-04', status: 'sold' },
  { id: 'PK-1203-0043', lotId: 'SC-1203-01', productId: 'p04', weight: 298, packedAt: '2026-12-03T07:15:00', expiry: '2026-12-04', status: 'in_stock' },
  { id: 'PK-1203-0044', lotId: 'SC-1203-01', productId: 'p04', weight: 301, packedAt: '2026-12-03T07:16:00', expiry: '2026-12-04', status: 'in_stock' },
  { id: 'PK-1203-0045', lotId: 'SC-1203-01', productId: 'p04', weight: 307, packedAt: '2026-12-03T07:17:00', expiry: '2026-12-04', status: 'in_stock' },
  { id: 'PK-1203-0101', lotId: 'L-1202-01', productId: 'p05', weight: 524, packedAt: '2026-12-03T06:50:00', expiry: '2026-12-06', status: 'in_stock' },
  { id: 'PK-1201-0015', lotId: 'L-1201-07', productId: 'p02', weight: 498, packedAt: '2026-12-01T15:30:00', expiry: '2026-12-03', status: 'sold' },
  { id: 'PK-1130-0009', lotId: 'L-1130-03', productId: 'p06', weight: 512, packedAt: '2026-11-30T09:40:00', expiry: '2026-12-02', status: 'invalidated', invalidReason: 'In sai trọng lượng (ghi 0,62 kg) — đã thay bằng mã PK-1130-0010', invalidAt: '2026-11-30T10:05:00', invalidBy: 'u2' },
  { id: 'PK-1130-0010', lotId: 'L-1130-03', productId: 'p06', weight: 512, packedAt: '2026-11-30T10:06:00', expiry: '2026-12-02', status: 'sold' },
]

// ---------- Lịch sử bán theo lô (bổ sung ngoài orders dùng chung) ----------
const S = (orderId, at, customerId, channel, w, extra = {}) => ({ orderId, at, customerId, channel, weight: w, ...extra })
const EXTRA_SALES = {
  'L-1203-01': [S('HD-POS-008790', '2026-12-03T07:05:00', null, 'pos', 450), S('HD-POS-008801', '2026-12-03T07:48:00', 'c8', 'pos', 520), S('DH-24120301', '2026-12-03T06:20:00', 'c2', 'social', 800)],
  'L-1202-04': [S('DH-24120219', '2026-12-02T16:40:00', 'c1', 'social', 600), S('HD-POS-008744', '2026-12-02T18:12:00', null, 'pos', 1000)],
  'L-1201-07': [
    S('DH-24120313', '2026-12-03T06:55:00', 'c5', 'phone', 498, { packId: 'PK-1201-0015' }),
    S('DH-24120122', '2026-12-01T16:20:00', 'c1', 'social', 700),
    S('DH-24120125', '2026-12-01T17:45:00', 'c2', 'social', 500),
    S('DH-24120131', '2026-12-01T18:10:00', 'c3', 'phone', 4000),
    S('HD-POS-008602', '2026-12-01T17:02:00', null, 'pos', 350),
    S('HD-POS-008611', '2026-12-01T18:30:00', null, 'pos', 600),
    S('DH-24120204', '2026-12-02T07:40:00', 'c8', 'phone', 500),
    S('DH-24120208', '2026-12-02T08:00:00', 'c6', 'phone', 6000),
    S('HD-POS-008655', '2026-12-02T09:15:00', null, 'pos', 420),
    S('DH-24120211', '2026-12-02T10:30:00', 'c7', 'social', 300),
    S('DH-24120215', '2026-12-02T15:10:00', 'c4', 'social', 500),
    S('HD-POS-008702', '2026-12-02T17:40:00', null, 'pos', 800),
    S('DH-24120223', '2026-12-02T18:05:00', 'c1', 'phone', 1000),
    S('DH-24120226', '2026-12-02T19:00:00', 'c3', 'phone', 3000),
  ],
  'L-1130-03': [S('DH-24120102', '2026-12-01T09:20:00', 'c3', 'phone', 2500), S('HD-POS-008590', '2026-11-30T17:10:00', null, 'pos', 512, { packId: 'PK-1130-0010' })],
  'SC-1203-01': [
    S('HD-POS-008809', '2026-12-03T07:40:00', null, 'pos', null, { qty: 1, packId: 'PK-1203-0041' }),
    S('HD-POS-008815', '2026-12-03T08:02:00', 'c2', 'pos', null, { qty: 2 }),
    S('DH-24120316', '2026-12-03T08:15:00', 'c1', 'social', null, { qty: 2 }),
  ],
}

// Gói đã bán trong đơn dùng chung (orders không lưu mã gói)
const ORDER_PACKS = { 'HD-POS-008812': 'PK-1203-0042' }

// ---------- Tra cứu ----------
const ALL_LOTS = [...lots, ...ARCHIVED_LOTS]

// Trạng thái thay đổi trong phiên (khóa lô / thu hồi / vô hiệu mã)
export const overridesStore = createStore({ lots: {}, packs: {} })

export const findLot = (id) => {
  const base = ALL_LOTS.find((l) => l.id === id)
  if (!base) return null
  const o = overridesStore.get().lots[id]
  return o ? { ...base, ...o } : base
}
export const findPack = (id) => {
  const base = PACKS.find((p) => p.id === id)
  if (!base) return null
  const o = overridesStore.get().packs[id]
  return o ? { ...base, ...o } : base
}
export const useOverrides = () => useStore(overridesStore)

export const rootTraceOf = (lot) => ({ ...DEFAULT_ROOT(lot), ...(ROOT_TRACE[lot.id] ?? {}) })
export const processTraceOf = (lot) => PROCESS_TRACE[lot.id] ?? { processedTime: '07:00', packedTime: '07:30', by: 'u4', method: 'Sơ chế tại cửa hàng', inputs: (lot.parent ?? []).map((id) => ({ lotId: id, weight: null })), produced: lot.qty, loss: 0, internalNote: '' }

export const childLotsOf = (id) => lots.filter((l) => l.parent?.includes(id)).map((l) => findLot(l.id))
export const packsOfLot = (id) => PACKS.filter((p) => p.lotId === id).map((p) => findPack(p.id))

/** Các lần bán trực tiếp từ lô (orders dùng chung + bổ sung) */
export function salesOf(lotId) {
  const lot = findLot(lotId)
  if (!lot) return []
  const fromOrders = orders.flatMap((o) =>
    o.lines
      .filter((l) => l.lotId === lotId && l.productId === lot.productId)
      .map((l) => ({ orderId: o.id, at: o.createdAt, customerId: o.customerId, channel: o.channel, weight: l.actualWeight ?? l.orderedWeight, qty: l.qty, status: o.status, packId: ORDER_PACKS[o.id] })),
  )
  const seen = new Set(fromOrders.map((s) => s.orderId))
  return [...fromOrders, ...(EXTRA_SALES[lotId] ?? []).filter((s) => !seen.has(s.orderId))].map((s) => ({ ...s, lotId })).sort((a, b) => b.at.localeCompare(a.at))
}

/** Phạm vi ảnh hưởng của một lô: lô con, gói, đơn đã bán, tồn còn lại */
export function impactOf(lotId) {
  const lot = findLot(lotId)
  if (!lot) return null
  const childLots = childLotsOf(lotId)
  const packs = [...packsOfLot(lotId), ...childLots.flatMap((c) => packsOfLot(c.id))]
  const sales = [...salesOf(lotId), ...childLots.flatMap((c) => salesOf(c.id).map((s) => ({ ...s, via: c.id })))].sort((a, b) => b.at.localeCompare(a.at))
  const product = productOf(lot.productId)
  return {
    lot,
    product,
    childLots,
    packs,
    sales,
    stock: [{ lot, product, qty: lot.qty, unitCount: lot.unitCount }, ...childLots.map((c) => ({ lot: c, product: productOf(c.productId), qty: c.qty, unitCount: c.unitCount }))],
    customers: [...new Set(sales.map((s) => s.customerId).filter(Boolean))],
  }
}

/** Nhận diện mã: gói / lô sơ chế / lô nhập */
export function resolveCode(raw) {
  const code = (raw ?? '').trim().toUpperCase()
  if (!code) return null
  const pack = findPack(code)
  if (pack) return { kind: 'pack', code, pack, lot: findLot(pack.lotId) }
  const lot = findLot(code)
  if (lot) return { kind: lot.parent ? 'processed' : 'lot', code, lot }
  return null
}

export const KIND_LABEL = { pack: 'Mã gói', processed: 'Lô sơ chế', lot: 'Lô nhập' }

/** Trạng thái lưu hành cho trang công khai & nội bộ */
export const PUBLIC_STATUS = {
  active: { label: 'Đang lưu hành', tone: 'fresh' },
  expired: { label: 'Hết hạn sử dụng', tone: 'danger' },
  recalled: { label: 'BỊ THU HỒI', tone: 'danger' },
  invalidated: { label: 'Mã đã vô hiệu hóa', tone: 'neutral' },
  suspended: { label: 'Tạm ngừng bán', tone: 'warning' },
}

export function statusOf({ pack, lot, rootLots }) {
  const involved = [lot, ...(rootLots ?? [])].filter(Boolean)
  if (pack?.status === 'invalidated') return 'invalidated'
  if (involved.some((l) => l.status === 'recalled')) return 'recalled'
  const expiry = pack?.expiry ?? lot?.expiry
  if (lot?.status === 'expired' || daysLeft(expiry) < 0) return 'expired'
  if (['locked', 'quarantine'].includes(lot?.status)) return 'suspended'
  return 'active'
}

/** Dựng toàn bộ chuỗi truy xuất cho một mã */
export function buildTrace(raw) {
  const r = resolveCode(raw)
  if (!r) return null
  const { kind, code, pack } = r
  const lot = r.lot
  const product = productOf(pack?.productId ?? lot.productId)
  const processed = lot.parent ? lot : null
  const rootLots = lot.parent ? lot.parent.map(findLot).filter(Boolean) : [lot]
  const childLots = kind === 'lot' ? childLotsOf(lot.id) : []
  const packs = kind === 'pack' ? [pack] : kind === 'processed' ? packsOfLot(lot.id) : [...packsOfLot(lot.id), ...childLots.flatMap((c) => packsOfLot(c.id))]
  const supplierIds = [...new Set(rootLots.map((l) => l.supplierId).filter(Boolean))]
  let sales
  if (kind === 'pack') sales = salesOf(lot.id).filter((s) => s.packId === pack.id)
  else if (kind === 'processed') sales = salesOf(lot.id)
  else sales = impactOf(lot.id).sales
  const status = statusOf({ pack, lot, rootLots })
  const procTrace = processed ? processTraceOf(processed) : null
  const roots = rootLots.map((l) => ({ lot: l, product: productOf(l.productId), supplier: supplierOf(l.supplierId), trace: rootTraceOf(l), input: procTrace?.inputs.find((i) => i.lotId === l.id)?.weight }))

  // Dòng thời gian
  const events = []
  roots.forEach(({ lot: l, trace: t }) => {
    if (t.slaughterAt) events.push({ at: `${t.slaughterAt}T00:00:00`, dateOnly: true, kind: 'slaughter', title: `Giết mổ — ${l.id}`, description: t.slaughterHouse, tone: 'neutral' })
    events.push({ at: `${l.receivedAt}T${t.receivedTime}:00`, kind: 'receive', title: `Nhập hàng ${l.id}`, description: `${supplierOf(l.supplierId)?.name ?? '—'} · phiếu ${t.receipt} · ${STAFF_NAME(t.receivedBy)}`, tone: 'info' })
    events.push({ at: `${l.receivedAt}T${t.qc.time}:00`, kind: 'qc', title: `Kiểm tra chất lượng: ${t.qc.result}`, description: `${t.qc.temp.toLocaleString('vi-VN')}°C · ${STAFF_NAME(t.qc.by)}${t.qc.note ? ' · ' + t.qc.note : ''}`, tone: t.qc.result === 'Đạt' ? 'fresh' : 'warning' })
  })
  if (processed) {
    events.push({ at: `${processed.producedAt}T${procTrace.processedTime}:00`, kind: 'process', title: `Sơ chế ${processed.id}`, description: `${procTrace.method} · ${STAFF_NAME(procTrace.by)}`, tone: 'primary' })
    events.push({ at: `${processed.producedAt}T${procTrace.packedTime}:00`, kind: 'pack', title: `Đóng gói ${procTrace.produced} đơn vị`, description: `Hao hụt sơ chế ${procTrace.loss} g`, tone: 'primary' })
  }
  if (pack) events.push({ at: pack.packedAt, kind: 'pack', title: `Đóng gói mã ${pack.id}`, description: `Trọng lượng thực tế ${pack.weight} g`, tone: 'primary' })
  sales.slice(0, 6).forEach((s) => events.push({ at: s.at, kind: 'sale', title: `Bán — ${s.orderId}`, description: s.via ? `Qua lô ${s.via}` : undefined, tone: 'fresh' }))
  if (sales.length > 6) events.push({ at: sales[6].at, kind: 'sale', title: `… và ${sales.length - 6} lần bán khác`, tone: 'neutral' })
  if (pack?.status === 'invalidated') events.push({ at: pack.invalidAt, kind: 'invalid', title: 'Vô hiệu hóa mã gói', description: pack.invalidReason, tone: 'danger' })
  ;[lot, ...rootLots].forEach((l) => {
    if (l.status === 'recalled') events.push({ at: l.recalledAt ?? '2026-12-03T08:20:00', kind: 'recall', title: `Thu hồi lô ${l.id}`, description: l.lockReason ?? 'Khóa bán, cách ly tồn kho', tone: 'danger' })
    if (l.status === 'locked') events.push({ at: l.lockedAt ?? '2026-12-03T06:30:00', kind: 'lock', title: `Khóa lô ${l.id}`, description: l.lockReason, tone: 'danger' })
  })
  const uniq = new Map()
  events.forEach((e) => uniq.set(e.title + e.at, e))
  const timeline = [...uniq.values()].sort((a, b) => a.at.localeCompare(b.at))

  return { kind, code, pack, lot, product, processed, procTrace, roots, rootLots, childLots, packs, suppliers: supplierIds.map(supplierOf), sales, status, timeline, expiry: pack?.expiry ?? lot.expiry }
}

/** Khối lượng nhập/đã dùng/còn lại của một lô gốc */
export function lotBalance(lot) {
  const t = rootTraceOf(lot)
  const sold = salesOf(lot.id).reduce((s, x) => s + (x.weight ?? 0), 0)
  const processed = Object.values(PROCESS_TRACE).flatMap((p) => p.inputs).filter((i) => i.lotId === lot.id).reduce((s, i) => s + (i.weight ?? 0), 0)
  const received = lot.qty + sold + processed + (t.waste ?? 0)
  return { received, sold, processed, waste: t.waste ?? 0, stock: lot.qty }
}

// ---------- Hướng dẫn công khai ----------
export const STORAGE_GUIDE = {
  chilled: 'Bảo quản mát 0–4°C. Dùng hết trong ngày sau khi mở bao bì. Không để ở nhiệt độ phòng quá 2 giờ.',
  frozen: 'Bảo quản đông ≤ −18°C. Rã đông trong ngăn mát 8–12 giờ; không cấp đông lại sau khi rã đông.',
  ambient: 'Bảo quản nơi khô ráo, thoáng mát, tránh ánh nắng trực tiếp.',
}
export const USAGE_GUIDE = {
  heo: 'Rửa sơ, nấu chín kỹ (nhiệt độ lõi ≥ 71°C) trước khi dùng.',
  bo: 'Có thể dùng tái/chín vừa. Trẻ nhỏ, phụ nữ mang thai nên dùng chín kỹ.',
  ga: 'Nấu chín hoàn toàn (≥ 74°C). Rửa tay và dụng cụ sau khi sơ chế thịt gà sống.',
  noitang: 'Sơ chế với muối/giấm, rửa sạch, nấu chín kỹ.',
  soche: 'Đã sơ chế sẵn — nấu chín kỹ, dùng trong ngày.',
  khac: 'Xem hướng dẫn trên bao bì.',
}

// ---------- Lịch sử in tem ----------
export const TEMPLATES = [
  { id: '50x30', label: '50 × 30 mm', w: 50, h: 30, hint: 'Khay / túi nhỏ' },
  { id: '40x30', label: '40 × 30 mm', w: 40, h: 30, hint: 'Gói cân sẵn' },
  { id: '58x40', label: '58 × 40 mm', w: 58, h: 40, hint: 'Thùng / túi lớn' },
]

export const printStore = createStore([
  { id: 'IN-0318', at: '2026-12-03T07:20:00', by: 'u4', mode: 'pack', code: 'PK-1203-0041 → 0045', codes: ['PK-1203-0041', 'PK-1203-0042', 'PK-1203-0043', 'PK-1203-0044', 'PK-1203-0045'], lotId: 'SC-1203-01', productId: 'p04', count: 5, template: '40x30', reprint: false, reason: '', scan: 'ok' },
  { id: 'IN-0317', at: '2026-12-03T06:05:00', by: 'u3', mode: 'lot', code: 'L-1203-01', lotId: 'L-1203-01', productId: 'p01', count: 40, template: '50x30', reprint: false, reason: '', scan: 'ok' },
  { id: 'IN-0316', at: '2026-12-03T06:58:00', by: 'u3', mode: 'pack', code: 'PK-1203-0101', codes: ['PK-1203-0101'], lotId: 'L-1202-01', productId: 'p05', count: 1, template: '40x30', reprint: false, reason: '', scan: null },
  { id: 'IN-0309', at: '2026-12-02T06:10:00', by: 'u4', mode: 'lot', code: 'L-1202-04', lotId: 'L-1202-04', productId: 'p01', count: 20, template: '50x30', reprint: true, reason: 'Tem bị nhòe do hơi nước tủ mát', scan: 'ok' },
  { id: 'IN-0301', at: '2026-11-30T10:06:00', by: 'u2', mode: 'pack', code: 'PK-1130-0010', codes: ['PK-1130-0010'], lotId: 'L-1130-03', productId: 'p06', count: 1, template: '40x30', reprint: true, reason: 'Thay tem sai trọng lượng (PK-1130-0009 đã vô hiệu)', scan: 'ok' },
])

// ---------- Vụ thu hồi ----------
const contactsFor = (sales, preset = {}) =>
  sales.map((s) => ({ ...s, contact: preset[s.orderId]?.contact ?? 'none', returned: preset[s.orderId]?.returned ?? 0, resolution: preset[s.orderId]?.resolution ?? '', refund: preset[s.orderId]?.refund ?? 0, note: preset[s.orderId]?.note ?? '' }))

export const CONTACT_STATUS = {
  none: { label: 'Chưa liên hệ', tone: 'warning' },
  called: { label: 'Đã gọi', tone: 'info' },
  sms: { label: 'Đã SMS', tone: 'info' },
  refunded: { label: 'Đã hoàn tiền', tone: 'fresh' },
  unreachable: { label: 'Không liên lạc được', tone: 'danger' },
}

export const RECALL_REASONS = ['Khách phản ánh chất lượng (mùi, màu lạ)', 'NCC thông báo thu hồi', 'Kết quả kiểm nghiệm không đạt', 'Sai lệch nhiệt độ bảo quản', 'Sai thông tin nguồn gốc / HSD']

const initialRecalls = () => {
  const imp = impactOf('L-1201-07')
  return [
    {
      id: 'TH-2612-01', lotId: 'L-1201-07', status: 'active', severity: 'high', createdAt: '2026-12-03T08:20:00', createdBy: 'u2',
      reason: 'Khách phản ánh chất lượng (mùi, màu lạ)', detail: 'Phản ánh FB-1203-01 từ mã gói PK-1201-0015 (mùi lạ). Khi nhận lô, nhiệt độ thùng xe 5,6°C vượt ngưỡng. Thu hồi phòng ngừa toàn bộ lô.', feedbackId: 'FB-1203-01',
      quarantine: true, publicWarning: true,
      publicMessage: 'Lô hàng này đang được cửa hàng thu hồi để kiểm tra chất lượng. Vui lòng NGỪNG SỬ DỤNG sản phẩm và liên hệ cửa hàng để được hoàn tiền hoặc đổi hàng.',
      stockQuarantined: imp.lot.qty,
      orders: contactsFor(imp.sales, {
        'DH-24120313': { contact: 'refunded', returned: 498, resolution: 'refund', refund: 72000, note: 'Khách mang trả tại quầy' },
        'DH-24120131': { contact: 'called', note: 'Quán đã dùng 3 kg, còn 1 kg sẽ gửi lại' },
        'DH-24120208': { contact: 'sms' },
        'DH-24120122': { contact: 'called', returned: 300, resolution: 'exchange', note: 'Đổi sang nạc vai lô L-1203-01? — chờ xác nhận' },
      }),
      timeline: [
        { at: '2026-12-03T07:05:00', by: 'Khách', title: 'Phản ánh mùi lạ qua trang QR (PK-1201-0015)', tone: 'warning' },
        { at: '2026-12-03T08:20:00', by: 'Trần Văn Phúc', title: 'Khóa lô L-1201-07, mở vụ thu hồi', description: 'Lý do: Khách phản ánh chất lượng', tone: 'danger' },
        { at: '2026-12-03T08:22:00', by: 'Lê Thị Hòa', title: 'Cách ly 3,1 kg tồn sang Khu cách ly', tone: 'warning' },
        { at: '2026-12-03T08:23:00', by: 'Trần Văn Phúc', title: 'Bật cảnh báo công khai trên trang truy xuất', tone: 'danger' },
        { at: '2026-12-03T08:40:00', by: 'Phạm Thị Lan', title: 'Hoàn tiền DH-24120313 — 72.000 ₫', tone: 'fresh' },
        { at: '2026-12-03T08:55:00', by: 'Phạm Thị Lan', title: 'Gọi điện 2 khách, gửi SMS 1 khách', tone: 'info' },
      ],
    },
    {
      id: 'TH-2611-02', lotId: 'L-1118-02', status: 'closed', severity: 'medium', createdAt: '2026-11-19T10:30:00', createdBy: 'u1', closedAt: '2026-11-22T17:00:00',
      reason: 'NCC thông báo thu hồi', detail: 'Trại Gà Ta Long An thông báo mẫu đối chứng lô LA-5302 không đạt chỉ tiêu vi sinh. Thu hồi toàn bộ.',
      quarantine: true, publicWarning: true, publicMessage: 'Lô hàng đã được thu hồi. Liên hệ cửa hàng để được hỗ trợ.', stockQuarantined: 4200,
      outcome: 'Thu hồi hoàn tất', outcomeNote: 'Thu hồi 5/6 đơn (92% khối lượng), hoàn tiền 4 khách, đổi hàng 1 khách; tiêu hủy 4,2 kg tồn có biên bản. NCC bồi hoàn 100%.',
      orders: [
        { orderId: 'DH-24111904', at: '2026-11-18T16:20:00', customerId: 'c1', channel: 'social', weight: 1000, contact: 'refunded', returned: 1000, resolution: 'refund', refund: 98000, note: '' },
        { orderId: 'DH-24111907', at: '2026-11-18T17:40:00', customerId: 'c5', channel: 'phone', weight: 500, contact: 'refunded', returned: 500, resolution: 'refund', refund: 49000, note: '' },
        { orderId: 'DH-24111912', at: '2026-11-19T07:10:00', customerId: 'c6', channel: 'phone', weight: 5000, contact: 'called', returned: 4600, resolution: 'exchange', refund: 0, note: 'Đổi sang lô L-1119-01' },
        { orderId: 'HD-POS-008122', at: '2026-11-18T18:05:00', customerId: null, channel: 'pos', weight: 400, contact: 'unreachable', returned: 0, resolution: '', refund: 0, note: 'Khách lẻ, không có liên hệ' },
        { orderId: 'DH-24111915', at: '2026-11-19T08:30:00', customerId: 'c8', channel: 'social', weight: 600, contact: 'refunded', returned: 600, resolution: 'refund', refund: 58800, note: '' },
        { orderId: 'DH-24111918', at: '2026-11-19T09:00:00', customerId: 'c2', channel: 'social', weight: 300, contact: 'refunded', returned: 300, resolution: 'refund', refund: 29400, note: '' },
      ],
      timeline: [
        { at: '2026-11-19T10:30:00', by: 'Trần Văn Phúc', title: 'Mở vụ thu hồi, khóa lô L-1118-02', tone: 'danger' },
        { at: '2026-11-19T11:00:00', by: 'Lê Thị Hòa', title: 'Liên hệ 6 khách', tone: 'info' },
        { at: '2026-11-20T16:00:00', by: 'Lê Thị Hòa', title: 'Tiêu hủy 4,2 kg tồn (biên bản HH-1120-02)', tone: 'warning' },
        { at: '2026-11-22T17:00:00', by: 'Trần Văn Phúc', title: 'Đóng vụ: Thu hồi hoàn tất', tone: 'fresh' },
      ],
    },
  ]
}

export const recallStore = createStore(initialRecalls())
export const useRecalls = () => useStore(recallStore)

export const activeRecallForLots = (ids) => recallStore.get().find((r) => r.status === 'active' && ids.includes(r.lotId))

// Áp dụng trạng thái thu hồi lên lô L-1201-07 (dữ liệu chung đã là 'recalled') — đảm bảo nhất quán khi tạo vụ mới.
export function lockLotForRecall(lotId, reason, quarantine) {
  overridesStore.set((s) => ({ ...s, lots: { ...s.lots, [lotId]: { status: 'recalled', lockReason: reason, recalledAt: nowIso(), location: quarantine ? 'Khu cách ly' : findLot(lotId)?.location } } }))
}

export const customerName = (id) => (id ? customerOf(id)?.name : null)

/** Sản phẩm có lô để in tem */
export const productsWithLots = () => products.filter((p) => lots.some((l) => l.productId === p.id))

/** Thời điểm "bây giờ" trong demo: ngày 03/12/2026 + giờ hiện tại */
export const nowIso = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `2026-12-03T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** Tiến độ một vụ thu hồi */
export const recallProgress = (r) => {
  const total = r.orders.length
  const contacted = r.orders.filter((o) => o.contact !== 'none').length
  const refunded = r.orders.filter((o) => o.contact === 'refunded' || o.resolution).length
  return { total, contacted, refunded, refund: r.orders.reduce((n, o) => n + (o.refund ?? 0), 0) }
}

/** Đường dẫn trang truy xuất công khai nhúng trong QR */
export const traceUrl = (code) => `${typeof window !== 'undefined' ? window.location.origin : ''}/t/${code}`
