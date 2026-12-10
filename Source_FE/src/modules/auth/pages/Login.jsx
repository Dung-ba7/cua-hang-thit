import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, Eye, EyeOff, LockKeyhole, LogIn, User, Zap } from 'lucide-react'
import { Alert, Avatar, Button, Checkbox, Field, Input } from '@/components/ui'
import Logo from '@/components/Logo'
import { useSession } from '@/lib/session'
import { ROLES } from '@/lib/permissions'
import { canAccess, canUseSurface } from '@/app/navigation'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../mocks'

const KIND_BY_CODE = { 51100: 'invalid', 51101: 'inactive', 51102: 'locked' }

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login: signInApi, isAuthed, home } = useSession()
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const errs = { id: !id.trim() && 'Nhập email hoặc số điện thoại', pw: !pw && 'Nhập mật khẩu' }

  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (errs.id || errs.pw) return
    signIn(id.trim(), pw)
  }

  /** Gọi API đăng nhập; lỗi nghiệp vụ trả về mã 51100 (sai thông tin), 51101 (ngừng hoạt động), 51102 (tạm khóa) */
  const signIn = async (login, password) => {
    setLoading(true)
    setError(null)
    try {
      const user = await signInApi(login, password, { remember })
      finish(user)
    } catch (err) {
      setError({ kind: KIND_BY_CODE[err.code] ?? 'other', message: err.message })
    } finally {
      setLoading(false)
    }
  }

  const finish = (user) => {
    if (user.mustChangePassword) return navigate('/change-password', { replace: true })
    // Quay lại trang định vào trước khi bị yêu cầu đăng nhập (nếu vai trò được phép), ngược lại về trang chính
    const from = location.state?.from
    const surface = from?.split('/')[1]
    const ok = from && canUseSurface(user.role, surface) && (surface !== 'app' || canAccess(user.role, from.split('?')[0]))
    navigate(ok ? from : ROLES[user.role].home, { replace: true })
  }

  /** Đăng nhập nhanh bằng tài khoản mẫu có sẵn trong database */
  const quickLogin = (acc) => {
    setId(acc.phone)
    setPw(DEMO_PASSWORD)
    signIn(acc.phone, DEMO_PASSWORD)
  }

  if (isAuthed && !loading && !location.state?.from) return <Navigate to={home} replace />

  return (
    <div>
      <div className="lg:hidden mb-8"><Logo /></div>
      <h1 className="text-2xl font-bold">Đăng nhập</h1>
      <p className="text-sm text-ink-muted mt-1">Dành cho quản trị, chủ tiệm, nhân viên và shipper của cửa hàng.</p>

      {error?.kind === 'invalid' && (
        <Alert tone="danger" className="mt-6" title="Email/SĐT hoặc mật khẩu không đúng">
          Kiểm tra lại thông tin đăng nhập. Nhập sai 5 lần liên tiếp, tài khoản sẽ bị khóa 15 phút.
        </Alert>
      )}
      {error?.kind === 'inactive' && (
        <Alert tone="warning" className="mt-6" title="Tài khoản đã ngừng hoạt động">
          Liên hệ Quản trị hệ thống để được kích hoạt lại.
        </Alert>
      )}
      {error?.kind === 'locked' && (
        <Alert tone="warning" className="mt-6" title="Tài khoản tạm khóa">
          {error.message}
        </Alert>
      )}
      {error?.kind === 'other' && (
        <Alert tone="danger" className="mt-6" title="Không đăng nhập được">
          {error.message}
        </Alert>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Field label="Email hoặc số điện thoại" error={touched && errs.id}>
          <Input icon={User} value={id} onChange={(e) => setId(e.target.value)} placeholder="ten@freshmeat.vn hoặc 0903…" autoComplete="username" size="lg" autoFocus />
        </Field>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-ink-muted">Mật khẩu</span>
            <Link to="/forgot-password" className="text-xs text-info hover:underline">Quên mật khẩu?</Link>
          </div>
          <div className="relative">
            <Input icon={LockKeyhole} type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" autoComplete="current-password" size="lg" />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {touched && errs.pw && <span className="block text-xs text-danger mt-1">{errs.pw}</span>}
        </div>
        <Checkbox label="Ghi nhớ đăng nhập trên thiết bị này" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        <Button type="submit" size="lg" block icon={LogIn} loading={loading}>Đăng nhập</Button>
      </form>

      <div className="mt-8">
        <div className="flex items-center gap-3 mb-3">
          <span className="h-px flex-1 bg-line" />
          <span className="flex items-center gap-1 text-xs font-medium text-ink-muted"><Zap className="size-3.5" /> Đăng nhập nhanh (tài khoản mẫu)</span>
          <span className="h-px flex-1 bg-line" />
        </div>
        <ul className="space-y-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <li key={acc.id}>
              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin(acc)}
                className="w-full flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 text-left hover:border-primary hover:bg-primary-soft/40 transition-colors disabled:opacity-60"
              >
                <Avatar name={acc.name} />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-semibold truncate">{acc.name}</span>
                    <span className="text-[11px] rounded-full bg-canvas px-2 py-0.5 text-ink-muted shrink-0">{ROLES[acc.role].label}</span>
                  </span>
                  <span className="block text-xs text-ink-subtle num truncate">{acc.phone} · {acc.email}</span>
                </span>
                <ChevronRight className="size-4 text-ink-subtle shrink-0" />
              </button>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-ink-subtle mt-2">Mật khẩu chung của tài khoản mẫu: <span className="num">{DEMO_PASSWORD}</span></p>
      </div>

    </div>
  )
}
