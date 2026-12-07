import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownLeft, ArrowUpRight, Ban, BadgePercent, CheckCheck, FileSearch, Lock, Printer, Receipt, RotateCcw, SlidersHorizontal, TrendingUp, Vault } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, Input, KeyValue, Modal, Money, PageHeader, ReasonModal, Select, StatCard, StatusBadge, Table, Tabs, Timeline, useToast } from '@/components/ui'
import { dateTime, money, number, time } from '@/lib/format'
import { usePos } from '@/lib/pos'
import { useSession } from '@/lib/session'
import { customerOf, store } from '@/mocks/data'
import DenominationTable from '../components/DenominationTable'
import DiffValue from '../components/DiffValue'
import ShiftPrintModal from '../components/ShiftPrintModal'
import { CASH_TYPES, SHIFT_STATUS } from '../mocks'
import { useShifts } from '../useShifts'
import { greedyDenoms } from '../utils'

const METHOD_META = {
  cash: { label: 'Tiền mặt', color: '#0E9F6E' },
  transfer: { label: 'Chuyển khoản', color: '#1570EF' },
  wallet: { label: 'Ví / thẻ', color: '#DC6803' },
}

// Sinh danh sách hóa đơn mẫu ổn định cho ca không có dữ liệu chi tiết
function mockInvoices(r) {
  const n = Math.min(r.invoices, 14)
  const start = new Date(r.openedAt).getTime()
  const end = r.closedAt ? new Date(r.closedAt).getTime() : start + 3 * 3600000
  const methods = ['cash', 'transfer', 'cash', 'wallet', 'transfer', 'cash']
  return Array.from({ length: n }, (_, i) => {
    const seed = (r.number * 37 + i * 101) % 97
    return {
      id: `HD-POS-${String(8000 + r.number * 3 + i * 7).padStart(6, '0')}`,
      at: new Date(start + ((end - start) * (i + 0.5)) / n).toISOString(),
      total: 60000 + seed * 4700,
      method: methods[(i + r.number) % methods.length],
      customer: seed % 4 === 0 ? 'Nguyễn Hoàng Minh' : seed % 5 === 0 ? 'Trần Thị Mai' : null,
      status: i === 3 && r.cancelled ? 'cancelled' : 'paid',
    }
  })
}

function mockMoves(r) {
  const out = []
  const t = new Date(r.openedAt).getTime()
  let i = 0
  for (const [k, v] of Object.entries({ ...r.cashIn, ...r.cashOut })) {
    if (!v) continue
    i++
    out.push({ id: `${r.id}-M${i}`, type: k, amount: v, note: k === 'sale_cash' ? 'Tổng bán tiền mặt' : k === 'deposit' ? 'Nộp tiền về quỹ giữa ca' : k === 'cod_in' ? 'Shipper nộp COD (không ghi doanh thu)' : CASH_TYPES[k].label, at: new Date(t + i * 50 * 60000).toISOString(), by: r.cashHolder })
  }
  return out
}

function AdjustModal({ r, onClose, onNext }) {
  const [kind, setKind] = useState('cash')
  const [dir, setDir] = useState(1)
  const [amount, setAmount] = useState(0)
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="Điều chỉnh sau đóng ca"
      subtitle={`Ca ${r.id} — dữ liệu gốc giữ nguyên, tạo bút toán điều chỉnh`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button disabled={!amount} onClick={() => onNext({ kind, amount: dir * amount })}>
            Tiếp tục — nhập lý do
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Loại điều chỉnh">
          <Select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            options={[
              { value: 'cash', label: 'Tiền mặt thực tế (đếm lại)' },
              { value: 'transfer', label: 'Doanh thu chuyển khoản (ngân hàng báo có trễ)' },
              { value: 'wallet', label: 'Doanh thu ví / thẻ' },
              { value: 'compensation', label: 'Nhân viên bù chênh lệch' },
            ]}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Select value={dir} onChange={(e) => setDir(Number(e.target.value))} options={[{ value: 1, label: 'Tăng (+)' }, { value: -1, label: 'Giảm (−)' }]} />
          <Input inputMode="numeric" className="num" suffix="₫" value={amount ? number(amount) : ''} onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, '')) || 0)} placeholder="Số tiền" />
        </div>
      </div>
    </Modal>
  )
}

export default function ShiftReport() {
  const { id } = useParams()
  const rows = useShifts()
  const { patchShift } = usePos()
  const { can, user } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [tab, setTab] = useState('overview')
  const [modal, setModal] = useState(null) // print | approve | adjust | adjustReason | lock
  const [pendingAdj, setPendingAdj] = useState(null)
  const r = rows.find((x) => x.id === id)

  if (!r) {
    return (
      <>
        <PageHeader title="Báo cáo ca" breadcrumbs={[{ label: 'Ca bán hàng', to: '/app/shifts' }, { label: id }]} />
        <Card>
          <EmptyState icon={FileSearch} title={`Không tìm thấy ca ${id}`} action={<Button onClick={() => navigate('/app/shifts')}>Về danh sách ca</Button>} />
        </Card>
      </>
    )
  }

  const isClosed = ['closed', 'locked'].includes(r.status)
  const denoms = r.denominations ?? (r.actualCash != null ? greedyDenoms(r.actualCash) : null)
  const adjustments = r.adjustments ?? []
  const adjTotal = adjustments.filter((a) => a.kind === 'cash' || a.kind === 'compensation').reduce((s, a) => s + a.amount, 0)
  const chart = Object.entries(METHOD_META).map(([k, m]) => ({ key: k, name: m.label, value: r.byMethod[k] ?? 0, color: m.color }))

  const invoices = r.sales
    ? [...r.sales].reverse().map((s) => ({ id: s.id, at: s.at, total: s.total, method: s.payments.length > 1 ? 'split' : s.payments[0].method, customer: s.customerId ? customerOf(s.customerId)?.name : null, status: 'paid' }))
    : []
  const allInvoices = [...invoices, ...mockInvoices({ ...r, invoices: Math.max(0, r.invoices - invoices.length) })]
  const moves = r.cashMoves ?? mockMoves(r)

  const history = [
    { title: `Mở ca — ${r.staff}`, time: dateTime(r.openedAt), description: `Tiền đầu ca ${money(r.openingCash)} · người giữ két ${r.handovers?.[0]?.from ?? r.cashHolder}`, tone: 'fresh' },
    ...(r.handovers ?? []).map((h) => ({ title: `Bàn giao két: ${h.from} → ${h.to}`, time: dateTime(h.at), description: `Kiểm đếm ${money(h.counted)}${h.diff ? ` · lệch ${money(h.diff)}` : ''} · xác nhận ${h.by}`, tone: 'info' })),
    r.closedAt && { title: `Đóng ca — ${r.closedBy ?? r.staff}`, time: dateTime(r.closedAt), description: `Thực tế ${money(r.actualCash)} · chênh lệch ${money(r.diff)}${r.diffReason ? ` (${r.diffReason})` : ''}`, tone: r.diff ? 'warning' : 'fresh' },
    r.submittedAt && { title: 'Gửi Chủ tiệm duyệt chênh lệch', time: dateTime(r.submittedAt), tone: 'warning' },
    r.approver && { title: `Duyệt bởi ${r.approver}`, time: r.approvedAt ? dateTime(r.approvedAt) : null, description: r.approveNote, tone: 'fresh' },
    r.status === 'locked' && { title: 'Khóa dữ liệu ca', time: r.lockedAt ? dateTime(r.lockedAt) : null, description: r.lockedBy ? `bởi ${r.lockedBy}` : 'Khóa tự động sau kỳ đối soát', tone: 'neutral' },
    ...adjustments.map((a) => ({ title: `Điều chỉnh ${a.amount > 0 ? '+' : ''}${money(a.amount)}`, time: dateTime(a.at), description: `${a.label} · ${a.reason} · ${a.by}`, tone: 'primary' })),
  ].filter(Boolean)

  const printData = {
    ...r,
    expected: r.expectedCash,
    actual: r.actualCash,
    totalIn: r.totalIn,
    totalOut: r.totalOut,
    denoms,
  }

  const canAdjust = can('shift.adjustClosed')
  const canApprove = can('shift.approve')

  return (
    <>
      <PageHeader
        title={`Báo cáo ca #${r.number}`}
        subtitle={`${store.name} · ${r.counter} · ${dateTime(r.openedAt)} – ${r.closedAt ? time(r.closedAt) : 'đang mở'}`}
        breadcrumbs={[{ label: 'Bán hàng' }, { label: 'Ca bán hàng', to: '/app/shifts' }, { label: r.id }]}
        badge={
          <div className="flex gap-2">
            <StatusBadge map={SHIFT_STATUS} value={r.status} />
            {isClosed && <Badge icon={Lock}>Dữ liệu đã khóa</Badge>}
          </div>
        }
        actions={
          <>
            {r.status !== 'open' && (
              <Button variant="secondary" icon={Printer} onClick={() => setModal('print')}>
                In biên bản
              </Button>
            )}
            {r.status === 'pending' && (
              <Button icon={CheckCheck} disabled={!canApprove} title={!canApprove ? 'Cần quyền “Duyệt chênh lệch ca”' : undefined} onClick={() => setModal('approve')}>
                Duyệt chênh lệch
              </Button>
            )}
            {r.status === 'closed' && (
              <Button variant="secondary" icon={Lock} disabled={!canApprove} title={!canApprove ? 'Cần quyền “Duyệt chênh lệch ca”' : undefined} onClick={() => setModal('lock')}>
                Khóa ca
              </Button>
            )}
            {isClosed && (
              <Button variant="secondary" icon={SlidersHorizontal} disabled={!canAdjust} title={!canAdjust ? 'Cần quyền “Điều chỉnh ca đã đóng”' : undefined} onClick={() => setModal('adjust')}>
                Điều chỉnh
              </Button>
            )}
          </>
        }
      />

      {r.status === 'open' && (
        <Alert tone="info" title="Ca đang mở" className="mb-5">
          Số liệu cập nhật theo thời gian thực; tiền thực tế và chênh lệch có sau khi nhân viên đóng ca.
        </Alert>
      )}
      {r.status === 'pending' && (
        <Alert tone="warning" title={`Chênh lệch ${money(r.diff)} chờ duyệt`} className="mb-5">
          Lý do nhân viên ghi: {r.diffReason ?? '—'}
        </Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-5">
        <StatCard label="Doanh thu" value={money(r.revenue)} icon={TrendingUp} tone="primary" />
        <StatCard label="Số hóa đơn" value={number(r.invoices)} icon={Receipt} />
        <StatCard label="Giảm giá" value={money(r.discount)} icon={BadgePercent} tone="warning" />
        <StatCard label="Hủy hóa đơn" value={number(r.cancelled ?? 0)} icon={Ban} tone="danger" />
        <StatCard label="Hoàn tiền" value={money(r.refundAmount ?? 0)} icon={RotateCcw} tone="danger" hint={`${r.refunds ?? 0} lần`} />
        <StatCard label="Chênh lệch két" value={<DiffValue value={r.diff} />} icon={Vault} tone={r.diff ? 'danger' : 'fresh'} hint={adjTotal ? `sau điều chỉnh ${money((r.diff ?? 0) + adjTotal)}` : undefined} />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'overview', label: 'Tổng quan' },
              { id: 'invoices', label: 'Hóa đơn', count: r.invoices },
              { id: 'moves', label: 'Thu / chi tiền mặt', count: moves.length },
              { id: 'history', label: 'Bàn giao & duyệt', count: history.length },
              { id: 'adjust', label: 'Điều chỉnh', count: adjustments.length },
            ]}
          />
          <div className="pt-5">
            {tab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h4 className="text-sm font-semibold mb-2">Doanh thu theo phương thức thanh toán</h4>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chart} layout="vertical" margin={{ left: 10, right: 30 }}>
                        <CartesianGrid horizontal={false} stroke="#E7E5E4" />
                        <XAxis type="number" tickFormatter={(v) => `${number(v / 1000000, 1)}tr`} tick={{ fontSize: 11, fill: '#57534E' }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 12, fill: '#1C1917' }} axisLine={false} tickLine={false} />
                        <Tooltip formatter={(v) => money(v)} cursor={{ fill: '#F5F5F4' }} />
                        <Bar dataKey="value" name="Doanh thu" radius={[0, 4, 4, 0]} barSize={26}>
                          {chart.map((c) => (
                            <Cell key={c.key} fill={c.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-3 gap-3 mt-2">
                    {chart.map((c) => (
                      <div key={c.key} className="rounded-lg border border-line px-3 py-2">
                        <p className="text-xs text-ink-muted inline-flex items-center gap-1.5">
                          <span className="size-2 rounded-full" style={{ background: c.color }} />
                          {c.name}
                        </p>
                        <p className="num font-semibold">{money(c.value)}</p>
                        <p className="text-[11px] text-ink-subtle num">{r.revenue ? number((c.value / r.revenue) * 100, 1) : 0}%</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-5">
                  <div>
                    <h4 className="text-sm font-semibold mb-2">Cơ cấu tiền mặt trong két</h4>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between py-1">
                        <span className="text-ink-muted">Tiền đầu ca</span>
                        <Money value={r.openingCash} />
                      </div>
                      {Object.entries(r.cashIn).map(([k, v]) => (
                        <div key={k} className="flex justify-between py-1">
                          <span className="text-ink-muted inline-flex items-center gap-1">
                            <ArrowDownLeft className="size-3.5 text-fresh" />
                            {CASH_TYPES[k].label}
                          </span>
                          <span className="num text-fresh">+{number(v)} ₫</span>
                        </div>
                      ))}
                      {Object.entries(r.cashOut).map(([k, v]) => (
                        <div key={k} className="flex justify-between py-1">
                          <span className="text-ink-muted inline-flex items-center gap-1">
                            <ArrowUpRight className="size-3.5 text-danger" />
                            {CASH_TYPES[k].label}
                          </span>
                          <span className="num text-danger">−{number(v)} ₫</span>
                        </div>
                      ))}
                      <div className="flex justify-between py-2 border-t border-line font-semibold">
                        <span>Tiền dự kiến</span>
                        <Money value={r.expectedCash} />
                      </div>
                      <p className="num text-[11px] text-ink-subtle">
                        = {number(r.openingCash)} + {number(r.totalIn)} − {number(r.totalOut)}
                      </p>
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold mb-2">Kiểm đếm theo mệnh giá</h4>
                    {denoms ? <DenominationTable counts={denoms} readOnly totalLabel="Tiền thực tế" /> : <EmptyState title="Chưa kiểm đếm" description="Có số liệu sau khi đóng ca." />}
                  </div>
                </div>
              </div>
            )}

            {tab === 'invoices' && (
              <>
                <Table
                  dense
                  rows={allInvoices}
                  empty={<EmptyState icon={Receipt} title="Chưa có hóa đơn" />}
                  columns={[
                    { key: 'id', header: 'Hóa đơn', render: (i) => <span className="num font-medium">{i.id}</span> },
                    { key: 'at', header: 'Giờ', render: (i) => <span className="num text-ink-muted">{time(i.at)}</span> },
                    { key: 'customer', header: 'Khách', render: (i) => i.customer ?? <span className="text-ink-subtle">Khách lẻ</span> },
                    { key: 'method', header: 'Thanh toán', render: (i) => (i.method === 'split' ? 'Nhiều phương thức' : METHOD_META[i.method]?.label) },
                    { key: 'status', header: 'Trạng thái', render: (i) => (i.status === 'cancelled' ? <Badge tone="neutral">Đã hủy</Badge> : <Badge tone="fresh">Đã thanh toán</Badge>) },
                    { key: 'total', header: 'Tổng', align: 'right', render: (i) => <Money value={i.total} strong={i.status !== 'cancelled'} muted={i.status === 'cancelled'} /> },
                  ]}
                />
                {r.invoices > allInvoices.length && <p className="text-xs text-ink-muted mt-3">Hiển thị {allInvoices.length}/{r.invoices} hóa đơn gần nhất.</p>}
              </>
            )}

            {tab === 'moves' && (
              <Table
                dense
                rows={moves}
                empty={<EmptyState title="Chưa có biến động tiền mặt" />}
                columns={[
                  { key: 'at', header: 'Giờ', render: (m) => <span className="num text-ink-muted">{time(m.at)}</span> },
                  { key: 'type', header: 'Loại', render: (m) => <Badge tone={CASH_TYPES[m.type]?.tone}>{CASH_TYPES[m.type]?.label}</Badge> },
                  { key: 'note', header: 'Nội dung' },
                  { key: 'by', header: 'Người thực hiện', render: (m) => <span className="text-ink-muted">{m.by}</span> },
                  {
                    key: 'amount',
                    header: 'Số tiền',
                    align: 'right',
                    render: (m) => (
                      <span className={`num font-semibold ${CASH_TYPES[m.type]?.dir > 0 ? 'text-fresh' : 'text-danger'}`}>
                        {CASH_TYPES[m.type]?.dir > 0 ? '+' : '−'}
                        {number(m.amount)} ₫
                      </span>
                    ),
                  },
                ]}
              />
            )}

            {tab === 'history' && <Timeline items={history} />}

            {tab === 'adjust' &&
              (adjustments.length === 0 ? (
                <EmptyState
                  icon={SlidersHorizontal}
                  title="Chưa có điều chỉnh"
                  description="Ca đã đóng không sửa trực tiếp. Mọi sai sót được xử lý bằng bút toán điều chỉnh có quyền và nhật ký."
                  action={
                    isClosed && (
                      <Button variant="secondary" disabled={!canAdjust} title={!canAdjust ? 'Cần quyền “Điều chỉnh ca đã đóng”' : undefined} onClick={() => setModal('adjust')}>
                        Tạo điều chỉnh
                      </Button>
                    )
                  }
                />
              ) : (
                <Table
                  dense
                  rows={adjustments}
                  columns={[
                    { key: 'at', header: 'Thời điểm', render: (a) => <span className="num text-ink-muted">{dateTime(a.at)}</span> },
                    { key: 'label', header: 'Loại' },
                    { key: 'reason', header: 'Lý do', render: (a) => `${a.reason}${a.note ? ` — ${a.note}` : ''}` },
                    { key: 'by', header: 'Người thực hiện' },
                    { key: 'amount', header: 'Số tiền', align: 'right', render: (a) => <DiffValue value={a.amount} /> },
                  ]}
                />
              ))}
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Thông tin ca" />
            <KeyValue
              items={[
                ['Cửa hàng / quầy', `${store.name} · ${r.counter}`],
                ['Nhân viên phụ trách', r.staff],
                ['Người giữ két', r.cashHolder],
                ['Mở ca', dateTime(r.openedAt)],
                ['Đóng ca', r.closedAt ? dateTime(r.closedAt) : 'Đang mở'],
                ['Người duyệt', r.approver ? `${r.approver}${r.approvedAt ? ` · ${dateTime(r.approvedAt)}` : ''}` : r.status === 'pending' ? 'Chờ duyệt' : null],
              ]}
            />
          </Card>
          <Card>
            <CardHeader title="Đối soát tiền mặt" />
            <div className="space-y-2 text-sm">
              {[
                ['Tiền đầu ca', r.openingCash],
                ['Tiền dự kiến', r.expectedCash],
                ['Tiền thực tế', r.actualCash],
                ['Nộp về quỹ', r.deposit],
                ['Để lại ca sau', r.leave],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-ink-muted">{k}</span>
                  {v == null ? <span className="text-ink-subtle">—</span> : <Money value={v} />}
                </div>
              ))}
              <div className="flex justify-between border-t border-line pt-2 font-semibold">
                <span>Chênh lệch</span>
                <DiffValue value={r.diff} />
              </div>
              {r.diffReason && <p className="text-xs text-ink-muted">Lý do: {r.diffReason}</p>}
              {adjTotal !== 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-ink-muted">Sau điều chỉnh</span>
                  <DiffValue value={(r.diff ?? 0) + adjTotal} />
                </div>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader title="Thanh toán điện tử" subtitle="Đối soát riêng, không cộng vào két" />
            <div className="space-y-2 text-sm">
              {['transfer', 'wallet'].map((k) => {
                const confirmed = r.bank?.[k] ?? r.byMethod[k]
                return (
                  <div key={k} className="flex justify-between items-center">
                    <span className="text-ink-muted">{METHOD_META[k].label}</span>
                    <span className="flex items-center gap-2">
                      <Money value={r.byMethod[k]} />
                      {r.status !== 'open' && (confirmed === r.byMethod[k] ? <Badge tone="fresh">Khớp</Badge> : <Badge tone="warning">Lệch {money(confirmed - r.byMethod[k])}</Badge>)}
                    </span>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      </div>

      {modal === 'print' && <ShiftPrintModal r={printData} onClose={() => setModal(null)} />}
      <ReasonModal
        open={modal === 'approve'}
        onClose={() => setModal(null)}
        title={`Duyệt chênh lệch ca ${r.id}`}
        description={`Chênh lệch ${money(r.diff)}. Sau khi duyệt, ca chuyển “Đã đóng”.`}
        reasons={['Đồng ý lý do của nhân viên', 'Đã kiểm tra camera, chấp nhận', 'Trừ vào lương nhân viên theo quy định', 'Ghi nhận công nợ nhân viên']}
        confirmLabel="Duyệt"
        onConfirm={({ reason, note }) => {
          patchShift(r.id, { status: 'closed', approver: user.name, approvedAt: new Date().toISOString(), approveNote: `${reason}${note ? ` — ${note}` : ''}` })
          setModal(null)
          toast(`Đã duyệt ca ${r.id}`)
        }}
      />
      <ReasonModal
        open={modal === 'lock'}
        onClose={() => setModal(null)}
        title={`Khóa dữ liệu ca ${r.id}`}
        description="Sau khi khóa, mọi thay đổi chỉ thực hiện bằng điều chỉnh có quyền."
        reasons={['Hoàn tất đối soát cuối ngày', 'Chốt sổ kế toán']}
        confirmLabel="Khóa ca"
        onConfirm={() => {
          patchShift(r.id, { status: 'locked', lockedAt: new Date().toISOString(), lockedBy: user.name })
          setModal(null)
          toast(`Đã khóa ca ${r.id}`)
        }}
      />
      {modal === 'adjust' && (
        <AdjustModal
          r={r}
          onClose={() => setModal(null)}
          onNext={(a) => {
            setPendingAdj(a)
            setModal('adjustReason')
          }}
        />
      )}
      <ReasonModal
        open={modal === 'adjustReason'}
        onClose={() => setModal(null)}
        title="Lý do điều chỉnh ca đã đóng"
        description={pendingAdj ? `Điều chỉnh ${pendingAdj.amount > 0 ? '+' : ''}${money(pendingAdj.amount)} cho ca ${r.id}. Được ghi nhật ký kèm người thực hiện.` : ''}
        reasons={['Ngân hàng báo có trễ', 'Đếm lại két phát hiện sai', 'Nhân viên nộp bù chênh lệch', 'Sai sót nhập liệu phiếu thu/chi']}
        confirmLabel="Ghi điều chỉnh"
        onConfirm={({ reason, note }) => {
          const labels = { cash: 'Tiền mặt thực tế', transfer: 'Doanh thu chuyển khoản', wallet: 'Doanh thu ví / thẻ', compensation: 'Nhân viên bù chênh lệch' }
          patchShift(r.id, { adjustments: [...adjustments, { id: `ADJ-${adjustments.length + 1}`, ...pendingAdj, label: labels[pendingAdj.kind], reason, note, by: user.name, at: new Date().toISOString() }] })
          setModal(null)
          setPendingAdj(null)
          setTab('adjust')
          toast('Đã ghi điều chỉnh ca')
        }}
      />
    </>
  )
}
