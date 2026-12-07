// Mock riêng module Khuyến mãi — dẫn xuất từ @/mocks/data.
import { lots, productOf, products, categories, CHANNELS } from '@/mocks/data'

export const PROMO_TYPES = {
  coupon: { label: 'Mã giảm giá', tone: 'primary', icon: '🎟️', desc: 'Khách nhập mã khi thanh toán' },
  combo: { label: 'Combo', tone: 'info', icon: '🍱', desc: 'Mua kèm nhiều sản phẩm giá ưu đãi' },
  order_value: { label: 'Theo giá trị đơn', tone: 'fresh', icon: '🧾', desc: 'Giảm khi đơn đạt mức tối thiểu' },
  shipping: { label: 'Phí giao hàng', tone: 'cold', icon: '🛵', desc: 'Miễn hoặc giảm phí ship' },
  wholesale: { label: 'Giá sỉ nhóm khách', tone: 'neutral', icon: '🏪', desc: 'Bảng giá riêng cho khách sỉ / nhóm khách' },
  near_expiry: { label: 'Hàng gần hết hạn', tone: 'warning', icon: '⏳', desc: 'Giảm giá lô gần HSD, còn được phép bán' },
}

export const PROMO_STATUS = {
  running: { label: 'Đang chạy', tone: 'fresh' },
  scheduled: { label: 'Lên lịch', tone: 'info' },
  paused: { label: 'Tạm dừng', tone: 'warning' },
  ended: { label: 'Hết hạn', tone: 'neutral' },
  draft: { label: 'Nháp', tone: 'neutral' },
}

export const CUSTOMER_GROUPS = {
  regular: 'Khách thường xuyên',
  wholesale: 'Khách sỉ',
  new: 'Khách mới',
}

export const PROMO_CHANNELS = { pos: CHANNELS.pos, phone: CHANNELS.phone, social: CHANNELS.social }

export const STACK_RULES = {
  none: 'Không kết hợp',
  shipping: 'Kết hợp với ưu đãi phí ship',
  all: 'Kết hợp tất cả',
}

export const promotions = [
  {
    id: 'KM-001', name: 'Chào khách mới giảm 10%', code: 'CHAO10', type: 'coupon', valueType: 'percent', value: 10, maxDiscount: 50000,
    minOrder: 200000, products: [], categories: [], channels: ['social'], groups: ['new'],
    start: '2026-11-15T00:00', end: '2026-12-31T23:59', usageLimit: 500, perCustomer: 1, used: 186, usedToday: 7, discountTotal: 6420000,
    stack: 'shipping', priority: 2, status: 'running', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-002', name: 'Combo lẩu bò 2 người', code: null, type: 'combo', valueType: 'amount', value: 30000, maxDiscount: null,
    minOrder: 0, comboItems: [{ productId: 'p14', qty: 2 }, { productId: 'p06', qty: 1, weight: 300 }], comboPrice: 239000,
    products: ['p14', 'p06'], categories: [], channels: ['social', 'pos'], groups: [],
    start: '2026-12-01T00:00', end: '2026-12-15T23:59', usageLimit: 200, perCustomer: 3, used: 42, usedToday: 5, discountTotal: 1260000,
    stack: 'none', priority: 1, status: 'running', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-003', name: 'Đơn từ 500K giảm 30K', code: null, type: 'order_value', valueType: 'amount', value: 30000, maxDiscount: null,
    minOrder: 500000, products: [], categories: [], channels: ['social', 'phone'], groups: ['regular', 'new'],
    start: '2026-12-01T00:00', end: '2026-12-31T23:59', usageLimit: null, perCustomer: null, used: 97, usedToday: 11, discountTotal: 2910000,
    stack: 'shipping', priority: 3, status: 'running', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-004', name: 'Freeship nội quận 3', code: 'FREESHIPQ3', type: 'shipping', valueType: 'shipping_free', value: 100, maxDiscount: 20000,
    minOrder: 300000, products: [], categories: [], channels: ['social'], groups: [],
    start: '2026-11-01T00:00', end: '2027-01-31T23:59', usageLimit: 1000, perCustomer: 10, used: 612, usedToday: 18, discountTotal: 9180000,
    stack: 'all', priority: 5, status: 'running', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-005', name: 'Bảng giá B — quán ăn, bếp ăn', code: null, type: 'wholesale', valueType: 'percent', value: 8, maxDiscount: null,
    minOrder: 2000000, products: [], categories: ['heo', 'bo', 'ga'], channels: ['phone', 'pos'], groups: ['wholesale'],
    wholesalePrices: [{ productId: 'p05', price: 385000 }, { productId: 'p06', price: 262000 }, { productId: 'p02', price: 132000 }, { productId: 'p09', price: 124000 }],
    start: '2026-10-01T00:00', end: '2027-03-31T23:59', usageLimit: null, perCustomer: null, used: 160, usedToday: 2, discountTotal: 21400000,
    stack: 'none', priority: 1, status: 'running', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-006', name: 'Giảm 20% ba chỉ heo lô gần hạn', code: null, type: 'near_expiry', valueType: 'percent', value: 20, maxDiscount: null,
    minOrder: 0, products: ['p01'], categories: [], channels: ['social', 'pos'], groups: [], lotIds: ['L-1202-04'],
    tiers: [{ hoursLeft: 24, pct: 20 }, { hoursLeft: 12, pct: 30 }],
    start: '2026-12-03T06:00', end: '2026-12-04T20:00', usageLimit: null, perCustomer: null, used: 14, usedToday: 14, discountTotal: 462000,
    stack: 'none', priority: 1, status: 'running', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-007', name: 'Ức gà phi lê giảm 15% (gần hạn)', code: null, type: 'near_expiry', valueType: 'percent', value: 15, maxDiscount: null,
    minOrder: 0, products: ['p10'], categories: [], channels: ['pos'], groups: [], lotIds: ['L-1202-06'],
    tiers: [{ hoursLeft: 24, pct: 15 }],
    start: '2026-12-03T14:00', end: '2026-12-04T20:00', usageLimit: null, perCustomer: null, used: 0, usedToday: 0, discountTotal: 0,
    stack: 'none', priority: 1, status: 'scheduled', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-008', name: 'Noel ấm áp — giảm 50K', code: 'NOEL50', type: 'coupon', valueType: 'amount', value: 50000, maxDiscount: null,
    minOrder: 600000, products: [], categories: ['bo'], channels: ['social', 'pos'], groups: [],
    start: '2026-12-20T00:00', end: '2026-12-26T23:59', usageLimit: 300, perCustomer: 1, used: 0, usedToday: 0, discountTotal: 0,
    stack: 'shipping', priority: 2, status: 'scheduled', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-009', name: 'Giảm 15% sườn non cuối tuần', code: 'SUON15', type: 'coupon', valueType: 'percent', value: 15, maxDiscount: 40000,
    minOrder: 0, products: ['p03'], categories: [], channels: ['social'], groups: ['regular'],
    start: '2026-11-28T00:00', end: '2026-12-07T23:59', usageLimit: 150, perCustomer: 2, used: 63, usedToday: 0, discountTotal: 1830000,
    stack: 'none', priority: 2, status: 'paused', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-010', name: 'Black Friday thịt bò', code: 'BF2026', type: 'coupon', valueType: 'percent', value: 12, maxDiscount: 80000,
    minOrder: 400000, products: [], categories: ['bo'], channels: ['social', 'pos', 'phone'], groups: [],
    start: '2026-11-27T00:00', end: '2026-11-30T23:59', usageLimit: 400, perCustomer: 1, used: 400, usedToday: 0, discountTotal: 18950000,
    stack: 'shipping', priority: 1, status: 'ended', createdBy: 'Trần Văn Phúc',
  },
  {
    id: 'KM-011', name: 'Giảm phí ship 50% đơn sáng sớm', code: null, type: 'shipping', valueType: 'shipping_percent', value: 50, maxDiscount: 10000,
    minOrder: 150000, products: [], categories: [], channels: ['social'], groups: [],
    start: '2026-12-10T00:00', end: '2027-01-10T23:59', usageLimit: null, perCustomer: null, used: 0, usedToday: 0, discountTotal: 0,
    stack: 'all', priority: 4, status: 'draft', createdBy: 'Trần Văn Phúc',
  },
]

/** Mô tả giá trị ưu đãi ngắn gọn */
export const valueText = (p) => {
  if (p.type === 'combo') return `Combo ${new Intl.NumberFormat('vi-VN').format(p.comboPrice ?? 0)} ₫`
  if (p.valueType === 'percent') return `−${p.value}%`
  if (p.valueType === 'amount') return `−${new Intl.NumberFormat('vi-VN').format(p.value)} ₫`
  if (p.valueType === 'shipping_free') return 'Miễn phí ship'
  if (p.valueType === 'shipping_percent') return `−${p.value}% phí ship`
  if (p.valueType === 'shipping_amount') return `−${new Intl.NumberFormat('vi-VN').format(p.value)} ₫ phí ship`
  return '—'
}

/** Tóm tắt điều kiện áp dụng */
export const conditionText = (p) => {
  const parts = []
  if (p.minOrder) parts.push(`Đơn từ ${new Intl.NumberFormat('vi-VN').format(p.minOrder)} ₫`)
  if (p.products?.length) parts.push(p.products.map((id) => productOf(id)?.name).join(', '))
  if (p.categories?.length) parts.push('Danh mục: ' + p.categories.map((id) => categories.find((c) => c.id === id)?.name).join(', '))
  if (p.groups?.length) parts.push(p.groups.map((g) => CUSTOMER_GROUPS[g]).join(', '))
  if (p.lotIds?.length) parts.push('Lô ' + p.lotIds.join(', '))
  return parts.length ? parts.join(' · ') : 'Mọi đơn hàng'
}

// Lô có thể giảm giá gần hạn: chỉ lô còn được phép bán (active / near_expiry)
export const SELLABLE = ['active', 'near_expiry']
export const nearExpiryCandidates = lots.map((l) => ({ ...l, product: productOf(l.productId), sellable: SELLABLE.includes(l.status) }))

// Đơn mẫu để xem trước cách tính
export const sampleCart = [
  { productId: 'p05', weight: 500, amount: 210000 },
  { productId: 'p01', weight: 1000, amount: 165000 },
  { productId: 'p14', qty: 2, amount: 178000 },
]
export const SAMPLE_SHIP_FEE = 20000

export { products, categories }
