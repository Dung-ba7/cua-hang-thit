import assert from 'node:assert/strict'
import { test } from 'node:test'
import jwt from 'jsonwebtoken'
import { config } from '../src/config.js'
import { knex } from '../src/db/knex.js'
import { addressIdSchema, addressSchema, requestOtpSchema, updateProfileSchema, verifyOtpSchema } from '../src/modules/customer-auth/customer-auth.schema.js'
import { createCustomerEmailAuth, deleteAddress, getProfile, saveAddress, updateProfile } from '../src/modules/customer-auth/customer-auth.service.js'

const email = 'customer.name+shop@gmail.com'
const code = '012345'
const phone = '0901234567'
const row = { CustomerId: 42, FullName: 'Khách Mới', Email: email, Phone: phone, CustomerGroup: 'new' }
const profile = { id: 42, name: row.FullName, email, phone, group: 'new', addresses: [] }
const address = { label: 'Nhà', receiver: row.FullName, phone, street: '1 Đường A', zoneId: 'Z1' }
const verifiedLookup = /where \[EmailVerifiedAt\] is not null and \[Email\] = \?/i
const verifiedOwner = /where \[EmailVerifiedAt\] is not null and \[CustomerId\] = \?/i

// Compile real MSSQL queries while supplying results without a database connection.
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

function emailAuth(issueEmailCode = async () => {}) {
  let usable = true
  return createCustomerEmailAuth({
    issueEmailCode,
    async consumeEmailCode(args, callback) {
      assert.equal(args.purpose, 'customer-login')
      assert.equal(args.email, email)
      if (!usable || args.code !== code) throw new Error('Invalid or consumed code')
      const result = await callback(knex)
      if (!result.requiresProfile) usable = false
      return result
    },
  })
}

const dtoQuery = (id = 42, result = []) => [/from \[CustomerAddresses\] as \[a\].*where \[a\]\.\[CustomerId\] = \?/i, result, (bindings) => assert.deepEqual(bindings, [id])]

test('OTP requests lowercase email, preserve Gmail aliases, and forward purpose and IP', async () => {
  const input = requestOtpSchema.parse({ email: ' Customer.Name+Shop@GMAIL.COM ' })
  const { requestOtp } = emailAuth(async (args) => {
    assert.deepEqual(args, { purpose: 'customer-login', email, ip: '127.0.0.1' })
    return { code }
  })
  assert.deepEqual(Object.keys(await requestOtp(input, '127.0.0.1')), ['message'])
})

test('valid OTP can be reused after the profile prompt, but not after registration', async (t) => {
  sqlSteps(t, [
    [verifiedLookup, undefined, (bindings) => assert.ok(bindings.includes(email))],
    [verifiedLookup, undefined],
    [/where \[Phone\] = \?/i, undefined, (bindings) => assert.ok(bindings.includes(phone))],
    [/insert into \[Customers\].*\[EmailVerifiedAt\].*CURRENT_TIMESTAMP/is, [row], (bindings) => {
      assert.ok(bindings.includes(email) && bindings.includes(phone) && bindings.includes(true))
    }],
    dtoQuery(),
  ])
  const { verifyOtp } = emailAuth()
  await assert.rejects(verifyOtp({ email, code: '111111' }), /Invalid or consumed code/)
  assert.deepEqual(await verifyOtp({ email, code, name: row.FullName }), { requiresProfile: true })
  const { token, customer } = await verifyOtp(verifyOtpSchema.parse({ email, code, name: ' Khách Mới ', phone: '090 123 4567' }))
  const claims = jwt.verify(token, config.jwt.secret)
  assert.equal(claims.type, 'customer')
  assert.equal(claims.sub, row.CustomerId)
  assert.ok(claims.exp > claims.iat)
  assert.deepEqual(customer, profile)
  await assert.rejects(verifyOtp({ email, code }), /Invalid or consumed code/)
})

test('an unverified customer row cannot be claimed by a matching phone or email', async (t) => {
  sqlSteps(t, [
    [verifiedLookup, undefined],
    [/where \[Phone\] = \?/i, { CustomerId: 99 }, (bindings) => assert.ok(bindings.includes(phone))],
  ])
  await assert.rejects(emailAuth().verifyOtp({ email, code, name: row.FullName, phone }), { status: 409, message: /liên hệ cửa hàng/ })
})

test('a verified email logs in without profile fields and ignores supplied profile changes', async (t) => {
  sqlSteps(t, [[verifiedLookup, row], dtoQuery(), [verifiedLookup, row], dtoQuery()])
  assert.deepEqual((await emailAuth().verifyOtp({ email, code })).customer, profile)
  assert.deepEqual((await emailAuth().verifyOtp({ email, code, name: 'Other Name', phone: '0901234568' })).customer, profile)
})

test('address/profile schemas constrain database values and strip ownership fields', () => {
  assert.deepEqual(updateProfileSchema.parse({ name: ' New Name ', email, customerId: 99 }), { name: 'New Name' })
  assert.deepEqual(addressSchema.parse({ ...address, zoneId: ' z1 ', customerId: 99 }), address)
  assert.equal(addressSchema.parse({ ...address, zoneId: 1 }).zoneId, 1)
  assert.equal(addressIdSchema.safeParse({ id: '2147483648' }).success, false)
  assert.equal(addressSchema.safeParse({ ...address, phone: '0123' }).success, false)
})

test('profile reads and updates use the verified customer ID', async (t) => {
  sqlSteps(t, [
    [verifiedOwner, row, (bindings) => assert.ok(bindings.includes(42))], dtoQuery(),
    [verifiedOwner, row], [/update \[Customers\].*where \[EmailVerifiedAt\] is not null and \[CustomerId\] = \?/i, 1, (bindings) => assert.deepEqual(bindings, ['New Name', 42])], dtoQuery(),
    [verifiedOwner, undefined],
  ])
  assert.deepEqual(await getProfile(42), profile)
  assert.deepEqual(await updateProfile(42, { name: 'New Name' }), { ...profile, name: 'New Name' })
  await assert.rejects(getProfile(99), { status: 401 })
})

test('first address becomes the default and returns checkout-compatible zone fields', async (t) => {
  const stored = { AddressId: 1, Label: 'Nhà', Receiver: row.FullName, Phone: phone, Street: address.street, ZoneId: 7, ZoneCode: 'Z1', ZoneName: 'Khu vực 1', ZoneFee: '15000', DistanceKm: null, IsDefault: true }
  sqlSteps(t, [
    [/with \(UPDLOCK\).*where \[EmailVerifiedAt\] is not null and \[CustomerId\] = \?/i, row],
    [/from \[CustomerAddresses\] where \[CustomerId\] = \?/i, []],
    [/from \[DeliveryZones\].*\[ZoneCode\] = \?/i, { ZoneId: 7 }, (bindings) => assert.ok(bindings.includes('Z1'))],
    [/update \[CustomerAddresses\].*where \[CustomerId\] = \? and \[IsDefault\] = \?/i, 0, (bindings) => assert.deepEqual(bindings, [false, 42, true])],
    [/insert into \[CustomerAddresses\]/i, 1, (bindings) => assert.ok(bindings.includes(true) && bindings.includes(42) && bindings.includes(7))],
    dtoQuery(42, [stored]),
  ])
  const result = await saveAddress(42, null, address)
  assert.deepEqual(result.addresses, [{ ...address, id: 1, zoneId: 7, zoneCode: 'Z1', zoneName: 'Khu vực 1', zoneFee: 15000, distanceKm: null, isDefault: true }])
})

test('updating an owned address can select a new default with a numeric zone ID', async (t) => {
  sqlSteps(t, [
    [verifiedOwner, row],
    [/from \[CustomerAddresses\] where \[CustomerId\] = \?/i, [{ AddressId: 1, IsDefault: true }, { AddressId: 2, IsDefault: false, ZoneId: 7, Street: address.street }]],
    [/from \[DeliveryZones\].*\[ZoneId\] = \?/i, { ZoneId: 8 }, (bindings) => assert.ok(bindings.includes(8))],
    [/update \[CustomerAddresses\].*where \[CustomerId\] = \? and \[IsDefault\] = \?/i, 1, (bindings) => assert.deepEqual(bindings, [false, 42, true])],
    [/update \[CustomerAddresses\].*where \[CustomerId\] = \? and \[AddressId\] = \?/i, 1, (bindings) => {
      assert.ok(bindings.includes(true) && bindings.includes(8) && bindings.includes(null))
      assert.deepEqual(bindings.slice(-2), [42, 2])
    }],
    dtoQuery(),
  ])
  await saveAddress(42, 2, { ...address, zoneId: 8, isDefault: true })
})

test('address mutations check ownership and enforce the five-address limit', async (t) => {
  sqlSteps(t, [
    [verifiedOwner, row], [/from \[CustomerAddresses\] where \[CustomerId\] = \?/i, []],
    [verifiedOwner, row], [/where \[CustomerId\] = \? and \[AddressId\] = \?/i, undefined, (bindings) => assert.deepEqual(bindings.slice(-2), [42, 99])],
    [verifiedOwner, row], [/from \[CustomerAddresses\] where \[CustomerId\] = \?/i, Array.from({ length: 5 }, (_, i) => ({ AddressId: i + 1 }))],
  ])
  await assert.rejects(saveAddress(42, 99, address), { status: 404 })
  await assert.rejects(deleteAddress(42, 99), { status: 404 })
  await assert.rejects(saveAddress(42, null, address), { status: 409 })
})

test('deleting the default promotes the oldest remaining owned address', async (t) => {
  sqlSteps(t, [
    [verifiedOwner, row], [/where \[CustomerId\] = \? and \[AddressId\] = \?/i, { IsDefault: true }],
    [/delete from \[CustomerAddresses\] where \[CustomerId\] = \? and \[AddressId\] = \?/i, 1, (bindings) => assert.deepEqual(bindings, [42, 1])],
    [/where \[CustomerId\] = \? order by \[AddressId\]/i, { AddressId: 2 }],
    [/update \[CustomerAddresses\].*where \[CustomerId\] = \? and \[AddressId\] = \?/i, 1, (bindings) => assert.deepEqual(bindings, [true, 42, 2])],
    dtoQuery(),
  ])
  await deleteAddress(42, 1)
})
