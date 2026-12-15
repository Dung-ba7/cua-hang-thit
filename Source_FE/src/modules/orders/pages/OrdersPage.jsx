import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCheck, ChevronDown, ChevronRight, ClipboardList, MapPin, Store as StoreIcon, Truck } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, FilterBar, Money, PageHeader, Pagination, Select, StatCard, StatusBadge, Table, Tabs, useToast } from '@/components/ui'
import { DELIVERY_STATUS, ORDER_STATUS, PAYMENT_STATUS, productOf } from '@/mocks/data'
import { date } from '@/lib/format'
import { useSession } from '@/lib/session'
import { completePickupApi, confirmOrderApi, reloadOrders, useOrders, useOrdersMeta } from '../store'
import { FLOW, ORDER_WORKFLOW, activeLines, compareSlot, orderCustomer, orderTotal, paidAmount } from '../mocks'
import { OrderTotal } from '../components/OrderBits'

const COL_TONE = { new: 'border-t-info', preparing: 'border-t-warning', ready: 'border-t-fresh', delivering: 'border-t-info' }
const PAGE_SIZE = 10

export default function OrdersPage() {
  const orders = useOrders()
  const { loaded: ordersLoaded, loading: ordersLoading, error: ordersError } = useOrdersMeta()
  const { role } = useSession()
  const canFulfill = role === 'staff'
  const isManager = role === 'owner'
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const setQ = (v) => {
    const next = new URLSearchParams(params)
    if (v) next.set('q', v)
    else next.delete('q')
    setParams(next, { replace: true })
    setPage(1)
  }

  useEffect(() => {
    reloadOrders().catch(() => {})
  }, [])
  const [tab, setTab] = useState('active')
  const [status, setStatus] = useState('')
  const [slot, setSlot] = useState('')
  const [ful, setFul] = useState('')
  const [completedSort, setCompletedSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [completingPickup, setCompletingPickup] = useState(null)
  const [preparingOrder, setPreparingOrder] = useState(null)

  // Giai đoạn "đang giao" thuộc về shipper — Staff không thấy các đơn này, chỉ Chủ tiệm theo dõi được
  const workflowOrders = useMemo(
    () => orders.filter((o) => ORDER_WORKFLOW.includes(o.status) && (isManager || o.status !== 'delivering')),
    [orders, isManager],
  )
  const activeFlow = useMemo(
    () => FLOW.filter((s) => s !== 'completed' && (isManager || s !== 'delivering')),
    [isManager],
  )
  const slots = useMemo(() => [...new Set(workflowOrders.map((o) => o.slot).filter(Boolean))].sort(compareSlot), [workflowOrders])

  const matchCommon = useMemo(() => {
    const kw = q.trim().toLowerCase()
    return (o) => {
      if (slot && o.slot !== slot) return false
      if (ful === 'delivery' && o.fulfillment !== 'delivery') return false
      if (ful === 'pickup' && o.fulfillment !== 'pickup') return false
      if (kw) {
        const c = orderCustomer(o)
        const hay = `${o.id} ${c.name} ${c.phone} ${o.address ?? ''} ${o.lines.map((l) => productOf(l.productId)?.name).join(' ')}`.toLowerCase()
        if (!hay.includes(kw)) return false
      }
      return true
    }
  }, [q, slot, ful])

  const activeOrders = useMemo(
    () => workflowOrders.filter((o) => o.status !== 'completed' && (!status || o.status === status) && matchCommon(o)),
    [workflowOrders, status, matchCommon],
  )
  const completedOrders = useMemo(
    () =>
      workflowOrders
        .filter((o) => o.status === 'completed' && matchCommon(o))
        .sort((a, b) => {
          const da = orderDay(a)
          const db = orderDay(b)
          const dayDiff = completedSort === 'oldest' ? da.localeCompare(db) : db.localeCompare(da)
          return dayDiff || compareSlot(a.slot, b.slot)
        }),
    [workflowOrders, matchCommon, completedSort],
  )

  const counts = useMemo(() => {
    const active = workflowOrders.filter((o) => o.status !== 'completed')
    return {
      active: active.length,
      completed: workflowOrders.length - active.length,
      newCount: workflowOrders.filter((o) => o.status === 'new').length,
      readyCount: workflowOrders.filter((o) => o.status === 'ready').length,
      value: active.reduce((s, o) => s + orderTotal(o), 0),
    }
  }, [workflowOrders])

  const totalPages = Math.max(1, Math.ceil(completedOrders.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const completedRows = completedOrders.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const completePickup = async (order) => {
    setCompletingPickup(order.id)
    try {
      await completePickupApi(order.id, Math.max(0, orderTotal(order) - paidAmount(order)))
      toast(`Đã xác nhận khách nhận đơn ${order.id}`)
    } catch (err) {
      toast(err?.message || 'Không thể hoàn tất đơn nhận tại tiệm', 'danger')
    } finally {
      setCompletingPickup(null)
    }
  }
  const prepareOrder = async (order) => {
    setPreparingOrder(order.id)
    try {
      await confirmOrderApi(order.id)
      toast(`Đã chuyển ${order.id} sang Đang chuẩn bị`)
    } catch (err) {
      toast(err?.message || 'Không thể bắt đầu chuẩn bị đơn', 'danger')
    } finally {
      setPreparingOrder(null)
    }
  }
  const resetFilters = () => {
    setStatus('')
    setSlot('')
    setFul('')
    setQ('')
    setPage(1)
  }

  const completedCols = [
    { key: 'id', header: 'Mã đơn', render: (o) => <span className="num font-semibold">{o.id}</span> },
    {
      key: 'customer',
      header: 'Khách hàng',
      render: (o) => {
        const c = orderCustomer(o)
        return (
          <div className="min-w-0">
            <p className="font-medium truncate">{c.name}</p>
            <p className="num text-xs text-ink-muted">{c.phone}</p>
          </div>
        )
      },
    },
    {
      key: 'slot',
      header: 'Ngày & khung giờ',
      render: (o) => (
        <div className="min-w-0">
          <p className="num font-medium">{date(o.date || o.deliveredAt || o.createdAt)}</p>
          <p className="num text-xs text-ink-muted">{o.slot || '—'}</p>
        </div>
      ),
    },
    {
      key: 'fulfillment',
      header: 'Hình thức',
      render: (o) =>
        o.fulfillment === 'delivery' ? (
          <div className="min-w-0">
            <p className="font-medium">Giao hàng</p>
            {o.shipperName && <p className="text-xs text-ink-muted truncate">{o.shipperName}</p>}
          </div>
        ) : (
          <span className="font-medium text-ink-muted">Nhận tại tiệm</span>
        ),
    },
    { key: 'payment', header: 'Thanh toán', render: (o) => <StatusBadge map={PAYMENT_STATUS} value={o.payment} /> },
    { key: 'items', header: 'Sản phẩm', align: 'right', render: (o) => <span className="num text-ink-muted">{activeLines(o).length}</span> },
    { key: 'total', header: 'Tổng tiền', align: 'right', render: (o) => <Money value={orderTotal(o)} strong /> },
  ]

  return (
    <>
      <PageHeader
        title="Đơn hàng"
        subtitle="Đơn khách đặt qua website"
        breadcrumbs={[{ label: 'Bán hàng' }, { label: 'Đơn hàng' }]}
        actions={
          isManager && (
            <Button icon={Truck} onClick={() => navigate('/app/dispatch')}>
              Điều phối giao hàng
            </Button>
          )
        }
      />

      {ordersError && (
        <Alert
          tone="danger"
          className="mb-4"
          title="Không tải được danh sách đơn hàng"
          action={
            <Button size="sm" variant="secondary" loading={ordersLoading} onClick={() => reloadOrders().catch(() => {})}>
              Thử lại
            </Button>
          }
        >
          {ordersError}
        </Alert>
      )}

      {!canFulfill && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
          <StatCard label="Đơn đang xử lý" value={counts.active} icon={ClipboardList} tone="primary" hint={`${counts.newCount} đơn mới chưa xác nhận`} />
          <StatCard label="Đơn sẵn sàng" value={counts.readyCount} icon={Truck} tone="fresh" hint="Chờ giao hoặc khách đến nhận" />
          <StatCard label="Giá trị đơn đang xử lý" value={<span className="text-xl">{counts.value.toLocaleString('vi-VN')} ₫</span>} icon={StoreIcon} />
        </div>
      )}

      <Card padded={false}>
        <Tabs
          className="px-4 pt-1"
          value={tab}
          onChange={(v) => {
            setTab(v)
            setPage(1)
          }}
          tabs={[
            { id: 'active', label: 'Đang xử lý', count: counts.active },
            { id: 'completed', label: 'Hoàn thành', count: counts.completed },
          ]}
        />
        <FilterBar
          search={q}
          onSearch={setQ}
          placeholder="Mã đơn, khách, SĐT, sản phẩm…"
          searchClassName="w-72"
          className="-mt-px border-t"
        >
          {tab === 'active' && (
            <Select size="sm" className="w-44" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Tất cả trạng thái" options={activeFlow.map((value) => ({ value, label: ORDER_STATUS[value].label }))} />
          )}
          <Select size="sm" className="w-40" value={slot} onChange={(e) => { setSlot(e.target.value); setPage(1) }} placeholder="Mọi khung giờ" options={slots} />
          <Select size="sm" className="w-auto min-w-44" value={ful} onChange={(e) => { setFul(e.target.value); setPage(1) }} placeholder="Giao & nhận tại tiệm" options={[{ value: 'delivery', label: 'Giao hàng' }, { value: 'pickup', label: 'Nhận tại tiệm' }]} />
          {tab === 'completed' && (
            <Select
              size="sm"
              className="w-40"
              value={completedSort}
              onChange={(e) => { setCompletedSort(e.target.value); setPage(1) }}
              options={[
                { value: 'newest', label: 'Ngày mới nhất' },
                { value: 'oldest', label: 'Ngày cũ nhất' },
              ]}
            />
          )}
        </FilterBar>

        {ordersLoading && !ordersLoaded && orders.length === 0 ? (
          <div className="py-14 text-center text-sm text-ink-muted">Đang tải danh sách đơn hàng…</div>
        ) : ordersError && orders.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Không tải được đơn hàng"
            description={ordersError}
            action={
              <Button variant="secondary" size="sm" onClick={() => reloadOrders().catch(() => {})}>
                Thử lại
              </Button>
            }
          />
        ) : tab === 'active' ? (
          <Kanban
            orders={activeOrders}
            flow={activeFlow}
            onOpen={(o) => navigate(`/app/orders/${o.id}`)}
            onReset={resetFilters}
            canFulfill={canFulfill}
            showShipper={isManager}
            onPrepare={prepareOrder}
            preparingOrder={preparingOrder}
            onCompletePickup={completePickup}
            completingPickup={completingPickup}
          />
        ) : (
          <>
            <Table
              columns={completedCols}
              rows={completedRows}
              onRowClick={(o) => navigate(`/app/orders/${o.id}`)}
              empty={<EmptyState title="Chưa có đơn hoàn thành phù hợp" description="Thử bỏ bớt bộ lọc." action={<Button variant="secondary" size="sm" onClick={resetFilters}>Xóa bộ lọc</Button>} />}
            />
            {completedOrders.length > PAGE_SIZE && (
              <Pagination page={safePage} total={totalPages} count={completedOrders.length} onChange={setPage} />
            )}
          </>
        )}
      </Card>
    </>
  )
}

function orderDay(o) {
  if (o.date) return o.date.slice(0, 10)
  const raw = o.deliveredAt || o.createdAt
  if (!raw) return ''
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function groupBySlot(list) {
  const map = new Map()
  for (const o of list) {
    const key = o.slot || 'Chưa chọn khung giờ'
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(o)
  }
  return [...map.entries()].sort(([a], [b]) => compareSlot(a, b))
}

function Kanban({ orders, flow, onOpen, onReset, canFulfill, showShipper, onPrepare, preparingOrder, onCompletePickup, completingPickup }) {
  const [collapsed, setCollapsed] = useState({})
  const toggleSlot = (col, slotKey) => {
    const key = `${col}:${slotKey}`
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  if (orders.length === 0)
    return <EmptyState title="Không có đơn phù hợp" description="Thử bỏ bớt bộ lọc." action={<Button variant="secondary" size="sm" onClick={onReset}>Xóa bộ lọc</Button>} />

  return (
    <div className="p-4">
      <div className={clsx('grid grid-cols-1 md:grid-cols-2 gap-3', flow.length >= 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3')}>
        {flow.map((s) => {
          const list = orders.filter((o) => o.status === s)
          const groups = groupBySlot(list)
          return (
            <div key={s} className={clsx('min-w-0 rounded-lg bg-canvas border-t-4 flex flex-col', COL_TONE[s])}>
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-sm font-semibold">{ORDER_STATUS[s].label}</span>
                <span className="num text-xs rounded-full bg-surface px-2 py-0.5 text-ink-muted">{list.length}</span>
              </div>
              <div className="px-2 pb-2 space-y-2.5 min-h-24 max-h-[640px] overflow-y-auto scrollbar-thin">
                {list.length === 0 && <p className="text-xs text-ink-subtle text-center py-6">Không có đơn</p>}
                {groups.map(([slotKey, slotOrders]) => {
                  const isClosed = !!collapsed[`${s}:${slotKey}`]
                  return (
                    <div key={slotKey} className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSlot(s, slotKey)}
                        className="w-full flex items-center justify-between px-1.5 py-0.5 rounded hover:bg-surface/80 text-[11px] font-semibold text-ink-muted transition-colors"
                      >
                        <span className="inline-flex items-center gap-1 num">
                          {isClosed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                          {slotKey}
                        </span>
                        <span className="num text-ink-subtle">{slotOrders.length}</span>
                      </button>
                      {!isClosed && (
                        <div className="space-y-1.5">
                          {slotOrders.map((o) => (
                            <KanbanCard
                              key={o.id}
                              order={o}
                              onOpen={() => onOpen(o)}
                              canFulfill={canFulfill}
                              showShipper={showShipper}
                              onPrepare={() => onPrepare(o)}
                              preparing={preparingOrder === o.id}
                              onCompletePickup={() => onCompletePickup(o)}
                              completing={completingPickup === o.id}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function KanbanCard({ order: o, onOpen, canFulfill, showShipper, onPrepare, preparing, onCompletePickup, completing }) {
  const c = orderCustomer(o)
  return (
    <div onClick={onOpen} className="rounded-md bg-surface border border-line p-2.5 cursor-pointer hover:shadow-pop transition-shadow">
      <div className="flex items-center justify-between gap-2">
        <p className="num text-xs font-semibold truncate">{o.id}</p>
        <OrderTotal order={o} />
      </div>
      <div className="flex items-center justify-between gap-2 mt-0.5 text-xs text-ink-muted">
        <span className="truncate">{c.name}</span>
        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-ink-subtle">
          {o.fulfillment === 'delivery' ? (
            <MapPin className="size-3" aria-label="Giao hàng" />
          ) : (
            <StoreIcon className="size-3 text-fresh" aria-label="Nhận tại tiệm" />
          )}
          {activeLines(o).length} SP
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        <StatusBadge map={PAYMENT_STATUS} value={o.payment} />
        {o.fulfillment === 'pickup' && o.status === 'ready' && (
          <Badge tone="fresh" dot={false}>Khách đến lấy</Badge>
        )}
        {showShipper && o.fulfillment === 'delivery' && (
          o.shipperName ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted ml-auto truncate max-w-full">
              <Truck className="size-3 text-info shrink-0" />
              <span className="truncate text-ink font-medium">{o.shipperName}</span>
            </span>
          ) : (
            <StatusBadge map={DELIVERY_STATUS} value={o.delivery} />
          )
        )}
      </div>
      {canFulfill && o.status === 'new' && (
        <Button size="xs" block className="mt-2" icon={ClipboardList} loading={preparing} disabled={preparing} onClick={(event) => { event.stopPropagation(); onPrepare() }}>
          Chuẩn bị
        </Button>
      )}
      {canFulfill && o.fulfillment === 'pickup' && o.status === 'ready' && (
        <Button size="xs" block className="mt-2" icon={CheckCheck} loading={completing} disabled={completing} onClick={(event) => { event.stopPropagation(); onCompletePickup() }}>
          Khách đã nhận hàng
        </Button>
      )}
    </div>
  )
}
