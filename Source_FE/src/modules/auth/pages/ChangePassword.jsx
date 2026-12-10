import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, LockKeyhole, LogOut } from 'lucide-react'
import { Alert, Button, Field, Input } from '@/components/ui'
import Logo from '@/components/Logo'
import { useSession } from '@/lib/session'

/** Đổi mật khẩu. Bắt buộc ở lần đăng nhập đầu của tài khoản mới (mật khẩu tạm do Quản trị hệ thống cấp). */
export default function ChangePassword() {
  const navigate = useNavigate()
  const { isAuthed, mustChangePassword, home, user, changePassword, logout } = useSession()
  const [cur, setCur] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [show, setShow] = useState(false)
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  if (!isAuthed) return <Navigate to="/login" replace />

  const errs = {
    cur: !cur && 'Nhập mật khẩu hiện tại',
    pw: !pw ? 'Nhập mật khẩu mới' : pw.length < 8 ? 'Mật khẩu mới phải có ít nhất 8 ký tự' : pw === cur && 'Mật khẩu mới phải khác mật khẩu hiện tại',
    pw2: pw2 !== pw && 'Mật khẩu nhập lại không khớp',
  }

  const submit = async (e) => {
    e.preventDefault()
    setTouched(true)
    if (errs.cur || errs.pw || errs.pw2) return
    setLoading(true)
    setError(null)
    try {
      await changePassword(cur, pw)
      navigate(home, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="lg:hidden mb-8"><Logo /></div>
      <span className="size-12 rounded-full bg-canvas text-ink-muted flex items-center justify-center"><KeyRound className="size-6" /></span>
      <h1 className="text-2xl font-bold mt-4">Đổi mật khẩu</h1>
      <p className="text-sm text-ink-muted mt-1">
        {mustChangePassword
          ? <>Chào <span className="font-medium text-ink">{user.name}</span>, đây là lần đăng nhập đầu tiên. Hãy đặt mật khẩu mới để tiếp tục.</>
          : 'Đặt mật khẩu mới cho tài khoản của bạn.'}
      </p>

      {error && <Alert tone="danger" className="mt-6" title="Không đổi được mật khẩu">{error}</Alert>}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Field label="Mật khẩu hiện tại" error={touched && errs.cur}>
          <Input icon={LockKeyhole} type={show ? 'text' : 'password'} value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" size="lg" autoFocus />
        </Field>
        <Field label="Mật khẩu mới" hint="Ít nhất 8 ký tự" error={touched && errs.pw}>
          <Input icon={LockKeyhole} type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" size="lg" />
        </Field>
        <Field label="Nhập lại mật khẩu mới" error={touched && errs.pw2}>
          <Input icon={LockKeyhole} type={show ? 'text' : 'password'} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" size="lg" />
        </Field>
        <button type="button" onClick={() => setShow((s) => !s)} className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink">
          {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />} {show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        </button>
        <Button type="submit" size="lg" block icon={KeyRound} loading={loading}>Lưu mật khẩu mới</Button>
      </form>

      <div className="mt-4 flex justify-center">
        {mustChangePassword ? (
          <Button variant="ghost" icon={LogOut} onClick={() => { logout(); navigate('/login', { replace: true }) }}>Đăng xuất</Button>
        ) : (
          <Button variant="ghost" onClick={() => navigate(-1)}>Quay lại</Button>
        )}
      </div>
    </div>
  )
}
