import clsx from 'clsx'
import { forwardRef } from 'react'
import { Loader2 } from 'lucide-react'

const BTN_VARIANTS = {
  primary: 'bg-primary text-white hover:bg-primary-hover border border-primary',
  secondary: 'bg-surface text-ink border border-line hover:bg-surface-muted',
  ghost: 'text-ink-muted hover:bg-canvas hover:text-ink border border-transparent',
  danger: 'bg-surface text-danger border border-danger/40 hover:bg-danger-soft',
  'danger-solid': 'bg-danger text-white border border-danger hover:brightness-95',
  fresh: 'bg-fresh text-white border border-fresh hover:brightness-95',
  dark: 'bg-ink text-white border border-ink hover:bg-ink/90',
}
const BTN_SIZES = {
  xs: 'h-7 px-2 text-xs gap-1',
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-base gap-2',
  touch: 'h-14 px-6 text-base gap-2 rounded-lg',
  xl: 'h-16 px-6 text-lg gap-3 rounded-xl',
}

/** Nút. variant: primary|secondary|ghost|danger|danger-solid|fresh|dark; size: xs|sm|md|lg|touch|xl */
export function Button({ variant = 'primary', size = 'md', icon: Icon, iconRight: IconRight, loading, block, className, children, ...props }) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center rounded-md font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap select-none',
        BTN_VARIANTS[variant],
        BTN_SIZES[size],
        block && 'w-full',
        className,
      )}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : Icon && <Icon className={size === 'xs' ? 'size-3.5' : 'size-4'} />}
      {children}
      {IconRight && <IconRight className="size-4" />}
    </button>
  )
}

export function IconButton({ icon: Icon, label, className, size = 'md', ...props }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={clsx(
        'inline-flex items-center justify-center rounded-md text-ink-muted hover:bg-canvas hover:text-ink transition-colors disabled:opacity-40',
        size === 'sm' ? 'size-8' : 'size-10',
        className,
      )}
      {...props}
    >
      <Icon className="size-[18px]" />
    </button>
  )
}

export function Card({ className, children, padded = true, ...props }) {
  return (
    <div className={clsx('bg-surface border border-line rounded-lg', padded && 'p-5', className)} {...props}>
      {children}
    </div>
  )
}

export function CardHeader({ title, subtitle, actions, className }) {
  return (
    <div className={clsx('flex items-start justify-between gap-3 mb-4', className)}>
      <div>
        <h3 className="text-base font-semibold text-ink">{title}</h3>
        {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

const TONES = {
  neutral: 'bg-canvas text-ink-muted [--dot:var(--color-ink-subtle)]',
  primary: 'bg-primary-soft text-primary [--dot:var(--color-primary)]',
  fresh: 'bg-fresh-soft text-[#067647] [--dot:var(--color-fresh)]',
  warning: 'bg-warning-soft text-[#B54708] [--dot:var(--color-warning)]',
  danger: 'bg-danger-soft text-[#B42318] [--dot:var(--color-danger)]',
  info: 'bg-info-soft text-[#175CD3] [--dot:var(--color-info)]',
  cold: 'bg-cold-soft text-[#026AA2] [--dot:var(--color-cold)]',
}

/** Badge dạng pill. tone: neutral|primary|fresh|warning|danger|info|cold */
export function Badge({ tone = 'neutral', dot = true, icon: Icon, className, children }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', TONES[tone], className)}>
      {Icon ? <Icon className="size-3" /> : dot && <span className="size-1.5 rounded-full bg-[var(--dot)]" />}
      {children}
    </span>
  )
}

/** Badge từ bảng trạng thái {key: {label, tone}} */
export function StatusBadge({ map, value, className }) {
  const s = map?.[value]
  if (!s) return <Badge className={className}>{value}</Badge>
  return <Badge tone={s.tone} className={className}>{s.label}</Badge>
}

export function Field({ label, hint, error, required, children, className }) {
  return (
    <label className={clsx('block', className)}>
      {label && (
        <span className="block text-xs font-medium text-ink-muted mb-1.5">
          {label} {required && <span className="text-danger">*</span>}
        </span>
      )}
      {children}
      {error ? <span className="block text-xs text-danger mt-1">{error}</span> : hint && <span className="block text-xs text-ink-subtle mt-1">{hint}</span>}
    </label>
  )
}

const inputBase = 'rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none transition disabled:bg-canvas disabled:text-ink-subtle'
const hasWidth = (cls) => typeof cls === 'string' && /(^|\s)(?:[a-z0-9-]+:)*w-/.test(cls)

export const Input = forwardRef(function Input({ className, icon: Icon, suffix, size = 'md', ...props }, ref) {
  const h = size === 'lg' ? 'h-12 text-base' : size === 'sm' ? 'h-8 text-[13px]' : 'h-10'
  if (!Icon && !suffix) return <input ref={ref} className={clsx(!hasWidth(className) && 'w-full', inputBase, h, className)} {...props} />
  return (
    <div className={clsx('relative', className)}>
      {Icon && <Icon className="size-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
      <input ref={ref} className={clsx('w-full', inputBase, h, Icon && 'pl-9', suffix && 'pr-12')} {...props} />
      {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-subtle">{suffix}</span>}
    </div>
  )
})

export function Select({ className, options = [], placeholder, size = 'md', ...props }) {
  return (
    <select className={clsx(!hasWidth(className) && 'w-full', inputBase, size === 'sm' ? 'h-8 px-2.5 text-[13px]' : 'h-10', 'whitespace-nowrap', className)} {...props}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o
        return (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        )
      })}
    </select>
  )
}

export function Textarea({ className, rows = 3, ...props }) {
  return <textarea rows={rows} className={clsx(!hasWidth(className) && 'w-full', inputBase, 'py-2 resize-y', className)} {...props} />
}

export function Checkbox({ label, className, ...props }) {
  return (
    <label className={clsx('inline-flex items-center gap-2 cursor-pointer select-none', className)}>
      <input type="checkbox" className="size-4 rounded border-line accent-primary" {...props} />
      {label && <span className="text-sm">{label}</span>}
    </label>
  )
}

export function Switch({ checked, onChange, label, disabled }) {
  return (
    <label className={clsx('inline-flex items-center gap-2.5 select-none', disabled ? 'opacity-50' : 'cursor-pointer')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={clsx('relative h-5 w-9 rounded-full transition-colors', checked ? 'bg-fresh' : 'bg-line')}
      >
        <span className={clsx('absolute top-0.5 size-4 rounded-full bg-white shadow transition-all', checked ? 'left-[18px]' : 'left-0.5')} />
      </button>
      {label && <span className="text-sm">{label}</span>}
    </label>
  )
}

export function Avatar({ name = '?', size = 'md', className }) {
  const initials = name.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase()
  const palette = ['bg-primary-soft text-primary', 'bg-fresh-soft text-fresh', 'bg-info-soft text-info', 'bg-warning-soft text-warning', 'bg-cold-soft text-cold']
  const color = palette[name.length % palette.length]
  return (
    <span className={clsx('inline-flex items-center justify-center rounded-full font-semibold shrink-0', size === 'sm' ? 'size-7 text-[11px]' : size === 'lg' ? 'size-12 text-base' : 'size-9 text-xs', color, className)}>
      {initials}
    </span>
  )
}

export function Divider({ className }) {
  return <hr className={clsx('border-line', className)} />
}

export function Kbd({ children }) {
  return <kbd className="num rounded border border-line bg-surface-muted px-1.5 py-0.5 text-[11px] text-ink-muted">{children}</kbd>
}
