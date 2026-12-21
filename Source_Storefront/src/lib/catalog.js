// Kho dữ liệu danh mục & sản phẩm của Storefront đồng bộ từ Backend (/api/shop/catalog & /api/shop/products).
// Giữ nguyên chữ ký các hàm tra cứu / tính giá (productOf, categoryOf, unitPrice, lineAmount, stockUsage, comboRetail…)
// để các trang và giỏ hàng dùng thống nhất giữa dữ liệu thật từ SQL Server và dữ liệu fallback khi đang tải.
import { useCallback, useEffect, useState } from 'react'
import { api, buildQuery } from '@/lib/api'
import { isMaterialIcon } from '@/lib/icons'
import { createStore, useStore } from '@/lib/store'
import {
  store as mockStore,
  categories as mockCategories,
  STORAGE_TYPES as mockStorageTypes,
  products as mockProducts,
  PRODUCT_INFO as MOCK_PRODUCT_INFO,
  CATEGORY_STYLE,
  TYPE_LABEL,
  UNIT_NAMES,
  dealPrice,
  dealOptionPrice,
  optionPrice,
  PREP_OPTIONS,
  PREP_NONE,
} from '@/mocks/catalog'
import { LOW as MOCK_LOW } from '@/mocks/stock'

export { CATEGORY_STYLE, TYPE_LABEL, UNIT_NAMES, dealPrice, dealOptionPrice, PREP_OPTIONS, PREP_NONE }

/**
 * Giá trị `prep` hợp lệ của dòng giỏ / dòng đơn: chỉ "Thái miếng".
 * "Nguyên tảng" (không sơ chế) và cách sơ chế cũ đã bỏ ("Thái lát", "Xay"… còn trong giỏ lưu localStorage) → undefined.
 */
export const normalizePrep = (value) => {
  const v = typeof value === 'string' ? value.trim() : ''
  return PREP_OPTIONS.find((x) => x !== PREP_NONE && x.toLowerCase() === v.toLowerCase())
}

// ===== Live-bindings tương thích các file giữ từ nhánh AnhNN (Home.jsx, Policy.jsx, ZaloButton.jsx, CatalogApp.jsx) =====
// Bản lib/catalog cũ xuất store/categories/visibleProducts/PRODUCT_INFO dạng live-binding; giữ nguyên chữ ký
// để không phải sửa các trang đó. Giá trị khởi tạo từ mock, được sync sau mỗi lần loadShopCatalog thành công.
export let store = mockStore
export let categories = mockCategories
export let visibleProducts = mockProducts.filter((p) => p.status !== 'paused')
export let PRODUCT_INFO = MOCK_PRODUCT_INFO

/** Tương thích refreshCatalog() của bản cũ — làm mới toàn bộ catalog từ GET /api/shop/catalog */
export const refreshCatalog = () => loadShopCatalog({ force: true })

function syncLegacyLiveBindings(state) {
  store = state.store ?? mockStore
  categories = state.categories ?? mockCategories
  visibleProducts = (state.products ?? []).filter((p) => p.status !== 'paused')
  PRODUCT_INFO = Object.fromEntries(
    (state.products ?? []).map((p) => [String(p.id), { desc: p.desc ?? '', tags: p.tags ?? [] }]),
  )
}

// ===== Icon Material Symbols cho danh mục / sản phẩm lấy từ API =====
// Backend hiện trả emoji làm biểu tượng (icon danh mục, ảnh minh họa theo SKU khi ImageUrl rỗng) → storefront tự đổi
// sang tên icon theo mã danh mục / SKU của dữ liệu mẫu. Backend gửi tên icon hợp lệ hoặc Url ảnh thật thì giữ nguyên.
const ICON_BY_CATEGORY = Object.fromEntries(mockCategories.map((c) => [c.id, c.icon]))
const ICON_BY_SKU = Object.fromEntries(mockProducts.map((p) => [p.sku, p.image]))
const DEFAULT_ICON = 'restaurant'
const isImageSrc = (v) => typeof v === 'string' && /^(https?:\/\/|\/\/|\/|data:image:)/.test(v)

/** Danh mục từ API: `icon` luôn là tên icon Material Symbols hợp lệ (fallback theo mã danh mục) */
export const normalizeCategory = (c) =>
  c == null ? c : { ...c, icon: isMaterialIcon(c.icon) ? c.icon : (ICON_BY_CATEGORY[c.id] ?? DEFAULT_ICON) }

/** Sản phẩm từ API: chuẩn hóa ảnh và giá quy cách hàng cắt từ `price` (₫/100 g). */
export const normalizeProduct = (p) => {
  if (p == null) return p
  if (p.type === 'cut' && p.options?.length) {
    const options = p.options.map((o) => ({ ...o, price: optionPrice(p.price, o.grams) }))
    p = { ...p, options, fromPrice: Math.min(...options.map((o) => o.price)) }
  }
  if (isMaterialIcon(p.image)) return p
  const imageUrl = p.imageUrl ?? (isImageSrc(p.image) ? p.image : undefined)
  return { ...p, imageUrl, image: ICON_BY_SKU[p.sku] ?? DEFAULT_ICON }
}

/** Trì hoãn (ms) trước khi gửi request khi đang gõ từ khóa tìm kiếm — tránh gọi Backend theo từng phím gõ */
const SEARCH_DEBOUNCE_MS = 300

export const catalogStore = createStore({
  loaded: false,
  loading: false,
  error: null,
  store: mockStore,
  zones: [],
  categories: mockCategories,
  storageTypes: mockStorageTypes,
  products: [],
  availability: {
    regular: {},
    deals: [],
    low: MOCK_LOW,
  },
})

let inflightCatalog = null

/** Nạp (hoặc làm mới) dữ liệu nền cửa hàng, danh mục, sản phẩm & tồn kho thực tế từ GET /api/shop/catalog */
export async function loadShopCatalog({ force = false } = {}) {
  const cur = catalogStore.get()
  if (cur.loaded && !force) return cur
  if (inflightCatalog) return inflightCatalog

  catalogStore.set((s) => ({ ...s, loading: true, error: null }))
  inflightCatalog = api
    .get('/shop/catalog')
    .then((data) => {
      catalogStore.set({
        loaded: true,
        loading: false,
        error: null,
        store: data.store ?? mockStore,
        zones: data.zones ?? [],
        categories: (data.categories ?? mockCategories).map(normalizeCategory),
        storageTypes: data.storageTypes ?? mockStorageTypes,
        products: (data.products ?? []).map(normalizeProduct),
        availability: {
          regular: data.availability?.regular ?? {},
          deals: data.availability?.deals ?? [],
          low: data.availability?.low ?? MOCK_LOW,
        },
      })
      syncLegacyLiveBindings(catalogStore.get())
      return catalogStore.get()
    })
    .catch((err) => {
      catalogStore.set((s) => ({ ...s, loading: false, error: err?.message ?? 'Không tải được dữ liệu cửa hàng' }))
      throw err
    })
    .finally(() => {
      inflightCatalog = null
    })

  return inflightCatalog
}

/** Hook đọc dữ liệu nền cửa hàng & danh mục từ catalogStore (tự gọi GET /api/shop/catalog ở lần đầu) */
export function useShopCatalog() {
  const state = useStore(catalogStore)
  useEffect(() => {
    if (!state.loaded && !state.loading && !state.error) {
      loadShopCatalog().catch(() => {})
    }
  }, [state.loaded, state.loading, state.error])
  return state
}

/**
 * Hook truy vấn danh sách sản phẩm từ Backend: GET /api/shop/products?dm=&loai=&q=&sap=&con-hang=1
 * Mỗi khi bộ lọc trên URL của trang `/san-pham` (Products.jsx) thay đổi sẽ gửi request mới xuống Backend -> SQL Server.
 * Đang gõ từ khóa thì hoãn request theo SEARCH_DEBOUNCE_MS (debounce) và giữ nguyên danh sách cũ trên màn hình;
 * bộ lọc / sắp xếp / tải lại là thao tác bấm nên áp dụng ngay, không hoãn.
 */
export function useShopProducts({ dm = '', loai = '', q = '', sap = 'noi-bat', inStock = false } = {}) {
  const [reloadTick, setReloadTick] = useState(0)
  const queryKey = JSON.stringify([dm, loai, q, sap, inStock, reloadTick])
  const [state, setState] = useState({
    loading: true,
    error: null,
    items: [],
    total: 0,
    categoryCounts: null,
    categoryDeals: [],
    typeCounts: null,
    categoryTypes: null,
    filters: null,
    queryKey: null,
  })

  const reload = useCallback(() => {
    loadShopCatalog({ force: true }).catch(() => {})
    setReloadTick((n) => n + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    setState((prev) => ({ ...prev, loading: true, error: null }))

    const qs = buildQuery({
      dm,
      loai,
      q,
      sap: sap === 'noi-bat' ? '' : sap,
      'con-hang': inStock ? '1' : '',
    })

    const fetchProducts = () => {
      api
        .get(`/shop/products${qs}`, { signal: controller.signal })
        .then((data) => {
          if (controller.signal.aborted) return
          setState({
            loading: false,
            error: null,
            items: (data.items ?? []).map(normalizeProduct),
            total: data.total ?? (data.items?.length ?? 0),
            categoryCounts: data.categoryCounts ?? null,
            categoryDeals: data.categoryDeals ?? [],
            typeCounts: data.typeCounts ?? null,
            categoryTypes: data.categoryTypes ?? null,
            filters: data.filters ?? null,
            queryKey,
          })
        })
        .catch((err) => {
          if (controller.signal.aborted || err?.name === 'AbortError') return
          setState((prev) => ({
            ...prev,
            loading: false,
            error: err?.message ?? 'Không tải được danh sách sản phẩm',
            queryKey,
          }))
        })
    }

    // Có từ khóa tìm kiếm → debounce; tải lần đầu / bấm bộ lọc → chạy ngay
    const timer = setTimeout(fetchProducts, q ? SEARCH_DEBOUNCE_MS : 0)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [dm, loai, q, sap, inStock, reloadTick, queryKey])

  const current = state.queryKey === queryKey
  return { ...state, loading: !current || state.loading, error: current ? state.error : null,
    filters: current && !state.loading && !state.error ? state.filters : null,
    categoryDeals: current && !state.loading ? state.categoryDeals : [], reload }
}

/**
 * Hook truy vấn chi tiết 1 sản phẩm từ Backend: GET /api/shop/products/:id
 * Đồng bộ luôn tồn kho `availability` mới nhất từ response vào `catalogStore` để `useAvailability()` tính `maxQty` chính xác ngay cả khi F5 trực tiếp ở `/san-pham/:id`.
 */
export function useShopProductDetail(id) {
  const [reloadTick, setReloadTick] = useState(0)
  const [state, setState] = useState({
    loading: true,
    notFound: false,
    error: null,
    product: null,
    category: null,
    storageType: null,
    store: null,
    related: [],
  })

  const reload = useCallback(() => {
    setReloadTick((n) => n + 1)
  }, [])

  useEffect(() => {
    const key = String(id ?? '').trim()
    if (!key) {
      setState({
        loading: false,
        notFound: true,
        error: null,
        product: null,
        category: null,
        storageType: null,
        store: null,
        related: [],
      })
      return undefined
    }

    const controller = new AbortController()
    setState((prev) => ({ ...prev, loading: true, notFound: false, error: null }))

    api
      .get(`/shop/products/${encodeURIComponent(key)}`, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return

        const product = data.product ? normalizeProduct(data.product) : null
        const related = (data.related ?? []).map(normalizeProduct)
        const category = data.category ? normalizeCategory(data.category) : null

        // Cập nhật tức thì sản phẩm & tồn kho thực tế vào catalogStore để tránh lệch trạng thái khi F5 trực tiếp
        catalogStore.set((cur) => {
          const incoming = [product, ...related].filter(Boolean)
          const map = new Map(cur.products.map((p) => [p.id, p]))
          for (const item of incoming) map.set(item.id, item)
          return {
            ...cur,
            loaded: true,
            store: data.store ?? cur.store,
            products: Array.from(map.values()),
            availability: data.availability
              ? {
                  regular: data.availability.regular ?? cur.availability.regular,
                  deals: data.availability.deals ?? cur.availability.deals,
                  low: data.availability.low ?? cur.availability.low,
                }
              : cur.availability,
          }
        })

        // Đảm bảo danh sách đầy đủ các sản phẩm khác (ví dụ thành phần combo) cũng được nạp nền nếu chưa có
        loadShopCatalog().catch(() => {})

        setState({
          loading: false,
          notFound: false,
          error: null,
          product,
          category,
          storageType: data.storageType ?? null,
          store: data.store ?? null,
          related,
        })
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return
        if (err?.status === 404) {
          setState({
            loading: false,
            notFound: true,
            error: null,
            product: null,
            category: null,
            storageType: null,
            store: null,
            related: [],
          })
          return
        }
        setState((prev) => ({
          ...prev,
          loading: false,
          notFound: false,
          error: err?.message ?? 'Không tải được thông tin sản phẩm',
        }))
      })

    return () => controller.abort()
  }, [id, reloadTick])

  return { ...state, reload }
}

// ===== Các hàm tra cứu & tính giá (tương thích cả ProductId từ DB, mã SKU và mã mock 'p01' cũ trong localStorage) =====

export function productOf(id) {
  if (id == null || id === '') return undefined
  const key = String(id)
  const upper = key.toUpperCase()
  const { loaded, products } = catalogStore.get()

  if (loaded && products.length > 0) {
    const direct = products.find((p) => p.id === key || p.sku?.toUpperCase() === upper)
    if (direct) return direct
    // Tương thích giỏ hàng cũ lưu mã mock 'p01'..'p19' trong localStorage → ánh xạ qua SKU
    const legacyMock = mockProducts.find((m) => m.id === key)
    if (legacyMock) {
      const bySku = products.find((p) => p.sku === legacyMock.sku)
      if (bySku) return bySku
    }
  }

  return mockProducts.find((m) => m.id === key || m.sku?.toUpperCase() === upper)
}

export function categoryOf(id) {
  if (!id) return undefined
  const { categories } = catalogStore.get()
  return categories.find((c) => c.id === id) ?? mockCategories.find((c) => c.id === id)
}

export function storageTypeOf(id) {
  if (!id) return undefined
  const { storageTypes } = catalogStore.get()
  return storageTypes.find((t) => t.id === id) ?? mockStorageTypes.find((t) => t.id === id)
}

export function optionOf(product, optionId) {
  if (!product?.options?.length || optionId == null || optionId === '') return undefined
  const key = String(optionId)
  // Khớp theo OptionId từ DB hoặc theo số gram ('300', '500', '1000') của dòng giỏ cũ
  return product.options.find((o) => String(o.id) === key || String(o.grams) === key)
}

export function productInfoOf(productOrId) {
  const p = typeof productOrId === 'object' ? productOrId : productOf(productOrId)
  if (!p) return {}
  if (p.desc || p.tags?.length) return { desc: p.desc ?? '', tags: p.tags ?? [] }
  return MOCK_PRODUCT_INFO[p.id] ?? {}
}

/** Giá thấp nhất để hiện "từ X" (hàng cắt) hoặc giá bán */
export const fromPrice = (p) => {
  if (!p) return 0
  if (typeof p.fromPrice === 'number') return p.fromPrice
  return p.type === 'cut' && p.options?.length ? Math.min(...p.options.map((o) => o.price)) : p.price
}

/** Đơn giá hiện tại của dòng giỏ; hàng cắt tính từ giá/100 g. */
export const unitPrice = (line) => {
  const p = productOf(line.productId)
  if (!p) return 0
  const opt = optionOf(p, line.optionId)
  if (!line.deal) return p.type === 'cut' ? (opt?.price ?? 0) : p.price
  return p.type === 'cut' ? (opt ? dealOptionPrice(p.price, opt.grams, line.deal.pct) : 0) : dealPrice(p.price, line.deal.pct)
}

/** Giá tốt thấp nhất của sản phẩm ("từ X ₫") — hàng cắt tính trên quy cách rẻ nhất */
export const fromDealPrice = (p, pct) => {
  if (!p) return 0
  const lowest = (p.options ?? []).reduce((min, o) => (!min || o.price < min.price ? o : min), null)
  if (p.type !== 'cut') return dealPrice(p.price, pct)
  return dealOptionPrice(p.price, lowest?.grams ?? 100, pct)
}

export const lineAmount = (line) => unitPrice(line) * (line.qty ?? 1)

export const lineBaseAmount = (line) =>
  line.deal ? unitPrice({ ...line, deal: undefined }) * (line.qty ?? 1) : lineAmount(line)

export const lineLabel = (line) => {
  const p = productOf(line.productId)
  if (!p) return line.productId
  return [p.name, optionOf(p, line.optionId)?.label, line.prep].filter(Boolean).join(' · ')
}

/** Lượng tồn một dòng dùng: [{ productId, amount }] — gram (hàng cắt) / số cái; combo tách thành phần */
export const stockUsage = (line) => {
  const p = productOf(line.productId)
  const n = line.qty ?? 1
  if (!p) return []
  if (p.type === 'cut') return [{ productId: p.id, amount: (optionOf(p, line.optionId)?.grams ?? 0) * n }]
  if (p.type === 'combo') {
    return (p.components ?? []).map((c) => {
      const comp = productOf(c.productId)
      return { productId: comp?.id ?? String(c.productId), amount: (c.grams ?? c.qty ?? 1) * n }
    })
  }
  return [{ productId: p.id, amount: n }]
}

/** Tổng giá mua lẻ các thành phần của combo (để hiện "tiết kiệm") */
export const comboRetail = (product) => {
  if (!product) return 0
  if (typeof product.retailPrice === 'number') return product.retailPrice
  return (
    Math.round(
      (product.components ?? []).reduce((s, c) => {
        const cp = productOf(c.productId)
        if (!cp) return s
        return s + (c.grams != null ? (cp.price * c.grams) / 100 : cp.price * (c.qty ?? 1))
      }, 0) / 1000,
    ) * 1000
  )
}
