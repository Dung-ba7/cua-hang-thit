// Chi tiết đơn: chỉ hiện khi ?sdt khớp SĐT đơn hoặc khách đăng nhập là chủ đơn. Có tiến trình, lịch sử, hủy / thanh toán / đặt lại.
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Check, ShieldCheck, Truck, Store, CalendarDays, User, Phone, MapPin, RotateCcw, CreditCard, XCircle, ArrowLeft, Flame, MessageSquare } from 'lucide-react'
import { Badge, Button, Card, ChoiceCard, Field, Input, Modal, Notice, ProductImage, Textarea, useToast, clsx } from '@/components/ui'
import { StatusBadge, PaymentBadge } from '@/components/shop'
import { useOrders, lookupOrderApi, fetchOrderByCode, orderLineAmount, orderLineLabel, orderSubtotal, orderTotal, canCancel, cancelOrder } from '@/lib/orders'
import { useCustomer } from '@/lib/session'
import { addToCart } from '@/lib/cart'
import { money, date, dateTime, normalizePhone, isPhone } from '@/lib/format'
import { productOf } from '@/lib/catalog'
import { store } from '@/mocks/catalog'
import { ORDER_STATUS, ORDER_STEPS } from '@/mocks/customers'
import { PAY_METHODS } from '@/mocks/shop'

const REASONS = ['Đổi ý', 'Đặt nhầm', 'Muốn đổi giờ giao', 'Khác']
const fmtPhone = (p) => normalizePhone(p).replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')

/** Form xác minh SĐT — không tiết lộ đơn có tồn tại hay không */
function VerifyPhone({ id, onOk }) {
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!isPhone(phone)) return setError('Số điện thoại gồm 10 số, bắt đầu bằng 0')
    setLoading(true)
    try {
      const found = await lookupOrderApi(id, phone)
      if (!found) return setError('Không tìm thấy đơn khớp mã và số điện thoại')
      onOk(normalizePhone(phone))
    } catch (err) {
      setError(err?.message || 'Không tìm thấy đơn khớp mã và số điện thoại')
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <Card className="p-6">
        <div className="mb-4 flex flex-col items-center gap-2 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary"><ShieldCheck className="size-6" /></div>
          <h1 className="text-xl font-bold">Xác minh để xem đơn</h1>
          <p className="text-sm text-ink-muted">Nhập số điện thoại đã dùng khi đặt đơn <span className="num font-semibold text-ink">{id}</span>.</p>
        </div>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Số điện thoại" error={error}>
            <Input value={phone} onChange={(e) => { setPhone(e.target.value); setError('') }} placeholder="0912 345 678" inputMode="tel" autoComplete="tel" invalid={!!error} autoFocus />
          </Field>
          <Button type="submit" block size="lg" loading={loading}>Xem đơn hàng</Button>
        </form>
        <p className="mt-4 text-center text-sm text-ink-muted">
          Hoặc <Link to={`/dang-nhap?next=${encodeURIComponent(`/don-hang/${id}`)}`} className="font-semibold text-primary hover:underline">đăng nhập</Link> bằng Gmail của tài khoản có số điện thoại đã đặt hàng.
        </p>
      </Card>
    </div>
  )
}

function Stepper({ order }) {
  const steps = (ORDER_STEPS[order.fulfillment] ?? ORDER_STEPS.delivery).filter(
    (status) => status !== 'pay_pending' || ['vietqr', 'bank'].includes(order.payMethod),
  )
  const cur = steps.indexOf(order.status)
  return (
    <ol className="flex items-start">
      {steps.map((s, i) => {
        const done = i < cur || (i === cur && s === 'completed')
        const active = i === cur && !done
        return (
          <li key={s} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && <span className={clsx('absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2', i <= cur ? 'bg-fresh' : 'bg-line')} aria-hidden />}
            <span className={clsx(
              'relative z-10 grid size-7 place-items-center rounded-full border-2 text-xs font-bold',
              done ? 'border-fresh bg-fresh text-white' : active ? 'border-primary bg-white text-primary ring-4 ring-primary/15' : 'border-line bg-white text-ink-subtle',
            )}>
              {done ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={clsx('mt-1.5 px-0.5 text-[11px] leading-tight sm:text-xs', active ? 'font-semibold text-primary' : done ? 'text-ink' : 'text-ink-subtle')}>
              {ORDER_STATUS[s]?.label ?? s}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function CancelModal({ order, onClose }) {
  const toast = useToast()
  const [reason, setReason] = useState(REASONS[0])
  const [other, setOther] = useState('')
  const [busy, setBusy] = useState(false)
  const confirm = async () => {
    if (reason === 'Khác' && !other.trim()) {
      toast({ title: 'Vui lòng nhập lý do hủy', tone: 'danger' })
      return
    }
    setBusy(true)
    try {
      const note = reason === 'Khác' ? other.trim() : null
      await cancelOrder(order.id, reason, note)
      toast({ title: 'Đã hủy đơn', description: `${order.id} · ${note || reason}` })
      onClose()
    } catch (err) {
      toast({ title: 'Không hủy được đơn', description: err?.message || 'Vui lòng thử lại.', tone: 'danger' })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Hủy đơn ${order.id}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Giữ đơn</Button>
          <Button variant="danger" onClick={confirm} loading={busy}>Xác nhận hủy</Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-muted">Đơn chưa được cửa hàng xác nhận nên được hủy miễn phí. Vui lòng cho biết lý do:</p>
      <div className="grid grid-cols-2 gap-2">
        {REASONS.map((r) => <ChoiceCard key={r} checked={reason === r} onClick={() => setReason(r)} className="font-medium">{r}</ChoiceCard>)}
      </div>
      {reason === 'Khác' && <Textarea className="mt-3" value={other} onChange={(e) => setOther(e.target.value)} placeholder="Lý do khác (không bắt buộc)" maxLength={200} />}
      {order.payment === 'paid' && <Notice tone="info" className="mt-3">Đơn đã thanh toán sẽ được hoàn tiền trong 1–3 ngày làm việc.</Notice>}
    </Modal>
  )
}

function InfoRow({ icon: Icon, children }) {
  return (
    <p className="flex items-start gap-2.5 text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

export default function OrderDetail() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const orders = useOrders()
  const me = useCustomer()
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    if (id) fetchOrderByCode(id)
  }, [id])

  const order = orders.find((o) => o.id === id)
  const sdt = normalizePhone(params.get('sdt'))
  const owner = order && normalizePhone(order.customer.phone)
  const allowed = !!order && ((sdt && sdt === owner) || (me && normalizePhone(me.phone) === owner))

  if (!allowed) return <VerifyPhone key={id} id={id} onOk={(p) => setParams({ sdt: p }, { replace: true })} />

  const pickup = order.fulfillment === 'pickup'
  const stopped = order.status === 'cancelled' || order.status === 'failed'
  const canPay = order.payMethod === 'vietqr' && order.payment === 'unpaid' && order.status !== 'cancelled'
  const history = [...(order.history ?? [])].sort((a, b) => b.at.localeCompare(a.at))
  const sub = orderSubtotal(order)

  const reorder = () => {
    if (!me) {
      toast({ title: 'Vui lòng đăng nhập để thêm vào giỏ hàng' })
      navigate(`/dang-nhap?next=${encodeURIComponent(`/don-hang/${id}`)}`)
      return
    }
    const regular = order.lines.filter((l) => !l.deal && productOf(l.productId))
    const skipped = order.lines.filter((l) => l.deal).length
    if (!regular.length) {
      toast({ title: 'Không thể đặt lại', description: 'Đơn chỉ gồm hàng giá tốt (cận hạn) — không đặt lại được.', tone: 'danger' })
      return
    }
    regular.forEach((l) => addToCart({ productId: l.productId, qty: l.qty, ...(l.optionId && { optionId: l.optionId }), ...(l.prep && { prep: l.prep }) }))
    toast({
      title: `Đã thêm ${regular.length} sản phẩm vào giỏ`,
      description: skipped ? `Bỏ qua ${skipped} dòng hàng giá tốt (cận hạn) — vui lòng chọn lại ở mục Giá tốt.` : undefined,
    })
    navigate('/gio-hang')
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <Link to={me ? '/tai-khoan' : '/tra-cuu-don'} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-primary">
        <ArrowLeft className="size-4" /> {me ? 'Đơn hàng của tôi' : 'Tra cứu đơn khác'}
      </Link>

      {/* Header */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold sm:text-3xl">
            Đơn <span className="num">{order.id}</span>
          </h1>
          <p className="mt-1 text-sm text-ink-muted">Đặt lúc {dateTime(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {/* Tiến trình */}
          {stopped ? (
            <Notice tone={order.status === 'failed' ? 'danger' : 'neutral'} icon={XCircle} title={order.status === 'failed' ? 'Giao hàng không thành công' : 'Đơn đã hủy'}>
              {order.cancelReason ?? 'Liên hệ hotline để được hỗ trợ.'}
              {order.payment === 'refunded' && ' · Đã hoàn tiền.'}
            </Notice>
          ) : (
            <Card className="px-3 py-5 sm:px-6">
              <Stepper order={order} />
            </Card>
          )}

          {/* Sản phẩm */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-2 font-bold">Sản phẩm ({order.lines.length})</h2>
            <ul className="divide-y divide-line">
              {order.lines.map((l, i) => (
                <li key={i} className="flex items-center gap-3 py-3">
                  <ProductImage product={productOf(l.productId)} className="size-14 shrink-0 rounded-lg" iconClass="size-6" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug">{orderLineLabel(l)}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                      <span className="num">SL {l.qty}</span>
                      {l.deal && <Badge tone="deal"><Flame className="size-3" /> Giá tốt −{l.deal.pct}%</Badge>}
                    </p>
                  </div>
                  <span className="num shrink-0 font-semibold">{money(orderLineAmount(l, order.id))}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-1.5 border-t border-line pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-ink-muted">Tạm tính</dt><dd className="num">{money(sub)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Phí giao</dt><dd className="num">{order.fee ? money(order.fee) : <span className="text-fresh">Miễn phí</span>}</dd></div>
              {order.discount > 0 && (
                <div className="flex justify-between text-fresh">
                  <dt>Giảm giá{order.promo && <span className="ml-1 font-mono text-xs">({order.promo})</span>}</dt>
                  <dd className="num">−{money(order.discount)}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-line pt-2">
                <dt className="font-semibold">Tổng cộng</dt>
                <dd className="num text-xl font-bold text-primary">{money(orderTotal(order))}</dd>
              </div>
            </dl>
          </Card>

          {/* Lịch sử */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 font-bold">Lịch sử đơn</h2>
            <ol className="relative space-y-4 border-l-2 border-line pl-5">
              {history.map((h, i) => (
                <li key={`${h.at}-${i}`} className="relative">
                  <span className={clsx('absolute -left-[27px] top-1 size-3 rounded-full ring-4 ring-white', i === 0 ? 'bg-primary' : 'bg-ink-subtle')} />
                  <p className={clsx('text-sm', i === 0 ? 'font-semibold' : 'font-medium')}>{h.title}</p>
                  {h.description && <p className="text-sm text-ink-muted">{h.description}</p>}
                  <p className="num text-xs text-ink-subtle">{dateTime(h.at)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-40">
          {/* Nhận hàng */}
          <Card className="space-y-2.5 p-4 sm:p-5">
            <h2 className="font-bold">Nhận hàng</h2>
            <InfoRow icon={pickup ? Store : Truck}><b>{pickup ? 'Nhận tại cửa hàng' : 'Giao tận nơi'}</b></InfoRow>
            <InfoRow icon={MapPin}>{pickup ? `${store.name} — ${store.address}` : order.address}</InfoRow>
            <InfoRow icon={CalendarDays}><span className="num">{date(`${order.date}T12:00:00`)} · {order.slot}</span></InfoRow>
            <InfoRow icon={User}>{order.customer.name}</InfoRow>
            <InfoRow icon={Phone}><span className="num">{fmtPhone(order.customer.phone)}</span></InfoRow>
            {order.note && <InfoRow icon={MessageSquare}><span className="text-ink-muted">{order.note}</span></InfoRow>}
          </Card>

          {/* Thanh toán */}
          <Card className="space-y-2 p-4 sm:p-5">
            <h2 className="font-bold">Thanh toán</h2>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-2"><CreditCard className="size-4 text-ink-subtle" /> {PAY_METHODS[order.payMethod]?.label ?? order.payMethod}</span>
              <PaymentBadge payment={order.payment} />
            </div>
            {canPay && <Button block to={`/dat-hang-thanh-cong/${order.id}`} className="mt-2">Thanh toán ngay</Button>}
          </Card>

          {/* Thao tác */}
          <Card className="space-y-2 p-4 sm:p-5">
            <Button block variant="secondary" onClick={reorder}><RotateCcw className="size-4" /> Đặt lại</Button>
            {canCancel(order) && <Button block variant="danger" onClick={() => setCancelling(true)}><XCircle className="size-4" /> Hủy đơn</Button>}
            <p className="pt-1 text-center text-xs text-ink-subtle">
              Cần hỗ trợ? Gọi{' '}
              <a href={`tel:${store.hotline.replace(/\s/g, '')}`} className="font-semibold text-ink hover:text-primary">{store.hotline}</a>
            </p>
          </Card>
        </div>
      </div>

      {cancelling && <CancelModal order={order} onClose={() => setCancelling(false)} />}
    </div>
  )
}
