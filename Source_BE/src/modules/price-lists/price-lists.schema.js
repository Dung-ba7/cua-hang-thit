// Kiểm tra dữ liệu vào của module bảng giá
import { z } from 'zod'

const id = z.coerce.number().int().positive()

export const idParams = z.object({ id })

export const createSchema = z.object({
  name: z.string({ error: 'Nhập tên bảng giá' }).trim().min(1, 'Nhập tên bảng giá').max(100),
  channel: z.enum(['web'], { error: 'Chỉ hỗ trợ kênh web' }).default('web'),
  effectiveFrom: z.iso.date('Ngày hiệu lực không hợp lệ (YYYY-MM-DD)'),
  sourceId: id.nullish(), // sao chép giá từ bảng này; bỏ trống = lấy giá niêm yết của mọi sản phẩm
  adjustPct: z.coerce.number().min(-90, 'Điều chỉnh từ -90% đến +300%').max(300, 'Điều chỉnh từ -90% đến +300%').default(0),
  rounding: z.boolean().default(true), // làm tròn đến 1.000 ₫ cho hàng đóng sẵn / combo
})

export const pricesSchema = z.object({
  items: z
    .array(z.object({ id, price: z.coerce.number({ error: 'Giá phải > 0' }).int('Giá phải là số nguyên').positive('Giá phải > 0').max(999_999_999) }))
    .min(1, 'Không có giá nào thay đổi')
    .max(2000),
  reason: z.string({ error: 'Nhập lý do đổi giá' }).trim().min(1, 'Nhập lý do đổi giá').max(100),
})
