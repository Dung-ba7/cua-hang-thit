// Kiểm tra dữ liệu vào của module danh mục
import { z } from 'zod'

const name = z.string({ error: 'Nhập tên danh mục' }).trim().min(1, 'Nhập tên danh mục').max(80, 'Tên danh mục tối đa 80 ký tự')
// null / bỏ trống = danh mục gốc
const parentId = z.coerce.number().int().positive().nullish()
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .transform((value) => value || null)
  .pipe(z.url('Đường dẫn ảnh không hợp lệ').nullable())
  .nullish()

export const idParams = z.object({ id: z.coerce.number().int().positive() })

export const createSchema = z.object({ name, parentId, imageUrl })

export const updateSchema = z
  .object({ name, parentId, imageUrl, active: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Không có thông tin nào để cập nhật' })

export const moveSchema = z.object({ dir: z.enum(['up', 'down'], { error: 'Hướng di chuyển là up hoặc down' }) })
