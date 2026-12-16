// Kiểm tra dữ liệu vào của module kiểu bảo quản
import { z } from 'zod'
import { tiersSchema } from '../../utils/tiers.js'

const optText = (max) => z.string().trim().max(max).transform((v) => v || null).nullish()

const fields = {
  name: z.string({ error: 'Nhập tên kiểu bảo quản' }).trim().min(1, 'Nhập tên kiểu bảo quản').max(60),
  temp: optText(30),
  shelfLifeDays: z.coerce.number({ error: 'Hạn sử dụng gợi ý phải ≥ 1 ngày' }).int().min(1, 'Hạn sử dụng gợi ý phải ≥ 1 ngày').max(3650),
  guide: optText(300),
  tiers: tiersSchema,
  active: z.boolean(),
}

export const idParams = z.object({ id: z.coerce.number().int().positive() })

export const createSchema = z.object({ ...fields, tiers: fields.tiers.default([]), active: fields.active.optional() })

export const updateSchema = z
  .object(fields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Không có thông tin nào để cập nhật' })
