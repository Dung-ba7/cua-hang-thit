// Xác thực bằng JWT gửi trong header "Authorization: Bearer <token>".
//   router.get('/me', requireAuth, handler)
//   router.post('/staff', requireAuth, requireRole('admin'), handler)
import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { knex } from '../db/knex.js'
import { HttpError } from '../utils/httpError.js'

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) throw new HttpError(401, 'Bạn cần đăng nhập')

  let payload
  try {
    payload = jwt.verify(token, config.jwt.secret)
  } catch {
    throw new HttpError(401, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại')
  }

  // Kiểm tra lại trong database: tài khoản bị cho nghỉ thì token cũ cũng hết hiệu lực
  const staff = await knex('StaffAccounts').where({ StaffId: payload.sub }).first('StaffId', 'RoleCode', 'Status', 'FullName')
  if (!staff || staff.Status !== 'active') throw new HttpError(401, 'Tài khoản không còn hoạt động')

  req.user = { id: staff.StaffId, role: staff.RoleCode, name: staff.FullName }
  next()
}

export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user?.role)) throw new HttpError(403, 'Bạn không có quyền thực hiện thao tác này', 51001)
    next()
  }
