// Kiểm tra dữ liệu vào cho module thanh toán & webhook PayOS
import { z } from 'zod'

export const payosWebhookSchema = z
  .object({
    code: z.string().optional(),
    desc: z.string().optional(),
    success: z.boolean().optional(),
    data: z
      .object({
        orderCode: z.union([z.number(), z.string()]),
        amount: z.number(),
        reference: z.string().optional().nullable(),
        paymentLinkId: z.string().optional().nullable(),
        description: z.string().optional().nullable(),
        code: z.string().optional().nullable(),
        desc: z.string().optional().nullable(),
      })
      .passthrough(),
    signature: z.string({ error: 'Thiếu chữ ký xác thực webhook (signature)' }).min(1, 'Thiếu chữ ký xác thực webhook'),
  })
  .passthrough()
