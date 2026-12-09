import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CircleCheck, CircleX, Clock, Timer } from 'lucide-react'
import { Avatar, Badge, Card, CardHeader, Money, PageHeader, StatCard, Table } from '@/components/ui'
import { number } from '@/lib/format'
import { C, ChartTooltip, LegendRow, ShareBar, axis, grid, xAxis, yLabel } from '../components/charts'
import { ExportButton, ReportFilterBar, useReportFilters } from '../components/ReportFilters'
import { FAIL_REASONS, SHIPPER_STATS, deliveryDaily } from '../mocks'

export default function DeliveryReport() {
  const f = useReportFilters('7d')
  const series = useMemo(() => deliveryDaily(Math.max(f.days, 1)), [f.days])
  const t = series.reduce((a, d) => ({ total: a.total + d.total, success: a.success + d.success, late: a.late + d.late, failed: a.failed + d.failed, cancelled: a.cancelled + d.cancelled }), { total: 0, success: 0, late: 0, failed: 0, cancelled: 0 })
  const rate = (n) => (t.total ? (n / t.total) * 100 : 0)
  const maxReason = Math.max(...FAIL_REASONS.map((r) => r.count))

  return (
    <>
      <PageHeader
        title="Báo cáo giao hàng"
        breadcrumbs={[{ label: 'Báo cáo' }, { label: 'Giao hàng' }]}
        subtitle="Tỷ lệ giao thành công, giao trễ, hủy và thời gian giao trung bình theo shipper."
        actions={<ExportButton report="Báo cáo giao hàng" rangeLabel={f.label} sections={[{ id: 'kpi', label: 'Chỉ số tổng hợp' }, { id: 'shipper', label: 'Hiệu suất theo shipper' }, { id: 'fail', label: 'Lý do giao thất bại' }]} />}
      />
      <ReportFilterBar f={f} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Giao thành công" value={`${number(rate(t.success + t.late), 1)}%`} delta={1.4} hint={`${number(t.success + t.late)} / ${number(t.total)} đơn`} icon={CircleCheck} tone="fresh" />
        <StatCard label="Giao trễ khung giờ" value={`${number(rate(t.late), 1)}%`} delta={-0.8} invert hint={`${number(t.late)} đơn`} icon={Clock} tone="warning" />
        <StatCard label="Thất bại / hủy" value={`${number(rate(t.failed + t.cancelled), 1)}%`} delta={0.3} invert hint={`${t.failed} thất bại · ${t.cancelled} hủy`} icon={CircleX} tone="danger" />
        <StatCard label="Thời gian giao TB" value="29 phút" delta={-4.1} invert hint="Từ lúc lấy hàng → giao" icon={Timer} tone="info" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Kết quả giao theo ngày"
            subtitle="Số đơn giao lân cận"
            actions={<LegendRow items={[{ label: 'Đúng giờ', color: C.fresh }, { label: 'Trễ', color: C.warning }, { label: 'Thất bại', color: C.primary }, { label: 'Hủy', color: C.neutral }]} />}
          />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} barCategoryGap={series.length > 20 ? '15%' : '30%'}>
                <CartesianGrid {...grid} />
                <XAxis dataKey="day" {...xAxis} interval="preserveStartEnd" minTickGap={12} />
                <YAxis {...axis} width={40} allowDecimals={false} label={yLabel('Số đơn')} />
                <Tooltip content={<ChartTooltip format="number" />} cursor={{ fill: '#F5F5F4' }} />
                <Bar dataKey="success" name="Đúng giờ" stackId="d" fill={C.fresh} />
                <Bar dataKey="late" name="Trễ" stackId="d" fill={C.warning} />
                <Bar dataKey="failed" name="Thất bại" stackId="d" fill={C.primary} />
                <Bar dataKey="cancelled" name="Hủy" stackId="d" fill={C.neutral} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Lý do giao thất bại" subtitle="Trong kỳ" />
          <ul className="space-y-3.5">
            {FAIL_REASONS.map((r) => (
              <li key={r.reason}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-ink-muted">{r.reason}</span>
                  <span className="num font-medium">{r.count}</span>
                </div>
                <ShareBar value={r.count} max={maxReason} color={C.primary} />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card padded={false}>
        <div className="px-5 py-4 border-b border-line">
          <h3 className="text-base font-semibold">Hiệu suất theo shipper</h3>
        </div>
        <Table
          rows={SHIPPER_STATS}
          rowKey="name"
          columns={[
            { key: 'name', header: 'Shipper', render: (s) => <span className="flex items-center gap-2"><Avatar name={s.name} size="sm" /><span>{s.name}{!s.shipperId && <Badge className="ml-2">Đối tác</Badge>}</span></span> },
            { key: 'orders', header: 'Số đơn', align: 'right', render: (s) => <span className="num">{s.orders}</span> },
            {
              key: 'rate',
              header: 'Thành công',
              width: 200,
              render: (s) => (
                <div className="flex items-center gap-2">
                  <ShareBar value={s.rate} max={100} color={s.rate >= 95 ? C.fresh : C.warning} className="flex-1" />
                  <span className="num text-xs w-12 text-right font-medium">{number(s.rate, 1)}%</span>
                </div>
              ),
            },
            { key: 'late', header: 'Trễ', align: 'right', render: (s) => <span className="num">{number((s.late / s.orders) * 100, 1)}%</span> },
            { key: 'failed', header: 'Thất bại', align: 'right', render: (s) => <span className="num">{s.failed}</span> },
            { key: 'avg', header: 'TG giao TB', align: 'right', render: (s) => <span className={`num ${s.avgMin > 35 ? 'text-warning font-semibold' : ''}`}>{s.avgMin} phút</span> },
            { key: 'km', header: 'Quãng đường', align: 'right', render: (s) => <span className="num text-ink-muted">{number(s.km)} km</span> },
            { key: 'cod', header: 'COD chưa nộp', align: 'right', render: (s) => (s.cod ? <Money value={s.cod} className="text-warning font-semibold" /> : <span className="text-ink-subtle">—</span>) },
          ]}
        />
      </Card>
    </>
  )
}
