import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Factory, Gauge, Percent, Plus, Scale } from 'lucide-react'
import {
  Alert, Badge, Button, Card, Drawer, EmptyState, FilterBar, KeyValue, LotChip, PageHeader, Select, StatCard, Table, Weight,
} from '@/components/ui'
import { dateTime, number } from '@/lib/format'
import { productOf, staffOf } from '@/mocks/data'
import { batchTotals, findLot, processingBatches } from '../mocks'
import { ProductCell } from '../components/shared'

const LOSS_LIMIT = 8

export default function ProcessingList() {
  const navigate = useNavigate()
  const [batches] = useState(processingBatches)
  const [search, setSearch] = useState('')
  const [day, setDay] = useState('')
  const [open, setOpen] = useState(null)

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase()
    return batches
      .filter((b) => !day || b.createdAt.startsWith(day))
      .filter(
        (b) =>
          !s ||
          b.id.toLowerCase().includes(s) ||
          b.inputs.some((i) => i.lotId.toLowerCase().includes(s) || productOf(findLot(i.lotId)?.productId)?.name.toLowerCase().includes(s)) ||
          b.outputs.some((o) => o.lotId.toLowerCase().includes(s) || productOf(o.productId)?.name.toLowerCase().includes(s)),
      )
  }, [batches, search, day])

  const today = batches.filter((b) => b.createdAt.startsWith('2026-12-03'))
  const kpi = useMemo(() => {
    const t = today.map(batchTotals)
    const input = t.reduce((s, x) => s + x.input, 0)
    const output = t.reduce((s, x) => s + x.output, 0)
    const loss = t.reduce((s, x) => s + x.loss, 0)
    return { count: today.length, input, yieldPct: input ? (output / input) * 100 : 0, lossPct: input ? (loss / input) * 100 : 0 }
  }, [today])

  const columns = [
    {
      key: 'id',
      header: 'Mẻ sơ chế',
      render: (b) => (
        <div>
          <p className="num font-medium">{b.id}</p>
          <p className="num text-xs text-ink-subtle">{dateTime(b.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'inputs',
      header: 'Lô đầu vào',
      render: (b) => (
        <div className="flex flex-col gap-1 items-start">
          {b.inputs.map((i) => (
            <span key={i.lotId} className="inline-flex items-center gap-1.5">
              <LotChip lot={findLot(i.lotId)} showExpiry={false} />
              <Weight grams={i.qty} className="text-xs text-ink-muted" />
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'outputs',
      header: 'Đầu ra',
      render: (b) =>
        b.outputs.length ? (
          <div className="flex flex-col gap-1">
            {b.outputs.map((o) => (
              <span key={o.lotId} className="text-xs">
                <span className="font-medium text-ink">{productOf(o.productId)?.name}</span> · <span className="num">{o.count ? `${o.count} đv` : ''}</span> <span className="num text-ink-subtle">{o.lotId}</span>
              </span>
            ))}
          </div>
        ) : (
          <span className="text-xs text-warning">Chưa ghi nhận đầu ra</span>
        ),
    },
    { key: 'in', header: 'Tổng vào', align: 'right', render: (b) => <Weight grams={batchTotals(b).input} /> },
    { key: 'out', header: 'Tổng ra', align: 'right', render: (b) => (b.outputs.length ? <Weight grams={batchTotals(b).output} /> : <span className="text-ink-subtle">—</span>) },
    { key: 'bp', header: 'Phụ phẩm', align: 'right', render: (b) => (batchTotals(b).byproduct ? <Weight grams={batchTotals(b).byproduct} className="text-ink-muted" /> : <span className="text-ink-subtle">—</span>) },
    {
      key: 'loss',
      header: 'Hao hụt',
      align: 'right',
      render: (b) => {
        if (!b.outputs.length) return <span className="text-ink-subtle">—</span>
        const t = batchTotals(b)
        return (
          <div className="flex flex-col items-end">
            <Weight grams={t.loss} />
            <span className={clsx('num text-xs', t.lossPct > LOSS_LIMIT ? 'text-warning font-semibold' : 'text-ink-subtle')}>{number(t.lossPct, 1)}%</span>
          </div>
        )
      },
    },
    { key: 'yield', header: 'Hiệu suất', align: 'right', render: (b) => (b.outputs.length ? <span className="num font-medium">{number(batchTotals(b).yieldPct, 1)}%</span> : <span className="text-ink-subtle">—</span>) },
    { key: 'staff', header: 'Người làm', render: (b) => <span className="text-xs whitespace-nowrap">{staffOf(b.staffId)?.name}</span> },
  ]

  return (
    <div>
      <PageHeader
        title="Sơ chế / phân cắt"
        subtitle="Ghi nhận lô thịt đầu vào → sản phẩm/lô đầu ra, phụ phẩm và hao hụt. Lưu liên kết lô cha–con để truy xuất."
        breadcrumbs={[{ label: 'Kho & lô' }, { label: 'Sơ chế / phân cắt' }]}
        actions={<Button icon={Plus} onClick={() => navigate('/app/processing/new')}>Ghi nhận sơ chế</Button>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Mẻ sơ chế hôm nay" icon={Factory} tone="primary" value={number(kpi.count)} hint="đã ghi nhận" />
        <StatCard label="Thịt đưa vào sơ chế" icon={Scale} value={<Weight grams={kpi.input} />} hint="hôm nay" />
        <StatCard label="Hiệu suất bình quân" icon={Gauge} tone="fresh" value={`${number(kpi.yieldPct, 1)}%`} hint="đầu ra / đầu vào" />
        <StatCard label="Hao hụt bình quân" icon={Percent} tone={kpi.lossPct > LOSS_LIMIT ? 'danger' : 'warning'} value={`${number(kpi.lossPct, 1)}%`} hint={`định mức ≤ ${LOSS_LIMIT}%`} />
      </div>

      <Card padded={false}>
        <FilterBar search={search} onSearch={setSearch} placeholder="Tìm mã mẻ, mã lô, sản phẩm…">
          <Select size="sm" className="w-40" value={day} onChange={(e) => setDay(e.target.value)} placeholder="Mọi ngày" options={[{ value: '2026-12-03', label: 'Hôm nay 03/12' }, { value: '2026-12-02', label: '02/12' }, { value: '2026-12-01', label: '01/12' }]} />
        </FilterBar>
        <Table
          columns={columns}
          rows={rows}
          onRowClick={setOpen}
          empty={
            <EmptyState
              icon={Factory}
              title="Chưa có mẻ sơ chế phù hợp"
              description="Ghi nhận sơ chế để lưu lô đầu vào và lô đầu ra."
              action={<Button size="sm" icon={Plus} onClick={() => navigate('/app/processing/new')}>Ghi nhận sơ chế</Button>}
            />
          }
        />
      </Card>

      <BatchDrawer key={open?.id} batch={open} onClose={() => setOpen(null)} />
    </div>
  )
}

function BatchDrawer({ batch, onClose }) {
  if (!batch) return null
  const t = batchTotals(batch)
  return (
    <Drawer
      open
      onClose={onClose}
      title={`Mẻ ${batch.id}`}
      subtitle={
        <span className="inline-flex items-center gap-2 mt-1">
          {dateTime(batch.createdAt)} · {staffOf(batch.staffId)?.name}
        </span>
      }
      footer={<Button variant="secondary" onClick={onClose}>Đóng</Button>}
    >
      {batch.note && <p className="text-sm text-ink-muted mb-4">“{batch.note}”</p>}
      <h3 className="text-sm font-semibold mb-2">Lô đầu vào ({batch.inputs.length})</h3>
      <div className="space-y-2 mb-5">
        {batch.inputs.map((i) => {
          const lot = findLot(i.lotId)
          return (
            <div key={i.lotId} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
              <ProductCell productId={lot?.productId} sub={<LotChip lot={lot} to={`/app/lots/${i.lotId}`} />} />
              <Weight grams={i.qty} className="font-semibold" />
            </div>
          )
        })}
      </div>
      {batch.outputs.length > 0 && (
        <>
          <h3 className="text-sm font-semibold mb-2">Lô đầu ra</h3>
          <div className="space-y-2 mb-5">
            {batch.outputs.map((o) => {
              const lot = findLot(o.lotId)
              return (
                <div key={o.lotId} className="flex items-center justify-between gap-3 rounded-lg border border-fresh/30 bg-fresh-soft/50 px-3 py-2">
                  <ProductCell productId={o.productId} sub={lot ? <LotChip lot={lot} to={`/app/lots/${o.lotId}`} /> : <span className="num">{o.lotId}</span>} />
                  <div className="text-right">
                    {o.count && <p className="num text-xs text-ink-muted">{o.count} đơn vị</p>}
                    <Weight grams={o.weight} className="font-semibold" />
                  </div>
                </div>
              )
            })}
          </div>
          {batch.byproducts.length > 0 && (
            <>
              <h3 className="text-sm font-semibold mb-2">Phụ phẩm</h3>
              <ul className="text-sm mb-5 space-y-1">
                {batch.byproducts.map((b) => (
                  <li key={b.name} className="flex justify-between">
                    <span>
                      {b.name} <Badge className="ml-1">{b.handling}</Badge>
                    </span>
                    <Weight grams={b.weight} />
                  </li>
                ))}
              </ul>
            </>
          )}
          <KeyValue
            cols={3}
            items={[
              ['Tổng vào', <Weight grams={t.input} />],
              ['Hao hụt', <span className={clsx('num', t.lossPct > LOSS_LIMIT && 'text-warning font-semibold')}>{number(t.lossPct, 1)}%</span>],
              ['Hiệu suất', <span className="num font-semibold">{number(t.yieldPct, 1)}%</span>],
            ]}
          />
          {t.lossPct > LOSS_LIMIT && (
            <Alert tone="warning" title="Hao hụt vượt định mức" className="mt-4">
              Hao hụt {number(t.lossPct, 1)}% &gt; {LOSS_LIMIT}%. Chủ tiệm cần xem lại quy trình cắt.
            </Alert>
          )}
        </>
      )}
    </Drawer>
  )
}
