import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Ban, PackageSearch, QrCode, ScanLine } from 'lucide-react'
import { Alert, Badge, Card, CardHeader, FilterBar, LotChip, LotStatusBadge, Money, PageHeader, Progress, StatCard, Table, Weight } from '@/components/ui'
import { dateTime, number } from '@/lib/format'
import { lotOf } from '@/mocks/data'
import { C, ChartTooltip, LegendRow, axis, grid, xAxis, yLabel } from '../components/charts'
import { ExportButton, ReportFilterBar, useReportFilters } from '../components/ReportFilters'
import { LOTS_SOLD, RECALLS, qrScansDaily } from '../mocks'

export default function TraceabilityReport() {
  const f = useReportFilters('30d')
  const [q, setQ] = useState('')
  const scans = useMemo(() => qrScansDaily(Math.max(f.days, 2)), [f.days])
  const totalScans = scans.reduce((s, d) => s + d.scans, 0)
  const rows = LOTS_SOLD.filter((l) => !q || `${l.lotId} ${l.product.name} ${l.supplier?.name ?? ''}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <PageHeader
        title="Báo cáo truy xuất"
        breadcrumbs={[{ label: 'Báo cáo' }, { label: 'Truy xuất' }]}
        subtitle="Lô đã bán, lô thu hồi và kết quả xử lý, thống kê lượt quét QR."
        actions={<ExportButton report="Báo cáo truy xuất" rangeLabel={f.label} sections={[{ id: 'sold', label: 'Lô đã bán' }, { id: 'recall', label: 'Thu hồi & kết quả' }, { id: 'scan', label: 'Lượt quét QR' }]} />}
      />
      <ReportFilterBar f={f} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Lô đã bán trong kỳ" value={LOTS_SOLD.length} hint={`${LOTS_SOLD.reduce((s, l) => s + l.orders, 0)} đơn liên quan`} icon={PackageSearch} tone="info" />
        <StatCard label="Lô thu hồi" value={RECALLS.length} hint={`${RECALLS.filter((r) => r.status !== 'closed').length} đang xử lý`} icon={Ban} tone="danger" />
        <StatCard label="Lượt quét QR" value={number(totalScans)} delta={22.5} hint="trang truy xuất công khai" icon={ScanLine} tone="cold" />
        <StatCard label="Tem QR đã in" value={number(1284)} hint="tem theo lô + theo gói" icon={QrCode} />
      </div>

      <Card padded={false} className="mb-6">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">Thu hồi lô & kết quả xử lý</h3>
            <p className="text-xs text-ink-muted">Theo dõi tiến độ liên hệ khách, lượng thu hồi được và hoàn tiền</p>
          </div>
          <Link to="/app/recalls" className="text-xs text-info">Quản lý thu hồi</Link>
        </div>
        <div className="divide-y divide-line">
          {RECALLS.map((r) => (
            <div key={r.id} className="grid lg:grid-cols-[1.4fr_1fr_1fr_1fr] gap-4 px-5 py-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="num font-semibold">{r.id}</span>
                  <LotChip lot={lotOf(r.lotId)} showExpiry={false} />
                  {r.status === 'closed' ? <Badge tone="fresh">Đã đóng</Badge> : <Badge tone="danger">Đang xử lý</Badge>}
                </div>
                <p className="text-xs text-ink-muted mt-1.5">{r.reason}</p>
                <p className="text-[11px] text-ink-subtle mt-1 num">Mở lúc {dateTime(r.opened)}</p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Liên hệ khách</p>
                <p className="num font-semibold mt-0.5">{r.contacted}/{r.ordersAffected} đơn</p>
                <Progress value={r.contacted} max={r.ordersAffected} tone={r.contacted === r.ordersAffected ? 'fresh' : 'warning'} className="mt-1.5" />
              </div>
              <div>
                <p className="text-xs text-ink-muted">Thu hồi được</p>
                <p className="num font-semibold mt-0.5">{number(r.recoveredKg, 1)} / {number(r.soldKg, 1)} kg</p>
                <Progress value={r.recoveredKg} max={r.soldKg} tone="info" className="mt-1.5" />
              </div>
              <div>
                <p className="text-xs text-ink-muted">Đã hoàn tiền</p>
                <Money value={r.refunded} strong className="block mt-0.5" />
                {r.result && <p className="text-xs text-fresh mt-1">{r.result}</p>}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card padded={false} className="lg:col-span-2">
          <div className="px-5 pt-4">
            <h3 className="text-base font-semibold">Lô đã bán</h3>
          </div>
          <FilterBar search={q} onSearch={setQ} placeholder="Mã lô, sản phẩm, NCC…" className="border-b-0 pb-2" />
          <Table
            dense
            rows={rows}
            rowKey="lotId"
            columns={[
              { key: 'lot', header: 'Lô', render: (l) => <LotChip lot={l.lot} to={`/app/trace?q=${l.lotId}`} /> },
              { key: 'p', header: 'Sản phẩm', render: (l) => <div><div>{l.product.name}</div><div className="text-xs text-ink-subtle">{l.supplier?.name ?? 'Sơ chế tại cửa hàng'}</div></div> },
              { key: 'sold', header: 'Đã bán', align: 'right', render: (l) => (l.unitCount ? <span className="num">{l.sold} khay</span> : <Weight grams={l.sold} />) },
              { key: 'orders', header: 'Đơn', align: 'right', render: (l) => <span className="num">{l.orders}</span> },
              { key: 'scans', header: 'Lượt quét', align: 'right', render: (l) => <span className="num">{l.qrScans}</span> },
              { key: 'st', header: 'Trạng thái', render: (l) => <LotStatusBadge status={l.lot.status} /> },
            ]}
          />
        </Card>
        <Card>
          <CardHeader title="Lượt quét QR" subtitle="Theo ngày" />
          <Alert tone="info" className="mb-4" title="Lượt quét ≠ số sản phẩm bán">
            Một gói có thể được quét nhiều lần (khách, người nhà, nhân viên kiểm tra). Không dùng số này để tính sản lượng.
          </Alert>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={scans} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...grid} />
                <XAxis dataKey="day" {...xAxis} interval="preserveStartEnd" minTickGap={16} />
                <YAxis {...axis} width={36} allowDecimals={false} label={yLabel('Lượt')} />
                <Tooltip content={<ChartTooltip format="number" />} />
                <Line dataKey="scans" name="Lượt quét" stroke={C.cold} strokeWidth={2} dot={false} />
                <Line dataKey="unique" name="Thiết bị duy nhất" stroke={C.neutral} strokeWidth={1.5} strokeDasharray="4 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <LegendRow className="mt-2" items={[{ label: 'Lượt quét', color: C.cold, line: true }, { label: 'Thiết bị duy nhất', color: C.neutral, line: true }]} />
          <p className="text-xs text-ink-muted mt-3">Lô thu hồi L-1201-07 có lượt quét tăng mạnh hôm nay — khách đang kiểm tra cảnh báo trên trang QR.</p>
        </Card>
      </div>
    </>
  )
}
