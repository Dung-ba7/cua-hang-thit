import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { ROLES, can as canFn } from './permissions'
import { api, onUnauthorized, tokenStore } from './api'
import { store as sampleStore } from '@/mocks/data'

// Phiên đăng nhập: token JWT do API cấp (POST /api/auth/login), thông tin tài khoản lấy từ GET /api/auth/me.
// Hệ thống dùng cho MỘT cửa hàng; vai trò lấy từ tài khoản đã đăng nhập (Quản trị hệ thống / Chủ tiệm / Staff / Shipper).
// Giữ nguyên một instance Context qua Vite HMR để các trang hot-reload không bị đọc nhầm Context mới (null).
const SessionCtx = globalThis.__fm_session_ctx__ ?? (globalThis.__fm_session_ctx__ = createContext(null))
const PROFILE_KEY = 'fm.profile' // bản sao thông tin tài khoản để mở lại trang không bị nháy màn đăng nhập

const readProfile = () => {
  try {
    if (!tokenStore.get()) return null
    const raw = localStorage.getItem(PROFILE_KEY) ?? sessionStorage.getItem(PROFILE_KEY)
    const v = raw && JSON.parse(raw)
    return v && ROLES[v.role] ? v : null
  } catch {
    return null
  }
}
const saveProfile = (profile, remember) => {
  try {
    localStorage.removeItem(PROFILE_KEY)
    sessionStorage.removeItem(PROFILE_KEY)
    if (profile) (remember ? localStorage : sessionStorage).setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    /* ignore */
  }
}
const remembered = () => {
  try {
    return !!localStorage.getItem('fm.token')
  } catch {
    return false
  }
}

export function SessionProvider({ children }) {
  const [account, setAccount] = useState(readProfile)

  const logout = useCallback(() => {
    tokenStore.set(null)
    saveProfile(null)
    setAccount(null)
  }, [])

  // Mở lại trang: kiểm tra token còn hiệu lực và cập nhật thông tin tài khoản
  useEffect(() => {
    if (!tokenStore.get()) return
    api
      .get('/auth/me')
      .then((me) => {
        if (!ROLES[me.role]) return logout()
        saveProfile(me, remembered())
        setAccount(me)
      })
      .catch((err) => {
        if (err.status === 401) logout()
      })
  }, [logout])

  // Token hết hạn khi đang dùng → đăng xuất
  useEffect(() => onUnauthorized(logout), [logout])

  const value = useMemo(() => {
    const role = account?.role ?? null
    const info = role ? ROLES[role] : null
    // Thông tin cửa hàng lấy từ tài khoản; các trang chưa nối API vẫn dùng mã cửa hàng của dữ liệu mẫu
    const store = account?.store
      ? {
          ...sampleStore,
          name: account.store.name,
          phone: account.store.phone,
          address: account.store.address,
          hours: account.store.hours ?? sampleStore.hours,
          returnWindowHours: account.store.returnWindowHours ?? 24,
        }
      : sampleStore
    return {
      isAuthed: !!account,
      account,
      role,
      roleLabel: info?.label ?? '',
      roleInfo: info,
      home: info?.home ?? '/login',
      mustChangePassword: !!account?.mustChangePassword,
      store,
      storeId: store.id,
      user: account
        ? {
            id: account.id,
            name: account.name,
            email: account.email,
            phone: account.phone,
            role,
            vehicle: account.vehicle ?? null,
            onDuty: account.onDuty ?? null,
            lastLoginAt: account.lastLoginAt ?? null,
          }
        : { name: '', role: null },
      can: (perm) => (role ? canFn(role, perm) : false),

      /** Đăng nhập bằng email hoặc số điện thoại. Lỗi ném ra ApiError (code 51100 / 51101 / 51102…). */
      login: async (login, password, { remember = true } = {}) => {
        const { token, user } = await api.post('/auth/login', { login, password, remember })
        if (!ROLES[user.role]) throw new Error('Vai trò không hợp lệ')
        tokenStore.set(token, remember)
        saveProfile(user, remember)
        setAccount(user)
        return user
      },

      /** Đổi mật khẩu của chính mình */
      changePassword: async (currentPassword, newPassword) => {
        const me = await api.post('/auth/change-password', { currentPassword, newPassword })
        saveProfile(me, remembered())
        setAccount(me)
        return me
      },

      logout,
    }
  }, [account, logout])
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>
}

const FALLBACK_SESSION = {
  isAuthed: false,
  account: null,
  role: null,
  roleLabel: '',
  roleInfo: null,
  home: '/login',
  mustChangePassword: false,
  store: sampleStore,
  storeId: sampleStore.id,
  user: { name: '', role: null },
  can: () => false,
  login: async () => { throw new Error('Phiên đăng nhập chưa sẵn sàng') },
  changePassword: async () => { throw new Error('Phiên đăng nhập chưa sẵn sàng') },
  logout: () => {},
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSession = () => useContext(SessionCtx) ?? FALLBACK_SESSION

/** Chặn bề mặt nội bộ khi chưa đăng nhập → chuyển về /login, nhớ trang định vào.
 *  Tài khoản mới (mật khẩu tạm) phải đổi mật khẩu trước khi dùng. */
export function RequireAuth({ children }) {
  const { isAuthed, mustChangePassword } = useSession()
  const location = useLocation()
  if (!isAuthed) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (mustChangePassword) return <Navigate to="/change-password" replace />
  return children
}

/** "/" → trang chính của vai trò nếu đã đăng nhập, ngược lại về trang đăng nhập */
export function HomeRedirect() {
  const { isAuthed, home } = useSession()
  return <Navigate to={isAuthed ? home : '/login'} replace />
}
