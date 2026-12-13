// Bộ UI dùng chung của storefront. Trang/khối chỉ dùng các thành phần ở đây + Tailwind, không tự định nghĩa nút/ô nhập riêng.
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { CheckCircle2, Info, Minus, Plus, X, AlertTriangle } from 'lucide-react'
import { CATEGORY_STYLE } from '@/lib/catalog'
import { money } from '@/lib/format'
import { MaterialIcon } from '@/components/MaterialIcon'

export { clsx }

const BTN = {
  primary: 'bg-primary text-white hover:bg-primary-hover shadow-card',
  secondary: 'bg-white text-ink border border-line hover:bg-surface-muted',
  soft: 'bg-primary-soft text-primary hover:bg-red-100',
  ghost: 'text-ink-muted hover:bg-canvas hover:text-ink',
  danger: 'bg-white text-danger border border-danger/30 hover:bg-danger-soft',
  fresh: 'bg-fresh text-white hover:bg-emerald-700',
}
const SIZE = { sm: 'h-8 px-3 text-sm gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-12 px-6 text-base gap-2' }

/** Nút. Có `to` → render Link. */
export function Button({ variant = 'primary', size = 'md', to, className, block, loading, children, ...rest }) {
  const cls = clsx(
    'inline-flex items-center justify-center rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap',
    BTN[variant], SIZE[size], block && 'w-full', className,
  )
  if (to && !rest.disabled) return <Link to={to} className={cls} {...rest}>{children}</Link>
  return (
    <button type="button" className={cls} disabled={loading || rest.disabled} {...rest}>
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      {children}
    </button>
  )
}

const TONE = {
  neutral: 'bg-canvas text-ink-muted',
  primary: 'bg-primary-soft text-primary',
  fresh: 'bg-fresh-soft text-fresh',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  cold: 'bg-cold-soft text-cold',
  deal: 'bg-warning text-white',
}
export function Badge({ tone = 'neutral', className, children }) {
  return <span className={clsx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', TONE[tone], className)}>{children}</span>
}

export function Card({ className, children, ...rest }) {
  return <div className={clsx('rounded-xl border border-line bg-white shadow-card', className)} {...rest}>{children}</div>
}

/** Nhãn + ô nhập + gợi ý / lỗi */
export function Field({ label, hint, error, required, className, children }) {
  return (
    <label className={clsx('block', className)}>
      {label && <span className="mb-1.5 block text-sm font-medium text-ink">{label}{required && <span className="text-primary"> *</span>}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs text-danger">{error}</span> : hint && <span className="mt-1 block text-xs text-ink-subtle">{hint}</span>}
    </label>
  )
}

const INPUT = 'w-full rounded-lg border border-line bg-white px-3 text-[15px] text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-surface-muted'
export function Input({ className, invalid, ...rest }) {
  return <input className={clsx(INPUT, 'h-11', invalid && 'border-danger', className)} {...rest} />
}
export function Textarea({ className, ...rest }) {
  return <textarea className={clsx(INPUT, 'min-h-20 py-2.5', className)} {...rest} />
}
export function Select({ className, children, ...rest }) {
  return <select className={clsx(INPUT, 'h-11 pr-8', className)} {...rest}>{children}</select>
}

/** Ô chọn dạng thẻ (radio) */
export function ChoiceCard({ checked, disabled, onClick, className, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={checked}
      className={clsx(
        'rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45',
        checked ? 'border-primary bg-primary-soft text-primary ring-1 ring-primary' : 'border-line bg-white hover:border-ink-subtle',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** Tăng / giảm số lượng */
export function QtyStepper({ value, onChange, min = 1, max = 99, size = 'md' }) {
  const h = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10'
  return (
    <div className="inline-flex items-center rounded-lg border border-line bg-white">
      <button type="button" aria-label="Giảm" className={clsx(h, 'grid place-items-center text-ink-muted hover:text-primary disabled:opacity-30')} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus className="size-4" />
      </button>
      <span className={clsx('num min-w-8 text-center font-semibold', size === 'sm' ? 'text-sm' : '')}>{value}</span>
      <button type="button" aria-label="Tăng" className={clsx(h, 'grid place-items-center text-ink-muted hover:text-primary disabled:opacity-30')} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus className="size-4" />
      </button>
    </div>
  )
}

/** Giá: số tiền + giá gốc gạch ngang (nếu có) */
export function Price({ amount, base, prefix, className, size = 'md' }) {
  const big = { sm: 'text-sm', md: 'text-base', lg: 'text-2xl' }[size]
  return (
    <span className={clsx('inline-flex flex-wrap items-baseline gap-x-1.5', className)}>
      {prefix && <span className="text-xs text-ink-subtle">{prefix}</span>}
      <span className={clsx('font-bold text-primary', big)}>{money(amount)}</span>
      {base > amount && <span className="text-xs text-ink-subtle line-through">{money(base)}</span>}
    </span>
  )
}

/** Ảnh minh họa sản phẩm (nền gradient theo danh mục + icon Material Symbols khi chưa có ảnh thật) */
export function ProductImage({ product, className, iconClass = 'size-16' }) {
  const [failedUrl, setFailedUrl] = useState(null)
  return (
    <div className={clsx('relative grid place-items-center overflow-hidden bg-gradient-to-br', CATEGORY_STYLE[product?.category] ?? 'from-stone-100 to-stone-50', className)}>
      {product?.imageUrl && product.imageUrl !== failedUrl
        ? <img src={product.imageUrl} alt={product.name} loading="lazy" decoding="async" onError={() => setFailedUrl(product.imageUrl)} className="absolute inset-0 size-full object-cover" />
        : <MaterialIcon name={product?.image ?? 'restaurant'} className={clsx('drop-shadow-sm text-ink/70', iconClass)} />}
    </div>
  )
}

export function EmptyState({ icon: Icon = Info, title, description, action, className }) {
  return (
    <div className={clsx('flex flex-col items-center gap-3 px-6 py-14 text-center', className)}>
      <div className="grid size-14 place-items-center rounded-full bg-canvas text-ink-subtle"><Icon className="size-7" /></div>
      <div>
        <p className="font-semibold text-ink">{title}</p>
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

/** Hộp thông báo trong trang */
export function Notice({ tone = 'info', icon, title, children, className }) {
  const Icon = icon ?? (tone === 'warning' || tone === 'danger' ? AlertTriangle : Info)
  const box = { info: 'bg-info-soft text-info', warning: 'bg-warning-soft text-warning', danger: 'bg-danger-soft text-danger', fresh: 'bg-fresh-soft text-fresh', neutral: 'bg-canvas text-ink-muted' }[tone]
  return (
    <div className={clsx('flex gap-2.5 rounded-lg px-3.5 py-3 text-sm', box, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 text-ink">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={clsx(title && 'mt-0.5', 'text-ink-muted')}>{children}</div>}
      </div>
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div role="dialog" aria-modal className={clsx('flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-modal sm:rounded-2xl', size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" aria-label="Đóng" onClick={onClose} className="rounded-md p-1 text-ink-subtle hover:bg-canvas hover:text-ink"><X className="size-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/** Tiêu đề khối trong trang */
export function SectionTitle({ title, subtitle, action, className }) {
  return (
    <div className={clsx('mb-4 flex items-end justify-between gap-3', className)}>
      <div>
        <h2 className="text-xl font-bold text-ink sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

// ===== Toast =====
const ToastCtx = createContext(() => {})
/** const toast = useToast(); toast('Đã thêm vào giỏ') | toast({ title, description, tone: 'danger' }) */
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((t) => {
    const item = { id: Math.random().toString(36).slice(2), tone: 'fresh', ...(typeof t === 'string' ? { title: t } : t) }
    setItems((xs) => [...xs, item])
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== item.id)), 3200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-modal">
            {t.tone === 'danger' ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-300" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-300" />}
            <div className="min-w-0">
              <p className="font-medium">{t.title}</p>
              {t.description && <p className="mt-0.5 text-white/70">{t.description}</p>}
            </div>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
