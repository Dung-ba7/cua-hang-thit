import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, MapPin, Route, Truck, Undo2, UserCheck, Wallet } from 'lucide-react'
import { Avatar, Badge, Button, EmptyState, Input, Money, PageHeader, Select, StatCard, StatusBadge, useToast } from '@/components/ui'
import { DELIVERY_STATUS, PAYMENT_STATUS } from '@/mocks/data'
import { time, weight } from '@/lib/format'
import { useOrders } from '@/modules/orders/store'
import { codAmount, compareSlot, orderCustomer, totalWeight } from '@/modules/orders/mocks'
import { areaOf, codSummary } from '../utils'
import { assignOrdersApi, unassignOrderApi, useDelivery } from '../store'

const READY_DELIVERY = ['unassigned', 'assigned', 'failed']
const IN_PROGRESS_DELIVERY = ['picked', 'delivering']

export default function DispatchPage() {
  const orders = useOrders()
  const { handovers, shippers } = useDelivery()
  const toast = useToast()
  const navigate = useNavigate()
  const [slotFilter, setSlotFilter] = useState('')
  const [areaFilter, setAreaFilter] = useState('')
  const [q, setQ] = useState('')
  const [collapsedSlots, setCollapsedSlots] = useState({})
  const shipperOf = (id) => shippers.find((s) => Number(s.id) === Number(id))

  const toggleSlot = (col, slotKey) => {
    const key = `${col}:${slotKey}`
    setCollapsedSlots((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const board = useMemo(() => {
    const kw = q.trim().toLowerCase()
    return orders.filter((o) => {
      if (o.fulfillment !== 'delivery') return false
      if (slotFilter && o.slot !== slotFilter) return false
      if (areaFilter && areaOf(o.address) !== areaFilter) return false
      const readyForDispatch = o.status === 'ready' && READY_DELIVERY.includes(o.delivery)
      const retryAfterFailure = o.status === 'failed' && o.delivery === 'failed'
      const deliveryInProgress = o.status === 'delivering' && IN_PROGRESS_DELIVERY.includes(o.delivery)
      if (!(readyForDispatch || retryAfterFailure || deliveryInProgress)) return false
      if (kw) {
        const c = orderCustomer(o)
        const hay = `${o.id} ${c.name} ${c.phone} ${o.address ?? ''}`.toLowerCase()
        if (!hay.includes(kw)) return false
      }
      return true
    })
  }, [orders, slotFilter, areaFilter, q])
  const unassigned = board.filter((o) => o.delivery === 'unassigned' || o.delivery === 'failed')
  const slots = [...new Set(orders.filter((o) => o.fulfillment === 'delivery' && o.slot).map((o) => o.slot))].sort(compareSlot)
  const areas = [...new Set(orders.filter((o) => o.fulfillment === 'delivery' && o.address).map((o) => areaOf(o.address)).filter((a) => a && a !== '—'))].sort((a, b) => a.localeCompare(b, 'vi'))
  const bySlot = useMemo(() => {
    const m = {}
    unassigned.forEach((o) => {
      const k = o.slot || 'Chưa chọn khung giờ'
      ;(m[k] ??= []).push(o)
    })
    return Object.entries(m).sort(([a], [b]) => compareSlot(a, b))
  }, [unassigned])

  const onDuty = shippers.filter((s) => s.onDuty)
  const delivering = orders.filter((o) => o.delivery === 'delivering')
  const totalCols = 1 + shippers.length
  const shipperOptions = shippers.map((s) => ({
    value: s.id,
    label: s.onDuty ? s.name : `${s.name} (chưa bắt đầu)`,
    disabled: !s.onDuty,
  }))

  const assignMany = async (ids, shipperId) => {
    if (!ids.length || !shipperId) return
    const s = shipperOf(shipperId)
    try {
      await assignOrdersApi(ids, shipperId)
      toast(ids.length === 1 ? `Đã gán đơn ${ids[0]} cho ${s.name}` : `Đã gán ${ids.length} đơn cho ${s.name}`)
    } catch (err) { toast(err.message, 'danger') }
  }
  const unassign = async (o) => {
    try { await unassignOrderApi(o.id); toast(`Đã bỏ phân công ${o.id}`) }
    catch (err) { toast(err.message, 'danger') }
  }

  return (
    <>
      <PageHeader
        title="Điều phối giao hàng"
        subtitle={`Hôm nay 03/12 · ${board.length} đơn cần giao · ${onDuty.length} shipper đang làm`}
        breadcrumbs={[{ label: 'Giao hàng' }, { label: 'Điều phối' }]}
        actions={
          <>
            <Button variant="secondary" size="sm" icon={ArrowLeft} onClick={() => navigate('/app/orders')}>
              Về đơn hàng
            </Button>
            <Input size="sm" className="w-52" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mã đơn, khách, địa chỉ…" />
            <Select size="sm" className="w-40" value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)} placeholder="Mọi khu vực" options={areas} />
            <Select size="sm" className="w-40" value={slotFilter} onChange={(e) => setSlotFilter(e.target.value)} placeholder="Mọi khung giờ" options={slots} />
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
        <StatCard label="Chưa phân công" value={unassigned.length} icon={Truck} tone="warning" hint={`${unassigned.filter((o) => o.delivery === 'failed').length} đơn cần giao lại`} />
        <StatCard label="Đang giao" value={delivering.length} icon={Route} tone="info" />
        <StatCard label="COD shipper đang giữ" value={<Money value={onDuty.reduce((s, sh) => s + codSummary(sh.id, orders, handovers).held, 0)} />} icon={Wallet} hint={<Link to="/app/cod" className="text-primary hover:underline">Tiền COD</Link>} />
      </div>

      <div className={clsx('grid grid-cols-1 md:grid-cols-2 gap-3 items-start', totalCols <= 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-4')}>
        {/* Cột chưa phân công */}
        <div className="min-w-0 rounded-lg bg-canvas border-t-4 border-t-warning flex flex-col">
          <div className="px-3 py-2.5 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Chưa phân công</p>
              <p className="text-[11px] text-ink-muted">Theo khung giờ giao</p>
            </div>
            <span className="num text-xs rounded-full bg-surface px-2 py-0.5 text-ink-muted">{unassigned.length}</span>
          </div>
          {(slotFilter || areaFilter || q.trim()) && unassigned.length >= 2 && (
            <div className="mx-2 mb-2 px-2.5 py-2 rounded-md bg-surface border border-line flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink">Gán {unassigned.length} đơn đang lọc</span>
              <AssignMenu
                label="Chọn shipper"
                count={unassigned.length}
                shippers={shippers}
                onSelect={(sid) => assignMany(unassigned.map((o) => o.id), sid)}
              />
            </div>
          )}
          <div className="px-2 pb-2 space-y-2.5 max-h-[640px] overflow-y-auto scrollbar-thin">
            {bySlot.length === 0 && <EmptyState icon={UserCheck} title="Đã phân công hết" className="py-8" />}
            {bySlot.map(([slot, list]) => {
              const isClosed = !!collapsedSlots[`unassigned:${slot}`]
              return (
                <div key={slot} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <button
                      type="button"
                      onClick={() => toggleSlot('unassigned', slot)}
                      className="flex-1 min-w-0 flex items-center justify-between px-1 py-0.5 rounded hover:bg-surface/80 text-[11px] font-semibold text-ink-muted transition-colors"
                    >
                      <span className="inline-flex items-center gap-1 num truncate">
                        {isClosed ? <ChevronRight className="size-3.5 shrink-0" /> : <ChevronDown className="size-3.5 shrink-0" />}
                        <span className="truncate">{slot}</span>
                      </span>
                      <span className="num text-ink-subtle ml-1">{list.length}</span>
                    </button>
                    {list.length >= 2 && (
                      <AssignMenu
                        label="Chọn tất cả"
                        count={list.length}
                        shippers={shippers}
                        onSelect={(sid) => assignMany(list.map((o) => o.id), sid)}
                      />
                    )}
                  </div>
                  {!isClosed && (
                    <div className="space-y-1.5">
                      {list.map((o) => (
                        <DispatchCard key={o.id} order={o} shipperOptions={shipperOptions} onAssign={(sid) => assignMany([o.id], sid)} />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Cột shipper */}
        {shippers.map((s) => (
          <ShipperColumn
            key={s.id}
            shipper={s}
            orders={orders}
            board={board}
            handovers={handovers}
            collapsedSlots={collapsedSlots}
            onToggleSlot={(slotKey) => toggleSlot(`shipper-${s.id}`, slotKey)}
            onUnassign={unassign}
          />
        ))}
      </div>
    </>
  )
}

function AssignMenu({ label, count, shippers, onSelect }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="h-7 px-2.5 rounded-md border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
      >
        <span>{label}</span>
        <ChevronDown className={clsx('size-3.5 text-ink-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute right-0 mt-1 w-48 rounded-md bg-surface border border-line shadow-pop py-1 z-20">
          <p className="px-2.5 py-1 text-[11px] font-medium text-ink-muted border-b border-line">
            Gán {count} đơn cho shipper
          </p>
          {shippers.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={!s.onDuty}
              onClick={() => {
                setOpen(false)
                onSelect(s.id)
              }}
              className="w-full px-2.5 py-1.5 text-left text-xs flex items-center gap-2 hover:bg-surface-muted disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span className="size-2 rounded-full shrink-0" style={{ background: s.color }} />
              <span className="truncate flex-1">{s.name}</span>
              {!s.onDuty && <span className="text-[10px] text-ink-subtle">Nghỉ</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function OrderPaymentBadge({ order: o }) {
  if (o.payment === 'paid') return <Badge tone="fresh">Đã thanh toán</Badge>
  const cod = codAmount(o)
  if (o.payMethod === 'cod' || o.payment === 'cod_pending') {
    return (
      <Badge tone="warning">
        COD{cod > 0 && <> · <Money value={cod} /></>}
      </Badge>
    )
  }
  return <StatusBadge map={PAYMENT_STATUS} value={o.payment ?? 'unpaid'} />
}

function DispatchCard({ order: o, shipperOptions, onAssign }) {
  const [sid, setSid] = useState('')
  const c = orderCustomer(o)
  const notReady = !['ready', 'failed'].includes(o.status)
  return (
    <div className="rounded-md bg-surface border border-line p-2.5">
      <div className="flex items-center justify-between gap-2">
        <Link to={`/app/orders/${o.id}`} className="num text-xs font-semibold hover:text-primary truncate">
          {o.id}
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          <span className="num text-[11px] text-ink-muted">{weight(totalWeight(o))}</span>
          {o.delivery === 'failed' && <Badge tone="danger">Giao lại</Badge>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 mt-0.5">
        <p className="text-xs font-medium truncate">{c.name}</p>
        <OrderPaymentBadge order={o} />
      </div>
      <p className="text-[11px] text-ink-muted flex items-center gap-1 mt-1 truncate" title={o.address}>
        <MapPin className="size-3 shrink-0" />
        <span className="truncate">{o.address}</span>
      </p>
      {o.failReason && o.delivery === 'failed' && <p className="text-[11px] text-danger mt-1 truncate">Lần trước: {o.failReason}</p>}
      {notReady && <p className="text-[11px] text-warning mt-1">Chưa sẵn sàng — có thể gán trước</p>}
      <div className="flex gap-1.5 mt-2">
        <Select size="sm" className="flex-1" value={sid} onChange={(e) => setSid(e.target.value)} placeholder="Gán cho shipper…" options={shipperOptions} />
        <Button size="sm" disabled={!sid} onClick={() => onAssign(sid)} icon={ArrowRight} aria-label="Gán" />
      </div>
    </div>
  )
}

function ShipperColumn({ shipper: s, orders, board, handovers, collapsedSlots, onToggleSlot, onUnassign }) {
  const list = board.filter((o) => o.shipperId === s.id && o.delivery !== 'failed')
  const cod = codSummary(s.id, orders, handovers)
  const load = list.length
  const kg = list.reduce((sum, o) => sum + totalWeight(o), 0)
  const routeCod = list.reduce((sum, o) => sum + (o.payment === 'paid' ? 0 : codAmount(o)), 0)
  const groups = {}
  list.forEach((o) => {
    const k = o.slot || 'Chưa chọn khung giờ'
    ;(groups[k] ??= []).push(o)
  })
  return (
    <div className={clsx('min-w-0 rounded-lg bg-canvas border-t-4 flex flex-col', !s.onDuty && 'opacity-70')} style={{ borderTopColor: s.color }}>
      <div className="px-3 py-2.5 space-y-2">
        <div className="flex items-center gap-2.5">
          <Avatar name={s.name} size="sm" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">{s.name}</p>
            <p className="text-[11px] text-ink-muted truncate">{s.workHours}</p>
          </div>
          {s.onDuty ? <Badge tone="fresh">Đang làm</Badge> : <Badge tone="neutral">Chưa bắt đầu</Badge>}
        </div>
        <div className="rounded-md bg-surface border border-line px-2.5 py-2 grid grid-cols-2 gap-2 text-xs">
          <div>
            <p className="text-ink-muted">Đang giao</p>
            <p className="num font-semibold">
              {load} đơn · {weight(kg)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-ink-muted">COD đang giữ</p>
            <Money value={cod.held} strong className={cod.held > 0 ? 'text-warning' : ''} />
            <p className="text-[11px] text-ink-subtle">
              Thu thêm <Money value={routeCod} />
            </p>
          </div>
        </div>
      </div>
      <div className="px-2 pb-2 space-y-2.5 max-h-[540px] overflow-y-auto scrollbar-thin">
        {list.length === 0 && <p className="text-xs text-ink-subtle text-center py-6">{s.onDuty ? 'Chưa có đơn — chọn đơn bên trái để gán' : 'Bắt đầu lúc 13:00'}</p>}
        {Object.entries(groups)
          .sort(([a], [b]) => compareSlot(a, b))
          .map(([slot, os]) => {
            const isClosed = !!collapsedSlots[`shipper-${s.id}:${slot}`]
            return (
              <div key={slot} className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => onToggleSlot(slot)}
                  className="w-full flex items-center justify-between px-1.5 py-0.5 rounded hover:bg-surface/80 text-[11px] font-semibold text-ink-muted transition-colors"
                >
                  <span className="inline-flex items-center gap-1 num">
                    {isClosed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                    {slot}
                  </span>
                  <span className="num text-ink-subtle">{os.length}</span>
                </button>
                {!isClosed && (
                  <div className="space-y-1.5">
                    {os.map((o) => (
                      <div key={o.id} className="rounded-md bg-surface border border-line px-2.5 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <Link to={`/app/orders/${o.id}`} className="num text-xs font-semibold hover:text-primary truncate">
                            {o.id}
                          </Link>
                          <StatusBadge map={DELIVERY_STATUS} value={o.delivery} />
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1 flex-wrap">
                          <span className="text-xs text-ink-muted truncate">{areaOf(o.address)}</span>
                          <OrderPaymentBadge order={o} />
                        </div>
                        {(o.delivery === 'delivering' && o.pickedAt) || o.delivery === 'assigned' ? (
                          <div className="flex items-center justify-between gap-2 mt-1">
                            {o.delivery === 'delivering' && o.pickedAt && <span className="text-[11px] text-ink-subtle">Lấy hàng {time(o.pickedAt)}</span>}
                            {o.delivery === 'assigned' && (
                              <button type="button" className="text-[11px] text-ink-muted hover:text-danger inline-flex items-center gap-1" onClick={() => onUnassign(o)}>
                                <Undo2 className="size-3" /> Bỏ phân công
                              </button>
                            )}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
      </div>
    </div>
  )
}
