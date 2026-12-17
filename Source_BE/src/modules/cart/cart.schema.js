// Kiểm tra dữ liệu đầu vào cho API giỏ hàng — /api/storefront/cart
import { z } from 'zod'

const lineSchema = z
  .object({
    key: z.string().trim().max(120).optional(),
    productId: z.coerce.number().int().positive().nullable().optional(), // ProductId từ DB (/api/shop/*)
    sku: z.string().trim().toUpperCase().max(30, 'Mã sản phẩm quá dài').nullable().optional(), // hoặc mã SKU
    optionId: z.coerce.number().int().positive().nullable().optional(), // OptionId từ DB
    grams: z.coerce.number().int().min(50).max(10000).nullable().optional(), // hoặc gram của quy cách thịt cắt
    qty: z.coerce.number().int().min(1, 'Số lượng tối thiểu là 1').max(99, 'Số lượng mỗi dòng tối đa 99'),
    prep: z.string().trim().max(60).nullable().optional(), // cách sơ chế (Nguyên tảng | Thái miếng) — chuẩn hóa ở service; không ảnh hưởng giá / tồn
    dealPct: z.coerce.number().int().min(1).max(90).nullable().optional(), // mức giảm của dòng "giá tốt"
  })
  .refine((v) => Boolean(v.productId || (v.sku && v.sku.length > 0)), {
    message: 'Thiếu mã sản phẩm (productId hoặc sku)',
    path: ['sku'],
  })

export const quoteSchema = z.object({
  lines: z.array(lineSchema).max(50, 'Giỏ hàng tối đa 50 dòng'),
})
