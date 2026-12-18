// Tích hợp SQL Server thật cho kho mã email: băm HMAC, đếm lần sai, dùng một lần,
// gửi lại sau 30 giây và mã mới vô hiệu hóa mã cũ.
// Chạy khi có biến môi trường: EMAIL_AUTH_DB_TESTS=1 node --test test/email-auth.db.test.js
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { knex } from '../src/db/knex.js'
import { createEmailCodes } from '../src/utils/emailCodes.js'

const dbTests = process.env.EMAIL_AUTH_DB_TESTS === '1'
const email = 'otp.integration.test@gmail.com'
const secret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
const sent = []
const codes = createEmailCodes({ secret, db: knex, ensureReady: () => {}, send: async ({ code }) => sent.push(code) })
const challenges = () => knex('EmailAuthCodes').where({ Email: email })
const backdate = () => challenges().update({ CreatedAt: knex.raw('DATEADD(SECOND, -40, SYSUTCDATETIME())') })
const wrongCodeFor = (code) => (code === '000000' ? '000001' : '000000')

before(async () => {
  if (dbTests) await challenges().del()
})

after(async () => {
  if (dbTests) await challenges().del()
  await knex.destroy()
})

test('issue lưu challenge đã băm, không lưu mã bản rõ', { skip: !dbTests }, async () => {
  await codes.issueEmailCode({ purpose: 'customer-login', email, ip: '127.0.0.1' })
  const rows = await challenges().where({ Purpose: 'customer-login' })
  assert.equal(rows.length, 1)
  assert.ok(Buffer.isBuffer(rows[0].CodeHash) && rows[0].CodeHash.length === 32)
  assert.equal(rows[0].Attempts, 0)
  assert.equal(rows[0].ConsumedAt, null)
  assert.ok(rows[0].ExpiresAt > rows[0].CreatedAt, 'Mã có hiệu lực 5 phút')
  assert.match(sent.at(-1), /^\d{6}$/)
})

test('gửi lại trong 30 giây bị từ chối', { skip: !dbTests }, async () => {
  await assert.rejects(codes.issueEmailCode({ purpose: 'customer-login', email, ip: '127.0.0.1' }), { status: 429 })
  assert.equal((await challenges().where({ Purpose: 'customer-login' })).length, 1)
})

test('mã sai bị đếm, mã đúng chạy callback và chỉ dùng được một lần', { skip: !dbTests }, async () => {
  const code = sent.at(-1)
  let callbackRan = 0
  await assert.rejects(
    codes.consumeEmailCode({ purpose: 'customer-login', email, code: wrongCodeFor(code) }, async () => {
      callbackRan++
      return { ok: true }
    }),
    { status: 400, message: /Mã xác minh không đúng/ },
  )
  assert.equal(callbackRan, 0, 'Callback không chạy với mã sai')
  const [row] = await challenges().where({ Purpose: 'customer-login' }).orderBy('CreatedAt', 'desc')
  assert.equal(row.Attempts, 1, 'Số lần nhập sai được ghi nhận')

  assert.deepEqual(
    await codes.consumeEmailCode({ purpose: 'customer-login', email, code }, async (trx) => {
      assert.ok(trx, 'Callback chạy trong giao dịch SQL')
      return { ok: true }
    }),
    { ok: true },
  )
  await assert.rejects(
    codes.consumeEmailCode({ purpose: 'customer-login', email, code }, async () => ({ ok: 'again' })),
    { status: 400 },
  )
})

test('mã mới vô hiệu hóa mã cũ; callback requireProfile giữ mã dùng tiếp được', { skip: !dbTests }, async () => {
  await backdate()
  await codes.issueEmailCode({ purpose: 'customer-login', email, ip: '127.0.0.1' })
  const staleCode = sent.at(-1)

  await backdate()
  await codes.issueEmailCode({ purpose: 'customer-login', email, ip: '127.0.0.1' })
  const activeCode = sent.at(-1)
  assert.notEqual(staleCode, activeCode)

  await assert.rejects(
    codes.consumeEmailCode({ purpose: 'customer-login', email, code: staleCode }, async () => ({ ok: true })),
    { status: 400 },
    'Mã cũ phải hết hiệu lực khi có mã mới',
  )

  assert.deepEqual(
    await codes.consumeEmailCode({ purpose: 'customer-login', email, code: activeCode }, async () => ({ requiresProfile: true })),
    { requiresProfile: true },
  )
  assert.deepEqual(
    await codes.consumeEmailCode({ purpose: 'customer-login', email, code: activeCode }, async () => ({ token: 'x' })),
    { token: 'x' },
  )
  await assert.rejects(
    codes.consumeEmailCode({ purpose: 'customer-login', email, code: activeCode }, async () => ({ ok: true })),
    { status: 400 },
  )
})

test('mã của mục đích khác không dùng được cho đăng nhập khách', { skip: !dbTests }, async () => {
  await backdate()
  await codes.issueEmailCode({ purpose: 'staff-password-reset', email, ip: '127.0.0.1' })
  const resetCode = sent.at(-1)
  await assert.rejects(
    codes.consumeEmailCode({ purpose: 'customer-login', email, code: resetCode }, async () => ({ ok: true })),
    { status: 400 },
  )
})
