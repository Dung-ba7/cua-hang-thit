import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { Clock, Package } from 'lucide-react'
import { Badge } from '@/components/ui'
import { GROUPS, FB_TYPES, FB_STATUS, slaOf, fmtMinutes } from '../mocks'

export function GroupBadge({ group }) {
  const g = GROUPS[group]
  return <Badge tone={g?.tone}>{g?.label ?? group}</Badge>
}

export function FbTypeBadge({ type }) {
  const t = FB_TYPES[type]
  return <Badge tone={t?.tone} dot={false}>{t?.label ?? type}</Badge>
}

export function FbStatusBadge({ status }) {
  const s = FB_STATUS[status]
  return <Badge tone={s?.tone}>{s?.label ?? status}</Badge>
}

/** Nhãn SLA: Quá hạn / Còn x phút / Đúng hạn */
export function SlaBadge({ fb, className }) {
  const s = slaOf(fb)
  if (s.state === 'done') return <Badge tone="neutral" className={className}>Đã xử lý</Badge>
  if (s.state === 'overdue') return <Badge tone="danger" icon={Clock} className={className}>Quá hạn {fmtMinutes(s.minutes)}</Badge>
  if (s.state === 'near') return <Badge tone="warning" icon={Clock} className={className}>Còn {fmtMinutes(s.minutes)}</Badge>
  return <Badge tone="fresh" icon={Clock} className={className}>Còn {fmtMinutes(s.minutes)}</Badge>
}

/** Chip mã gói (QR theo gói) — dẫn tới tra cứu */
export function PackChip({ code, className }) {
  if (!code) return null
  return (
    <Link
      to={`/app/trace?q=${encodeURIComponent(code)}`}
      onClick={(e) => e.stopPropagation()}
      className={clsx('inline-flex items-center gap-1 rounded-sm border border-line bg-surface px-1.5 py-0.5 text-xs hover:border-primary/40 hover:text-primary', className)}
    >
      <Package className="size-3" />
      <span className="num font-medium">{code}</span>
    </Link>
  )
}
