// API xác thực nội bộ — gắn tại /api/auth
//   POST /api/auth/login             đăng nhập (số điện thoại hoặc email + mật khẩu)
//   GET  /api/auth/me                tài khoản đang đăng nhập
//   POST /api/auth/change-password   đổi mật khẩu (bắt buộc ở lần đăng nhập đầu của tài khoản mới)
//   GET  /api/auth/support           số điện thoại cửa hàng cho trang "Quên mật khẩu"
import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { changePasswordSchema, loginSchema } from './auth.schema.js'
import { changePassword, getProfile, getSupportContact, login } from './auth.service.js'

const router = Router()

router.post('/login', validate({ body: loginSchema }), async (req, res) => {
  res.json(await login(req.valid.body))
})

router.get('/me', requireAuth, async (req, res) => {
  res.json(await getProfile(req.user.id))
})

router.post('/change-password', requireAuth, validate({ body: changePasswordSchema }), async (req, res) => {
  res.json(await changePassword(req.user.id, req.valid.body))
})

router.get('/support', async (req, res) => {
  res.json(await getSupportContact())
})

export default router
