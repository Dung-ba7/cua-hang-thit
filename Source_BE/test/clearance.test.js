import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarDaysLeft, discountForDays } from '../../shared/clearance.mjs'

test('quy tac gia tot: con 1-2 ngay giam 25%, dung ngay het han giam 40%', () => {
  assert.equal(discountForDays(3), 0)
  assert.equal(discountForDays(2), 25)
  assert.equal(discountForDays(1), 25)
  assert.equal(discountForDays(0), 40)
  assert.equal(discountForDays(-1), 0)
})

test('so ngay con lai duoc tinh theo ngay lich', () => {
  assert.equal(calendarDaysLeft('2026-12-15', '2026-12-13'), 2)
  assert.equal(calendarDaysLeft('2026-12-14', '2026-12-13'), 1)
  assert.equal(calendarDaysLeft('2026-12-13', '2026-12-13'), 0)
  assert.equal(calendarDaysLeft('2026-12-12', '2026-12-13'), -1)
})
