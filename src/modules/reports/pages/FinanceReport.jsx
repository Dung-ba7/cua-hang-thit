import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Banknote, CircleDollarSign, Lock, Percent, Scale, TrendingUp, Wallet } from 'lucide-react'
import { Alert, Avatar, Badge, Card, CardHeader, EmptyState, Money, PageHeader, StatCard, Table } from '@/components/ui'
import { useSession } from '@/lib/session'
import { ROLES } from '@/lib/permissions'
import { date, dateTime, money, number } from '@/lib/format'
import { C, ChartTooltip, LegendRow, axis, grid, vndShort, xAxis, yLabel } from '../components/charts'
import { ExportButton, ReportFilterBar, useReportFilters } from '../components/ReportFilters'
import { CASHBOOK, COD_UNRECONCILED, SHIFT_VARIANCES, SUPPLIER_DEBT, financeDaily } from '../mocks'

const SHIFT_STATUS = {
  ok: { label: 'Khớp', tone: 'fresh' },
  pending: { label: 'Chờ duyệt', tone: 'warning' },
  approved: { label: 'Đã duyệt', tone: 'info' },
  open: { label: 'Chưa đóng ca', tone: 'danger' },
}

function Locked() {
  const { roleLabel } = useSession()
  return (
    <>
      <PageHeader title="Báo cáo tài chính" breadcrumbs={[{ label: 'Báo cáo' }, { label: 'Tài chính' }]} />
      <Card>
        <EmptyState
          icon={Lock}
          title="Bạn không có quyền xem báo cáo tài chính"
          description={`Vai trò “${roleLabel}” chưa được cấp quyền “Xem báo cáo tài chính” (finance.view). Giá vốn, lãi gộp, tiền mặt và công nợ chỉ hiển thị cho Chủ tiệm hoặc người được cấp quyền riêng.`}
          action={<Link to="/app/reports/sales" className="text-sm text-info">Xem báo cáo doanh thu thay thế →</Link>}
        />
      </Card>
    </>
  )
}

export default function FinanceReport() {
  const { can } = useSession()
  const f = useReportFilters('30d')
  const series = useMemo(() => financeDaily(f.days === 1 ? 1 : f.days), [f.days])
  if (!can('finance.view')) return <Locked />

  const revenue = series.reduce((s, d) => s + d.revenue, 0)
  const cogs = series.reduce((s, d) => s + d.cogs, 0)
  const profit = revenue - cogs
  const debt = SUPPLIER_DEBT.reduce((s, x) => s + x.debt, 0)
  const cod = COD_UNRECONCILED.reduce((s, x) => s + x.amount, 0)
  const cashEnd = CASHBOOK.reduce((s, x) => s + x.value, 0)
  const shifts = SHIFT_VARIANCES

  return (
    <>
      <PageHeader
        title="Báo cáo tài chính"
        breadcrumbs={[{ label: 'Báo cáo' }, { label: 'Tài chính' }]}
        subtitle="Giá vốn, lãi gộp, tiền mặt, chênh lệch ca, công nợ nhà cung cấp và COD chưa đối soát."
        badge={<Badge tone="danger" icon={Lock}>Dữ liệu nhạy cảm</Badge>}
        actions={
          <ExportButton
            report="Báo cáo tài chính"
            rangeLabel={f.label}
            sections={[
              { id: 'pl', label: 'Doanh thu – giá vốn – lãi gộp' },
              { id: 'cash', label: 'Sổ quỹ tiền mặt' },
              { id: 'shift', label: 'Chênh lệch ca' },
              { id: 'debt', label: 'Công nợ nhà cung cấp' },
              { id: 'cod', label: 'COD chưa đối soát' },
            ]}
          />
        }
      />
      <ReportFilterBar f={f} />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <StatCard label="Doanh thu thuần" value={`${vndShort(revenue)} ₫`} delta={6.8} icon={CircleDollarSign} tone="primary" />
        <StatCard label="Giá vốn hàng bán" value={`${vndShort(cogs)} ₫`} delta={5.9} invert icon={Scale} />
        <StatCard label="Lãi gộp" value={`${vndShort(profit)} ₫`} delta={9.1} icon={TrendingUp} tone="fresh" />
        <StatCard label="Biên lãi gộp" value={`${number((profit / revenue) * 100, 1)}%`} delta={0.7} icon={Percent} tone="fresh" />
        <StatCard label="COD chưa đối soát" value={money(cod)} hint={`${COD_UNRECONCILED.length} shipper`} icon={Banknote} tone="warning" />
      </div>

      <Card className="mb-6">
        <CardHeader
          title="Doanh thu, giá vốn và lãi gộp"
          subtitle={f.label}
          actions={<LegendRow items={[{ label: 'Giá vốn', color: C.neutral }, { label: 'Lãi gộp', color: C.fresh }, { label: 'Biên lãi gộp (%)', color: C.primary, line: true }]} />}
        />
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} barCategoryGap={series.length > 20 ? '18%' : '32%'}>
              <CartesianGrid {...grid} />
              <XAxis dataKey="day" {...xAxis} interval="preserveStartEnd" minTickGap={12} />
              <YAxis yAxisId="v" {...axis} width={56} tickFormatter={vndShort} label={yLabel('Giá trị (₫)')} />
              <YAxis yAxisId="p" orientation="right" {...axis} width={40} domain={[20, 36]} tickFormatter={(v) => `${v}%`} />
              <Tooltip content={<ChartTooltip format={(v, p) => (p.dataKey === 'margin' ? `${number(v, 1)}%` : money(v))} />} cursor={{ fill: '#F5F5F4' }} />
              <Bar yAxisId="v" dataKey="cogs" name="Giá vốn" stackId="r" fill={C.neutral} />
              <Bar yAxisId="v" dataKey="profit" name="Lãi gộp" stackId="r" fill={C.fresh} radius={[3, 3, 0, 0]} />
              <Line yAxisId="p" dataKey="margin" name="Biên lãi gộp" stroke={C.primary} strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <Card>
          <CardHeader title="Sổ quỹ tiền mặt" subtitle="Tất cả quầy trong kỳ" />
          <ul className="divide-y divide-line">
            {CASHBOOK.map((c) => (
              <li key={c.label} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-ink-muted">{c.label}</span>
                <Money value={c.value} className={c.value < 0 ? 'text-danger' : ''} />
              </li>
            ))}
            <li className="flex items-center justify-between pt-3 text-sm font-semibold">
              <span className="flex items-center gap-2"><Wallet className="size-4" /> Tồn quỹ cuối kỳ</span>
              <Money value={cashEnd} strong />
            </li>
          </ul>
        </Card>
        <Card padded={false} className="lg:col-span-2">
          <div className="flex items-center justify-between px-5 py-4 border-b border-line">
            <div>
              <h3 className="text-base font-semibold">Chênh lệch ca</h3>
              <p className="text-xs text-ink-muted">Tiền đếm thực tế so với tiền dự kiến</p>
            </div>
            <Link to="/app/shifts" className="text-xs text-info">Quản lý ca</Link>
          </div>
          <Table
            dense
            rows={shifts}
            columns={[
              { key: 'id', header: 'Ca', render: (s) => <div><div className="num text-xs font-medium">{s.id}</div><div className="text-xs text-ink-subtle">{s.counter} · {date(s.date)}</div></div> },
              { key: 'staff', header: 'Nhân viên', render: (s) => <span className="flex items-center gap-2"><Avatar name={s.staff.name} size="sm" /><span className="text-sm">{s.staff.name}</span></span> },
              { key: 'exp', header: 'Dự kiến', align: 'right', render: (s) => <Money value={s.expected} muted /> },
              { key: 'cnt', header: 'Thực đếm', align: 'right', render: (s) => (s.counted == null ? <span className="text-ink-subtle">—</span> : <Money value={s.counted} />) },
              { key: 'diff', header: 'Chênh lệch', align: 'right', render: (s) => (s.diff == null ? <span className="text-ink-subtle">—</span> : <span className={`num font-semibold ${s.diff < 0 ? 'text-danger' : s.diff > 0 ? 'text-warning' : 'text-fresh'}`}>{s.diff > 0 ? '+' : ''}{money(s.diff)}</span>) },
              { key: 'st', header: 'Trạng thái', render: (s) => <Badge tone={SHIFT_STATUS[s.status].tone}>{SHIFT_STATUS[s.status].label}</Badge> },
            ]}
          />
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card padded={false}>
          <div className="flex items-center justify-between px-5 py-4 border-b border-line">
            <div>
              <h3 className="text-base font-semibold">Công nợ nhà cung cấp</h3>
              <p className="text-xs text-ink-muted">Tổng <span className="num font-medium text-ink">{money(debt)}</span></p>
            </div>
            <Link to="/app/suppliers" className="text-xs text-info">Nhà cung cấp</Link>
          </div>
          <Table
            dense
            rows={SUPPLIER_DEBT}
            columns={[
              { key: 'name', header: 'Nhà cung cấp', render: (s) => <div><div>{s.name}</div><div className="num text-xs text-ink-subtle">{s.code}</div></div> },
              { key: 'due', header: 'Hạn thanh toán', render: (s) => <span className="flex items-center gap-2"><span className="num text-xs">{date(s.due)}</span>{s.overdue && <Badge tone="danger">Đến hạn</Badge>}</span> },
              { key: 'debt', header: 'Còn nợ', align: 'right', render: (s) => <Money value={s.debt} strong /> },
            ]}
          />
        </Card>
        <Card padded={false}>
          <div className="flex items-center justify-between px-5 py-4 border-b border-line">
            <div>
              <h3 className="text-base font-semibold">COD chưa đối soát</h3>
              <p className="text-xs text-ink-muted">Tiền shipper đã thu nhưng chưa nộp/đối soát</p>
            </div>
            <Link to="/app/cod" className="text-xs text-info">Đối soát COD</Link>
          </div>
          <Table
            dense
            rows={COD_UNRECONCILED}
            rowKey="shipperId"
            columns={[
              { key: 'name', header: 'Shipper', render: (c) => <span className="flex items-center gap-2"><Avatar name={c.shipper.name} size="sm" /><span><span className="block">{c.shipper.name}</span><span className="block text-xs text-ink-subtle">{ROLES.shipper.label}</span></span></span> },
              { key: 'orders', header: 'Số đơn', align: 'right', render: (c) => <span className="num">{c.orders}</span> },
              { key: 'oldest', header: 'Thu từ', render: (c) => <span className="num text-xs">{dateTime(c.oldest)}</span> },
              { key: 'amount', header: 'Số tiền', align: 'right', render: (c) => <Money value={c.amount} strong className="text-warning" /> },
            ]}
          />
          <div className="p-4">
            <Alert tone="warning" title="1 khoản quá hạn nộp">Võ Minh Tuấn giữ COD quá 12 giờ — nhắc nộp tại quầy trước khi nhận tuyến mới.</Alert>
          </div>
        </Card>
      </div>
    </>
  )
}
