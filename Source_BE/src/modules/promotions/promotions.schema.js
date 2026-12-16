// Kiểm tra dữ liệu đầu vào cho API khuyến mãi — /api/promotions
import { z } from 'zod'

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Mã khuyến mãi không hợp lệ'),
})

export const createPromotionSchema = z
  .object({
    name: z.string().trim().min(1, 'Nhập tên chương trình').max(120, 'Tên tối đa 120 ký tự'),
    type: z.enum(['coupon', 'order_value', 'shipping']),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{4,12}$/, 'Mã gồm 4–12 ký tự chữ in hoa hoặc số')
      .nullable()
      .optional(),
    valueType: z.enum(['percent', 'fixed', 'freeship']),
    value: z.coerce.number().min(0, 'Giá trị không hợp lệ').default(0),
    maxDiscount: z.coerce.number().positive('Giảm tối đa phải lớn hơn 0').nullable().optional(),
    minOrder: z.coerce.number().min(0, 'Đơn tối thiểu không được âm').default(0),
    applyCategoryId: z.coerce.number().int().positive().nullable().optional(),
    requiresCombo: z.boolean().default(false),
    channels: z
      .array(z.enum(['web']))
      .min(1, 'Chọn ít nhất một kênh bán')
      .default(['web']),
    customerGroup: z.enum(['new', 'regular']).nullable().optional(),
    start: z.string().min(1, 'Chọn thời gian bắt đầu'),
    end: z.string().min(1, 'Chọn thời gian kết thúc'),
    usageLimit: z.coerce.number().int().positive('Giới hạn lượt dùng phải lớn hơn 0').nullable().optional(),
    perCustomer: z.coerce.number().int().positive('Giới hạn mỗi khách phải lớn hơn 0').nullable().optional(),
    stack: z.enum(['none', 'shipping', 'all']).default('none'),
    priority: z.coerce.number().int().min(1).max(5).default(3),
    activate: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'coupon' && !v.code) {
      ctx.addIssue({ code: 'custom', path: ['code'], message: 'Mã giảm giá bắt buộc với loại Mã giảm giá' })
    }
    if (v.valueType === 'percent' && (v.value < 1 || v.value > 100)) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Phần trăm giảm phải từ 1 đến 100' })
    }
    if (v.valueType === 'fixed' && v.value <= 0) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Số tiền giảm phải lớn hơn 0' })
    }
    if (new Date(v.end) <= new Date(v.start)) {
      ctx.addIssue({ code: 'custom', path: ['end'], message: 'Thời gian kết thúc phải sau thời gian bắt đầu' })
    }
    if (v.usageLimit && v.perCustomer && v.perCustomer > v.usageLimit) {
      ctx.addIssue({ code: 'custom', path: ['perCustomer'], message: 'Giới hạn mỗi khách không vượt giới hạn tổng' })
    }
  })

export const updateStatusSchema = z
  .object({
    action: z.enum(['activate', 'pause', 'resume', 'end']),
    reason: z.string().trim().max(200).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.action === 'end' && !v.reason) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Cần nhập lý do khi kết thúc sớm' })
    }
  })
