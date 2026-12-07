import clsx from 'clsx'
import { Link, useNavigate } from 'react-router-dom'
import { Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  AlertTriangle, ArrowRight, Ban, Banknote, Boxes, CircleDollarSign, ClipboardList, Clock, Lock, Monitor, PackageCheck, Receipt,
  Scale, ShoppingBag, Timer, Trash2, TrendingUp, Truck,
} from 'lucide-react'
import { Badge, Button, Can, Card, CardHeader, Money, PageHeader, ProductThumb, StatCard, StatusBadge, Table, Weight } from '@/components/ui'
import { useSession } from '@/lib/session'
import { money, number, time } from '@/lib/format'
import { CHANNELS, DELIVERY_STATUS, ORDER_STATUS, PAYMENT_STATUS, customerOf, isOrderFinal, lots, orderTotal } from '@/mocks/data'
import { C, ChartTooltip, LegendRow, ShareBar, axis, grid, vndShort, xAxis, yLabel } from '../components/charts'
import { DASHBOARD_ALERTS, PIPELINE, RECENT_ORDERS, TOP_TODAY, channelSplit, revenueByHour, todayKpis } from '../mocks'

const ALERT_ICON = { 'Lô thu hồi': Ban, 'Gần hết hạn': Clock, 'Chênh lệch cân': Scale, 'COD chưa nộp': Banknote, 'Ca chưa đóng': Receipt, 'Lô bị khóa': Lock }
const TONE_RING = { danger: 'bg-danger-soft text-danger', warning: 'bg-warning-soft text-warning', info: 'bg-info-soft text-info' }

function RevenueByHour({ data }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader
        title="Doanh thu theo giờ"
        subtitle="Hôm nay đến 09:00 · so với trung bình 7 ngày cùng giờ"
        actions={<LegendRow items={[{ label: 'Tại quầy (POS)', color: C.primary }, { label: 'Đơn đặt (ĐT / Zalo / FB)', color: C.info }, { label: 'TB 7 ngày', color: C.neutral, line: true }]} />}
      />
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid {...grid} />
            <XAxis dataKey="hour" {...xAxis} />
            <YAxis {...axis} width={56} tickFormatter={vndShort} label={yLabel('Doanh thu (₫)')} />
            <Tooltip content={<ChartTooltip labelPrefix="Khung " />} cursor={{ fill: '#F5F5F4' }} />
            <Bar dataKey="pos" name="Tại quầy" stackId="a" fill={C.primary} />
            <Bar dataKey="order" name="Đơn đặt" stackId="a" fill={C.info} radius={[3, 3, 0, 0]} />
            <Line dataKey="avg" name="TB 7 ngày" stroke={C.neutral} strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

function ChannelSplit({ data }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <Card>
      <CardHeader title="Cơ cấu kênh bán" subtitle="Doanh thu hôm nay" />
      <div className="relative h-40">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={52} outerRadius={72} paddingAngle={2} stroke="none">
              {data.map((d) => <Cell key={d.key} fill={d.color} />)}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[11px] text-ink-muted">Tổng</span>
          <span className="num text-base font-bold">{vndShort(total)}</span>
        </div>
      </div>
      <ul className="mt-3 space-y-2">
        {data.map((d) => (
          <li key={d.key} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 rounded-sm" style={{ background: d.color }} />
            <span className="flex-1 text-ink-muted">{d.name}</span>
            <Money value={d.value} className="text-xs" />
            <span className="num text-xs w-12 text-right font-medium">{number((d.value / total) * 100, 1)}%</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Pipeline() {
  return (
    <Card padded={false} className="mb-6">
      <div className="flex items-center justify-between px-5 pt-4">
        <h3 className="text-base font-semibold">Đơn hàng hôm nay theo trạng thái</h3>
        <Link to="/app/orders" className="text-xs text-info inline-flex items-center gap-1">Mở danh sách đơn <ArrowRight className="size-3" /></Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-px bg-line mt-4 border-t border-line rounded-b-lg overflow-hidden">
        {PIPELINE.map((p, i) => {
          const s = ORDER_STATUS[p.status]
          return (
            <Link key={p.status} to={`/app/orders?status=${p.status}`} className="bg-surface px-4 py-3 hover:bg-surface-muted group">
              <div className="flex items-center gap-1.5">
                <span className={clsx('size-1.5 rounded-full', { info: 'bg-info', warning: 'bg-warning', fresh: 'bg-fresh' }[s.tone])} />
                <span className="text-xs text-ink-muted truncate">{s.label}</span>
              </div>
              <div className="flex items-end justify-between mt-1">
                <span className={clsx('num text-2xl font-bold', p.status === 'awaiting_customer' && 'text-warning')}>{p.count}</span>
                {i < PIPELINE.length - 1 && <ArrowRight className="size-3.5 text-ink-subtle opacity-0 group-hover:opacity-100" />}
              </div>
            </Link>
          )
        })}
      </div>
    </Card>
  )
}

function AlertsPanel({ items }) {
  return (
    <Card padded={false}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-line">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-warning" />
          <h3 className="text-base font-semibold">Cần xử lý</h3>
          <Badge tone="danger" dot={false}>{items.length}</Badge>
        </div>
        <Link to="/app/notifications" className="text-xs text-info">Tất cả thông báo</Link>
      </div>
      <ul>
        {items.map((a) => {
          const Icon = ALERT_ICON[a.kind] ?? AlertTriangle
          return (
            <li key={a.id}>
              <Link to={a.to} className="flex gap-3 px-5 py-3 border-b border-line last:border-0 hover:bg-surface-muted group">
                <span className={clsx('size-8 rounded-md flex items-center justify-center shrink-0', TONE_RING[a.tone])}>
                  <Icon className="size-4" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[11px] font-medium uppercase tracking-wide text-ink-subtle">{a.kind}</span>
                  <span className="block text-sm font-medium text-ink leading-snug">{a.title}</span>
                  <span className="block text-xs text-ink-muted mt-0.5 truncate">{a.meta}</span>
                </span>
                <span className="self-center text-xs text-info whitespace-nowrap opacity-70 group-hover:opacity-100">{a.cta} →</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function TopProducts() {
  const max = TOP_TODAY[0].revenue
  return (
    <Card>
      <CardHeader title="Bán chạy hôm nay" subtitle="Theo doanh thu" actions={<Link to="/app/reports/sales" className="text-xs text-info">Chi tiết</Link>} />
      <ul className="space-y-3">
        {TOP_TODAY.map((t, i) => (
          <li key={t.productId} className="flex items-center gap-3">
            <span className="num text-xs text-ink-subtle w-4">{i + 1}</span>
            <ProductThumb product={t.product} size="sm" />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm truncate">{t.product.name}</span>
                <Money value={t.revenue} className="text-xs font-medium" />
              </div>
              <div className="flex items-center gap-2 mt-1">
                <ShareBar value={t.revenue} max={max} className="flex-1" />
                <span className="num text-[11px] text-ink-muted w-14 text-right">{t.units ? `${t.sold} khay` : <Weight grams={t.sold} />}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function RecentOrders() {
  const navigate = useNavigate()
  const { can } = useSession()
  const columns = [
    { key: 'id', header: 'Mã đơn', render: (o) => <span className="num font-medium text-ink">{o.id}</span> },
    {
      key: 'customer',
      header: 'Khách / kênh',
      render: (o) => (
        <div>
          <div className="text-sm">{o.customerId ? (can('customer.view') ? customerOf(o.customerId)?.name : '•••') : 'Khách lẻ'}</div>
          <div className="text-xs text-ink-subtle">{CHANNELS[o.channel]} · {time(o.createdAt)}{o.slot ? ` · giao ${o.slot}` : ''}</div>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Tổng',
      align: 'right',
      render: (o) => (
        <div>
          <Money value={orderTotal(o)} strong />
          {!isOrderFinal(o) && <div className="text-[11px] text-warning">Tạm tính</div>}
        </div>
      ),
    },
    { key: 'status', header: 'Đơn', render: (o) => <StatusBadge map={ORDER_STATUS} value={o.status} /> },
    { key: 'payment', header: 'Thanh toán', render: (o) => <StatusBadge map={PAYMENT_STATUS} value={o.payment} /> },
    { key: 'delivery', header: 'Giao hàng', render: (o) => <StatusBadge map={DELIVERY_STATUS} value={o.delivery} /> },
  ]
  return (
    <Card padded={false} className="lg:col-span-2">
      <div className="flex items-center justify-between px-5 py-4 border-b border-line">
        <h3 className="text-base font-semibold">Đơn gần đây</h3>
        <Link to="/app/orders" className="text-xs text-info inline-flex items-center gap-1">Xem tất cả <ArrowRight className="size-3" /></Link>
      </div>
      <Table columns={columns} rows={RECENT_ORDERS} dense onRowClick={(o) => navigate(`/app/orders/${o.id}`)} />
    </Card>
  )
}

function OperationalKpis() {
  const near = lots.filter((l) => l.status === 'near_expiry').length
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <StatCard label="Đơn cần chuẩn bị" value="13" hint="6 đang chuẩn bị · 4 đã xác nhận" icon={ClipboardList} tone="info" />
      <StatCard label="Dòng chờ cân thực tế" value="5" hint="Ưu tiên khung 10:00 – 11:00" icon={Scale} tone="warning" />
      <StatCard label="Sẵn sàng / đang giao" value="8" hint="3 chờ khách nhận tại tiệm" icon={Truck} tone="fresh" />
      <StatCard label="Lô gần hết hạn" value={near} hint="Bán trước theo FEFO" icon={Clock} tone="warning" />
    </div>
  )
}

export default function Dashboard() {
  const { role, can, user, store } = useSession()
  const navigate = useNavigate()
  const operationalOnly = role === 'staff' || role === 'shipper'
  const k = todayKpis()
  const alerts = DASHBOARD_ALERTS.filter((a) => !operationalOnly || !['COD chưa nộp'].includes(a.kind))
  const firstName = user.name.split(' ').slice(-1)[0]

  return (
    <>
      <PageHeader
        title={`Chào buổi sáng, ${firstName}`}
        subtitle={`${store.name} · Thứ Năm, 03/12/2026 · số liệu cập nhật lúc 09:00`}
        actions={
          <>
            {role !== 'shipper' && (
              <Button variant="secondary" icon={Monitor} onClick={() => navigate('/pos')}>Mở POS</Button>
            )}
            {role === 'shipper' && (
              <Button icon={Truck} onClick={() => navigate('/shipper')}>Mở ứng dụng giao hàng</Button>
            )}
            {!operationalOnly && (
              <Button icon={TrendingUp} onClick={() => navigate('/app/reports/sales')}>Báo cáo doanh thu</Button>
            )}
          </>
        }
      />

      {operationalOnly ? (
        <OperationalKpis />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <StatCard label="Doanh thu hôm nay" value={vndShort(k.revenue) + ' ₫'} delta={k.revenueDelta} hint="so với T5 tuần trước" icon={CircleDollarSign} tone="primary" />
          <StatCard label="Số đơn" value={k.orders} delta={k.ordersDelta} hint="Tại quầy + đơn đặt" icon={ShoppingBag} tone="info" />
          <StatCard label="Giá trị đơn TB" value={money(k.aov)} delta={k.aovDelta} icon={Receipt} />
          <StatCard
            label="Lãi gộp ước tính"
            value={<Can perm="cost.view" mode="mask">{vndShort(k.grossProfit)} ₫</Can>}
            hint={can('cost.view') ? `Biên ${number(k.grossMargin, 1)}%` : 'Cần quyền xem giá vốn'}
            icon={TrendingUp}
            tone="fresh"
          />
          <StatCard label="Hao hụt & hủy" value={money(k.waste)} delta={k.wasteDelta} invert hint={`${number(k.wasteKg, 1)} kg`} icon={Trash2} tone="warning" />
        </div>
      )}

      {!operationalOnly && (
        <div className="grid lg:grid-cols-3 gap-6 mb-6">
          <RevenueByHour data={revenueByHour()} />
          <ChannelSplit data={channelSplit()} />
        </div>
      )}

      <Pipeline />

      <div className="grid lg:grid-cols-3 gap-6">
        <RecentOrders />
        <div className="space-y-6">
          <AlertsPanel items={alerts} />
          {!operationalOnly ? (
            <TopProducts />
          ) : (
            <Card>
              <CardHeader title="Lối tắt" />
              <div className="grid grid-cols-2 gap-2">
                {[
                  { to: '/app/orders', label: 'Đơn hàng', icon: ClipboardList },
                  { to: '/app/inventory', label: 'Tồn theo lô', icon: Boxes },
                  { to: '/app/labels', label: 'In tem QR', icon: PackageCheck },
                  { to: '/app/shifts', label: 'Ca của tôi', icon: Timer },
                ].map((s) => (
                  <Link key={s.to} to={s.to} className="flex items-center gap-2 rounded-md border border-line px-3 py-2.5 text-sm hover:bg-surface-muted">
                    <s.icon className="size-4 text-ink-muted" /> {s.label}
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
