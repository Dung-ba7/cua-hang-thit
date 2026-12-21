// Luồng đặt lại mật khẩu nội bộ: thông báo chung không lộ email nào có tài khoản,
// mã chỉ gửi cho email đã dùng, mật khẩu mới băm cùng cách với sp_Staff_Login.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { knex } from '../src/db/knex.js'
import { passwordResetConfirmSchema, passwordResetRequestSchema } from '../src/modules/auth/auth.schema.js'
import { createStaffPasswordReset } from '../src/modules/auth/auth.service.js'

const email = 'staff.member@freshmeat.vn'
const code = '123456'
const staffRow = { StaffId: 7, Status: 'active' }
const RESET_SENT = 'Nếu email đang được dùng cho một tài khoản nội bộ, mã đặt lại mật khẩu đã được gửi tới email đó.'
const RESET_DONE = 'Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới.'

function sqlSteps(t, steps) {
  const pending = [...steps]
  t.mock.method(knex.client, 'runner', (builder) => ({
    run: async () => {
      const { sql, bindings } = builder.toSQL()
      assert.ok(pending.length, `Unexpected query: ${sql}`)
      const [pattern, result, check] = pending.shift()
      assert.match(sql, pattern)
      check?.(bindings)
      if (result instanceof Error) throw result
      return result
    },
  }))
  t.mock.method(knex, 'transaction', async (callback) => callback(knex))
  t.after(() => assert.equal(pending.length, 0, 'Not all expected queries ran'))
}

function resetWith({ issue, consume }) {
  return createStaffPasswordReset({
    ...(issue && { issue: async (args) => issue(args) }),
    ...(consume && { consume: async (args, callback) => consume(args, callback) }),
  })
}

test('schema chuẩn hóa email và yêu cầu mật khẩu tối thiểu 8 ký tự', () => {
  assert.deepEqual(passwordResetRequestSchema.parse({ email: ' Staff.Member@FRESHMEAT.VN ' }), { email })
  assert.equal(passwordResetConfirmSchema.safeParse({ email, code, newPassword: '1234567' }).success, false)
  assert.equal(passwordResetConfirmSchema.safeParse({ email, code, newPassword: '' }).success, false)
  assert.equal(passwordResetConfirmSchema.parse({ email, code, newPassword: 'NewPass@123' }).newPassword, 'NewPass@123')
})

test('yêu cầu mã luôn trả thông báo chung, chỉ gửi mail cho email có tài khoản', async (t) => {
  const issued = []
  const reset = resetWith({ issue: (args) => issued.push(args) })

  sqlSteps(t, [[/where lower\(email\) = \?/i, undefined, (b) => assert.deepEqual(b.slice(-1), ['nobody@gmail.com'])]])
  assert.deepEqual(await reset.requestPasswordReset({ email: 'nobody@gmail.com' }, '127.0.0.1'), { message: RESET_SENT })
  assert.equal(issued.length, 0, 'Không gửi mã cho email không có tài khoản')

  sqlSteps(t, [[/where lower\(email\) = \?/i, staffRow, (b) => assert.deepEqual(b.slice(-1), [email])]])
  assert.deepEqual(await reset.requestPasswordReset({ email }, '10.0.0.5'), { message: RESET_SENT })
  assert.deepEqual(issued, [{ purpose: 'staff-password-reset', email, ip: '10.0.0.5' }])
})

test('xác nhận mã đúng thì đặt mật khẩu mới, mở khóa và xóa số lần sai', async (t) => {
  const reset = resetWith({
    consume: (args, callback) => {
      assert.deepEqual(args, { purpose: 'staff-password-reset', email, code })
      return callback(knex)
    },
  })
  sqlSteps(t, [
    [/where lower\(email\) = \?/i, staffRow, (b) => assert.deepEqual(b.slice(-1), [email])],
    [
      /update dbo\.staffaccounts[\s\S]*hashbytes\('sha2_256'/i,
      [{ changed: 1 }],
      (b) => {
        assert.deepEqual(b, ['NewPass@123', 7])
      },
    ],
  ])
  assert.deepEqual(await reset.confirmPasswordReset({ email, code, newPassword: 'NewPass@123' }), { message: RESET_DONE })
})

test('xác nhận với email không có tài khoản trả lỗi mã không hợp lệ', async (t) => {
  const reset = resetWith({ consume: (args, callback) => callback(knex) })
  sqlSteps(t, [[/where lower\(email\) = \?/i, undefined]])
  await assert.rejects(reset.confirmPasswordReset({ email, code, newPassword: 'NewPass@123' }), { status: 400, message: /Mã xác minh không đúng/ })
})

test('tài khoản đã ngừng hoạt động không được đặt lại mật khẩu', async (t) => {
  const reset = resetWith({ consume: (args, callback) => callback(knex) })
  sqlSteps(t, [[/where lower\(email\) = \?/i, { StaffId: 9, Status: 'inactive' }]])
  await assert.rejects(reset.confirmPasswordReset({ email, code, newPassword: 'NewPass@123' }), { status: 403, message: /không còn hoạt động/ })
})
