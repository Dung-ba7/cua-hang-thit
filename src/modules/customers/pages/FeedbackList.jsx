import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlarmClock, CheckCircle2, Inbox, MessageSquareWarning, QrCode, SearchX } from 'lucide-react'
import { PageHeader, Card, FilterBar, Table, Tabs, Select, Avatar, Badge, LotChip, EmptyState, StatCard, useToast } from '@/components/ui'
import { useSession } from '@/lib/session'
import { customerOf, lotOf, productOf, staffOf } from '@/mocks/data'
import { dateTime, number } from '@/lib/format'
import { ASSIGNEES, FB_CHANNELS, FB_STATUS, FB_TYPES, maskPhone, slaOf } from '../mocks'
import { useFeedback } from '../components/store'
import { FbStatusBadge, FbTypeBadge, PackChip, SlaBadge } from '../components/shared'

const norm = (s) => (s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')

export default function FeedbackList() {
  const { can } = useSession()
  const canView = can('customer.view')
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [list, update] = useFeedback()
  const [tab, setTab] = useState(params.get('status') ?? 'open')
  const [type, setType] = useState('')
  const [assignee, setAssignee] = useState('')
  const [channel, setChannel] = useState('')
  const q = params.get('q') ?? ''
  const setQ = (v) => {
    const n = new URLSearchParams(params)
    if (v) n.set('q', v)
    else n.delete('q')
    setParams(n, { replace: true })
  }

  const isOpen = (f) => !['resolved', 'closed'].includes(f.status)
  const counts = useMemo(() => {
    const c = { open: list.filter(isOpen).length, all: list.length }
    Object.keys(FB_STATUS).forEach((s) => (c[s] = list.filter((f) => f.status === s).length))
    return c
  }, [list])

  const rows = useMemo(() => {
    const nq = norm(q.trim())
    return list
      .filter((f) => (tab === 'all' ? true : tab === 'open' ? isOpen(f) : f.status === tab))
      .filter((f) => !type || f.type === type)
      .filter((f) => !channel || f.channel === channel)
      .filter((f) => !assignee || (assignee === 'none' ? !f.assigneeId : f.assigneeId === assignee))
      .filter((f) => {
        if (!nq) return true
        const cust = customerOf(f.customerId)
        return [f.id, f.title, f.orderId, f.lotId, f.packCode, cust?.name].some((x) => norm(x).includes(nq))
      })
      .sort((a, b) => {
        const order = { overdue: 0, near: 1, ok: 2, done: 3 }
        const d = order[slaOf(a).state] - order[slaOf(b).state]
        return d || a.due.localeCompare(b.due)
      })
  }, [list, tab, type, channel, assignee, q])

  const overdue = list.filter((f) => slaOf(f).state === 'overdue').length
  const fromQr = list.filter((f) => f.channel === 'qr' && isOpen(f)).length
  const unassigned = list.filter((f) => isOpen(f) && !f.assigneeId).length

  const columns = [
    {
      key: 'id',
      header: 'Mã',
      render: (f) => (
        <div>
          <Link to={`/app/feedback/${f.id}`} onClick={(e) => e.stopPropagation()} className="num font-medium text-primary hover:underline">{f.id}</Link>
          <p className="text-[11px] text-ink-subtle flex items-center gap-1 mt-0.5">{f.channel === 'qr' && <QrCode className="size-3" />}{FB_CHANNELS[f.channel]}</p>
        </div>
      ),
    },
    {
      key: 'cust',
      header: 'Khách',
      render: (f) => {
        const c = customerOf(f.customerId)
        if (!c) return <span className="text-ink-muted text-xs">Khách vãng lai<br /><span className="num">{f.guestPhone}</span></span>
        return (
          <div className="min-w-0">
            <p className="font-medium truncate max-w-40">{c.name}</p>
            <p className="num text-xs text-ink-muted">{canView ? c.phone : maskPhone(c.phone)}</p>
          </div>
        )
      },
    },
    { key: 'type', header: 'Loại', render: (f) => <FbTypeBadge type={f.type} /> },
    {
      key: 'title',
      header: 'Nội dung',
      render: (f) => (
        <div className="max-w-64">
          <p className="truncate font-medium">{f.title}</p>
          <p className="truncate text-xs text-ink-muted">{productOf(f.productId)?.name}</p>
        </div>
      ),
    },
    {
      key: 'links',
      header: 'Liên kết',
      render: (f) => (
        <div className="flex flex-col items-start gap-1" onClick={(e) => e.stopPropagation()}>
          {f.orderId && <Link to={`/app/orders/${f.orderId}`} className="num text-xs text-ink-muted hover:text-primary">{f.orderId}</Link>}
          <div className="flex flex-wrap gap-1">
            {f.lotId && <LotChip lot={lotOf(f.lotId)} showExpiry={false} to={`/app/trace?q=${f.lotId}`} />}
            <PackChip code={f.packCode} />
          </div>
        </div>
      ),
    },
    {
      key: 'sla',
      header: 'SLA',
      render: (f) => (
        <div>
          <SlaBadge fb={f} />
          <p className="num text-[11px] text-ink-subtle mt-0.5">Hạn {dateTime(f.due)}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Trạng thái', render: (f) => <FbStatusBadge status={f.status} /> },
    {
      key: 'assignee',
      header: 'Người xử lý',
      render: (f) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {f.assigneeId ? <Avatar name={staffOf(f.assigneeId)?.name} size="sm" /> : <span className="size-7 rounded-full border border-dashed border-line" />}
          <Select
            size="sm"
            className="w-40"
            value={f.assigneeId ?? ''}
            onChange={(e) => {
              const v = e.target.value || null
              update(f.id, { assigneeId: v, status: v && f.status === 'new' ? 'processing' : f.status })
              toast(v ? `Đã giao ${f.id} cho ${staffOf(v)?.name}` : `Đã bỏ phân công ${f.id}`)
            }}
            options={[{ value: '', label: 'Chưa phân công' }, ...ASSIGNEES.map((s) => ({ value: s.id, label: s.name }))]}
          />
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Phản ánh khách hàng"
        subtitle="Tiếp nhận và xử lý phản ánh về chất lượng, trọng lượng, thiếu hàng, giao chậm"
        breadcrumbs={[{ label: 'Khách hàng' }, { label: 'Phản ánh' }]}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Đang mở" value={number(counts.open)} icon={Inbox} tone="info" hint={`${counts.new} mới`} />
        <StatCard label="Quá hạn SLA" value={number(overdue)} icon={AlarmClock} tone="danger" hint="Cần xử lý ngay" />
        <StatCard label="Từ trang QR" value={number(fromQr)} icon={QrCode} tone="warning" hint="Đang mở, có mã lô/gói" />
        <StatCard label="Đã giải quyết" value={number(counts.resolved + counts.closed)} icon={CheckCircle2} tone="fresh" hint={`${unassigned} chưa phân công`} />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'open', label: 'Đang mở', count: counts.open },
              ...Object.entries(FB_STATUS).map(([id, s]) => ({ id, label: s.label, count: counts[id] })),
              { id: 'all', label: 'Tất cả', count: counts.all },
            ]}
          />
        </div>
        <FilterBar search={q} onSearch={setQ} placeholder="Tìm mã, khách, mã đơn, mã lô/gói…" actions={<span className="text-xs text-ink-muted">{rows.length} phản ánh</span>}>
          <Select size="sm" className="w-40" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: '', label: 'Mọi loại' }, ...Object.entries(FB_TYPES).map(([value, t]) => ({ value, label: t.label }))]} />
          <Select size="sm" className="w-40" value={channel} onChange={(e) => setChannel(e.target.value)} options={[{ value: '', label: 'Mọi kênh' }, ...Object.entries(FB_CHANNELS).map(([value, label]) => ({ value, label }))]} />
          <Select size="sm" className="w-44" value={assignee} onChange={(e) => setAssignee(e.target.value)} options={[{ value: '', label: 'Mọi người xử lý' }, { value: 'none', label: 'Chưa phân công' }, ...ASSIGNEES.map((s) => ({ value: s.id, label: s.name }))]} />
          {(type || channel || assignee) && (
            <button className="text-xs text-primary hover:underline" onClick={() => { setType(''); setChannel(''); setAssignee('') }}>Xóa lọc</button>
          )}
        </FilterBar>
        <Table
          columns={columns}
          rows={rows}
          onRowClick={(f) => navigate(`/app/feedback/${f.id}`)}
          rowClassName={(f) => (slaOf(f).state === 'overdue' ? 'bg-danger-soft/30' : undefined)}
          empty={
            <EmptyState
              icon={q ? SearchX : MessageSquareWarning}
              title={q ? `Không có phản ánh khớp “${q}”` : 'Không có phản ánh trong mục này'}
              description="Phản ánh mới từ trang QR, Zalo, Facebook và hotline sẽ xuất hiện tại đây."
            />
          }
        />
      </Card>
      <p className="text-xs text-ink-subtle mt-3 flex items-center gap-1.5">
        <Badge tone="danger" dot={false}>SLA</Badge> Chất lượng / thiếu hàng: phản hồi trong 2 giờ · Sai trọng lượng, giao chậm: 4 giờ.
      </p>
    </>
  )
}
