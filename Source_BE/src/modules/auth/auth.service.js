// Nghiệp vụ đăng nhập nội bộ (UC01) và đổi mật khẩu.
// Kiểm tra mật khẩu, đếm số lần sai, khóa tạm 15 phút… đều do thủ tục sp_Staff_Login làm trong database.
import jwt from 'jsonwebtoken'
import { config } from '../../config.js'
import { knex } from '../../db/knex.js'
import { callSp, sql } from '../../db/sp.js'
import { HttpError } from '../../utils/httpError.js'
import { consumeEmailCode, issueEmailCode } from '../../utils/emailCodes.js'

const INVALID = 'Số điện thoại hoặc mật khẩu không đúng.'

/** Thông tin tài khoản trả cho FE (không bao giờ trả mật khẩu băm / muối) */
export async function getProfile(staffId) {
  const row = await knex('StaffAccounts as s')
    .join('Stores as st', 'st.StoreId', 's.StoreId')
    .where('s.StaffId', staffId)
    .first(
      's.StaffId', 's.FullName', 's.Phone', 's.Email', 's.RoleCode', 's.Status', 's.MustChangePassword',
      's.Vehicle', 's.IsOnDuty', 's.LastLoginAt',
      'st.StoreId', 'st.StoreName', 'st.Phone as StorePhone', 'st.Address as StoreAddress',
      knex.raw('CONVERT(VARCHAR(5), st.OpenTime, 108) AS OpenHHMM'),
      knex.raw('CONVERT(VARCHAR(5), st.CloseTime, 108) AS CloseHHMM'),
      'st.ReturnWindowHours',
    )
  if (!row) throw new HttpError(404, 'Không tìm thấy tài khoản')
  return {
    id: row.StaffId,
    name: row.FullName,
    phone: row.Phone,
    email: row.Email,
    role: row.RoleCode,
    status: row.Status,
    mustChangePassword: row.MustChangePassword,
    vehicle: row.Vehicle,
    onDuty: Boolean(row.IsOnDuty),
    lastLoginAt: row.LastLoginAt,
    store: {
      id: row.StoreId,
      name: row.StoreName,
      phone: row.StorePhone,
      address: row.StoreAddress,
      hours: row.OpenHHMM && row.CloseHHMM ? `${row.OpenHHMM} – ${row.CloseHHMM}` : '05:00 – 20:00',
      returnWindowHours: Number(row.ReturnWindowHours ?? 24),
    },
  }
}

function issueToken(user, remember) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwt.secret, {
    expiresIn: remember ? config.jwt.rememberExpiresIn : config.jwt.expiresIn,
  })
}

/** Đăng nhập bằng số điện thoại hoặc email. Trả về { token, user }. */
export async function login({ login, password, remember }) {
  let phone = login.replace(/\s/g, '')
  if (login.includes('@')) {
    // Thủ tục đăng nhập theo số điện thoại → tra số điện thoại từ email trước
    const row = await knex('StaffAccounts').whereRaw('LOWER(Email) = ?', [login.trim().toLowerCase()]).first('Phone')
    if (!row) throw new HttpError(401, INVALID, 51100)
    phone = row.Phone
  }

  const { output } = await callSp('sp_Staff_Login', {
    input: { Phone: [sql.VarChar(20), phone], Password: [sql.NVarChar(100), password] },
    output: { StaffId: sql.Int, RoleCode: sql.VarChar(20) },
    retry: true,
  })

  const user = await getProfile(output.StaffId)
  return { token: issueToken(user, remember), user }
}

/**
 * Đổi mật khẩu. Băm giống hệt cách database tạo mật khẩu: SHA2_256(muối 16 byte + mật khẩu NVARCHAR),
 * nên tài khoản vẫn đăng nhập được qua sp_Staff_Login. Đổi xong thì bỏ cờ "phải đổi mật khẩu".
 */
export async function changePassword(staffId, { currentPassword, newPassword }) {
  const result = await knex.raw(
    `DECLARE @salt VARBINARY(16) = CRYPT_GEN_RANDOM(16);
     UPDATE dbo.StaffAccounts
     SET PasswordSalt = @salt,
         PasswordHash = HASHBYTES('SHA2_256', @salt + CAST(CAST(? AS NVARCHAR(100)) AS VARBINARY(200))),
         MustChangePassword = 0
     WHERE StaffId = ?
       AND PasswordHash = HASHBYTES('SHA2_256', PasswordSalt + CAST(CAST(? AS NVARCHAR(100)) AS VARBINARY(200)));
     SELECT @@ROWCOUNT AS changed;`,
    [newPassword, staffId, currentPassword],
  )
  const changed = result?.[0]?.changed ?? 0
  if (!changed) throw new HttpError(400, 'Mật khẩu hiện tại không đúng')
  return getProfile(staffId)
}

/* ---------------- đặt lại mật khẩu khi quên (UC02 mở rộng) ---------------- */

const RESET_PURPOSE = 'staff-password-reset'
const RESET_SENT = 'Nếu email đang được dùng cho một tài khoản nội bộ, mã đặt lại mật khẩu đã được gửi tới email đó.'
const RESET_DONE = 'Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới.'
const BAD_CODE = 'Mã xác minh không đúng hoặc đã hết hạn. Vui lòng kiểm tra hoặc yêu cầu mã mới.'

export function createStaffPasswordReset({ issue = issueEmailCode, consume = consumeEmailCode } = {}) {
  /** Yêu cầu mã: luôn trả thông báo chung, không tiết lộ email nào có tài khoản. */
  async function requestPasswordReset({ email }, ip) {
    const staff = await knex('StaffAccounts').whereRaw('LOWER(Email) = ?', [email]).first('StaffId')
    if (staff) await issue({ purpose: RESET_PURPOSE, email, ip })
    return { message: RESET_SENT }
  }

  /** Xác nhận mã + mật khẩu mới: băm giống sp_Staff_Login, mở khóa và xóa số lần sai. */
  async function confirmPasswordReset({ email, code, newPassword }) {
    return consume({ purpose: RESET_PURPOSE, email, code }, async (trx) => {
      const row = await trx('StaffAccounts').whereRaw('LOWER(Email) = ?', [email]).first('StaffId', 'Status')
      if (!row) throw new HttpError(400, BAD_CODE)
      if (row.Status !== 'active') throw new HttpError(403, 'Tài khoản không còn hoạt động. Vui lòng liên hệ Quản trị hệ thống.')
      await trx.raw(
        `DECLARE @salt VARBINARY(16) = CRYPT_GEN_RANDOM(16);
         UPDATE dbo.StaffAccounts
         SET PasswordSalt = @salt,
             PasswordHash = HASHBYTES('SHA2_256', @salt + CAST(CAST(? AS NVARCHAR(100)) AS VARBINARY(200))),
             FailedLoginCount = 0,
             LockedUntil = NULL
         WHERE StaffId = ?;
         SELECT @@ROWCOUNT AS changed;`,
        [newPassword, row.StaffId],
      )
      return { message: RESET_DONE }
    })
  }

  return { requestPasswordReset, confirmPasswordReset }
}

export const { requestPasswordReset, confirmPasswordReset } = createStaffPasswordReset()

/** Thông tin liên hệ cửa hàng cho trang "Quên mật khẩu" (không cần đăng nhập) */
export async function getSupportContact() {
  const store = await knex('Stores').orderBy('StoreId').first('StoreName', 'Phone', 'Address')
  return { storeName: store?.StoreName ?? '', phone: store?.Phone ?? '', address: store?.Address ?? '' }
}
