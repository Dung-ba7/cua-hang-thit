import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Banknote, CheckCircle2, HandCoins, Info, Wallet } from 'lucide-react'
import { Alert, Avatar, Badge, Button, Card, EmptyState, Field, FilterBar, Input, Modal, Money, PageHeader, Select, StatCard, Table, Tabs, Textarea, useToast } from '@/components/ui'
import { dateTime, time } from '@/lib/format'
import { useSession } from '@/lib/session'
import { nowIso, ordersStore, useOrders } from '@/modules/orders/store'
import { codAmount, orderCustomer } from '@/modules/orders/mocks'
import { addHandover, codSummary, handoverExpected, handoverReceived, nextHandoverId, shipperOf, shippers, updateHandover, useHandovers } from '../mocks'

const SHIFT_ID = 'CA-1203-01'

export default function CodPage() {
  const orders = useOrders()
  const handovers = useHandovers()
  const [tab, setTab] = useState('shippers')
  const [receive, setReceive] = useState(null) // { shipperId, handoverId? }
  const [hq, setHq] = useState('')
  const [hShipper, setHShipper] = useState('')

  const rows = shippers.map((s) => ({ ...s, ...codSummary(s.id, orders, handovers) }))
  const totals = rows.reduce((a, r) => ({ due: a.due + r.due, collected: a.collected + r.collected, submitted: a.submitted + r.submitted, held: a.held + r.held }), { due: 0, collected: 0, submitted: 0, held: 0 })
  const pending = handovers.filter((h) => h.status === 'pending')

  const hRows = useMemo(
    () =>
      handovers.filter((h) => (!hShipper || h.shipperId === hShipper) && (!hq || `${h.id} ${h.orderIds.join(' ')}`.toLowerCase().includes(hq.toLowerCase()))).map((h) => ({ ...h, exp: handoverExpected(h, orders), rec: h.status === 'confirmed' ? handoverReceived(h, orders) : null })),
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
            <p className="text-[11px] text-ink-muted">{r.onShift ? r.shift : 'Chưa vào ca'}</p>
          </div>
        </div>
      ),
    },
    { key: 'orders', header: 'Đơn COD', align: 'right', render: (r) => <span className="num">{r.orders.length}</span> },
    { key: 'due', header: 'Phải thu', align: 'right', render: (r) => <Money value={r.due} /> },
    { key: 'collected', header: 'Đã thu', align: 'right', render: (r) => <Money value={r.collected} /> },
    { key: 'submitted', header: 'Đã nộp', align: 'right', render: (r) => <Money value={r.submitted} className="text-fresh" /> },
    {
      key: 'held',
      header: 'Còn giữ',
      align: 'right',
      render: (r) => (
        <div>
          <Money value={r.held} strong className={r.held > 0 ? 'text-warning' : ''} />
          {r.pendingHandover > 0 && <p className="text-[11px] text-info">Chờ quầy nhận <Money value={r.pendingHandover} /></p>}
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
    { key: 'id', header: 'Mã bàn giao', render: (h) => <span className="num font-semibold">{h.id}</span> },
    { key: 'shipper', header: 'Shipper', render: (h) => shipperOf(h.shipperId)?.name },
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
    { key: 'rec', header: 'Quầy nhận', align: 'right', render: (h) => (h.rec == null ? <span className="text-ink-subtle text-xs">—</span> : <Money value={h.rec} strong />) },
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
      key: 'shift',
      header: 'Phiếu quầy',
      render: (h) =>
        h.shiftId ? (
          <Link to={`/app/shifts/${h.shiftId}`} className="num text-primary hover:underline text-xs">
            {h.shiftId}
          </Link>
        ) : (
          <span className="text-ink-subtle text-xs">—</span>
        ),
    },
    {
      key: 'st',
      header: 'Trạng thái',
      render: (h) => (
        <div>
          {h.status === 'pending' ? <Badge tone="info">Chờ quầy xác nhận</Badge> : <Badge tone="fresh">Đã nhận</Badge>}
          <p className="text-[11px] text-ink-subtle mt-0.5">
            {h.status === 'pending' ? `Tạo ${time(h.createdAt)}` : `${h.receivedBy} · ${dateTime(h.confirmedAt)}`}
          </p>
          {h.note && <p className="text-[11px] text-danger">{h.note}</p>}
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
      <PageHeader title="Đối soát COD" subtitle="Tiền thu hộ của shipper: phải thu → đã thu → đã nộp quầy" breadcrumbs={[{ label: 'Giao hàng' }, { label: 'Đối soát COD' }]} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Phải thu hôm nay" value={<Money value={totals.due} />} icon={Banknote} />
        <StatCard label="Shipper đã thu" value={<Money value={totals.collected} />} icon={Wallet} tone="info" />
        <StatCard label="Đã nộp quầy" value={<Money value={totals.submitted} />} icon={CheckCircle2} tone="fresh" />
        <StatCard label="Shipper còn giữ" value={<Money value={totals.held} />} icon={HandCoins} tone="warning" hint={pending.length ? `${pending.length} biên bản chờ quầy nhận` : undefined} />
      </div>

      <Alert tone="info" title="COD shipper đang giữ chưa được tính vào két tiền mặt" className="mb-5">
        Tiền chỉ cộng vào két của ca <span className="num">{SHIFT_ID}</span> khi thu ngân xác nhận đã nhận tại quầy. Chênh lệch khi bàn giao phải ghi lý do.
      </Alert>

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
  const { user } = useSession()
  const s = shipperOf(shipperId)
  const summary = codSummary(shipperId, orders, handovers)
  const pendingH = handovers.find((h) => h.id === handoverId)
  const candidates = summary.unsubmittedOrders
  const [sel, setSel] = useState(pendingH ? pendingH.orderIds : candidates.map((o) => o.id))
  const expected = candidates.filter((o) => sel.includes(o.id)).reduce((sum, o) => sum + codAmount(o), 0)
  const [countedRaw, setCounted] = useState(null)
  const counted = countedRaw ?? String(expected)
  const [reason, setReason] = useState('')
  const diff = Number(counted || 0) - expected
  const valid = sel.length > 0 && counted !== '' && (diff === 0 || reason.trim())

  const confirm = () => {
    const at = nowIso()
    const id = pendingH?.id ?? nextHandoverId()
    const rec = { shipperId, orderIds: sel, expected, received: Number(counted), receivedBy: user.name, shiftId: SHIFT_ID, status: 'confirmed', confirmedAt: at, note: diff !== 0 ? `${diff < 0 ? 'Thiếu' : 'Thừa'} ${Math.abs(diff).toLocaleString('vi-VN')} ₫ — ${reason}` : undefined }
    if (pendingH) updateHandover(id, rec)
    else addHandover({ id, createdAt: at, ...rec })
    ordersStore.set((list) => list.map((o) => (sel.includes(o.id) ? { ...o, handoverId: id } : o)))
    toast(`Đã nhận ${Number(counted).toLocaleString('vi-VN')} ₫ từ ${s.name} — ${id}, ghi vào két ${SHIFT_ID}`)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Xác nhận nhận COD — ${s.name}`}
      subtitle={pendingH ? `Biên bản ${pendingH.id} do shipper tạo lúc ${time(pendingH.createdAt)}` : 'Tạo biên bản bàn giao mới'}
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
      {candidates.length === 0 ? (
        <EmptyState title="Không có khoản COD nào chưa nộp" />
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-line divide-y divide-line">
            {candidates.map((o) => (
              <label key={o.id} className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-surface-muted">
                <input type="checkbox" className="size-4 accent-primary" checked={sel.includes(o.id)} onChange={() => setSel((x) => (x.includes(o.id) ? x.filter((i) => i !== o.id) : [...x, o.id]))} />
                <div className="flex-1 min-w-0">
                  <p className="num text-sm font-medium">{o.id}</p>
                  <p className="text-xs text-ink-muted truncate">
                    {orderCustomer(o).name} · giao {time(o.deliveredAt)}
                  </p>
                </div>
                <Money value={codAmount(o)} />
              </label>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-lg bg-surface-muted border border-line p-3">
              <p className="text-xs text-ink-muted">Phải nộp ({sel.length} đơn)</p>
              <Money value={expected} strong className="text-2xl" />
            </div>
            <Field label="Số tiền quầy đếm được" required>
              <Input type="number" value={counted} onChange={(e) => setCounted(e.target.value)} suffix="₫" size="lg" />
            </Field>
          </div>
          {diff !== 0 && counted !== '' && (
            <>
              <Alert tone={diff < 0 ? 'danger' : 'warning'} title={`${diff < 0 ? 'Thiếu' : 'Thừa'} ${Math.abs(diff).toLocaleString('vi-VN')} ₫ so với phải nộp`}>
                Nhập lý do — chênh lệch sẽ được ghi vào biên bản và báo cáo ca.
              </Alert>
              <Field label="Lý do chênh lệch" required>
                <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="VD: khách trả thiếu 20.000, shipper bù sau" />
              </Field>
            </>
          )}
          <p className="text-xs text-ink-muted flex items-center gap-1.5">
            <Info className="size-3.5" /> Sau khi xác nhận, số tiền được cộng vào két ca <span className="num">{SHIFT_ID}</span> và in phiếu thu.
          </p>
        </div>
      )}
    </Modal>
  )
}
