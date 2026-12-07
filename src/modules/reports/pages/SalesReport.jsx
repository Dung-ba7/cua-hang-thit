import { useMemo, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CircleDollarSign, PhoneCall, Receipt, ShoppingBag } from 'lucide-react'
import { Avatar, Badge, Can, Card, CardHeader, Money, PageHeader, ProductThumb, Select, StatCard, Table, Tabs, Weight } from '@/components/ui'
import { ROLES } from '@/lib/permissions'
import { money, number } from '@/lib/format'
import { C, ChartTooltip, Heatmap, LegendRow, ShareBar, axis, grid, vndShort, xAxis, yLabel } from '../components/charts'
import { ExportButton, ReportFilterBar, useReportFilters } from '../components/ReportFilters'
import { SHIFTS, bestSellers, dailySales, hourlySales, peakHeatmap, salesByStaff } from '../mocks'

const CHANNEL_SERIES = [
  { key: 'pos', name: 'Tại quầy', color: C.primary },
  { key: 'social', name: 'Zalo / Facebook', color: C.info },
  { key: 'phone', name: 'Điện thoại', color: C.cold },
]

function BreakdownTable({ rows, total, nameHeader, extra = [] }) {
  const max = Math.max(...rows.map((r) => r.revenue))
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
              <span className="num text-xs w-12 text-right">{number((r.revenue / total) * 100, 1)}%</span>
            </div>
          ),
        },
      ]}
    />
  )
}

export default function SalesReport() {
  const f = useReportFilters('7d')
  const [dim, setDim] = useState('channel')
  const [sortBy, setSortBy] = useState('revenue')
  const series = useMemo(() => (f.days === 1 ? hourlySales() : dailySales(f.days, f.range.to)), [f.days, f.range.to])
  const totals = useMemo(() => {
    const t = { pos: 0, social: 0, phone: 0, total: 0, orders: 0 }
    series.forEach((d) => Object.keys(t).forEach((k) => (t[k] += d[k])))
    return t
  }, [series])
  const aov = Math.round(totals.total / totals.orders)
  const k = (totals.total / 1.6e8) * 1
  const sellers = useMemo(() => {
    const list = bestSellers(k)
    return [...list].sort((a, b) => (sortBy === 'margin' ? b.margin - a.margin : b.revenue - a.revenue))
  }, [k, sortBy])
  const heat = peakHeatmap()
  const sellersTotal = sellers.reduce((s, x) => s + x.revenue, 0)

  const dimTables = {
    channel: (
      <BreakdownTable
        nameHeader="Kênh bán"
        total={totals.total}
        rows={CHANNEL_SERIES.map((c) => ({ id: c.key, name: c.name, nameNode: <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: c.color }} />{c.name}</span>, revenue: totals[c.key], color: c.color }))}
      />
    ),
    shift: (
      <BreakdownTable
        nameHeader="Ca bán hàng"
        total={totals.total}
        rows={SHIFTS.map((s) => ({ id: s.id, name: s.name, revenue: Math.round(totals.total * s.share), bills: Math.round(totals.orders * s.share) }))}
        extra={[{ key: 'bills', header: 'Số hóa đơn', align: 'right', render: (r) => <span className="num">{number(r.bills)}</span> }]}
      />
    ),
    staff: (
      <BreakdownTable
        nameHeader="Nhân viên"
        total={totals.total}
        rows={salesByStaff(totals.total).map((s) => ({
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
        extra={[{ key: 'bills', header: 'Hóa đơn', align: 'right', render: (r) => <span className="num">{number(Math.round(r.bills * (f.days / 7)))}</span> }]}
      />
    ),
  }

  return (
    <>
      <PageHeader
        title="Báo cáo doanh thu"
        breadcrumbs={[{ label: 'Báo cáo' }, { label: 'Doanh thu' }]}
        subtitle="Doanh thu theo ngày, kênh, ca và nhân viên; sản phẩm bán chạy và giờ cao điểm."
        actions={
          <ExportButton
            report="Báo cáo doanh thu"
            rangeLabel={f.label}
            sections={[
              { id: 'trend', label: 'Doanh thu theo thời gian' },
              { id: 'breakdown', label: 'Theo kênh / ca / nhân viên' },
              { id: 'best', label: 'Sản phẩm bán chạy' },
              { id: 'margin', label: 'Biên lãi gộp theo sản phẩm', perm: 'cost.view' },
            ]}
          />
        }
      />
      <ReportFilterBar f={f} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Doanh thu" value={`${vndShort(totals.total)} ₫`} delta={6.8} hint="so với kỳ trước" icon={CircleDollarSign} tone="primary" />
        <StatCard label="Số đơn" value={number(totals.orders)} delta={4.2} icon={ShoppingBag} tone="info" />
        <StatCard label="Giá trị đơn trung bình" value={money(aov)} delta={2.5} icon={Receipt} />
        <StatCard label="Tỷ trọng đơn đặt" value={`${number(((totals.social + totals.phone) / totals.total) * 100, 1)}%`} delta={1.9} hint="Điện thoại + Zalo / Facebook" icon={PhoneCall} tone="cold" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <Card className="lg:col-span-2">
          <CardHeader
            title={f.days === 1 ? 'Doanh thu theo giờ' : 'Doanh thu theo ngày'}
            subtitle="Xếp chồng theo kênh bán"
            actions={<LegendRow items={CHANNEL_SERIES.map((c) => ({ label: c.name, color: c.color }))} />}
          />
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} barCategoryGap={series.length > 20 ? '15%' : '30%'}>
                <CartesianGrid {...grid} />
                <XAxis dataKey="day" {...xAxis} interval="preserveStartEnd" minTickGap={12} />
                <YAxis {...axis} width={56} tickFormatter={vndShort} label={yLabel('Doanh thu (₫)')} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F5F5F4' }} />
                {CHANNEL_SERIES.map((c, i) => (
                  <Bar key={c.key} dataKey={c.key} name={c.name} stackId="s" fill={c.color} radius={i === CHANNEL_SERIES.length - 1 ? [3, 3, 0, 0] : 0} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Giá trị đơn trung bình" subtitle={f.days === 1 ? 'Theo giờ' : 'Theo ngày'} />
          <div className="num text-3xl font-bold">{money(aov)}</div>
          <p className="text-xs text-ink-muted mt-1">Cao nhất {money(Math.max(...series.map((d) => d.aov)))} · thấp nhất {money(Math.min(...series.map((d) => d.aov)))}</p>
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
          <CardHeader title="Phân tích doanh thu" subtitle="Chọn chiều phân tích" className="mb-2" />
        </div>
        <Tabs
          className="px-5"
          value={dim}
          onChange={setDim}
          tabs={[
            { id: 'channel', label: 'Kênh bán' },
            { id: 'shift', label: 'Ca' },
            { id: 'staff', label: 'Nhân viên' },
          ]}
        />
        <div className="border-t border-line -mt-px">{dimTables[dim]}</div>
      </Card>

      <div className="grid xl:grid-cols-5 gap-6">
        <Card padded={false} className="xl:col-span-3">
          <div className="flex items-center justify-between px-5 py-4 border-b border-line">
            <div>
              <h3 className="text-base font-semibold">Sản phẩm bán chạy</h3>
              <p className="text-xs text-ink-muted">Top 10 trong kỳ</p>
            </div>
            <Select size="sm" className="w-44" value={sortBy} onChange={(e) => setSortBy(e.target.value)} options={[{ value: 'revenue', label: 'Theo doanh thu' }, { value: 'margin', label: 'Theo biên lãi gộp' }]} />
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
              { key: 'sold', header: 'Đã bán', align: 'right', render: (r) => (r.units ? <span className="num">{number(r.sold)} {r.product.unit === 'tray' ? 'khay' : r.product.unit === 'portion' ? 'phần' : 'gói'}</span> : <Weight grams={r.sold} />) },
              { key: 'revenue', header: 'Doanh thu', align: 'right', render: (r) => <Money value={r.revenue} strong /> },
              { key: 'share', header: 'Tỷ trọng', align: 'right', render: (r) => <span className="num text-xs">{number((r.revenue / sellersTotal) * 100, 1)}%</span> },
              { key: 'margin', header: 'Biên LN gộp', align: 'right', render: (r) => <Can perm="cost.view" mode="mask"><Badge tone={r.margin >= 30 ? 'fresh' : 'neutral'} dot={false}>{number(r.margin, 1)}%</Badge></Can> },
            ]}
          />
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Giờ cao điểm" subtitle="Số đơn trung bình theo thứ × giờ (4 tuần gần nhất)" />
          <Heatmap rows={heat.rows} cols={heat.cols} values={heat.values} legendLabel="Số đơn" />
          <p className="text-xs text-ink-muted mt-3">
            Cao điểm: <span className="font-medium text-ink">7h – 8h</span> và <span className="font-medium text-ink">17h – 18h</span>, cuối tuần tăng ~35%. Gợi ý tăng người đứng quầy & sơ chế sẵn trước 6h30.
          </p>
        </Card>
      </div>
    </>
  )
}
