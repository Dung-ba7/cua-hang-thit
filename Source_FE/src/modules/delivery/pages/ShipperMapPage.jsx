import clsx from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Navigation, Route, Store } from 'lucide-react'
import { Badge, Button, EmptyState, Money, Phase2Badge, StatusBadge, useToast } from '@/components/ui'
import { DELIVERY_STATUS } from '@/mocks/data'
import { useOrders } from '@/modules/orders/store'
import { codAmount, orderCustomer } from '@/modules/orders/mocks'
import { ME } from '../mocks'
import RouteMap from '../components/RouteMap'
import { MobileTopBar } from '../components/MobileBits'

// Tốc độ trung bình nội thành ~18 km/h + 5 phút giao mỗi điểm
const legMinutes = (km) => Math.round((km / 18) * 60) + 5

export default function ShipperMapPage() {
  const orders = useOrders()
  const toast = useToast()
  const [active, setActive] = useState(null)
  const stops = orders
    .filter((o) => o.shipperId === ME && ['assigned', 'picked', 'delivering'].includes(o.delivery))
    .sort((a, b) => (a.delivery === 'delivering' ? -1 : b.delivery === 'delivering' ? 1 : 0) || a.slot.localeCompare(b.slot) || a.distanceKm - b.distanceKm)
  const withEta = stops.reduce((list, o, i) => {
    const prevKm = i ? stops[i - 1].distanceKm ?? 1 : 0
    const eta = (list[i - 1]?.eta ?? 0) + legMinutes(Math.abs((o.distanceKm ?? 1) - prevKm) + 0.6)
    return [...list, { o, n: i + 1, eta }]
  }, [])
  const acc = withEta.at(-1)?.eta ?? 0
  const totalKm = stops.reduce((s, o, i) => s + Math.abs((o.distanceKm ?? 1) - (i ? stops[i - 1].distanceKm : 0)) + 0.6, 0)

  return (
    <>
      <MobileTopBar title="Tuyến giao hôm nay" subtitle={`${stops.length} điểm · ~${totalKm.toFixed(1)} km · ~${acc} phút`} />
      <div className="p-4 space-y-3">
        <div className="rounded-xl overflow-hidden border border-line bg-surface">
          <RouteMap route points={withEta.map(({ o, n }) => ({ id: o.id, distanceKm: o.distanceKm, number: n, color: o.delivery === 'delivering' ? '#1570EF' : '#B42318' }))} onPin={setActive} activeId={active} />
          <div className="flex items-center gap-2 px-3 py-2 border-t border-line">
            <Button size="sm" variant="secondary" icon={Navigation} className="flex-1 h-10" onClick={() => toast('Đang mở chỉ đường cho cả tuyến…')} disabled={!stops.length}>
              Chỉ đường cả tuyến
            </Button>
            <Button size="sm" variant="ghost" icon={Route} disabled className="h-10">
              Tối ưu tuyến <Phase2Badge />
            </Button>
          </div>
        </div>

        <div className="rounded-xl bg-surface border border-line">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-line">
            <span className="size-8 rounded-full bg-primary text-white inline-flex items-center justify-center">
              <Store className="size-4" />
            </span>
            <div>
              <p className="text-sm font-medium">FreshMeat Hòa Lạc</p>
              <p className="text-xs text-ink-muted">Điểm xuất phát · Km29 Đại lộ Thăng Long, Hòa Lạc</p>
            </div>
          </div>
          {withEta.length === 0 && <EmptyState title="Chưa có điểm giao" description="Khi cửa hàng phân công đơn, tuyến sẽ hiện ở đây." />}
          <ol>
            {withEta.map(({ o, n, eta }) => {
              const cod = codAmount(o)
              return (
                <li key={o.id} className={clsx('border-b border-line last:border-0', active === o.id && 'bg-primary-soft/50')}>
                  <Link to={`/shipper/orders/${o.id}`} className="flex items-center gap-3 px-4 py-3" onMouseEnter={() => setActive(o.id)}>
                    <span className={clsx('size-8 shrink-0 rounded-full text-white text-sm font-bold inline-flex items-center justify-center num', o.delivery === 'delivering' ? 'bg-info' : 'bg-primary')}>{n}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="num text-sm font-semibold">{o.id}</span>
                        <StatusBadge map={DELIVERY_STATUS} value={o.delivery} />
                      </div>
                      <p className="text-xs text-ink-muted truncate mt-0.5">
                        {orderCustomer(o).name} · {o.address}
                      </p>
                      <p className="text-[11px] mt-1 flex items-center gap-2 flex-wrap">
                        <Badge tone="neutral" dot={false} className="num">
                          {o.slot}
                        </Badge>
                        <span className="num text-ink-muted">ETA +{eta} phút</span>
                        {cod > 0 ? <Money value={cod} className="text-ink font-medium" /> : <span className="text-fresh">Đã TT</span>}
                      </p>
                    </div>
                    <ChevronRight className="size-4 text-ink-subtle" />
                  </Link>
                </li>
              )
            })}
          </ol>
        </div>
        <p className="text-[11px] text-ink-subtle text-center">Bản đồ minh họa — thứ tự theo khung giờ rồi khoảng cách.</p>
      </div>
    </>
  )
}
