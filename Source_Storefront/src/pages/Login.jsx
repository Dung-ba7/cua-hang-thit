// Đăng nhập bằng Gmail + OTP; lần đầu bổ sung họ tên và số điện thoại.
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Mail, KeyRound, UserRound, MapPin, History, RotateCcw, ArrowLeft, Zap, ChevronRight } from 'lucide-react'
import { Button, Card, Field, Input, Notice, useToast } from '@/components/ui'
import { demoLogin, isGmail, normalizeGmail, requestOtp, safeNext, useCustomer, verifyOtp } from '@/lib/session'
import { isPhone } from '@/lib/format'

const RESEND_MS = 30_000
const BENEFITS = [
  { icon: MapPin, text: 'Lưu địa chỉ, đặt hàng nhanh hơn' },
  { icon: History, text: 'Xem lại đơn đã đặt' },
  { icon: RotateCcw, text: 'Đặt lại đơn cũ chỉ với một chạm' },
]
const STEPS = {
  email: { icon: Mail, title: 'Đăng nhập' },
  otp: { icon: KeyRound, title: 'Nhập mã xác thực' },
  profile: { icon: UserRound, title: 'Hoàn tất tài khoản' },
}

export default function Login() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'), window.location.origin)
  const toast = useToast()
  const me = useCustomer()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const [deadlines, setDeadlines] = useState({})
  const [now, setNow] = useState(Date.now)
  const inFlight = useRef(null)
  const deadline = deadlines[normalizeGmail(email)] ?? 0
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))

  const coolingDown = left > 0
  useEffect(() => {
    if (!coolingDown) return
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [coolingDown])
  useEffect(() => () => inFlight.current?.abort(), [])

  if (me) return <Navigate to={next || '/tai-khoan'} replace />

  const run = async (action, work) => {
    if (inFlight.current) return
    const controller = new AbortController()
    inFlight.current = controller
    setBusy(action)
    setError('')
    try {
      await work(controller.signal)
    } catch (e) {
      if (!controller.signal.aborted && e.name !== 'AbortError') setError(e.message)
    } finally {
      inFlight.current = null
      if (!controller.signal.aborted) setBusy(null)
    }
  }

  const sendOtp = () => {
    if (!isGmail(email)) return setError('Vui lòng nhập địa chỉ @gmail.com hợp lệ')
    if (Date.now() < deadline) return
    return run('send', async (signal) => {
      const clean = normalizeGmail(email)
      const res = await requestOtp(clean, { signal })
      signal.throwIfAborted()
      if (typeof res?.message !== 'string') throw new Error('Máy chủ không xác nhận đã gửi mã OTP.')
      const sentAt = Date.now()
      setDeadlines((prev) => ({ ...prev, [clean]: sentAt + RESEND_MS }))
      setNow(sentAt)
      setEmail(clean)
      setCode('')
      setStep('otp')
      toast(res.message)
    })
  }

  const verify = () => {
    if (!/^\d{6}$/.test(code)) return setError('Mã xác thực gồm 6 chữ số')
    if (step === 'profile' && !name.trim()) return setError('Vui lòng nhập họ tên của bạn')
    if (step === 'profile' && (!/^[\d\s().-]+$/.test(phone) || !isPhone(phone))) {
      return setError('Vui lòng nhập số điện thoại Việt Nam gồm 10 số, bắt đầu bằng 0')
    }
    return run('verify', async (signal) => {
      const res = await verifyOtp(email, code, step === 'profile' ? { name, phone } : undefined, { signal })
      if (res.requiresProfile) {
        if (step === 'profile') setError('Chưa thể hoàn tất tài khoản. Vui lòng kiểm tra thông tin và thử lại.')
        else setStep('profile')
      } else {
        toast(step === 'profile' ? 'Đã tạo tài khoản' : 'Đăng nhập thành công')
      }
    })
  }

  const quickDemoLogin = () => run('demo', async (signal) => {
    await demoLogin({ signal })
    toast('Đăng nhập tài khoản mẫu thành công')
  })

  const { icon: Icon, title } = STEPS[step]
  return (
    <div className="mx-auto grid max-w-4xl items-start gap-6 px-4 py-8 sm:py-12 md:grid-cols-[1fr_300px]">
      <Card className="p-6 sm:p-8">
        <form onSubmit={(e) => { e.preventDefault(); if (step === 'email') sendOtp(); else verify() }} noValidate className="space-y-5">
          <div>
            <div className="mb-3 grid size-12 place-items-center rounded-full bg-primary-soft text-primary"><Icon className="size-6" /></div>
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="mt-1 text-sm text-ink-muted">
              {step === 'email' && 'Nhập địa chỉ Gmail để nhận mã xác thực (OTP).'}
              {step === 'otp' && <>Mã gồm 6 chữ số đã gửi tới <b className="text-ink">{email}</b>.</>}
              {step === 'profile' && 'Mã đã được xác thực. Nhập họ tên và số điện thoại để tạo tài khoản.'}
            </p>
          </div>
          {step === 'email' && (
            <Field label="Gmail">
              <Input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setNow(Date.now()); setError('') }} placeholder="ban@gmail.com" autoComplete="email" autoFocus disabled={!!busy} />
            </Field>
          )}
          {step === 'otp' && (
            <Field label="Mã OTP">
              <Input value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" autoFocus disabled={!!busy} className="num h-14 text-center text-2xl tracking-[0.5em]" />
            </Field>
          )}
          {step === 'profile' && (
            <>
              <Field label="Họ tên">
                <Input value={name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Nguyễn Văn A" autoComplete="name" autoFocus disabled={!!busy} />
              </Field>
              <Field label="Số điện thoại Việt Nam">
                <Input type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setError('') }} placeholder="0912 345 678" autoComplete="tel" disabled={!!busy} />
              </Field>
            </>
          )}
          {error && <div role="alert"><Notice tone="danger">{error}</Notice></div>}
          <Button type="submit" block size="lg" loading={busy === (step === 'email' ? 'send' : 'verify')} disabled={!!busy || (step === 'email' && left > 0)}>
            {step === 'email' ? (left > 0 ? `Gửi lại mã sau ${left}s` : 'Nhận mã OTP') : step === 'otp' ? 'Xác nhận' : 'Tạo tài khoản'}
          </Button>
          {step === 'email' && left > 0 && (
            <Button variant="ghost" size="sm" onClick={() => { setEmail(normalizeGmail(email)); setStep('otp'); setError('') }}>Nhập mã đã nhận</Button>
          )}
          {step !== 'email' && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => { setStep('email'); setError(''); setCode(''); setName(''); setPhone('') }}>
                <ArrowLeft className="size-4" /> Đổi Gmail
              </Button>
              {step === 'profile' && <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => { setStep('otp'); setError('') }}>Nhập lại mã</Button>}
              <Button variant="ghost" size="sm" onClick={sendOtp} loading={busy === 'send'} disabled={!!busy || left > 0}>
                {left > 0 ? `Gửi lại mã sau ${left}s` : 'Gửi lại mã'}
              </Button>
            </div>
          )}
          {step === 'email' && (
            <div className="pt-2">
              <div className="mb-3 flex items-center gap-3">
                <span className="h-px flex-1 bg-line" />
                <span className="flex items-center gap-1 text-xs font-medium text-ink-muted"><Zap className="size-3.5" /> Đăng nhập nhanh (tài khoản mẫu)</span>
                <span className="h-px flex-1 bg-line" />
              </div>
              <button
                type="button"
                disabled={!!busy}
                onClick={quickDemoLogin}
                className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-left transition-colors hover:border-primary hover:bg-primary-soft/40 disabled:opacity-60"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary">NM</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">Nguyễn Hoàng Minh</span>
                    <span className="shrink-0 rounded-full bg-canvas px-2 py-0.5 text-[11px] text-ink-muted">Khách quen</span>
                  </span>
                  <span className="num block truncate text-xs text-ink-subtle">0912345678 · minh.demo@gmail.com</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-ink-subtle" />
              </button>
            </div>
          )}
        </form>
      </Card>

      <div className="space-y-4">
        <Card className="bg-cream p-5">
          <p className="mb-3 font-semibold">Vì sao nên đăng nhập?</p>
          <ul className="space-y-2.5 text-sm text-ink-muted">
            {BENEFITS.map(({ icon: BenefitIcon, text }) => (
              <li key={text} className="flex items-start gap-2"><BenefitIcon className="mt-0.5 size-4 shrink-0 text-primary" /> {text}</li>
            ))}
          </ul>
        </Card>
        <Notice tone="info">
          Bạn vẫn có thể <Link to="/tra-cuu-don" className="font-semibold text-info hover:underline">tra cứu đơn</Link> bằng mã đơn và số điện thoại mà không cần đăng nhập.
        </Notice>
      </div>
    </div>
  )
}
