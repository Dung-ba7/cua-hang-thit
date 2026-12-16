// Cách hiển thị chưa có chỗ lưu trong database: biểu tượng danh mục, emoji sản phẩm, biểu tượng + màu nhãn kiểu bảo quản.
// Lưu tạm trong trình duyệt (localStorage) — đổi trên máy này không thấy ở máy khác.
import { categories, products, STORAGE_TYPES } from '@/mocks/data'

const KEY = 'fm.look'
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {}
  } catch {
    return {}
  }
}
const write = (kind, id, value) => {
  const all = read()
  all[kind] = { ...all[kind], [id]: value }
  localStorage.setItem(KEY, JSON.stringify(all))
}

const TYPE_EMOJI = { cut: '🥩', pack: '🍱', combo: '🍲' }

/** Biểu tượng danh mục theo mã (heo, bo…) */
export const categoryIcon = (code) => read().category?.[code] ?? categories.find((c) => c.id === code)?.icon ?? null
export const saveCategoryIcon = (code, icon) => write('category', code, icon)

/** Emoji sản phẩm theo SKU (khi chưa có ảnh) */
export const productEmoji = (sku, type) => read().product?.[sku] ?? products.find((p) => p.sku === sku)?.image ?? TYPE_EMOJI[type] ?? '🥩'
export const saveProductEmoji = (sku, emoji) => write('product', sku, emoji)

/** { icon, tone } của kiểu bảo quản theo mã (chilled, frozen…) */
export const storageLook = (code) => {
  const mock = STORAGE_TYPES.find((t) => t.id === code)
  return read().storage?.[code] ?? { icon: mock?.icon ?? 'thermometer', tone: mock?.tone ?? 'neutral' }
}
export const saveStorageLook = (code, look) => write('storage', code, look)
