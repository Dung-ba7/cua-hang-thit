import { createContext, useContext, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { ROLES, can as canFn } from './permissions'
import { staff, store } from '@/mocks/data'

// Phiên đăng nhập (mock): chỉ lưu mã tài khoản. Hệ thống dùng cho MỘT cửa hàng (`store`),
// vai trò lấy từ tài khoản đã đăng nhập (Quản trị hệ thống / Chủ tiệm / Staff / Shipper) — không có bộ chọn vai trò hay cửa hàng.
const SessionCtx = createContext(null)
const KEY = 'fm.session'

const readSaved = () => {
  try {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)
    const v = raw && JSON.parse(raw)
    return v && staff.some((s) => s.id === v.accountId && s.status === 'active' && ROLES[s.role]) ? v : null
  } catch {
    return null
  }
}
const save = (v, remember) => {
  try {
    localStorage.removeItem(KEY)
    sessionStorage.removeItem(KEY)
    if (v) (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(v))
  } catch {
    /* ignore */
  }
}

export function SessionProvider({ children }) {
  const [saved, setSaved] = useState(readSaved)
  const account = saved ? staff.find((s) => s.id === saved.accountId) : null

  const value = useMemo(() => {
    const role = account?.role ?? null
    const info = role ? ROLES[role] : null
    return {
      isAuthed: !!account,
      account,
      role,
      roleLabel: info?.label ?? '',
      roleInfo: info,
      home: info?.home ?? '/login',
      store,
      storeId: store.id,
      user: account ? { id: account.id, name: account.name, email: account.email, role } : { name: '', role: null },
      can: (perm) => (role ? canFn(role, perm) : false),
      /** Đăng nhập bằng tài khoản đã xác thực */
      login: (acc, { remember = true } = {}) => {
        const v = { accountId: acc.id }
        save(v, remember)
        setSaved(v)
      },
      logout: () => {
        save(null)
        setSaved(null)
      },
    }
  }, [account])
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSession = () => useContext(SessionCtx)

/** Chặn bề mặt nội bộ khi chưa đăng nhập → chuyển về /login, nhớ trang định vào */
export function RequireAuth({ children }) {
  const { isAuthed } = useSession()
  const location = useLocation()
  if (!isAuthed) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return children
}

/** "/" → trang chính của vai trò nếu đã đăng nhập, ngược lại về trang đăng nhập */
export function HomeRedirect() {
  const { isAuthed, home } = useSession()
  return <Navigate to={isAuthed ? home : '/login'} replace />
}
