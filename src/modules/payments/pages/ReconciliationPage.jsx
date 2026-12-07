import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ClipboardCheck, Download, Scale, Wallet } from 'lucide-react'
import { Badge, Button, Card, CardHeader, EmptyState, Money, PageHeader, ReasonModal, StatCard, StatusBadge, Table, Tabs, useToast } from '@/components/ui'
import { PAYMENT_STATUS } from '@/mocks/data'
import { time } from '@/lib/format'
import { useSession } from '@/lib/session'
import { useOrders } from '@/modules/orders/store'
import { codAmount, finalTotal, isFinal, orderCustomer, provisionalTotal } from '@/modules/orders/mocks'
import { codSummary, shippers, useHandovers } from '@/modules/delivery/mocks'
import { PAY_METHODS, reconDays, reconMethodsSeed, reconShifts } from '../mocks'
import { useTransactions } from '../store'

const RECON = { open: { label: 'Đang mở', tone: 'info' }, pending: { label: 'Chưa đối soát', tone: 'warning' }, reconciled: { label: 'Đã đối soát', tone: 'fresh' } }

export default function ReconciliationPage() {
  const orders = useOrders()
  const txns = useTransactions()
  const handovers = useHandovers()
  const toast = useToast()
  const { can, user } = useSession()
  const [tab, setTab] = useState('day')
  const [marks, setMarks] = useState({}) // key -> { by, note }
  const [reasonFor, setReasonFor] = useState(null)

  // Theo phương thức (hôm nay) — kỳ vọng từ giao dịch hệ thống, thực tế từ nguồn đối chiếu
  const methodRows = useMemo(() => {
    const today = txns.filter((t) => t.at.startsWith('2026-12-03') && t.status === 'success')
    return reconMethodsSeed.map((m) => {
      const expected = today.filter((t) => t.method === m.key).reduce((s, t) => s + t.amount, 0)
      const actual = m.key === 'cash' ? expected - 20000 : expected + (m.actualDelta ?? 0)
      return { key: `m-${m.key}`, label: PAY_METHODS[m.key], source: m.source, expected, actual, status: 'pending', note: m.key === 'cash' ? 'Đếm giữa ca thiếu 20.000 ₫' : m.key === 'momo' ? '1 giao dịch MoMo đang chờ cổng (không tính)' : undefined }
    })
  }, [txns])

  const shipperRows = shippers.map((s) => {
    const c = codSummary(s.id, orders, handovers)
    return { key: `s-${s.id}`, label: s.name, source: `${c.collectedOrders.length} đơn đã thu`, expected: c.collected, actual: c.submitted, status: c.held === 0 ? 'reconciled' : 'pending', note: c.held > 0 ? `Còn giữ ${c.held.toLocaleString('vi-VN')} ₫ chưa nộp` : undefined, codHeld: c.held }
  })

  const datasets = {
    day: reconDays.map((d) => ({ ...d, key: `d-${d.key}` })),
    shift: reconShifts.map((s) => ({ ...s, key: `c-${s.key}`, shiftId: s.key, source: s.who })),
    method: methodRows,
    shipper: shipperRows,
  }
  const rows = datasets[tab].map((r) => (marks[r.key] ? { ...r, status: 'reconciled', note: marks[r.key].note ?? r.note, markedBy: marks[r.key].by } : r))

  const unpaid = orders.filter((o) => ['unpaid', 'owe'].includes(o.payment) && !['cancelled'].includes(o.status))
  const codNotSubmitted = shippers.flatMap((s) => codSummary(s.id, orders, handovers).unsubmittedOrders.map((o) => ({ ...o, shipperName: s.name })))
  const failedTx = txns.filter((t) => t.status === 'failed' && t.at.startsWith('2026-12-03'))
  const mismatchCount = Object.values(datasets).flat().filter((r) => r.actual != null && r.actual !== r.expected && !marks[r.key] && r.status !== 'reconciled').length

  const mark = (r) => {
    const d = r.actual == null ? 0 : r.actual - r.expected
    if (d !== 0) return setReasonFor(r)
    setMarks((m) => ({ ...m, [r.key]: { by: user.name } }))
    toast(`Đã đánh dấu đối soát: ${r.label}`)
  }
  const confirmMismatch = ({ reason, note }) => {
    setMarks((m) => ({ ...m, [reasonFor.key]: { by: user.name, note: `Duyệt chênh lệch: ${reason}${note ? ` — ${note}` : ''}` } }))
    toast(`Đã duyệt chênh lệch & đối soát: ${reasonFor.label}`)
    setReasonFor(null)
  }

  const columns = [
    {
      key: 'label',
      header: tab === 'day' ? 'Ngày' : tab === 'shift' ? 'Ca' : tab === 'method' ? 'Phương thức' : 'Shipper',
      render: (r) => (
        <div>
          {r.shiftId ? (
            <Link to={`/app/shifts/${r.shiftId}`} className="font-medium hover:text-primary">
              {r.label}
            </Link>
          ) : (
            <p className="font-medium">{r.label}</p>
          )}
          {r.source && <p className="text-[11px] text-ink-muted">{r.source}</p>}
        </div>
      ),
    },
    { key: 'expected', header: tab === 'shipper' ? 'Đã thu (phải nộp)' : 'Hệ thống ghi nhận', align: 'right', render: (r) => <Money value={r.expected} /> },
    { key: 'actual', header: tab === 'shipper' ? 'Đã nộp quầy' : 'Thực tế', align: 'right', render: (r) => (r.actual == null ? <span className="text-xs text-ink-subtle">Chưa có</span> : <Money value={r.actual} strong />) },
    {
      key: 'diff',
      header: 'Chênh lệch',
      align: 'right',
      render: (r) => {
        if (r.actual == null) return <span className="text-ink-subtle">—</span>
        const d = r.actual - r.expected
        return (
          <span className={clsx('num font-semibold inline-flex items-center gap-1', d === 0 ? 'text-fresh' : 'text-danger')}>
            {d !== 0 && <AlertTriangle className="size-3.5" />}
            {d === 0 ? 'Khớp' : `${d > 0 ? '+' : ''}${d.toLocaleString('vi-VN')} ₫`}
          </span>
        )
      },
    },
    { key: 'note', header: 'Ghi chú', render: (r) => <p className="text-xs text-ink-muted max-w-72">{r.note ?? '—'}{r.markedBy && <span className="block text-fresh">Đối soát bởi {r.markedBy}</span>}</p> },
    { key: 'status', header: 'Trạng thái', render: (r) => <StatusBadge map={RECON} value={r.status} /> },
    {
      key: 'act',
      header: '',
      align: 'right',
      render: (r) => {
        if (r.status === 'reconciled') return <CheckCircle2 className="size-5 text-fresh inline" />
        if (r.status === 'open') return <span className="text-[11px] text-ink-subtle">Chờ đóng ca</span>
        if (r.codHeld > 0) return <Link to="/app/cod" className="text-xs text-primary hover:underline">Thu COD</Link>
        const d = r.actual == null ? 0 : r.actual - r.expected
        const blocked = d !== 0 && !can('shift.approve')
        return (
          <Button size="xs" variant={d === 0 ? 'secondary' : 'danger'} icon={ClipboardCheck} disabled={blocked} title={blocked ? 'Duyệt chênh lệch cần quyền Chủ tiệm' : undefined} onClick={() => mark(r)}>
            {d === 0 ? 'Đánh dấu đã đối soát' : 'Duyệt chênh lệch'}
          </Button>
        )
      },
    },
  ]

  return (
    <>
      <PageHeader
        title="Đối soát"
        subtitle="Đối chiếu số hệ thống với tiền thực tế theo ngày, ca, phương thức và shipper"
        breadcrumbs={[{ label: 'Tài chính' }, { label: 'Đối soát' }]}
        actions={
          <Button variant="secondary" icon={Download} onClick={() => toast('Đã xuất bảng đối soát (.xlsx)')}>
            Xuất Excel
          </Button>
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Dòng lệch chưa xử lý" value={mismatchCount} icon={Scale} tone={mismatchCount ? 'danger' : 'fresh'} />
        <StatCard label="Đơn chưa thanh toán" value={unpaid.length} icon={AlertTriangle} tone="warning" hint={<Money value={unpaid.reduce((s, o) => s + (isFinal(o) ? finalTotal(o) : provisionalTotal(o)), 0)} />} />
        <StatCard label="COD chưa nộp" value={<Money value={codNotSubmitted.reduce((s, o) => s + codAmount(o), 0)} />} icon={Wallet} tone="warning" hint={`${codNotSubmitted.length} đơn`} />
        <StatCard label="Giao dịch lỗi hôm nay" value={failedTx.length} icon={AlertTriangle} tone={failedTx.length ? 'danger' : 'neutral'} hint={<Link to="/app/payments" className="text-primary hover:underline">Xem giao dịch</Link>} />
      </div>

      <Card padded={false} className="mb-5">
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'day', label: 'Theo ngày' },
              { id: 'shift', label: 'Theo ca' },
              { id: 'method', label: 'Theo phương thức' },
              { id: 'shipper', label: 'Theo shipper' },
            ]}
          />
        </div>
        <Table columns={columns} rows={rows} rowKey="key" rowClassName={(r) => (r.actual != null && r.actual !== r.expected && r.status !== 'reconciled' ? 'bg-danger-soft/40' : '')} empty={<EmptyState title="Không có dữ liệu đối soát" />} />
      </Card>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card padded={false}>
          <div className="px-5 pt-5">
            <CardHeader title="Đơn chưa thanh toán" subtitle="Chưa thu hoặc còn phải thu sau cân (gồm công nợ khách sỉ)" />
          </div>
          {unpaid.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Không có đơn chưa thanh toán" />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {unpaid.map((o) => (
                <li key={o.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <Link to={`/app/orders/${o.id}`} className="num text-sm font-semibold hover:text-primary">
                      {o.id}
                    </Link>
                    <p className="text-xs text-ink-muted truncate">
                      {orderCustomer(o).name} · {PAY_METHODS[o.payMethod]}
                    </p>
                  </div>
                  <StatusBadge map={PAYMENT_STATUS} value={o.payment} />
                  <Money value={isFinal(o) ? finalTotal(o) : provisionalTotal(o)} strong className="w-28 text-right" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card padded={false}>
          <div className="px-5 pt-5">
            <CardHeader title="COD chưa nộp" subtitle="Shipper đã thu của khách nhưng quầy chưa xác nhận nhận tiền" actions={<Link to="/app/cod" className="text-xs text-primary hover:underline">Đối soát COD</Link>} />
          </div>
          {codNotSubmitted.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Shipper đã nộp đủ COD" />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {codNotSubmitted.map((o) => (
                <li key={o.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <Link to={`/app/orders/${o.id}`} className="num text-sm font-semibold hover:text-primary">
                      {o.id}
                    </Link>
                    <p className="text-xs text-ink-muted truncate">
                      {o.shipperName} · thu lúc {time(o.deliveredAt)}
                    </p>
                  </div>
                  {o.handoverId ? <Badge tone="info">{o.handoverId} chờ quầy</Badge> : <Badge tone="warning">Chưa bàn giao</Badge>}
                  <Money value={codAmount(o)} strong className="w-28 text-right" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <ReasonModal
        open={!!reasonFor}
        onClose={() => setReasonFor(null)}
        onConfirm={confirmMismatch}
        title={`Duyệt chênh lệch — ${reasonFor?.label ?? ''}`}
        description={reasonFor ? `Chênh lệch ${(reasonFor.actual - reasonFor.expected).toLocaleString('vi-VN')} ₫ sẽ được ghi nhận và khóa kỳ đối soát.` : ''}
        reasons={['Thối nhầm tiền thừa', 'Giao dịch chưa lên sao kê', 'Phí cổng thanh toán', 'Shipper bù sau', 'Đã truy được nguồn — điều chỉnh']}
        confirmLabel="Duyệt & đối soát"
        danger
      />
    </>
  )
}
