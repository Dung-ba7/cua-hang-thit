// Kiểm tra dữ liệu vào của module bán hàng phía khách (Storefront — /api/shop)
import { z } from 'zod'

const PRODUCT_TYPES = ['cut', 'pack', 'combo']
const PRODUCT_SORTS = ['noi-bat', 'gia-tang', 'gia-giam']

const emptyToUndefined = (v) => (v === '' || v === null ? undefined : v)

const parseBooleanFlag = (v) => {
  if (v === undefined || v === null || v === '') return false
  if (typeof v === 'boolean') return v
  const s = String(v).trim().toLowerCase()
  return s === '1' || s === 'true'
}

/**
 * Bộ lọc danh sách sản phẩm: GET /api/shop/products
 * Hỗ trợ cả tên tham số trên URL Storefront (`con-hang`) lẫn camelCase (`conHang`).
 */
export const listProductsQuerySchema = z
  .object({
    dm: z.string().trim().max(30, 'Mã danh mục tối đa 30 ký tự').optional().default(''),
    loai: z.preprocess(
      emptyToUndefined,
      z.enum(PRODUCT_TYPES, { error: 'Loại sản phẩm chỉ nhận cut, pack hoặc combo' }).optional(),
    ),
    q: z.string().trim().max(100, 'Từ khóa tìm kiếm tối đa 100 ký tự').optional().default(''),
    sap: z.preprocess(
      emptyToUndefined,
      z.enum(PRODUCT_SORTS, { error: 'Kiểu sắp xếp chỉ nhận noi-bat, gia-tang hoặc gia-giam' }).optional().default('noi-bat'),
    ),
    conHang: z.any().optional(),
    'con-hang': z.any().optional(),
  })
  .transform((raw) => ({
    dm: raw.dm,
    loai: raw.loai ?? '',
    q: raw.q,
    sap: raw.sap ?? 'noi-bat',
    inStock: parseBooleanFlag(raw.conHang ?? raw['con-hang']),
  }))

/** Tham số đường dẫn: GET /api/shop/products/:id (nhận ProductId số hoặc mã SKU) */
export const productIdParamSchema = z.object({
  id: z.string({ error: 'Thiếu mã sản phẩm' }).trim().min(1, 'Thiếu mã sản phẩm').max(30, 'Mã sản phẩm không hợp lệ'),
})
