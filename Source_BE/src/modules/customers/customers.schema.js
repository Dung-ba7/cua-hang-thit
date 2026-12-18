import { z } from 'zod'

const sqlId = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().positive().max(2147483647))
const compactPhone = z.string().transform((phone) => phone.replace(/\s/g, ''))
const email = z.string().trim().toLowerCase().max(120).pipe(z.email())

export const idParams = z.object({ id: sqlId })

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
})

export const updateCustomerSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(120),
  phone: compactPhone.refine((p) => /^0\d{9}$/.test(p), 'Số điện thoại phải có 10 chữ số và bắt đầu bằng 0'),
  email: z.union([z.literal(''), email]).optional().nullable(),
})
