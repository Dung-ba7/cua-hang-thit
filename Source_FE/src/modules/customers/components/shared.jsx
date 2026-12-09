import { Clock } from 'lucide-react'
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
