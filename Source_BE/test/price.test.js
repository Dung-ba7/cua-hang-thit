import assert from 'node:assert/strict'
import test from 'node:test'
import { dealOptionPrice, dealPrice, optionPrice, roundPrice } from '../src/utils/price.js'
import { PREP_NONE, PREP_OPTIONS, prepNoteOf } from '../src/utils/prep.js'

test('làm tròn giá tốt hàng đóng sẵn / combo đến bội số 500đ', () => {
  assert.equal(roundPrice(82500), 82500)
  assert.equal(roundPrice(82600), 82500)
  assert.equal(roundPrice(82750), 83000) // đúng giữa hai mốc → làm tròn lên, giống ROUND của SQL Server
  assert.equal(roundPrice(49400), 49500)
  assert.equal(roundPrice('165000'), 165000)
})

test('giá quy cách dùng giá / 100g và làm tròn tới đồng', () => {
  assert.equal(optionPrice(40324, 100), 40324)
  assert.equal(optionPrice(40324, 500), 201620)
  assert.equal(optionPrice(40324, 1000), 403240)
  assert.equal(optionPrice('40324', '65'), 26211) // 26.210,60
  assert.equal(optionPrice(40324, 51), 20565) // 20.565,24
  assert.equal(optionPrice(40325, 50), 20163) // 20.162,50
})

test('giá tốt thịt cắt chỉ làm tròn sau khi nhân gram và áp % giảm', () => {
  assert.equal(dealOptionPrice(40324, 500, 25), 151215)
  // 26.210,60 × 60% = 15.726,36; làm tròn giá quy cách trước sẽ ra 15.727.
  assert.equal(dealOptionPrice('40324', '65', '40'), 15726)
  // Không làm tròn giá / 100g đã giảm thành 24.194 trước khi nhân gram.
  assert.equal(dealOptionPrice(40324, 1000, 40), 241944)
  assert.equal(dealOptionPrice(40326, 500, 25), 151223) // 151.222,50
  assert.equal(dealOptionPrice(40326, 1000, 25), 302445)
})

test('giá tốt hàng đóng sẵn / combo (một giá) làm tròn 500₫', () => {
  assert.equal(dealPrice(29500, 40), 17500) // 17.700 → 17.500 (trước đây làm tròn nghìn thành 18.000)
  assert.equal(dealPrice(15000, 25), 11500) // 11.250 → 11.500
  assert.equal(dealPrice(48000, 25), 36000)
  assert.equal(dealPrice(129000, 25), 97000) // 96.750 → đúng giữa hai mốc → 97.000
})

test('cách sơ chế cố định: Nguyên tảng không ghi chú, Thái miếng ghi chú, giá trị lạ bị bỏ', () => {
  assert.deepEqual(PREP_OPTIONS, ['Nguyên tảng', 'Thái miếng'])
  assert.equal(prepNoteOf(PREP_NONE), null)
  assert.equal(prepNoteOf(' thái miếng '), 'Thái miếng')
  assert.equal(prepNoteOf('Thái miếng'), 'Thái miếng')
  for (const legacy of ['Thái lát', 'Xay', 'Chặt khúc', 'Nguyên miếng', '', '   ', null, undefined, 123])
    assert.equal(prepNoteOf(legacy), null, String(legacy))
})
