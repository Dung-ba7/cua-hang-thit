import clsx from 'clsx'
import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Factory, FileText, Package, ShoppingBag, Truck, Warehouse } from 'lucide-react'
import { date, weight } from '@/lib/format'
import { LOT_STATUS, productOf } from '@/mocks/data'

const TONE = {
  danger: 'border-danger/50 bg-danger-soft',
  warning: 'border-warning/50 bg-warning-soft',
  neutral: 'border-line bg-surface',
  muted: 'border-dashed border-line bg-surface-muted text-ink-subtle',
}

function Node({ node }) {
  const cls = clsx(
    'relative block rounded-lg border px-3 py-2 text-left transition-shadow',
    TONE[node.tone ?? 'neutral'],
    node.current && 'ring-2 ring-primary ring-offset-2 ring-offset-surface',
    (node.to || node.onClick) && 'hover:shadow-pop cursor-pointer',
  )
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className={clsx('text-sm font-semibold truncate', node.mono && 'num')}>{node.title}</span>
        {node.badge}
      </div>
      {node.sub && <p className="text-xs text-ink-muted truncate mt-0.5">{node.sub}</p>}
      {node.meta && <p className="num text-[11px] text-ink-subtle mt-0.5 truncate">{node.meta}</p>}
    </>
  )
  if (node.onClick)
    return (
      <button type="button" onClick={node.onClick} className={clsx(cls, 'w-full')}>
        {body}
      </button>
    )
  if (node.to)
    return (
      <Link to={node.to} className={cls}>
        {body}
      </Link>
    )
  return <div className={cls}>{body}</div>
}

function Column({ col, bracketLeft, bracketRight }) {
  const Icon = col.icon
  const multi = col.nodes.length > 1
  return (
    <div className="w-52 shrink-0 flex flex-col">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-2 h-5">
        <Icon className="size-3.5" /> {col.title}
      </p>
      <div className="relative flex-1 flex flex-col justify-center gap-2">
        {multi && bracketRight && <span className="absolute -right-3 top-[30px] bottom-[30px] w-px bg-ink-subtle/60" />}
        {multi && bracketLeft && <span className="absolute -left-3 top-[30px] bottom-[30px] w-px bg-ink-subtle/60" />}
        {col.nodes.map((n) => (
          <div key={n.key ?? n.title} className="relative">
            {multi && bracketRight && <span className="absolute top-1/2 -right-3 w-3 h-px bg-ink-subtle/60" />}
            {multi && bracketLeft && <span className="absolute top-1/2 -left-3 w-3 h-px bg-ink-subtle/60" />}
            <Node node={n} />
          </div>
        ))}
      </div>
    </div>
  )
}

function Connector() {
  return (
    <div className="w-10 shrink-0 flex flex-col">
      <div className="h-5 mb-2" />
      <div className="flex-1 flex items-center">
        <span className="h-px flex-1 bg-ink-subtle/60 ml-3" />
        <ChevronRight className="size-4 -ml-2 text-ink-subtle" />
      </div>
    </div>
  )
}

const lotTone = (l) => (['recalled', 'expired', 'locked'].includes(l.status) ? 'danger' : l.status === 'near_expiry' || l.status === 'quarantine' ? 'warning' : 'neutral')

/** Sơ đồ phả hệ: NCC → Lô nhập → Lô sơ chế → Gói → Đơn bán */
export default function Genealogy({ trace, onSelect }) {
  const { kind, roots, processed, childLots, packs, sales, suppliers, procTrace } = trace
  const pick = (code) => () => onSelect(code)

  const cols = [
    {
      title: 'Nhà cung cấp',
      icon: Truck,
      nodes: suppliers.length
        ? suppliers.map((s) => ({ key: s.id, title: s.name, sub: `${s.code} · ${s.contact}`, meta: `${roots.filter((r) => r.lot.supplierId === s.id).reduce((n, r) => n + r.trace.docs.length, 0)} chứng từ`, to: '/app/suppliers' }))
        : [{ key: 'none', title: 'Chưa có dữ liệu', tone: 'muted' }],
    },
    {
      title: 'Lô nhập',
      icon: Warehouse,
      nodes: roots.map(({ lot, product, input }) => ({
        key: lot.id,
        title: lot.id,
        mono: true,
        sub: product?.name,
        meta: input ? `Dùng ${weight(input)} · nhập ${date(lot.receivedAt).slice(0, 5)}` : `Nhập ${date(lot.receivedAt)} · NCC ${lot.supplierLot ?? '—'}`,
        tone: lotTone(lot),
        badge: lot.status !== 'active' && <span className="text-[10px] font-semibold text-danger">{LOT_STATUS[lot.status]?.label}</span>,
        current: kind === 'lot',
        onClick: kind === 'lot' ? undefined : pick(lot.id),
      })),
    },
    {
      title: 'Lô sơ chế',
      icon: Factory,
      nodes: processed
        ? [{ key: processed.id, title: processed.id, mono: true, sub: productOf(processed.productId)?.name, meta: `${procTrace.produced} đơn vị · hao hụt ${procTrace.loss} g`, tone: lotTone(processed), current: kind === 'processed', onClick: kind === 'processed' ? undefined : pick(processed.id) }]
        : childLots.length
          ? childLots.map((c) => ({ key: c.id, title: c.id, mono: true, sub: productOf(c.productId)?.name, meta: `Tồn ${c.qty} đơn vị`, tone: lotTone(c), onClick: pick(c.id) }))
          : [{ key: 'none', title: 'Không qua sơ chế', sub: 'Bán trực tiếp từ lô nhập', tone: 'muted' }],
    },
    {
      title: 'Gói (QR theo gói)',
      icon: Package,
      nodes: packs.length
        ? [
            ...packs.slice(0, 3).map((p) => ({
              key: p.id,
              title: p.id,
              mono: true,
              sub: `${p.weight} g · ${p.status === 'sold' ? 'Đã bán' : p.status === 'invalidated' ? 'Đã vô hiệu' : 'Trong kho'}`,
              meta: `Đóng ${date(p.packedAt).slice(0, 5)}`,
              tone: p.status === 'invalidated' ? 'muted' : 'neutral',
              current: kind === 'pack' && trace.pack.id === p.id,
              onClick: kind === 'pack' && trace.pack.id === p.id ? undefined : pick(p.id),
            })),
            ...(packs.length > 3 ? [{ key: 'more', title: `+${packs.length - 3} mã gói khác`, tone: 'muted' }] : []),
          ]
        : [{ key: 'none', title: 'Không cấp mã gói', sub: 'Dùng QR theo lô', tone: 'muted' }],
    },
    {
      title: 'Bán ra',
      icon: ShoppingBag,
      nodes: sales.length
        ? [
            ...sales.slice(0, 3).map((s) => ({ key: s.orderId, title: s.orderId, mono: true, sub: s.via ? `Qua ${s.via}` : s.customerId ? 'Khách có hồ sơ' : 'Khách lẻ', meta: `${date(s.at).slice(0, 5)} · ${s.weight ? weight(s.weight) : `${s.qty} gói`}`, to: `/app/orders/${s.orderId}` })),
            ...(sales.length > 3 ? [{ key: 'more', title: `+${sales.length - 3} đơn khác`, sub: `Tổng ${sales.length} đơn`, tone: 'muted' }] : []),
          ]
        : [{ key: 'none', title: 'Chưa bán', sub: 'Toàn bộ còn trong kho', tone: 'muted' }],
    },
  ]

  return (
    <div className="overflow-x-auto scrollbar-thin pb-2">
      <div className="flex items-stretch min-w-max px-1 py-1">
        {cols.map((c, i) => (
          <Fragment key={c.title}>
            {i > 0 && <Connector />}
            <Column col={c} bracketRight={i < cols.length - 1} bracketLeft={i > 0} />
          </Fragment>
        ))}
      </div>
      <p className="flex items-center gap-1.5 text-[11px] text-ink-subtle mt-3">
        <FileText className="size-3" /> Nhấn vào một ô để tra cứu mã đó. Viền đỏ = lô bị khóa/thu hồi/hết hạn.
      </p>
    </div>
  )
}
