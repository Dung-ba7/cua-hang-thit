// Kiểm thử module tài khoản nội bộ (staff) và cấu hình cửa hàng (store-settings) — không chạm database thật:
// câu knex đi qua mock runner (sqlSteps), lời gọi stored procedure qua hàm call giả (createStaffService).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { knex } from '../src/db/knex.js'
import modules from '../src/modules/index.js'
import { createSchema, deactivateSchema } from '../src/modules/staff/staff.schema.js'
import { createStaffService, listStaff } from '../src/modules/staff/staff.service.js'
import { updateSchema, zoneCreateSchema, zoneUpdateSchema } from '../src/modules/stores-settings/store-settings.schema.js'
import { createZone, getStoreSettings, updateStoreSettings, updateZone } from '../src/modules/stores-settings/store-settings.service.js'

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

const storeRow = {
  StoreId: 1, StoreCode: 'FM01', StoreName: 'FreshMeat Thủ Đức', Address: '12 Lê Văn Việt, TP Thủ Đức', Phone: '0903111222',
  Status: 'active', MinLeadMinutes: 90, MaxAdvanceDays: 2, SlotCapacity: 8, ServiceRadiusKm: 5, FreeShipFrom: 500000,
  ReturnWindowHours: 24, BankName: 'Vietcombank', BankAccount: '0071000123', BankHolder: 'CÔNG TY FRESHMEAT',
  OpenTimeStr: '08:00', CloseTimeStr: '20:00', SameDayCutoffStr: '18:00',
}
const zoneRows = [
  { ZoneId: 3, ZoneCode: 'P7', ZoneName: 'Phường 7', Fee: 20000, EtaText: '2 tiếng', IsActive: 1 },
  { ZoneId: 4, ZoneCode: 'P22', ZoneName: 'Phường 22', Fee: 35000, EtaText: null, IsActive: 0 },
]

test('registry đăng ký route /staff và /store-settings', () => {
  const paths = modules.map((m) => m.path)
  assert.ok(paths.includes('/staff'), 'Thiếu route /staff')
  assert.ok(paths.includes('/store-settings'), 'Thiếu route /store-settings')
})

/* --------------------------------- staff: schema --------------------------------- */

test('schema staff chặn SĐT sai, vai trò lạ, mật khẩu tạm ngắn, vehicle cho vai trò không phải shipper', () => {
  const base = { fullName: 'Trần Thị C', phone: '0903123456', role: 'staff' }
  assert.equal(createSchema.safeParse({ ...base, role: 'guest' }).success, false)
  assert.equal(createSchema.safeParse({ ...base, phone: '0903456' }).success, false)
  assert.equal(createSchema.safeParse({ ...base, tempPassword: '1234567' }).success, false)
  assert.equal(createSchema.safeParse({ ...base, role: 'admin', vehicle: 'Wave' }).success, false)
  assert.equal(createSchema.safeParse({ ...base, email: 'khong-phai-email' }).success, false)
  assert.equal(deactivateSchema.safeParse({ reason: '   ' }).success, false)

  const ok = createSchema.parse({ ...base, phone: ' 0903 123 456 ', email: '  ' })
  assert.equal(ok.phone, '0903123456')
  assert.equal(ok.email, null)
  assert.equal(createSchema.parse({ ...base, role: 'shipper', vehicle: 'Wave Alpha' }).vehicle, 'Wave Alpha')
})

/* --------------------------------- staff: service --------------------------------- */

test('listStaff trả DTO camelCase (gồm onDuty, lastLoginAt)', async (t) => {
  const rows = [
    { StaffId: 2, FullName: 'Lê Thị B', RoleCode: 'owner', Phone: '0903000002', Email: 'owner@freshmeat.vn', Status: 'active', LastLoginAt: '2026-12-01T08:00:00', Vehicle: null, IsOnDuty: 0, CreatedAt: '2026-01-01T00:00:00' },
    { StaffId: 5, FullName: 'Phạm Shipper', RoleCode: 'shipper', Phone: '0903000005', Email: null, Status: 'invited', LastLoginAt: null, Vehicle: 'Wave Alpha', IsOnDuty: 1, CreatedAt: null },
  ]
  sqlSteps(t, [[/from \[StaffAccounts\] as \[s\] order by/i, rows]])
  const list = await listStaff()
  assert.deepEqual(list[0], {
    id: 2, name: 'Lê Thị B', role: 'owner', phone: '0903000002', email: 'owner@freshmeat.vn',
    status: 'active', lastLoginAt: '2026-12-01T08:00:00', vehicle: null, onDuty: false, createdAt: '2026-01-01T00:00:00',
  })
  assert.equal(list[1].onDuty, true)
  assert.equal(list[1].email, null)
})

test('listStaff với q tìm theo tên / SĐT / email', async (t) => {
  sqlSteps(t, [
    [/lower\(s\.fullname\) like \?/i, [], (b) => assert.deepEqual(b, ['%ship%', '%ship%', '%ship%'])],
  ])
  assert.deepEqual(await listStaff({ q: 'Ship' }), [])
})

test('tạo tài khoản sinh mật khẩu tạm khi bỏ trống và gọi sp_Staff_Create', async () => {
  const calls = []
  const { createStaff } = createStaffService({
    call: async (name, { input }) => {
      calls.push({ name, input })
      return { output: { StaffId: 42 }, rows: [] }
    },
  })
  const result = await createStaff(1, { fullName: 'Nguyễn Văn B', phone: '0903123456', email: 'nvb@freshmeat.vn', role: 'shipper', vehicle: 'Wave Alpha' })

  assert.equal(calls.length, 1)
  assert.equal(calls[0].name, 'sp_Staff_Create')
  const input = calls[0].input
  assert.equal(input.ActorId[1], 1)
  assert.equal(input.FullName[1], 'Nguyễn Văn B')
  assert.equal(input.Phone[1], '0903123456')
  assert.equal(input.Email[1], 'nvb@freshmeat.vn')
  assert.equal(input.RoleCode[1], 'shipper')
  assert.equal(input.Vehicle[1], 'Wave Alpha')
  assert.ok(input.TempPassword[1].length >= 8, 'Mật khẩu tạm tự sinh phải ≥ 8 ký tự')
  assert.equal(result.tempPassword, input.TempPassword[1])
  assert.equal(result.staff.id, 42)
  assert.equal(result.staff.status, 'invited')
  assert.ok(result.message.includes('Mật khẩu tạm'))
})

test('tạo tài khoản dùng mật khẩu tạm nhập sẵn; vai trò không phải shipper thì bỏ vehicle', async () => {
  let seen
  const { createStaff } = createStaffService({
    call: async (name, { input }) => {
      seen = { name, input }
      return { output: { StaffId: 9 }, rows: [] }
    },
  })
  const result = await createStaff(2, { fullName: 'Đỗ Văn K', phone: '0903999999', email: null, role: 'staff', tempPassword: 'MatKhau@123' })
  assert.equal(seen.name, 'sp_Staff_Create')
  assert.equal(seen.input.TempPassword[1], 'MatKhau@123')
  assert.equal(seen.input.Vehicle[1], null)
  assert.equal(result.tempPassword, 'MatKhau@123')
})

test('cho nghỉ nhân viên gọi sp_Staff_Deactivate đủ tham số', async () => {
  let seen
  const { deactivateStaff } = createStaffService({
    call: async (name, { input }) => {
      seen = { name, input }
      return { output: {}, rows: [] }
    },
  })
  const result = await deactivateStaff(7, 1, { reason: 'Nghỉ việc cá nhân' })
  assert.equal(seen.name, 'sp_Staff_Deactivate')
  assert.equal(seen.input.StaffId[1], 7)
  assert.equal(seen.input.ActorId[1], 1)
  assert.equal(seen.input.Reason[1], 'Nghỉ việc cá nhân')
  assert.deepEqual(result, { id: 7, status: 'inactive', message: 'Đã ghi nhận cho nghỉ nhân viên.' })
})

test('lỗi nghiệp vụ do SP THROW được ném nguyên vẹn cho middleware xử lý', async () => {
  const err = new Error('Shipper còn 2 đơn đang giao — hãy phân công lại trước khi cho nghỉ.')
  err.number = 51110
  const { deactivateStaff } = createStaffService({ call: async () => { throw err } })
  await assert.rejects(deactivateStaff(7, 1, { reason: 'x' }), (e) => e.number === 51110)
})

/* ---------------------------- store-settings: schema ---------------------------- */

test('schema cửa hàng chặn giờ sai định dạng, SĐT sai, số ngoài khoảng CHECK', () => {
  assert.equal(updateSchema.safeParse({ openTime: '8:00' }).success, false)
  assert.equal(updateSchema.safeParse({ closeTime: '24:00' }).success, false)
  assert.equal(updateSchema.safeParse({ phone: '19001000' }).success, false)
  assert.equal(updateSchema.safeParse({ maxAdvanceDays: 15 }).success, false)
  assert.equal(updateSchema.safeParse({ slotCapacity: 0 }).success, false)
  assert.equal(updateSchema.safeParse({ serviceRadiusKm: 0 }).success, false)
  assert.equal(updateSchema.safeParse({ freeShipFrom: -1 }).success, false)
  assert.equal(updateSchema.safeParse({ status: 'banned' }).success, false)
  assert.equal(updateSchema.safeParse({}).success, false)
  assert.equal(updateSchema.parse({ phone: ' 0903 111 222 ' }).phone, '0903111222')
  assert.deepEqual(updateSchema.parse({ bank: { name: 'VCB' } }).bank, { name: 'VCB' })
})

test('schema khu vực: mã không được sửa sau khi tạo, phải có ít nhất một trường', () => {
  assert.equal(zoneCreateSchema.safeParse({ name: 'Phường 7', fee: 20000 }).success, false) // thiếu mã
  assert.equal(zoneUpdateSchema.safeParse({ code: 'P8', name: 'Phường 8' }).success, false)
  assert.equal(zoneUpdateSchema.safeParse({}).success, false)
  const created = zoneCreateSchema.parse({ code: 'P7', name: 'Phường 7', fee: '20000', etaText: '2 tiếng' })
  assert.equal(created.fee, 20000)
  assert.equal(created.isActive, true) // mặc định bật
})

/* ---------------------------- store-settings: service ---------------------------- */

test('getStoreSettings trả DTO đầy đủ: giờ HH:MM, ngân hàng, zones kèm isActive', async (t) => {
  sqlSteps(t, [
    [/from \[Stores\] as \[s\]/i, storeRow],
    [/from \[DeliveryZones\] where \[StoreId\] = \?/i, zoneRows, (b) => assert.equal(b.at(-1), 1)],
  ])
  const dto = await getStoreSettings()
  assert.equal(dto.id, 1)
  assert.equal(dto.name, 'FreshMeat Thủ Đức')
  assert.equal(dto.openTime, '08:00')
  assert.equal(dto.closeTime, '20:00')
  assert.equal(dto.sameDayCutoff, '18:00')
  assert.equal(dto.freeShipFrom, 500000)
  assert.deepEqual(dto.bank, { name: 'Vietcombank', account: '0071000123', holder: 'CÔNG TY FRESHMEAT' })
  assert.deepEqual(dto.zones, [
    { id: 3, code: 'P7', name: 'Phường 7', fee: 20000, etaText: '2 tiếng', isActive: true },
    { id: 4, code: 'P22', name: 'Phường 22', fee: 35000, etaText: null, isActive: false },
  ])
})

test('updateStoreSettings cập nhật trường hợp lệ rồi đọc lại cấu hình', async (t) => {
  const updated = { ...storeRow, Phone: '0913000111', FreeShipFrom: 300000 }
  sqlSteps(t, [
    [/from \[Stores\] as \[s\]/i, storeRow],
    [/update \[Stores\] set/i, 1, (b) => assert.deepEqual(b, ['0913000111', 300000, 1])],
    [/from \[Stores\] as \[s\]/i, updated],
    [/from \[DeliveryZones\] where \[StoreId\] = \?/i, zoneRows],
  ])
  const dto = await updateStoreSettings({ phone: '0913000111', freeShipFrom: 300000 })
  assert.equal(dto.phone, '0913000111')
  assert.equal(dto.freeShipFrom, 300000)
})

test('đóng cửa trước mở cửa bị chặn, không chạy câu UPDATE nào', async (t) => {
  sqlSteps(t, [[/from \[Stores\] as \[s\]/i, storeRow]])
  await assert.rejects(updateStoreSettings({ closeTime: '07:00' }), { status: 400, message: /Giờ mở cửa phải trước giờ đóng cửa/ })
})

test('giờ chốt đơn ngoài khoảng mở – đóng bị chặn', async (t) => {
  sqlSteps(t, [[/from \[Stores\] as \[s\]/i, storeRow]])
  await assert.rejects(updateStoreSettings({ sameDayCutoff: '21:00' }), { status: 400, message: /phải nằm giữa giờ mở cửa và giờ đóng cửa/ })
})

test('thêm khu vực: kiểm tra trùng mã trước khi INSERT', async (t) => {
  sqlSteps(t, [
    [/from \[Stores\] as \[s\]/i, storeRow],
    [/from \[DeliveryZones\] where \[StoreId\] = \? and \[ZoneCode\] = \?/i, undefined, (b) => assert.deepEqual(b.slice(-2), [1, 'P7'])],
    [/insert into \[DeliveryZones\]/i, [{ ZoneId: 9 }], (b) => assert.deepEqual(b, ['2 tiếng', 20000, true, 1, 'P7', 'Phường 7'])],
  ])
  const zone = await createZone(zoneCreateSchema.parse({ code: 'P7', name: 'Phường 7', fee: '20000', etaText: '2 tiếng' }))
  assert.deepEqual(zone, { id: 9, code: 'P7', name: 'Phường 7', fee: 20000, etaText: '2 tiếng', isActive: true })
})

test('thêm khu vực trùng mã trả 409', async (t) => {
  sqlSteps(t, [
    [/from \[Stores\] as \[s\]/i, storeRow],
    [/from \[DeliveryZones\] where \[StoreId\] = \? and \[ZoneCode\] = \?/i, { ZoneId: 2 }],
  ])
  await assert.rejects(createZone({ code: 'P7', name: 'Phường 7', fee: 20000 }), { status: 409, message: /Đã có khu vực giao dùng mã/ })
})

test('sửa khu vực giữ nguyên mã, cập nhật tên / phí / trạng thái', async (t) => {
  sqlSteps(t, [
    [/from \[DeliveryZones\] where \[ZoneId\] = \?/i, { ZoneId: 3, StoreId: 1, ZoneCode: 'P7', ZoneName: 'Phường 7', Fee: 20000, EtaText: '2 tiếng', IsActive: 1 }],
    [/update \[DeliveryZones\] set/i, 1, (b) => assert.deepEqual(b, ['Phường 7 TP. Thủ Đức', 25000, false, 3])],
  ])
  const zone = await updateZone(3, zoneUpdateSchema.parse({ name: 'Phường 7 TP. Thủ Đức', fee: 25000, isActive: false }))
  assert.deepEqual(zone, { id: 3, code: 'P7', name: 'Phường 7 TP. Thủ Đức', fee: 25000, etaText: '2 tiếng', isActive: false })
})

test('sửa khu vực không tồn tại trả 404', async (t) => {
  sqlSteps(t, [[/from \[DeliveryZones\] where \[ZoneId\] = \?/i, undefined]])
  await assert.rejects(updateZone(99, { fee: 1 }), { status: 404, message: /Không tìm thấy khu vực giao hàng/ })
})
