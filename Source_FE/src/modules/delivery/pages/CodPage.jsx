import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, HandCoins, Wallet } from 'lucide-react'
import { Alert, Avatar, Badge, Button, Card, EmptyState, Field, FilterBar, Input, Modal, Money, PageHeader, Select, StatCard, Table, Tabs, Textarea, useToast } from '@/components/ui'
import { dateTime, time } from '@/lib/format'
import { reloadOrders, useOrders } from '@/modules/orders/store'
import { codAmount, orderCustomer } from '@/modules/orders/mocks'
import { codSummary, handoverExpected, handoverReceived } from '../utils'
import { confirmCodApi, reloadDelivery, useDelivery } from '../store'

export default function CodPage() {
  const orders = useOrders()
  const { handovers, shippers } = useDelivery()
  const [tab, setTab] = useState('shippers')
  const [receive, setReceive] = useState(null) // { shipperId, handoverId? }
  const [hq, setHq] = useState('')
  const [hShipper, setHShipper] = useState('')

  useEffect(() => {
    reloadOrders().catch(() => {})
    reloadDelivery().catch(() => {})
  }, [])

  const rows = shippers.map((s) => ({ ...s, ...codSummary(s.id, orders, handovers) }))
  const totals = rows.reduce((a, r) => ({ collected: a.collected + r.collected, submitted: a.submitted + r.submitted, held: a.held + r.held }), { collected: 0, submitted: 0, held: 0 })
  const pending = handovers.filter((h) => h.status === 'pending')

  const hRows = useMemo(
    () =>
      handovers.filter((h) => (!hShipper || String(h.shipperId) === String(hShipper)) && (!hq || `${h.code ?? ''} ${h.id} ${(h.orderIds ?? []).join(' ')}`.toLowerCase().includes(hq.toLowerCase()))).map((h) => ({ ...h, exp: handoverExpected(h, orders), rec: h.status === 'confirmed' ? handoverReceived(h, orders) : null })),
    [handovers, orders, hq, hShipper],
  )

  const columns = [
    {
      key: 'name',
      header: 'Shipper',
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={r.name} size="sm" />
          <div>
            <p className="font-medium">{r.name}</p>
          </div>
        </div>
      ),
    },
    { key: 'orders', header: 'Đơn COD', align: 'right', render: (r) => <span className="num">{r.orders.length}</span> },
    { key: 'collected', header: 'Đã thu', align: 'right', render: (r) => <Money value={r.collected} /> },
    { key: 'submitted', header: 'Đã nộp', align: 'right', render: (r) => <Money value={r.submitted} className="text-fresh" /> },
    {
      key: 'held',
      header: 'Còn giữ',
      align: 'right',
      render: (r) => (
        <div>
          <Money value={r.held} strong className={r.held > 0 ? 'text-warning' : ''} />
          {r.pendingHandover > 0 && <p className="text-[11px] text-info">Chờ xác nhận <Money value={r.pendingHandover} /></p>}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (r) => (r.held === 0 ? <Badge tone="fresh">Đã nộp đủ</Badge> : r.pendingHandover > 0 ? <Badge tone="info">Chờ xác nhận</Badge> : <Badge tone="warning">Chưa nộp</Badge>),
    },
    {
      key: 'act',
      header: '',
      align: 'right',
      render: (r) => (
        <Button size="sm" variant={r.held > 0 ? 'primary' : 'secondary'} icon={HandCoins} disabled={r.held === 0} onClick={() => setReceive({ shipperId: r.id, handoverId: r.handovers.find((h) => h.status === 'pending')?.id })}>
          Xác nhận nhận tiền
        </Button>
      ),
    },
  ]

  const hColumns = [
    { key: 'id', header: 'Mã bàn giao', render: (h) => <span className="num font-semibold">{h.code ?? h.id}</span> },
    { key: 'shipper', header: 'Shipper', render: (h) => shippers.find((s) => Number(s.id) === Number(h.shipperId))?.name ?? h.shipperName ?? '—' },
    {
      key: 'orders',
      header: 'Đơn',
      render: (h) => (
        <div className="flex flex-wrap gap-1 max-w-64">
          {h.orderIds.map((id) =>
            orders.some((o) => o.id === id) ? (
              <Link key={id} to={`/app/orders/${id}`} className="num text-[11px] rounded border border-line px-1.5 py-0.5 hover:border-primary hover:text-primary">
                {id}
              </Link>
            ) : (
              <span key={id} className="num text-[11px] rounded border border-line px-1.5 py-0.5 text-ink-muted">
                {id}
              </span>
            ),
          )}
        </div>
      ),
    },
    { key: 'exp', header: 'Phải nộp', align: 'right', render: (h) => <Money value={h.exp} /> },
    { key: 'rec', header: 'Thực nhận', align: 'right', render: (h) => (h.rec == null ? <span className="text-ink-subtle text-xs">—</span> : <Money value={h.rec} strong />) },
    {
      key: 'diff',
      header: 'Chênh',
      align: 'right',
      render: (h) => {
        if (h.rec == null) return <span className="text-ink-subtle text-xs">—</span>
        const d = h.rec - h.exp
        return <span className={clsx('num', d < 0 ? 'text-danger font-semibold' : d > 0 ? 'text-warning' : 'text-ink-muted')}>{d === 0 ? '0' : `${d > 0 ? '+' : ''}${d.toLocaleString('vi-VN')} ₫`}</span>
      },
    },
    {
      key: 'st',
      header: 'Trạng thái',
      render: (h) => (
        <div>
          {h.status === 'pending' ? <Badge tone="info">Chờ xác nhận</Badge> : <Badge tone="fresh">Đã nhận</Badge>}
          <p className="text-[11px] text-ink-subtle mt-0.5">
            {h.status === 'pending' ? `Tạo ${time(h.createdAt)}` : `${h.receivedBy} · ${dateTime(h.confirmedAt)}`}
          </p>
          {(h.diffReason || h.note) && <p className="text-[11px] text-danger">{h.diffReason || h.note}</p>}
        </div>
      ),
    },
    {
      key: 'act',
      header: '',
      align: 'right',
      render: (h) =>
        h.status === 'pending' ? (
          <Button size="sm" onClick={() => setReceive({ shipperId: h.shipperId, handoverId: h.id })}>
            Nhận
          </Button>
        ) : null,
    },
  ]

  return (
    <>
      <PageHeader title="Tiền COD" subtitle="Tiền thu hộ mỗi shipper đã thu so với đã nộp về cửa hàng" breadcrumbs={[{ label: 'Giao hàng' }, { label: 'Tiền COD' }]} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <StatCard label="Shipper đã thu hôm nay" value={<Money value={totals.collected} />} icon={Wallet} tone="info" />
        <StatCard label="Đã nộp" value={<Money value={totals.submitted} />} icon={CheckCircle2} tone="fresh" />
        <StatCard label="Shipper còn giữ" value={<Money value={totals.held} />} icon={HandCoins} tone="warning" hint={pending.length ? `${pending.length} biên bản chờ xác nhận` : undefined} />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'shippers', label: 'Theo shipper', count: rows.length },
              { id: 'handovers', label: 'Biên bản bàn giao', count: handovers.length },
            ]}
          />
        </div>
        {tab === 'shippers' ? (
          <Table columns={columns} rows={rows} empty={<EmptyState title="Chưa có shipper" />} />
        ) : (
          <>
            <FilterBar search={hq} onSearch={setHq} placeholder="Mã BG hoặc mã đơn…" className="border-t border-line">
              <Select size="sm" className="w-44" value={hShipper} onChange={(e) => setHShipper(e.target.value)} placeholder="Tất cả shipper" options={shippers.map((s) => ({ value: s.id, label: s.name }))} />
            </FilterBar>
            <Table columns={hColumns} rows={hRows} empty={<EmptyState title="Không có biên bản phù hợp" />} />
          </>
        )}
      </Card>

      {receive && <ReceiveModal {...receive} orders={orders} handovers={handovers} onClose={() => setReceive(null)} />}
    </>
  )
}

function ReceiveModal({ shipperId, handoverId, orders, handovers, onClose }) {
  const toast = useToast()
  const { shippers } = useDelivery()
  const s = shippers.find((x) => Number(x.id) === Number(shipperId))
  const summary = codSummary(shipperId, orders, handovers)
  const pendingH = handovers.find((h) => h.id === handoverId)
  const handoverOrderIds = pendingH ? (pendingH.orderIds ?? pendingH.orderCodes ?? []) : []
  const candidates = pendingH
    ? handoverOrderIds.map((oid) => orders.find((o) => o.id === oid) ?? { id: oid, _missingDetail: true })
    : summary.unsubmittedOrders
  const expected = pendingH ? Number(pendingH.expected ?? handoverExpected(pendingH, orders)) : 0
  const [countedRaw, setCounted] = useState(null)
  const counted = countedRaw ?? String(expected)
  const [reason, setReason] = useState('')
  const diff = Number(counted || 0) - expected
  const valid = Boolean(pendingH) && counted !== '' && (diff === 0 || reason.trim())

  const confirm = async () => {
    if (!pendingH) return toast('Shipper cần tạo biên bản COD trước', 'danger')
    try {
      await confirmCodApi(pendingH.id, Number(counted), reason || null)
      toast(`Đã nhận ${Number(counted).toLocaleString('vi-VN')} ₫ từ ${s?.name ?? 'Shipper'} — ${pendingH.code ?? pendingH.id}`)
      onClose()
    } catch (err) { toast(err.message, 'danger') }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Xác nhận nhận COD — ${s?.name ?? pendingH?.shipperName ?? 'Shipper'}`}
      subtitle={pendingH ? `Biên bản ${pendingH.code ?? pendingH.id} do shipper tạo lúc ${time(pendingH.createdAt)}` : 'Shipper chưa tạo biên bản bàn giao'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={confirm} disabled={!valid}>
            Xác nhận đã nhận tiền
          </Button>
        </>
      }
    >
      {!pendingH && candidates.length === 0 ? (
        <EmptyState title="Không có khoản COD nào chưa nộp" />
      ) : !pendingH ? (
        <Alert tone="warning" title="Shipper chưa bấm nộp COD">
          Shipper cần vào mục <b>Ví COD</b> → bấm <b>Nộp COD về cửa hàng</b> để tạo biên bản trước khi cửa hàng xác nhận.
        </Alert>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-line divide-y divide-line">
            {candidates.map((o) => (
              <label key={o.id} className="flex items-center gap-3 px-3 py-2.5 bg-surface-muted/40">
                <input type="checkbox" className="size-4 accent-primary" checked disabled />
                <div className="flex-1 min-w-0">
                  <p className="num text-sm font-medium">{o.id}</p>
                  {!o._missingDetail && (
                    <p className="text-xs text-ink-muted truncate">
                      {orderCustomer(o).name} · giao {time(o.deliveredAt)}
                    </p>
                  )}
                </div>
                {!o._missingDetail && <Money value={codAmount(o)} />}
              </label>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-lg bg-surface-muted border border-line p-3">
              <p className="text-xs text-ink-muted">Phải nộp ({candidates.length} đơn)</p>
              <Money value={expected} strong className="text-2xl" />
            </div>
            <Field label="Số tiền thực nhận" required>
              <Input type="number" value={counted} onChange={(e) => setCounted(e.target.value)} suffix="₫" size="lg" />
            </Field>
          </div>
          {diff !== 0 && counted !== '' && (
            <>
              <Alert tone={diff < 0 ? 'danger' : 'warning'} title={`${diff < 0 ? 'Thiếu' : 'Thừa'} ${Math.abs(diff).toLocaleString('vi-VN')} ₫ so với phải nộp`}>
                Nhập lý do — chênh lệch sẽ được ghi vào biên bản bàn giao.
              </Alert>
              <Field label="Lý do chênh lệch" required>
                <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="VD: khách trả thiếu 20.000, shipper bù sau" />
              </Field>
            </>
          )}
        </div>
      )}
    </Modal>
  )
}
