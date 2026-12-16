import { useCallback, useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { Link, useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  AlertTriangle, ArrowRight, Banknote, Boxes, CalendarX2, CircleDollarSign, ClipboardList, Inbox, MessageSquareWarning, Package, PackageMinus,
  PackageX, Percent, Receipt, RefreshCw, Scissors, ShoppingBag, Tag, Truck,
} from 'lucide-react'
import { Alert, Avatar, Badge, Button, Can, Card, CardHeader, Money, PageHeader, ProductThumb, Select, StatCard, StatusBadge, Table, Tabs, Weight } from '@/components/ui'
import { api } from '@/lib/api'
import { ROLES } from '@/lib/permissions'
import { useSession } from '@/lib/session'
import { money, number, time } from '@/lib/format'
import { CHANNELS, DELIVERY_STATUS, ORDER_STATUS, PAYMENT_STATUS } from '@/mocks/data'
import { C, ChartTooltip, LegendRow, ShareBar, axis, grid, vndShort, xAxis, yLabel } from '../components/charts'
import { ExportButton, ReportFilterBar, useReportFilters } from '../components/ReportFilters'
import { UNIT_LABEL, bestSellers, dailySales, salesByStaff } from '../mocks'

const ALERT_ICON = { 'Hàng hết hạn': CalendarX2, 'Hàng cận hạn': Tag, 'Hết hàng': PackageX, 'Sắp hết hàng': PackageMinus, 'COD chưa nộp': Banknote, 'Giao thất bại': Truck, 'Đơn mới': Inbox }
const TONE_RING = { danger: 'bg-danger-soft text-danger', warning: 'bg-warning-soft text-warning', info: 'bg-info-soft text-info' }
const EXPIRY_LINK = '/app/inventory?tab=expiry'
const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const CHANNEL_SERIES = [{ key: 'web', name: CHANNELS.web, color: C.primary }]

function formatDateHeading(isoDate) {
  if (!isoDate) return ''
  const [y, m, d] = isoDate.split('-')
  const dt = new Date(`${isoDate}T12:00:00`)
  return `${WEEKDAYS[dt.getDay()]}, ${d}/${m}/${y}`
}

function BreakdownTable({ rows, total, nameHeader, extra = [] }) {
  const max = Math.max(0, ...rows.map((r) => r.revenue))
  return (
    <Table
      dense
      rows={rows}
      columns={[
        { key: 'name', header: nameHeader, render: (r) => r.nameNode ?? r.name },
        ...extra,
        { key: 'revenue', header: 'Doanh thu', align: 'right', render: (r) => <Money value={r.revenue} strong /> },
        {
          key: 'share',
          header: 'Tỷ trọng',
          width: 220,
          render: (r) => (
            <div className="flex items-center gap-2">
              <ShareBar value={r.revenue} max={max} color={r.color ?? C.primary} className="flex-1" />
              <span className="num text-xs w-12 text-right">{number(total ? (r.revenue / total) * 100 : 0, 1)}%</span>
            </div>
          ),
        },
      ]}
    />
  )
}

function Pipeline({ items }) {
  return (
    <Card padded={false} className="mb-6">
      <div className="flex items-center justify-between px-5 pt-4">
        <h3 className="text-base font-semibold">Đơn hàng hôm nay theo trạng thái</h3>
        <Link to="/app/orders" className="text-xs text-info inline-flex items-center gap-1">Mở danh sách đơn <ArrowRight className="size-3" /></Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-px bg-line mt-4 border-t border-line rounded-b-lg overflow-hidden">
        {items.map((p, i) => {
          const s = ORDER_STATUS[p.status]
          return (
            <Link key={p.status} to={`/app/orders?status=${p.status}`} className="bg-surface px-4 py-3 hover:bg-surface-muted group">
              <div className="flex items-center gap-1.5">
                <span className={clsx('size-1.5 rounded-full', { info: 'bg-info', warning: 'bg-warning', fresh: 'bg-fresh' }[s.tone])} />
                <span className="text-xs text-ink-muted truncate">{s.label}</span>
              </div>
              <div className="flex items-end justify-between mt-1">
                <span className="num text-2xl font-bold">{p.count}</span>
                {i < items.length - 1 && <ArrowRight className="size-3.5 text-ink-subtle opacity-0 group-hover:opacity-100" />}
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
      {items.length === 0 ? (
        <div className="px-5 py-6 text-center text-sm text-ink-muted">Không có cảnh báo nào cần xử lý.</div>
      ) : (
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
      )}
    </Card>
  )
}

function ExpiryToday({ info }) {
  const rows = [
    { label: 'Đang bán giá tốt', value: <span className="num font-semibold">{info.dealsCount} sản phẩm</span>, tone: info.dealsCount ? 'text-warning' : '' },
    {
      label: 'Đã bán giá tốt hôm nay',
      hint: info.dealSoldCount ? `${info.dealSoldCount} lượt lấy hàng` : 'Chưa có',
      value: <Money value={info.dealSold} strong />,
    },
    {
      label: 'Hủy do hết hạn hôm nay',
      hint: info.discardedCount ? `${info.discardedCount} lần hủy · tính theo giá vốn` : 'Chưa có',
      value: <Can perm="cost.view" mode="mask"><Money value={info.discardedCost ?? 0} strong className={info.discardedCost ? 'text-danger' : ''} /></Can>,
    },
    { label: 'Chờ hủy', hint: 'Lần nhập đã quá hạn, chưa hủy', value: <span className="num font-semibold">{info.expiredCount} lần nhập</span>, tone: info.expiredCount ? 'text-danger' : '' },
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

function TopProducts({ items }) {
  const max = items[0]?.revenue || 1
  return (
    <Card>
      <CardHeader title="Bán chạy hôm nay" subtitle="Theo doanh thu · kênh Website" />
      {items.length === 0 ? (
        <div className="py-6 text-center text-sm text-ink-muted">Chưa có sản phẩm bán ra hôm nay.</div>
      ) : (
        <ul className="space-y-3">
          {items.map((t, i) => (
            <li key={t.productId} className="flex items-center gap-3">
              <span className="num text-xs text-ink-subtle w-4">{i + 1}</span>
              <ProductThumb product={t} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm truncate">{t.name}</span>
                  <Money value={t.revenue} className="text-xs font-medium" />
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <ShareBar value={t.revenue} max={max} className="flex-1" />
                  <span className="num text-[11px] text-ink-muted w-14 text-right">{t.units ? `${t.sold} ${UNIT_LABEL[t.unit] ?? ''}` : <Weight grams={t.sold} />}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function RecentOrders({ rows }) {
  const navigate = useNavigate()
  const { can } = useSession()
  const columns = [
    { key: 'id', header: 'Mã đơn', render: (o) => <span className="num font-medium text-ink">{o.id}</span> },
    {
      key: 'customer',
      header: 'Khách / kênh',
      render: (o) => (
        <div>
          <div className="text-sm">{o.customerId ? (can('customer.view') ? o.customerName : '•••') : o.customerName || 'Khách lẻ'}</div>
          <div className="text-xs text-ink-subtle">{CHANNELS[o.channel]} · {time(o.createdAt)}{o.slot ? ` · giao ${o.slot}` : ''}</div>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Tổng',
      align: 'right',
      render: (o) => <Money value={o.total} strong />,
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
      <Table columns={columns} rows={rows} dense onRowClick={(o) => navigate(`/app/orders/${o.id}`)} />
    </Card>
  )
}

function OperationalKpis({ kpis }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <StatCard label="Đơn cần chuẩn bị" value={kpis.toPrepare} hint={`${kpis.preparingCount} đang chuẩn bị · ${kpis.confirmedCount} đã xác nhận`} icon={ClipboardList} tone="info" />
      <StatCard label="Dòng chờ sơ chế" value={kpis.prepLinesPending} hint="Món có yêu cầu sơ chế chưa soạn" icon={Scissors} tone="warning" />
      <StatCard label="Sẵn sàng / đang giao" value={kpis.readyOrDelivering} hint={`${kpis.pickupReadyCount} chờ khách nhận tại tiệm`} icon={Truck} tone="fresh" />
      <StatCard label="Hết / sắp hết hàng" value={kpis.outOfStockCount + kpis.lowStockCount} hint={`${kpis.outOfStockCount} hết hàng · ${kpis.lowStockCount} sắp hết`} icon={PackageMinus} tone="warning" />
    </div>
  )
}

export default function Dashboard() {
  const { role, user, store } = useSession()
  const navigate = useNavigate()
  const operationalOnly = role === 'staff' || role === 'shipper'
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const f = useReportFilters('7d')
  const [dim, setDim] = useState('channel')
  const [sortBy, setSortBy] = useState('revenue')

  const series = useMemo(() => dailySales(f.days, f.range.to), [f.days, f.range.to])
  const periodTotals = useMemo(
    () => series.reduce((a, d) => ({ web: a.web + d.web, total: a.total + d.total, orders: a.orders + d.orders }), { web: 0, total: 0, orders: 0 }),
    [series],
  )
  const periodAov = periodTotals.orders ? Math.round(periodTotals.total / periodTotals.orders) : 0
  const sellers = useMemo(() => {
    const list = bestSellers(periodTotals.total / 8e7)
    return [...list].sort((a, b) => (sortBy === 'margin' ? b.margin - a.margin : b.revenue - a.revenue))
  }, [periodTotals.total, sortBy])
  const sellersTotal = sellers.reduce((s, x) => s + x.revenue, 0)

  const dimTables = {
    channel: (
      <BreakdownTable
        nameHeader="Kênh bán"
        total={periodTotals.total}
        rows={CHANNEL_SERIES.map((c) => ({
          id: c.key,
          name: c.name,
          nameNode: (
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-sm" style={{ background: c.color }} />
              {c.name}
            </span>
          ),
          revenue: periodTotals[c.key],
          color: c.color,
        }))}
      />
    ),
    staff: (
      <BreakdownTable
        nameHeader="Nhân viên"
        total={periodTotals.total}
        rows={salesByStaff(periodTotals.total).map((s) => ({
          ...s,
          nameNode: (
            <span className="flex items-center gap-2">
              <Avatar name={s.name} size="sm" />
              <span>
                <span className="block">{s.name}</span>
                <span className="block text-xs text-ink-subtle">{ROLES[s.role].label}</span>
              </span>
            </span>
          ),
        }))}
        extra={[{ key: 'bills', header: 'Đơn xử lý', align: 'right', render: (r) => <span className="num">{number(Math.round(r.bills * (f.days / 7)))}</span> }]}
      />
    ),
  }

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get('/reports/dashboard')
      setData(res)
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu Dashboard')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .get('/reports/dashboard')
      .then((res) => {
        if (!cancelled) {
          setData(res)
          setError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Không tải được dữ liệu Dashboard')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const firstName = user.name.split(' ').slice(-1)[0]
  const k = data?.kpis
  const webRevenueToday = data?.channelSplit?.find((c) => c.key === 'web')?.value ?? k?.revenue ?? 0

  return (
    <>
      <PageHeader
        title={`Chào buổi sáng, ${firstName}`}
        subtitle={
          data
            ? `${store.name} · ${formatDateHeading(data.date)} · số liệu cập nhật lúc ${data.updatedAt}`
            : `${store.name} · Đang tải số liệu...`
        }
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>Làm mới</Button>
            {role === 'shipper' && (
              <Button icon={Truck} onClick={() => navigate('/shipper')}>Mở ứng dụng giao hàng</Button>
            )}
            {!operationalOnly && (
              <ExportButton
                report="Dashboard doanh thu"
                rangeLabel={f.label}
                sections={[
                  { id: 'trend', label: 'Doanh thu theo ngày' },
                  { id: 'breakdown', label: 'Phân tích doanh thu (Website / Nhân viên)' },
                  { id: 'best', label: 'Sản phẩm bán chạy' },
                  { id: 'margin', label: 'Biên lãi gộp theo sản phẩm', perm: 'cost.view' },
                ]}
              />
            )}
          </>
        }
      />

      {error && (
        <Alert tone="danger" className="mb-6" title="Không tải được dữ liệu Dashboard" action={<Button size="sm" variant="secondary" onClick={load}>Thử lại</Button>}>
          {error}
        </Alert>
      )}

      {data && (
        <>
          {operationalOnly ? (
            <OperationalKpis kpis={data.operationalKpis} />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <StatCard label="Doanh thu hôm nay" value={vndShort(webRevenueToday) + ' ₫'} delta={k.revenueDelta} hint="Kênh Website · so với cùng thứ tuần trước" icon={CircleDollarSign} tone="primary" />
              <StatCard label="Số đơn" value={k.orders} delta={k.ordersDelta} hint="Kênh Website" icon={ShoppingBag} tone="info" />
              <StatCard label="Giá trị đơn TB" value={money(k.aov)} delta={k.aovDelta} hint="Kênh Website" icon={Receipt} />
              <StatCard label="Giao thành công" value={`${number(k.deliveredRate, 1)}%`} delta={k.deliveredDelta} hint={`${k.delivered} đơn đã giao hôm nay`} icon={Truck} tone="cold" />
            </div>
          )}

          {!operationalOnly && (
            <>
              <ReportFilterBar f={f} />

              <div className="grid lg:grid-cols-3 gap-6 mb-6">
                <Card className="lg:col-span-2">
                  <CardHeader
                    title="Doanh thu theo ngày"
                    subtitle={`Kênh Website · ${f.label} · Tổng ${vndShort(periodTotals.total)} ₫ (${number(periodTotals.orders)} đơn)`}
                    actions={
                      <div className="flex flex-wrap items-center gap-3">
                        <LegendRow items={CHANNEL_SERIES.map((c) => ({ label: c.name, color: c.color }))} />
                        <Button size="sm" variant="secondary" icon={Percent} onClick={() => navigate('/app/promotions')}>
                          Khuyến mãi
                        </Button>
                      </div>
                    }
                  />
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={series} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} barCategoryGap={series.length > 20 ? '15%' : '30%'}>
                        <CartesianGrid {...grid} />
                        <XAxis dataKey="day" {...xAxis} interval="preserveStartEnd" minTickGap={12} />
                        <YAxis {...axis} width={56} tickFormatter={vndShort} label={yLabel('Doanh thu (₫)')} />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F5F5F4' }} />
                        <Bar dataKey="web" name={CHANNELS.web} fill={C.primary} radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card>
                  <CardHeader title="Giá trị đơn trung bình" subtitle="Theo ngày · Kênh Website" />
                  <div className="num text-3xl font-bold">{money(periodAov)}</div>
                  <p className="text-xs text-ink-muted mt-1">
                    Cao nhất {money(Math.max(...series.map((d) => d.aov)))} · thấp nhất {money(Math.min(...series.map((d) => d.aov)))}
                  </p>
                  <div className="h-44 mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={series} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="aovFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={C.info} stopOpacity={0.18} />
                            <stop offset="100%" stopColor={C.info} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid {...grid} />
                        <XAxis dataKey="day" {...xAxis} interval="preserveStartEnd" minTickGap={16} />
                        <YAxis {...axis} width={44} tickFormatter={vndShort} domain={['dataMin - 20000', 'dataMax + 20000']} />
                        <Tooltip content={<ChartTooltip />} />
                        <Area dataKey="aov" name="Giá trị đơn TB" stroke={C.info} strokeWidth={2} fill="url(#aovFill)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>

              <Card padded={false} className="mb-6">
                <div className="px-5 pt-4">
                  <CardHeader title="Phân tích doanh thu" subtitle="Chỉ tính kênh Website · chọn chiều phân tích" className="mb-2" />
                </div>
                <Tabs
                  className="px-5"
                  value={dim}
                  onChange={setDim}
                  tabs={[
                    { id: 'channel', label: 'Kênh bán' },
                    { id: 'staff', label: 'Nhân viên' },
                  ]}
                />
                <div className="border-t border-line -mt-px">{dimTables[dim]}</div>
              </Card>
            </>
          )}

          <Pipeline items={data.pipeline} />

          <div className="grid lg:grid-cols-3 gap-6 mb-6">
            <RecentOrders rows={data.recentOrders} />
            <div className="space-y-6">
              <AlertsPanel items={data.alerts} />
              <ExpiryToday info={data.expiryToday} />
              {!operationalOnly ? (
                <TopProducts items={data.topProducts} />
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

          {!operationalOnly && (
            <Card padded={false}>
              <div className="flex items-center justify-between px-5 py-4 border-b border-line">
                <div>
                  <h3 className="text-base font-semibold">Sản phẩm bán chạy</h3>
                  <p className="text-xs text-ink-muted">Top 10 trong kỳ · Kênh Website</p>
                </div>
                <Select
                  size="sm"
                  className="w-44"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  options={[
                    { value: 'revenue', label: 'Theo doanh thu' },
                    { value: 'margin', label: 'Theo biên lãi gộp' },
                  ]}
                />
              </div>
              <Table
                dense
                rows={sellers}
                columns={[
                  { key: 'rank', header: '#', width: 36, render: (r) => <span className="num text-ink-subtle">{sellers.indexOf(r) + 1}</span> },
                  {
                    key: 'name',
                    header: 'Sản phẩm',
                    render: (r) => (
                      <span className="flex items-center gap-2">
                        <ProductThumb product={r.product} size="sm" />
                        <span>
                          <span className="block">{r.product.name}</span>
                          <span className="block text-xs text-ink-subtle num">{r.product.sku}</span>
                        </span>
                      </span>
                    ),
                  },
                  { key: 'sold', header: 'Đã bán', align: 'right', render: (r) => (r.units ? <span className="num">{number(r.sold)} {UNIT_LABEL[r.product.unit] ?? ''}</span> : <Weight grams={r.sold} />) },
                  { key: 'revenue', header: 'Doanh thu', align: 'right', render: (r) => <Money value={r.revenue} strong /> },
                  { key: 'share', header: 'Tỷ trọng', align: 'right', render: (r) => <span className="num text-xs">{number(sellersTotal ? (r.revenue / sellersTotal) * 100 : 0, 1)}%</span> },
                  { key: 'margin', header: 'Biên LN gộp', align: 'right', render: (r) => <Can perm="cost.view" mode="mask"><Badge tone={r.margin >= 30 ? 'fresh' : 'neutral'} dot={false}>{number(r.margin, 1)}%</Badge></Can> },
                ]}
              />
            </Card>
          )}
        </>
      )}
    </>
  )
}
