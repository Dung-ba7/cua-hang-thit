// Kiểm tra hợp đồng API xác thực và trạng thái giỏ với phản hồi HTTP giả lập.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, test } from 'node:test'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) specifier = new URL(`../src/${specifier.slice(2)}.js`, import.meta.url).href
    if (specifier === '@freshmeat/clearance') specifier = new URL('../../shared/clearance.mjs', import.meta.url).href
    return nextResolve(specifier, context)
  },
})
const storage = new Map([['fm.shop.session', '{"phone":"0912345678"}']])
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
} })
globalThis.window = new EventTarget()

const { customerTokenStore } = await import('../src/lib/api.js')
const {
  defaultAddress, deleteAddress, isGmail, logout, refreshCustomer, requestOtp, restoreCustomer,
  safeNext, saveAddress, sessionStore, setDefaultAddress, updateProfile, verifyOtp, watchCustomerSession,
} = await import('../src/lib/session.js')
const { addToCart, cartStore } = await import('../src/lib/cart.js')
const legacySession = sessionStore.get()

const customer = { id: 3, name: 'Nguyễn An', email: 'an@gmail.com', phone: '0912345678', group: 'regular', addresses: [] }
const customer2 = { ...customer, id: 4, email: 'binh@gmail.com', phone: '0987654321' }
const address = { label: 'Nhà', receiver: 'Nguyễn An', phone: customer.phone, street: 'Thạch Hòa', zoneId: 2 }
const prefix = '/api/storefront/auth'
const token = () => customerTokenStore.get()
let calls, responses

beforeEach(() => {
  logout()
  cartStore.set({ lines: [], guestLines: [], byUser: {}, owner: null })
  calls = []
  responses = []
  globalThis.fetch = (url, options) => {
    calls.push([options.method, url, options.body && JSON.parse(options.body), options.headers.Authorization])
    return responses.shift()()
  }
})

function reply(data, status = 200) {
  responses.push(async () => Response.json(data, { status }))
}

function deferResponse() {
  const started = Promise.withResolvers()
  const response = Promise.withResolvers()
  responses.push(() => { started.resolve(); return response.promise })
  return { started: started.promise, respond: (data) => response.resolve(Response.json(data)) }
}

async function login(me = customer, bearer = 'test-token') {
  reply({ token: bearer, customer: me })
  await verifyOtp(me.email, '048573')
}

test('Gmail and post-login redirect validation', () => {
  assert.equal(legacySession.customer, null)
  assert.equal(legacySession.phone, null)
  assert.equal(isGmail(' An.Test+orders@GMAIL.COM '), true)
  for (const email of ['an@example.com', 'an@gmail.com.vn', 'an@googlemail.com', 'an..test@gmail.com', '@gmail.com']) {
    assert.equal(isGmail(email), false, email)
  }
  const origin = 'https://freshmeat.example'
  assert.equal(safeNext('/thanh-toan?x=1#nguoi-nhan', origin), '/thanh-toan?x=1#nguoi-nhan')
  for (const target of [null, 'https://other.example', '//other.example', '/\\other.example', '/\t/other.example', '/a/..//other.example', '/%2fother.example', '/%5cother.example', '/dang-nhap', '/DANG%2DNHAP/', '/%zz']) {
    assert.equal(safeNext(target, origin), null, target)
  }
})

test('requests Gmail OTP and verifies same six-digit code again with required profile', async () => {
  reply({ message: 'Đã gửi mã' })
  assert.deepEqual(await requestOtp(' An@GMAIL.COM '), { message: 'Đã gửi mã' })
  reply({ requiresProfile: true })
  assert.deepEqual(await verifyOtp('an@gmail.com', '048573'), { requiresProfile: true })
  assert.equal(token(), null)
  assert.equal(sessionStore.get().customer, null)

  reply({ token: 'new-token', customer })
  await verifyOtp('an@gmail.com', '048573', { name: ' Nguyễn An ', phone: '0912 345 678' })
  assert.equal(token(), 'new-token')
  assert.deepEqual(sessionStore.get().customer, customer)

  assert.deepEqual(calls, [
    ['POST', `${prefix}/request-otp`, { email: customer.email }, undefined],
    ['POST', `${prefix}/verify-otp`, { email: customer.email, code: '048573' }, undefined],
    ['POST', `${prefix}/verify-otp`, { email: customer.email, code: '048573', name: customer.name, phone: customer.phone }, undefined],
  ])
})

test('an invalid OTP never signs in, including the former demo code', async () => {
  reply({ message: 'Mã không hợp lệ' }, 400)
  await assert.rejects(verifyOtp(customer.email, '123456'), { status: 400, message: 'Mã không hợp lệ' })
  assert.equal(token(), null)
  assert.equal(sessionStore.get().customer, null)
  assert.equal(calls.length, 1)
})

test('hydrates once with bearer token, retries transient errors, and clears expired sessions', async () => {
  customerTokenStore.set('stored-token')
  reply({ message: 'Tạm thời gián đoạn' }, 503)
  const first = restoreCustomer()
  assert.equal(restoreCustomer(), first)
  await first
  assert.equal(sessionStore.get().status, 'error')
  assert.equal(token(), 'stored-token')
  reply(customer)
  await restoreCustomer()
  assert.deepEqual(sessionStore.get().customer, customer)
  assert.deepEqual(calls[1], ['GET', `${prefix}/me`, undefined, 'Bearer stored-token'])
  reply({ message: 'Hết phiên' }, 401)
  await assert.rejects(refreshCustomer(), { status: 401 })
  assert.equal(sessionStore.get().status, 'ready')
  assert.equal(sessionStore.get().customer, null)
  assert.equal(token(), null)
})

test('profile and address operations send allowlisted fields and apply direct customer responses', async () => {
  await login()
  const renamed = { ...customer, name: 'An Nguyễn' }
  const saved = { ...address, id: 7, isDefault: false }
  const edited = { ...saved, street: 'Hòa Lạc' }
  const preferred = { ...edited, isDefault: true }
  reply(renamed)
  reply({ ...renamed, addresses: [saved] }, 201)
  reply({ ...renamed, addresses: [edited] })
  reply({ ...renamed, addresses: [preferred] })
  reply(renamed)
  await updateProfile({ name: renamed.name, email: 'other@gmail.com', phone: '0900000000' })
  await saveAddress(address)
  await saveAddress(edited)
  await setDefaultAddress(edited.id)
  assert.deepEqual(defaultAddress(sessionStore.get().customer), preferred)
  await deleteAddress(edited.id)
  assert.deepEqual(sessionStore.get().customer, renamed)
  const bearer = 'Bearer test-token'
  assert.deepEqual(calls.slice(1), [
    ['PATCH', `${prefix}/me`, { name: renamed.name }, bearer],
    ['POST', `${prefix}/addresses`, address, bearer],
    ['PUT', `${prefix}/addresses/7`, { ...address, street: edited.street, isDefault: false }, bearer],
    ['PUT', `${prefix}/addresses/7`, { ...address, street: edited.street, isDefault: true }, bearer],
    ['DELETE', `${prefix}/addresses/7`, undefined, bearer],
  ])
  reply({ message: 'Không thể lưu địa chỉ' }, 422)
  await assert.rejects(saveAddress(address), { status: 422 })
  assert.deepEqual(sessionStore.get().customer, renamed)
})

test('keeps guest cart merge and restores only the verified phone’s cart', async () => {
  addToCart({ productId: 'p01', qty: 2 })
  await login()
  assert.equal(cartStore.get().owner, customer.phone)
  assert.equal(cartStore.get().lines[0].qty, 2)
  logout()
  assert.deepEqual(cartStore.get().lines, [])
  await login(customer2)
  assert.deepEqual(cartStore.get().lines, [])
  addToCart({ productId: 'p02', qty: 1 })
  logout()
  addToCart({ productId: 'p01', qty: 1 })
  await login()
  assert.equal(cartStore.get().lines[0].qty, 3)
  assert.equal(cartStore.get().byUser[customer2.phone][0].productId, 'p02')
})

test('logout in another tab drops the customer/cart and ignores stale responses', async () => {
  const stop = watchCustomerSession()
  try {
    await login()
    addToCart({ productId: 'p01', qty: 1 })
    const deferred = deferResponse()
    const refresh = refreshCustomer()
    await deferred.started
    const queued = updateProfile({ name: 'Stale' })
    customerTokenStore.set(null)
    window.dispatchEvent(Object.assign(new Event('storage'), { storageArea: localStorage, key: 'fm.shop.token' }))
    assert.equal(sessionStore.get().customer, null)
    assert.deepEqual(cartStore.get().lines, [])
    await login(customer2, 'second-token')
    deferred.respond(customer)
    await assert.rejects(refresh, { status: 401 })
    await assert.rejects(queued, { status: 401 })
    assert.equal(calls.length, 3)
    assert.equal(token(), 'second-token')
    assert.deepEqual(sessionStore.get().customer, customer2)
  } finally {
    stop()
  }
})

test('leaving login aborts a verification without installing its token', async () => {
  const deferred = deferResponse()
  const controller = new AbortController()
  const verification = verifyOtp(customer.email, '048573', undefined, { signal: controller.signal })
  await deferred.started
  controller.abort()
  deferred.respond({ token: 'late-token', customer })
  await assert.rejects(verification, { name: 'AbortError' })
  assert.equal(token(), null)
  assert.equal(sessionStore.get().customer, null)
})
