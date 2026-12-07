import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Ban, Copy, FileText, PackageCheck, Printer, Send } from 'lucide-react'
import clsx from 'clsx'
import {
  Alert, Button, Can, Card, CardHeader, Divider, EmptyState, KeyValue, LotChip, Money, PageHeader, ProductThumb, ReasonModal, Steps, Table, Timeline, WeightDiff, useToast,
} from '@/components/ui'
import { dateTime, money, number, pct } from '@/lib/format'
import { lotOf, productOf, supplierOf } from '@/mocks/data'
import { isWeighed, lineValue, poOf, poOrderedTotal, poReceivedTotal } from '../mocks'
import { PoStatusBadge, Qty, unitName } from '../components/shared'

const STEP_INDEX = { draft: 0, sent: 1, receiving: 2, completed: 3 }

export default function PurchaseOrderDetail() {
  const { id } = useParams()
  return <PurchaseOrderDetailView key={id} id={id} />
}

function PurchaseOrderDetailView({ id }) {
  const navigate = useNavigate()
  const toast = useToast()
  const source = poOf(id)
  const [po, setPo] = useState(source)
  const [cancelOpen, setCancelOpen] = useState(false)

  if (!po)
    return (
      <Card>
        <EmptyState icon={FileText} title="Không tìm thấy đơn đặt hàng" description={`Mã “${id}” không tồn tại.`} action={<Button onClick={() => navigate('/app/purchase-orders')}>Về danh sách đơn</Button>} />
      </Card>
    )

  const supplier = supplierOf(po.supplierId)
  const ordered = poOrderedTotal(po)
  const received = poReceivedTotal(po)
  const pending = po.lines.filter((l) => l.received == null)
  const canReceive = ['sent', 'receiving'].includes(po.status)

  const setStatus = (status, extra = {}) => {
    const next = { ...po, status, ...extra }
    Object.assign(source, next) // đồng bộ mock trong phiên demo
    setPo(next)
  }

  const events = [
    { title: 'Tạo đơn', time: dateTime(po.createdAt), description: po.createdBy, tone: 'neutral' },
    po.status !== 'draft' && po.status !== 'cancelled' && { title: 'Đã gửi nhà cung cấp', time: dateTime(po.createdAt), description: `Qua Zalo/Email tới ${supplier?.contact}`, tone: 'info' },
    po.lines.some((l) => l.received != null) && { title: po.status === 'completed' ? 'Nhận đủ & nhập kho' : 'Nhận một phần', time: dateTime(po.receivedAt ?? po.expectedAt), description: `${po.lines.filter((l) => l.received != null).length}/${po.lines.length} dòng · tạo lô nhập`, tone: po.status === 'completed' ? 'fresh' : 'warning' },
    po.status === 'cancelled' && { title: 'Đã hủy đơn', time: '', description: po.cancelReason, tone: 'danger' },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader
        title={<span className="num">{po.id}</span>}
        badge={<PoStatusBadge status={po.status} />}
        subtitle={
          <>
            <Link to={`/app/suppliers/${po.supplierId}`} className="text-info hover:underline">
              {supplier?.name}
            </Link>{' '}
            · dự kiến giao {dateTime(po.expectedAt)}
          </>
        }
        breadcrumbs={[{ label: 'Nhập hàng' }, { label: 'Đơn đặt hàng', to: '/app/purchase-orders' }, { label: po.id }]}
        actions={
          <>
            {['draft', 'sent'].includes(po.status) && (
              <Button variant="danger" icon={Ban} onClick={() => setCancelOpen(true)}>
                Hủy đơn
              </Button>
            )}
            <Button variant="secondary" icon={Copy} onClick={() => toast(`Đã sao chép ${po.id} thành đơn nháp mới`)}>
              Đặt lại
            </Button>
            <Button variant="secondary" icon={Printer} onClick={() => toast(po.status === 'completed' ? 'Đang in phiếu nhập kho…' : 'Đang in đơn đặt hàng…')}>
              {po.status === 'completed' ? 'In phiếu nhập' : 'In đơn'}
            </Button>
            {po.status === 'draft' && (
              <Button icon={Send} onClick={() => { setStatus('sent'); toast(`Đã gửi ${po.id} tới ${supplier?.name}`) }}>
                Gửi NCC
              </Button>
            )}
            {canReceive && (
              <Button icon={PackageCheck} onClick={() => navigate(`/app/receiving/${po.id}`)}>
                Nhận hàng
              </Button>
            )}
          </>
        }
      />

      {po.status !== 'cancelled' && (
        <Card className="mb-6 py-4">
          <Steps steps={['Nháp', 'Đã gửi NCC', 'Đang nhận', 'Hoàn tất nhập kho']} current={STEP_INDEX[po.status] + (po.status === 'completed' ? 1 : 0)} />
        </Card>
      )}
      {po.status === 'cancelled' && (
        <Alert tone="danger" title="Đơn đã hủy" className="mb-6">
          {po.cancelReason || 'Không có lý do'}
        </Alert>
      )}
      {po.status === 'receiving' && (
        <Alert tone="warning" title={`Còn ${pending.length} dòng chưa nhận`} className="mb-6" action={<Button size="sm" onClick={() => navigate(`/app/receiving/${po.id}`)}>Tiếp tục nhận</Button>}>
          {pending.map((l) => productOf(l.productId)?.name).join(', ')}
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6 min-w-0">
          <Card padded={false}>
            <div className="px-5 pt-5">
              <CardHeader title="Dòng hàng: đặt vs thực nhận" subtitle="Chênh lệch trọng lượng vượt ±5% được tô cam" />
            </div>
            <Table
              rows={po.lines.map((l, i) => ({ ...l, id: i }))}
              columns={[
                {
                  key: 'product',
                  header: 'Sản phẩm',
                  render: (l) => {
                    const p = productOf(l.productId)
                    return (
                      <div className="flex items-center gap-3">
                        <ProductThumb product={p} size="sm" />
                        <div>
                          <p className="font-medium">{p?.name}</p>
                          <p className="num text-xs text-ink-muted">{p?.sku}</p>
                        </div>
                      </div>
                    )
                  },
                },
                {
                  key: 'qty',
                  header: 'Đặt → Thực nhận',
                  render: (l) =>
                    isWeighed(l.productId) ? (
                      <WeightDiff ordered={l.ordered} actual={l.received} />
                    ) : (
                      <span className="num">
                        <Qty productId={l.productId} value={l.ordered} className="text-ink-muted" /> → {l.received == null ? <span className="italic text-ink-muted">chưa nhận</span> : <Qty productId={l.productId} value={l.received} className="font-semibold" />}
                      </span>
                    ),
                },
                {
                  key: 'diff',
                  header: 'Thiếu / dư',
                  align: 'right',
                  render: (l) => {
                    if (l.received == null) return <span className="text-ink-subtle">—</span>
                    const d = l.received - l.ordered
                    if (!d) return <span className="text-xs text-fresh">Đủ</span>
                    return (
                      <span className={clsx('num text-xs', d < 0 ? 'text-danger' : 'text-info')}>
                        {d > 0 ? '+' : '−'}
                        <Qty productId={l.productId} value={Math.abs(d)} />
                      </span>
                    )
                  },
                },
                { key: 'cost', header: 'Đơn giá', align: 'right', render: (l) => <Can perm="cost.view" mode="mask"><Money value={l.unitCost} /><span className="text-xs text-ink-muted">/{unitName(l.productId)}</span></Can> },
                { key: 'amount', header: 'Thành tiền', align: 'right', render: (l) => <Can perm="cost.view" mode="mask"><Money value={lineValue(l.productId, l.received ?? l.ordered, l.unitCost)} strong={l.received != null} muted={l.received == null} /></Can> },
                { key: 'lot', header: 'Lô nhập', render: (l) => (l.lotId ? <LotChip lot={lotOf(l.lotId) ?? { id: l.lotId, expiry: '2026-12-06', status: 'active' }} to={`/app/lots/${l.lotId}`} /> : <span className="text-xs text-ink-subtle">Chưa tạo</span>) },
              ]}
            />
          </Card>

        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Tóm tắt" />
            <KeyValue
              items={[
                ['Nhà cung cấp', <Link to={`/app/suppliers/${po.supplierId}`} className="text-info hover:underline">{supplier?.name}</Link>],
                ['Người tạo', po.createdBy],
                ['Ghi chú', po.note || null],
              ]}
            />
            <Divider className="my-4" />
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-muted">Giá trị đặt</span>
                <Can perm="cost.view" mode="mask"><Money value={ordered} /></Can>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Giá trị thực nhận</span>
                <Can perm="cost.view" mode="mask"><Money value={received} strong /></Can>
              </div>
              {received > 0 && (
                <div className="flex justify-between">
                  <span className="text-ink-muted">Chênh lệch</span>
                  <Can perm="cost.view" mode="mask">
                    <span className={clsx('num', received - ordered < 0 ? 'text-danger' : 'text-ink')}>
                      {money(received - ordered)} ({pct(((received - ordered) / ordered) * 100)})
                    </span>
                  </Can>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-ink-muted">Số dòng</span>
                <span className="num">{number(po.lines.length)}</span>
              </div>
            </div>
            {canReceive && (
              <Button block className="mt-5" icon={PackageCheck} onClick={() => navigate(`/app/receiving/${po.id}`)}>
                Nhận hàng
              </Button>
            )}
          </Card>
          <Card>
            <CardHeader title="Lịch sử đơn" />
            <Timeline items={events} />
          </Card>
        </div>
      </div>

      <ReasonModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={`Hủy đơn ${po.id}`}
        description="Đơn sẽ chuyển sang trạng thái Hủy và thông báo tới nhà cung cấp. Không thể hoàn tác."
        reasons={['NCC báo hết hàng', 'Đặt nhầm số lượng', 'Đổi nhà cung cấp', 'Giá nhập thay đổi']}
        confirmLabel="Hủy đơn"
        danger
        onConfirm={({ reason, note }) => {
          setStatus('cancelled', { cancelReason: note ? `${reason} — ${note}` : reason })
          setCancelOpen(false)
          toast(`Đã hủy ${po.id}`)
        }}
      />
    </div>
  )
}
