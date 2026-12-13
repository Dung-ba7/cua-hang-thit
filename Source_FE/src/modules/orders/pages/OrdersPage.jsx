import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCheck, ClipboardList, Columns3, MapPin, Plus, Printer, RefreshCw, Rows3, Store as StoreIcon, Truck } from 'lucide-react'
import { Badge, Button, Card, EmptyState, FilterBar, PageHeader, Select, StatCard, StatusBadge, Table, useToast } from '@/components/ui'
import { CHANNELS, ORDER_STATUS, productOf } from '@/mocks/data'
import { time } from '@/lib/format'
import { confirmOrderApi, reloadOrders, useOrders, useOrdersMeta } from '../store'
import { FLOW, FULFILLMENT, activeLines, orderCustomer, orderTotal } from '../mocks'
import { ChannelTag, OrderBadges, OrderTotal, PrintModal, SlotTag } from '../components/OrderBits'
import CreateOrderModal from '../components/CreateOrderModal'

const COL_TONE = { new: 'border-t-info', confirmed: 'border-t-info', preparing: 'border-t-warning', ready: 'border-t-fresh', delivering: 'border-t-info', completed: 'border-t-fresh' }

export default function OrdersPage() {
  const orders = useOrders()
  const { loading } = useOrdersMeta()
  const navigate = useNavigate()
  const toast = useToast()

  useEffect(() => {
    reloadOrders().catch(() => {})
  }, [])
  const [view, setView] = useState('kanban')
  const [q, setQ] = useState('')
  const [channel, setChannel] = useState('')
  const [status, setStatus] = useState('')
  const [slot, setSlot] = useState('')
  const [ful, setFul] = useState('')
  const [selected, setSelected] = useState([])
  const [createOpen, setCreateOpen] = useState(false)
  const [printQueue, setPrintQueue] = useState([])

  const slots = useMemo(() => [...new Set(orders.map((o) => o.slot).filter(Boolean))].sort(), [orders])

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase()
    return orders.filter((o) => {
      if (channel && o.channel !== channel) return false
      if (status && o.status !== status) return false
      if (slot && o.slot !== slot) return false
      if (ful === 'delivery' && o.fulfillment !== 'delivery') return false
      if (ful === 'pickup' && o.fulfillment !== 'pickup') return false
      if (kw) {
        const c = orderCustomer(o)
        const hay = `${o.id} ${c.name} ${c.phone} ${o.address ?? ''} ${o.lines.map((l) => productOf(l.productId)?.name).join(' ')}`.toLowerCase()
        if (!hay.includes(kw)) return false
      }
      return true
    })
  }, [orders, q, channel, status, slot, ful])

  const counts = useMemo(() => {
    const active = orders.filter((o) => !['completed', 'cancelled', 'failed', 'returned'].includes(o.status))
    return {
      active: active.length,
      newCount: orders.filter((o) => o.status === 'new').length,
      issues: orders.filter((o) => ['failed', 'returned'].includes(o.status)).length,
      value: active.reduce((s, o) => s + orderTotal(o), 0),
    }
  }, [orders])

  const selectedOrders = orders.filter((o) => selected.includes(o.id))
  const confirmable = selectedOrders.filter((o) => o.status === 'new')

  const bulkConfirm = async () => {
    try {
      await Promise.all(confirmable.map((o) => confirmOrderApi(o.id)))
      toast(`Đã xác nhận ${confirmable.length} đơn`)
      setSelected([])
    } catch (err) {
      toast(err?.message || 'Không xác nhận được đơn', 'danger')
    }
  }
  const bulkPrint = () => {
    setPrintQueue(selectedOrders.map((o) => o.id))
  }

  const toggleSel = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const columns = [
    {
      key: 'id',
      header: 'Mã đơn',
      render: (o) => (
        <div>
          <p className="num font-semibold text-ink">{o.id}</p>
          <p className="num text-[11px] text-ink-subtle">{time(o.createdAt)}</p>
        </div>
      ),
    },
    { key: 'channel', header: 'Kênh', render: (o) => <ChannelTag channel={o.channel} /> },
    {
      key: 'customer',
      header: 'Khách hàng',
      render: (o) => {
        const c = orderCustomer(o)
        return (
          <div className="min-w-0">
            <p className="font-medium truncate max-w-48">{c.name}</p>
            <p className="num text-[11px] text-ink-subtle">{c.phone}</p>
          </div>
        )
      },
    },
    {
      key: 'slot',
      header: 'Khung giờ / Nhận',
      render: (o) => (
        <div className="space-y-1">
          <SlotTag slot={o.slot} />
          <p className="text-[11px] text-ink-muted">{FULFILLMENT[o.fulfillment]}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Đơn · Thanh toán · Giao', render: (o) => <OrderBadges order={o} /> },
    { key: 'total', header: 'Tổng tiền', align: 'right', render: (o) => <OrderTotal order={o} /> },
  ]

  const resetFilters = () => {
    setQ('')
    setChannel('')
    setStatus('')
    setSlot('')
    setFul('')
  }

  return (
    <>
      <PageHeader
        title="Đơn hàng"
        subtitle="Đơn khách đặt trên website và đơn qua điện thoại, Zalo / Facebook do nhân viên ghi nhận"
        breadcrumbs={[{ label: 'Bán hàng' }, { label: 'Đơn hàng' }]}
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} loading={loading} onClick={() => reloadOrders().catch(() => {})}>
              Làm mới
            </Button>
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>
              Ghi nhận đơn đặt
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
        <StatCard label="Đơn đang xử lý" value={counts.active} icon={ClipboardList} tone="primary" hint={`${counts.newCount} đơn mới chưa xác nhận`} />
        <StatCard label="Giao thất bại / đổi trả" value={counts.issues} icon={Truck} tone="danger" hint="Cần giao lại hoặc nhập kho" />
        <StatCard label="Giá trị đơn đang xử lý" value={<span className="text-xl">{counts.value.toLocaleString('vi-VN')} ₫</span>} icon={StoreIcon} />
      </div>

      <Card padded={false}>
        <FilterBar
          search={q}
          onSearch={setQ}
          placeholder="Mã đơn, khách, SĐT, sản phẩm…"
          actions={
            <div className="flex bg-canvas p-1 rounded-lg">
              {[
                { id: 'kanban', label: 'Kanban', icon: Columns3 },
                { id: 'table', label: 'Bảng', icon: Rows3 },
              ].map((v) => (
                <button key={v.id} onClick={() => setView(v.id)} className={clsx('inline-flex items-center gap-1.5 px-3 h-7 rounded-md text-xs font-medium', view === v.id ? 'bg-surface shadow-sm text-ink' : 'text-ink-muted hover:text-ink')}>
                  <v.icon className="size-3.5" />
                  {v.label}
                </button>
              ))}
            </div>
          }
        >
          <Select size="sm" className="w-36" value={channel} onChange={(e) => setChannel(e.target.value)} placeholder="Tất cả kênh" options={Object.entries(CHANNELS).map(([value, label]) => ({ value, label }))} />
          <Select size="sm" className="w-44" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Tất cả trạng thái" options={Object.entries(ORDER_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
          <Select size="sm" className="w-40" value={slot} onChange={(e) => setSlot(e.target.value)} placeholder="Mọi khung giờ" options={slots} />
          <Select size="sm" className="w-40" value={ful} onChange={(e) => setFul(e.target.value)} placeholder="Giao & nhận tại tiệm" options={[{ value: 'delivery', label: 'Giao hàng' }, { value: 'pickup', label: 'Nhận tại tiệm' }]} />
        </FilterBar>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 bg-primary-soft/60 border-b border-line text-sm">
            <span className="font-medium">Đã chọn {selected.length} đơn</span>
            <Button size="sm" icon={CheckCheck} disabled={!confirmable.length} onClick={bulkConfirm} title={!confirmable.length ? 'Chỉ xác nhận được đơn ở trạng thái Mới' : undefined}>
              Xác nhận {confirmable.length ? `(${confirmable.length})` : ''}
            </Button>
            <Button size="sm" variant="secondary" icon={Printer} onClick={bulkPrint}>
              In phiếu soạn
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
              Bỏ chọn
            </Button>
          </div>
        )}

        {view === 'table' ? (
          <Table
            columns={columns}
            rows={filtered}
            selectable
            selected={selected}
            onSelectedChange={setSelected}
            onRowClick={(o) => navigate(`/app/orders/${o.id}`)}
            empty={<EmptyState title="Không có đơn phù hợp" description="Thử bỏ bớt bộ lọc hoặc tìm theo mã đơn / SĐT." action={<Button variant="secondary" size="sm" onClick={resetFilters}>Xóa bộ lọc</Button>} />}
          />
        ) : (
          <Kanban orders={filtered} selected={selected} onToggle={toggleSel} onOpen={(o) => navigate(`/app/orders/${o.id}`)} onReset={resetFilters} />
        )}
      </Card>

      <CreateOrderModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(id) => navigate(`/app/orders/${id}`)} />
      <PrintModal open={printQueue.length > 0} onClose={() => setPrintQueue((q2) => q2.slice(1))} order={orders.find((o) => o.id === printQueue[0])} type="picklist" />
    </>
  )
}

function Kanban({ orders, selected, onToggle, onOpen, onReset }) {
  const off = orders.filter((o) => !FLOW.includes(o.status))
  if (orders.length === 0)
    return <EmptyState title="Không có đơn phù hợp" description="Thử bỏ bớt bộ lọc." action={<Button variant="secondary" size="sm" onClick={onReset}>Xóa bộ lọc</Button>} />
  return (
    <div className="p-4">
      <div className="flex gap-3 overflow-x-auto scrollbar-thin pb-2">
        {FLOW.map((s) => {
          const list = orders.filter((o) => o.status === s)
          return (
            <div key={s} className={clsx('w-72 shrink-0 rounded-lg bg-canvas border-t-4', COL_TONE[s])}>
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-sm font-semibold">{ORDER_STATUS[s].label}</span>
                <span className="num text-xs rounded-full bg-surface px-2 py-0.5 text-ink-muted">{list.length}</span>
              </div>
              <div className="px-2 pb-2 space-y-2 min-h-24 max-h-[620px] overflow-y-auto scrollbar-thin">
                {list.length === 0 && <p className="text-xs text-ink-subtle text-center py-6">Không có đơn</p>}
                {list.map((o) => (
                  <KanbanCard key={o.id} order={o} checked={selected.includes(o.id)} onToggle={() => onToggle(o.id)} onOpen={() => onOpen(o)} />
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {off.length > 0 && (
        <div className="mt-3 rounded-lg border border-line p-3">
          <p className="text-xs font-medium text-ink-muted mb-2">Ngoài luồng chính ({off.length})</p>
          <div className="flex flex-wrap gap-2">
            {off.map((o) => (
              <button key={o.id} onClick={() => onOpen(o)} className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs hover:bg-surface-muted">
                <span className="num font-semibold">{o.id}</span>
                <StatusBadge map={ORDER_STATUS} value={o.status} />
                <span className="text-ink-muted">{orderCustomer(o).name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function KanbanCard({ order: o, checked, onToggle, onOpen }) {
  const c = orderCustomer(o)
  return (
    <div onClick={onOpen} className={clsx('rounded-md bg-surface border p-3 cursor-pointer hover:shadow-pop transition-shadow', checked ? 'border-primary ring-2 ring-primary/15' : 'border-line')}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="num text-sm font-semibold">{o.id}</p>
          <p className="text-xs text-ink-muted truncate">{c.name}</p>
        </div>
        <input type="checkbox" className="size-4 accent-primary mt-0.5" checked={checked} onClick={(e) => e.stopPropagation()} onChange={onToggle} aria-label={`Chọn ${o.id}`} />
      </div>
      <div className="flex items-center gap-2 mt-2 flex-wrap">
        <ChannelTag channel={o.channel} />
        <SlotTag slot={o.slot} />
        {o.fulfillment === 'delivery' ? <MapPin className="size-3.5 text-ink-subtle" aria-label="Giao hàng" /> : <Badge tone="neutral" dot={false}>Tại tiệm</Badge>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        <OrderBadges order={o} />
      </div>
      <div className="flex items-end justify-between mt-2 pt-2 border-t border-line">
        <span className="text-[11px] text-ink-subtle">{activeLines(o).length} sản phẩm</span>
        <OrderTotal order={o} />
      </div>
    </div>
  )
}
