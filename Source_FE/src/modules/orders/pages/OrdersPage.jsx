import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCheck, ClipboardList, MapPin, Store as StoreIcon, Truck } from 'lucide-react'
import { Badge, Button, Card, EmptyState, FilterBar, PageHeader, Select, StatCard, useToast } from '@/components/ui'
import { ORDER_STATUS, productOf } from '@/mocks/data'
import { useSession } from '@/lib/session'
import { completePickupApi, confirmOrderApi, reloadOrders, useOrders } from '../store'
import { FLOW, ORDER_WORKFLOW, activeLines, orderCustomer, orderTotal, paidAmount } from '../mocks'
import { OrderBadges, OrderTotal, SlotTag } from '../components/OrderBits'

const COL_TONE = { new: 'border-t-info', preparing: 'border-t-warning', ready: 'border-t-fresh', delivering: 'border-t-info', completed: 'border-t-fresh' }

export default function OrdersPage() {
  const orders = useOrders()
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
  }

  useEffect(() => {
    reloadOrders().catch(() => {})
  }, [])
  const [status, setStatus] = useState('')
  const [slot, setSlot] = useState('')
  const [ful, setFul] = useState('')
  const [completingPickup, setCompletingPickup] = useState(null)
  const [preparingOrder, setPreparingOrder] = useState(null)

  // Giai đoạn "đang giao" thuộc về shipper — Staff không thấy các đơn này, chỉ Chủ tiệm theo dõi được
  const workflowOrders = useMemo(
    () => orders.filter((o) => ORDER_WORKFLOW.includes(o.status) && (isManager || o.status !== 'delivering')),
    [orders, isManager],
  )
  const flow = isManager ? FLOW : FLOW.filter((s) => s !== 'delivering')
  const slots = useMemo(() => [...new Set(workflowOrders.map((o) => o.slot).filter(Boolean))].sort(), [workflowOrders])

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase()
    return workflowOrders.filter((o) => {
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
  }, [workflowOrders, q, status, slot, ful])

  const counts = useMemo(() => {
    const active = workflowOrders.filter((o) => o.status !== 'completed')
    return {
      active: active.length,
      newCount: workflowOrders.filter((o) => o.status === 'new').length,
      readyCount: workflowOrders.filter((o) => o.status === 'ready').length,
      value: active.reduce((s, o) => s + orderTotal(o), 0),
    }
  }, [workflowOrders])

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
  }

  return (
    <>
      <PageHeader
        title="Đơn hàng"
        subtitle="Đơn khách đặt qua website"
        breadcrumbs={[{ label: 'Bán hàng' }, { label: 'Đơn hàng' }]}
      />

      <div className={clsx('grid grid-cols-2 gap-4 mb-5', !canFulfill && 'lg:grid-cols-3')}>
        <StatCard label="Đơn đang xử lý" value={counts.active} icon={ClipboardList} tone="primary" hint={`${counts.newCount} đơn mới chưa xác nhận`} />
        <StatCard label="Đơn sẵn sàng" value={counts.readyCount} icon={Truck} tone="fresh" hint="Chờ giao hoặc khách đến nhận" />
        {!canFulfill && <StatCard label="Giá trị đơn đang xử lý" value={<span className="text-xl">{counts.value.toLocaleString('vi-VN')} ₫</span>} icon={StoreIcon} />}
      </div>

      <Card padded={false}>
        <FilterBar
          search={q}
          onSearch={setQ}
          placeholder="Mã đơn, khách, SĐT, sản phẩm…"
          searchClassName="w-72"
        >
          <Select size="sm" className="w-44" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Tất cả trạng thái" options={flow.map((value) => ({ value, label: ORDER_STATUS[value].label }))} />
          <Select size="sm" className="w-40" value={slot} onChange={(e) => setSlot(e.target.value)} placeholder="Mọi khung giờ" options={slots} />
          <Select size="sm" className="w-auto min-w-48" value={ful} onChange={(e) => setFul(e.target.value)} placeholder="Giao & nhận tại tiệm" options={[{ value: 'delivery', label: 'Giao hàng' }, { value: 'pickup', label: 'Nhận tại tiệm' }]} />
        </FilterBar>

        <Kanban orders={filtered} flow={flow} onOpen={(o) => navigate(`/app/orders/${o.id}`)} onReset={resetFilters} canFulfill={canFulfill} showShipper={isManager} onPrepare={prepareOrder} preparingOrder={preparingOrder} onCompletePickup={completePickup} completingPickup={completingPickup} />
      </Card>
    </>
  )
}

function Kanban({ orders, flow = FLOW, onOpen, onReset, canFulfill, showShipper, onPrepare, preparingOrder, onCompletePickup, completingPickup }) {
  if (orders.length === 0)
    return <EmptyState title="Không có đơn phù hợp" description="Thử bỏ bớt bộ lọc." action={<Button variant="secondary" size="sm" onClick={onReset}>Xóa bộ lọc</Button>} />
  return (
    <div className="p-4">
      <div className="flex gap-3 overflow-x-auto scrollbar-thin pb-2">
        {flow.map((s) => {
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
                  <KanbanCard key={o.id} order={o} onOpen={() => onOpen(o)} canFulfill={canFulfill} showShipper={showShipper} onPrepare={() => onPrepare(o)} preparing={preparingOrder === o.id} onCompletePickup={() => onCompletePickup(o)} completing={completingPickup === o.id} />
                ))}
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
    <div onClick={onOpen} className="rounded-md bg-surface border border-line p-3 cursor-pointer hover:shadow-pop transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="num text-sm font-semibold">{o.id}</p>
          <p className="text-xs text-ink-muted truncate">{c.name}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-2 flex-wrap">
        <SlotTag slot={o.slot} />
        {o.fulfillment === 'delivery' ? <MapPin className="size-3.5 text-ink-subtle" aria-label="Giao hàng" /> : <Badge tone={o.status === 'ready' ? 'fresh' : 'neutral'} dot={false}>{o.status === 'ready' ? 'Khách đến tiệm lấy' : 'Tại tiệm'}</Badge>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        <OrderBadges order={o} showDelivery={showShipper} />
      </div>
      {showShipper && o.shipperName && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted">
          <Truck className="size-3.5 text-info" />
          Shipper: <span className="font-medium text-ink">{o.shipperName}</span>
        </p>
      )}
      <div className="flex items-end justify-between mt-2 pt-2 border-t border-line">
        <span className="text-[11px] text-ink-subtle">{activeLines(o).length} sản phẩm</span>
        <OrderTotal order={o} />
      </div>
      {canFulfill && o.status === 'new' && (
        <Button size="sm" block className="mt-3" icon={ClipboardList} loading={preparing} disabled={preparing} onClick={(event) => { event.stopPropagation(); onPrepare() }}>
          Chuẩn bị
        </Button>
      )}
      {canFulfill && o.fulfillment === 'pickup' && o.status === 'ready' && (
        <Button size="sm" block className="mt-3" icon={CheckCheck} loading={completing} disabled={completing} onClick={(event) => { event.stopPropagation(); onCompletePickup() }}>
          Khách đã nhận hàng
        </Button>
      )}
    </div>
  )
}
