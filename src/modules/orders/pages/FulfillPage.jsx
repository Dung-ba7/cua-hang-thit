import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, CheckCircle2, Circle, Plus, QrCode, Replace, RotateCcw, Scale, Send, Trash2, X } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Checkbox, EmptyState, ExpiryTag, Field, Input, LotChip, Modal, Money, PageHeader, ProductThumb, Select, Textarea, Weight, useToast } from '@/components/ui'
import { productOf } from '@/mocks/data'
import { diffPct, pct, time, weight as fmtWeight } from '@/lib/format'
import { useSession } from '@/lib/session'
import { nowIso, updateOrder, useOrder } from '../store'
import { POLICY, findLot, linePortions, lotsForProduct, orderCustomer, packCode, paidAmount, provisionalLine, sellableProducts } from '../mocks'
import { LabelPreviewModal, OrderBadges, SlotTag } from '../components/OrderBits'

const TOL = POLICY.weightTolerance
let uid = 0
const newId = () => `pt${++uid}`

function initLines(order) {
  return order.lines.map((l, i) => {
    const p = productOf(l.productId)
    const kg = p?.unit === 'kg'
    return {
      key: `l${i}`,
      productId: l.productId,
      orderedWeight: l.orderedWeight,
      qty: l.qty ?? 1,
      prep: l.prep,
      prepDone: l.actualWeight != null || !l.prep,
      removed: !!l.removed,
      note: l.note,
      substituteFor: l.substituteFor,
      lotId: kg ? null : l.lotId ?? null,
      portions: kg ? linePortions(l).map((pt) => ({ id: newId(), lotId: pt.lotId, weight: pt.weight ?? '' })) : [],
    }
  })
}

const isKgLine = (l) => productOf(l.productId)?.unit === 'kg'
const actualOf = (l) => {
  const ws = l.portions.map((p) => Number(p.weight)).filter((w) => w > 0)
  return ws.length ? ws.reduce((s, w) => s + w, 0) : null
}
const amountOf = (l) => {
  const p = productOf(l.productId)
  if (l.removed || !p) return 0
  if (p.unit === 'kg') return Math.round(((actualOf(l) ?? l.orderedWeight ?? 0) / 1000) * p.price)
  return l.qty * p.price
}
const overOf = (l) => {
  if (!isKgLine(l) || l.removed) return false
  const a = actualOf(l)
  return a != null && l.orderedWeight && Math.abs(diffPct(l.orderedWeight, a)) > TOL
}
const needsLot = (l) => productOf(l.productId)?.storage !== 'ambient'

export default function FulfillPage() {
  const { id } = useParams()
  const order = useOrder(id)
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useSession()
  const [lines, setLines] = useState(() => (order ? initLines(order) : []))
  const [packNote, setPackNote] = useState(order?.packNote ?? '')
  const [labelsOpen, setLabelsOpen] = useState(false)
  const [subFor, setSubFor] = useState(null)

  useEffect(() => {
    if (order?.status === 'confirmed') updateOrder(order.id, { status: 'preparing' }, { title: 'Bắt đầu soạn hàng', description: `Người soạn: ${user.name}`, tone: 'warning' }, user.name)
  }, [order?.id, order?.status, user.name])

  const setLine = (key, patch) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...(typeof patch === 'function' ? patch(l) : patch) } : l)))

  const summary = useMemo(() => {
    if (!order) return {}
    const provisional = order.lines.filter((l) => !l.substituteFor).reduce((s, l) => s + provisionalLine(l), 0) + (order.fee ?? 0)
    const current = lines.reduce((s, l) => s + amountOf(l), 0) + (order.fee ?? 0)
    const active = lines.filter((l) => !l.removed)
    const unweighed = active.filter((l) => isKgLine(l) && actualOf(l) == null)
    const noLot = active.filter((l) => (isKgLine(l) ? l.portions.some((p) => !p.lotId) : needsLot(l) && !l.lotId))
    const prepPending = active.filter((l) => l.prep && !l.prepDone)
    const over = active.filter(overOf)
    const changed = lines.filter((l) => l.substituteFor || l.removed)
    return { provisional, current, diff: current - provisional, unweighed, noLot, prepPending, over, changed, active }
  }, [lines, order])

  if (!order)
    return (
      <Card>
        <EmptyState title={`Không tìm thấy đơn ${id}`} action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/app/orders')}>Về danh sách đơn</Button>} />
      </Card>
    )

  const cust = orderCustomer(order)
  const locked = ['ready', 'delivering', 'completed', 'cancelled', 'failed', 'returned'].includes(order.status)
  const needsConfirm = summary.over.length > 0 || summary.changed.length > 0
  const accepted = !!order.customerAccepted
  const awaiting = order.status === 'awaiting_customer'
  const paid = paidAmount(order)
  const balance = summary.current - paid
  const allWeighed = summary.unweighed.length === 0 && summary.noLot.length === 0
  const canFinalize = !locked && allWeighed && summary.prepPending.length === 0 && (!needsConfirm || accepted) && summary.active.length > 0

  const serializeLines = () =>
    lines.map((l) => {
      if (isKgLine(l)) {
        const portions = l.portions.filter((p) => Number(p.weight) > 0).map((p) => ({ lotId: p.lotId, weight: Number(p.weight) }))
        return { productId: l.productId, orderedWeight: l.orderedWeight, actualWeight: l.removed ? null : actualOf(l), lotId: portions[0]?.lotId ?? null, portions: portions.length > 1 ? portions : undefined, prep: l.prep, removed: l.removed || undefined, substituteFor: l.substituteFor, note: l.note }
      }
      return { productId: l.productId, qty: Number(l.qty), lotId: l.lotId, removed: l.removed || undefined, substituteFor: l.substituteFor, note: l.note }
    })

  const sendConfirm = () => {
    const parts = [
      ...summary.over.map((l) => `${productOf(l.productId).name} ${fmtWeight(l.orderedWeight)} → ${fmtWeight(actualOf(l))} (${pct(diffPct(l.orderedWeight, actualOf(l)))})`),
      ...lines.filter((l) => l.substituteFor).map((l) => `${productOf(l.substituteFor).name} hết hàng → thay ${productOf(l.productId).name}`),
      ...lines.filter((l) => l.removed && !lines.some((x) => x.substituteFor === l.productId)).map((l) => `Bỏ ${productOf(l.productId).name}`),
    ]
    updateOrder(
      order.id,
      (o) => ({
        status: 'awaiting_customer',
        lines: serializeLines(),
        packNote,
        customerAccepted: false,
        confirmation: { type: summary.changed.length ? 'substitution' : 'weight', sentAt: nowIso(), channel: 'Zalo', attempts: (o.confirmation?.attempts ?? 0) + 1, message: parts.join('; '), before: summary.provisional, after: summary.current },
      }),
      { title: 'Gửi yêu cầu khách xác nhận', description: parts.join('; '), tone: 'warning' },
      user.name,
    )
    toast(`Đã gửi yêu cầu xác nhận tới ${cust.name} qua Zalo`)
  }

  const finalize = () => {
    const pm = order.payMethod
    const payment = pm === 'cod' ? 'cod_pending' : pm === 'debt' ? 'owe' : balance > 0 ? 'owe' : balance < 0 ? 'partial_refund' : 'paid'
    updateOrder(
      order.id,
      { status: 'ready', lines: serializeLines(), packNote, payment },
      { title: 'Chốt tiền & sẵn sàng', description: `Tổng chốt ${summary.current.toLocaleString('vi-VN')} ₫ (tạm tính ${summary.provisional.toLocaleString('vi-VN')} ₫)`, tone: 'fresh' },
      user.name,
    )
    toast(`Đã chốt ${order.id} — sẵn sàng ${order.fulfillment === 'delivery' ? 'giao' : 'cho khách nhận'}`)
    navigate(`/app/orders/${order.id}`)
  }

  const labels = (() => {
    const out = []
    lines
      .filter((l) => !l.removed)
      .forEach((l) => {
        const p = productOf(l.productId)
        if (isKgLine(l))
          l.portions
            .filter((pt) => Number(pt.weight) > 0 && pt.lotId)
            .forEach((pt) => out.push({ code: packCode(order.id, out.length), product: p, weight: Number(pt.weight), lotId: pt.lotId, expiry: findLot(pt.lotId)?.expiry, prep: l.prep, price: Math.round((Number(pt.weight) / 1000) * p.price) }))
        else if (l.lotId) out.push({ code: packCode(order.id, out.length), product: p, qty: l.qty, lotId: l.lotId, expiry: findLot(l.lotId)?.expiry, price: l.qty * p.price })
      })
    return out
  })()

  const doSubstitute = ({ productId, orderedWeight, qty }) => {
    const target = subFor
    setLines((ls) => {
      const idx = ls.findIndex((l) => l.key === target.key)
      const next = ls.map((l) => (l.key === target.key ? { ...l, removed: true, note: 'Thay thế' } : l))
      const p = productOf(productId)
      next.splice(idx + 1, 0, { key: `s${Date.now()}`, productId, orderedWeight: p.unit === 'kg' ? Number(orderedWeight) : undefined, qty: Number(qty) || 1, prep: target.prep && p.prep?.includes(target.prep) ? target.prep : p.prep?.[0], prepDone: !p.prep?.length, substituteFor: target.productId, lotId: null, portions: [] })
      return next
    })
    setSubFor(null)
    toast('Đã thêm sản phẩm thay thế — cần khách xác nhận')
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Đơn hàng', to: '/app/orders' }, { label: order.id, to: `/app/orders/${order.id}` }, { label: 'Soạn hàng' }]}
        title={`Soạn hàng ${order.id}`}
        badge={<OrderBadges order={order} />}
        subtitle={
          <span className="inline-flex items-center gap-2 flex-wrap">
            {cust.name} · {order.fulfillment === 'delivery' ? 'Giao hàng' : 'Nhận tại tiệm'} <SlotTag slot={order.slot} />
          </span>
        }
        actions={
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(`/app/orders/${order.id}`)}>
            Chi tiết đơn
          </Button>
        }
      />

      {locked && (
        <Alert tone="info" title="Đơn đã chốt" className="mb-4">
          Đơn ở trạng thái không thể soạn lại. Xem ở trang chi tiết đơn.
        </Alert>
      )}
      {cust.note && (
        <Alert tone="warning" title="Lưu ý của khách" className="mb-4">
          {cust.note}
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-4">
          {lines.map((l) => (
            <LineCard key={l.key} line={l} disabled={locked} onChange={(patch) => setLine(l.key, patch)} onSubstitute={() => setSubFor(l)} />
          ))}
          <Card>
            <Field label="Ghi chú đóng gói" hint="In trên phiếu soạn và hiển thị cho shipper">
              <Textarea value={packNote} onChange={(e) => setPackNote(e.target.value)} rows={2} placeholder="VD: chia 2 túi, để riêng nội tạng, thêm đá gel…" disabled={locked} />
            </Field>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-4">
          {needsConfirm && !accepted && (
            <Alert tone="warning" title="Cần khách xác nhận chênh lệch">
              <ul className="list-disc pl-4 space-y-0.5 mt-1">
                {summary.over.map((l) => (
                  <li key={l.key}>
                    {productOf(l.productId).name}: {pct(diffPct(l.orderedWeight, actualOf(l)))} (ngưỡng ±{TOL}%)
                  </li>
                ))}
                {lines
                  .filter((l) => l.substituteFor)
                  .map((l) => (
                    <li key={l.key}>
                      Thay {productOf(l.substituteFor).name} → {productOf(l.productId).name}
                    </li>
                  ))}
                {lines
                  .filter((l) => l.removed && !lines.some((x) => x.substituteFor === l.productId))
                  .map((l) => (
                    <li key={l.key}>Bỏ dòng {productOf(l.productId).name}</li>
                  ))}
              </ul>
              {awaiting ? (
                <p className="mt-2 text-xs">
                  Đã gửi lúc {time(order.confirmation?.sentAt)} qua {order.confirmation?.channel} — đang chờ khách phản hồi.
                </p>
              ) : (
                <p className="mt-2 text-xs">Hoặc chỉnh lại: cân lại cho gần trọng lượng đặt, thay thế sản phẩm, hoặc bỏ dòng.</p>
              )}
            </Alert>
          )}
          {needsConfirm && accepted && (
            <Alert tone="fresh" title="Khách đã đồng ý chênh lệch">
              Có thể chốt tiền theo cân thực tế.
            </Alert>
          )}

          <Card>
            <CardHeader title="Tổng tiền" subtitle="Tính lại theo cân thực tế" />
            <div className="space-y-2.5 text-sm">
              <Row label="Tạm tính (khách đặt)" value={<Money value={summary.provisional} />} />
              <Row label={allWeighed ? 'Đã chốt (theo cân)' : 'Theo cân hiện tại'} value={<Money value={summary.current} strong className="text-lg" />} />
              <Row
                label="Chênh lệch"
                value={
                  <span className={clsx('num font-medium', summary.diff > 0 ? 'text-warning' : summary.diff < 0 ? 'text-fresh' : 'text-ink-muted')}>
                    {summary.diff > 0 ? '+' : ''}
                    {summary.diff.toLocaleString('vi-VN')} ₫ ({pct(summary.provisional ? (summary.diff / summary.provisional) * 100 : 0)})
                  </span>
                }
              />
              <Row label={order.payment === 'deposit' ? 'Đã tạm thu' : 'Đã thanh toán'} value={<Money value={paid} />} />
              <div className="border-t border-line pt-2.5">
                {balance >= 0 ? (
                  <Row label={<span className="font-medium text-ink">{order.payMethod === 'cod' ? 'Shipper thu COD' : 'Còn phải thu'}</span>} value={<Money value={balance} strong className="text-xl" />} />
                ) : (
                  <Row label={<span className="font-medium text-ink">Hoàn lại khách</span>} value={<Money value={-balance} strong className="text-xl text-fresh" />} />
                )}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Kiểm tra trước khi chốt" />
            <ul className="space-y-2 text-sm">
              <Check2 ok={summary.unweighed.length === 0} label={summary.unweighed.length ? `Còn ${summary.unweighed.length} dòng chưa cân` : 'Đã cân tất cả dòng theo cân'} />
              <Check2 ok={summary.noLot.length === 0} label={summary.noLot.length ? `${summary.noLot.length} dòng chưa chọn lô` : 'Đã chọn lô cho tất cả dòng'} />
              <Check2 ok={summary.prepPending.length === 0} label={summary.prepPending.length ? `${summary.prepPending.length} dòng chưa xong sơ chế` : 'Sơ chế xong'} />
              <Check2 ok={!needsConfirm || accepted} label={!needsConfirm ? `Chênh lệch trong ngưỡng ±${TOL}%` : accepted ? 'Khách đã đồng ý chênh lệch' : 'Chờ khách xác nhận chênh lệch'} />
            </ul>
            <div className="mt-4 space-y-2">
              {needsConfirm && !accepted && (
                <Button block variant={awaiting ? 'secondary' : 'primary'} icon={Send} onClick={sendConfirm} disabled={locked || !allWeighed} title={!allWeighed ? 'Cân & chọn lô đầy đủ trước khi gửi' : undefined}>
                  {awaiting ? 'Gửi lại yêu cầu xác nhận' : 'Gửi yêu cầu xác nhận'}
                </Button>
              )}
              <Button block variant="secondary" icon={QrCode} onClick={() => setLabelsOpen(true)} disabled={labels.length === 0}>
                In tem QR ({labels.length})
              </Button>
              <Button block variant="fresh" size="lg" icon={Check} onClick={finalize} disabled={!canFinalize}>
                Chốt tiền & sẵn sàng
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <LabelPreviewModal open={labelsOpen} onClose={() => setLabelsOpen(false)} labels={labels} orderId={order.id} />
      {subFor && <SubstituteModal line={subFor} onClose={() => setSubFor(null)} onConfirm={doSubstitute} />}
    </>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-muted">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  )
}

function Check2({ ok, label }) {
  return (
    <li className={clsx('flex items-center gap-2', ok ? 'text-ink' : 'text-ink-muted')}>
      {ok ? <CheckCircle2 className="size-4 text-fresh" /> : <Circle className="size-4 text-warning" />}
      {label}
    </li>
  )
}

function LineCard({ line: l, disabled, onChange, onSubstitute }) {
  const p = productOf(l.productId)
  const kg = p?.unit === 'kg'
  const lotOptions = useMemo(() => lotsForProduct(l.productId), [l.productId])
  const usable = lotOptions.filter((x) => !x.blocked)
  const actual = kg ? actualOf(l) : null
  const d = kg && actual != null && l.orderedWeight ? diffPct(l.orderedWeight, actual) : null
  const over = d != null && Math.abs(d) > TOL
  const prov = provisionalLine(l)
  const amount = amountOf(l)
  const [reading, setReading] = useState(null)
  const usedLots = l.portions.map((pt) => pt.lotId)

  const addPortion = (lotId) => onChange((x) => ({ portions: [...x.portions, { id: newId(), lotId, weight: '' }] }))
  const setPortion = (pid, patch) => onChange((x) => ({ portions: x.portions.map((pt) => (pt.id === pid ? { ...pt, ...patch } : pt)) }))
  const removePortion = (pid) => onChange((x) => ({ portions: x.portions.filter((pt) => pt.id !== pid) }))

  const readScale = (pid) => {
    const others = l.portions.filter((pt) => pt.id !== pid).reduce((s, pt) => s + (Number(pt.weight) || 0), 0)
    const pt = l.portions.find((x) => x.id === pid)
    const lot = lotOptions.find((x) => x.id === pt.lotId)
    const remaining = Math.max(50, (l.orderedWeight ?? 500) - others)
    const noise = 1 + (Math.random() * 0.12 - 0.03)
    let w = Math.round((remaining * noise) / 5) * 5
    if (lot) w = Math.min(w, lot.available)
    setReading({ pid, w })
    setPortion(pid, { weight: w })
  }

  if (l.removed)
    return (
      <Card className="opacity-70">
        <div className="flex items-center gap-3">
          <ProductThumb product={p} size="sm" />
          <div className="flex-1">
            <p className="font-medium line-through text-ink-muted">{p?.name}</p>
            <p className="text-xs text-ink-subtle">
              {l.note === 'Thay thế' ? 'Đã thay bằng sản phẩm khác' : 'Đã bỏ dòng'} · {kg ? fmtWeight(l.orderedWeight) : `x${l.qty}`}
            </p>
          </div>
          {!disabled && l.note !== 'Thay thế' && (
            <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => onChange({ removed: false, note: undefined })}>
              Khôi phục
            </Button>
          )}
        </div>
      </Card>
    )

  return (
    <Card className={clsx(over && 'border-warning/60')}>
      <div className="flex items-start gap-3">
        <ProductThumb product={p} size="lg" />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold text-base">{p?.name}</h3>
                {l.substituteFor && <Badge tone="warning">Thay cho {productOf(l.substituteFor)?.name}</Badge>}
                {over && <Badge tone="warning">Vượt ±{TOL}%</Badge>}
              </div>
              <p className="text-xs text-ink-muted mt-0.5">
                Đặt: <span className="num font-medium text-ink">{kg ? fmtWeight(l.orderedWeight) : `${l.qty} ${p?.unit === 'tray' ? 'khay' : p?.unit === 'portion' ? 'phần' : 'gói'}`}</span> · <Money value={p?.price} />
                {kg ? '/kg' : ''}
              </p>
            </div>
            <div className="text-right">
              {kg && actual != null ? (
                <>
                  <p className="num text-2xl font-bold leading-none">{fmtWeight(actual)}</p>
                  <p className={clsx('num text-xs mt-1 font-semibold', over ? 'text-warning' : 'text-fresh')}>
                    {pct(d)} so với đặt
                  </p>
                </>
              ) : kg ? (
                <p className="text-sm text-ink-subtle italic">Chưa cân</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {kg ? (
        <div className="mt-4 space-y-3">
          <div>
            <p className="text-xs font-medium text-ink-muted mb-1.5">Chọn lô (FEFO — HSD gần nhất trước)</p>
            <div className="rounded-md border border-line divide-y divide-line">
              {lotOptions.length === 0 && <p className="px-3 py-3 text-xs text-ink-subtle">Không có lô nào của sản phẩm này.</p>}
              {lotOptions.map((lot) => {
                const used = usedLots.includes(lot.id)
                const suggested = !lot.blocked && lot.id === usable[0]?.id
                return (
                  <div key={lot.id} className={clsx('flex items-center gap-3 px-3 py-2 text-sm', lot.blocked && 'opacity-55 bg-surface-muted')}>
                    <LotChip lot={lot} />
                    <ExpiryTag expiry={lot.expiry} />
                    {suggested && <Badge tone="fresh" dot={false}>Gợi ý FEFO</Badge>}
                    <span className="text-xs text-ink-muted hidden md:inline">{lot.location}</span>
                    <span className="ml-auto text-xs text-ink-muted num whitespace-nowrap">{lot.blocked ? <span className="text-danger font-sans">{lot.blocked}</span> : <>Khả dụng {fmtWeight(lot.available)}</>}</span>
                    <Button size="xs" variant={used ? 'ghost' : 'secondary'} icon={used ? Check : Plus} disabled={disabled || !!lot.blocked || used} title={lot.blocked ?? (used ? 'Đã thêm lô này' : undefined)} onClick={() => addPortion(lot.id)}>
                      {used ? 'Đã chọn' : 'Lấy từ lô'}
                    </Button>
                  </div>
                )
              })}
            </div>
            {usable.length === 0 && (
              <Alert tone="danger" className="mt-2" title="Không có lô khả dụng">
                Thay thế sản phẩm hoặc bỏ dòng và báo khách.
              </Alert>
            )}
          </div>

          {l.portions.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-muted">Cân theo lô {l.portions.length > 1 && <span className="text-ink-subtle">· một dòng xuất từ {l.portions.length} lô</span>}</p>
              {l.portions.map((pt) => (
                <div key={pt.id} className="flex items-center gap-2 flex-wrap rounded-md bg-surface-muted border border-line px-3 py-2">
                  <LotChip lot={findLot(pt.lotId)} />
                  <Input className="w-32" type="number" min={0} step={5} value={pt.weight} onChange={(e) => setPortion(pt.id, { weight: e.target.value })} suffix="g" size="sm" disabled={disabled} aria-label="Trọng lượng" />
                  <Button size="sm" variant="dark" icon={Scale} onClick={() => readScale(pt.id)} disabled={disabled}>
                    Đọc cân
                  </Button>
                  {reading?.pid === pt.id && <span className="num text-xs text-fresh">Cân ổn định: {fmtWeight(reading.w)}</span>}
                  <button className="ml-auto text-ink-subtle hover:text-danger disabled:opacity-40" onClick={() => removePortion(pt.id)} disabled={disabled} aria-label="Bỏ phần lô">
                    <X className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4 grid sm:grid-cols-2 gap-3">
          <Field label={needsLot(l) ? 'Lô / mẻ sơ chế' : 'Lô (không bắt buộc với hàng khô)'}>
            <Select
              value={l.lotId ?? ''}
              onChange={(e) => onChange({ lotId: e.target.value || null })}
              placeholder="Chọn lô"
              disabled={disabled}
              options={lotOptions.map((lot) => ({ value: lot.id, label: `${lot.id} · HSD ${lot.expiry.slice(8, 10)}/${lot.expiry.slice(5, 7)}${lot.blocked ? ` — ${lot.blocked}` : ` · còn ${lot.available}`}`, disabled: !!lot.blocked }))}
            />
          </Field>
          <Field label="Số lượng">
            <Input type="number" min={1} value={l.qty} onChange={(e) => onChange({ qty: e.target.value })} disabled={disabled} />
          </Field>
        </div>
      )}

      <div className="mt-4 pt-3 border-t border-line flex flex-wrap items-center gap-x-5 gap-y-2">
        {l.prep ? <Checkbox label={`Sơ chế xong: ${l.prep}`} checked={l.prepDone} onChange={(e) => onChange({ prepDone: e.target.checked })} disabled={disabled} /> : <span className="text-xs text-ink-subtle">Không cần sơ chế</span>}
        <span className="text-sm ml-auto">
          {kg && actual != null && amount !== prov && (
            <span className="text-ink-subtle mr-2">
              <Money value={prov} className="line-through" /> →
            </span>
          )}
          <Money value={amount} strong />
        </span>
      </div>
      {(over || usable.length === 0 || l.substituteFor) && !disabled && (
        <div className="mt-3 flex gap-2">
          {!l.substituteFor && (
            <Button size="sm" variant="secondary" icon={Replace} onClick={onSubstitute}>
              Thay thế sản phẩm
            </Button>
          )}
          <Button size="sm" variant="danger" icon={Trash2} onClick={() => onChange({ removed: true, note: 'Bỏ dòng' })}>
            Bỏ dòng
          </Button>
        </div>
      )}
      {kg && actual != null && <WeightHint ordered={l.orderedWeight} actual={actual} />}
    </Card>
  )
}

function WeightHint({ ordered, actual }) {
  const lo = Math.round(ordered * (1 - TOL / 100))
  const hi = Math.round(ordered * (1 + TOL / 100))
  return (
    <p className="text-[11px] text-ink-subtle mt-2">
      Khoảng không cần hỏi khách: <Weight grams={lo} /> – <Weight grams={hi} /> (±{TOL}% theo chính sách cửa hàng){actual > hi || actual < lo ? ' — có thể cắt bớt/bù thêm để vào ngưỡng.' : ''}
    </p>
  )
}

function SubstituteModal({ line, onClose, onConfirm }) {
  const orig = productOf(line.productId)
  const options = sellableProducts.filter((p) => p.id !== orig.id && (p.category === orig.category || p.unit === orig.unit))
  const [productId, setProductId] = useState(options.find((p) => p.category === orig.category)?.id ?? options[0]?.id)
  const p = productOf(productId)
  const [orderedWeight, setW] = useState(line.orderedWeight ?? 500)
  const [qty, setQty] = useState(1)
  const before = provisionalLine({ productId: orig.id, orderedWeight: line.orderedWeight, qty: line.qty })
  const after = p ? provisionalLine({ productId, orderedWeight: Number(orderedWeight), qty: Number(qty) }) : 0
  return (
    <Modal
      open
      onClose={onClose}
      title={`Thay thế ${orig.name}`}
      subtitle="Sản phẩm thay thế cần khách xác nhận trước khi chốt tiền"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={() => onConfirm({ productId, orderedWeight, qty })} disabled={!p}>
            Thêm sản phẩm thay thế
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Sản phẩm thay thế">
          <Select value={productId} onChange={(e) => setProductId(e.target.value)} options={options.map((x) => ({ value: x.id, label: `${x.name} — ${x.price.toLocaleString('vi-VN')} ₫` }))} />
        </Field>
        {p?.unit === 'kg' ? (
          <Field label="Trọng lượng">
            <Input type="number" value={orderedWeight} step={p.step} onChange={(e) => setW(e.target.value)} suffix="g" />
          </Field>
        ) : (
          <Field label="Số lượng">
            <Input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
        )}
        <div className="rounded-md bg-surface-muted border border-line p-3 text-sm flex justify-between">
          <span className="text-ink-muted">Trước → sau</span>
          <span>
            <Money value={before} muted /> → <Money value={after} strong />
          </span>
        </div>
      </div>
    </Modal>
  )
}
