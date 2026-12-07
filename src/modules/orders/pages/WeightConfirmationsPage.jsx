import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BellRing, Check, Clock, MessageSquare, Phone, Scale, ThumbsDown, ThumbsUp, Timer } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Modal, Money, PageHeader, ProductThumb, Select, StatCard, Tabs, Textarea, WeightDiff, useToast } from '@/components/ui'
import { productOf } from '@/mocks/data'
import { dateTime, time } from '@/lib/format'
import { useSession } from '@/lib/session'
import { minutesSince, nowIso, updateOrder, useOrders } from '../store'
import { POLICY, finalTotal, isKg, orderCustomer, provisionalTotal } from '../mocks'
import { SlotTag } from '../components/OrderBits'

const TYPE = { weight: { label: 'Chênh lệch cân', tone: 'warning' }, substitution: { label: 'Thay thế sản phẩm', tone: 'info' }, shortage: { label: 'Thiếu hàng', tone: 'danger' } }

// Các yêu cầu đã xử lý trong ngày (minh họa)
const RESOLVED_SEED = [
  { id: 'DH-24120311', customer: 'Lê Quốc Huy', type: 'weight', before: 420000, after: 424200, outcome: 'Khách đồng ý', by: 'Phạm Thị Lan', at: '2026-12-03T06:20:00', note: 'Đồng ý qua Zalo' },
  { id: 'DH-24120306', customer: 'Đinh Công Trứ', type: 'weight', before: 315000, after: 336750, outcome: 'Khách đồng ý', by: 'Phạm Thị Lan', at: '2026-12-03T07:40:00', note: 'Gọi điện xác nhận' },
  { id: 'DH-24120302', customer: 'Trần Thị Mai', type: 'substitution', before: 210000, after: 0, outcome: 'Khách từ chối — bỏ dòng', by: 'Lê Thị Hòa', at: '2026-12-03T06:05:00', note: 'Không muốn thay đùi gà bằng ức gà' },
]

export default function WeightConfirmationsPage() {
  const orders = useOrders()
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useSession()
  const [tab, setTab] = useState('waiting')
  const [resolved, setResolved] = useState(RESOLVED_SEED)
  const [decide, setDecide] = useState(null) // { order, accept }

  const queue = useMemo(() => orders.filter((o) => o.status === 'awaiting_customer').sort((a, b) => new Date(a.confirmation?.sentAt) - new Date(b.confirmation?.sentAt)), [orders])
  const longest = queue.length ? Math.max(...queue.map((o) => minutesSince(o.confirmation?.sentAt ?? o.createdAt))) : 0
  const totalDiff = queue.reduce((s, o) => s + (finalTotal(o) - provisionalTotal(o)), 0)

  const call = (o) => toast(`Đang gọi ${orderCustomer(o).name} — ${orderCustomer(o).phone}`)
  const resend = (o) => {
    updateOrder(o.id, (x) => ({ confirmation: { ...x.confirmation, sentAt: nowIso(), attempts: (x.confirmation?.attempts ?? 1) + 1 } }), { title: 'Gửi lại thông báo xác nhận', description: `Qua ${o.confirmation?.channel ?? 'SMS'}`, tone: 'warning' }, user.name)
    toast(`Đã gửi lại thông báo cho ${orderCustomer(o).name}`)
  }

  const applyDecision = ({ outcome, note }) => {
    const { order: o, accept } = decide
    const before = provisionalTotal(o)
    if (accept) {
      updateOrder(o.id, { status: 'preparing', customerAccepted: true }, { title: 'Khách đồng ý chênh lệch', description: [outcome, note].filter(Boolean).join(' — '), tone: 'fresh' }, user.name)
    } else if (outcome === 'Hủy đơn') {
      updateOrder(o.id, { status: 'cancelled', cancelReason: 'Khách từ chối chênh lệch', delivery: 'none', payment: o.deposit > 0 ? 'partial_refund' : o.payment }, { title: 'Hủy đơn', description: `Khách từ chối chênh lệch${note ? ` — ${note}` : ''}`, tone: 'danger' }, user.name)
    } else if (outcome === 'Bỏ dòng chênh lệch / thay thế') {
      updateOrder(
        o.id,
        (x) => ({
          status: 'preparing',
          customerAccepted: true,
          lines: x.lines.map((l) => {
            const over = isKg(l) && l.actualWeight != null && l.orderedWeight && Math.abs((l.actualWeight - l.orderedWeight) / l.orderedWeight) * 100 > POLICY.weightTolerance
            return l.substituteFor || over ? { ...l, removed: true, note: 'Khách từ chối' } : l
          }),
        }),
        { title: 'Khách từ chối — bỏ dòng', description: note, tone: 'warning' },
        user.name,
      )
    } else {
      updateOrder(o.id, { status: 'preparing', customerAccepted: false }, { title: 'Khách từ chối — cân lại', description: `Cắt/bù lại cho đúng trọng lượng đặt${note ? ` — ${note}` : ''}`, tone: 'warning' }, user.name)
    }
    setResolved((r) => [{ id: o.id, customer: orderCustomer(o).name, type: o.confirmation?.type ?? 'weight', before, after: finalTotal(o), outcome: accept ? 'Khách đồng ý' : `Khách từ chối — ${outcome.toLowerCase()}`, by: user.name, at: nowIso(), note }, ...r])
    toast(accept ? `${o.id}: khách đồng ý — có thể chốt tiền` : `${o.id}: đã ghi nhận khách từ chối`, accept ? 'fresh' : 'danger')
    setDecide(null)
  }

  return (
    <>
      <PageHeader
        title="Xác nhận chênh lệch"
        subtitle={`Đơn chờ khách đồng ý chênh lệch cân vượt ±${POLICY.weightTolerance}% hoặc sản phẩm thay thế`}
        breadcrumbs={[{ label: 'Bán hàng' }, { label: 'Đơn hàng', to: '/app/orders' }, { label: 'Xác nhận chênh lệch' }]}
      />
      <div className="grid sm:grid-cols-3 gap-4 mb-5">
        <StatCard label="Đang chờ khách" value={queue.length} icon={Scale} tone="warning" />
        <StatCard label="Chờ lâu nhất" value={`${longest} phút`} icon={Timer} tone={longest > 30 ? 'danger' : 'neutral'} hint={longest > 30 ? 'Nên gọi trực tiếp' : 'Trong ngưỡng'} />
        <StatCard label="Tổng chênh lệch đang chờ" value={<span className="text-xl">{(totalDiff > 0 ? '+' : '') + totalDiff.toLocaleString('vi-VN')} ₫</span>} icon={Clock} />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'waiting', label: 'Đang chờ', count: queue.length },
              { id: 'done', label: 'Đã xử lý hôm nay', count: resolved.length },
            ]}
          />
        </div>
        {tab === 'waiting' ? (
          queue.length === 0 ? (
            <EmptyState icon={Check} title="Không có đơn chờ xác nhận" description="Khi cân vượt ngưỡng hoặc cần thay thế sản phẩm, đơn sẽ xuất hiện ở đây." action={<Button variant="secondary" size="sm" onClick={() => navigate('/app/orders')}>Về đơn hàng</Button>} />
          ) : (
            <div className="divide-y divide-line">
              {queue.map((o) => (
                <QueueItem key={o.id} order={o} onCall={() => call(o)} onResend={() => resend(o)} onAccept={() => setDecide({ order: o, accept: true })} onReject={() => setDecide({ order: o, accept: false })} />
              ))}
            </div>
          )
        ) : resolved.length === 0 ? (
          <EmptyState title="Chưa xử lý yêu cầu nào hôm nay" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-muted text-left text-xs text-ink-muted">
                  <th className="px-4 py-2.5">Đơn</th>
                  <th className="px-4 py-2.5">Loại</th>
                  <th className="px-4 py-2.5 text-right">Trước</th>
                  <th className="px-4 py-2.5 text-right">Sau</th>
                  <th className="px-4 py-2.5">Kết quả</th>
                  <th className="px-4 py-2.5">Người xử lý</th>
                </tr>
              </thead>
              <tbody>
                {resolved.map((r, i) => (
                  <tr key={i} className="border-b border-line last:border-0">
                    <td className="px-4 py-3">
                      <Link to={`/app/orders/${r.id}`} className="num font-semibold hover:text-primary">
                        {r.id}
                      </Link>
                      <p className="text-xs text-ink-muted">{r.customer}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={TYPE[r.type]?.tone}>{TYPE[r.type]?.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Money value={r.before} muted />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Money value={r.after} strong />
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={r.outcome.startsWith('Khách đồng ý') ? 'fresh' : 'danger'}>{r.outcome}</Badge>
                      {r.note && <p className="text-xs text-ink-muted mt-1">{r.note}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-muted">
                      {r.by}
                      <br />
                      <span className="num">{dateTime(r.at)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {decide && <DecisionModal decide={decide} onClose={() => setDecide(null)} onConfirm={applyDecision} />}
    </>
  )
}

function QueueItem({ order: o, onCall, onResend, onAccept, onReject }) {
  const c = orderCustomer(o)
  const before = provisionalTotal(o)
  const after = finalTotal(o)
  const diff = after - before
  const waited = minutesSince(o.confirmation?.sentAt ?? o.createdAt)
  const type = TYPE[o.confirmation?.type ?? 'weight']
  const changed = o.lines.filter((l) => l.removed || l.substituteFor || (isKg(l) && l.actualWeight != null && l.orderedWeight && Math.abs((l.actualWeight - l.orderedWeight) / l.orderedWeight) * 100 > POLICY.weightTolerance))
  return (
    <div className="p-4 grid lg:grid-cols-12 gap-4">
      <div className="lg:col-span-4">
        <div className="flex items-center gap-2 flex-wrap">
          <Link to={`/app/orders/${o.id}`} className="num font-semibold text-base hover:text-primary">
            {o.id}
          </Link>
          <Badge tone={type.tone}>{type.label}</Badge>
        </div>
        <p className="text-sm mt-1 font-medium">{c.name}</p>
        <p className="num text-xs text-ink-muted">{c.phone}</p>
        <div className="flex items-center gap-2 mt-2 flex-wrap text-xs text-ink-muted">
          <SlotTag slot={o.slot} />
          <span className="inline-flex items-center gap-1">
            <MessageSquare className="size-3.5" />
            {o.confirmation?.channel ?? 'SMS'} · lần {o.confirmation?.attempts ?? 1}
          </span>
        </div>
      </div>
      <div className="lg:col-span-4 space-y-1.5">
        {changed.map((l, i) => {
          const p = productOf(l.productId)
          return (
            <div key={i} className="flex items-center gap-2 text-sm">
              <ProductThumb product={p} size="sm" />
              <div className="min-w-0">
                <p className={clsx('font-medium truncate', l.removed && 'line-through text-ink-subtle')}>{p?.name}</p>
                {l.substituteFor ? (
                  <p className="text-xs text-ink-muted">Thay cho {productOf(l.substituteFor)?.name}</p>
                ) : l.removed ? (
                  <p className="text-xs text-ink-muted">{l.note ?? 'Bỏ dòng'}</p>
                ) : (
                  <WeightDiff ordered={l.orderedWeight} actual={l.actualWeight} threshold={POLICY.weightTolerance} className="text-xs" />
                )}
              </div>
            </div>
          )
        })}
        {o.confirmation?.message && <p className="text-xs text-ink-subtle italic">“{o.confirmation.message}”</p>}
      </div>
      <div className="lg:col-span-2 text-sm">
        <div className="flex justify-between lg:block">
          <span className="text-xs text-ink-muted">Trước</span>
          <Money value={before} muted className="lg:block" />
        </div>
        <div className="flex justify-between lg:block mt-1">
          <span className="text-xs text-ink-muted">Sau</span>
          <Money value={after} strong className="lg:block text-base" />
        </div>
        <p className={clsx('num text-xs mt-1 font-medium', diff > 0 ? 'text-warning' : 'text-fresh')}>
          {diff > 0 ? '+' : ''}
          {diff.toLocaleString('vi-VN')} ₫
        </p>
        <p className={clsx('text-xs mt-2 inline-flex items-center gap-1', waited > 30 ? 'text-danger font-medium' : 'text-ink-muted')}>
          <Clock className="size-3.5" /> Chờ {waited} phút · gửi {time(o.confirmation?.sentAt)}
        </p>
      </div>
      <div className="lg:col-span-2 flex flex-col gap-2">
        <Button size="sm" variant="fresh" icon={ThumbsUp} onClick={onAccept}>
          Khách đồng ý
        </Button>
        <Button size="sm" variant="danger" icon={ThumbsDown} onClick={onReject}>
          Khách từ chối
        </Button>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={Phone} onClick={onCall} className="flex-1">
            Gọi
          </Button>
          <Button size="sm" variant="secondary" icon={BellRing} onClick={onResend} className="flex-1" title="Gửi lại thông báo">
            Gửi lại
          </Button>
        </div>
      </div>
    </div>
  )
}

function DecisionModal({ decide, onClose, onConfirm }) {
  const { order: o, accept } = decide
  const opts = accept ? ['Đồng ý qua Zalo/SMS', 'Đồng ý qua điện thoại', 'Đồng ý trực tiếp tại tiệm'] : ['Cân lại cho đúng trọng lượng đặt', 'Bỏ dòng chênh lệch / thay thế', 'Hủy đơn']
  const [outcome, setOutcome] = useState(opts[0])
  const [note, setNote] = useState('')
  return (
    <Modal
      open
      onClose={onClose}
      title={accept ? `Khách đồng ý — ${o.id}` : `Khách từ chối — ${o.id}`}
      subtitle="Kết quả được ghi vào lịch sử đơn kèm người thao tác"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button variant={accept ? 'fresh' : 'danger-solid'} onClick={() => onConfirm({ outcome, note })}>
            Ghi nhận
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="rounded-md bg-surface-muted border border-line p-3 text-sm flex justify-between">
          <span className="text-ink-muted">Tạm tính → theo cân</span>
          <span>
            <Money value={provisionalTotal(o)} muted /> → <Money value={finalTotal(o)} strong />
          </span>
        </div>
        <Field label={accept ? 'Hình thức xác nhận' : 'Xử lý tiếp'} required>
          <Select value={outcome} onChange={(e) => setOutcome(e.target.value)} options={opts} />
        </Field>
        <Field label="Ghi chú">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={accept ? 'VD: khách nhắn “ok em”' : 'VD: khách chỉ lấy đúng 1 kg'} />
        </Field>
      </div>
    </Modal>
  )
}
