import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Boxes, Clock, Factory, Trash2 } from 'lucide-react'
import {
  Avatar, Can, Card, CardHeader, EmptyState, ExpiryTag, FilterBar, LotChip, LotStatusBadge, Money, PageHeader, ProductThumb, Select, StatCard,
  StorageTag, Table, Tabs, Weight,
} from '@/components/ui'
import { useSession } from '@/lib/session'
import { date, daysLeft, money, number } from '@/lib/format'
import { LOT_STATUS, categories } from '@/mocks/data'
import { C, ChartTooltip, LegendRow, axis, grid, vndShort, xAxis, yLabel } from '../components/charts'
import { ExportButton, ReportFilterBar, useReportFilters } from '../components/ReportFilters'
import { WASTE, WASTE_BY_REASON, YIELD, inventoryLots } from '../mocks'

const qtyOf = (l) => (l.unitCount ? <span className="num">{number(l.qty)} {l.product.unit === 'tray' ? 'khay' : l.product.unit === 'portion' ? 'phần' : 'gói'}</span> : <Weight grams={l.qty} />)
const availOf = (l) => (l.unitCount ? <span className="num">{number(l.available)}</span> : <Weight grams={l.available} />)

function LotsTab() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [cat, setCat] = useState('')
  const rows = useMemo(
    () =>
      inventoryLots
        .filter((l) => (!status || l.status === status) && (!cat || l.product.category === cat))
        .filter((l) => !q || `${l.id} ${l.product.name} ${l.supplier?.name ?? ''}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.expiry.localeCompare(b.expiry)),
    [q, status, cat],
  )
  return (
    <>
      <FilterBar search={q} onSearch={setQ} placeholder="Mã lô, sản phẩm, NCC…">
        <Select size="sm" className="w-40" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Mọi trạng thái" options={Object.entries(LOT_STATUS).map(([v, s]) => ({ value: v, label: s.label }))} />
        <Select size="sm" className="w-40" value={cat} onChange={(e) => setCat(e.target.value)} placeholder="Mọi danh mục" options={categories.map((c) => ({ value: c.id, label: c.name }))} />
      </FilterBar>
      <Table
        dense
        rows={rows}
        empty={<EmptyState icon={Boxes} title="Không có lô phù hợp" description="Thử bỏ bớt bộ lọc." />}
        columns={[
          { key: 'lot', header: 'Lô', render: (l) => <LotChip lot={l} showExpiry={false} to={`/app/trace?q=${l.id}`} /> },
          { key: 'product', header: 'Sản phẩm', render: (l) => <span className="flex items-center gap-2"><ProductThumb product={l.product} size="sm" />{l.product.name}</span> },
          { key: 'storage', header: 'Bảo quản', render: (l) => <StorageTag storage={l.storage} /> },
          { key: 'qty', header: 'Tồn', align: 'right', render: qtyOf },
          { key: 'avail', header: 'Khả dụng', align: 'right', render: availOf },
          { key: 'expiry', header: 'HSD', render: (l) => <span className="flex items-center gap-2"><span className="num text-xs">{date(l.expiry)}</span><ExpiryTag expiry={l.expiry} /></span> },
          { key: 'value', header: 'Giá trị (giá vốn)', align: 'right', render: (l) => <Can perm="cost.view" mode="mask"><Money value={l.value} /></Can> },
          { key: 'status', header: 'Trạng thái', render: (l) => <LotStatusBadge status={l.status} /> },
        ]}
      />
    </>
  )
}

function NearExpiryTab() {
  const rows = inventoryLots.filter((l) => daysLeft(l.expiry) <= 2 && !['recalled'].includes(l.status)).sort((a, b) => a.expiry.localeCompare(b.expiry))
  return (
    <Table
      dense
      rows={rows}
      empty={<EmptyState icon={Clock} title="Không có lô gần hết hạn" />}
      columns={[
        { key: 'lot', header: 'Lô', render: (l) => <LotChip lot={l} /> },
        { key: 'product', header: 'Sản phẩm', render: (l) => l.product.name },
        { key: 'loc', header: 'Vị trí', render: (l) => <span className="text-ink-muted">{l.location}</span> },
        { key: 'avail', header: 'Còn bán được', align: 'right', render: availOf },
        { key: 'left', header: 'Còn lại', render: (l) => <ExpiryTag expiry={l.expiry} /> },
        { key: 'value', header: 'Giá trị rủi ro', align: 'right', render: (l) => <Can perm="cost.view" mode="mask"><Money value={l.value} /></Can> },
        {
          key: 'act',
          header: 'Gợi ý',
          render: (l) => (
            <span className="text-xs text-ink-muted">
              {daysLeft(l.expiry) < 0 ? 'Lập phiếu hủy' : l.status === 'locked' ? 'Chờ kiểm tra — không bán' : 'Ưu tiên bán / khuyến mãi cuối ngày'}
            </span>
          ),
        },
      ]}
    />
  )
}

export default function InventoryReport() {
  const f = useReportFilters('7d')
  const { can } = useSession()
  const [tab, setTab] = useState('lots')
  const k = f.days / 7
  const totalValue = inventoryLots.filter((l) => !['expired', 'recalled'].includes(l.status)).reduce((s, l) => s + l.value, 0)
  const nearCount = inventoryLots.filter((l) => l.status === 'near_expiry' || (daysLeft(l.expiry) <= 1 && daysLeft(l.expiry) >= 0)).length
  const wasteRows = WASTE_BY_REASON.map((w) => ({ ...w, value: Math.round(w.value * k), kg: Math.round(w.kg * k * 10) / 10 }))
  const wasteTotal = wasteRows.reduce((s, w) => s + w.value, 0)
  const avgYield = YIELD.reduce((s, y) => s + y.output, 0) / YIELD.reduce((s, y) => s + y.input, 0)

  return (
    <>
      <PageHeader
        title="Tồn kho & hao hụt"
        breadcrumbs={[{ label: 'Báo cáo' }, { label: 'Tồn kho & hao hụt' }]}
        subtitle="Tồn theo lô, hàng gần hết hạn, giá trị hao hụt/hủy và hiệu suất sau sơ chế."
        actions={
          <ExportButton
            report="Báo cáo tồn kho & hao hụt"
            rangeLabel={f.label}
            sections={[
              { id: 'lots', label: 'Tồn theo lô' },
              { id: 'near', label: 'Hàng gần hết hạn' },
              { id: 'waste', label: 'Hao hụt & hủy' },
              { id: 'yield', label: 'Hiệu suất sơ chế' },
              { id: 'value', label: 'Giá trị tồn theo giá vốn', perm: 'cost.view' },
            ]}
          />
        }
      />
      <ReportFilterBar f={f} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Giá trị tồn (giá vốn)" value={can('cost.view') ? `${vndShort(totalValue)} ₫` : <Can perm="cost.view" mode="mask" />} hint={`${inventoryLots.length} lô đang theo dõi`} icon={Boxes} tone="info" />
        <StatCard label="Lô gần hết hạn (≤ 24h)" value={nearCount} hint="Cần bán trước theo FEFO" icon={Clock} tone="warning" />
        <StatCard label="Hao hụt & hủy" value={money(wasteTotal)} delta={-8.5} invert hint={`${number(wasteRows.reduce((s, w) => s + w.kg, 0), 1)} kg`} icon={Trash2} tone="danger" />
        <StatCard label="Hiệu suất sơ chế TB" value={`${number(avgYield * 100, 1)}%`} delta={0.6} hint="Thành phẩm / nguyên liệu" icon={Factory} tone="fresh" />
      </div>

      <Card padded={false} className="mb-6">
        <Tabs
          className="px-5 pt-2"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'lots', label: 'Tồn theo lô', count: inventoryLots.length },
            { id: 'near', label: 'Gần hết hạn', count: nearCount },
          ]}
        />
        <div className="-mt-px border-t border-line">{tab === 'lots' ? <LotsTab /> : <NearExpiryTab />}</div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader title="Hao hụt & hủy theo nguyên nhân" subtitle={`Giá trị theo giá vốn · ${f.label}`} />
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wasteRows} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 12 }} barCategoryGap="30%">
                <CartesianGrid stroke={C.grid} horizontal={false} />
                <XAxis type="number" {...xAxis} tickFormatter={vndShort} label={{ value: 'Giá trị (₫)', position: 'insideBottom', offset: -8, style: { fontSize: 11, fill: '#A8A29E' } }} />
                <YAxis type="category" dataKey="reason" {...axis} width={124} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F5F5F4' }} />
                <Bar dataKey="value" name="Giá trị" radius={[0, 3, 3, 0]}>
                  {wasteRows.map((w) => <Cell key={w.reason} fill={w.reason === 'Hao hụt sơ chế' ? C.warning : w.reason === 'Thu hồi' || w.reason === 'Hết hạn' ? C.primary : C.neutral} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <LegendRow className="mt-2" items={[{ label: 'Hủy (hết hạn / thu hồi)', color: C.primary }, { label: 'Hao hụt sơ chế', color: C.warning }, { label: 'Khác', color: C.neutral }]} />
        </Card>
        <Card>
          <CardHeader title="Hiệu suất sau sơ chế" subtitle="Tỷ lệ thành phẩm so với định mức" actions={<Link to="/app/processing" className="text-xs text-info">Phiếu sơ chế</Link>} />
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={YIELD} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} barCategoryGap="32%">
                <CartesianGrid {...grid} />
                <XAxis dataKey="name" {...xAxis} interval={0} tick={{ fontSize: 10, fill: C.ink }} />
                <YAxis {...axis} width={44} domain={[60, 100]} tickFormatter={(v) => `${v}%`} label={yLabel('Hiệu suất')} />
                <Tooltip content={<ChartTooltip format="pct" />} cursor={{ fill: '#F5F5F4' }} />
                <Bar dataKey="yield" name="Thực tế" radius={[3, 3, 0, 0]}>
                  {YIELD.map((y) => <Cell key={y.productId} fill={y.yield >= y.norm ? C.fresh : C.warning} />)}
                </Bar>
                <Bar dataKey="norm" name="Định mức" fill="#E7E5E4" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <LegendRow className="mt-2" items={[{ label: 'Đạt định mức', color: C.fresh }, { label: 'Dưới định mức', color: C.warning }, { label: 'Định mức', color: '#D6D3D1' }]} />
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card padded={false}>
          <div className="px-5 py-4 border-b border-line">
            <h3 className="text-base font-semibold">Phiếu hủy & hao hụt gần đây</h3>
          </div>
          <Table
            dense
            rows={WASTE}
            columns={[
              { key: 'date', header: 'Ngày', render: (w) => <span className="num text-xs">{date(w.date)}</span> },
              { key: 'p', header: 'Sản phẩm / lô', render: (w) => <div><div>{w.product.name}</div><div className="num text-xs text-ink-subtle">{w.lotId}</div></div> },
              { key: 'reason', header: 'Lý do', render: (w) => <span className="text-xs">{w.reason}</span> },
              { key: 'qty', header: 'Lượng', align: 'right', render: (w) => <Weight grams={w.qty} /> },
              { key: 'value', header: 'Giá trị', align: 'right', render: (w) => <Can perm="cost.view" mode="mask"><Money value={w.value} /></Can> },
              { key: 'by', header: 'Người lập', render: (w) => <Avatar name={w.staff?.name} size="sm" /> },
            ]}
          />
        </Card>
        <Card padded={false}>
          <div className="px-5 py-4 border-b border-line">
            <h3 className="text-base font-semibold">Chi tiết hiệu suất theo sản phẩm</h3>
          </div>
          <Table
            dense
            rows={YIELD}
            rowKey="productId"
            columns={[
              { key: 'name', header: 'Sản phẩm', render: (y) => <span className="flex items-center gap-2"><ProductThumb product={y.product} size="sm" />{y.name}</span> },
              { key: 'in', header: 'Nguyên liệu', align: 'right', render: (y) => <Weight grams={y.input} /> },
              { key: 'out', header: 'Thành phẩm', align: 'right', render: (y) => <Weight grams={y.output} /> },
              { key: 'loss', header: 'Hao hụt', align: 'right', render: (y) => <Weight grams={y.input - y.output} className="text-ink-muted" /> },
              { key: 'yield', header: 'Hiệu suất', align: 'right', render: (y) => <span className={`num font-semibold ${y.yield >= y.norm ? 'text-fresh' : 'text-warning'}`}>{number(y.yield, 1)}%</span> },
              { key: 'norm', header: 'Định mức', align: 'right', render: (y) => <span className="num text-ink-muted">{y.norm}%</span> },
            ]}
          />
        </Card>
      </div>
    </>
  )
}
