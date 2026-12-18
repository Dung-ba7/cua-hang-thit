// API xác thực nội bộ — gắn tại /api/auth
//   POST /api/auth/login             đăng nhập (số điện thoại hoặc email + mật khẩu)
//   GET  /api/auth/me                tài khoản đang đăng nhập
//   POST /api/auth/change-password   đổi mật khẩu (bắt buộc ở lần đăng nhập đầu của tài khoản mới)
//   POST /api/auth/password-reset/request   yêu cầu mã đặt lại mật khẩu qua email
//   POST /api/auth/password-reset/confirm   xác nhận mã và đặt mật khẩu mới
//   GET  /api/auth/support           số điện thoại cửa hàng cho trang "Quên mật khẩu"
import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { changePasswordSchema, loginSchema, passwordResetConfirmSchema, passwordResetRequestSchema } from './auth.schema.js'
import { changePassword, confirmPasswordReset, getProfile, getSupportContact, login, requestPasswordReset } from './auth.service.js'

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

router.post('/password-reset/request', validate({ body: passwordResetRequestSchema }), async (req, res) => {
  res.json(await requestPasswordReset(req.valid.body, req.ip))
})

router.post('/password-reset/confirm', validate({ body: passwordResetConfirmSchema }), async (req, res) => {
  res.json(await confirmPasswordReset(req.valid.body))
})

router.get('/support', async (req, res) => {
  res.json(await getSupportContact())
})

export default router
