import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Ban, Boxes, ClipboardCheck, Factory, Printer, Snowflake, TrendingDown, Wallet } from 'lucide-react'
import {
  Alert, Badge, Button, Can, Card, Drawer, EmptyState, ExpiryTag, FilterBar, KeyValue, LotChip, LotStatusBadge, Money, PageHeader, Progress, Select, StatCard,
  StorageTag, Table, Tabs, useToast,
} from '@/components/ui'
import { date, daysLeft, money, number } from '@/lib/format'
import { LOT_STATUS, productOf, supplierOf } from '@/mocks/data'
import { useSession } from '@/lib/session'
import { BLOCKED, BLOCK_REASON, LOCATIONS, STORAGE_OPTIONS, allLots, available, isCountLot, valueOf } from '../mocks'
import { LotGenealogy, ProductCell, Qty, SellableCell } from '../components/shared'

const LOW_STOCK = { weight: 3000, count: 5 }

export default function Inventory() {
  const navigate = useNavigate()
  const toast = useToast()
  const { store } = useSession()
  const [view, setView] = useState('lot')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [storage, setStorage] = useState('')
  const [location, setLocation] = useState('')
  const [hideEmpty, setHideEmpty] = useState(true)
  const [openLot, setOpenLot] = useState(null)

  const lots = allLots
  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase()
    return lots
      .filter((l) => !hideEmpty || l.qty > 0)
      .filter((l) => !s || l.id.toLowerCase().includes(s) || l.supplierLot?.toLowerCase().includes(s) || productOf(l.productId)?.name.toLowerCase().includes(s))
      .filter((l) => !status || (status === 'blocked' ? BLOCKED.includes(l.status) : l.status === status))
      .filter((l) => !storage || l.storage === storage)
      .filter((l) => !location || l.location === location)
      .sort((a, b) => a.expiry.localeCompare(b.expiry))
  }, [lots, search, status, storage, location, hideEmpty])

  const kpi = useMemo(() => {
    const live = lots.filter((l) => l.qty > 0)
    return {
      value: live.filter((l) => !BLOCKED.includes(l.status)).reduce((s, l) => s + valueOf(l), 0),
      active: live.filter((l) => !BLOCKED.includes(l.status)).length,
      near: live.filter((l) => !BLOCKED.includes(l.status) && daysLeft(l.expiry) <= 1).length,
      blocked: live.filter((l) => BLOCKED.includes(l.status)).length,
      blockedValue: live.filter((l) => BLOCKED.includes(l.status)).reduce((s, l) => s + valueOf(l), 0),
    }
  }, [lots])

  const byProduct = useMemo(() => {
    const map = new Map()
    filtered.forEach((l) => {
      const row = map.get(l.productId) ?? { id: l.productId, lots: [], qty: 0, reserved: 0, avail: 0, blockedQty: 0, count: isCountLot(l) }
      row.lots.push(l)
      row.qty += l.qty
      row.reserved += l.reserved
      row.avail += available(l)
      if (BLOCKED.includes(l.status)) row.blockedQty += l.qty
      map.set(l.productId, row)
    })
    return [...map.values()].map((r) => {
      const sellable = r.lots.filter((l) => !BLOCKED.includes(l.status)).sort((a, b) => a.expiry.localeCompare(b.expiry))
      const low = r.avail < (r.count ? LOW_STOCK.count : LOW_STOCK.weight)
      return { ...r, fefo: sellable[0], low }
    })
  }, [filtered])

  const lowCount = byProduct.filter((r) => r.low).length

  const lotColumns = [
    { key: 'product', header: 'Sản phẩm', render: (l) => <ProductCell productId={l.productId} /> },
    { key: 'lot', header: 'Mã lô', render: (l) => <LotChip lot={l} showExpiry={false} /> },
    {
      key: 'supplier',
      header: 'NCC / nguồn',
      render: (l) =>
        l.supplierId ? (
          <span className="text-xs">{supplierOf(l.supplierId)?.name}</span>
        ) : (
          <Badge tone="primary" icon={Factory}>Sơ chế nội bộ</Badge>
        ),
    },
    { key: 'receivedAt', header: 'Ngày nhập', render: (l) => <span className="num text-xs">{date(l.receivedAt)}</span> },
    {
      key: 'expiry',
      header: 'HSD',
      render: (l) => (
        <div className="flex flex-col items-start gap-1">
          <span className="num text-xs">{date(l.expiry)}</span>
          <ExpiryTag expiry={l.expiry} />
        </div>
      ),
    },
    { key: 'qty', header: 'Tồn thực tế', align: 'right', render: (l) => <Qty lot={l} value={l.qty} /> },
    { key: 'reserved', header: 'Đã giữ', align: 'right', render: (l) => (l.reserved ? <Qty lot={l} value={l.reserved} className="text-ink-muted" /> : <span className="text-ink-subtle">—</span>) },
    { key: 'avail', header: 'Có thể bán', align: 'right', render: (l) => <SellableCell lot={l} /> },
    { key: 'location', header: 'Vị trí', render: (l) => <span className="text-xs whitespace-nowrap">{l.location}</span> },
    { key: 'storage', header: 'Bảo quản', render: (l) => <StorageTag storage={l.storage} /> },
    { key: 'status', header: 'Trạng thái', render: (l) => <LotStatusBadge status={l.status} /> },
  ]

  const productColumns = [
    { key: 'product', header: 'Sản phẩm', render: (r) => <ProductCell productId={r.id} /> },
    { key: 'lots', header: 'Số lô', align: 'right', render: (r) => <span className="num">{r.lots.length}</span> },
    { key: 'qty', header: 'Tồn thực tế', align: 'right', render: (r) => <Qty lot={r.lots[0]} value={r.qty} /> },
    { key: 'reserved', header: 'Đã giữ', align: 'right', render: (r) => <Qty lot={r.lots[0]} value={r.reserved} className="text-ink-muted" /> },
    {
      key: 'blocked',
      header: 'Bị chặn',
      align: 'right',
      render: (r) => (r.blockedQty ? <Qty lot={r.lots[0]} value={r.blockedQty} className="text-danger" /> : <span className="text-ink-subtle">—</span>),
    },
    {
      key: 'avail',
      header: 'Có thể bán',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-2">
          {r.low && <Badge tone="warning">Tồn thấp</Badge>}
          <Qty lot={r.lots[0]} value={r.avail} strong />
        </div>
      ),
    },
    { key: 'fefo', header: 'Lô xuất tiếp (FEFO)', render: (r) => (r.fefo ? <LotChip lot={r.fefo} /> : <span className="text-xs text-danger">Không có lô bán được</span>) },
    {
      key: 'value',
      header: 'Giá trị tồn',
      align: 'right',
      render: (r) => (
        <Can perm="cost.view" mode="mask">
          <Money value={r.lots.reduce((s, l) => s + valueOf(l), 0)} />
        </Can>
      ),
    },
  ]

  const clear = () => {
    setSearch('')
    setStatus('')
    setStorage('')
    setLocation('')
  }
  const hasFilter = search || status || storage || location

  const emptyState = (
    <EmptyState
      icon={Boxes}
      title="Không có lô phù hợp bộ lọc"
      description="Thử bỏ bớt điều kiện lọc hoặc tìm theo mã lô khác."
      action={hasFilter && <Button variant="secondary" size="sm" onClick={clear}>Xóa bộ lọc</Button>}
    />
  )

  return (
    <div>
      <PageHeader
        title="Tồn kho theo lô"
        subtitle={`${store?.name} · cập nhật lúc 09:00 03/12/2026`}
        breadcrumbs={[{ label: 'Kho & lô' }, { label: 'Tồn kho theo lô' }]}
        actions={
          <>
            <Button variant="secondary" icon={ClipboardCheck} onClick={() => navigate('/app/stocktake')}>Kiểm kê</Button>
            <Button variant="secondary" icon={Printer} onClick={() => toast('Đã gửi lệnh in danh sách tồn kho')}>In báo cáo</Button>
            <Button icon={Factory} onClick={() => navigate('/app/processing/new')}>Ghi nhận sơ chế</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-5">
        <StatCard
          label="Giá trị tồn có thể bán"
          icon={Wallet}
          tone="primary"
          value={
            <Can perm="cost.view" mode="mask">
              {money(kpi.value)}
            </Can>
          }
          hint="theo giá vốn"
        />
        <StatCard label="Lô đang bán" icon={Boxes} tone="fresh" value={number(kpi.active)} hint={`trên ${LOCATIONS.length} vị trí`} />
        <StatCard label="Hết hạn trong ≤ 1 ngày" icon={AlertTriangle} tone="warning" value={number(kpi.near)} hint="ưu tiên xuất / sơ chế" />
        <StatCard
          label="Lô bị chặn bán"
          icon={Ban}
          tone="danger"
          value={number(kpi.blocked)}
          hint={
            <Can perm="cost.view" mode="mask">
              {money(kpi.blockedValue)}
            </Can>
          }
        />
        <StatCard label="Sản phẩm tồn thấp" icon={TrendingDown} tone="warning" value={number(lowCount)} hint="dưới ngưỡng 3 kg / 5 đv" />
      </div>

      <Alert tone="info" title="Xuất kho theo FEFO" className="mb-5">
        Danh sách sắp theo hạn sử dụng tăng dần. POS và đóng gói đơn đặt tự gợi ý lô hết hạn trước; lô hết hạn, bị khóa, thu hồi hoặc cách ly bị chặn bán.
      </Alert>

      <Card padded={false}>
        <div className="px-4 pt-3">
          <Tabs
            value={view}
            onChange={setView}
            tabs={[
              { id: 'lot', label: 'Theo lô', count: filtered.length },
              { id: 'product', label: 'Theo sản phẩm', count: byProduct.length },
            ]}
          />
        </div>
        <FilterBar
          search={search}
          onSearch={setSearch}
          placeholder="Tìm mã lô, mã lô NCC, sản phẩm…"
          actions={
            <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
              <input type="checkbox" className="size-4 accent-primary" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} />
              Ẩn lô đã hết tồn
            </label>
          }
        >
          <Select
            size="sm"
            className="w-44"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            placeholder="Tất cả trạng thái"
            options={[{ value: 'blocked', label: 'Bị chặn bán (tất cả)' }, ...Object.entries(LOT_STATUS).map(([value, s]) => ({ value, label: s.label }))]}
          />
          <Select size="sm" className="w-36" value={storage} onChange={(e) => setStorage(e.target.value)} placeholder="Mọi kiểu bảo quản" options={STORAGE_OPTIONS} />
          <Select size="sm" className="w-40" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Mọi vị trí" options={LOCATIONS} />
          {hasFilter && (
            <Button variant="ghost" size="sm" onClick={clear}>
              Xóa lọc
            </Button>
          )}
        </FilterBar>
        {view === 'lot' ? (
          <Table
            columns={lotColumns}
            rows={filtered}
            onRowClick={setOpenLot}
            rowClassName={(l) => clsx(BLOCKED.includes(l.status) && 'bg-danger-soft/30')}
            empty={emptyState}
          />
        ) : (
          <Table
            columns={productColumns}
            rows={byProduct}
            onRowClick={(r) => {
              setSearch(productOf(r.id)?.name ?? '')
              setView('lot')
            }}
            rowClassName={(r) => clsx(r.low && 'bg-warning-soft/40')}
            empty={emptyState}
          />
        )}
        <div className="flex flex-wrap items-center gap-4 px-4 py-3 border-t border-line text-xs text-ink-muted">
          <span>{view === 'lot' ? `${filtered.length} lô` : `${byProduct.length} sản phẩm`}</span>
          <span className="inline-flex items-center gap-1.5"><Snowflake className="size-3.5 text-cold" /> Hàng đông lạnh tính theo khay/gói</span>
          <span className="ml-auto">Bấm một dòng để {view === 'lot' ? 'xem nhanh lô & phả hệ' : 'xem các lô của sản phẩm'}</span>
        </div>
      </Card>

      <LotDrawer lot={openLot} onClose={() => setOpenLot(null)} />
    </div>
  )
}

function LotDrawer({ lot, onClose }) {
  const navigate = useNavigate()
  const toast = useToast()
  if (!lot) return null
  const p = productOf(lot.productId)
  const blocked = BLOCKED.includes(lot.status)
  const avail = available(lot)
  return (
    <Drawer
      open={!!lot}
      onClose={onClose}
      title={p?.name}
      subtitle={
        <span className="inline-flex items-center gap-2 mt-1">
          <LotChip lot={lot} />
          <LotStatusBadge status={lot.status} />
        </span>
      }
      footer={
        <>
          <Button variant="secondary" icon={Printer} onClick={() => toast(`Đã gửi lệnh in tem lô ${lot.id}`)}>In tem</Button>
          <Button onClick={() => navigate(`/app/lots/${lot.id}`)}>Xem chi tiết lô</Button>
        </>
      }
    >
      {blocked && (
        <Alert tone="danger" title={BLOCK_REASON[lot.status]} className="mb-4">
          {lot.lockReason ?? 'Lô bị chặn bán trên POS và đơn đặt cho tới khi được xử lý.'}
        </Alert>
      )}
      <div className="grid grid-cols-3 gap-3 mb-4">
        {[
          ['Tồn thực tế', lot.qty],
          ['Đã giữ cho đơn', lot.reserved],
          ['Có thể bán', avail],
        ].map(([k, v], i) => (
          <div key={k} className={clsx('rounded-lg border p-3', i === 2 ? 'border-fresh/30 bg-fresh-soft' : 'border-line bg-surface-muted')}>
            <p className="text-xs text-ink-muted">{k}</p>
            <p className="text-lg mt-0.5">
              <Qty lot={lot} value={v} strong />
            </p>
          </div>
        ))}
      </div>
      {lot.qty > 0 && <Progress value={lot.reserved} max={lot.qty} tone="warning" className="mb-1" />}
      <p className="text-xs text-ink-subtle mb-5">{lot.qty ? `${number((lot.reserved / lot.qty) * 100, 0)}% tồn đã giữ cho đơn` : 'Lô đã hết tồn'}</p>

      <KeyValue
        cols={2}
        className="mb-6"
        items={[
          ['Nhà cung cấp', lot.supplierId ? supplierOf(lot.supplierId)?.name : 'Sơ chế nội bộ'],
          ['Mã lô NCC', lot.supplierLot && <span className="num">{lot.supplierLot}</span>],
          ['Ngày nhập', <span className="num">{date(lot.receivedAt)}</span>],
          ['Ngày SX / giết mổ', <span className="num">{date(lot.producedAt)}</span>],
          ['Hạn sử dụng', <span className="inline-flex items-center gap-2"><span className="num">{date(lot.expiry)}</span><ExpiryTag expiry={lot.expiry} /></span>],
          ['Vị trí', lot.location],
          ['Bảo quản', <StorageTag storage={lot.storage} />],
          ['Giá trị tồn', <Can perm="cost.view" mode="mask"><Money value={valueOf(lot)} /></Can>],
        ]}
      />
      <h3 className="text-sm font-semibold mb-3">Phả hệ lô</h3>
      <LotGenealogy lot={lot} />
    </Drawer>
  )
}
