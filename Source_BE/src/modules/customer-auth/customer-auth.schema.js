import { z } from 'zod'

const email = z.string().trim().toLowerCase().max(120).pipe(z.email())
const name = z.string().trim().max(120)
const compactPhone = z.string().transform((phone) => phone.replace(/\s/g, ''))
const sqlId = z.number().int().positive().max(2147483647)

export const requestOtpSchema = z.object({ email })

export const verifyOtpSchema = z.object({
  email,
  code: z.string().trim().min(1).max(32),
  name: name.optional(),
  phone: compactPhone.refine((phone) => !phone || /^0\d{8,10}$/.test(phone), 'Số điện thoại không hợp lệ').optional(),
})

export const updateProfileSchema = z.object({
  name: name.min(1, 'Vui lòng nhập họ tên'),
  phone: compactPhone.refine((phone) => /^0\d{9}$/.test(phone), 'Số điện thoại phải có 10 chữ số và bắt đầu bằng 0').optional(),
})

export const requestEmailChangeOtpSchema = z.object({ email })

export const verifyEmailChangeOtpSchema = z.object({
  email,
  code: z.string().trim().regex(/^\d{6}$/, 'Mã xác thực gồm 6 chữ số'),
})

export const addressIdSchema = z.object({
  id: z.string().regex(/^\d+$/).transform(Number).pipe(sqlId),
})

export const addressSchema = z.object({
  label: z.enum(['Nhà', 'Công ty', 'Khác']),
  receiver: name.min(1, 'Vui lòng nhập tên người nhận'),
  phone: compactPhone.refine((phone) => /^0\d{9}$/.test(phone), 'Số điện thoại người nhận phải có 10 chữ số và bắt đầu bằng 0'),
  street: z.string().trim().min(1, 'Vui lòng nhập địa chỉ').max(200),
  zoneId: z.union([z.string().trim().toUpperCase().min(1).max(10), sqlId]),
  isDefault: z.boolean().optional(),
})
