import { z } from 'zod'

export const orderCodeParamSchema = z.object({ code: z.string().trim().min(1).max(20) })
export const handoverParamSchema = z.object({ id: z.coerce.number().int().positive() })
export const assignOrdersSchema = z.object({
  orderCodes: z.array(z.string().trim().min(1).max(20)).min(1),
  shipperId: z.coerce.number().int().positive(),
})
export const completeDeliverySchema = z.object({
  // Ảnh bằng chứng giao hàng: FE gửi data URL base64 (ảnh vừa chụp) để BE upload lên MinIO.
  proofPhoto: z.string().trim().max(10_000_000).optional(),
  // Giữ lại để tương thích: cho phép truyền sẵn URL ảnh đã có.
  proofPhotoUrl: z.string().trim().max(300).optional(),
  codMethod: z.enum(['cash', 'transfer']).nullable().optional(),
  codConfirmed: z.boolean().optional(),
})
export const failDeliverySchema = z.object({
  reason: z.string().trim().min(3).max(200),
  retryable: z.boolean().default(true),
})
export const dutySchema = z.object({ onDuty: z.boolean() })
export const submitCodSchema = z.object({
  orderCodes: z.array(z.string().trim().min(1).max(20)).min(1),
})
export const confirmCodSchema = z.object({
  receivedAmount: z.coerce.number().nonnegative(),
  diffReason: z.string().trim().max(200).nullable().optional(),
})
