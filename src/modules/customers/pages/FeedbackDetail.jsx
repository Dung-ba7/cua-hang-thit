import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import clsx from 'clsx'
import {
  ArrowLeft, Camera, CheckCircle2, ExternalLink, Lock, MessageCircle, Phone, RefreshCcw, Send, ShieldAlert, StickyNote, Undo2, User,
} from 'lucide-react'
import {
  PageHeader, Card, CardHeader, Button, Badge, Avatar, Money, Select, Field, Input, Textarea, Modal, ReasonModal, LotChip, LotStatusBadge, ProductThumb, Progress, EmptyState, Alert, useToast,
} from '@/components/ui'
import { useSession } from '@/lib/session'
import { customerOf, lotOf, productOf, staffOf, orders, products, lineAmount } from '@/mocks/data'
import { dateTime, money } from '@/lib/format'
import { ASSIGNEES, FB_CHANNELS, FB_STATUS, NOW, maskPhone, slaOf } from '../mocks'
import { useFeedback } from '../components/store'
import { FbStatusBadge, FbTypeBadge, PackChip, SlaBadge } from '../components/shared'

const OUTCOMES = ['Đã đổi hàng', 'Đã hoàn tiền', 'Giải thích, khách đồng ý', 'Phản ánh không chính xác', 'Chuyển xử lý thu hồi lô']
const REFUND_REASONS = ['Hàng kém chất lượng', 'Thiếu trọng lượng', 'Thiếu hàng', 'Giao trễ ảnh hưởng chất lượng', 'Thu hồi lô']

export default function FeedbackDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [list] = useFeedback()
  const fb = list.find((f) => f.id === id)
  if (!fb) {
    return (
      <>
        <PageHeader title="Chi tiết phản ánh" breadcrumbs={[{ label: 'Phản ánh', to: '/app/feedback' }, { label: id }]} />
        <Card>
          <EmptyState title="Không tìm thấy phản ánh" description={`Mã “${id}” không tồn tại hoặc đã bị gộp.`} action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/app/feedback')}>Về danh sách</Button>} />
        </Card>
      </>
    )
  }
  return <Detail key={fb.id} fb={fb} />
}

function Detail({ fb }) {
  const { can, user } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [, update] = useFeedback()
  const canView = can('customer.view')
  const c = customerOf(fb.customerId)
  const product = productOf(fb.productId)
  const lot = lotOf(fb.lotId)
  const order = orders.find((o) => o.id === fb.orderId)
  const orderLine = order?.lines.find((l) => l.productId === fb.productId)
  const done = ['resolved', 'closed'].includes(fb.status)
  const sla = slaOf(fb)

  const [msg, setMsg] = useState('')
  const [mode, setMode] = useState('internal')
  const [refundAmount, setRefundAmount] = useState(orderLine ? String(lineAmount(orderLine)) : '')
  const [refundOpen, setRefundOpen] = useState(false)
  const [exchangeOpen, setExchangeOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)

  const now = () => new Date().toISOString()
  const addThread = (entry, patch = {}) => update(fb.id, (f) => ({ ...patch, thread: [...f.thread, { at: now(), by: user.name, ...entry }] }))

  const send = () => {
    if (!msg.trim()) return
    addThread({ kind: mode, text: msg.trim() }, mode === 'reply' && fb.status === 'new' ? { status: 'waiting' } : fb.status === 'new' ? { status: 'processing' } : {})
    toast(mode === 'reply' ? 'Đã gửi phản hồi cho khách qua SMS/Zalo' : 'Đã thêm ghi chú nội bộ')
    setMsg('')
  }

  const created = new Date(fb.createdAt)
  const due = new Date(fb.due)
  const elapsed = Math.max(0, Math.min(100, ((NOW - created) / (due - created)) * 100))

  const refundDisabled = !can('refund.create')
  const recallDisabled = !can('lot.lock') || !fb.lotId

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Khách hàng', to: '/app/customers' }, { label: 'Phản ánh', to: '/app/feedback' }, { label: fb.id }]}
        title={<span className="num">{fb.id}</span>}
        badge={
          <>
            <FbStatusBadge status={fb.status} />
            <FbTypeBadge type={fb.type} />
            <SlaBadge fb={fb} />
          </>
        }
        subtitle={`${fb.title} · ${FB_CHANNELS[fb.channel]} · ${dateTime(fb.createdAt)}`}
        actions={
          <>
            <Select
              size="sm"
              className="w-40"
              value={fb.status}
              onChange={(e) => {
                addThread({ kind: 'system', text: `Chuyển trạng thái → ${FB_STATUS[e.target.value].label}` }, { status: e.target.value })
                toast(`Đã chuyển sang “${FB_STATUS[e.target.value].label}”`)
              }}
              options={Object.entries(FB_STATUS).map(([value, s]) => ({ value, label: s.label }))}
            />
            <Button
              variant="danger"
              icon={ShieldAlert}
              disabled={recallDisabled}
              title={!fb.lotId ? 'Phản ánh chưa gắn mã lô' : !can('lot.lock') ? 'Cần quyền “Khóa / thu hồi lô”' : 'Mở hồ sơ thu hồi cho lô này'}
              onClick={() => {
                addThread({ kind: 'system', text: `Chuyển xử lý thu hồi lô ${fb.lotId}` })
                navigate(`/app/recalls?new=1&lot=${fb.lotId}&fb=${fb.id}`)
              }}
            >
              Chuyển thu hồi lô
            </Button>
          </>
        }
      />

      {lot?.status === 'recalled' && (
        <Alert tone="danger" title={`Lô ${lot.id} đang bị thu hồi`} className="mb-4" action={<Link to="/app/recalls"><Button size="sm" variant="secondary">Xem hồ sơ thu hồi</Button></Link>}>
          Phản ánh này thuộc lô đã khóa bán. Ưu tiên đổi/hoàn tiền và ghi nhận số lượng thu hồi.
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6 min-w-0">
          <Card>
            <CardHeader title="Nội dung phản ánh" subtitle={`Kênh: ${FB_CHANNELS[fb.channel]}`} />
            <p className="text-sm leading-relaxed">{fb.content}</p>
            {fb.photos > 0 ? (
              <div className="flex gap-3 mt-4">
                {Array.from({ length: fb.photos }).map((_, i) => (
                  <button key={i} onClick={() => toast('Xem ảnh (mô phỏng)')} className="size-24 rounded-lg bg-canvas border border-line flex flex-col items-center justify-center text-ink-subtle hover:border-primary/40">
                    <Camera className="size-6" />
                    <span className="text-[11px] mt-1">Ảnh {i + 1}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-subtle italic mt-3">Khách không đính kèm ảnh.</p>
            )}
          </Card>

          <Card>
            <CardHeader title="Trao đổi & ghi chú" subtitle="Ghi chú nội bộ không hiển thị cho khách" />
            <ol className="space-y-4 mb-5">
              {fb.thread.map((t, i) => (
                <ThreadItem key={i} t={t} />
              ))}
            </ol>
            {done ? (
              <Alert tone="fresh" title="Phản ánh đã xử lý xong">{fb.resolution ?? 'Đã đóng.'} Mở lại bằng cách đổi trạng thái nếu cần.</Alert>
            ) : (
              <div className="rounded-lg border border-line">
                <div className="flex gap-1 p-1 border-b border-line bg-surface-muted rounded-t-lg">
                  {[
                    ['internal', 'Ghi chú nội bộ', StickyNote],
                    ['reply', 'Phản hồi khách', MessageCircle],
                  ].map(([k, label, Icon]) => (
                    <button key={k} onClick={() => setMode(k)} className={clsx('inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium', mode === k ? 'bg-surface shadow-sm text-ink' : 'text-ink-muted hover:text-ink')}>
                      <Icon className="size-3.5" />
                      {label}
                    </button>
                  ))}
                </div>
                <Textarea
                  className="!border-0 !ring-0 rounded-none"
                  rows={3}
                  value={msg}
                  onChange={(e) => setMsg(e.target.value)}
                  placeholder={mode === 'reply' ? 'Nội dung gửi khách qua SMS/Zalo…' : 'Ghi chú cho đồng nghiệp, kết quả kiểm tra…'}
                />
                <div className="flex items-center justify-between px-3 py-2 border-t border-line">
                  <span className="text-xs text-ink-subtle">{mode === 'reply' ? (canView || !c ? 'Gửi tới khách' : 'Gửi qua kênh ẩn số') : 'Chỉ nhân viên thấy'}</span>
                  <Button size="sm" icon={Send} disabled={!msg.trim()} onClick={send}>{mode === 'reply' ? 'Gửi khách' : 'Lưu ghi chú'}</Button>
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Xử lý" />
            <div className="space-y-3">
              <Field label="Người xử lý">
                <Select
                  value={fb.assigneeId ?? ''}
                  onChange={(e) => {
                    const v = e.target.value || null
                    addThread({ kind: 'system', text: v ? `Phân công cho ${staffOf(v)?.name}` : 'Bỏ phân công' }, { assigneeId: v, status: v && fb.status === 'new' ? 'processing' : fb.status })
                    toast(v ? `Đã giao cho ${staffOf(v)?.name}` : 'Đã bỏ phân công')
                  }}
                  options={[{ value: '', label: 'Chưa phân công' }, ...ASSIGNEES.map((s) => ({ value: s.id, label: s.name }))]}
                />
              </Field>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-ink-muted">SLA phản hồi</span>
                  <span className="num">Hạn {dateTime(fb.due)}</span>
                </div>
                <Progress value={done ? 100 : elapsed} tone={done ? 'fresh' : sla.state === 'overdue' ? 'danger' : sla.state === 'near' ? 'warning' : 'fresh'} />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button variant="secondary" icon={RefreshCcw} disabled={done} onClick={() => setExchangeOpen(true)}>Đổi trả</Button>
                <Button
                  variant="secondary"
                  icon={Undo2}
                  disabled={done || refundDisabled}
                  title={refundDisabled ? 'Cần quyền “Hoàn tiền” (chỉ Chủ tiệm)' : undefined}
                  onClick={() => setRefundOpen(true)}
                >
                  Hoàn tiền
                </Button>
              </div>
              {!done && !refundDisabled && (
                <Field label="Số tiền hoàn dự kiến" hint={orderLine ? `Giá trị dòng hàng: ${money(lineAmount(orderLine))}` : undefined}>
                  <Input value={refundAmount} onChange={(e) => setRefundAmount(e.target.value.replace(/\D/g, ''))} suffix="₫" className="num" />
                </Field>
              )}
              <Button block variant="fresh" icon={CheckCircle2} disabled={done} onClick={() => setCloseOpen(true)}>Đóng phản ánh</Button>
              {refundDisabled && <p className="text-xs text-ink-subtle flex items-center gap-1"><Lock className="size-3" />Hoàn tiền chỉ Chủ tiệm thực hiện.</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Liên kết" />
            <div className="space-y-4 text-sm">
              <div>
                <p className="text-xs text-ink-muted mb-1">Khách hàng</p>
                {c ? (
                  <div className="flex items-center gap-2">
                    <Avatar name={c.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/app/customers/${c.id}`} className="font-medium hover:text-primary">{c.name}</Link>
                      <p className="num text-xs text-ink-muted">{canView ? c.phone : maskPhone(c.phone)}</p>
                    </div>
                    {canView && <Button size="xs" variant="ghost" icon={Phone} onClick={() => toast(`Đang gọi ${c.phone}…`)}>Gọi</Button>}
                  </div>
                ) : (
                  <p className="flex items-center gap-2 text-ink-muted"><User className="size-4" />Khách vãng lai · <span className="num">{fb.guestPhone}</span></p>
                )}
              </div>
              {fb.orderId && (
                <div>
                  <p className="text-xs text-ink-muted mb-1">Đơn hàng</p>
                  <Link to={`/app/orders/${fb.orderId}`} className="inline-flex items-center gap-1 num font-medium text-primary hover:underline">
                    {fb.orderId}
                    <ExternalLink className="size-3" />
                  </Link>
                  {orderLine && <p className="text-xs text-ink-muted mt-0.5">Dòng hàng: <Money value={lineAmount(orderLine)} /></p>}
                </div>
              )}
              {product && (
                <div>
                  <p className="text-xs text-ink-muted mb-1">Sản phẩm</p>
                  <div className="flex items-center gap-2">
                    <ProductThumb product={product} size="sm" />
                    <span>{product.name}</span>
                  </div>
                </div>
              )}
              <div>
                <p className="text-xs text-ink-muted mb-1">Lô / mã gói</p>
                {lot || fb.packCode ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {lot && <LotChip lot={lot} to={`/app/trace?q=${lot.id}`} />}
                    {lot && <LotStatusBadge status={lot.status} />}
                    <PackChip code={fb.packCode} />
                  </div>
                ) : (
                  <p className="text-xs text-ink-subtle italic">Chưa xác định lô — cần đối chiếu đơn.</p>
                )}
                {lot && (
                  <Link to={`/app/trace?q=${fb.packCode ?? lot.id}`} className="text-xs text-primary hover:underline mt-1.5 inline-block">Truy xuất chuỗi nguồn gốc →</Link>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>

      <ExchangeModal
        open={exchangeOpen}
        onClose={() => setExchangeOpen(false)}
        defaultProduct={fb.productId}
        onConfirm={({ productId, qty, note }) => {
          setExchangeOpen(false)
          addThread({ kind: 'system', text: `Tạo phiếu đổi trả: ${productOf(productId)?.name} × ${qty}${note ? ` — ${note}` : ''}` }, { status: 'processing' })
          toast('Đã tạo phiếu đổi trả — hàng trả ghi vào hao hụt & hủy')
        }}
      />

      <ReasonModal
        open={refundOpen}
        onClose={() => setRefundOpen(false)}
        title={`Hoàn tiền ${money(Number(refundAmount) || 0)}`}
        description={`Hoàn tiền cho ${c?.name ?? 'khách'} liên kết ${fb.orderId ?? 'phản ánh'} — giao dịch sẽ chờ đối soát.`}
        reasons={REFUND_REASONS}
        confirmLabel="Xác nhận hoàn tiền"
        danger
        onConfirm={({ reason, note }) => {
          setRefundOpen(false)
          addThread({ kind: 'system', text: `Hoàn tiền ${money(Number(refundAmount) || 0)} — ${reason}${note ? `: ${note}` : ''}` }, { status: 'processing' })
          toast(`Đã tạo lệnh hoàn ${money(Number(refundAmount) || 0)}`)
        }}
      />

      <CloseModal
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        onConfirm={({ outcome, note }) => {
          setCloseOpen(false)
          const resolution = note ? `${outcome} — ${note}` : outcome
          addThread({ kind: 'system', text: `Đóng phản ánh: ${resolution}` }, { status: 'resolved', resolution })
          toast('Đã đóng phản ánh')
        }}
      />
    </>
  )
}

function ThreadItem({ t }) {
  if (t.kind === 'system') {
    return (
      <li className="flex items-center gap-2 text-xs text-ink-muted pl-1">
        <span className="size-1.5 rounded-full bg-ink-subtle" />
        <span>{t.text}</span>
        <span className="num text-ink-subtle">· {t.by} · {dateTime(t.at)}</span>
      </li>
    )
  }
  const customer = t.kind === 'customer'
  return (
    <li className={clsx('flex gap-3', !customer && 'flex-row-reverse text-right')}>
      <Avatar name={t.by} size="sm" />
      <div className={clsx('max-w-[80%] rounded-lg px-3 py-2', customer ? 'bg-canvas' : t.kind === 'internal' ? 'bg-warning-soft border border-warning/20' : 'bg-info-soft')}>
        <div className={clsx('flex items-center gap-2 text-xs mb-0.5', !customer && 'justify-end')}>
          <span className="font-medium">{t.by}</span>
          {t.kind === 'internal' && <Badge tone="warning" dot={false} className="!text-[10px]">Nội bộ</Badge>}
          {t.kind === 'reply' && <Badge tone="info" dot={false} className="!text-[10px]">Đã gửi khách</Badge>}
          <span className="num text-ink-subtle">{dateTime(t.at)}</span>
        </div>
        <p className="text-sm text-left">{t.text}</p>
      </div>
    </li>
  )
}

function ExchangeModal({ open, onClose, defaultProduct, onConfirm }) {
  const [productId, setProductId] = useState(defaultProduct ?? '')
  const [qty, setQty] = useState('1')
  const [note, setNote] = useState('')
  const valid = productId && Number(qty) > 0
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tạo phiếu đổi trả"
      subtitle="Hàng trả về được ghi vào Hao hụt & hủy, không nhập lại kho bán"
      footer={<><Button variant="secondary" onClick={onClose}>Hủy</Button><Button disabled={!valid} onClick={() => onConfirm({ productId, qty, note })}>Tạo phiếu</Button></>}
    >
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Sản phẩm đổi" required className="sm:col-span-2">
          <Select value={productId} onChange={(e) => setProductId(e.target.value)} placeholder="Chọn sản phẩm" options={products.filter((p) => p.status === 'selling').map((p) => ({ value: p.id, label: p.name }))} />
        </Field>
        <Field label="Số lượng / phần" required>
          <Input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} className="num" />
        </Field>
        <Field label="Ghi chú" className="sm:col-span-3">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Giao kèm đơn chiều nay, thu hồi gói cũ" />
        </Field>
      </div>
    </Modal>
  )
}

function CloseModal({ open, onClose, onConfirm }) {
  const [outcome, setOutcome] = useState('')
  const [note, setNote] = useState('')
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Đóng phản ánh"
      footer={<><Button variant="secondary" onClick={onClose}>Hủy</Button><Button variant="fresh" disabled={!outcome} onClick={() => onConfirm({ outcome, note })}>Đóng phản ánh</Button></>}
    >
      <div className="space-y-3">
        <Field label="Kết quả xử lý" required>
          <Select value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Chọn kết quả" options={OUTCOMES} />
        </Field>
        <Field label="Ghi chú" hint="Kết quả được lưu vào lịch sử khách và báo cáo chất lượng.">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

