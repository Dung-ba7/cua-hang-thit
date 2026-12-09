// Tài khoản khách (tùy chọn): đăng nhập bằng SĐT + OTP mock (mã demo 123456). Khách vãng lai vẫn đặt được hàng.
import { createStore, useStore } from '@/lib/store'
import { normalizePhone } from '@/lib/format'
import { customers, DEMO_OTP } from '@/mocks/customers'

export { DEMO_OTP }
// Danh bạ khách (đăng ký mới khi đăng nhập lần đầu) + phiên hiện tại
export const accountsStore = createStore({ accounts: customers }, { persist: 'fm.shop.accounts' })
export const sessionStore = createStore({ phone: null }, { persist: 'fm.shop.session' })

/** Khách đang đăng nhập (hoặc null) */
export function useCustomer() {
  const { phone } = useStore(sessionStore)
  const { accounts } = useStore(accountsStore)
  return phone ? (accounts.find((a) => a.phone === phone) ?? null) : null
}

/** Gửi OTP (mock): luôn thành công nếu SĐT hợp lệ */
export const requestOtp = (phone) => /^0\d{9}$/.test(normalizePhone(phone))

/** Xác thực OTP → tạo tài khoản nếu SĐT mới. Trả về { ok, isNew } */
export function verifyOtp(phone, code) {
  if (String(code).trim() !== DEMO_OTP) return { ok: false }
  const p = normalizePhone(phone)
  const exists = accountsStore.get().accounts.some((a) => a.phone === p)
  if (!exists) accountsStore.set((s) => ({ accounts: [...s.accounts, { id: `c${Date.now()}`, name: '', phone: p, email: '', addresses: [] }] }))
  sessionStore.set({ phone: p })
  return { ok: true, isNew: !exists }
}
export const logout = () => sessionStore.set({ phone: null })

const patchMe = (fn) => {
  const { phone } = sessionStore.get()
  accountsStore.set((s) => ({ accounts: s.accounts.map((a) => (a.phone === phone ? fn(a) : a)) }))
}
export const updateProfile = (data) => patchMe((a) => ({ ...a, ...data }))

/** Thêm / sửa địa chỉ: { id?, label, receiver, phone, street, zoneId, isDefault? } */
export function saveAddress(addr) {
  patchMe((a) => {
    const id = addr.id ?? `a${Date.now()}`
    let list = addr.id ? a.addresses.map((x) => (x.id === addr.id ? { ...x, ...addr } : x)) : [...a.addresses, { ...addr, id }]
    if (addr.isDefault || list.length === 1) list = list.map((x) => ({ ...x, isDefault: x.id === id }))
    if (!list.some((x) => x.isDefault)) list = list.map((x, i) => ({ ...x, isDefault: i === 0 }))
    return { ...a, addresses: list }
  })
}
export function deleteAddress(id) {
  patchMe((a) => {
    let list = a.addresses.filter((x) => x.id !== id)
    if (list.length && !list.some((x) => x.isDefault)) list = list.map((x, i) => ({ ...x, isDefault: i === 0 }))
    return { ...a, addresses: list }
  })
}
export const setDefaultAddress = (id) => patchMe((a) => ({ ...a, addresses: a.addresses.map((x) => ({ ...x, isDefault: x.id === id })) }))
export const defaultAddress = (c) => c?.addresses?.find((x) => x.isDefault) ?? c?.addresses?.[0] ?? null
