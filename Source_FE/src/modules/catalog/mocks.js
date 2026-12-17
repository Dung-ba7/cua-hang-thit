// Mock riêng của module catalog — dẫn xuất từ @/mocks/data.
import { categories, optionPrice, products, productOf, STORAGE_TYPES } from '@/mocks/data'

export const PRODUCT_STATUS = {
  selling: { label: 'Đang bán', tone: 'fresh' },
  out: { label: 'Hết hàng', tone: 'warning' },
  paused: { label: 'Tạm ngừng', tone: 'neutral' },
}

/** 3 loại sản phẩm — dùng với <StatusBadge map={PRODUCT_TYPES} /> */
export const PRODUCT_TYPES = {
  cut: { label: 'Thịt cắt theo quy cách', short: 'Thịt cắt', tone: 'primary', icon: 'content_cut', desc: 'Cắt theo đơn: khách chọn quy cách (300g, 500g, 1kg…) và cách sơ chế (Nguyên tảng | Thái miếng). Tồn tính theo kg.' },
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
export { optionPrice }

export const isPositiveVnd = (price) => Number.isSafeInteger(price) && price > 0

export const parseVnd = (value) => {
  const text = String(value ?? '').trim()
  return /^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(text) ? Number(text.replaceAll('.', '')) : NaN
}

/** Giá thấp nhất trong các quy cách đang bán của hàng cắt */
export const minOptionPrice = (p) => {
  const opts = (p?.options ?? []).filter((o) => o.active !== false)
  return opts.length ? Math.min(...opts.map((o) => o.price)) : 0
}

/** Giá lẻ của thành phần combo: thịt cắt tính theo gram, sơ chế sẵn tính theo số lượng. */
export const componentRetail = (c) => {
  const p = productOf(c.productId)
  if (!p) return 0
  return p.type === 'cut' ? optionPrice(p.price, c.grams ?? 0) : p.price * (c.qty ?? 0)
}

export const CHANNEL_OPTIONS = [
  { value: 'web', label: 'Website' },
]
export const GROUP_OPTIONS = [
  { value: 'retail', label: 'Khách lẻ' },
  { value: 'wholesale', label: 'Khách sỉ' },
]
export const channelLabel = (v) => CHANNEL_OPTIONS.find((o) => o.value === v)?.label ?? v
export const groupLabel = (v) => GROUP_OPTIONS.find((o) => o.value === v)?.label ?? v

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
  const d = p.type === 'cut' ? 500 : 2000
  return [
    { id: 1, at: '2026-12-10T00:00:00', scope: 'Website · Khách lẻ', oldPrice: p.price, newPrice: p.price + 2 * d, by: STAFF[0], reason: 'Giá nhập tăng', scheduled: true },
    { id: 2, at: '2026-11-15T06:00:00', scope: 'Mọi kênh', oldPrice: p.price - d, newPrice: p.price, by: STAFF[0], reason: 'Điều chỉnh theo giá thị trường' },
    { id: 3, at: '2026-11-01T06:00:00', scope: 'Website · Khách lẻ', oldPrice: p.price - 2 * d, newPrice: p.price - d, by: STAFF[2], reason: 'Điều chỉnh giá theo thị trường' },
    { id: 4, at: '2026-10-12T06:00:00', scope: 'Website · Khách sỉ', oldPrice: p.price - d, newPrice: p.price - 2 * d, by: STAFF[1], reason: 'Khuyến khích khách sỉ' },
    { id: 5, at: '2026-09-20T06:00:00', scope: 'Mọi kênh', oldPrice: p.price - 3 * d, newPrice: p.price - d, by: STAFF[0], reason: 'Giá nhập tăng' },
  ]
}

/**
 * Bảng giá theo kênh / nhóm khách. Mỗi dòng giá: { productId, price } — mỗi sản phẩm đúng một dòng:
 * hàng cắt là giá / 100 g (giá từng quy cách tự tính từ giá này), sơ chế sẵn / combo là giá bán.
 */
export const priceKey = (it) => `${it.productId}:${it.optionId ?? ''}`
/** Giá niêm yết của dòng giá: giá sản phẩm (hàng cắt: giá / 100 g) */
export const listPriceOf = (it) => productOf(it.productId)?.price ?? 0
/** Giá vốn của dòng giá: giá vốn sản phẩm (hàng cắt: giá vốn / kg) */
export const costOf = (it) => productOf(it.productId)?.cost ?? 0
/** Các dòng giá của danh sách sản phẩm với giá = fn(giá niêm yết, product) */
const itemsOf = (list, fn) => list.map((p) => ({ productId: p.id, price: fn(p.price, p) }))
const roundListSample = (v, p) => p.type === 'cut' ? Math.round(v / 100) * 100 : Math.round(v / 1000) * 1000

export const initialPriceLists = () => [
  {
    id: 'BG-LE', name: 'Giá bán lẻ trên website', channel: 'web', group: 'retail', status: 'active', effectiveFrom: '2026-11-15', isDefault: true,
    items: itemsOf(products, (v) => v),
  },
  {
    id: 'BG-SI-B', name: 'Bảng giá B — Khách sỉ', channel: 'web', group: 'wholesale', status: 'active', effectiveFrom: '2026-10-12',
    items: itemsOf(products.filter((p) => ['heo', 'bo', 'ga'].includes(p.category)), (v, p) => roundListSample(v * 0.92, p)),
  },
  {
    id: 'BG-TET', name: 'Giá Tết 2027 (dự kiến)', channel: 'web', group: 'retail', status: 'draft', effectiveFrom: '2027-01-20',
    items: itemsOf(products.filter((p) => ['heo', 'bo', 'combo'].includes(p.category)), (v, p) => roundListSample(v * 1.12, p)),
  },
]

/** Giá đã lên lịch áp dụng trong tương lai (theo dòng giá: productId; hàng cắt tức là giá / 100 g) */
export const initialScheduledPrices = () => [
  { id: 'sch1', listId: 'BG-LE', productId: 'p01', oldPrice: 16500, newPrice: 17000, effectiveFrom: '2026-12-10', by: 'Trần Văn Phúc', reason: 'Giá nhập tăng' },
  { id: 'sch2', listId: 'BG-LE', productId: 'p05', oldPrice: 42000, newPrice: 43500, effectiveFrom: '2026-12-15', by: 'Trần Văn Phúc', reason: 'Tỷ giá nhập khẩu' },
  { id: 'sch4', listId: 'BG-SI-B', productId: 'p06', oldPrice: 26200, newPrice: 27000, effectiveFrom: '2026-12-20', by: 'Trần Văn Phúc', reason: 'Giá nhập tăng' },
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
