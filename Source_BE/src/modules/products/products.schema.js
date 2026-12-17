// Kiểm tra dữ liệu vào của module sản phẩm
import { z } from 'zod'
import { tiersSchema } from '../../utils/tiers.js'

const optText = (max) => z.string().trim().max(max).transform((v) => v || null).nullish()
const publicDocumentUrl = z.string().trim().max(2048)
  .transform((v) => v || null)
  .pipe(z.string().refine((v) => {
    if (/[\s\\]/.test(v) || !/^https?:\/\/[^/?#]/i.test(v) || !URL.canParse(v)) return false
    const url = new URL(v)
    return !url.username && !url.password
  }, { error: 'Nhập URL HTTP hoặc HTTPS hợp lệ, không chứa thông tin đăng nhập' }).nullable())
  .nullish()
const money = (msg) => z.coerce.number({ error: msg }).int(msg).positive(msg).max(999_999_999)
const id = z.coerce.number().int().positive()

export const TYPES = ['cut', 'pack', 'combo']
export const STATUSES = ['selling', 'out', 'paused']
export const PACK_UNITS = ['tray', 'pack', 'portion']

const option = z.object({
  id: id.nullish(), // không có = quy cách mới
  grams: z.coerce.number({ error: 'Trọng lượng quy cách từ 50g đến 10kg' }).int().min(50, 'Trọng lượng quy cách từ 50g đến 10kg').max(10000, 'Trọng lượng quy cách từ 50g đến 10kg'),
  label: z.string().trim().min(1, 'Nhập tên quy cách').max(20),
  active: z.boolean().default(true), // giá quy cách không nhập: tính từ giá / 100g, làm tròn tới đồng
})

const component = z.object({
  productId: id,
  grams: z.coerce.number().int().positive().nullish(),
  qty: z.coerce.number().int().positive().max(999).nullish(),
})

const clearance = z.object({
  mode: z.enum(['default', 'custom', 'none'], { error: 'Chế độ giảm giá cận hạn không hợp lệ' }),
  tiers: tiersSchema.default([]),
})

const fields = {
  sku: z
    .string({ error: 'Nhập mã SKU' })
    .trim()
    .toUpperCase()
    .min(1, 'Nhập mã SKU')
    .max(30)
    .regex(/^[A-Z0-9][A-Z0-9_.-]*$/, 'Mã SKU chỉ gồm chữ không dấu, số và dấu - _ .'),
  name: z.string({ error: 'Nhập tên sản phẩm' }).trim().min(1, 'Nhập tên sản phẩm').max(120),
  categoryId: id,
  storageTypeId: id,
  unit: z.enum(['kg', 'set', ...PACK_UNITS], { error: 'Đơn vị không hợp lệ' }),
  price: money('Giá bán phải > 0'), // thịt cắt: VND / 100g
  cost: z.coerce.number().int().min(0, 'Giá vốn không được âm').max(999_999_999).nullish(),
  packWeight: z.coerce.number().int().positive().max(100000).nullish(),
  serves: z.coerce.number().int().min(1, 'Số người ăn phải ≥ 1').max(50).nullish(),
  origin: optText(120),
  description: optText(500),
  imageUrl: z
    .string()
    .trim()
    .max(300)
    .transform((v) => v || null)
    .pipe(z.url('Đường dẫn ảnh không hợp lệ').nullable())
    .nullish(),
  originVeterinaryDocumentUrl: publicDocumentUrl,
  foodSafetyCertificateUrl: publicDocumentUrl,
  status: z.enum(STATUSES, { error: 'Trạng thái không hợp lệ' }),
  clearance,
  options: z.array(option).max(10, 'Tối đa 10 quy cách'),
  components: z.array(component).max(12, 'Tối đa 12 thành phần'),
}

export const keyParams = z.object({ key: z.string().trim().min(1) })

export const listQuery = z.object({
  q: z.string().trim().optional(),
  categoryId: id.optional(),
  storageTypeId: id.optional(),
  type: z.enum(TYPES).optional(),
  status: z.enum(STATUSES).optional(),
})

export const createSchema = z.object({
  ...fields,
  type: z.enum(TYPES, { error: 'Chọn loại sản phẩm' }),
  status: fields.status.default('selling'),
  clearance: fields.clearance.default({ mode: 'default', tiers: [] }),
  options: fields.options.default([]),
  components: fields.components.default([]),
})

// Loại sản phẩm không đổi được sau khi tạo
export const updateSchema = z
  .object(fields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Không có thông tin nào để cập nhật' })

export const bulkStatusSchema = z.object({
  ids: z.array(id).min(1, 'Chọn ít nhất 1 sản phẩm').max(500),
  status: z.enum(STATUSES, { error: 'Trạng thái không hợp lệ' }),
})
