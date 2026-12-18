import { Router } from 'express'
import { requireCustomerAuth } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { consumeEmailCode, issueEmailCode } from '../../utils/emailCodes.js'
import { addressIdSchema, addressSchema, requestEmailChangeOtpSchema, requestOtpSchema, updateProfileSchema, verifyEmailChangeOtpSchema, verifyOtpSchema } from './customer-auth.schema.js'
import { createCustomerEmailAuth, createCustomerEmailChange, deleteAddress, demoLogin, getProfile, saveAddress, updateProfile } from './customer-auth.service.js'

const router = Router()
const { requestOtp, verifyOtp } = createCustomerEmailAuth({ issueEmailCode, consumeEmailCode })
const { requestEmailChangeOtp, verifyEmailChangeOtp } = createCustomerEmailChange({ issueEmailCode, consumeEmailCode })

router.post('/demo-login', async (_req, res) => {
  res.json(await demoLogin())
})

router.post('/request-otp', validate({ body: requestOtpSchema }), async (req, res) => {
  res.json(await requestOtp(req.valid.body, req.ip))
})

router.post('/verify-otp', validate({ body: verifyOtpSchema }), async (req, res) => {
  res.json(await verifyOtp(req.valid.body))
})

router.get('/me', requireCustomerAuth, async (req, res) => {
  res.json(await getProfile(req.customer.id))
})

router.patch('/me', requireCustomerAuth, validate({ body: updateProfileSchema }), async (req, res) => {
  res.json(await updateProfile(req.customer.id, req.valid.body))
})

router.post('/change-email/request-otp', requireCustomerAuth, validate({ body: requestEmailChangeOtpSchema }), async (req, res) => {
  res.json(await requestEmailChangeOtp(req.customer.id, req.valid.body, req.ip))
})

router.post('/change-email/verify-otp', requireCustomerAuth, validate({ body: verifyEmailChangeOtpSchema }), async (req, res) => {
  res.json(await verifyEmailChangeOtp(req.customer.id, req.valid.body))
})

router.post('/addresses', requireCustomerAuth, validate({ body: addressSchema }), async (req, res) => {
  res.json(await saveAddress(req.customer.id, null, req.valid.body))
})

router.put('/addresses/:id', requireCustomerAuth, validate({ params: addressIdSchema, body: addressSchema }), async (req, res) => {
  res.json(await saveAddress(req.customer.id, req.valid.params.id, req.valid.body))
})

router.delete('/addresses/:id', requireCustomerAuth, validate({ params: addressIdSchema }), async (req, res) => {
  res.json(await deleteAddress(req.customer.id, req.valid.params.id))
})

export default router
