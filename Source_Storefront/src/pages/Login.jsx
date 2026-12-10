// Đăng nhập bằng SĐT + OTP (mock). Lần đầu → hỏi tên. Đăng nhập là tùy chọn.
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Smartphone, KeyRound, UserRound, MapPin, History, RotateCcw, ArrowLeft } from 'lucide-react'
import { Button, Card, Field, Input, Notice, useToast } from '@/components/ui'
import { useCustomer, requestOtp, verifyOtp, updateProfile, DEMO_OTP } from '@/lib/session'
import { normalizePhone } from '@/lib/format'

const RESEND_SECONDS = 30
const fmtPhone = (p) => normalizePhone(p).replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')
/** Chỉ cho chuyển tiếp trong site */
const safeNext = (v) => (v && v.startsWith('/') && !v.startsWith('//') ? v : null)

const BENEFITS = [
  { icon: MapPin, text: 'Lưu địa chỉ, đặt hàng nhanh hơn' },
  { icon: History, text: 'Xem lại tất cả đơn đã đặt' },
  { icon: RotateCcw, text: 'Đặt lại đơn cũ chỉ với một chạm' },
]

export default function Login() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const navigate = useNavigate()
  const toast = useToast()
  const me = useCustomer()

  const [step, setStep] = useState('phone') // phone | otp | name
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [left, setLeft] = useState(0)

  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  // Đã đăng nhập (kể cả vừa xác thực xong với tài khoản cũ) → chuyển tiếp; tài khoản mới ở lại bước nhập tên
  if (me && step !== 'name') return <Navigate to={next || '/tai-khoan'} replace />

  const sendOtp = (e) => {
    e?.preventDefault()
    if (!requestOtp(phone)) return setError('Số điện thoại gồm 10 số, bắt đầu bằng 0')
    setError('')
    setCode('')
    setStep('otp')
    setLeft(RESEND_SECONDS)
  }

  const verify = (value) => {
    if (value.length !== 6) return setError('Mã xác thực gồm 6 chữ số')
    const r = verifyOtp(phone, value)
    if (!r.ok) return setError('Mã xác thực không đúng, vui lòng thử lại')
    setError('')
    if (r.isNew) setStep('name')
    else toast({ title: 'Đăng nhập thành công', description: 'Chào mừng bạn quay lại!' })
  }

  const saveName = (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Vui lòng nhập tên của bạn')
    updateProfile({ name: name.trim() })
    toast({ title: 'Tạo tài khoản thành công', description: `Xin chào ${name.trim()}!` })
    navigate(next || '/tai-khoan', { replace: true })
  }

  return (
    <div className="mx-auto grid max-w-4xl items-start gap-6 px-4 py-8 sm:py-12 md:grid-cols-[1fr_300px]">
      <Card className="p-6 sm:p-8">
        {step === 'phone' && (
          <form onSubmit={sendOtp} noValidate className="space-y-5">
            <div>
              <div className="mb-3 grid size-12 place-items-center rounded-full bg-primary-soft text-primary"><Smartphone className="size-6" /></div>
              <h1 className="text-2xl font-bold">Đăng nhập</h1>
              <p className="mt-1 text-sm text-ink-muted">Nhập số điện thoại, chúng tôi sẽ gửi mã xác thực (OTP). Chưa có tài khoản sẽ được tạo tự động.</p>
            </div>
            <Field label="Số điện thoại" error={error}>
              <Input value={phone} onChange={(e) => { setPhone(e.target.value); setError('') }} placeholder="0912 345 678" inputMode="tel" autoComplete="tel" autoFocus invalid={!!error} />
            </Field>
            <Button type="submit" block size="lg">Nhận mã OTP</Button>
            <p className="text-center text-xs text-ink-subtle">
              Tài khoản mẫu:{' '}
              <button type="button" className="num font-semibold text-primary hover:underline" onClick={() => { setPhone('0912 345 678'); setError('') }}>0912 345 678</button>{' '}
              (đã có đơn)
            </p>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={(e) => { e.preventDefault(); verify(code) }} noValidate className="space-y-5">
            <div>
              <div className="mb-3 grid size-12 place-items-center rounded-full bg-primary-soft text-primary"><KeyRound className="size-6" /></div>
              <h1 className="text-2xl font-bold">Nhập mã xác thực</h1>
              <p className="mt-1 text-sm text-ink-muted">Mã gồm 6 chữ số đã gửi tới <b className="num text-ink">{fmtPhone(phone)}</b>.</p>
            </div>
            <Field error={error} hint={`Mã demo: ${DEMO_OTP}`}>
              <Input
                value={code}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 6)
                  setCode(v)
                  setError('')
                  if (v.length === 6) verify(v)
                }}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="••••••"
                aria-label="Mã OTP"
                autoFocus
                invalid={!!error}
                className="num h-14 text-center text-2xl tracking-[0.5em]"
              />
            </Field>
            <Button type="submit" block size="lg">Xác nhận</Button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" className="inline-flex items-center gap-1 font-medium text-ink-muted hover:text-primary" onClick={() => { setStep('phone'); setError(''); setCode('') }}>
                <ArrowLeft className="size-4" /> Đổi số khác
              </button>
              {left > 0 ? (
                <span className="text-ink-subtle">Gửi lại mã sau <span className="num">{left}s</span></span>
              ) : (
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => { setLeft(RESEND_SECONDS); setCode(''); setError(''); toast('Đã gửi lại mã xác thực') }}>
                  Gửi lại mã
                </button>
              )}
            </div>
          </form>
        )}

        {step === 'name' && (
          <form onSubmit={saveName} noValidate className="space-y-5">
            <div>
              <div className="mb-3 grid size-12 place-items-center rounded-full bg-fresh-soft text-fresh"><UserRound className="size-6" /></div>
              <h1 className="text-2xl font-bold">Chào bạn mới!</h1>
              <p className="mt-1 text-sm text-ink-muted">Cho chúng tôi biết tên để xưng hô và in trên đơn hàng.</p>
            </div>
            <Field label="Họ tên" error={error}>
              <Input value={name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Nguyễn Văn A" autoComplete="name" autoFocus invalid={!!error} />
            </Field>
            <Button type="submit" block size="lg">Tiếp tục</Button>
          </form>
        )}
      </Card>

      <div className="space-y-4">
        <Card className="bg-cream p-5">
          <p className="mb-3 font-semibold">Vì sao nên đăng nhập?</p>
          <ul className="space-y-2.5 text-sm text-ink-muted">
            {BENEFITS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-2"><Icon className="mt-0.5 size-4 shrink-0 text-primary" /> {text}</li>
            ))}
          </ul>
        </Card>
        <Notice tone="info" title="Không bắt buộc">
          Khách vãng lai vẫn đặt hàng bình thường và <Link to="/tra-cuu-don" className="font-semibold text-info hover:underline">tra cứu đơn</Link> bằng mã đơn + số điện thoại.
        </Notice>
      </div>
    </div>
  )
}
