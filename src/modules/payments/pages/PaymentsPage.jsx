import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Banknote, CopyX, CreditCard, Landmark, QrCode, RefreshCw, Smartphone, Truck, Undo2 } from 'lucide-react'
import { Badge, Button, Card, Drawer, EmptyState, FilterBar, KeyValue, Money, PageHeader, Select, StatusBadge, Switch, Table, Timeline, useToast } from '@/components/ui'
import { dateTime, time } from '@/lib/format'
import { useSession } from '@/lib/session'
import { useOrders } from '@/modules/orders/store'
import { PAY_METHODS, TXN_STATUS } from '../mocks'
import { refundedOf, updateTxn, useRefunds, useTransactions } from '../store'

const METHOD_ICON = { cash: Banknote, vietqr: QrCode, bank: Landmark, card: CreditCard, momo: Smartphone, cod: Truck }
const METHODS = ['cash', 'vietqr', 'bank', 'card', 'momo', 'cod']

export function MethodTag({ method }) {
  const Icon = METHOD_ICON[method] ?? Banknote
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <Icon className="size-4 text-ink-subtle" />
      {PAY_METHODS[method] ?? method}
    </span>
  )
}

export default function PaymentsPage() {
  const txns = useTransactions()
  const refunds = useRefunds()
  const orders = useOrders()
  const navigate = useNavigate()
  const toast = useToast()
  const { can } = useSession()
  const [q, setQ] = useState('')
  const [method, setMethod] = useState('')
  const [status, setStatus] = useState('')
  const [day, setDay] = useState('2026-12-03')
  const [dupOnly, setDupOnly] = useState(false)
  const [open, setOpen] = useState(null)

  const rows = useMemo(() => {
    const kw = q.trim().toLowerCase()
    return txns.filter((t) => {
      if (day && !t.at.startsWith(day)) return false
      if (method && t.method !== method) return false
      if (status && t.status !== status) return false
      if (dupOnly && !t.duplicates) return false
      if (kw && !`${t.id} ${t.orderId ?? ''} ${t.ref ?? ''} ${t.gatewayRef ?? ''}`.toLowerCase().includes(kw)) return false
      return true
    })
  }, [txns, q, method, status, day, dupOnly])

  const today = txns.filter((t) => t.at.startsWith('2026-12-03'))
  const kpis = METHODS.map((m) => {
    const list = today.filter((t) => t.method === m)
    return { m, amount: list.filter((t) => t.status === 'success').reduce((s, t) => s + t.amount, 0), count: list.filter((t) => t.status === 'success').length, failed: list.filter((t) => t.status === 'failed').length, pending: list.filter((t) => t.status === 'pending').length }
  })
  const grand = kpis.reduce((s, k) => s + k.amount, 0)
  const failedCount = today.filter((t) => t.status === 'failed').length
  const dupCount = today.reduce((s, t) => s + (t.duplicates ?? 0), 0)

  const orderLink = (t) =>
    t.orderId && orders.some((o) => o.id === t.orderId) ? (
      <Link to={`/app/orders/${t.orderId}`} onClick={(e) => e.stopPropagation()} className="num text-primary hover:underline">
        {t.orderId}
      </Link>
    ) : (
      <span className="num text-ink-muted">{t.orderId ?? t.ref ?? '—'}</span>
    )

  const columns = [
    {
      key: 'id',
      header: 'Giao dịch',
      render: (t) => (
        <div>
          <p className="num font-semibold">{t.id}</p>
          <p className="num text-[11px] text-ink-subtle">{dateTime(t.at)}</p>
        </div>
      ),
    },
    { key: 'kind', header: 'Loại', render: (t) => <span className="text-xs">{t.kind}</span> },
    { key: 'order', header: 'Đơn / chứng từ', render: orderLink },
    { key: 'method', header: 'Phương thức', render: (t) => <MethodTag method={t.method} /> },
    {
      key: 'amount',
      header: 'Số tiền',
      align: 'right',
      render: (t) => {
        const rf = refundedOf(t.id, refunds)
        return (
          <div>
            <Money value={t.amount} strong={t.status === 'success'} muted={t.status !== 'success'} className={t.status === 'failed' ? 'line-through' : ''} />
            {rf > 0 && (
              <p className="text-[11px] text-warning num">
                đã hoàn −<Money value={rf} />
              </p>
            )}
          </div>
        )
      },
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (t) => (
        <div className="max-w-56">
          <StatusBadge map={TXN_STATUS} value={t.status} />
          {t.error && <p className={clsx('text-[11px] mt-0.5', t.status === 'failed' ? 'text-danger' : 'text-ink-muted')}>{t.error}</p>}
        </div>
      ),
    },
    {
      key: 'ref',
      header: 'Mã cổng / tham chiếu',
      render: (t) => (
        <div>
          <span className="num text-xs text-ink-muted">{t.gatewayRef ?? '—'}</span>
          {t.duplicates > 0 && (
            <div className="mt-1">
              <Badge tone="info" icon={CopyX}>
                Đã bỏ qua thông báo trùng ×{t.duplicates}
              </Badge>
            </div>
          )}
        </div>
      ),
    },
    { key: 'src', header: 'Nguồn', render: (t) => <span className="text-xs text-ink-muted">{t.source}{t.shiftId ? ` · ${t.shiftId}` : ''}</span> },
  ]

  const recheck = (t) => {
    updateTxn(t.id, { status: 'success', error: undefined })
    setOpen((o) => o && { ...o, status: 'success', error: undefined })
    toast(`${t.id}: cổng ${PAY_METHODS[t.method]} xác nhận thành công`)
  }

  return (
    <>
      <PageHeader
        title="Giao dịch thanh toán"
        subtitle="Tách trạng thái thanh toán khỏi trạng thái đơn — mọi khoản thu, tạm thu, nộp COD"
        breadcrumbs={[{ label: 'Tài chính' }, { label: 'Giao dịch' }]}
        actions={
          <Button variant="secondary" icon={Undo2} onClick={() => navigate('/app/refunds')}>
            Hoàn tiền
          </Button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
        {kpis.map((k) => {
          const Icon = METHOD_ICON[k.m]
          return (
            <button key={k.m} onClick={() => setMethod(method === k.m ? '' : k.m)} className={clsx('text-left bg-surface border rounded-lg p-3 transition-colors', method === k.m ? 'border-primary ring-2 ring-primary/15' : 'border-line hover:border-ink-subtle')}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-muted">{PAY_METHODS[k.m]}</span>
                <Icon className="size-4 text-ink-subtle" />
              </div>
              <Money value={k.amount} className="text-lg font-bold block mt-1" />
              <div className="flex items-center gap-2 mt-1 text-[11px] text-ink-muted">
                <span>{k.count} GD</span>
                {k.failed > 0 && <span className="text-danger">{k.failed} lỗi</span>}
                {k.pending > 0 && <span className="text-warning">{k.pending} chờ</span>}
                <span className="ml-auto num">{grand ? Math.round((k.amount / grand) * 100) : 0}%</span>
              </div>
            </button>
          )
        })}
      </div>

      {(failedCount > 0 || dupCount > 0) && (
        <div className="flex flex-wrap gap-2 mb-4 text-xs">
          {failedCount > 0 && (
            <button onClick={() => setStatus('failed')} className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft text-[#B42318] px-3 py-1">
              <AlertTriangle className="size-3.5" /> {failedCount} giao dịch lỗi hôm nay
            </button>
          )}
          {dupCount > 0 && (
            <button onClick={() => setDupOnly(true)} className="inline-flex items-center gap-1.5 rounded-full bg-info-soft text-[#175CD3] px-3 py-1">
              <CopyX className="size-3.5" /> Đã chặn {dupCount} thông báo trùng — không ghi nhận 2 lần
            </button>
          )}
        </div>
      )}

      <Card padded={false}>
        <FilterBar search={q} onSearch={setQ} placeholder="Mã GD, mã đơn, mã cổng…" actions={<Switch checked={dupOnly} onChange={setDupOnly} label="Chỉ GD có thông báo trùng" />}>
          <Select size="sm" className="w-40" value={day} onChange={(e) => setDay(e.target.value)} placeholder="Mọi ngày" options={[{ value: '2026-12-03', label: 'Hôm nay 03/12' }, { value: '2026-12-02', label: 'Hôm qua 02/12' }]} />
          <Select size="sm" className="w-40" value={method} onChange={(e) => setMethod(e.target.value)} placeholder="Mọi phương thức" options={METHODS.map((m) => ({ value: m, label: PAY_METHODS[m] }))} />
          <Select size="sm" className="w-36" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Mọi trạng thái" options={Object.entries(TXN_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
        </FilterBar>
        <Table
          columns={columns}
          rows={rows}
          onRowClick={setOpen}
          rowClassName={(t) => (t.status === 'failed' ? 'bg-danger-soft/30' : '')}
          empty={
            <EmptyState
              title="Không có giao dịch phù hợp"
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setQ('')
                    setMethod('')
                    setStatus('')
                    setDupOnly(false)
                    setDay('')
                  }}
                >
                  Xóa bộ lọc
                </Button>
              }
            />
          }
        />
      </Card>

      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.id}
        subtitle={open && <StatusBadge map={TXN_STATUS} value={open.status} />}
        footer={
          open && (
            <>
              {open.status === 'pending' && (
                <Button variant="secondary" icon={RefreshCw} onClick={() => recheck(open)}>
                  Kiểm tra lại với cổng
                </Button>
              )}
              {open.status === 'failed' && (
                <Button variant="secondary" icon={RefreshCw} onClick={() => toast('Đã gửi lại link thanh toán cho khách')}>
                  Gửi lại link thanh toán
                </Button>
              )}
              {open.status === 'success' && open.kind !== 'Nộp COD' && (
                <Button icon={Undo2} disabled={!can('refund.create')} title={!can('refund.create') ? 'Cần quyền Hoàn tiền' : undefined} onClick={() => navigate(`/app/refunds?txn=${open.id}`)}>
                  Tạo hoàn tiền
                </Button>
              )}
            </>
          )
        }
      >
        {open && (
          <div className="space-y-6">
            <div className="rounded-lg bg-surface-muted border border-line p-4">
              <p className="text-xs text-ink-muted">{open.kind}</p>
              <Money value={open.amount} className="text-3xl font-bold block" />
              <div className="mt-1">
                <MethodTag method={open.method} />
              </div>
            </div>
            <KeyValue
              cols={2}
              items={[
                ['Đơn / chứng từ', orderLink(open)],
                ['Thời gian', dateTime(open.at)],
                ['Mã cổng', <span key="g" className="num">{open.gatewayRef ?? '—'}</span>],
                ['Nguồn', open.source],
                ['Ca', open.shiftId ? <Link key="s" to={`/app/shifts/${open.shiftId}`} className="num text-primary hover:underline">{open.shiftId}</Link> : 'Không thuộc ca (chuyển khoản đơn đặt)'],
                ['Đã hoàn', <Money key="r" value={refundedOf(open.id, refunds)} />],
              ]}
            />
            {open.error && (
              <div className={clsx('rounded-md px-3 py-2 text-sm', open.status === 'failed' ? 'bg-danger-soft text-[#B42318]' : 'bg-warning-soft text-[#B54708]')}>{open.error}</div>
            )}
            <div>
              <p className="text-sm font-semibold mb-3">Nhật ký thông báo từ cổng</p>
              <Timeline
                items={[
                  { title: 'Khởi tạo giao dịch', time: time(open.at), tone: 'neutral', description: open.source },
                  ...(open.status === 'pending'
                    ? [{ title: 'Chờ cổng phản hồi', time: '—', tone: 'warning', description: 'Chưa nhận IPN' }]
                    : [{ title: open.status === 'success' ? 'Nhận thông báo thành công — ghi nhận' : 'Nhận thông báo lỗi', time: time(new Date(new Date(open.at).getTime() + 40000)), tone: open.status === 'success' ? 'fresh' : 'danger' }]),
                  ...Array.from({ length: open.duplicates ?? 0 }).map((_, i) => ({ title: 'Thông báo trùng — đã bỏ qua', time: time(new Date(new Date(open.at).getTime() + (i + 2) * 60000)), tone: 'info', description: `Cùng mã ${open.gatewayRef}, không ghi nhận lần nữa (idempotent)` })),
                ]}
              />
            </div>
          </div>
        )}
      </Drawer>
    </>
  )
}
