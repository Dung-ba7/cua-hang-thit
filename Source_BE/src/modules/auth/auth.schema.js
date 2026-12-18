// Kiểm tra dữ liệu vào của module xác thực
import { z } from 'zod'

export const loginSchema = z.object({
  // Số điện thoại (có thể có khoảng trắng) hoặc email
  login: z.string({ error: 'Nhập email hoặc số điện thoại' }).trim().min(1, 'Nhập email hoặc số điện thoại'),
  password: z.string({ error: 'Nhập mật khẩu' }).min(1, 'Nhập mật khẩu').max(100),
  remember: z.boolean().optional().default(false),
})

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: 'Nhập mật khẩu hiện tại' }).min(1, 'Nhập mật khẩu hiện tại').max(100),
    newPassword: z.string({ error: 'Nhập mật khẩu mới' }).min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự').max(100),
  })
  .refine((v) => v.newPassword !== v.currentPassword, { message: 'Mật khẩu mới phải khác mật khẩu hiện tại', path: ['newPassword'] })

const email = z.string().trim().toLowerCase().max(120).pipe(z.email({ error: 'Email không hợp lệ' }))

export const passwordResetRequestSchema = z.object({ email })

export const passwordResetConfirmSchema = z.object({
  email,
  code: z.string({ error: 'Nhập mã xác minh' }).trim().min(1, 'Nhập mã xác minh').max(32),
  newPassword: z.string({ error: 'Nhập mật khẩu mới' }).min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự').max(100, 'Mật khẩu mới tối đa 100 ký tự'),
})
