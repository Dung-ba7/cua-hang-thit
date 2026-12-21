// Nghiệp vụ quản lý tài khoản nội bộ (UC26 thêm, UC28 cho nghỉ).
// Thêm / cho nghỉ đi qua stored procedure (kiểm tra quyền, trùng SĐT / email, shipper còn đơn đang giao…).
// Không xóa tài khoản: cho nghỉ để giữ lịch sử — mọi lỗi nghiệp vụ do SP THROW (mã 51xxx) tự về FE.
import { randomBytes } from 'node:crypto'
import { knex } from '../../db/knex.js'
import { callSp, sql } from '../../db/sp.js'
import { HttpError } from '../../utils/httpError.js'

const toDto = (r) => ({
  id: r.StaffId,
  name: r.FullName,
  role: r.RoleCode,
  phone: r.Phone,
  email: r.Email ?? null,
  status: r.Status,
  lastLoginAt: r.LastLoginAt ?? null,
  vehicle: r.Vehicle ?? null,
  onDuty: Boolean(r.IsOnDuty),
  createdAt: r.CreatedAt ?? null,
})

/** Danh sách tài khoản nội bộ. q (tùy chọn) tìm nhanh theo tên / số điện thoại / email. */
export async function listStaff({ q } = {}) {
  const query = knex('StaffAccounts as s')
    .select('s.StaffId', 's.FullName', 's.RoleCode', 's.Phone', 's.Email', 's.Status', 's.LastLoginAt', 's.Vehicle', 's.IsOnDuty', 's.CreatedAt')
    .orderBy([{ column: 's.RoleCode' }, { column: 's.FullName' }])
  if (q) {
    const like = `%${q.toLowerCase()}%`
    query.whereRaw('(LOWER(s.FullName) LIKE ? OR s.Phone LIKE ? OR LOWER(s.Email) LIKE ?)', [like, like, like])
  }
  return (await query).map(toDto)
}

/** Mật khẩu tạm tự sinh 12 ký tự (bảng chữ không ký tự dễ nhầm) — nhân viên bắt buộc đổi ở lần đăng nhập đầu. */
function randomTempPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  return Array.from(randomBytes(12), (b) => alphabet[b % alphabet.length]).join('')
}

export function createStaffService({ call = callSp } = {}) {
  /** Thêm tài khoản nội bộ (UC26). Mật khẩu tạm tự sinh khi bỏ trống; chỉ trả ra một lần cho Quản trị chuyển tiếp. */
  async function createStaff(actorId, body) {
    const tempPassword = body.tempPassword ?? randomTempPassword()
    const vehicle = body.role === 'shipper' ? body.vehicle ?? null : null
    const { output } = await call('sp_Staff_Create', {
      input: {
        ActorId: [sql.Int, actorId],
        FullName: [sql.NVarChar(100), body.fullName],
        Phone: [sql.VarChar(20), body.phone],
        Email: [sql.VarChar(120), body.email ?? null],
        RoleCode: [sql.VarChar(20), body.role],
        TempPassword: [sql.NVarChar(100), tempPassword],
        Vehicle: [sql.NVarChar(60), vehicle],
      },
      output: { StaffId: sql.Int },
    })
    return {
      message: 'Đã tạo tài khoản nhân viên. Mật khẩu tạm chỉ hiển thị lần này — gửi cho nhân viên để đăng nhập và đổi mật khẩu.',
      staff: {
        id: output.StaffId,
        name: body.fullName,
        role: body.role,
        phone: body.phone,
        email: body.email ?? null,
        status: 'invited',
        lastLoginAt: null,
        vehicle,
        onDuty: false,
        createdAt: null,
      },
      tempPassword,
    }
  }

  /** Cho nghỉ nhân viên (UC28): SP kiểm tra không tự nghỉ mình, shipper không còn đơn đang giao… */
  async function deactivateStaff(id, actorId, { reason }) {
    await call('sp_Staff_Deactivate', {
      input: { StaffId: [sql.Int, id], ActorId: [sql.Int, actorId], Reason: [sql.NVarChar(200), reason] },
    })
    return { id, status: 'inactive', message: 'Đã ghi nhận cho nghỉ nhân viên.' }
  }

  return { createStaff, deactivateStaff }
}

export const { createStaff, deactivateStaff } = createStaffService()
