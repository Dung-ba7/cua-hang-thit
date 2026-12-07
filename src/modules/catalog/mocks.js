// Mock riêng của module catalog — dẫn xuất từ @/mocks/data.
import { categories, products } from '@/mocks/data'

export const PRODUCT_STATUS = {
  selling: { label: 'Đang bán', tone: 'fresh' },
  out: { label: 'Hết hàng', tone: 'warning' },
  paused: { label: 'Tạm ngừng', tone: 'neutral' },
}

export const UNIT_OPTIONS = [
  { value: 'kg', label: 'Kilogram (kg) — bán theo cân' },
  { value: 'g', label: 'Gram (g) — bán theo cân' },
  { value: 'tray', label: 'Khay — quy cách cố định' },
  { value: 'pack', label: 'Gói — quy cách cố định' },
  { value: 'portion', label: 'Phần — quy cách cố định' },
]
export const UNIT_SHORT = { kg: 'kg', g: 'g', tray: 'khay', pack: 'gói', portion: 'phần' }

export const ROUNDING_OPTIONS = [
  { value: 'none', label: 'Không làm tròn' },
  { value: '10g', label: 'Làm tròn 10 g' },
  { value: '50g', label: 'Làm tròn 50 g' },
  { value: '100d', label: 'Làm tròn tiền 100 ₫' },
  { value: '1000d', label: 'Làm tròn tiền 1.000 ₫' },
]

export const CHANNEL_OPTIONS = [
  { value: 'pos', label: 'Tại quầy (POS)' },
  { value: 'order', label: 'Đơn đặt (ĐT / Zalo / FB)' },
]
export const GROUP_OPTIONS = [
  { value: 'retail', label: 'Khách lẻ' },
  { value: 'wholesale', label: 'Khách sỉ' },
]
export const channelLabel = (v) => CHANNEL_OPTIONS.find((o) => o.value === v)?.label ?? v
export const groupLabel = (v) => GROUP_OPTIONS.find((o) => o.value === v)?.label ?? v

/** Danh mục tùy chọn sơ chế, phụ phí mặc định (₫ / lần) */
export const PREP_CATALOG = [
  { name: 'Thái lát', surcharge: 0 },
  { name: 'Thái miếng', surcharge: 0 },
  { name: 'Xay', surcharge: 5000 },
  { name: 'Chặt khúc', surcharge: 0 },
  { name: 'Chặt nhỏ', surcharge: 3000 },
  { name: 'Lọc xương', surcharge: 10000 },
  { name: 'Chia túi', surcharge: 2000 },
  { name: 'Cắt steak', surcharge: 5000 },
]
export const prepOptionsOf = (p) =>
  (p?.prep ?? []).map((name, i) => ({ id: `${p.id}-prep-${i}`, name, surcharge: PREP_CATALOG.find((x) => x.name === name)?.surcharge ?? 0, active: true }))

/** Cây danh mục: danh mục gốc (từ data) + danh mục con */
export const SUB_CATEGORIES = [
  { id: 'heo-tuoi', parent: 'heo', name: 'Heo tươi trong ngày' },
  { id: 'heo-suon', parent: 'heo', name: 'Sườn & xương' },
  { id: 'bo-noi', parent: 'bo', name: 'Bò nội' },
  { id: 'bo-nhap', parent: 'bo', name: 'Bò nhập khẩu' },
  { id: 'ga-ta', parent: 'ga', name: 'Gà ta' },
  { id: 'soche-lau', parent: 'soche', name: 'Set lẩu' },
  { id: 'soche-uop', parent: 'soche', name: 'Ướp sẵn' },
]
const SUB_OF_PRODUCT = { p01: 'heo-tuoi', p02: 'heo-tuoi', p03: 'heo-suon', p05: 'bo-nhap', p06: 'bo-noi', p07: 'bo-noi', p08: 'bo-nhap', p09: 'ga-ta', p11: 'ga-ta', p14: 'soche-lau', p15: 'soche-uop' }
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

/** Giá theo kênh × nhóm khách cho 1 sản phẩm */
export const priceMatrixOf = (p) => {
  if (!p) return []
  const rows = []
  CHANNEL_OPTIONS.forEach((ch) => {
    GROUP_OPTIONS.forEach((g) => {
      if (ch.value === 'order' && g.value === 'wholesale') return
      let price = p.price
      if (g.value === 'wholesale') price = Math.round((price * 0.92) / 1000) * 1000
      if (ch.value === 'order') price += p.unit === 'kg' ? 3000 : 0
      rows.push({ id: `${p.id}-${ch.value}-${g.value}`, channel: ch.value, group: g.value, price, effectiveFrom: '2026-11-15', status: 'active' })
    })
  })
  // một giá tương lai đã lên lịch
  rows.push({ id: `${p.id}-pos-retail-next`, channel: 'pos', group: 'retail', price: p.price + (p.unit === 'kg' ? 10000 : 3000), effectiveFrom: '2026-12-10', status: 'scheduled' })
  return rows
}

/** Lịch sử giá */
const STAFF = ['Trần Văn Phúc', 'Lê Thị Hòa', 'Đỗ Thu Trang']
export const priceHistoryOf = (p) => {
  if (!p) return []
  const step = p.unit === 'kg' ? 5000 : 2000
  return [
    { id: 1, at: '2026-12-10T00:00:00', scope: 'Tại quầy · Khách lẻ', oldPrice: p.price, newPrice: p.price + 2 * step, by: STAFF[0], reason: 'Giá nhập tăng', scheduled: true },
    { id: 2, at: '2026-11-15T06:00:00', scope: 'Mọi kênh', oldPrice: p.price - step, newPrice: p.price, by: STAFF[0], reason: 'Điều chỉnh theo giá thị trường' },
    { id: 3, at: '2026-11-01T06:00:00', scope: 'Đơn đặt · Khách lẻ', oldPrice: p.price - 2 * step, newPrice: p.price - step, by: STAFF[2], reason: 'Điều chỉnh phí sơ chế đơn đặt' },
    { id: 4, at: '2026-10-12T06:00:00', scope: 'Tại quầy · Khách sỉ', oldPrice: p.price - step, newPrice: p.price - 2 * step, by: STAFF[1], reason: 'Khuyến khích khách sỉ' },
    { id: 5, at: '2026-09-20T06:00:00', scope: 'Mọi kênh', oldPrice: p.price - 3 * step, newPrice: p.price - step, by: STAFF[0], reason: 'Giá nhập tăng' },
  ]
}

/** Bảng giá theo kênh / nhóm khách */
export const initialPriceLists = () => [
  {
    id: 'BG-LE', name: 'Giá bán lẻ tại quầy', channel: 'pos', group: 'retail', status: 'active', effectiveFrom: '2026-11-15', isDefault: true,
    items: products.slice(0, 16).map((p) => ({ productId: p.id, price: p.price })),
  },
  {
    id: 'BG-DAT', name: 'Giá đơn đặt giao tận nơi', channel: 'order', group: 'retail', status: 'active', effectiveFrom: '2026-11-15',
    items: products.filter((p) => p.status !== 'paused').map((p) => ({ productId: p.id, price: p.price + (p.unit === 'kg' ? 3000 : 0) })),
  },
  {
    id: 'BG-SI-B', name: 'Bảng giá B — Khách sỉ', channel: 'pos', group: 'wholesale', status: 'active', effectiveFrom: '2026-10-12',
    items: products.filter((p) => ['heo', 'bo', 'ga'].includes(p.category)).map((p) => ({ productId: p.id, price: Math.round((p.price * 0.92) / 1000) * 1000 })),
  },
  {
    id: 'BG-TET', name: 'Giá Tết 2027 (dự kiến)', channel: 'pos', group: 'retail', status: 'draft', effectiveFrom: '2027-01-20',
    items: products.filter((p) => ['heo', 'bo'].includes(p.category)).map((p) => ({ productId: p.id, price: Math.round((p.price * 1.12) / 1000) * 1000 })),
  },
]

/** Giá đã lên lịch áp dụng trong tương lai */
export const initialScheduledPrices = () => [
  { id: 'sch1', listId: 'BG-LE', productId: 'p01', oldPrice: 165000, newPrice: 175000, effectiveFrom: '2026-12-10', by: 'Trần Văn Phúc', reason: 'Giá nhập tăng' },
  { id: 'sch2', listId: 'BG-LE', productId: 'p05', oldPrice: 420000, newPrice: 435000, effectiveFrom: '2026-12-15', by: 'Trần Văn Phúc', reason: 'Tỷ giá nhập khẩu' },
  { id: 'sch3', listId: 'BG-DAT', productId: 'p10', oldPrice: 101000, newPrice: 95000, effectiveFrom: '2026-12-05', by: 'Lê Thị Hòa', reason: 'Khuyến khích khách đặt qua Zalo' },
  { id: 'sch4', listId: 'BG-SI-B', productId: 'p06', oldPrice: 262000, newPrice: 270000, effectiveFrom: '2026-12-20', by: 'Trần Văn Phúc', reason: 'Giá nhập tăng' },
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
  description: p ? `${p.name} tươi, tuyển chọn mỗi sáng, cân đúng trọng lượng.` : '',
  storageGuide: p?.storage === 'frozen' ? 'Bảo quản ≤ -18°C. Rã đông trong ngăn mát 8–12 giờ trước khi chế biến.' : p?.storage === 'ambient' ? 'Nơi khô ráo, thoáng mát.' : 'Bảo quản 0–4°C, dùng trong 2–3 ngày kể từ ngày mua.',
})
