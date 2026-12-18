// Kiểm tra dữ liệu vào của module tài khoản nội bộ.
// Ràng buộc khớp database: SĐT 10 số bắt đầu 0, email không trùng, mật khẩu tạm ≥ 8 ký tự.
import { z } from 'zod'

const fullName = z.string({ error: 'Nhập họ tên nhân viên' }).trim().min(2, 'Nhập họ tên nhân viên').max(100, 'Họ tên tối đa 100 ký tự')

const phone = z
  .string({ error: 'Nhập số điện thoại' })
  .trim()
  .transform((v) => v.replace(/\s+/g, ''))
  .pipe(z.string().regex(/^0\d{9}$/, 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0'))

// bỏ trống = không có email
const email = z
  .string()
  .trim()
  .max(120, 'Email tối đa 120 ký tự')
  .transform((value) => value || null)
  .pipe(z.email('Email không hợp lệ').nullable())
  .nullish()

const role = z.enum(['admin', 'owner', 'staff', 'shipper'], { error: 'Vai trò là admin, owner, staff hoặc shipper' })

// mật khẩu tạm: bỏ trống để hệ thống tự sinh; nhập thì phải ≥ 8 ký tự (SP cũng kiểm tra 51105)
const tempPassword = z.string().min(8, 'Mật khẩu tạm phải có ít nhất 8 ký tự').max(100, 'Mật khẩu tạm tối đa 100 ký tự').nullish()

const vehicle = z.string().trim().min(1, 'Nhập phương tiện giao hàng').max(60, 'Phương tiện tối đa 60 ký tự').nullish()

export const idParams = z.object({ id: z.coerce.number().int().positive() })

export const listQuerySchema = z.object({
  // từ khóa tìm nhanh theo tên / số điện thoại / email; ?q= rỗng coi như không tìm
  q: z
    .string()
    .trim()
    .max(60, 'Từ khóa tìm tối đa 60 ký tự')
    .transform((value) => value || undefined)
    .nullish(),
})

export const createSchema = z
  .object({ fullName, phone, email, role, tempPassword, vehicle })
  .superRefine((v, ctx) => {
    if (v.role !== 'shipper' && v.vehicle != null) {
      ctx.addIssue({ code: 'custom', path: ['vehicle'], message: 'Chỉ shipper mới có phương tiện giao hàng' })
    }
  })

export const deactivateSchema = z.object({
  reason: z.string().trim().min(1, 'Vui lòng nhập lý do cho nghỉ').max(200, 'Lý do tối đa 200 ký tự'),
})
