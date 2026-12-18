import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, KeyRound, Mail } from 'lucide-react'
import { Alert, Button, Field, Input } from '@/components/ui'
import Logo from '@/components/Logo'
import { api } from '@/lib/api'

const RESEND_SECONDS = 30
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 100
const REQUEST_MESSAGE = 'Nếu email này được đăng ký, bạn sẽ nhận được mã đặt lại mật khẩu.'

export default function ForgotPassword() {
  const [contact, setContact] = useState(null)
  const [step, setStep] = useState('request')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [touched, setTouched] = useState(false)
  const [pending, setPending] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [resendUntil, setResendUntil] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)

  useEffect(() => {
    api.get('/auth/support').then(setContact).catch(() => setContact(null))
  }, [])

  useEffect(() => {
    if (!resendUntil || step !== 'confirm') return
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendUntil - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (!remaining) clearInterval(timer)
    }, 250)
    return () => clearInterval(timer)
  }, [resendUntil, step])

  const codeError = !/^\d{6}$/.test(code) && 'Nhập đúng 6 chữ số.'
  const passwordError = (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH)
    && `Mật khẩu phải có từ ${MIN_PASSWORD_LENGTH} đến ${MAX_PASSWORD_LENGTH} ký tự.`
  const confirmationError = !confirmation ? 'Nhập lại mật khẩu mới.' : confirmation !== newPassword && 'Mật khẩu nhập lại không khớp.'

  async function requestCode(address, resend = false) {
    if (pending || (resend && Date.now() < resendUntil)) return
    setPending(resend ? 'resend' : 'request')
    setError('')
    try {
      const result = await api.post('/auth/password-reset/request', { email: address })
      setEmail(address)
      setCode('')
      setTouched(false)
      setMessage(result?.message || REQUEST_MESSAGE)
      setResendUntil(Date.now() + RESEND_SECONDS * 1000)
      setSecondsLeft(RESEND_SECONDS)
      setStep('confirm')
    } catch (err) {
      setError(err.message || 'Không thể gửi mã. Vui lòng thử lại.')
    } finally {
      setPending(null)
    }
  }

  function submitEmail(event) {
    event.preventDefault()
    requestCode(email.trim())
  }

  async function submitReset(event) {
    event.preventDefault()
    if (pending) return
    setTouched(true)
    setError('')
    if (codeError || passwordError || confirmationError) return
    setPending('confirm')
    try {
      const result = await api.post('/auth/password-reset/confirm', { email, code, newPassword })
      setMessage(result?.message || 'Mật khẩu đã được đặt lại. Bạn có thể đăng nhập bằng mật khẩu mới.')
      setCode('')
      setNewPassword('')
      setConfirmation('')
      setStep('done')
    } catch (err) {
      setError(err.message || 'Không thể đặt lại mật khẩu. Vui lòng thử lại.')
    } finally {
      setPending(null)
    }
  }

  return (
    <div>
      <div className="lg:hidden mb-8"><Logo /></div>
      <Link to="/login" className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink mb-6"><ArrowLeft className="size-3.5" /> Về đăng nhập</Link>
      <span className="size-12 rounded-full bg-canvas text-ink-muted flex items-center justify-center"><KeyRound className="size-6" /></span>
      <h1 className="text-2xl font-bold mt-4">{step === 'request' ? 'Quên mật khẩu?' : 'Đặt lại mật khẩu'}</h1>

      {step === 'request' && <p className="text-sm text-ink-muted mt-2">Nhập email tài khoản để nhận mã đặt lại mật khẩu.</p>}
      {message && <div role="status"><Alert tone={step === 'done' ? 'fresh' : 'info'} className="mt-4">{message}</Alert></div>}
      {error && <div role="alert"><Alert tone="danger" className="mt-4">{error}</Alert></div>}

      {step === 'request' && (
        <form onSubmit={submitEmail} className="mt-6 space-y-4" aria-busy={Boolean(pending)}>
          <Field label="Email" required>
            <Input type="email" name="email" icon={Mail} size="lg" autoComplete="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} readOnly={Boolean(pending)} />
          </Field>
          <Button type="submit" size="lg" block loading={pending === 'request'}>Gửi mã đặt lại mật khẩu</Button>
        </form>
      )}

      {step === 'confirm' && (
        <>
          <p className="text-sm text-ink-muted mt-4 break-all">Email đã nhập: <span className="font-medium text-ink">{email}</span></p>
          <form onSubmit={submitReset} className="mt-4 space-y-4" aria-busy={Boolean(pending)} noValidate>
            <Field label="Mã xác nhận" required error={touched && codeError}>
              <Input name="code" size="lg" inputMode="numeric" autoComplete="one-time-code" autoFocus required aria-invalid={touched && Boolean(codeError)} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} disabled={Boolean(pending)} />
            </Field>
            <Field label="Mật khẩu mới" required hint={`${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} ký tự`} error={touched && passwordError}>
              <Input type="password" name="newPassword" size="lg" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} maxLength={MAX_PASSWORD_LENGTH} aria-invalid={touched && Boolean(passwordError)} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} disabled={Boolean(pending)} />
            </Field>
            <Field label="Nhập lại mật khẩu mới" required error={touched && confirmationError}>
              <Input type="password" name="confirmation" size="lg" autoComplete="new-password" required aria-invalid={touched && Boolean(confirmationError)} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} disabled={Boolean(pending)} />
            </Field>
            <Button type="submit" size="lg" block loading={pending === 'confirm'} disabled={Boolean(pending)}>Đặt lại mật khẩu</Button>
            <Button type="button" variant="secondary" block loading={pending === 'resend'} disabled={Boolean(pending) || secondsLeft > 0} onClick={() => requestCode(email, true)}>
              {secondsLeft > 0 ? `Gửi lại mã sau ${secondsLeft} giây` : 'Gửi lại mã'}
            </Button>
          </form>
        </>
      )}

      {step !== 'done' && contact?.phone && (
        <p className="text-sm text-ink-muted mt-4">
          Cần hỗ trợ? Điện thoại {contact.storeName || 'cửa hàng'}:{' '}
          <a href={`tel:${contact.phone}`} className="num font-medium text-info hover:underline">{contact.phone}</a>
        </p>
      )}
    </div>
  )
}
