// Kiểm tra dữ liệu đầu vào cho API báo cáo — /api/reports
import { z } from 'zod'

export const dashboardQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ (định dạng YYYY-MM-DD)')
    .optional(),
})
