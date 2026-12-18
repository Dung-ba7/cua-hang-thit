// Mã xác minh email được băm có khóa; chỉ Gmail SMTP nhận bản rõ để gửi cho người dùng.
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import nodemailer from 'nodemailer'
import { config } from '../config.js'
import { knex } from '../db/knex.js'
import { HttpError } from './httpError.js'

const SUBJECTS = {
  'customer-login': 'Mã đăng nhập FreshMeat',
  'staff-password-reset': 'Mã đặt lại mật khẩu FreshMeat',
  'customer-email-change': 'Mã xác nhận đổi email FreshMeat',
}
const invalidCode = () => new HttpError(400, 'Mã xác minh không đúng hoặc đã hết hạn. Vui lòng kiểm tra hoặc yêu cầu mã mới.')
const limited = (message = 'Bạn đã yêu cầu quá nhiều mã. Vui lòng thử lại sau.') => new HttpError(429, message)

export function assertEmailReady() {
  const { user, appPassword, otpSecret } = config.gmail
  if (!user || !appPassword || otpSecret.length < 32) {
    throw new HttpError(503, 'Dịch vụ gửi email chưa được cấu hình hoặc đang tạm thời không khả dụng.')
  }
}

let transport
function getTransport() {
  transport ??= nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user: config.gmail.user, pass: config.gmail.appPassword },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    disableFileAccess: true, disableUrlAccess: true,
  })
  return transport
}

async function sendEmailCode({ email, code, purpose }) {
  await getTransport().sendMail({
    from: { name: 'FreshMeat', address: config.gmail.user },
    to: email,
    subject: SUBJECTS[purpose],
    text: `Mã xác minh của bạn là ${code}. Mã có hiệu lực trong 5 phút. Không chia sẻ mã này. Nếu bạn không yêu cầu, hãy bỏ qua email này.`,
  })
}

/** Gửi email cảnh báo tới địa chỉ cũ sau khi đổi email thành công; lỗi SMTP chỉ ghi log. */
export async function sendSecurityAlertEmail({ email, newEmail }) {
  if (!email) return
  const { user, appPassword } = config.gmail
  if (!user || !appPassword) return
  try {
    await getTransport().sendMail({
      from: { name: 'FreshMeat', address: user },
      to: email,
      subject: 'Thông báo đổi email tài khoản FreshMeat',
      text: `Tài khoản FreshMeat của bạn vừa đổi email đăng nhập sang ${newEmail}. Nếu không phải bạn thực hiện, vui lòng liên hệ cửa hàng ngay để được hỗ trợ.`,
    })
  } catch (error) {
    console.warn('Không gửi được email cảnh báo đổi email:', error.code ?? error.name)
  }
}

async function lock(trx, resource) {
  const [{ result }] = await trx.raw(`DECLARE @result INT;
    EXEC @result = sys.sp_getapplock @Resource = ?, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 5000;
    SELECT @result AS result;`, [resource])
  if (result < 0) throw new HttpError(503, 'Chưa xử lý được yêu cầu. Vui lòng thử lại.')
}

export function createEmailCodes({ db = knex, send = sendEmailCode, secret = config.gmail.otpSecret, ensureReady = assertEmailReady } = {}) {
  const hmac = (...args) => createHmac('sha256', secret).update(JSON.stringify(args))
  const hash = (purpose, email, id, code) => hmac('code', purpose, email, id, code).digest()
  const addressKey = (purpose, email) => `email-otp:${hmac('address', purpose, email).digest('hex')}`

  async function issueEmailCode({ purpose, email, ip, deliver = true }) {
    ensureReady()
    const ipKey = hmac('ip', ip || 'unknown').digest('hex')
    const id = randomUUID()
    const code = String(randomInt(1_000_000)).padStart(6, '0')
    await db.transaction(async (trx) => {
      await lock(trx, `email-otp-ip:${ipKey}`)
      await lock(trx, addressKey(purpose, email))
      const recent = () => trx('EmailAuthCodes').where('CreatedAt', '>', trx.raw('DATEADD(HOUR, -1, SYSUTCDATETIME())'))
      const { count: byIp } = await recent().where({ IpKey: ipKey }).count({ count: '*' }).first()
      if (Number(byIp) >= 30) throw limited()
      const perAddress = recent().where({ Purpose: purpose, Email: email })
      const { count } = await perAddress.clone().count({ count: '*' }).first()
      if (Number(count) >= 5) throw limited()
      if (await perAddress.where('CreatedAt', '>', trx.raw('DATEADD(SECOND, -30, SYSUTCDATETIME())')).first('ChallengeId')) {
        throw limited('Vui lòng chờ ít nhất 30 giây trước khi gửi lại mã.')
      }
      await trx('EmailAuthCodes').where({ Purpose: purpose, Email: email }).whereNull('ConsumedAt')
        .where('ExpiresAt', '>', trx.raw('SYSUTCDATETIME()')).update({ ConsumedAt: trx.raw('SYSUTCDATETIME()') })
      await trx('EmailAuthCodes').insert({
        ChallengeId: id, Purpose: purpose, Email: email, IpKey: ipKey,
        CodeHash: hash(purpose, email, id, code), ExpiresAt: trx.raw('DATEADD(MINUTE, 5, SYSUTCDATETIME())'),
      })
    })
    try {
      if (deliver) await send({ email, code, purpose })
    } catch (error) {
      await db('EmailAuthCodes').where({ ChallengeId: id }).whereNull('ConsumedAt').update({ ConsumedAt: db.raw('SYSUTCDATETIME()') })
      // Không ghi địa chỉ, mã OTP hoặc dữ liệu SMTP vào log.
      console.warn('Gmail SMTP không gửi được mã:', error.code ?? error.name)
      throw new HttpError(502, 'Không gửi được mã qua email. Vui lòng thử lại sau.')
    }
  }

  async function consumeEmailCode({ purpose, email, code }, onValid) {
    const result = await db.transaction(async (trx) => {
      await lock(trx, addressKey(purpose, email))
      const challenge = await trx('EmailAuthCodes').where({ Purpose: purpose, Email: email })
        .whereNull('ConsumedAt').where('ExpiresAt', '>', trx.raw('SYSUTCDATETIME()')).where('Attempts', '<', 5)
        .orderBy('CreatedAt', 'desc').first('ChallengeId', 'CodeHash')
      if (!challenge) return { rejected: true }
      const scope = trx('EmailAuthCodes').where({ ChallengeId: challenge.ChallengeId })
      if (!timingSafeEqual(challenge.CodeHash, hash(purpose, email, challenge.ChallengeId.toLowerCase(), code))) {
        await scope.increment('Attempts', 1)
        return { rejected: true } // Commit số lần nhập sai trước khi trả lỗi HTTP.
      }
      const value = await onValid(trx)
      if (!value?.requiresProfile) await scope.update({ ConsumedAt: trx.raw('SYSUTCDATETIME()') })
      return { value }
    })
    if (result.rejected) throw invalidCode()
    return result.value
  }

  return { issueEmailCode, consumeEmailCode }
}

export const { issueEmailCode, consumeEmailCode } = createEmailCodes()
