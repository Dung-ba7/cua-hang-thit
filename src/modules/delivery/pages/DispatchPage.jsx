import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Clock, MapPin, Route, Shuffle, Truck, Undo2, UserCheck, Wallet } from 'lucide-react'
import { Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, Modal, Money, PageHeader, Phase2Badge, Progress, Select, StatCard, StatusBadge, useToast } from '@/components/ui'
import { DELIVERY_STATUS, ORDER_STATUS } from '@/mocks/data'
import { time, weight } from '@/lib/format'
import { useSession } from '@/lib/session'
import { minutesSince, nowDate, updateOrder, useOrders } from '@/modules/orders/store'
import { POLICY, codAmount, orderCustomer, totalWeight } from '@/modules/orders/mocks'
import { areaOf, codSummary, inZone, shipperOf, shippers, slotEnd, useHandovers } from '../mocks'
import RouteMap from '../components/RouteMap'

const ACTIVE_DELIVERY = ['unassigned', 'assigned', 'picked', 'delivering', 'failed']

export default function DispatchPage() {
  const orders = useOrders()
  const handovers = useHandovers()
  const toast = useToast()
  const { user } = useSession()
  const [selected, setSelected] = useState([])
  const [slotFilter, setSlotFilter] = useState('')
  const [routeOpen, setRouteOpen] = useState(false)
  const [focus, setFocus] = useState(null)

  const board = useMemo(
    () => orders.filter((o) => o.fulfillment === 'delivery' && ACTIVE_DELIVERY.includes(o.delivery) && !['cancelled', 'completed', 'returned'].includes(o.status) && (!slotFilter || o.slot === slotFilter)),
    [orders, slotFilter],
  )
  const unassigned = board.filter((o) => o.delivery === 'unassigned' || o.delivery === 'failed')
  const slots = [...new Set(orders.filter((o) => o.fulfillment === 'delivery' && o.slot).map((o) => o.slot))].sort()
  const bySlot = useMemo(() => {
    const m = {}
    unassigned.forEach((o) => (m[o.slot] ??= []).push(o))
    return Object.entries(m).sort(([a], [b]) => a.localeCompare(b))
  }, [unassigned])

  const onShift = shippers.filter((s) => s.onShift)
  const delivering = orders.filter((o) => o.delivery === 'delivering')
  const lateList = delivering
    .map((o) => ({ o, min: minutesSince(o.pickedAt ?? o.startedAt ?? o.createdAt), overSlot: slotEnd(o.slot) && nowDate() > slotEnd(o.slot) }))
    .sort((a, b) => b.min - a.min)

  const assign = (ids, shipperId) => {
    const s = shipperOf(shipperId)
    ids.forEach((id) => {
      const o = orders.find((x) => x.id === id)
      updateOrder(id, { shipperId, delivery: 'assigned', status: o.status === 'failed' ? 'ready' : o.status, failReason: o.status === 'failed' ? undefined : o.failReason }, { title: o.status === 'failed' ? 'Phân công giao lại' : 'Phân công giao hàng', description: `Shipper: ${s.name}`, tone: 'info' }, user.name)
    })
    setSelected((sel) => sel.filter((x) => !ids.includes(x)))
    toast(`Đã gán ${ids.length} đơn cho ${s.name}`)
  }
  const unassign = (o) => {
    updateOrder(o.id, { shipperId: null, delivery: 'unassigned' }, { title: 'Bỏ phân công', description: `Gỡ khỏi ${shipperOf(o.shipperId)?.name}`, tone: 'neutral' }, user.name)
    toast(`Đã bỏ phân công ${o.id}`)
  }
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const mapPoints = board.map((o) => ({ id: o.id, distanceKm: o.distanceKm ?? 1, color: o.shipperId ? shipperOf(o.shipperId)?.color : '#A8A29E', number: o.shipperId ? shipperOf(o.shipperId)?.name.split(' ').pop()[0] : '?' }))
  const outOfZone = unassigned.filter((o) => !inZone(o))

  return (
    <>
      <PageHeader
        title="Điều phối giao hàng"
        subtitle={`Hôm nay 03/12 · ${board.length} đơn cần giao · ${onShift.length} shipper đang trong ca`}
        breadcrumbs={[{ label: 'Giao hàng' }, { label: 'Điều phối' }]}
        actions={
          <>
            <Select size="sm" className="w-44" value={slotFilter} onChange={(e) => setSlotFilter(e.target.value)} placeholder="Mọi khung giờ" options={slots} />
            <Button variant="secondary" icon={Shuffle} onClick={() => setRouteOpen(true)}>
              Ghép tuyến
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Chưa phân công" value={unassigned.length} icon={Truck} tone="warning" hint={`${unassigned.filter((o) => o.delivery === 'failed').length} đơn cần giao lại`} />
        <StatCard label="Đang giao" value={delivering.length} icon={Route} tone="info" />
        <StatCard label="Có nguy cơ trễ" value={lateList.filter((l) => l.min >= 45 || l.overSlot).length} icon={Clock} tone="danger" hint={`Hàng tươi tối đa ${POLICY.freshDeliveryMaxMin} phút`} />
        <StatCard label="COD shipper đang giữ" value={<Money value={onShift.reduce((s, sh) => s + codSummary(sh.id, orders, handovers).held, 0)} />} icon={Wallet} hint={<Link to="/app/cod" className="text-primary hover:underline">Đối soát COD</Link>} />
      </div>

      {outOfZone.length > 0 && (
        <Alert tone="warning" title={`${outOfZone.length} đơn ngoài vùng phục vụ ${POLICY.serviceRadiusKm} km`} className="mb-4">
          {outOfZone.map((o) => `${o.id} (${o.distanceKm} km · ${areaOf(o.address)})`).join(', ')} — xác nhận lại phí giao hoặc liên hệ khách trước khi phân công.
        </Alert>
      )}

      <div className="flex gap-4 overflow-x-auto scrollbar-thin pb-3 items-start">
        {/* Cột chưa phân công */}
        <div className="w-80 shrink-0 rounded-lg bg-canvas border-t-4 border-t-warning">
          <div className="px-3 py-2.5 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Chưa phân công</p>
              <p className="text-[11px] text-ink-muted">Theo khung giờ giao</p>
            </div>
            <span className="num text-xs rounded-full bg-surface px-2 py-0.5">{unassigned.length}</span>
          </div>
          <div className="px-2 pb-2 space-y-3 max-h-[640px] overflow-y-auto scrollbar-thin">
            {bySlot.length === 0 && <EmptyState icon={UserCheck} title="Đã phân công hết" className="py-8" />}
            {bySlot.map(([slot, list]) => (
              <div key={slot}>
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <span className="num text-xs font-semibold text-ink-muted">{slot}</span>
                  <button className="text-[11px] text-primary hover:underline" onClick={() => setSelected((s) => [...new Set([...s, ...list.map((o) => o.id)])])}>
                    Chọn cả khung
                  </button>
                </div>
                <div className="space-y-2">
                  {list.map((o) => (
                    <DispatchCard key={o.id} order={o} checked={selected.includes(o.id)} onToggle={() => toggle(o.id)} onAssign={(sid) => assign([o.id], sid)} focus={focus === o.id} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Cột shipper */}
        {shippers.map((s) => (
          <ShipperColumn key={s.id} shipper={s} orders={orders} board={board} handovers={handovers} selectedCount={selected.length} onAssignSelected={() => assign(selected, s.id)} onUnassign={unassign} />
        ))}
      </div>

      <div className="grid lg:grid-cols-5 gap-5 mt-2">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Bản đồ đơn hôm nay"
            subtitle="Bản đồ minh họa — vị trí tương đối theo khoảng cách từ cửa hàng"
            actions={
              <div className="flex items-center gap-3 text-[11px] text-ink-muted">
                {onShift.map((s) => (
                  <span key={s.id} className="inline-flex items-center gap-1">
                    <span className="size-2.5 rounded-full" style={{ background: s.color }} />
                    {s.name.split(' ').pop()}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1">
                  <span className="size-2.5 rounded-full bg-ink-subtle" />
                  Chưa gán
                </span>
              </div>
            }
          />
          <RouteMap points={mapPoints} onPin={setFocus} activeId={focus} />
          {focus && (
            <p className="text-xs text-ink-muted mt-2">
              Đang chọn: <Link to={`/app/orders/${focus}`} className="num font-medium text-primary hover:underline">{focus}</Link> · {orders.find((o) => o.id === focus)?.address}
            </p>
          )}
        </Card>

        <Card className="lg:col-span-2" padded={false}>
          <div className="px-5 pt-5 pb-3">
            <h3 className="text-base font-semibold">Giám sát thời gian giao</h3>
            <p className="text-xs text-ink-muted">Hàng tươi: cảnh báo từ 45 phút, trễ khi quá {POLICY.freshDeliveryMaxMin} phút kể từ lúc lấy hàng</p>
          </div>
          {lateList.length === 0 ? (
            <EmptyState title="Không có đơn đang giao" className="py-8" />
          ) : (
            <ul className="divide-y divide-line">
              {lateList.map(({ o, min, overSlot }) => {
                const tone = min >= POLICY.freshDeliveryMaxMin || overSlot ? 'danger' : min >= 45 ? 'warning' : 'fresh'
                return (
                  <li key={o.id} className="px-5 py-3 flex items-center gap-3">
                    <Avatar name={shipperOf(o.shipperId)?.name ?? '?'} size="sm" />
                    <div className="flex-1 min-w-0">
                      <Link to={`/app/orders/${o.id}`} className="num text-sm font-semibold hover:text-primary">
                        {o.id}
                      </Link>
                      <p className="text-xs text-ink-muted truncate">
                        {shipperOf(o.shipperId)?.name} · {o.address}
                      </p>
                      <Progress value={min} max={POLICY.freshDeliveryMaxMin} tone={tone} className="mt-1.5" />
                    </div>
                    <div className="text-right shrink-0">
                      <p className={clsx('num text-sm font-semibold', tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-fresh')}>{min} phút</p>
                      {tone === 'danger' && (
                        <Badge tone="danger" icon={AlertTriangle}>
                          {overSlot ? 'Quá khung giờ' : 'Trễ'}
                        </Badge>
                      )}
                      {tone === 'warning' && <Badge tone="warning">Sắp trễ</Badge>}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      {routeOpen && <RouteModal unassigned={unassigned} onClose={() => setRouteOpen(false)} onAssign={assign} />}
    </>
  )
}

function DispatchCard({ order: o, checked, onToggle, onAssign, focus }) {
  const [sid, setSid] = useState('')
  const c = orderCustomer(o)
  const cod = codAmount(o)
  const notReady = !['ready', 'failed'].includes(o.status)
  return (
    <div className={clsx('rounded-md bg-surface border p-3', checked ? 'border-primary ring-2 ring-primary/15' : focus ? 'border-ink' : 'border-line')}>
      <div className="flex items-start gap-2">
        <input type="checkbox" className="size-4 accent-primary mt-1" checked={checked} onChange={onToggle} aria-label={`Chọn ${o.id}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <Link to={`/app/orders/${o.id}`} className="num text-sm font-semibold hover:text-primary">
              {o.id}
            </Link>
            {o.delivery === 'failed' ? <Badge tone="danger">Giao lại</Badge> : <StatusBadge map={ORDER_STATUS} value={o.status} />}
          </div>
          <p className="text-xs font-medium mt-0.5 truncate">{c.name}</p>
          <p className="text-xs text-ink-muted flex items-start gap-1 mt-0.5">
            <MapPin className="size-3 mt-0.5 shrink-0" />
            <span className="line-clamp-2">{o.address}</span>
          </p>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap text-[11px]">
            <span className={clsx('num', inZone(o) ? 'text-ink-muted' : 'text-danger font-semibold')}>{o.distanceKm ?? '—'} km</span>
            {!inZone(o) && <Badge tone="danger">Ngoài vùng</Badge>}
            <span className="num text-ink-muted">{weight(totalWeight(o))}</span>
            {cod > 0 ? (
              <span className="text-ink-muted">
                COD <Money value={cod} className="text-ink font-medium" />
              </span>
            ) : (
              <Badge tone="fresh" dot={false}>Đã TT</Badge>
            )}
          </div>
          {o.failReason && o.delivery === 'failed' && <p className="text-[11px] text-danger mt-1">Lần trước: {o.failReason}</p>}
          {notReady && <p className="text-[11px] text-warning mt-1">Chưa sẵn sàng — có thể gán trước</p>}
          <div className="flex gap-1.5 mt-2">
            <Select size="sm" className="flex-1" value={sid} onChange={(e) => setSid(e.target.value)} placeholder="Gán cho shipper…" options={shippers.map((s) => ({ value: s.id, label: s.onShift ? s.name : `${s.name} (chưa vào ca)`, disabled: !s.onShift }))} />
            <Button size="sm" disabled={!sid} onClick={() => onAssign(sid)} icon={ArrowRight} aria-label="Gán" />
          </div>
        </div>
      </div>
    </div>
  )
}

function ShipperColumn({ shipper: s, orders, board, handovers, selectedCount, onAssignSelected, onUnassign }) {
  const list = board.filter((o) => o.shipperId === s.id && o.delivery !== 'failed')
  const cod = codSummary(s.id, orders, handovers)
  const load = list.length
  const kg = list.reduce((sum, o) => sum + totalWeight(o), 0)
  const routeCod = list.reduce((sum, o) => sum + codAmount(o), 0)
  const groups = {}
  list.forEach((o) => (groups[o.slot] ??= []).push(o))
  return (
    <div className={clsx('w-80 shrink-0 rounded-lg bg-canvas border-t-4', !s.onShift && 'opacity-70')} style={{ borderTopColor: s.color }}>
      <div className="px-3 py-3 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <Avatar name={s.name} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">{s.name}</p>
            <p className="text-[11px] text-ink-muted truncate">
              {s.zone} · {s.shift}
            </p>
          </div>
          {s.onShift ? <Badge tone="fresh">Trong ca</Badge> : <Badge tone="neutral">Chưa vào ca</Badge>}
        </div>
        <div className="rounded-md bg-surface border border-line p-2.5 grid grid-cols-2 gap-2 text-xs">
          <div>
            <p className="text-ink-muted">Tải</p>
            <p className="num font-semibold">
              {load}/{s.capacity} đơn · {weight(kg)}
            </p>
            <Progress value={load} max={s.capacity} tone={load >= s.capacity ? 'danger' : load >= s.capacity - 2 ? 'warning' : 'fresh'} className="mt-1" />
          </div>
          <div className="text-right">
            <p className="text-ink-muted">COD đang giữ</p>
            <Money value={cod.held} strong className={cod.held > 0 ? 'text-warning' : ''} />
            <p className="text-[11px] text-ink-subtle">
              Tuyến thu thêm <Money value={routeCod} />
            </p>
          </div>
        </div>
        {selectedCount > 0 && s.onShift && (
          <Button size="sm" block icon={UserCheck} onClick={onAssignSelected}>
            Gán {selectedCount} đơn đã chọn vào đây
          </Button>
        )}
      </div>
      <div className="px-2 pb-2 space-y-3 max-h-[520px] overflow-y-auto scrollbar-thin">
        {list.length === 0 && <p className="text-xs text-ink-subtle text-center py-6">{s.onShift ? 'Chưa có đơn — chọn đơn bên trái để gán' : 'Vào ca lúc 13:00'}</p>}
        {Object.entries(groups)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([slot, os]) => (
            <div key={slot}>
              <p className="num text-xs font-semibold text-ink-muted px-1 mb-1.5">{slot}</p>
              <div className="space-y-1.5">
                {os.map((o) => (
                  <div key={o.id} className="rounded-md bg-surface border border-line px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <Link to={`/app/orders/${o.id}`} className="num text-sm font-semibold hover:text-primary">
                        {o.id}
                      </Link>
                      <StatusBadge map={DELIVERY_STATUS} value={o.delivery} />
                    </div>
                    <p className="text-xs text-ink-muted truncate mt-0.5">
                      {areaOf(o.address)} · <span className="num">{o.distanceKm} km</span> · {codAmount(o) > 0 ? <Money value={codAmount(o)} /> : 'Đã TT'}
                    </p>
                    {o.delivery === 'delivering' && o.pickedAt && <p className="text-[11px] text-ink-subtle mt-0.5">Lấy hàng {time(o.pickedAt)}</p>}
                    {o.delivery === 'assigned' && (
                      <button className="text-[11px] text-ink-muted hover:text-danger inline-flex items-center gap-1 mt-1" onClick={() => onUnassign(o)}>
                        <Undo2 className="size-3" /> Bỏ phân công
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
      </div>
    </div>
  )
}

function RouteModal({ unassigned, onClose, onAssign }) {
  const groups = useMemo(() => {
    const m = {}
    unassigned
      .filter(inZone)
      .forEach((o) => {
        const area = areaOf(o.address)
        const key = `${o.slot}|${area}`
        ;(m[key] ??= { slot: o.slot, area, orders: [] }).orders.push(o)
      })
    return Object.values(m).sort((a, b) => a.slot.localeCompare(b.slot))
  }, [unassigned])
  const [pick, setPick] = useState({})
  const [done, setDone] = useState([])
  return (
    <Modal open onClose={onClose} title="Ghép tuyến theo khung giờ & khu vực" subtitle="Gợi ý nhóm đơn cùng khung giờ, cùng khu vực để giao một chuyến" size="lg" footer={<Button variant="secondary" onClick={onClose}>Đóng</Button>}>
      <div className="rounded-md border border-line bg-surface-muted p-3 mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium flex items-center gap-2">
            Tự động ghép & phân công <Phase2Badge />
          </p>
          <p className="text-xs text-ink-muted">Tối ưu tuyến theo bản đồ, tải và ca của shipper — sẽ có ở giai đoạn 2.</p>
        </div>
        <Button size="sm" variant="secondary" disabled>
          Tự động
        </Button>
      </div>
      {groups.length === 0 ? (
        <EmptyState title="Không có đơn trong vùng để ghép" />
      ) : (
        <div className="space-y-3">
          {groups.map((g) => {
            const key = `${g.slot}|${g.area}`
            const isDone = done.includes(key)
            const dist = g.orders.reduce((s, o) => s + (o.distanceKm ?? 0), 0)
            return (
              <div key={key} className={clsx('rounded-lg border p-3', isDone ? 'border-fresh bg-fresh-soft/40' : 'border-line')}>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-sm font-semibold">
                      <span className="num">{g.slot}</span> · {g.area}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {g.orders.length} đơn · ~{dist.toFixed(1)} km · COD <Money value={g.orders.reduce((s, o) => s + codAmount(o), 0)} />
                    </p>
                  </div>
                  {isDone ? (
                    <Badge tone="fresh">Đã gán tuyến</Badge>
                  ) : (
                    <div className="flex gap-2">
                      <Select size="sm" className="w-44" value={pick[key] ?? ''} onChange={(e) => setPick({ ...pick, [key]: e.target.value })} placeholder="Chọn shipper" options={shippers.filter((s) => s.onShift).map((s) => ({ value: s.id, label: s.name }))} />
                      <Button
                        size="sm"
                        disabled={!pick[key]}
                        onClick={() => {
                          onAssign(
                            g.orders.map((o) => o.id),
                            pick[key],
                          )
                          setDone([...done, key])
                        }}
                      >
                        Gán tuyến
                      </Button>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {g.orders.map((o) => (
                    <span key={o.id} className="num text-[11px] rounded border border-line bg-surface px-1.5 py-0.5">
                      {o.id} · {o.distanceKm} km
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
