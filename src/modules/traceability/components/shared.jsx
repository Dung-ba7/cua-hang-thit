import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { Lock, Package } from 'lucide-react'
import { Badge } from '@/components/ui'
import { PUBLIC_STATUS } from '../mocks'

export function TraceStatusBadge({ status, className }) {
  const s = PUBLIC_STATUS[status] ?? PUBLIC_STATUS.active
  return (
    <Badge tone={s.tone} className={className}>
      {s.label}
    </Badge>
  )
}

/** Chip mã gói (QR theo gói) */
export function PackChip({ pack, to, className }) {
  if (!pack) return null
  const bad = pack.status === 'invalidated'
  const content = (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-xs', bad ? 'border-line bg-canvas text-ink-subtle line-through' : 'border-info/30 bg-info-soft text-[#175CD3]', className)}>
      <Package className="size-3" />
      <span className="num font-medium">{pack.id}</span>
    </span>
  )
  return to ? <Link to={to}>{content}</Link> : content
}

/** Nhãn "Nội bộ" cho trường không công khai */
export function InternalTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-sm bg-ink/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
      <Lock className="size-2.5" /> Nội bộ
    </span>
  )
}

