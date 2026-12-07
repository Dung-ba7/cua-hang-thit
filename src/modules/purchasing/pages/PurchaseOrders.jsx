import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ClipboardList, FilePlus2, PackageCheck, Scale, Truck } from 'lucide-react'
import { Button, Can, Card, EmptyState, FilterBar, Money, PageHeader, Select, StatCard, Table, Tabs, useToast } from '@/components/ui'
import { date, dateTime, money } from '@/lib/format'
import { useSession } from '@/lib/session'
import { productOf, supplierOf, suppliers } from '@/mocks/data'
import { PO_STATUS, poOrderedTotal, poReceivedTotal, purchaseOrders } from '../mocks'
import { PoProgress, PoStatusBadge } from '../components/shared'
import CreatePoModal from '../components/CreatePoModal'

export default function PurchaseOrders() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { user } = useSession()
  const [list, setList] = useState(() => [...purchaseOrders])
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [supplier, setSupplier] = useState('')
  const [createOpen, setCreateOpen] = useState(() => !!location.state?.createFor)
  const [createFor, setCreateFor] = useState(location.state?.createFor ?? '')

  const nextId = `PO-2412-${String(Math.max(...list.map((p) => Number(p.id.slice(-3)))) + 1).padStart(3, '0')}`

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return list.filter(
      (p) =>
        (status === 'all' || p.status === status) &&
        (!supplier || p.supplierId === supplier) &&
        (!q || [p.id, supplierOf(p.supplierId)?.name, ...p.lines.map((l) => productOf(l.productId)?.name)].join(' ').toLowerCase().includes(q)),
    )
  }, [list, status, search, supplier])

  const count = (s) => list.filter((p) => p.status === s).length
  const dueToday = list.filter((p) => ['sent', 'receiving'].includes(p.status) && p.expectedAt.startsWith('2026-12-03'))
  const openValue = list.filter((p) => ['sent', 'receiving'].includes(p.status)).reduce((s, p) => s + poOrderedTotal(p), 0)

  const create = (po, send) => {
    const full = { ...po, createdBy: user.name }
    purchaseOrders.unshift(full) // giữ trong phiên demo để trang chi tiết đọc được
    setList((l) => [full, ...l])
    setCreateOpen(false)
    toast(send ? `Đã gửi ${po.id} tới ${supplierOf(po.supplierId)?.name}` : `Đã lưu nháp ${po.id}`)
  }

  return (
    <div>
      <PageHeader
        title="Đơn đặt hàng"
        subtitle="Đặt hàng nhà cung cấp, theo dõi nhận hàng và đối chiếu trọng lượng thực nhận"
        breadcrumbs={[{ label: 'Nhập hàng' }, { label: 'Đơn đặt hàng' }]}
        actions={
          <Button icon={FilePlus2} onClick={() => { setCreateFor(''); setCreateOpen(true) }}>
            Tạo đơn đặt hàng
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Cần nhận hôm nay" value={dueToday.length} hint={dueToday.map((p) => p.id.slice(-3)).join(', ') || 'Không có'} icon={Truck} tone="warning" />
        <StatCard label="Đang nhận dở" value={count('receiving')} hint="còn dòng chưa cân" icon={Scale} tone="info" />
        <StatCard label="Giá trị đơn đang mở" value={<Can perm="cost.view" mode="mask">{money(openValue)}</Can>} hint="Đã gửi + đang nhận" icon={ClipboardList} />
        <StatCard label="Hoàn tất tháng 12" value={list.filter((p) => p.status === 'completed' && p.receivedAt >= '2026-12-01').length} hint="đơn đã nhập kho" icon={PackageCheck} tone="fresh" />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-3">
          <Tabs
            value={status}
            onChange={setStatus}
            tabs={[{ id: 'all', label: 'Tất cả', count: list.length }, ...Object.entries(PO_STATUS).map(([id, s]) => ({ id, label: s.label, count: count(id) }))]}
          />
        </div>
        <FilterBar search={search} onSearch={setSearch} placeholder="Tìm mã đơn, NCC, sản phẩm…">
          <Select size="sm" className="w-60" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Tất cả nhà cung cấp" options={suppliers.map((s) => ({ value: s.id, label: s.name }))} />
        </FilterBar>
        <Table
          rows={rows}
          onRowClick={(p) => navigate(`/app/purchase-orders/${p.id}`)}
          empty={
            <EmptyState
              icon={ClipboardList}
              title="Không có đơn đặt hàng"
              description={status === 'all' && !search && !supplier ? 'Tạo đơn đầu tiên để đặt hàng nhà cung cấp.' : 'Không có đơn khớp bộ lọc hiện tại.'}
              action={<Button size="sm" icon={FilePlus2} onClick={() => setCreateOpen(true)}>Tạo đơn đặt hàng</Button>}
            />
          }
          columns={[
            {
              key: 'id',
              header: 'Mã đơn',
              render: (p) => (
                <div>
                  <p className="num font-medium">{p.id}</p>
                  <p className="text-xs text-ink-muted">{p.createdBy}</p>
                </div>
              ),
            },
            { key: 'supplier', header: 'Nhà cung cấp', render: (p) => <span className="font-medium">{supplierOf(p.supplierId)?.name}</span> },
            {
              key: 'lines',
              header: 'Sản phẩm',
              render: (p) => (
                <span className="text-ink-muted text-xs">
                  {p.lines.slice(0, 2).map((l) => productOf(l.productId)?.name).join(', ')}
                  {p.lines.length > 2 && ` +${p.lines.length - 2}`}
                </span>
              ),
            },
            { key: 'createdAt', header: 'Ngày đặt', render: (p) => <span className="num text-xs">{date(p.createdAt)}</span> },
            {
              key: 'expectedAt',
              header: 'Giao dự kiến',
              render: (p) => <span className={`num text-xs ${['sent', 'receiving'].includes(p.status) && p.expectedAt < '2026-12-03T09' ? 'text-warning font-semibold' : ''}`}>{dateTime(p.expectedAt)}</span>,
            },
            { key: 'progress', header: 'Nhận hàng', render: (p) => <PoProgress po={p} /> },
            { key: 'value', header: 'Giá trị', align: 'right', render: (p) => <Can perm="cost.view" mode="mask"><Money value={p.status === 'completed' ? poReceivedTotal(p) : poOrderedTotal(p)} /></Can> },
            { key: 'status', header: 'Trạng thái', render: (p) => <PoStatusBadge status={p.status} /> },
            {
              key: 'act',
              header: '',
              align: 'right',
              render: (p) =>
                ['sent', 'receiving'].includes(p.status) ? (
                  <Button size="xs" variant="secondary" icon={PackageCheck} onClick={(e) => { e.stopPropagation(); navigate(`/app/receiving/${p.id}`) }}>
                    Nhận hàng
                  </Button>
                ) : null,
            },
          ]}
        />
        <div className="px-4 py-3 border-t border-line text-xs text-ink-muted">{rows.length} đơn</div>
      </Card>

      <CreatePoModal open={createOpen} onClose={() => setCreateOpen(false)} onCreate={create} defaultSupplier={createFor} nextId={nextId} />
    </div>
  )
}
