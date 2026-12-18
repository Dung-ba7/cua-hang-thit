// Xác thực khách qua Gmail OTP; hồ sơ và sổ địa chỉ lấy từ API, chỉ lưu token trên trình duyệt.
import { ApiError, api, customerTokenStore } from '@/lib/api'
import { normalizePhone } from '@/lib/format'
import { createStore, useStore } from '@/lib/store'

const AUTH = '/storefront/auth'
const signedOut = { customer: null, phone: null, status: 'ready', error: null }
export const sessionStore = createStore({ ...signedOut, status: customerTokenStore.get() ? 'loading' : 'ready' })
export const useCustomerSession = () => useStore(sessionStore)
export const useCustomer = () => useCustomerSession().customer

let generation = 0
let pending = Promise.resolve()
let restoring

function customerSession(customer) {
  const phone = normalizePhone(customer?.phone)
  if (customer?.id == null || !Array.isArray(customer.addresses) || !phone) {
    throw new ApiError(0, { message: 'Máy chủ trả về thông tin tài khoản không hợp lệ.' })
  }
  return { ...signedOut, customer, phone }
}

function resetSession() {
  generation++
  pending = Promise.resolve()
  restoring = null
  sessionStore.set({ ...signedOut, status: customerTokenStore.get() ? 'loading' : 'ready' })
}

export function logout() {
  customerTokenStore.set(null)
  resetSession()
}

export function watchCustomerSession() {
  const stop = customerTokenStore.subscribe(() => {
    resetSession()
    restoreCustomer()
  })
  restoreCustomer()
  return stop
}

export const normalizeGmail = (email) => email.trim().toLowerCase()
export const isGmail = (email) => /^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@gmail\.com$/.test(normalizeGmail(email))

export const requestOtp = (email, opts) => api.post(`${AUTH}/request-otp`, { email: normalizeGmail(email) }, { ...opts, auth: false })

function applyAuthResponse(res, current) {
  if (current !== generation) throw new DOMException('Phiên đăng nhập đã thay đổi', 'AbortError')
  if (typeof res?.token !== 'string' || !res.token.trim()) {
    throw new ApiError(0, { message: 'Máy chủ không trả về phiên đăng nhập hợp lệ.' })
  }
  const session = customerSession(res.customer)
  customerTokenStore.set(res.token)
  sessionStore.set(session)
  return res
}

export async function verifyOtp(email, code, profile, opts) {
  const current = generation
  const res = await api.post(`${AUTH}/verify-otp`, {
    email: normalizeGmail(email), code,
    ...(profile && { name: profile.name.trim(), phone: normalizePhone(profile.phone) }),
  }, { ...opts, auth: false })
  opts?.signal?.throwIfAborted()
  if (res?.requiresProfile === true) {
    if (current !== generation) throw new DOMException('Phiên đăng nhập đã thay đổi', 'AbortError')
    return res
  }
  return applyAuthResponse(res, current)
}

export async function demoLogin(opts) {
  const current = generation
  const res = await api.post(`${AUTH}/demo-login`, {}, { ...opts, auth: false })
  opts?.signal?.throwIfAborted()
  return applyAuthResponse(res, current)
}

// Xếp hàng các yêu cầu trả về toàn bộ hồ sơ để phản hồi cũ không ghi đè hồ sơ mới.
function syncCustomer(send) {
  const current = generation
  const token = customerTokenStore.get()
  const active = () => current === generation && token === customerTokenStore.get()
  const expired = () => new ApiError(401, { message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' })
  const result = pending.then(async () => {
    if (!token || !active()) throw expired()
    try {
      const customer = await send()
      if (!active()) throw expired()
      sessionStore.set(customerSession(customer))
      return customer
    } catch (e) {
      if (active() && e.status === 401) logout()
      throw e
    }
  })
  pending = result.catch(() => {})
  return result
}

export const refreshCustomer = () => syncCustomer(() => api.get(`${AUTH}/me`))

export function restoreCustomer() {
  if (restoring) return restoring
  if (!customerTokenStore.get() || sessionStore.get().customer) return Promise.resolve()
  const current = generation
  sessionStore.set({ ...signedOut, status: 'loading' })
  const task = refreshCustomer()
    .catch((e) => {
      if (current === generation) sessionStore.set({ ...signedOut, status: 'error', error: e.message })
    })
    .finally(() => { if (restoring === task) restoring = null })
  restoring = task
  return task
}

export const updateProfile = ({ name, phone }) =>
  syncCustomer(() => api.patch(`${AUTH}/me`, { name, ...(phone !== undefined && { phone }) }))

export const requestEmailChangeOtp = (email, opts) =>
  api.post(`${AUTH}/change-email/request-otp`, { email: normalizeGmail(email) }, opts)

export const verifyEmailChangeOtp = (email, code, opts) =>
  syncCustomer(() => api.post(`${AUTH}/change-email/verify-otp`, { email: normalizeGmail(email), code }, opts))

/** Thêm / sửa địa chỉ: máy chủ quản lý địa chỉ mặc định và trả về hồ sơ mới. */
export function saveAddress({ id, label, receiver, phone, street, zoneId, isDefault }) {
  const body = { label, receiver, phone, street, zoneId, isDefault }
  return syncCustomer(() => id == null
    ? api.post(`${AUTH}/addresses`, body)
    : api.put(`${AUTH}/addresses/${encodeURIComponent(id)}`, body))
}

export const deleteAddress = (id) => syncCustomer(() => api.delete(`${AUTH}/addresses/${encodeURIComponent(id)}`))

export function setDefaultAddress(id) {
  const address = sessionStore.get().customer?.addresses.find((a) => String(a.id) === String(id))
  if (!address) return Promise.reject(new ApiError(0, { message: 'Không tìm thấy địa chỉ này.' }))
  return saveAddress({ ...address, isDefault: true })
}

export const defaultAddress = (c) => c?.addresses?.find((x) => x.isDefault) ?? c?.addresses?.[0] ?? null

/** Chỉ chuyển tới đường dẫn nội bộ; không chấp nhận URL mạng, dấu gạch ngược hoặc ký tự điều khiển. */
export function safeNext(value, origin) {
  if (!value?.startsWith('/') || value.startsWith('//') || /[\\\s\p{Cc}]/u.test(value)) return null
  try {
    const url = new URL(value, origin)
    const path = decodeURIComponent(url.pathname)
    if (url.origin !== origin || path.startsWith('//') || /[\\\p{Cc}]/u.test(path) || /^\/dang-nhap\/*$/i.test(path)) return null
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return null
  }
}
