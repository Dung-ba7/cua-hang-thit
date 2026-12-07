import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { ArrowDown, Factory, Search, Truck } from 'lucide-react'
import { Badge, EmptyState, Input, LotChip, LotStatusBadge, Modal, ProductThumb, Weight, ExpiryTag } from '@/components/ui'
import { date, number } from '@/lib/format'
import { productOf, supplierOf } from '@/mocks/data'
import { BLOCKED, BLOCK_REASON, allLots, available, batchProducing, batchTotals, findLot, isCountLot, processingBatches, unitName } from '../mocks'

/** Hiển thị số lượng của lô: gram cho hàng cân, số đơn vị cho hàng đếm */
export function Qty({ lot, value, className, strong }) {
  if (value == null) return <span className="text-ink-subtle">—</span>
  if (isCountLot(lot)) {
    const p = productOf(lot.productId)
    return <span className={clsx('num whitespace-nowrap', strong && 'font-semibold', className)}>{number(value)} {unitName(p?.unit)}</span>
  }
  return <Weight grams={value} className={clsx(strong && 'font-semibold', className)} />
}

/** Ô sản phẩm: thumb + tên + SKU */
export function ProductCell({ productId, sub }) {
  const p = productOf(productId)
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <ProductThumb product={p} size="sm" />
      <div className="min-w-0">
        <p className="font-medium text-ink truncate">{p?.name ?? productId}</p>
        <p className="text-xs text-ink-subtle num">{sub ?? p?.sku}</p>
      </div>
    </div>
  )
}

export const lotBlockReason = (lot) => (BLOCKED.includes(lot.status) ? BLOCK_REASON[lot.status] : null)

/**
 * Bộ chọn lô sắp theo HSD tăng dần (FEFO). Lô bị chặn hiển thị mờ kèm lý do.
 * blockStatuses: trạng thái không được chọn (mặc định BLOCKED). Truyền [] để cho chọn mọi lô (vd. ghi nhận hủy).
 */
export function LotPickerModal({ open, onClose, onPick, exclude = [], blockStatuses = BLOCKED, lots = allLots, title = 'Chọn lô', subtitle = 'Sắp theo hạn sử dụng tăng dần (FEFO) — ưu tiên lô hết hạn trước.' }) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return lots
      .filter((l) => l.qty > 0)
      .filter((l) => !s || l.id.toLowerCase().includes(s) || productOf(l.productId)?.name.toLowerCase().includes(s))
      .sort((a, b) => a.expiry.localeCompare(b.expiry))
  }, [lots, q])
  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle} size="lg">
      <Input icon={Search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã lô hoặc tên sản phẩm…" className="mb-3" autoFocus />
      {list.length === 0 && <EmptyState title="Không tìm thấy lô phù hợp" description="Thử từ khóa khác." />}
      <ul className="divide-y divide-line border border-line rounded-lg">
        {list.map((l, i) => {
          const blocked = blockStatuses.includes(l.status)
          const used = exclude.includes(l.id)
          const disabled = blocked || used
          const firstOk = !disabled && list.slice(0, i).every((x) => blockStatuses.includes(x.status) || exclude.includes(x.id) || x.productId !== l.productId)
          return (
            <li key={l.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onPick(l)
                  setQ('')
                }}
                className={clsx('w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors', disabled ? 'opacity-50 cursor-not-allowed bg-surface-muted' : 'hover:bg-primary-soft/40')}
              >
                <ProductThumb product={productOf(l.productId)} size="sm" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium truncate">{productOf(l.productId)?.name}</span>
                    <LotChip lot={l} />
                    {firstOk && <Badge tone="fresh" dot={false} className="!text-[10px]">FEFO gợi ý</Badge>}
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {l.location} · {disabled ? <span className="text-danger font-medium">{used ? 'Đã chọn' : BLOCK_REASON[l.status] ?? 'Không khả dụng'}</span> : <>Có thể dùng <Qty lot={l} value={l.qty - l.reserved} /></>}
                  </p>
                </div>
                <ExpiryTag expiry={l.expiry} />
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}

function LotNode({ lot, current, used, depth = 0 }) {
  if (!lot) return null
  const p = productOf(lot.productId)
  const blocked = BLOCKED.includes(lot.status)
  return (
    <div
      className={clsx(
        'flex items-center gap-3 rounded-lg border px-3 py-2.5 bg-surface',
        current ? 'border-primary ring-2 ring-primary/15' : blocked ? 'border-danger/30 bg-danger-soft/30' : 'border-line',
      )}
      style={{ marginLeft: depth * 20 }}
    >
      <ProductThumb product={p} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          {current ? <span className="num font-semibold text-sm">{lot.id}</span> : <LotChip lot={lot} to={`/app/lots/${lot.id}`} />}
          <LotStatusBadge status={lot.status} />
          {current && <Badge tone="primary" dot={false}>Lô đang xem</Badge>}
        </div>
        <p className="text-xs text-ink-muted mt-0.5 truncate">
          {p?.name} · {lot.supplierId ? supplierOf(lot.supplierId)?.name : 'Sơ chế nội bộ'} · HSD {date(lot.expiry)}
        </p>
      </div>
      <div className="text-right shrink-0">
        {used != null && (
          <p className="text-xs text-ink-muted">
            Dùng <Qty lot={lot} value={used} strong className="text-ink" />
          </p>
        )}
        <p className="text-xs text-ink-subtle">
          Tồn <Qty lot={lot} value={lot.qty} />
        </p>
      </div>
    </div>
  )
}

function BatchChip({ batch, depth = 0, direction }) {
  const t = batchTotals(batch)
  return (
    <div className="flex items-center gap-2 text-xs text-ink-muted py-1.5" style={{ marginLeft: depth * 20 + 12 }}>
      <ArrowDown className={clsx('size-3.5 text-ink-subtle', direction === 'up' && 'rotate-180')} />
      <Factory className="size-3.5" />
      <span>
        Mẻ <span className="num font-medium text-ink">{batch.id}</span>
        {batch.inputs.length > 1 && <> · {batch.inputs.length} lô đầu vào</>}
        {batch.outputs.length > 0 ? (
          <>
            {' '}· hiệu suất <span className="num">{number(t.yieldPct, 1)}%</span> · hao hụt{' '}
            <span className={clsx('num', t.lossPct > 8 && 'text-warning font-semibold')}>{number(t.lossPct, 1)}%</span>
          </>
        ) : (
          <> · <span className="text-warning">đang sơ chế</span></>
        )}
      </span>
    </div>
  )
}

function Ancestors({ lot, depth }) {
  if (!lot?.parent?.length) {
    return (
      <div className="flex items-center gap-2 text-xs text-ink-muted rounded-md bg-surface-muted border border-dashed border-line px-3 py-2" style={{ marginLeft: depth * 20 }}>
        <Truck className="size-3.5" />
        Lô gốc — nhập trực tiếp từ <span className="font-medium text-ink">{supplierOf(lot.supplierId)?.name ?? '—'}</span>
        {lot.supplierLot && (
          <>
            · mã lô NCC <span className="num text-ink">{lot.supplierLot}</span>
          </>
        )}
      </div>
    )
  }
  const batch = batchProducing(lot.id)
  return (
    <div className="space-y-2">
      {lot.parent.map((pid) => {
        const parent = findLot(pid)
        const used = batch?.inputs.find((i) => i.lotId === pid)?.qty
        return (
          <div key={pid} className="space-y-2">
            {parent?.parent?.length > 0 && <Ancestors lot={parent} depth={depth} />}
            <LotNode lot={parent} used={used} depth={depth} />
          </div>
        )
      })}
      {batch && <BatchChip batch={batch} depth={depth} />}
    </div>
  )
}

function Descendants({ lot, depth }) {
  const batches = processingBatches.filter((b) => b.inputs.some((i) => i.lotId === lot.id))
  if (!batches.length) return depth === 0 ? <p className="text-xs text-ink-subtle italic">Chưa có lô con — lô chưa được đưa vào sơ chế/đóng gói lại.</p> : null
  return (
    <div className="space-y-2">
      {batches.map((b) => (
        <div key={b.id} className="space-y-2">
          <BatchChip batch={b} depth={depth} />
          {b.inputs.length > 1 && (
            <p className="text-[11px] text-ink-subtle" style={{ marginLeft: depth * 20 + 34 }}>
              Trộn cùng: {b.inputs.filter((i) => i.lotId !== lot.id).map((i) => i.lotId).join(', ')}
            </p>
          )}
          {b.outputs.map((o) => {
            const child = findLot(o.lotId)
            return (
              <div key={o.lotId} className="space-y-2">
                <LotNode lot={child} depth={depth + 1} />
                {child && <Descendants lot={child} depth={depth + 1} />}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Cây phả hệ lô cha → lô hiện tại → lô con (bao gồm mẻ trộn nhiều lô đầu vào) */
export function LotGenealogy({ lot }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-medium text-ink-muted uppercase tracking-wide mb-2">Nguồn gốc (lô cha)</p>
        <Ancestors lot={lot} depth={0} />
      </div>
      <LotNode lot={lot} current />
      <div>
        <p className="text-xs font-medium text-ink-muted uppercase tracking-wide mb-2">Lô con (sau sơ chế / đóng gói lại)</p>
        <Descendants lot={lot} depth={0} />
      </div>
    </div>
  )
}

/** Ô "có thể bán": 0 khi lô bị chặn */
export function SellableCell({ lot }) {
  const blocked = BLOCKED.includes(lot.status)
  if (blocked)
    return (
      <span className="text-xs text-danger font-medium" title={BLOCK_REASON[lot.status]}>
        Chặn bán
      </span>
    )
  return <Qty lot={lot} value={available(lot)} strong />
}

