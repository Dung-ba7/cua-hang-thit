// Gọi API backend của module tài khoản nhân viên (trang /app/staff — Quản trị hệ thống quản lý):
//   GET  /api/staff                  → danh sách (chấp nhận { items } hoặc mảng thường)
//   POST /api/staff                  → tạo { fullName, phone, email?, role, vehicle? (shipper), tempPassword }
//   POST /api/staff/:id/deactivate   → cho nghỉ { reason, note? } — BE bắt buộc có lý do
// Bản ghi BE trả về được chuẩn hóa về shape FE: { id, name, phone, email, role, status, vehicle, lastLogin, joined, leftAt, leftReason }.
import { api } from '@/lib/api'

/** Chuẩn hóa 1 bản ghi nhân viên do BE trả (chấp nhận cả tên cột DB: FullName, RoleCode, LastLoginAt…) */
export function normalizeStaff(row) {
  if (!row) return null
  return {
    id: row.id ?? row.StaffId,
    name: row.name ?? row.FullName ?? '',
    phone: row.phone ?? row.Phone ?? '',
    email: row.email ?? row.Email ?? null,
    role: row.role ?? row.RoleCode ?? 'staff',
    status: row.status ?? row.Status ?? 'invited',
    vehicle: row.vehicle ?? row.Vehicle ?? null,
    lastLogin: row.lastLogin ?? row.lastLoginAt ?? row.LastLoginAt ?? null,
    joined: row.joined ?? row.createdAt ?? row.CreatedAt ?? null,
    leftAt: row.leftAt ?? row.LeftAt ?? null,
    leftReason: row.leftReason ?? row.LeftReason ?? null,
  }
}

/** Danh sách nhân viên cho bảng và trang chi tiết. */
export async function fetchStaff() {
  const res = await api.get('/staff')
  const items = Array.isArray(res) ? res : (res?.items ?? [])
  return items.map(normalizeStaff)
}

/** Tạo tài khoản nhân viên — mật khẩu tạm sinh ở client (generateTempPassword) và gửi kèm payload. */
export async function createStaff(payload) {
  const res = await api.post('/staff', payload)
  return normalizeStaff(res?.item ?? res)
}

/** Cho nghỉ nhân viên: khóa đăng nhập, thu hồi phiên đang mở. */
export function deactivateStaff(id, { reason, note }) {
  return api.post(`/staff/${encodeURIComponent(id)}/deactivate`, { reason, note: note?.trim() || undefined })
}

/** Danh sách khách hàng cho Quản trị hỗ trợ CSKH. */
export async function fetchCustomers(q) {
  const res = await api.get('/customers', q ? { q } : undefined)
  return Array.isArray(res) ? res : (res?.items ?? [])
}

/** Quản trị viên cập nhật họ tên, SĐT, Gmail cho khách hàng (hỗ trợ CSKH). */
export function updateCustomer(id, payload) {
  return api.patch(`/customers/${encodeURIComponent(id)}`, payload)
}

/** Mật khẩu tạm: 10 ký tự ngẫu nhiên hoa/thường/số (bỏ ký tự dễ nhầm) — hiển thị một lần duy nhất sau khi tạo. */
export function generateTempPassword(len = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  const pick = () => {
    if (globalThis.crypto?.getRandomValues) {
      const buf = new Uint32Array(1)
      globalThis.crypto.getRandomValues(buf)
      return chars[buf[0] % chars.length]
    }
    return chars[Math.floor(Math.random() * chars.length)]
  }
  return Array.from({ length: len }, pick).join('')
}
