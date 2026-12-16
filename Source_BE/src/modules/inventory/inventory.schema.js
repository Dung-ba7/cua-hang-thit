import { z } from 'zod'

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Mã không hợp lệ'),
})

export const batchesQuerySchema = z.object({
  productId: z.coerce.number().int().positive().optional(),
  state: z.enum(['all', 'regular', 'deal', 'expired', 'empty', 'discarded']).optional(),
})

export const movementsQuerySchema = z.object({
  type: z.enum(['all', 'in', 'order', 'adjust', 'expire', 'return']).optional(),
  productId: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
})

export const requestsQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'approved', 'rejected', 'cancelled']).optional(),
  type: z.enum(['all', 'in', 'adjust', 'expire']).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày bắt đầu không hợp lệ').optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày kết thúc không hợp lệ').optional(),
  search: z.string().trim().max(100).optional(),
})

const stockLineSchema = z.object({
  productId: z.coerce.number().int().positive('Vui lòng chọn sản phẩm'),
  qty: z.coerce.number().int().positive('Số lượng nhập phải lớn hơn 0'),
  expiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Hạn sử dụng phải có định dạng YYYY-MM-DD')
    .optional()
    .nullable(),
})

export const createStockRequestSchema = z.object({
  supplierName: z.string().trim().max(120, 'Tên bên cung cấp tối đa 120 ký tự').optional().nullable(),
  note: z.string().trim().max(200, 'Ghi chú tối đa 200 ký tự').optional().nullable(),
  items: z
    .array(stockLineSchema)
    .min(1, 'Phiếu nhập kho phải có ít nhất 1 sản phẩm')
    .max(50, 'Mỗi phiếu tối đa 50 sản phẩm'),
})

export const createBatchActionRequestSchema = z.object({
  type: z.enum(['adjust', 'expire']),
  note: z.string().trim().max(200, 'Ghi chú tối đa 200 ký tự').optional().nullable(),
  items: z
    .array(
      z.object({
        batchId: z.coerce.number().int().positive('Mã lô không hợp lệ'),
        newQty: z.coerce.number().int().min(0, 'Số lượng mới không được âm').optional().nullable(),
        reason: z.string().trim().max(100).optional().nullable(),
      }),
    )
    .min(1, 'Yêu cầu phải có ít nhất 1 lần nhập')
    .max(50, 'Mỗi phiếu tối đa 50 lần nhập'),
})

export const rejectRequestSchema = z.object({
  reason: z.string().trim().min(1, 'Vui lòng nhập lý do từ chối').max(200, 'Lý do tối đa 200 ký tự'),
})

export const toggleDiscountSchema = z.object({
  disabled: z.boolean(),
})
