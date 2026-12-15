import clsx from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Bell, ChevronRight, Clock, MapPin, Wallet } from 'lucide-react'
import { Avatar, Badge, EmptyState, Money, StatusBadge } from '@/components/ui'
import { DELIVERY_STATUS } from '@/mocks/data'
import { time } from '@/lib/format'
import { useSession } from '@/lib/session'
import { minutesSince, nowDate, useOrders } from '@/modules/orders/store'
import { POLICY, codAmount, orderCustomer } from '@/modules/orders/mocks'
import { codSummary, slotEnd } from '../utils'
import { useDelivery } from '../store'

const TODO = ['assigned', 'picked']

export default function ShipperHomePage() {
  const orders = useOrders()
  const { handovers, shippers } = useDelivery()
  const { user } = useSession()
  const me = shippers.find((s) => Number(s.id) === Number(user.id)) ?? { ...user, workHours: 'Theo ca', checkIn: null }
  const [tab, setTab] = useState('todo')
  const mine = orders.filter((o) => Number(o.shipperId) === Number(user.id) && o.fulfillment === 'delivery')
  const groups = {
    todo: mine.filter((o) => TODO.includes(o.delivery)).sort((a, b) => a.slot.localeCompare(b.slot) || a.distanceKm - b.distanceKm),
    doing: mine.filter((o) => o.delivery === 'delivering'),
    done: mine.filter((o) => ['delivered', 'failed'].includes(o.delivery)).sort((a, b) => new Date(b.deliveredAt ?? b.createdAt) - new Date(a.deliveredAt ?? a.createdAt)),
  }
  const cod = codSummary(user.id, orders, handovers)
  const list = groups[tab]

  return (
    <div>
      <header className="bg-ink text-white px-4 pt-5 pb-16">
        <div className="flex items-center gap-3">
          <Avatar name={me.name} />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-white/60">Xin chào,</p>
            <p className="font-semibold text-lg leading-tight">{me.name}</p>
          </div>
          <button className="relative size-11 inline-flex items-center justify-center rounded-full bg-white/10" aria-label="Thông báo">
            <Bell className="size-5" />
            <span className="absolute top-2 right-2 size-2 rounded-full bg-primary" />
          </button>
        </div>
        <p className="text-xs text-white/60 mt-3">
          {me.workHours} · FreshMeat Hòa Lạc{me.checkIn ? ` · bắt đầu ${time(me.checkIn)}` : ''}
        </p>
      </header>

      <div className="px-4 -mt-12">
        <Link to="/shipper/cod" className="block rounded-xl bg-surface shadow-pop border border-line p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-muted inline-flex items-center gap-1.5">
              <Wallet className="size-4" /> COD đang giữ
            </span>
            <ChevronRight className="size-4 text-ink-subtle" />
          </div>
          <Money value={cod.held} className="text-3xl font-bold block mt-1" />
          <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-line text-xs">
            <div>
              <p className="text-ink-muted">Đã nộp hôm nay</p>
              <Money value={cod.submitted} strong className="text-fresh" />
            </div>
            <div className="text-right">
              <p className="text-ink-muted">Còn phải thu trên tuyến</p>
              <Money value={cod.due - cod.collected} strong />
            </div>
          </div>
        </Link>
      </div>

      <div className="px-4 mt-4">
        <div className="grid grid-cols-3 bg-surface border border-line rounded-xl p-1" role="tablist">
          {[
            ['todo', 'Cần giao'],
            ['doing', 'Đang giao'],
            ['done', 'Đã xong'],
          ].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={clsx('h-11 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-1.5', tab === id ? 'bg-primary text-white' : 'text-ink-muted')}>
              {label}
              <span className={clsx('num text-[11px] rounded-full px-1.5', tab === id ? 'bg-white/20' : 'bg-canvas')}>{groups[id].length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 mt-3 space-y-3 pb-4">
        {list.length === 0 && (
          <EmptyState
            title={tab === 'todo' ? 'Không còn đơn cần giao' : tab === 'doing' ? 'Chưa có đơn đang giao' : 'Chưa có đơn hoàn tất'}
            description={tab === 'todo' ? 'Cửa hàng sẽ phân công thêm đơn khi có.' : undefined}
            className="bg-surface rounded-xl border border-line"
          />
        )}
        {list.map((o) => (
          <OrderCard key={o.id} order={o} />
        ))}
      </div>
    </div>
  )
}

export function OrderCard({ order: o }) {
  const cod = codAmount(o)
  const c = orderCustomer(o)
  const min = o.delivery === 'delivering' ? minutesSince(o.pickedAt ?? o.startedAt) : null
  const overSlot = !['delivered', 'failed'].includes(o.delivery) && slotEnd(o.slot) && nowDate() > slotEnd(o.slot)
  const late = (min != null && min >= POLICY.freshDeliveryMaxMin) || overSlot
  return (
    <Link to={`/shipper/orders/${o.id}`} className={clsx('block rounded-xl bg-surface border p-4 active:bg-surface-muted', late ? 'border-danger/50' : 'border-line')}>
      <div className="flex items-center justify-between gap-2">
        <span className="num font-semibold">{o.id}</span>
        <StatusBadge map={DELIVERY_STATUS} value={o.delivery} />
      </div>
      <div className="flex items-center gap-2 mt-1.5 text-xs text-ink-muted">
        <Clock className="size-3.5" />
        <span className="num font-medium text-ink">{o.slot}</span>
        <span>·</span>
        <span className="truncate">{c.name}</span>
      </div>
      <p className="flex items-start gap-1.5 mt-1.5 text-sm">
        <MapPin className="size-4 mt-0.5 text-ink-subtle shrink-0" />
        <span className="flex-1">{o.address}</span>
        <span className="num text-xs text-ink-muted whitespace-nowrap">{o.distanceKm} km</span>
      </p>
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-line">
        {cod > 0 ? (
          <span className="text-sm">
            <span className="text-ink-muted text-xs mr-1.5">{o.delivery === 'delivered' ? 'Đã thu' : 'Thu COD'}</span>
            <Money value={cod} strong className="text-base" />
          </span>
        ) : (
          <Badge tone="fresh">Đã thanh toán — không thu tiền</Badge>
        )}
        {late && (
          <Badge tone="danger" icon={AlertTriangle}>
            {overSlot ? 'Quá giờ hẹn' : `${min} phút`}
          </Badge>
        )}
        {o.delivery === 'failed' && <span className="text-xs text-danger truncate max-w-40">{o.failReason}</span>}
      </div>
    </Link>
  )
}
