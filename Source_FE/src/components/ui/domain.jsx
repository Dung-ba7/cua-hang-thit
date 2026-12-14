import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { ChevronRight, Droplets, Lock, Package, Snowflake, Thermometer } from 'lucide-react'
import { money, weight } from '@/lib/format'
import { useSession } from '@/lib/session'
import { STORAGE_TYPES } from '@/mocks/data'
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

/** Biểu tượng cho kiểu bảo quản (trường `icon` của kiểu bảo quản) */
export const STORAGE_ICONS = { thermometer: Thermometer, snowflake: Snowflake, package: Package, droplets: Droplets }

/**
 * Nhãn kiểu bảo quản. Truyền `type` (object kiểu bảo quản lấy từ useStorageTypes() của inventory) để hiện
 * bản đã sửa trong phiên; chỉ có `storage` (id) thì dùng dữ liệu mẫu STORAGE_TYPES.
 */
export function StorageTag({ storage, type }) {
  const t = type ?? STORAGE_TYPES.find((x) => x.id === storage)
  if (!t) return <Badge>—</Badge>
  return (
    <span title={[t.temp, t.guide].filter(Boolean).join(' · ')}>
      <Badge tone={t.tone} icon={STORAGE_ICONS[t.icon]}>{t.name}</Badge>
    </span>
  )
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

/** Hình đại diện sản phẩm: ảnh (imageUrl) nếu có, không thì emoji */
export function ProductThumb({ product, size = 'md', className }) {
  const s = { sm: 'size-8 text-base', md: 'size-10 text-xl', lg: 'size-16 text-3xl', xl: 'size-24 text-5xl' }[size]
  if (product?.imageUrl) return <img src={product.imageUrl} alt="" className={clsx('rounded-md object-cover bg-canvas shrink-0', s, className)} />
  return <span className={clsx('inline-flex items-center justify-center rounded-md bg-canvas shrink-0', s, className)}>{product?.image ?? '🥩'}</span>
}

/** Đơn vị bán hiển thị */
export const unitLabel = (unit) => ({ kg: '/kg', tray: '/khay', pack: '/gói', portion: '/phần', set: '/set' })[unit] ?? ''
