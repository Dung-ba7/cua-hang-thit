import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { ChevronRight, Lock, Snowflake, Thermometer } from 'lucide-react'
import { daysLeft, diffPct, money, pct, weight, date } from '@/lib/format'
import { LOT_STATUS } from '@/mocks/data'
import { useSession } from '@/lib/session'
import { Badge } from './primitives'

/** Tiêu đề trang back-office: breadcrumb + tiêu đề + actions */
export function PageHeader({ title, subtitle, breadcrumbs, actions, badge, className }) {
  return (
    <div className={clsx('mb-6', className)}>
      {breadcrumbs && (
        <nav className="flex items-center gap-1 text-xs text-ink-muted mb-2">
          {breadcrumbs.map((b, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3" />}
              {b.to ? (
                <Link to={b.to} className="hover:text-ink">
                  {b.label}
                </Link>
              ) : (
                <span className="text-ink">{b.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-ink">{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="text-sm text-ink-muted mt-1">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      </div>
    </div>
  )
}

/** Tiền VND, font mono */
export function Money({ value, className, strong, muted }) {
  return <span className={clsx('num whitespace-nowrap', strong && 'font-semibold', muted && 'text-ink-muted', className)}>{money(value)}</span>
}

export function Weight({ grams, className }) {
  return <span className={clsx('num whitespace-nowrap', className)}>{weight(grams)}</span>
}

/** "500 g → 520 g (+4,0%)"; tô cam khi vượt ngưỡng (mặc định ±5%) */
export function WeightDiff({ ordered, actual, threshold = 5, className }) {
  if (actual == null) return <span className={clsx('num text-ink-muted', className)}>{weight(ordered)} → <span className="italic">chưa cân</span></span>
  if (ordered == null) return <Weight grams={actual} className={className} />
  const d = diffPct(ordered, actual)
  const over = Math.abs(d) > threshold
  return (
    <span className={clsx('num whitespace-nowrap', className)}>
      <span className="text-ink-muted">{weight(ordered)}</span> → <span className="font-semibold">{weight(actual)}</span>{' '}
      <span className={clsx('text-xs', over ? 'text-warning font-semibold' : 'text-ink-subtle')}>({pct(d)})</span>
    </span>
  )
}

/** Chip mã lô + HSD, đổi màu theo trạng thái/HSD */
export function LotChip({ lot, showExpiry = true, to, className }) {
  if (!lot) return <span className="text-ink-subtle text-xs italic">Chưa chọn lô</span>
  const left = daysLeft(lot.expiry)
  const bad = ['expired', 'locked', 'recalled'].includes(lot.status) || left < 0
  const warn = !bad && (lot.status === 'near_expiry' || left <= 1)
  const content = (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-xs', bad ? 'border-danger/40 bg-danger-soft text-danger' : warn ? 'border-warning/40 bg-warning-soft text-[#B54708]' : 'border-line bg-surface-muted text-ink', className)}>
      {bad && <Lock className="size-3" />}
      <span className="num font-medium">{lot.id}</span>
      {showExpiry && <span className="text-[11px] opacity-75">HSD {date(lot.expiry).slice(0, 5)}</span>}
    </span>
  )
  return to ? <Link to={to}>{content}</Link> : content
}

export function LotStatusBadge({ status }) {
  const s = LOT_STATUS[status]
  return <Badge tone={s?.tone}>{s?.label ?? status}</Badge>
}

/** Nhãn HSD: "Còn 2 ngày" / "Hết hạn" */
export function ExpiryTag({ expiry }) {
  const d = daysLeft(expiry)
  if (d < 0) return <Badge tone="danger">Hết hạn</Badge>
  if (d === 0) return <Badge tone="danger">Hết hạn hôm nay</Badge>
  if (d <= 2) return <Badge tone="warning">Còn {d} ngày</Badge>
  return <Badge tone="fresh">Còn {d} ngày</Badge>
}

export function StorageTag({ storage }) {
  if (storage === 'frozen') return <Badge tone="cold" icon={Snowflake}>Đông lạnh</Badge>
  if (storage === 'chilled') return <Badge tone="info" icon={Thermometer}>Mát 0–4°C</Badge>
  return <Badge>Thường</Badge>
}

/** Đánh dấu tính năng giai đoạn 2 */
export function Phase2Badge() {
  return <Badge tone="primary" dot={false} className="!text-[10px] uppercase tracking-wide">GĐ2</Badge>
}

/**
 * Ẩn/khóa nội dung theo quyền.
 * mode='hide' (mặc định) ẩn hẳn; mode='mask' hiện "••••" (dùng cho giá vốn).
 */
export function Can({ perm, mode = 'hide', fallback, children }) {
  const { can } = useSession()
  if (can(perm)) return children
  if (mode === 'mask')
    return (
      <span className="inline-flex items-center gap-1 text-ink-subtle" title="Không có quyền xem">
        <Lock className="size-3" />
        ••••
      </span>
    )
  return fallback ?? null
}

/** Hình đại diện sản phẩm (emoji placeholder) */
export function ProductThumb({ product, size = 'md', className }) {
  const s = { sm: 'size-8 text-base', md: 'size-10 text-xl', lg: 'size-16 text-3xl', xl: 'size-24 text-5xl' }[size]
  return <span className={clsx('inline-flex items-center justify-center rounded-md bg-canvas shrink-0', s, className)}>{product?.image ?? '🥩'}</span>
}

/** Đơn vị bán hiển thị */
export const unitLabel = (unit) => ({ kg: '/kg', tray: '/khay', pack: '/gói', portion: '/phần' })[unit] ?? ''
