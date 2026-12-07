import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, CircleDot, Clock, Lock, Monitor, ReceiptText, TrendingUp } from 'lucide-react'
import { Badge, Button, Card, EmptyState, FilterBar, Money, PageHeader, ReasonModal, Select, StatCard, StatusBadge, Table, Tabs, useToast } from '@/components/ui'
import { date, money, number, time } from '@/lib/format'
import { usePos } from '@/lib/pos'
import { useSession } from '@/lib/session'
import { SHIFT_STATUS } from '../mocks'
import { useShifts } from '../useShifts'
import DiffValue from '../components/DiffValue'

export default function ShiftList() {
  const rows = useShifts()
  const { patchShift } = usePos()
  const { can, user } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [counter, setCounter] = useState('')
  const [person, setPerson] = useState('')
  const [day, setDay] = useState('')
  const [approve, setApprove] = useState(null)

  const days = [...new Set(rows.map((r) => r.openedAt.slice(0, 10)))].sort().reverse()
  const people = [...new Set(rows.map((r) => r.staff))]
  const filtered = rows.filter(
    (r) =>
      (status === 'all' || r.status === status) &&
      (!counter || r.counter === counter) &&
      (!person || r.staff === person) &&
      (!day || r.openedAt.startsWith(day)) &&
      (!q || `${r.id} ${r.staff} ${r.cashHolder}`.toLowerCase().includes(q.toLowerCase())),
  )
  const count = (s) => rows.filter((r) => r.status === s).length
  const today = rows.filter((r) => r.openedAt.startsWith('2026-12-03'))
  const totalDiff = rows.filter((r) => r.diff != null).reduce((a, r) => a + r.diff, 0)
  const canApprove = can('shift.approve')

  return (
    <>
      <PageHeader
        title="Ca bán hàng"
        subtitle="Theo dõi ca POS theo quầy, nhân viên; duyệt chênh lệch và khóa dữ liệu ca."
        breadcrumbs={[{ label: 'Bán hàng' }, { label: 'Ca bán hàng' }]}
        actions={
          <Button icon={Monitor} variant="secondary" onClick={() => navigate('/pos/shift/open')}>
            Mở POS
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard label="Ca đang mở" value={number(count('open'))} icon={CircleDot} tone="info" hint="trên tất cả quầy" />
        <StatCard label="Chờ duyệt chênh lệch" value={number(count('pending'))} icon={Clock} tone="warning" />
        <StatCard label="Doanh thu ca hôm nay" value={money(today.reduce((a, r) => a + r.revenue, 0))} icon={TrendingUp} tone="primary" hint={`${today.length} ca`} />
        <StatCard label="Tổng chênh lệch tiền mặt" value={<DiffValue value={totalDiff} />} icon={AlertTriangle} tone={totalDiff === 0 ? 'fresh' : 'danger'} hint="các ca đã kiểm đếm" />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-3">
          <Tabs
            value={status}
            onChange={setStatus}
            tabs={[
              { id: 'all', label: 'Tất cả', count: rows.length },
              ...Object.entries(SHIFT_STATUS).map(([id, s]) => ({ id, label: s.label, count: count(id) })),
            ]}
          />
        </div>
        <FilterBar search={q} onSearch={setQ} placeholder="Mã ca, nhân viên…">
          <Select size="sm" className="w-32" value={counter} onChange={(e) => setCounter(e.target.value)} placeholder="Mọi quầy" options={['Quầy 1', 'Quầy 2']} />
          <Select size="sm" className="w-44" value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Mọi nhân viên" options={people} />
          <Select size="sm" className="w-36" value={day} onChange={(e) => setDay(e.target.value)} placeholder="Mọi ngày" options={days.map((d) => ({ value: d, label: date(d) }))} />
        </FilterBar>
        <Table
          rows={filtered}
          onRowClick={(r) => navigate(`/app/shifts/${r.id}`)}
          empty={<EmptyState icon={ReceiptText} title="Không có ca phù hợp" description="Thử bỏ bớt bộ lọc." />}
          columns={[
            {
              key: 'id',
              header: 'Ca',
              render: (r) => (
                <div>
                  <p className="num font-semibold">{r.id}</p>
                  <p className="text-xs text-ink-muted">{r.counter}</p>
                </div>
              ),
            },
            {
              key: 'staff',
              header: 'Nhân viên',
              render: (r) => (
                <div>
                  <p>{r.staff}</p>
                  {r.cashHolder !== r.staff && <p className="text-xs text-ink-muted">Giữ két: {r.cashHolder}</p>}
                </div>
              ),
            },
            {
              key: 'time',
              header: 'Thời gian',
              render: (r) => (
                <div className="num text-xs">
                  <p>{date(r.openedAt)}</p>
                  <p className="text-ink-muted">
                    {time(r.openedAt)} – {r.closedAt ? time(r.closedAt) : 'nay'}
                  </p>
                </div>
              ),
            },
            { key: 'invoices', header: 'HĐ', align: 'right', render: (r) => <span className="num">{r.invoices}</span> },
            { key: 'revenue', header: 'Doanh thu', align: 'right', render: (r) => <Money value={r.revenue} strong /> },
            { key: 'expected', header: 'TM dự kiến', align: 'right', render: (r) => <Money value={r.expectedCash} muted /> },
            { key: 'actual', header: 'TM thực tế', align: 'right', render: (r) => (r.actualCash == null ? <span className="text-ink-subtle">—</span> : <Money value={r.actualCash} />) },
            { key: 'diff', header: 'Chênh lệch', align: 'right', render: (r) => <DiffValue value={r.diff} /> },
            {
              key: 'status',
              header: 'Trạng thái',
              render: (r) => (
                <div className="flex items-center gap-1.5">
                  <StatusBadge map={SHIFT_STATUS} value={r.status} />
                  {r.status === 'locked' && <Lock className="size-3.5 text-ink-subtle" />}
                  {r.live && <Badge tone="primary" dot={false}>Phiên này</Badge>}
                </div>
              ),
            },
            {
              key: 'act',
              header: '',
              align: 'right',
              render: (r) =>
                r.status === 'pending' ? (
                  <span onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" disabled={!canApprove} title={!canApprove ? 'Cần quyền “Duyệt chênh lệch ca”' : undefined} onClick={() => setApprove(r)}>
                      Duyệt
                    </Button>
                  </span>
                ) : null,
            },
          ]}
        />
      </Card>

      <ReasonModal
        open={!!approve}
        onClose={() => setApprove(null)}
        title={`Duyệt chênh lệch ca ${approve?.id ?? ''}`}
        description={approve ? `Chênh lệch ${money(approve.diff)} — lý do nhân viên ghi: “${approve.diffReason ?? 'không có'}”. Sau khi duyệt, ca chuyển “Đã đóng”.` : ''}
        reasons={['Đồng ý lý do của nhân viên', 'Đã kiểm tra camera, chấp nhận', 'Trừ vào lương nhân viên theo quy định', 'Ghi nhận công nợ nhân viên']}
        confirmLabel="Duyệt chênh lệch"
        onConfirm={({ reason, note }) => {
          patchShift(approve.id, { status: 'closed', approver: user.name, approvedAt: new Date().toISOString(), approveNote: `${reason}${note ? ` — ${note}` : ''}` })
          toast(`Đã duyệt ca ${approve.id}`)
          setApprove(null)
        }}
      />
    </>
  )
}
