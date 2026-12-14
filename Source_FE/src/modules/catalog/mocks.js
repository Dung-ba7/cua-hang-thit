// Mock riêng của module catalog — dẫn xuất từ @/mocks/data.
import { categories, optionOf, products, productOf, STORAGE_TYPES } from '@/mocks/data'

export const PRODUCT_STATUS = {
  selling: { label: 'Đang bán', tone: 'fresh' },
  out: { label: 'Hết hàng', tone: 'warning' },
  paused: { label: 'Tạm ngừng', tone: 'neutral' },
}

/** 3 loại sản phẩm — dùng với <StatusBadge map={PRODUCT_TYPES} /> */
export const PRODUCT_TYPES = {
  cut: { label: 'Thịt cắt theo quy cách', short: 'Thịt cắt', tone: 'primary', icon: 'content_cut', desc: 'Cắt theo đơn: khách chọn quy cách (300g, 500g, 1kg…) và cách sơ chế. Tồn tính theo kg.' },
  pack: { label: 'Hàng sơ chế sẵn', short: 'Hàng sơ chế sẵn', tone: 'info', icon: 'inventory_2', desc: 'Khay / gói / phần sơ chế sẵn, một giá. Tồn đếm theo cái.' },
  combo: { label: 'Set / combo', short: 'Set / combo', tone: 'fresh', icon: 'soup_kitchen', desc: 'Set lẩu, combo ghép từ sản phẩm khác. Không có tồn riêng — tính từ thành phần.' },
}

/** Đơn vị hàng sơ chế sẵn */
export const PACK_UNITS = [
  { value: 'tray', label: 'Khay' },
  { value: 'pack', label: 'Gói' },
  { value: 'portion', label: 'Phần' },
]
export const UNIT_SHORT = { kg: 'kg', tray: 'khay', pack: 'gói', portion: 'phần', set: 'set' }

/** Nhãn quy cách theo gram: 300 → "300g", 1500 → "1,5kg" (cùng quy tắc với opts() trong @/mocks/data) */
export const optionLabel = (grams) => (grams >= 1000 ? `${String(grams / 1000).replace('.', ',')}kg` : `${grams}g`)
/** Giá quy cách = giá/kg × gram, làm tròn nghìn */
export const optionPrice = (pricePerKg, grams) => Math.round((pricePerKg * grams) / 1000 / 1000) * 1000

/** Giá thấp nhất trong các quy cách đang bán của hàng cắt */
export const minOptionPrice = (p) => {
  const opts = (p?.options ?? []).filter((o) => o.active !== false)
  return opts.length ? Math.min(...opts.map((o) => o.price)) : 0
}

/** Giá lẻ của một thành phần combo: hàng cắt = giá/kg × gram, sơ chế sẵn = giá × số lượng */
export const componentRetail = (c) => {
  const p = productOf(c.productId)
  if (!p) return 0
  return p.type === 'cut' ? Math.round((p.price * (c.grams ?? 0)) / 1000) : p.price * (c.qty ?? 0)
}

export const CHANNEL_OPTIONS = [
  { value: 'web', label: 'Website' },
  { value: 'order', label: 'Đơn đặt (ĐT / Zalo / FB)' },
]
export const GROUP_OPTIONS = [
  { value: 'retail', label: 'Khách lẻ' },
  { value: 'wholesale', label: 'Khách sỉ' },
]
export const channelLabel = (v) => CHANNEL_OPTIONS.find((o) => o.value === v)?.label ?? v
export const groupLabel = (v) => GROUP_OPTIONS.find((o) => o.value === v)?.label ?? v

/** Gợi ý cách sơ chế cho hàng cắt (thêm nhanh) */
export const PREP_SUGGESTIONS = ['Thái lát', 'Thái miếng', 'Xay', 'Chặt khúc', 'Chặt nhỏ', 'Chặt miếng', 'Lọc xương', 'Cắt steak', 'Nguyên miếng']

/** Cây danh mục: danh mục gốc (từ data) + danh mục con */
export const SUB_CATEGORIES = [
  { id: 'heo-tuoi', parent: 'heo', name: 'Heo tươi trong ngày' },
  { id: 'heo-suon', parent: 'heo', name: 'Sườn & xương' },
  { id: 'bo-noi', parent: 'bo', name: 'Bò nội' },
  { id: 'bo-nhap', parent: 'bo', name: 'Bò nhập khẩu' },
  { id: 'ga-ta', parent: 'ga', name: 'Gà ta' },
  { id: 'soche-uop', parent: 'soche', name: 'Ướp sẵn' },
  { id: 'combo-lau', parent: 'combo', name: 'Set lẩu' },
]
const SUB_OF_PRODUCT = { p01: 'heo-tuoi', p02: 'heo-tuoi', p03: 'heo-suon', p05: 'bo-nhap', p06: 'bo-noi', p07: 'bo-noi', p08: 'bo-nhap', p09: 'ga-ta', p11: 'ga-ta', p15: 'soche-uop', p17: 'combo-lau', p18: 'combo-lau' }
export const subCategoryOf = (productId) => SUB_OF_PRODUCT[productId] ?? null

export const initialCategoryTree = () => [
  ...categories.map((c, i) => ({ id: c.id, parent: null, name: c.name, icon: c.icon, order: i + 1})),
  ...SUB_CATEGORIES.map((s, i) => ({ ...s, icon: null, order: i + 1})),
]
export const productCountOf = (catId, tree) => {
  const node = tree.find((c) => c.id === catId)
  if (!node) return 0
  if (node.parent) return products.filter((p) => subCategoryOf(p.id) === catId).length
  return products.filter((p) => p.category === catId).length
}

/** Lịch sử giá */
const STAFF = ['Trần Văn Phúc', 'Lê Thị Hòa', 'Đỗ Thu Trang']
export const priceHistoryOf = (p) => {
  if (!p) return []
  const d = p.type === 'cut' ? 5000 : 2000
  return [
    { id: 1, at: '2026-12-10T00:00:00', scope: 'Website · Khách lẻ', oldPrice: p.price, newPrice: p.price + 2 * d, by: STAFF[0], reason: 'Giá nhập tăng', scheduled: true },
    { id: 2, at: '2026-11-15T06:00:00', scope: 'Mọi kênh', oldPrice: p.price - d, newPrice: p.price, by: STAFF[0], reason: 'Điều chỉnh theo giá thị trường' },
    { id: 3, at: '2026-11-01T06:00:00', scope: 'Đơn đặt · Khách lẻ', oldPrice: p.price - 2 * d, newPrice: p.price - d, by: STAFF[2], reason: 'Điều chỉnh giá đơn đặt' },
    { id: 4, at: '2026-10-12T06:00:00', scope: 'Website · Khách sỉ', oldPrice: p.price - d, newPrice: p.price - 2 * d, by: STAFF[1], reason: 'Khuyến khích khách sỉ' },
    { id: 5, at: '2026-09-20T06:00:00', scope: 'Mọi kênh', oldPrice: p.price - 3 * d, newPrice: p.price - d, by: STAFF[0], reason: 'Giá nhập tăng' },
  ]
}

/**
 * Bảng giá theo kênh / nhóm khách. Mỗi dòng giá: { productId, optionId?, price }
 * — hàng cắt có một dòng cho mỗi quy cách (optionId), sơ chế sẵn / combo một dòng cho cả sản phẩm.
 */
export const priceKey = (it) => `${it.productId}:${it.optionId ?? ''}`
/** Giá niêm yết của dòng giá: giá quy cách (hàng cắt) hoặc giá sản phẩm */
export const listPriceOf = (it) => {
  const p = productOf(it.productId)
  return p?.type === 'cut' ? (optionOf(p, it.optionId)?.price ?? 0) : (p?.price ?? 0)
}
/** Giá vốn của dòng giá: giá vốn/kg × gram (hàng cắt) hoặc giá vốn sản phẩm */
export const costOf = (it) => {
  const p = productOf(it.productId)
  if (p?.type !== 'cut') return p?.cost ?? 0
  return Math.round(((p.cost ?? 0) * (optionOf(p, it.optionId)?.grams ?? 0)) / 1000)
}
/** Các dòng giá của 1 sản phẩm với giá = fn(giá niêm yết, product) */
const itemsOf = (list, fn) =>
  list.flatMap((p) =>
    p.type === 'cut' ? p.options.map((o) => ({ productId: p.id, optionId: o.id, price: fn(o.price, p) })) : [{ productId: p.id, price: fn(p.price, p) }],
  )
const roundK = (v) => Math.round(v / 1000) * 1000

export const initialPriceLists = () => [
  {
    id: 'BG-LE', name: 'Giá bán lẻ trên website', channel: 'web', group: 'retail', status: 'active', effectiveFrom: '2026-11-15', isDefault: true,
    items: itemsOf(products, (v) => v),
  },
  {
    id: 'BG-DAT', name: 'Giá đơn đặt giao tận nơi', channel: 'order', group: 'retail', status: 'active', effectiveFrom: '2026-11-15',
    items: itemsOf(products.filter((p) => p.status !== 'paused'), (v, p) => v + (p.type === 'cut' ? 3000 : 0)),
  },
  {
    id: 'BG-SI-B', name: 'Bảng giá B — Khách sỉ', channel: 'web', group: 'wholesale', status: 'active', effectiveFrom: '2026-10-12',
    items: itemsOf(products.filter((p) => ['heo', 'bo', 'ga'].includes(p.category)), (v) => roundK(v * 0.92)),
  },
  {
    id: 'BG-TET', name: 'Giá Tết 2027 (dự kiến)', channel: 'web', group: 'retail', status: 'draft', effectiveFrom: '2027-01-20',
    items: itemsOf(products.filter((p) => ['heo', 'bo', 'combo'].includes(p.category)), (v) => roundK(v * 1.12)),
  },
]

/** Giá đã lên lịch áp dụng trong tương lai (theo dòng giá: productId + optionId) */
export const initialScheduledPrices = () => [
  { id: 'sch1', listId: 'BG-LE', productId: 'p01', optionId: '500', oldPrice: 83000, newPrice: 88000, effectiveFrom: '2026-12-10', by: 'Trần Văn Phúc', reason: 'Giá nhập tăng' },
  { id: 'sch2', listId: 'BG-LE', productId: 'p05', optionId: '1000', oldPrice: 420000, newPrice: 435000, effectiveFrom: '2026-12-15', by: 'Trần Văn Phúc', reason: 'Tỷ giá nhập khẩu' },
  { id: 'sch3', listId: 'BG-DAT', productId: 'p10', optionId: '1000', oldPrice: 101000, newPrice: 95000, effectiveFrom: '2026-12-05', by: 'Lê Thị Hòa', reason: 'Khuyến khích khách đặt qua Zalo' },
  { id: 'sch4', listId: 'BG-SI-B', productId: 'p06', optionId: '1000', oldPrice: 262000, newPrice: 270000, effectiveFrom: '2026-12-20', by: 'Trần Văn Phúc', reason: 'Giá nhập tăng' },
  { id: 'sch5', listId: 'BG-LE', productId: 'p17', oldPrice: 299000, newPrice: 279000, effectiveFrom: '2026-12-08', by: 'Trần Văn Phúc', reason: 'Khuyến mãi' },
]

export const PRICE_LIST_STATUS = {
  active: { label: 'Đang áp dụng', tone: 'fresh' },
  draft: { label: 'Nháp', tone: 'neutral' },
  scheduled: { label: 'Đã lên lịch', tone: 'info' },
  archived: { label: 'Ngừng dùng', tone: 'neutral' },
}

export const PRICE_REASONS = ['Giá nhập tăng', 'Giá nhập giảm', 'Điều chỉnh theo giá thị trường', 'Khuyến mãi', 'Sửa nhập sai']

/** Chi tiết mở rộng cho form sản phẩm */
export const productExtras = (p) => ({
  description: !p ? '' : p.type === 'combo' ? `${p.name}: đóng set trong ngày, đủ dùng cho ${p.serves} người.` : `${p.name} tươi, tuyển chọn mỗi sáng.`,
  // Mặc định lấy hướng dẫn của kiểu bảo quản (dữ liệu mẫu gốc)
  storageGuide: STORAGE_TYPES.find((t) => t.id === p?.storage)?.guide ?? '',
})
