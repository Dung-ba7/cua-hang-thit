import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { BadgePercent, Ban, Boxes, CalendarClock, Layers, PackagePlus, PackageX, SlidersHorizontal, Soup, Trash2, TrendingDown } from 'lucide-react'
import {
  Alert, Badge, Button, Card, ConfirmDialog, EmptyState, Field, FilterBar, Input, Modal, Money, PageHeader, ProductThumb, ReasonModal, Select, StatCard, StatusBadge,
  StorageTag, Table, Tabs, Textarea, unitLabel, useToast,
} from '@/components/ui'
import { daysLeft, todayIso } from '@/lib/clock'
import { date, dateTime, number } from '@/lib/format'
import { useSession } from '@/lib/session'
import { categories, comboAvailable, dealPrice, productOf, products } from '@/mocks/data'
import { ADJUST_REASONS, LOW_STOCK, MOVE_TYPES, UNIT_NAMES } from '../mocks'
import {
  BATCH_STATUS, EXPIRE_REASONS, STOCK_LEVEL, addStock, adjustBatch, defaultExpiry, discardAllExpired, discardBatch, expiryText,
  formatStock, ruleSourceOf, setBatchNoDiscount, stockLevel, storageTypeOf, tiersFor, useBatches, useStock, useStockMovements, useStockSummary,
  useStorageTypes,
} from '../store'

// Hàng có tồn riêng (cắt + đóng sẵn); combo tính từ tồn giá thường của thành phần
const stocked = products.filter((p) => p.type !== 'combo')
const combos = products.filter((p) => p.type === 'combo')
const stockCategories = categories.filter((c) => stocked.some((p) => p.category === c.id))
const TAB_IDS = ['stock', 'expiry', 'combo', 'history']
const EMPTY_SUMMARY = { regular: 0, deal: 0, expired: 0, total: 0, nearestExpiry: null, deals: [] }

/** Ngày 'YYYY-MM-DD' → "04/12/2026" (giữa ngày để không lệch múi giờ) */
const day = (iso) => (iso ? date(`${iso}T12:00:00`) : '—')
/** Lần nhập cần chú ý: đang giá tốt, đã tắt giảm hoặc hết hạn */
const needsAttention = (b) => b.status.kind !== 'regular' || b.status.paused
/** Kiểu bảo quản "Hàng mát" (0–4°C) → "hàng mát (0–4°C)" */
const storageText = (storage) => {
  const t = storageTypeOf(storage)
  if (!t) return 'chưa rõ kiểu bảo quản'
  const s = t.temp ? `${t.name} (${t.temp})` : t.name
  return s[0].toLowerCase() + s.slice(1)
}
const levelTone = (level) => clsx(level === 'out' && 'text-danger', level === 'low' && 'text-warning')

/** Mô tả quy tắc giá tốt đang áp cho sản phẩm */
function ruleText(product) {
  const source = ruleSourceOf(product.id)
  const tiers = tiersFor(product)
  if (source === 'none') return 'Không giảm giá cận hạn (đã tắt cho sản phẩm này)'
  const from = source === 'custom' ? 'theo quy tắc riêng của sản phẩm' : `theo quy tắc chung ${storageText(product.storage)}`
  if (!tiers.length) return `${from} — không giảm giá cận hạn`
  const list = [...tiers].reverse().map((t) => `còn ${t.days > 0 ? '≤' : ''}${t.days} ngày giảm ${t.pct}%`)
  return `${from} — ${list.join(', ')}`
}

function ProductCell({ product, sub }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <ProductThumb product={product} size="sm" />
      <div className="min-w-0">
        <p className="font-medium text-ink truncate">{product?.name}</p>
        <p className="text-xs text-ink-subtle num">{sub ?? product?.sku}</p>
      </div>
    </div>
  )
}

/** Hạn sử dụng + "còn n ngày"; ≤1 ngày tô cảnh báo, hôm nay / quá hạn tô đỏ */
function ExpiryCell({ expiry, left = daysLeft(expiry) }) {
  if (!expiry) return <span className="text-ink-subtle">—</span>
  return (
    <div className="whitespace-nowrap">
      <p className="num">{day(expiry)}</p>
      <p className={clsx('text-xs', left <= 0 ? 'text-danger font-medium' : left <= 1 ? 'text-warning font-medium' : 'text-ink-subtle')}>{expiryText(left)}</p>
    </div>
  )
}

function BatchStatusBadge({ status }) {
  if (status.kind === 'deal') return <Badge tone="warning">Giá tốt −{status.pct}%</Badge>
  if (status.paused) return <Badge tone="neutral">Giá thường (đã tắt giảm)</Badge>
  return <StatusBadge map={BATCH_STATUS} value={status.kind} />
}

/** Thao tác trên một lần nhập: bật/tắt giảm giá, hủy hàng hết hạn, điều chỉnh (chỉ Chủ tiệm) */
function BatchActions({ batch, canAdjust, onAction, onToggleDiscount }) {
  const { kind, paused } = batch.status
  return (
    <div className="flex justify-end gap-1.5">
      {(kind === 'deal' || paused) && (
        <Button size="xs" variant="ghost" icon={paused ? BadgePercent : Ban} onClick={() => onToggleDiscount(batch)}>
          {paused ? 'Bật giảm giá' : 'Tắt giảm giá'}
        </Button>
      )}
      {kind === 'expired' && (
        <Button size="xs" variant="danger" icon={Trash2} onClick={() => onAction({ type: 'discard', batchId: batch.id })}>
          Hủy hàng
        </Button>
      )}
      <Button
        size="xs"
        variant="ghost"
        icon={SlidersHorizontal}
        disabled={!canAdjust}
        title={canAdjust ? undefined : 'Chỉ Chủ tiệm được điều chỉnh tồn'}
        onClick={() => onAction({ type: 'adjust', batchId: batch.id })}
      >
        Điều chỉnh
      </Button>
    </div>
  )
}

export default function Inventory() {
  const toast = useToast()
  const { can, user } = useSession()
  const canAdjust = can('stock.adjust')
  const stock = useStock()
  const summary = useStockSummary()
  const storageTypes = useStorageTypes()
  const batches = useBatches()
  const movements = useStockMovements()
  const [params, setParams] = useSearchParams()
  const tab = TAB_IDS.includes(params.get('tab')) ? params.get('tab') : 'stock'
  const setTab = (id) => setParams(id === 'stock' ? {} : { tab: id }, { replace: true })
  const [search, setSearch] = useState('')
  const [cat, setCat] = useState('')
  const [modal, setModal] = useState(null) // { type: 'add' | 'batches', productId }
  const [action, setAction] = useState(null) // { type: 'adjust' | 'discard', batchId } | { type: 'discardAll' }

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase()
    return stocked
      .filter((p) => !cat || p.category === cat)
      .filter((p) => !s || `${p.name} ${p.sku}`.toLowerCase().includes(s))
      .map((p) => {
        const sum = summary[p.id] ?? EMPTY_SUMMARY
        return { ...p, sum, level: stockLevel(p, sum.regular) }
      })
  }, [summary, search, cat])

  const attention = useMemo(() => batches.filter(needsAttention), [batches])

  const kpi = useMemo(() => {
    const levels = stocked.map((p) => stockLevel(p, summary[p.id]?.regular ?? 0))
    return {
      total: stocked.length,
      low: levels.filter((l) => l === 'low').length,
      out: levels.filter((l) => l === 'out').length,
      deal: batches.filter((b) => b.status.kind === 'deal').length,
      expired: batches.filter((b) => b.status.kind === 'expired').length,
    }
  }, [summary, batches])

  const comboRows = useMemo(
    () =>
      combos.map((p) => {
        const available = comboAvailable(p, stock)
        return { ...p, available, level: stockLevel(p, available) }
      }),
    [stock],
  )

  const clear = () => {
    setSearch('')
    setCat('')
  }

  const onToggleDiscount = (b) => {
    const off = !b.status.paused
    setBatchNoDiscount(b.id, off)
    toast(off ? `Đã tắt giảm giá lần nhập ${b.id} — bán giá thường` : `Đã bật lại giảm giá −${b.status.pct}% cho lần nhập ${b.id}`)
  }
  const batchActionProps = { canAdjust, onAction: setAction, onToggleDiscount }

  const stockColumns = [
    { key: 'product', header: 'Sản phẩm', render: (p) => <ProductCell product={p} /> },
    {
      key: 'storage',
      header: 'Bảo quản / ĐV',
      render: (p) => (
        <div className="space-y-1">
          <StorageTag storage={p.storage} type={storageTypes.find((t) => t.id === p.storage)} />
          <p className="text-xs text-ink-subtle whitespace-nowrap">{p.type === 'cut' ? 'Thịt cắt · kg' : `Đóng sẵn · ${UNIT_NAMES[p.unit]}`}</p>
        </div>
      ),
    },
    {
      key: 'regular',
      header: 'Giá thường',
      align: 'right',
      render: (p) => <span className={clsx('num font-semibold whitespace-nowrap', levelTone(p.level))}>{formatStock(p, p.sum.regular)}</span>,
    },
    {
      key: 'deal',
      header: 'Giá tốt',
      align: 'right',
      render: (p) =>
        p.sum.deal > 0 ? (
          <div className="flex flex-col items-end gap-1">
            <span className="num font-medium whitespace-nowrap">{formatStock(p, p.sum.deal)}</span>
            <span className="flex gap-1">
              {p.sum.deals.map((d) => (
                <Badge key={d.pct} tone="warning" dot={false}>
                  −{d.pct}%
                </Badge>
              ))}
            </span>
          </div>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: 'expired',
      header: 'Hết hạn',
      align: 'right',
      render: (p) =>
        p.sum.expired > 0 ? <span className="num font-medium text-danger whitespace-nowrap">{formatStock(p, p.sum.expired)}</span> : <span className="text-ink-subtle">—</span>,
    },
    { key: 'nearest', header: 'Hạn gần nhất', render: (p) => <ExpiryCell expiry={p.sum.nearestExpiry} /> },
    { key: 'level', header: 'Tình trạng', render: (p) => <StatusBadge map={STOCK_LEVEL} value={p.level} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1.5">
          <Button size="xs" variant="secondary" icon={PackagePlus} onClick={() => setModal({ type: 'add', productId: p.id })}>
            Nhập thêm
          </Button>
          <Button size="xs" variant="ghost" icon={Layers} onClick={() => setModal({ type: 'batches', productId: p.id })}>
            Lần nhập
          </Button>
        </div>
      ),
    },
  ]

  const expiryColumns = [
    { key: 'product', header: 'Sản phẩm', render: (b) => <ProductCell product={productOf(b.productId)} /> },
    { key: 'id', header: 'Mã lần nhập', render: (b) => <span className="num text-xs whitespace-nowrap">{b.id}</span> },
    { key: 'expiry', header: 'HSD', render: (b) => <ExpiryCell expiry={b.expiry} left={b.status.daysLeft} /> },
    {
      key: 'qty',
      header: 'Còn lại',
      align: 'right',
      render: (b) => (
        <span className={clsx('num font-semibold whitespace-nowrap', b.status.kind === 'expired' && 'text-danger')}>{formatStock(productOf(b.productId), b.qty)}</span>
      ),
    },
    { key: 'status', header: 'Tình trạng', render: (b) => <BatchStatusBadge status={b.status} /> },
    {
      key: 'price',
      header: 'Giá sau giảm',
      align: 'right',
      render: (b) => {
        const p = productOf(b.productId)
        if (b.status.kind === 'expired') return <span className="text-xs text-danger whitespace-nowrap">Không bán</span>
        if (b.status.kind !== 'deal') return <span className="text-xs text-ink-subtle whitespace-nowrap">Bán giá thường</span>
        return (
          <div className="whitespace-nowrap">
            <p>
              <Money value={dealPrice(p.price, b.status.pct)} strong />
              <span className="text-xs text-ink-subtle">{unitLabel(p.unit)}</span>
            </p>
            <p className="text-xs text-ink-subtle line-through num">
              <Money value={p.price} />
              {unitLabel(p.unit)}
            </p>
          </div>
        )
      },
    },
    { key: 'actions', header: '', align: 'right', render: (b) => <BatchActions batch={b} {...batchActionProps} /> },
  ]

  const comboColumns = [
    { key: 'product', header: 'Set / combo', render: (p) => <ProductCell product={p} /> },
    {
      key: 'components',
      header: 'Thành phần (cần / tồn giá thường)',
      render: (p) => (
        <ul className="space-y-0.5 text-xs">
          {p.components.map((c) => {
            const cp = productOf(c.productId)
            const need = c.grams ?? c.qty ?? 1
            const have = stock[c.productId] ?? 0
            const sets = Math.floor(have / need)
            return (
              <li key={c.productId} className={clsx('whitespace-nowrap', sets === p.available && 'font-medium', sets <= 0 && 'text-danger')}>
                {cp?.name ?? c.productId}: <span className="num">{formatStock(cp, need)}</span>
                <span className="text-ink-subtle"> / tồn </span>
                <span className="num">{formatStock(cp, have)}</span>
                <span className="text-ink-subtle num"> → {number(sets)} set</span>
              </li>
            )
          })}
          {p.extras && <li className="text-ink-subtle">Kèm: {p.extras} (không theo dõi tồn)</li>}
        </ul>
      ),
    },
    {
      key: 'available',
      header: 'Còn bán được',
      align: 'right',
      render: (p) => <span className={clsx('num font-semibold whitespace-nowrap', levelTone(p.level))}>{number(p.available)} set</span>,
    },
    { key: 'level', header: 'Tình trạng', render: (p) => <StatusBadge map={STOCK_LEVEL} value={p.level} /> },
  ]

  const historyColumns = [
    { key: 'at', header: 'Thời gian', render: (m) => <span className="num text-xs whitespace-nowrap">{dateTime(m.at)}</span> },
    { key: 'product', header: 'Sản phẩm', render: (m) => <span className="font-medium">{productOf(m.productId)?.name ?? m.productId}</span> },
    { key: 'type', header: 'Loại', render: (m) => <StatusBadge map={MOVE_TYPES} value={m.type} /> },
    {
      key: 'delta',
      header: 'Số lượng',
      align: 'right',
      render: (m) => (
        <span className={clsx('num font-semibold whitespace-nowrap', m.delta >= 0 ? 'text-fresh' : 'text-danger')}>
          {m.delta >= 0 ? '+' : '−'}
          {formatStock(productOf(m.productId), Math.abs(m.delta))}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Lý do / ghi chú',
      render: (m) => (
        <div className="space-y-0.5">
          <p className="text-xs text-ink-muted">{m.reason || '—'}</p>
          {(m.batchId || m.deal) && (
            <p className="flex items-center gap-1.5 text-[11px] text-ink-subtle">
              {m.batchId && <span className="num">Lần nhập {m.batchId}</span>}
              {m.deal && (
                <Badge tone="warning" dot={false} className="!text-[10px] !py-0">
                  Giá tốt −{m.deal}%
                </Badge>
              )}
            </p>
          )}
        </div>
      ),
    },
    { key: 'by', header: 'Người thực hiện', render: (m) => <span className="whitespace-nowrap">{m.by}</span> },
  ]

  const onAdd = (productId, qty, expiry, note) => {
    const p = productOf(productId)
    const id = addStock(productId, qty, { expiry, reason: note, by: user.name })
    toast(`Đã nhập ${formatStock(p, qty)} ${p.name} (lần nhập ${id}, HSD ${day(expiry)})`)
    setModal(null)
  }

  const actionBatch = action?.batchId ? batches.find((b) => b.id === action.batchId) : null

  const onAdjust = (batch, newQty, reason) => {
    const p = productOf(batch.productId)
    adjustBatch(batch.id, newQty, { reason, by: user.name })
    toast(`Đã điều chỉnh lần nhập ${batch.id} (${p.name}) về ${formatStock(p, newQty)}`)
    setAction(null)
  }

  const onDiscard = (batch, { reason, note }) => {
    const p = productOf(batch.productId)
    const full = reason === 'Khác' ? note.trim() : [reason, note.trim()].filter(Boolean).join(' — ')
    discardBatch(batch.id, { reason: full, by: user.name })
    toast(`Đã hủy ${formatStock(p, batch.qty)} ${p.name} (lần nhập ${batch.id})`)
    setAction(null)
  }

  const onDiscardAll = () => {
    const n = discardAllExpired({ by: user.name })
    toast(`Đã hủy ${number(n)} lần nhập hết hạn`)
    setAction(null)
  }

  const expiredBatches = attention.filter((b) => b.status.kind === 'expired')

  return (
    <div>
      <PageHeader
        title="Tồn kho"
        subtitle="Tồn theo từng lần nhập kèm hạn sử dụng; hàng cận hạn tự chuyển sang giá tốt, hàng hết hạn chỉ được hủy."
        breadcrumbs={[{ label: 'Bán hàng' }, { label: 'Tồn kho' }]}
        actions={
          <Button icon={PackagePlus} onClick={() => setModal({ type: 'add', productId: '' })}>
            Nhập thêm
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Số mặt hàng" icon={Boxes} tone="primary" value={number(kpi.total)} hint={`${stockCategories.length} danh mục · ${combos.length} set combo tính riêng`} />
        <StatCard label="Sắp hết" icon={TrendingDown} tone="warning" value={number(kpi.low)} hint={`giá thường dưới ${number(LOW_STOCK.kg / 1000)} kg / ${LOW_STOCK.count} đơn vị`} />
        <StatCard label="Hết hàng" icon={PackageX} tone="danger" value={number(kpi.out)} hint="hết hàng giá thường — cần nhập thêm" />
        <StatCard
          label="Cận hạn / hết hạn"
          icon={CalendarClock}
          tone={kpi.expired ? 'danger' : 'warning'}
          value={number(kpi.deal + kpi.expired)}
          hint={`${number(kpi.deal)} giá tốt · ${number(kpi.expired)} hết hạn`}
        />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-3">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'stock', label: 'Tồn theo sản phẩm', count: rows.length },
              { id: 'expiry', label: 'Cận hạn & hết hạn', count: attention.length },
              { id: 'combo', label: 'Set & combo', count: comboRows.length },
              { id: 'history', label: 'Lịch sử biến động', count: movements.length },
            ]}
          />
        </div>
        {tab === 'stock' ? (
          <>
            <FilterBar search={search} onSearch={setSearch} placeholder="Tìm tên sản phẩm, mã SKU…">
              <Select
                size="sm"
                className="w-44"
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                placeholder="Tất cả danh mục"
                options={stockCategories.map((c) => ({ value: c.id, label: `${c.icon} ${c.name}` }))}
              />
              {(search || cat) && (
                <Button variant="ghost" size="sm" onClick={clear}>
                  Xóa lọc
                </Button>
              )}
            </FilterBar>
            <Table
              columns={stockColumns}
              rows={rows}
              rowClassName={(p) => clsx(p.level === 'out' && 'bg-danger-soft/30', p.level === 'low' && 'bg-warning-soft/40')}
              empty={
                <EmptyState
                  icon={Boxes}
                  title="Không có sản phẩm phù hợp"
                  description="Thử đổi danh mục hoặc từ khóa tìm kiếm."
                  action={<Button variant="secondary" size="sm" onClick={clear}>Xóa bộ lọc</Button>}
                />
              }
            />
          </>
        ) : tab === 'expiry' ? (
          <>
            <div className="px-4 py-3 border-b border-line flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <p className="text-xs text-ink-muted max-w-3xl">
                Hàng giá tốt chỉ bán như mục riêng “Giá tốt” cho khách tự chọn; đơn giá thường và set / combo không lấy phần này. Nhân viên có thể tắt giảm giá cho
                từng lần nhập để bán giá thường. Hàng hết hạn không bán được, chỉ được hủy.
              </p>
              {expiredBatches.length > 0 && (
                <Button size="sm" variant="danger" icon={Trash2} className="shrink-0" onClick={() => setAction({ type: 'discardAll' })}>
                  Hủy tất cả hàng hết hạn
                </Button>
              )}
            </div>
            <Table
              columns={expiryColumns}
              rows={attention}
              rowClassName={(b) => clsx(b.status.kind === 'expired' && 'bg-danger-soft/30')}
              empty={<EmptyState icon={CalendarClock} title="Không có hàng cận hạn hay hết hạn" description="Mọi lần nhập còn hàng đều đang bán giá thường." />}
            />
          </>
        ) : tab === 'combo' ? (
          <>
            <p className="px-4 py-3 border-b border-line text-xs text-ink-muted">
              Set không có tồn riêng — tồn theo thành phần và chỉ tính phần giá thường (không lấy hàng giá tốt cận hạn hay hàng hết hạn). Số set còn bán được = số set
              nhỏ nhất mà từng thành phần đủ đáp ứng; nhập thêm thành phần ở tab “Tồn theo sản phẩm”.
            </p>
            <Table
              columns={comboColumns}
              rows={comboRows}
              rowClassName={(p) => clsx(p.level === 'out' && 'bg-danger-soft/30', p.level === 'low' && 'bg-warning-soft/40')}
              empty={<EmptyState icon={Soup} title="Chưa có set / combo" />}
            />
          </>
        ) : (
          <Table columns={historyColumns} rows={movements} empty={<EmptyState icon={Boxes} title="Chưa có biến động tồn kho" />} />
        )}
      </Card>

      {modal?.type === 'add' && <AddStockModal initialProductId={modal.productId} summary={summary} onClose={() => setModal(null)} onSave={onAdd} />}
      {modal?.type === 'batches' && (
        <BatchesModal
          product={productOf(modal.productId)}
          batches={batches.filter((b) => b.productId === modal.productId)}
          actionProps={batchActionProps}
          onAdd={() => setModal({ type: 'add', productId: modal.productId })}
          onClose={() => setModal(null)}
        />
      )}
      {action?.type === 'adjust' && actionBatch && <AdjustBatchModal batch={actionBatch} onClose={() => setAction(null)} onSave={onAdjust} />}
      {action?.type === 'discard' && actionBatch && (
        <ReasonModal
          open
          danger
          title="Hủy hàng hết hạn"
          description={`Hủy toàn bộ ${formatStock(productOf(actionBatch.productId), actionBatch.qty)} ${productOf(actionBatch.productId)?.name} còn lại của lần nhập ${actionBatch.id} (HSD ${day(actionBatch.expiry)}). Thao tác được ghi vào lịch sử biến động.`}
          reasons={EXPIRE_REASONS}
          confirmLabel="Hủy hàng"
          onClose={() => setAction(null)}
          onConfirm={(r) => onDiscard(actionBatch, r)}
        />
      )}
      {action?.type === 'discardAll' && (
        <ConfirmDialog
          open
          danger
          title="Hủy tất cả hàng hết hạn"
          description={`Hủy toàn bộ phần còn lại của ${number(expiredBatches.length)} lần nhập đã hết hạn (${expiredBatches
            .map((b) => `${productOf(b.productId)?.name} ${formatStock(productOf(b.productId), b.qty)}`)
            .join(', ')}). Lý do ghi nhận: quá hạn sử dụng.`}
          confirmLabel="Hủy tất cả"
          onClose={() => setAction(null)}
          onConfirm={onDiscardAll}
        />
      )}
    </div>
  )
}

/** Số nhập trong ô → đơn vị lưu (kg → gram, hàng đếm giữ nguyên số nguyên) */
const toStored = (product, value) => {
  if (value === '' || value == null) return NaN
  const n = Number(value)
  return product?.unit === 'kg' ? Math.round(n * 1000) : Number.isInteger(n) ? n : NaN
}

function QtyInput({ product, ...props }) {
  const weighed = product?.unit === 'kg'
  return <Input type="number" min="0" step={weighed ? '0.1' : '1'} suffix={weighed ? 'kg' : UNIT_NAMES[product?.unit]} className="num" {...props} />
}

function BatchesModal({ product, batches, actionProps, onAdd, onClose }) {
  const columns = [
    { key: 'id', header: 'Mã', render: (b) => <span className="num text-xs whitespace-nowrap">{b.id}</span> },
    { key: 'received', header: 'Ngày nhập', render: (b) => <span className="num text-xs whitespace-nowrap">{dateTime(b.receivedAt)}</span> },
    { key: 'expiry', header: 'HSD', render: (b) => <ExpiryCell expiry={b.expiry} left={b.status.daysLeft} /> },
    {
      key: 'qty',
      header: 'Còn lại / Nhập ban đầu',
      align: 'right',
      render: (b) => (
        <span className="num whitespace-nowrap">
          <span className={clsx('font-semibold', b.status.kind === 'expired' && 'text-danger')}>{formatStock(product, b.qty)}</span>
          <span className="text-ink-subtle"> / {formatStock(product, b.initial)}</span>
        </span>
      ),
    },
    { key: 'status', header: 'Tình trạng', render: (b) => <BatchStatusBadge status={b.status} /> },
    { key: 'actions', header: '', align: 'right', render: (b) => <BatchActions batch={b} {...actionProps} /> },
  ]
  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={`Lần nhập — ${product?.name}`}
      subtitle="Lần nhập còn hàng, hạn gần nhất trước. Đơn bán trừ lần nhập có hạn gần nhất trước."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button icon={PackagePlus} onClick={onAdd}>
            Nhập thêm
          </Button>
        </>
      }
    >
      <p className="text-xs text-ink-muted mb-3">
        <span className="font-medium text-ink">Quy tắc:</span> {ruleText(product)}.
      </p>
      <div className="border border-line rounded-lg overflow-hidden">
        <Table
          dense
          columns={columns}
          rows={batches}
          rowClassName={(b) => clsx(b.status.kind === 'expired' && 'bg-danger-soft/30')}
          empty={<EmptyState icon={Layers} title="Chưa có lần nhập còn hàng" description="Nhập thêm để tạo lần nhập mới kèm hạn sử dụng." />}
        />
      </div>
    </Modal>
  )
}

function AddStockModal({ initialProductId, summary, onClose, onSave }) {
  const today = todayIso()
  const [productId, setProductId] = useState(initialProductId)
  const [value, setValue] = useState('')
  const [expiry, setExpiry] = useState(() => (initialProductId ? defaultExpiry(productOf(initialProductId)) : ''))
  const [note, setNote] = useState('')
  const product = productOf(productId)
  const qty = toStored(product, value)
  const expiryError = expiry && expiry < today ? 'Hạn sử dụng phải từ hôm nay trở đi' : undefined
  const valid = product && qty > 0 && expiry && !expiryError
  const sum = summary[productId] ?? EMPTY_SUMMARY
  const left = expiry && !expiryError ? daysLeft(expiry) : null
  const tier = product && left != null ? tiersFor(product).find((t) => left <= t.days) : null
  const shelf = storageTypeOf(product?.storage)?.shelfLifeDays
  return (
    <Modal
      open
      onClose={onClose}
      title="Nhập thêm hàng"
      subtitle="Mỗi lần nhập được theo dõi riêng kèm hạn sử dụng."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button icon={PackagePlus} disabled={!valid} onClick={() => onSave(productId, qty, expiry, note.trim())}>
            Nhập kho
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Sản phẩm" required>
          <Select
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value)
              setValue('')
              setExpiry(e.target.value ? defaultExpiry(productOf(e.target.value)) : '')
            }}
            placeholder="Chọn sản phẩm"
            options={stocked.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` }))}
          />
        </Field>
        <Field
          label="Số lượng nhập"
          required
          hint={product ? `Tồn hiện tại: ${formatStock(product, sum.regular)} giá thường${sum.deal ? ` · ${formatStock(product, sum.deal)} giá tốt` : ''}` : undefined}
        >
          <QtyInput product={product} value={value} onChange={(e) => setValue(e.target.value)} disabled={!product} autoFocus={!!initialProductId} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Ngày nhập">
            <p className="h-10 flex items-center text-sm text-ink">
              Hôm nay <span className="num text-ink-muted ml-1.5">({day(today)})</span>
            </p>
          </Field>
          <Field
            label="Hạn sử dụng"
            required
            error={expiryError}
            hint={product ? `Gợi ý ${storageText(product.storage)}: ${number(shelf ?? 3)} ngày (đến ${day(defaultExpiry(product))})` : undefined}
          >
            <Input type="date" className="num" min={today} value={expiry} onChange={(e) => setExpiry(e.target.value)} disabled={!product} />
          </Field>
        </div>
        {tier && (
          <Alert tone="warning" title={`Hạn này đã tới mức giảm giá cận hạn −${tier.pct}%`}>
            Lần nhập sẽ được bán ngay dưới mục “Giá tốt” ({expiryText(left)}), không tính vào tồn giá thường. Kiểm tra lại hạn sử dụng nếu nhập nhầm.
          </Alert>
        )}
        <Field label="Ghi chú">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Nhập hàng sáng, trang trại Đồng Nai…" />
        </Field>
        {valid && (
          <p className="text-sm text-ink-muted">
            Tạo lần nhập mới <span className="num font-semibold text-ink">{formatStock(product, qty)}</span>, HSD{' '}
            <span className="num font-semibold text-ink">{day(expiry)}</span>
            {left != null && <> · {expiryText(left)}</>}.
          </p>
        )}
      </div>
    </Modal>
  )
}

function AdjustBatchModal({ batch, onClose, onSave }) {
  const product = productOf(batch.productId)
  const [value, setValue] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const newQty = toStored(product, value)
  const diff = newQty - batch.qty
  const fullReason = reason === 'Khác' ? note.trim() : [reason, note.trim()].filter(Boolean).join(' — ')
  const valid = newQty >= 0 && diff !== 0 && reason && fullReason
  return (
    <Modal
      open
      onClose={onClose}
      title="Điều chỉnh lần nhập"
      subtitle={`${product?.name} · ${batch.id} · HSD ${day(batch.expiry)} · còn ${formatStock(product, batch.qty)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button disabled={!valid} onClick={() => onSave(batch, newQty, fullReason)}>
            Lưu điều chỉnh
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Số lượng thực tế mới" required hint={`Nhập ban đầu: ${formatStock(product, batch.initial)}`}>
          <QtyInput product={product} value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        </Field>
        {newQty >= 0 && diff !== 0 && (
          <p className="text-sm text-ink-muted">
            Chênh lệch:{' '}
            <Badge tone={diff > 0 ? 'fresh' : 'danger'} dot={false}>
              {diff > 0 ? '+' : '−'}
              {formatStock(product, Math.abs(diff))}
            </Badge>
          </p>
        )}
        <Field label="Lý do" required>
          <Select value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Chọn lý do" options={[...ADJUST_REASONS, 'Khác']} />
        </Field>
        <Field label="Ghi chú" required={reason === 'Khác'} hint="Điều chỉnh được ghi vào lịch sử kèm lần nhập, người thực hiện và thời gian.">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Mô tả chi tiết…" />
        </Field>
      </div>
    </Modal>
  )
}
