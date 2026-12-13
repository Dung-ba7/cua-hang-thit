// Chuẩn hóa bộ lọc và dẫn xuất danh sách, số đếm, giá tốt từ cùng một snapshot.
import { HttpError } from '../../utils/httpError.js'
const fold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
const matchesCategory = (product, code) => !code || product.category === code || product.subCategory?.id === code

export function selectShopProducts({ categories, products, availability }, { dm = '', loai = '', q = '', sap = 'noi-bat', inStock = false } = {}) {
  const codes = categories.flatMap((category) => [category.id, ...(category.children ?? []).map((child) => child.id)])
  const categoryTypes = Object.fromEntries(codes.map((code) => [code,
    [...new Set(products.filter((product) => matchesCategory(product, code)).map((product) => product.type))],
  ]))
  if (dm && !codes.includes(dm)) throw new HttpError(400, 'Danh mục không tồn tại hoặc đã ngừng hoạt động', 'INVALID_CATEGORY')
  let activeDm = codes.includes(dm) ? dm : ''
  // URL cũ có hai lựa chọn không tương thích: ưu tiên loại hàng, trả bộ lọc thực tế cho FE.
  // Không tự bỏ danh mục vì hết tồn hoặc tìm kiếm không ra kết quả.
  if (activeDm && loai && categoryTypes[activeDm].length && !categoryTypes[activeDm].includes(loai)) activeDm = ''

  const query = fold(q)
  const searchable = products.filter((product) => {
    if (inStock && (product.status !== 'selling' || product.stockState === 'out')) return false
    return !query || fold(`${product.name} ${product.sku} ${product.desc ?? ''} ${product.subCategory?.name ?? ''} ${product.origin ?? ''}`).includes(query)
  })
  const base = searchable.filter((product) => !loai || product.type === loai)
  const categoryCounts = Object.fromEntries(codes.map((code) => [code, base.filter((product) => matchesCategory(product, code)).length]))
  categoryCounts.all = base.length
  const typeCounts = Object.fromEntries(['cut', 'pack', 'combo'].map((type) => [type,
    searchable.filter((product) => matchesCategory(product, activeDm) && product.type === type).length,
  ]))
  typeCounts.all = searchable.filter((product) => matchesCategory(product, activeDm)).length
  const dealProductIds = new Set(availability.deals.map((deal) => String(deal.productId)))
  // Cùng điều kiện hiển thị badge trên card: ưu tiên mảng deals của sản phẩm nếu API có trả về.
  const hasDealBadge = (product) => product.status !== 'paused' && (product.deals != null
    ? product.deals.length > 0 : dealProductIds.has(String(product.id)))
  const featuredRank = (product) => hasDealBadge(product) ? 0 : product.tags?.includes('Bán chạy') ? 1 : product.tags?.includes('Cao cấp') ? 2 : 3
  const items = base.filter((product) => matchesCategory(product, activeDm)).map((product, index) => ({ product, index }))
    .sort((a, b) => {
      const unavailable = (product) => product.status === 'paused' || product.stockState === 'out'
      const stockOrder = Number(unavailable(a.product)) - Number(unavailable(b.product))
      if (stockOrder) return stockOrder
      if (sap === 'gia-tang') return a.product.fromPrice - b.product.fromPrice || a.index - b.index
      if (sap === 'gia-giam') return b.product.fromPrice - a.product.fromPrice || a.index - b.index
      // Nổi bật: giá tốt → bán chạy → cao cấp → hàng thường; hết hàng luôn cuối.
      if (!unavailable(a.product)) {
        const featuredOrder = featuredRank(a.product) - featuredRank(b.product)
        if (featuredOrder) return featuredOrder
      }
      return a.index - b.index
    }).map(({ product }) => product)
  const selectedIds = new Set(items.map((product) => String(product.id)))
  const categoryDeals = activeDm ? availability.deals.filter((deal) => selectedIds.has(String(deal.productId))) : []
  return { items, total: items.length, categoryCounts, typeCounts, categoryTypes, categoryDeals,
    filters: { dm: activeDm, loai, q, sap, inStock } }
}
