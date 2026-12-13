import { useMemo } from 'react'
import clsx from 'clsx'
import { Link, useNavigate } from 'react-router-dom'
import { Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  AlertTriangle, ArrowRight, Banknote, Boxes, CalendarX2, CircleDollarSign, ClipboardList, Inbox, MessageSquareWarning, Package, PackageMinus,
  PackageX, Receipt, Scissors, ShoppingBag, Tag, TrendingUp, Truck,
} from 'lucide-react'
import { Badge, Button, Can, Card, CardHeader, Money, PageHeader, ProductThumb, StatCard, StatusBadge, Table, Weight } from '@/components/ui'
import { useSession } from '@/lib/session'
import { money, number, time } from '@/lib/format'
import { todayIso } from '@/lib/clock'
import { CHANNELS, DELIVERY_STATUS, ORDER_STATUS, PAYMENT_STATUS, customerOf, dealPrice, orderTotal, productOf } from '@/mocks/data'
import { useBatches, useStockMovements, useStockSummary } from '@/modules/inventory/store'
import { C, ChartTooltip, LegendRow, ShareBar, axis, grid, vndShort, xAxis, yLabel } from '../components/charts'
import { DASHBOARD_ALERTS, LOW_STOCK, OUT_OF_STOCK, PIPELINE, RECENT_ORDERS, TOP_TODAY, UNIT_LABEL, channelSplit, revenueByHour, todayKpis } from '../mocks'

const ALERT_ICON = { 'Hàng hết hạn': CalendarX2, 'Hàng cận hạn': Tag, 'Hết hàng': PackageX, 'Sắp hết hàng': PackageMinus, 'COD chưa nộp': Banknote, 'Giao thất bại': Truck, 'Đơn mới': Inbox }
const TONE_RING = { danger: 'bg-danger-soft text-danger', warning: 'bg-warning-soft text-warning', info: 'bg-info-soft text-info' }

function RevenueByHour({ data }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader
        title="Doanh thu theo giờ"
        subtitle="Hôm nay đến 09:00 · so với trung bình 7 ngày cùng giờ"
        actions={<LegendRow items={[{ label: CHANNELS.web, color: C.primary }, { label: CHANNELS.social, color: C.info }, { label: CHANNELS.phone, color: C.cold }, { label: 'TB 7 ngày', color: C.neutral, line: true }]} />}
      />
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid {...grid} />
            <XAxis dataKey="hour" {...xAxis} />
            <YAxis {...axis} width={56} tickFormatter={vndShort} label={yLabel('Doanh thu (₫)')} />
            <Tooltip content={<ChartTooltip labelPrefix="Khung " />} cursor={{ fill: '#F5F5F4' }} />
            <Bar dataKey="web" name={CHANNELS.web} stackId="a" fill={C.primary} />
            <Bar dataKey="social" name={CHANNELS.social} stackId="a" fill={C.info} />
            <Bar dataKey="phone" name={CHANNELS.phone} stackId="a" fill={C.cold} radius={[3, 3, 0, 0]} />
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
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-px bg-line mt-4 border-t border-line rounded-b-lg overflow-hidden">
        {PIPELINE.map((p, i) => {
          const s = ORDER_STATUS[p.status]
          return (
            <Link key={p.status} to={`/app/orders?status=${p.status}`} className="bg-surface px-4 py-3 hover:bg-surface-muted group">
              <div className="flex items-center gap-1.5">
                <span className={clsx('size-1.5 rounded-full', { info: 'bg-info', warning: 'bg-warning', fresh: 'bg-fresh' }[s.tone])} />
                <span className="text-xs text-ink-muted truncate">{s.label}</span>
              </div>
              <div className="flex items-end justify-between mt-1">
                <span className="num text-2xl font-bold">{p.count}</span>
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

/* ---------------- Hàng cận hạn (dữ liệu sống từ tồn kho) ---------------- */
const EXPIRY_LINK = '/app/inventory?tab=expiry'
/** Lượng tồn → số "đơn vị giá": kg với hàng cắt (gram), số cái với hàng sơ chế sẵn */
const priceUnits = (product, qty) => (product?.unit === 'kg' ? qty / 1000 : qty)

function useExpiryInfo() {
  const summary = useStockSummary()
  const batches = useBatches()
  const movements = useStockMovements()
  return useMemo(() => {
    const expired = batches.filter((b) => b.status.kind === 'expired')
    const deals = Object.entries(summary)
      .filter(([, s]) => s.deal > 0)
      .map(([id, s]) => ({ product: productOf(id), pcts: [...new Set(s.deals.map((d) => d.pct))].sort((a, b) => a - b) }))
    const today = movements.filter((m) => m.at.startsWith(todayIso()))
    // Bán giá tốt trừ đi phần hoàn lại do hủy đơn (biến động 'return' cũng mang `deal`); delta bán âm, hoàn dương
    const dealMoves = today.filter((m) => (m.type === 'order' || m.type === 'return') && m.deal)
    const dealSold = dealMoves.reduce((sum, m) => {
      const p = productOf(m.productId)
      return sum - Math.sign(m.delta) * priceUnits(p, Math.abs(m.delta)) * dealPrice(p?.price ?? 0, m.deal)
    }, 0)
    const dealSoldCount = dealMoves.reduce((n, m) => n + (m.type === 'order' ? 1 : -1), 0)
    const discarded = today.filter((m) => m.type === 'expire')
    const discardedCost = discarded.reduce((sum, m) => {
      const p = productOf(m.productId)
      return sum + priceUnits(p, Math.abs(m.delta)) * (p?.cost ?? 0)
    }, 0)
    return { expired, deals, dealSold, dealSoldCount, discardedCount: discarded.length, discardedCost }
  }, [summary, batches, movements])
}

/** Cảnh báo sống: hàng hết hạn chờ hủy + hàng đang bán giá tốt */
function expiryAlerts({ expired, deals }) {
  const out = []
  if (expired.length) {
    const names = [...new Set(expired.map((b) => productOf(b.productId)?.name).filter(Boolean))]
    out.push({ id: 'live-expired', kind: 'Hàng hết hạn', tone: 'danger', title: `${expired.length} lần nhập đã quá hạn — cần hủy`, meta: names.join(' · '), to: EXPIRY_LINK, cta: 'Xử lý' })
  }
  if (deals.length) {
    out.push({
      id: 'live-deals',
      kind: 'Hàng cận hạn',
      tone: 'warning',
      title: `${deals.length} sản phẩm đang bán giá tốt`,
      meta: deals.map((d) => `${d.product?.name} ${d.pcts.map((x) => `−${x}%`).join('/')}`).join(' · '),
      to: EXPIRY_LINK,
      cta: 'Xử lý',
    })
  }
  return out
}

function ExpiryToday({ info }) {
  const rows = [
    { label: 'Đang bán giá tốt', value: <span className="num font-semibold">{info.deals.length} sản phẩm</span>, tone: info.deals.length ? 'text-warning' : '' },
    {
      label: 'Đã bán giá tốt hôm nay',
      hint: info.dealSoldCount ? `${info.dealSoldCount} lượt lấy hàng` : 'Chưa có',
      value: <Money value={info.dealSold} strong />,
    },
    {
      label: 'Hủy do hết hạn hôm nay',
      hint: info.discardedCount ? `${info.discardedCount} lần hủy · tính theo giá vốn` : 'Chưa có',
      value: <Can perm="cost.view" mode="mask"><Money value={info.discardedCost} strong className={info.discardedCost ? 'text-danger' : ''} /></Can>,
    },
    { label: 'Chờ hủy', hint: 'Lần nhập đã quá hạn, chưa hủy', value: <span className="num font-semibold">{info.expired.length} lần nhập</span>, tone: info.expired.length ? 'text-danger' : '' },
  ]
  return (
    <Card>
      <CardHeader title="Hàng cận hạn hôm nay" subtitle="Giá tốt tự động & hủy hàng quá hạn" actions={<Link to={EXPIRY_LINK} className="text-xs text-info">Xem tồn kho</Link>} />
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <span className="min-w-0">
              <span className="block text-sm text-ink-muted">{r.label}</span>
              {r.hint && <span className="block text-[11px] text-ink-subtle">{r.hint}</span>}
            </span>
            <span className={clsx('text-sm whitespace-nowrap', r.tone)}>{r.value}</span>
          </li>
        ))}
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
                <span className="num text-[11px] text-ink-muted w-14 text-right">{t.units ? `${t.sold} ${UNIT_LABEL[t.product.unit] ?? ''}` : <Weight grams={t.sold} />}</span>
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
      render: (o) => <Money value={orderTotal(o)} strong />,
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
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <StatCard label="Đơn cần chuẩn bị" value="13" hint="6 đang chuẩn bị · 4 đã xác nhận" icon={ClipboardList} tone="info" />
      <StatCard label="Dòng chờ sơ chế" value="5" hint="Ưu tiên khung 10:00 – 11:00" icon={Scissors} tone="warning" />
      <StatCard label="Sẵn sàng / đang giao" value="8" hint="3 chờ khách nhận tại tiệm" icon={Truck} tone="fresh" />
      <StatCard label="Hết / sắp hết hàng" value={OUT_OF_STOCK.length + LOW_STOCK.length} hint={`${OUT_OF_STOCK.length} hết hàng · ${LOW_STOCK.length} sắp hết`} icon={PackageMinus} tone="warning" />
    </div>
  )
}

export default function Dashboard() {
  const { role, can, user, store } = useSession()
  const navigate = useNavigate()
  const operationalOnly = role === 'staff' || role === 'shipper'
  const k = todayKpis()
  const expiry = useExpiryInfo()
  const alerts = [...expiryAlerts(expiry), ...DASHBOARD_ALERTS].filter((a) => !operationalOnly || !['COD chưa nộp', 'Giao thất bại'].includes(a.kind))
  const firstName = user.name.split(' ').slice(-1)[0]

  return (
    <>
      <PageHeader
        title={`Chào buổi sáng, ${firstName}`}
        subtitle={`${store.name} · Thứ Năm, 03/12/2026 · số liệu cập nhật lúc 09:00`}
        actions={
          <>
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
          <StatCard label="Số đơn" value={k.orders} delta={k.ordersDelta} hint="Website + Zalo / Facebook + điện thoại" icon={ShoppingBag} tone="info" />
          <StatCard label="Giá trị đơn TB" value={money(k.aov)} delta={k.aovDelta} icon={Receipt} />
          <StatCard
            label="Lãi gộp ước tính"
            value={<Can perm="cost.view" mode="mask">{vndShort(k.grossProfit)} ₫</Can>}
            hint={can('cost.view') ? `Biên ${number(k.grossMargin, 1)}%` : 'Cần quyền xem giá vốn'}
            icon={TrendingUp}
            tone="fresh"
          />
          <StatCard label="Giao thành công" value={`${number(k.deliveredRate, 1)}%`} delta={k.deliveredDelta} hint={`${k.delivered} đơn đã giao hôm nay`} icon={Truck} tone="cold" />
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
          <ExpiryToday info={expiry} />
          {!operationalOnly ? (
            <TopProducts />
          ) : (
            <Card>
              <CardHeader title="Lối tắt" />
              <div className="grid grid-cols-2 gap-2">
                {[
                  { to: '/app/orders', label: 'Đơn hàng', icon: ClipboardList },
                  { to: '/app/inventory', label: 'Tồn kho', icon: Boxes },
                  { to: '/app/products', label: 'Sản phẩm', icon: Package },
                  { to: '/app/feedback', label: 'Phản ánh', icon: MessageSquareWarning },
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
