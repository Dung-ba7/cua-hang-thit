// Mock riêng của module xác thực — dựng từ @/mocks/data.
import { staff } from '@/mocks/data'

/** Tìm tài khoản theo email hoặc SĐT (bỏ khoảng trắng) */
export const findAccount = (id) => {
  const v = id.trim().toLowerCase().replace(/\s/g, '')
  return staff.find((s) => s.email.toLowerCase() === v || s.phone.replace(/\s/g, '') === v)
}

/** Tài khoản demo để đăng nhập nhanh ở trang đăng nhập — mỗi vai trò một tài khoản (mật khẩu mock: bất kỳ ≥ 6 ký tự). */
export const DEMO_PASSWORD = '123456'
export const DEMO_ACCOUNTS = ['u9', 'u1', 'u3', 'u6'].map((id) => staff.find((s) => s.id === id)).filter(Boolean)
