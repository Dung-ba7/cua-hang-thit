// Gọi API danh mục, sản phẩm, bảng giá. Kiểu bảo quản ở @/modules/inventory/api.
// Sản phẩm từ BE được thêm vài trường cho tiện hiển thị (xem toProduct).
import { api } from '@/lib/api'
import { categoryIcon, productEmoji } from '@/lib/look'

/** Danh mục: { id, code, parentId, name, sortOrder, active, productCount } + icon (lưu trên trình duyệt) */
export const toCategory = (c) => ({ ...c, icon: categoryIcon(c.code) })

/**
 * Sản phẩm từ BE + trường hiển thị:
 *   image  emoji khi chưa có ảnh · category = danh mục gốc · subCategory = danh mục con (nếu gán vào con)
 *   storage = id kiểu bảo quản · activeOptions = quy cách đang bán
 */
export const toProduct = (p) => ({
  ...p,
  image: productEmoji(p.sku, p.type),
  category: p.rootCategoryId,
  subCategory: p.categoryId !== p.rootCategoryId ? p.categoryId : null,
  storage: p.storageTypeId,
  activeOptions: p.options.filter((o) => o.active),
})

export const categoriesApi = {
  list: async () => (await api.get('/categories')).map(toCategory),
  create: (body) => api.post('/categories', body),
  update: (id, body) => api.put(`/categories/${id}`, body),
  move: (id, dir) => api.post(`/categories/${id}/move`, { dir }),
  remove: (id) => api.delete(`/categories/${id}`),
}

export const productsApi = {
  list: async () => (await api.get('/products')).map(toProduct),
  /** key = mã số hoặc SKU */
  get: async (key) => toProduct(await api.get(`/products/${encodeURIComponent(key)}`)),
  create: async (body) => toProduct(await api.post('/products', body)),
  update: async (id, body) => toProduct(await api.put(`/products/${id}`, body)),
  setStatus: (ids, status) => api.post('/products/status', { ids, status }),
}

export const priceListsApi = {
  list: () => api.get('/price-lists'),
  /** { ...bảng giá, items: [{ id, productId, optionId, price, sku, name, type, unit, optionLabel, grams, basePrice, cost? }] } */
  get: (id) => api.get(`/price-lists/${id}`),
  create: (body) => api.post('/price-lists', body),
  updatePrices: (id, items, reason) => api.put(`/price-lists/${id}/prices`, { items, reason }),
  activate: (id) => api.post(`/price-lists/${id}/activate`),
  setDefault: (id) => api.post(`/price-lists/${id}/default`),
  archive: (id) => api.post(`/price-lists/${id}/archive`),
}
